// The downloader (client/js/app/fetcher.js): its controller, and the downloader on a fake clock,
// network and caches
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { downloadLine } from "../client/js/app/debug.js";
import { Controller, Fetcher, PACING, WHOLE } from "../client/js/app/fetcher.js";

const KB = 1024;
const BASE = "https://example.github.io/conquest/";

const hashOf = (bytes) => createHash("sha256").update(bytes).digest("hex").slice(0, 10);

// A file of `bytes` bytes, each its place in it (mod 251), so a part out of place shows
function file(path, bytes) {
    const data = new Uint8Array(bytes).map((_, k) => k % 251);

    return { path, hash: hashOf(data), bytes, data };
}

// The world the downloader runs in: a clock that moves only when it waits or a request takes time
// (`rtt` ms, then `speed` bytes/s, then `late` ms more before the page hears of it, busy), a server
// with `files` (by path; serving parts unless `ranges` is false), caches, every request it was sent
// ({ path, from, to, at }; `whole` for one that says it's the downloader's for a whole file), and, if
// `timed`, the browser's timing of each part (Resource Timing's: heard by turns before the part
// comes and after). A whole file comes 16 KB at a time (`onPiece` hears each as it's about to), and
// is cut off once `cut` bytes of it have come, if given, the first time it's asked for
function world({ files = [], ranges = true, rtt = 50, speed = 1024 * KB, late = 0, timed = false, connection, onRequest = () => {}, onPiece = () => {}, cut = null, tell = () => {} } = {}) {
    const clock = { now: 0 };
    let hear = null;
    const requests = [];

    // (Every address put in a cache, as it is)
    const puts = [];
    const stores = new Map();
    const served = new Map(files.map((each) => [`/conquest/${each.path}`, each]));

    const caches = {
        open: async (name) => {
            if (!stores.has(name)) {
                stores.set(name, new Map());
            }

            const store = stores.get(name);

            return {
                match: async (url) => store.get(url)?.clone(),
                put: async (url, response) => {
                    puts.push(url);
                    store.set(url, new Response(await response.arrayBuffer(), { headers: response.headers }));
                },
                delete: async (url) => store.delete(url),
            };
        },
    };

    const fetch = async (url, { headers = {} } = {}) => {
        const { pathname } = new URL(url);
        const found = served.get(pathname);
        const range = /^bytes=(\d+)-(\d+)$/.exec(headers.Range ?? "");
        const request = { path: pathname.replace("/conquest/", ""), at: clock.now, ...(headers[WHOLE] ? { whole: true } : {}) };

        requests.push(request);
        onRequest(request, requests.length);

        if (clock.offline) {
            throw new TypeError("Failed to fetch");
        }

        if (!found) {
            return new Response("Not found", { status: 404 });
        }

        if (ranges && range) {
            const from = Number(range[1]);
            const to = Math.min(Number(range[2]), found.bytes - 1);

            Object.assign(request, { from, to });
            clock.now += rtt + ((to - from + 1) / speed) * 1000;

            const timing = { name: url, startTime: request.at, responseEnd: clock.now, encodedBodySize: to - from + 1 };

            if (hear && requests.length % 2) {
                hear(timing);
            } else if (hear) {
                setImmediate(() => hear(timing));
            }

            clock.now += late;

            return new Response(found.data.slice(from, to + 1), { status: 206, headers: { "Content-Range": `bytes ${from}-${to}/${found.bytes}` } });
        }

        // (All of it, as a stream of 16 KB pieces, each taking its time to come; cut off, if it's
        // to be, the once)
        const data = found.data;
        const cutAt = cut;
        let at = 0;

        cut = null;
        clock.now += rtt;

        return new Response(new ReadableStream({
            pull(controller) {
                if (at >= data.length) {
                    controller.close();

                    return;
                }

                if (cutAt !== null && at >= cutAt) {
                    controller.error(new TypeError("network error"));

                    return;
                }

                onPiece(request, at);
                controller.enqueue(data.slice(at, at + 16 * KB));
                clock.now += (Math.min(16 * KB, data.length - at) / speed) * 1000;
                at += 16 * KB;
            },
            cancel() {
                request.cancelledAt = at;
            },
        }, { highWaterMark: 0 }), { status: 200 });
    };

    // (Another downloader on the same site: the page loaded again)
    const another = () => new Fetcher({
        base: BASE,
        fetch,
        caches,
        now: () => clock.now,
        sleep: async (ms) => {
            clock.now += Math.max(ms, 1);
            await new Promise((resolve) => setImmediate(resolve));
        },
        digest: (bytes) => crypto.subtle.digest("SHA-256", bytes),
        connection,
        tell,
        timings: (listen) => {
            hear = timed ? listen : null;

            return timed;
        },
    });
    const fetcher = another();

    const kept = (path) => stores.get("pellagos-assets-v2")?.get(new URL(`${path}?h=${files.find((each) => each.path === path)?.hash}`, BASE).href);

    return { fetcher, another, clock, requests, kept, stores, puts };
}

