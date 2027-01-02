// The server's own tests, run from its admin page's Server tests (docs/SERVER.md *Server tests*):
// the suites that judge a world server on the computer it runs on, each played in a process of
// its own (never in the server's), one after another, with what each said and measured kept as
// a result to read, compare and copy out as plain text. They're the server's side of what the
// game's debug overlay runs on a device (client/js/app/devicetests.js).
//
// The suites (SERVER_TESTS), by group:
//   Load     scripts/load.js: the world authority's load (the scaling plan's 0-11, 1-14). A quick
//            look, the baseline table (8, 25, 50 and 100 players), and Stage 1's gate.
//   Step     scripts/step-budget.js: every step of a world within its budget, judged.
//   Soak     scripts/server-soak.js: a second world server in a folder of its own with players in
//            Node, for 10 minutes, 30 minutes or 2 hours, one with 25 thin players besides, and one
//            with 300 more links held open (the plan's 6C-5);
//            scripts/view-soak.js: the same with every player playing from views alone.
//   Restart  scripts/drain-drill.js: 25 players given notice, drained, the server started again,
//            and how fast they're back with no character lost (the plan's 6C-3 gate);
//            scripts/trade-soak.js: players trading while the server's process is killed dead,
//            again and again, and nothing had twice (the plan's 6D-4).
//   Link     scripts/net-drill.js: players coming in and playing as a phone does, over links that
//            are far, thin, held up, cut, dead without a word or asleep.
// SERVER_PACK is the ones run by "Run all in series".
//
// A test takes the computer's processors (a soak, most of them) while it runs: the worlds going
// are slower for it, and its numbers worse for them. So the page asks first when players are in,
// each result says who was in before, after and at the most, and while a test runs the live
// server's own state is sampled (its worlds' slowest steps, its memory, the machine's load) and
// kept with the result.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NET_VERSION } from "../client/js/core/netplay.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The scripts the tests play, in scripts/ (and the restore drill's, restoredrills.js): what a release of the server carries of them (scripts/build-mac-app.js copyServer). */
export const SERVER_TEST_SCRIPTS = Object.freeze(["load.js", "step-budget.js", "view-budget.js", "server-soak.js", "view-soak.js", "stage2.js", "drain-drill.js", "restore-drill.js", "trade-soak.js", "net-drill.js"]);

const walk = (players, seconds = 120) => ({ title: `${players} players spread, walking, ${seconds} s, seed 2`, script: "load.js", kind: "load", args: ["--players", players, "--layout", "spread", "--activity", "walk", "--seconds", seconds, "--seed", 2] });
const soak = (minutes, players, thin = 0) => ({ title: `${players} players${thin ? ` and ${thin} thin ones` : ""} for ${minutes} minutes`, script: "server-soak.js", kind: "soak", args: ["--minutes", minutes, "--players", players, ...(thin ? ["--thin", thin] : [])] });

/**
 * The tests: each its id, group, name on the page, what it's for (`about`), about how long it
 * takes (`minutes`), whether it passes or fails (`judged`; else its numbers are only noted) and
 * its runs ({ title, script (in scripts/), kind (how its report's read: numbersOf), args }).
 */
