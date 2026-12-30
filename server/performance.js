// Performance testing, run from the admin page's Performance (docs/SERVER.md *Performance
// testing*): the replicated-world soak (scripts/view-soak.js) with the players, minutes and the
// rest chosen on the page, played in a process of its own (never in the server's) while the page
// follows it, and its statistics kept to read after: each minute's steps, where a step's time
// went by pass, the steps that came late and what was slowest in them, what the views cost and
// what each player was sent, memory, and what it failed on.
//
// It's the server tests' soak (servertests.js) with the choosing left to whoever runs it and the
// whole of what it measured kept, where a server test keeps a few numbers and its text. It runs a
// second, throwaway server in a folder of its own with pretend players: nothing of this server's
// worlds is touched, but it takes the processors they're stepped with, so the page asks first when
// players are in, and one test of either kind runs at a time (manage.js).
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NET_VERSION } from "../client/js/core/netplay.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * What a run can be asked for: its `players` and `minutes` ({ least, most, usual }), where its
 * views are made (`feedThreads`: the server's feedThread setting's values) and how its summary
 * and arrivals are paced (`feedPaces`: the feedPace setting's), how many of what it
 * said are shown while it goes (`lines`) and kept with it (`said`, characters), how many late
 * steps (`late`) and passes (`passes`) its statistics keep, and how often the live server's
 * looked at meanwhile (`sample`, ms).
 */
export const PERFORMANCE = Object.freeze({
    script: "view-soak.js",
    players: Object.freeze({ least: 2, most: 100, usual: 25 }),
    minutes: Object.freeze({ least: 1, most: 120, usual: 10 }),
    feedThreads: Object.freeze(["world", "own"]),
    // (Where a run's views are made, and its pace, unless it's asked another: the server's own, as it ships)
    feedThread: "own",
    feedPaces: Object.freeze(["frame", "second"]),
    feedPace: "second",
    lines: 12,
    said: 20000,
    late: 32,
    lateCounts: 16,
    passes: 24,
    sample: 15000,
});

/** How a run ended: nothing failed, something did, stopped by hand, or it couldn't be played. */
export const PERFORMANCE_VERDICTS = Object.freeze(["pass", "fail", "stopped", "error"]);

const whole = (value, { least, most, usual }) => {
    const number = value === undefined || value === null || value === "" ? usual : Number(value);

    if (!Number.isInteger(number) || number < least || number > most) {
        throw new Error(`That's not a whole number from ${least} to ${most}.`);
    }

    return number;
};

/**
 * A run's options as asked for (`asked`: { players, minutes, fights, oneTown, feedThread, feedPace }), made
 * sure of: { players, minutes, fights, oneTown, feedThread, feedPace }. Throws if any isn't one it takes.
 */
export function performanceOptions(asked = {}) {
    const feedThread = asked?.feedThread ?? PERFORMANCE.feedThread;

    if (!PERFORMANCE.feedThreads.includes(feedThread)) {
        throw new Error("That's not somewhere the views can be made.");
    }

    const feedPace = asked?.feedPace ?? PERFORMANCE.feedPace;

    if (!PERFORMANCE.feedPaces.includes(feedPace)) {
        throw new Error("That's not a way its summary and arrivals can be paced.");
    }

    return { players: whole(asked?.players, PERFORMANCE.players), minutes: whole(asked?.minutes, PERFORMANCE.minutes), fights: asked?.fights === true, oneTown: asked?.oneTown === true, feedThread, feedPace };
}

/** The soak's arguments for a run's options (performanceOptions'). */
export const performanceArgs = ({ players, minutes, fights, oneTown, feedThread, feedPace }) => ["--players", players, "--minutes", minutes, ...(fights ? ["--fights"] : []), ...(oneTown ? ["--one-town"] : []), "--feed-thread", feedThread, "--feed-pace", feedPace, "--report-bytes"];

/** A run's options in words. */
export const performanceTitle = ({ players, minutes, fights, oneTown, feedThread, feedPace }) => `${players} players from views alone for ${minutes} minute${minutes === 1 ? "" : "s"}${fights ? ", starting fights" : ""}${oneTown ? ", all in one town" : ""}${feedThread === "own" ? ", their views made on a thread of their own" : ", their views made on the world's own thread"}${feedPace === "second" ? ", the summary and arrivals paced by the second" : ", the summary and arrivals as fast as each link takes them"}`;

const finite = (value) => (Number.isFinite(value) ? value : null);
const round = (value, digits = 2) => (Number.isFinite(value) ? Math.round(value * 10 ** digits) / 10 ** digits : null);

// The value under which `share` of a histogram's steps fell (ms), read from its buckets: the
// bucket's upper bound (the last bucket's, its lower: nothing says how far over)
function under(histogram, share) {
    const { bounds, counts, count } = histogram;
    let seen = 0;

    for (let k = 0; k < counts.length; k++) {
        seen += counts[k];

        if (seen >= count * share) {
            return round((bounds[Math.min(k, bounds.length - 1)] ?? 0) * 1000, 1);
        }
    }

    return null;
}

/**
 * A soak's report (scripts/view-soak.js soakView's) as the page shows it and the server keeps it:
 * { seed, judged, minutes (one for each minute sampled: { minute, steps, mean, p99, worst, busy
 * (the share of one core its thread had), dropped (ms let go of), players, actors, heap, rss, loop
 * (the supervisor's, its p99 late) }), step ({ count, mean, p50, p90, p99, buckets: [{ to (ms, null
 * for over them all), count }] }), passes (where a step's time went, the dearest first: { name,
 * seconds, calls, each (ms a call), share (of all the passes' time) }), work (what was counted:
 * { name: how many }), late (the steps over the budget kept, the latest first: { at (the battle's
 * time, ms), ms, pass, passes: [[name, ms]], counts: [[name, how many]] (what was counted in it, the
 * most first, PERFORMANCE.lateCounts of them), made: { what: how many } (the ground it made for itself) }), lateBy ({ pass: how many of those it was the
 * longest in }), views, viewers, loop, failures }. Null for what isn't a report.
 */
export function statisticsOf(report) {
    if (report === null || typeof report !== "object" || !Array.isArray(report.samples)) {
        return null;
    }

    const histogram = report.histograms?.step;
    const step = Array.isArray(histogram?.counts) && Array.isArray(histogram?.bounds) ? histogram : null;
    const passes = Object.entries(report.passes?.passes ?? {})
        .map(([name, { seconds = 0, calls = 0 } = {}]) => ({ name, seconds, calls }))
        .sort((a, b) => b.seconds - a.seconds);
    const spent = passes.reduce((sum, { seconds }) => sum + seconds, 0);
    const late = (Array.isArray(report.late) ? report.late : []).slice(0, PERFORMANCE.late);
    const lateBy = {};

    for (const { pass } of late) {
        lateBy[pass] = (lateBy[pass] ?? 0) + 1;
    }

    // (Their failures are among the report's own)
    const without = (told) => Object.fromEntries(Object.entries(told ?? {}).filter(([name]) => name !== "failures"));
    const judged = without(report.judged);
    const viewers = without(report.viewers);

    return {
        seed: report.seed ?? null,
        judged,
        minutes: report.samples.map(({ minute, world, server, loop }) => ({
            minute,
            steps: world?.count ?? null,
            mean: round(world?.mean),
            p99: round(world?.p99),
            worst: round(world?.worst),
            busy: round(world?.busy, 3),
            dropped: round(world?.dropped, 0),
            players: world?.present ?? null,
            actors: world?.actors ?? null,
            heap: finite(world?.heap),
            rss: finite(server?.rss),
            loop: round(loop?.p99),
        })),
        step: step && {
            count: step.count,
            mean: step.count ? round((step.sum / step.count) * 1000, 2) : null,
            p50: under(step, 0.5),
            p90: under(step, 0.9),
            p99: under(step, 0.99),
            buckets: step.counts.map((count, k) => ({ to: k < step.bounds.length ? round(step.bounds[k] * 1000, 1) : null, count })),
        },
        passes: passes.slice(0, PERFORMANCE.passes).map(({ name, seconds, calls }) => ({ name, seconds: round(seconds, 3), calls, each: calls ? round((seconds / calls) * 1000, 3) : null, share: spent ? round(seconds / spent, 4) : 0 })),
        work: Object.fromEntries(Object.entries(report.passes?.work ?? {}).filter(([, much]) => Number.isFinite(much) && much > 0)),
        late: late.map(({ at, ms, pass, passes: its, counts, made }) => ({
            at: finite(at),
            ms: round(ms, 1),
            pass,
            passes: Object.entries(its ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, took]) => [name, round(took, 1)]),
            // (What was counted in it, the most first, and the ground it made for itself: what says why it was late)
            counts: Object.entries(counts ?? {}).filter(([, much]) => Number.isFinite(much) && much > 0).sort((a, b) => b[1] - a[1]).slice(0, PERFORMANCE.lateCounts),
            made: Object.fromEntries(Object.entries(made ?? {}).filter(([, much]) => Number.isFinite(much) && much > 0)),
        })),
        lateBy,
        views: report.views ?? null,
        viewers: report.viewers ? viewers : null,
        loop: report.loop ?? null,
        failures: Array.isArray(report.failures) ? report.failures.map(String) : [],
    };
}