const bytesOf = async (blob) => new Uint8Array(await blob.arrayBuffer());

describe("the downloader's controller", () => {
    it("starts slower playing together than alone, and moves from one to the other", () => {
        const controller = new Controller();

        assert.equal(controller.rate, PACING.start.alone);
        controller.setTogether(true);
        assert.equal(controller.rate, PACING.start.together);
        assert.equal(new Controller({ together: true }).rate, PACING.start.together);
    });

    it("adds to the rate while the round trip stays at its least, and halves it as soon as it grows, waiting a round trip", () => {
        const controller = new Controller({ together: true });

        for (let k = 0; k < 5; k++) {
            controller.sample({ at: k * 1000, rtt: 50 });
        }

        assert.equal(controller.rate, PACING.start.together + 5 * PACING.step);
        assert.equal(controller.base, 50);

        // (One answer late: the page busy as likely as the link queueing, so nothing changes)
        const before = controller.rate;

        controller.sample({ at: 5000, rtt: 300 });
        assert.equal(controller.queueing, 0);
        assert.equal(controller.rate, before + PACING.step);

        // (Late three times running, by 60 ms at the least: queueing over the target)
        controller.sample({ at: 6000, rtt: 110 });
        assert.equal(controller.queueing, 0, "the least of the last three is still 50");
        controller.sample({ at: 7000, rtt: 120 });
        assert.equal(controller.queueing, 60);
        assert.equal(controller.rate, (before + 2 * PACING.step) / 2);
        assert.equal(controller.wait(7000), 120, "a round trip before the next part");

        // (Between half the target and the target: held as it is)
        const held = controller.rate;

        controller.sample({ at: 8000, rtt: 70 });
        assert.equal(controller.rate, held);

        // (Back down: recovering)
        controller.sample({ at: 9000, rtt: 52 });
        assert.equal(controller.rate, held + PACING.step);
    });

    it("halves the rate when the joined game's playout is strained, whatever the round trip", () => {
        const controller = new Controller({ together: true });

        controller.sample({ at: 0, rtt: 50, strained: true });
        assert.equal(controller.rate, PACING.start.together / 2);
    });

    it("never goes slower than its least, nor over its share of what the link carries: half playing together, 80% alone", () => {
        const together = new Controller({ together: true });

        for (let k = 0; k < 20; k++) {
            together.sample({ at: k, rtt: 50 + k * 100 });
        }

        assert.equal(together.rate, PACING.least);

        together.delivered({ bytes: 400 * KB, ms: 1000 });

        for (let k = 0; k < 50; k++) {
            together.sample({ at: 10000 + k, rtt: 50 });
        }

        assert.equal(together.rate, 200 * KB);

        const alone = new Controller();

        alone.delivered({ bytes: 400 * KB, ms: 1000 });
        assert.equal(alone.rate, 320 * KB);
    });

    it("takes the least round trip from the last minute only", () => {
        const controller = new Controller({ together: true });

        controller.sample({ at: 0, rtt: 20 });
        controller.sample({ at: 30000, rtt: 80 });
        assert.equal(controller.base, 20);
        controller.sample({ at: 61000, rtt: 80 });
        assert.equal(controller.base, 80);
        assert.equal(controller.queueing, 0);
    });

    it("holds off while something's so, but no longer than it's allowed", async () => {
        const { fetcher, clock } = world();

        fetcher.hold("joining", { for: 5000, until: () => false, most: 30000 });
        clock.now = 29000;
        assert.deepEqual(fetcher.quiet, ["joining"]);
        clock.now = 30000;
        assert.deepEqual(fetcher.quiet, []);
    });

    it("alone, follows what the link carries up again as well as down: a part held up half a minute doesn't slow all that come after it", () => {
        const controller = new Controller();

        controller.sent(0, 256 * KB);
        controller.delivered({ bytes: 256 * KB, ms: 30000 });
        assert.equal(controller.rate, PACING.least);

        // (The next as quick as the link is: the rate back to what it began at, no faster, and the
        // one after it spaced by that, not by the slow one's)
        controller.sent(30000, 256 * KB);
        assert.equal(controller.wait(30000), 16000);
        controller.delivered({ bytes: 256 * KB, ms: 20 });
        assert.equal(controller.rate, PACING.start.alone);
        assert.equal(controller.wait(30000), 250);

        // (A link that's truly slow is kept to its share, as ever)
        const slow = new Controller();

        for (let k = 0; k < 10; k++) {
            slow.delivered({ bytes: 100 * KB, ms: 1000 });
        }

        assert.equal(slow.rate, 80 * KB);

        // (Playing together, only the round trips add to it)
        const together = new Controller({ together: true });

        together.delivered({ bytes: 256 * KB, ms: 30000 });
        together.delivered({ bytes: 256 * KB, ms: 20 });
        assert.equal(together.rate, PACING.least);
    });

    it("sizes parts by what the link carries in a moment playing together, the largest alone; and spaces them to keep to the rate", () => {
        const together = new Controller({ together: true });

        assert.equal(together.partSize, PACING.part.least);
        together.delivered({ bytes: 2048 * KB, ms: 1000 });
        assert.equal(together.partSize, Math.round((2048 * KB * PACING.part.time) / 1000));
        together.delivered({ bytes: 100 * 1024 * KB, ms: 1000 });
        assert.equal(together.partSize, PACING.part.most);
        assert.equal(new Controller().partSize, PACING.part.most);

        const spaced = new Controller({ together: true });

        spaced.sent(1000, 64 * KB);
        assert.equal(spaced.wait(1000), 500, "64 KB at 128 KB/s");
        assert.equal(spaced.wait(1600), 0);
    });
});

