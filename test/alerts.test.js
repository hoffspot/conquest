// Alerts to the owner and the heartbeat (generated/multiplayer_scaling_plan.md 6A-6):
// server/alerts.js, and a server's wiring of it (world-server.js, api.js, manage.js).

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

import { ALERT_RULES, ALERT_TOKENS, ALERT_WAITING, Alerts, ALERTS, hookOf } from "../server/alerts.js";
import { NANNY_FRESH } from "../server/access/nanny.js";
import { TokenFile } from "../server/storage/tokens.js";
import { WorldServer } from "../server/world-server.js";

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const CHEAP = { N: 1024, r: 8, p: 1 };

// A webhook and a heartbeat that take what they're sent, till told to fail
function far() {
    const got = { posts: [], beats: [] };
    let up = true;

    return {
        got,
        down: (down = true) => {
            up = !down;
        },
        fetch: async (url, { method, headers = {}, body = null } = {}) => {
            if (method === "POST") {
                if (up) {
                    got.posts.push({ url, title: headers.Title, tags: headers.Tags, rule: headers["X-Pellagos-Alert"], state: headers["X-Pellagos-State"], body });
                }
            } else {
                got.beats.push(url);
            }

            if (!up) {
                throw new Error("unreachable");
            }

            return { ok: true };
        },
    };
}

