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
import { conditionOf, GATE_A, GATE_A_CONDITIONS, GATE_A_TESTS, GATE_A_WAIVED, GATE_B, GATE_B_CONDITIONS, GATE_B_TESTS, GATE_KINDS, gateA, gateB, KB, onMac } from "../server/access/gate.js";
import { publicReady } from "../server/access/cap.js";
import { OFFSITE } from "../server/offsite.js";
import { RESTORE_DRILLS } from "../server/restoredrills.js";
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
    it("are the plan's, each of a kind: read from a test the server has, held by a test that's there, the keeper's to say, or waived by the owner", () => {
        assert.deepEqual(GATE_A_CONDITIONS.map(({ id }) => id), ["stage1", "shadow", "feed-cost", "shadow-reports", "welcome", "forecast", "browser", "refusal", "far-door", "nights", "kill-switch", "rollback-mac", "rollback-linux", "p2", "p3", "p4", "p5"]);
        assert.deepEqual(GATE_A, { viewsMs: 0.5, viewsBytes: 20480, nights: 7, botHours: 100, reportDays: 7 });

        for (const condition of GATE_A_CONDITIONS) {
            assert.ok(GATE_KINDS.includes(condition.kind) && condition.what, condition.id);

            if (condition.kind === "build") {
                assert.ok(existsSync(path.join(ROOT, condition.held)), `${condition.held} is there`);
            }

            if (condition.test) {
                assert.ok(serverTest(condition.test), `${condition.test} is one of the server's tests`);
            }

            if (condition.kind === "said" || condition.kind === "waived") {
                assert.ok(condition.how, `${condition.id} says how it's done`);
            }

            assert.equal(condition.kind === "waived", condition.waived === GATE_A_WAIVED, `${condition.id}: one waived says whose ruling`);
        }

        assert.equal(GATE_A_WAIVED, "Waived by the owner, 26 December 2026");

        assert.equal(conditionOf("a", "nights").kind, "said");
        // (Waived by the owner, 26 December 2026: still a condition, under its own id, and says how it was to be done)
        assert.equal(conditionOf("a", "p4").kind, "waived");
        assert.equal(conditionOf("a", "nothing"), null);
        assert.equal(conditionOf("b", "p4"), null, "(a gate's conditions are its own)");
        assert.equal(conditionOf("c", "p4"), null);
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
        assert.deepEqual(gate.conditions.filter(({ met }) => met).map(({ id }) => id), ["shadow-reports", "welcome", "forecast", "browser", "refusal", "far-door", "kill-switch", "rollback-mac", "rollback-linux", "p2", "p3", "p4", "p5"]);
        assert.deepEqual([gate.met, gate.of], [13, 17]);
        // (The owner's ruling of 26 December 2026: the rehearsals and the phone checkpoints waived, each saying so; the nights are still the keeper's to say)
        assert.deepEqual(GATE_A_CONDITIONS.filter(({ kind }) => kind === "waived").map(({ id }) => id), ["kill-switch", "rollback-mac", "rollback-linux", "p2", "p3", "p4", "p5"]);
        assert.equal(one(gate, "p2").why, `${GATE_A_WAIVED}.`);
        assert.match(one(gate, "stage1").why, /Not run here yet/);
        assert.match(one(gate, "nights").why, /Yours to do/);
        assert.match(one(gate, "forecast").why, /test\/forecast\.test\.js/);
        // (Not looked at is not none)
        assert.equal(one(gateA(), "shadow-reports").met, false);
    });

    it("reads Stage 1's gate from its latest run, and only a Mac's", () => {
        const met = [["The gate", "met"], ["Lines judged", "6"]];

        assert.equal(one(gateA({ results: [result("load-gate", met)] }), "stage1").met, true);
        // (And what its regression was held to said with it: this computer's first gate run, kept)
        assert.match(one(gateA({ results: [result("load-gate", [...met, ["The baseline", "this run, kept as this computer's first"]])] }), "stage1").why, /^Met on this Mac \(.*\); its baseline: this run, kept as this computer's first\.$/);
        assert.equal(onMac({ machine: MAC }) && !onMac({ machine: LINUX }) && !onMac({}), true);

        const elsewhere = one(gateA({ results: [result("load-gate", met, { machine: LINUX })] }), "stage1");

        assert.equal(elsewhere.met, false);
        assert.match(elsewhere.why, /this isn't the Mac/);

        // (The latest is the one read: a miss after a pass is a miss; one stopped isn't a run)
        assert.equal(one(gateA({ results: [result("load-gate", [["The gate", "not met"]], { verdict: "fail" }), result("load-gate", met)] }), "stage1").met, false);
        assert.equal(one(gateA({ results: [result("load-gate", [], { verdict: "stopped" }), result("load-gate", met)] }), "stage1").met, true);
        assert.match(one(gateA({ results: [result("load-gate", [["The gate", "not the gate's runs"]])] }), "stage1").why, /not the gate's runs/);
    });

    it("reads the shadow soak: nothing differing in frames that were held", () => {
        const clean = gateA({ results: [shadowed(0, 90000, 0.43, 5123)] });

        assert.equal(one(clean, "shadow").met, true);
        assert.match(one(clean, "shadow").why, /Nothing differed in 90000 frames/);

        const differed = gateA({ results: [shadowed(3, 90000, 0.43, 5123, { verdict: "fail" })] });

        assert.equal(one(differed, "shadow").met, false);
        assert.match(one(differed, "shadow").why, /3 differences/);
        // (None held is none proved)
        assert.equal(one(gateA({ results: [shadowed(0, 0, 0.43, 5123)] }), "shadow").met, false);
    });

    it("reads the view feed's cost from the flat-out measure, never the shadow soak's (the owner's ruling, 25 December 2026)", () => {
        const flat = (ms, bytes) => result(GATE_A_TESTS.feed, [["Players", "8"], ["Views, a step, flat out", `${ms} ms`], ["Views sent to each player", `${bytes} bytes a second`]], { verdict: "noted" });

        assert.equal(GATE_A_TESTS.feed, "view-budget");
        assert.equal(conditionOf("a", "feed-cost").test, "view-budget");
        assert.equal(GATE_A_CONDITIONS.some(({ id }) => id === "dark-cost"), false, "(an id not used again)");

        const cheap = one(gateA({ results: [flat(0.091, 3302)] }), "feed-cost");

        assert.equal(cheap.met, true);
        assert.match(cheap.why, /0\.091 ms a step flat out and 3\.2 KB a second/);
        // (Over either number is over; one that says neither, or none run, isn't met)
        assert.equal(one(gateA({ results: [flat(0.61, 5123)] }), "feed-cost").met, false);
        assert.equal(one(gateA({ results: [flat(0.5, 20480)] }), "feed-cost").met, true);
        assert.equal(one(gateA({ results: [flat(0.4, 20481)] }), "feed-cost").met, false);
        assert.equal(one(gateA({ results: [result(GATE_A_TESTS.feed, [])] }), "feed-cost").met, false);
        assert.match(one(gateA({ results: [] }), "feed-cost").why, /The view feed, flat out/);
        // (A shadow soak's own figure for its views decides nothing of it, dear or cheap)
        assert.equal(one(gateA({ results: [shadowed(0, 90000, 0.2, 5123)] }), "feed-cost").met, false);
        assert.equal(one(gateA({ results: [shadowed(0, 90000, 0.77, 5123), flat(0.091, 3302)] }), "feed-cost").met, true);
    });

    it("counts a player's game's report of a shadow differing against it", () => {
        const reported = one(gateA({ shadowReports: 2 }), "shadow-reports");

        assert.equal(reported.met, false);
        assert.match(reported.why, /2 reported/);
    });

    it("is met when everything read is, and the keeper's said the rest is done", () => {
        const said = Object.fromEntries(SAID.map((id) => [id, { by: "the server's admin", when: "2026-12-20T10:00:00.000Z" }]));
        const results = [result("load-gate", [["The gate", "met"]]), shadowed(0, 90000, 0.43, 5123), result(GATE_A_TESTS.feed, [["Views, a step, flat out", "0.091 ms"], ["Views sent to each player", "3302 bytes a second"]], { verdict: "noted" })];
        const gate = gateA({ results, shadowReports: 0, said });

        // (The nights are all that's left for the keeper to say, since the owner's ruling of 26 December 2026)
        assert.deepEqual(SAID, ["nights"]);
        assert.deepEqual([gate.ready, gate.met, gate.of], [true, 17, 17]);
        assert.deepEqual(one(gate, "nights").said, { by: "the server's admin", when: "2026-12-20T10:00:00.000Z" });
        assert.match(one(gate, "nights").why, /Said done by the server's admin, 2026-12-20/);
        // (One taken back, or one that isn't a saying, and it isn't)
        assert.equal(gateA({ results, shadowReports: 0, said: { ...said, nights: undefined } }).ready, false);
        assert.equal(gateA({ results, shadowReports: 0, said: { ...said, nights: true } }).ready, false);
        // (One waived is met whatever's said of it, and carries no saying)
        assert.deepEqual([one(gate, "p5").met, one(gate, "p5").said, one(gate, "p5").why], [true, undefined, `${GATE_A_WAIVED}.`]);
        assert.equal(one(gateA({ said: { p5: { by: "x", when: "2026-12-20T10:00:00.000Z" } } }), "p5").why, `${GATE_A_WAIVED}.`);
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

// A performance run as the server keeps one (server/performance.js), the gate's soak unless said otherwise
const run = ({ players = 20, minutes = 120, fights = true, verdict = "pass", machine = MAC, p99 = [12, 30, 41], mean = 9000, most = 14000, worst = 21000 } = {}) => ({ id: "r", options: { players, minutes, fights, oneTown: false, feedThread: "world" }, verdict, machine, started: "2026-12-20T01:00:00.000Z", version: "2.0.2400", statistics: { minutes: p99.map((each, minute) => ({ minute, p99: each })), viewers: { bytesASecond: mean, most, ...(worst === null ? {} : { worstSecond: worst }) } } });
const NOW = Date.parse("2026-12-20T12:00:00Z");
// Everything gate (b) reads, as a server that's ready has it
const ready = (more = {}) => ({
    gateA: true,
    nanny: { ready: true, missing: [] },
    contact: "keeper@example.invalid",
    internet: { on: true, direct: false, tunneled: true },
    retention: { fresh: true },
    offsite: { set: true, last: { at: "2026-12-20T10:00:00.000Z" }, failed: null },
    restore: { verified: "2026-12-18T03:00:00.000Z", last: { ok: true } },
    results: [result(GATE_B_TESTS.drain, []), result(GATE_B_TESTS.trades, []), result(GATE_B_TESTS.storm, [])],
    runs: [run()],
    canary: { hours: 12.5, again: 9, since: "2026-12-15T02:00:00.000Z" },
    said: Object.fromEntries(GATE_B_CONDITIONS.filter(({ kind }) => kind === "said").map(({ id }) => [id, { by: "the server's admin", when: "2026-12-20T10:00:00.000Z" }])),
    now: NOW,
    ...more,
});

describe("gate (b)'s conditions (server/access/gate.js GATE_B_CONDITIONS)", () => {
    it("are the plan's for the cap past 8 on a public world, each of a kind, with ids that aren't gate (a)'s", () => {
        assert.deepEqual(GATE_B_CONDITIONS.map(({ id }) => id), ["gate-a", "nanny", "contact", "front", "retention", "drain", "offsite", "restore", "trades", "soak-steps", "soak-bytes", "soak-mac", "storm", "canary-hours", "canary-resends", "public-built", "shared", "ledger", "duplication", "hardening", "queue", "soak-front", "stage2", "alerts", "rehearsal", "legal", "p6"]);
        assert.deepEqual(GATE_B_CONDITIONS.filter(({ id }) => conditionOf("a", id)), []);
        // (The first tier past 8, its soak at 1.25 times it; and how fresh is as the server's own alerts hold)
        assert.deepEqual([GATE_B.cap, GATE_B.soakPlayers, GATE_B.stepMs, GATE_B.meanBytes, GATE_B.mostBytes], [16, 20, 50, 20480, 30720]);
        // (A KB as the soaks count one: a run isn't 30.0 in its own report and 30.7 here)
        assert.equal(KB, 1024);
        assert.deepEqual([GATE_B.offsiteFresh, GATE_B.restoreFresh], [OFFSITE.stale, RESTORE_DRILLS.stale]);

        for (const condition of GATE_B_CONDITIONS) {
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
    });
});

describe("gate (b), told (server/access/gate.js gateB)", () => {
    it("is not met by a server told nothing: only what the build holds; and raises no cap however it's met", () => {
        const gate = gateB();

        assert.deepEqual(gate.conditions.filter(({ met }) => met).map(({ id }) => id), ["public-built", "shared", "ledger", "duplication", "hardening", "queue"]);
        assert.deepEqual([gate.ready, gate.met, gate.of], [false, 6, 27]);

        const met = gateB(ready());

        assert.deepEqual([met.ready, met.met, met.of], [true, 27, 27]);
        // (The cap's rule is another's, and still says no: access/cap.js, the plan's 3-37)
        assert.equal(publicReady().ready, false);
    });

    it("reads how the server's set and kept: gate (a), Nanny Mode, its contact, its front, retention, the off-site set and the restore drill", () => {
        const lacks = (more, id) => one(gateB(ready(more)), id);

        assert.match(lacks({ gateA: false }, "gate-a").why, /Not yet/);
        assert.deepEqual([lacks({ nanny: { ready: false, missing: ["Nanny Mode is off: turn it on in Settings.", "Its list is due a review."] } }, "nanny").met, lacks({ nanny: { ready: false, missing: ["Nanny Mode is off: turn it on in Settings.", "Its list is due a review."] } }, "nanny").why], [false, "Nanny Mode is off: turn it on in Settings. Its list is due a review."]);
        assert.equal(lacks({ contact: "  " }, "contact").met, false);
        // (A port of its own opened to the internet is no front, tunnel or none)
        assert.match(lacks({ internet: { on: true, direct: true, tunneled: true } }, "front").why, /a port of its own/);
        assert.match(lacks({ internet: { on: true, direct: false, tunneled: false } }, "front").why, /No tunnel/);
        assert.match(lacks({ internet: { on: false, direct: false, tunneled: false } }, "front").why, /isn't let in at all/);
        assert.equal(lacks({ retention: { fresh: false } }, "retention").met, false);
        assert.match(lacks({ offsite: { set: false } }, "offsite").why, /No bucket/);
        assert.match(lacks({ offsite: { set: true, last: { at: "2026-12-20T10:00:00.000Z" }, failed: { at: "x", why: "the bucket said no" } } }, "offsite").why, /the bucket said no/);
        assert.match(lacks({ offsite: { set: true, last: { at: "2026-12-20T05:00:00.000Z" }, failed: null } }, "offsite").why, /more than six hours ago/);
        assert.match(lacks({ offsite: { set: true, last: null, failed: null } }, "offsite").why, /None has been sent/);
        assert.match(lacks({ restore: { verified: null, last: null } }, "restore").why, /never been proved/);
        assert.match(lacks({ restore: { verified: "2026-12-01T03:00:00.000Z", last: { ok: true } } }, "restore").why, /more than 8 days ago/);
        assert.match(lacks({ restore: { verified: "2026-12-18T03:00:00.000Z", last: { ok: false } } }, "restore").why, /last drill failed/);
    });

    it("reads the drills from the server's tests, and the soak from its performance runs: the latest of 20 or more with fights, on the Mac for two hours", () => {
        const lacks = (more, id) => one(gateB(ready(more)), id);

        assert.match(lacks({ results: [] }, "drain").why, /Not run here yet: Server tests, Drain and restart drill/);
        assert.equal(lacks({ results: [result(GATE_B_TESTS.drain, [], { verdict: "fail" }), result(GATE_B_TESTS.trades, [])] }, "drain").met, false);
        assert.equal(lacks({ results: [result(GATE_B_TESTS.drain, [])] }, "trades").met, false);

        assert.match(lacks({ runs: [] }, "soak-steps").why, /Not played here yet: Performance, 20 players or more, starting fights/);
        // (Too few, or no fights, isn't the gate's soak; one stopped isn't a run)
        assert.equal(lacks({ runs: [run({ players: 16 }), run({ fights: false }), run({ verdict: "stopped" })] }, "soak-steps").met, false);
        assert.equal(lacks({ runs: [run({ verdict: "stopped" }), run()] }, "soak-steps").met, true);
        assert.match(lacks({ runs: [run({ p99: [12, 50, 20] })] }, "soak-steps").why, /worst minute's 99th percentile 50 ms/);
        assert.equal(lacks({ runs: [run({ p99: [12, 50, 20] })] }, "soak-steps").met, false);
        assert.equal(lacks({ runs: [run({ verdict: "fail" })] }, "soak-steps").met, false);
        assert.equal(lacks({ runs: [run({ p99: [] })] }, "soak-steps").met, false, "no minute said is none proved");

        assert.match(one(gateB(ready()), "soak-bytes").why, /8\.8 KB a second each on the mean, 20\.5 KB in anyone's worst second/);
        assert.equal(lacks({ runs: [run({ mean: 20481 })] }, "soak-bytes").met, false);
        assert.equal(lacks({ runs: [run({ worst: 30721 })] }, "soak-bytes").met, false);
        assert.equal(lacks({ runs: [run({ mean: 20480, worst: 30720 })] }, "soak-bytes").met, true);
        // (The Mac's run of 18 December: 30,696 bytes in the worst second, 30.0 KB as its own report says)
        assert.equal(lacks({ runs: [run({ mean: 5178, worst: 30696 })] }, "soak-bytes").met, true);
        assert.match(lacks({ runs: [run({ mean: 5178, worst: 30696 })] }, "soak-bytes").why, /5\.1 KB a second each on the mean, 30\.0 KB in anyone's worst second/);
        // (The dearest player's mean isn't the line: a client's worst second is)
        assert.equal(lacks({ runs: [run({ most: 30721 })] }, "soak-bytes").met, true);
        // (A run kept from before a worst second was measured proves nothing of it)
        assert.equal(lacks({ runs: [run({ worst: null })] }, "soak-bytes").met, false);
        assert.match(lacks({ runs: [run({ worst: null })] }, "soak-bytes").why, /from before a client's worst second was measured: play it again/);

        assert.equal(lacks({ runs: [run({ minutes: 30 })] }, "soak-mac").met, false);
        assert.match(lacks({ runs: [run({ machine: LINUX })] }, "soak-mac").why, /120 minutes, and not on a Mac/);
        // (And what such a soak says of its steps and bytes is still read off another machine)
        assert.equal(lacks({ runs: [run({ machine: LINUX, minutes: 6 })] }, "soak-steps").met, true);
    });

    it("reads the join storm from its server test, and the canary from the server's own count", () => {
        const lacks = (more, id) => one(gateB(ready(more)), id);

        assert.deepEqual(["storm", "canary-hours", "canary-resends"].map((id) => conditionOf("b", id).kind), ["read", "read", "read"]);
        assert.equal(conditionOf("b", "storm").test, "storm-view");
        assert.equal(lacks({}, "storm").met, true);
        assert.match(lacks({ results: [] }, "storm").why, /Not run here yet: Server tests, Join storm into a replicated world/);
        assert.equal(lacks({ results: [result(GATE_B_TESTS.storm, [], { verdict: "fail" })] }, "storm").met, false);

        assert.match(lacks({}, "canary-hours").why, /12\.5 player-hours counted since 2026-12-15/);
        assert.equal(lacks({}, "canary-hours").met, true);
        assert.equal(lacks({ canary: { hours: 9.99, again: 0 } }, "canary-hours").met, false);
        assert.equal(lacks({ canary: null }, "canary-hours").met, false);

        assert.match(lacks({}, "canary-resends").why, /9 sent again in 12\.5 player-hours counted since 2026-12-15: 0\.72 a player-hour\./);
        assert.equal(lacks({}, "canary-resends").met, true);
        assert.equal(lacks({ canary: { hours: 12, again: 12 } }, "canary-resends").met, true);
        assert.equal(lacks({ canary: { hours: 12, again: 13 } }, "canary-resends").met, false);
        // (Too few hours for a rate to mean anything: not met, and it says when it's judged)
        assert.equal(lacks({ canary: { hours: 2, again: 0 } }, "canary-resends").met, false);
        assert.match(lacks({ canary: { hours: 2, again: 0 } }, "canary-resends").why, /judged at 10 player-hours/);
        assert.match(lacks({ canary: null }, "canary-resends").why, /No one's played in a replicated world here yet/);
        // (What its keeper said of them before they were read counts for nothing now)
        assert.equal(lacks({ canary: null, said: { "canary-hours": { by: "x", when: "2026-12-20T10:00:00.000Z" } } }, "canary-hours").met, false);
    });

    it("takes its keeper's word for the rest, one at a time", () => {
        const told = ready();

        delete told.said.rehearsal;

        const gate = gateB(told);

        assert.deepEqual([gate.ready, gate.met], [false, 26]);
        assert.match(one(gate, "rehearsal").why, /Yours to do/);
        assert.match(one(gate, "legal").why, /Said done by the server's admin, 2026-12-20/);
    });
});
