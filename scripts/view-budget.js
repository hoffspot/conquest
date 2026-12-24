// What the view feed costs a step, measured flat out (generated/multiplayer_scaling_plan.md
// 3-17, gate (a)'s "dark views cost no more than 0.5 ms a step at 8 players"): a replicated
// world hosted in this one thread, its players playing from their views alone over links that
// take no time (core/bot.js ViewBot), stepped as fast as the machine goes with the probes
// installed, and the time `flush.views` took of each step (core/viewfeed.js). A step's frames
// are handed to the players once its flush is done, so their taking of them isn't in either.
//
// It's the load's kind of measure (scripts/load.js), where a soak's is a world server's: a soak
// steps its world at its own pace, a step every 50 ms, in a thread that's idle most of the
// time, and a machine may run such a thread slowly (a laptop's efficiency cores, a low clock).
// So one machine's soak can say more milliseconds than another's for the same work. This says
// what the work is, with the processor kept busy: the number to compare between machines.
//
//     npm run view-budget                    # 8 players, 180 s of the world's time, seed 2
//     npm run view-budget -- --players 25    # more of them
//     npm run view-budget -- --seconds 600   # longer (the cost rises as players spread and know of more)
//     npm run view-budget -- --one-town      # everyone human, in the one town
//     npm run view-budget -- --json          # the numbers as JSON (--out <file> writes them there too)
//
// It judges nothing and exits 0: it's a measure.
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { STEP_MS } from "../client/js/core/battle.js";
import { ViewBot } from "../client/js/core/bot.js";
import { Host } from "../client/js/core/host.js";
import { Hosting, MOST_PLAYERS } from "../client/js/core/netplay.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { install, Probes, uninstall } from "../client/js/core/probe.js";

/** How it's played unless asked otherwise: its players, how long (s of the world's time), how much of that's left out as it settles, and the peoples they're of in turn (as a soak's: scripts/server-soak.js). */
export const VIEW_BUDGET = Object.freeze({ players: 8, seconds: 180, settle: 20, peoples: Object.freeze(["human", "elf", "orc", "cat", "lizard", "darkElf"]) });

/**
 * The view feed measured: `players` playing from their views in a replicated world of `seed`
 * for `seconds` of its time, the first `settle` of them left out. Returns { players, seconds,
 * steps, views: { ms (a step, on the mean), share (of the whole step's time), frames, bytes,
 * bytesASecond (each player), known (of each, on the mean) }, step: { ms (the whole of a step
 * and what's sent after it, on the mean) }, took (s by the clock), faults (the players'
 * mirrors', which should have none) }.
 */
