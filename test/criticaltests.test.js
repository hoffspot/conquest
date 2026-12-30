// Capture Critical Testing Data's list and its runner (server/criticaltests.js): the runs
// development is waiting on from a real server's computer, played by one button on the admin
// page. The page's own test is e2e/admin.spec.js; the API's, test/admin.test.js.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { CRITICAL_TESTS, CRITICAL_VERDICTS, criticalEntry, CriticalRunner, criticalText } from "../server/criticaltests.js";
import { performanceOptions, PERFORMANCE_VERDICTS } from "../server/performance.js";
import { SERVER_VERDICTS, serverTest } from "../server/servertests.js";
import { CRITICAL_FILE, CriticalCaptures } from "../server/storage/critical.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// A runner as servertests.js's and performance.js's are, played here: begun, it's going till
// `finish` is called with how it ended (or `stop`ped), and leaves its result as `last`
function pretend(kind, { now }) {
    const runner = {
        state: null,
        last: null,
        done: Promise.resolve(),
        begun: [],
        start(what) {
            if (runner.state) {
                throw new Error("One's going already.");
            }

            const started = now();

            runner.begun.push(what);
            runner.state = { stopped: false };
            runner.done = new Promise((resolve) => {
                runner.finish = (verdict = "pass", { result = true } = {}) => {
                    if (result) {
                        runner.last = { id: `${started}-${kind}`, started: new Date(started).toISOString(), verdict: runner.state.stopped ? "stopped" : verdict, ...(kind === "test" ? { test: what[0] } : { options: what }) };
                    }

                    runner.state = null;
                    resolve();
                };
            });
        },
        stop() {
            if (runner.state) {
                runner.state.stopped = true;
                runner.finish();
            }
        },
    };

    return runner;
}

const LIST = Object.freeze([
    { id: "a-test", test: "step-budget", wanted: "Its steps.", why: "A gate reads them.", since: "2026-12-23" },
    { id: "a-soak", performance: { players: 25, minutes: 30, fights: true }, wanted: "Its bytes.", why: "Another gate.", since: "2026-12-23" },
    { id: "another", test: "view-budget", wanted: "The feed's cost.", why: "A third.", since: "2026-12-23" },
]);

function made(entries = LIST) {
    let clock = Date.parse("2026-12-24T03:00:00Z");
    const now = () => (clock += 1000);
    const serverTests = pretend("test", { now });
    const performance = pretend("performance", { now });
    const kept = [];
    const critical = new CriticalRunner({ serverTests, performance, entries, now, store: { write: async (capture) => kept.push(capture) } });

    return { critical, serverTests, performance, kept };
}

// Till the runner that's to be going is
const going = async (runner) => {
    for (let k = 0; k < 50 && !runner.state; k++) {
        await new Promise((resolve) => setImmediate(resolve));
    }

    assert.ok(runner.state, "it began");
};

