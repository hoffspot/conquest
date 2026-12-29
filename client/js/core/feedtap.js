// The view feed on a thread of its own, the world's side of it (generated/
// multiplayer_scaling_plan.md 4-12). Making frames is half of what a full world's thread does
// each step, and none of it changes the world: so what the feed reads is copied out each step,
// in a few typed arrays, and the frames are made from the copy on another thread (core/
// feedcopy.js), which runs the same feed (core/viewfeed.js) over it.
//
// A FeedTap stands where the feed does in a hosting (`hosting.views`): told the same things
// (heard, flush, welcome, shadow, seen, waiting, stop), it makes no frames; each step it says to
// the other side (`post`) everything the feed there will ask of the world:
//   - everyone in the battle, in its order: where and how each is (TAP.fields numbers apiece)
//     and, when it's new or changed, who it is (core/view.js WHO);
//   - the step's events; the players, whose link each is, and what the session last told each
//     of themself; the parties, when there are events to sift by them;
//   - what only the world can answer, done here and sent with it: each player's summary as
//     it's looked at (core/summary.js SummaryTeller), what those the other side asked after are
//     drawn as (dressOf), and who's hostile to a hero in a crowd (the battle's `hostile`);
//   - and what it was told between steps, in order (`ops`).
// The other side says back (`take`) what the world's side needs of it: whom each player's been
// told of (the session lets a game ask only after those), how far each link's held back, whom
// to say the dress of, and which heroes stand in a crowd.
//
// What's answered across is a step late: someone come into a player's known set is told of a
// frame later than the feed here would, and a crowd's ranking is by who was hostile a look ago.
// Nothing else differs: a frame's records are of the world as the step left it.
//
// Pure: no DOM, no network, no trigonometry.

import { shareOf } from "./afflictions.js";
import { partiedOf, SummaryTeller } from "./summary.js";
import { dressOf, KNOWN } from "./viewfeed.js";
import { decode } from "./wire.js";

/**
 * How a step's said: `fields` numbers for each character (x, y, facing, hp, maxHp, its pace as
 * it's slowed, FLAGS, and the slot of whoever it's set on or -1); `who`, how much of a `made`
 * record says who someone is ([slot, id, kind, name, team, map, weapon, boots, neutral, role,
 * side]); `reach`, how far past a known set's edge a crowd's hostile are said to (m: they move
 * before the answer's used).
 */
export const TAP = Object.freeze({ fields: 8, who: 11, reach: 16 });

/** What a character's flags say (TAP): going somewhere, dead, striking, told to engage, running, set on someone. */
export const FLAGS = Object.freeze({ progress: 1, dead: 2, attack: 4, engage: 8, running: 16, aimed: 32 });

export class FeedTap {
    #post;
    #mode = "off";
    #running = false;
    #joined = 0;
    #turn = 0;
    #ops = [];
    #pending = [];
    // Each character's slot, by the character; and by slot, the character, who it was last said
    // to be, and the turn it was last in the battle
    #slots = new Map();
    #actors = [];
    #who = [];
    #marks = [];
    #free = [];
    #live = [];
    // What the other side's asked after, answered with the next step
    #asked = new Set();
    #crowded = new Set();
    // What the session last told each of themself, as it was last sent across, by peer
    #selves = new Map();
    // How many times each player's been begun again from nothing, by id: what's said back of an
    // earlier time isn't theirs now
    #epochs = new Map();

