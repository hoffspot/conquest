// The wilds director (docs/WILDS.md *The wilds director*): every so far a player crosses the wilds
// (DIRECTOR.every), something's dealt ahead of them from a deck of what the wilds hold, as the
// old tabletop wilderness dice did, so that crossing them is more than one guarded chest after
// another. Each card comes once a deck, the deck shuffled again once it's all been dealt (never
// the one just dealt first again: Left 4 Dead's director dealt its bosses so). The cards:
// - an adventurer's cache, kept by brigands (core/caches.js);
// - a fallen adventurer's remains, to search (FINDS remains): a little gold, now and then a piece
//   of gear, a draught or a treasure map, and sometimes a note in their hand of somewhere near;
// - an old campsite (FINDS campsite): a ring of stones, the ashes long cold. Camped at, it's safe
//   with the wild nearer than anywhere else, and they wake well rested (WELL_RESTED);
// - fresh tracks (FRESH): a short trail of prints, made not long ago, leading from just ahead of
//   them to a pack of the land's beasts or folk out now (or an elite and its kind), to follow and
//   find them first, or to see what made them and steer clear;
// - a stranger met on the way (STRANGERS): a pedlar with odds and ends to sell, a hunter lying
//   hurt who'll tell of a place round about for their healing, or hungry bandits wanting food or
//   gold to let them by;
// - something across the way (OBSTACLES): a fallen tree or a rockslide, to go round, or to clear,
//   a game of chance: something spilled under it, or brigands waiting to jump whoever clears it.
//
// Pure data and arithmetic, no DOM; the world's host deals them (host.js #caches, #putFind).

import { CACHE_GEAR, cacheMake } from "./caches.js";
import { TIERS } from "./creatures.js";
import { hypot } from "./exact.js";
import { rollGear } from "./gear.js";
import { CHEST_GOLD } from "./places.js";
import { ITEMS, rollBoost } from "./progress.js";
import { foundMap } from "./treasure.js";
import { w } from "./words.js";

/**
 * How often a card's dealt: one each `every` metres ([least, most]) a player crosses the wilds; and
 * the cards in a deck (an ambush's: core/ambush.js).
 */
export const DIRECTOR = Object.freeze({ every: [250, 450], cards: Object.freeze(["cache", "remains", "campsite", "tracks", "stranger", "obstacle", "ambush"]) });

/**
 * How much an area holds of what the director deals, by a world's rule (`director: "area"`,
 * core/host.js RULES; the scaling plan's 2-18): the land in cells `cell` metres across, and in a
 * cell and those round it no more of the director's things at once than `things` and the square
 * root, rounded down, of the players there (areaCap). A card that would be one more waits in its
 * deck.
 */
export const AREA = Object.freeze({ cell: 256, things: 2 });

/** The most of the director's things a cell and those round it hold at once, with so many players there (AREA): 3 for one, 4 for four, 5 for nine, 7 for twenty-five. */
export function areaCap(players) {
    return AREA.things + Math.floor(Math.sqrt(Math.max(0, players)));
}

/** Whether two places out in the world ([x, y], metres) are in one cell or in cells side by side or corner to corner (AREA). */
export function sameArea([ax, ay], [bx, by]) {
    const cell = (value) => Math.floor(value / AREA.cell);

    return Math.abs(cell(ax) - cell(bx)) <= 1 && Math.abs(cell(ay) - cell(by)) <= 1;
}

/**
 * Fresh tracks: the pack they lead to, one roaming within `reach` metres ([least, most]) of the
 * player (the nearest ahead of them first), or, none, one of the land's put out `ahead` metres
 * before them ([least, most], within `spread` radians of the way they're going): within the 90 m
 * the wild's roaming packs are kept about a player (host.js WILDS far); the trail from `start`
 * metres ahead of the player to `short` metres short of the pack, in steps of `step` metres,
 * wandering as much as `wander` of a step aside at each; said once a player's within `seen`
 * metres of its prints; let go `lasts` ms after it's made, once its pack's all gone, or once
 * every player's `far` away.
 */
export const FRESH = Object.freeze({ reach: [30, 85], ahead: [60, 85], spread: 0.6, start: 8, short: 10, step: 6, wander: 0.25, seen: 12, lasts: 6 * 60000, far: 140 });

/**
 * What leaves no prints, what flies, floats or swarms (creatures.js ids): no fresh tracks lead to
 * them. (As world/tracks3d.js draws prints, from their looks: test/director.test.js holds the two
 * to each other.)
 */
export const TRACKLESS = Object.freeze(new Set(["bats", "rookFlock", "vultureFlock", "wisp", "pixies", "mare", "locustSwarm", "bloodflies", "dungeonWasp", "ghost", "wraith", "moonMoth"]));

