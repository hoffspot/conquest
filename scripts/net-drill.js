// The network drill: a real world server (server/world-server.js) in a folder of its own, and
// players on the game's own netcode over links that do what a phone's do. Two faults reached a
// player's phone on 1 January 2027 that every test had passed over (a minute's wait to come in,
// and a game that stopped for good after a moment's hold-up), for three reasons this is made
// without:
//
//   - The tests' players said they were ready as they were welcomed. A game isn't made till its
//     first frame's come, and only then is ready. Here each comes in in the page's own order
//     (main.js, app/session.js createJoinedGame): welcomed, its world made, its first frame waited
//     for, a while to build, ready; and plays as the page does (app/game.js #tick).
//   - Nothing said how long coming in may take, or how long a game may stand still. Here each has
//     a limit (NET_DRILL), held to all the while.
//   - The tests' links were a machine's to itself. Here each player's is their own (Wire), and
//     it's slow, or uneven, or held up a moment, or cut, or dead without a word said of it, or its
//     phone asleep: while they play, and while they're still coming in.
//
// Every scenario's played in each way a world can be (NETCODES): replicated with its views made on
// a thread of their own, as it ships; on the world's own thread; and lockstep, the backup.
//
//     npm run drill:net                                   # every scenario, each way
//     npm run drill:net -- --netcode lockstep             # one way
//     npm run drill:net -- --only holds,asleep            # some of them
//     npm run drill:net -- --chaos 10 --players 4 --seed 7  # ten minutes of anything at any time
//     npm run drill:net -- --json --out report.json
//
// Nothing of a server that's running is touched: its own folder (deleted after), its own ports.

import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { addressOf, KnownServers, ServerClient } from "../client/js/app/servers.js";
import { STEP_MS } from "../client/js/core/battle.js";
import { nearestFree, squareKey } from "../client/js/core/grid.js";
import { Host } from "../client/js/core/host.js";
import { PACE } from "../client/js/core/netplay.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { WorldServer } from "../server/world-server.js";

/**
 * What's held to: how long a player may take to come in, from asking to the game ready to build
 * (`load`, ms: most of it the world being started, for the first in, which a busy machine's slow
 * at), and how long of that from the world's welcome to their first frame (`first`: no work to speak
 * of, only the two of them waiting on each other if it's long); how long their world may stand still
 * while their link's well (`still`), how long it may take to go on again after something's befallen
 * the link (`back`), how long a word of theirs may wait for its answer (`answer`), how long till
 * their hero's walked, sent about after it all (`walks`), and how far apart
 * two may have anyone who's stood still (`apart`, m). `build` is how long a game takes to be built
 * (ms), `frame` how often it's drawn, and `walk` how often its player sends their hero somewhere.
 */
export const NET_DRILL = Object.freeze({ load: 50000, first: 6000, still: 4000, back: 25000, answer: 8000, walks: 15000, apart: 1.5, build: 1500, frame: 33, walk: 2500, together: 3 });

/** The ways a world can be played: { netcode, feedThread }, by what each is called. */
export const NETCODES = Object.freeze({
    replicated: Object.freeze({ netcode: "replicated", feedThread: "own" }),
    "replicated, one thread": Object.freeze({ netcode: "replicated", feedThread: "world" }),
    lockstep: Object.freeze({ netcode: "lockstep", feedThread: "own" }),
});

// As app/game.js: the most of a frame's time that's played (s), the steps drawn on with none come,
// and how often a word's timed (ms)
const JOINED_FRAME = 1;
const RUN_ON = 3;
const PING_EVERY = 1000;

// A hero every player here brings
const HERO = Object.freeze({ race: "human", weapon: "sword", boots: false, shape: {}, look: {} });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The time as the players here have it (ms): less whatever this program itself held them all up by,
// making one of their worlds (a second or more, on a busy machine), which is no world's nor link's
// doing. (Looked at every 20 ms: a look that's late by more than a frame was held up)
let heldUp = 0;
let looked = performance.now();

const clock = () => {
    const now = performance.now();

    if (now - looked > 60) {
        heldUp += now - looked - 20;
    }

    looked = now;

    return now - heldUp;
};

/**
 * Whether someone who left from `stood` is back where the world puts them, at `back` (core/host.js
 * join): where they stood, or, that square being partly a wall's (they may stand against one) or
 * someone else's by now, the middle of the clear square it finds by it. `others` is where everyone
 * else is, all [x, y] (m).
 */
export function putBack(world, stood, back, others = []) {
    if (!back) {
        return false;
    }

    const near = ([x, y]) => Math.abs(back[0] - x) + Math.abs(back[1] - y) <= NET_DRILL.apart;

    if (near(stood)) {
        return true;
    }

    const map = world.maps?.town ?? world;
    const taken = new Set(others.map(([x, y]) => squareKey(Math.floor(x), Math.floor(y))));
    const clear = nearestFree(map, stood.map(Math.floor), { within: 8 });

    return [clear, nearestFree(map, clear, { taken })].some(([x, y]) => Math.abs(back[0] - x - 0.5) < 0.05 && Math.abs(back[1] - y - 0.5) < 0.05);
}