export function viewBudget({ seed = 2, players: count = VIEW_BUDGET.players, seconds = VIEW_BUDGET.seconds, settle = VIEW_BUDGET.settle, oneTown = false } = {}) {
    const world = buildWorld({ seed });
    const host = new Host(world, { populate: false });
    const bots = new Map();
    // (One world for all their mirrors' battles to stand in: never stepped, so it's shared)
    const shared = buildWorld({ seed });
    let now = 0;
    // (What a step's flush sends is handed over once the flush is done, in the order it was sent:
    // a player's taking of a frame, its mirror's work, is the game's cost and never the feed's,
    // and taken as it's sent it was a third of what this said the feed cost)
    const sent = [];
    let flushing = false;
    const hand = (deliver) => (flushing ? sent.push(deliver) : deliver());
    const hosting = new Hosting(host, {
        send: (peer, text) => hand(() => bots.get(peer)?.hear(text)),
        sendBinary: (peer, bytes) => {
            const frame = Uint8Array.from(bytes);

            hand(() => bots.get(peer)?.frame(frame));
        },
    });

    host.populate();
    // (As many as asked for let in, as a soak's server is opened to take them: a measure's own world, no player's)
    hosting.most = Math.max(count, MOST_PLAYERS);
    hosting.session.netcode = "replicated";
    hosting.views.mode = "on";

    for (let k = 0; k < count; k++) {
        const name = `View${k + 1}`;
        const bot = new ViewBot({ send: (text) => hosting.hear(name, text), seed: k + 1, clock: () => now, build: () => shared });

        bots.set(name, bot);
        bot.hello({ hero: { name, shape: {}, look: {}, weapon: "sword", boots: false, race: oneTown ? "human" : VIEW_BUDGET.peoples[k % VIEW_BUDGET.peoples.length] } });
    }

    const play = (steps) => {
        let spent = 0;

        for (let k = 0; k < steps; k++) {
            now += STEP_MS;

            const before = performance.now();

            hosting.views.heard(host.advance(STEP_MS));
            flushing = true;

            try {
                hosting.flush();
            } finally {
                flushing = false;
            }

            spent += performance.now() - before;

            for (const deliver of sent.splice(0)) {
                deliver();
            }

            for (const bot of bots.values()) {
                bot.tick(STEP_MS);
            }
        }

        return spent;
    };

    // (As it settles: everyone welcomed, the ground round them made, their first whole frames sent)
    play(Math.round((settle * 1000) / STEP_MS));

    const steps = Math.round(((seconds - settle) * 1000) / STEP_MS);
    const probes = install(new Probes({ clock: () => performance.now() }));
    const began = performance.now();
    let spent;

    try {
        spent = play(steps);
    } finally {
        uninstall();
    }

    const took = (performance.now() - began) / 1000;
    const { passes, counts } = probes.toJSON();
    const views = passes["flush.views"]?.ms ?? 0;
    const frames = counts["views.frames"] ?? 0;
    const bytes = counts["views.bytes"] ?? 0;
    const round = (value, places = 3) => Math.round(value * 10 ** places) / 10 ** places;

    return {
        seed,
        players: count,
        seconds,
        steps,
        views: {
            ms: round(views / steps),
            share: round(spent ? views / spent : 0),
            frames,
            bytes,
            bytesASecond: Math.round(bytes / count / ((steps * STEP_MS) / 1000)),
            known: round(frames ? (counts["views.known"] ?? 0) / frames : 0, 1),
        },
        step: { ms: round(spent / steps) },
        took: round(took, 1),
        faults: [...bots.values()].reduce((sum, bot) => sum + (bot.report().faults ?? 0), 0),
    };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
    const { values } = parseArgs({
        options: { players: { type: "string" }, seconds: { type: "string" }, seed: { type: "string" }, "one-town": { type: "boolean" }, json: { type: "boolean" }, out: { type: "string" } },
    });
    const report = viewBudget({
        seed: Number(values.seed ?? 2),
        players: Number(values.players ?? VIEW_BUDGET.players),
        seconds: Number(values.seconds ?? VIEW_BUDGET.seconds),
        oneTown: values["one-town"] === true,
    });

    // (Its report where it's asked for: the server's own tests, server/servertests.js)
    if (values.out) {
        await writeFile(values.out, JSON.stringify(report, null, 2));
    }

    if (values.json) {
        console.log(JSON.stringify(report, null, 2));
    } else {
        console.log(`${report.players} players from views alone, seed ${report.seed}: ${report.steps} steps (${report.seconds} s of the world's time, its first ${VIEW_BUDGET.settle} s left out) in ${report.took} s, flat out`);
        console.log(`The view feed: ${report.views.ms.toFixed(3)} ms a step on the mean for everyone's (${(report.views.share * 100).toFixed(0)}% of a step's ${report.step.ms.toFixed(3)} ms), ${(report.views.bytesASecond / 1024).toFixed(1)} KB a second each player, ${report.views.known} known of each, ${report.views.frames} frames made`);
        console.log(report.faults ? `${report.faults} fault(s) in the players' mirrors` : "No faults in the players' mirrors.");
    }
}
