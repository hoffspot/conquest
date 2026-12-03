// The results of the server's own tests (server/servertests.js), kept in the server's folder so
// they outlast a restart: the newest SERVER_RESULTS.kept of them, each whole (its numbers, who
// was in meanwhile, and its text, what the page copies out). One file, server-tests.json.
import { rm } from "node:fs/promises";
import { summaryOf } from "../servertests.js";
import { exists, readJSON, writeJSON } from "./files.js";

/** How many results are kept (the oldest let go). */
export const SERVER_RESULTS = Object.freeze({ kept: 40 });

/** The file they're kept in, in the server's folder. */
export const SERVER_TESTS_FILE = "server-tests.json";

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export class ServerTestResults {
    #writing = Promise.resolve();

    /** @param {string} file - Where they're kept. */
    constructor(file) {
        this.file = file;
    }

    /** The results kept, whole, the newest first. */
    async all() {
        if (!(await exists(this.file))) {
            return [];
        }

        try {
            const { results } = await readJSON(this.file);

            return Array.isArray(results) ? results.filter((one) => isObject(one) && typeof one.id === "string") : [];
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

    /** A result kept (the newest first; one of its id already kept, replaced), the oldest past SERVER_RESULTS.kept let go. */
    add(result) {
        return this.#change(async () => {
            const kept = (await this.all()).filter((one) => one.id !== result.id);

            await writeJSON(this.file, { results: [result, ...kept].slice(0, SERVER_RESULTS.kept) });
        });
    }

    /** The results as the page's table shows them (everything but each one's text), the newest first. */
    async list() {
        return (await this.all()).map(summaryOf);
    }

    /** The result called `id`, whole, or null. */
    async get(id) {
        return (await this.all()).find((one) => one.id === id) ?? null;
    }

    /** Every result let go of. Returns how many there were. */
    clear() {
        return this.#change(async () => {
            const had = (await this.all()).length;

            await rm(this.file, { force: true });

            return had;
        });
    }
}
