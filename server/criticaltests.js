// Capture Critical Testing Data (the admin page's Server tests; docs/SERVER.md *Capture Critical
// Testing Data*): the runs development is waiting on from a real server's computer, listed here
// in the repository, and played one after another by one button, "Run Critical Tests". Whoever
// keeps the server needn't know which test or which options are wanted this week: the list says,
// the button plays them all, and "Copy the critical data" gives it all back as one text.
//
// THE LIST IS DEVELOPMENT'S TO KEEP (contribution.md, section 2, *Capture Critical Testing
// Data*; CLAUDE.md):
//   - When work needs a number from a real machine (the owner's Mac: a soak's bytes, a step's
//     cost, a gate's run), add an entry to CRITICAL_TESTS in the same pull request, saying what's
//     wanted and what waits on it. It's played the next time the button's pressed on a server
//     running that build.
//   - When the data's come back and been read (recorded in the plan or the docs, acted on), take
//     its entry out in the next pull request, so the button plays only what's still outstanding.
//   - An empty list is right when nothing's waiting.
//
// An entry plays one of the server's own tests (`test`: servertests.js SERVER_TESTS's id) or the
// performance page's soak as asked for (`performance`: performance.js performanceOptions'). Both
// are played by their own runners, so each result is kept where it ever was (Server tests'
// Results, Performance's runs) and read by the gates as any other.
import { performanceOptions, performanceText, performanceTitle } from "./performance.js";
import { serverTest } from "./servertests.js";

/**
 * The runs waited on, in the order they're played (the short ones first): each its `id` (its
 * own, for the page and the record), what it plays (`test` or `performance`), the data `wanted`
 * of it, `why` (what waits on it), and `since` (the day it was added, ISO).
 */
export const CRITICAL_TESTS = Object.freeze(
    [
        {
            id: "views-flat-out",
            test: "view-budget",
            wanted: "What the view feed costs a step with the processor kept busy (Views, a step, flat out), on the Mac.",
            why: "The Mac's soak said dark views cost 0.77 ms a step, 0.5 the line of gate (a). The flat-out measure says whether that's the feed's real cost or a soak's idle processor being slow to wake: which decides whether there's work to do or only which measure the gate reads (the plan's change 173).",
            since: "2026-12-23",
        },
        {
            id: "gate-baseline",
            test: "load-gate",
            wanted: "Stage 1's gate on the Mac, its six runs and verdict. The first run that misses no line is kept as the Mac's baseline.",
            why: "Gate (a)'s first condition. No report from the Mac from before the scaling work exists, so by the owner's ruling the first gate run there is the baseline (the plan's change 175).",
            since: "2026-12-23",
        },
        {
            id: "worst-second-paced",
            performance: { players: 25, minutes: 120, fights: true, feedPace: "second" },
            wanted: "A client's worst second over two hours with the summary and arrivals paced by the second, and the soak's own line saying when that second fell and what was in it.",
            why: "Gate (b) holds a client's worst second to 30 KB. Unpaced the Mac's was 63.8 KB; paced, the container's is 22 KB. The Mac's figure decides whether the pace ships on (the plan's change 174). It also says whether the server's memory still grows in the second hour.",
            since: "2026-12-23",
        },
    ].map((entry) => Object.freeze({ ...entry, ...(entry.performance ? { performance: Object.freeze({ ...entry.performance }) } : {}) })),
);

/** How a capture's entry ended: as its test or run did, or it was never begun (stopped before it, or it couldn't be). */
export const CRITICAL_VERDICTS = Object.freeze(["pass", "noted", "fail", "stopped", "error", "not-run"]);

/**
 * An entry as the page lists it and the runner plays it: { id, kind ("test" or "performance"),
 * test (a test's id) or options (a run's, made sure of), title, minutes (about how long),
 * wanted, why, since }. Throws if it plays nothing there is.
 */
export function criticalEntry(entry) {
    const { id, wanted, why, since } = entry;

    if (typeof entry.test === "string") {
        const test = serverTest(entry.test);

        if (!test) {
            throw new Error(`${id}: ${entry.test} isn't one of the server's tests.`);
        }

        return { id, kind: "test", test: test.id, title: test.label, minutes: test.minutes, wanted, why, since };
    }

    const options = performanceOptions(entry.performance);

    return { id, kind: "performance", options, title: performanceTitle(options), minutes: options.minutes + 1, wanted, why, since };
}

/** Plays the list: each entry by its own runner, one after another, and what became of each kept. */
export class CriticalRunner {
    /**
     * @param {object} options
     * @param {import("./servertests.js").ServerTestRunner} options.serverTests - Plays an entry that's a server test.
     * @param {import("./performance.js").PerformanceRunner} options.performance - Plays one that's a performance run.
     * @param {{ write: Function }} [options.store] - Where the last capture's kept (storage/critical.js).
     * @param {object[]} [options.entries] - The list (CRITICAL_TESTS).
     * @param {() => number} [options.now]
     */
    constructor({ serverTests, performance, store = null, entries = CRITICAL_TESTS, now = Date.now }) {
        Object.assign(this, { serverTests, performance, store, now });
        this.entries = entries.map(criticalEntry);

        /** The capture going: { started, by, at (which entry, from 0), done (what became of those played), stopped }, or null. */
        this.state = null;
        this.done = Promise.resolve();
    }

