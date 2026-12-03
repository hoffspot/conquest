// The server's database beside a world's files (generated/multiplayer_scaling_plan.md 6D-2):
// server/storage/sqlite.js, which has every statement; the paired store that writes to both and
// compares every read (server/storage/store.js PairedStore); and a server run with its `storage`
// setting at "both": files still what players get, the database holding the same, any
// disagreement counted, kept, shown on Health and alerted on. As shipped ("files") no database is
// made at all.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { ALERT_RULES, ALERT_WAITING, ALERTS, signalsOf } from "../server/alerts.js";
import { parseText } from "../server/metrics.js";
import { SETTINGS } from "../server/storage/settings.js";
import { BUSY_MS, closeDatabases, COMPARED_PARTS, Database, DATABASE_FILE, DATABASE_FILES, databaseAt, DatabaseError, MISMATCHES_KEPT, SAVES_KEPT, SCHEMA_VERSION, sqliteAvailable } from "../server/storage/sqlite.js";
import { checkStore, FileStore, PairedStore } from "../server/storage/store.js";
import { WorldStore } from "../server/storage/worlds.js";
import { WorldServer } from "../server/world-server.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const made = [];
const CHEAP = { N: 1024, r: 8, p: 1 };
const HERO = { hero: { name: "Ada", race: "human", weapon: "sword" }, talks: {}, explored: [], progress: {}, standing: {}, followers: [], place: { x: 10, y: 20 } };
const PLAYER = "K7Q2MXD4RT";
const snapshotOf = (turn) => ({ version: 3, battle: { time: turn * 10 }, war: { version: 2, turn } });