    /**
     * @param {object} hosting - The hosting (core/netplay.js Hosting) whose world it copies out.
     * @param {(message: object, transfer?: ArrayBuffer[]) => void} post - Says a message to the
     *     other side (core/feedcopy.js FeedCopy.take): what's in `transfer` may be handed over.
     */
    constructor(hosting, post) {
        this.hosting = hosting;
        this.#post = post;

        /** As the feed's (core/viewfeed.js): what it'd be allowed a frame, said across. */
        this.budget = null;

        /** As the feed's (core/viewfeed.js PACE): how the summary and who's come are paced, said across. */
        this.pace = null;

        /** Each player as this side has them, by id: { id, ids (whom they've been told of), level (LAG), phase, done, epoch }. */
        this.viewers = new Map();

        /** The players whose games are sent their frames, by id (as the feed's). */
        this.shadowing = new Set();

        /** The step last said. */
        this.flushed = -1;

        /** The last step the other side's said back of: how far behind this it is, is how far behind it's fallen. */
        this.answered = -1;

        /** What the other side's counted since it began, as it last said: { frames, bytes, records, steps }. */
        this.totals = { frames: 0, bytes: 0, records: 0, steps: 0 };

        /** As the feed's: frames held back for links that couldn't keep up, and changes of level. */
        this.held = { frames: 0, raised: 0, lowered: 0 };

        /** As the feed's: how many things were left out of a frame for being more than a section holds. */
        this.oversize = 0;

        this.summaries = new SummaryTeller(() => this.hosting.host);
    }

    /** "off", "dark" or "on" (core/viewfeed.js VIEW_MODES), as the feed's: said across with each step. */
    get mode() {
        return this.#mode;
    }

    set mode(mode) {
        this.#mode = mode;
    }

    #viewer(id) {
        const viewer = { id, ids: new Set(), level: 0, phase: this.#joined++ % KNOWN.every, done: null, epoch: this.#epochs.get(id) ?? 0 };

        this.viewers.set(id, viewer);

        return viewer;
    }

