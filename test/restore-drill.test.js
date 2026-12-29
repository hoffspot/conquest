// The restore drill (generated/multiplayer_scaling_plan.md 6C-7; scripts/restore-drill.js,
// server/restoredrills.js): a world backed up and deleted, its backup restored elsewhere, opened,
// every hero it keeps checked, and the world stepped 200 times; what's wrong with a backup said;
// and the server keeping the drill up by itself, with when its backups were last proved and an
// alert when they aren't.

import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { SPEAKS } from "../client/js/core/netplay.js";
import { defaultHero } from "../client/js/app/heroes.js";
import { RESTORE_DRILL, restoreDrill, restoreWords } from "../scripts/restore-drill.js";
import { ADMIN_HEADER, ADMIN_VALUE } from "../server/admin.js";
import { ALERT_RULES, Alerts, ALERTS } from "../server/alerts.js";
import { SERVER_JOURNAL } from "../server/manage.js";
import { RESTORE_DRILLS, RestoreDrills } from "../server/restoredrills.js";
import { SERVER_TEST_SCRIPTS } from "../server/servertests.js";
import { newPlayerSecret, playerIdOf, publicKeyOf } from "../client/js/core/player.js";
import { BACKUPS } from "../server/storage/files.js";
import { backUpRecords, newestRecords, RECORD_BACKUPS, RECORD_FILES } from "../server/storage/recordbackups.js";
import { sqliteAvailable } from "../server/storage/sqlite.js";
import { HEROES, STATE, WORLDS } from "../server/storage/worlds.js";
import { WorldServer } from "../server/world-server.js";

const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });
const DAY = 86400000;
const made = [];
const servers = [];

