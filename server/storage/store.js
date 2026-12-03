// What a world keeps past its process, behind one interface (generated/multiplayer_scaling_plan.md
// 6D-1, 6D-2): its players' characters, the world itself, and a ledger of what changes hands.
// Everything the server reads or writes of these three goes through a store's methods, and
// through nothing else.
//
//   store.kind                        which store it is (STORE_KINDS: the server's `storage` setting)
//   store.characters                  the heroes a world keeps for its players (heroes.js KeptHeroes):
//       slotsOf(player)               which of their slots are taken
//       list(player)                  theirs, each { slot, name, savedAt, ... }
//       origins()                     who made each, for a world's first-hero rule
//       lastPlaces(options)           where each was last, for the map
//       holdings(options)             what they all have between them (the world's supply)
//       get(player, slot)             one, as the world takes it in
//       keep(player, character, options)   one kept (its slot given back)
//       forget(player, slot)          one let go of
//   store.world                       the world's own state (worlds.js StoredWorld):
//       load(options)                 its latest snapshot that reads
//       save(snapshot, options)       a snapshot kept
//       saveText(text, about, options)     the same, of one written out already
//       newest(test)                  the newest of its saves that passes a test
//   store.ledger                      what's changed hands between players, a row a trade:
//       kept                          whether this store keeps one
//       append(row)                   a row kept (null where none's kept)
//       since(seq)                    the rows after one
//       commit({ key, entry, heroes })    a trade kept whole (the plan's 6D-3): its row and both
//                                     traders' heroes in one transaction, at once (not a promise:
//                                     it's done when it returns, before the step's words leave).
//                                     The same key twice changes nothing. Null where none's kept;
//                                     it throws if it couldn't be kept, and nothing was. With
//                                     each hero, what it was before is kept in the row
//       mark(entry, { keep })         a mark that isn't of anything changing hands (a save taken,
//                                     a backup put back), at once; of a kind, the newest `keep`
//       saved(hash)                   the newest save's mark by its save's hash (its seq, or null)
//       undo(seq)                     every row after one undone, at once (the plan's 6D-4): each
//                                     hero a row wrote as it was before, so the heroes are as at
//                                     that row; then their files, `mirrored`. Null: nothing to
//       close()                       nothing here can be undone any more (a backup put back)
//   store.settle()                    its files made sure of what its ledger's rows kept (a crash
//                                     between a trade's commit and its files): each hero a row
//                                     named, newer in the database than in its file, written to
//                                     its file; once for each row
//   store.resync()                    its files copied afresh into whatever's kept beside them
//                                     (a backup restored under it: the files are what's right)
//   store.drop()                      everything it keeps beside the files let go of (the world deleted)
//
// "files" (FileStore), as shipped, is a world's files as they've always been (heroes.js,
// worlds.js): nothing's kept beside them, and no ledger.
//
// "both" and "sqlite" (PairedStore) keep the same things in the server's database as well
// (sqlite.js: pellagos.db). Every write goes to the files and then to the database, the very same
// bytes. Every read is made of both and compared, and one that disagrees is counted and kept
// (Database.compared), which is the whole point of "both": a week of it with no mismatch says
// the database keeps what the files keep. In "both" the files' answer is the one given; in
// "sqlite", the database's. Either way the files are still written, so backups, exports and
// archives, which copy them, are whole. A world's files are copied into the database when the
// server opens it (and again after a restore), so what's compared is what was written since.
// A database that can't be written to never stops a world: the files have it, and the failure
// is counted as a mismatch.

