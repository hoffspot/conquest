// The ledger (generated/multiplayer_scaling_plan.md 6D-3): a trade kept whole. In the server's
// database (server/storage/sqlite.js ledgerCommit), a row of what changed hands and both traders'
// heroes in one transaction, under a key of its own: all of it, or none; the same key twice,
// nothing. Through a world's store (store.js ledger.commit, settle): the database first, at once,
// then the heroes' files; and files a stop left behind made sure of, once. And the host's hook
// (client/js/core/host.js onSwap, keptNow) that tells whoever alone keeps the world of a trade
// as it's made. The world server's own keeping of it is in test/world-server.test.js.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { STEP_MS } from "../client/js/core/battle.js";
import { HOST_PLAYER, Host } from "../client/js/core/host.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { closeDatabases, Database, DATABASE_FILE, DatabaseError, SCHEMA_VERSION, sqliteAvailable, sqliteModule } from "../server/storage/sqlite.js";
import { KeptHeroes } from "../server/storage/heroes.js";
import { STORE, STORE_OWN } from "../server/storage/store.js";
import { JOURNAL, WorldStore } from "../server/storage/worlds.js";

const made = [];
const PLAYER = "K7Q2MXD4RT";
const OTHER = "M3P9WZD2HV";
const KEY = "0f8fad5b-d9cb-469f-a165-70867728950e";
const hero = (name, gold) => ({ hero: { name, race: "human", weapon: "sword" }, talks: {}, explored: [], progress: { gold }, standing: {}, followers: [] });
const recordOf = (name, gold, at) => JSON.stringify(KeptHeroes.recordOf(hero(name, gold), new Date(at)));

