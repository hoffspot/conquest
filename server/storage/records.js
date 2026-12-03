// The server's own records in its database, beside their files (generated/multiplayer_scaling_plan.md
// 6D-5): its players (players.js), its reports (access/reports.js) and its audit log (audit.js).
// As a world's heroes and saves are (store.js; 6D-2), and by the same setting, the server's
// `storage`:
//
//   files    the files alone, as shipped: nothing here is made.
//   both     written to its file and then here; read from both as the server starts and the two
//            compared, the file's answer the one used (and copied in afresh, so that what's
//            compared next is what was written since).
//   sqlite   the same, but what's here is what's used; the file's still written, so backups,
//            archives and exports are whole.
//
// Each of the three keeps what it has in memory and writes it out as it changes; so a part here
// is a set of records by id, each a JSON text, kept the same as what's in memory by writing what
// changed (`sync`). A record's id is whatever its keeper says: a player's id, a report's, a
// line's place in the audit log. One whose id starts with "#" is about the part itself (its
// version, a count), not one of its records.
//
// Nothing here stops the server: what can't be written to the database is counted as a
// disagreement (the alert's told, alerts.js `store-mismatch`), and the file has what matters.

import { isDeepStrictEqual } from "node:util";

/** The server's own parts kept here, each as the comparing knows it (sqlite.js COMPARED_PARTS). */
export const RECORD_PARTS = Object.freeze(["players", "reports", "audit"]);

/** What the comparing calls the server itself, where it names a world. */
export const SERVER = "server";

/** One part of the server's records, in its database beside its file. */
export class RecordMirror {
    /**
     * @param {object} options
     * @param {object} options.database - The server's database (sqlite.js Database).
     * @param {string} options.part - Which (RECORD_PARTS).
     * @param {string} options.mode - "both" (the file's answers) or "sqlite" (the database's).
     * @param {number} options.version - The version its records are kept at: what's here at
     *     another isn't read (the file's brought forward, and copied in).
     */
    constructor({ database, part, mode, version }) {
        Object.assign(this, { database, part, mode, version });
        // (What's here, as last written: id → JSON text)
        this.kept = new Map();
        /** Why it last couldn't be written to, or null. */
        this.error = null;
    }

    #note(what = null) {
        try {
            this.database.compared(this.part, { world: SERVER, what });
        } catch {
            // (The database can't be told: the file has what matters)
        }
    }

    // What the database has of the part: { version, records: Map id → value }, or null if it has none
    #read() {
        const rows = this.database.recordsOf(this.part);
        const records = new Map();
        let version = null;

        for (const { id, record } of rows) {
            if (id === "#version") {
                version = JSON.parse(record);
            } else {
                records.set(id, JSON.parse(record));
            }
        }

        return rows.length ? { version, records } : null;
    }

    /**
     * As the server starts: what its file has of the part (`filed`: Map id → value, in its
     * keeper's order) set against what's here, each record a read compared; and what's to be
     * used returned (a Map, in the order of its ids): the file's, in "both"; what's here, in
     * "sqlite", unless nothing's here yet, or what's here was kept at another version. Then
     * what's here is made the same as what's used.
     */
    open(filed) {
        let used = filed;

        try {
            const here = this.#read();
            const usable = here !== null && here.version === this.version;

            if (usable) {
                for (const id of new Set([...filed.keys(), ...here.records.keys()])) {
                    const [theirs, ours] = [filed.get(id), here.records.get(id)];

                    this.#note(isDeepStrictEqual(theirs, ours) ? null : `${id}: ${theirs === undefined ? "only in the database" : ours === undefined ? "only in its file" : "the two differ"}`);
                }

                if (this.mode === "sqlite") {
                    used = here.records;
                }
            }

            this.#replace(used);
        } catch (error) {
            this.error = error.message;
            this.#note(`couldn't be read (${error.message})`);
        }

        return used;
    }

    #replace(records) {
        const put = [["#version", JSON.stringify(this.version)], ...[...records].map(([id, value]) => [id, JSON.stringify(value)])];

        this.database.recordsSync(this.part, { put, all: true });
        this.kept = new Map(put);
        this.error = null;
    }

    /**
     * What's in memory now (`records`: Map id → value), written here: only what's changed since
     * it was last written, all at once. Never throws: what can't be written is counted as a
     * disagreement, and everything's written again the next time.
     */
    sync(records) {
        try {
            if (this.error !== null) {
                this.#replace(records);

                return;
            }

            const now = new Map([["#version", JSON.stringify(this.version)], ...[...records].map(([id, value]) => [id, JSON.stringify(value)])]);
            const put = [...now].filter(([id, text]) => this.kept.get(id) !== text);
            const drop = [...this.kept.keys()].filter((id) => !now.has(id));

            if (put.length || drop.length) {
                this.database.recordsSync(this.part, { put, drop });
            }

            this.kept = now;
        } catch (error) {
            this.error = error.message;
            this.#note(`couldn't be written (${error.message})`);
        }
    }

    /**
     * What's in memory set against what's here, record by record, each a read compared (the
     * retention job asks, every few hours: retention.js). Returns how many disagreed.
     */
    verify(records) {
        let wrong = 0;

        try {
            const here = this.#read()?.records ?? new Map();

            for (const id of new Set([...records.keys(), ...here.keys()])) {
                const agree = isDeepStrictEqual(JSON.parse(JSON.stringify(records.get(id) ?? null)), here.get(id) ?? null);

                wrong += agree ? 0 : 1;
                this.#note(agree ? null : `${id}: what's kept differs from what the server holds`);
            }
        } catch (error) {
            wrong++;
            this.#note(`couldn't be read (${error.message})`);
        }

        return wrong;
    }
}

/**
 * The mirror for a part, by the server's `storage` setting (`storage`: { mode, file }, as a
 * world's is: worlds.js; null for files alone), or null: for files alone, and where the
 * database can't be opened (the server's Health says so: world-server.js `storing`).
 */
export function mirrorFor(storage, part, version, { open }) {
    if (!storage || storage.mode === "files") {
        return null;
    }

    try {
        return new RecordMirror({ database: open(storage.file), part, mode: storage.mode, version });
    } catch {
        return null;
    }
}
