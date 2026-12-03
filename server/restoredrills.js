// The server's restore drill, kept up (generated/multiplayer_scaling_plan.md 6C-7): every so
// many days (its restoreDrillDays setting: 7 as it ships, 0 never) the server proves its
// backups restore, by scripts/restore-drill.js in a process of its own: each world's newest
// backup restored into a scratch folder, opened, every hero it keeps read and brought in, and
// the world stepped 200 times. It reads the data folder and writes nothing in it but how the
// last drill went (restore-drill.json): when, how long, how many worlds and heroes, what was
// wrong, and when the backups were last proved ("verified"). An alert tells its owner if a drill
// fails, or if none has passed in RESTORE_DRILLS.stale (eight days: alerts.js).
//
// It runs at night (from the updateHour setting, as updates do), when nobody's in; if it's a day
// or more overdue, with players in too (it takes one processor for a minute or so). The admin
// page's Server tests shows how it stands, and runs one now.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exists, readJSON, writeJSON } from "./storage/files.js";
import { atNight } from "./update/updater.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DAY = 86400000;

/**
 * How often it looks whether a drill's due (`every`, ms); how long past due (ms) it runs even
 * with players in (`overdue`); how long since the backups were last proved an alert tells of it
 * (`stale`, ms: eight days, a day past the week); the file it keeps how the last went in, in the
 * server's folder; and the most of a failed drill's own words kept (characters).
 */
export const RESTORE_DRILLS = Object.freeze({ every: 600000, overdue: DAY, stale: 8 * DAY, file: "restore-drill.json", said: 4000 });