describe("alerts to the owner and the heartbeat (server/alerts.js)", () => {
    let root;

    before(async () => {
        root = await mkdtemp(path.join(os.tmpdir(), "pellagos-alerts-"));
    });

    after(async () => {
        await rm(root, { recursive: true, force: true });
    });

    const made = async (signals = {}) => {
        const time = { now: Date.parse("2026-11-28T12:00:00Z") };
        const read = { worlds: [], disk: 0.5, certificate: null, nanny: null, ...signals };
        const out = far();
        const tokens = new TokenFile(path.join(await mkdtemp(path.join(root, "tokens-")), "tokens.json"));
        const events = [];
        const alerts = new Alerts({ tokens, read: async () => read, fetch: out.fetch, clock: () => time.now, name: () => "Thornhold", log: { event: (event, fields) => events.push([event, fields]) } });

        return { time, read, out, tokens, events, alerts };
    };

    it("keeps a URL without its scheme, https alone, and nothing a token store won't take", () => {
        assert.deepEqual(hookOf("https://ntfy.sh/my-topic"), { ok: true, kept: "ntfy.sh/my-topic" });
        assert.deepEqual(hookOf("  hc-ping.com/0b1c2d3e-aaaa-bbbb-cccc-0123456789ab "), { ok: true, kept: "hc-ping.com/0b1c2d3e-aaaa-bbbb-cccc-0123456789ab" });
        assert.deepEqual(hookOf("https://example.com:8443/hooks/a_b~c"), { ok: false, reason: hookOf("https://example.com:8443/x").reason });

        for (const bad of ["http://ntfy.sh/topic", "ftp://ntfy.sh/topic", "https://user:pass@ntfy.sh/topic", "https://ntfy.sh/topic?auth=1", "https://ntfy.sh/topic#x", "", "https://"]) {
            assert.equal(hookOf(bad).ok, false, bad);
            assert.ok(hookOf(bad).reason.length > 10);
        }

        assert.deepEqual(Object.keys(ALERT_RULES), ["slow-steps", "save-failed", "backup-failed", "backup-stale", "disk-low", "certificate-expiring", "crash-report", "country-file-stale", "country-list-review", "store-mismatch", "restore-unproved", "supply-jump", "offsite-stale"]);
        assert.deepEqual(ALERT_WAITING, {}, "(no rule waits on anything to read now)");
        assert.deepEqual(ALERT_TOKENS, { webhook: "alerts:webhook", heartbeat: "alerts:heartbeat" });
    });

    it("is off till a URL's set: the rules are worked out for the page, and nothing's sent anywhere", async () => {
        const { alerts, out, read, tokens } = await made({ disk: 0.04 });

        assert.deepEqual(await alerts.tick(), { fired: ["disk-low"], resolved: [] });
        assert.deepEqual([out.got.posts, out.got.beats], [[], []]);
        assert.deepEqual(alerts.status().firing.map((one) => [one.rule, one.title, one.world]), [["disk-low", "The disk is nearly full", null]]);
        assert.deepEqual([alerts.status().webhook, alerts.status().heartbeat, alerts.status().waiting], [false, false, 0]);

        // Set later: what was already firing isn't told again (it began before), what ends is
        await alerts.use({ webhook: "https://ntfy.sh/thornhold-alerts" });
        assert.equal(await tokens.get("alerts:webhook"), "ntfy.sh/thornhold-alerts");
        await alerts.tick();
        assert.deepEqual(out.got.posts, []);
        read.disk = 0.5;
        assert.deepEqual(await alerts.tick(), { fired: [], resolved: ["disk-low"] });
        assert.deepEqual(out.got.posts.map((post) => [post.url, post.rule, post.state]), [["https://ntfy.sh/thornhold-alerts", "disk-low", "resolved"]]);

        // A URL that can't be kept: refused with why, nothing changed; "" takes one away
        await assert.rejects(alerts.use({ webhook: "http://ntfy.sh/plain" }), /https/);
        assert.equal(await tokens.get("alerts:webhook"), "ntfy.sh/thornhold-alerts");
        assert.equal((await alerts.use({ webhook: "" })).webhook, false);
        assert.equal(await tokens.get("alerts:webhook"), null);
        assert.deepEqual(await alerts.test(), { ok: false, off: true });
    });

    it("alerts within two minutes of a world's steps having been slow for five, by a fake clock, once; and says when it's over", async () => {
        const { alerts, out, time, read, events } = await made({ worlds: [{ id: "w1", name: "Thornwick", going: true, backupAt: null, crashes: [] }] });
        const step = (p99) => alerts.heard("w1", { steps: { p99 }, saved: 0, metrics: { failures: 0 } });

        await alerts.use({ webhook: "ntfy.sh/thornhold-alerts", heartbeat: "hc-ping.com/thornhold" });
        read.worlds[0].backupAt = time.now;

        // Fast, then slow from now: each minute its thread says so, and the rules are worked out
        step(12);
        await alerts.tick();

        let alertedAfter = null;

        for (let minute = 0; minute <= 8 && alertedAfter === null; minute++) {
            step(80);
            await alerts.tick();

            if (out.got.posts.length) {
                alertedAfter = minute;
            }

            time.now += MINUTE;
        }

        assert.equal(ALERTS.slowFor, 5 * MINUTE);
        assert.ok(alertedAfter >= 5 && alertedAfter <= 7, `alerted ${alertedAfter} minutes in: after five slow, within two more`);
        assert.deepEqual(out.got.posts.map(({ title, tags, rule, state }) => ({ title, tags, rule, state })), [{ title: "Thornhold: A world is running slow", tags: "warning", rule: "slow-steps", state: "firing" }]);
        assert.match(out.got.posts[0].body, /^Thornwick has been running slow for 5 minutes: its slowest steps take more than 50 ms\.$/);

        // Still slow: told once only. A dip under the line and back begins the five minutes again
        step(90);
        await alerts.tick();
        assert.equal(out.got.posts.length, 1);
        step(20);
        await alerts.tick();
        assert.deepEqual(out.got.posts.slice(1).map(({ title, tags, state }) => ({ title, tags, state })), [{ title: "Thornhold: A world is running slow (resolved)", tags: "white_check_mark", state: "resolved" }]);
        assert.match(out.got.posts[1].body, /^Resolved\. It was: Thornwick has been running slow/);
        step(80);
        time.now += 4 * MINUTE;
        step(80);
        await alerts.tick();
        assert.equal(out.got.posts.length, 2);

        // (In the log by its rule and world, never the URL)
        assert.deepEqual(events.filter(([event]) => event.startsWith("alert.")).map(([event, fields]) => [event, fields]), [["alert.firing", { reason: "slow-steps", world: "w1" }], ["alert.resolved", { reason: "slow-steps", world: "w1" }]]);
        assert.ok(!JSON.stringify(events).includes("ntfy"));

        // A world set aside while slow: resolved, nothing more known of it
        time.now += 2 * MINUTE;
        step(80);
        await alerts.tick();
        assert.equal(out.got.posts.at(-1).state, "firing");
        alerts.gone("w1");
        await alerts.tick();
        assert.equal(out.got.posts.at(-1).state, "resolved");
    });

    it("has a rule for each thing the plan names that there's something to read of, each firing once and resolving", async () => {
        const world = { id: "w1", name: "Thornwick", going: true, backupAt: null, crashes: [] };
        const { alerts, out, time, read } = await made({ worlds: [world] });
        const told = () => out.got.posts.splice(0).map((post) => `${post.rule} ${post.state}`);

        await alerts.use({ webhook: "ntfy.sh/thornhold-alerts" });
        alerts.heard("w1", { steps: { p99: 10 }, saved: 3, metrics: { failures: 0 } });
        world.backupAt = time.now;
        await alerts.tick();
        assert.deepEqual(told(), []);

        // A save that didn't reach the disk; put right by the next that does
        alerts.heard("w1", { steps: { p99: 10 }, saved: 3, metrics: { failures: 1 } });
        alerts.heard("w1", { steps: { p99: 10 }, saved: 3, metrics: { failures: 0 } });
        await alerts.tick();
        assert.deepEqual(told(), ["save-failed firing"]);
        alerts.heard("w1", { steps: { p99: 10 }, saved: 4, metrics: { failures: 0 } });
        await alerts.tick();
        assert.deepEqual(told(), ["save-failed resolved"]);

        // A backup by hand that failed, till one works
        alerts.note("backup-failed", "w1", true, "A backup of Thornwick by hand failed: its journal says why.");
        await alerts.tick();
        alerts.note("backup-failed", "w1", false);
        await alerts.tick();
        assert.deepEqual(told(), ["backup-failed firing", "backup-failed resolved"]);

        // A world's gold or goods leapt in the hour (the plan's 6D-4; supply.js), till it's no longer so
        read.supply = [{ id: "w1", name: "Thornwick", what: "gold", from: 1200, to: 48000 }];
        await alerts.tick();
        assert.deepEqual(told(), ["supply-jump firing"]);
        assert.match([...alerts.firing.values()].find((one) => one.rule === "supply-jump").text, /^Thornwick has 48,000 gold in all, up from 1,200 within the hour: more than double\. If nothing explains it, turn its trading off and look/);
        read.supply = [];
        await alerts.tick();
        assert.deepEqual(told(), ["supply-jump resolved"]);

        // No backup for more than 26 hours of running; not of a world that isn't
        time.now += ALERTS.backupHours * HOUR + MINUTE;
        await alerts.tick();
        assert.deepEqual(told(), ["backup-stale firing"]);
        world.going = false;
        await alerts.tick();
        world.going = true;
        world.backupAt = time.now;
        await alerts.tick();
        assert.deepEqual(told(), ["backup-stale resolved"]);

        // The disk under a tenth free; unknown, nothing said
        read.disk = 0.099;
        await alerts.tick();
        read.disk = null;
        await alerts.tick();
        assert.deepEqual(told(), ["disk-low firing", "disk-low resolved"]);
        read.disk = 0.6;

        // The certificate under seven days; renewed
        read.certificate = time.now + 7 * DAY + MINUTE;
        await alerts.tick();
        assert.deepEqual(told(), []);
        read.certificate = time.now + 6 * DAY + HOUR;
        await alerts.tick();
        assert.match(out.got.posts[0].body, /runs out in 6 days/);
        read.certificate = time.now + 80 * DAY;
        await alerts.tick();
        assert.deepEqual(told(), ["certificate-expiring firing", "certificate-expiring resolved"]);

        // A crash report, for a day
        world.crashes = [time.now - HOUR];
        await alerts.tick();
        time.now += ALERTS.crashHours * HOUR;
        world.backupAt = time.now;
        await alerts.tick();
        assert.deepEqual(told(), ["crash-report firing", "crash-report resolved"]);

        // Nanny Mode's two (6B-23): the country file stale, the list due its review
        read.nanny = { fileStale: true, reviewDue: ["GB", "BR"], last: "2026-08-01" };
        await alerts.tick();
        assert.match(out.got.posts[1].body, /^Nanny Mode's country list is due a review \(GB, BR: last reviewed 2026-08-01\)\. See docs\/MODERATION\.md\.$/);
        read.nanny = { fileStale: false, reviewDue: [], last: "2026-11-28" };
        await alerts.tick();
        assert.deepEqual(told(), ["country-file-stale firing", "country-list-review firing", "country-file-stale resolved", "country-list-review resolved"]);
        assert.deepEqual(alerts.status().firing, []);
    });

    it("keeps what it couldn't send for the next minute, in order; sends the heartbeat each minute, and none once it's closed", async () => {
        const { alerts, out, read, time } = await made();

        await alerts.use({ webhook: "ntfy.sh/thornhold-alerts", heartbeat: "https://hc-ping.com/thornhold" });
        out.down();
        read.disk = 0.01;
        await alerts.tick();
        read.disk = 0.5;
        await alerts.tick();
        assert.deepEqual([out.got.posts.length, alerts.status().waiting, alerts.status().last.ok, alerts.status().beat.ok], [0, 2, false, false]);
        out.down(false);
        await alerts.tick();
        assert.deepEqual(out.got.posts.map((post) => post.state), ["firing", "resolved"]);
        assert.deepEqual([alerts.status().waiting, alerts.status().last.ok, alerts.status().beat], [0, true, { at: new Date(time.now).toISOString(), ok: true }]);
        assert.deepEqual(await alerts.test(), { ok: true });
        assert.deepEqual([out.got.posts.at(-1).rule, out.got.posts.at(-1).title], ["test", "Thornhold: a test"]);

        // The heartbeat: a GET each tick, to its own URL
        assert.deepEqual(out.got.beats, Array(3).fill("https://hc-ping.com/thornhold"));

        // Started: at once, and each minute. Closed (as the process stopping is): no more, which
        // is what trips the switch at the far end
        const real = new Alerts({ tokens: alerts.tokens, read: async () => read, fetch: out.fetch });

        out.got.beats.length = 0;
        real.start();
        await real.ticking;
        assert.equal(out.got.beats.length, 1);
        assert.equal(ALERTS.every, MINUTE);
        real.close();
        assert.equal(real.timer, null);
        await new Promise((resolve) => setTimeout(resolve, 50));
        assert.equal(out.got.beats.length, 1);
    });
});

describe("a server's alerts (world-server.js, api.js)", () => {
    let root;
    let server;
    const out = far();
    const time = { now: Date.now() };
    const admin = async (method, route, body = null) => {
        const response = await fetch(`http://127.0.0.1:${server.port}/api/v1${route}`, { method, headers: { Authorization: `Key ${server.adminKey}`, "X-Pellagos": "manage", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });

        return { status: response.status, json: await response.json() };
    };

    before(async () => {
        root = await mkdtemp(path.join(os.tmpdir(), "pellagos-alerts-server-"));
        server = await WorldServer.open(root, { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false, alerts: { fetch: out.fetch, clock: () => time.now, disk: async () => ({ bavail: 50, blocks: 100 }) } });
        await server.listen({ port: 0, host: "127.0.0.1" });
    });

    after(async () => {
        await server.close();
        await rm(root, { recursive: true, force: true });
    });

    it("sets the URLs by the admin alone, never says them again, and sends a test by hand", async () => {
        assert.ok((await fetch(`http://127.0.0.1:${server.port}/api/v1/server/alerts`)).status >= 400);
        assert.deepEqual((await admin("GET", "/server/alerts")).json, { webhook: false, heartbeat: false, firing: [], waiting: 0, last: null, beat: null });
        assert.deepEqual((await admin("POST", "/server/alerts/test", {})).json, { ok: false, off: true });
        assert.equal((await admin("POST", "/server/alerts", { webhook: "http://ntfy.sh/plain" })).status, 400);

        const set = await admin("POST", "/server/alerts", { webhook: "https://ntfy.sh/thornhold-alerts", heartbeat: "https://hc-ping.com/thornhold" });

        assert.deepEqual([set.status, set.json.webhook, set.json.heartbeat], [200, true, true]);
        assert.ok(!JSON.stringify(set.json).includes("ntfy") && !JSON.stringify(server.manage.overview().alerts).includes("ntfy"));
        assert.equal(await server.tokens.get("alerts:webhook"), "ntfy.sh/thornhold-alerts");
        assert.ok(!(await readFile(path.join(root, "server.json"), "utf8").catch(() => "")).includes("ntfy"), "(never in the settings)");
        assert.deepEqual((await admin("POST", "/server/alerts/test", {})).json, { ok: true });
        assert.equal(out.got.posts.at(-1).url, "https://ntfy.sh/thornhold-alerts");
    });

    it("reads its rules from the server itself: a world's thread saying its steps are slow, Nanny Mode's country source; and its heartbeat stops with it", async () => {
        const made = await admin("POST", "/worlds", { name: "Slowwick", race: "human", seed: 4 });
        const id = made.json.world;
        // (As its thread would say, world-worker.js report: how its steps are going)
        const slow = (p99) => server.registry.onState(id, { steps: { p99 }, saved: 0 });

        assert.equal(made.status, 200);
        out.got.posts.length = 0;
        slow(80);
        time.now += ALERTS.slowFor + MINUTE;
        slow(80);
        assert.deepEqual(await server.alerts.tick(), { fired: [`slow-steps ${id}`], resolved: [] });
        assert.deepEqual(out.got.posts.map((post) => [post.rule, post.state]), [["slow-steps", "firing"]]);
        assert.match(out.got.posts[0].body, /^Slowwick has been running slow for 6 minutes/);
        assert.deepEqual(server.manage.overview().alerts.firing.map((one) => [one.rule, one.world]), [["slow-steps", id]]);
        slow(10);
        assert.deepEqual(await server.alerts.tick(), { fired: [], resolved: [`slow-steps ${id}`] });

        // Nanny Mode on with no country file and nothing in front that says countries: its
        // country source is stale (6B-23's first alert). Its list, as shipped, isn't due yet;
        // 91 days on it is (its second)
        await server.manage.changeSettings({ nanny: "all" });
        assert.deepEqual(await server.alerts.tick(), { fired: ["country-file-stale"], resolved: [] });
        time.now += (NANNY_FRESH.reviewDays + 1) * DAY;
        assert.deepEqual(await server.alerts.tick(), { fired: ["country-list-review"], resolved: [] });
        await server.manage.changeSettings({ nanny: "off" });
        assert.deepEqual((await server.alerts.tick()).resolved.sort(), ["country-file-stale", "country-list-review"]);

        // The heartbeat: sent with each of those; none once the server's closed
        const beats = out.got.beats.length;

        assert.ok(beats >= 5 && out.got.beats.every((url) => url === "https://hc-ping.com/thornhold"));
        server.alerts.start();
        await server.alerts.ticking;
        assert.equal(out.got.beats.length, beats + 1);
        await server.close();
        assert.equal(server.alerts.timer, null);
        await new Promise((resolve) => setTimeout(resolve, 50));
        assert.equal(out.got.beats.length, beats + 1);
    });
});

describe("the alerts' guide (docs/SERVER.md, Alerts)", () => {
    it("says each rule by its title and the numbers the code goes by", async () => {
        const guide = await readFile(new URL("../docs/SERVER.md", import.meta.url), "utf8");
        const part = guide.slice(guide.indexOf("### Alerts"), guide.indexOf("### How a world's played"));

        for (const title of Object.values(ALERT_RULES)) {
            assert.ok(part.includes(`| ${title} |`), title);
        }

        for (const words of [`over ${ALERTS.slowMs} ms for five minutes`, `more than ${ALERTS.backupHours} hours`, `under ${ALERTS.diskFree * 100}%`, "under seven days", `for ${ALERTS.crashHours} hours`, `${NANNY_FRESH.reviewDays} days after`, `the latest ${ALERTS.queued} are kept`, "a `GET` each minute", `in the last ${ALERTS.mismatchHours} hours`, `in ${ALERTS.restoreDays} days`, ...Object.values(ALERT_WAITING), "/api/v1/server/alerts/test"]) {
            assert.ok(part.includes(words), words);
        }

        assert.deepEqual([ALERTS.slowFor, ALERTS.certificateDays, ALERTS.every], [5 * MINUTE, 7, MINUTE]);
    });
});
