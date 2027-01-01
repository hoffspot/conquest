// A player who plays by themselves (generated/world_server_plan.md §3.3): joined to a world over a
// link (core/netplay.js Joining), keeping its copy of the world played as the host's steps come,
// sending itself about near where it came in, and now and then starting a fight and joining it;
// and counting how its copy kept to the host's (how often it went astray, and was sent the world
// again), and when it saw anyone marked away or sent out for it (core/host.js AFK). The world
// server's soak (scripts/soak.js) plays them in Node and in each browser: the same code in each,
// so any difference in how the browsers play the rules shows as their copies going astray.
//
// And a thin one (ThinBot; generated/multiplayer_scaling_plan.md 0-3), which holds no copy of the
// world at all: it speaks what a game speaks (core/netplay.js) and reads only what it's told of
// its own hero (`self`), steering from where it came in. It costs its machine next to nothing, so
// many of them load a world server without their own play getting in the way of what's measured;
// it can't tell whether a copy would have kept to the host's, which is what the full ones are for.
//
// And one that plays from its views alone (ViewBot; the scaling plan's 3-30), in a replicated
// world: it holds a mirror (core/mirror.js) of what its frames tell and nothing else, steers
// from what they say of its own hero, and goes for a foe the mirror shows near. It counts what
// came (frames, bytes, how evenly), whom it knew of, and anything it was told that couldn't be
// so (the mirror's faults): what a world's views cost each player, and whether they held.
//
// Pure JavaScript, the same in Node and the browser: whoever plays it says how much time has gone
// by (tick).

import { Battle, STEP_MS } from "./battle.js";
import { atan2 } from "./exact.js";
import { Host } from "./host.js";
import { Mirror } from "./mirror.js";
import { NET_VERSION } from "./netplay.js";
import { buildWorld } from "./overworld.js";
import { placeOf } from "./selfstate.js";
import { VIEW_MODE } from "./viewfeed.js";
import { SEEN } from "./viewing.js";
import { decode, encode } from "./wire.js";

export const BOT = Object.freeze({
    // How often (ms) it sends itself somewhere, and how far from where it came in (m) at most
    every: 5000,
    roam: 40,
    // How often (ms) it starts a fight, if it may (core/host.js debugs: an owner, in a world whose
    // debug commands are its owners'), its first after `firstFight`; and how many a side
    fightEvery: 240000,
    firstFight: 30000,
    fightSize: 6,
    // How near (m) a foe has to be for it to go for them (a fight it starts meets some 30 m off)
    foeNear: 60,
    // One that delves (its `delve`): how near a dungeon's way in (m) it asks to go in, how often
    // (ms) it asks to go in or out till it has, and how long (ms) it stays in and stays out
    delveNear: 30,
    delveAsk: 10000,
    delveIn: 180000,
    delveOut: 60000,
});