/** Numbers from 0 to 1 from a seed, the same each time. */
export function randomOf(seed) {
    let state = seed >>> 0 || 1;

    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;

        return state / 2 ** 32;
    };
}

// What a game keeps of the servers it knows, in memory (app/servers.js KnownServers' storage)
function memory() {
    const kept = new Map();

    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) };
}

/**
 * One player's way to the server: a door of its own on this machine, and everything that goes
 * through it kept back `delay` ms each way, give or take `jitter`, at `rate` bytes a second (0: as
 * fast as it comes), in order. Held (`hold`), nothing goes either way for a while, and what the
 * server writes waits in its own socket, however little: what a real network does to it, and a
 * machine's link to itself never does. Cut (`cut`), what's open is broken off. Dead (`deaden`),
 * what's open carries nothing more and neither end's told. Down (`down`), nothing new can be
 * opened either, till it's `up`.
 */
export class Wire {
    #pairs = new Set();

    #server;

    // (Every connection's two ends, till each is closed: a dead one's may close apart)
    #ends = new Set();

    #held = false;

    constructor(to, { delay = 10, jitter = 5, rate = 0, random = Math.random, socketOf = () => null } = {}) {
        Object.assign(this, { to, delay, jitter, rate, random, socketOf });
        this.isDown = false;

        /** How many connections have been made through it, and bytes come down it. */
        this.made = 0;
        this.came = 0;
    }

    /** Opens its door: its port. */
    async open() {
        this.#server = net.createServer((client) => this.#join(client));
        await new Promise((resolve) => this.#server.listen(0, "127.0.0.1", resolve));
        this.port = this.#server.address().port;

        return this.port;
    }

    async close() {
        this.hold(false);
        this.cut();
        this.#ends.forEach((end) => end.destroy());
        await new Promise((resolve) => this.#server.close(resolve));
    }

    #join(client) {
        if (this.isDown) {
            client.destroy();

            return;
        }

        this.made++;

        const server = net.connect(this.to, "127.0.0.1");
        const pair = { client, server, dead: false };
        // (The server's asked for by its own address, which it checks: the door's port for its own)
        const named = (chunk) => (chunk.includes(`127.0.0.1:${this.port}`) ? Buffer.from(chunk.toString("latin1").replaceAll(`127.0.0.1:${this.port}`, `127.0.0.1:${this.to}`), "latin1") : chunk);

        this.#pairs.add(pair);

        for (const end of [client, server]) {
            this.#ends.add(end);
            end.on("close", () => this.#ends.delete(end));
        }

        client.setNoDelay(true);
        server.setNoDelay(true);
        pair.up = this.#lane(pair, client, server, named);
        pair.down = this.#lane(pair, server, client, (chunk) => {
            this.came += chunk.length;

            return chunk;
        });
        server.once("connect", () => this.#cork(pair, this.#held));
    }

    // One way of a connection: what comes from `from` given to `to`, when it's had its time
    #lane(pair, from, to, as) {
        const queue = [];
        let free = 0;
        let last = 0;
        let timer = null;

        const go = () => {
            clearTimeout(timer);
            timer = null;

            while (queue.length && !this.#held && !pair.dead) {
                const wait = queue[0].at - performance.now();

                if (wait > 0) {
                    timer = setTimeout(go, wait);

                    return;
                }

                const { chunk } = queue.shift();

                if (chunk) {
                    to.write(chunk);
                } else {
                    to.end();
                }
            }
        };
        const take = (chunk) => {
            if (pair.dead) {
                return;
            }

            const now = performance.now();

            free = Math.max(now, free) + (this.rate && chunk ? (chunk.length / this.rate) * 1000 : 0);
            last = Math.max(last, free + this.delay + (this.random() * 2 - 1) * this.jitter);
            queue.push({ at: last, chunk });

            if (!timer) {
                go();
            }
        };

        from.on("data", (chunk) => take(as(chunk)));
        from.on("end", () => take(null));
        from.on("close", () => {
            this.#pairs.delete(pair);

            if (!pair.dead) {
                setTimeout(() => to.destroy(), this.delay + 50);
            }
        });
        from.on("error", () => {});

        return { go };
    }

    // The server's own end of a connection: what it writes waiting in it, or let go
    #cork(pair, held) {
        const socket = this.socketOf(pair.server.localPort);

