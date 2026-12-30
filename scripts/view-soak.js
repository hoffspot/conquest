// A replicated world's soak (generated/multiplayer_scaling_plan.md 3-30): a real world server
// (server/world-server.js) with one world played the replicated way, and players in Node who
// hold no copy of it: each is sent views and plays from them alone (core/bot.js ViewBot: a
// mirror of what its frames tell, its own hero steered by what they say of them, a foe the
// mirror shows gone for). They come in as the game does (app/servers.js ServerClient: /enter,
// then the play socket, its frames as bytes), all of them in one process of their own.
//
// It says what the world's views cost and whether they held: each player's frames and bytes a
// second, whom their mirror knew of, how evenly the frames came, and whether any mirror was told
// what couldn't be so (its faults); and, as the world server's soak does (scripts/server-soak.js),
// whether the steps' 99th percentile stayed under a step's time each minute, the world kept its
// pace, its memory kept flat after the first hour, and every player stayed in.
//
//     npm run soak:view                                  # 10 minutes, 8 players
//     npm run soak:view -- --players 25 --minutes 10     # the nightly's other run
//     npm run soak:view -- --players 50 --minutes 30     # the plan's, on the owner's Mac
//     npm run soak:view -- --seed 7 --json               # another world; the report as JSON
//
//     --fights     the players start field battles too (they come in as the world's owners)
//     --report-bytes
//                  frames over the plan's 20 KB a second a player are said and don't fail it
//                  (the nightly's: .github/workflows/scale.yml)
//     --one-town   everyone human, in the humans' town (as it is without: each by their own
//                  people's town, the peoples in turn)
//     --storm      a join storm first: everyone but one out of the world, and all saying hello
//                  again within a second; no step of the world's may go over its 50 ms, and
//                  everyone must have their view again (gate (b)'s: server/access/gate.js)
//     --strangers  with --storm: the storm's players have never been in the world (let in at
//                  the door and no further till then), so the ground they come to stand on
//                  hasn't been made for them: the storm that failed in lockstep with them spread
//     --feed-pace second | frame
//                  the server's `feedPace` setting: the summary and who's come held to so many
//                  bytes a second for each player (as it ships, so what's played without this),
//                  or a frame's worth a frame
//     --feed-thread own | world
//                  the server's `feedThread` setting: the frames made on a thread of their own
//                  (server/feed-worker.js; the scaling plan's 4-12; as it ships, so what's
//                  played without this), or on the world's own thread
//
// With more in a world than a world takes (8), the server is opened with that limit raised, as
// the world server's soak raises it: an option of WorldServer.open, which no setting or request
// can give a server that's run as one.
//
// Writes the report to test-results/view-soak/report.json. Exits 1 if it fails.

import { fork } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { addressOf, KnownServers, ServerClient } from "../client/js/app/servers.js";
import { STEP_MS } from "../client/js/core/battle.js";
import { ViewBot } from "../client/js/core/bot.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { WorldServer } from "../server/world-server.js";
import { judge, limitsFor, loopOf, SERVER_SOAK, stayed, viewsOf, watched } from "./server-soak.js";

export const VIEW_SOAK = Object.freeze({
    // The most bytes a second a player's frames may come to, on the mean over the run and the
    // players (the plan's budget for a client: 20 KB a second)
    bytes: 20 * 1024,
    // The least of the world's steps, from a player's first frame to their last, that a frame
    // must have come for (the rest held back for a link that fell behind: core/viewfeed.js LAG)
    frames: 0.5,
    // One told to wait as they come in (too many from the one address in a minute) waits this
    // long (ms) and asks again, this many times at the most
    wait: 2000,
    waits: 90,
    // How long the first in has to be welcomed and make their copy of the ground (ms)
    made: 60000,
    // A join storm (--storm): how long the world's left to settle with everyone in before it
    // (`settle`, ms: their ground made), how long those of the storm are out (`gone`), the time
    // they all say hello again within (`over`), how long each has to be sent a frame (`back`),
    // how long after the world's steps are still counted as the storm's (`after`), and a step's
    // line (seconds: its own 50 ms)
    storm: Object.freeze({ settle: 20000, gone: 3000, over: 1000, back: 60000, after: 5000, line: 0.05 }),
});

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPORT = path.join(ROOT, "test-results/view-soak/report.json");

// (The game's localStorage, in the players' process: nothing kept)
const memory = () => {
    const kept = new Map();

    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) };
};