export class Bot {
    /**
     * @param {object} joining - Its link to the world (core/netplay.js Joining): its copy made as
     *     it's welcomed, and played by `tick`.
     * @param {object} [options]
     * @param {boolean} [options.idle] - Whether it does nothing at all (to be marked away, and then
     *     sent out: core/host.js AFK).
     * @param {number} [options.seed] - Where it sends itself, and which way its fights face.
     * @param {object} [options.timing] - As BOT.
     * @param {boolean} [options.shadow] - Whether it asks for its frames beside lockstep and
     *     holds each to its copy (core/shadow.js).
     * @param {boolean} [options.delve] - Whether it makes for the dungeon nearest where it came
     *     in, goes in, stays a while (BOT.delveIn), comes out by the way it went in, and after a
     *     while (BOT.delveOut) goes in again: so a shadow's frames are held to its copy on a
     *     dungeon's floor and across its door both ways.
     * @param {Function} [options.onEvents] - Told each step's events as its copy plays them.
     */
    constructor(joining, { idle = false, seed = 1, timing = BOT, shadow = false, delve = false, onEvents = null } = {}) {
        this.joining = joining;
        this.delve = delve;

        /**
         * A delver's goings in: how many times it came onto a dungeon's floor (`entered`) and
         * back out of doors (`out`: by its door, or fallen and risen in town), how long it's
         * been inside (`inside`, ms), and how many of its shadow's frames were held to its copy
         * while it was (`held`).
         */
        this.delves = { entered: 0, out: 0, inside: 0, held: 0 };
        this.delving = { site: null, inside: false, turn: 0, ask: 0, at: 0, held: 0 };
        // (Told what its copy hears, a step's events at a time: a scenario playing over it,
        // scripts/stage2.js)
        this.onEvents = onEvents;
        this.idle = idle;
        this.timing = timing;
        this.random = seed >>> 0 || 1;

        /** Where it came into the world (its square), once it has. */
        this.home = null;

        /** How long it's played (ms), and how many of the host's steps. */
        this.time = 0;
        this.steps = 0;

        /** What it's done: sent itself somewhere, started fights, gone for foes (each time one was asked for). */
        this.moves = 0;
        this.fights = 0;
        this.engaged = 0;

        /** The foe it last went for (an id), or null. */
        this.foe = null;

        /** Anyone marked away, back, or sent out for it, as its copy saw it: { type, id, away, step }. */
        this.seen = [];

        /** If it was sent out of the world: { reason, step }. */
        this.kicked = null;

        this.nextMove = 0;
        this.nextFight = timing.firstFight;

        // (Whether what it last asked the host for is still to be done)
        this.asking = false;

        joining.onWelcome = ({ seed: worldSeed, race, snapshot }) => {
            joining.attach(Host.restore(buildWorld({ seed: worldSeed, race }), snapshot));

            // (Its frames asked for beside lockstep, to hold to its copy: core/shadow.js. Asked
            // again with each welcome: the world begins them again from nothing)
            if (shadow) {
                joining.shadowing(true);
            }
        };
        joining.onKicked = (reason) => (this.kicked = { reason, step: this.#step() });
    }

    /** Its copy of the world (a Host), once it's been welcomed into it. */
    get host() {
        return this.joining.host;
    }

    // The step its copy's at
    #step() {
        return this.host ? Math.floor(this.host.battle.time / STEP_MS) : -1;
    }

    /**
     * Time gone by (`ms`): every step of the host's that's come played, and, if it's due, what it
     * does next. Returns how many steps it played.
     */
    tick(ms) {
        if (!this.host) {
            return 0;
        }

        let steps = 0;

        for (let events = this.joining.step(); events !== null; events = this.joining.step()) {
            steps++;
            this.onEvents?.(events);

            for (const event of events) {
                if (event.type === "away" || event.type === "afk") {
                    this.seen.push({ type: event.type, id: event.id, away: event.type === "afk" || event.away, step: this.#step() });
                }
            }
        }

        this.steps += steps;
        this.time += ms;

        if (this.delve) {
            this.#delved();
        }

        if (!this.idle && !this.kicked && !this.joining.astray) {
            this.#play();
        }

        return steps;
    }

    // What it does next, if it's due (once what it last asked for has been done): goes for a foe
    // near, if it isn't fighting one; starts a fight; or sends itself somewhere
    #play() {
        const { host, timing } = this;
        const me = host.battle.actor(this.joining.me);

        if (this.asking || !me || me.dead) {
            return;
        }

        this.home ??= [...me.square];

        if (this.delve && this.#delve(me)) {
            return;
        }

        // (A delver on its way: it runs to the dungeon's way in and stops for no one, till it's
        // well within asking to go in. It fights again inside)
        if (this.delve && !this.delving.inside && me.map === "town" && (this.home[0] - me.x) * (this.home[0] - me.x) + (this.home[1] - me.y) * (this.home[1] - me.y) > timing.delveNear * timing.delveNear * 0.5) {
            if (this.time >= this.nextMove) {
                this.nextMove = this.time + timing.every;
                this.foe = null;
                this.#ask({ type: "move", to: [Math.round(this.home[0] + this.#roll() * timing.delveNear * 0.5), Math.round(this.home[1] + this.#roll() * timing.delveNear * 0.5)], run: true });
                this.moves++;
            }

            return;
        }

        // (The foe it's set on, as its copy of the world has it; or the one it last went for, while
        // that one stands near and isn't running: its copy's order let go of a moment now and then)
        const foe = host.battle.actor(me.order?.type === "engage" ? me.order.target : this.foe ?? null);
        const [dx, dy] = foe ? [foe.x - me.x, foe.y - me.y] : [0, 0];
        const fighting = Boolean(foe && !foe.dead && foe.map === me.map && dx * dx + dy * dy <= timing.foeNear * timing.foeNear && !host.battle.formations[foe.formation?.id]?.broken);

        if (!fighting) {
            const near = this.#foe(me);

            if (near) {
                this.#ask({ type: "engage", target: near.id });
                this.foe = near.id;
                this.engaged++;

                return;
            }
        }

        if (this.time >= this.nextFight && me.map === "town" && host.debugs(this.joining.me)) {
            this.nextFight = this.time + timing.fightEvery;
            this.#ask({ type: "fieldBattle", size: timing.fightSize, facing: this.#roll() * Math.PI });
            this.fights++;

            return;
        }

        if (this.time >= this.nextMove && !fighting) {
            const [x, y] = this.home;

            this.nextMove = this.time + timing.every;
            this.#ask({ type: "move", to: [Math.round(x + this.#roll() * timing.roam), Math.round(y + this.#roll() * timing.roam)] });
            this.moves++;
        }
    }

    // A delver's goings in, counted: whether it's on a dungeon's floor now, its time there, and
    // its shadow's frames held to its copy meanwhile. Coming in or out, where it roams is where
    // it stands, and when it next turns about is a while off
    #delved() {
        const { host, timing, delving } = this;
        const me = host.battle.actor(this.joining.me);
        const held = this.joining.shadow?.counts.compared ?? 0;
        const inside = Boolean(me && me.map !== "town" && host.world.maps[me.map]?.dungeon);

        if (delving.inside) {
            this.delves.inside += this.time - delving.at;
            this.delves.held += Math.max(0, held - delving.held);
        }

        delving.at = this.time;
        delving.held = held;

        if (me && inside !== delving.inside) {
            delving.inside = inside;
            delving.turn = this.time + (inside ? timing.delveIn : timing.delveOut);
            this.delves[inside ? "entered" : "out"]++;
            this.home = [...me.square];
        }
    }

    // A delver's next ask, if one's due: out of doors, to go in at the dungeon nearest where it
    // came in, once it's roamed near its way in; inside and its while there done, to go out by
    // the way it went in. Returns whether it asked, or is on its way to the door it asked for
    #delve(me) {
        const { host, timing, delving } = this;

        delving.site ??=
            host.world.plan.sites
                .filter(({ kind, theme }) => kind === "dungeon" && theme !== "hell")
                .map((site) => ({ site, far: (site.at[0] - me.x) * (site.at[0] - me.x) + (site.at[1] - me.y) * (site.at[1] - me.y) }))
                .sort((a, b) => a.far - b.far || (a.site.id < b.site.id ? -1 : 1))[0]?.site ?? null;

        if (!delving.site || this.time < delving.turn) {
            return false;
        }

        if (!delving.inside) {
            // (On another map that's no dungeon's: nothing to ask of it there)
            if (me.map !== "town") {
                return false;
            }

            // (Its way there: roaming about the dungeon's place brings it near)
            const [x, y] = delving.site.at;

            this.home = [Math.floor(x), Math.floor(y)];

            if ((x - me.x) * (x - me.x) + (y - me.y) * (y - me.y) > timing.delveNear * timing.delveNear) {
                return false;
            }
        }

        // (Its way in, there once the ground about it's been made)
        const door = host.world.interiors?.buildings.get(`site:${delving.site.id}`)?.door;

        if (!door) {
            return false;
        }

        // (Asked, and on its way to the door: nothing else meanwhile, or a foe it went for
        // would have it turn back each time; asked again if it hasn't crossed in a while)
        if (this.time < delving.ask) {
            return true;
        }

        delving.ask = this.time + timing.delveAsk;
        this.#ask({ type: "enter", link: door.id, run: true });

        return true;
    }

