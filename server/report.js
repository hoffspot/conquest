// The server's state for someone who isn't at it (the admin page's "Copy the whole report"): the
// plan's gates (access/gate.js) with why each condition is or isn't met, the canary's count, the
// latest result of each of the server's own tests (servertests.js) and the newest performance
// runs whole (performance.js), as one text to paste. Nothing in it is a key or a secret: it's
// what the page's own tabs show.
import { performanceText } from "./performance.js";
import { serverTest } from "./servertests.js";

/** How many of the newest performance runs a report carries whole. */
export const REPORT = Object.freeze({ runs: 2 });

const KINDS = Object.freeze({ read: "read by the server", build: "held by the build", said: "the keeper's to say", waived: "waived by the owner" });

const gateLines = (title, gate) => [
    `${title}: ${gate.ready ? `all ${gate.of} conditions met` : `${gate.met} of ${gate.of} conditions met`}`,
    ...gate.conditions.map((one) => `  [${one.met ? "met" : "NOT YET"}] ${one.id} (${KINDS[one.kind] ?? one.kind}): ${one.what}. ${one.why}`),
];

/**
 * The report's text.
 *
 * @param {object} told
 * @param {object} told.gates - manage.js gates(): { a, b }.
 * @param {object} [told.canary] - storage/canary.js state().
 * @param {object[]} [told.results] - The server tests' results, the newest first.
 * @param {object[]} [told.runs] - The performance runs, the newest first, each whole.
 * @param {string} [told.version] - The server's version.
 * @param {number} [told.net] - Its NET_VERSION.
 * @param {Date} [told.now]
 */
export function reportText({ gates, canary = null, results = [], runs = [], version = "?", net = "?", now = new Date() }) {
    // (The latest result of each test, in the order they were run, the newest first)
    const latest = results.filter((one, k) => results.findIndex((other) => other.test === one.test) === k);
    const soaks = runs.slice(0, REPORT.runs);

    return [
        "Pellagos server report (server/report.js; docs/SERVER.md, Server tests)",
        `Made: ${now.toISOString()}; server ${version}, NET_VERSION ${net}`,
        "",
        ...gateLines("Gate (a), the first replicated world", gates.a),
        `  Worlds here played: ${gates.a.worldsPlayed}; replication ${gates.a.replication}; new worlds ${gates.a.newWorlds}; replicated worlds here ${gates.a.replicated}`,
        "",
        ...gateLines("Gate (b), more than 8 in a public world", gates.b),
        `  The most a world here may take now: ${gates.b.cap}`,
        "",
        canary ? `The canary's count: ${canary.hours.toFixed(2)} player-hours in replicated worlds${canary.since ? ` since ${canary.since.slice(0, 10)}` : ""}; ${canary.again} view(s) sent again` : "The canary's count: none kept",
        "",
        `Server tests: the latest result of each (${latest.length} of ${results.length} kept)`,
        ...(latest.length
            ? latest.flatMap((one) => [
                  `  ${serverTest(one.test)?.label ?? one.test}: ${one.verdict}; started ${one.started}; took ${one.took ?? "?"} s; ${one.machine ?? "?"}; game ${one.version ?? "?"}`,
                  ...(one.numbers ?? []).map(([what, much]) => `      ${what}: ${much}`),
              ])
            : ["  None run here yet."]),
        "",
        `Performance: the newest ${soaks.length} of ${runs.length} run(s) kept`,
        ...(soaks.length ? soaks.flatMap((run) => ["", performanceText(run)]) : ["  None played here yet."]),
    ].join("\n");
}
