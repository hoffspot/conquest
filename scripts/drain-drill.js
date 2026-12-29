// The drain and restart drill (generated/multiplayer_scaling_plan.md 6C-3's gate): a real world
// server (server/world-server.js) in a folder of its own, with a world that keeps its players'
// heroes and thin players in it (core/bot.js ThinBot: each speaks what a game speaks, holding no
// copy of the world), given notice and drained as its keeper would (server/manage.js drain),
// stopped, and started again from the same folder on the same port, as its launcher does it
// (server/launch.js). Each player's game does what the game does (client/js/app/rejoin.js
// RESTART): told its link's closed for the restart, it tries the way back in again and again,
// each wait a little different, and goes in as the hero it had.
//
// It says how long each was out (from its link closing to the world welcoming it again), and
// fails if the 95th percentile is over DRAIN_DRILL.back (30 s), if anyone isn't back, isn't who
// they were, or their hero isn't there (a character lost), or if they weren't told first (the
// notice, the world stopped for the restart, and why the link closed).
//
//     npm run drill:drain                                 # 25 players, 20 seconds' notice
//     npm run drill:drain -- --players 8 --notice 12      # fewer, sooner
//     npm run drill:drain -- --json                       # the report as JSON
//     npm run drill:drain -- --out report.json            # and written there
//
// Nothing of a server that's running is touched: its own folder (deleted after), its own port.

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { RESTART, restartWait } from "../client/js/app/rejoin.js";
import { addressOf, KnownServers, ServerClient } from "../client/js/app/servers.js";
import { ThinBot } from "../client/js/core/bot.js";
import { decode } from "../client/js/core/wire.js";
import { LIMITS } from "../server/access/limits.js";
import { WORLD_SETTINGS } from "../server/storage/worlds.js";
import { WorldServer } from "../server/world-server.js";

/**
 * The drill: how many players, how many seconds' notice they're given, how long they play first
 * (`play`, ms) and how often each is moved on (`tick`); and its gate, the 95th percentile of how
 * long they were out (`back`, ms: the plan's 30 s). `welcome` is how long one try waits to be
 * welcomed (ms) before it's taken to have failed, and `present` how long the world's given to
 * say they're all in it once they're back.
 */
export const DRAIN_DRILL = Object.freeze({ players: 25, notice: 20, play: 8000, tick: 100, back: 30000, welcome: 20000, present: 15000, peoples: Object.freeze(["human", "elf", "dwarf", "orc"]) });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// What a game keeps of the servers it knows, in memory (app/servers.js KnownServers' storage)
function memory() {
    const kept = new Map();

    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) };
}

/** The `share` percentile (0 to 1) of `values` (ms), the nearest rank; 0 of none. */
export function percentile(values, share) {
    const sorted = [...values].sort((a, b) => a - b);

    return sorted.length ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(share * sorted.length) - 1))] : 0;
}

/**
 * What a drill's players came to: `players` [{ name, out (ms out of the world, or null if never
 * back), tries, notices, paused, closed, same (who they were), hero (theirs still there) }].
 * Returns { times: { p50, p95, worst }, back, failures }.
 */
export function judgeDrill(players, { back = DRAIN_DRILL.back } = {}) {
    const times = players.filter((one) => one.out !== null).map((one) => one.out);
    const failures = [];
    const names = (test) => players.filter(test).map((one) => one.name);
    const fail = (who, words) => who.length && failures.push(`${who.length} of ${players.length} ${words}: ${who.slice(0, 6).join(", ")}${who.length > 6 ? "…" : ""}`);

    fail(names((one) => one.out === null), "never came back");
    fail(names((one) => one.closed !== "server-restarting"), "weren't told their link closed for the restart");
    fail(names((one) => one.notices < 1), "weren't given notice");
    fail(names((one) => one.out !== null && !one.same), "came back as someone else");
    fail(names((one) => one.out !== null && !one.hero), "came back without their hero (a character lost)");

    const p95 = percentile(times, 0.95);

    if (times.length && p95 > back) {
        failures.push(`The 95th percentile of the time out was ${(p95 / 1000).toFixed(1)} s: over ${back / 1000} s.`);
    }

    return { times: { p50: percentile(times, 0.5), p95, worst: Math.max(0, ...times) }, back: times.length, failures };
}

/**
 * The drill, played: `players` thin players in a world that keeps heroes, on a server of its
 * own, given `notice` seconds, drained, the server started again; resolves to the report
 * ({ seed, options, restart (ms the server was down), times, back, players, failures }).
 */
