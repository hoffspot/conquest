// Gate (a) of the plan, as a server can tell it (server/access/gate.js; storage/gates.js;
// generated/multiplayer_scaling_plan.md, the four gates): what's read from the server's own
// tests, what the build's tests hold, and what only its keeper can say.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { GATE_A, GATE_A_CONDITIONS, GATE_A_TESTS, GATE_KINDS, gateA, gateCondition, onMac } from "../server/access/gate.js";
import { numbersOf, SERVER_PACK, serverTest } from "../server/servertests.js";
import { GATES_FILE, GatesSaid } from "../server/storage/gates.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MAC = "darwin arm64 25.0.0; Apple M4 Pro, 14 cores; 48.0 GB memory; Node v24.21.0";
const LINUX = "linux x64 6.8.0; AMD EPYC, 4 cores; 15.6 GB memory; Node v22.11.0";

// A test's result as the server keeps one (servertests.js), with these numbers
const result = (test, numbers, { verdict = "pass", machine = MAC, started = "2026-12-14T01:00:00.000Z" } = {}) => ({ id: `${started}-${test}`, test, verdict, machine, started, version: "2.0.2400", net: 269, numbers });
const shadowed = (differences, compared, ms, bytes, more = {}) => result(GATE_A_TESTS.shadow, [["Views, a step", `${ms} ms`], ["Views sent to each player", `${bytes} bytes a second`], ["Frames held to a copy", String(compared)], ["Shadow differences", String(differences)]], more);
const one = (gate, id) => gate.conditions.find((condition) => condition.id === id);
const SAID = GATE_A_CONDITIONS.filter(({ kind }) => kind === "said").map(({ id }) => id);

describe("gate (a)'s conditions (server/access/gate.js GATE_A_CONDITIONS)", () => {
    it("are the plan's, each of a kind: read from a test the server has, held by a test that's there, or the keeper's to say", () => {
        assert.deepEqual(GATE_A_CONDITIONS.map(({ id }) => id), ["stage1", "shadow", "dark-cost", "shadow-reports", "welcome", "forecast", "browser", "refusal", "far-door", "nights", "kill-switch", "rollback-mac", "rollback-linux", "p2", "p3", "p4", "p5"]);
        assert.deepEqual(GATE_A, { viewsMs: 0.5, viewsBytes: 20000, nights: 7, botHours: 100, reportDays: 7 });

        for (const condition of GATE_A_CONDITIONS) {
            assert.ok(GATE_KINDS.includes(condition.kind) && condition.what, condition.id);

            if (condition.kind === "build") {
                assert.ok(existsSync(path.join(ROOT, condition.held)), `${condition.held} is there`);
            }

            if (condition.test) {
                assert.ok(serverTest(condition.test), `${condition.test} is one of the server's tests`);
            }

            if (condition.kind === "said") {
                assert.ok(condition.how, `${condition.id} says how it's done`);
            }
        }

        assert.equal(gateCondition("p4").kind, "said");
        assert.equal(gateCondition("nothing"), null);
    });

    it("reads a shadow soak the server can play: 8 players, each a shadow, its differences and what the dark views cost among its numbers; asked for by name", () => {
        const test = serverTest(GATE_A_TESTS.shadow);

        assert.deepEqual([test.group, test.judged, test.runs[0].script], ["Soak", true, "server-soak.js"]);
        assert.ok(test.runs[0].args.includes("--shadow") && test.runs[0].args.includes("--dungeon") && test.runs[0].args.includes(8));
        assert.ok(!SERVER_PACK.includes(GATE_A_TESTS.shadow));

        const numbers = numbersOf("soak", { options: { players: 8 }, minutes: 10, judged: { worstP99: 9, pace: 1, latest: 2 ** 28 }, views: { ms: 0.4321, bytesASecond: 5123.4 }, shadows: { compared: 90000, differences: 0 }, failures: [] });

        assert.deepEqual(numbers.filter(([what]) => /Views|Frames|Shadow/.test(what)), [["Views, a step", "0.43 ms"], ["Views sent to each player", "5123 bytes a second"], ["Frames held to a copy", "90000"], ["Shadow differences", "0"]]);
        assert.deepEqual(numbersOf("soak", { options: { players: 8 }, failures: [], delves: { players: 4, reached: 3, entered: 7, out: 5, minutes: 20, held: 21000 } }).filter(([what]) => /dungeon/.test(what)), [["Into a dungeon", "3 of 4 sent, 7 goings in"], ["Frames held to a copy in a dungeon", "21000"]]);
        // (A soak that wasn't of shadows says nothing of them)
        assert.ok(!numbersOf("soak", { options: { players: 4 }, failures: [] }).some(([what]) => /Shadow/.test(what)));
    });
});

