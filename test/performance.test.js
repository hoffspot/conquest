// Performance testing (server/performance.js; docs/SERVER.md *Performance testing*): the
// replicated-world soak run from the admin page as asked for there, in a process of its own,
// followed as it goes, and each run's statistics kept whole (server/storage/performance.js).

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { PERFORMANCE, PERFORMANCE_VERDICTS, performanceArgs, performanceOptions, PerformanceRunner, performanceSummary, performanceText, performanceTitle, statisticsOf } from "../server/performance.js";
import { SERVER_TEST_SCRIPTS } from "../server/servertests.js";
import { PERFORMANCE_RUNS, PerformanceRuns } from "../server/storage/performance.js";
import { SETTINGS } from "../server/storage/settings.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const made = [];

after(async () => {
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

async function scratch() {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-performance-test-"));

    made.push(folder);

    return folder;
}

// A report as the view soak writes it (scripts/view-soak.js soakView), three minutes of it
const reportOf = ({ failures = [] } = {}) => ({
    seed: 2,
    minutes: 3,
    options: { players: 40, fights: true, layout: "spread" },
    samples: [1, 2, 3].map((minute) => ({ minute, world: { heap: 200e6 + minute * 1e6, count: 1200, mean: 6 + minute, p99: 20 * minute, worst: 30 * minute, present: 40, actors: 300, busy: minute === 1 ? null : 0.25 * minute, dropped: 0 }, server: { rss: 500e6 }, loop: { mean: 0.1, p99: 1.5, max: 3 } })),
    histograms: { step: { bounds: [0.005, 0.01, 0.025, 0.05], counts: [1000, 2000, 500, 90, 10], count: 3600, sum: 28.8 } },
    passes: { passes: { "battle.search": { seconds: 9, calls: 3600 }, fallen: { seconds: 3, calls: 3600 }, "flush.views": { seconds: 6, calls: 3600 }, idle: { seconds: 0, calls: 0 } }, work: { "views.frames": 144000, "views.oversize": 0 } },
    late: [
        { when: 5, at: 120050, ms: 71.26, pass: "battle.search", passes: { "battle.search": 30.11, fallen: 12, "flush.views": 9, a: 3, b: 2 }, counts: { "battle.searches": 78, "battle.searchLooks": 332, "battle.idle": 0 }, made: { chunks: 2, tiles: 0 } },
        { when: 4, at: 90000, ms: 55, pass: "fallen", passes: { fallen: 40, "battle.search": 10 }, counts: {}, made: {} },
    ],
    views: { ms: 1.67, frames: 144000, bytes: 1e8, bytesASecond: 13888.9 },
    viewers: { players: 40, frames: 144000, bytesASecond: 13000, most: 21000, worstSecond: 26400, rate: 1, faults: 0, arrivals: { p95: 60, p99: 110, worst: 300 }, failures: [] },
    loop: { mean: 0.1, p99: 1.5, max: 3 },
    judged: { flat: true, settled: 0, latest: 203e6, growth: 0, worstP99: 60, slowMinutes: 1, pace: 0.998, dropped: 120, failures },
    failures,
});

// A runner whose run is played here: says two lines, writes `report` where it's asked to (--out), ends as `code`
function runner({ report = reportOf(), code = 0, look, hold = null } = {}) {
    const played = [];
    const kept = [];
    const tests = new PerformanceRunner({
        look,
        store: { add: async (run) => kept.push(run) },
        sample: 5,
        play: async (script, args, { onChild, onLine }) => {
            let killed = false;

            onChild({ kill: () => (killed = true) });
            played.push([path.basename(script), ...args.slice(0, -2).map(String)]);
            assert.equal(args.at(-2), "--out");
            onLine("World made");
            onLine("1 min: 40 in");

            if (hold) {
                await hold();
            }

            if (report && !killed) {
                await writeFile(args.at(-1), JSON.stringify(report));
            }

            return { said: "World made\n1 min: 40 in\nPassed\n", code: killed ? 1 : code, killed };
        },
    });

    return { tests, played, kept };
}

describe("a performance test's options (server/performance.js)", () => {
    it("takes the players, minutes and the rest within its limits, the usual for what's not said, and refuses the rest", () => {
        assert.deepEqual(performanceOptions(), { players: PERFORMANCE.players.usual, minutes: PERFORMANCE.minutes.usual, fights: false, oneTown: false, feedThread: "own", feedPace: "second" });
        assert.deepEqual(performanceOptions({ players: 100, minutes: 30, fights: true, oneTown: true, feedThread: "own", feedPace: "second" }), { players: 100, minutes: 30, fights: true, oneTown: true, feedThread: "own", feedPace: "second" });

        for (const bad of [{ players: 101 }, { players: 1 }, { players: 2.5 }, { players: "many" }, { minutes: 0 }, { minutes: 121 }, { feedThread: "elsewhere" }, { feedThread: "--out" }, { feedPace: "minute" }]) {
            assert.throws(() => performanceOptions(bad), /not/, JSON.stringify(bad));
        }

        // (Nothing asked for but a truth is taken for one)
        assert.equal(performanceOptions({ fights: "yes" }).fights, false);
    });

    it("plays the soak a release carries, with arguments it takes and none of where its report goes", async () => {
        assert.ok(SERVER_TEST_SCRIPTS.includes(PERFORMANCE.script), "shipped with the server (scripts/build-mac-app.js copyServer, the Dockerfile)");
        assert.ok(existsSync(path.join(ROOT, "scripts", PERFORMANCE.script)));

        const source = await readFile(path.join(ROOT, "scripts", PERFORMANCE.script), "utf8");
        const args = performanceArgs(performanceOptions({ players: 60, minutes: 5, fights: true, oneTown: true, feedThread: "own", feedPace: "second" }));

        assert.deepEqual(args, ["--players", 60, "--minutes", 5, "--fights", "--one-town", "--feed-thread", "own", "--feed-pace", "second", "--report-bytes"]);
        assert.deepEqual(performanceArgs(performanceOptions({ players: 8, minutes: 2 })), ["--players", 8, "--minutes", 2, "--feed-thread", "own", "--feed-pace", "second", "--report-bytes"]);
        assert.deepEqual(performanceArgs(performanceOptions({ players: 8, minutes: 2, feedThread: "world" })), ["--players", 8, "--minutes", 2, "--feed-thread", "world", "--feed-pace", "second", "--report-bytes"], "(always said, so a run never has its views made where it wasn't asked)");
        assert.equal(PERFORMANCE.feedThread, SETTINGS.feedThread.default, "a run's own, where it isn't said, is the server's as it ships");
        assert.equal(PERFORMANCE.feedPace, SETTINGS.feedPace.default);

        for (const flag of args.filter((arg) => String(arg).startsWith("--"))) {
            assert.ok(source.includes(`${JSON.stringify(flag.slice(2)).replace(/^"([a-z]+)"$/, "$1")}: { type:`), `${flag} is one of the soak's options`);
        }

        assert.ok(!args.includes("--out"));
        assert.equal(performanceTitle(performanceOptions({ players: 25, minutes: 120, fights: true, feedPace: "second" })), "25 players from views alone for 120 minutes, starting fights, their views made on a thread of their own, the summary and arrivals paced by the second");
        assert.equal(performanceTitle(performanceOptions({ players: 60, minutes: 1, fights: true, feedThread: "world" })), "60 players from views alone for 1 minute, starting fights, their views made on the world's own thread, the summary and arrivals paced by the second");
        assert.equal(performanceTitle(performanceOptions({ players: 8, minutes: 2, feedPace: "frame" })), "8 players from views alone for 2 minutes, their views made on a thread of their own, the summary and arrivals as fast as each link takes them");
        assert.deepEqual(performanceArgs(performanceOptions({ players: 8, minutes: 2, feedPace: "frame" })), ["--players", 8, "--minutes", 2, "--feed-thread", "own", "--feed-pace", "frame", "--report-bytes"], "(always said, so a run never takes a pace it wasn't asked)");
    });
});

describe("a run's statistics (server/performance.js statisticsOf)", () => {
    it("reads a soak's report: each minute, the steps' lengths, the passes dearest first, the late steps and what was longest in them", () => {
        const stats = statisticsOf(reportOf());

        assert.deepEqual(stats.minutes.map(({ minute, p99, busy, players }) => [minute, p99, busy, players]), [[1, 20, null, 40], [2, 40, 0.5, 40], [3, 60, 0.75, 40]]);
        assert.deepEqual([stats.step.count, stats.step.mean, stats.step.p50, stats.step.p90, stats.step.p99], [3600, 8, 10, 25, 50]);
        assert.deepEqual(stats.step.buckets.at(0), { to: 5, count: 1000 });
        assert.deepEqual(stats.step.buckets.at(-1), { to: null, count: 10 }, "the last, over every bound");
        assert.deepEqual(stats.passes.map(({ name }) => name), ["battle.search", "flush.views", "fallen", "idle"]);
        assert.deepEqual(stats.passes[0], { name: "battle.search", seconds: 9, calls: 3600, each: 2.5, share: 0.5 });
        assert.equal(stats.passes.at(-1).each, null, "one never called");
        assert.deepEqual(stats.work, { "views.frames": 144000 }, "what was counted, not what never was");
        assert.deepEqual(stats.late[0], { at: 120050, ms: 71.3, pass: "battle.search", passes: [["battle.search", 30.1], ["fallen", 12], ["flush.views", 9], ["a", 3]], counts: [["battle.searchLooks", 332], ["battle.searches", 78]], made: { chunks: 2 } });
        assert.deepEqual(stats.lateBy, { "battle.search": 1, fallen: 1 });
        assert.equal(stats.judged.worstP99, 60);
        assert.ok(!("failures" in stats.judged) && !("failures" in stats.viewers), "its failures said once");
        assert.deepEqual(stats.failures, []);
    });

    it("is null for what isn't a report, and reads one with parts missing", () => {
        for (const not of [null, undefined, "report", 3, {}, { samples: "none" }]) {
            assert.equal(statisticsOf(not), null);
        }

        const bare = statisticsOf({ samples: [{ minute: 1, world: null, server: {}, loop: {} }], failures: ["Someone left"] });

        assert.deepEqual(bare.minutes, [{ minute: 1, steps: null, mean: null, p99: null, worst: null, busy: null, dropped: null, players: null, actors: null, heap: null, rss: null, loop: null }]);
        assert.deepEqual([bare.step, bare.passes, bare.late, bare.views, bare.viewers], [null, [], [], null, null]);
        assert.deepEqual(bare.failures, ["Someone left"]);
    });

    it("keeps no more late steps or passes than it's to", () => {
        const report = reportOf();

        report.late = Array.from({ length: 50 }, (_, k) => ({ at: k, ms: 60, pass: "p", passes: { p: 60 } }));
        report.passes.passes = Object.fromEntries(Array.from({ length: 40 }, (_, k) => [`pass${k}`, { seconds: k, calls: 1 }]));

        const stats = statisticsOf(report);

        assert.equal(stats.late.length, PERFORMANCE.late);
        assert.equal(stats.passes.length, PERFORMANCE.passes);
        assert.equal(stats.passes[0].name, "pass39");
    });
});

describe("the performance tests' runner (server/performance.js PerformanceRunner)", () => {
    it("plays the soak as asked, says what it's said so far while it goes, and keeps the run whole with who was in", async () => {
        let release = null;
        let seen = 0;
        const { tests, played, kept } = runner({ look: () => ({ players: seen++ ? 3 : 1, worlds: 1, p99: 12.34, rss: 1e9, load: 2.5 }), hold: () => new Promise((resolve) => (release = resolve)) });

        assert.equal(tests.status().going, false);
        assert.deepEqual(tests.status().limits, { players: PERFORMANCE.players, minutes: PERFORMANCE.minutes, feedThreads: ["world", "own"], feedThread: "own", feedPaces: ["frame", "second"], feedPace: "second" });

        const begun = tests.start({ players: 40, minutes: 3, fights: true }, { by: "admin" });

        assert.equal(begun.going, true);
        assert.equal(begun.now.title, "40 players from views alone for 3 minutes, starting fights, their views made on a thread of their own, the summary and arrivals paced by the second");
        assert.throws(() => tests.start({}), /going already/);

        while (!release) {
            await new Promise((resolve) => setTimeout(resolve, 5));
        }

        assert.deepEqual(tests.status().now.lines, ["World made", "1 min: 40 in"]);
        await new Promise((resolve) => setTimeout(resolve, 30));
        release();
        await tests.done;

        assert.equal(tests.status().going, false);
        assert.deepEqual(played, [["view-soak.js", "--players", "40", "--minutes", "3", "--fights", "--feed-thread", "own", "--feed-pace", "second", "--report-bytes"]]);

        const [run] = kept;

        assert.match(run.id, /^[0-9a-z]+-performance$/);
        assert.deepEqual([run.verdict, run.by, run.players.before, run.players.most], ["pass", "admin", 1, 3]);
        assert.ok(run.live.samples >= 1 && run.live.p99 === 12.3);
        assert.equal(run.statistics.step.count, 3600);
        assert.match(run.said, /Passed$/);
        assert.ok(PERFORMANCE_VERDICTS.includes(run.verdict));

        // (As the page's list has it, and as text to copy out)
        const summary = performanceSummary(run);

        assert.ok(!("statistics" in summary) && !("said" in summary));
        assert.deepEqual(summary.measured, { steps: 3600, mean: 8, p99: 50, worstP99: 60, pace: 0.998, late: 2, views: 1.67, failures: 0 });

        const text = performanceText(run);

        assert.match(text, /^Pellagos performance test/);
        assert.match(text, /Run: 40 players from views alone for 3 minutes, starting fights/);
        assert.match(text, /Verdict: pass/);
        assert.match(text, /Players: 40 sent views, 13000 bytes a second each on the mean \(the dearest 21000; 26400 in anyone's worst second\)/);
        assert.match(text, /\n3\t1200\t9\t60\t90\t75%\t40\t300\t/);
        assert.match(text, /\nbattle\.search\t9\t3600\t2\.5\t50\.0%/);
        assert.match(text, /\n120050\t71\.3\tbattle\.search 30\.1, fallen 12/);
        assert.match(text, /Nothing failed\./);
    });

    it("says a run failed that the soak failed, stopped one stopped by hand, and one that left no report couldn't be played", async () => {
        const failing = runner({ report: reportOf({ failures: ["Soak3 left"] }), code: 1 });

        failing.tests.start({});
        await failing.tests.done;
        assert.equal(failing.kept[0].verdict, "fail");
        assert.match(performanceText(failing.kept[0]), /Failed:\n {2}Soak3 left/);

        let release = null;
        const stopped = runner({ hold: () => new Promise((resolve) => (release = resolve)) });

        stopped.tests.start({});

        while (!release) {
            await new Promise((resolve) => setTimeout(resolve, 5));
        }

        assert.equal(stopped.tests.stop().now.stopping, true);
        release();
        await stopped.tests.done;
        assert.deepEqual([stopped.kept[0].verdict, stopped.kept[0].statistics], ["stopped", null]);
        assert.equal(performanceSummary(stopped.kept[0]).measured, null);
        assert.match(performanceText(stopped.kept[0]), /What it said:\nWorld made/);

        const none = runner({ report: null });

        none.tests.start({});
        await none.tests.done;
        assert.deepEqual([none.kept[0].verdict, none.kept[0].error], ["error", "It ended without its report."]);
    });

    it("really plays a script in a process of its own, hearing each line as it's said", async () => {
        const folder = await scratch();

        await writeFile(path.join(folder, PERFORMANCE.script), `import { writeFileSync } from "node:fs";\nconsole.log("in " + process.argv.slice(2, 6).join(" "));\nconsole.error("and a second");\nwriteFileSync(process.argv.at(-1), JSON.stringify({ samples: [], failures: [] }));\n`);

        const kept = [];
        const tests = new PerformanceRunner({ scripts: folder, store: { add: async (run) => kept.push(run) } });

        tests.start({ players: 2, minutes: 1 });
        await tests.done;
        tests.close();
        assert.equal(kept[0].verdict, "pass");
        assert.match(kept[0].said, /in --players 2 --minutes 1/);
        assert.match(kept[0].said, /and a second/);
        assert.deepEqual(kept[0].statistics.minutes, []);
    });
});

describe("the performance runs, kept (server/storage/performance.js)", () => {
    it("keeps the newest, whole, across a restart; lists them in short; and clears them", async () => {
        const file = path.join(await scratch(), "performance-runs.json");
        const runs = new PerformanceRuns(file);
        const one = (k) => ({ id: `r${k}`, title: "A run", options: { players: 8 }, verdict: "pass", statistics: statisticsOf(reportOf()), said: `said ${k}` });

        assert.deepEqual(await runs.list(), []);

        for (let k = 1; k <= PERFORMANCE_RUNS.kept + 2; k++) {
            await runs.add(one(k));
        }

        const again = new PerformanceRuns(file);
        const listed = await again.list();

        assert.equal(listed.length, PERFORMANCE_RUNS.kept);
        assert.equal(listed[0].id, `r${PERFORMANCE_RUNS.kept + 2}`, "the newest first");
        assert.ok(listed.every((each) => !("statistics" in each) && !("said" in each) && each.measured.steps === 3600));
        assert.equal((await again.get("r5")).said, "said 5");
        assert.equal(await again.get("r1"), null, "the oldest let go");
        assert.equal(await again.clear(), PERFORMANCE_RUNS.kept);
        assert.deepEqual(await again.list(), []);
    });
});