export async function drainDrill({ players: count = DRAIN_DRILL.players, notice = DRAIN_DRILL.notice, seed = 2, play = DRAIN_DRILL.play, log = console.log } = {}) {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-drain-drill-"));
    const limits = { ...(count > WORLD_SETTINGS.mostPlayers.max ? { mostPlayers: count } : {}), ...(count > LIMITS.players ? { players: count } : {}), ...(count > LIMITS.socketsPerAddress ? { socketsPerAddress: count } : {}) };
    const bots = [];
    let server = null;
    let port = 0;
    let world = null;
    let key = null;
    let down = null;
    let ticking = null;

    // (Stopped and started again from the same folder, on the same port: its launcher's part)
    const restart = async () => {
        const began = performance.now();

        await server.close();
        server = await open();
        await server.listen(port, "127.0.0.1");
        down = performance.now() - began;
        log(`The server stopped and started again in ${(down / 1000).toFixed(1)} s`);
    };
    const open = () => WorldServer.open(folder, { awake: () => ({ stop() {} }), router: false, funnel: false, restarts: true, onRestart: () => restart().catch((error) => log(`It couldn't be started again: ${error.message}`)), ...(Object.keys(limits).length ? { limits } : {}) });

    // One player in: who they are to the server, and their hero (theirs by its name, the second time)
    const comeIn = async (one) => {
        const client = new ServerClient(one.servers.remember(addressOf(`127.0.0.1:${port}`)), { servers: one.servers, secure: false });
        const entered = await client.enter({ world, key });
        const theirs = entered.heroes?.find((hero) => hero.name === one.name) ?? null;
        const again = one.player !== null;

        if (again) {
            one.same = entered.player === one.player;
            one.hero = Boolean(theirs);
        }

        one.player ??= entered.player;

        const bot = new ThinBot({ send: (text) => link.data(text), seed: one.seed, clock: () => performance.now() });
        const { link } = await client.play({
            world,
            session: entered.session,
            character: { hero: { name: one.name, race: one.race, weapon: "sword", boots: false, shape: {}, look: {} } },
            hero: theirs ? theirs.slot : "new",
            onClosed: (reason) => {
                // (Only the link it's playing on: one a try left behind says nothing)
                if (one.link === link) {
                    one.closed = reason;
                    one.bot = null;
                    one.outAt = performance.now();

                    if (reason === "server-restarting") {
                        comeBack(one).catch((error) => log(`${one.name} couldn't come back: ${error.message}`));
                    }
                }
            },
        });

        one.link = link;
        link.onData = (text) => {
            const message = decode(text);

            if (message?.kind === "notice" && message.seconds !== null) {
                one.notices++;
            } else if (message?.kind === "paused" && message.why === "restarting") {
                one.paused = true;
            }

            bot.hear(text);
        };
        link.onLost = () => {};
        link.onFound = () => {};

        // (Welcomed: in the world, as who they are there)
        const end = performance.now() + DRAIN_DRILL.welcome;

        while (!bot.me) {
            if (one.link !== link || performance.now() > end || bot.refused || bot.kicked) {
                link.close();
                throw new Error(bot.refused ? `refused (${bot.refused})` : "not welcomed in time");
            }

            await sleep(25);
        }

        one.bot = bot;
    };

    // Back in after the restart, as the game goes about it (app/rejoin.js RESTART): tried again and again, each wait its own
    const comeBack = async (one) => {
        for (let tries = 0; performance.now() - one.outAt < RESTART.for; tries++) {
            await sleep(restartWait(tries));
            one.tries = tries + 1;

            try {
                await comeIn(one);
                one.out = performance.now() - one.outAt;

                return;
            } catch {
                // (Not up yet, or not letting anyone in yet: again)
            }
        }
    };

    try {
        server = await open();
        await server.listen(0, "127.0.0.1");
        port = server.port;
        // (Its bots play lockstep, the backup: the notice, the stop and the coming back are the
        // server's doing, however a world's played. By views: e2e/restart.spec.js)
        await server.settings.change({ worldsPlayed: "lockstep" });

        const made = await server.createWorld({ name: "The drill", seed, race: "human", heroes: "kept" });

        world = made.world;
        key = made.playerKey;
        log(`World ${world} (seed ${seed}, its heroes kept) on 127.0.0.1:${port}${Object.keys(limits).length ? `; opened with ${JSON.stringify(limits)} in place of its limits` : ""}`);

        for (let k = 0; k < count; k++) {
            const one = { name: `Drill${k + 1}`, race: DRAIN_DRILL.peoples[k % DRAIN_DRILL.peoples.length], seed: k + 1, servers: new KnownServers(memory()), player: null, link: null, bot: null, closed: null, outAt: null, out: null, tries: 0, notices: 0, paused: false, same: false, hero: false };

            bots.push(one);
            await comeIn(one);
        }

        log(`${count} players in`);

        let last = performance.now();

        ticking = setInterval(() => {
            const now = performance.now();

            for (const { bot } of bots) {
                bot?.tick(now - last);
            }

            last = now;
        }, DRAIN_DRILL.tick);

        await sleep(play);
        await server.manage.drain({ minutes: notice / 60, why: "restart", by: "the drill" });
        log(`${notice} seconds' notice given`);

        // (Everyone out and back, or as long as a game tries)
        const end = performance.now() + notice * 1000 + RESTART.for + DRAIN_DRILL.welcome;

        while (performance.now() < end && bots.some((one) => one.out === null && (one.outAt === null || performance.now() - one.outAt < RESTART.for + DRAIN_DRILL.welcome))) {
            await sleep(100);
        }

        const said = bots.map(({ name, out, tries, notices, paused, closed, same, hero }) => ({ name, out: out === null ? null : Math.round(out), tries, notices, paused, closed, same, hero }));
        const judged = judgeDrill(said);

        // (And the world going again with them all in it: as its thread next says how it is, which
        // it does every so often, not the moment the last of them is welcomed)
        const presentNow = () => server.registry.entries.get(world)?.thread?.state?.present ?? 0;

        for (const until = performance.now() + DRAIN_DRILL.present; judged.back === count && presentNow() < count && performance.now() < until; ) {
            await sleep(100);
        }

        const present = presentNow();

        if (judged.back === count && present < count) {
            judged.failures.push(`Only ${present} of ${count} were present in the world once they were back.`);
        }

        return { seed, options: { players: count, notice }, limits, restart: down === null ? null : Math.round(down), times: judged.times, back: judged.back, stopped: said.filter((one) => one.paused).length, players: said, failures: judged.failures };
    } finally {
        clearInterval(ticking);

        for (const one of bots) {
            one.link?.close();
        }

        await server?.close().catch(() => {});
        await rm(folder, { recursive: true, force: true });
    }
}