describe("the downloader", () => {
    it("fetches a file a part at a time, checks it, keeps it where the service worker keeps the catalog's, and hands it over", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);
        const { fetcher, requests, kept } = world({ files: [dragon] });
        const blob = await fetcher.want(dragon, "soon");

        assert.deepEqual(await bytesOf(blob), dragon.data);
        assert.equal(blob.type, "model/gltf-binary");
        assert.deepEqual(requests.map(({ from, to }) => [from, to]), [[0, 256 * KB - 1], [256 * KB, 512 * KB - 1], [512 * KB, 600 * KB - 1]]);
        assert.deepEqual(new Uint8Array(await kept(dragon.path).arrayBuffer()), dragon.data);
        assert.equal(fetcher.done, 1);
        assert.equal(fetcher.fetched, dragon.bytes);
        assert.equal(fetcher.status.current, null);
    });

    it("doesn't fetch a file that's kept already", async () => {
        const dragon = file("models/dragon.glb", 100 * KB);
        const { fetcher, requests } = world({ files: [dragon] });

        await fetcher.want(dragon);
        assert.deepEqual(await bytesOf(await fetcher.want(dragon)), dragon.data);
        assert.equal(requests.length, 1);
    });

    it("takes how fast each part came from the browser's timing of it, not from when a busy page heard of it", async () => {
        const dragon = file("models/dragon.glb", 2048 * KB);

        // (The page busy drawing: each part heard of 2 s after it's all here, 300 ms after it's
        // asked for; alone, the link seems an eighth as fast, and the rate's 80% of that)
        const busy = world({ files: [dragon], late: 2000 });

        await busy.fetcher.want(dragon);
        assert.ok(busy.fetcher.controller.throughput < 120 * KB, `${Math.round(busy.fetcher.controller.throughput / KB)} KB/s as heard`);

        // (The browser's own timings: the link as fast as it is, the rate kept to it)
        const timed = world({ files: [dragon], late: 2000, timed: true });

        await timed.fetcher.want(dragon);
        await new Promise((resolve) => setImmediate(resolve));
        assert.ok(timed.fetcher.controller.throughput > 800 * KB, `${Math.round(timed.fetcher.controller.throughput / KB)} KB/s as timed`);
        assert.ok(timed.fetcher.controller.rate > 640 * KB, `${Math.round(timed.fetcher.controller.rate / KB)} KB/s`);
        // (Every part matched with its timing, whichever came first)
        assert.deepEqual([timed.fetcher.parts.length, timed.fetcher.timings.length], [0, 0]);
    });

    it("playing together, keeps to the rate: small parts, spaced out", async () => {
        const dragon = file("models/dragon.glb", 256 * KB);
        const { fetcher, requests, clock } = world({ files: [dragon] });

        fetcher.together = true;
        await fetcher.want(dragon);

        // 128 KB/s from the start, never over half what the parts came at (about 400 KB/s, with
        // the round trip), in parts of 32 KB, the least: each at least 32 KB / 200 KB/s after the last
        assert.ok(requests.length >= 8, `${requests.length} parts`);
        assert.ok(clock.now >= 1500, `${clock.now} ms for 256 KB at about 128 KB/s`);

        for (const [k, request] of requests.entries()) {
            assert.equal(request.to - request.from + 1, PACING.part.least);

            if (k > 0) {
                assert.ok(request.at - requests[k - 1].at >= 160, `part ${k}: ${request.at - requests[k - 1].at} ms after the last`);
            }
        }
    });

    it("fetches the most wanted first: a file wanted now takes over at the next part, and the one stopped carries on from where it got to", async () => {
        const dragon = file("models/dragon.glb", 1024 * KB);
        const wyvern = file("models/wyvern.glb", 300 * KB);
        let wyvernWanted;
        const { fetcher, requests } = world({
            files: [dragon, wyvern],
            onRequest: (_, count) => {
                if (count === 2) {
                    wyvernWanted = fetcher.want(wyvern, "now");
                }
            },
        });

        const dragonWanted = fetcher.want(dragon, "later");
        const seen = [];
        const watching = setInterval(() => fetcher.status.current && seen.push(fetcher.status.current), 0);

        assert.deepEqual(await bytesOf(await dragonWanted), dragon.data);
        assert.deepEqual(await bytesOf(await wyvernWanted), wyvern.data);
        clearInterval(watching);
        assert.ok(seen.length > 0 && seen.every((current) => Object.keys(current).join() === "path,received,bytes"), "what it's fetching, how far it's got (not its parts)");
        assert.deepEqual(requests.map(({ path, from }) => [path, from / KB]), [
            ["models/dragon.glb", 0],
            ["models/dragon.glb", 256],
            ["models/wyvern.glb", 0],
            ["models/wyvern.glb", 256],
            ["models/dragon.glb", 512],
            ["models/dragon.glb", 768],
        ]);
    });

    it("hears of a file wanted twice once, raised to the more wanted", async () => {
        const dragon = file("models/dragon.glb", 300 * KB);
        const wyvern = file("models/wyvern.glb", 300 * KB);
        const { fetcher, requests } = world({ files: [dragon, wyvern] });

        fetcher.hold("test");

        const first = fetcher.want(wyvern, "soon");
        const later = fetcher.want(dragon, "later");
        const again = fetcher.want(dragon, "now");

        assert.equal(later, again);

        // (Both queued, then let go)
        await new Promise((resolve) => setImmediate(resolve));
        fetcher.release("test");
        await Promise.all([first, later]);
        assert.deepEqual(requests.map(({ path }) => path), ["models/dragon.glb", "models/dragon.glb", "models/wyvern.glb", "models/wyvern.glb"]);
    });

    it("drops a file no longer wanted (heard of as null), carrying on from its parts if it's wanted again", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);
        const { fetcher, requests } = world({
            files: [dragon],
            onRequest: (_, count) => {
                if (count === 2) {
                    fetcher.drop(dragon);
                }
            },
        });

        assert.equal(await fetcher.want(dragon), null);
        assert.deepEqual(await bytesOf(await fetcher.want(dragon)), dragon.data);
        assert.deepEqual(requests.map(({ from }) => from / KB), [0, 256, 512]);
    });

    it("keeps a file's parts as they come, so the page loaded again carries on from where it got to (all of them there, fetching nothing); lets go of them once it's all here", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);
        const parts = (stores) => [...(stores.get("pellagos-parts-v1")?.keys() ?? [])];
        const address = new URL(`${dragon.path}?h=${dragon.hash}`, BASE).href;

        for (const { closedAt, fetched } of [{ closedAt: 2, fetched: 88 * KB }, { closedAt: 3, fetched: 0 }]) {
            const { fetcher, another, requests, stores, kept } = world({
                files: [dragon],
                onRequest: (_, count) => {
                    if (count === closedAt) {
                        fetcher.drop(dragon);
                    }
                },
            });

            // (The page closed as a part comes: the parts that came kept, that one too)
            assert.equal(await fetcher.want(dragon), null);

            while (fetcher.running) {
                await new Promise((resolve) => setImmediate(resolve));
            }

            assert.deepEqual(parts(stores), [0, 256, 512].slice(0, closedAt).map((at) => `${address}&part=${at * KB}`));

            const again = another();

            assert.deepEqual(await bytesOf(await again.want(dragon)), dragon.data);
            assert.deepEqual(requests.map(({ from }) => from / KB), [0, 256, 512]);
            assert.equal(again.fetched, fetched);
            assert.deepEqual(new Uint8Array(await kept(dragon.path).arrayBuffer()), dragon.data);
            assert.deepEqual(parts(stores), []);
        }
    });

    it("lets go of parts kept that aren't the file its hash says, and fetches it afresh", async () => {
        const dragon = file("models/dragon.glb", 100 * KB);
        const { fetcher, requests, stores } = world({ files: [dragon] });
        const address = new URL(`${dragon.path}?h=${dragon.hash}`, BASE).href;

        // (All of it there, but not the file: zeros, say)
        await (await fetcher.caches.open("pellagos-parts-v1")).put(`${address}&part=0`, new Response(new Uint8Array(100 * KB)));

        await assert.rejects(fetcher.want(dragon), /isn't the file its hash says/);
        assert.equal(requests.length, 0);
        assert.deepEqual([...stores.get("pellagos-parts-v1").keys()], []);
        assert.deepEqual(await bytesOf(await fetcher.want(dragon)), dragon.data);
        assert.equal(requests.length, 1);
    });

    it("hurries a file the player's waiting for: fetched at a quiet time, before the rest, and alone as fast as the link goes; saying how much of it's here as it comes", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);
        const wyvern = file("models/wyvern.glb", 300 * KB);
        const here = [];
        let last = 0;
        const { fetcher, requests, clock } = world({
            files: [dragon, wyvern],
            onPiece: () => {
                here.push(fetcher.received(dragon));
                last = clock.now;
            },
        });

        fetcher.hold("joining");

        const wanted = fetcher.want(wyvern, "now");
        const hurried = fetcher.want(dragon, "soon", { hurry: true });

        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(fetcher.status.hurried, 1);
        assert.deepEqual(await bytesOf(await hurried), dragon.data);

        // (Only the hurried one at the quiet time, as fast as it comes: its last 16 KB a round
        // trip and the time the 592 KB before it take at 1 MB/s after it was asked for, with no
        // waiting between)
        assert.deepEqual(requests.map(({ path }) => path), ["models/dragon.glb"]);
        assert.deepEqual(here.slice(0, 4), [0, 16 * KB, 32 * KB, 48 * KB]);
        assert.equal(here.length, Math.ceil(600 / 16));
        assert.ok(Math.abs(last - requests[0].at - (50 + (592 / 1024) * 1000)) < 1, `${last - requests[0].at} ms`);
        assert.equal(fetcher.received(dragon), 0, "nothing in hand once it's here and handed over");

        // (The rest once the quiet time's over)
        const after = clock.now;

        fetcher.release("joining");
        await wanted;
        assert.ok(requests.at(-1).at >= after);
        assert.equal(requests.at(-1).path, "models/wyvern.glb");
    });

    it("asks for a file the player's waiting for whole, alone, in one request with no Range, so the server sends it compressed; kept as it comes, checked, and handed over", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);
        const address = new URL(`${dragon.path}?h=${dragon.hash}`, BASE).href;
        const parts = (stores) => [...(stores.get("pellagos-parts-v1")?.keys() ?? [])];
        const keptAt = [];
        const { fetcher, requests, stores, kept, puts } = world({ files: [dragon], onPiece: (_, at) => at === 592 * KB && keptAt.push(...parts(stores)) });

        assert.deepEqual(await bytesOf(await fetcher.want(dragon, "soon", { hurry: true })), dragon.data);

        // (One request, saying it's the downloader's for the whole of it: no part asked for)
        assert.equal(requests.length, 1);
        assert.equal(requests[0].whole, true);
        assert.equal(requests[0].from, undefined);

        // (What came kept a part's worth at a time, 256 KB, as parts are; let go of once it's all
        // here, checked and kept whole)
        assert.deepEqual(keptAt, [`${address}&part=0`, `${address}&part=${256 * KB}`]);
        assert.deepEqual(parts(stores), []);
        assert.deepEqual(new Uint8Array(await kept(dragon.path).arrayBuffer()), dragon.data);
        assert.equal(fetcher.done, 1);
        assert.equal(fetcher.fetched, 600 * KB);

        // (The last of it never kept as a part: all here, it's kept whole at once)
        assert.deepEqual(puts, [`${address}&part=0`, `${address}&part=${256 * KB}`, address]);
    });

    it("keeps to parts for whatever isn't waited for, for everything while playing together, and for a file some of which is here", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);

        // (Wanted, not waited for: a part at a time, however wanted)
        for (const priority of ["now", "soon", "later"]) {
            const { fetcher, requests } = world({ files: [dragon] });

            assert.deepEqual(await bytesOf(await fetcher.want(dragon, priority)), dragon.data);
            assert.deepEqual(requests.map(({ from, whole }) => [from / KB, whole]), [[0, undefined], [256, undefined], [512, undefined]]);
        }

        // (Waited for, playing together: parts, kept to the rate, the game's own link first)
        const together = world({ files: [dragon] });

        together.fetcher.together = true;
        assert.deepEqual(await bytesOf(await together.fetcher.want(dragon, "now", { hurry: true })), dragon.data);
        assert.ok(together.requests.length > 3);
        assert.ok(together.requests.every(({ from, whole }) => from !== undefined && !whole));

        // (Some of it here already, fetched before the player came to wait: the rest in parts, from
        // there, not all of it again)
        const begun = world({
            files: [dragon],
            onRequest: (_, count) => {
                if (count === 2) {
                    begun.fetcher.want(dragon, "soon", { hurry: true });
                }
            },
        });

        assert.deepEqual(await bytesOf(await begun.fetcher.want(dragon, "soon")), dragon.data);
        assert.deepEqual(begun.requests.map(({ from, whole }) => [from / KB, whole]), [[0, undefined], [256, undefined], [512, undefined]]);
        assert.equal(begun.fetcher.fetched, 600 * KB);
    });

    it("carries on a part at a time, from what arrived, when a file asked for whole is cut off", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);
        const { fetcher, requests, kept, stores } = world({ files: [dragon], cut: 304 * KB });

        assert.deepEqual(await bytesOf(await fetcher.want(dragon, "now", { hurry: true })), dragon.data);

        // (Whole first; cut off 304 KB in, the rest asked for in parts from there, a little later:
        // nothing that arrived fetched again)
        assert.deepEqual(requests.map(({ from, to, whole }) => [whole ?? false, from, to]), [[true, undefined, undefined], [false, 304 * KB, 560 * KB - 1], [false, 560 * KB, 600 * KB - 1]]);
        assert.ok(requests[1].at - requests[0].at >= 2000, "tried again after a wait, as a part that failed is");
        assert.equal(fetcher.fetched, 600 * KB);
        assert.equal(fetcher.failed, 0);
        assert.deepEqual(new Uint8Array(await kept(dragon.path).arrayBuffer()), dragon.data);
        assert.deepEqual([...stores.get("pellagos-parts-v1").keys()], []);
    });

    it("carries a file asked for whole on from what was kept of it, the page loaded again before it had all come", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);
        const address = new URL(`${dragon.path}?h=${dragon.hash}`, BASE).href;
        const { fetcher, another, requests, stores, kept } = world({
            files: [dragon],
            // (The page closed 400 KB in)
            onPiece: (_, at) => at === 400 * KB && fetcher.drop(dragon),
        });

        assert.equal(await fetcher.want(dragon, "now", { hurry: true }), null);

        while (fetcher.running) {
            await new Promise((resolve) => setImmediate(resolve));
        }

        // (No more of it read once it's no longer wanted; what had come kept: a part's worth, and
        // the rest of what came)
        assert.equal(requests.length, 1);
        assert.equal(requests[0].cancelledAt, 416 * KB);
        assert.deepEqual([...stores.get("pellagos-parts-v1").keys()], [`${address}&part=0`, `${address}&part=${256 * KB}`]);
        assert.equal(fetcher.received(dragon), 416 * KB);

        // (The page loaded again: carried on in parts from there, waited for or not)
        const again = another();

        assert.deepEqual(await bytesOf(await again.want(dragon, "now", { hurry: true })), dragon.data);
        assert.deepEqual(requests.slice(1).map(({ from, to, whole }) => [whole ?? false, from, to]), [[false, 416 * KB, 600 * KB - 1]]);
        assert.equal(again.fetched, 184 * KB);
        assert.deepEqual(new Uint8Array(await kept(dragon.path).arrayBuffer()), dragon.data);
        assert.deepEqual([...stores.get("pellagos-parts-v1").keys()], []);
    });

    it("reads a file asked for whole slowly once the player's stopped waiting for it, and not at all at a quiet time", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);
        const { fetcher, requests, clock } = world({
            files: [dragon],
            onPiece: (_, at) => {
                if (at === 96 * KB) {
                    fetcher.calm(dragon);
                    fetcher.hold("joining", { for: 5000 });
                }
            },
        });

        assert.deepEqual(await bytesOf(await fetcher.want(dragon, "now", { hurry: true })), dragon.data);
        assert.equal(requests.length, 1);
        assert.ok(clock.now >= 5000, `${clock.now} ms: the quiet time waited out before the rest was read`);
    });

    it("no longer hurries a file the player's stopped waiting for (calm): it waits out a quiet time with the rest", async () => {
        const dragon = file("models/dragon.glb", 600 * KB);
        const { fetcher, requests, clock } = world({ files: [dragon] });

        fetcher.hold("joining");

        const wanted = fetcher.want(dragon, "now", { hurry: true });

        fetcher.calm(dragon);

        while (clock.now < 5000) {
            await new Promise((resolve) => setImmediate(resolve));
        }

        assert.deepEqual(requests, []);
        fetcher.release("joining");
        await wanted;
        assert.equal(requests.length, 3);
    });

    it("keeps a file without handing it over: one kept already not read again, nor fetched; false for one that can't be had", async () => {
        const dragon = file("models/dragon.glb", 300 * KB);
        const told = [];
        const { fetcher, requests, kept } = world({ files: [dragon], tell: (message) => told.push(message) });

        assert.equal(await fetcher.keep(dragon, "soon"), true);
        assert.ok(kept(dragon.path));
        assert.equal(requests.length, 2);

        assert.equal(await fetcher.keep(dragon, "soon"), true);
        assert.equal(requests.length, 2);
        assert.equal(await fetcher.keep(file("models/missing.glb", 100), "now"), false);

        // (The service worker told each time it was kept or found kept, so it's let go of last)
        const url = new URL(`${dragon.path}?h=${dragon.hash}`, BASE).href;

        assert.deepEqual(told, [{ kind: "used", urls: [url] }, { kind: "used", urls: [url] }]);
    });

    it("tells the service worker of a file read from what's kept, as used", async () => {
        const dragon = file("models/dragon.glb", 100 * KB);
        const told = [];
        const { fetcher } = world({ files: [dragon], tell: (message) => told.push(message) });

        await fetcher.want(dragon);
        await fetcher.want(dragon);
        assert.equal(told.length, 2);
        assert.ok(told.every(({ kind, urls }) => kind === "used" && urls[0].includes(dragon.hash)));
    });

    it("fetches nothing at quiet times: until released, for a while, and until something's so", async () => {
        const dragon = file("models/dragon.glb", 100 * KB);
        const { fetcher, requests, clock } = world({ files: [dragon] });
        let settled = false;

        fetcher.hold("joining");
        fetcher.hold("starting", { for: 10000 });
        fetcher.hold("settling", { for: 5000, until: () => settled });

        const wanted = fetcher.want(dragon);

        await new Promise((resolve) => setImmediate(resolve));
        assert.deepEqual(fetcher.quiet, ["joining", "starting", "settling"]);

        while (clock.now < 20000) {
            await new Promise((resolve) => setImmediate(resolve));
        }

        assert.deepEqual(requests, []);
        assert.deepEqual(fetcher.quiet, ["joining", "settling"]);

        fetcher.release("joining");
        settled = true;
        await wanted;
        assert.deepEqual(fetcher.quiet, []);
        assert.ok(requests[0].at >= 20000);
    });

    it("slows when the round trip grows while it downloads, playing together", async () => {
        const dragon = file("models/dragon.glb", 512 * KB);
        const { fetcher, requests } = world({
            files: [dragon],
            onRequest: (request, count) => {
                // (Round trips heard as it goes: the least, then queueing behind the download)
                fetcher.measure(count < 3 ? 40 : 200);
            },
        });

        fetcher.together = true;
        await fetcher.want(dragon);

        const late = requests.slice(-3);

        assert.equal(fetcher.controller.rate, PACING.least);
        assert.ok(late[2].at - late[1].at >= 1000, `${late[2].at - late[1].at} ms between the last parts`);
    });

    it("asks for a round trip to be measured every 2 s while downloading together", async () => {
        const dragon = file("models/dragon.glb", 512 * KB);
        const { fetcher, clock } = world({ files: [dragon] });
        const probed = [];

        fetcher.together = true;
        fetcher.probe = () => probed.push(clock.now);
        await fetcher.want(dragon);

        assert.ok(probed.length >= 2, `${probed.length} probes over ${clock.now} ms`);
        assert.ok(probed.every((at, k) => k === 0 || at - probed[k - 1] >= PACING.probe));
    });

    it("reads the whole file slowly from a server that doesn't serve parts, keeping to the rate", async () => {
        const dragon = file("models/dragon.glb", 512 * KB);
        const { fetcher, requests, clock } = world({ files: [dragon], ranges: false });

        fetcher.together = true;
        assert.deepEqual(await bytesOf(await fetcher.want(dragon)), dragon.data);
        assert.equal(requests.length, 1);
        assert.ok(clock.now >= 3000, `${clock.now} ms for 512 KB at 128 KB/s`);
    });

    it("neither keeps nor hands over a file that isn't what its hash says", async () => {
        const dragon = { ...file("models/dragon.glb", 100 * KB), hash: "0123456789" };
        const { fetcher, kept } = world({ files: [dragon] });

        await assert.rejects(fetcher.want(dragon), /isn't the file its hash says/);
        assert.equal(kept(dragon.path), undefined);
        assert.equal(fetcher.failed, 1);
    });

    it("gives up on a file that isn't there at once, and on one it can't reach after a few tries", async () => {
        const { fetcher, requests } = world();

        await assert.rejects(fetcher.want({ path: "models/nowhere.glb", hash: "0123456789", bytes: 10 }), /nowhere\.glb \(404\)/);
        assert.equal(requests.length, 1);

        const dragon = file("models/dragon.glb", 100 * KB);
        const offline = world({ files: [dragon] });

        offline.clock.offline = true;
        await assert.rejects(offline.fetcher.want(dragon), /Failed to fetch/);
        assert.equal(offline.requests.length, 3);
        assert.ok(offline.requests[2].at - offline.requests[0].at >= 6000, "waiting longer each time");
    });

    it("fetches only what's wanted now when the player saves data, or the link's 2G", async () => {
        const dragon = file("models/dragon.glb", 100 * KB);

        for (const connection of [{ saveData: true }, { effectiveType: "2g" }, { effectiveType: "slow-2g" }]) {
            const { fetcher, requests } = world({ files: [dragon], connection });

            assert.equal(fetcher.thrifty, true);
            assert.equal(await fetcher.want(dragon, "soon"), null);
            assert.equal(requests.length, 0);
            assert.deepEqual(await bytesOf(await fetcher.want(dragon, "now")), dragon.data);
        }

        assert.equal(world({ connection: { effectiveType: "4g" } }).fetcher.thrifty, false);
    });
});