describe("gate (a), told (server/access/gate.js gateA)", () => {
    it("is not met by a server that's run nothing and been told nothing: only what the build holds, and no report of a shadow differing", () => {
        const gate = gateA({ shadowReports: 0 });

        assert.equal(gate.ready, false);
        assert.deepEqual(gate.conditions.filter(({ met }) => met).map(({ id }) => id), ["shadow-reports", "welcome", "forecast", "browser", "refusal", "far-door"]);
        assert.deepEqual([gate.met, gate.of], [6, 17]);
        assert.match(one(gate, "stage1").why, /Not run here yet/);
        assert.match(one(gate, "p2").why, /Yours to do/);
        assert.match(one(gate, "forecast").why, /test\/forecast\.test\.js/);
        // (Not looked at is not none)
        assert.equal(one(gateA(), "shadow-reports").met, false);
    });

    it("reads Stage 1's gate from its latest run, and only a Mac's", () => {
        const met = [["The gate", "met"], ["Lines judged", "6"]];

        assert.equal(one(gateA({ results: [result("load-gate", met)] }), "stage1").met, true);
        assert.equal(onMac({ machine: MAC }) && !onMac({ machine: LINUX }) && !onMac({}), true);

        const elsewhere = one(gateA({ results: [result("load-gate", met, { machine: LINUX })] }), "stage1");

        assert.equal(elsewhere.met, false);
        assert.match(elsewhere.why, /this isn't the Mac/);

        // (The latest is the one read: a miss after a pass is a miss; one stopped isn't a run)
        assert.equal(one(gateA({ results: [result("load-gate", [["The gate", "not met"]], { verdict: "fail" }), result("load-gate", met)] }), "stage1").met, false);
        assert.equal(one(gateA({ results: [result("load-gate", [], { verdict: "stopped" }), result("load-gate", met)] }), "stage1").met, true);
        assert.match(one(gateA({ results: [result("load-gate", [["The gate", "not the gate's runs"]])] }), "stage1").why, /not the gate's runs/);
    });

    it("reads the shadow soak: nothing differing in frames that were held, and the dark views within their cost", () => {
        const clean = gateA({ results: [shadowed(0, 90000, 0.43, 5123)] });

        assert.deepEqual([one(clean, "shadow").met, one(clean, "dark-cost").met], [true, true]);
        assert.match(one(clean, "shadow").why, /Nothing differed in 90000 frames/);
        assert.match(one(clean, "dark-cost").why, /0\.43 ms a step and 5\.1 KB a second/);

        const differed = gateA({ results: [shadowed(3, 90000, 0.43, 5123, { verdict: "fail" })] });

        assert.equal(one(differed, "shadow").met, false);
        assert.match(one(differed, "shadow").why, /3 differences/);
        assert.equal(one(differed, "dark-cost").met, true, "(what the views cost is its own condition)");
        // (None held is none proved; and over either number is over)
        assert.equal(one(gateA({ results: [shadowed(0, 0, 0.43, 5123)] }), "shadow").met, false);
        assert.equal(one(gateA({ results: [shadowed(0, 90000, 0.61, 5123)] }), "dark-cost").met, false);
        assert.equal(one(gateA({ results: [shadowed(0, 90000, 0.5, 20000)] }), "dark-cost").met, true);
        assert.equal(one(gateA({ results: [shadowed(0, 90000, 0.4, 20001)] }), "dark-cost").met, false);
        assert.equal(one(gateA({ results: [result(GATE_A_TESTS.shadow, [])] }), "dark-cost").met, false);
    });

    it("counts a player's game's report of a shadow differing against it", () => {
        const reported = one(gateA({ shadowReports: 2 }), "shadow-reports");

        assert.equal(reported.met, false);
        assert.match(reported.why, /2 reported/);
    });

    it("is met when everything read is, and the keeper's said the rest is done", () => {
        const said = Object.fromEntries(SAID.map((id) => [id, { by: "the server's admin", when: "2026-12-20T10:00:00.000Z" }]));
        const results = [result("load-gate", [["The gate", "met"]]), shadowed(0, 90000, 0.43, 5123)];
        const gate = gateA({ results, shadowReports: 0, said });

        assert.deepEqual([gate.ready, gate.met, gate.of], [true, 17, 17]);
        assert.deepEqual(one(gate, "p5").said, { by: "the server's admin", when: "2026-12-20T10:00:00.000Z" });
        assert.match(one(gate, "p5").why, /Said done by the server's admin, 2026-12-20/);
        // (One taken back, or one that isn't a saying, and it isn't)
        assert.equal(gateA({ results, shadowReports: 0, said: { ...said, p3: undefined } }).ready, false);
        assert.equal(gateA({ results, shadowReports: 0, said: { ...said, p3: true } }).ready, false);
        // (And saying so of one the server reads changes nothing)
        assert.equal(one(gateA({ said: { stage1: { by: "x", when: "2026-12-20T10:00:00.000Z" } } }), "stage1").met, false);
    });
});

describe("what a server's keeper has said is done (server/storage/gates.js)", () => {
    it("is kept in the server's folder by gate and condition, with who and when, and taken back", async () => {
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-gates-"));

        try {
            const kept = new GatesSaid(path.join(folder, GATES_FILE));

            assert.deepEqual(await kept.of("a"), {});
            await kept.say("a", "p2", true, { by: "Tess", when: new Date("2026-12-20T10:00:00Z") });
            await kept.say("a", "p3", true, { by: "Tess", when: new Date("2026-12-21T10:00:00Z") });
            assert.deepEqual(await new GatesSaid(path.join(folder, GATES_FILE)).of("a"), { p2: { by: "Tess", when: "2026-12-20T10:00:00.000Z" }, p3: { by: "Tess", when: "2026-12-21T10:00:00.000Z" } });
            assert.deepEqual(await kept.say("a", "p2", false), { p3: { by: "Tess", when: "2026-12-21T10:00:00.000Z" } });
            // (Another gate's sayings are its own)
            await kept.say("b", "p2", true, { by: "Tess" });
            assert.deepEqual(Object.keys(await kept.of("a")), ["p3"]);
            assert.deepEqual(Object.keys(await kept.of("b")), ["p2"]);
        } finally {
            await rm(folder, { recursive: true, force: true });
        }
    });
});
