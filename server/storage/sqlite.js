// The server's database (generated/multiplayer_scaling_plan.md 6D-2): pellagos.db in the data
// folder, SQLite through Node's own node:sqlite, so the server still needs nothing but Node. Every
// statement the server runs against it is in this file and nowhere else.
//
// It holds what a world's store keeps (store.js): its players' characters, its own saves, and a
// ledger of what changes hands; and, of the two stores set side by side (the server's `storage`
// setting at "both"), how many reads were compared and which disagreed. With `storage` at "files",
// as shipped, the database isn't opened and the file isn't made.
//
//   heroes       a kept hero: (world, player, slot) -> its record as a world's heroes/ file has it
//   saves        a world's saves, the newest SAVES_KEPT: its snapshot's text, gzipped
//   ledger       a row a trade, or a hero kept as their player left, written with the heroes in
//                one transaction (ledgerCommit; the plan's 6D-3), under a key of its own: the same
//                key twice changes nothing. With what each hero was before, and marks of each
//                save, so that a world opened again from a save has its heroes as that save had
//                them (ledgerMark, ledgerUndo; 6D-4)
//   settled      how far down a world's ledger its files have been made sure of (store.js settle)
//   records      the server's own records, beside their files (records.js; the plan's 6D-5): its
//                players, its reports and its audit log, each a part, each record by its id
//   seeded       the worlds whose files have been copied in
//   compared     how many reads of each part were compared, and how many disagreed
//   mismatches   the latest MISMATCHES_KEPT that disagreed: when, which world, which part, what
//
// It's opened once by the server and once by each world's thread: write-ahead logging lets them
// read while one writes, and one that finds it busy waits BUSY_MS before giving up. node:sqlite is
// synchronous: a statement's done when it returns.

import { createRequire } from "node:module";

/** The database's file in the data folder. */
export const DATABASE_FILE = "pellagos.db";

/**
 * The files the database is on the disk (its own, and its write-ahead log's two). An update
 * leaves them out of the server's own backup, since a database copied while it's written to may
 * not be whole; so a rollback, which clears the data folder's own files, lets go of them, and the
 * server copies every world's files into a new one as it next opens them (update/updater.js,
 * update/installed.js rollBack).
 */
export const DATABASE_FILES = Object.freeze([DATABASE_FILE, `${DATABASE_FILE}-wal`, `${DATABASE_FILE}-shm`]);

/** How long one that finds the database busy waits for it (ms). */
export const BUSY_MS = 5000;

/** How the database is laid out (its user_version): bump it, with a step in SCHEMA, when a table changes. */
export const SCHEMA_VERSION = 4;

/** How many of a world's saves are kept (as its files keep: the latest and five autosaves), and how many mismatches. */
export const SAVES_KEPT = 6;
export const MISMATCHES_KEPT = 200;

/** The parts of a store whose reads are compared. */
export const COMPARED_PARTS = Object.freeze(["characters", "world", "players", "reports", "audit"]);

