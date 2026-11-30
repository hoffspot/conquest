// The anomaly log (generated/multiplayer_scaling_plan.md 6B-14): how much each player did in each
// hour of play in a public world, by five counts, so that play no person could manage is seen
// without anyone watching for it:
//
//   commands   what their game asked of the world
//   goldIn     gold their hero gained, however it came
//   goldOut    gold their hero spent, gave or lost
//   items      items that changed hands in their trades with other players
//   kills      what fell to their hero
//
// A world's thread counts (Tally, below) and tells the supervisor every ANOMALY.tallyMs; the
// supervisor adds each player's counts into their hour (AnomalyLog), and the first time an hour's
// count passes its threshold (ANOMALY) a report of them is opened for whoever runs the server
// (server/play.js `tallied`, access/reports.js: by "the server", as cheating, with what was
// counted). Nothing is done to the player: a person reads the report.
//
// Only public worlds are counted, and only players in by their own identity. An hour is written
// once it's over, a line of JSON to `anomalies.jsonl`:
//
//   { hour, identity, world, name, commands, goldIn, goldOut, items, kills, over }
//
// `hour` its start (ISO, UTC), `over` the counts that passed their thresholds. Kept
// ANOMALY.days, then dropped (server/retention.js). It's the player's to have and to have
// deleted with the rest (access/personal.js).

import { appendFile, readFile } from "node:fs/promises";
import path from "node:path";

import { ensureFolder, exists, FILE_MODE, writeAtomic } from "../storage/files.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;

export const ANOMALIES_FILE = "anomalies.jsonl";

/** What's counted, by name. */
export const ANOMALY_KINDS = Object.freeze(["commands", "goldIn", "goldOut", "items", "kills"]);

/**
 * The most of each in an hour before a report's opened; how many days an hour's line is kept;
 * and how often a world's thread tells what it's counted (ms). The thresholds are set far above
 * play: 90,000 commands is 25 a second for the whole hour, where a game may send 30 at most.
 */
export const ANOMALY = Object.freeze({ commands: 90000, goldIn: 100000, goldOut: 100000, items: 300, kills: 2000, days: 30, tallyMs: 60000 });

/** Each count in words, for the report a passed threshold opens. */
export const ANOMALY_WORDS = Object.freeze({ commands: "commands", goldIn: "gold gained", goldOut: "gold spent or given", items: "items traded", kills: "kills" });

const none = () => Object.fromEntries(ANOMALY_KINDS.map((kind) => [kind, 0]));
const whole = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/**
 * What a world's thread counts of each player between tellings, by their id in the world. Gold
 * is counted from how much each has when it's looked at (`gold`): more than last time came in,
 * less went out.
 */
export class Tally {
    constructor() {
        this.counts = new Map();
        this.held = new Map();
    }

    /** `n` more of a kind (ANOMALY_KINDS) by a player. */
    count(id, kind, n = 1) {
        if (!ANOMALY_KINDS.includes(kind) || whole(n) === 0) {
            return;
        }

        const counts = this.counts.get(id) ?? this.counts.set(id, none()).get(id);

        counts[kind] += whole(n);
    }

    /** How much gold a player has now: counted against what they had when last looked at. */
    gold(id, now) {
        if (!Number.isFinite(now)) {
            return;
        }

        const had = this.held.get(id);

        this.held.set(id, now);

        if (had !== undefined && now !== had) {
            this.count(id, now > had ? "goldIn" : "goldOut", Math.abs(now - had));
        }
    }

    /** A player gone: what they held forgotten (their counts stay till they're taken). */
    gone(id) {
        this.held.delete(id);
    }

    /** What's been counted since it was last taken, by player ([[id, counts], ...]): those with anything. */
    take() {
        const taken = [...this.counts].filter(([, counts]) => ANOMALY_KINDS.some((kind) => counts[kind] > 0));

        this.counts = new Map();

        return taken;
    }
}

const hourOf = (ms) => Math.floor(ms / HOUR) * HOUR;

