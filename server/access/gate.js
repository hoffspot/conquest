// Gates (a) and (b) of the plan (generated/multiplayer_scaling_plan.md, *The four gates*). First
// gate (a): what must be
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

/** A KB, as the soaks count one (scripts/view-soak.js VIEW_SOAK.bytes): 1,024 bytes, so a run's said the same here as in its own report. */
export const KB = 1024;

/** Gate (a)'s numbers: the view feed's cost at 8 players, flat out (ms a step on the mean, bytes a second each player), the nights of shadow asked for and their bot-hours, the days a player's shadow report counts against it. */
export const GATE_A = Object.freeze({ viewsMs: 0.5, viewsBytes: 20 * KB, nights: 7, botHours: 100, reportDays: 7 });

/** The server tests gate (a) reads (servertests.js SERVER_TESTS' ids). */
export const GATE_A_TESTS = Object.freeze({ stage1: "load-gate", shadow: "soak-shadow", feed: "view-budget" });

/**
 * The owner's ruling of 26 December 2026: gate (a) goes without the kill switch's rehearsal, a
 * release's rollback rehearsed (on the Mac and on Linux) and the phone checkpoints P2 to P5. Each
 * stays listed under its own id, counted as met and saying it was waived; what a player's game
 * measures of itself is what's read of real devices in the checkpoints' place: the debug
 * overlay's Run Critical Tests, sent to the server it's played on (client/js/app/devicetests.js
 * DEVICE_CRITICAL; storage/devicetests.js; the admin page's Performance tab, Client test runs).
 */
export const GATE_A_WAIVED = "Waived by the owner, 26 December 2026";

/** The kinds of condition. */
export const GATE_KINDS = Object.freeze(["read", "build", "said", "waived"]);

/**
 * Gate (a)'s conditions, in the order the page lists them: each its id (never used again for
 * another), its kind, what must be true (`what`), and for one held by the build the test that
 * holds it (`held`), for one read which test gives it (`test`), for one said how it's done (`how`),
 * and for one the owner's ruled the gate goes without, the ruling (`waived`).
 */