        if (socket && held && !pair.corked) {
            socket.cork();
            pair.corked = socket;
        } else if (!held && pair.corked) {
            pair.corked.uncork();
            pair.corked = null;
        }
    }

    /** Everything held up, or going again (`held`). */
    hold(held = true) {
        this.#held = held;

        for (const pair of this.#pairs) {
            this.#cork(pair, held);

            if (!held) {
                pair.up.go();
                pair.down.go();
            }
        }
    }

    /** What's open broken off, both ends told. */
    cut() {
        for (const { client, server } of this.#pairs) {
            client.destroy();
            server.destroy();
        }
    }

    /** What's open dead, neither end told. */
    deaden() {
        for (const pair of this.#pairs) {
            pair.dead = true;
        }
    }

    down() {
        this.isDown = true;
        this.deaden();
    }

    up() {
        this.isDown = false;
    }
}

/**
 * One player, their game as the page has it, over a Wire of their own. Comes in (`comeIn`), plays by
 * itself till it's gone (`leave`), and keeps what went wrong (`failures`), each once.
 */
export class Player {
    #timer = null;

    #accumulator = 0;

    #told = new Set();

    constructor({ name, wire, way, world, seed = 1, walks = true, build = NET_DRILL.build, limits = NET_DRILL, log = () => {} }) {
        Object.assign(this, { name, wire, way, world, walks, build, limits, log });
        this.random = randomOf(seed);
        this.servers = new KnownServers(memory());

        /** Who the world has them as, and the hero it keeps (its slot), once they've been in. */
        this.player = null;
        this.slot = "new";

        /** What went wrong, in words; how long each coming in took, and its first frame after its welcome (ms); the longest the world stood still with its link well, and after something befell it (ms). */
        this.failures = [];
        this.loads = [];
        this.firsts = [];
        this.stillest = 0;
        this.backest = 0;
        this.links = { lost: 0, found: 0 };
        this.answered = 0;
        this.walked = 0;
        this.asleep = false;
        this.what = "coming in";
    }

    fail(what) {
        if (!this.#told.has(what)) {
            this.#told.add(what);
            this.failures.push(`${this.name}, ${this.what}: ${what}`);
            this.log(`  ${this.name}, ${this.what}: ${what}`);
        }
    }

    /** The world's time as their game has it (ms), and where their hero is in it. */
    get time() {
        return this.joining?.host?.battle.time ?? 0;
    }

    at(id = this.joining?.me) {
        const actor = this.joining?.host?.battle.actor(id);

        return actor ? [actor.x, actor.y] : null;
    }

    /**
     * Into the world, in the page's order; resolves once they're playing. `meanwhile(stage)` is told
     * as each stage's come to ("welcomed", "started", "building"). Given up on (false) if it's not
     * done in `most` ms.
     */
    async comeIn({ meanwhile = () => {}, most = 90000 } = {}) {
        const began = clock();
        const client = new ServerClient(this.servers.remember(addressOf(`127.0.0.1:${this.wire.port}`)), { servers: this.servers, secure: false });
        const entered = await client.enter({ world: this.world.world, key: this.world.playerKey });
        const coming = {};
        const welcomed = new Promise((resolve) => (coming.welcomed = resolve));

        if (this.player && entered.player !== this.player) {
            this.fail("came back as someone else");
        }

        this.player = entered.player;
        this.slot = entered.heroes?.find((hero) => hero.name === this.name)?.slot ?? "new";
        this.playing = false;
        this.gone = null;

        const { joining, link, close } = await client.play({
            world: this.world.world,
            session: entered.session,
            netcode: entered.card.netcode,
            character: { hero: { ...HERO, name: this.name } },
            hero: this.slot,
            onClosed: (reason) => (this.gone = reason),
            onLink: (state) => this.links[state ? "lost" : "found"]++,
            onDrop: () => (this.gone = "dropped"),
        });

        if (entered.card.netcode !== this.way.netcode) {
            this.fail(`the world's played ${entered.card.netcode}`);
        }

        Object.assign(this, { joining, link, close });
        joining.onRefused = (reason) => (this.gone = `refused: ${reason}`);
        joining.onKicked = (reason) => (this.gone = `sent out: ${reason}`);
        joining.onWelcome = (welcome) => coming.welcomed(welcome);

        const inTime = async (promise) => {
            const until = began + most;
            let done = false;

            promise.then(() => (done = true));

            while (!done && clock() < until && !this.gone) {
                await sleep(20);
            }

            return done;
        };

        if (!(await inTime(welcomed))) {
            this.fail(`never welcomed${this.gone ? ` (${this.gone})` : ""}`);

            return false;
        }

        const welcome = await welcomed;
        const from = clock();

        await meanwhile("welcomed");

        // (As createJoinedGame: a game played by views is made once its hero's in its world)
        const world = buildWorld({ seed: welcome.seed, race: welcome.race });

        if (welcome.mode === "view") {
            joining.attach(new Host(world, { populate: false }), welcome);

            if (!(await inTime(joining.started))) {
                this.fail(`its first frame never came${this.gone ? ` (${this.gone})` : ""}`);

                return false;
            }
        } else {
            joining.attach(Host.restore(world, welcome.snapshot));
        }

        this.loads.push(Math.round(clock() - began));
        this.firsts.push(Math.round(clock() - from));

        // (Where they are from the first, for the game to be built round: no one's to come in at
        // the world's far corner, where whoever's place hasn't been told is)
        if (Math.min(...(this.at() ?? [0])) < 2) {
            this.fail(`begun at ${this.at() ?? "nowhere"}: its game would be built there`);
        }
        await meanwhile("started");

        // (Built: the land, and everyone in sight. What comes meanwhile waits)
        await sleep(this.build / 2);
        await meanwhile("building");
        await sleep(this.build / 2);
        joining.ready();
        this.playing = true;
        this.what = "playing";
        this.#befell();
        this.#play();

        return true;
    }

