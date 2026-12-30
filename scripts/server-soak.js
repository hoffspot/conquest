// The world server's soak (generated/world_server_plan.md §15 S9, §17): a real world server
// (server/world-server.js, its world in a thread of its own) with players in Node, each in a
// process of its own, coming in as the game does (app/servers.js ServerClient: /enter, then the
// play socket) and playing by themselves (core/bot.js), for as long as it's told. Every minute it
// asks the server how it's keeping up (manage.js health: the world's steps, its thread's memory)
// and notes the server's own memory. Then it says whether memory kept flat after the first hour
// (the world's thread no more than SERVER_SOAK.growth above where it stood an hour in), whether
// the steps' 99th percentile stayed under a step's time (STEP_MS) each minute once they were all
// in, whether the world kept its pace (played SERVER_SOAK.pace of its clock's time or more, letting
// go of no more than the rest: core/runner.js letGo), and whether every player stayed in. Nothing else should be running on the machine: the
// players' copies of the world share its cores with the server's, so they're run at a lower
// priority (as if they were on devices of their own), and the world's thread's own CPU time is
// noted each minute beside its steps, which are timed by the clock.
//
//     npm run soak:server                                # 2 hours, 8 players
//     npm run soak:server -- --minutes 10 --players 4    # a quick look
//     npm run soak:server -- --seed 7 --json             # another world; the report as JSON
//     npm run soak:server -- --minutes 10 --players 4 --thin 25   # 4 as above and 25 thin ones
//
// Thin players (--thin M; generated/multiplayer_scaling_plan.md 0-3) hold no copy of the world:
// they speak what a game speaks and steer by what they're told of their own hero (core/bot.js
// ThinBot), all of them in one process, so there can be many more of them than the machine could
// play whole copies for. The others (--players N) keep their copies, and say whether a copy still
// keeps to the host's with that many in the world. With more in a world than a world takes (8), or
// in a server than a server does, the server is opened with those limits raised: as options of
// WorldServer.open (`limits`), which no setting or request can give a server that's run as one.
//
//     --hold       the thin ones hold a stick (16 commands a second each) rather than tap
//     --fights     the thin ones start field battles too, as the others do
//     --spread     everyone by their own people's start town, the peoples in turn (as it is
//                  without: a server puts a hero in their people's town, so six towns at the most)
//     --one-town   everyone human, in the humans' town
//     --tunnel     everyone comes in through the tunnel listener (world-server.js listenTunnel:
//                  where Tailscale Funnel brings the internet), so as the internet's, not home's
//     --feed-thread own | world
//                  the server's `feedThread` setting: the views made on a thread of their own
//                  (server/feed-worker.js; the scaling plan's 4-12; as it ships, so what's
//                  played without this) or on the world's own thread, where they're made at all
//     --replication dark
//                  the server's `replication` setting dark: each player's views made and counted
//                  beside lockstep, never sent (core/viewfeed.js; the scaling plan's 3-14). The
//                  report's `views` and a line at the end say what they cost: the pass's mean
//                  time a step, and the bytes a second each player's frames came to
//     --sockets N  N more links to the play socket held open all the while, beside the players'
//                  (generated/multiplayer_scaling_plan.md 6C-5: 300 is the plan's case). Each is
//                  opened as a game opens one, asked whether the server's still there, held a
//                  few seconds and let go as another's opened, so N are always open: what a Mac
//                  must take with its limit on open files (a process started from the Finder or
//                  launchd has 256 unless raised, which Node does as it starts). It fails if any
//                  is refused or goes unanswered, or the server never had N open at once
//     --scenario stage2
//                  Stage 2's exit scenario (scripts/stage2.js; the scaling plan's 2-35): a
//                  `shared` world, everyone human in the humans' town, in two parties of four;
//                  an invasion, a hell rift and a dungeon gone into by each party in a run of its
//                  own; and the world's rules asked after on every copy. It fails if a rule's
//                  broken, or if what it was to do wasn't done in a run long enough for it
//     --shadow     every whole copy asks for its frames beside lockstep and holds each to its
//                  copy (core/shadow.js; the plan's 3-17), the views dark if nothing else is
//                  said. It fails if any frame differs from the copy it was held to
//     --dungeon    every second whole copy makes for the dungeon nearest where it came in, goes
//                  in, stays three minutes, comes out by the way it went in and after a minute
//                  goes in again (core/bot.js `delve`): with --shadow, frames held to a copy on
//                  a dungeon's floor and across its door. It fails if none got onto a floor in
//                  a run of 30 minutes or more (the run there is 3 or 4 on seed 2)
//     --untimed    what depends on the machine's speed is said and not judged: a slow minute,
//                  the world's pace, its memory's growth. For a hosted runner, whose clock is
//                  no gate (.github/workflows/scale.yml's shadow soak); never the Mac's
//
// Writes the report to test-results/server-soak/report.json. Exits 1 if it fails.

