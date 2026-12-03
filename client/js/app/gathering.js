// The crowd harness (generated/multiplayer_scaling_plan.md 5-1; docs/GAME.md *A crowd of heroes*):
// scripted heroes of mixed peoples and gear joined round the player in a game played alone, to see
// what a town full of other players costs a device before there's a world with that many in it.
// They're players to the world in every way (core/host.js join: a full character each, drawn as
// another player's is), walking about near the player as told from here; nothing of them is kept.
// Debug only: the debug overlay's Crowd of heroes, and `?crowd=N` beside the quick start
// (`?play`). Its code is read only when one's asked for.
//
// Called a gathering in the code: `Crowd` is the soldiers' and townsfolk's instanced figures
// (world/crowd.js), which these aren't yet (the plan's 5-2).

import { GEAR, rollGear } from "../core/gear.js";
import { startingGear } from "../core/progress.js";
import { createRandom } from "../core/random.js";
import { STARTING_WEAPONS } from "../core/weapons.js";
import { HERO_PEOPLES } from "./hero-basics.js";
import { defaultHero, heroOfPeople, randomHero, suggestName } from "./heroes.js";

/**
 * How many there can be: `most` in all, `touch` on a touch screen (a phone holds some 25 full
 * characters; past them, other players are drawn in their people's crowds, the plan's 5-2: app/
 * game.js #heroRoom). Each one's id starts `prefix`.
 * They're stood within `near` squares of the player and walk to somewhere within `roam` of them,
 * each given somewhere new every `every` ms of the world's time, give or take `spread`, a third of
 * them (`runs`) at a run. Told to cast too (`casting`: the device tests' casting crowd, app/
 * devicetests.js), each casts `casts.spell` on themselves every `casts.every` ms, give or take
 * `casts.spread`: a heal, which they're wounded for and taught as they're told.
 */
export const GATHERING = Object.freeze({
    most: 200,
    touch: 100,
    prefix: "crowd-",
    near: 6,
    roam: 14,
    every: 6000,
    spread: 4000,
    runs: 1 / 3,
    casts: Object.freeze({ spell: "renewal", every: 7000, spread: 3000 }),
});

/** The peoples its heroes can be of: every one a hero can be. */
export const GATHERED_PEOPLES = Object.freeze(HERO_PEOPLES.map(({ id }) => id));

/** What they may have on besides what a new character starts with: a slot's share of them, and its pieces. */
const WORN = Object.freeze([
    ["head", 0.6],
    ["chest", 0.85],
    ["cloak", 0.4],
    ["gloves", 0.5],
    ["belt", 0.5],
    ["legs", 0.5],
    ["boots", 0.5],
].map(([slot, share]) => Object.freeze({ slot, share, pieces: Object.freeze(Object.keys(GEAR).filter((id) => GEAR[id].slot === slot && !GEAR[id].kicks)) })));

/** How fine a piece is: mostly common. */
const FINENESS = Object.freeze(["common", "common", "common", "fine", "fine", "masterwork", "rare"]);

/**
 * The heroes of a gathering, `count` of them from the `from`th on: [{ id, hero, progress }] as
 * core/host.js join takes them, each made from `seed` and its own number with the game's seeded
 * numbers, so the same in every browser, every time. Of `peoples` in turn (every people a hero
 * can be, unless said), each with one of the weapons a character can start with, what such a
 * character starts with on, and a helm, armour, a cloak and the rest over it, some of it fine.
 */