    // Ask the host to do something, and nothing more till it's been done (in its copy too)
    #ask(command) {
        this.asking = true;
        this.joining.command(command, () => (this.asking = false));
    }

    // The nearest foe within BOT.foeNear (one who'd fight it: not the townsfolk, nor its own
    // people's guards), alive and on its map, not running from a battle (its body broken:
    // core/engagement.js), or null
    #foe(me) {
        const { battle } = this.host;
        let best = null;
        let nearest = this.timing.foeNear * this.timing.foeNear;

        for (const actor of battle.actors) {
            if (actor === me || actor.dead || actor.map !== me.map || battle.formations[actor.formation?.id]?.broken) {
                continue;
            }

            const [dx, dy] = [actor.x - me.x, actor.y - me.y];
            const far = dx * dx + dy * dy;

            if (far < nearest && battle.hostile(me, actor) && this.host.canFight(me, actor)) {
                best = actor;
                nearest = far;
            }
        }

        return best;
    }

    // A number from -1 to 1, the next of its own
    #roll() {
        this.random = (Math.imul(this.random, 1103515245) + 12345) >>> 0;

        return (this.random / 2 ** 32 - 0.5) * 2;
    }

    /**
     * How it's gone, as plain data: who it is, how long it's played, how its copy kept to the
     * host's (resyncs: the world sent again; desyncs: its copy found astray by a check; skips: it
     * fell too far behind to catch up, core/netplay.js PACE.tooFar; checks: how many it made of
     * how the world stood, and motionChecks of where its characters did, of a host that sends
     * that), what it did, what it saw (`seen`), and if it was sent out.
     */
    report() {
        const { joining } = this;

        return {
            me: joining.me,
            played: this.time,
            steps: this.steps,
            step: this.#step(),
            behind: joining.behind,
            resyncs: joining.resyncs,
            desyncs: joining.desyncs,
            skips: joining.skips,
            checks: joining.checks,
            motionChecks: joining.motionChecks,
            // (Its shadow, if it asked for one: what it counted, and its first differences in words)
            ...(joining.shadow ? { shadow: { ...joining.shadow.counts, differences: joining.shadow.differences, live: joining.shadow.live, lines: [...joining.shadow.lines] } } : {}),
            moves: this.moves,
            fights: this.fights,
            engaged: this.engaged,
            ...(this.delve ? { delves: { ...this.delves } } : {}),
            seen: this.seen,
            kicked: this.kicked,
        };
    }
}