after(async () => {
    closeDatabases();
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

const journalOf = (world) => readFile(path.join(world.folder, JOURNAL), "utf8");

async function folder() {
    const work = await mkdtemp(path.join(os.tmpdir(), "pellagos-ledger-"));

    made.push(work);

    return work;
}

describe("a trade in the server's database (sqlite.js ledgerCommit)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    it("keeps the row and both heroes at once; the same key twice changes nothing; and a commit that can't be whole keeps none of it", async () => {
        let now = Date.UTC(2026, 11, 3, 10);
        const database = new Database(path.join(await folder(), DATABASE_FILE), { clock: () => new Date(now) });
        const heroes = (ada, bryn) => [
            { player: PLAYER, slot: 1, record: recordOf("Ada", ada, now), writtenAt: now },
            { player: OTHER, slot: 2, record: recordOf("Bryn", bryn, now), writtenAt: now },
        ];
        const gold = (player, slot) => JSON.parse(database.heroRead("w1", player, slot)?.record ?? "null")?.character.progress.gold ?? null;

        database.heroWrite("w1", PLAYER, 1, recordOf("Ada", 60, now), now);
        database.heroWrite("w1", OTHER, 2, recordOf("Bryn", 5, now), now);
        now += 1000;

        const kept = database.ledgerCommit("w1", { key: KEY, entry: { kind: "trade", given: { a: { gold: 50 } } }, heroes: heroes(10, 55) });

        assert.deepEqual(kept, { seq: 1, at: new Date(now).toISOString(), again: false });
        assert.deepEqual([gold(PLAYER, 1), gold(OTHER, 2)], [10, 55]);
        assert.deepEqual(database.ledgerSince("w1"), [{ seq: 1, at: kept.at, key: KEY, entry: { kind: "trade", given: { a: { gold: 50 } } } }]);

        // (The same key again, whatever it says now: the row there is given back, and no hero's touched)
        now += 1000;
        assert.deepEqual(database.ledgerCommit("w1", { key: KEY, entry: { kind: "trade", given: {} }, heroes: heroes(0, 65) }), { seq: 1, at: kept.at, again: true });
        assert.deepEqual([gold(PLAYER, 1), gold(OTHER, 2)], [10, 55]);
        assert.equal(database.ledgerSince("w1").length, 1);
        // (The same key in another world is another row: a key is a world's own)
        assert.equal(database.ledgerCommit("w2", { key: KEY, entry: {}, heroes: [] }).again, false);

        // (One hero that can't be written, after the other was: neither's kept, and no row)
        assert.throws(() => database.ledgerCommit("w1", { key: "another-key-1", entry: { kind: "trade" }, heroes: [{ player: PLAYER, slot: 1, record: recordOf("Ada", 0, now), writtenAt: now }, { player: OTHER, slot: 2, record: null, writtenAt: now }] }));
        assert.deepEqual([gold(PLAYER, 1), gold(OTHER, 2)], [10, 55], "the first hero's write went back with the second's failure");
        assert.equal(database.ledgerSince("w1").length, 1);
        // (And usable still: nothing left half done)
        assert.equal(database.ledgerCommit("w1", { key: "another-key-1", entry: { kind: "trade" }, heroes: heroes(9, 56) }).seq, 3);
        assert.deepEqual([gold(PLAYER, 1), gold(OTHER, 2)], [9, 56]);

        // (A key that isn't one: refused, nothing written. A row with no key, as before, is still taken)
        for (const key of ["short", "", null, "has a space in it", "x".repeat(65)]) {
            assert.throws(() => database.ledgerCommit("w1", { key, entry: {}, heroes: [] }), DatabaseError);
        }

        assert.deepEqual(database.ledgerAdd("w1", { kind: "note" }).seq, 4);
        assert.equal(database.ledgerSince("w1", 3)[0].key, null);

        // (How far a world's files are settled: its own, and gone with the world)
        assert.equal(database.settledSeq("w1"), 0);
        database.settledSet("w1", 3);
        database.settledSet("w1", 4);
        assert.deepEqual([database.settledSeq("w1"), database.settledSeq("w2")], [4, 0]);
        database.drop("w1");
        assert.deepEqual([database.settledSeq("w1"), database.ledgerSince("w1"), gold(PLAYER, 1)], [0, [], null]);
        database.close();
    });

    it("brings a database an older server laid out forward: its ledger's rows kept, keyless, and keys taken from then on", async () => {
        const file = path.join(await folder(), DATABASE_FILE);
        const old = new (sqliteModule().DatabaseSync)(file);

        // (As version 1 laid it out: the ledger without keys, and no word of what's settled)
        old.exec(`
            CREATE TABLE heroes (world TEXT NOT NULL, player TEXT NOT NULL, slot INTEGER NOT NULL, written_at REAL NOT NULL, record TEXT NOT NULL, PRIMARY KEY (world, player, slot)) WITHOUT ROWID;
            CREATE TABLE saves (world TEXT NOT NULL, seq INTEGER NOT NULL, saved_at TEXT NOT NULL, why TEXT NOT NULL, about TEXT NOT NULL, zipped BLOB NOT NULL, PRIMARY KEY (world, seq)) WITHOUT ROWID;
            CREATE TABLE ledger (seq INTEGER PRIMARY KEY AUTOINCREMENT, world TEXT NOT NULL, at TEXT NOT NULL, entry TEXT NOT NULL);
            CREATE INDEX ledger_world ON ledger (world, seq);
            CREATE TABLE seeded (world TEXT PRIMARY KEY, at TEXT NOT NULL) WITHOUT ROWID;
            CREATE TABLE compared (part TEXT PRIMARY KEY, reads INTEGER NOT NULL DEFAULT 0, mismatched INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
            CREATE TABLE mismatches (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, world TEXT NOT NULL, part TEXT NOT NULL, what TEXT NOT NULL);
            INSERT INTO ledger (world, at, entry) VALUES ('w1', '2026-12-01T00:00:00.000Z', '{"kind":"old"}');
            PRAGMA user_version = 1;
        `);
        old.close();

        const database = new Database(file);

        assert.equal(SCHEMA_VERSION, 3);
        assert.equal(database.db.prepare("PRAGMA user_version").get().user_version, 3);
        assert.deepEqual(database.ledgerSince("w1"), [{ seq: 1, at: "2026-12-01T00:00:00.000Z", key: null, entry: { kind: "old" } }]);
        assert.deepEqual([database.ledgerCommit("w1", { key: KEY, entry: {}, heroes: [] }).seq, database.ledgerCommit("w1", { key: KEY, entry: {}, heroes: [] }).again], [2, true]);
        assert.equal(database.settledSeq("w1"), 0);
        database.close();
    });
});