describe("the downloader in debug mode's overlay (downloadLine)", () => {
    it("says what it's fetching and how far it's got, its rate and the link's, the queueing it sees, what's queued, and why it's quiet", async () => {
        const dragon = file("models/beasts/dragon.glb", 512 * KB);
        const { fetcher } = world({ files: [dragon] });

        assert.equal(downloadLine(fetcher.status), "Downloads idle  1024 KB/s alone  0 queued, 0 done (0 B)");

        fetcher.together = true;
        fetcher.measure(50);
        fetcher.measure(90);
        fetcher.measure(95);
        fetcher.measure(100);
        fetcher.hold("joining");

        try {
            fetcher.want(dragon);
            await new Promise((resolve) => setImmediate(resolve));

            const status = fetcher.status;

            assert.equal(downloadLine(status), "Downloads idle  112 KB/s together  queueing 40 ms over 50  1 queued, 0 done (0 B)  quiet: joining");
            assert.equal(
                downloadLine({ ...status, current: { path: "models/beasts/dragon.glb", received: 128 * KB, bytes: 512 * KB }, throughput: 400 * KB, quiet: [], thrifty: true, done: 2, failed: 1, fetched: 1.5 * 1024 * KB }),
                "Downloads dragon.glb 25%  112 KB/s of 400 KB/s together  queueing 40 ms over 50  1 queued, 2 done, 1 failed (1.5 MB)  saving data",
            );
        } finally {
            fetcher.release("joining");
        }
    });
});