export const GATE_A_CONDITIONS = Object.freeze(
    [
        { id: "stage1", kind: "read", test: GATE_A_TESTS.stage1, what: "Stage 1's gate passed on the Mac (the plan's 1-14)" },
        { id: "shadow", kind: "read", test: GATE_A_TESTS.shadow, what: "A shadow soak with nothing differing: every frame held to a lockstep copy, no one missing or misplaced, no event that must be heard left out" },
        // (In `dark-cost`'s place, an id not to be used again: that read the shadow soak's views,
        // which a computer that runs a mostly idle thread slowly says dearer than the work is: the
        // Mac's soak 0.77 ms, its feed flat out 0.091. The owner's ruling, 25 December 2026: the
        // flat-out measure is the one read)
        { id: "feed-cost", kind: "read", test: GATE_A_TESTS.feed, what: `The view feed costs no more than ${GATE_A.viewsMs} ms of a step on the mean at 8 players, measured flat out, and ${GATE_A.viewsBytes / KB} KB a second each player` },
        { id: "shadow-reports", kind: "read", what: `No player's game has reported its shadow differing in the last ${GATE_A.reportDays} days` },
        { id: "welcome", kind: "build", held: "test/viewwelcome.test.js", what: "The welcome of a game sent views is no more than 64 KB, built in no more than 5 ms" },
        { id: "forecast", kind: "build", held: "test/forecast.test.js", what: "The forecast's limits hold over the mirror at 150 and 300 ms" },
        { id: "browser", kind: "build", held: "e2e/replicated.spec.js", what: "The six replicated browser tests pass" },
        { id: "refusal", kind: "build", held: "test/netcode.test.js", what: "The refusal's words for a world played another way shipped a release before" },
        { id: "far-door", kind: "build", held: "test/farway.test.js", what: "The far door's limit is in (the plan's 1-25)" },
        { id: "nights", kind: "said", what: `${GATE_A.nights} nights running of shadow with nothing differing, ${GATE_A.botHours} bot-hours at the least`, how: "The nightly Scale workflow on GitHub plays it (its shadow job), and its run's summary says how many nights running nothing has differed and their bot-hours. Shadow soaks on the Mac count too." },
        { id: "kill-switch", kind: "waived", waived: GATE_A_WAIVED, what: "The kill switch rehearsed on this server", how: "With someone in a replicated world, set Replication to off under Settings: they're sent out with its words, and let back in when it's on again." },
        { id: "rollback-mac", kind: "waived", waived: GATE_A_WAIVED, what: "A release's rollback rehearsed on the Mac", how: "An update that fails goes back to the version before with every world as it was (docs/SERVER.md, Updating): made to fail once on purpose, and seen to." },
        { id: "rollback-linux", kind: "waived", waived: GATE_A_WAIVED, what: "A release's rollback rehearsed on Linux", how: "The same on a Linux server." },
        { id: "p2", kind: "waived", waived: GATE_A_WAIVED, what: "Phone checkpoint P2: the live server joined with shadow on, at home and on mobile data, nothing differing", how: "The game's address with ?shadow; bandwidth and frame time noted (a measured run: docs/GAME.md, Measuring a device)." },
        { id: "p3", kind: "waived", waived: GATE_A_WAIVED, what: "Phone checkpoint P3: others drawn from the mirror in a lockstep world, no worse than the copy", how: "The game's address with ?mirror, side by side with one without." },
        { id: "p4", kind: "waived", waived: GATE_A_WAIVED, what: "Phone checkpoint P4: walking, sprinting and fighting in a town of the replicated canary, on Wi-Fi and mobile data, no worse than lockstep", how: "Forecast error and the delay from a tap to a move, against P0's." },
        { id: "p5", kind: "waived", waived: GATE_A_WAIVED, what: "Phone checkpoint P5: a whole session with a second device: a dungeon, an invasion, a party, the page put away and brought back", how: "On the replicated canary, the two in a party." },
    ].map(Object.freeze),
);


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

        // (What its regression was held to: this computer's first gate run, the owner's ruling of 22 December 2026)
        const held = wordsOf(result, "The baseline");

        return onMac(result) ? { met: true, why: `Met on this Mac (${hadOf(result)})${held ? `; its baseline: ${held}` : ""}.` } : { met: false, why: `Met here (${hadOf(result)}), but this isn't the Mac: the gate's run is the Mac's.` };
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
    "feed-cost"(result) {
        if (!result) {
            return { met: false, why: "Not run here yet: Server tests, The view feed, flat out." };
        }

        const [ms, bytes] = [numberOf(result, "Views, a step, flat out"), numberOf(result, "Views sent to each player")];

        if (!Number.isFinite(ms) || !Number.isFinite(bytes)) {
            return { met: false, why: `Its latest run (${hadOf(result)}) didn't say what the feed costs.` };
        }

        return { met: ms <= GATE_A.viewsMs && bytes <= GATE_A.viewsBytes, why: `${ms} ms a step flat out and ${(bytes / KB).toFixed(1)} KB a second each (${hadOf(result)}).` };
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
    const latest = (test) => latestOf(results, test);

    return judged(GATE_A_CONDITIONS, said, (condition) => {
        if (condition.id === "shadow-reports") {
            return shadowReports === null ? { met: false, why: "Not looked at." } : { met: shadowReports === 0, why: shadowReports ? `${shadowReports} reported: the worlds' Crash reports have them.` : "None reported." };
        }

        return READ[condition.id](latest(condition.test));
    });
}

// The latest result of a server test that was a run of it (one stopped, or that couldn't be played, isn't), or null
const latestOf = (results, test) => results.find((one) => one?.test === test && one.verdict !== "stopped" && one.verdict !== "error") ?? null;

// A gate's conditions, each with `met` and `why`: one held by the build is; one that's its
// keeper's to say is if they have (`said`: { id: { by, when } }); one read is as `read` finds it
function judged(all, said, read) {
    const conditions = all.map((condition) => {
        if (condition.kind === "build") {
            return { ...condition, met: true, why: `Held by ${condition.held}, which every release has passed.` };
        }

        // (One the owner's ruled the gate goes without: met, and says so; not for saying)
        if (condition.kind === "waived") {
            return { ...condition, met: true, why: `${condition.waived}.` };
        }

        if (condition.kind === "said") {
            const done = said?.[condition.id];
            const sure = done !== null && typeof done === "object" && typeof done.when === "string";

            return { ...condition, met: sure, why: sure ? `Said done by ${done.by || "the server's keeper"}, ${done.when.slice(0, 10)}.` : "Yours to do, and to say here when it's done.", ...(sure ? { said: { by: done.by ?? null, when: done.when } } : {}) };
        }

        return { ...condition, ...read(condition) };
    });
    const met = conditions.filter((one) => one.met).length;

    return { ready: met === conditions.length, met, of: conditions.length, conditions };
}