const ms = (value, digits = 1) => (Number.isFinite(value) ? `${value.toFixed(digits)} ms` : "?");
const mb = (bytes) => (Number.isFinite(bytes) ? `${Math.round(bytes / 2 ** 20)} MB` : "?");
const percent = (share, digits = 0) => (Number.isFinite(share) ? `${(share * 100).toFixed(digits)}%` : "?");

/** A run (a result of the runner's) as plain text, to copy out: what was asked, how it ended, its statistics as tables. */
export function performanceText(result) {
    const { statistics: stats, options } = result;
    const lines = [
        "Pellagos performance test (server/performance.js; docs/SERVER.md, Performance testing)",
        `Run: ${performanceTitle(options)}`,
        `Verdict: ${result.verdict}${result.error ? `: ${result.error}` : ""}`,
        `Started: ${result.started}; took ${result.took} s${result.by ? `; asked by ${result.by}` : ""}`,
        `Game: version ${result.version}, NET_VERSION ${result.net}`,
        `Computer: ${result.machine}`,
        `The live server meanwhile: ${result.players.before} players before, ${result.players.most} at the most, ${result.players.after} after`,
    ];

    if (stats) {
        lines.push(
            "",
            `Steps: ${stats.step?.count ?? "?"}; mean ${ms(stats.step?.mean, 2)}; half within ${ms(stats.step?.p50)}, 90 in a hundred within ${ms(stats.step?.p90)}, 99 within ${ms(stats.step?.p99)}`,
            `Worst minute's 99th percentile ${stats.judged.timed === 0 ? "not judged (no minute after its warming)" : ms(stats.judged.worstP99)}; minutes over the budget ${stats.judged.slowMinutes ?? "?"}; pace kept ${percent(stats.judged.pace, 1)}`,
            ...(stats.views ? [`Views: ${ms(stats.views.ms, 2)} a step${Number.isFinite(stats.views.apart) ? ` on the world's thread, ${ms(stats.views.apart, 2)} on their own` : ""}; ${Math.round(stats.views.bytesASecond ?? 0)} bytes a second each player`] : []),
            ...(stats.viewers ? [`Players: ${stats.viewers.players} sent views, ${Math.round(stats.viewers.bytesASecond ?? 0)} bytes a second each on the mean (the dearest ${Math.round(stats.viewers.most ?? 0)}${Number.isFinite(stats.viewers.worstSecond) ? `; ${Math.round(stats.viewers.worstSecond)} in anyone's worst second` : ""}); frames within ${ms(stats.viewers.arrivals?.p99, 0)} of the last 99 times in a hundred, ${stats.viewers.faults ?? 0} faults`] : []),
            "",
            "minute\tsteps\tmean ms\tp99 ms\tworst ms\tthread busy\tplayers\tin the battle\theap\tserver memory",
            ...stats.minutes.map((one) => [one.minute, one.steps ?? "", one.mean ?? "", one.p99 ?? "", one.worst ?? "", one.busy === null ? "" : percent(one.busy), one.players ?? "", one.actors ?? "", mb(one.heap), mb(one.rss)].join("\t")),
            "",
            "pass\tseconds\tcalls\tms a call\tshare",
            ...stats.passes.map((one) => [one.name, one.seconds, one.calls, one.each ?? "", percent(one.share, 1)].join("\t")),
            "",
            stats.late.length ? "late step at (battle ms)\tms\tslowest passes\tcounted in it\tmade in it" : "No step came late.",
            ...stats.late.map((one) =>
                [
                    one.at ?? "",
                    one.ms ?? "",
                    one.passes.map(([name, took]) => `${name} ${took}`).join(", "),
                    (one.counts ?? []).map(([name, much]) => `${name} ${much}`).join(", "),
                    Object.entries(one.made ?? {}).map(([name, much]) => `${name} ${much}`).join(", "),
                ].join("\t"),
            ),
            "",
            stats.failures.length ? `Failed:\n${stats.failures.map((why) => `  ${why}`).join("\n")}` : "Nothing failed.",
        );
    }

    lines.push("", "What it said:", result.said || "(Nothing.)", "");

    return lines.join("\n");
}

/** A result as the page's list shows it: everything but its statistics' tables and what it said. */
export const performanceSummary = ({ said: _said, statistics, ...rest }) => ({
    ...rest,
    measured: statistics && {
        steps: statistics.step?.count ?? null,
        mean: statistics.step?.mean ?? null,
        p99: statistics.step?.p99 ?? null,
        worstP99: statistics.judged?.worstP99 ?? null,
        pace: statistics.judged?.pace ?? null,
        late: statistics.late.length,
        views: statistics.views?.ms ?? null,
        failures: statistics.failures.length,
    },
});

// A run: the soak in a process of its own, each line it says told as it's said; how it ended
function play(script, args, { onChild, onLine }) {
    return new Promise((resolve) => {
        const child = spawn(process.execPath, [script, ...args.map(String)], { cwd: os.tmpdir(), stdio: ["ignore", "pipe", "pipe"] });
        let said = "";
        let rest = "";
        const hear = (chunk) => {
            const text = rest + String(chunk);
            const lines = text.split("\n");

            rest = lines.pop();
            said = (said + String(chunk)).slice(-PERFORMANCE.said * 2);

            for (const line of lines) {
                if (line.trim()) {
                    onLine(line.trim());
                }
            }
        };

        child.stdout.on("data", hear);
        child.stderr.on("data", hear);
        child.once("error", (error) => resolve({ said: `${said}\n${error.message}`, code: 1, killed: false }));
        child.once("close", (code, signal) => resolve({ said, code: code ?? 1, killed: Boolean(signal) }));
        onChild(child);
    });
}

const idle = () => ({ players: 0, worlds: 0, p99: 0, rss: process.memoryUsage().rss, load: os.loadavg()[0] });
const runners = new Set();

process.once("exit", () => {
    for (const { child } of runners) {
        child?.kill();
    }
});

export class PerformanceRunner {
    /**
     * @param {object} [options]
     * @param {() => { players, worlds, p99, rss, load } | Promise<object>} [options.look] - How the live server is now.
     * @param {{ add: Function }} [options.store] - Where runs are kept (storage/performance.js).
     * @param {Function} [options.play] - Plays a run ((script, args, { onChild, onLine }) => Promise<{ said, code, killed }>): the runner's own.
     * @param {string} [options.scripts] - The folder the soak's script is in.
     * @param {() => number} [options.now]
     * @param {number} [options.sample] - How often the live server's looked at meanwhile (ms).
     */
    constructor({ look = idle, store = null, play: playing = play, scripts = path.join(ROOT, "scripts"), now = Date.now, sample = PERFORMANCE.sample } = {}) {
        Object.assign(this, { look, store, playing, scripts, now, sample });

        /** The run going: { options, title, started, by, lines (the last it said), stopped }, or null. */
        this.state = null;

        /** The last result made, whole, whether or not it could be kept. */
        this.last = null;
        this.child = null;
        this.done = Promise.resolve();
        runners.add(this);
    }

    /** What can be asked for, and the run going now: { limits, going, now: { options, title, started, by, minutes (it's to last), lines, stopping } }. */
    status() {
        const state = this.state;

        return {
            limits: { players: PERFORMANCE.players, minutes: PERFORMANCE.minutes, feedThreads: [...PERFORMANCE.feedThreads], feedThread: PERFORMANCE.feedThread, feedPaces: [...PERFORMANCE.feedPaces], feedPace: PERFORMANCE.feedPace },
            going: Boolean(state),
            now: state && { options: state.options, title: state.title, started: new Date(state.started).toISOString(), by: state.by, minutes: state.options.minutes, lines: [...state.lines], stopping: state.stopped },
        };
    }

    /**
     * A run begun with `asked` (performanceOptions): returns status() at once; `done` settles when
     * it's over and kept. Throws if what's asked isn't a run, or one's going.
     */
    start(asked, { by = null } = {}) {
        const options = performanceOptions(asked);

        if (this.state) {
            throw new Error("A performance test is going already.");
        }

        const state = { options, title: performanceTitle(options), started: this.now(), by, lines: [], stopped: false };

        this.state = state;
        this.done = this.#run(state)
            .catch(() => {})
            .then(() => {
                this.state = null;
            });

        return this.status();
    }

    /** Stop the run going: what it had said is still kept, its statistics not (the soak writes them at its end). */
    stop() {
        if (this.state) {
            this.state.stopped = true;
            this.child?.kill();
        }

        return this.status();
    }

    /** Let go of (its server's closing): the run going stopped. */
    close() {
        this.stop();
        runners.delete(this);
    }

    async #run(state) {
        const { started, options } = state;
        const before = await this.look();
        const live = { samples: 0, players: before.players, p99: before.p99, rss: before.rss, load: before.load };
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

        let played = { said: "", code: 1, killed: false };
        let report = null;
        let error = null;
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-performance-"));

        try {
            const out = path.join(folder, "report.json");

            played = await this.playing(path.join(this.scripts, PERFORMANCE.script), [...performanceArgs(options), "--out", out], {
                onChild: (child) => (this.child = child),
                onLine: (line) => {
                    state.lines.push(line.slice(0, 400));
                    state.lines.splice(0, Math.max(0, state.lines.length - PERFORMANCE.lines));
                },
            });
            report = await readFile(out, "utf8").then(JSON.parse, () => null);
        } catch (thrown) {
            error = thrown.message;
        } finally {
            this.child = null;
            clearInterval(sampling);
            await rm(folder, { recursive: true, force: true }).catch(() => {});
        }

        const statistics = statisticsOf(report);
        const after = await this.look();
        const ended = this.now();
        const cpus = os.cpus();
        const version = await readFile(path.join(ROOT, "package.json"), "utf8").then((text) => JSON.parse(text).version, () => "unknown");

        if (!error && !state.stopped && !statistics) {
            error = "It ended without its report.";
        }

        const result = {
            id: `${started.toString(36)}-performance`,
            title: state.title,
            options,
            started: new Date(started).toISOString(),
            took: Math.round((ended - started) / 1000),
            verdict: error ? "error" : state.stopped ? "stopped" : played.code !== 0 || statistics.failures.length ? "fail" : "pass",
            ...(error ? { error } : {}),
            by: state.by,
            players: { before: before.players, most: Math.max(live.players, after.players), after: after.players },
            live: { samples: live.samples, p99: Math.round(live.p99 * 10) / 10, rss: live.rss, load: Math.round(live.load * 100) / 100 },
            version,
            net: NET_VERSION,
            machine: `${os.platform()} ${os.arch()} ${os.release()}; ${cpus[0]?.model ?? "unknown processor"}, ${cpus.length} cores; ${(os.totalmem() / 2 ** 30).toFixed(1)} GB memory; Node ${process.version}`,
            statistics,
            said: String(played.said ?? "").trim().slice(-PERFORMANCE.said),
        };

        this.last = result;
        await this.store?.add(result);
    }
}