import { isDeepStrictEqual, promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { decode, encode } from "../../client/js/core/wire.js";
import { elapsedOf } from "../../client/js/core/daytime.js";
import { saveHash } from "./files.js";
import { KeptHeroes } from "./heroes.js";
import { databaseAt } from "./sqlite.js";

const zip = promisify(gzip);
const unzip = promisify(gunzip);

/** The stores there are. */
export const STORE_KINDS = Object.freeze(["files", "both", "sqlite"]);

/** What a store itself can be asked, besides its parts. */
export const STORE_OWN = Object.freeze(["resync", "drop", "settle"]);

/** What every store answers to: its parts, and each part's methods. */
export const STORE = Object.freeze({
    characters: Object.freeze(["slotsOf", "list", "origins", "lastPlaces", "holdings", "get", "keep", "forget"]),
    world: Object.freeze(["load", "save", "saveText", "newest"]),
    ledger: Object.freeze(["append", "since", "commit", "mark", "saved", "undo", "close"]),
});

/**
 * `store`, if it's whole: of a kind there is, with every part and every method of STORE, and a
 * ledger that says whether it's kept. Throws a TypeError naming the first thing missing.
 */
export function checkStore(store) {
    if (store === null || typeof store !== "object") {
        throw new TypeError("A store is an object with its characters, its world and its ledger.");
    }

    if (!STORE_KINDS.includes(store.kind)) {
        throw new TypeError(`There's no store of the kind ${JSON.stringify(store.kind)}: ${STORE_KINDS.join(", ")}.`);
    }

    for (const [part, methods] of Object.entries(STORE)) {
        if (store[part] === null || typeof store[part] !== "object") {
            throw new TypeError(`A store has ${part}: this one hasn't.`);
        }

        for (const method of methods) {
            if (typeof store[part][method] !== "function") {
                throw new TypeError(`A store's ${part} can ${method}: this one's can't.`);
            }
        }
    }

    if (typeof store.ledger.kept !== "boolean") {
        throw new TypeError("A store's ledger says whether it's kept (kept: true or false).");
    }

    for (const method of STORE_OWN) {
        if (typeof store[method] !== "function") {
            throw new TypeError(`A store can ${method}: this one can't.`);
        }
    }

    return store;
}

/** Today's store: a world's files as they are. */
export class FileStore {
    /**
     * @param {{ characters: object, world: object }} parts - The world's kept heroes (heroes.js
     *   KeptHeroes) and the world itself (worlds.js StoredWorld), whose own methods do the keeping.
     */
    constructor({ characters, world }) {
        this.kind = "files";

        /** The heroes the world keeps: the KeptHeroes itself, so one kept by either name is the same one. */
        this.characters = characters;

        /** The world's own state: its StoredWorld's saving and loading, and nothing else of it. */
        this.world = Object.freeze({
            load: (options) => world.load(options),
            save: (snapshot, options) => world.save(snapshot, options),
            saveText: (text, about, options) => world.saveText(text, about, options),
            newest: (test) => world.newest(test),
        });

        /** No ledger's kept in files: nothing's written at a trade (the plan's 6D-3 keeps one). */
        this.ledger = Object.freeze({ kept: false, append: async () => null, since: async () => [], commit: () => null, mark: () => null, saved: () => null, undo: () => null, close: () => {} });

        checkStore(this);
    }

    /** Nothing's kept beside the files: nothing to copy afresh, nothing to let go of, nothing to make sure of. */
    async resync() {}

    async settle() {
        return [];
    }

    async drop() {}
}

// ---- The database beside the files

/** A world's kept heroes in the server's database: what KeptHeroes asks of whatever keeps them (heroes.js HeroFiles). */
export class HeroRows {
    constructor(database, world) {
        Object.assign(this, { database, world });
    }

    async players() {
        return this.database.heroPlayers(this.world);
    }

    async slots(player) {
        return this.database.heroSlots(this.world, player);
    }

    async has(player, slot) {
        return this.database.heroRead(this.world, player, slot) !== null;
    }

    async read(player, slot) {
        const row = this.database.heroRead(this.world, player, slot);

        if (!row) {
            throw new Error(`There's no hero kept in ${this.where(player, slot)}.`);
        }

        return JSON.parse(row.record);
    }

    async write(player, slot, record, writtenAt) {
        this.database.heroWrite(this.world, player, slot, JSON.stringify(record), writtenAt);
    }

    async remove(player, slot) {
        return this.database.heroRemove(this.world, player, slot);
    }

    async writtenAt(player, slot) {
        return this.database.heroRead(this.world, player, slot)?.writtenAt ?? null;
    }

    where(player, slot) {
        return `the database (world ${this.world}, player ${player}, slot ${slot})`;
    }
}

// What two answers to the same question are, set side by side: each as it came, or that it threw
const answerOf = (asking) => asking.then((value) => ({ value }), (error) => ({ error: error.message }));
const sorted = (list) => [...list].sort();

/**
 * A world's kept heroes in two places at once: written to both, read from both and compared
 * (`noted(what)`: told of each read, with how they disagreed or null), and answered from `first`.
 * `second`'s failures never stop anything: they're a disagreement, and `first`'s answer stands.
 */
export class HeroPair {
    constructor(first, second, noted) {
        Object.assign(this, { first, second, noted });
        this.folder = first.folder ?? second.folder ?? null;
    }

    // One question asked of both: the first's answer given (or thrown), the two compared as `same` says
    async #ask(what, ask, same = isDeepStrictEqual) {
        const [first, second] = await Promise.all([answerOf(ask(this.first)), answerOf(ask(this.second))]);
        const agree = "error" in first ? "error" in second : !("error" in second) && same(first.value, second.value);

        this.noted(agree ? null : `${what}: ${"error" in first ? `failed (${first.error})` : "answered"} against ${"error" in second ? `failed (${second.error})` : "answered otherwise"}`);

        if ("error" in first) {
            throw new Error(first.error);
        }

        return first.value;
    }

    // One thing done to both: the first's must be; the second's failing is a disagreement
    async #both(what, act) {
        const done = await act(this.first);
        const mirrored = await answerOf(Promise.resolve().then(() => act(this.second)));

        if ("error" in mirrored) {
            this.noted(`${what}: kept in one and not the other (${mirrored.error})`);
        }

        return done;
    }

    players() {
        // (Folders that aren't a player's are the files' own business: compared by what both could keep)
        return this.#ask("the players kept for", (kept) => kept.players(), (a, b) => isDeepStrictEqual(sorted(a.filter((one) => /^[A-Za-z0-9_-]{1,64}$/.test(one))), sorted(b)) || isDeepStrictEqual(sorted(a), sorted(b)));
    }

    slots(player) {
        return this.#ask(`${player}'s slots`, (kept) => kept.slots(player), (a, b) => isDeepStrictEqual(sorted(a), sorted(b)));
    }

    has(player, slot) {
        return this.#ask(`whether ${player} has a hero in slot ${slot}`, (kept) => kept.has(player, slot));
    }

    read(player, slot) {
        return this.#ask(`${player}'s hero in slot ${slot}`, (kept) => kept.read(player, slot));
    }

    write(player, slot, record) {
        return this.#both(`${player}'s hero in slot ${slot}`, (kept) => kept.write(player, slot, record));
    }

    remove(player, slot) {
        return this.#both(`${player}'s hero in slot ${slot}, forgotten`, (kept) => kept.remove(player, slot));
    }

    // (When each was written is each one's own clock: not compared)
    writtenAt(player, slot) {
        return this.first.writtenAt(player, slot);
    }

    where(player, slot) {
        return this.first.where(player, slot);
    }
}