// --- The players, all in one process of their own (--join-view) ---

async function playViews({ port, world, key, players, fights, strangers = false }) {
    const bots = [];
    // (One world for all their mirrors' battles to stand in: never stepped, so it's shared)
    const worlds = new Map();
    const build = ({ seed, race }) => worlds.get(`${seed}:${race}`) ?? worlds.set(`${seed}:${race}`, buildWorld({ seed, race })).get(`${seed}:${race}`);

    // One of them in: their link opened and their hello said, with a bot of their own to take
    // what comes back (again, in a storm: the link and the bot before let go of)
    const join = async (one) => {
        const turn = ++one.turn;
        // (The link a game's, and its hello a replicated game's: said by it. What comes back is
        // the bot's to take, not a game's)
        const { link } = await one.client.play({
            world,
            session: one.session,
            netcode: "replicated",
            character: { hero: { name: one.name, race: one.race, weapon: "sword", boots: false, shape: {}, look: {} } },
            onClosed: (reason) => (one.closed = turn === one.turn ? reason : one.closed),
            onDrop: () => (one.dropped = turn === one.turn ? true : one.dropped),
        });
        const bot = new ViewBot({ send: (text) => link.data(text), seed: one.seed, fights, clock: () => performance.now(), build });

        link.onData = (text) => bot.hear(text);
        link.onBinary = (data) => bot.frame(new Uint8Array(data));
        link.onLost = () => (one.lost += turn === one.turn ? 1 : 0);
        link.onFound = () => {};
        one.link = link;
        one.bot = bot;
    };

    for (const { name, race, seed } of players) {
        const servers = new KnownServers(memory());
        const client = new ServerClient(servers.remember(addressOf(`127.0.0.1:${port}`)), { servers, secure: false });
        // (All from the one address, which the server lets ask after it only so often a minute
        // (api.js STATUS_PER_MINUTE): one told to wait does, as a game would, and asks again)
        let entered = null;

        for (let tries = 0; !entered; tries++) {
            try {
                entered = await client.enter({ world, key });
            } catch (error) {
                if (error?.error !== "wait" || tries >= VIEW_SOAK.waits) {
                    throw error;
                }

                await new Promise((resolve) => setTimeout(resolve, VIEW_SOAK.wait));
            }
        }

        const one = { name, race, seed, client, session: entered.session, turn: 0, closed: null, dropped: false, lost: 0, link: null, bot: null };

        // (Strangers, --strangers: all but the first let in at the door and no further, their
        // heroes never in the world till the storm)
        if (!strangers || bots.length === 0) {
            await join(one);
        }

        bots.push(one);

        // (The rest once the first has made their copy of the ground, as a game does as it loads:
        // it holds this process for seconds, more on a busy machine, and one being let in
        // meanwhile had their call given up on, "unreachable")
        for (const until = performance.now() + VIEW_SOAK.made; worlds.size === 0 && !one.closed && performance.now() < until; ) {
            await new Promise((resolve) => setTimeout(resolve, 20));
        }
    }

    // A join storm (--storm): everyone but the first (who keeps the world going) out, and, `gone`
    // later, all saying hello again within `over`, each in their turn of it. Answers once each
    // has a frame of their view again, or `back` has gone by: { asked, back, waits (ms, from
    // each one's hello to their first frame) }
    const storm = async ({ over, gone, back }) => {
        const out = bots.slice(1);
        const waits = [];
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

        // (Strangers have never been in: nothing to let go of, nor to wait out)
        for (const one of strangers ? [] : out) {
            one.turn++;
            one.link.close();
            one.bot = null;
        }

        await wait(strangers ? 0 : gone);

        const began = performance.now();

        await Promise.all(
            out.map(async (one, k) => {
                await wait((k * over) / out.length);

                const asked = performance.now();

                try {
                    await join(one);
                } catch (error) {
                    one.closed = `not let back in: ${error?.error ?? error?.message ?? error}`;

                    return;
                }

                while (one.bot.frames === 0 && performance.now() - began < back + over && !one.closed) {
                    await wait(20);
                }

                if (one.bot.frames > 0) {
                    waits.push(performance.now() - asked);
                }
            }),
        );

        return { asked: out.length, back: waits.length, waits };
    };

    let last = performance.now();

    setInterval(() => {
        const now = performance.now();

        for (const { bot } of bots) {
            bot?.tick(now - last);
        }

        last = now;
    }, SERVER_SOAK.tick);

    process.on("message", (message) => {
        if (message === "report") {
            process.send(bots.map(({ name, race, closed, dropped, lost, bot }) => ({ name, race, ...(bot?.report() ?? { viewer: true, gone: true }), closed, dropped, lost })));
        } else if (message?.storm) {
            storm(message.storm).then((stormed) => process.send({ stormed }));
        }
    });
    process.on("disconnect", () => process.exit(0));
    process.send("ready");
}

