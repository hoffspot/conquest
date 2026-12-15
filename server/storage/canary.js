// The canary's count (the plan's gate (b): access/gate.js `canary-hours`, `canary-resends`):
// how long people have played in this server's replicated worlds, all told, and how often one
// of them had to be sent their view again from nothing (core/netplay.js "views.again": a game
// played from views that lost its place and asked). Kept in the server's folder so it outlasts
// a restart. One file, canary.json: { seconds, again, since }.
//
// A soak's players aren't counted: a soak plays on a server of its own, in a folder of its own.
import { exists, readJSON, writeJSON } from "./files.js";

/** The file it's kept in, in the server's folder. */
export const CANARY_FILE = "canary.json";

/** The most time (ms) one look may count since the look before: a machine that slept isn't hours of play. */
export const CANARY = Object.freeze({ gap: 30000 });

const whole = (value) => (Number.isFinite(value) && value > 0 ? value : 0);

export class CanaryCount {
    // Each world's "views.again" as it stood at the last look, and when that was
    #stood = new Map();
    #at = null;
    #changed = false;

    /** @param {string} file - Where it's kept. */
    constructor(file) {
        this.file = file;
        this.seconds = 0;
        this.again = 0;
        this.since = null;
    }

    /** What's kept read, if anything is: counting goes on from it. */
    async load() {
        if (!(await exists(this.file))) {
            return this;
        }

        try {
            const kept = await readJSON(this.file);

            this.seconds = whole(kept?.seconds);
            this.again = whole(kept?.again);
            this.since = typeof kept?.since === "string" ? kept.since : null;
        } catch {
            // (Unreadable: counted from nothing again)
        }

        return this;
    }

    /**
     * A look at the replicated worlds going: `worlds`, each { id, players (in it now), again (its
     * "views.again" count as it stands, since the server started) }; `now` (ms). The time since
     * the last look is counted once for each player, CANARY.gap of it at the most; and what each
     * world's count has grown by.
     */
    sample(worlds, now = Date.now()) {
        const gone = this.#at === null ? 0 : Math.min(Math.max(0, now - this.#at), CANARY.gap);
        const stood = new Map();

        this.#at = now;

        for (const { id, players, again } of worlds) {
            const before = this.#stood.get(id) ?? 0;
            const told = whole(again);
            // (A count that's gone back began again: all of it is new)
            const more = told >= before ? told - before : told;
            const played = (whole(players) * gone) / 1000;

            stood.set(id, told);

            if (played > 0 || more > 0) {
                this.seconds += played;
                this.again += more;
                this.since ??= new Date(now).toISOString();
                this.#changed = true;
            }
        }

        // (A world not going keeps where its count stood: it's kept while the server runs)
        for (const [id, told] of this.#stood) {
            if (!stood.has(id)) {
                stood.set(id, told);
            }
        }

        this.#stood = stood;
    }

    /** The count as it stands: { seconds, hours, again, since (when the first of it was counted, or null) }. */
    state() {
        return { seconds: Math.round(this.seconds), hours: this.seconds / 3600, again: this.again, since: this.since };
    }

    /** Written, if it's changed since it last was. */
    async save() {
        if (!this.#changed) {
            return;
        }

        this.#changed = false;
        await writeJSON(this.file, { seconds: Math.round(this.seconds), again: this.again, since: this.since });
    }
}