    // A player gone, or to begin again from nothing: nothing said back of them from before counts
    #forget(id) {
        this.viewers.delete(id);
        this.summaries.forget(id);
        this.#epochs.set(id, (this.#epochs.get(id) ?? 0) + 1);
    }

    /**
     * Whether a frame made for a player is still theirs to take: `epoch` as the other side had
     * it when the frame was made (FeedCopy's `send`). One made before they were begun again from
     * nothing (a welcome, their view asked for again) and come after isn't.
     */
    current(id, epoch) {
        return this.viewers.has(id) && (this.#epochs.get(id) ?? 0) === epoch;
    }

    /** As the feed's: a player's game asks to be sent its frames (`on`), or to be sent no more. */
    shadow(id, on) {
        if (on) {
            this.shadowing.add(id);

            if (this.viewers.has(id)) {
                this.#forget(id);
            }
        } else {
            this.shadowing.delete(id);
        }

        this.#ops.push(["shadow", id, on === true]);
    }

    /** As the feed's: a step's events, for the frames about to be made. */
    heard(events) {
        if (this.#mode !== "off" && events.length) {
            for (const event of events) {
                this.#pending.push(event);
            }
        }
    }

    /** As the feed's: no one's joined, so no frames are made. */
    idle() {
        this.#pending.length = 0;
    }

    /** As the feed's: bytes wait unwritten on a player's socket, or none do. */
    waiting(peer, bytes) {
        this.#ops.push(["waiting", peer, Math.max(0, Number(bytes) || 0)]);
    }

    /** As the feed's: the step of the frame a player's game last took. */
    seen(peer, step) {
        if (Number.isInteger(step)) {
            this.#ops.push(["seen", peer, step]);
        }
    }

    /**
     * As the feed's: what a game that's to be sent views and no world is welcomed with, { step,
     * own, world }, or null if they've no hero in the battle. The other side begins them again
     * from nothing before its next frames.
     */
    welcome(id) {
        const { host } = this.hosting;
        const parts = this.summaries.parts(id);

        if (!parts || !host.battle.actor(id)) {
            return null;
        }

        const step = this.hosting.step?.() ?? Math.floor(host.battle.time / 50);

        this.#forget(id);
        this.#viewer(id);
        this.shadowing.add(id);
        this.summaries.welcomed(id, parts);
        this.#ops.push(["again", id, step]);

        const { own, ...world } = parts;
        const plain = (entries) => Object.fromEntries([...entries].map(([key, value]) => [key, decode(value)]));

        return { step, own: plain(own), world: Object.fromEntries(Object.entries(world).map(([part, entries]) => [part, plain(entries)])) };
    }

    /** As the feed's: everything let go of, here and across. */
    stop() {
        for (const id of [...this.viewers.keys()]) {
            this.#forget(id);
        }

        this.#pending = [];
        this.#ops = [];
        this.answered = this.flushed;
        this.#asked.clear();
        this.#crowded.clear();
        this.#selves.clear();
        this.#slots.clear();
        [this.#actors, this.#who, this.#marks, this.#free, this.#live] = [[], [], [], [], []];

        if (this.#running) {
            this.#running = false;
            this.#post({ stop: true });
        }
    }

    // A character's slot: its own for as long as it's in the battle
    #slot(actor) {
        let slot = this.#slots.get(actor);

        if (slot === undefined) {
            slot = this.#free.length ? this.#free.pop() : this.#actors.length;
            this.#slots.set(actor, slot);
            this.#actors[slot] = actor;
            this.#who[slot] = null;
        }

        return slot;
    }

    // Everyone in the battle as they stand: { order (each one's slot, in the battle's order),
    // nums (TAP.fields each, in that order), made (who each new or changed one is) }
    #everyone(battle) {
        const { actors } = battle;
        const { fields } = TAP;
        const turn = ++this.#turn;
        const order = new Uint32Array(actors.length);
        const nums = new Float64Array(actors.length * fields);
        const made = [];

        for (let k = 0; k < actors.length; k++) {
            const actor = actors[k];
            const slot = this.#slot(actor);
            const who = this.#who[slot];

            order[k] = slot;
            this.#marks[slot] = turn;

            if (who === null || who[1] !== actor.id || who[2] !== actor.kind || who[3] !== actor.name || who[4] !== actor.team || who[5] !== actor.map || who[6] !== actor.weapon || who[7] !== actor.boots || who[8] !== actor.neutral || who[9] !== actor.role || who[10] !== actor.side) {
                made.push((this.#who[slot] = [slot, actor.id, actor.kind, actor.name, actor.team, actor.map, actor.weapon, actor.boots, actor.neutral, actor.role, actor.side]));
            }

            const moving = actor.progress !== null;
            const aimed = actor.target !== null;
            const other = aimed && actor.target !== undefined ? battle.actor(actor.target) : undefined;
            const at = k * fields;

            nums[at] = actor.x;
            nums[at + 1] = actor.y;
            nums[at + 2] = actor.facing;
            nums[at + 3] = actor.hp;
            nums[at + 4] = actor.maxHp;
            nums[at + 5] = moving && !actor.dead ? actor.pace * shareOf(actor, "speed") : 0;
            nums[at + 6] = (moving ? FLAGS.progress : 0) | (actor.dead ? FLAGS.dead : 0) | (actor.attack ? FLAGS.attack : 0) | (actor.order?.type === "engage" ? FLAGS.engage : 0) | (actor.running ? FLAGS.running : 0) | (aimed ? FLAGS.aimed : 0);
            nums[at + 7] = other ? this.#slot(other) : -1;
        }

        // (Whoever's gone from the battle: their slot another's, from the next step)
        for (const slot of this.#live) {
            if (this.#marks[slot] !== turn && this.#actors[slot]) {
                this.#slots.delete(this.#actors[slot]);
                this.#actors[slot] = null;
                this.#who[slot] = null;
                this.#free.push(slot);
            }
        }

        this.#live = order;

        return { order, nums, made };
    }

    /**
     * A step's word to the other side: the feed's flush, but for the frames. Off, nothing's
     * said (and the other side told to let go, if it was running).
     */
    flush(step) {
        if (this.#mode === "off") {
            if (this.#running || this.viewers.size) {
                this.stop();
            }

            return;
        }

        if (step === this.flushed) {
            return;
        }

        this.flushed = step;
        this.#running = true;

        const { host } = this.hosting;
        const { battle } = host;
        const session = this.hosting.session ?? null;
        const events = this.#pending;
        const peers = new Map();

        for (const [peer, id] of session?.players ?? []) {
            peers.set(id, peer);
        }

        this.#pending = [];

        for (const id of this.viewers.keys()) {
            if (!host.players.has(id)) {
                this.#forget(id);
                this.shadowing.delete(id);
            }
        }

        // (Each player: [id, peer, viewing, what they were last told of themself if it's new,
        // the summary's patches and the step it's whole as of if it was looked at, epoch])
        const players = [];
        const partied = partiedOf(events);

        for (const id of host.players.keys()) {
            const peer = peers.get(id);
            const viewing = Boolean(session?.viewing?.has(peer));
            const self = peer === undefined ? undefined : session.toldSelf?.get(peer);
            const fresh = self !== undefined && this.#selves.get(peer) !== self;
            let looked = null;

            // (One with no hero in the battle just now is made no frames, nor looked at)
            if (battle.actor(id)) {
                const viewer = this.viewers.get(id) ?? this.#viewer(id);

                looked = this.summaries.look(id, { step, phase: viewer.phase, level: viewer.level, shadowing: this.shadowing.has(id), viewing, acted: viewing && session.done.get(peer) !== viewer.done, happened: events.length > 0, partied: partied.has(id) });

                if (self) {
                    viewer.done = self.seq;
                }
            }

            if (fresh) {
                this.#selves.set(peer, self);
            }

            players.push([id, peer, viewing, fresh ? self : undefined, looked?.patches, looked?.at, this.#epochs.get(id) ?? 0]);
        }

        for (const peer of this.#selves.keys()) {
            if (!session?.players.has(peer)) {
                this.#selves.delete(peer);
            }
        }

        const { order, nums, made } = this.#everyone(battle);
        const message = { step, mode: this.#mode, budget: this.budget, pace: this.pace, ops: this.#ops, order, nums, made, events, players };

        this.#ops = [];

        // (The parties, for the events that are a party's to hear: core/eventscope.js)
        if (events.length && host.parties?.size) {
            message.parties = [...host.parties].map(([key, party]) => [key, party.members]);
            message.partyIds = [...host.partyIds];
        }

        // (What those asked after are drawn as, by slot: null for one drawn from their
        // character alone, or gone since)
        if (this.#asked.size) {
            message.dress = [];

            for (const slot of this.#asked) {
                const actor = this.#actors[slot];
                const as = actor ? dressOf(host, actor) : null;

                message.dress.push([slot, as ? JSON.stringify(as) : null]);
            }

            this.#asked.clear();
        }

        // (Who's hostile to each hero in a crowd, of those about them: by slot)
        if (this.#crowded.size) {
            const reach = (KNOWN.leave + TAP.reach) * (KNOWN.leave + TAP.reach);

            message.hostile = [];

            for (const id of this.#crowded) {
                const hero = battle.actor(id);
                const slots = [];

                if (hero) {
                    for (const actor of battle.actors) {
                        if (actor.map === hero.map && (actor.x - hero.x) * (actor.x - hero.x) + (actor.y - hero.y) * (actor.y - hero.y) <= reach && battle.hostile(actor, hero)) {
                            slots.push(this.#slots.get(actor));
                        }
                    }
                }

                message.hostile.push([id, slots]);
            }

            this.#crowded.clear();
        }

        this.#post(message, [nums.buffer]);
    }

    /**
     * What the other side says back after a step (core/feedcopy.js): { levels ([id, level]),
     * told ([id, epoch, [id, on, ...]]: whom each player's been told of since, or no longer
     * is), asks (slots to say the dress of), crowded (heroes to say who's hostile to), totals,
     * held, oversize }.
     */
    take({ step = null, levels = [], told = [], asks = [], crowded = [], totals = null, held = null, oversize = null }) {
        if (step !== null) {
            this.answered = step;
        }

        for (const [id, level] of levels) {
            const viewer = this.viewers.get(id);

            if (viewer) {
                viewer.level = level;
            }
        }

        for (const [id, epoch, log] of told) {
            const viewer = this.viewers.get(id);

            // (Of a time before they were begun again: not theirs now)
            if (!viewer || viewer.epoch !== epoch) {
                continue;
            }

            for (let k = 0; k < log.length; k += 2) {
                if (log[k + 1]) {
                    viewer.ids.add(log[k]);
                } else {
                    viewer.ids.delete(log[k]);
                }
            }
        }

        for (const slot of asks) {
            this.#asked.add(slot);
        }

        for (const id of crowded) {
            this.#crowded.add(id);
        }

        if (totals) {
            this.totals = totals;
        }

        if (held) {
            this.held = held;
        }

        if (oversize !== null) {
            this.oversize = oversize;
        }
    }
}