// ---- Gate (b): the cap rises above 8 on a public replicated world ----
//
// The same three kinds. Meeting them raises nothing: the cap's rule is access/cap.js, whose
// publicReady() answers no until the tiers are raised (the plan's 3-37), which is its own change
// and the owner's to sign. This says how near that is.

/**
 * Gate (b)'s numbers: the first tier past 8 (`cap`) and the soak's players at 1.25 times it;
 * the soak's lines (every minute's 99th-percentile step under `stepMs`, bytes a second each
 * player on the mean, and the most bytes in any client's worst second); how long the Mac's soak is (minutes); the
 * canary's player-hours and how often a view may be sent again in one; how fresh the off-site
 * set and the restore drill must be (ms: server/offsite.js OFFSITE.stale, restoredrills.js
 * RESTORE_DRILLS.stale).
 */
export const GATE_B = Object.freeze({ cap: 16, soakPlayers: 20, stepMs: 50, meanBytes: 20 * KB, mostBytes: 30 * KB, soakMinutes: 120, playerHours: 10, resends: 1, offsiteFresh: 6 * 3600000, restoreFresh: 8 * 86400000 });

/** The server test gate (b) reads for the drained restart, for trades kept whole, and for the join storm. */
export const GATE_B_TESTS = Object.freeze({ drain: "drain-drill", trades: "trade-soak", storm: "storm-view" });

/** Gate (b)'s conditions, as GATE_A_CONDITIONS: ids never used again for another. */
export const GATE_B_CONDITIONS = Object.freeze(
    [
        { id: "gate-a", kind: "read", what: "Gate (a) is met: a replicated world has been opened to players, and held" },
        { id: "nanny", kind: "read", what: "Nanny Mode on, with a country source no older than 62 days and its country list reviewed in the last 90" },
        { id: "contact", kind: "read", what: "A way to reach whoever runs the server is set (its privacy page says it)" },
        { id: "front", kind: "read", what: "Reached from the internet through a front, not on a port of its own" },
        { id: "retention", kind: "read", what: "The retention job ran in the last day" },
        { id: "drain", kind: "read", test: GATE_B_TESTS.drain, what: "A drained restart: 25 players given notice, the server started again, everyone back (the plan's 6C-3)" },
        { id: "offsite", kind: "read", what: "Off-site backups are being sent (6C-6)" },
        { id: "restore", kind: "read", what: "The backups have been proved to restore in the last 8 days (6C-7)" },
        { id: "trades", kind: "read", test: GATE_B_TESTS.trades, what: "Trading while the server's killed: nothing had twice, nothing lost (6D-4's soak)" },
        { id: "soak-steps", kind: "read", what: `A replicated-world soak of ${GATE_B.soakPlayers} players (1.25 times a cap of ${GATE_B.cap}), starting fights: it passed, every minute's 99th-percentile step under ${GATE_B.stepMs} ms` },
        { id: "soak-bytes", kind: "read", what: `The same soak: ${GATE_B.meanBytes / KB} KB a second each player on the mean at the most, and ${GATE_B.mostBytes / KB} KB in any client's worst second` },
        { id: "soak-mac", kind: "read", what: `The same soak played for ${GATE_B.soakMinutes / 60} hours on the Mac` },
        { id: "storm", kind: "read", test: GATE_B_TESTS.storm, what: `A join storm of ${GATE_B.soakPlayers} into a replicated world, spread, put no step over ${GATE_B.stepMs} ms` },
        { id: "canary-hours", kind: "read", what: `${GATE_B.playerHours} player-hours on the canary at the least: people's time in this server's replicated worlds` },
        { id: "canary-resends", kind: "read", what: `On the canary, a view sent again no oftener than ${GATE_B.resends} time a player-hour` },
        { id: "public-built", kind: "build", held: "test/moderation.test.js", what: "Identity, moderation, reports, the filter and the legal minimum for public worlds are built (6B-1 to 6B-14)" },
        { id: "shared", kind: "build", held: "test/shared.test.js", what: "A public world must use the shared rules, which hold at 8 (the plan's Stage 2)" },
        { id: "ledger", kind: "build", held: "test/ledger.test.js", what: "The ledger keeps a trade whole (6D-3)" },
        { id: "duplication", kind: "build", held: "test/duplication.test.js", what: "The duplication suite passes (6D-4)" },
        { id: "hardening", kind: "build", held: "test/hardening.test.js", what: "The hardening, fuzz and view-leak tests pass (3-29)" },
        { id: "queue", kind: "build", held: "test/coming.test.js", what: "The far door's limit and the welcome queue are in (1-25, 1-26)" },
        { id: "soak-front", kind: "said", what: "That soak was played through the front players will come by", how: "Performance, with the server reached as they'll reach it; a run doesn't record which way its players came." },
        { id: "stage2", kind: "said", what: "Stage 2's gate passed on the Mac, and you've played a shared world of 8 and accept its rules (P1)", how: "npm run soak:server -- --scenario stage2, two hours (contribution.md)." },
        { id: "alerts", kind: "said", what: "Each alert has reached your phone once (6A-6)", how: "Overview, Alerts: a test alert reaches the phone; each of the 13 rules seen there once as it fires or is made to." },
        { id: "rehearsal", kind: "said", what: "Moderation and Nanny Mode rehearsed with a second device", how: "A report made, a mute, a ban and a rename; and a player under Nanny Mode held to the quick phrases (docs/MODERATION.md)." },
        { id: "legal", kind: "said", what: "The legal checklist is done: the assessments, the privacy notice and rules, the contact address; a lawyer's review if you take one (A1, A10)", how: "docs/MODERATION.md, and the plan's approvals." },
        { id: "p6", kind: "said", what: `Phone checkpoint P6: joined beside ${GATE_B.cap} spread players, the frame threshold kept, 30 KB a second at the most`, how: "A measured run on the phone in a world of that many (docs/GAME.md, Measuring a device)." },
    ].map(Object.freeze),
);