/**
 * What a thin bot does besides what BOT says: how often it asks how long a word takes (ms: as a
 * game does, every second; one that didn't would be stopped for being quiet, core/netplay.js
 * QUIET); and, holding a stick, how many commands a second it sends, how far ahead each reaches
 * (m: app/steering.js HELD_REACH) and how near where it was making for it chooses somewhere else (m).
 */
export const THIN = Object.freeze({ ping: 1000, stick: 16, reach: 30, there: 2 });

// The kind of a message, read off its front without reading the rest ({"kind":"ops",...)
const kindOf = (text) => (text.startsWith('{"kind":"') ? text.slice(9, text.indexOf('"', 9)) : "?");

export class ThinBot {
    /**
     * @param {object} options
     * @param {function} options.send - Sends `text` to the host (its link's).
     * @param {number} [options.seed] - Where it sends itself, and which way its fights face.
     * @param {boolean} [options.hold] - Whether it holds a stick (THIN.stick commands a second)
     *     rather than sending itself somewhere every so often.
     * @param {boolean} [options.fights] - Whether it starts fights, as a full one does (if it may).
     * @param {object} [options.timing] - As BOT.
     * @param {function} [options.clock] - The time (ms), to time its words to the host and back
     *     by; none, they're timed to its ticks.
     */
    constructor({ send, seed = 1, hold = false, fights = false, timing = BOT, clock = null }) {
        this.send = send;
        this.clock = clock;
        this.hold = hold;
        this.startsFights = fights;
        this.timing = timing;
        this.random = seed >>> 0 || 1;

        /** Its player's id in the world, once it's welcomed; where it came in ([x, y]), and where it is now ({ x, y, map }), as it's told. */
        this.me = null;
        this.home = null;
        this.at = null;
        this.dead = false;

        /** How long it's played (ms), and the host's step it last heard of. */
        this.time = 0;
        this.step = -1;

        /** What it's done: sent itself somewhere, held its stick a way (commands), started fights. */
        this.moves = 0;
        this.held = 0;
        this.fights = 0;

        /** What it's heard, by kind ({ messages, chars }), and how many characters it's sent. */
        this.heard = {};
        this.sent = 0;

        /** How often it was sent the world again (it never asks: only if the host sends everyone it); how long its last word took (ms, to its tick); if it was sent out or refused. */
        this.states = 0;
        this.rtt = null;
        this.kicked = null;
        this.refused = null;

        this.seq = 0;
        this.to = null;
        this.owed = 0;
        this.nextMove = 0;
        this.nextPing = 0;
        this.nextFight = timing.firstFight;
    }

    #say(message) {
        const text = encode(message);

