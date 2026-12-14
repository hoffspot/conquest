// The nightly shadow soaks, counted (scripts/shadow-nights.js; .github/workflows/scale.yml's
// `shadow` job; generated/multiplayer_scaling_plan.md, gate (a): seven nights running and 100
// bot-hours of shadow with nothing differing).
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { nightOf, nightsOf, SHADOW_NIGHTS, summaryOf } from "../scripts/shadow-nights.js";
import { GATE_A } from "../server/access/gate.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = promisify(execFile);

// A soak's report as scripts/server-soak.js writes one of shadows
const report = ({ players = 8, minutes = 110, compared = 900000, differences = 0, failures = [] } = {}) => ({ minutes, shadows: { players, frames: compared + 40, compared, late: 40, differences }, failures });
const night = (date, given) => nightOf(report(given), { date });
const day = (k) => new Date(Date.UTC(2026, 11, 14 + k)).toISOString().slice(0, 10);

describe("a night of the shadow soak (scripts/shadow-nights.js nightOf)", () => {
    it("is its shadows' minutes as bot-hours, and passed only if the soak did with frames held and none differing", () => {
        assert.deepEqual(nightOf(report(), { date: "2026-12-14", run: "7", sha: "abc" }), { date: "2026-12-14", run: "7", sha: "abc", players: 8, minutes: 110, frames: 900040, compared: 900000, differences: 0, hours: 14.67, passed: true });
        assert.equal(night("2026-12-14", { differences: 2, failures: ["differed"] }).passed, false);
        assert.equal(night("2026-12-14", { compared: 0 }).passed, false, "none held is none proved");
        assert.equal(night("2026-12-14", { failures: ["someone was sent out"] }).passed, false);

        // (No report: it couldn't be played)
        const none = nightOf(null, { date: "2026-12-14" });

        assert.deepEqual([none.passed, none.differences, none.hours], [false, null, 0]);
        assert.equal(nightOf({ minutes: 10, failures: [] }, { date: "2026-12-14" }).passed, false, "a soak that wasn't of shadows");
    });
});

