// The device tests' results a server keeps (docs/SERVER.md *Device tests*): sent by players'
// games as a test run from the debug overlay ends, or the next time they're in a world here
// (client/js/app/devicetests.js: each a test's id, the device's kind, a few numbers and a
// verdict), for the server's admin to read by test and by device (the management page's Device
// tests). For the whole server, not a world: one file in its folder,
//
//   device-tests.json   { results: [{ ...result, received, world, player, name, role, from }] }
//
// the newest DEVICE_RESULTS.kept of them, newest first. Who may send is the server's
// `deviceTests` setting (storage/settings.js): nobody, its admins, owners and moderators (as it
// ships), or everyone (maySendTests). Of whoever sent one it keeps what a measured run does
// (measures.js): their id in the world, the name they go by there, their part in it, and whether
// they came from home or the internet. A device is told by its kind and screen, and by what a
// result keeps of how it's built and joined (its topology: its system and browser, its graphics
// card as the browser names it, the page's size, cores and memory, the kind of connection it was
// on): the kind of device it is, never which one. They stay till the admin clears them (the
// management page's Device tests, or its Performance tab's Client test runs), and the file's
// plain JSON, to read where the server is.

import { rm } from "node:fs/promises";
import { clientRuns, DEVICE_TESTING, resultChecked, resultsTable } from "../../client/js/app/devicetests.js";
import { exists, readJSON, writeJSON } from "./files.js";

/**
 * - `kept`: how many results the server keeps (the newest).
 * - `bytes`: the most a sending of them may be (JSON).
 * - `minute`: how many sendings an address may make a minute.
 */
export const DEVICE_RESULTS = Object.freeze({ kept: 500, bytes: 96 * 1024, minute: 6 });

/** The file they're kept in, in the server's folder. */
export const DEVICE_TESTS_FILE = "device-tests.json";

/** What the `deviceTests` setting may be: who may send results. */
export const DEVICE_SENDERS = Object.freeze(["off", "staff", "everyone"]);

/**
 * Whether whoever's asking (`principal`: access/policy.js) may send results, as the server's
 * `deviceTests` setting has it (`setting`): "off", nobody; "everyone", any player in a world
 * here; "staff" (as it ships), the server's admin, and a world's owners and moderators.
 */
export function maySendTests(setting, principal) {
    if (setting === "off" || !principal) {
        return false;
    }

    if (principal.kind === "admin" || principal.admin === true) {
        return true;
    }

    return principal.kind === "player" && Boolean(principal.player) && (setting === "everyone" || principal.role === "owner" || principal.role === "moderator");
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export class DeviceTests {
    #writing = Promise.resolve();

    /** @param {string} file - Where they're kept (the server's device-tests.json). */
    constructor(file) {
        this.file = file;
    }

    /** The results kept, newest first (none if there are none, or they can't be read). */
    async list() {
        if (!(await exists(this.file))) {
            return [];
        }

        try {
            const { results } = await readJSON(this.file);

            return Array.isArray(results) ? results.filter(isObject) : [];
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

    /**
     * Results kept (`given`: as a game sent them, DEVICE_TESTING.sent at the most looked at),
     * each checked and its verdict worked out here (resultChecked: set against that device's
     * newest results kept, and those sent with it), with who sent them and when; one kept
     * already (its id) not kept twice; the oldest past DEVICE_RESULTS.kept let go. Returns
     * { taken: the ids kept or kept already, refused: how many weren't results }.
     */
    add(given, { world = null, player = null, name = null, role = null, from = null, when = new Date() } = {}) {
        return this.#change(async () => {
            const kept = await this.list();
            const sent = (Array.isArray(given) ? given : []).slice(0, DEVICE_TESTING.sent);
            const have = new Set(kept.map(({ id }) => id));
            const taken = [];
            const fresh = [];
            let refused = 0;

            // (The oldest first, so that each is set against those before it)
            for (const one of [...sent].sort((a, b) => String(a?.at).localeCompare(String(b?.at)))) {
                const plain = resultChecked(one);

                if (!plain) {
                    refused += 1;
                    continue;
                }

                taken.push(plain.id);

                if (have.has(plain.id)) {
                    continue;
                }

                // (That device's newest numbers for each test, to set this one against)
                const against = {};

                for (const each of [...fresh, ...kept]) {
                    if (each.device === plain.device && !against[each.test]) {
                        against[each.test] = each.numbers;
                    }
                }

                have.add(plain.id);
                fresh.unshift({ ...resultChecked(one, { against }), received: when.toISOString(), world, player, name, role, from });
            }

            if (fresh.length) {
                await writeJSON(this.file, { results: [...fresh, ...kept].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, DEVICE_RESULTS.kept) });
            }

            return { taken, refused, kept: fresh.length };
        });
    }

    /**
     * The results kept, the table of them by test and device (devicetests.js resultsTable), what
     * they come to by device and in all with what's come in for each critical run (clientRuns),
     * and the file they're in.
     */
    async read() {
        const results = await this.list();

        return { results, table: resultsTable(results), kept: DEVICE_RESULTS.kept, file: this.file, ...clientRuns(results) };
    }

    /**
     * Everything kept, as a file to take off the server (the management page's Performance tab,
     * Download): the results as the server's own file has them, with when it was made.
     */
    async asFile() {
        return JSON.stringify({ made: new Date().toISOString(), results: await this.list() }, null, 2);
    }

    /** Every result let go of. Returns how many there were. */
    clear() {
        return this.#change(async () => {
            const had = (await this.list()).length;

            await rm(this.file, { force: true });

            return had;
        });
    }
}