        this.sent += text.length;
        this.send(text);
    }

    #command(command) {
        this.#say({ kind: "command", seq: ++this.seq, command });
    }

    /** Ask to join, as `character` (as Host.join takes it; `hero`, a kept hero's slot or "new", in a world that keeps them). */
    hello(character, { hero } = {}) {
        this.#say({ kind: "hello", version: NET_VERSION, character, ...(hero !== undefined ? { hero } : {}) });
    }

    /** What the host said: counted, and read only if it's of the bot itself (its welcome, its own hero, an answer to its asking, its being sent out). */
    hear(text) {
        const kind = kindOf(text);
        const sum = (this.heard[kind] ??= { messages: 0, chars: 0 });

        sum.messages++;
        sum.chars += text.length;

        if (kind === "ops") {
            // (The step it's of, off its front: {"kind":"ops","step":1234,...)
            const step = Number.parseInt(text.slice(21, 33), 10);

            this.step = Number.isFinite(step) ? step : this.step;
        } else if (kind === "self") {
            const { hero, step } = decode(text);
            const at = placeOf(hero);

            this.at = at;
            this.dead = hero.dead === true;
            this.step = Math.max(this.step, step);

            if (!this.home && at.map === "town") {
                this.home = [at.x, at.y];
            }
        } else if (kind === "welcome") {
            // (Its id read, and the world it came with let go of: it keeps no copy)
            this.me = decode(text).id;
            this.#say({ kind: "ready" });
        } else if (kind === "pong") {
            const { t } = decode(text);

            this.rtt = Number.isFinite(t) ? (this.clock?.() ?? this.time) - t : this.rtt;
        } else if (kind === "state") {
            this.states++;
        } else if (kind === "kicked") {
            this.kicked = { reason: decode(text).reason, step: this.step };
        } else if (kind === "refused") {
            this.refused = decode(text).reason;
        }
    }

    /** Time gone by (`ms`): it asks how long a word takes, if that's due, and does what it does next. */
    tick(ms) {
        if (!this.me || this.kicked) {
            return;
        }

        const { timing } = this;

        this.time += ms;

        if (this.time >= this.nextPing) {
            this.nextPing = this.time + THIN.ping;
            this.#say({ kind: "ping", t: this.clock?.() ?? this.time, ...(this.rtt === null ? {} : { rtt: Math.round(this.rtt) }) });
        }

        // (Not till it's been told where its hero is; nor while they're down, or indoors)
        if (!this.home || this.dead || this.at.map !== "town") {
            return;
        }

        if (this.startsFights && this.time >= this.nextFight) {
            this.nextFight = this.time + timing.fightEvery;
            this.#command({ type: "fieldBattle", size: timing.fightSize, facing: this.#roll() * Math.PI });
            this.fights++;

            return;
        }

        if (this.hold) {
            // (Towards somewhere near home, another once it's there or every so often)
            const [dx, dy] = this.to ? [this.to[0] - this.at.x, this.to[1] - this.at.y] : [0, 0];

            if (!this.to || this.time >= this.nextMove || dx * dx + dy * dy < THIN.there * THIN.there) {
                this.nextMove = this.time + timing.every;
                this.to = this.#somewhere();
                this.moves++;
            }

            this.owed = Math.min(THIN.stick, this.owed + (ms * THIN.stick) / 1000);

            while (this.owed >= 1) {
                this.owed--;
                this.held++;
                this.#command({ type: "ahead", facing: atan2(this.to[0] - this.at.x, this.to[1] - this.at.y), reach: THIN.reach });
            }
        } else if (this.time >= this.nextMove) {
            this.nextMove = this.time + timing.every;
            this.#command({ type: "move", to: this.#somewhere() });
            this.moves++;
        }
    }

    #somewhere() {
        return [Math.round(this.home[0] + this.#roll() * this.timing.roam), Math.round(this.home[1] + this.#roll() * this.timing.roam)];
    }

    // A number from -1 to 1, the next of its own
    #roll() {
        this.random = (Math.imul(this.random, 1103515245) + 12345) >>> 0;

        return (this.random / 2 ** 32 - 0.5) * 2;
    }

    /** How it's gone, as plain data (`thin`: true; no `resyncs` or `desyncs`, having no copy to go astray). */
    report() {
        return { me: this.me, thin: true, played: this.time, step: this.step, moves: this.moves, held: this.held, fights: this.fights, heard: this.heard, sent: this.sent, states: this.states, rtt: this.rtt, kicked: this.kicked, refused: this.refused };
    }
}