import { fork } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { addressOf, KnownServers, ServerClient } from "../client/js/app/servers.js";
import { STEP_MS } from "../client/js/core/battle.js";
import { Bot, ThinBot } from "../client/js/core/bot.js";
import { LIMITS } from "../server/access/limits.js";
import { WORLD_SETTINGS } from "../server/storage/worlds.js";
import { PLAY_PATH, PLAY_PROTOCOL } from "../server/play.js";
import { LoopDelay } from "../server/world-metrics.js";
import { WorldServer } from "../server/world-server.js";
import { judgeStage2, STAGE2, Stage2Play } from "./stage2.js";

export const SERVER_SOAK = Object.freeze({
    // How long (minutes) before memory's expected to have settled; and how much (a share) the
    // world's thread may grow after that before it isn't flat
    settle: 60,
    growth: 0.15,
    // The first minute whose steps are judged: the first holds the players coming in (each one's
    // copy of the world made from a snapshot, a cost the step-spike budget measures on its own)
    warm: 2,
    // The least of its clock's time the world may have played from that minute on (its pace: 1,
    // unless it fell behind and let time go, core/runner.js letGo; generated/multiplayer_scaling_plan.md 1-1)
    pace: 0.99,
    // The peoples the players come in as, in turn
    peoples: ["human", "elf", "orc", "cat", "lizard", "darkElf"],
    // How often (ms) each player plays a little, and how often the server's asked how it's going
    tick: 10,
    every: 60000,
    // How far behind the server the players' processes are for the machine's cores (os.setPriority)
    nice: 10,
});

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPORT = path.join(ROOT, "test-results/server-soak/report.json");

// (The game's localStorage, in a player's process: nothing kept)
const memory = () => {
    const kept = new Map();

    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) };
};

// --- A player, in a process of its own (--join) ---

async function play({ port, world, key, name, race, seed, shadow = false, delve = false, stage2 = null }) {
    const servers = new KnownServers(memory());
    const client = new ServerClient(servers.remember(addressOf(`127.0.0.1:${port}`)), { servers, secure: false });
    const entered = await client.enter({ world, key });
    let closed = null;
    let dropped = false;
    const { joining } = await client.play({
        world,
        session: entered.session,
        character: { hero: { name, race, weapon: "sword", boots: false, shape: {}, look: {} } },
        onClosed: (reason) => (closed = reason),
        onDrop: () => (dropped = true),
    });
    // (Its part in Stage 2's scenario, played over the bot's own: scripts/stage2.js)
    let part = null;
    const bot = new Bot(joining, { seed, shadow, delve, onEvents: (events) => part?.hear(events) });

    part = stage2 ? new Stage2Play(joining, bot, stage2) : null;

    let ready = false;
    let last = performance.now();

    setInterval(() => {
        const now = performance.now();

        bot.tick(now - last);
        part?.tick(now - last);
        last = now;

        // (Its copy made: playing, as the game says once it's loaded)
        if (!ready && joining.host) {
            ready = true;
            joining.ready();
        }
    }, SERVER_SOAK.tick);

    process.on("message", (message) => {
        if (message === "report") {
            process.send({ ...bot.report(), closed, dropped, ...(part ? { stage2: part.report() } : {}) });
        }
    });

    // (The soak gone, however it went: so is its player)
    process.on("disconnect", () => process.exit(0));
    process.send("ready");
}

// --- The thin players, all in one process of their own (--join-thin) ---

async function playThin({ port, world, key, players, hold, fights }) {
    const bots = [];

    for (const { name, race, seed } of players) {
        const servers = new KnownServers(memory());
        const client = new ServerClient(servers.remember(addressOf(`127.0.0.1:${port}`)), { servers, secure: false });
        const entered = await client.enter({ world, key });
        const one = { name, race, closed: null, dropped: false, lost: 0, bot: null };
        // (The link a game's: its hello said by it. What comes back is the thin bot's to hear, not
        // a copy's to play)
        const { link } = await client.play({
            world,
            session: entered.session,
            character: { hero: { name, race, weapon: "sword", boots: false, shape: {}, look: {} } },
            onClosed: (reason) => (one.closed = reason),
            onDrop: () => (one.dropped = true),
        });

        one.bot = new ThinBot({ send: (text) => link.data(text), seed, hold, fights, clock: () => performance.now() });
        link.onData = (text) => one.bot.hear(text);
        link.onLost = () => one.lost++;
        link.onFound = () => {};
        bots.push(one);
    }

    let last = performance.now();

    setInterval(() => {
        const now = performance.now();

        for (const { bot } of bots) {
            bot.tick(now - last);
        }

        last = now;
    }, SERVER_SOAK.tick);

    process.on("message", (message) => {
        if (message === "report") {
            process.send(bots.map(({ name, race, closed, dropped, lost, bot }) => ({ name, race, ...bot.report(), closed, dropped, lost })));
        }
    });
    process.on("disconnect", () => process.exit(0));
    process.send("ready");
}