after(async () => {
    await Promise.all(servers.map((server) => server.close().catch(() => {})));
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

async function scratch() {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-restore-test-"));

    made.push(folder);

    return folder;
}

async function serve(options = {}) {
    const server = await WorldServer.open(await scratch(), { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false, ...options });

    servers.push(server);
    await server.listen(0, "127.0.0.1");
    await server.listenAdmin(0);

    return server;
}

function raw(port, { method = "GET", route = "/", headers = {}, body = null }) {
    const text = body ? JSON.stringify(body) : null;

    return new Promise((resolve, reject) => {
        const request = http.request({ host: "127.0.0.1", port, path: route, method, headers: { Host: `localhost:${port}`, ...(text ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(text) } : {}), ...headers } }, (response) => {
            const parts = [];

            response.on("data", (part) => parts.push(part));
            response.on("end", () => {
                const said = Buffer.concat(parts).toString("utf8");

                resolve({ status: response.statusCode, headers: response.headers, json: said.startsWith("{") ? JSON.parse(said) : null });
            });
        });

        request.on("error", reject);
        request.end(text ?? undefined);
    });
}

async function admin(server) {
    const page = await raw(server.adminPort, {});
    const cookie = page.headers["set-cookie"][0].split(";")[0];

    return (method, route, body) => raw(server.adminPort, { method, route: `/api/v1${route}`, headers: { Cookie: cookie, [ADMIN_HEADER]: ADMIN_VALUE }, body });
}

// A hero as a world keeps one
const keptHero = (name, gold = 10) => ({
    hero: { ...defaultHero(), name, race: "human", weapon: "sword" },
    talks: { memory: {}, knowledge: [] },
    explored: { entered: [], visited: "" },
    progress: { skills: {}, schools: { healing: 0, fire: 0, earth: 0, air: 0, water: 0 }, spells: [], spellXp: {}, gold, pack: [], gear: {} },
    standing: {},
    followers: [],
});

// A player of a world, as the server knows one (their id)
async function player(server, world) {
    const { json } = await raw(server.port, { method: "POST", route: "/api/v1/enter", body: { world: world.world, key: world.playerKey, speaks: SPEAKS } });

    return json.player;
}

// A server with a world that keeps heroes (three of two players'), saved and backed up; and one
// that's never been backed up
async function kept() {
    const server = await serve();
    const world = await server.createWorld({ name: "Thornwick", seed: 21, race: "human", heroes: "kept" });
    const stored = server.worlds.get(world.world);
    const ada = await player(server, world);
    const bram = await player(server, world);

    await stored.heroes.keep(ada, keptHero("Ada", 60));
    await stored.heroes.keep(ada, keptHero("Élodie", 5));
    await stored.heroes.keep(bram, keptHero("Bram", 7));
    // (Played a little, so there's a save of it to restore)
    await server.manage.start(world.world);
    await server.manage.setAside(world.world, "set aside for the test");
    // (An older backup beside those the server made as it saved: the newest is the one restored)
    await stored.backUp("manual", new Date(Date.now() - 3 * 3600000));

    return { server, world, stored, ada, bram };
}

describe("the restore drill (scripts/restore-drill.js)", () => {
    it("restores a world that's been backed up and deleted, somewhere else: opened, every hero it keeps read and brought in, stepped 200 times; nothing of the data folder written", { timeout: 120000 }, async () => {
        const { server, world, stored } = await kept();
        const [newest] = await stored.backups();
        const untouched = await server.createWorld({ name: "Ashby", seed: 22, race: "human", heroes: "brought" });

        // (Deleted: its folder gone, as a disk's loss or a slip would have it; its backups stay)
        await server.close();
        await rm(stored.folder, { recursive: true, force: true });

        const before = (await readdir(server.root, { recursive: true })).sort();
        const into = await scratch();
        const report = await restoreDrill({ root: server.root, scratch: into });

        assert.deepEqual(report.failures, []);
        assert.equal(report.ok, true);
        assert.deepEqual(report.worlds.map(({ id, name, heroes, checked, steps }) => ({ id, name, heroes, checked, steps })), [{ id: world.world, name: "Thornwick", heroes: 3, checked: 3, steps: RESTORE_DRILL.steps }]);
        assert.equal(report.worlds[0].backup, newest.id, "its newest backup, not the older one made by hand");
        assert.ok(!/-manual$/.test(newest.id));
        assert.equal(report.worlds[0].age, 0);
        assert.deepEqual(report.unbacked, [untouched.world], "a world never backed up is said, and isn't the drill's failure");
        assert.deepEqual([report.heroes, report.checked], [3, 3]);
        assert.ok(report.took < RESTORE_DRILL.most);
        assert.equal(RESTORE_DRILL.steps, 200);
        assert.equal(RESTORE_DRILL.most, 600000);

        // (Read, and copied from: the data folder as it was, the world still gone; the scratch folder left empty)
        assert.deepEqual((await readdir(server.root, { recursive: true })).sort(), before);
        assert.deepEqual(await readdir(into), []);

        const words = restoreWords(report);

        assert.match(words, /^1 world restored from its newest backup into a scratch folder, opened, and stepped 200 times: 3 of 3 kept heroes read and brought in\./);
        assert.match(words, /Never backed up \(nothing to restore\): /);
        assert.match(words, /Passed: every backup restores, opens and plays, with every hero in it\.$/);
    });

    it("says what's wrong with a backup that won't restore: a hero that can't be read, by whose and which; a world none of whose saves reads", { timeout: 120000 }, async () => {
        const { server, world, stored, ada } = await kept();
        const [backup] = await stored.backups();

        // (One hero's file spoiled in the backup: the others still checked, the world still stepped)
        const hero = path.join(backup.folder, HEROES, ada);
        const [file] = (await readdir(hero)).sort();

        await writeFile(path.join(hero, file), "{ not a hero");

        const one = await restoreDrill({ root: server.root });

        assert.equal(one.ok, false);
        assert.deepEqual([one.heroes, one.checked, one.worlds[0].steps], [3, 2, 200]);
        assert.equal(one.failures.length, 1);
        assert.match(one.failures[0], new RegExp(`^Thornwick \\(${world.world}\\): ${ada}'s hero in slot 1 couldn't be read: `));
        assert.match(restoreWords(one), /FAILED:\n {2}Thornwick/);

        // (Every save of it spoiled: it can't be opened, and that's said)
        for (const name of await readdir(path.join(backup.folder, STATE))) {
            await writeFile(path.join(backup.folder, STATE, name), "not a save");
        }

        const none = await restoreDrill({ root: server.root });

        assert.equal(none.ok, false);
        assert.ok(none.failures.some((line) => /Thornwick couldn't be restored: /.test(line)), none.failures.join("\n"));
        assert.equal(none.worlds[0].steps, 0);
    });

    it("has nothing to prove on a server with no backups; and its script goes in a release", async () => {
        const server = await serve();
        const report = await restoreDrill({ root: server.root });

        assert.deepEqual([report.ok, report.worlds, report.unbacked, report.failures], [true, [], [], []]);
        assert.match(restoreWords(report), /^No world here has a backup to restore\.\nNothing to prove yet\.$/);
        assert.ok(SERVER_TEST_SCRIPTS.includes("restore-drill.js"));
        assert.match(await readFile(new URL("../scripts/restore-drill.js", import.meta.url), "utf8"), /\bout: \{ type: "string"/);
    });
});

describe("the restore drill and the server's own records (the scaling plan's 6D-5; storage/recordbackups.js)", () => {
    // A server with a player who's been in (muted since), and a line of its audit log for it
    const peopled = async () => {
        const server = await serve();
        const key = publicKeyOf(newPlayerSecret());
        const who = { id: playerIdOf(key), key, name: "Wren" };

        await server.access.players.seen(who);
        server.access.players.sighted(who.id, "GB", Date.now());
        server.access.players.mute(who.id, { until: null, by: "the owner", why: "spam" });
        server.audit.add({ by: "the owner", action: "mute", target: { identity: who.id, name: "Wren" }, reason: "spam" });
        server.audit.add({ by: "the owner", action: "kick", target: { identity: who.id, name: "Wren" }, reason: "spam" });

        return { server, who };
    };

    it("backs them up once a day as the retention job runs, the newest seven kept: whichever of the three files there are", async () => {
        const { server } = await peopled();
        const folder = path.join(server.root, BACKUPS, "server");
        const backups = async () => (await readdir(folder).catch(() => [])).filter((name) => name.endsWith("-records")).sort();
        // (Days of a December after today, whenever the test's run: the job's own backup, made
        // by today's clock, is then always more than a day before them. Written with 2026's,
        // it failed from 5 December 2026 on, the first of its days having come)
        const year = new Date().getUTCFullYear() + 1;
        const day = (n) => new Date(Date.UTC(year, 11, n, 3));

        assert.deepEqual([RECORD_FILES, RECORD_BACKUPS], [["players.json", "reports.json", "audit.jsonl"], { why: "records", every: DAY, keep: 7 }]);
        assert.equal(await newestRecords(server.root), null);
        await server.retention.run();

        const [first] = await backups();

        assert.equal(server.retention.backed, first);
        assert.deepEqual((await readdir(path.join(folder, first))).sort(), ["audit.jsonl", "players.json"], "(no report's been made: there's no file of them to copy)");
        assert.deepEqual(await readFile(path.join(folder, first, "players.json"), "utf8"), await readFile(path.join(server.root, "players.json"), "utf8"));
        // (Not again the same day; a day on, again; and of ten days' the newest seven kept)
        await server.retention.run();
        assert.equal((await backups()).length, 1);

        for (let n = 5; n <= 14; n++) {
            assert.equal(await backUpRecords(server.root, { when: day(n) }), `${year}-12-${String(n).padStart(2, "0")}T03-00-00Z-records`);
            assert.equal(await backUpRecords(server.root, { when: new Date(day(n).getTime() + 3600000) }), null);
        }

        assert.deepEqual((await backups()).map((name) => name.slice(8, 10)), ["08", "09", "10", "11", "12", "13", "14"]);
        assert.equal((await newestRecords(server.root)).id, `${year}-12-14T03-00-00Z-records`);
        // (Nothing to back up: nothing made)
        assert.equal(await backUpRecords(await scratch(), { when: day(1) }), null);
    });

    it("restores their newest backup somewhere else and reads every record of it, each loaded into a database and read back the same; nothing of the data folder written", { timeout: 120000 }, async () => {
        const { server, who } = await peopled();

        await server.retention.run();
        // (Changed since: the backup's what's read, not the server's own file)
        server.audit.add({ by: "the owner", action: "unmute", target: { identity: who.id, name: "Wren" } });
        await server.close();

        const before = (await readdir(server.root, { recursive: true })).sort();
        const into = await scratch();
        const report = await restoreDrill({ root: server.root, scratch: into });

        assert.deepEqual(report.failures, []);
        assert.deepEqual([report.server.backup, report.server.age, report.server.players, report.server.reports, report.server.audit, report.server.failures, report.records], [server.retention.backed, 0, 1, 0, 2, [], 3]);
        assert.equal(report.server.database, sqliteAvailable());
        assert.deepEqual((await readdir(server.root, { recursive: true })).sort(), before);
        assert.deepEqual(await readdir(into), []);
        assert.match(restoreWords(report), new RegExp(`The server's own records restored from their backup ${server.retention.backed}, 0 h old: 1 players, 0 reports and 2 lines of its audit log read`));

        // The backup's players spoilt: said, by which of the three, and the drill fails
        await writeFile(path.join(server.root, BACKUPS, "server", server.retention.backed, "players.json"), "{ not json");

        const spoilt = await restoreDrill({ root: server.root });

        assert.equal(spoilt.ok, false);
        assert.equal(spoilt.failures.length, 1);
        assert.match(spoilt.failures[0], new RegExp(`^The server's records \\(${server.retention.backed}\\): Its players couldn't be read: `));
        assert.equal(spoilt.server.audit, 2, "(the others are read all the same)");
        // (A newer server's, likewise)
        await writeFile(path.join(server.root, BACKUPS, "server", server.retention.backed, "players.json"), JSON.stringify({ playersVersion: 999, players: {} }));
        assert.match((await restoreDrill({ root: server.root })).failures[0], /Its players couldn't be read: /);
    });

    it("says how many it read in what the server keeps of its last drill, and in its journal", async () => {
        const root = await scratch();
        const journal = [];
        const play = async (script, args) => {
            await writeFile(args[args.indexOf("--out") + 1], JSON.stringify({ ok: true, took: 2100, worlds: [{}], heroes: 2, checked: 2, unbacked: [], server: { backup: "x-records", players: 4, reports: 1, audit: 6, failures: [] }, records: 11, failures: [] }));

            return { code: 0, killed: false, said: "" };
        };
        const keeper = new RestoreDrills({ root, days: () => 7, hour: () => 3, playersIn: () => 0, play, journal: async (line) => journal.push(line), clock: () => new Date(2026, 11, 3, 3, 30) });

        keeper.run({ by: "the owner" });
        await keeper.done;
        assert.equal((await keeper.state()).last.records, 11);
        assert.match(journal.at(-1), /2 of 2 kept heroes read and brought in, and the server's own records from their backup \(11 read\), in 2 s\.$/);
    });
});

describe("the restore drill kept up by the server (server/restoredrills.js)", () => {
    // Drills played here: each writes `report` where it's asked to, and what was asked for is kept
    const drills = ({ report = () => ({ ok: true, took: 4200, worlds: [{}, {}], heroes: 5, checked: 5, unbacked: [], failures: [] }), code = 0, said = "" } = {}) => {
        const played = [];

        return {
            played,
            play: async (script, args, onChild) => {
                onChild({ kill() {} });
                played.push(args.slice(0, 2));

                const made = report();

                if (made) {
                    await writeFile(args.at(-1), JSON.stringify(made));
                }

                return { out: "", said, code, killed: false };
            },
        };
    };

    it("runs one by itself every so many days, at night, with nobody in (or a day overdue); never unless set; and keeps when the backups were last proved", async () => {
        const root = await scratch();
        const { played, play } = drills();
        let now = new Date(2026, 11, 1, 3, 20);
        let days = 7;
        let players = 0;
        const journal = [];
        const keeper = new RestoreDrills({ root, days: () => days, hour: () => 3, playersIn: () => players, journal: async (text) => journal.push(text), play, clock: () => now });

        // (From when it first looked: nothing due for a week, by day or night)
        assert.deepEqual({ ...(await keeper.state()), since: null, next: null }, { days: 7, since: null, verified: null, last: null, going: null, next: null });
        assert.equal((await keeper.state()).next, new Date(now.getTime() + 7 * DAY).toISOString());
        assert.equal(await keeper.due(), false);
        now = new Date(2026, 11, 7, 3, 20);
        assert.equal(await keeper.due(), false, "six days in");

        // (A week in: not by day; not with players in till it's a day overdue; at night, with nobody in)
        now = new Date(2026, 11, 8, 14, 0);
        assert.equal(await keeper.due(), false, "by day");
        now = new Date(2026, 11, 8, 3, 30);
        players = 2;
        assert.equal(await keeper.due(), false, "players in, and not yet a day overdue");
        players = 0;
        assert.equal(await keeper.due(), true);
        assert.equal((await keeper.state()).going.by, "itself");
        assert.throws(() => keeper.run(), /going already/);
        await keeper.done;
        assert.deepEqual(played, [["--root", root]]);

        const state = await keeper.state();

        assert.equal(state.verified, now.toISOString());
        assert.deepEqual(state.last, { at: now.toISOString(), ok: true, took: 4200, worlds: 2, heroes: 5, checked: 5, unbacked: 0, records: null, failures: [], by: "itself" });
        assert.equal(state.going, null);
        assert.match(journal.at(-1), /^The restore drill passed \(by itself\): 2 worlds' newest backups restored into a scratch folder, opened and stepped, 5 of 5 kept heroes read and brought in, in 4 s\.$/);
        assert.equal(await keeper.due(), false, "done for this week");

        // (Kept across a restart: another keeper of the same folder knows)
        const again = new RestoreDrills({ root, days: () => days, hour: () => 3, playersIn: () => players, play, clock: () => now });

        assert.equal((await again.state()).verified, now.toISOString());
        assert.deepEqual(JSON.parse(await readFile(path.join(root, RESTORE_DRILLS.file), "utf8")).last.worlds, 2);

        // (A day overdue: with players in too. And never, set to 0)
        now = new Date(2026, 11, 16, 3, 30);
        players = 3;
        assert.equal(await again.due(), true);
        await again.done;
        days = 0;
        now = new Date(2027, 0, 20, 3, 30);
        players = 0;
        assert.equal(await again.due(), false);
        assert.equal((await again.state()).next, null);
        assert.equal(played.length, 2);
    });

    it("keeps a drill that failed, or couldn't be played, as it went; a pass with nothing to prove proves nothing", async () => {
        const now = new Date(2026, 11, 8, 3, 30);
        const failed = drills({ report: () => ({ ok: false, took: 900, worlds: [{}], heroes: 3, checked: 2, unbacked: [], failures: ["Thornwick (abc): P1's hero in slot 1 couldn't be read: it isn't a character the world takes"] }), code: 1 });
        const journal = [];
        const keeper = new RestoreDrills({ root: await scratch(), days: () => 7, hour: () => 3, playersIn: () => 0, journal: async (text) => journal.push(text), play: failed.play, clock: () => now });

        await keeper.run({ by: "the admin" });
        await keeper.done;

        const state = await keeper.state();

        assert.equal(state.verified, null);
        assert.equal(state.last.ok, false);
        assert.deepEqual(state.last.failures, ["Thornwick (abc): P1's hero in slot 1 couldn't be read: it isn't a character the world takes"]);
        assert.match(journal.at(-1), /^The restore drill FAILED: Thornwick \(abc\)/);

        // (No report at all: the script itself fell over, and what it said is kept)
        const broken = drills({ report: () => null, code: 1, said: "Error: Cannot find module" });
        const other = new RestoreDrills({ root: await scratch(), days: () => 7, hour: () => 3, playersIn: () => 0, play: broken.play, clock: () => now });

        await other.run();
        await other.done;
        assert.deepEqual((await other.state()).last.failures, ["The drill couldn't be played: Error: Cannot find module"]);

        // (Passed, with no backup to restore: nothing proved)
        const empty = drills({ report: () => ({ ok: true, took: 5, worlds: [], heroes: 0, checked: 0, unbacked: ["abc"], failures: [] }) });
        const third = new RestoreDrills({ root: await scratch(), days: () => 7, hour: () => 3, playersIn: () => 0, journal: async (text) => journal.push(text), play: empty.play, clock: () => now });

        await third.run();
        await third.done;
        assert.deepEqual([(await third.state()).verified, (await third.state()).last.ok, (await third.state()).last.unbacked], [null, true, 1]);
        assert.match(journal.at(-1), /found no backup to restore: nothing proved yet/);
    });

    it("ships proving them weekly; run from the management page, by a real drill in a process of its own, on a real server's backups", { timeout: 180000 }, async () => {
        const { server, world } = await kept();
        const call = await admin(server);
        const backups = (await readdir(path.join(server.root, BACKUPS, world.world))).sort();

        assert.equal(server.settings.get("restoreDrillDays"), 7);
        assert.equal((await server.settings.change({ restoreDrillDays: 31 })).ok, false);
        assert.equal((await raw(server.adminPort, { route: "/api/v1/server/restore-drill" })).status, 403);

        const first = (await call("GET", "/server/restore-drill")).json;

        assert.deepEqual([first.days, first.verified, first.last, first.going], [7, null, null, null]);

        const begun = await call("POST", "/server/restore-drill");

        assert.equal(begun.status, 200);
        assert.match(begun.json.going.by, /admin/);
        assert.equal((await call("POST", "/server/restore-drill")).json.error, "restore-drill");
        await server.restoreDrills.done;

        const after = (await call("GET", "/server/restore-drill")).json;

        assert.deepEqual(after.last.failures, []);
        assert.deepEqual([after.last.ok, after.last.worlds, after.last.heroes, after.last.checked, after.going], [true, 1, 3, 3, null]);
        assert.equal(after.verified, after.last.at);
        assert.match(await readFile(path.join(server.root, SERVER_JOURNAL), "utf8"), /The restore drill passed \(asked by [^)]*admin[^)]*\): 1 world's newest backup restored/);
        // (And the world itself as it was: there, set aside, its backup still its newest)
        assert.ok((await readdir(path.join(server.root, WORLDS))).includes(world.world));
        assert.deepEqual((await readdir(path.join(server.root, BACKUPS, world.world))).sort(), backups, "its backups as they were");
    });
});

describe("the alert for backups not proved to restore (server/alerts.js restore-unproved)", () => {
    const signals = (restore, backed = true) => ({ worlds: [{ id: "w1", name: "Thornwick", going: false, backupAt: null, backed, crashes: [] }], disk: null, certificate: null, nanny: null, store: null, restore });
    const rules = () => new Alerts({ tokens: { get: async () => null }, read: async () => signals(null) });
    const now = Date.parse("2026-12-20T03:00:00Z");
    const ago = (days) => new Date(now - days * DAY).toISOString();
    const found = (restore, backed) => [...rules().conditions(signals(restore, backed), now).values()].filter(({ rule }) => rule === "restore-unproved").map(({ text }) => text);

    it("fires when the last drill failed, saying what; and when none has passed in eight days, counted from when the server first looked; never with nothing to prove, nor with the drill turned off", () => {
        assert.equal(ALERT_RULES["restore-unproved"], "The backups haven't been proved to restore");
        assert.equal(ALERTS.restoreDays, 8);
        assert.equal(RESTORE_DRILLS.stale, 8 * DAY);

        // (Proved within the eight days, or first looked within them: quiet)
        assert.deepEqual(found({ days: 7, since: ago(40), verified: ago(7.9), last: { ok: true, worlds: 1, failures: [] } }), []);
        assert.deepEqual(found({ days: 7, since: ago(7.9), verified: null, last: null }), []);

        // (None passed in eight days; none ever)
        assert.match(found({ days: 7, since: ago(40), verified: ago(8.1), last: { ok: true, worlds: 1, failures: [] } })[0], /^No restore drill has passed in more than 8 days: the backups aren't proved to restore\. Run one/);
        assert.match(found({ days: 7, since: ago(9), verified: null, last: null })[0], /more than 8 days \(none ever has\)/);

        // (The last one failed: at once, with what it said)
        assert.match(found({ days: 7, since: ago(1), verified: ago(1), last: { ok: false, worlds: 1, failures: ["Thornwick (w1): its hero couldn't be read", "another"] } })[0], /^The last restore drill failed: Thornwick \(w1\): its hero couldn't be read \(and 1 more\)\. The backups may not restore\./);

        // (Nothing backed up, so nothing to prove; and turned off, nothing said)
        assert.deepEqual(found({ days: 7, since: ago(40), verified: null, last: null }, false), []);
        assert.deepEqual(found({ days: 0, since: ago(40), verified: null, last: { ok: false, worlds: 1, failures: ["x"] } }), []);
        assert.deepEqual(found(null), []);
    });
});