/** A world's saves in the server's database: what a store's `world` answers to. */
export class SaveRows {
    constructor(database, world, { clock = () => new Date() } = {}) {
        Object.assign(this, { database, world, clock });
    }

    async saveText(text, about, { why = "saved", when = this.clock } = {}) {
        this.database.saveAdd(this.world, { zipped: await zip(Buffer.from(text, "utf8")), about, why, savedAt: when().toISOString() });
    }

    save(snapshot, options = {}) {
        return this.saveText(encode(snapshot), { worldTime: snapshot.battle?.time ?? 0, elapsed: elapsedOf(snapshot.war), versions: { snapshot: snapshot.version, war: snapshot.war?.version ?? null } }, options);
    }

    // (Refused, as a save's file is, if it isn't a snapshot of a world: worlds.js readSnapshot)
    async #read(seq) {
        return (await this.#readSave(seq)).snapshot;
    }

    async #readSave(seq) {
        const text = (await unzip(this.database.saveRead(this.world, seq).zipped)).toString("utf8");
        const snapshot = decode(text);

        if (snapshot === null || typeof snapshot !== "object" || Array.isArray(snapshot) || !Number.isInteger(snapshot.version) || snapshot.battle === null || typeof snapshot.battle !== "object" || Array.isArray(snapshot.battle)) {
            throw new Error("it isn't a snapshot of a world");
        }

