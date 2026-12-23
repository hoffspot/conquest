// The view feed on a thread of its own, the feed's side of it (generated/
// multiplayer_scaling_plan.md 4-12): a copy of what the feed reads of a world, kept as the
// world's thread says it each step (core/feedtap.js), and the feed itself (core/viewfeed.js)
// run over the copy. The feed's the same one, unchanged: it asks this copy what it'd ask a
// hosting, a host and a battle, and what the copy can't answer is sent with each step or asked
// across and answered a step later (a summary's patches; what someone's drawn as; who's hostile
// to a hero in a crowd).
//
// Pure: no DOM, no network, no trigonometry.

import { FLAGS, TAP } from "./feedtap.js";
import { ViewFeed } from "./viewfeed.js";

/**
 * What's asked across: the dress of `ahead` of those next to come into each player's known set,
 * before their turn comes; one answered is good for `fresh` steps (what someone wears changes,
 * and a game's told of that only once it knows of them).
 */
export const COPY = Object.freeze({ ahead: 12, fresh: 4 });

// Whom someone's set on when that's no one in the battle: an id no one has
const NO_ONE = "\u0000";
const ENGAGE = Object.freeze({ type: "engage" });

// Whom a player's been told of (a viewer's `ids`), and what's changed of it since it was last
// said across: [id, 1 (told of) or 0 (no longer), ...]
class Told extends Set {
    log = [];

    add(id) {
        if (!this.has(id)) {
            this.log.push(id, 1);
        }

        return super.add(id);
    }

    delete(id) {
        if (this.has(id)) {
            this.log.push(id, 0);
        }

        return super.delete(id);
    }
}

export class FeedCopy {
    #back;
    #objects = [];
    #marks = [];
    #live = [];
    #turn = 0;
    #byId = new Map();
    #looked = new Map();
    #epochs = new Map();
    // What each one asked after is drawn as, by the character: { text, step }
    #dress = new WeakMap();
    #asks = new Set();
    // Who's hostile to each hero in a crowd, by the hero's id; and the heroes to ask it of
    #hostile = new Map();
    #crowded = new Set();
    // How each viewer was when last said back: { level }
    #said = new WeakMap();
    #step = -1;