// The players' process: { report(): each one's, stop() }
async function viewers(options) {
    const child = fork(fileURLToPath(import.meta.url), ["--join-view", JSON.stringify(options)], { stdio: ["ignore", "inherit", "inherit", "ipc"] });
    let answer = null;
    let last = null;

    // (Behind the server for the machine's cores, as the players' own devices would be)
    try {
        os.setPriority(child.pid, SERVER_SOAK.nice);
    } catch {
        // (Not allowed here: they share the cores evenly)
    }

    child.on("message", (message) => {
        if (message !== "ready") {
            answer?.(message);
            answer = null;
        }
    });

    await new Promise((resolve, reject) => {
        child.once("message", resolve);
        child.once("exit", (code) => reject(new Error(`The players left (${code})`)));
    });

    return {
        async report() {
            if (child.exitCode !== null || !child.connected) {
                return (last ?? options.players).map((one) => ({ ...one, viewer: true, gone: true }));
            }

            last = await new Promise((resolve) => {
                answer = resolve;
                child.send("report");
                setTimeout(() => resolve(last), 5000);
            });

            return last ?? options.players.map((one) => ({ ...one, viewer: true, gone: true }));
        },
        // (A join storm played, playViews: what came of it, or null if the players are gone)
        async storm(how) {
            if (child.exitCode !== null || !child.connected) {
                return null;
            }

            return new Promise((resolve) => {
                answer = (message) => resolve(message?.stormed ?? null);
                child.send({ storm: how });
                setTimeout(() => resolve(null), how.gone + how.over + how.back + 10000);
            });
        },
        stop: () => child.kill(),
    };
}

/**
 * How a join storm went: the world's step histogram before it and after ({ bounds (seconds),
 * counts }: server-metrics.js histogramsOf), and what the players' process said of it ({ asked,
 * back, waits }). Returns { players (who came in together), back, steps (the world's while they
 * did), late (those of them over `line` seconds, a step's own time), waits: { mean, p95,
 * longest } (ms, from hello to the first frame), failures }. It fails if anyone wasn't back,
 * any step was late, or no step was counted.
 */
export function stormOf(before, after, answered, { line = VIEW_SOAK.storm.line } = {}) {
    const grown = after.counts.map((count, k) => count - (before.counts[k] ?? 0));
    const steps = grown.reduce((sum, count) => sum + count, 0);
    // (A bucket holds what's over the bound before it: those from the line's on are late)
    const late = grown.reduce((sum, count, k) => sum + (k > 0 && after.bounds[k - 1] >= line ? count : 0), 0);
    const waits = [...(answered?.waits ?? [])].sort((a, b) => a - b);
    const asked = answered?.asked ?? 0;
    const failures = [];

    if (!answered || waits.length < asked) {
        failures.push(answered ? `The join storm: ${waits.length} of ${asked} had their view again in time` : "The join storm: its players never said how it went");
    }

    if (late > 0) {
        failures.push(`The join storm: ${late} of the world's ${steps} steps took more than ${line * 1000} ms as they came in`);
    }

    if (steps === 0) {
        failures.push("The join storm: none of the world's steps were counted through it");
    }

    return {
        players: asked,
        back: waits.length,
        steps,
        late,
        waits: { mean: waits.length ? waits.reduce((sum, ms) => sum + ms, 0) / waits.length : 0, p95: waits.length ? waits[Math.min(waits.length - 1, Math.floor(waits.length * 0.95))] : 0, longest: waits.at(-1) ?? 0 },
        failures,
    };
}

/**
 * How a soak's players' views went (their reports: core/bot.js ViewBot report), added up:
 * { players, frames, bytes, bytesASecond (each player's frames, on the mean, by the world's own
 * time: 20 steps a second, over the steps their frames spanned), most (the dearest player's), worstSecond (the most bytes
 * that came to any one of them in any one second),
 * rate (the share of those steps a frame came for), known (whom a mirror knew of, on the mean),
 * faults, again (views told again), commands (done and refused), arrivals (the worst player's
 * 95th and 99th percentile between frames, and the longest: ms), failures }. It fails if a
 * player was never welcomed or sent no frame, a mirror was told what couldn't be so, a player's
 * own hero isn't in their mirror, bytes that weren't a frame came, too few of the steps had a
 * frame (`frames`), or the frames came to more than `bytes` a second each on the mean (`over`
 * says so either way; with `told`, that's said and isn't a failure).
 */