describe("what's kept undone, back to a save (sqlite.js ledgerMark, ledgerUndo; the plan's 6D-4)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    it("keeps what each hero was before with every row, marks each save by its hash, and undoes every row after a mark at once: each hero as it was at the mark, one never kept before as they came in or gone", async () => {
        let now = Date.UTC(2026, 11, 3, 10);
        const database = new Database(path.join(await folder(), DATABASE_FILE), { clock: () => new Date(now) });
        const gold = (player) => JSON.parse(database.heroRead("w1", player, 1)?.record ?? "null")?.character.progress.gold ?? null;
        const kept = (player, amount, fresh) => ({ player, slot: 1, record: recordOf(player, amount, now), writtenAt: now, ...(fresh === undefined ? {} : { fresh: recordOf(player, fresh, 0) }) });
        const key = (n) => `key-${String(n).padStart(8, "0")}`;
        const [CAM, NEW] = ["C4M9XZD2HV", "N3W9XZD2HV"];

        database.heroWrite("w1", PLAYER, 1, recordOf(PLAYER, 60, now), now);
        database.heroWrite("w1", OTHER, 1, recordOf(OTHER, 5, now), now);

        const first = database.ledgerMark("w1", { kind: "save", hash: "aaa" }, { keep: 3 });

        assert.deepEqual([database.ledgerSaved("w1", "aaa"), database.ledgerSaved("w1", "zzz"), database.ledgerSaved("w2", "aaa")], [first.seq, null, null]);
        // (A trade; then one who came in new leaves, as they came in with 100; one with nothing known of before; and the first trader again)
        now += 1000;
        database.ledgerCommit("w1", { key: key(1), entry: { kind: "trade" }, heroes: [kept(PLAYER, 10), kept(OTHER, 55)] });
        database.ledgerCommit("w1", { key: key(2), entry: { kind: "leave" }, heroes: [kept(CAM, 130, 100)] });
        database.ledgerCommit("w1", { key: key(3), entry: { kind: "leave" }, heroes: [kept(NEW, 7)] });
        now += 1000;
        database.ledgerCommit("w1", { key: key(4), entry: { kind: "leave" }, heroes: [kept(PLAYER, 2)] });
        assert.deepEqual([gold(PLAYER), gold(OTHER), gold(CAM), gold(NEW)], [2, 55, 130, 7]);

        const undone = database.ledgerUndo("w1", first.seq, { why: "reopened" });

        assert.deepEqual([undone.rows, undone.heroes.map(({ player, record }) => [player, record === null])], [4, [[PLAYER, false], [NEW, true], [CAM, false], [OTHER, false]]]);
        assert.deepEqual([gold(PLAYER), gold(OTHER), gold(CAM), gold(NEW)], [60, 5, 100, null], "each as at the mark: through two rows for one of them");

        const rows = database.ledgerSince("w1");

        assert.deepEqual(rows.map(({ entry }) => entry.kind), ["save", "trade", "leave", "leave", "leave", "undone"]);
        assert.deepEqual([rows.at(-1).entry.after, rows.at(-1).entry.rows, rows.at(-1).entry.why, rows.at(-1).entry.heroes.length], [first.seq, 4, "reopened", 4]);
        // (Once: there's nothing left to undo, and nothing's written for it)
        assert.equal(database.ledgerUndo("w1", first.seq), null);
        assert.equal(database.ledgerSince("w1").length, 6);

        // What's kept after is undone from the same mark, the rows undone before passed over
        now += 1000;
        database.ledgerCommit("w1", { key: key(5), entry: { kind: "trade" }, heroes: [kept(PLAYER, 0), kept(OTHER, 65)] });
        assert.equal(database.ledgerUndo("w1", first.seq).rows, 1);
        assert.deepEqual([gold(PLAYER), gold(OTHER)], [60, 5]);

        // A mark kept of no more than asked: the oldest let go of, and what was before every row
        // older than the oldest kept (it's in every save there is, and never undone)
        database.ledgerCommit("w1", { key: key(6), entry: { kind: "leave" }, heroes: [kept(PLAYER, 59)] });

        const marks = ["bbb", "ccc", "ddd"].map((hash) => database.ledgerMark("w1", { kind: "save", hash }, { keep: 3 }).seq);

        assert.deepEqual([database.ledgerSaved("w1", "aaa"), database.ledgerSaved("w1", "bbb"), database.ledgerSaved("w1", "ddd")], [null, marks[0], marks[2]]);
        assert.equal(database.ledgerUndo("w1", 0), null, "nothing older than the oldest mark kept can be undone");
        assert.equal(gold(PLAYER), 59);

        // And nothing at all, once it's closed (a backup put back under it)
        database.ledgerCommit("w1", { key: key(7), entry: { kind: "leave" }, heroes: [kept(PLAYER, 1)] });
        database.ledgerClose("w1");
        assert.equal(database.ledgerUndo("w1", 0), null);
        assert.equal(gold(PLAYER), 1);
        database.close();
    });
});