    /**
     * @param {object} [given]
     * @param {(peer: string, bytes: Uint8Array, epoch: number) => void} [given.send] - Sends a
     *     player's frame (a hosting's `sendBinary`; `epoch`: FeedTap.current): none, and frames
     *     are made and let go of.
     * @param {(message: object) => void} [given.back] - Says a message back to the world's side
     *     (core/feedtap.js FeedTap.take).
     */
    constructor({ send = null, back = null } = {}) {
        this.#back = back;

        const battle = {
            actors: [],
            actor: (id) => this.#byId.get(id),
            // (Asked only of a crowd, a look in five: answered by what the world last said of
            // that hero, and the world asked again)
            hostile: (actor, hero) => {
                this.#crowded.add(hero.id);

                return this.#hostile.get(hero.id)?.has(actor) ?? false;
            },
        };

        /** The copy, as the feed asks it: a hosting's host (its battle, players and parties) and session. */
        this.hosting = {
            host: { battle, players: new Map(), parties: new Map(), partyIds: new Map() },
            // (`done`: asked after for the summary, which is the world's side's to look at)
            session: { players: new Map(), viewing: new Set(), toldSelf: new Map(), done: new Map() },
            // (With how many times that player's been begun again, as the world's side last said:
            // a frame of an earlier time isn't one their game can take now)
            ...(send ? { sendBinary: (peer, bytes) => send(peer, bytes, this.#epochs.get(this.hosting.session.players.get(peer)) ?? 0) } : {}),
        };

        /** The feed, making frames from the copy. */
        this.feed = new ViewFeed(this.hosting);
        this.feed.summaries = { look: (id) => this.#looked.get(id) ?? null, forget: () => {}, parts: () => null, welcomed: () => {} };
        this.feed.dress = (actor) => {
            const known = this.#dress.get(actor);

            if (known && this.#step - known.step <= COPY.fresh) {
                return known.text;
            }

            this.#ask(actor);

            return undefined;
        };
    }

    #ask(actor) {
        if (this.#objects[actor.slot] === actor) {
            this.#asks.add(actor.slot);
        }
    }

    #op([what, ...given]) {
        const { feed } = this;

        if (what === "shadow") {
            feed.shadow(given[0], given[1]);
        } else if (what === "again") {
            feed.again(given[0], given[1]);
        } else if (what === "waiting") {
            feed.waiting(given[0], given[1]);
        } else if (what === "seen") {
            feed.seen(given[0], given[1]);
        }
    }

    // Everyone in the battle as the world's side says they stand
    #everyone({ order, nums, made }) {
        const objects = this.#objects;
        const { battle } = this.hosting.host;
        const { actors } = battle;
        const { fields } = TAP;
        const turn = ++this.#turn;

        for (const [slot, id, kind, name, team, map, weapon, boots, neutral, role, side] of made) {
            // (A slot let go of and taken again is someone else: the feed tells them apart by
            // the character itself)
            const actor = (objects[slot] ??= { slot, target: null });

            Object.assign(actor, { id, kind, name, team, map, weapon, boots, neutral, role, side });
        }

        this.#byId.clear();
        actors.length = order.length;

        for (let k = 0; k < order.length; k++) {
            const actor = objects[order[k]];
            const at = k * fields;
            const flags = nums[at + 6];

            actors[k] = actor;
            this.#marks[order[k]] = turn;

            actor.x = nums[at];
            actor.y = nums[at + 1];
            actor.facing = nums[at + 2];
            actor.hp = nums[at + 3];
            actor.maxHp = Number.isNaN(nums[at + 4]) ? undefined : nums[at + 4];
            actor.pace = nums[at + 5];
            actor.progress = flags & FLAGS.progress ? 1 : null;
            actor.dead = Boolean(flags & FLAGS.dead);
            actor.attack = Boolean(flags & FLAGS.attack);
            actor.order = flags & FLAGS.engage ? ENGAGE : null;
            actor.running = Boolean(flags & FLAGS.running);
            // (By slot till everyone's here: its id read below)
            actor.aim = flags & FLAGS.aimed ? nums[at + 7] : -2;

            // (The first of an id is who that id is, as the battle's own answer)
            if (!this.#byId.has(actor.id)) {
                this.#byId.set(actor.id, actor);
            }
        }

        for (const actor of actors) {
            actor.target = actor.aim === -2 ? null : actor.aim >= 0 ? objects[actor.aim].id : NO_ONE;
        }

        for (const slot of this.#live) {
            if (this.#marks[slot] !== turn) {
                objects[slot] = undefined;
            }
        }

        this.#live = order;
    }

    /**
     * A message from the world's side (core/feedtap.js): a step, whose frames are made and
     * sent, and what's wanted of the world said back; or `stop`, and everything's let go of.
     */
    take(message) {
        const { feed } = this;
        const { host, session } = this.hosting;

        if (message.stop) {
            feed.stop();
            feed.mode = "off";
            this.#hostile.clear();
            this.#asks.clear();
            this.#crowded.clear();

            return;
        }

        const { step, mode, budget, pace = null, ops, events, players, parties = null, partyIds = null, dress = [], hostile = [] } = message;

        this.#step = step;
        feed.mode = mode;

        if (budget !== null && budget !== undefined) {
            feed.budget = budget;
        }

        if (pace !== null) {
            feed.pace = pace;
        }

        this.#everyone(message);

        host.players.clear();
        session.players.clear();
        session.viewing.clear();
        this.#looked.clear();

        for (const [id, peer, viewing, self, patches, at, epoch] of players) {
            host.players.set(id, true);
            this.#epochs.set(id, epoch);

            if (peer !== undefined) {
                session.players.set(peer, id);

                if (viewing) {
                    session.viewing.add(peer);
                }

                if (self !== undefined) {
                    session.toldSelf.set(peer, self);
                }
            }

            if (patches) {
                this.#looked.set(id, { patches, at });
            }
        }

        for (const peer of session.toldSelf.keys()) {
            if (!session.players.has(peer)) {
                session.toldSelf.delete(peer);
            }
        }

        for (const id of this.#epochs.keys()) {
            if (!host.players.has(id)) {
                this.#epochs.delete(id);
                this.#hostile.delete(id);
            }
        }

        if (parties) {
            host.parties = new Map(parties.map(([key, members]) => [key, { members }]));
            host.partyIds = new Map(partyIds);
        }

        for (const [slot, text] of dress) {
            if (this.#objects[slot]) {
                this.#dress.set(this.#objects[slot], { text, step });
            }
        }

        for (const [id, slots] of hostile) {
            this.#hostile.set(id, new Set(slots.map((slot) => this.#objects[slot])));
        }

        // (What the world's side was told between steps, in its order: before this step's frames)
        for (const op of ops) {
            this.#op(op);
        }

        feed.heard(events);
        feed.flush(step);

        this.#say();
    }

    // What the world's side needs of this one, said back after a step's frames
    #say() {
        const { feed } = this;
        const [levels, told] = [[], []];

        for (const viewer of feed.viewers.values()) {
            let said = this.#said.get(viewer);

            if (!said) {
                // (Its first step: whom it's been told of kept count of from here, all of them new)
                const ids = new Told();

                for (const id of viewer.ids) {
                    ids.add(id);
                }

                viewer.ids = ids;
                this.#said.set(viewer, (said = { level: 0 }));
            }

            if (viewer.lag.level !== said.level) {
                said.level = viewer.lag.level;
                levels.push([viewer.id, said.level]);
            }

            if (viewer.ids.log.length) {
                told.push([viewer.id, this.#epochs.get(viewer.id) ?? 0, viewer.ids.log]);
                viewer.ids.log = [];
            }

            // (What those next to come into their known set are drawn as, asked before their turn)
            if (viewer.entering) {
                let ahead = COPY.ahead;

                for (const entry of viewer.list) {
                    if (!entry.entered) {
                        const known = this.#dress.get(entry.actor);

                        if (!known || this.#step - known.step >= COPY.fresh) {
                            this.#ask(entry.actor);
                        }

                        if (--ahead === 0) {
                            break;
                        }
                    }
                }
            }
        }

        const message = { step: this.#step, levels, told, asks: [...this.#asks], crowded: [...this.#crowded], totals: { ...feed.totals }, held: { ...feed.held }, oversize: feed.oversize };

        this.#asks.clear();
        this.#crowded.clear();
        this.#back?.(message);
    }
}