/**
 * A fresh trail from one place to another ([x, y] metres; random.js random): its points, from
 * FRESH `start` metres along the way to `short` short of the end, every `step` metres, wandering
 * a little from the straight way and coming back to it.
 */
export function freshTrail(from, to, random) {
    const far = hypot(to[0] - from[0], to[1] - from[1]);
    const [ux, uy] = [(to[0] - from[0]) / far, (to[1] - from[1]) / far];
    const points = [];
    let aside = 0;

    for (let along = FRESH.start; along <= far - FRESH.short; along += FRESH.step) {
        aside = Math.max(-3, Math.min(3, aside + (random.next() * 2 - 1) * FRESH.step * FRESH.wander));
        points.push([from[0] + ux * along - uy * aside, from[1] + uy * along + ux * aside]);
    }

    return points;
}

/** The cards that are no fight: what's dealt after a hard one (the pacing). */
export const PEACEFUL = Object.freeze(["remains", "campsite"]);

/**
 * The pacing (Left 4 Dead's director: "Algorithm adjusts pacing, not difficulty"):
 * - a hard fight, one a player fell below `hard` of their health in (or fell): once it's over (no
 *   foe after them for `over` ms), a quiet spell of `quiet` ms ([least, most]), the wild about
 *   them only `fewer` of what it would be, no elite, and the next card dealt a peaceful one;
 * - a long calm, `calm` ms and `calmMetres` crossed without a fight: a build-up, the land's
 *   hunters heard ahead of them (`from` metres off, [least, most], within `spread` radians of the
 *   way they're going): beasts calling, folk drumming; `warn` ms later ([least, most]), they come
 *   for them.
 */
export const PACING = Object.freeze({ hard: 0.5, over: 5000, quiet: [60000, 90000], fewer: 0.5, calm: 240000, calmMetres: 400, from: [70, 90], spread: 0.8, warn: [12000, 20000] });

/**
 * A deck (`deck`: the cards still to deal, the next first) with a peaceful card next: the first
 * of its peaceful ones brought to the front; or, none left in it, the deck shuffled again
 * (shuffled: never `last`, the one just dealt, first) and its first peaceful one brought to the
 * front, so none's dealt twice a deck.
 */
export function peacefulNext(deck, random, last = null) {
    const cards = deck.some((card) => PEACEFUL.includes(card)) ? deck : shuffled(random, last);
    const k = cards.findIndex((card) => PEACEFUL.includes(card) && (cards === deck || card !== last));

    return k > 0 ? [cards[k], ...cards.slice(0, k), ...cards.slice(k + 1)] : [...cards];
}

/**
 * A deck shuffled (random.js random): each card once (of `cards`: the director's, or the
 * strangers'), in an order of its own; never `last` (the card just dealt) first, so no card comes
 * twice running.
 */
export function shuffled(random, last = null, cards = DIRECTOR.cards) {
    const deck = [...cards];

    for (let k = deck.length - 1; k > 0; k--) {
        const pick = random.int(0, k);

        [deck[k], deck[pick]] = [deck[pick], deck[k]];
    }

    if (deck.length > 1 && deck[0] === last) {
        deck.push(deck.shift());
    }

    return deck;
}

/**
 * The peaceful finds: how near a player one's said and marked on their maps (`seen`, metres), let
 * go once every player's further than `far` (and none camped at it), and what each is:
 * - remains: what each player near when they're searched (within `reach` metres) has a share of:
 *   `gold` ([least, most], CHEST_GOLD more for each tier past the first), a piece of gear `gear`
 *   of the time (made as a cache's at the tier), a healing draught `potion` of the time, a
 *   treasure map `map` of the time (made as a chest's at the tier), and a note in their hand of a
 *   place round about they hadn't found (`note` of the time, within `noteReach` metres);
 * - campsite: camped at within `near` metres of its ring, no camp's refused for the wild unless
 *   something hostile's within `safe` metres (not host.js REST.clear's 40), the fire lit in the
 *   ring, and those who camp there wake well rested (WELL_RESTED).
 */
export const FINDS = Object.freeze({
    seen: 60,
    far: 220,
    remains: Object.freeze({ reach: 6, gold: [6, 16], gear: 0.35, potion: 0.4, map: 0.2, note: 0.5, noteReach: 1500 }),
    campsite: Object.freeze({ near: 8, safe: 16 }),
});

/** The boon of a night at an old campsite: the breath back half again as fast, a little more healed by every heal, for 20 minutes. */
export const WELL_RESTED = Object.freeze({ id: "rested", label: w`Well rested`, recoveryTimes: 1.5, heal: 0.1, ms: 20 * 60000 });