export class AnomalyLog {
    constructor(file, { clock = Date.now } = {}) {
        Object.assign(this, { file, clock });
        /** The hours still open, by `${identity} ${world} ${hour}`: { hour, identity, world, name, ...counts, over }. */
        this.open = new Map();
        this.writing = Promise.resolve();
        this.error = null;
    }

    /** The log of the server whose data folder is `root`. */
    static async open(root, options = {}) {
        return new AnomalyLog(path.join(root, ANOMALIES_FILE), options);
    }

    #queue(work) {
        this.writing = this.writing.then(work).then(
            () => {
                this.error = null;
            },
            (error) => {
                this.error = error.message;
            },
        );

        return this.writing;
    }

    async #lines() {
        if (!(await exists(this.file))) {
            return [];
        }

        return (await readFile(this.file, "utf8")).split("\n").filter(Boolean).flatMap((line) => {
            try {
                return [JSON.parse(line)];
            } catch {
                return [];
            }
        });
    }

    /**
     * A player's counts added to their hour in a world (`identity`, theirs; `name`, the name
     * they go by). Hours that are over are written first. Returns what's newly passed its
     * threshold in this hour ([{ kind, count, most }]): each kind once an hour.
     */
    add(identity, { world, name = "" } = {}, counts = {}, now = this.clock()) {
        this.close(now);

        const hour = hourOf(now);
        const key = `${identity} ${world} ${hour}`;
        const kept = this.open.get(key) ?? this.open.set(key, { hour: new Date(hour).toISOString(), identity, world, name, ...none(), over: [] }).get(key);
        const passed = [];

        kept.name = name || kept.name;

        for (const kind of ANOMALY_KINDS) {
            kept[kind] += whole(counts[kind]);

            if (kept[kind] > ANOMALY[kind] && !kept.over.includes(kind)) {
                kept.over.push(kind);
                passed.push({ kind, count: kept[kind], most: ANOMALY[kind] });
            }
        }

        return passed;
    }

    /** Every hour that's over written to the log, in its turn. Returns how many were. */
    close(now = this.clock()) {
        const over = [...this.open].filter(([, kept]) => Date.parse(kept.hour) + HOUR <= now);

        for (const [key] of over) {
            this.open.delete(key);
        }

        if (over.length) {
            this.#queue(async () => {
                await ensureFolder(path.dirname(this.file));
                await appendFile(this.file, over.map(([, kept]) => `${JSON.stringify(kept)}\n`).join(""), { mode: FILE_MODE });
            });
        }

        return over.length;
    }

    /** A player's hours, written and still open, oldest first: for them to have, as they ask. */
    async of(identity) {
        await this.writing;

        return [...(await this.#lines()), ...this.open.values()].filter((line) => line.identity === identity).map((line) => structuredClone(line));
    }

    /** A player's hours let go of, as they ask. Returns how many. */
    forget(identity) {
        let gone = [...this.open].filter(([, kept]) => kept.identity === identity).length;

        for (const [key, kept] of [...this.open]) {
            if (kept.identity === identity) {
                this.open.delete(key);
            }
        }

        return this.#queue(async () => {
            const lines = await this.#lines();
            const kept = lines.filter((line) => line.identity !== identity);

            if (kept.length !== lines.length) {
                gone += lines.length - kept.length;
                await writeAtomic(this.file, kept.map((line) => `${JSON.stringify(line)}\n`).join(""));
            }
        }).then(() => gone);
    }

    /** Hours more than ANOMALY.days old dropped (server/retention.js). Returns how many. */
    prune(now = this.clock()) {
        let gone = 0;

        this.close(now);

        return this.#queue(async () => {
            const lines = await this.#lines();
            const kept = lines.filter((line) => Date.parse(line.hour) >= now - ANOMALY.days * DAY);

            gone = lines.length - kept.length;

            if (gone > 0) {
                await writeAtomic(this.file, kept.map((line) => `${JSON.stringify(line)}\n`).join(""));
            }
        }).then(() => gone);
    }

    /** Once everything so far is written. */
    flush() {
        return this.writing;
    }
}