export function viewersOf(reports, { bytes = VIEW_SOAK.bytes, frames = VIEW_SOAK.frames, told = false } = {}) {
    const had = reports.filter((report) => report.viewer);
    const failures = [];
    const sum = (key) => had.reduce((all, report) => all + (report[key] ?? 0), 0);
    const perSecond = (report) => (report.steps ? (report.bytes / report.steps) * (1000 / STEP_MS) : 0);
    const steps = sum("steps");

    for (const report of had) {
        if (report.gone) {
            continue;
        }

        if (!report.me) {
            failures.push(`${report.name} was never welcomed${report.refused ? ` (refused: ${report.refused})` : ""}`);
        } else if (!report.frames) {
            failures.push(`${report.name} was sent no frame`);
        } else {
            if (report.faults) {
                failures.push(`${report.name}'s mirror was told ${report.faults} thing(s) that couldn't be so: ${report.lines?.[0] ?? ""}`);
            }

            if (report.unread) {
                failures.push(`${report.name} was sent ${report.unread} lot(s) of bytes that weren't a frame`);
            }

            if (!report.self && !report.kicked) {
                failures.push(`${report.name}'s own hero isn't among those its mirror knows of`);
            }

            if (report.frames < report.steps * frames) {
                failures.push(`${report.name} was sent a frame for ${report.frames} of ${report.steps} steps (${Math.round(frames * 100)}% at the least)`);
            }
        }
    }

    const mean = steps ? (sum("bytes") / steps) * (1000 / STEP_MS) : 0;

    if (mean > bytes && !told) {
        failures.push(`each player's frames came to ${(mean / 1024).toFixed(1)} KB a second on the mean (${(bytes / 1024).toFixed(0)} KB at the most)`);
    }

    const worst = (key) => Math.max(0, ...had.map((report) => report.arrivals?.[key] ?? 0));
    // (Whose worst second it was and where it fell; and the worst by the world's own seconds, whoever's)
    const came = had.reduce((most, report) => ((report.worstSecond ?? 0) > (most?.worstSecond ?? 0) ? report : most), null);
    const toldTo = had.reduce((most, report) => ((report.worstTold?.bytes ?? 0) > (most?.worstTold?.bytes ?? 0) ? report : most), null);

    return {
        players: had.length,
        frames: sum("frames"),
        bytes: sum("bytes"),
        bytesASecond: mean,
        over: mean > bytes,
        most: Math.max(0, ...had.map(perSecond)),
        // (The most that came to any one of them in any one second: gate (b)'s other line)
        worstSecond: Math.max(0, ...had.map((report) => report.worstSecond ?? 0)),
        worstCame: came ? { bytes: came.worstSecond, step: came.worstCameAt ?? -1, name: came.name } : null,
        worstTold: toldTo ? { ...toldTo.worstTold, name: toldTo.name } : null,
        rate: steps ? sum("frames") / steps : 0,
        known: had.length ? sum("known") / had.length : 0,
        faults: sum("faults"),
        again: sum("again"),
        commands: { done: had.reduce((all, report) => all + (report.results?.done ?? 0), 0), refused: had.reduce((all, report) => all + (report.results?.refused ?? 0), 0) },
        arrivals: { p95: worst("p95"), p99: worst("p99"), worst: worst("worst") },
        failures,
    };
}

/**
 * Soak a world server's replicated world for `minutes` with `players` in Node who play from
 * their views alone (core/bot.js ViewBot; `fights`, starting fights too), all in the humans'
 * town (`oneTown`) or by their own peoples': resolves to the report ({ seed, minutes, options,
 * limits, players: [...ViewBot report], samples, histograms, passes, late (the steps over the budget kept: server-metrics.js lateOf), views (what the view feed
 * cost the world: scripts/server-soak.js viewsOf), viewers (viewersOf), judged, failures }).
 */