    /** Whether the coming in just done took longer than it may, `more` ms allowed it for what befell it. */
    inTime(more = 0) {
        const seconds = (ms) => (ms / 1000).toFixed(1);

        if (this.loads.at(-1) > this.limits.load + more) {
            this.fail(`took ${seconds(this.loads.at(-1))} s to come in (${seconds(this.limits.load + more)} at most)`);
        }

        if (this.firsts.at(-1) > this.limits.first + more) {
            this.fail(`waited ${seconds(this.firsts.at(-1))} s from its welcome for its first frame (${seconds(this.limits.first + more)} at most)`);
        }
    }

    // Something's befallen the link, or just been put right: how long it's given to go on again begins now
    #befell() {
        this.since = clock();
        this.after = true;
        this.moved = this.time;
        // (Going on again once it's played more than what it had in hand when it stopped)
        this.again = this.time + 1500;
    }

    // The page's own loop: a frame, and again
    #play() {
        let last = clock();
        let pinged = 0;
        let walks = last;

        clearInterval(this.#timer);
        this.#timer = setInterval(() => {
            const now = clock();
            const played = Math.min(JOINED_FRAME * 1000, now - last);

            last = now;

            // (A page that's hidden draws nothing)
            if (this.asleep || !this.joining?.host) {
                return;
            }

            this.#frame(played);

            if (now - pinged >= PING_EVERY) {
                pinged = now;
                this.joining.ping();
            }

            if (this.walks && now - walks >= this.limits.walk) {
                walks = now;
                this.#walk();
            }

            this.#watch(now);
        }, this.limits.frame);
    }

    // (app/game.js #tick, its steps alone)
    #frame(ms) {
        const { joining } = this;

        this.#accumulator += ms * joining.pace(ms);

        while (this.#accumulator >= STEP_MS) {
            if (!joining.step()) {
                this.#accumulator = Math.min(this.#accumulator, STEP_MS * RUN_ON);
                break;
            }

            this.#accumulator -= STEP_MS;
        }

        for (let extra = 0; joining.behind > joining.delay + PACE.behind && extra < PACE.catchUp; extra++) {
            if (!joining.step()) {
                break;
            }
        }
    }

    // Sent somewhere near, and its answer waited for (unless something befalls the link meanwhile)
    #walk() {
        const at = this.at();

        if (!at || this.asking) {
            return;
        }

        this.home ??= at;

        const asked = { at: clock(), lost: this.links.lost };
        const near = (k) => Math.round(this.home[k] + (this.random() * 2 - 1) * 12);

        this.asking = asked;
        this.joining.command({ type: "move", to: [near(0), near(1)], run: true }, () => {
            if (this.asking === asked) {
                this.asking = null;
                this.answered++;
            }
        });
    }

    // Whether the world's going on, and its player answered
    #watch(now) {
        if (this.time !== this.moved) {
            const stood = now - this.since;

            this.moved = this.time;

            if (!this.after) {
                this.stillest = Math.max(this.stillest, stood);
                this.since = now;
            } else if (this.time > this.again) {
                this.backest = Math.max(this.backest, stood);
                this.since = now;
                this.after = false;
            }
        }

        const at = this.at();

        if (at && this.last) {
            this.walked += Math.abs(at[0] - this.last[0]) + Math.abs(at[1] - this.last[1]);
        }

        this.last = at;

        // (While it's held up, cut or asleep, nothing's asked of it)
        if (this.troubled) {
            this.since = now;
            this.after = true;
            this.again = this.time + 1500;
            this.asking = null;

            return;
        }

        const [stood, most] = [now - this.since, this.after ? this.limits.back : this.limits.still];

        if (this.gone) {
            this.fail(`out of the world (${this.gone})`);
        } else if (stood > most) {
            this.fail(`the world stood still for over ${most / 1000} s${this.joining.paused ? `, told it's stopped (${JSON.stringify(this.joining.paused)})` : ""}`);
        }

        if (this.asking && now - this.asking.at > this.limits.answer) {
            // (Asked before the link was made again: its answer may have gone with the old one)
            if (this.links.lost === this.asking.lost && !this.after) {
                this.fail(`a word of theirs had no answer in ${this.limits.answer / 1000} s`);
            }

            this.asking = null;
        }
    }

    // `what` befalls the link for as long as `then` takes
    async #trouble(what, then) {
        this.what = what;
        this.troubled = true;
        this.asking = null;

        try {
            await then();
        } finally {
            this.troubled = false;
            this.#befell();
        }
    }

    /** Held up for `ms`, and going again. */
    async held(ms) {
        await this.#trouble(`held up ${ms} ms`, async () => {
            this.wire.hold();
            await sleep(ms);
            this.wire.hold(false);
        });
    }

    /** Cut, and out of reach for `ms`. */
    async cut(ms = 0) {
        await this.#trouble(`cut off for ${ms} ms`, async () => {
            this.wire.isDown = ms > 0;
            this.wire.cut();
            await sleep(ms);
            this.wire.up();
        });
    }

    /** What's open dead without a word, as a phone's that's gone from Wi-Fi to its own network. */
    async deadened() {
        await this.#trouble("its link dead without a word", async () => this.wire.deaden());
    }

    /** Put down for `ms`: the page hidden, and if `dead` its link dead by the time it's picked up. */
    async slept(ms, { dead = true } = {}) {
        await this.#trouble(`asleep for ${ms} ms${dead ? ", its link dead" : ""}`, async () => {
            this.joining.away(true);
            await sleep(Math.min(300, ms));
            this.asleep = true;

            if (dead) {
                this.wire.down();
            }

            await sleep(ms);
            this.wire.up();
            this.asleep = false;
            // (As the page does, in its order: main.js visibilitychange)
            this.joining.away(false);
            this.link.woke();
        });
    }

    /** Till the world's going on in their game again; if it's failed to, no more of the scenario's played (Over). */
    async goingOn() {
        const from = this.time;

        while (this.time <= from + 500 || this.after) {
            if (this.failures.length || this.gone) {
                throw new Over();
            }

            await sleep(50);
        }
    }

    /** Stood still, and given a moment for everyone to have seen it. */
    async stand() {
        const walks = this.walks;

        this.walks = false;
        this.joining.command({ type: "stop" });
        await sleep(2500);

        return () => (this.walks = walks);
    }

    /** What their game says of how it's gone, once it should all be well. */
    check() {
        this.what = "at the end";

        if (!this.playing) {
            return;
        }

        if (this.joining.paused) {
            this.fail(`still told the world's stopped (${JSON.stringify(this.joining.paused)})`);
        }

        if (this.joining.behind > this.joining.delay + PACE.behind * 2) {
            this.fail(`${this.joining.behind} steps behind the world`);
        }

        const faults = this.joining.mirror?.faults ?? [];

        if (faults.length) {
            this.fail(`told ${faults.length} things that couldn't be so: ${faults[0]}`);
        }

        const strays = this.joining.mirror?.strays ?? [];

        if (strays.length) {
            this.fail(`has ${strays.length} in its world it's told nothing of: ${strays.slice(0, 3).join(", ")}`);
        }

        if (this.way.netcode === "lockstep" && this.joining.desyncs) {
            this.fail(`its copy of the world went astray ${this.joining.desyncs} times`);
        }

    }

    /** Their hero still theirs to send about, whatever's befallen them: waited for till it's walked. */
    async walksOn() {
        const [from, began] = [this.walked, clock()];

        this.what = "after it all";

        while (this.playing && this.walks && !this.failures.length && this.walked < from + 2) {
            if (clock() - began > this.limits.walks) {
                this.fail(`its hero went nowhere in ${this.limits.walks / 1000} s of being sent about`);
            }

            await sleep(50);
        }
    }

    /** Out of the world, as a page that's closed or reloaded. */
    leave() {
        clearInterval(this.#timer);
        this.playing = false;
        this.asking = null;
        this.home = null;
        this.last = null;
        this.close?.();
    }

    report() {
        return { name: this.name, loads: this.loads, firsts: this.firsts, stillest: Math.round(this.stillest), back: Math.round(this.backest), links: this.links, answered: this.answered, walked: Math.round(this.walked), failures: this.failures };
    }
}

