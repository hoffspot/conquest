// The trading soak (generated/multiplayer_scaling_plan.md 6D-4): players who do nothing but trade
// with each other, on a real world server (server/world-server.js) whose process is killed dead
// again and again, with no warning, and started again from the same folder on the same port. The
// server keeps its worlds in its database as well as its files (storage "both"), so every trade
// is kept as it's made and every world opened from a save has its heroes as that save had them
// (server/ledgering.js).
//
// The players stand where they came in, in pairs, and pass one gold piece back and forth: asked,
// taken, offered, agreed by both, as a game does it. Nothing else in the world makes gold or
// spends it, so all the gold their heroes have between them must be what they came with, to the
// piece, every time the server's dead (read then from what it kept) and at the end. It fails if
// it ever isn't, if a hero's lost, if anyone can't come back after a kill, or if no trades were
// made at all.
//
//     npm run soak:trade                                  # 4 players, 6 kills 20 s apart
//     npm run soak:trade -- --kills 20 --every 15         # longer
//     npm run soak:trade -- --json                        # the report as JSON
//     npm run soak:trade -- --out report.json             # and written there
//
// Nothing of a server that's running is touched: its own folder (deleted after), its own port.
// The server is a process of its own (this script again, with --serve), so that it can be killed.

import { fork } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { addressOf, KnownServers, ServerClient } from "../client/js/app/servers.js";
import { decode, encode } from "../client/js/core/wire.js";
import { closeDatabases } from "../server/storage/sqlite.js";
import { WorldStore } from "../server/storage/worlds.js";
import { WorldServer } from "../server/world-server.js";

/**
 * The soak: how many players (in pairs), how many times the server's killed and how long apart
 * (`every`, s); what a hero's made with (`start`, gold: core/progress.js); how long a player
 * waits to be welcomed (`welcome`, ms), for a command to be had (`had`), and to get back in
 * after a kill (`back`); how long the server's given to start (`up`).
 */
export const TRADE_SOAK = Object.freeze({ players: 4, kills: 6, every: 20, start: 20, welcome: 30000, had: 5000, back: 90000, up: 60000, ping: 1000 });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const SELF = fileURLToPath(import.meta.url);

// What a game keeps of the servers it knows, in memory (app/servers.js KnownServers' storage)
function memory() {
    const kept = new Map();

    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) };
}

// ---- The server, a process of its own: told where, it says once it's up (and of the world it made, the first time)

async function serve(folder, port) {
    const open = () => WorldServer.open(folder, { awake: () => ({ stop() {} }), router: false, funnel: false });
    let server = await open();

    // (Its worlds in its database too: the setting takes effect as it starts. Its bots play
    // lockstep, the backup: what's kept of a trade is the world's doing, however it's played)
    if (server.settings.get("storage") !== "both") {
        await server.settings.change({ storage: "both", setAsideMinutes: 0, worldsPlayed: "lockstep" });
        await server.close();
        server = await open();
    }

    await server.listen(port, "127.0.0.1");

    const [existing] = [...server.worlds.keys()];
    const made = existing ? null : await server.createWorld({ name: "The trading soak", seed: 2, race: "human", heroes: "kept" });

    // (Its player key goes to the soak by the processes' own channel, never to anything printed)
    process.send({ up: true, port: server.port, world: existing ?? made.world, ...(made ? { key: made.playerKey } : {}) });
    process.on("message", async (message) => {
        if (message?.stop) {
            await server.close().catch(() => {});
            process.exit(0);
        }
    });
}

// ---- A player who only trades: what a game says, by hand, holding no copy of the world

class Trader {
    constructor(name) {
        Object.assign(this, { name, servers: new KnownServers(memory()), player: null, link: null, me: null, seq: 0, had: 0, refused: null, trades: 0 });
    }

    hear(text) {
        // (Only what's of itself is read: its welcome, its own hero's word, a refusal)
        if (text.startsWith('{"kind":"welcome"')) {
            this.me = decode(text).id;
            this.link?.data(encode({ kind: "ready" }));
        } else if (text.startsWith('{"kind":"self"')) {
            this.had = Math.max(this.had, decode(text).seq ?? 0);
        } else if (text.startsWith('{"kind":"refused"')) {
            this.refused = decode(text).reason;
        }
    }

    get in() {
        return Boolean(this.link && this.me);
    }

    /** A command, and the world's word that it's had it. Returns whether it was. */
    async does(command) {
        const { link } = this;
        const seq = ++this.seq;

        link.data(encode({ kind: "command", seq, command }));

        for (const end = performance.now() + TRADE_SOAK.had; performance.now() < end; ) {
            if (this.link !== link) {
                return false;
            }

            if (this.had >= seq) {
                return true;
            }

            await sleep(10);
        }

        return false;
    }
}

/**
 * What a soak came to (`report`: { kills, checks: [{ gold, heroes }] (what was kept, each time
 * the server was dead and at the end), trades, players, back (how many came back after every
 * kill) }): its failures, in words.
 */