// What makes the database, a version at a time: [n] takes it from version n to n + 1
const SCHEMA = Object.freeze({
    0: `
        CREATE TABLE heroes (world TEXT NOT NULL, player TEXT NOT NULL, slot INTEGER NOT NULL, written_at REAL NOT NULL, record TEXT NOT NULL, PRIMARY KEY (world, player, slot)) WITHOUT ROWID;
        CREATE TABLE saves (world TEXT NOT NULL, seq INTEGER NOT NULL, saved_at TEXT NOT NULL, why TEXT NOT NULL, about TEXT NOT NULL, zipped BLOB NOT NULL, PRIMARY KEY (world, seq)) WITHOUT ROWID;
        CREATE TABLE ledger (seq INTEGER PRIMARY KEY AUTOINCREMENT, world TEXT NOT NULL, at TEXT NOT NULL, entry TEXT NOT NULL);
        CREATE INDEX ledger_world ON ledger (world, seq);
        CREATE TABLE seeded (world TEXT PRIMARY KEY, at TEXT NOT NULL) WITHOUT ROWID;
        CREATE TABLE compared (part TEXT PRIMARY KEY, reads INTEGER NOT NULL DEFAULT 0, mismatched INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
        CREATE TABLE mismatches (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, world TEXT NOT NULL, part TEXT NOT NULL, what TEXT NOT NULL);
    `,
    // (The ledger's rows keyed, so a trade's can't be written twice; and how far each world's files are settled: 6D-3)
    1: `
        ALTER TABLE ledger ADD COLUMN key TEXT;
        CREATE UNIQUE INDEX ledger_key ON ledger (world, key) WHERE key IS NOT NULL;
        CREATE TABLE settled (world TEXT PRIMARY KEY, seq INTEGER NOT NULL) WITHOUT ROWID;
    `,
    // (Each row's kind, and what each hero it wrote was before it, so that a world opened again
    // from a save can be put back to that save with its heroes: 6D-4)
    2: `
        ALTER TABLE ledger ADD COLUMN kind TEXT;
        ALTER TABLE ledger ADD COLUMN before TEXT;
        CREATE INDEX ledger_kind ON ledger (world, kind, seq);
    `,
    // (The server's own records, beside their files: its players, its reports, its audit log. 6D-5)
    3: `
        CREATE TABLE records (part TEXT NOT NULL, id TEXT NOT NULL, record TEXT NOT NULL, PRIMARY KEY (part, id)) WITHOUT ROWID;
    `,
});

/** Node's own SQLite, or null where this Node hasn't one (before 22.5, or 22.5 to 22.12 without its flag). */
export function sqliteModule() {
    try {
        return createRequire(import.meta.url)("node:sqlite");
    } catch {
        return null;
    }
}

/** Whether this Node can open the database. */
export const sqliteAvailable = () => sqliteModule() !== null;

/** The database couldn't be opened, or is one a newer server laid out. */
export class DatabaseError extends Error {}