export const SERVER_TESTS = Object.freeze(
    [
        { id: "load-quick", group: "Load", label: "A quick look", about: "One short run of 8 players walking, to see that the load plays here.", minutes: 1, judged: false, runs: [walk(8, 20)] },
        { id: "load-table", group: "Load", label: "The baseline table", about: "8, 25, 50 and 100 players spread and walking, two minutes each: what a step costs and where, what each player's sent, memory.", minutes: 10, judged: false, runs: [8, 25, 50, 100].map((players) => walk(players)) },
        { id: "load-gate", group: "Load", label: "Stage 1's gate", about: "100 spread walking, 100 spread with fights, an invasion and night, and 8 spread, each on two seeds, with its verdict. The first run here that misses no line is kept as this computer's baseline, and every run after is held to it.", minutes: 15, judged: true, runs: [{ title: "Stage 1's gate: six runs and its verdict", script: "load.js", kind: "gate", args: ["--gate"] }] },
        { id: "step-budget", group: "Step", label: "The step budget", about: "A world stepped for a minute as a world server steps it: no step over its budget, and what counting one for the metrics costs.", minutes: 2, judged: true, runs: [{ title: "A world's steps for 60 s, seed 2", script: "step-budget.js", kind: "step", args: ["--seconds", 60] }] },
        { id: "view-budget", group: "Step", label: "The view feed, flat out", about: "A replicated world of 8 players playing from views alone, stepped as fast as this computer goes for three minutes of its time: what the view feed costs a step with the processor kept busy. A soak's world steps at its own pace in a thread that's idle most of the time, which some computers run slowly, so this is the number to compare between machines.", minutes: 1, judged: false, runs: [{ title: "8 players from views alone, flat out, 180 s, seed 2", script: "view-budget.js", kind: "viewbudget", args: ["--players", 8, "--seconds", 180] }] },
        { id: "soak-10", group: "Soak", label: "Server soak, 10 minutes", about: "A second world server in a folder of its own, 4 players in Node each with a copy of the world: steps on time each minute, the world keeping its pace, everyone still in.", minutes: 11, judged: true, runs: [soak(10, 4)] },
        { id: "soak-thin", group: "Soak", label: "Server soak with a crowd, 10 minutes", about: "The same with 25 thin players besides (they hold no copy of the world): a world of 29.", minutes: 11, judged: true, runs: [soak(10, 4, 25)] },
        { id: "soak-sockets", group: "Soak", label: "Server soak with 300 links open, 3 minutes", about: "2 players in a world, and 300 more links to the play socket held open at once all the while: none refused, the server holding them all. What a Mac must take with its limit on open files.", minutes: 4, judged: true, runs: [{ title: "2 players and 300 links held open for 3 minutes", script: "server-soak.js", kind: "soak", args: ["--minutes", 3, "--players", 2, "--sockets", 300] }] },
        { id: "soak-30", group: "Soak", label: "Server soak, 30 minutes", about: "8 players for half an hour.", minutes: 31, judged: true, runs: [soak(30, 8)] },
        { id: "soak-120", group: "Soak", label: "Server soak, 2 hours", about: "8 players for two hours: the one that judges memory (flat after the first hour).", minutes: 121, judged: true, runs: [soak(120, 8)] },
        { id: "soak-view", group: "Soak", label: "Replicated-world soak, 10 minutes", about: "8 players playing from views alone (the netcode for worlds of more than 8): what the views cost a step, the bytes each is sent, everyone still in.", minutes: 11, judged: true, runs: [{ title: "8 players from views alone for 10 minutes", script: "view-soak.js", kind: "view", args: ["--minutes", 10, "--players", 8] }] },
        { id: "soak-shadow", group: "Soak", label: "Shadow soak, 10 minutes", about: "8 players in lockstep, each also sent its views and holding every frame to its own copy of the world: nothing may differ. Four of them run to the nearest dungeon, go in, and come out and go in again, so its floor and its door are held too. The views are made and counted, and no one plays from them: what they cost a step, dark. Gate (a) of the plan reads this one (The first replicated world, below).", minutes: 11, judged: true, runs: [{ title: "8 players, each a shadow, four into a dungeon, for 10 minutes", script: "server-soak.js", kind: "soak", args: ["--minutes", 10, "--players", 8, "--shadow", "--dungeon"] }] },
        { id: "storm-view", group: "Soak", label: "Join storm into a replicated world", about: "Twice over, 20 players saying hello to a replicated world within a second, one already in it. First 20 who were in it and went out; then 20 strangers, let in at the door and never yet in the world, so the ground they come to hasn't been made for them. No step of the world's may take more than its 50 ms as they come in, and each must be sent their view. Gate (b) reads it.", minutes: 6, judged: true, runs: [{ title: "20 players back into a replicated world within a second", script: "view-soak.js", kind: "view", args: ["--minutes", 1, "--players", 21, "--storm"] }, { title: "20 strangers into a replicated world within a second", script: "view-soak.js", kind: "view", args: ["--minutes", 1, "--players", 21, "--storm", "--strangers"] }] },
        { id: "drain-drill", group: "Restart", label: "Drain and restart drill", about: "25 players given 20 seconds' notice, drained, the server started again: back within 30 s at the 95th percentile, as who they were, no character lost.", minutes: 2, judged: true, runs: [{ title: "25 players, 20 seconds' notice, a restart", script: "drain-drill.js", kind: "drill", args: [] }] },
        { id: "trade-soak", group: "Restart", label: "Trading while the server's killed", about: "A second world server in a folder of its own, keeping its worlds in its database too, with 4 players passing gold back and forth; its process killed dead 6 times with no warning and started again. Each time, and at the end, the heroes it kept have all their gold between them and no more: nothing had twice, nothing lost, everyone back.", minutes: 3, judged: true, runs: [{ title: "4 players trading, the server killed 6 times, 20 s apart", script: "trade-soak.js", kind: "trade", args: ["--players", 4, "--kills", 6, "--every", 20] }] },
        { id: "drill-net", group: "Link", label: "Network drill", about: "Players coming into a world and playing it as a phone does, each over a link of their own: far away, thin, held up for a moment again and again, cut off, dead without a word, or the phone asleep, while coming in too. Thirteen scenarios in a replicated world and again in lockstep, then five minutes of anything at any time in each: everyone in promptly, never left standing still, back after each, and where they should be.", minutes: 20, judged: true, runs: [...["replicated", "lockstep"].map((way) => ({ title: `The fourteen scenarios, ${way}`, script: "net-drill.js", kind: "net", args: ["--netcode", way, "--together", 2] })), ...["replicated", "lockstep"].map((way) => ({ title: `Anything at any time for 5 minutes, 4 players, ${way}`, script: "net-drill.js", kind: "net", args: ["--netcode", way, "--chaos", 5, "--players", 4] }))] },
    ].map((test) => Object.freeze({ ...test, runs: Object.freeze(test.runs) })),
);