describe("a trade through a world's store (store.js ledger.commit, settle)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    const worldsOf = (work, mode) => new WorldStore(work, { storage: () => mode });

    it("is part of what every store answers to; kept nowhere by files alone", async () => {
        assert.deepEqual(STORE.ledger, ["append", "since", "commit", "mark", "saved", "undo", "close"]);
        assert.deepEqual(STORE_OWN, ["resync", "drop", "settle"]);

        const { id } = await worldsOf(await folder(), "files").create({ name: "Filewick", seed: 3, race: "human" });
        const work = await folder();
        const world = await worldsOf(work, "files").create({ name: "Plainwick", seed: 3, race: "human" });

        assert.ok(id);
        assert.equal(world.store.ledger.kept, false);
        assert.equal(world.store.ledger.commit({ key: KEY, entry: {}, heroes: [{ player: PLAYER, slot: 1, character: hero("Ada", 1) }] }), null);
        assert.deepEqual(await world.store.characters.slotsOf(PLAYER), [], "nothing written: a world on files alone keeps its heroes as it always has");
        assert.deepEqual(await world.store.settle(), []);
    });

    for (const mode of ["both", "sqlite"]) {
        it(`keeps both heroes and the row in the database as it returns, then in the heroes' files; the same key twice, nothing (${mode})`, async () => {
            const world = await worldsOf(await folder(), mode).create({ name: "Pairwick", seed: 3, race: "human" });
            const { store } = world;
            const gold = async (kept, player, slot) => (await kept.read(player, slot).catch(() => null))?.character.progress.gold ?? null;
            const when = new Date(Date.UTC(2026, 11, 3, 10));

            await store.characters.keep(PLAYER, hero("Ada", 60), { slot: 1, when: new Date(when - 60000) });
            await store.characters.keep(OTHER, hero("Bryn", 5), { slot: 2, when: new Date(when - 60000) });

            const done = store.ledger.commit({ key: KEY, entry: { kind: "trade", from: "a", to: "b", given: { a: { gold: 50, items: [] }, b: { gold: 0, items: [] } } }, heroes: [{ player: PLAYER, slot: 1, character: hero("Ada", 10) }, { player: OTHER, slot: 2, character: hero("Bryn", 55) }], when });

            // (Done as it returned, in the database: not a promise of it)
            assert.deepEqual([done.seq > 0, done.again, typeof done.at], [true, false, "string"]);
            assert.deepEqual([await gold(store.heroes.rows, PLAYER, 1), await gold(store.heroes.rows, OTHER, 2)], [10, 55]);
            await done.mirrored;
            assert.deepEqual([await gold(store.heroes.files, PLAYER, 1), await gold(store.heroes.files, OTHER, 2)], [10, 55]);
            // (As the world would take each in again, by either: one record)
            assert.equal((await store.characters.get(PLAYER, 1)).progress.gold, 10);
            assert.equal((await store.characters.list(OTHER))[0].savedAt, when.toISOString());

            const [row] = await store.ledger.since(0);

            assert.equal(row.key, KEY);
            assert.deepEqual(row.entry.heroes, [{ player: PLAYER, slot: 1 }, { player: OTHER, slot: 2 }], "the row names whose records it made");
            assert.equal(row.entry.given.a.gold, 50);

            const again = store.ledger.commit({ key: KEY, entry: { kind: "trade" }, heroes: [{ player: PLAYER, slot: 1, character: hero("Ada", 0) }], when: new Date(when.getTime() + 1000) });

            await again.mirrored;
            assert.deepEqual([again.again, again.seq, await gold(store.heroes.rows, PLAYER, 1), await gold(store.heroes.files, PLAYER, 1), (await store.ledger.since(0)).length], [true, done.seq, 10, 10, 1]);

            // (Not a character: refused before anything's written)
            assert.throws(() => store.ledger.commit({ key: "another-key-2", entry: {}, heroes: [{ player: PLAYER, slot: 1, character: null }] }), /Not a character/);
            assert.equal((await store.ledger.since(0)).length, 1);
        });
    }

    it("makes its files sure of what its ledger kept, after a stop between a trade's commit and its files: the newer record to its file, once; never an older one over a newer", async () => {
        const work = await folder();
        const world = await worldsOf(work, "both").create({ name: "Stopwick", seed: 3, race: "human" });
        const { store } = world;
        const gold = async (kept, player, slot) => (await kept.read(player, slot).catch(() => null))?.character.progress.gold ?? null;
        const t0 = Date.UTC(2026, 11, 3, 10);

        await store.characters.keep(PLAYER, hero("Ada", 60), { slot: 1, when: new Date(t0) });
        await store.characters.keep(OTHER, hero("Bryn", 5), { slot: 2, when: new Date(t0) });

        // (The trade's commit, and the server gone before either file was written: the database
        // has both as they are after it, the files as they were before)
        const kept = recordOf;

        store.database.ledgerCommit(world.id, { key: KEY, entry: { kind: "trade", heroes: [{ player: PLAYER, slot: 1 }, { player: OTHER, slot: 2 }] }, heroes: [{ player: PLAYER, slot: 1, record: kept("Ada", 10, t0 + 5000), writtenAt: t0 + 5000 }, { player: OTHER, slot: 2, record: kept("Bryn", 55, t0 + 5000), writtenAt: t0 + 5000 }] });
        assert.deepEqual([await gold(store.heroes.files, PLAYER, 1), await gold(store.heroes.files, OTHER, 2)], [60, 5]);

        // (Bryn left after the trade and was kept, later still: his file's the newer, and stands)
        await store.heroes.files.write(OTHER, 2, JSON.parse(kept("Bryn", 70, t0 + 9000)));

        assert.deepEqual(await store.settle(), [{ seq: 1, player: PLAYER, slot: 1 }]);
        assert.deepEqual([await gold(store.heroes.files, PLAYER, 1), await gold(store.heroes.files, OTHER, 2)], [10, 70]);
        assert.deepEqual(await store.settle(), [], "each row once");
        assert.equal(store.database.settledSeq(world.id), 1);

        // What was undone and never reached its files (the server stopped between): settled as
        // the database has it, older than the file or gone from it
        const mark = store.ledger.mark({ kind: "save", hash: "abc" });

        store.database.ledgerCommit(world.id, { key: "undone-key-1", entry: { kind: "leave", heroes: [{ player: PLAYER, slot: 1 }] }, heroes: [{ player: PLAYER, slot: 1, record: kept("Ada", 500, t0 + 20000), writtenAt: t0 + 20000 }] });
        store.database.ledgerCommit(world.id, { key: "undone-key-2", entry: { kind: "leave", heroes: [{ player: "N3W9XZD2HV", slot: 1 }] }, heroes: [{ player: "N3W9XZD2HV", slot: 1, record: kept("Nell", 9, t0 + 20000), writtenAt: t0 + 20000 }] });
        await store.settle();
        assert.deepEqual([await gold(store.heroes.files, PLAYER, 1), await gold(store.heroes.files, "N3W9XZD2HV", 1)], [500, 9]);
        assert.equal(store.database.ledgerUndo(world.id, mark.seq).rows, 2);
        assert.deepEqual([await gold(store.heroes.files, PLAYER, 1), await gold(store.heroes.files, "N3W9XZD2HV", 1)], [500, 9], "(the files not yet)");
        assert.deepEqual((await store.settle()).map(({ player }) => player).sort(), ["K7Q2MXD4RT", "N3W9XZD2HV"]);
        assert.deepEqual([await gold(store.heroes.files, PLAYER, 1), await gold(store.heroes.files, "N3W9XZD2HV", 1), await gold(store.heroes.rows, PLAYER, 1)], [10, null, 10]);

        // (The server opening the world does it before it copies the files in afresh, which would
        // otherwise lose what only the database had; and its journal says)
        const other = await worldsOf(work, "both").create({ name: "Openwick", seed: 4, race: "human" });

        await other.store.characters.keep(PLAYER, hero("Ada", 60), { slot: 1, when: new Date(t0) });
        other.store.database.ledgerCommit(other.id, { key: KEY, entry: { kind: "trade", heroes: [{ player: PLAYER, slot: 1 }] }, heroes: [{ player: PLAYER, slot: 1, record: kept("Ada", 10, t0 + 5000), writtenAt: t0 + 5000 }] });

        const opened = await worldsOf(work, "both").open(other.id);

        assert.equal((await opened.store.characters.get(PLAYER, 1)).progress.gold, 10);
        assert.equal(await gold(opened.store.heroes.rows, PLAYER, 1), 10, "and the database still has it, the files copied in after");
        assert.match(await journalOf(opened), /A hero's file was brought up to what the ledger kept of its last trade/);
    });
});