/**
 * A player's share of a fallen adventurer's remains, out where the land's of a tier (random.js
 * random; `people`: the maker of any people's piece): { gold, items }, FINDS remains'.
 */
export function rollRemains(tier, random, { people = "human", level = 1, falloff = 1 } = {}) {
    const rules = FINDS.remains;
    const at = Math.max(1, Math.min(TIERS, tier));
    const gold = Math.round(random.int(...rules.gold) * (1 + CHEST_GOLD * (at - 1)));
    const items = [];

    if (random.chance(rules.gear)) {
        const id = CACHE_GEAR[Math.floor(random.next() * CACHE_GEAR.length) % CACHE_GEAR.length];
        const made = rollGear(id, cacheMake(at, random, { falloff }), random, { people, level });

        items.push(ITEMS[id].magic ? { ...made, boost: rollBoost(random, level) } : made);
    }

    if (random.chance(rules.potion)) {
        items.push({ id: "potion", quality: "common" });
    }

    if (random.chance(rules.map)) {
        items.push(foundMap(at, random));
    }

    return { gold, items };
}

/**
 * The place a fallen adventurer's note tells of, if any: of `places` ([{ id, at }]: those rumours
 * are told of, core/rumours.js rumouredOf), the nearest to `at` ([x, y] metres) within FINDS
 * remains' noteReach that `known(id, x, y)` says the player hasn't found; or null.
 */
export function noteOf(places, at, known) {
    let best = null;

    for (const place of places) {
        const far = hypot(place.at[0] - at[0], place.at[1] - at[1]);

        if (far <= FINDS.remains.noteReach && !known(place.id, ...place.at) && (!best || far < best.far || (far === best.far && place.id < best.id))) {
            best = { id: place.id, far };
        }
    }

    return best?.id ?? null;
}

/**
 * The strangers met out in the wilds (the "stranger" card), one of `kinds` each time, dealt as
 * the cards are (each once, shuffled again once all have been met), put out ahead of a player
 * where a cache would be (host.js #spotAhead); said once a player's within `seen` metres; let go
 * once every player's `far` away (and none's fighting them):
 * - a pedlar (`pedlar`): resting by the way with their pack, selling odds and ends (progress.js
 *   SHOPS pedlar: draughts, a cure or two, sometimes a common map or a charm, a little dearer
 *   than in town);
 * - a wounded hunter (`hunter`): down to `wounded` of their health, a beast's work. Healed (a
 *   healing draught given them, or a healing spell cast on them), they tell whoever healed them
 *   of a place round about they hadn't found (as a fallen adventurer's note does: noteOf), and go
 *   on their way `thanks` ms later. Turned down, or left unhealed `waits` ms after a player first
 *   came near, they limp off (at `limp` of their pace, `away` metres off from the nearest player);
 * - hungry bandits (`bandits`): `count` ([least, most]) outlaws (caches.js CACHE_BANDS bandits:
 *   a chief and his band), no one's enemy till they're refused. Their chief hails a player who
 *   comes within `hail` metres, wanting food (a hot meal, or `meat` cuts of the wild's meat) or
 *   gold (`gold`, [least, most], CHEST_GOLD more for each tier past the first) to let them by.
 *   Paid, they do; refused, or walked away from (`off` metres from their chief once hailed), they
 *   fight.
 */
export const STRANGERS = Object.freeze({
    kinds: Object.freeze(["pedlar", "hunter", "bandits"]),
    seen: 40,
    far: 180,
    hunter: Object.freeze({ wounded: 0.3, thanks: 8000, waits: 3 * 60000, limp: 0.5, away: 60 }),
    bandits: Object.freeze({ count: [3, 4], hail: 14, off: 30, meat: 2, gold: [12, 20] }),
});

/** The healing draughts a wounded hunter can be given (progress.js ITEMS), the least first: the one given. */
export const HEALING_DRAUGHTS = Object.freeze(["potion", "greaterPotion", "superiorPotion"]);

/** The gold hungry bandits want to let a player by, out where the land's of a tier (random.js random): STRANGERS bandits' `gold`, richer further out. */
export function banditToll(tier, random) {
    const at = Math.max(1, Math.min(TIERS, tier));

    return Math.round(random.int(...STRANGERS.bandits.gold) * (1 + CHEST_GOLD * (at - 1)));
}

/**
 * What of a player's pack (progress.js Progress pack: its stacks, or null) hungry bandits take
 * for food: STRANGERS bandits' `meat` cuts of the wild's meat (the parts that are food), if they
 * have so many; else a hot meal. [{ id, count }] to take, or null for nothing to give them.
 */