/** The tests "Run all in series" plays, in order (the two long soaks are run by themselves). */
export const SERVER_PACK = Object.freeze(["step-budget", "load-table", "load-gate", "soak-10", "soak-thin", "soak-view", "drain-drill"]);

/** How a result ended: passed or failed (a judged test), its numbers noted (one that isn't), stopped by hand, or it couldn't be played. */
export const SERVER_VERDICTS = Object.freeze(["pass", "noted", "stopped", "fail", "error"]);

/** How often the live server's looked at while a test runs (`sample`, ms); and the most kept of what a run said, and of a whole result's text (characters). */
export const SERVER_TESTING = Object.freeze({ sample: 15000, said: 60000, text: 120000 });

/**
 * The file, in the server's data folder, of Stage 1's gate's baseline on this computer: the
 * first gate run here that missed no line, which every run after is held to (scripts/load.js
 * --baseline-kept).
 */
export const GATE_BASELINE_FILE = "gate-baseline.json";

/** The test called `id`, or null. */
export const serverTest = (id) => SERVER_TESTS.find((test) => test.id === id) ?? null;

const ms = (value, digits = 1) => (Number.isFinite(value) ? `${value.toFixed(digits)} ms` : "?");
const mb = (bytes) => (Number.isFinite(bytes) ? `${Math.round(bytes / 2 ** 20)} MB` : "?");
const seconds = (value) => (Number.isFinite(value) ? `${(value / 1000).toFixed(1)} s` : "?");
const percent = (share) => (Number.isFinite(share) ? `${(share * 100).toFixed(1)}%` : "?");

/**
 * The numbers worth a line from a run's report (`report`: what its script wrote, by `kind`), as
 * [what, how much] pairs in words: what the page's table and the copied text show of it. Nothing
 * of a report that isn't shaped as its script writes it.
 */