/** Nothing more to be learnt of a scenario: what went wrong's been said. */
class Over extends Error {}

// Two who should have each other, and each themselves, in the same place, once they've stood still
async function agree(...players) {
    const going = await Promise.all(players.map((one) => one.stand()));

    for (const one of players) {
        for (const other of players) {
            const [seen, is] = [one.at(other.joining.me), other.at()];

            if (!seen || !is || Math.abs(seen[0] - is[0]) + Math.abs(seen[1] - is[1]) > NET_DRILL.apart) {
                one.what = "at the end";
                one.fail(`has ${other.name} at ${seen ? seen.map((part) => part.toFixed(1)) : "nowhere"}, who's at ${is ? is.map((part) => part.toFixed(1)) : "nowhere"}`);
            }
        }
    }

    going.forEach((go) => go());
}

/**
 * The scenarios, each { about, play(stage) }: `stage.player(name, { wire, ... })` makes a player in
 * the scenario's own world, no one in it till they come.
 */
export const SCENARIOS = Object.freeze({
    first: {
        about: "first into a world no one's in, over good Wi-Fi, and playing",
        async play(stage) {
            const ada = await stage.player("Ada");

            await ada.comeIn();
            ada.inTime();
            await sleep(8000);
        },
    },
    far: {
        about: "first in over a long, uneven link (300 ms there and back, give or take)",
        async play(stage) {
            const ada = await stage.player("Ada", { wire: { delay: 150, jitter: 90 } });

            await ada.comeIn();
            ada.inTime(5000);
            await sleep(8000);
        },
    },
    thin: {
        about: "first in over a thin link (60 KB a second)",
        async play(stage) {
            const ada = await stage.player("Ada", { wire: { delay: 60, jitter: 30, rate: 60000 } });

            await ada.comeIn();
            ada.inTime(stage.way.netcode === "lockstep" ? 60000 : 5000);
            await sleep(8000);
        },
    },
    holds: {
        about: "held up a moment, again and again, as a phone's Wi-Fi is",
        async play(stage) {
            const ada = await stage.player("Ada", { wire: { delay: 20, jitter: 15 } });

            await ada.comeIn();
            ada.inTime();

            for (const ms of [60, 150, 400, 250, 800, 100, 1500, 300]) {
                await ada.held(ms);
                await ada.goingOn();
                await sleep(400);
            }
        },
    },
    longhold: {
        about: "held up six seconds: not long enough for the link to be given up on",
        async play(stage) {
            const ada = await stage.player("Ada");

            await ada.comeIn();
            await ada.held(6000);
            await ada.goingOn();
            await sleep(1500);
        },
    },
    cut: {
        about: "cut off, once for a moment and once out of reach for five seconds",
        async play(stage) {
            const ada = await stage.player("Ada");

            await ada.comeIn();
            await ada.cut();
            await ada.goingOn();
            await sleep(1000);
            await ada.cut(5000);
            await ada.goingOn();
            await sleep(1500);
        },
    },
    dead: {
        about: "its link dead without a word, while it plays",
        async play(stage) {
            const ada = await stage.player("Ada");

            await ada.comeIn();
            await ada.deadened();
            await ada.goingOn();
            await sleep(1500);
        },
    },
    asleep: {
        about: "the phone put down alone in its world: picked up at once, later with its link alive, and later with it dead",
        async play(stage) {
            const ada = await stage.player("Ada");

            await ada.comeIn();

            for (const [ms, dead] of [[1000, false], [6000, false], [8000, true]]) {
                await ada.slept(ms, { dead });
                await ada.goingOn();
                await sleep(1000);
            }
        },
    },
    loading: {
        about: "held up at every stage of coming in, then cut off while it's built",
        async play(stage) {
            const ada = await stage.player("Ada");
            const holding = async () => {
                ada.wire.hold();
                await sleep(700);
                ada.wire.hold(false);
            };

            await ada.comeIn({ meanwhile: (at) => (at === "building" ? ada.wire.cut() : holding()) });
            ada.inTime(3000);
            await ada.goingOn();
            await sleep(1500);
        },
    },
    loadasleep: {
        about: "the phone put down while the world's still being built, its link dead as it's picked up",
        async play(stage) {
            const ada = await stage.player("Ada");

            await ada.comeIn({
                meanwhile: async (at) => {
                    if (at === "building") {
                        ada.joining.away(true);
                        await sleep(300);
                        ada.wire.down();
                        await sleep(7000);
                        ada.wire.up();
                        ada.joining.away(false);
                        ada.link.woke();
                    }
                },
            });
            await ada.goingOn();
            await sleep(1500);
        },
    },
    reloaded: {
        about: "the page closed halfway in and opened again, and again once it's played: back as who they were, where they stood",
        async play(stage) {
            const ada = await stage.player("Ada");
            const halfway = ada.comeIn({
                meanwhile: (at) => {
                    if (at === "welcomed") {
                        ada.leave();
                        throw new Error("reloaded");
                    }
                },
            });

            await halfway.catch((error) => {
                if (error.message !== "reloaded") {
                    throw error;
                }
            });
            await ada.comeIn();
            ada.inTime(5000);
            await sleep(4000);

            const going = await ada.stand();
            const stood = ada.at();

            ada.leave();
            await ada.comeIn();
            ada.inTime(5000);
            going();

            const back = ada.at();

            const { battle, world } = ada.joining.host;
            const others = battle.actors.filter(({ id }) => id !== ada.joining.me).map(({ x, y }) => [x, y]);

            if (!putBack(world, stood, back, others)) {
                ada.fail(`left at ${stood}, and back at ${back}`);
            }

            await sleep(3000);
        },
    },
    both: {
        about: "two who come in at once, one on a slow phone; each sees the other, one's link held up and then cut",
        async play(stage) {
            const ada = await stage.player("Ada", { build: 800 });
            const bryn = await stage.player("Bryn", { build: 7000, wire: { delay: 90, jitter: 60 } });

            await Promise.all([ada.comeIn(), bryn.comeIn()]);
            ada.inTime();
            bryn.inTime(5000);
            await sleep(3000);
            await bryn.held(900);
            await bryn.goingOn();
            await bryn.cut(1000);
            await bryn.goingOn();
            await agree(ada, bryn);
        },
    },
    leftalone: {
        about: "one of two asleep while the other plays on, each alone in turn; both there at the end",
        async play(stage) {
            const ada = await stage.player("Ada");
            const bryn = await stage.player("Bryn");

            await ada.comeIn();
            await bryn.comeIn();
            bryn.inTime();

            const nap = bryn.slept(9000);

            await sleep(3000);
            await ada.held(500);
            await ada.goingOn();
            await nap;
            await bryn.goingOn();
            await agree(ada, bryn);
            ada.leave();
            await sleep(1500);
            await bryn.held(300);
            await bryn.goingOn();
            await ada.comeIn();
            ada.inTime();
            await sleep(1500);
            await agree(ada, bryn);
        },
    },
    gone: {
        about: "another gone from the world while a phone's put down and picked up, twice running: gone from its game too",
        async play(stage) {
            const ada = await stage.player("Ada");
            const bryn = await stage.player("Bryn");

            await ada.comeIn();
            await bryn.comeIn();
            await sleep(1500);
            await agree(ada, bryn);

            const her = bryn.joining.me;
            const nap = ada.slept(1500, { dead: false });

            await sleep(500);
            bryn.leave();
            await nap;
            // (Again before the view it asked for as it was picked up is all told: RESET.wait)
            await sleep(300);
            await ada.slept(1400, { dead: false });
            await ada.goingOn();
            await sleep(5000);

            if (ada.at(her)) {
                ada.fail("still has Bryn, who left");
            }
        },
    },
});

