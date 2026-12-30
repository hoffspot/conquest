// A replicated world's soak judged (scripts/view-soak.js; the scaling plan's 3-30): how its
// players' views are added up and what fails them, and a short soak of three players who play
// from their views alone in a real world server's replicated world
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { statisticsOf } from "../server/performance.js";
import { soakView, stormOf, VIEW_SOAK, viewersOf } from "../scripts/view-soak.js";

// A player's report (core/bot.js ViewBot report), a minute of frames at a few KB a second
const viewer = (name, more = {}) => ({ name, viewer: true, me: `guest-${name}`, frames: 1200, steps: 1200, bytes: 1200 * 300, unread: 0, known: 20, most: 24, now: 20, self: true, faults: 0, lines: [], again: 0, results: { done: 12, refused: 0 }, arrivals: { frames: 1199, p95: 52, p99: 60, worst: 90 }, kicked: null, refused: null, ...more });

describe("a view soak's players, added up (scripts/view-soak.js viewersOf)", () => {
    it("passes players sent a frame a step that their mirrors took whole, and says what they came to", () => {
        const seen = viewersOf([viewer("a"), viewer("b", { bytes: 1200 * 500, arrivals: { frames: 1199, p95: 55, p99: 70, worst: 120 } })]);

        assert.deepEqual(seen.failures, []);
        assert.deepEqual([seen.players, seen.frames, seen.rate, seen.known, seen.faults], [2, 2400, 1, 20, 0]);
        // (20 steps a second: 300 and 500 bytes a frame are 6,000 and 10,000 a second)
        assert.deepEqual([seen.bytesASecond, seen.most], [8000, 10000]);
        assert.deepEqual(seen.arrivals, { p95: 55, p99: 70, worst: 120 });
        assert.deepEqual(seen.commands, { done: 24, refused: 0 });
        // (And the most that came to any one of them in any one second: theirs, not a mean)
        assert.equal(seen.worstSecond, 0, "from players who didn't say");
        assert.equal(viewersOf([viewer("a", { worstSecond: 9000 }), viewer("b", { worstSecond: 12000 })]).worstSecond, 12000);

        // (Whose it was and the step it fell at; and the worst by the world's own seconds, whoever's, with what was in it)
        const found = viewersOf([viewer("a", { worstSecond: 9000, worstCameAt: 400, worstTold: { at: 20, bytes: 9500, frames: 20, biggest: 2000, events: 3, parts: { records: 40 } } }), viewer("b", { worstSecond: 12000, worstCameAt: 12000, worstTold: { at: 600, bytes: 11000, frames: 19, biggest: 4000, events: 9, parts: { "world.forces": 7000 } } })]);

        assert.deepEqual(found.worstCame, { bytes: 12000, step: 12000, name: "b" });
        assert.deepEqual(found.worstTold, { at: 600, bytes: 11000, frames: 19, biggest: 4000, events: 9, parts: { "world.forces": 7000 }, name: "b" });
        assert.equal(viewersOf([]).worstCame, null);
    });

    it("fails a mirror told what couldn't be so, a player never welcomed or sent nothing, one whose hero's not in their mirror, bytes that weren't a frame, and too few frames", () => {
        const failures = (more) => viewersOf([viewer("a", more)]).failures;

        assert.match(failures({ faults: 2, lines: ["a record for 7, whom it doesn't know of"] })[0], /a's mirror was told 2 thing\(s\) that couldn't be so: a record for 7/);
        assert.match(failures({ me: null, refused: "full" })[0], /a was never welcomed \(refused: full\)/);
        assert.match(failures({ frames: 0, steps: 0, bytes: 0 })[0], /a was sent no frame/);
        assert.match(failures({ self: false })[0], /a's own hero isn't among those its mirror knows of/);
        assert.match(failures({ unread: 3 })[0], /3 lot\(s\) of bytes that weren't a frame/);
        assert.match(failures({ frames: 500 })[0], /a frame for 500 of 1200 steps \(50% at the least\)/);
        // (Held back for a slow link, to half the steps at the worst: not a failure)
        assert.deepEqual(failures({ frames: 600, bytes: 600 * 300 }), []);
    });

    it("fails frames that came to more than the plan's 20 KB a second each on the mean", () => {
        assert.equal(VIEW_SOAK.bytes, 20 * 1024);
        assert.deepEqual(viewersOf([viewer("a", { bytes: 1200 * 1024 })]).failures, []);
        assert.match(viewersOf([viewer("a", { bytes: 1200 * 1100 })]).failures[0], /each player's frames came to 21\.5 KB a second on the mean \(20 KB at the most\)/);
        assert.deepEqual([viewersOf([viewer("a")]).over, viewersOf([viewer("a", { bytes: 1200 * 1100 })]).over], [false, true]);
    });

    it("only says so where it's told to (the nightly's): over the budget is in the report and isn't a failure, and everything else still is", () => {
        const seen = viewersOf([viewer("a", { bytes: 1200 * 1100 })], { told: true });

        assert.deepEqual([seen.failures, seen.over], [[], true]);
        assert.match(viewersOf([viewer("a", { bytes: 1200 * 1100, faults: 1, lines: ["x"] })], { told: true }).failures[0], /couldn't be so/);

        // (And the nightly's runs are told to: both of them)
        const workflow = readFileSync(new URL("../.github/workflows/scale.yml", import.meta.url), "utf8");

        assert.equal(workflow.match(/npm run soak:view -- [^\n]*/g).every((line) => line.includes("--report-bytes")), true);
        assert.equal(workflow.match(/npm run soak:view -- /g).length, 2);
    });
});

describe("a join storm judged (scripts/view-soak.js stormOf)", () => {
    // The world's step histogram, by how many steps were in each bucket (server/metrics.js TIME_BUCKETS' last few)
    const bounds = [0.02, 0.035, 0.05, 0.075, 0.1];
    const steps = (...counts) => ({ bounds, counts });

    it("passes a storm everyone came back from with no step of the world's over its 50 ms, and says how long they waited", () => {
        const storm = stormOf(steps(1000, 4, 1, 2, 0, 0), steps(1150, 20, 11, 2, 0, 0), { asked: 4, back: 4, waits: [400, 120, 260, 900] });

        assert.deepEqual(storm.failures, []);
        // (The two late steps from before the storm aren't its own; one at 50 ms to the hair isn't over it)
        assert.deepEqual([storm.players, storm.back, storm.steps, storm.late], [4, 4, 176, 0]);
        assert.deepEqual(storm.waits, { mean: 420, p95: 900, longest: 900 });
    });

    it("fails one with a step over 50 ms, with someone not back, or that nothing was said or counted of", () => {
        assert.match(stormOf(steps(10, 0, 0, 0, 0, 0), steps(100, 0, 0, 1, 0, 2), { asked: 2, back: 2, waits: [100, 200] }).failures[0], /3 of the world's 93 steps took more than 50 ms as they came in/);
        assert.match(stormOf(steps(10, 0, 0, 0, 0, 0), steps(100, 0, 0, 0, 0, 0), { asked: 3, back: 2, waits: [100, 200] }).failures[0], /2 of 3 had their view again in time/);
        assert.match(stormOf(steps(10, 0, 0, 0, 0, 0), steps(100, 0, 0, 0, 0, 0), null).failures[0], /its players never said how it went/);
        assert.match(stormOf(steps(10, 0, 0, 0, 0, 0), steps(10, 0, 0, 0, 0, 0), { asked: 1, back: 1, waits: [50] }).failures[0], /none of the world's steps were counted through it/);
        assert.equal(VIEW_SOAK.storm.line, 0.05);
        assert.equal(VIEW_SOAK.storm.over, 1000);
    });
});

describe("a short view soak (scripts/view-soak.js soakView)", () => {
    it("plays a join storm: all but one out and saying hello again together, each sent their view again, the world's steps counted through it", { timeout: 120000 }, async () => {
        const report = await soakView({ minutes: 0.1, players: 3, oneTown: true, storm: true, timing: { settle: 1500, gone: 500, over: 300, back: 30000, after: 3000, line: 0.05 }, log: () => {} });

        assert.equal(report.options.storm, true);
        assert.deepEqual([report.storm.players, report.storm.back], [2, 2]);
        assert.ok(report.storm.steps >= 20, `${report.storm.steps} steps counted`);
        assert.ok(report.storm.waits.longest > 0 && report.storm.waits.longest < 30000);
        // (How long a step took here is this machine's: everything else must have passed)
        assert.deepEqual(report.failures.filter((why) => !/steps took more than 50 ms/.test(why)), []);

        for (const one of report.players) {
            assert.ok(one.frames > 0 && one.self && !one.closed && !one.dropped, `${one.name} in at the end, its hero in its mirror`);
            assert.ok(one.worstSecond > 0 && one.worstSecond <= one.bytes, `${one.name}'s worst second`);
        }

        // (And as the server's canary count sees it: a replicated world going, its players in it)
        assert.equal(report.counted.length, 1);
        assert.deepEqual([report.counted[0].players, report.counted[0].again], [3, 0]);
        assert.ok(report.viewers.worstSecond > 0);
    });

    it("plays a join storm of strangers: one in, the others let in at the door and no further, then all saying hello together for the first time", { timeout: 120000 }, async () => {
        const said = [];
        const report = await soakView({ minutes: 0.1, players: 3, storm: true, strangers: true, timing: { settle: 1500, gone: 500, over: 300, back: 30000, after: 3000, line: 0.05 }, log: (line) => said.push(line) });

        assert.equal(report.options.storm, "strangers");
        assert.match(said.join("\n"), /1 player in, sent views and holding no copy; 2 more let in at the door, their heroes never yet in the world/);
        assert.deepEqual([report.storm.players, report.storm.back], [2, 2]);
        assert.ok(report.storm.steps >= 20, `${report.storm.steps} steps counted`);
        // (How long a step took here is this machine's: everything else must have passed)
        assert.deepEqual(report.failures.filter((why) => !/steps took more than 50 ms/.test(why)), []);
        assert.ok(report.players.every((one) => one.frames > 0 && one.self && !one.closed), "all three in at the end, each hero in its mirror");
        assert.equal(report.counted[0].players, 3);
    });

    it("has three players play from their views alone in a world server's replicated world: all stay in, each sent a frame a step into a mirror with no faults", { timeout: 120000 }, async () => {
        const report = await soakView({ minutes: 0.25, players: 3, oneTown: true, log: () => {} });

        assert.deepEqual(report.failures, []);
        assert.equal(report.players.length, 3);
        assert.deepEqual(report.limits, {}, "three in a world: the server as it always is");

        for (const one of report.players) {
            assert.ok(one.me && one.viewer && one.self, `${one.name} in, its hero in its mirror`);
            // (A step's frame comes a moment after the step, from the other thread: the last
            // may not have come as the run ends)
            assert.ok(one.frames >= 100 && one.steps - one.frames <= 2, `${one.name}: ${one.frames} frames over ${one.steps} steps`);
            assert.equal(one.faults, 0);
            assert.equal(one.heard.ops, undefined, "no step of the world's sent to it");
        }

        assert.ok(report.viewers.bytesASecond > 0 && report.viewers.bytesASecond < VIEW_SOAK.bytes);
        assert.ok(report.views.frames >= 300, "counted on the world's thread as the feed's own are");
        assert.ok(report.views.apart > 0 && report.views.apart < 50, `${report.views.apart} ms a step on a thread of its own, as it ships`);

        // (And its report read as the admin page's Performance reads it: server/performance.js)
        const stats = statisticsOf(report);

        assert.ok(Array.isArray(report.late), "the steps that came late, kept");
        assert.ok(stats.step.count >= 100 && stats.step.p99 > 0 && stats.step.buckets.reduce((sum, { count }) => sum + count, 0) === stats.step.count);
        assert.ok(stats.passes.length > 5 && stats.passes[0].seconds >= stats.passes[1].seconds && stats.passes.some(({ name }) => name === "fallen"));
        assert.ok(Math.abs(stats.passes.reduce((sum, { share }) => sum + share, 0) - 1) < 0.2);
        assert.equal(stats.viewers.players, 3);
        assert.deepEqual(stats.failures, []);
    });

    it("has them play the same with the summary and who's come paced by the second (the server's feedPace setting; core/viewfeed.js PACE): all stay in, a frame a step, no faults", { timeout: 120000 }, async () => {
        const report = await soakView({ minutes: 0.25, players: 3, oneTown: true, feedPace: "second", log: () => {} });

        assert.deepEqual(report.failures, []);
        assert.equal(report.options.feedPace, "second");
        assert.ok(report.players.every((one) => one.me && one.viewer && one.self && one.faults === 0));
        assert.equal((await soakView({ minutes: 0.05, players: 2, oneTown: true, log: () => {} })).options.feedPace, undefined, "(as shipped unless it's asked)");
    });

    it("has them play the same with the frames made on the world's own thread (the server's feedThread setting; the scaling plan's 4-12): all stay in, a frame a step, no faults, and no other thread's time said", { timeout: 120000 }, async () => {
        const report = await soakView({ minutes: 0.25, players: 3, oneTown: true, feedThread: "world", log: () => {} });

        assert.deepEqual(report.failures, []);
        assert.equal(report.options.feedThread, "world");
        assert.equal(report.players.length, 3);

        for (const one of report.players) {
            assert.ok(one.me && one.viewer && one.self, `${one.name} in, its hero in its mirror`);
            assert.ok(one.frames >= 100 && one.frames === one.steps, `${one.name}: ${one.frames} frames over ${one.steps} steps`);
            assert.equal(one.faults, 0);
            assert.equal(one.heard.ops, undefined, "no step of the world's sent to it");
        }

        assert.ok(report.viewers.bytesASecond > 0 && report.viewers.bytesASecond < VIEW_SOAK.bytes);
        assert.ok(report.views.frames >= 300, "the world's feed made their frames");
        assert.equal(report.views.apart, undefined, "none of it on another thread");
    });
});
