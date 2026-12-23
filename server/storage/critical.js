// The last capture of the critical tests (criticaltests.js CriticalRunner), kept in the server's
// folder so it outlasts a restart: when it was run, by whom, and what became of each entry (its
// verdict and the id of its result, which is kept where its own runner keeps it). One file,
// critical-tests.json: { started, ended, by, stopped, entries: [{ id, kind, title, verdict,
// result?, error? }] }.
import { exists, readJSON, writeJSON } from "./files.js";

/** The file it's kept in, in the server's folder. */
export const CRITICAL_FILE = "critical-tests.json";

export class CriticalCaptures {
    /** @param {string} file - Where it's kept. */
    constructor(file) {
        this.file = file;
    }

    /** The last capture, or null: nothing of a file that isn't one. */
    async read() {
        if (!(await exists(this.file))) {
            return null;
        }

        try {
            const kept = await readJSON(this.file);

            return kept !== null && typeof kept === "object" && typeof kept.started === "string" && Array.isArray(kept.entries) ? kept : null;
        } catch {
            return null;
        }
    }

    /** Keep `capture` as the last. */
    async write(capture) {
        await writeJSON(this.file, capture);
    }
}