export async function soakView({ seed = 2, minutes = 10, players: count = 8, fights = false, oneTown = false, reportBytes = false, feedThread = null, feedPace = null, storm = false, strangers = false, timing = VIEW_SOAK.storm, log = console.log } = {}) {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-view-soak-"));
    const limits = limitsFor(count);
    const server = await WorldServer.open(folder, { awake: () => ({ stop() {} }), router: false, funnel: false, ...(Object.keys(limits).length ? { limits } : {}) });
    const failures = [];
    const started = Date.now();
    let playing = null;

    try {
        await server.listen(0, "127.0.0.1");
        // (Before the world's opened, so its thread begins with its views on)
        await server.settings.change({ replication: "on", ...(feedThread ? { feedThread } : {}), ...(feedPace ? { feedPace } : {}) });

        const made = await server.createWorld({ name: "The view soak", seed, race: "human", heroes: "brought", settings: { debugCommands: true, netcode: "replicated", experimental: true } });
        const raceOf = (k) => (oneTown ? "human" : SERVER_SOAK.peoples[k % SERVER_SOAK.peoples.length]);

        log(`World ${made.world} (seed ${seed}), replicated, on 127.0.0.1:${server.port}${Object.keys(limits).length ? `; opened with ${JSON.stringify(limits)} in place of its limits` : ""}`);

        // (Owners all: the fights they start are theirs to start, with the debug commands)
        playing = await viewers({ port: server.port, world: made.world, key: made.ownerKey, players: Array.from({ length: count }, (_, k) => ({ name: `View${k + 1}`, race: raceOf(k), seed: k + 1 })), fights, strangers: storm && strangers });
        log(storm && strangers ? `1 player in, sent views and holding no copy; ${count - 1} more let in at the door, their heroes never yet in the world` : `${count} players in, each sent views and holding no copy${fights ? ", starting fights" : ""}`);

        // (A join storm first, --storm: all but one out and in again together, the world's steps
        // counted from before they go till `after` they're back)
        let stormed = null;

        if (storm) {
            const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

            await wait(timing.settle);

            const before = server.metrics.histogramsOf(made.world).step;
            const answered = await playing.storm({ over: timing.over, gone: timing.gone, back: timing.back });

            await wait(timing.after);
            stormed = stormOf(before, server.metrics.histogramsOf(made.world).step, answered, { line: timing.line });
            failures.push(...stormed.failures);
            log(`A join storm${strangers ? " of strangers" : ""}: ${stormed.back} of ${stormed.players} ${strangers ? "in" : "back in"}, all saying hello within ${timing.over} ms; ${stormed.late} of the world's ${stormed.steps} steps over ${timing.line * 1000} ms; a frame ${stormed.waits.mean.toFixed(0)} ms after hello on the mean, ${stormed.waits.longest.toFixed(0)} at the longest`);
        }

        const samples = await watched(server, made.world, { minutes, started: storm ? Date.now() : started, log });
        const reports = await playing.report();

        failures.push(...stayed(reports));

        const seen = viewersOf(reports, { told: reportBytes });

        failures.push(...seen.failures);

        const judged = judge(samples);

        failures.push(...judged.failures);

        const passes = server.metrics.passesOf(made.world);

        // (Anything left out of a frame for being more than a section holds: a fault of the
        // world's, core/viewfeed.js SUMMARY_MOST)
        if (passes.work?.["views.oversize"] > 0) {
            failures.push(`${passes.work["views.oversize"]} thing(s) were left out of a frame for being more than its section holds`);
        }

        return { seed, minutes, options: { players: count, fights, layout: oneTown ? "one-town" : "spread", ...(feedThread ? { feedThread } : {}), ...(feedPace ? { feedPace } : {}), ...(storm ? { storm: strangers ? "strangers" : true } : {}) }, ...(stormed ? { storm: stormed } : {}), counted: server.replicatedGoing(), limits, players: reports, samples, histograms: server.metrics.histogramsOf(made.world), passes, late: server.metrics.lateOf(made.world), views: viewsOf(passes, count), viewers: seen, loop: loopOf(samples), judged, failures };
    } finally {
        playing?.stop();
        await server.close().catch(() => {});
        await rm(folder, { recursive: true, force: true });
    }
}

const { values } = parseArgs({
    options: {
        "join-view": { type: "string" },
        minutes: { type: "string" },
        players: { type: "string" },
        fights: { type: "boolean" },
        "report-bytes": { type: "boolean" },
        "one-town": { type: "boolean" },
        "feed-thread": { type: "string" },
        "feed-pace": { type: "string" },
        storm: { type: "boolean" },
        strangers: { type: "boolean" },
        seed: { type: "string" },
        json: { type: "boolean" },
        out: { type: "string" },
    },
    strict: false,
});