/** What can befall a player in the chaos, by how often, each its own doing. */
const MISHAPS = Object.freeze([
    [6, (one, random) => one.held(50 + Math.round(random() * 1500))],
    [2, (one, random) => one.held(2000 + Math.round(random() * 5000))],
    [2, (one, random) => one.cut(Math.round(random() * 4000))],
    [1, (one) => one.deadened()],
    [3, (one, random) => one.slept(500 + Math.round(random() * 12000), { dead: random() < 0.5 })],
    [
        1,
        async (one, random) => {
            one.leave();
            await sleep(random() * 3000);
            one.what = "coming in again";
            await one.comeIn();
            one.inTime(5000);
        },
    ],
]);

/** Anything at any time, for `minutes`, to `players` of them, each on a link of their own sort. */
function chaosOf({ minutes, players, seed }) {
    return {
        about: `${players} players for ${minutes} minutes, anything befalling any of them at any time (seed ${seed})`,
        async play(stage) {
            const end = performance.now() + minutes * 60000;
            const all = [];

            await Promise.all(
                Array.from({ length: players }, async (_, k) => {
                    const random = randomOf(seed * 1000 + k);
                    const one = await stage.player(`Player${k + 1}`, { seed: seed * 1000 + k, build: 500 + random() * 5000, wire: { delay: 5 + random() * 120, jitter: random() * 80 } });

                    all.push(one);
                    await sleep(random() * 4000);
                    await one.comeIn();
                    one.inTime(5000);

                    while (performance.now() < end && !one.failures.length) {
                        await sleep(1000 + random() * 6000);

                        const total = MISHAPS.reduce((sum, [share]) => sum + share, 0);
                        let pick = random() * total;
                        const [, befall] = MISHAPS.find(([share]) => (pick -= share) < 0) ?? MISHAPS[0];

                        await befall(one, random);
                        await one.goingOn();
                    }
                }),
            );

            if (all.every((one) => !one.failures.length)) {
                await agree(...all);
            }
        },
    };
}