export class Database {
    /**
     * The database at `file` opened (made, and laid out, if it isn't there; brought forward if an
     * older server laid it out; refused if a newer one did). Throws a DatabaseError where this
     * Node has no SQLite.
     */
    constructor(file, { clock = () => new Date() } = {}) {
        const sqlite = sqliteModule();

        if (!sqlite) {
            throw new DatabaseError("This Node has no SQLite of its own (node:sqlite, from Node 22.13): the server's storage stays in files.");
        }

        this.file = file;
        this.clock = clock;
        this.db = new sqlite.DatabaseSync(file);
        this.db.exec(`PRAGMA busy_timeout = ${BUSY_MS}; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;`);

        let version = this.db.prepare("PRAGMA user_version").get().user_version;

        if (version > SCHEMA_VERSION) {
            this.db.close();

            throw new DatabaseError(`${file} was laid out by a newer server (version ${version} of it, and this one knows ${SCHEMA_VERSION}).`);
        }

        while (version < SCHEMA_VERSION) {
            this.db.exec(`BEGIN IMMEDIATE; ${SCHEMA[version]} PRAGMA user_version = ${version + 1}; COMMIT;`);
            version++;
        }

        const prepare = (sql) => this.db.prepare(sql);

        this.statements = {
            heroPlayers: prepare("SELECT DISTINCT player FROM heroes WHERE world = ? ORDER BY player"),
            heroSlots: prepare("SELECT slot FROM heroes WHERE world = ? AND player = ? ORDER BY slot"),
            heroRead: prepare("SELECT record, written_at FROM heroes WHERE world = ? AND player = ? AND slot = ?"),
            heroWrite: prepare("INSERT INTO heroes (world, player, slot, written_at, record) VALUES (?, ?, ?, ?, ?) ON CONFLICT (world, player, slot) DO UPDATE SET written_at = excluded.written_at, record = excluded.record"),
            heroRemove: prepare("DELETE FROM heroes WHERE world = ? AND player = ? AND slot = ?"),
            saveNext: prepare("SELECT COALESCE(MAX(seq), 0) + 1 AS seq FROM saves WHERE world = ?"),
            saveAdd: prepare("INSERT INTO saves (world, seq, saved_at, why, about, zipped) VALUES (?, ?, ?, ?, ?, ?)"),
            saveTrim: prepare("DELETE FROM saves WHERE world = ? AND seq <= ?"),
            saveList: prepare("SELECT seq, saved_at, why FROM saves WHERE world = ? ORDER BY seq DESC"),
            saveRead: prepare("SELECT about, zipped FROM saves WHERE world = ? AND seq = ?"),
            ledgerAdd: prepare("INSERT INTO ledger (world, at, entry) VALUES (?, ?, ?)"),
            ledgerSince: prepare("SELECT seq, at, key, kind, entry FROM ledger WHERE world = ? AND seq > ? ORDER BY seq"),
            ledgerKeyed: prepare("INSERT INTO ledger (world, at, key, kind, entry, before) VALUES (?, ?, ?, ?, ?, ?)"),
            ledgerMarked: prepare("INSERT INTO ledger (world, at, kind, entry) VALUES (?, ?, ?, ?)"),
            ledgerNthOf: prepare("SELECT seq FROM ledger WHERE world = ? AND kind = ? ORDER BY seq DESC LIMIT 1 OFFSET ?"),
            ledgerLastWith: prepare("SELECT seq FROM ledger WHERE world = ? AND kind = 'save' AND json_extract(entry, '$.hash') = ? ORDER BY seq DESC LIMIT 1"),
            ledgerDropKind: prepare("DELETE FROM ledger WHERE world = ? AND kind = ? AND seq < ?"),
            ledgerForgetBefore: prepare("UPDATE ledger SET before = NULL WHERE world = ? AND seq < ? AND before IS NOT NULL"),
            recordsOf: prepare("SELECT id, record FROM records WHERE part = ? ORDER BY id"),
            recordPut: prepare("INSERT INTO records (part, id, record) VALUES (?, ?, ?) ON CONFLICT (part, id) DO UPDATE SET record = excluded.record"),
            recordDrop: prepare("DELETE FROM records WHERE part = ? AND id = ?"),
            recordsDrop: prepare("DELETE FROM records WHERE part = ?"),
            ledgerForgetAfter: prepare("UPDATE ledger SET before = NULL WHERE world = ? AND seq > ? AND before IS NOT NULL"),
            ledgerBefores: prepare("SELECT seq, before FROM ledger WHERE world = ? AND seq > ? AND before IS NOT NULL ORDER BY seq DESC"),
            ledgerByKey: prepare("SELECT seq, at FROM ledger WHERE world = ? AND key = ?"),
            settledGet: prepare("SELECT seq FROM settled WHERE world = ?"),
            settledSet: prepare("INSERT INTO settled (world, seq) VALUES (?, ?) ON CONFLICT (world) DO UPDATE SET seq = excluded.seq"),
            dropSettled: prepare("DELETE FROM settled WHERE world = ?"),
            seededGet: prepare("SELECT at FROM seeded WHERE world = ?"),
            seededSet: prepare("INSERT INTO seeded (world, at) VALUES (?, ?) ON CONFLICT (world) DO UPDATE SET at = excluded.at"),
            dropHeroes: prepare("DELETE FROM heroes WHERE world = ?"),
            dropSaves: prepare("DELETE FROM saves WHERE world = ?"),
            dropLedger: prepare("DELETE FROM ledger WHERE world = ?"),
            dropSeeded: prepare("DELETE FROM seeded WHERE world = ?"),
            comparedAdd: prepare("INSERT INTO compared (part, reads, mismatched) VALUES (?, 1, ?) ON CONFLICT (part) DO UPDATE SET reads = reads + 1, mismatched = mismatched + excluded.mismatched"),
            comparedAll: prepare("SELECT part, reads, mismatched FROM compared ORDER BY part"),
            mismatchAdd: prepare("INSERT INTO mismatches (at, world, part, what) VALUES (?, ?, ?, ?)"),
            mismatchTrim: prepare("DELETE FROM mismatches WHERE id <= (SELECT MAX(id) FROM mismatches) - ?"),
            mismatchList: prepare("SELECT at, world, part, what FROM mismatches ORDER BY id DESC LIMIT ?"),
            mismatchSince: prepare("SELECT COUNT(*) AS count FROM mismatches WHERE at >= ?"),
        };
    }

    // Several statements as one: all of them kept, or none
    #together(work) {
        this.db.exec("BEGIN IMMEDIATE");