export function numbersOf(kind, report) {
    const is = (value) => value !== null && typeof value === "object";

    if (!is(report)) {
        return [];
    }

    try {
        switch (kind) {
            case "load":
                return [
                    ["Players", String(report.run?.players ?? "?")],
                    ["Step, mean", ms(report.steps?.wall?.mean, 2)],
                    ["Step, 99th percentile", ms(report.steps?.wall?.p99)],
                    ["Step, worst", ms(report.steps?.wall?.worst)],
                    ["Late steps", String(report.steps?.late ?? "?")],
                    ["Pace kept", percent(report.steps?.pace)],
                    ["Sent to each player", Number.isFinite(report.bytes?.perPeer?.mean) ? `${Math.round(report.bytes.perPeer.mean)} bytes a second` : "?"],
                    // (The load's report says its memory in megabytes already: scripts/load.js)
                    ["Heap at the most", Number.isFinite(report.memory?.heapMost) ? `${Math.round(report.memory.heapMost)} MB` : "?"],
                ];
            case "gate":
                return [
                    ["The gate", report.met === true ? "met" : report.failed ? "not met" : report.gate === false ? "not the gate's runs" : "no line missed, but not called: there was no baseline to hold the regression to"],
                    ...(Array.isArray(report.rows) ? [["Lines judged", String(report.rows.length)]] : []),
                    // (What the regression was held to: this computer's first gate run, scripts/load.js --baseline-kept)
                    ...(report.baselineFirst ? [["The baseline", "this run, kept as this computer's first"]] : typeof report.baselineKept === "string" ? [["The baseline", `this computer's first gate run, of ${report.baselineKept.slice(0, 10)}`]] : []),
                ];
            case "step":
                return [
                    ["Steps", String(report.steps?.count ?? "?")],
                    ["Step, mean", ms(report.steps?.mean, 2)],
                    ["Step, 99th percentile", ms(report.steps?.p99)],
                    ["Step, worst", ms(report.steps?.worst)],
                    ["In the thread's own time, worst", ms(report.cpu?.worst)],
                    ["Steps over the budget", String(Array.isArray(report.over) ? report.over.length : "?")],
                    ["Heap", Number.isFinite(report.heap) ? `${report.heap} MB` : "?"],
                ];
            case "viewbudget":
                return [
                    ["Players", String(report.players ?? "?")],
                    ["Steps", String(report.steps ?? "?")],
                    ["Views, a step, flat out", ms(report.views?.ms, 3)],
                    ["Of the whole step", `${percent(report.views?.share)} of ${ms(report.step?.ms, 3)}`],
                    ["Views sent to each player", Number.isFinite(report.views?.bytesASecond) ? `${report.views.bytesASecond} bytes a second` : "?"],
                    ["Known of each", String(report.views?.known ?? "?")],
                    ["Faults in the players' mirrors", String(report.faults ?? "?")],
                ];
            case "soak":
            case "view":
                return [
                    ["Players", String((report.options?.players ?? 0) + (report.options?.thin ?? 0))],
                    ["Minutes", String(report.minutes ?? "?")],
                    // (A run no longer than its warming has no minute judged: its 0 isn't a time)
                    ["Steps' worst minute, 99th percentile", report.judged?.timed === 0 ? "not judged (no minute after its warming)" : ms(report.judged?.worstP99)],
                    ["Pace kept", percent(report.judged?.pace)],
                    ["World's memory at the end", mb(report.judged?.latest)],
                    ["Memory's growth after the first hour", report.judged?.settled ? percent(report.judged.growth) : "not judged (under an hour)"],
                    ...(report.sockets ? [["Links held open at once", `${report.sockets.most} of ${report.sockets.asked} (${report.sockets.refused} refused)`]] : []),
                    ...(Number.isFinite(report.views?.ms) ? [["Views, a step", ms(report.views.ms, 2)]] : []),
                    ...(Number.isFinite(report.views?.bytesASecond) ? [["Views sent to each player", `${Math.round(report.views.bytesASecond)} bytes a second`]] : []),
                    ...(report.storm ? [["Join storm", `${report.storm.back} of ${report.storm.players} back in`], ["Steps over 50 ms as they came in", `${report.storm.late} of ${report.storm.steps}`], ["From hello to a first frame", `${ms(report.storm.waits?.mean)} on the mean, ${ms(report.storm.waits?.longest)} at the longest`]] : []),
                    ...(report.shadows ? [["Frames held to a copy", String(report.shadows.compared ?? "?")], ["Shadow differences", String(report.shadows.differences ?? "?")]] : []),
                    ...(report.delves ? [["Into a dungeon", `${report.delves.reached} of ${report.delves.players} sent, ${report.delves.entered} goings in`], ["Frames held to a copy in a dungeon", String(report.delves.held ?? "?")]] : []),
                    ["Failures", String(Array.isArray(report.failures) ? report.failures.length : "?")],
                ];
            case "drill":
                return [
                    ["Players back", `${report.back ?? "?"} of ${report.options?.players ?? "?"}`],
                    ["Out of the world, median", seconds(report.times?.p50)],
                    ["Out of the world, 95th percentile", seconds(report.times?.p95)],
                    ["Out of the world, longest", seconds(report.times?.worst)],
                    ["The server down", seconds(report.restart)],
                    ["Failures", String(Array.isArray(report.failures) ? report.failures.length : "?")],
                ];
            case "net": {
                const players = report.runs.flatMap((run) => run.players);
                const most = (of) => seconds(Math.max(0, ...players.flatMap(of)));

                return [
                    ["Passed", `${report.runs.filter(({ failures }) => !failures.length).length} of ${report.runs.length}`],
                    ["Coming in, the longest", most(({ loads }) => loads)],
                    ["Welcome to first frame, the longest", most(({ firsts }) => firsts)],
                    ["Stood still on a good link, the longest", most(({ stillest }) => [stillest])],
                    ["Back after a bad one, the longest", most(({ back }) => [back])],
                    ...report.failures.map((text) => ["Failed", text]),
                ];
            }
            case "trade":
                return [
                    ["Players", String(report.options?.players ?? "?")],
                    ["The server killed", `${report.kills ?? "?"} times`],
                    ["Trades made", String(report.asked ?? "?")],
                    ["Trades in the ledger at the end", String(report.trades ?? "?")],
                    ["Put back with the world, as it was opened from a save", String(report.undone ?? "?")],
                    ["Gold kept at the end", Array.isArray(report.checks) && report.checks.length ? `${report.checks.at(-1).gold} between ${report.checks.at(-1).heroes} heroes` : "?"],
                    ["Failures", String(Array.isArray(report.failures) ? report.failures.length : "?")],
                ];
            default:
                return [];
        }
    } catch {
        return [];
    }
}