after(async () => {
    closeDatabases();
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

async function folder() {
    const work = await mkdtemp(path.join(os.tmpdir(), "pellagos-sqlite-"));

    made.push(work);

    return work;
}

// A data folder's worlds, kept as `mode` says
const worldsOf = (work, mode) => new WorldStore(work, { storage: () => mode });

describe("the server's database (server/storage/sqlite.js)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    it("is one file, laid out once, with every statement of the server's in its own module", async () => {
        const work = await folder();
        const file = path.join(work, DATABASE_FILE);

        assert.deepEqual([DATABASE_FILE, DATABASE_FILES, BUSY_MS, SCHEMA_VERSION, SAVES_KEPT, MISMATCHES_KEPT, COMPARED_PARTS], ["pellagos.db", ["pellagos.db", "pellagos.db-wal", "pellagos.db-shm"], 5000, 4, 6, 200, ["characters", "world", "players", "reports", "audit"]]);

        const database = new Database(file);

        assert.equal(database.db.prepare("PRAGMA journal_mode").get().journal_mode, "wal");
        assert.equal(database.db.prepare("PRAGMA busy_timeout").get().timeout, BUSY_MS);
        assert.equal(database.db.prepare("PRAGMA user_version").get().user_version, SCHEMA_VERSION);
        assert.deepEqual(database.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({ name }) => name), ["compared", "heroes", "ledger", "mismatches", "records", "saves", "seeded", "settled"]);
        database.close();

        // Opened again: as it was, not laid out twice; one a newer server laid out is refused
        const again = new Database(file);

        again.db.exec(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
        again.close();
        assert.throws(() => new Database(file), (error) => error instanceof DatabaseError && /laid out by a newer server/.test(error.message));

        // No SQL anywhere in the server but here
        const files = (dir) => readdirSyncDeep(dir).filter((one) => one.endsWith(".js") && !one.endsWith(path.join("storage", "sqlite.js")));

        for (const one of files(path.join(root, "server"))) {
            assert.ok(!/\b(SELECT|INSERT INTO|DELETE FROM|CREATE TABLE|PRAGMA)\b/.test(readFileSync(one, "utf8")), `${path.relative(root, one)} has SQL in it`);
        }
    });

    it("keeps heroes, a world's newest saves, a ledger, and what was compared", async () => {
        const database = new Database(path.join(await folder(), DATABASE_FILE), { clock: () => new Date("2026-12-01T12:00:00Z") });

        // Heroes: by world, player and slot
        database.heroWrite("worldaaaaa", PLAYER, 2, '{"a":1}', 1000);
        database.heroWrite("worldaaaaa", PLAYER, 1, '{"a":2}', 2000);
        database.heroWrite("worldbbbbb", PLAYER, 1, '{"b":1}', 3000);
        database.heroWrite("worldaaaaa", PLAYER, 2, '{"a":3}', 4000);
        assert.deepEqual([database.heroPlayers("worldaaaaa"), database.heroSlots("worldaaaaa", PLAYER), database.heroRead("worldaaaaa", PLAYER, 2), database.heroRead("worldaaaaa", PLAYER, 3)], [[PLAYER], [1, 2], { record: '{"a":3}', writtenAt: 4000 }, null]);
        assert.deepEqual([database.heroRemove("worldaaaaa", PLAYER, 1), database.heroRemove("worldaaaaa", PLAYER, 1), database.heroSlots("worldaaaaa", PLAYER)], [true, false, [2]]);

        // Saves: numbered as they come, the newest SAVES_KEPT kept
        for (let n = 1; n <= SAVES_KEPT + 3; n++) {
            assert.equal(database.saveAdd("worldaaaaa", { zipped: Buffer.from(`save ${n}`), about: { worldTime: n }, why: "turn", savedAt: `2026-12-01T12:00:0${n}Z` }), n);
        }

        assert.deepEqual(database.saveList("worldaaaaa").map(({ seq }) => seq), [9, 8, 7, 6, 5, 4]);
        assert.deepEqual([database.saveRead("worldaaaaa", 9).zipped.toString(), database.saveRead("worldaaaaa", 9).about, database.saveRead("worldaaaaa", 3)], ["save 9", { worldTime: 9 }, null]);
        assert.deepEqual(database.saveList("worldbbbbb"), []);

        // The ledger: rows in order, a world's own
        assert.deepEqual(database.ledgerAdd("worldaaaaa", { from: "a", to: "b", gold: 5 }), { seq: 1, at: "2026-12-01T12:00:00.000Z" });
        database.ledgerAdd("worldbbbbb", { gold: 1 });
        database.ledgerAdd("worldaaaaa", { from: "b", to: "a", gold: 2 });
        assert.deepEqual(database.ledgerSince("worldaaaaa").map(({ seq, entry }) => [seq, entry.gold]), [[1, 5], [3, 2]]);
        assert.deepEqual(database.ledgerSince("worldaaaaa", 1).map(({ seq }) => seq), [3]);

        // A world's files copied in: all it had replaced at once, its ledger left; and a world let go of
        assert.equal(database.seededAt("worldaaaaa"), null);
        database.seed("worldaaaaa", { heroes: [{ player: PLAYER, slot: 4, record: "{}", writtenAt: 5 }], saves: [{ zipped: Buffer.from("old"), about: {}, why: "copied", savedAt: "x" }, { zipped: Buffer.from("new"), about: {}, why: "copied", savedAt: "y" }] });
        assert.deepEqual([database.seededAt("worldaaaaa"), database.heroSlots("worldaaaaa", PLAYER), database.saveList("worldaaaaa").map(({ seq }) => seq), database.saveRead("worldaaaaa", 2).zipped.toString(), database.ledgerSince("worldaaaaa").length], ["2026-12-01T12:00:00.000Z", [4], [2, 1], "new", 2]);
        database.drop("worldaaaaa");
        assert.deepEqual([database.seededAt("worldaaaaa"), database.heroPlayers("worldaaaaa"), database.saveList("worldaaaaa"), database.ledgerSince("worldaaaaa"), database.heroSlots("worldbbbbb", PLAYER)], [null, [], [], [], [1]]);

        // What was compared: counted by part; what disagreed kept, the latest MISMATCHES_KEPT
        assert.deepEqual(database.comparing(), { parts: { characters: { reads: 0, mismatched: 0 }, world: { reads: 0, mismatched: 0 }, players: { reads: 0, mismatched: 0 }, reports: { reads: 0, mismatched: 0 }, audit: { reads: 0, mismatched: 0 } }, reads: 0, mismatched: 0, lately: 0, latest: [] });
        database.compared("characters", { world: "worldbbbbb" });
        database.compared("characters", { world: "worldbbbbb", what: "x".repeat(400) });
        database.compared("world", { world: "worldbbbbb" });

        const stands = database.comparing({ since: new Date("2026-12-01T00:00:00Z") });

        assert.deepEqual([stands.parts, stands.reads, stands.mismatched, stands.lately, stands.latest.map((one) => [one.world, one.part, one.what.length])], [{ characters: { reads: 2, mismatched: 1 }, world: { reads: 1, mismatched: 0 }, players: { reads: 0, mismatched: 0 }, reports: { reads: 0, mismatched: 0 }, audit: { reads: 0, mismatched: 0 } }, 3, 1, 1, [["worldbbbbb", "characters", 300]]]);
        assert.equal(database.comparing({ since: new Date("2026-12-02T00:00:00Z") }).lately, 0);

        for (let n = 0; n < MISMATCHES_KEPT + 20; n++) {
            database.compared("world", { world: "worldbbbbb", what: `number ${n}` });
        }

        assert.equal(database.db.prepare("SELECT COUNT(*) AS count FROM mismatches").get().count, MISMATCHES_KEPT);
        assert.equal(database.comparing().latest[0].what, `number ${MISMATCHES_KEPT + 19}`);
        database.close();
    });
});

