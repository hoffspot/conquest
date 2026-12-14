// What whoever keeps the server has said is done of a gate's conditions that only they can know
// (access/gate.js, the `said` kind: a rehearsal, a phone in hand, the nightly runs), kept in the
// server's folder so it outlasts a restart: who said so, and when. One file, gates.json:
// { a: { <condition's id>: { by, when } } }.
import { exists, readJSON, writeJSON } from "./files.js";

/** The file it's kept in, in the server's folder. */
export const GATES_FILE = "gates.json";

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export class GatesSaid {
    #writing = Promise.resolve();

    /** @param {string} file - Where it's kept. */
    constructor(file) {
        this.file = file;
    }

    /** What's been said done of a gate (`gate`: "a"): { id: { by, when } }. */
    async of(gate) {
        if (!(await exists(this.file))) {
            return {};
        }

        try {
            const kept = (await readJSON(this.file))?.[gate];

            return isObject(kept) ? Object.fromEntries(Object.entries(kept).filter(([, one]) => isObject(one) && typeof one.when === "string")) : {};
        } catch {
            return {};
        }
    }

    // One change at a time, in the order asked for
    #change(work) {
        const changing = this.#writing.then(work);

        this.#writing = changing.catch(() => {});

        return changing;
    }

    /** A condition of a gate said done (`done`: by whom, now), or taken back (`done` false). Returns what's said of the gate now. */
    say(gate, id, done, { by = null, when = new Date() } = {}) {
        return this.#change(async () => {
            const rest = Object.fromEntries(Object.entries(await this.of(gate)).filter(([key]) => key !== id));
            const now = done ? { ...rest, [id]: { by, when: when.toISOString() } } : rest;
            const all = (await exists(this.file)) ? await readJSON(this.file).catch(() => ({})) : {};

            await writeJSON(this.file, { ...(isObject(all) ? all : {}), [gate]: now });

            return now;
        });
    }
}