// One run: its script in a process of its own; what it said, and how it ended
function play(script, args, onChild) {
    return new Promise((resolve) => {
        const child = execFile(process.execPath, [script, ...args.map(String)], { maxBuffer: 2 ** 28, cwd: os.tmpdir() }, (error, out, said) => {
            resolve({ out: String(out ?? ""), said: String(said ?? ""), code: error ? (error.code ?? 1) : 0, killed: Boolean(error?.killed) });
        });

        onChild(child);
    });
}

// What the live server's like now, for a sample: { players, worlds, p99 (its worlds' slowest), rss, load }
const idle = () => ({ players: 0, worlds: 0, p99: 0, rss: process.memoryUsage().rss, load: os.loadavg()[0] });

// Every runner there is: a run still going when the server's process ends, ended with it
const runners = new Set();

process.once("exit", () => {
    for (const { child } of runners) {
        child?.kill();
    }
});

/** A result as the page's table shows it: everything but its text. */
export const summaryOf = ({ text: _text, ...rest }) => rest;

export class ServerTestRunner {
    /**
     * @param {object} [options]
     * @param {() => { players, worlds, p99, rss, load } | Promise<object>} [options.look] - How the live server is now.
     * @param {{ add: Function }} [options.store] - Where results are kept (storage/servertests.js).
     * @param {Function} [options.play] - Plays a run ((script, args, onChild) => Promise<{ out, said, code, killed }>): the tests' own.
     * @param {string} [options.scripts] - The folder the scripts are in.
     * @param {string} [options.kept] - The folder what a test keeps between runs is in (Stage 1's gate's baseline, GATE_BASELINE_FILE): none kept without it.
     * @param {() => number} [options.now]
     * @param {number} [options.sample] - How often the live server's looked at meanwhile (ms).
     */
    constructor({ look = idle, store = null, play: playing = play, scripts = path.join(ROOT, "scripts"), kept = null, now = Date.now, sample = SERVER_TESTING.sample } = {}) {
        Object.assign(this, { look, store, playing, scripts, kept, now, sample });

        /** What's going: { test, label, started, run, runs, title, by, pack, queue (the tests still to come), stopped }, or null. */
        this.state = null;

        /** The last result made, whole (with its text), whether or not it could be kept. */
        this.last = null;
        this.child = null;
        this.done = Promise.resolve();
        runners.add(this);
    }