describe("a world kept in files and the database at once (server/storage/store.js PairedStore)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    it("makes no database with storage in files, as shipped", async () => {
        const work = await folder();
        const stored = await worldsOf(work, "files").create({ name: "Filewick", seed: 1, race: "human" });

        assert.deepEqual([SETTINGS.storage.kind, SETTINGS.storage.of, SETTINGS.storage.default], ["choice", ["files", "both", "sqlite"], "files"]);
        assert.ok(stored.store instanceof FileStore);
        assert.equal(stored.storage, null);
        await stored.store.characters.keep(PLAYER, HERO);
        await stored.store.world.save(snapshotOf(1));
        await stored.store.resync();
        await stored.store.drop();
        assert.ok(!(await readdir(work)).some((name) => name.startsWith(DATABASE_FILE)));
    });

    it("in both, writes to both and answers from the files, every read compared and none disagreeing", async () => {
        const work = await folder();
        const stored = await worldsOf(work, "both").create({ name: "Bothwick", seed: 2, race: "human" });
        const { store } = stored;
        const database = databaseAt(path.join(work, DATABASE_FILE));

        assert.ok(store instanceof PairedStore);
        assert.equal(checkStore(store).kind, "both");
        assert.deepEqual(stored.storage, { mode: "both", file: path.join(work, DATABASE_FILE) });
        assert.ok(store.seeded, "(a new world: nothing to copy, and marked as copied)");

        // A hero kept: the very same record in the file and in the database
        const { slot } = await store.characters.keep(PLAYER, HERO, { when: new Date("2026-12-01T10:00:00Z") });
        const file = JSON.parse(await readFile(path.join(stored.folder, "heroes", PLAYER, `${slot}.json`), "utf8"));

        assert.deepEqual(JSON.parse(database.heroRead(stored.id, PLAYER, slot).record), file);
        assert.match(file.character.hero.guid, /^[0-9a-f-]{36}$/, "(given its id once, the same in both)");
        assert.deepEqual((await store.characters.list(PLAYER)).map((one) => [one.slot, one.name, one.savedAt]), [[1, "Ada", "2026-12-01T10:00:00.000Z"]]);
        assert.deepEqual(await store.characters.get(PLAYER, slot), file.character);
        assert.deepEqual([await store.characters.slotsOf(PLAYER), await store.characters.lastPlaces(), [...(await store.characters.origins())], await store.characters.get(PLAYER, 5)], [[1], [[10, 20]], [], null]);

        // The world saved: all a save does to the files, and the same text in the database
        assert.deepEqual((await store.world.load()).snapshot, null);

        for (let turn = 1; turn <= 8; turn++) {
            await store.world.save(snapshotOf(turn), { why: "turn" });
        }

        const loaded = await store.world.load();

        assert.deepEqual([loaded.snapshot, loaded.from, stored.meta.worldTime], [snapshotOf(8), "now.json.gz", 80]);
        assert.deepEqual(database.saveList(stored.id).map(({ seq }) => seq), [8, 7, 6, 5, 4, 3], "(as many as the files keep)");
        assert.deepEqual((await store.world.newest((one) => one.war.turn <= 5)).snapshot, snapshotOf(5));
        assert.equal(await store.world.newest(() => false), null);

        // The ledger's kept (nothing writes to it yet)
        assert.equal(store.ledger.kept, true);
        assert.deepEqual([(await store.ledger.append({ gold: 3 })).seq, (await store.ledger.since(0)).map(({ entry }) => entry)], [1, [{ gold: 3 }]]);

        // A hero forgotten: from both
        assert.equal(await store.characters.forget(PLAYER, slot), true);
        assert.deepEqual([database.heroSlots(stored.id, PLAYER), await store.characters.list(PLAYER)], [[], []]);

        const stands = database.comparing();

        assert.ok(stands.parts.characters.reads >= 8 && stands.parts.world.reads === 4, JSON.stringify(stands.parts));
        assert.deepEqual([stands.mismatched, stands.latest], [0, []]);
    });

    it("counts and keeps a read where the two disagree, and still answers from the files; a failing database never stops a save", async () => {
        const work = await folder();
        const stored = await worldsOf(work, "both").create({ name: "Oddwick", seed: 3, race: "human" });
        const { store } = stored;
        const database = databaseAt(path.join(work, DATABASE_FILE));

        await store.characters.keep(PLAYER, HERO);
        await store.world.save(snapshotOf(1));

        // The database's copy changed under it: the files' answer given, the disagreement kept
        database.heroWrite(stored.id, PLAYER, 1, JSON.stringify({ saveVersion: 1, savedAt: null, character: { hero: { name: "Imposter" } } }));
        assert.equal((await store.characters.list(PLAYER))[0].name, "Ada");
        database.heroRemove(stored.id, PLAYER, 1);
        assert.deepEqual(await store.characters.slotsOf(PLAYER), [1]);
        database.db.exec("DELETE FROM saves");
        assert.deepEqual((await store.world.load()).snapshot, snapshotOf(1));

        const stands = database.comparing();

        assert.deepEqual([stands.parts.characters.mismatched, stands.parts.world.mismatched, stands.lately], [2, 1, 3]);
        assert.deepEqual(stands.latest.map((one) => [one.world, one.part]), [[stored.id, "world"], [stored.id, "characters"], [stored.id, "characters"]]);
        assert.match(stands.latest[0].what, /its latest save: answered against answered otherwise/);
        assert.match(stands.latest.at(-1).what, new RegExp(`${PLAYER}'s hero in slot 1: answered against answered otherwise`));

        // The files copied in afresh (a backup restored under it): they agree again
        await store.resync();
        assert.equal((await store.characters.list(PLAYER))[0].name, "Ada");
        assert.deepEqual((await store.world.load()).snapshot, snapshotOf(1));
        assert.equal(database.comparing().mismatched, 3, "(nothing new disagreed)");

        // The database can't take a write: the save and the hero are kept in the files all the same, and it's counted
        database.db.exec("DROP TABLE saves; DROP TABLE heroes;");
        await store.world.save(snapshotOf(2));
        assert.deepEqual((await stored.load()).snapshot, snapshotOf(2));
        assert.deepEqual(await store.characters.keep(PLAYER, { hero: { name: "Bea" } }, { slot: 2 }), { ok: true, slot: 2 });
        assert.deepEqual((await stored.heroes.kept.slots(PLAYER)).sort(), [1, 2]);
        assert.ok(database.comparing().latest.some((one) => /a save: kept in the files and not the database/.test(one.what)));
        assert.ok(database.comparing().latest.some((one) => /kept in one and not the other/.test(one.what)));
    });

    it("copies a world's files in as the server opens it, and lets go of a world deleted; in sqlite, answers from the database with the files still written", async () => {
        const work = await folder();
        const plain = await worldsOf(work, "files").create({ name: "Oldwick", seed: 4, race: "human" });

        // Kept in files alone, as a server before this was: two heroes and three saves
        await plain.store.characters.keep(PLAYER, HERO);
        await plain.store.characters.keep(PLAYER, { hero: { name: "Bea", race: "elf" } });

        for (let turn = 1; turn <= 3; turn++) {
            await plain.store.world.save(snapshotOf(turn));
        }

        // The server started with storage at both: the world's files copied in as it's opened, nothing compared by that
        const both = await worldsOf(work, "both").open(plain.id);
        const database = databaseAt(path.join(work, DATABASE_FILE));

        assert.deepEqual([database.heroSlots(plain.id, PLAYER), database.saveList(plain.id).length, database.comparing().reads], [[1, 2], 3, 0]);
        assert.deepEqual((await both.store.characters.list(PLAYER)).map((one) => one.name), ["Ada", "Bea"]);
        assert.deepEqual((await both.store.world.newest((one) => one.war.turn === 2)).snapshot, snapshotOf(2));
        assert.equal(database.comparing().mismatched, 0);

        // Its own thread opens it without copying anything (the storage it's told), and reads the same
        const { StoredWorld } = await import("../server/storage/worlds.js");
        const threads = await StoredWorld.open(plain.folder, { storage: both.storage });

        assert.equal(threads.store.kind, "both");
        assert.deepEqual((await threads.store.world.load()).snapshot, snapshotOf(3));

        // In sqlite: the database's answers (its saves named by number), the files still written
        const lite = await worldsOf(work, "sqlite").open(plain.id);

        assert.equal(lite.store.kind, "sqlite");
        assert.deepEqual([(await lite.store.world.load()).from, (await lite.store.world.load()).snapshot], ["save 3", snapshotOf(3)]);
        await lite.store.world.save(snapshotOf(4));
        await lite.store.characters.keep(PLAYER, { hero: { name: "Cal" } }, { slot: 3 });
        assert.deepEqual([(await plain.load()).snapshot, await plain.heroes.slotsOf(PLAYER), (await lite.store.world.load()).from], [snapshotOf(4), [1, 2, 3], "save 4"]);
        assert.equal(database.comparing().mismatched, 0);

        // The world deleted: the database lets go of all it had of it
        await both.store.drop();
        assert.deepEqual([database.heroPlayers(plain.id), database.saveList(plain.id), database.seededAt(plain.id)], [[], [], null]);
    });
});

