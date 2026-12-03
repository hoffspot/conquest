// The server's own records in its database, beside their files (server/storage/records.js;
// generated/multiplayer_scaling_plan.md 6D-5): its players, its reports and its audit log. Each
// written to its file and then to the database; read from both as the server starts and the two
// compared; the file's answer used in "both", the database's in "sqlite"; and files alone, as
// shipped, nothing made. The mirror by itself, each of the three through it, and a server whole.
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { newPlayerSecret, playerIdOf, publicKeyOf } from "../client/js/core/player.js";
import { Reports, REPORTS_FILE, REPORTS_VERSION } from "../server/access/reports.js";
import { ALERT_RULES } from "../server/alerts.js";
import { AUDIT_FILE, AUDIT_VERSION, AuditLog } from "../server/storage/audit.js";
import { PlayerStore, PLAYERS_FILE, PLAYERS_VERSION } from "../server/storage/players.js";
import { mirrorFor, RECORD_PARTS, RecordMirror, SERVER } from "../server/storage/records.js";
import { closeDatabases, COMPARED_PARTS, Database, DATABASE_FILE, databaseAt, sqliteAvailable } from "../server/storage/sqlite.js";
import { WorldServer } from "../server/world-server.js";

const made = [];
const CHEAP = { N: 1024, r: 8, p: 1 };
// Two players, each by an identity of their own (client/js/core/player.js): { id, key, name }
const someone = (name) => {
    const key = publicKeyOf(newPlayerSecret());

    return { id: playerIdOf(key), key, name };
};
const [ada, bryn] = [someone("Ada"), someone("Bryn")];
const [ADA, BRYN] = [ada.id, bryn.id];

