// The view feed measured flat out (scripts/view-budget.js): a replicated world's players playing
// from their views in the one thread, the feed's time of a step read from the probes
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { VIEW_BUDGET, viewBudget } from "../scripts/view-budget.js";
import { numbersOf, SERVER_PACK, SERVER_TEST_SCRIPTS, serverTest } from "../server/servertests.js";

describe("the view feed, flat out (scripts/view-budget.js viewBudget)", () => {
    it("plays its players from their views and says what the feed cost a step, each frame counted, no mirror at fault", { timeout: 120000 }, () => {
        const report = viewBudget({ players: 3, seconds: 20, settle: 5, oneTown: true });

        assert.deepEqual([report.players, report.steps], [3, 300]);
        assert.equal(report.views.frames, 900, "a frame each player each step");
        assert.ok(report.views.ms > 0 && report.views.ms < report.step.ms, `${report.views.ms} ms of ${report.step.ms}`);
        assert.ok(report.views.share > 0 && report.views.share < 1);
        assert.ok(report.views.bytesASecond > 0 && report.views.bytesASecond < 20 * 1024);
        assert.ok(report.views.known >= 1);
        assert.equal(report.faults, 0);
        assert.deepEqual([VIEW_BUDGET.players, VIEW_BUDGET.seconds, VIEW_BUDGET.settle], [8, 180, 20]);
    });

    it("takes as many players as it's asked for, past a world's 8: a measure's own world", { timeout: 120000 }, () => {
        const report = viewBudget({ players: 10, seconds: 12, settle: 6, oneTown: true });

        assert.equal(report.views.frames, 10 * report.steps);
        assert.equal(report.faults, 0);
    });

    it("is one of the server's own tests, noted and not judged, its script carried with a release", () => {
        const test = serverTest("view-budget");

        assert.deepEqual([test.group, test.judged, test.runs[0].script, test.runs[0].kind], ["Step", false, "view-budget.js", "viewbudget"]);
        assert.ok(SERVER_TEST_SCRIPTS.includes("view-budget.js"));
        assert.ok(!SERVER_PACK.includes("view-budget"));
        assert.deepEqual(numbersOf("viewbudget", { players: 8, steps: 3200, views: { ms: 0.4134, share: 0.3, bytesASecond: 3277, known: 17.8 }, step: { ms: 1.386 }, faults: 0 }), [
            ["Players", "8"],
            ["Steps", "3200"],
            ["Views, a step, flat out", "0.413 ms"],
            ["Of the whole step", "30.0% of 1.386 ms"],
            ["Views sent to each player", "3277 bytes a second"],
            ["Known of each", "17.8"],
            ["Faults in the players' mirrors", "0"],
        ]);
    });
});