describe("the nights, counted (scripts/shadow-nights.js nightsOf)", () => {
    it("asks what gate (a) asks, which seven nights of the workflow's soak come to", () => {
        assert.deepEqual([SHADOW_NIGHTS.nights, SHADOW_NIGHTS.botHours], [GATE_A.nights, GATE_A.botHours]);

        const week = Array.from({ length: 7 }, (_, k) => night(day(k)));
        const counted = nightsOf(week);

        assert.deepEqual([counted.running, counted.since, counted.latest, counted.met], [7, day(0), day(6), true]);
        assert.ok(counted.hours >= 100 && counted.hours < 103, String(counted.hours));
        assert.equal(nightsOf(week.slice(1)).met, false, "six nights");
        assert.equal(nightsOf(Array.from({ length: 7 }, (_, k) => night(day(k), { minutes: 10 }))).met, false, "seven nights of too few hours");
        assert.deepEqual(nightsOf([]), { running: 0, hours: 0, since: null, latest: null, met: false, days: 0 });
        assert.equal(nightsOf(null).running, 0);
    });

    it("counts the days in a row up to the latest: one that didn't pass ends them, and so does a day with none", () => {
        const nights = Array.from({ length: 7 }, (_, k) => night(day(k)));

        // (The third night differed: four since)
        assert.equal(nightsOf(nights.map((one, k) => (k === 2 ? night(day(2), { differences: 1, failures: ["x"] }) : one))).running, 4);
        // (The fourth night had none: three since)
        assert.deepEqual([nightsOf(nights.filter((_, k) => k !== 3)).running, nightsOf(nights.filter((_, k) => k !== 3)).since], [3, day(4)]);
        // (The latest didn't pass: none running)
        assert.equal(nightsOf([...nights, night(day(7), { compared: 0 })]).running, 0);
        // (Two the same day, by hand and by the clock: one day, both their hours; one of them failing fails the day)
        assert.deepEqual([nightsOf([night(day(0)), night(day(0), { minutes: 10 })]).running, nightsOf([night(day(0)), night(day(0), { minutes: 10 })]).hours], [1, 16]);
        assert.equal(nightsOf([night(day(0)), night(day(0), { differences: 3 })]).running, 0);
        // (In whatever order they're kept)
        assert.equal(nightsOf([...nights].reverse()).running, 7);
    });

    it("says tonight's and what they come to in the run's summary", () => {
        const week = Array.from({ length: 7 }, (_, k) => night(day(k)));

        assert.match(summaryOf(week[6], nightsOf(week)), /8 shadows for 110 minutes \(14\.67 bot-hours\): 900000 frames held to their copies, 0 differences\. \*\*Passed\.\*\*/);
        assert.match(summaryOf(week[6], nightsOf(week)), /Nights running with nothing differing: \*\*7\*\* \(since 2026-12-14\), \*\*102\.69 bot-hours\*\*/);
        assert.match(summaryOf(week[6], nightsOf(week)), /\*\*met\*\*\. Say so on the server's admin page/);
        assert.match(summaryOf(nightOf(null, { date: day(0) }), nightsOf([])), /the soak couldn't be played\. \*\*Not passed\.\*\*[^]*not yet\./);
    });
});

describe("the ledger, kept (scripts/shadow-nights.js, as the workflow runs it)", () => {
    it("adds tonight's to the nights before and writes what they come to; read-only, says it and writes nothing", async () => {
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-nights-"));
        const [ledger, soak, summary] = ["kept/ledger.json", "report.json", "summary.md"].map((name) => path.join(folder, name));
        const script = path.join(ROOT, "scripts", "shadow-nights.js");

        try {
            await writeFile(soak, JSON.stringify(report()));
            await run(process.execPath, [script, "--ledger", ledger, "--report", soak, "--date", day(0), "--run", "11", "--sha", "abc", "--summary", summary]);
            await run(process.execPath, [script, "--ledger", ledger, "--report", soak, "--date", day(1), "--run", "12", "--sha", "def"]);

            const kept = JSON.parse(await readFile(ledger, "utf8"));

            assert.deepEqual(kept.nights.map(({ date, run: id, passed }) => [date, id, passed]), [[day(0), "11", true], [day(1), "12", true]]);
            assert.deepEqual([kept.running, kept.hours, kept.met], [2, 29.34, false]);
            assert.match(await readFile(summary, "utf8"), /### Shadow soak[^]*Nights running with nothing differing: \*\*1\*\*/);

            // (A pull request's: counted with what's kept, and nothing written; and with no report, not passed)
            const { stdout } = await run(process.execPath, [script, "--ledger", ledger, "--report", path.join(folder, "none.json"), "--date", day(2), "--read-only"]);

            assert.match(stdout, /couldn't be played[^]*Nights running with nothing differing: \*\*0\*\*/);
            assert.equal(JSON.parse(await readFile(ledger, "utf8")).nights.length, 2);
        } finally {
            await rm(folder, { recursive: true, force: true });
        }
    });

    it("is what the nightly workflow's shadow job plays and keeps, for long enough that seven nights are the gate's hours", async () => {
        const workflow = await readFile(path.join(ROOT, ".github", "workflows", "scale.yml"), "utf8");
        const job = workflow.slice(workflow.indexOf("\n  shadow:\n"));

        assert.match(job, /npm run soak:server -- --minutes "\$MINUTES_SHADOWED" --players \$\{\{ github\.event_name == 'pull_request' && '2' \|\| '8' \}\} --shadow --dungeon --untimed --seed "\$SEED" --out test-results\/shadow-nights\/report\.json/);
        assert.match(job, /node scripts\/shadow-nights\.js --ledger test-results\/shadow-nights\/ledger\.json --report test-results\/shadow-nights\/report\.json/);
        assert.match(job, /name: shadow-nights\n\s+path: test-results\/shadow-nights\/ledger\.json/);
        assert.match(job, /gh run download "\$run" --repo "\$GITHUB_REPOSITORY" --name shadow-nights/);
        assert.match(job, /actions: read/);

        const minutes = Number(workflow.match(/MINUTES_SHADOWED: .*\|\| '(\d+)'\) \}\}/)[1]);

        assert.ok((8 * minutes * SHADOW_NIGHTS.nights) / 60 >= SHADOW_NIGHTS.botHours, `${minutes} minutes a night`);
        assert.ok(Number(job.match(/timeout-minutes: (\d+)/)[1]) > minutes + 20);
        // (The other job's soaks are as they were: the thin players' writes where it always did)
        assert.equal(workflow.match(/npm run soak:server -- /g).length, 2);
    });
});
