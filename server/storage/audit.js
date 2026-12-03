// The audit log (generated/multiplayer_scaling_plan.md 6B-7): one line for each thing whoever runs
// the server does about a player: a mute, a kick, a ban, a rename, a report dismissed, and each of
// those undone. It answers "who did what to whom, why, and till when" a year later, when the
// journal's sentences won't.
//
// `audit.jsonl` in the data folder, a line of JSON each:
//
//   { at, by, action, target, reason, report, until }
//
// `by` is who did it, as the journals say it ("the admin"; "the server", for a player it sent out
// itself for flooding, `flood`: the plan's 6B-3, play.js); `action`, one of AUDIT_ACTIONS;
// `target`, { identity, world, player, name }: whichever of those say who (an identity for what's
// server-wide, a world and its player for what's one world's); `reason`, the moderator's own
// words, scrubbed as the log's are (log.js `scrub`: nothing shaped like a key, a token or a whole
// address is written); `report`, the report it answers, or null; `until`, when it ends (ISO), or
// null for what doesn't.
//
// Kept twelve months (AUDIT.months): older lines are dropped as the log's opened. It's in the
// server's archives.

import { appendFile, readFile } from "node:fs/promises";
import path from "node:path";

import { scrub } from "../log.js";
import { ensureFolder, exists, FILE_MODE, writeAtomic } from "./files.js";

const DAY = 86400000;

export const AUDIT_FILE = "audit.jsonl";

/** How long a line's kept (months of thirty days), and how long a reason may be. */
export const AUDIT = Object.freeze({ months: 12, reason: 200 });

/** What can be done about a player, by name. */
export const AUDIT_ACTIONS = Object.freeze(["mute", "unmute", "kick", "ban", "unban", "rename", "dismiss", "flood"]);

/** The version its lines are kept at in the server's database (records.js): bumped with a line's shape. */
export const AUDIT_VERSION = 1;

export class AuditLog {
    constructor(file, lines = [], { clock = Date.now, mirror = null } = {}) {
        Object.assign(this, { file, lines, clock });
        /** Where they're kept in the server's database too, beside this file (records.js; the plan's 6D-5), or null for the file alone. */
        this.mirror = mirror;
        this.writing = Promise.resolve();
        this.error = null;
    }

    /** The audit log of the server whose data folder is `root`, lines past their year dropped. */
    static async open(root, { clock = Date.now, mirror = null } = {}) {
        const file = path.join(root, AUDIT_FILE);
        // (What's used of it: the file's; or, kept in the database too, whichever the server's
        // `storage` says, the two compared: records.js)
        const used = (lines) => (mirror ? [...mirror.open(AuditLog.#records(lines)).values()] : lines);

        if (!(await exists(file))) {
            return new AuditLog(file, used([]), { clock, mirror });
        }

        const read = (await readFile(file, "utf8")).split("\n").filter(Boolean).flatMap((line) => {
            try {
                return [JSON.parse(line)];
            } catch {
                return [];
            }
        });
        const oldest = clock() - AUDIT.months * 30 * DAY;
        const kept = read.filter((line) => Date.parse(line?.at) >= oldest);

        if (kept.length !== read.length) {
            await writeAtomic(file, kept.map((line) => `${JSON.stringify(line)}\n`).join(""));
        }

        return new AuditLog(file, used(kept), { clock, mirror });
    }

    // Its lines, as the database beside the file keeps them (a Map): each by its place in the log
    static #records(lines) {
        return new Map(lines.map((line, k) => [String(k).padStart(9, "0"), line]));
    }

    /** Every line, by its place in the log (a Map): as the database beside the file keeps them. */
    records() {
        return AuditLog.#records(this.lines);
    }

    // (Kept in the database too, once the file's written: never a reason the file's write failed)
    #mirrored() {
        this.mirror?.sync(this.records());
        this.error = null;
    }

    /**
     * Something done about a player, written in its turn (`writing` says when). Returns the line,
     * or null for an action there isn't.
     */
    add({ by = "", action, target = {}, reason = "", report = null, until = null } = {}) {
        if (!AUDIT_ACTIONS.includes(action)) {
            return null;
        }

        const line = {
            at: new Date(this.clock()).toISOString(),
            by: scrub(String(by)),
            action,
            target: { identity: target.identity ?? null, world: target.world ?? null, player: target.player ?? null, name: scrub(String(target.name ?? "")) },
            reason: scrub(String(reason ?? "")).slice(0, AUDIT.reason),
            report: typeof report === "string" ? report : null,
            until: Number.isFinite(until) ? new Date(until).toISOString() : null,
        };

        this.lines.push(line);
        this.writing = this.writing
            .then(async () => {
                await ensureFolder(path.dirname(this.file));
                await appendFile(this.file, `${JSON.stringify(line)}\n`, { mode: FILE_MODE });
            })
            .then(
                () => this.#mirrored(),
                (error) => {
                    this.error = error.message;
                },
            );

        return line;
    }

    /** Lines past their year let go of now (server/retention.js). Returns how many went. */
    prune() {
        const oldest = this.clock() - AUDIT.months * 30 * DAY;
        const kept = this.lines.filter((line) => Date.parse(line?.at) >= oldest);
        const gone = this.lines.length - kept.length;

        if (gone > 0) {
            this.lines = kept;
            this.writing = this.writing.then(() => writeAtomic(this.file, kept.map((line) => `${JSON.stringify(line)}\n`).join(""))).then(
                () => this.#mirrored(),
                (error) => {
                    this.error = error.message;
                },
            );
        }

        return gone;
    }

    /** What's been done about a player (their identity), oldest first (copies): for them to have, as they ask. */
    about(identity) {
        return structuredClone(this.lines.filter((line) => line.target?.identity === identity)).map(({ at, action, reason, until }) => ({ at, action, reason, until }));
    }

    /** The latest lines, newest first (`most` of them; copies). */
    list(most = 100) {
        return structuredClone(this.lines.slice(-most)).reverse();
    }

    /** Once everything so far is written. */
    flush() {
        return this.writing;
    }
}