if (values["join-view"]) {
    await playViews(JSON.parse(values["join-view"]));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const report = await soakView({
        seed: Number(values.seed ?? 2),
        minutes: Number(values.minutes ?? 10),
        players: Number(values.players ?? 8),
        fights: values.fights === true,
        oneTown: values["one-town"] === true,
        reportBytes: values["report-bytes"] === true,
        feedThread: values["feed-thread"] ?? null,
        feedPace: values["feed-pace"] ?? null,
        storm: values.storm === true,
        strangers: values.strangers === true,
    });

    // (Its report where it's asked for (--out: the server's own tests, server/servertests.js,
    // whose code may be somewhere nothing's to be written), else among the test results)
    if (values.out) {
        await writeFile(values.out, JSON.stringify(report, null, 2));
    } else {
        await mkdir(path.dirname(REPORT), { recursive: true });
        await writeFile(REPORT, JSON.stringify(report, null, 2));
    }

    if (values.json) {
        console.log(JSON.stringify(report, null, 2));
    }

    const { judged, viewers: seen, views } = report;

    console.log(`${seen.players} players sent views: ${(seen.bytesASecond / 1024).toFixed(1)} KB a second each on the mean (the dearest ${(seen.most / 1024).toFixed(1)}; ${(seen.worstSecond / 1024).toFixed(1)} in anyone's worst second), a frame for ${(seen.rate * 100).toFixed(1)}% of the steps, ${seen.known.toFixed(0)} known of each; ${seen.faults} faults, ${seen.again} views told again; ${seen.commands.done} commands done and ${seen.commands.refused} refused`);

    if (seen.worstCame && seen.worstTold) {
        const minute = (seconds) => (seconds / 60).toFixed(1);

        console.log(`The worst second: ${(seen.worstCame.bytes / 1024).toFixed(1)} KB as it came to ${seen.worstCame.name}, ${minute((seen.worstCame.step * STEP_MS) / 1000)} min into the world's time; by the world's own seconds ${(seen.worstTold.bytes / 1024).toFixed(1)} KB told ${seen.worstTold.name} at ${minute(seen.worstTold.at)} min, in ${seen.worstTold.frames} frames (the biggest ${(seen.worstTold.biggest / 1024).toFixed(1)} KB), with ${seen.worstTold.events} events; its parts ${Object.entries(seen.worstTold.parts ?? {}).map(([name, size]) => `${name} ${size}`).join(", ")}`);
    }
    if (seen.over) {
        console.log(`Over the plan's budget: each player's frames came to ${(seen.bytesASecond / 1024).toFixed(1)} KB a second on the mean (${(VIEW_SOAK.bytes / 1024).toFixed(0)} KB)`);
    }

    console.log(`Frames came, at the worst player's: 95 in a hundred within ${seen.arrivals.p95.toFixed(0)} ms of the last, 99 within ${seen.arrivals.p99.toFixed(0)} ms, the longest ${seen.arrivals.worst.toFixed(0)} ms`);

    if (views) {
        console.log(`The view feed: ${views.ms.toFixed(3)} ms a step on the mean for everyone's, ${views.frames} frames made${views.apart === undefined ? "" : `; made on a thread of their own, ${views.apart.toFixed(3)} ms a step there`}`);
    }

    if (report.loop) {
        console.log(`The supervisor's event loop ran ${report.loop.mean.toFixed(2)} ms late on the mean; its worst minute's 99th percentile ${report.loop.p99.toFixed(2)} ms, the worst of all ${report.loop.max.toFixed(2)} ms`);
    }

    console.log(`Memory ${judged.settled ? `${Math.round(judged.settled / 1048576)} MB an hour in, ${Math.round(judged.latest / 1048576)} MB at the end (${judged.growth >= 0 ? "+" : ""}${Math.round(judged.growth * 100)}%)` : "not yet an hour in"}; steps' worst minute p99 ${judged.timed === 0 ? "not judged (no minute after its warming)" : `${judged.worstP99.toFixed(1)} ms`}; pace ${(judged.pace * 100).toFixed(1)}%`);
    console.log(report.failures.length ? `Failed:\n${report.failures.map((why) => `  ${why}`).join("\n")}` : "Passed");
    process.exit(report.failures.length ? 1 : 0);
}