    /** The tests there are, the pack, and what's going now (which test, which run of how many, what's still to come). */
    status() {
        const state = this.state;

        return {
            tests: SERVER_TESTS.map(({ id, group, label, about, minutes, judged, runs }) => ({ id, group, label, about, minutes, judged, runs: runs.length })),
            pack: { tests: [...SERVER_PACK], minutes: SERVER_PACK.reduce((sum, id) => sum + (serverTest(id)?.minutes ?? 0), 0) },
            going: Boolean(state),
            now: state && { test: state.test, label: state.label, started: new Date(state.started).toISOString(), run: state.run, runs: state.runs, title: state.title, by: state.by, pack: state.pack, queue: [...state.queue], stopping: state.stopped },
        };
    }

    /**
     * Begin `ids` (tests' ids), one after another: returns status() at once; `done` (a promise)
     * settles when they're all over. Throws if any isn't a test, or one's going. `by` is who
     * asked; `pack`, that they're the pack run in series.
     */
    start(ids, { by = null, pack = false } = {}) {
        const tests = (Array.isArray(ids) ? ids : []).map((id) => serverTest(String(id)));

        if (!tests.length || tests.some((test) => !test)) {
            throw new Error("That isn't one of the server's tests.");
        }

        if (this.state) {
            throw new Error("A server test is going already.");
        }

        // (The first of them going from now: said so at once)
        const state = { test: tests[0].id, label: tests[0].label, started: this.now(), run: 0, runs: tests[0].runs.length, title: "", by, pack, queue: tests.map((test) => test.id), stopped: false };

        this.state = state;
        this.done = (async () => {
            while (state.queue.length && !state.stopped) {
                const test = serverTest(state.queue.shift());

                Object.assign(state, { test: test.id, label: test.label, started: this.now(), run: 0, runs: test.runs.length, title: "" });
                await this.#run(state, test).catch(() => {});
            }

            this.state = null;
        })();

        return this.status();
    }

    /** Let go of (its server's closing): whatever's going stopped. */
    close() {
        this.stop();
        runners.delete(this);
    }

    /** Stop the test going, and those still to come: what it had measured is still kept. */
    stop() {
        if (this.state) {
            this.state.stopped = true;
            this.state.queue.length = 0;
            this.child?.kill();
        }

        return this.status();
    }

    // One test: its runs played, the live server sampled meanwhile, and its result kept
    async #run(state, test) {
        const { started } = state;
        const before = await this.look();
        const live = { samples: 0, players: before.players, p99: before.p99, rss: before.rss, load: before.load };
        const parts = [];
        const numbers = [];
        let failed = false;
        let error = null;

        const sampling = setInterval(() => {
            Promise.resolve(this.look()).then((seen) => {
                live.samples++;
                live.players = Math.max(live.players, seen.players);
                live.p99 = Math.max(live.p99, seen.p99);
                live.rss = Math.max(live.rss, seen.rss);
                live.load = Math.max(live.load, seen.load);
            }, () => {});
        }, this.sample);

        sampling.unref?.();