    /** The list, about how long it all takes, and the capture going now: { entries, minutes, going, now: { started, by, at, of, entry (its id), title, done, stopping } }. */
    status() {
        const state = this.state;

        return {
            entries: this.entries,
            minutes: this.entries.reduce((sum, entry) => sum + entry.minutes, 0),
            going: Boolean(state),
            now: state && { started: new Date(state.started).toISOString(), by: state.by, at: state.at + 1, of: this.entries.length, entry: this.entries[state.at]?.id ?? null, title: this.entries[state.at]?.title ?? "", done: [...state.done], stopping: state.stopped },
        };
    }

    /**
     * The whole list begun: returns status() at once; `done` settles when every entry's been
     * played (or it was stopped) and the capture's kept. Throws if there's nothing listed, or a
     * capture, a server test or a performance run is going.
     */
    start({ by = null } = {}) {
        if (!this.entries.length) {
            throw new Error("Nothing's outstanding: development is waiting on no run from here.");
        }

        if (this.state) {
            throw new Error("The critical tests are going already.");
        }

        if (this.serverTests.state || this.performance.state) {
            throw new Error("A test is going: one at a time.");
        }

        const state = { started: this.now(), by, at: 0, done: [], stopped: false };

        this.state = state;
        this.done = this.#run(state)
            .catch(() => {})
            .then(() => {
                this.state = null;
            });

        return this.status();
    }

    /** Stop the capture: the entry going is stopped (what it had measured kept as its runner keeps it), and none after it begun. */
    stop() {
        if (this.state) {
            this.state.stopped = true;
            this.serverTests.stop();
            this.performance.stop();
        }

        return this.status();
    }

    async #run(state) {
        for (const [at, entry] of this.entries.entries()) {
            const { id, kind, title } = entry;

            if (state.stopped) {
                state.done.push({ id, kind, title, verdict: "not-run" });
                continue;
            }

            state.at = at;

            const began = this.now();
            const runner = kind === "test" ? this.serverTests : this.performance;

            try {
                if (kind === "test") {
                    runner.start([entry.test], { by: state.by });
                } else {
                    runner.start(entry.options, { by: state.by });
                }

                await runner.done;

                // (Its result: the runner's last, if it's this entry's own and from this playing)
                const last = runner.last;
                const own = last && Date.parse(last.started) >= began && (kind === "performance" || last.test === entry.test);

                state.done.push(own ? { id, kind, title, verdict: last.verdict, result: last.id } : { id, kind, title, verdict: "error", error: "It ended without a result." });
            } catch (error) {
                state.done.push({ id, kind, title, verdict: "error", error: error.message });
            }
        }

        const capture = { started: new Date(state.started).toISOString(), ended: new Date(this.now()).toISOString(), by: state.by, stopped: state.stopped, entries: state.done };

        await this.store?.write(capture);
    }
}

const VERDICT_WORDS = Object.freeze({ pass: "passed", noted: "noted (not judged)", fail: "FAILED", stopped: "stopped before it ended", error: "couldn't be played", "not-run": "not run" });

/**
 * The last capture as one text to paste to whoever's waiting on it: each entry with what was
 * wanted and why, how it ended, and its result whole (a server test's text, a performance run's).
 * Nothing in it is a key or a secret: it's what the page's own tabs show.
 *
 * @param {object} told
 * @param {object|null} told.capture - The last capture (CriticalRunner's), or null.
 * @param {object[]} [told.entries] - The list as it stands now (criticalEntry's).
 * @param {(id: string) => object|null} [told.result] - A server test's result whole, by its id.
 * @param {(id: string) => object|null} [told.run] - A performance run whole, by its id.
 * @param {string} [told.version] - The server's version.
 * @param {Date} [told.now]
 */
export function criticalText({ capture, entries = [], result = () => null, run = () => null, version = "?", now = new Date() }) {
    const head = ["Pellagos critical testing data (server/criticaltests.js; docs/SERVER.md, Capture Critical Testing Data)", `Made: ${now.toISOString()}; server ${version}`, ""];

    if (!capture) {
        return [...head, "No capture's been run here yet.", "", `Outstanding: ${entries.length ? entries.map(({ id, title }) => `${id} (${title})`).join("; ") : "nothing"}`].join("\n");
    }

    return [
        ...head,
        `Captured: ${capture.started} to ${capture.ended}${capture.by ? `, asked by ${capture.by}` : ""}${capture.stopped ? " (stopped by hand before its end)" : ""}`,
        `In short: ${capture.entries.map((one) => `${one.id} ${VERDICT_WORDS[one.verdict] ?? one.verdict}`).join("; ")}`,
        ...capture.entries.flatMap((one) => {
            const listed = entries.find((entry) => entry.id === one.id);
            const whole = one.result ? (one.kind === "test" ? result(one.result)?.text : run(one.result) && performanceText(run(one.result))) : null;

            return [
                "",
                `######## ${one.id}: ${one.title}`,
                `Ended: ${VERDICT_WORDS[one.verdict] ?? one.verdict}${one.error ? ` (${one.error})` : ""}`,
                ...(listed ? [`Wanted: ${listed.wanted}`, `Why: ${listed.why}`] : ["(No longer on the list: its data's been read.)"]),
                "",
                whole ?? (one.result ? "(Its result isn't kept any more.)" : "(No result.)"),
            ];
        }),
        "",
    ].join("\n");
}