/** A gate's condition called `id` (`gate`: "a" or "b"), or null. */
export const conditionOf = (gate, id) => ({ a: GATE_A_CONDITIONS, b: GATE_B_CONDITIONS })[gate]?.find((one) => one.id === id) ?? null;

// The latest performance run that's the gate's soak: of GATE_B.soakPlayers or more, starting
// fights, and a run (not stopped, nor one that couldn't be played); or null
const soakOf = (runs) => runs.find((run) => run?.options?.players >= GATE_B.soakPlayers && run.options.fights === true && run.verdict !== "stopped" && run.verdict !== "error") ?? null;

/**
 * Gate (b), as this server can tell it.
 *
 * @param {object} told
 * @param {boolean} [told.gateA] - Whether gate (a) is met (gateA().ready).
 * @param {object} [told.nanny] - access/nanny.js nannyReady: { ready, missing }.
 * @param {string} [told.contact] - The server's `contact` setting.
 * @param {object} [told.internet] - How it's reached: { on, direct, tunneled } (manage.js internet).
 * @param {object} [told.retention] - retention.js state(): { fresh }.
 * @param {object} [told.offsite] - offsite.js state(): { set, last: { at }, failed }.
 * @param {object} [told.restore] - restoredrills.js state(): { verified, last: { ok } }.
 * @param {object[]} [told.results] - The server's tests' results, the newest first.
 * @param {object[]} [told.runs] - The performance tests' runs, the newest first (storage/performance.js).
 * @param {object} [told.canary] - The canary's count (storage/canary.js state()): { hours, again }.
 * @param {object} [told.said] - What the keeper's said is done: { id: { by, when } }.
 * @param {number} [told.now] - The time (ms).
 */