export function judgeTrades({ options, checks = [], trades = 0, lost = [] }) {
    const failures = [];
    const due = options.players * TRADE_SOAK.start;

    checks.forEach(({ gold, heroes, when }) => {
        // (A hero's first kept at its first trade: before that there's none of it to count)
        if (gold !== heroes * TRADE_SOAK.start) {
            failures.push(`${when}: ${heroes} heroes had ${gold} gold between them, not ${heroes * TRADE_SOAK.start}.`);
        }

        if (heroes > options.players) {
            failures.push(`${when}: ${heroes} heroes kept, of ${options.players} players.`);
        }
    });

    const last = checks.at(-1);

    if (!last || last.heroes !== options.players || last.gold !== due) {
        failures.push(`At the end ${last?.heroes ?? 0} heroes had ${last?.gold ?? 0} gold: ${options.players} should have ${due}.`);
    }

    if (trades < options.kills + 1) {
        failures.push(`Only ${trades} trades were kept: too few to have tried anything.`);
    }

    failures.push(...lost);

    return failures;
}

/**
 * The soak (the header says what it does). Resolves to its report: { options, kills (made),
 * checks, trades (kept in the ledger at the end), undone (rows put back as the world was opened
 * from a save), failures, ok }.
 */
export async function tradeSoak({ players: count = TRADE_SOAK.players, kills = TRADE_SOAK.kills, every = TRADE_SOAK.every, log = console.log } = {}) {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-trade-soak-"));
    // (Named in letters alone: a hero's name is kept without anything else)
    const traders = Array.from({ length: count - (count % 2) }, (_, k) => new Trader(`Trader ${String.fromCharCode(65 + (k % 26))}${k >= 26 ? String.fromCharCode(65 + Math.floor(k / 26) - 1) : ""}`));
    const options = { players: traders.length, kills, every };
    const checks = [];
    const lost = [];
    let child = null;
    let port = 0;
    let world = null;
    let key = null;
    let trading = true;

    // The server started (again): resolved once it says it's up
    const start = () =>
        new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error("the server didn't start in time")), TRADE_SOAK.up);

            child = fork(SELF, ["--serve", folder, String(port)], { stdio: ["ignore", "ignore", "inherit", "ipc"] });
            child.once("message", (message) => {
                clearTimeout(timer);
                port = message.port;
                world = message.world;
                key = message.key ?? key;
                resolve();
            });
            child.once("exit", () => clearTimeout(timer));
        });
    // Killed dead: no warning, nothing saved, nobody told
    const kill = () =>
        new Promise((resolve) => {
            child.once("exit", resolve);
            child.kill("SIGKILL");
        });
    // What the server kept, read while it's dead (as it will read it, starting again)
    const check = async (when) => {
        const stored = await new WorldStore(folder, { storage: () => "both" }).open(world);
        const { gold, heroes } = await stored.store.characters.holdings();
        const rows = await stored.store.ledger.since(0);

        closeDatabases();
        checks.push({ when, gold, heroes });

        return { trades: rows.filter(({ entry }) => entry.kind === "trade").length, undone: rows.filter(({ entry }) => entry.kind === "undone").reduce((sum, { entry }) => sum + (entry.rows ?? 0), 0) };
    };
    // One player in: who they are to the server, and their hero (theirs by its name, once it's kept)
    const comeIn = async (one) => {
        const client = new ServerClient(one.servers.remember(addressOf(`127.0.0.1:${port}`)), { servers: one.servers, secure: false });
        const entered = await client.enter({ world, key });
        // (Their hero: the one the world keeps for them, once it keeps one)
        const theirs = entered.heroes?.[0] ?? null;

        if ((entered.heroes?.length ?? 0) > 1) {
            throw new Error("has more heroes than the one they made");
        }

        if (one.player !== null && entered.player !== one.player) {
            throw new Error("came back as someone else");
        }

        one.player ??= entered.player;
        one.me = null;
        one.refused = null;
        one.seq = 0;
        one.had = 0;

        const { link } = await client.play({ world, session: entered.session, character: { hero: { name: one.name, race: "human", weapon: "sword", boots: false, shape: {}, look: {} } }, hero: theirs ? theirs.slot : "new", onClosed: () => (one.link === link ? (one.link = null) : null) });

        one.link = link;
        link.onData = (text) => one.hear(text);
        link.onLost = () => (one.link === link ? (one.link = null) : null);
        link.onFound = () => {};

        for (const end = performance.now() + TRADE_SOAK.welcome; !one.me; ) {
            if (one.link !== link || performance.now() > end || one.refused) {
                link.close();
                one.link = null;
                throw new Error(one.refused ? `refused (${one.refused})` : "not welcomed in time");
            }

            await sleep(25);
        }
    };
    // Back in after a kill: tried till it works, or too long's gone by
    const comeBack = async (one) => {
        for (const end = performance.now() + TRADE_SOAK.back; performance.now() < end; ) {
            try {
                await comeIn(one);

                return true;
            } catch {
                await sleep(500);
            }
        }

        return false;
    };
    // A pair, passing a gold piece back and forth for as long as the soak goes on
    const pair = async (a, b) => {
        for (let turn = 0; trading; turn++) {
            const [from, to] = turn % 2 ? [b, a] : [a, b];

            if (!from.in || !to.in) {
                await sleep(100);

                continue;
            }

            // (Asked, taken, a piece offered, agreed by both: any of it lost to a kill is begun again)
            const done = (await from.does({ type: "trade", with: to.me })) && (await to.does({ type: "trade", with: from.me })) && (await from.does({ type: "offer", gold: 1, items: [] })) && (await from.does({ type: "agree", rev: 1 })) && (await to.does({ type: "agree", rev: 1 }));

            if (done) {
                from.trades++;
            } else {
                // (Whatever was left half done let go of, if they're still in)
                await Promise.all([from, to].filter((one) => one.in).map((one) => one.does({ type: "cancel" })));
                await sleep(100);
            }
        }
    };
    const pinging = setInterval(() => {
        for (const one of traders) {
            if (one.in) {
                one.link.data(encode({ kind: "ping", t: performance.now() }));
            }
        }
    }, TRADE_SOAK.ping);
    let pairs;

    try {
        await start();
        log(`A world server of its own on 127.0.0.1:${port}, its worlds in its database too; world ${world}`);

        for (const one of traders) {
            await comeIn(one);
        }

        log(`${traders.length} players in, trading in pairs`);
        pairs = Array.from({ length: traders.length / 2 }, (_, k) => pair(traders[2 * k], traders[2 * k + 1]));

        for (let k = 1; k <= kills; k++) {
            await sleep(every * 1000);
            await kill();

            const { trades, undone } = await check(`After kill ${k}`);

            log(`Killed (${k} of ${kills}): ${checks.at(-1).heroes} heroes kept with ${checks.at(-1).gold} gold between them; ${trades} trades in the ledger so far, ${undone} put back`);
            await start();

            const back = await Promise.all(traders.map((one) => comeBack(one)));

            traders.forEach((one, n) => {
                if (!back[n]) {
                    lost.push(`${one.name} couldn't come back after kill ${k}.`);
                }
            });
        }

        await sleep(every * 1000);
        trading = false;
        await Promise.all(pairs);

        for (const one of traders) {
            one.link?.close();
            one.link = null;
        }

        // (Stopped as a server's stopped, everyone kept as they leave; then read once more)
        await new Promise((resolve) => {
            child.once("exit", resolve);
            child.send({ stop: true });
        });
        child = null;

        const { trades, undone } = await check("At the end");
        const report = { options, kills, checks, trades, undone, asked: traders.reduce((sum, one) => sum + one.trades, 0), lost };
        const failures = judgeTrades(report);

        return { ...report, failures, ok: failures.length === 0 };
    } finally {
        trading = false;
        clearInterval(pinging);

        for (const one of traders) {
            one.link?.close();
        }

        if (child) {
            await kill().catch(() => {});
        }

        closeDatabases();
        await rm(folder, { recursive: true, force: true });
    }
}