        return { snapshot, hash: saveHash(text) };
    }

    async load() {
        const passed = [];

        for (const { seq } of this.database.saveList(this.world)) {
            try {
                return { ...(await this.#readSave(seq)), from: `save ${seq}`, passed };
            } catch (error) {
                passed.push({ name: `save ${seq}`, reason: error.message });
            }
        }

        if (passed.length) {
            throw new Error(`None of world ${this.world}'s saves in the database could be read: ${passed.map(({ name, reason }) => `${name} (${reason})`).join("; ")}.`);
        }

        return { snapshot: null, from: null, passed };
    }

    async newest(test = () => true) {
        for (const { seq } of this.database.saveList(this.world)) {
            try {
                const snapshot = await this.#read(seq);

                if (test(snapshot)) {
                    return { snapshot, from: `save ${seq}` };
                }
            } catch {
                // (Spoilt: the next)
            }
        }

        return null;
    }
}

/**
 * Today's files with the server's database beside them (`mode`: "both", the files' answers
 * given; "sqlite", the database's). `files` is the world's FileStore; `stored`, the world itself
 * (its id, and its files to copy in); `database`, the server's (sqlite.js Database).
 */
export class PairedStore {
    constructor({ mode, files, stored, database }) {
        const world = stored.id;
        const noted = (part) => (what) => {
            try {
                database.compared(part, { world, what });
            } catch {
                // (The database can't be told: the files have what matters)
            }
        };
        const rows = { heroes: new HeroRows(database, world), saves: new SaveRows(database, world) };
        const fileHeroes = files.characters.kept;
        const [firstHeroes, secondHeroes] = mode === "sqlite" ? [rows.heroes, fileHeroes] : [fileHeroes, rows.heroes];
        const [firstWorld, secondWorld] = mode === "sqlite" ? [rows.saves, files.world] : [files.world, rows.saves];
        const worldNoted = noted("world");
        // A read of the world's state from both, compared by the snapshot each gives
        const reading = async (what, ask) => {
            const [first, second] = await Promise.all([answerOf(ask(firstWorld)), answerOf(ask(secondWorld))]);
            const agree = "error" in first ? "error" in second : !("error" in second) && isDeepStrictEqual(first.value?.snapshot ?? null, second.value?.snapshot ?? null);

            worldNoted(agree ? null : `${what}: ${"error" in first ? `failed (${first.error})` : "answered"} against ${"error" in second ? `failed (${second.error})` : "answered otherwise"}`);

            if ("error" in first) {
                throw new Error(first.error);
            }

            return first.value;
        };

        this.kind = mode;
        this.files = files;
        this.stored = stored;
        this.database = database;

        /** The heroes: one KeptHeroes over both places, so what's kept is the same record in each. */
        this.characters = new KeptHeroes(new HeroPair(firstHeroes, secondHeroes, noted("characters")));

        /** The world's state: saved to the files (with all a save does there), then to the database; read from both. */
        this.world = Object.freeze({
            load: (options) => reading("its latest save", (kept) => kept.load(options)),
            newest: (test) => reading("its newest save that passes", (kept) => kept.newest(test)),
            save: (snapshot, options) => this.world.saveText(encode(snapshot), { worldTime: snapshot.battle?.time ?? 0, elapsed: elapsedOf(snapshot.war), versions: { snapshot: snapshot.version, war: snapshot.war?.version ?? null } }, options),
            saveText: async (text, about, options) => {
                const saved = await files.world.saveText(text, about, options);
                const mirrored = await answerOf(rows.saves.saveText(text, about, options));

                if ("error" in mirrored) {
                    worldNoted(`a save: kept in the files and not the database (${mirrored.error})`);
                }

                return saved;
            },
        });

        /** The files' heroes and the database's, each as it is: what a trade's commit writes to, and settle reads. */
        this.heroes = { files: fileHeroes, rows: rows.heroes };

        // What the files are written after a commit, one after another, each waiting on the last
        let mirroring = Promise.resolve();

        /** The ledger's kept, in the database. */
        this.ledger = Object.freeze({
            kept: true,
            append: async (row) => database.ledgerAdd(world, row),
            since: async (seq = 0) => database.ledgerSince(world, seq),
            /**
             * A trade kept whole (the plan's 6D-3): its row under `key` and each trader's hero
             * (`heroes`: [{ player, slot, character }]) in one transaction of the database, done
             * as this returns. Then the same records to the heroes' files, in turn (`mirrored`, a
             * promise: a file that can't be written is a disagreement, and settle puts it right
             * when the world's next opened). Returns { seq, at, again (the key was there already:
             * nothing written), mirrored }.
             */
            commit: ({ key, entry, heroes = [], when = new Date() }) => {
                // (`fresh`: one never kept, as they first came in: what the row's undone to. The plan's 6D-4)
                const records = heroes.map(({ player, slot, character, fresh = null }) => ({ player, slot, record: KeptHeroes.recordOf(character, when), fresh: fresh ? JSON.stringify(KeptHeroes.recordOf(fresh, new Date(0))) : null }));
                const kept = database.ledgerCommit(world, { key, entry: { ...entry, heroes: records.map(({ player, slot }) => ({ player, slot })) }, heroes: records.map(({ player, slot, record, fresh }) => ({ player, slot, record: JSON.stringify(record), writtenAt: when.getTime(), fresh })) });

                if (!kept.again) {
                    mirroring = mirroring.then(async () => {
                        for (const { player, slot, record } of records) {
                            await fileHeroes.write(player, slot, record).catch((error) => noted("characters")(`${player}'s hero in slot ${slot}, after a trade: kept in the database and not its file (${error.message})`));
                        }
                    });
                }

                return { ...kept, mirrored: mirroring };
            },
            mark: (entry, options) => database.ledgerMark(world, entry, options),
            saved: (hash) => database.ledgerSaved(world, hash),
            /**
             * Every row after `seq` undone (sqlite.js ledgerUndo): the heroes in the database as
             * they were at that row, done as this returns; then their files the same, in turn
             * (`mirrored`; what a stop leaves unwritten, settle writes). Returns { seq, at, rows,
             * heroes: [{ player, slot, gone }], mirrored }, or null with nothing to undo.
             */
            undo: (seq, entry) => {
                const undone = database.ledgerUndo(world, seq, entry);

                if (!undone) {
                    return null;
                }

                mirroring = mirroring.then(async () => {
                    for (const { player, slot, record } of undone.heroes) {
                        await (record === null ? fileHeroes.remove(player, slot) : fileHeroes.write(player, slot, JSON.parse(record))).catch((error) => noted("characters")(`${player}'s hero in slot ${slot}, put back as a save had it: in the database and not its file (${error.message})`));
                    }
                });

                return { seq: undone.seq, at: undone.at, rows: undone.rows, heroes: undone.heroes.map(({ player, slot, record }) => ({ player, slot, gone: record === null })), mirrored: mirroring };
            },
            close: () => database.ledgerClose(world),
        });

        checkStore(this);
    }

    /** Whether the world's files have been copied into the database. */
    get seeded() {
        return this.database.seededAt(this.stored.id) !== null;
    }

    /**
     * The world's files copied afresh into the database, in place of what it had of the world:
     * every kept hero's record as its file has it, and its saves, oldest first. Nothing's
     * compared by it. The ledger's left as it is.
     */
    async resync() {
        const files = this.files.characters.kept;
        const heroes = [];

        for (const player of await files.players()) {
            if (!/^[A-Za-z0-9_-]{1,64}$/.test(player)) {
                continue;
            }

            for (const slot of await files.slots(player)) {
                const record = await files.read(player, slot).catch(() => null);

                if (record) {
                    heroes.push({ player, slot, record: JSON.stringify(record), writtenAt: (await files.writtenAt(player, slot)) ?? Date.now() });
                }
            }
        }

        const saves = [];

        for (const { text, name } of (await this.stored.savedTexts()).reverse()) {
            saves.push({ zipped: await zip(Buffer.from(text, "utf8")), about: {}, why: `copied from ${name}`, savedAt: this.stored.meta.savedAt ?? new Date().toISOString() });
        }

        this.database.seed(this.stored.id, { heroes, saves });
    }

    /**
     * The world's files made sure of what its ledger kept: for each row since the last settled,
     * each hero it named whose record in the database is newer than its file's (the server
     * stopped between the trade's commit and its files), written to its file. Each row once.
     * Returns what was put right: [{ seq, player, slot }]. Asked for before the files are copied
     * into the database afresh (resync), which would otherwise lose what only the database had.
     */
    async settle() {
        const { files, rows } = this.heroes;
        const from = this.database.settledSeq(this.stored.id);
        const righted = [];
        let last = from;

        for (const { seq, entry } of this.database.ledgerSince(this.stored.id, from)) {
            // (Rows undone: whatever the database has of each hero is what's right, older or gone)
            const undone = entry?.kind === "undone";

            for (const { player, slot } of Array.isArray(entry?.heroes) ? entry.heroes : []) {
                const kept = await rows.read(player, slot).catch(() => null);
                const filed = await files.read(player, slot).catch(() => null);

                if (undone && !kept) {
                    if (filed && (await files.remove(player, slot))) {
                        righted.push({ seq, player, slot });
                    }
                } else if (undone ? kept.savedAt !== filed?.savedAt : kept && (!filed || Date.parse(kept.savedAt) > Date.parse(filed.savedAt))) {
                    await files.write(player, slot, kept);
                    righted.push({ seq, player, slot });
                }
            }

            last = seq;
        }

        if (last !== from) {
            this.database.settledSet(this.stored.id, last);
        }

        return righted;
    }

    /** All the database has of the world let go of. */
    async drop() {
        this.database.drop(this.stored.id);
    }
}

/**
 * The store for a world (`stored`: its StoredWorld) whose heroes are in `heroes` (a folder), as
 * the server's `storage` setting has it (`storage`: { mode, file (the database's) }; files alone
 * if none's given). Where the database can't be opened, files alone, and `failed` says why.
 */
export function storeFor(stored, heroes, storage = null) {
    const files = new FileStore({ characters: new KeptHeroes(heroes), world: stored });

    if (!storage || storage.mode === "files" || !STORE_KINDS.includes(storage.mode)) {
        return files;
    }

    try {
        return new PairedStore({ mode: storage.mode, files, stored, database: databaseAt(storage.file) });
    } catch (error) {
        files.failed = error.message;

        return files;
    }
}
