// The performance tests' runs (server/performance.js), kept in the server's folder so they
// outlast a restart: the newest PERFORMANCE_RUNS.kept of them, each whole (what was asked, how it
// ended, its statistics and what it said). One file, performance-runs.json.
import { rm } from "node:fs/promises";
import { performanceSummary } from "../performance.js";
import { exists, readJSON, writeJSON } from "./files.js";

/** How many runs are kept (the oldest let go). */
export const PERFORMANCE_RUNS = Object.freeze({ kept: 12 });

/** The file they're kept in, in the server's folder. */
export const PERFORMANCE_FILE = "performance-runs.json";

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export class PerformanceRuns {
    #writing = Promise.resolve();

    /** @param {string} file - Where they're kept. */
    constructor(file) {
        this.file = file;
    }

    /** The runs kept, whole, the newest first. */
    async all() {
        if (!(await exists(this.file))) {
            return [];
        }

        try {
            const { runs } = await readJSON(this.file);

            return Array.isArray(runs) ? runs.filter((one) => isObject(one) && typeof one.id === "string" && isObject(one.options)) : [];
        } catch {
            return [];
        }
    }

    // One change at a time, in the order asked for
    #change(work) {
        const changing = this.#writing.then(work);

        this.#writing = changing.catch(() => {});

        return changing;
    }

    /** A run kept (the newest first; one of its id already kept, replaced), the oldest past PERFORMANCE_RUNS.kept let go. */
    add(run) {
        return this.#change(async () => {
            const kept = (await this.all()).filter((one) => one.id !== run.id);

            await writeJSON(this.file, { runs: [run, ...kept].slice(0, PERFORMANCE_RUNS.kept) });
        });
    }

    /** The runs as the page's list shows them (performance.js performanceSummary), the newest first. */
    async list() {
        return (await this.all()).map(performanceSummary);
    }

    /** The run called `id`, whole, or null. */
    async get(id) {
        return (await this.all()).find((one) => one.id === id) ?? null;
    }

    /** Every run let go of. Returns how many there were. */
    clear() {
        return this.#change(async () => {
            const had = (await this.all()).length;

            await rm(this.file, { force: true });

            return had;
        });
    }
}