/** A soak's report in a few lines, as it's said at the end. */
export function tradeWords(report) {
    const { options, checks, trades, undone, asked, failures } = report;
    const last = checks.at(-1);

    return [
        `${options.players} players traded for ${Math.round(((options.kills + 1) * options.every) / 60)} minutes while the server was killed ${options.kills} times: ${asked} trades made, ${trades} of them in the ledger at the end, ${undone} put back with the world as it was opened from a save.`,
        `Each time it was dead, and at the end, the heroes it kept had all their gold between them and no more: ${last ? `${last.gold} gold, ${last.heroes} heroes` : "nothing read"}.`,
        failures.length ? `FAILED:\n${failures.map((line) => `  ${line}`).join("\n")}` : "Passed: nothing had twice, nothing lost, everyone back every time.",
    ].join("\n");
}

if (process.argv[1] === SELF) {
    if (process.argv[2] === "--serve") {
        await serve(process.argv[3], Number(process.argv[4]));
    } else {
        const { values } = parseArgs({ options: { players: { type: "string" }, kills: { type: "string" }, every: { type: "string" }, json: { type: "boolean" }, out: { type: "string" } } });
        const number = (value, otherwise) => (Number.isFinite(Number(value)) && value !== undefined ? Number(value) : otherwise);
        const report = await tradeSoak({ players: number(values.players, TRADE_SOAK.players), kills: number(values.kills, TRADE_SOAK.kills), every: number(values.every, TRADE_SOAK.every), log: values.json ? () => {} : console.log });

        if (values.out) {
            await writeFile(values.out, JSON.stringify(report, null, 2));
        }

        console.log(values.json ? JSON.stringify(report, null, 2) : tradeWords(report));
        process.exit(report.ok ? 0 : 1);
    }
}