/**
 * The drill, played: `only` of the scenarios (their names; all, if none), each in `ways`
 * (NETCODES' names), `together` at once; or the chaos (`chaos` minutes, `players`), from `seed`.
 * Resolves to the report: { seed, runs: [{ scenario, way, about, ms, players, failures }], failures }.
 */
export async function netDrill({ only = [], ways = Object.keys(NETCODES), chaos = 0, players = 4, seed = 7, together = NET_DRILL.together, log = console.log } = {}) {
    const played = chaos ? [["chaos", chaosOf({ minutes: chaos, players, seed })]] : Object.entries(SCENARIOS).filter(([name]) => !only.length || only.includes(name));
    const unknown = [...only.filter((name) => !SCENARIOS[name]), ...ways.filter((name) => !NETCODES[name])];

    if (unknown.length || !played.length) {
        throw new Error(`Nothing called ${unknown.join(", ")}`);
    }

    const looking = setInterval(clock, 20);
    const runs = [];

    for (const wayName of ways) {
        const way = NETCODES[wayName];
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-net-drill-"));
        const server = await WorldServer.open(folder, { awake: () => ({ stop() {} }), router: false, funnel: false });
        // (The server's own ends of its links, by the port each comes from: Wire's hold)
        const sockets = new Map();

        try {
            await server.settings.change({ setAsideMinutes: 0, worldsPlayed: way.netcode, feedThread: way.feedThread });
            await server.listen(0, "127.0.0.1");
            server.http.on("upgrade", (_request, socket) => {
                const from = socket.remotePort;

                sockets.set(from, socket);
                socket.on("close", () => sockets.delete(from));
            });

            const queue = [...played];
            const one = async ([name, scenario]) => {
                const began = performance.now();
                const world = await server.createWorld({ name: `Drill ${name}`, race: "human", seed: 3, settings: { open: true } });
                const all = [];
                const failures = [];
                const stage = {
                    way,
                    player: async (who, { wire: about = {}, ...options } = {}) => {
                        const wire = new Wire(server.port, { ...about, random: randomOf(seed + all.length), socketOf: (port) => sockets.get(port) ?? null });

                        await wire.open();

                        const made = new Player({ name: who, wire, way, world, seed: seed + all.length, log, ...options });

                        all.push(made);

                        return made;
                    },
                };

                try {
                    await scenario.play(stage);
                    await Promise.all(all.map((each) => each.walksOn()));
                    all.forEach((each) => each.check());
                } catch (error) {
                    if (!(error instanceof Over)) {
                        failures.push(`it fell over: ${error.stack ?? error.message}`);
                    } else if (!all.some((each) => each.failures.length)) {
                        failures.push(`out of the world: ${all.map((each) => each.gone).filter(Boolean).join(", ")}`);
                    }
                }

                for (const each of all) {
                    each.leave();
                    await each.wire.close();
                }

                // (Its thread let go of, for the next: a server runs only so many worlds at once)
                await server.manage.setAside(world.world).catch(() => {});
                failures.unshift(...all.flatMap((each) => each.failures));

                const ms = Math.round(performance.now() - began);

                log(`${failures.length ? "FAILED" : "passed"}  ${wayName}: ${name} (${(ms / 1000).toFixed(0)} s; in after ${all.flatMap((each) => each.loads.map((load, k) => `${(load / 1000).toFixed(1)} s, ${(each.firsts[k] / 1000).toFixed(1)} of it from the welcome`)).join("; ")})`);
                failures.filter((text) => text.startsWith("it fell")).forEach((text) => log(`  ${text}`));
                runs.push({ scenario: name, way: wayName, about: scenario.about, ms, players: all.map((each) => each.report()), failures });
            };

            await Promise.all(
                Array.from({ length: Math.max(1, together) }, async () => {
                    while (queue.length) {
                        await one(queue.shift());
                    }
                }),
            );
        } finally {
            await server.close();
            await rm(folder, { recursive: true, force: true });
        }
    }

    clearInterval(looking);

    return { seed, options: { only, ways, chaos, players, together }, runs, failures: runs.flatMap(({ scenario, way, failures }) => failures.map((text) => `${way}, ${scenario}: ${text}`)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const { values } = parseArgs({
        options: {
            only: { type: "string", default: "" },
            netcode: { type: "string", default: "" },
            chaos: { type: "string", default: "0" },
            players: { type: "string", default: "4" },
            seed: { type: "string", default: "7" },
            together: { type: "string", default: String(NET_DRILL.together) },
            json: { type: "boolean", default: false },
            out: { type: "string" },
        },
    });
    const names = (text) => text.split(";").flatMap((part) => (NETCODES[part.trim()] ? [part.trim()] : part.split(",").map((name) => name.trim()))).filter(Boolean);
    const report = await netDrill({
        only: names(values.only),
        ways: values.netcode ? names(values.netcode) : undefined,
        chaos: Number(values.chaos),
        players: Number(values.players),
        seed: Number(values.seed),
        together: Number(values.together),
        log: values.json ? () => {} : console.log,
    });

    if (values.out) {
        await mkdir(path.dirname(path.resolve(values.out)), { recursive: true });
        await writeFile(values.out, `${JSON.stringify(report, null, 2)}\n`);
    }

    console.log(values.json ? JSON.stringify(report, null, 2) : `\n${report.runs.length - report.runs.filter(({ failures }) => failures.length).length} of ${report.runs.length} passed.${report.failures.map((text) => `\n  ${text.split("\n")[0]}`).join("")}`);
    process.exit(report.failures.length ? 1 : 0);
}