// One drill: the script in a process of its own; what it said, and how it ended
function play(script, args, onChild) {
    return new Promise((resolve) => {
        const child = execFile(process.execPath, [script, ...args.map(String)], { maxBuffer: 2 ** 26, cwd: os.tmpdir() }, (error, out, said) => {
            resolve({ out: String(out ?? ""), said: String(said ?? ""), code: error ? (error.code ?? 1) : 0, killed: Boolean(error?.killed) });
        });

        onChild(child);
    });
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export class RestoreDrills {
    /**
     * @param {object} options
     * @param {string} options.root - The server's data folder.
     * @param {() => number} options.days - How often a drill's due (days; 0, never): its setting.
     * @param {() => number} options.hour - The hour its night starts (its updateHour setting).
     * @param {() => number} options.playersIn - Players in any world now.
     * @param {(text: string) => Promise} [options.journal] - A line in the server's journal.
     * @param {Function} [options.play] - Plays a drill ((script, args, onChild) => Promise<{ out, said, code, killed }>): the tests' own.
     * @param {() => Date} [options.clock]
     * @param {string} [options.script]
     */
    constructor({ root, days, hour, playersIn, journal = async () => {}, play: playing = play, clock = () => new Date(), script = path.join(ROOT, "scripts/restore-drill.js") }) {
        Object.assign(this, { root, days, hour, playersIn, journal, playing, clock, script });
        this.file = path.join(root, RESTORE_DRILLS.file);

        /** What's kept: { since (when this server first looked: what "never proved" is counted from), verified (when a drill last passed, or null), last (how the last went, or null) }. */
        this.kept = null;

        /** The drill going: { started, by }, or null; and its process. */
        this.going = null;
        this.child = null;
        this.done = Promise.resolve();
        this.timer = null;
    }

    /** What's kept read (or begun: `since` is now), and a look every RESTORE_DRILLS.every whether one's due. */
    async start() {
        await this.#read();
        this.timer = setInterval(() => this.due().catch(() => {}), RESTORE_DRILLS.every);
        this.timer.unref?.();
    }

    close() {
        clearInterval(this.timer);
        this.child?.kill();
    }

    async #read() {
        if (this.kept) {
            return this.kept;
        }

        let kept = null;

        try {
            kept = (await exists(this.file)) ? await readJSON(this.file) : null;
        } catch {
            // (Not as it was written: begun again)
        }

        if (isObject(kept) && Number.isFinite(Date.parse(kept.since))) {
            this.kept = { since: kept.since, verified: Number.isFinite(Date.parse(kept.verified)) ? kept.verified : null, last: isObject(kept.last) ? kept.last : null };
        } else {
            this.kept = { since: this.clock().toISOString(), verified: null, last: null };
            await writeJSON(this.file, this.kept).catch(() => {});
        }

        return this.kept;
    }

    /**
     * How it stands, for the page and the alert: { days (its setting), since, verified, last
     * ({ at, ok, took, worlds, heroes, checked, unbacked, failures, by }), going, next (when one's
     * next due, ISO; null if never) }.
     */
    async state() {
        const kept = await this.#read();
        const days = this.days();
        const from = Date.parse(kept.last?.at ?? kept.since);

        return { days, since: kept.since, verified: kept.verified, last: kept.last, going: this.going && { started: this.going.started, by: this.going.by }, next: days > 0 ? new Date(from + days * DAY).toISOString() : null };
    }

    /**
     * A drill begun by itself, if one's due: its setting's days since the last (or since it first
     * looked), at night, with nobody in or a day or more overdue. Returns whether it began one.
     */
    async due() {
        const kept = await this.#read();
        const days = this.days();
        const now = this.clock();

        if (!(days > 0) || this.going || !atNight(now, this.hour())) {
            return false;
        }

        const late = now - Date.parse(kept.last?.at ?? kept.since) - days * DAY;

        if (late < 0 || (this.playersIn() > 0 && late < RESTORE_DRILLS.overdue)) {
            return false;
        }

        this.run({ by: "itself" });

        return true;
    }

    /**
     * A drill begun now (`by`: who asked): returns state() at once; `done` (a promise) settles
     * when it's over, with how it went kept. Throws if one's going.
     */
    run({ by = null } = {}) {
        if (this.going) {
            throw new Error("A restore drill is going already.");
        }

        this.going = { started: this.clock().toISOString(), by };
        this.done = this.#run(this.going).finally(() => (this.going = null));

        return this.state();
    }

    async #run(going) {
        const kept = await this.#read();
        const work = await mkdtemp(path.join(os.tmpdir(), "pellagos-restore-report-"));
        const out = path.join(work, "report.json");
        let report;
        let ended;

        try {
            ended = await this.playing(this.script, ["--root", this.root, "--out", out], (child) => (this.child = child));
            report = await readFile(out, "utf8").then(JSON.parse, () => null);
        } finally {
            this.child = null;
            await rm(work, { recursive: true, force: true });
        }

        const at = this.clock().toISOString();
        // (No report: the drill itself couldn't be played, and says why)
        const failures = isObject(report) && Array.isArray(report.failures) ? report.failures.map(String).slice(0, 50) : [`The drill couldn't be played${ended?.killed ? " (it was stopped)" : ended?.said?.trim() ? `: ${ended.said.trim().slice(-RESTORE_DRILLS.said)}` : "."}`];
        const worlds = isObject(report) && Array.isArray(report.worlds) ? report.worlds.length : 0;
        const ok = isObject(report) && report.ok === true && ended.code === 0;
        const last = { at, ok, took: Number.isFinite(report?.took) ? report.took : null, worlds, heroes: report?.heroes ?? 0, checked: report?.checked ?? 0, unbacked: Array.isArray(report?.unbacked) ? report.unbacked.length : 0, records: isObject(report?.server) ? (report.records ?? 0) : null, failures: ok ? [] : failures, by: going.by };

        // (Proved only by a drill that passed with something to prove: an empty server proves nothing)
        this.kept = { since: kept.since, verified: ok && worlds > 0 ? at : kept.verified, last };
        await writeJSON(this.file, this.kept);
        await this.journal(
            ok
                ? worlds
                    ? `The restore drill passed${going.by ? ` (${going.by === "itself" ? "by itself" : `asked by ${going.by}`})` : ""}: ${worlds} world${worlds === 1 ? "'s" : "s'"} newest backup${worlds === 1 ? "" : "s"} restored into a scratch folder, opened and stepped, ${last.checked} of ${last.heroes} kept heroes read and brought in${last.records === null ? "" : `, and the server's own records from their backup (${last.records} read)`}, in ${Math.round((last.took ?? 0) / 1000)} s.`
                    : "The restore drill found no backup to restore: nothing proved yet."
                : `The restore drill FAILED: ${failures.slice(0, 3).join("; ")}${failures.length > 3 ? `; and ${failures.length - 3} more` : ""}`,
        ).catch(() => {});
    }
}