// A player, in a process of its own: { name, race, report(), stop() }; or, `thin`, all the thin
// ones in one process ({ report(): each one's, stop() })
async function player(options, { thin = false } = {}) {
    const child = fork(fileURLToPath(import.meta.url), [thin ? "--join-thin" : "--join", JSON.stringify(options)], { stdio: ["ignore", "inherit", "inherit", "ipc"] });
    let answer = null;

    // (Behind the server for the machine's cores, as a player's own device would be)
    try {
        os.setPriority(child.pid, SERVER_SOAK.nice);
    } catch {
        // (Not allowed here: they share the cores evenly)
    }

    let last = null;

    child.on("message", (message) => {
        if (message !== "ready") {
            answer?.(message);
            answer = null;
        }
    });

    await new Promise((resolve, reject) => {
        child.once("message", resolve);
        child.once("exit", (code) => reject(new Error(`${options.name ?? "The thin players"} left (${code})`)));
    });

    return {
        name: options.name,
        race: options.race,
        async report() {
            if (child.exitCode !== null || !child.connected) {
                return thin ? (last ?? options.players).map((one) => ({ ...one, thin: true, gone: true })) : last ? { ...last, gone: true } : { gone: true };
            }

            last = await new Promise((resolve) => {
                answer = resolve;
                child.send("report");
                setTimeout(() => resolve(last), 5000);
            });

            return last;
        },
        stop: () => child.kill(),
    };
}

/**
 * Who didn't stay in, of a soak's players (their reports: core/bot.js report, a thin one's with
 * `thin`), a line each saying why: gone (their process), their link closed or dropped, sent out,
 * or, a thin one, refused or never welcomed. None, if they all did.
 */
export function stayed(reports) {
    return reports.flatMap((report) => {
        const why = report.gone ? "gone" : report.closed ? report.closed : report.dropped ? "dropped" : report.kicked ? `sent out: ${report.kicked.reason}` : report.thin && report.refused ? `refused: ${report.refused}` : report.thin && !report.me ? "never welcomed" : null;

        return why ? [`${report.name} didn't stay in (${why})`] : [];
    });
}

/**
 * Whether a soak's samples ({ minute, world: { heap, external, p99, ... } }) passed: memory flat
 * after `settle` minutes, every minute's 99th-percentile step from minute `warm` on under a
 * step's time, and the world's pace over those minutes (the share of its clock's time it played:
 * each sample's `ms` gone by less the `dropped` it let go of) no less than `pace`. Returns
 * { flat, settled (bytes, an hour in), latest (bytes, at the end), growth (share), timed (how many
 * minutes' steps were judged: none, of a run no longer than its warming), worstP99,
 * slowMinutes, pace (1 with nothing let go, or none timed), dropped (ms), failures }.
 */
export function judge(samples, { settle = SERVER_SOAK.settle, growth = SERVER_SOAK.growth, warm = SERVER_SOAK.warm, step = STEP_MS, pace = SERVER_SOAK.pace } = {}) {
    const failures = [];
    const used = (sample) => (sample.world?.heap ?? 0) + (sample.world?.external ?? 0);
    const after = samples.filter((sample) => sample.minute >= settle && sample.world);
    const settled = after.length ? used(after[0]) : null;
    // (The end: the last ten minutes' least, so a collection that's due doesn't count against it)
    const tail = after.slice(-10);
    const latest = tail.length ? Math.min(...tail.map(used)) : null;
    const grew = settled ? (latest - settled) / settled : 0;
    const timed = samples.filter((sample) => sample.minute >= warm && sample.world?.p99 !== undefined && sample.world.count > 0);
    const slow = timed.filter((sample) => sample.world.p99 >= step);
    // (What it let go of in the minutes judged, of the time those minutes were)
    const paced = timed.filter((sample) => sample.world.ms > 0 && Number.isFinite(sample.world.dropped));
    const dropped = paced.reduce((sum, sample) => sum + sample.world.dropped, 0);
    const given = paced.reduce((sum, sample) => sum + sample.world.ms, 0);
    const kept = given > 0 ? Math.max(0, 1 - dropped / given) : 1;

    if (settled && grew > growth) {
        failures.push(`the world's memory grew ${Math.round(grew * 100)}% after the first ${settle} minutes (from ${Math.round(settled / 1048576)} MB to ${Math.round(latest / 1048576)} MB)`);
    }

    if (slow.length) {
        failures.push(`the steps' 99th percentile reached ${Math.max(...slow.map((sample) => sample.world.p99)).toFixed(1)} ms in ${slow.length} minute(s) (a step's ${step} ms)`);
    }

    if (kept < pace) {
        failures.push(`the world played ${(kept * 100).toFixed(1)}% of its clock's time, letting ${(dropped / 1000).toFixed(1)} s go (it's to keep ${pace * 100}%)`);
    }

    return { flat: !settled || grew <= growth, settled, latest, growth: grew, timed: timed.length, worstP99: Math.max(0, ...timed.map((sample) => sample.world.p99)), slowMinutes: slow.length, pace: kept, dropped, failures };
}