describe("the runs development's waiting on (server/criticaltests.js CRITICAL_TESTS)", () => {
    it("names each once, with a server test or a performance run there is, what's wanted of it, why, and since when", () => {
        assert.equal(new Set(CRITICAL_TESTS.map(({ id }) => id)).size, CRITICAL_TESTS.length);

        for (const entry of CRITICAL_TESTS) {
            assert.match(entry.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, entry.id);
            assert.ok(entry.wanted.length >= 20 && entry.why.length >= 20, `${entry.id} says what's wanted and why`);
            assert.match(entry.since, /^\d{4}-\d{2}-\d{2}$/);
            assert.ok(!Number.isNaN(Date.parse(entry.since)) && Date.parse(entry.since) <= Date.now(), `${entry.id} was added on a day there's been`);
            // (One or the other, never both: a test by its id, a run by options the performance page would take as they are)
            assert.equal(typeof entry.test === "string", entry.performance === undefined, entry.id);

            const made = criticalEntry(entry);

            if (entry.test) {
                assert.deepEqual([made.kind, made.test, made.title, made.minutes], ["test", entry.test, serverTest(entry.test).label, serverTest(entry.test).minutes]);
            } else {
                assert.deepEqual(made.options, { ...performanceOptions({}), ...entry.performance }, `${entry.id}'s options are ones the performance page takes, as written`);
                assert.equal(made.minutes, entry.performance.minutes + 1);
            }

            assert.ok(Object.isFrozen(entry));
        }

        assert.throws(() => criticalEntry({ id: "x", test: "no-such-test" }), /x: no-such-test isn't one of the server's tests/);
        assert.throws(() => criticalEntry({ id: "x", performance: { players: 5000 } }), /not a whole number/);
        // (Every way a test or a run can end is one a capture's entry can)
        assert.ok([...SERVER_VERDICTS, ...PERFORMANCE_VERDICTS].every((verdict) => CRITICAL_VERDICTS.includes(verdict)));
    });

    it("is development's to keep, and says so where development reads: CLAUDE.md and contribution.md", async () => {
        for (const file of ["CLAUDE.md", "contribution.md"]) {
            const text = await readFile(path.join(ROOT, file), "utf8");

            assert.match(text, /Capture Critical Testing Data/, file);
            assert.match(text, /server\/criticaltests\.js/, file);
            assert.match(text, /Run Critical Tests/, file);
        }
    });
});