describe("a trade told to whoever alone keeps the world (host.js onSwap, keptNow)", () => {
    const HERO = Object.freeze({ name: "Ada", shape: {}, look: {}, weapon: "sword", boots: false });
    const run = (host, ms) => {
        for (let t = 0; t < ms; t += STEP_MS) {
            host.advance(STEP_MS);
        }
    };
    const together = () => {
        const host = new Host(buildWorld({ seed: 2 }), { populate: false });

        host.join({ id: HOST_PLAYER, hero: HERO, progress: { gold: 40, pack: [{ id: "potion", count: 3 }] } });
        host.join({ id: "bryn", hero: { ...HERO, name: "Bryn" }, progress: { gold: 10, pack: [] }, square: host.battle.actor(HOST_PLAYER).square });

        return host;
    };
    const rev = (host) => [...host.trades.values()].find(({ open }) => open)?.rev ?? 0;
    const trade = (host, gold) => {
        host.command(HOST_PLAYER, { type: "trade", with: "bryn" });
        host.command("bryn", { type: "trade", with: HOST_PLAYER });
        host.command(HOST_PLAYER, { type: "offer", gold, items: [{ id: "potion", quality: "common", count: 2 }] });
        host.command(HOST_PLAYER, { type: "agree", rev: rev(host) });

        return host.command("bryn", { type: "agree", rev: rev(host) });
    };

    it("is told once, as the trade's made, with what changed hands and both as they then are; never of a trade that wasn't made; and changes nothing of the world", () => {
        const host = together();
        const told = [];

        assert.equal(host.onSwap, null, "nobody's told unless someone asks to be");
        host.onSwap = (swap) => told.push({ ...swap, ada: host.keptNow(swap.from).progress.gold, bryn: host.keptNow(swap.to).progress.gold });
        assert.deepEqual(trade(host, 25), { ok: true });
        assert.deepEqual(told, [{ trade: "trade-1", from: HOST_PLAYER, to: "bryn", given: { [HOST_PLAYER]: { gold: 25, items: [{ id: "potion", quality: "common", count: 2 }] }, bryn: { gold: 0, items: [] } }, ada: 15, bryn: 35 }]);

        // (One that can't be made: more than there is by the time it's agreed. Not told)
        host.command(HOST_PLAYER, { type: "trade", with: "bryn" });
        host.command("bryn", { type: "trade", with: HOST_PLAYER });
        host.command(HOST_PLAYER, { type: "offer", gold: 15, items: [] });
        host.players.get(HOST_PLAYER).progress.gold = 3;
        host.command(HOST_PLAYER, { type: "agree", rev: rev(host) });
        assert.equal(host.command("bryn", { type: "agree", rev: rev(host) }).ok, false);
        assert.equal(told.length, 1);

        // (Nothing of the world's: a copy told and one not told are the same world after it)
        const [one, other] = [together(), together()];

        one.onSwap = () => one.keptNow("bryn");
        trade(one, 25);
        trade(other, 25);
        run(one, 200);
        run(other, 200);
        assert.equal(one.snapshotText(), other.snapshotText());
        assert.ok(!one.snapshotText().includes("onSwap"));
    });

    it("gives a character as it would be kept were they to leave now, they staying: what leaving gives, with where and how they are", () => {
        const host = together();
        const before = host.snapshotText();
        const now = host.keptNow("bryn");

        assert.equal(host.snapshotText(), before, "read, nothing changed");
        assert.equal(host.keptNow("nobody"), null);
        assert.deepEqual(now.place, host.placeOf("bryn"));
        assert.deepEqual(now.vitals, host.vitalsOf("bryn"));

        const character = { ...now };

        delete character.place;
        delete character.vitals;
        assert.deepEqual(character, host.leave("bryn"));
    });
});
