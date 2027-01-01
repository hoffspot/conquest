// The server's own tests (server/servertests.js; docs/SERVER.md *Server tests*): the suites its
// admin page runs on the server's computer, each in a process of its own, one after another,
// their results kept (server/storage/servertests.js) with what each measured, who was in
// meanwhile, and their text to copy out.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { GATE_BASELINE_FILE, numbersOf, SERVER_PACK, SERVER_TEST_SCRIPTS, SERVER_TESTING, SERVER_TESTS, SERVER_VERDICTS, serverTest, ServerTestRunner, summaryOf } from "../server/servertests.js";
import { SERVER_RESULTS, ServerTestResults } from "../server/storage/servertests.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const made = [];

after(async () => {
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

async function scratch() {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-servertests-"));

    made.push(folder);

    return folder;
}

// A runner whose runs are played here: each writes `reports[script]` where it's asked to (--out),
// says `said`, and ends as `codes[script]` (0 unless given); `played` keeps what was asked for
function runner({ reports = {}, codes = {}, look, hold = null, kept = null } = {}) {
    const played = [];
    const results = [];
    const tests = new ServerTestRunner({
        look,
        ...(kept ? { kept } : {}),
        store: { add: async (result) => results.push(result) },
        sample: 5,
        play: async (script, args, onChild) => {
            const name = path.basename(script);
            let killed = false;

            onChild({ kill: () => (killed = true) });
            played.push([name, ...args.slice(0, -2).map(String)]);
            assert.equal(args.at(-2), "--out");

            if (hold) {
                await hold(name);
            }

            if (reports[name]) {
                await writeFile(args.at(-1), JSON.stringify(reports[name]));
            }

            return { out: `${name} played\n`, said: codes[name] ? "it went wrong" : "", code: killed ? 1 : (codes[name] ?? 0), killed };
        },
    });

    return { tests, played, kept: results };
}

describe("the server's tests, as they're listed (server/servertests.js SERVER_TESTS)", () => {
    it("names each once, in a group, with what it's for, how long it takes and runs whose scripts are there and go in a release", () => {
        assert.equal(new Set(SERVER_TESTS.map(({ id }) => id)).size, SERVER_TESTS.length);
        assert.deepEqual([...new Set(SERVER_TESTS.map(({ group }) => group))], ["Load", "Step", "Soak", "Restart", "Link"]);

        for (const test of SERVER_TESTS) {
            assert.match(test.id, /^[a-z0-9-]{1,30}$/);
            assert.ok(test.label && test.about.endsWith(".") && test.minutes >= 1 && typeof test.judged === "boolean", test.id);
            assert.ok(test.runs.length >= 1);

            for (const run of test.runs) {
                assert.ok(SERVER_TEST_SCRIPTS.includes(run.script), `${run.script} goes in a release`);
                assert.ok(existsSync(path.join(ROOT, "scripts", run.script)), run.script);
                assert.ok(["load", "gate", "step", "viewbudget", "soak", "view", "drill", "trade", "net"].includes(run.kind));
                assert.ok(!run.args.includes("--out"), "the runner says where its report's written");
            }
        }

        // (Every script a release carries is there; and each takes --out, the runner's way to its report)
        // (And a merge that changes one alone publishes a release with it: the Mac app's workflow
        // runs on main for each. One changed with nothing else of the app's once left the Mac's
        // server without it)
        const published = readFileSync(path.join(ROOT, ".github/workflows/mac.yml"), "utf8").split("  pull_request:")[0];

        for (const script of SERVER_TEST_SCRIPTS) {
            assert.ok(existsSync(path.join(ROOT, "scripts", script)), script);
            assert.ok(published.includes(`\n      - scripts/${script}\n`), `a change to ${script} publishes a release`);
        }

        assert.equal(serverTest("drain-drill").group, "Restart");
        assert.equal(serverTest("nothing"), null);
        assert.deepEqual(SERVER_VERDICTS, ["pass", "noted", "stopped", "fail", "error"]);
    });

    it("takes --out in every script it plays", async () => {
        for (const script of new Set(SERVER_TESTS.flatMap(({ runs }) => runs.map((run) => run.script)))) {
            assert.match(await readFile(path.join(ROOT, "scripts", script), "utf8"), /\bout: \{ type: "string"/, script);
        }
    });

    it("runs the pack in series: the load's table and gate, the step budget, the short soaks and the drill, never the long soaks", () => {
        assert.deepEqual(SERVER_PACK, ["step-budget", "load-table", "load-gate", "soak-10", "soak-thin", "soak-view", "drain-drill"]);
        assert.ok(SERVER_PACK.every((id) => serverTest(id)));
        assert.ok(!SERVER_PACK.includes("soak-120") && !SERVER_PACK.includes("soak-30"));
    });
});

describe("a run's numbers (server/servertests.js numbersOf)", () => {
    it("reads each kind of report into lines of words, and nothing from what isn't one", () => {
        assert.deepEqual(numbersOf("load", { run: { players: 25 }, steps: { wall: { mean: 4.256, p99: 12.34, worst: 40 }, late: 2, pace: 0.9991 }, bytes: { perPeer: { mean: 2048.4 } }, memory: { heapMost: 299.6 } }), [
            ["Players", "25"],
            ["Step, mean", "4.26 ms"],
            ["Step, 99th percentile", "12.3 ms"],
            ["Step, worst", "40.0 ms"],
            ["Late steps", "2"],
            ["Pace kept", "99.9%"],
            ["Sent to each player", "2048 bytes a second"],
            ["Heap at the most", "300 MB"],
        ]);
        assert.deepEqual(numbersOf("gate", { gate: true, met: true, failed: false, rows: [1, 2, 3] }), [["The gate", "met"], ["Lines judged", "3"]]);
        assert.equal(numbersOf("gate", { gate: true, met: false, failed: true })[0][1], "not met");
        // (What the regression was held to: this computer's first gate run, kept: scripts/load.js --baseline-kept)
        assert.deepEqual(numbersOf("gate", { gate: true, met: true, failed: false, rows: [1], baselineFirst: true }).at(-1), ["The baseline", "this run, kept as this computer's first"]);
        assert.deepEqual(numbersOf("gate", { gate: true, met: true, failed: false, rows: [1], baselineKept: "2026-12-24T03:00:00.000Z" }).at(-1), ["The baseline", "this computer's first gate run, of 2026-12-24"]);
        assert.deepEqual(
            numbersOf("net", {
                runs: [
                    { scenario: "first", failures: [], players: [{ loads: [6300], firsts: [40], stillest: 210, back: 0 }] },
                    { scenario: "cut", failures: ["Ada: x"], players: [{ loads: [5100, 700], firsts: [20, 90], stillest: 90, back: 6400 }] },
                ],
                failures: ["lockstep, cut: Ada: x"],
            }),
            [
                ["Passed", "1 of 2"],
                ["Coming in, the longest", "6.3 s"],
                ["Welcome to first frame, the longest", "0.1 s"],
                ["Stood still on a good link, the longest", "0.2 s"],
                ["Back after a bad one, the longest", "6.4 s"],
                ["Failed", "lockstep, cut: Ada: x"],
            ],
        );
        assert.deepEqual(numbersOf("step", { steps: { count: 1200, mean: 3.1, p99: 9, worst: 22 }, cpu: { worst: 18 }, over: [], heap: 210 }).map(([, much]) => much), ["1200", "3.10 ms", "9.0 ms", "22.0 ms", "18.0 ms", "0", "210 MB"]);
        assert.deepEqual(numbersOf("soak", { minutes: 10, options: { players: 4, thin: 25 }, judged: { worstP99: 20.5, pace: 1, latest: 500 * 2 ** 20, settled: 0, growth: 0 }, failures: [] }), [
            ["Players", "29"],
            ["Minutes", "10"],
            ["Steps' worst minute, 99th percentile", "20.5 ms"],
            ["Pace kept", "100.0%"],
            ["World's memory at the end", "500 MB"],
            ["Memory's growth after the first hour", "not judged (under an hour)"],
            ["Failures", "0"],
        ]);
        assert.ok(numbersOf("view", { minutes: 10, options: { players: 8 }, judged: {}, views: { ms: 0.42, bytesASecond: 3100.2 }, failures: ["one"] }).some(([what, much]) => what === "Views sent to each player" && much === "3100 bytes a second"));
        // (A join storm's, with the soak it's played in: scripts/view-soak.js --storm)
        assert.deepEqual(
            numbersOf("view", { minutes: 1, options: { players: 21, storm: true }, judged: {}, storm: { players: 20, back: 20, steps: 180, late: 0, waits: { mean: 240.4, p95: 900, longest: 1195.2 } }, failures: [] }).filter(([what]) => /storm|came in|hello/i.test(what)),
            [
                ["Join storm", "20 of 20 back in"],
                ["Steps over 50 ms as they came in", "0 of 180"],
                ["From hello to a first frame", "240.4 ms on the mean, 1195.2 ms at the longest"],
            ],
        );
        assert.deepEqual(serverTest("storm-view").runs.map(({ args }) => args), [["--minutes", 1, "--players", 21, "--storm"], ["--minutes", 1, "--players", 21, "--storm", "--strangers"]]);
        assert.ok(!SERVER_PACK.includes("storm-view"));
        assert.deepEqual(numbersOf("drill", { back: 25, options: { players: 25 }, times: { p50: 5400, p95: 7100, worst: 7300 }, restart: 120, failures: [] }), [
            ["Players back", "25 of 25"],
            ["Out of the world, median", "5.4 s"],
            ["Out of the world, 95th percentile", "7.1 s"],
            ["Out of the world, longest", "7.3 s"],
            ["The server down", "0.1 s"],
            ["Failures", "0"],
        ]);

        for (const kind of ["load", "gate", "step", "soak", "view", "drill", "other"]) {
            assert.deepEqual(numbersOf(kind, null), []);
            assert.ok(numbersOf(kind, { steps: "x", judged: 4, times: [] }).every(([what, much]) => typeof what === "string" && typeof much === "string"));
        }
    });
});

describe("the server's tests, run (server/servertests.js ServerTestRunner)", () => {
    it("plays a test's runs one after another in processes of their own, and keeps its result: verdict, numbers, who was in, and its text", async () => {
        let players = 0;
        const { tests, played, kept } = runner({
            reports: { "load.js": { run: { players: 8 }, steps: { wall: { mean: 2, p99: 5, worst: 9 }, late: 0, pace: 1 }, bytes: { perPeer: { mean: 900 } }, memory: { heapMost: 2 ** 27 } } },
            look: () => ({ players, worlds: players ? 1 : 0, p99: players ? 31.26 : 0, rss: 2 ** 28, load: 1.5 }),
            hold: async () => {
                players = 3;
                await new Promise((resolve) => setTimeout(resolve, 30));
            },
        });

        assert.equal(tests.status().going, false);
        assert.deepEqual(tests.status().tests.map(({ id }) => id), SERVER_TESTS.map(({ id }) => id));
        assert.equal(tests.status().pack.minutes, SERVER_PACK.reduce((sum, id) => sum + serverTest(id).minutes, 0));

        const begun = tests.start(["load-table"], { by: "the admin" });

        assert.equal(begun.going, true);
        assert.equal(begun.now.by, "the admin");
        assert.throws(() => tests.start(["load-quick"]), /going already/);
        await tests.done;
        assert.equal(tests.status().going, false);

        // (Its four runs, as the load's asked for them)
        assert.deepEqual(played.map(([name, , count]) => [name, count]), [["load.js", "8"], ["load.js", "25"], ["load.js", "50"], ["load.js", "100"]]);

        const [result] = kept;

        assert.equal(kept.length, 1);
        assert.equal(result.test, "load-table");
        assert.equal(result.verdict, "noted", "the load's table isn't judged");
        assert.equal(result.by, "the admin");
        assert.equal(result.pack, false);
        assert.deepEqual(result.players, { before: 0, most: 3, after: 3 });
        assert.deepEqual(result.worlds, { before: 0, after: 1 });
        assert.equal(result.live.p99, 31.3);
        assert.ok(result.live.samples >= 1, "the live server looked at meanwhile");
        // (Each run's numbers, named for its run where there are several)
        assert.equal(result.numbers.length, 32);
        assert.deepEqual(result.numbers[1], ["8 players spread: Step, mean", "2.00 ms"]);
        assert.match(result.id, /^[0-9a-z]+-load-table$/);
        // (And its text, whole: what it was, the computer, who was in, each run's numbers and words)
        assert.match(result.text, /^Pellagos server test result/);
        assert.match(result.text, /Test: The baseline table \(load-table\)/);
        assert.match(result.text, /Verdict: noted \(its numbers are noted, not judged\)/);
        assert.match(result.text, /asked by the admin/);
        assert.match(result.text, /0 players in 0 worlds going before, 3 at the most, 3 in 1 after \(their worlds shared the processors/);
        assert.match(result.text, /=== 4 of 4: 100 players spread, walking, 120 s, seed 2 \(\d+ s to play\) ===\nPlayers: 8\n/);
        assert.match(result.text, /load\.js played/);
        assert.equal(tests.last, result);
        assert.ok(!("text" in summaryOf(result)) && summaryOf(result).label === "The baseline table");
    });

    it("passes a judged test whose runs all end well, and fails one whose run doesn't, saying how it ended", async () => {
        const well = runner({ reports: { "drain-drill.js": { back: 25, options: { players: 25 }, times: { p50: 1, p95: 2, worst: 3 }, restart: 100, failures: [] } } });

        well.tests.start(["drain-drill"]);
        await well.tests.done;
        assert.equal(well.kept[0].verdict, "pass");
        assert.deepEqual(well.kept[0].numbers[0], ["Players back", "25 of 25"]);
        assert.deepEqual(well.kept[0].players, { before: 0, most: 0, after: 0 });
        assert.ok(!/shared the processors/.test(well.kept[0].text));

        const badly = runner({ codes: { "step-budget.js": 1 } });

        badly.tests.start(["step-budget"]);
        await badly.tests.done;
        assert.equal(badly.kept[0].verdict, "fail");
        assert.match(badly.kept[0].text, /\(It ended with 1: it went wrong\)/);
        assert.deepEqual(badly.kept[0].numbers, [], "no report, no numbers");
    });

    it("runs several in series, as the pack, each kept as it ends; stopped, the one going ends and none after it begins", async () => {
        const all = runner();

        all.tests.start(SERVER_PACK, { pack: true });
        assert.deepEqual(all.tests.status().now.queue, SERVER_PACK.slice(1));
        await all.tests.done;
        assert.deepEqual(all.kept.map(({ test }) => test), SERVER_PACK);
        assert.ok(all.kept.every(({ pack }) => pack));
        assert.match(all.kept[0].text, /in the pack run in series/);

        let release = null;
        const held = runner({ hold: () => new Promise((resolve) => (release = resolve)) });

        held.tests.start(["soak-10", "soak-view", "drain-drill"]);
        await new Promise((resolve) => setTimeout(resolve, 20));
        assert.equal(held.tests.status().now.test, "soak-10");
        assert.equal(held.tests.stop().now.stopping, true);
        release();
        await held.tests.done;
        assert.deepEqual(held.kept.map(({ test, verdict }) => [test, verdict]), [["soak-10", "stopped"]]);
        assert.match(held.kept[0].text, /\(Stopped before it ended\.\)/);
        assert.equal(held.tests.status().going, false);
    });

    it("has Stage 1's gate keep its baseline in the server's folder: the file's given to its run, and to no other test's", async () => {
        const report = { gate: true, met: true, failed: false, rows: [1, 2, 3, 4, 5, 6], baselineFirst: true, kept: "2026-12-24T03:00:00.000Z" };
        const { tests, played, kept } = runner({ reports: { "load.js": report }, kept: "/a/servers/folder" });

        tests.start(["load-gate", "load-quick"]);
        await tests.done;

        assert.deepEqual(played[0].slice(-3), ["--gate", "--baseline-kept", path.join("/a/servers/folder", GATE_BASELINE_FILE)]);
        assert.ok(!played[1].includes("--baseline-kept"));
        assert.equal(GATE_BASELINE_FILE, "gate-baseline.json");
        assert.deepEqual(kept[0].numbers, [["The gate", "met"], ["Lines judged", "6"], ["The baseline", "this run, kept as this computer's first"]]);
        assert.match(kept[0].text, /^The baseline: this run, kept as this computer's first$/m);

        // (With no folder to keep it in, as it was: no baseline, and the gate not called)
        const bare = runner({ reports: { "load.js": { gate: true, met: false, failed: false, rows: [] } } });

        bare.tests.start(["load-gate"]);
        await bare.tests.done;
        assert.ok(!bare.played[0].includes("--baseline-kept"));
    });

    it("begins none it doesn't know", () => {
        const { tests } = runner();

        assert.throws(() => tests.start(["load-quick", "rm -rf"]), /isn't one of the server's tests/);
        assert.throws(() => tests.start([]), /isn't one of the server's tests/);
        assert.equal(tests.status().going, false);
    });

    it("keeps no more of a result's text than it may", async () => {
        const { tests, kept } = runner();

        tests.playing = async (script, args, onChild) => {
            onChild({ kill() {} });

            return { out: "x".repeat(SERVER_TESTING.text * 2), said: "", code: 0, killed: false };
        };
        tests.start(["load-quick"]);
        await tests.done;
        assert.ok(kept[0].text.length <= SERVER_TESTING.text);
    });
});

describe("the server tests' results, kept (server/storage/servertests.js)", () => {
    it("keeps the newest, whole, across a restart; lists them without their text; and clears them", async () => {
        const file = path.join(await scratch(), "server-tests.json");
        const results = new ServerTestResults(file);
        const one = (k) => ({ id: `r${k}`, test: "load-quick", label: "A quick look", verdict: "noted", numbers: [["Players", "8"]], text: `the text of ${k}` });

        assert.deepEqual(await results.list(), []);
        assert.equal(await results.get("r1"), null);

        for (let k = 1; k <= SERVER_RESULTS.kept + 3; k++) {
            await results.add(one(k));
        }

        const again = new ServerTestResults(file);
        const listed = await again.list();

        assert.equal(listed.length, SERVER_RESULTS.kept);
        assert.equal(listed[0].id, `r${SERVER_RESULTS.kept + 3}`, "the newest first");
        assert.ok(listed.every((each) => !("text" in each)));
        assert.equal((await again.get("r10")).text, "the text of 10");
        assert.equal(await again.get("r1"), null, "the oldest let go");

        // (One of an id kept already takes its place)
        await again.add({ ...one(10), verdict: "pass" });
        assert.equal((await again.list()).length, SERVER_RESULTS.kept);
        assert.equal((await again.get("r10")).verdict, "pass");

        assert.equal(await again.clear(), SERVER_RESULTS.kept);
        assert.deepEqual(await again.list(), []);
    });
});