export function gateB({ gateA: first = false, nanny = null, contact = "", internet = null, retention = null, offsite = null, restore = null, results = [], runs = [], canary = null, said = {}, now = Date.now() } = {}) {
    const soak = soakOf(runs);
    const hours = Number.isFinite(canary?.hours) ? canary.hours : 0;
    const again = Number.isFinite(canary?.again) ? canary.again : 0;
    const counted = `${hours.toFixed(1)} player-hours counted${canary?.since ? ` since ${String(canary.since).slice(0, 10)}` : ""}`;
    const none = { met: false, why: `Not played here yet: Performance, ${GATE_B.soakPlayers} players or more, starting fights.` };
    const passed = (result, where) => (!result ? { met: false, why: `Not run here yet: Server tests, ${where}.` } : { met: result.verdict === "pass", why: `Its latest run (${hadOf(result)}) ${result.verdict === "pass" ? "passed" : `ended ${result.verdict ?? "unknown"}`}.` });
    const READS = {
        "gate-a": () => ({ met: first === true, why: first === true ? "Every condition of it is met." : "Not yet: The first replicated world, above." }),
        nanny: () => (!nanny ? { met: false, why: "Not looked at." } : { met: nanny.ready === true, why: nanny.ready === true ? "On, its country source fresh and its list reviewed." : (nanny.missing ?? []).join(" ") || "Not ready." }),
        contact: () => ({ met: Boolean(String(contact ?? "").trim()), why: String(contact ?? "").trim() ? "Set." : "Its Contact setting is empty." }),
        front() {
            if (!internet?.on) {
                return { met: false, why: "The internet isn't let in at all yet (Settings)." };
            }

            return internet.tunneled && !internet.direct ? { met: true, why: "Through its tunnel alone." } : { met: false, why: internet.direct ? "It answers on a port of its own, opened to the internet." : "No tunnel's up in front of it." };
        },
        retention: () => ({ met: retention?.fresh === true, why: retention?.fresh === true ? "It has." : "It hasn't (it runs soon after the server starts, and every six hours)." }),
        drain: () => passed(latestOf(results, GATE_B_TESTS.drain), "Drain and restart drill"),
        trades: () => passed(latestOf(results, GATE_B_TESTS.trades), "Trading while the server's killed"),
        storm: () => passed(latestOf(results, GATE_B_TESTS.storm), "Join storm into a replicated world"),
        "canary-hours": () => ({ met: hours >= GATE_B.playerHours, why: `${counted}.` }),
        // (Held to its rate only once there are hours enough for one to mean anything)
        "canary-resends": () => ({ met: hours >= GATE_B.playerHours && again <= GATE_B.resends * hours, why: hours > 0 ? `${again} sent again in ${counted}: ${(again / hours).toFixed(2)} a player-hour${hours >= GATE_B.playerHours ? "" : `; judged at ${GATE_B.playerHours} player-hours`}.` : "No one's played in a replicated world here yet." }),
        offsite() {
            if (!offsite?.set) {
                return { met: false, why: "No bucket's set for them (Overview, Off-site backups)." };
            }

            if (offsite.failed || !offsite.last?.at) {
                return { met: false, why: offsite.failed ? `The last try failed: ${String(offsite.failed.why ?? "").slice(0, 200)}` : "None has been sent yet." };
            }

            const fresh = now - Date.parse(offsite.last.at) <= GATE_B.offsiteFresh;

            return { met: fresh, why: `The last was sent ${offsite.last.at.slice(0, 16).replace("T", " ")}${fresh ? "." : ": more than six hours ago."}` };
        },
        restore() {
            if (!restore?.verified) {
                return { met: false, why: "The backups have never been proved to restore (Server tests, Restore drill)." };
            }

            const fresh = restore.last?.ok === true && now - Date.parse(restore.verified) <= GATE_B.restoreFresh;

            return { met: fresh, why: restore.last?.ok === true ? `Last proved ${restore.verified.slice(0, 10)}${fresh ? "." : ": more than 8 days ago."}` : "The last drill failed." };
        },
        "soak-steps"() {
            if (!soak) {
                return none;
            }

            const minutes = Array.isArray(soak.statistics?.minutes) ? soak.statistics.minutes.filter((minute) => Number.isFinite(minute?.p99)) : [];
            const worst = Math.max(0, ...minutes.map((minute) => minute.p99));

            return { met: soak.verdict === "pass" && minutes.length > 0 && worst < GATE_B.stepMs, why: `${soak.options.players} players, ${soak.options.minutes} minutes (${hadOf(soak)}): ${soak.verdict === "pass" ? "passed" : `ended ${soak.verdict}`}, its worst minute's 99th percentile ${minutes.length ? `${worst} ms` : "unknown"}.` };
        },
        "soak-bytes"() {
            if (!soak) {
                return none;
            }

            const [mean, worst] = [soak.statistics?.viewers?.bytesASecond, soak.statistics?.viewers?.worstSecond];

            if (!Number.isFinite(mean)) {
                return { met: false, why: `Its latest (${hadOf(soak)}) didn't say what its players were sent.` };
            }

            // (A run from before a client's worst second was measured: played again, it is)
            if (!Number.isFinite(worst)) {
                return { met: false, why: `${(mean / KB).toFixed(1)} KB a second each on the mean (${hadOf(soak)}), from before a client's worst second was measured: play it again.` };
            }

            return { met: mean <= GATE_B.meanBytes && worst <= GATE_B.mostBytes, why: `${(mean / KB).toFixed(1)} KB a second each on the mean, ${(worst / KB).toFixed(1)} KB in anyone's worst second (${hadOf(soak)}).` };
        },
        "soak-mac"() {
            if (!soak) {
                return none;
            }

            const long = soak.options.minutes >= GATE_B.soakMinutes;

            return { met: long && onMac(soak), why: `${soak.options.minutes} minutes${onMac(soak) ? " on a Mac" : ", and not on a Mac"} (${hadOf(soak)}).` };
        },
    };

    return judged(GATE_B_CONDITIONS, said, (condition) => READS[condition.id]());
}