/**
 * The limits a soak's server is opened with in place of its own (world-server.js open's `limits`),
 * for `players` in one world: only those that many are over (none, for 8 or fewer: the server as
 * it always is). A world's own setting takes 8 at the most, a server LIMITS.players in all its
 * worlds and LIMITS.socketsPerAddress from one address, which they all come from here.
 */
export function limitsFor(players, sockets = 0) {
    return {
        ...(players > WORLD_SETTINGS.mostPlayers.max ? { mostPlayers: players } : {}),
        ...(players > LIMITS.players ? { players } : {}),
        // (And `sockets` more links than the players' own, all from this one address, none of
        // them in a world: holdSockets)
        ...(players + sockets > LIMITS.socketsPerAddress ? { socketsPerAddress: players + sockets + (sockets ? SOCKETS.spare : 0) } : {}),
    };
}

/**
 * Links held open beside the players' (--sockets): how long each is held before it's let go and
 * another opened in its place (`hold`, ms: under the time a link has to enter a world, server/
 * play.js PLAY_LIMITS.enterWithin, which none of these does), how long one has to open and be
 * answered (`answer`, ms), how often those due are replaced (`every`, ms), and how many more
 * than asked the server's opened to take from one address (`spare`: one being let go as its
 * replacement opens).
 */
export const SOCKETS = Object.freeze({ hold: 6000, answer: 5000, every: 250, spare: 64 });

/**
 * `count` links to the play socket at `port` held open till stopped, each opened as a game
 * opens one (the play socket's subprotocol), asked whether the server's there ("ping") and
 * held SOCKETS.hold before another takes its place. `open` says how many the server has open
 * now (its own count), looked at as they're replaced. Returns { stop() }: stopped, it resolves
 * to { asked, opened, answered, refused (never opened, or closed unanswered), most (the most the
 * server had open at once) }.
 */
export function holdSockets({ port, count, open = () => 0, hold = SOCKETS.hold }) {
    const held = new Set();
    const tally = { asked: count, opened: 0, answered: 0, refused: 0, most: 0 };
    let stopped = false;

    const one = () => {
        const socket = new WebSocket(`ws://127.0.0.1:${port}${PLAY_PATH}`, PLAY_PROTOCOL);
        const link = { socket, answered: false, since: performance.now(), done: false };
        const end = (refused) => {
            if (!link.done) {
                link.done = true;
                held.delete(link);
                clearTimeout(link.timer);
                tally.refused += refused && !stopped ? 1 : 0;
            }
        };

        held.add(link);
        // (Not opened and answered in time: refused, as far as a game could tell)
        link.timer = setTimeout(() => {
            if (!link.answered) {
                end(true);
                socket.close();
            }
        }, SOCKETS.answer);
        socket.addEventListener("open", () => {
            tally.opened++;
            socket.send("ping");
        });
        socket.addEventListener("message", (event) => {
            if (!link.answered && String(event.data).split("\n")[0] === "pong") {
                link.answered = true;
                tally.answered++;
                clearTimeout(link.timer);
            }
        });
        socket.addEventListener("error", () => end(!link.answered));
        socket.addEventListener("close", () => end(!link.answered));
    };

    for (let k = 0; k < count; k++) {
        one();
    }

    const timer = setInterval(() => {
        const now = performance.now();

        tally.most = Math.max(tally.most, open());

        // (Those held long enough let go, another opened first in each one's place)
        for (const link of [...held]) {
            if (link.answered && now - link.since >= hold) {
                one();
                link.done = true;
                held.delete(link);
                link.socket.close();
            }
        }

        // (And any that were refused made up for, so `count` are asked for all the while)
        for (let k = held.size; k < count; k++) {
            one();
        }
    }, SOCKETS.every);

    return {
        stop: async () => {
            tally.most = Math.max(tally.most, open());
            stopped = true;
            clearInterval(timer);

            for (const link of [...held]) {
                link.done = true;
                clearTimeout(link.timer);
                link.socket.close();
            }

            held.clear();

            return { ...tally };
        },
    };
}

/** What's wrong with how the links held open went (holdSockets' tally), as failures: none refused or unanswered, and the server had them all open at once. */
export function socketFailures({ asked, opened, answered, refused, most }) {
    return [
        ...(refused ? [`${refused} of the ${opened + refused} links opened beside the players' were refused or went unanswered.`] : []),
        ...(answered < asked ? [`Only ${answered} links were answered, of ${asked} to be held open at once.`] : []),
        ...(most < asked ? [`The server never had more than ${most} links open at once, of ${asked} asked for.`] : []),
    ];
}

