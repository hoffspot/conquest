// Gate (a) of the plan (generated/multiplayer_scaling_plan.md, *The four gates*): what must be
// true before the first replicated world opens to players, one keyed canary of 8. Each condition
// here is one of three kinds, by where its answer comes from:
//
//   read   from what this server keeps: the latest result of one of its own tests
//          (servertests.js, run from the admin page's Server tests), or what players' games have
//          reported to it (a shadow that found its frames differing: storage/crashes.js);
//   build  held by the tests every release of the server and the game has passed: nothing a
//          running server can find otherwise, so it's said to be so, with the test that holds it;
//   said   something only whoever keeps the server can know (a rehearsal, a phone in hand, the
//          nightly runs on GitHub): met when they've said so on the page (storage/gates.js),
//          with who and when.
//
// The rule's pure: gateA() is told everything it reads. As access/cap.js publicReady is for
// gate (b), it opens nothing by itself: the canary's opened by hand (the server's `replication`
// setting and a world's `netcode`), and this says whether the plan would have it opened.

/** Gate (a)'s numbers: the dark views' cost at 8 players (ms a step on the mean, bytes a second each player), the nights of shadow asked for and their bot-hours, the days a player's shadow report counts against it. */
export const GATE_A = Object.freeze({ viewsMs: 0.5, viewsBytes: 20000, nights: 7, botHours: 100, reportDays: 7 });

/** The server tests gate (a) reads (servertests.js SERVER_TESTS' ids). */
export const GATE_A_TESTS = Object.freeze({ stage1: "load-gate", shadow: "soak-shadow" });

/** The kinds of condition. */
export const GATE_KINDS = Object.freeze(["read", "build", "said"]);

/**
 * Gate (a)'s conditions, in the order the page lists them: each its id (never used again for
 * another), its kind, what must be true (`what`), and for one held by the build the test that
 * holds it (`held`), for one read which test gives it (`test`), for one said how it's done (`how`).
 */
export const GATE_A_CONDITIONS = Object.freeze(
    [
        { id: "stage1", kind: "read", test: GATE_A_TESTS.stage1, what: "Stage 1's gate passed on the Mac (the plan's 1-14)" },
        { id: "shadow", kind: "read", test: GATE_A_TESTS.shadow, what: "A shadow soak with nothing differing: every frame held to a lockstep copy, no one missing or misplaced, no event that must be heard left out" },
        { id: "dark-cost", kind: "read", test: GATE_A_TESTS.shadow, what: `Dark views cost no more than ${GATE_A.viewsMs} ms of a step on the mean at 8 players, and ${GATE_A.viewsBytes / 1000} KB a second each player` },
        { id: "shadow-reports", kind: "read", what: `No player's game has reported its shadow differing in the last ${GATE_A.reportDays} days` },
        { id: "welcome", kind: "build", held: "test/viewwelcome.test.js", what: "The welcome of a game sent views is no more than 64 KB, built in no more than 5 ms" },
        { id: "forecast", kind: "build", held: "test/forecast.test.js", what: "The forecast's limits hold over the mirror at 150 and 300 ms" },
        { id: "browser", kind: "build", held: "e2e/replicated.spec.js", what: "The six replicated browser tests pass" },
        { id: "refusal", kind: "build", held: "test/netcode.test.js", what: "The refusal's words for a world played another way shipped a release before" },
        { id: "far-door", kind: "build", held: "test/farway.test.js", what: "The far door's limit is in (the plan's 1-25)" },
        { id: "nights", kind: "said", what: `${GATE_A.nights} nights running of shadow with nothing differing, ${GATE_A.botHours} bot-hours at the least`, how: "The nightly Scale workflow on GitHub plays it (its shadow job), and its run's summary says how many nights running nothing has differed and their bot-hours. Shadow soaks on the Mac count too." },
        { id: "kill-switch", kind: "said", what: "The kill switch rehearsed on this server", how: "With someone in a replicated world, set Replication to off under Settings: they're sent out with its words, and let back in when it's on again." },
        { id: "rollback-mac", kind: "said", what: "A release's rollback rehearsed on the Mac", how: "An update that fails goes back to the version before with every world as it was (docs/SERVER.md, Updating): made to fail once on purpose, and seen to." },
        { id: "rollback-linux", kind: "said", what: "A release's rollback rehearsed on Linux", how: "The same on a Linux server." },
        { id: "p2", kind: "said", what: "Phone checkpoint P2: the live server joined with shadow on, at home and on mobile data, nothing differing", how: "The game's address with ?shadow; bandwidth and frame time noted (a measured run: docs/GAME.md, Measuring a device)." },
        { id: "p3", kind: "said", what: "Phone checkpoint P3: others drawn from the mirror in a lockstep world, no worse than the copy", how: "The game's address with ?mirror, side by side with one without." },
        { id: "p4", kind: "said", what: "Phone checkpoint P4: walking, sprinting and fighting in a town of the replicated canary, on Wi-Fi and mobile data, no worse than lockstep", how: "Forecast error and the delay from a tap to a move, against P0's." },
        { id: "p5", kind: "said", what: "Phone checkpoint P5: a whole session with a second device: a dungeon, an invasion, a party, the page put away and brought back", how: "On the replicated canary, the two in a party." },
    ].map(Object.freeze),
);