export function gatheredHeroes(count, seed = 1, { from = 0, peoples = GATHERED_PEOPLES } = {}) {
    const heroes = [];
    const among = peoples.length ? peoples : ["human"];

    for (let k = from; k < from + count; k++) {
        const numbers = createRandom(((seed >>> 0) ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0);
        const random = numbers.next;
        const pick = (list) => list[Math.floor(random() * list.length)];
        const people = among[k % among.length];
        const weapon = pick(STARTING_WEAPONS);
        const hero = heroOfPeople(randomHero(defaultHero(), random), people, random);
        const gear = startingGear({ weapon, boots: weapon === "boots" });

        hero.name = suggestName(hero, "", random);
        hero.weapon = weapon;
        hero.boots = weapon === "boots";

        for (const { slot, share, pieces } of WORN) {
            // (Spiked boots, all one of them fights with, stay on)
            if (random() < share && !(slot === "boots" && hero.boots)) {
                gear[slot] = rollGear(pick(pieces), pick(FINENESS), numbers, { people });
            }
        }

        heroes.push({ id: `${GATHERING.prefix}${k + 1}`, hero, progress: { gear } });
    }

    return heroes;
}

/**
 * A gathering in a world played alone (`host`: core/host.js): its heroes joined to it (add),
 * walked about (step) and sent away again (dismiss).
 */
export class Gathering {
    constructor(host, { seed = 1 } = {}) {
        this.host = host;
        this.seed = seed >>> 0;
        /** Each hero's id, and when it's next to be given somewhere to walk (the world's time). */
        this.due = new Map();
        /** How many have ever been joined: the next one's number. */
        this.made = 0;
        this.random = createRandom((this.seed ^ 0x5bd1e995) >>> 0).next;
        /** Whether they cast as they walk about (GATHERING.casts), and when each next does (the world's time). */
        this.casting = false;
        this.castDue = new Map();
    }

    /** How many are in the world. */
    get size() {
        return this.due.size;
    }

    /** Is a player (by id) one of a gathering's? */
    has(id) {
        return typeof id === "string" && id.startsWith(GATHERING.prefix);
    }

    /**
     * `count` more joined, stood about `square` on `map` (the nearest free squares to places
     * within GATHERING.near of it), of `peoples`. Returns how many came.
     */
    add(count, { square, map = "town", peoples = GATHERED_PEOPLES } = {}) {
        const heroes = gatheredHeroes(count, this.seed, { from: this.made, peoples });
        const { near, spread } = GATHERING;
        const now = this.host.battle.time;

        this.made += count;

        for (const { id, hero, progress } of heroes) {
            const about = [square[0] + Math.round((this.random() * 2 - 1) * near), square[1] + Math.round((this.random() * 2 - 1) * near)];

            try {
                this.host.join({ id, hero, progress, square: about, map });
                this.due.set(id, now + this.random() * spread);
            } catch {
                // (Nowhere to stand near there: one fewer)
            }
        }

        return heroes.filter(({ id }) => this.due.has(id)).length;
    }

    /**
     * Those due somewhere new to walk (the world's time now) told to go there: a square within
     * GATHERING.roam of `square`, the player's, some at a run. One the world won't have walk
     * there (a wall, water) stands till asked again; one fallen, or on another map than `map`,
     * is left be. Returns how many were told.
     */
    step({ square, map = "town" }) {
        const { roam, every, spread, runs } = GATHERING;
        const now = this.host.battle.time;
        let told = 0;

        for (const [id, due] of this.due) {
            if (due > now) {
                continue;
            }

            const actor = this.host.battle.actor(id);

            this.due.set(id, now + every + (this.random() * 2 - 1) * spread);

            if (!actor || actor.dead || actor.map !== map) {
                continue;
            }

            const to = [square[0] + Math.round((this.random() * 2 - 1) * roam), square[1] + Math.round((this.random() * 2 - 1) * roam)];

            if (this.host.command(id, { type: "move", to, run: this.random() < runs }).ok) {
                told += 1;
            }
        }

        if (this.casting) {
            this.cast({ map });
        }

        return told;
    }

    /**
     * Those due a spell (the world's time now) told to cast it, on themselves: GATHERING.casts'
     * heal, which each is taught and wounded for first (a harness's liberty: nothing of them is
     * kept). One the world won't have cast it (still cooling, stunned) tries again when next due.
     * Returns how many cast.
     */
    cast({ map = "town" } = {}) {
        const { spell, every, spread } = GATHERING.casts;
        const now = this.host.battle.time;
        let cast = 0;

        for (const id of this.due.keys()) {
            if ((this.castDue.get(id) ?? this.castDue.set(id, now + this.random() * every).get(id)) > now) {
                continue;
            }

            const actor = this.host.battle.actor(id);
            const player = this.host.players.get(id);

            this.castDue.set(id, now + every + (this.random() * 2 - 1) * spread);

            if (!actor || !player || actor.dead || actor.map !== map) {
                continue;
            }

            player.progress.spells = [...new Set([...(player.progress.spells ?? []), spell])];
            actor.hp = Math.max(1, Math.min(actor.hp, Math.floor(actor.maxHp / 2)));

            if (this.host.command(id, { type: "cast", spell, target: id }).ok) {
                cast += 1;
            }
        }

        return cast;
    }

    /** Everyone sent away: out of the world, nothing of them kept. Returns how many went. */
    dismiss() {
        const went = this.due.size;

        for (const id of this.due.keys()) {
            this.host.leave(id);
        }

        this.due.clear();
        this.castDue.clear();

        return went;
    }
}