/**
 * Soak a world server for `minutes` with `players` in Node, each with a copy of the world, and
 * `thin` more with none (core/bot.js ThinBot: `hold`, holding a stick; `fights`, starting fights
 * too), all in the humans' town (`oneTown`) or by their own peoples', and through the tunnel
 * listener (`tunnel`) or not: resolves to the report ({ seed, minutes, options, limits, players:
 * [...core/bot.js report, the thin ones' with `thin`], samples: [{ minute, world, server }],
 * histograms (the world's steps, ticks, their parts and its saves, as the server's metrics count
 * them: server/server-metrics.js histogramsOf), passes (each pass of its steps: its time and how often it was begun, with the work counted:
 * passesOf), judged, resyncs (the world sent a copy again, in all: `desyncs` of them for a copy a check
 * found astray, `skips` for one fallen too far behind to catch up, as one slow to load is as it
 * comes in), failures }).
 */
/**
 * What the view feed cost a run (core/viewfeed.js), from the world's passes and work as its
 * metrics counted them: { ms (the pass's mean time a step it ran in), frames, bytes, records,
 * known (how many each player knew of, on the mean), bytesASecond (each player's frames, on the
 * mean, by the world's own time: 20 steps a second) }; null where no frame was made.
 */
export function viewsOf({ passes, work }, players) {
    const pass = passes["flush.views"];
    const frames = work["views.frames"] ?? 0;

    if (!pass || !frames || !players) {
        return null;
    }

    const steps = pass.calls;

    return {
        ms: (pass.seconds / steps) * 1000,
        frames,
        bytes: work["views.bytes"] ?? 0,
        records: work["views.records"] ?? 0,
        known: (work["views.known"] ?? 0) / steps / players,
        bytesASecond: ((work["views.bytes"] ?? 0) / steps / players) * (1000 / STEP_MS),
        // (Where the frames are made on a thread of their own, what a step's took there (ms):
        // `ms` is then what saying the step to it cost the world's thread. The server's feedThread)
        ...(work["views.apart"] ? { apart: work["views.apart"] / 1000 / steps } : {}),
    };
}

/**
 * The players' shadows, added up (core/shadow.js: each whole copy sent its frames beside
 * lockstep and holding them to its copy): { players (how many had one), frames, compared, late,
 * differences, lines (the first of them, in words, by whose they were), failures }. It fails if
 * any found a difference, or if one that asked was never sent a frame it could hold to its copy.
 */
export function shadowsOf(reports) {
    const had = reports.filter((report) => report.shadow);
    const sum = (key) => had.reduce((all, { shadow }) => all + (shadow[key] ?? 0), 0);
    const lines = had.flatMap(({ name, shadow }) => shadow.lines.map((line) => `${name}: ${line}`)).slice(0, 20);
    const failures = [];

    for (const { name, shadow } of had) {
        if (shadow.differences) {
            failures.push(`${name}'s frames differed from its copy ${shadow.differences} time(s) (values ${shadow.values}, membership ${shadow.membership}, events ${shadow.events}, faults ${shadow.faults}, over ${shadow.over}): ${shadow.lines[0] ?? ""}`);
        } else if (!shadow.compared) {
            failures.push(`${name} asked for its frames and held none to its copy (${shadow.frames} came)`);
        }
    }

    return { players: had.length, frames: sum("frames"), compared: sum("compared"), late: sum("late"), differences: sum("differences"), lines, failures };
}

/** How long a run (minutes) has to be for its delvers to have got onto a dungeon's floor (--dungeon). */
export const DELVE_SURE = 30;

/**
 * The delvers' goings in, added up (core/bot.js `delves`, of those sent: --dungeon): { players
 * (how many were sent), reached (how many got onto a floor), entered, out, minutes (inside,
 * between them), held (their shadows' frames held to a copy there), failures }. It fails if
 * none got onto a floor in a run of DELVE_SURE minutes or more.
 */
export function delvesOf(reports, { minutes }) {
    const sent = reports.filter((report) => report.delves);
    const sum = (key) => sent.reduce((all, { delves }) => all + (delves[key] ?? 0), 0);
    const reached = sent.filter(({ delves }) => delves.entered > 0).length;

    return { players: sent.length, reached, entered: sum("entered"), out: sum("out"), minutes: sum("inside") / 60000, held: sum("held"), failures: sent.length && !reached && minutes >= DELVE_SURE ? [`none of the ${sent.length} sent to a dungeon got onto its floor in ${minutes} minutes`] : [] };
}

/**
 * A world of a server's watched for `minutes` (from `started`, ms by Date.now): every
 * SERVER_SOAK.every the server's asked how it's keeping up, and what it says of that world and
 * of itself is noted and logged. Resolves to the samples ([{ minute, world, server }]: judge).
 */