/** How many of a view bot's latest frames' comings are kept, to say how evenly they came. */
export const VIEWED = Object.freeze({ kept: 1200 });

export class ViewBot {
    /**
     * @param {object} options
     * @param {function} options.send - Sends `text` to the world (its link's).
     * @param {number} [options.seed] - Where it sends itself, and which way its fights face.
     * @param {boolean} [options.fights] - Whether it starts fights (if it may).
     * @param {object} [options.timing] - As BOT.
     * @param {function} [options.clock] - The time (ms), to time its frames' comings and its
     *     words to the world and back by; none, they're timed to its ticks.
     * @param {function} [options.build] - Makes the world its mirror's battle stands in, from
     *     { seed, race } (core/overworld.js buildWorld: never stepped, so many bots may share one).
     */
    constructor({ send, seed = 1, fights = false, timing = BOT, clock = null, build = buildWorld }) {
        this.send = send;
        this.clock = clock;
        this.startsFights = fights;
        this.timing = timing;
        this.build = build;
        this.random = seed >>> 0 || 1;

        /** Its player's id in the world and its mirror, once it's welcomed; where it came in ([x, y]), and where its hero is ({ x, y, map }), as its frames say. */
        this.me = null;
        this.mirror = null;
        this.home = null;
        this.at = null;
        this.dead = false;

        /** Whether it's said it's ready: once its first frames have come. */
        this.readied = false;

        /** How long it's played (ms); the step of the first frame it took and of the last. */
        this.time = 0;
        this.first = -1;
        this.step = -1;

        /** What it's done: sent itself somewhere, gone for foes its mirror showed, started fights. */
        this.moves = 0;
        this.engaged = 0;
        this.fights = 0;
        this.foe = null;

        /** The frames it's taken and their bytes; those that weren't frames; what else it's heard, by kind ({ messages, chars }); how many characters it's sent. */
        this.frames = 0;
        this.bytes = 0;
        this.unread = 0;
        this.heard = {};
        this.sent = 0;

        /** The most bytes of frames that came in any one second of its clock (the scaling plan's gate (b): a client's worst second). */
        this.worstSecond = 0;
        this.second = { at: -1, bytes: 0 };

        /**
         * Where that worst second fell (the world's step then), and the same counted by the world's own seconds (the
         * steps its frames were of, whenever they came): the most bytes told of any one, in how many frames, the
         * biggest of them, and the events in them. The two apart say a burst the world made from frames that only
         * came bunched.
         */
        this.worstCameAt = -1;
        this.told = { at: -1, bytes: 0, frames: 0, biggest: 0, events: 0 };
        this.worstTold = { ...this.told };

        /** Whom its mirror knew of, added up frame by frame, and the most at once; the events it was told. */
        this.knownSum = 0;
        this.most = 0;
        this.events = 0;

        /** How often its view was told again; what its commands came to, by whether they were done; how long its last word took (ms); if it was sent out or refused. */
        this.again = 0;
        this.results = { done: 0, refused: 0 };
        this.rtt = null;
        this.kicked = null;
        this.refused = null;

        this.seq = 0;
        this.asking = false;
        this.nextMove = 0;
        this.nextPing = 0;
        this.nextFight = timing.firstFight;
        this.#said = -Infinity;
    }

    // The step it last told the world it had seen; when its last frame came, and the times
    // between the latest (ms)
    #said;

    #cameAt = null;

    #gaps = [];