after(async () => {
    closeDatabases();
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

async function folder() {
    const work = await mkdtemp(path.join(os.tmpdir(), "pellagos-records-"));

    made.push(work);

    return work;
}

describe("a part of the server's records in its database (records.js RecordMirror)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    it("is one of three parts, each compared as the worlds' are, the server named where a world would be", () => {
        assert.deepEqual(RECORD_PARTS, ["players", "reports", "audit"]);
        assert.deepEqual(COMPARED_PARTS, ["characters", "world", ...RECORD_PARTS]);
        assert.equal(SERVER, "server");
        assert.equal(mirrorFor(null, "players", 1, { open: databaseAt }), null);
        assert.equal(mirrorFor({ mode: "files", file: "x" }, "players", 1, { open: databaseAt }), null);
        // (A database that can't be opened: files alone, and the server's Health says why)
        assert.equal(mirrorFor({ mode: "both", file: "x" }, "players", 1, { open: () => { throw new Error("no"); } }), null);
    });

    it("copies the file's in the first time, writes only what changes, and compares the two as the server starts: the file's answer in both, its own in sqlite", async () => {
        const database = new Database(path.join(await folder(), DATABASE_FILE));
        const both = () => new RecordMirror({ database, part: "players", mode: "both", version: 4 });
        const filed = new Map([["a", { name: "Ada", minutes: 1 }], ["b", { name: "Bryn", minutes: 2 }]]);
        const counts = () => database.comparing().parts.players;
        const kept = () => Object.fromEntries(database.recordsOf("players").map(({ id, record }) => [id, JSON.parse(record)]));

        // Nothing there yet: the file's copied in, nothing to compare
        let mirror = both();

        assert.deepEqual([...mirror.open(filed)], [...filed]);
        assert.deepEqual(kept(), { "#version": 4, a: { name: "Ada", minutes: 1 }, b: { name: "Bryn", minutes: 2 } });
        assert.deepEqual(counts(), { reads: 0, mismatched: 0 });

        // What changes is written, and only that: one put, one let go of
        const writes = [];
        const sync = database.recordsSync.bind(database);

        database.recordsSync = (part, change) => (writes.push(change), sync(part, change));
        mirror.sync(new Map([["a", { name: "Ada", minutes: 9 }], ["c", { name: "Cole", minutes: 0 }]]));
        assert.deepEqual(writes, [{ put: [["a", '{"name":"Ada","minutes":9}'], ["c", '{"name":"Cole","minutes":0}']], drop: ["b"] }]);
        mirror.sync(new Map([["a", { name: "Ada", minutes: 9 }], ["c", { name: "Cole", minutes: 0 }]]));
        assert.equal(writes.length, 1, "nothing changed: nothing written");
        database.recordsSync = sync;

        // Started again with a file that agrees: each record a read compared, none wrong
        const now = new Map([["a", { name: "Ada", minutes: 9 }], ["c", { name: "Cole", minutes: 0 }]]);

        mirror = both();
        assert.deepEqual([...mirror.open(now)], [...now]);
        assert.deepEqual(counts(), { reads: 2, mismatched: 0 });
        assert.equal(mirror.verify(now), 0);
        assert.deepEqual(counts(), { reads: 4, mismatched: 0 });

        // The database's copy spoilt: started again, it's said (by its id alone, nothing of the
        // record), the file's answer's given in both, and the database is put right by it
        database.recordsSync("players", { put: [["a", '{"name":"Imposter","minutes":9}'], ["z", '{"name":"Nobody"}']], drop: ["c"] });
        mirror = both();
        assert.deepEqual([...mirror.open(now)], [...now]);
        assert.deepEqual(counts(), { reads: 7, mismatched: 3 });
        assert.deepEqual(database.comparing().latest.map(({ world, part, what }) => [world, part, what]).sort(), [["server", "players", "a: the two differ"], ["server", "players", "c: only in its file"], ["server", "players", "z: only in the database"]]);
        assert.deepEqual(kept(), { "#version": 4, a: { name: "Ada", minutes: 9 }, c: { name: "Cole", minutes: 0 } });

        // In sqlite, what's there is what's used, the file compared against it
        const theirs = new Map([["a", { name: "Ada", minutes: 3 }]]);
        const used = new RecordMirror({ database, part: "players", mode: "sqlite", version: 4 }).open(theirs);

        assert.deepEqual([...used], [...now]);
        assert.equal(counts().mismatched, 5);
        // (Kept at another version: not read; the file's, brought forward, is used and copied in)
        assert.deepEqual([...new RecordMirror({ database, part: "players", mode: "sqlite", version: 5 }).open(theirs)], [...theirs]);
        assert.deepEqual(kept(), { "#version": 5, a: { name: "Ada", minutes: 3 } });
        // (And a part is its own: nothing of another's)
        assert.deepEqual(database.recordsOf("reports"), []);
        database.close();
    });

    it("never stops the server: what can't be written is counted as a disagreement, and all of it's written again the next time", async () => {
        const database = new Database(path.join(await folder(), DATABASE_FILE));
        const mirror = new RecordMirror({ database, part: "audit", mode: "both", version: 1 });
        const sync = database.recordsSync.bind(database);

        mirror.open(new Map());
        database.recordsSync = () => {
            throw new Error("the disk's full");
        };
        assert.doesNotThrow(() => mirror.sync(new Map([["000000000", { action: "mute" }]])));
        assert.equal(mirror.error, "the disk's full");
        assert.deepEqual(database.comparing().parts.audit, { reads: 1, mismatched: 1 });
        assert.match(database.comparing().latest[0].what, /couldn't be written \(the disk's full\)/);
        database.recordsSync = sync;
        mirror.sync(new Map([["000000000", { action: "mute" }], ["000000001", { action: "ban" }]]));
        assert.deepEqual([mirror.error, database.recordsOf("audit").map(({ id }) => id)], [null, ["#version", "000000000", "000000001"]]);
        database.close();
    });
});