/** A drill's report in a few lines, as it's said at the end. */
export function drillWords(report) {
    const { times, players, failures } = report;
    const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
    const tries = Math.max(0, ...players.map((one) => one.tries));

    return [
        `${report.back} of ${report.options.players} players back after ${report.options.notice} seconds' notice and the restart${report.restart === null ? "" : ` (the server down ${seconds(report.restart)})`}.`,
        `Out of the world: median ${seconds(times.p50)}, 95th percentile ${seconds(times.p95)} (it may be ${DRAIN_DRILL.back / 1000} s), longest ${seconds(times.worst)}; ${tries === 1 ? "1 try" : `${tries} tries`} at the most.`,
        `Told first: ${players.filter((one) => one.notices > 0).length} given notice (${Math.max(0, ...players.map((one) => one.notices))} times at the most), ${report.stopped} saw the world stopped for it, ${players.filter((one) => one.closed === "server-restarting").length} told why their link closed.`,
        `Characters: ${players.filter((one) => one.same).length} came back as who they were, ${players.filter((one) => one.hero).length} to the hero they had.`,
        failures.length ? `FAILED:\n${failures.map((line) => `  ${line}`).join("\n")}` : "Passed: everyone back in time, as who they were, no character lost.",
    ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { values } = parseArgs({ options: { players: { type: "string" }, notice: { type: "string" }, seed: { type: "string" }, json: { type: "boolean" }, out: { type: "string" } } });
    const report = await drainDrill({ players: Number(values.players ?? DRAIN_DRILL.players), notice: Number(values.notice ?? DRAIN_DRILL.notice), seed: Number(values.seed ?? 2) });

    if (values.out) {
        await writeFile(values.out, JSON.stringify(report, null, 2));
    }

    console.log(values.json ? JSON.stringify(report, null, 2) : drillWords(report));
    process.exit(report.failures.length ? 1 : 0);
}