        try {
            for (const run of test.runs) {
                if (state.stopped) {
                    break;
                }

                state.run++;
                state.title = run.title;

                // (A folder of its own for what the run writes: the gate writes each of its runs' reports beside its own)
                const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-servertest-"));
                const out = path.join(folder, "report.json");
                const began = this.now();
                const { out: words, said, code, killed } = await this.playing(path.join(this.scripts, run.script), [...run.args, ...(run.kind === "gate" && this.kept ? ["--baseline-kept", path.join(this.kept, GATE_BASELINE_FILE)] : []), "--out", out], (child) => (this.child = child));

                this.child = null;
                failed ||= code !== 0 && !killed;

                const report = await readFile(out, "utf8").then(JSON.parse, () => null);
                const found = numbersOf(run.kind, report);

                await rm(folder, { recursive: true, force: true });
                numbers.push(...found.map(([what, much]) => [test.runs.length > 1 ? `${run.title.split(",")[0]}: ${what}` : what, much]));
                parts.push(
                    [
                        `=== ${state.run} of ${state.runs}: ${run.title} (${Math.round((this.now() - began) / 1000)} s to play) ===`,
                        ...found.map(([what, much]) => `${what}: ${much}`),
                        ...(found.length ? [""] : []),
                        words.trim().slice(-SERVER_TESTING.said) || "(It said nothing.)",
                        ...(killed ? ["(Stopped before it ended.)"] : code && said.trim() ? [`(It ended with ${code}: ${said.trim().slice(-4000)})`] : code ? [`(It ended with ${code}.)`] : []),
                    ].join("\n"),
                );
            }
        } catch (thrown) {
            error = thrown.message;
        } finally {
            clearInterval(sampling);
        }

        const after = await this.look();
        const ended = this.now();
        const cpus = os.cpus();
        const version = await readFile(path.join(ROOT, "package.json"), "utf8").then((text) => JSON.parse(text).version, () => "unknown");
        const gb = (bytes) => `${(bytes / 2 ** 30).toFixed(1)} GB`;
        const verdict = error ? "error" : state.stopped ? "stopped" : failed ? "fail" : test.judged ? "pass" : "noted";
        const machine = `${os.platform()} ${os.arch()} ${os.release()}; ${cpus[0]?.model ?? "unknown processor"}, ${cpus.length} cores; ${gb(os.totalmem())} memory; Node ${process.version}`;
        const players = { before: before.players, most: Math.max(live.players, after.players), after: after.players };
        const result = {
            id: `${started.toString(36)}-${test.id}`,
            test: test.id,
            label: test.label,
            group: test.group,
            started: new Date(started).toISOString(),
            took: Math.round((ended - started) / 1000),
            verdict,
            by: state.by,
            pack: state.pack,
            players,
            worlds: { before: before.worlds, after: after.worlds },
            live: { samples: live.samples, p99: Math.round(live.p99 * 10) / 10, rss: live.rss, load: Math.round(live.load * 100) / 100 },
            version,
            net: NET_VERSION,
            machine,
            numbers,
            text: "",
        };

        result.text = [
            "Pellagos server test result (server/servertests.js; docs/SERVER.md, Server tests)",
            `Test: ${test.label} (${test.id})${state.pack ? ", in the pack run in series" : ""}`,
            `Verdict: ${verdict}${test.judged ? "" : " (its numbers are noted, not judged)"}${error ? `: ${error}` : ""}`,
            `Started: ${result.started}; took ${result.took} s${state.by ? `; asked by ${state.by}` : ""}`,
            `Game: version ${version}, NET_VERSION ${NET_VERSION}`,
            `Computer: ${machine}`,
            `The live server meanwhile: ${players.before} players in ${before.worlds} worlds going before, ${players.most} at the most, ${players.after} in ${after.worlds} after${players.most ? " (their worlds shared the processors with the test: its numbers are worse for it, and theirs were slower)" : ""}; its worlds' slowest step (99th percentile) ${result.live.p99} ms, its memory ${mb(live.rss)} and the machine's load ${result.live.load} at the most, over ${live.samples} looks`,
            "",
            parts.join("\n\n") || "(Nothing was played.)",
            "",
        ]
            .join("\n")
            .slice(0, SERVER_TESTING.text);

        this.last = result;
        await this.store?.add(result);
    }
}