describe("the server's players, reports and audit log, each kept in its database too", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    // A data folder, and a mirror for a part of it in `mode`
    const kit = async () => {
        const root = await folder();
        const file = path.join(root, DATABASE_FILE);

        return { root, database: databaseAt(file), mirror: (part, version, mode = "both") => mirrorFor({ mode, file }, part, version, { open: databaseAt }) };
    };
    const rows = (database, part) => Object.fromEntries(database.recordsOf(part).map(({ id, record }) => [id, JSON.parse(record)]));

    it("keeps every player's record the same in both, through all that's done to one: seen, played, blocked, muted, forgotten", async () => {
        const { root, database, mirror } = await kit();
        let players = await PlayerStore.open(root, { mirror: mirror("players", PLAYERS_VERSION) });

        await players.seen(ada);
        await players.seen(bryn);
        players.played(ADA, 12.5);
        players.sighted(ADA, "GB", Date.now());
        players.block(ADA, BRYN, true);
        players.mute(BRYN, { until: null, by: "the owner", why: "spam" });
        await players.flush();

        const filed = JSON.parse(await readFile(path.join(root, PLAYERS_FILE), "utf8")).players;

        assert.deepEqual(rows(database, "players"), { "#version": PLAYERS_VERSION, ...filed });
        assert.equal(filed[ADA].nanny.seen, "GB", "(with their Nanny Mode's hold)");
        assert.deepEqual(players.records().get(ADA), filed[ADA]);

        // One forgotten, as they ask: gone from both
        assert.equal(players.forget(ADA), "gone");
        await players.flush();
        assert.deepEqual(Object.keys(rows(database, "players")), ["#version", BRYN]);

        // Started again: each record a read compared, none wrong; and the file's is what's used
        players = await PlayerStore.open(root, { mirror: mirror("players", PLAYERS_VERSION) });
        assert.deepEqual(database.comparing().parts.players, { reads: 1, mismatched: 0 });
        assert.equal(players.get(BRYN).standing.muted.why, "spam");

        // In sqlite the database's is used: its copy changed, that's what the server has, and the disagreement's said
        database.recordsSync("players", { put: [[BRYN, JSON.stringify({ ...JSON.parse(database.recordsOf("players")[1].record), name: "Brynhild" })]] });
        players = await PlayerStore.open(root, { mirror: mirror("players", PLAYERS_VERSION, "sqlite") });
        assert.equal(players.get(BRYN).name, "Brynhild");
        assert.deepEqual(database.comparing().parts.players, { reads: 2, mismatched: 1 });
        // (And the file's written from it as it next changes: backups, archives and exports are whole)
        players.played(BRYN, 1);
        await players.flush();
        assert.equal(JSON.parse(await readFile(path.join(root, PLAYERS_FILE), "utf8")).players[BRYN].name, "Brynhild");
    });

    it("keeps the reports, who's muted by them and the next one's number; and the audit log's lines in their order, pruned in both", async () => {
        const { root, database, mirror } = await kit();
        let now = Date.parse("2026-12-03T12:00:00Z");
        const clock = () => now;
        let reports = await Reports.open(root, { clock, mirror: mirror("reports", REPORTS_VERSION) });
        const about = { player: "b.1", identity: BRYN, name: "Bryn" };

        for (const [k, by] of ["A1", "A2", "A3"].entries()) {
            assert.equal(reports.make({ world: "w1", by: { player: `a.${k}`, identity: `id-${by}`, name: by }, about, why: "abuse", lines: [{ from: about.player, text: "Words" }], places: { by: { x: 1, y: 2, map: "town" }, about: { x: 3, y: 4, map: "town" } } }).ok, true);
        }

        await reports.flush();

        const filed = JSON.parse(await readFile(path.join(root, REPORTS_FILE), "utf8"));
        const kept = rows(database, "reports");

        assert.deepEqual([kept["#version"], kept["#next"], kept["#muted"]], [REPORTS_VERSION, filed.next, filed.muted]);
        assert.deepEqual(filed.reports.map(({ id }) => kept[id]), filed.reports);
        assert.ok(Object.keys(filed.muted).length === 1, "(three reporters within ten minutes mute whoever they report)");

        // Started again from the database's (sqlite): the same reports in the order they were made, the same mute
        reports = await Reports.open(root, { clock, mirror: mirror("reports", REPORTS_VERSION, "sqlite") });
        assert.deepEqual([reports.list({}).reports.length, reports.isMuted(BRYN), reports.next], [3, true, filed.next]);
        assert.deepEqual(reports.reports.map(({ id }) => id), ["r1", "r2", "r3"]);
        assert.deepEqual(database.comparing().parts.reports, { reads: 5, mismatched: 0 });

        // The audit log: each line by its place; a year on, the old ones gone from both
        let audit = await AuditLog.open(root, { clock, mirror: mirror("audit", AUDIT_VERSION) });

        audit.add({ by: "the owner", action: "mute", target: { identity: BRYN, name: "Bryn" }, reason: "spam" });
        now += 400 * 86400000;
        audit.add({ by: "the owner", action: "unmute", target: { identity: BRYN, name: "Bryn" } });
        await audit.flush();
        assert.deepEqual(Object.entries(rows(database, "audit")).map(([id, line]) => [id, line.action ?? line]), [["#version", AUDIT_VERSION], ["000000000", "mute"], ["000000001", "unmute"]]);
        assert.equal(audit.prune(), 1);
        await audit.flush();
        assert.deepEqual(Object.entries(rows(database, "audit")).map(([id, line]) => [id, line.action ?? line]), [["#version", AUDIT_VERSION], ["000000000", "unmute"]]);
        assert.deepEqual((await readFile(path.join(root, AUDIT_FILE), "utf8")).trim().split("\n").map((line) => JSON.parse(line).action), ["unmute"]);
        audit = await AuditLog.open(root, { clock, mirror: mirror("audit", AUDIT_VERSION, "sqlite") });
        assert.deepEqual(audit.list().map(({ action }) => action), ["unmute"]);
        assert.deepEqual(database.comparing().parts.audit, { reads: 1, mismatched: 0 });
    });

    it("makes nothing on files alone, as shipped; and a server set to keep both keeps all three there, compared as it starts and as its retention job runs, the alert told of a disagreement", async () => {
        const root = await folder();
        const open = () => WorldServer.open(root, { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false });
        let server = await open();

        assert.deepEqual([server.access.players.mirror, server.playerReports.mirror, server.audit.mirror], [null, null, null]);
        await server.access.players.seen(ada);
        server.audit.add({ by: "the owner", action: "kick", target: { identity: ADA, name: "Ada" }, reason: "a test" });
        await server.settings.change({ storage: "both" });
        await server.close();
        assert.ok(!(await readdir(root)).includes(DATABASE_FILE));

        // Started again keeping both: the files copied in
        server = await open();

        const database = databaseAt(path.join(root, DATABASE_FILE));
        const ids = (part) => database.recordsOf(part).map(({ id }) => id);

        assert.deepEqual([ids("players"), ids("reports"), ids("audit")], [["#version", ADA], ["#muted", "#next", "#version"], ["#version", "000000000"]]);
        assert.equal(server.storing().mismatched, 0);

        // Its retention job sets what it holds against what's kept: each record a read, none wrong
        const before = server.storing().parts.players.reads;

        server.access.players.played(ADA, 3);
        await server.retention.run();
        assert.deepEqual([server.storing().parts.players.reads - before, server.storing().parts.audit.reads, server.storing().mismatched], [1, 1, 0]);
        assert.equal(JSON.parse(database.recordsOf("players")[1].record).minutes, 3);

        // The database's copy of a player spoilt: the job finds it, and the alert's told. The record's id is all that's said of it
        database.recordsSync("players", { put: [[ADA, '{"name":"Imposter"}']] });
        await server.retention.run();
        assert.equal(server.storing().parts.players.mismatched, 1);
        assert.deepEqual(server.storing().latest.map(({ world, part, what }) => [world, part, what]), [["server", "players", `${ADA}: what's kept differs from what the server holds`]]);
        await server.alerts.tick();
        assert.ok([...server.alerts.firing.values()].some((one) => one.rule === "store-mismatch"), ALERT_RULES["store-mismatch"]);
        await server.close();

        // And started once more, the file's what's right: the database is put right by it
        server = await open();
        assert.equal(JSON.parse(databaseAt(path.join(root, DATABASE_FILE)).recordsOf("players")[1].record).name, "Ada");
        await server.close();
        // (The file was never anything but whole)
        assert.equal(JSON.parse(await readFile(path.join(root, PLAYERS_FILE), "utf8")).players[ADA].name, "Ada");
        await writeFile(path.join(root, "nothing"), "");
    });
});