describe("a server with its storage at both (server/world-server.js, alerts.js, server-metrics.js)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    it("says nothing of storage as shipped; at both, counts what's compared, shows it on Health, and alerts when the two disagree", async () => {
        const work = await folder();
        let server = await WorldServer.open(work, { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false });

        assert.deepEqual([server.storage, server.storing(), (await signalsOf(server)).store, (await server.manage.health()).storing], ["files", null, null, null]);
        assert.ok(!Object.hasOwn(ALERT_WAITING, "store-mismatch") && ALERT_RULES["store-mismatch"] && ALERTS.mismatchHours === 24);

        const made = await server.createWorld({ name: "Meterwick", seed: 6, race: "human" });
        const stored = server.worlds.get(made.world);

        await stored.store.characters.keep(PLAYER, HERO);
        await stored.store.world.save(snapshotOf(1));
        await server.settings.change({ storage: "both" });
        assert.equal(server.storing(), null, "(it takes effect when the server next starts)");
        await server.close();
        assert.ok(!(await readdir(work)).includes(DATABASE_FILE));

        // Started again: every world's files copied in; reads compared from then on
        server = await WorldServer.open(work, { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false });

        const again = server.worlds.get(made.world);

        assert.deepEqual([server.storage, again.store.kind, server.storing().mode, server.storing().failed, server.storing().reads], ["both", "both", "both", null, 0]);
        assert.deepEqual((await again.store.characters.list(PLAYER)).map((one) => one.name), ["Ada"]);
        assert.deepEqual((await again.store.world.load()).snapshot, snapshotOf(1));

        const counted = () => Object.fromEntries(["compared", "mismatches"].map((name) => [name, (parseText(server.metrics.registry.text())[`pellagos_store_${name}_total`]?.samples ?? []).reduce((sum, sample) => sum + sample.value, 0)]));
        assert.deepEqual(counted(), { compared: server.storing().reads, mismatches: 0 });
        assert.ok(server.storing().reads >= 3);
        assert.equal((await signalsOf(server)).store.lately, 0);
        assert.equal((await server.manage.health()).storing.mismatched, 0);

        // The database's copy of the hero spoilt: the next read disagrees, the files' answer still given
        databaseAt(path.join(work, DATABASE_FILE)).heroWrite(made.world, PLAYER, 1, JSON.stringify({ saveVersion: 1, character: { hero: { name: "Imposter" } } }));
        assert.equal((await again.store.characters.list(PLAYER))[0].name, "Ada");
        assert.equal(counted().mismatches, 1);

        const signals = await signalsOf(server);
        const health = await server.manage.health();

        assert.equal(signals.store.lately, 1);
        assert.deepEqual([health.storing.mode, health.storing.mismatched, health.storing.latest[0].world, health.storing.latest[0].part], ["both", 1, made.world, "characters"]);

        // And the alert fires, saying how many and where to look
        await server.alerts.tick();

        const alert = [...server.alerts.firing.values()].find((one) => one.rule === "store-mismatch");

        assert.match(alert?.text ?? "", /A read of the server's database disagreed with its files in the last 24 hours\. The files are what players get; Health says which/);

        // A world run in its own thread and set aside: its thread saved it to both, by a database
        // of its own opening, and what the server then reads of it agrees
        const database = databaseAt(path.join(work, DATABASE_FILE));
        const run = await server.createWorld({ name: "Threadwick", seed: 7, race: "human" });
        const running = server.worlds.get(run.world);
        const disagreedBefore = database.comparing().mismatched;

        assert.deepEqual([running.store.kind, database.saveList(run.world)], ["both", []]);
        await server.manage.start(run.world);
        await server.manage.setAside(run.world);
        assert.equal(database.saveList(run.world).length, 1, "(a save from the world's own thread)");

        const fromThread = await running.store.world.load();

        assert.ok(fromThread.snapshot && fromThread.from === "now.json.gz");
        assert.equal(database.comparing().mismatched, disagreedBefore, "(and it's the save the files have)");

        // A backup restored under it: the files put back are copied in afresh, and still agree
        await server.manage.backUp(run.world);

        const [backup] = (await server.manage.backups(run.world)).filter((one) => one.kind === "backup");

        await server.manage.restore(run.world, backup.id);
        await running.store.world.load();
        assert.equal(database.comparing().mismatched, disagreedBefore);

        // An archive of the server carries its files and never the database
        const { readArchive } = await import("../server/storage/archive.js");
        const archived = readArchive((await server.manage.archive({ by: "a test" })).body);

        assert.ok([...archived.files.keys()].some((name) => name.endsWith("world.json")));
        assert.deepEqual([...archived.files.keys()].filter((name) => name.startsWith(DATABASE_FILE)), []);

        // A world deleted: nothing of it left in the database
        await server.manage.delete(made.world, "Meterwick");
        assert.deepEqual(databaseAt(path.join(work, DATABASE_FILE)).heroPlayers(made.world), []);
        await server.close();
    });
});

// Every file under a folder
function readdirSyncDeep(dir) {
    return readdirSyncEntries(dir).flatMap((entry) => (entry.isDirectory() ? readdirSyncDeep(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
}

function readdirSyncEntries(dir) {
    return readdirSync(dir, { withFileTypes: true });
}