        try {
            const result = work();

            this.db.exec("COMMIT");

            return result;
        } catch (error) {
            this.db.exec("ROLLBACK");

            throw error;
        }
    }

    // ---- A world's kept heroes

    /** The players a world keeps heroes for. */
    heroPlayers(world) {
        return this.statements.heroPlayers.all(world).map(({ player }) => player);
    }

    /** The slots a player's heroes are in, in a world. */
    heroSlots(world, player) {
        return this.statements.heroSlots.all(world, player).map(({ slot }) => slot);
    }

    /** A kept hero's record as it was written ({ record (text), writtenAt (ms) }), or null. */
    heroRead(world, player, slot) {
        const row = this.statements.heroRead.get(world, player, slot);

        return row ? { record: row.record, writtenAt: row.written_at } : null;
    }

    /** A kept hero's record (text) written, in place of the one there. */
    heroWrite(world, player, slot, record, writtenAt = this.clock().getTime()) {
        this.statements.heroWrite.run(world, player, slot, writtenAt, record);
    }

    /** A kept hero let go of. Returns whether there was one. */
    heroRemove(world, player, slot) {
        return this.statements.heroRemove.run(world, player, slot).changes > 0;
    }

    // ---- A world's saves

    /** A save kept (its snapshot's text, gzipped: `zipped`), the oldest past SAVES_KEPT let go. Returns its number. */
    saveAdd(world, { zipped, about, why, savedAt }) {
        return this.#together(() => {
            const { seq } = this.statements.saveNext.get(world);

            this.statements.saveAdd.run(world, seq, savedAt, why, JSON.stringify(about ?? {}), zipped);
            this.statements.saveTrim.run(world, seq - SAVES_KEPT);

            return seq;
        });
    }

    /** A world's saves, the newest first: [{ seq, savedAt, why }]. */
    saveList(world) {
        return this.statements.saveList.all(world).map(({ seq, saved_at: savedAt, why }) => ({ seq, savedAt, why }));
    }

    /** One of a world's saves: { about, zipped }, or null. */
    saveRead(world, seq) {
        const row = this.statements.saveRead.get(world, seq);

        return row ? { about: JSON.parse(row.about), zipped: Buffer.from(row.zipped) } : null;
    }

    // ---- The ledger

    /** A row kept in a world's ledger (`entry`: what changed hands). Returns { seq, at }. */
    ledgerAdd(world, entry) {
        const at = this.clock().toISOString();
        const { lastInsertRowid } = this.statements.ledgerAdd.run(world, at, JSON.stringify(entry));

        return { seq: Number(lastInsertRowid), at };
    }

    /** A world's ledger rows after `seq`, in order: [{ seq, at, key (null for one written with none), entry }]. */
    ledgerSince(world, seq = 0) {
        return this.statements.ledgerSince.all(world, seq).map((row) => ({ seq: row.seq, at: row.at, key: row.key ?? null, entry: JSON.parse(row.entry) }));
    }

    /**
     * A mark in a world's ledger that isn't of anything changing hands (`entry.kind`: "save",
     * the world's state taken to be written, its `hash` the save's; "restored", a backup put
     * back). Of a kind kept no more than `keep` of (the oldest let go of, and with them what the
     * heroes were before every row older than the oldest kept: nothing that old is ever undone).
     * Returns { seq, at }.
     */
    ledgerMark(world, entry, { keep = null } = {}) {
        return this.#together(() => {
            const at = this.clock().toISOString();
            const { lastInsertRowid } = this.statements.ledgerMarked.run(world, at, entry.kind, JSON.stringify(entry));

            if (keep !== null) {
                const oldest = this.statements.ledgerNthOf.get(world, entry.kind, keep - 1)?.seq;

                if (oldest) {
                    this.statements.ledgerDropKind.run(world, entry.kind, oldest);
                    this.statements.ledgerForgetBefore.run(world, oldest);
                }
            }

            return { seq: Number(lastInsertRowid), at };
        });
    }

    /** The newest "save" mark of a world's ledger whose save's hash is `hash`: its seq, or null. */
    ledgerSaved(world, hash) {
        return this.statements.ledgerLastWith.get(world, hash)?.seq ?? null;
    }

    /**
     * Every row of a world's ledger after `seq` undone, newest first, all at once (the plan's
     * 6D-4): each hero a row wrote put back to what it was before that row (`before`; none
     * before it: the hero's forgotten), so that the heroes are as they were at `seq`; and a row
     * of its own (`entry`, its kind "undone") naming whose (`heroes`: [{ player, slot }], for
     * the files: store.js). A row with nothing kept of before it is passed over. What's undone
     * keeps its rows, with nothing of before them: it can't be undone twice. Returns { seq, at,
     * rows (how many were undone), heroes: [{ player, slot, record (JSON text, or null: gone) }] },
     * or null if there was nothing to undo (and nothing's written).
     */
    ledgerUndo(world, seq, entry = {}) {
        return this.#together(() => {
            const rows = this.statements.ledgerBefores.all(world, seq);

            if (!rows.length) {
                return null;
            }

            const heroes = new Map();

            for (const row of rows) {
                for (const { player, slot, record } of JSON.parse(row.before)) {
                    if (record === null) {
                        this.statements.heroRemove.run(world, player, slot);
                    } else {
                        this.statements.heroWrite.run(world, player, slot, Date.parse(JSON.parse(record).savedAt) || 0, record);
                    }

                    heroes.set(`${player}.${slot}`, { player, slot, record });
                }
            }

            this.statements.ledgerForgetAfter.run(world, seq);

            const at = this.clock().toISOString();
            const restored = [...heroes.values()];
            const { lastInsertRowid } = this.statements.ledgerMarked.run(world, at, "undone", JSON.stringify({ ...entry, kind: "undone", after: seq, rows: rows.length, heroes: restored.map(({ player, slot }) => ({ player, slot })) }));

            return { seq: Number(lastInsertRowid), at, rows: rows.length, heroes: restored };
        });
    }

    /** What every hero was before each of a world's rows forgotten: nothing of it can be undone from here (a backup put back: manage.js). */
    ledgerClose(world) {
        this.statements.ledgerForgetBefore.run(world, Number.MAX_SAFE_INTEGER);
    }

    /**
     * What changed hands, kept all at once or not at all (the plan's 6D-3): a row in a world's
     * ledger under `key` (`entry`: what changed hands), and with it each hero whose record the
     * change made (`heroes`: [{ player, slot, record (JSON text), writtenAt, fresh }]). One
     * transaction: a power cut keeps the row and every hero, or none of them. The same key twice
     * changes nothing: the row there already is given back, `again` true, and no hero's written.
     * With each hero, what it was before is kept in the row (its record till now; for one never
     * kept, `fresh`: as they first came in, a JSON text, or nothing), for the row to be undone
     * by (ledgerUndo). Returns { seq, at, again }.
     */
    ledgerCommit(world, { key, entry, heroes = [] }) {
        if (typeof key !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(key)) {
            throw new DatabaseError("A ledger row's key is 8 to 64 letters, digits, - and _.");
        }

        return this.#together(() => {
            const there = this.statements.ledgerByKey.get(world, key);

            if (there) {
                return { seq: there.seq, at: there.at, again: true };
            }

            const at = this.clock().toISOString();

            const before = [];

            for (const { player, slot, record, writtenAt, fresh = null } of heroes) {
                before.push({ player, slot, record: this.statements.heroRead.get(world, player, slot)?.record ?? fresh });
                this.statements.heroWrite.run(world, player, slot, writtenAt, record);
            }

            const { lastInsertRowid } = this.statements.ledgerKeyed.run(world, at, key, typeof entry?.kind === "string" ? entry.kind : null, JSON.stringify(entry), before.length ? JSON.stringify(before) : null);

            return { seq: Number(lastInsertRowid), at, again: false };
        });
    }

    /** How far down a world's ledger its files have been made sure of (a row's seq; 0, none). */
    settledSeq(world) {
        return this.statements.settledGet.get(world)?.seq ?? 0;
    }

    settledSet(world, seq) {
        this.statements.settledSet.run(world, seq);
    }

    // ---- The server's own records (records.js): a part's, each by its id, as JSON text

    /** A part's records, in the order of their ids: [{ id, record (JSON text) }]. */
    recordsOf(part) {
        return this.statements.recordsOf.all(part).map(({ id, record }) => ({ id, record }));
    }

    /**
     * A part's records changed, all at once: `put` ([[id, record (JSON text)]]) written, `drop`
     * ([ids]) let go of; or, with `all`, everything it had replaced by `put`.
     */
    recordsSync(part, { put = [], drop = [], all = false } = {}) {
        this.#together(() => {
            if (all) {
                this.statements.recordsDrop.run(part);
            }

            for (const id of drop) {
                this.statements.recordDrop.run(part, id);
            }

            for (const [id, record] of put) {
                this.statements.recordPut.run(part, id, record);
            }
        });
    }

    // ---- A world's files copied in, and a world let go of

    /** When a world's files were last copied in (ISO), or null if they never were. */
    seededAt(world) {
        return this.statements.seededGet.get(world)?.at ?? null;
    }

    /**
     * A world's heroes and saves replaced by `heroes` ([{ player, slot, record, writtenAt }]) and
     * `saves` (oldest first: [{ zipped, about, why, savedAt }]), all at once, and the world marked
     * as copied in. Its ledger is left as it is.
     */
    seed(world, { heroes = [], saves = [] } = {}) {
        this.#together(() => {
            this.statements.dropHeroes.run(world);
            this.statements.dropSaves.run(world);

            for (const { player, slot, record, writtenAt } of heroes) {
                this.statements.heroWrite.run(world, player, slot, writtenAt, record);
            }

            saves.slice(-SAVES_KEPT).forEach(({ zipped, about, why, savedAt }, k) => this.statements.saveAdd.run(world, k + 1, savedAt, why, JSON.stringify(about ?? {}), zipped));
            this.statements.seededSet.run(world, this.clock().toISOString());
        });
    }

    /** Everything of a world let go of: its heroes, saves and ledger, how far it's settled, and that it was copied in. */
    drop(world) {
        this.#together(() => {
            for (const name of ["dropHeroes", "dropSaves", "dropLedger", "dropSeeded", "dropSettled"]) {
                this.statements[name].run(world);
            }
        });
    }

    // ---- The two stores compared

    /** A read of `part` (COMPARED_PARTS) compared: counted, and if the two disagreed (`what`: how), kept. */
    compared(part, { world, what = null } = {}) {
        this.statements.comparedAdd.run(part, what === null ? 0 : 1);

        if (what !== null) {
            this.statements.mismatchAdd.run(this.clock().toISOString(), world, part, String(what).slice(0, 300));
            this.statements.mismatchTrim.run(MISMATCHES_KEPT);
        }
    }

    /**
     * How the comparing stands: { parts: { <part>: { reads, mismatched } }, reads, mismatched,
     * lately (those since `since`, a Date), latest (the last few: [{ at, world, part, what }]) }.
     */
    comparing({ since = new Date(0), latest = 10 } = {}) {
        const parts = Object.fromEntries(COMPARED_PARTS.map((part) => [part, { reads: 0, mismatched: 0 }]));

        for (const { part, reads, mismatched } of this.statements.comparedAll.all()) {
            parts[part] = { reads, mismatched };
        }

        const all = Object.values(parts);

        return {
            parts,
            reads: all.reduce((sum, one) => sum + one.reads, 0),
            mismatched: all.reduce((sum, one) => sum + one.mismatched, 0),
            lately: this.statements.mismatchSince.get(since.toISOString()).count,
            latest: this.statements.mismatchList.all(latest),
        };
    }

    /** Closed: nothing more is asked of it. */
    close() {
        if (this.db.isOpen) {
            this.db.close();
        }
    }
}

// One database a file in each thread: a world's store and the server's own ask for the same one
const opened = new Map();

/** The database at `file`, opened once in this thread and kept. */
export function databaseAt(file) {
    let database = opened.get(file);

    if (!database || !database.db.isOpen) {
        database = new Database(file);
        opened.set(file, database);
    }

    return database;
}

/** The database at `file` closed, if this thread has it open (the server stopping). */
export function closeDatabase(file) {
    opened.get(file)?.close();
    opened.delete(file);
}

/** Every database this thread opened, closed (the server stopping; a test done). */
export function closeDatabases() {
    for (const database of opened.values()) {
        database.close();
    }

    opened.clear();
}