/** The condition called `id`, or null. */
export const gateCondition = (id) => GATE_A_CONDITIONS.find((one) => one.id === id) ?? null;

// A number a test's result says of `what` (its `numbers`' pair, as servertests.js numbersOf words
// it: "0.61 ms", "7012 bytes a second", "0"), or NaN
function numberOf(result, what) {
    const pair = (Array.isArray(result?.numbers) ? result.numbers : []).find((one) => Array.isArray(one) && one[0] === what);

    return pair ? Number.parseFloat(pair[1]) : Number.NaN;
}

// What a test's result says of `what`, as words, or null
const wordsOf = (result, what) => (Array.isArray(result?.numbers) ? result.numbers : []).find((one) => Array.isArray(one) && one[0] === what)?.[1] ?? null;

// When and on what a result was had, for a condition's why
const hadOf = (result) => `${String(result.started ?? "").slice(0, 10) || "an unknown day"}, version ${result.version ?? "unknown"}`;

/** Whether a test's result was had on a Mac (its `machine`, as servertests.js writes it: the platform first). */
export const onMac = (result) => typeof result?.machine === "string" && result.machine.startsWith("darwin");

// Each read condition's answer from what the server keeps: { met, why }
const READ = Object.freeze({
    stage1(result) {
        if (!result) {
            return { met: false, why: "Not run here yet: Server tests, Stage 1's gate." };
        }

        const said = wordsOf(result, "The gate");

        if (said !== "met") {
            return { met: false, why: `Its latest run (${hadOf(result)}) said: ${said ?? result.verdict ?? "nothing"}.` };
        }

        return onMac(result) ? { met: true, why: `Met on this Mac (${hadOf(result)}).` } : { met: false, why: `Met here (${hadOf(result)}), but this isn't the Mac: the gate's run is the Mac's.` };
    },
    shadow(result) {
        if (!result) {
            return { met: false, why: "Not run here yet: Server tests, Shadow soak." };
        }

        const [differences, compared] = [numberOf(result, "Shadow differences"), numberOf(result, "Frames held to a copy")];

        if (result.verdict !== "pass" || !(differences === 0) || !(compared > 0)) {
            return { met: false, why: `Its latest run (${hadOf(result)}) ${result.verdict === "pass" ? "passed" : `ended ${result.verdict ?? "unknown"}`}: ${Number.isFinite(differences) ? differences : "unknown"} differences in ${Number.isFinite(compared) ? compared : "no"} frames held.` };
        }

        return { met: true, why: `Nothing differed in ${compared} frames held (${hadOf(result)}).` };
    },
    "dark-cost"(result) {
        if (!result) {
            return { met: false, why: "Not run here yet: Server tests, Shadow soak." };
        }

        const [ms, bytes] = [numberOf(result, "Views, a step"), numberOf(result, "Views sent to each player")];

        if (!Number.isFinite(ms) || !Number.isFinite(bytes)) {
            return { met: false, why: `Its latest run (${hadOf(result)}) didn't say what the views cost.` };
        }

        return { met: ms <= GATE_A.viewsMs && bytes <= GATE_A.viewsBytes, why: `${ms} ms a step and ${(bytes / 1000).toFixed(1)} KB a second each (${hadOf(result)}).` };
    },
});

/**
 * Gate (a), as this server can tell it.
 *
 * @param {object} told
 * @param {object[]} [told.results] - The server's tests' results, the newest first
 *     (storage/servertests.js): the latest of each test that wasn't stopped is the one read.
 * @param {number|null} [told.shadowReports] - How many of players' games' reports of a shadow
 *     differing are kept from the last GATE_A.reportDays days (null: not looked).
 * @param {object} [told.said] - What whoever keeps the server has said is done: { id: { by, when } }.
 * @returns {{ ready: boolean, met: number, of: number, conditions: object[] }} Each condition
 *     with `met` and `why`; `ready` only when every one is met.
 */
export function gateA({ results = [], shadowReports = null, said = {} } = {}) {
    const latest = (test) => results.find((one) => one?.test === test && one.verdict !== "stopped" && one.verdict !== "error") ?? null;
    const conditions = GATE_A_CONDITIONS.map((condition) => {
        if (condition.kind === "build") {
            return { ...condition, met: true, why: `Held by ${condition.held}, which every release has passed.` };
        }

        if (condition.kind === "said") {
            const done = said?.[condition.id];
            const sure = done !== null && typeof done === "object" && typeof done.when === "string";

            return { ...condition, met: sure, why: sure ? `Said done by ${done.by || "the server's keeper"}, ${done.when.slice(0, 10)}.` : "Yours to do, and to say here when it's done.", ...(sure ? { said: { by: done.by ?? null, when: done.when } } : {}) };
        }

        if (condition.id === "shadow-reports") {
            return { ...condition, ...(shadowReports === null ? { met: false, why: "Not looked at." } : { met: shadowReports === 0, why: shadowReports ? `${shadowReports} reported: the worlds' Crash reports have them.` : "None reported." }) };
        }

        return { ...condition, ...READ[condition.id](latest(condition.test)) };
    });
    const met = conditions.filter((one) => one.met).length;

    return { ready: met === conditions.length, met, of: conditions.length, conditions };
}