export function foodFor(pack) {
    const meat = new Map();

    for (const stack of pack) {
        if (stack && ITEMS[stack.id]?.food) {
            meat.set(stack.id, (meat.get(stack.id) ?? 0) + stack.count);
        }
    }

    const taken = [];
    let left = STRANGERS.bandits.meat;

    for (const [id, count] of [...meat].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
        if (left > 0) {
            taken.push({ id, count: Math.min(left, count) });
            left -= Math.min(left, count);
        }
    }

    if (!left) {
        return taken;
    }

    return pack.some((stack) => stack?.id === "meal") ? [{ id: "meal", count: 1 }] : null;
}

/**
 * Something across the way (the "obstacle" card): a fallen tree or a rockslide, long since down,
 * across the way a player's going, road or not, `ahead` metres ([least, most]) before them: a
 * tree `tree` squares long, one wide, lying across their way; rocks `rocks` squares across it and
 * `deep` along it. Gone round, or cleared: a player held on it within `reach` metres of it does a
 * second's `work` of it a second (more with the tools for it: TOOLS), their stamina `stamina` a
 * second the less (none left, they stop), swinging at it every `swing` ms; those at it together
 * the quicker. Cleared, it's gone for
 * everyone, and it's a game of chance: brigands waiting to jump whoever cleared it, the moment
 * they have (`brigands` of the time: the land's cache band, `count` of them, from `from` metres
 * off), or something spilled under it (`spilled` of the time: `gold` each, [least, most],
 * CHEST_GOLD more for each tier past the first, and `goods` of the time one of `spill`), or
 * nothing. Said once a player's within `seen` metres; let go once every player's `far` off.
 */
export const OBSTACLES = Object.freeze({
    kinds: Object.freeze(["tree", "rocks"]),
    ahead: [45, 70],
    tree: Object.freeze({ long: 7, work: 6 }),
    rocks: Object.freeze({ across: 4, deep: 3, work: 8 }),
    reach: 2.5,
    stamina: 5,
    swing: 1100,
    brigands: 0.3,
    count: [3, 4],
    from: [7, 10],
    spilled: 0.4,
    gold: [8, 20],
    goods: 0.5,
    spill: Object.freeze(["meal", "ale", "potion", "bandage", "glowcapDraught"]),
    seen: 40,
    far: 200,
});

/** How much quicker a player clears with what they hold (core/weapons.js ids): the axe-like weapons and a hammer. */
export const TOOLS = Object.freeze({ axe: 2, cleaver: 1.75, greatsword: 1.5, hammer: 2 });

/**
 * The squares an obstacle of a kind lies over ([x0, y0, x1, y1], whole squares, both ends kept),
 * its middle at `at` ([x, y] metres), across the way of `heading` ([x, y], one long): along the
 * world's axis nearest across it, so that there's no slipping through it corner to corner.
 */
export function obstacleBox(kind, [x, y], [hx, hy]) {
    const [long, deep] = kind === "tree" ? [OBSTACLES.tree.long, 1] : [OBSTACLES.rocks.across, OBSTACLES.rocks.deep];
    // (Going more east or west than north or south: it lies north to south)
    const [w, h] = Math.abs(hx) >= Math.abs(hy) ? [deep, long] : [long, deep];
    const [x0, y0] = [Math.floor(x - w / 2 + 0.5), Math.floor(y - h / 2 + 0.5)];

    return [x0, y0, x0 + w - 1, y0 + h - 1];
}

/** How much of an obstacle a player clears a second, holding a weapon (`weapon`: core/weapons.js id): 1, or TOOLS'. */
export const clearRate = (weapon) => TOOLS[weapon] ?? 1;

/**
 * What clearing an obstacle turns up (random.js random): "brigands" (OBSTACLES `brigands` of the
 * time), "spilled" (`spilled`) or null.
 */
export function clearedTurnsUp(random) {
    const roll = random.next();

    return roll < OBSTACLES.brigands ? "brigands" : roll < OBSTACLES.brigands + OBSTACLES.spilled ? "spilled" : null;
}

/**
 * A player's share of what spilled under an obstacle, out where the land's of a tier (random.js
 * random): { gold, items }, OBSTACLES'.
 */
export function rollSpilled(tier, random) {
    const at = Math.max(1, Math.min(TIERS, tier));
    const gold = Math.round(random.int(...OBSTACLES.gold) * (1 + CHEST_GOLD * (at - 1)));
    const items = random.chance(OBSTACLES.goods) ? [{ id: random.pick(OBSTACLES.spill), quality: "common" }] : [];

    return { gold, items };
}