describe("the critical tests' runner (server/criticaltests.js CriticalRunner)", () => {
    it("plays the list one after another, each by its own runner, and keeps what became of each", async () => {
        const { critical, serverTests, performance, kept } = made();
        const first = critical.start({ by: "the keeper" });

        assert.deepEqual([first.going, first.minutes, first.now.at, first.now.of, first.now.entry, first.now.by], [true, serverTest("step-budget").minutes + 31 + serverTest("view-budget").minutes, 1, 3, "a-test", "the keeper"]);
        assert.deepEqual(first.entries.map(({ id, kind, title }) => [id, kind, title]), [["a-test", "test", "The step budget"], ["a-soak", "performance", "25 players from views alone for 30 minutes, starting fights, their views made on a thread of their own, the summary and arrivals paced by the second"], ["another", "test", "The view feed, flat out"]]);
        assert.throws(() => critical.start(), /going already/);

        await going(serverTests);
        assert.deepEqual(serverTests.begun, [["step-budget"]]);
        serverTests.finish("pass");
        await going(performance);
        assert.deepEqual([critical.status().now.at, critical.status().now.entry, critical.status().now.done.length], [2, "a-soak", 1]);
        assert.deepEqual(performance.begun, [performanceOptions({ players: 25, minutes: 30, fights: true })]);
        performance.finish("fail");
        await going(serverTests);
        serverTests.finish("noted");
        await critical.done;

        assert.equal(critical.status().going, false);
        assert.equal(kept.length, 1);
        assert.deepEqual(kept[0].entries.map(({ id, kind, verdict }) => [id, kind, verdict]), [["a-test", "test", "pass"], ["a-soak", "performance", "fail"], ["another", "test", "noted"]]);
        assert.ok(kept[0].entries.every((one) => typeof one.result === "string" && typeof one.title === "string"));
        assert.deepEqual([kept[0].by, kept[0].stopped, kept[0].started < kept[0].ended], ["the keeper", false, true]);
    });

    it("stopped, ends the one going and begins none after; one that leaves no result, or can't begin, is said so and the rest still played", async () => {
        const stopped = made();

        stopped.critical.start();
        await going(stopped.serverTests);
        assert.equal(stopped.critical.stop().now.stopping, true);
        await stopped.critical.done;
        assert.deepEqual(stopped.kept[0].entries.map(({ verdict }) => verdict), ["stopped", "not-run", "not-run"]);
        assert.equal(stopped.kept[0].stopped, true);
        assert.deepEqual(stopped.performance.begun, []);

        const broken = made();

        // (The soak can't begin: its runner throws)
        broken.performance.start = () => {
            throw new Error("No room for it.");
        };
        broken.critical.start();
        await going(broken.serverTests);
        broken.serverTests.finish("pass", { result: false });
        await going(broken.serverTests);
        broken.serverTests.finish("pass");
        await broken.critical.done;
        assert.deepEqual(broken.kept[0].entries.map(({ verdict, error }) => [verdict, error]), [["error", "It ended without a result."], ["error", "No room for it."], ["pass", undefined]]);
    });

    it("begins nothing with nothing listed, nor beside a test that's going", () => {
        assert.throws(() => made([]).critical.start(), /Nothing's outstanding/);
        assert.deepEqual([made([]).critical.status().entries, made([]).critical.status().minutes], [[], 0]);

        const { critical, performance } = made();

        performance.start({});
        assert.throws(() => critical.start(), /A test is going/);
    });
});

describe("the critical data as one text (server/criticaltests.js criticalText) and where the last capture's kept (server/storage/critical.js)", () => {
    it("says each entry, what was wanted and why, how it ended, and its result whole", () => {
        const entries = LIST.map(criticalEntry);
        const capture = {
            started: "2026-12-24T03:00:00.000Z",
            ended: "2026-12-24T05:30:00.000Z",
            by: "the keeper",
            stopped: false,
            entries: [
                { id: "a-test", kind: "test", title: "The step budget", verdict: "pass", result: "r1" },
                { id: "gone", kind: "test", title: "One since read", verdict: "fail", result: "r2" },
                { id: "another", kind: "test", title: "The view feed, flat out", verdict: "not-run" },
            ],
        };
        const text = criticalText({ capture, entries, result: (id) => (id === "r1" ? { text: "THE STEP BUDGET'S RESULT" } : null), version: "1.2.3", now: new Date("2026-12-24T06:00:00Z") });

        assert.match(text, /^Pellagos critical testing data .*\nMade: 2026-12-24T06:00:00\.000Z; server 1\.2\.3\n/);
        assert.match(text, /Captured: 2026-12-24T03:00:00\.000Z to 2026-12-24T05:30:00\.000Z, asked by the keeper\n/);
        assert.match(text, /In short: a-test passed; gone FAILED; another not run\n/);
        assert.match(text, /######## a-test: The step budget\nEnded: passed\nWanted: Its steps\.\nWhy: A gate reads them\.\n\nTHE STEP BUDGET'S RESULT/);
        assert.match(text, /######## gone: One since read\nEnded: FAILED\n\(No longer on the list: its data's been read\.\)\n\n\(Its result isn't kept any more\.\)/);
        assert.match(text, /######## another: .*\nEnded: not run\n(.*\n){3}\(No result\.\)/);
        assert.match(criticalText({ capture: null, entries }), /No capture's been run here yet\.\n\nOutstanding: a-test \(The step budget\); a-soak .*; another /);
        assert.match(criticalText({ capture: null }), /Outstanding: nothing$/);
    });

    it("keeps the last capture across a restart, and nothing of a file that isn't one", async () => {
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-critical-"));

        try {
            const file = path.join(folder, CRITICAL_FILE);

            assert.equal(CRITICAL_FILE, "critical-tests.json");
            assert.equal(await new CriticalCaptures(file).read(), null);
            await new CriticalCaptures(file).write({ started: "2026-12-24T03:00:00.000Z", entries: [{ id: "a-test", verdict: "pass" }] });
            assert.deepEqual((await new CriticalCaptures(file).read()).entries, [{ id: "a-test", verdict: "pass" }]);
            await new CriticalCaptures(file).write({ nothing: true });
            assert.equal(await new CriticalCaptures(file).read(), null);
        } finally {
            await rm(folder, { recursive: true, force: true });
        }
    });
});