    #now() {
        return this.clock?.() ?? this.time;
    }

    #say(message) {
        const text = encode(message);

        this.sent += text.length;
        this.send(text);
    }

    // A command of its own, and nothing more asked till the world says what came of it
    #command(command) {
        this.asking = true;
        this.#say({ kind: "command", seq: ++this.seq, command });
    }

    /** Ask to come into the world, to be sent views of it and no copy (as core/viewing.js does). */
    hello(character, { hero } = {}) {
        this.#say({ kind: "hello", version: NET_VERSION, mode: VIEW_MODE, character, ...(hero !== undefined ? { hero } : {}), speaks: ["replicated"] });
    }

    /** What the world said, in words: its welcome, its view told again, what came of a command, an answer to its asking, its being sent out. */
    hear(text) {
        const kind = kindOf(text);
        const sum = (this.heard[kind] ??= { messages: 0, chars: 0 });

        sum.messages++;
        sum.chars += text.length;

        if (kind === "welcome") {
            const welcome = decode(text);

            this.me = welcome.id;
            this.mirror = new Mirror(new Battle(this.build({ seed: welcome.seed, race: welcome.race }), { seed: welcome.seed }), { stepMs: STEP_MS });
            this.mirror.welcome(welcome);
            // (Ready once its hero's in its frames, as a game is, which is made of them: never as
            // it's welcomed. Every bot said so at once, and so none met a world that wouldn't
            // make a first frame till someone was ready: a minute's wait, on a player's phone)
            this.readied = false;
        } else if (kind === "viewed") {
            const again = decode(text);

            this.mirror?.reset(again, (again.step ?? Math.max(0, this.step)) * STEP_MS);
            this.again++;
        } else if (kind === "result") {
            const { seq, result } = decode(text);

            if (seq === this.seq) {
                this.asking = false;
            }

            this.results[result?.ok === false ? "refused" : "done"]++;
        } else if (kind === "pong") {
            const { t } = decode(text);

            this.rtt = Number.isFinite(t) ? this.#now() - t : this.rtt;
        } else if (kind === "kicked") {
            this.kicked = { reason: decode(text).reason, step: this.step };
        } else if (kind === "refused") {
            this.refused = decode(text).reason;
        }
    }

    /** A frame come from the world (bytes): taken by its mirror as it comes, and the world told which it was. */
    frame(bytes) {
        const frame = this.mirror?.apply(bytes);

        if (!frame) {
            this.unread++;

            return;
        }

        const now = this.#now();

        if (this.#cameAt !== null) {
            this.#gaps.push(now - this.#cameAt);

            if (this.#gaps.length > VIEWED.kept) {
                this.#gaps.shift();
            }
        }

        this.#cameAt = now;
        this.frames++;

        if (!this.readied && this.mirror.battle.actor(this.me)) {
            this.readied = true;
            this.#say({ kind: "ready" });
        }

        this.bytes += bytes.length;

        // (The second it came in, by its own clock: what came in each, and the most in any)
        const second = Math.floor(now / 1000);

        this.second = second === this.second.at ? { at: second, bytes: this.second.bytes + bytes.length } : { at: second, bytes: bytes.length };

        if (this.second.bytes > this.worstSecond) {
            this.worstSecond = this.second.bytes;
            this.worstCameAt = frame.step;
        }

        const of = Math.floor((frame.step * STEP_MS) / 1000);
        const told = of === this.told.at ? this.told : { at: of, bytes: 0, frames: 0, biggest: 0, events: 0 };

        // (What its bytes were: each section's, as its text's length, and how many records)
        const parts = { ...told.parts, records: (told.parts?.records ?? 0) + frame.records.length };

        for (const [name, held] of Object.entries(frame.sections)) {
            parts[name] = (parts[name] ?? 0) + (held?.length ?? 4);
        }

        // (And the world's summary by its parts: which of them the second's was)
        if (frame.sections.world !== undefined) {
            for (const [part, , value] of JSON.parse(frame.sections.world).p ?? []) {
                parts[`world.${part}`] = (parts[`world.${part}`] ?? 0) + JSON.stringify(value ?? null).length;
            }
        }

        this.told = { at: of, bytes: told.bytes + bytes.length, frames: told.frames + 1, biggest: Math.max(told.biggest, bytes.length), events: told.events + this.mirror.events.length, parts };
        this.worstTold = this.told.bytes > this.worstTold.bytes ? this.told : this.worstTold;
        this.first = this.first < 0 ? frame.step : this.first;
        this.step = frame.step;
        this.events += this.mirror.events.length;

        const known = this.mirror.size;

        this.knownSum += known;
        this.most = Math.max(this.most, known);

        // (What it says of its own hero, as last told)
        const hero = this.mirror.self;

        if (hero) {
            this.at = placeOf(hero);
            this.dead = hero.dead === true;

            if (!this.home && this.at.map === "town") {
                this.home = [this.at.x, this.at.y];
            }
        }

        if (frame.step - this.#said >= SEEN.every) {
            this.#said = frame.step;
            this.#say({ kind: "seen", step: frame.step });
        }
    }

    /** Time gone by (`ms`): it asks how long a word takes, if that's due, and does what it does next. */
    tick(ms) {
        if (!this.me || this.kicked) {
            return;
        }

        const { timing } = this;

        this.time += ms;

        if (this.time >= this.nextPing) {
            this.nextPing = this.time + THIN.ping;
            this.#say({ kind: "ping", t: this.#now(), ...(this.rtt === null ? {} : { rtt: Math.round(this.rtt) }) });
        }

        // (Not till it's been told where its hero is; nor while they're down, or indoors; nor
        // till the world's said what came of what it last asked)
        if (!this.home || this.dead || this.at.map !== "town" || this.asking) {
            return;
        }

        // (The foe it last went for, while its mirror still shows them standing near)
        const foe = this.foe === null ? null : this.mirror.battle.actor(this.foe);
        const fighting = Boolean(foe && !foe.dead && foe.map === this.at.map && this.#far(foe) <= timing.foeNear * timing.foeNear);

        if (!fighting) {
            const near = this.#foe();

            this.foe = near?.id ?? null;

            if (near) {
                this.#command({ type: "engage", target: near.id });
                this.engaged++;

                return;
            }
        }

        if (this.startsFights && this.time >= this.nextFight) {
            this.nextFight = this.time + timing.fightEvery;
            this.#command({ type: "fieldBattle", size: timing.fightSize, facing: this.#roll() * Math.PI });
            this.fights++;

            return;
        }

        if (this.time >= this.nextMove && !fighting) {
            this.nextMove = this.time + timing.every;
            this.#command({ type: "move", to: [Math.round(this.home[0] + this.#roll() * timing.roam), Math.round(this.home[1] + this.#roll() * timing.roam)] });
            this.moves++;
        }
    }

    // How far someone is from its hero, squared (m)
    #far(actor) {
        const [dx, dy] = [actor.x - this.at.x, actor.y - this.at.y];

        return dx * dx + dy * dy;
    }

    // The nearest foe its mirror shows within BOT.foeNear, alive and on its hero's map (not
    // the townsfolk, nor anyone who'd not fight it), or null
    #foe() {
        const { battle } = this.mirror;
        const me = battle.actor(this.me);
        let best = null;
        let nearest = this.timing.foeNear * this.timing.foeNear;

        if (!me) {
            return null;
        }

        for (const entry of this.mirror.known) {
            const actor = entry?.actor;

            if (!actor || actor === me || actor.dead || actor.neutral || actor.map !== this.at.map || !Number.isFinite(actor.x)) {
                continue;
            }

            const far = this.#far(actor);

            if (far < nearest && battle.hostile(me, actor)) {
                best = actor;
                nearest = far;
            }
        }

        return best;
    }

    // A number from -1 to 1, the next of its own
    #roll() {
        this.random = (Math.imul(this.random, 1103515245) + 12345) >>> 0;

        return (this.random / 2 ** 32 - 0.5) * 2;
    }

    /**
     * How it's gone, as plain data (`viewer`: true): the frames it took and their bytes, the
     * steps they spanned, whom its mirror knew of (on the mean, at the most, and now), whether
     * its own hero's among them, how its frames came (the time between them 95 and 99 in a
     * hundred came within, and the longest, of the last VIEWED.kept), the mirror's faults (how
     * many, and the first few), and what it did.
     */
    report() {
        const sorted = [...this.#gaps].sort((a, b) => a - b);
        const at = (share) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] : 0);
        const faults = this.mirror?.faults ?? [];

        return {
            me: this.me,
            viewer: true,
            played: this.time,
            step: this.step,
            frames: this.frames,
            bytes: this.bytes,
            worstSecond: this.worstSecond,
            worstCameAt: this.worstCameAt,
            worstTold: this.worstTold,
            unread: this.unread,
            steps: this.first < 0 ? 0 : this.step - this.first + 1,
            known: this.frames ? this.knownSum / this.frames : 0,
            most: this.most,
            now: this.mirror?.size ?? 0,
            self: Boolean(this.mirror?.battle.actor(this.me)),
            events: this.events,
            arrivals: { frames: sorted.length, p95: at(0.95), p99: at(0.99), worst: sorted.at(-1) ?? 0 },
            faults: faults.length,
            lines: faults.slice(0, 5),
            again: this.again,
            moves: this.moves,
            engaged: this.engaged,
            fights: this.fights,
            results: this.results,
            heard: this.heard,
            sent: this.sent,
            rtt: this.rtt,
            kicked: this.kicked,
            refused: this.refused,
        };
    }
}