export async function watched(server, world, { minutes, started = Date.now(), log = console.log }) {
    const samples = [];
    const end = started + minutes * 60000;
    let before = { at: performance.now(), cpu: null, rooms: 0, dropped: 0 };
    // (How late the supervisor's own event loop ran, each minute: the server's this process's,
    // its worlds in threads of their own. What the plan's 4-1 reads, for its net threads)
    const loop = new LoopDelay();
    const hundredths = (ms) => Math.round(ms * 100) / 100;

    for (let minute = 1; Date.now() < end; minute++) {
        await new Promise((resolve) => setTimeout(resolve, Math.min(SERVER_SOAK.every, Math.max(0, end - Date.now()))));

        const health = await server.manage.health();
        const told = health.worlds.find((one) => one.id === world) ?? null;
        const now = { at: performance.now(), cpu: told?.cpu ?? null, rooms: told?.made?.rooms ?? 0, dropped: told?.dropped ?? 0 };
        // (The share of one core the world's thread had this minute)
        const busy = now.cpu && before.cpu ? (now.cpu.user + now.cpu.system - before.cpu.user - before.cpu.system) / 1000 / (now.at - before.at) : null;
        // (And the tiles of buildings' insides it baked ahead this minute: a few as players come
        // near new buildings, none once they've stayed)
        const rooms = now.rooms - before.rooms;
        // (And the time it let go of this minute, fallen behind its clock, of the minute's own)
        const dropped = Math.max(0, now.dropped - before.dropped);
        const ms = now.at - before.at;

        before = now;
        const sample = {
            minute,
            world: told && { heap: told.memory?.heap ?? null, external: told.memory?.external ?? null, count: told.steps?.count ?? 0, mean: told.steps?.mean ?? 0, p99: told.steps?.p99 ?? 0, worst: told.steps?.worst ?? 0, present: told.present, actors: told.actors, busy, rooms, ms, dropped },
            server: health.server,
            // (ms: how much later than asked the supervisor's loop came round, this minute)
            loop: Object.fromEntries(Object.entries(loop.take() ?? { mean: 0, p99: 0, max: 0 }).map(([name, ms]) => [name, hundredths(ms)])),
        };

        samples.push(sample);
        log(`${minute} min: ${told ? `${told.present} in, steps p99 ${sample.world.p99.toFixed(1)} ms (worst ${sample.world.worst.toFixed(1)}), ${told.actors} in the battle, its thread ${busy === null ? "?" : `${Math.round(busy * 100)}%`} busy (${rooms} insides' tiles baked)${dropped > 0 ? `, ${(dropped / 1000).toFixed(1)} s let go` : ""}, world ${Math.round((sample.world.heap + sample.world.external) / 1048576)} MB` : "the world isn't going"}, server ${Math.round(health.server.rss / 1048576)} MB`);
    }

    loop.stop();

    return samples;
}

/** The supervisor's loop delay over a soak's samples (ms): the worst minute's 99th percentile, the worst of all, and the mean of the minutes' means. */
export function loopOf(samples) {
    const loops = samples.map((sample) => sample.loop).filter(Boolean);

    return loops.length ? { mean: Math.round((loops.reduce((sum, one) => sum + one.mean, 0) / loops.length) * 100) / 100, p99: Math.max(...loops.map((one) => one.p99)), max: Math.max(...loops.map((one) => one.max)) } : null;
}

export async function soakServer({ seed = 2, minutes = 120, players: count = 8, thin = 0, hold = false, fights = false, oneTown = false, tunnel = false, replication = null, shadow = false, feedThread = null, scenario = null, sockets = 0, untimed = false, dungeon = false, log = console.log } = {}) {
    // (Stage 2's scenario: a `shared` world, everyone human in the humans' town, in parties)
    const stage2 = scenario === "stage2";

    oneTown = oneTown || stage2;

    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-server-soak-"));
    const limits = limitsFor(count + thin, sockets);
    const server = await WorldServer.open(folder, { awake: () => ({ stop() {} }), router: false, funnel: false, ...(Object.keys(limits).length ? { limits } : {}) });
    const players = [];
    const samples = [];
    const failures = [];
    const started = Date.now();

    try {
        await server.listen(0, "127.0.0.1");
        // (Its bots play lockstep, the backup: each world by its own setting, not all by views)
        await server.settings.change({ worldsPlayed: "each" });

        // (Its views dark, if that's asked: before the world's opened, so its thread begins so)
        if (replication || shadow) {
            await server.settings.change({ replication: replication ?? "dark" });
        }

        // (And made where that's asked: the server's feedThread, a thread of their own if it isn't)
        if (feedThread) {
            await server.settings.change({ feedThread });
        }

        // (Through the tunnel listener: the internet answered there, as with Funnel on, on a port
        // of this machine's own that nothing outside it reaches)
        if (tunnel) {
            await server.settings.change({ internet: true, funnel: true });
            await server.listenTunnel(0);
        }

        const port = tunnel ? server.tunnelPort : server.port;
        const made = await server.createWorld({ name: "The soak", seed, race: "human", heroes: "brought", settings: { debugCommands: true, ...(stage2 ? { preset: "shared" } : {}) } });
        const raceOf = (k) => (oneTown ? "human" : SERVER_SOAK.peoples[k % SERVER_SOAK.peoples.length]);

        log(`World ${made.world} (seed ${seed}) on 127.0.0.1:${port}${tunnel ? ", its tunnel listener" : ""}${Object.keys(limits).length ? `; opened with ${JSON.stringify(limits)} in place of its limits` : ""}`);

        for (let k = 0; k < count; k++) {
            const race = raceOf(k);

            // (Owners all: the fights they start are theirs to start, with the debug commands)
            // (Its party, in the scenario: the first of each STAGE2.party leads it)
            const first = k - (k % STAGE2.party);
            const mates = Array.from({ length: STAGE2.party }, (_, j) => `Soak${first + j + 1}`).slice(0, Math.max(0, count - first));
            const part = stage2 ? { stage2: { name: `Soak${k + 1}`, leader: `Soak${first + 1}`, mates, party: first / STAGE2.party } } : {};

            players.push(await player({ port, world: made.world, key: made.ownerKey, name: `Soak${k + 1}`, race, seed: k + 1, shadow, delve: dungeon && k % 2 === 1, ...part }));
            log(`Soak${k + 1} in, as ${/^[aeiou]/.test(race) ? "an" : "a"} ${race}`);
        }

        if (thin) {
            const thins = Array.from({ length: thin }, (_, k) => ({ name: `Thin${k + 1}`, race: raceOf(count + k), seed: count + k + 1 }));

            players.push(await player({ port, world: made.world, key: made.ownerKey, players: thins, hold, fights }, { thin: true }));
            log(`${thin} thin players in${hold ? ", holding their sticks" : ""}${fights ? ", starting fights" : ""}`);
        }

        // (And so many more links held open beside theirs, all the while: --sockets)
        const holding = sockets > 0 ? holdSockets({ port, count: sockets, open: () => server.play.sockets.size }) : null;

        if (holding) {
            log(`${sockets} more links held open beside the players'`);
        }

        samples.push(...(await watched(server, made.world, { minutes, started, log })));

        const held = holding ? await holding.stop() : null;

        if (held) {
            failures.push(...socketFailures(held));
        }

        const reports = [];

        for (const one of players) {
            const said = await one.report();

            reports.push(...(Array.isArray(said) ? said : [{ name: one.name, race: one.race, ...said }]));
        }

        failures.push(...stayed(reports));

        // (Those sent into a dungeon, --dungeon: that some got there, in a run long enough to)
        const delves = dungeon ? delvesOf(reports, { minutes }) : null;

        if (delves) {
            failures.push(...delves.failures);
        }

        // (Each whole copy's shadow: its frames held to its copy, and nothing to differ)
        const shadows = shadow ? shadowsOf(reports) : null;

        if (shadows) {
            failures.push(...shadows.failures);
        }

        const judged = judge(samples);

        // (What the machine's speed decides, said and not judged where that's asked: --untimed)
        if (!untimed) {
            failures.push(...judged.failures);
        }

        // (The scenario: what it was to do, done; and the rules held, on every copy)
        const staged = stage2 ? judgeStage2(reports, { minutes }) : null;

        if (staged) {
            failures.push(...staged.failures);
        }

        // (And every step, tick and save of the run counted into the buckets the server's own
        // metrics keep: what its /metrics would say, so a run and a live server are read alike)
        const sum = (key) => reports.reduce((all, report) => all + (report[key] ?? 0), 0);

        const passes = server.metrics.passesOf(made.world);

        return { seed, minutes, options: { players: count, thin, hold, fights, layout: oneTown ? "one-town" : "spread", tunnel, ...(stage2 ? { scenario } : {}), ...(replication ? { replication } : {}), ...(shadow ? { shadow } : {}), ...(feedThread ? { feedThread } : {}), ...(sockets ? { sockets } : {}), ...(untimed ? { untimed } : {}), ...(dungeon ? { dungeon } : {}) }, limits, players: reports, samples, loop: loopOf(samples), ...(held ? { sockets: held } : {}), histograms: server.metrics.histogramsOf(made.world), passes, views: viewsOf(passes, count + thin), ...(shadows ? { shadows } : {}), ...(delves ? { delves } : {}), ...(staged ? { stage2: staged } : {}), judged, resyncs: sum("resyncs"), desyncs: sum("desyncs"), skips: sum("skips"), failures };
    } finally {
        for (const one of players) {
            one.stop();
        }

        await server.close().catch(() => {});
        await rm(folder, { recursive: true, force: true });
    }
}

const { values } = parseArgs({
    options: {
        join: { type: "string" },
        "join-thin": { type: "string" },
        minutes: { type: "string" },
        players: { type: "string" },
        thin: { type: "string" },
        hold: { type: "boolean" },
        fights: { type: "boolean" },
        spread: { type: "boolean" },
        "one-town": { type: "boolean" },
        tunnel: { type: "boolean" },
        replication: { type: "string" },
        "feed-thread": { type: "string" },
        shadow: { type: "boolean" },
        untimed: { type: "boolean" },
        dungeon: { type: "boolean" },
        scenario: { type: "string" },
        sockets: { type: "string" },
        seed: { type: "string" },
        json: { type: "boolean" },
        out: { type: "string" },
    },
    strict: false,
});

if (values.join) {
    await play(JSON.parse(values.join));
} else if (values["join-thin"]) {
    await playThin(JSON.parse(values["join-thin"]));
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
    if (values.scenario && values.scenario !== "stage2") {
        console.error("--scenario stage2 is the only scenario there is");
        process.exit(1);
    }

    if (values.spread && values["one-town"]) {
        console.error("--spread or --one-town, not both");
        process.exit(1);
    }

    const report = await soakServer({
        seed: Number(values.seed ?? 2),
        minutes: Number(values.minutes ?? 120),
        players: Number(values.players ?? 8),
        thin: Number(values.thin ?? 0),
        hold: values.hold === true,
        fights: values.fights === true,
        oneTown: values["one-town"] === true,
        tunnel: values.tunnel === true,
        replication: values.replication ?? null,
        feedThread: values["feed-thread"] ?? null,
        shadow: values.shadow === true,
        untimed: values.untimed === true,
        dungeon: values.dungeon === true,
        scenario: values.scenario ?? null,
        sockets: Number(values.sockets ?? 0),
    });

    // (Its report where it's asked for (--out: the server's own tests, server/servertests.js,
    // whose code may be somewhere nothing's to be written), else among the test results)
    if (values.out) {
        await writeFile(values.out, JSON.stringify(report, null, 2));
    } else {
        await mkdir(path.dirname(REPORT), { recursive: true });
        await writeFile(REPORT, JSON.stringify(report, null, 2));
    }

    if (values.json) {
        console.log(JSON.stringify(report, null, 2));
    }

    const { judged } = report;

    const thins = report.players.filter((one) => one.thin);

    if (thins.length) {
        const chars = thins.reduce((sum, one) => sum + Object.values(one.heard ?? {}).reduce((all, { chars: each }) => all + each, 0), 0);

        console.log(`${thins.length} thin players: each sent ${(chars / thins.length / (report.minutes * 60) / 1024).toFixed(1)} KB a second on the mean, ${thins.reduce((sum, one) => sum + (one.states ?? 0), 0)} sent the world again`);
    }

    if (report.views) {
        const { ms, known, bytesASecond, frames } = report.views;

        console.log(`Views, dark: ${ms.toFixed(3)} ms a step on the mean for everyone's, ${(bytesASecond / 1024).toFixed(1)} KB a second each player on the mean, ${known.toFixed(0)} known of each, ${frames} frames made${report.shadows ? "" : " and none sent"}`);
    }

    if (report.shadows) {
        const { players, frames, compared, late, differences } = report.shadows;

        console.log(`Shadows: ${players} players sent ${frames} frames beside lockstep, ${compared} held to their copies (${late} came too late to be), ${differences} differences`);
    }

    if (report.delves) {
        const { players, reached, entered, out, minutes: inside, held } = report.delves;

        console.log(`Dungeons: ${reached} of ${players} sent got onto a floor, ${entered} goings in and ${out} out, ${inside.toFixed(1)} minutes inside between them${report.shadows ? `, ${held} frames held to a copy there` : ""}`);
    }

    if (report.stage2) {
        const { players, partied, invaded, rifted, delved, runs, checks, faults, kills, killMs, spoils } = report.stage2;

        console.log(`Stage 2's scenario: ${partied} of ${players} in parties of ${STAGE2.party}; the invasion ${invaded ? "called" : "not called"}, the rift ${rifted ? "torn open" : "not torn open"}; ${delved} into the dungeon, ${runs} run(s) of it; the rules asked after ${checks} times, ${faults.length} fault(s)`);
        console.log(`  (reported, not judged: a foe ${(killMs / 1000).toFixed(1)} s to kill on the middle, of ${kills} one copy saw fall; spoils found ${spoils} times)`);
    }

    console.log(`The world sent again to a copy ${report.resyncs} time(s) in all: ${report.desyncs} for a copy found astray, ${report.skips} for one fallen too far behind to catch up`);
    if (report.sockets) {
        console.log(`Links held open beside the players': ${report.sockets.asked} asked for at once, the server's most ${report.sockets.most}; ${report.sockets.opened} opened and ${report.sockets.answered} answered in all, ${report.sockets.refused} refused`);
    }

    console.log(`Memory ${judged.settled ? `${Math.round(judged.settled / 1048576)} MB an hour in, ${Math.round(judged.latest / 1048576)} MB at the end (${judged.growth >= 0 ? "+" : ""}${Math.round(judged.growth * 100)}%)` : "not yet an hour in"}; steps' worst minute p99 ${judged.timed === 0 ? "not judged (no minute after its warming)" : `${judged.worstP99.toFixed(1)} ms`}; pace ${(judged.pace * 100).toFixed(1)}%`);
    if (report.options.untimed && judged.failures.length) {
        console.log(`Said, not judged (--untimed):\n${judged.failures.map((why) => `  ${why}`).join("\n")}`);
    }

    console.log(report.failures.length ? `Failed:\n${report.failures.map((why) => `  ${why}`).join("\n")}` : "Passed");
    process.exit(report.failures.length ? 1 : 0);
}
