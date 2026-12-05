// The action wheel: press and hold on the player or an enemy, and a see-through wheel of eight
// slices opens round them, like a compass: N, NE, E, SE, S, SW, W and NW. Keep holding and flick
// towards a slice: its action is tried the moment the finger crosses into it. Letting go in the
// middle does nothing.
//
// Each wheel has two sides: flicking S turns it to its other side (wheel two, and back to wheel
// one), opened again under the finger to flick from there. The player sets what's on each side's
// other seven slices themselves (Game options, Action Wheel and Bar, Action wheels:
// app/wheelsetup.js): for their own wheel ("self": opened on themselves, or held on anyone else
// who isn't an enemy), their healing, things from their pack to use, and emotes (a wave, a bow:
// core/emotes.js); for an enemy's, Attack (walking up to them, into reach of what's in hand, and
// fighting them: as a tap on them once did), their attack spells, hexes and blows (and healing:
// it can be cast on anyone); for their followers' ("unit": held on one they've hired, called or
// raised, or on their icon), what to tell them (core/followers.js UNIT_ORDERS: their own ability
// among them), the healing and wards to cast on them, and the draughts, meals and cures to give
// them. What's in each slice is an action (ACTIONS), or a thing to use ("item:potion").
//
// While a slice's action is cooling down, the slice is greyed out over as much of it as the
// cooldown has left, sweeping back as it passes. A thing to use shows how many there are.
//
// The Action Bar (app/quickbar.js) is kept with the wheels: six slots (four shown, or all six:
// Game options), each holding what a wheel's slice can (QUICK), rising from the bottom of the
// screen in a fight; a school's spell in one flicked up or down to the next of its school or the
// last (flicked). It has two bars, swapped between (its Swap Bar button, or the ` key): Action
// Bar 1 (`quick`) and Action Bar 2 (`quickTwo`: QUICK_TWO, empty till the player fills it), each
// six slots of their own.
//
// The wheel is SVG over the game; the game (game.js) follows the finger and says what to do.

import { EMOTES } from "../core/emotes.js";
import { givable, UNIT_ABILITIES } from "../core/followers.js";
import { ITEMS } from "../core/progress.js";
import { knowsABuff, knowsACure } from "../core/smartcast.js";
import { RENAMED, SCHOOLS, SPELLS } from "../core/spells.js";
import { t, tr } from "../core/words.js";
import { ICONS, ITEM_ICONS, useDefs } from "./icons.js";

/** The directions, clockwise from the top, and where each slice's middle points (radians). */
export const DIRECTIONS = Object.freeze(["n", "ne", "e", "se", "s", "sw", "w", "nw"]);

const ANGLES = { n: -Math.PI / 2, ne: -Math.PI / 4, e: 0, se: Math.PI / 4, s: Math.PI / 2, sw: (3 * Math.PI) / 4, w: Math.PI, nw: (-3 * Math.PI) / 4 };

/** The slice that turns a wheel to its other side. */
export const FLIP = "s";

/** The slices an action can be put in: all but the one that turns the wheel. */
export const PLACES = Object.freeze(DIRECTIONS.filter((direction) => direction !== FLIP));

/** How many sides each wheel has. */
export const SIDES = 2;

// Whose wheel a spell goes on, by who it's cast on (core/spells.js `target`): an enemy's; "any"
// (either wheel, and a friend's: healing, cures, cast on anyone); "friend" (the player's own, and
// a friend's: wards); or only the player's own (on themselves, or somewhere, or something, it
// finds for itself: a fallen enemy to raise, a place to walk to)
const ON = Object.freeze({ enemy: "enemy", any: "any", friend: "friend" });

// The emotes whose English names another thing too (core/emotes.js, by their ids), worded here
// as emotes: a bow of the head is no bow to shoot with, nor a wave of the hand a wave of foes.
// (The rest are said by their own labels.)
const EMOTE_WORDS = Object.freeze({ wave: t`Wave##the emote, waving a hand`, bow: t`Bow##the emote, bowing` });

// Words set in a drawing's markup
const escaped = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * What each action does: a spell (core/spells.js: each once they know it), an ability
 * (core/progress.js ABILITIES: learnt as the skills grow), an order (core/host.js command), an
 * emote ("emote:" and its name: core/emotes.js, shown to everyone they play with), or what one of
 * their own's told (`unit`: "unit:" and the order, core/followers.js UNIT_ORDERS; "stance" holding
 * fire, or fighting at will again if they are; "ability" their own ability); its label (and the
 * longer one it's listed by to choose, `listed`); and whose wheel it goes on (`on`: the player's
 * own ("self"), an enemy's, "any": any of them, as healing, which can be cast on anyone,
 * "friend": the player's own, cast on them or on a friend held on, and their followers', or
 * "unit": their followers'). Two choose what to cast as things are (`smart`: core/smartcast.js):
 * Cure, the cure for whatever's on someone, and Buff all, each buff that's off or running out;
 * each theirs once they know a spell it casts (`knows`).
 */
export const ACTIONS = Object.freeze({
    ...Object.fromEntries(Object.entries(SPELLS).map(([id, { label, target }]) => [id, { label, spell: id, learnt: id, on: ON[target] ?? "self" }])),
    cure: { label: t`Cure`, smart: "cure", knows: knowsACure, on: "friend" },
    buffAll: { label: t`Buff all`, smart: "buffAll", knows: knowsABuff, on: "self" },
    powerStrike: { label: t`Power strike`, ability: "powerStrike", learnt: "powerStrike", on: "enemy" },
    aimedShot: { label: t`Aimed shot`, ability: "aimedShot", learnt: "aimedShot", on: "enemy" },
    shieldBash: { label: t`Shield bash`, ability: "shieldBash", learnt: "shieldBash", on: "enemy" },
    taunt: { label: t`Taunt`, ability: "taunt", learnt: "taunt", on: "enemy" },
    warCry: { label: t`War cry`, ability: "warCry", learnt: "warCry", on: "self" },
    slipAway: { label: t`Slip away`, ability: "slipAway", learnt: "slipAway", on: "self" },
    attack: { label: t`Attack`, order: "engage", on: "enemy" },
    fight: { label: t`Fight`, order: "engage", on: "provoke" },
    camp: { label: t`Make camp`, order: "camp", on: "self" },
    // (What one of the player's own is told, on the wheel held on them: core/host.js #orderUnit)
    "unit:assist": { label: t`My target`, listed: t`Attack my target`, unit: "assist", on: "unit" },
    "unit:follow": { label: t`Follow me`, unit: "follow", on: "unit" },
    "unit:wait": { label: t`Wait here`, unit: "wait", on: "unit" },
    "unit:guard": { label: t`Guard me`, unit: "guard", on: "unit" },
    "unit:fallback": { label: t`Fall back`, unit: "fallback", on: "unit" },
    "unit:stance": { label: t`Hold fire`, listed: t`Hold fire / At will`, unit: "stance", on: "unit" },
    "unit:cover": { label: t`Cover me`, unit: "cover", on: "unit" },
    "unit:ability": { label: t`Their ability`, listed: t`Their own ability`, unit: "ability", on: "unit" },
    "unit:dismiss": { label: t`Dismiss`, unit: "dismiss", on: "unit" },
    ...Object.fromEntries(Object.entries(EMOTES).map(([name, { label }]) => [`emote:${name}`, { label: EMOTE_WORDS[name] ?? tr(label), emote: name, on: "self" }])),
});

// Whether an action goes on a wheel: a thing that heals or cures (`give`), on the followers' too
const goesOn = (action, wheel) => action?.on === wheel || (action?.on === "any" && SETTABLE.includes(wheel)) || (action?.on === "friend" && (wheel === "self" || wheel === "unit")) || (wheel === "unit" && Boolean(action?.give));

/** Whether a spell can be cast on a friend (held on them: their wheel is the player's own). */
export const forFriends = (spell) => ["any", "friend"].includes(SPELLS[spell]?.target);

/** The things to use a wheel shows by a shorter name than their own (core/progress.js ITEMS). */
const SHORT = { potion: t`Draught`, meal: t`Meal`, ale: t`Ale`, scrollOfSafety: t`Safety`, goblinBomb: t`Bomb`, meatBait: t`Meat`, feedBag: t`Feed`, mountWhistle: t`Whistle` };

/**
 * What's in a slice (an ACTIONS key, or "item:" and a thing to use): { label, spell, ability,
 * order, item, on, give (a thing to use that can be given to one of the player's own:
 * core/followers.js givable) }, or null for nothing that can be.
 */
export function actionOf(key) {
    // (Spells known by other names before: a wheel kept from then)
    key = RENAMED[key] ?? key;

    if (ACTIONS[key]) {
        return ACTIONS[key];
    }

    const item = typeof key === "string" && key.startsWith("item:") ? key.slice(5) : null;
    const def = item && ITEMS[item];

    if (!def?.use || def.tome) {
        return null;
    }

    // (A spell's scroll: on whichever wheel its spell goes on, by the spell's name; a bomb, or bait
    // for the wild's beasts (core/wary.js), on an enemy's: thrown at them)
    const cast = def.use.cast && SPELLS[def.use.cast];

    return cast ? { label: cast.label, item, on: ON[cast.target] ?? "self" } : { label: SHORT[item] ?? def.label, item, on: def.use.bomb || def.use.bait ? "enemy" : "self", ...(givable(def.use) ? { give: true } : {}) };
}

/** A slice's icon (SVG), for what's in it. */
export const iconOf = (key) => ICONS[RENAMED[key] ?? key] ?? ITEM_ICONS[actionOf(key)?.item] ?? ICONS[SPELLS[key]?.like] ?? ICONS[SPELLS[key]?.school === "healing" ? "heal" : `school-${SPELLS[key]?.school}`] ?? "";

// Each of their own's ability's icon (core/followers.js UNIT_ABILITIES), but a mage's greater
// spell's (its spell's own)
const ABILITY_ICONS = Object.freeze({ shieldBash: "shieldBash", aimedShot: "aimedShot", backstab: "powerStrike", healYou: "heal", savage: "powerStrike", graveGrip: "hold" });

/**
 * The icon of one of the player's own's ability (core/host.js unitAbility: { id, school }): a
 * mage's greater spell's, its school's spell's own.
 */
export function abilityIcon({ id, school = null }) {
    const spell = school && UNIT_ABILITIES[id]?.spell !== undefined ? SCHOOLS[school]?.tiers[UNIT_ABILITIES[id].spell] : null;

    return spell ? iconOf(spell) : (ICONS[ABILITY_ICONS[id]] ?? ICONS["unit:ability"]);
}

// How what's in a slice looks: its label and icon (and the thing to use it is, if it is one)
function lookOf(key) {
    const action = actionOf(key);

    return action && { label: action.label, icon: iconOf(key), item: action.item };
}

/**
 * What's on each wheel until the player changes it: each side's slices (a direction and what's
 * in it). Vigor at the top of their own, and Make camp at the top of its other side, with a wave,
 * a bow, a nod and a cheer round it; Attack at the top of an enemy's, the four elements' first
 * spells and Stun round it; their followers', Attack my target at the top, with their own
 * ability, Follow me, Wait here, Guard me, Fall back and Dismiss round it, and on its other side
 * Vigor at the top, with Hold fire, Cover me and a healing draught; everything else empty. (A soldier's of
 * a people not friendly to theirs has one side: Fight, to pick a fight with them.)
 */
export const WHEELS = Object.freeze({
    self: Object.freeze([Object.freeze({ n: "vigor" }), Object.freeze({ n: "camp", nw: "emote:wave", ne: "emote:bow", w: "emote:nod", e: "emote:cheer" })]),
    enemy: Object.freeze([Object.freeze({ n: "attack", ne: "hurt", nw: "rumble", e: "blister", w: "stun", se: "burn" }), Object.freeze({})]),
    unit: Object.freeze([Object.freeze({ n: "unit:assist", ne: "unit:ability", e: "unit:follow", w: "unit:wait", nw: "unit:guard", se: "unit:fallback", sw: "unit:dismiss" }), Object.freeze({ n: "vigor", ne: "unit:cover", e: "unit:stance", w: "item:potion" })]),
    provoke: Object.freeze([Object.freeze({ n: "fight" })]),
});

/** The wheels a player sets themselves: their own, an enemy's, their followers'. */
export const SETTABLE = Object.freeze(["self", "enemy", "unit"]);

/**
 * Which wheels kept these are (`version`): kept before 2, Attack wasn't on an enemy's; read, it's
 * put at the top of its first side (once: taken off after, it stays off), whatever was there moved
 * to the first empty slice. Kept before 3, Cover me wasn't on their followers'; read, it's put at
 * NE on its other side, or the first empty slice (once, as Attack).
 */
export const WHEELS_VERSION = 3;

// Attack put at the top of an enemy's wheel (`sides`), unless it's on it already
function withAttack(sides) {
    if (sides.some((slots) => Object.values(slots).includes("attack"))) {
        return;
    }

    const there = sides[0].n;

    sides[0].n = "attack";

    // (What was there moved to the first empty slice; every one full, it's left off)
    for (const slots of there ? sides : []) {
        const place = PLACES.find((each) => !slots[each]);

        if (place) {
            slots[place] = there;

            return;
        }
    }
}

// Cover me put on their followers' wheel (`sides`), unless it's on it already: at NE on its other
// side, or the first empty slice of that side, then of the first; every one full, it's left off
function withCover(sides) {
    if (sides.some((slots) => Object.values(slots).includes("unit:cover"))) {
        return;
    }

    for (const slots of [sides[1], sides[0]]) {
        const place = ["ne", ...PLACES].find((each) => !slots[each]);

        if (place) {
            slots[place] = "unit:cover";

            return;
        }
    }
}

/**
 * The Action Bar until the player changes it, left to right: Vigor and Stun (known from the
 * start), Burn (once its tome's read) and a healing draught (once they carry one); and two empty,
 * shown with six across (Game options: QUICK_SHOWN).
 */
export const QUICK = Object.freeze(["vigor", "stun", "burn", "item:potion", null, null]);

/** Action Bar 2 until the player puts something on it: six empty slots. */
export const QUICK_TWO = Object.freeze([null, null, null, null, null, null]);

/** How many of the Action Bar's actions are shown, on either bar: four, with their names, or six across. */
export const QUICK_SHOWN = Object.freeze({ four: 4, six: 6 });

/**
 * What an Action Bar action that's a school's spell (core/spells.js SCHOOLS: Healing, Fire, Earth, Air,
 * Water) becomes flicked `way`: "up", the next of its school's tiers the player knows (`known`:
 * spell ids); "down", the one before (Mend Wounds up to Detraumatize, down to Vigor). Null if it's
 * no school's spell, or the player knows none further that way.
 */
export function flicked(key, way, known = []) {
    const spell = actionOf(key)?.spell;
    const school = SCHOOLS[SPELLS[spell]?.school];

    if (!school) {
        return null;
    }

    const family = school.tiers.filter((id) => id === spell || known.includes(id));

    return family[family.indexOf(spell) + (way === "up" ? 1 : -1)] ?? null;
}

// Whether an action can be on the Action Bar: anything a wheel's slice can hold but a fight picked
// (or what one of the player's own's told)
const quickable = (action) => Boolean(action) && action.on !== "provoke" && action.on !== "unit";

/**
 * Whether an Action Bar action (an ACTIONS key, or "item:" and a thing to use) is used on the enemy the
 * player's set to fight (an attack, a hex, a blow), not on themselves (healing, a ward, a draught).
 */
export const offensive = (key) => actionOf(key)?.on === "enemy";

/**
 * The player's wheels as kept (or nothing kept: the WHEELS they start with), made safe: each of
 * their own, an enemy's and their followers' (kept from before there was one: as it starts), two
 * sides, each slice holding something that goes on that wheel; their
 * Action Bars (`quick`, Action Bar 1: QUICK's six slots, each something that can be one, or null;
 * `quickTwo`, Action Bar 2: QUICK_TWO's, the same); which wheels
 * they are (`version`: WHEELS_VERSION, kept from before brought up to it); and the things put on a
 * wheel of themselves the first time they were carried (`placed`: ITEMS ids, bait for the wild's
 * beasts, core/wary.js; app/game.js #placeBait), never again.
 */
export function readWheels(kept) {
    const wheels = {};

    for (const wheel of SETTABLE) {
        const sides = Array.isArray(kept?.[wheel]) ? kept[wheel] : WHEELS[wheel];

        wheels[wheel] = Array.from({ length: SIDES }, (_, side) => {
            const slots = sides[side] && typeof sides[side] === "object" ? sides[side] : {};

            return Object.fromEntries(PLACES.filter((place) => goesOn(actionOf(slots[place]), wheel)).map((place) => [place, RENAMED[slots[place]] ?? slots[place]]));
        });
    }

    wheels.quick = readBar(kept?.quick, QUICK);
    wheels.quickTwo = readBar(kept?.quickTwo, QUICK_TWO);

    if (kept && !(kept.version >= 2)) {
        withAttack(wheels.enemy);
    }

    if (kept && !(kept.version >= 3)) {
        withCover(wheels.unit);
    }

    wheels.version = WHEELS_VERSION;
    wheels.placed = Array.isArray(kept?.placed) ? kept.placed.filter((id) => typeof id === "string") : [];

    return wheels;
}

// One of the Action Bar's bars as kept (or nothing kept, or kept wrongly: `start`, as it starts),
// made safe: six slots, each something that can be on it, or null
function readBar(kept, start) {
    const bar = Array.isArray(kept) ? kept : start;

    return start.map((_, slot) => (quickable(actionOf(bar[slot])) ? (RENAMED[bar[slot]] ?? bar[slot]) : null));
}

/**
 * What can be put on a wheel ("self", "enemy" or "unit"), or be on the Action Bar ("quick": their
 * own's or an enemy's), for a player who's `learnt` some spells and abilities (core/progress.js
 * Progress known, abilities) and `carries` some things (item ids): the spells they know that go
 * on it, the blows they've learnt, what to tell their followers, and each thing to use they carry
 * that goes on it (a spell's scroll on whichever its spell would; a draught, a meal or a cure on
 * their own and their followers'; anything else on their own).
 */
export function assignable(wheel, { learnt = [], carries = [] } = {}) {
    // (The Action Bar: anything that can go on their own wheel or an enemy's)
    if (wheel === "quick") {
        return [...new Set([...assignable("self", { learnt, carries }), ...assignable("enemy", { learnt, carries })])];
    }

    const actions = Object.entries(ACTIONS)
        .filter(([, action]) => goesOn(action, wheel) && (!action.learnt || learnt.includes(action.learnt)) && (!action.knows || action.knows(learnt)))
        .map(([key]) => key);
    const items = [...new Set(carries)].map((id) => `item:${id}`).filter((key) => goesOn(actionOf(key), wheel));

    return [...actions, ...items];
}

/**
 * The kinds of action the pickers list what can go in a slot by (app/choices.js), each with its
 * name: worked out from what each does (rolesOf), never set by hand. A filter, never a lock: any
 * kind can go in any slot it could before.
 */
export const ROLES = Object.freeze([
    ["enemy", t`On an enemy`],
    ["heals", t`Heals`],
    ["buffs", t`Buffs`],
    ["cures", t`Cures`],
    ["summons", t`Summons`],
    ["travel", t`Travel`],
    ["abilities", t`Abilities`],
    ["orders", t`Orders`],
    ["emotes", t`Emotes`],
    ["items", t`Items`],
]);

// The spell a thing to use casts (a scroll's), or an action's own
function spellOf(action) {
    const id = action?.spell ?? ITEMS[action?.item]?.use?.cast;

    return SPELLS[id] ? { id, ...SPELLS[id] } : null;
}

// The spells that take the caster somewhere, or call something to them, cast on themselves:
// nothing else in core/spells.js says so (core/host.js casts them)
const TRAVELS = Object.freeze(["teleport", "wordOfRecall", "wizardsWalk"]);
const CALLS = Object.freeze(["attraction"]);

/** What kinds of action one is (ROLES ids, in their order; an ACTIONS key, or "item:" and a thing to use). */
export function rolesOf(key) {
    const action = actionOf(key);

    if (!action) {
        return [];
    }

    const spell = spellOf(action);
    const use = action.item ? ITEMS[action.item]?.use : null;
    const roles = new Set([
        ...(action.on === "enemy" || spell?.target === "enemy" ? ["enemy"] : []),
        ...(spell?.heal || spell?.full ? ["heals"] : []),
        ...(action.smart === "buffAll" || (spell?.lasts && ["self", "friend"].includes(spell.target)) ? ["buffs"] : []),
        ...(action.smart === "cure" || spell?.cures || use?.cure ? ["cures"] : []),
        ...(["corpse", "summon"].includes(spell?.target) || CALLS.includes(spell?.id) ? ["summons"] : []),
        ...(TRAVELS.includes(spell?.id) ? ["travel"] : []),
        ...(action.ability ? ["abilities"] : []),
        ...(action.order || action.unit ? ["orders"] : []),
        ...(action.emote ? ["emotes"] : []),
        ...(action.item ? ["items"] : []),
    ]);

    return ROLES.map(([id]) => id).filter((id) => roles.has(id));
}

// Whom each kind of spell's cast on, as a picker says (core/spells.js target)
const WHOM = Object.freeze({ enemy: t`On an enemy`, any: t`Anyone`, friend: t`You or a friend`, self: t`On yourself`, corpse: t`On a body`, summon: t`Called to your side`, place: t`To a place` });

/** Whom an action's used on (or what it is), as a picker says under its name. */
export function whomFor(key) {
    const action = actionOf(key);
    const spell = spellOf(action);

    if (!action) {
        return "";
    }

    if (action.smart === "cure") {
        return t`You or a friend`;
    }

    if (action.emote) {
        return t`An emote`;
    }

    if (action.unit) {
        return t`Your followers`;
    }

    if (action.order === "camp") {
        return t`Where you are`;
    }

    return TRAVELS.includes(spell?.id) ? WHOM.place : spell ? WHOM[spell.target] : action.on === "enemy" ? t`On an enemy` : t`On yourself`;
}

/**
 * The entries a picker lists for what can go in a slot (`keys`, as assignable gives them): a
 * school's spells (core/spells.js SCHOOLS) as one, its highest tier there, the rest under it
 * (`tiers`, highest first: the school opened, or flicked through on the Action Bar); anything
 * else as itself. [{ key, tiers }]
 */
export function pickerEntries(keys = []) {
    const entries = [];
    const schools = new Map();

    for (const key of keys) {
        const spell = actionOf(key)?.item ? null : actionOf(key)?.spell;
        const school = SCHOOLS[SPELLS[spell]?.school] ? SPELLS[spell].school : null;

        if (!school) {
            entries.push({ key, tiers: [] });
            continue;
        }

        if (!schools.has(school)) {
            const entry = { key, tiers: [] };

            schools.set(school, entry);
            entries.push(entry);
        }

        schools.get(school).tiers.push(key);
    }

    for (const [school, entry] of schools) {
        const order = SCHOOLS[school].tiers;
        const tiers = entry.tiers.sort((a, b) => order.indexOf(actionOf(b).spell) - order.indexOf(actionOf(a).spell));

        Object.assign(entry, { key: tiers[0], tiers: tiers.slice(1) });
    }

    return entries;
}

// Sizes (pixels): the wheel's outer and inner radii, the gap between slices (radians), where
// the icons sit and how big they are
const OUTER = 128;
const INNER = 36;
const GAP = 0.04;
const ICON_AT = 84;
const ICON_SCALE = 0.74;
// (The puck in the hub of a wheel slid away from the finger: its radius)
const PUCK = 7;

/**
 * Which slice a finger `dx`, `dy` pixels from where the wheel opened is in (a DIRECTIONS
 * direction), or null while it's still within `dead` pixels of the middle.
 */
export function directionOf(dx, dy, dead = INNER) {
    if (Math.hypot(dx, dy) < dead) {
        return null;
    }

    const angle = Math.atan2(dy, dx);

    return DIRECTIONS.reduce((best, direction) => (Math.abs(wrap(angle - ANGLES[direction])) < Math.abs(wrap(angle - ANGLES[best])) ? direction : best));
}

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

// Near the screen's edge (wheelPlace, flickReach): how far a wheel's kept off it (and off the
// notch and the home bar), how far a finger's kept off its slices once it's slid on (the finger,
// and the icon it's on, clear of them), and the least a flick toward the edge is cut to
const EDGE = 6;
const FINGER = 24;
const LEAST_FLICK = 12;

/**
 * Where a wheel opened at `x`, `y` (client pixels) is drawn, on a screen `width` by `height`
 * pixels with `insets` ({ top, right, bottom, left }: the notch's and the home bar's): right
 * there, if it's wholly on the screen there (`moved` false); otherwise slid onto it, and, if that
 * left the finger on its slices (not its hub), on further the way it slid, clear of the finger.
 * The way it's flicked is measured from the finger all the same (ActionWheel.point): a finger
 * on one of the party's icons at the left of the screen, its middle 34 pixels in, flicks left
 * for W as it would anywhere, the whole wheel to the right of it. { x, y, moved }
 */
export function wheelPlace(x, y, { width, height, insets = {} }) {
    const half = OUTER + 4;
    const { top = 0, right = 0, bottom = 0, left = 0 } = insets;
    // (Kept within from and to, or, on a screen too small for it, in their middle)
    const fit = (value, from, to) => (to - from >= 2 * (half + EDGE) ? Math.min(to - half - EDGE, Math.max(from + half + EDGE, value)) : (from + to) / 2);
    const fitted = (px, py) => [fit(px, left, width - right), fit(py, top, height - bottom)];
    let [cx, cy] = fitted(x, y);

    if (cx === x && cy === y) {
        return { x, y, moved: false };
    }

    const clear = OUTER + FINGER;
    const onSlices = (px, py) => Math.hypot(px - x, py - y) > INNER && Math.hypot(px - x, py - y) < clear;

    if (onSlices(cx, cy)) {
        const d = Math.hypot(cx - x, cy - y);
        const [px, py] = fitted(x + ((cx - x) / d) * clear, y + ((cy - y) / d) * clear);

        // (On a screen too small to clear it, as far on as it went)
        if (!onSlices(px, py)) {
            [cx, cy] = [px, py];
        }
    }

    return { x: cx, y: cy, moved: true };
}

/**
 * How far a finger at `x`, `y` (client pixels; where it went down) must go `dx`, `dy`'s way to
 * flick into a slice, on a screen `width` by `height` pixels: `flick`, or, where the screen's edge
 * is nearer than that that way (with EDGE to spare), as far as there's room for (no less than
 * LEAST_FLICK), so a slice toward the edge can be flicked into from by it, the finger or the
 * mouse stopped there.
 */
export function flickReach(x, y, dx, dy, { width, height, flick }) {
    const length = Math.hypot(dx, dy);

    if (length === 0) {
        return flick;
    }

    const [ux, uy] = [dx / length, dy / length];
    const across = ux < 0 ? x / -ux : ux > 0 ? (width - x) / ux : Infinity;
    const down = uy < 0 ? y / -uy : uy > 0 ? (height - y) / uy : Infinity;

    return Math.max(LEAST_FLICK, Math.min(flick, Math.min(across, down) - EDGE));
}

// The notch's and the home bar's insets (pixels), as the browser has them now
function screenInsets() {
    const probe = document.createElement("div");

    probe.style.cssText = "position: fixed; visibility: hidden; pointer-events: none; padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)";
    document.body.append(probe);

    const style = getComputedStyle(probe);
    const insets = { top: parseFloat(style.paddingTop) || 0, right: parseFloat(style.paddingRight) || 0, bottom: parseFloat(style.paddingBottom) || 0, left: parseFloat(style.paddingLeft) || 0 };

    probe.remove();

    return insets;
}

/** An SVG path for a ring's sector: from radius r0 to r1, angle a0 to a1 (radians, clockwise from east). */
export function sectorPath(r0, r1, a0, a1) {
    const point = (r, a) => `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
    const large = a1 - a0 > Math.PI ? 1 : 0;

    return `M${point(r1, a0)}A${r1},${r1} 0 ${large} 1 ${point(r1, a1)}L${point(r0, a1)}A${r0},${r0} 0 ${large} 0 ${point(r0, a0)}Z`;
}

// Where a slice starts and ends (radians)
const HALF = Math.PI / DIRECTIONS.length;
const edges = (direction) => [ANGLES[direction] - HALF + GAP / 2, ANGLES[direction] + HALF - GAP / 2];

/**
 * A wheel's slices drawn as SVG (without its <svg>): each slice's face, icon, label and count,
 * and the hub, for `slots` ({ direction: what's in it }) on `side` (0 or 1) of it, turning to
 * its other side at S if `flip`. `counts` says how many there are of each thing to use in it.
 * What's in the slices looks as it does on the action wheels, or as `looks` has it ({ key:
 * { label, icon } }: the pack's wheel for a thing, app/pack.js), with `hub` (an icon) in its
 * middle. (Also drawn by the Action wheels options: app/wheelsetup.js.)
 */
export function drawWheel({ slots, side = 0, flip = false, counts = {}, looks = null, hub = null, outer = OUTER, inner = INNER }) {
    const scale = outer / OUTER;
    const svg = [];

    for (const direction of DIRECTIONS) {
        const flips = flip && direction === FLIP;
        const key = flips ? null : slots[direction];
        const action = key ? (looks?.[key] ?? lookOf(key)) : null;
        const [a0, a1] = edges(direction);
        const at = ((outer + inner) / 2) * (ICON_AT / ((OUTER + INNER) / 2));
        const [ix, iy] = [Math.cos(ANGLES[direction]) * at, Math.sin(ANGLES[direction]) * at];
        const place = (dy) => `x="${ix.toFixed(1)}" y="${(iy + dy * scale).toFixed(1)}"`;

        svg.push(`<g class="slice${action ? "" : flips ? " flip" : " empty"}" data-direction="${direction}"${key ? ` data-action="${key}"` : ""}>`);
        svg.push(`<path class="face" d="${sectorPath(inner, outer, a0, a1)}"/>`);

        if (action || flips) {
            svg.push(`<g class="icon" transform="translate(${ix.toFixed(1)} ${(iy - 6 * scale).toFixed(1)}) scale(${(ICON_SCALE * scale).toFixed(3)})">${flips ? ICONS.flip : action.icon}</g>`);
            svg.push(`<text class="label" ${place(21)}>${escaped(flips ? t`Wheel ${side ? 1 : 2}` : tr(action.label))}</text>`);
        }

        if (action?.item) {
            svg.push(`<text class="count" x="${(ix + 15 * scale).toFixed(1)}" y="${(iy + 7 * scale).toFixed(1)}">${counts[action.item] ?? 0}</text>`);
        }

        if (action) {
            svg.push(`<path class="cooldown" d=""/>`);
        }

        svg.push("</g>");
    }

    svg.push(`<circle class="hub" r="${inner - 4}"/>`);

    if (hub) {
        svg.push(`<g class="hub-icon" transform="scale(${((inner - 8) / 22).toFixed(3)})">${hub}</g>`);
    }

    if (flip) {
        svg.push(`<text class="side" y="5">${side + 1}</text>`);
    }

    return svg.join("");
}

export class ActionWheel {
    /** @param {HTMLElement} root - Where to put it (the HUD, over the game). */
    constructor(root) {
        this.element = document.createElement("div");
        this.element.className = "wheel";
        this.element.hidden = true;
        this.element.setAttribute("aria-hidden", "true");
        root.append(this.element);
        this.slots = null;
        this.target = null;
        this.side = 0;
        this.open = false;
        // (Where its middle's drawn; whether it was slid there, off the finger; and whether its
        // slices are chosen by the pointer over them: show)
        this.centre = null;
        this.moved = false;
        this.clickable = false;
    }

    /**
     * Open it at a point on the screen (client pixels) for a target ("self" or an enemy's id),
     * showing `slots` ({ direction: what's in it }) on `side` of it (0 or 1), turning over at S
     * if `flip`. `counts` says how many of each thing to use there are, and `off` which slices
     * can't be used as things are (a blow for another kind of weapon, a thing all used up).
     * `looks` gives what's in the slices their own labels and icons, and `hub` an icon for its
     * middle (drawWheel). Its middle's right at `x`, `y`, under the finger that opened it, where
     * it's wholly on the screen there; near the screen's edge, slid onto it, clear of the finger
     * (wheelPlace: `moved`), growing out from where the finger is. Its slices are flicked into
     * by the way the finger goes from where it went down all the same, a puck in its hub showing
     * the way (`point`); or, opened by a mouse (`mouse`), the slice under the pointer's chosen
     * (`clickable`: `sliceAt`). `onScreen` (a wheel whose slices are clicked, the pack's), kept
     * wholly on the screen, over the thing, wherever.
     */
    show(x, y, target, slots, { side = 0, flip = false, counts = {}, off = [], looks = null, hub = null, onScreen = false, mouse = false } = {}) {
        const size = 2 * OUTER + 8;
        const half = OUTER + 4;
        const place = onScreen ? { x: Math.min(innerWidth - half - 4, Math.max(half + 4, x)), y: Math.min(innerHeight - half - 4, Math.max(half + 4, y)), moved: false } : wheelPlace(x, y, { width: innerWidth, height: innerHeight, insets: screenInsets() });
        // (Flicked from a finger the wheel's slid away from: a puck in its hub for where it's going)
        const puck = place.moved && !mouse ? `<circle class="puck" r="${PUCK}" cx="0" cy="0"/>` : "";

        useDefs();
        this.element.innerHTML = `<svg viewBox="${-half} ${-half} ${size} ${size}" width="${size}" height="${size}">${drawWheel({ slots, side, flip, counts, looks, hub })}${puck}</svg>`;

        for (const slice of this.element.querySelectorAll(".slice")) {
            slice.classList.toggle("off", off.includes(slice.dataset.direction));
        }

        this.element.style.left = `${place.x}px`;
        this.element.style.top = `${place.y}px`;
        // (Slid onto the screen, it grows out from the finger)
        this.element.style.transformOrigin = place.moved ? `${x - place.x + half}px ${y - place.y + half}px` : "";
        this.element.classList.toggle("slid", place.moved);
        this.centre = { x: place.x, y: place.y };
        this.moved = place.moved;
        this.clickable = place.moved && mouse;
        this.element.hidden = false;
        this.element.classList.remove("shown");
        void this.element.offsetWidth;
        this.element.classList.add("shown");
        this.element.dataset.side = String(side + 1);
        this.slots = slots;
        this.target = target;
        this.side = side;
        this.flip = flip;
        this.off = off;
        this.open = true;
    }

    /** What's in a direction's slice (an ACTIONS key or a thing to use), or null for an empty one. */
    actionAt(direction) {
        return this.flip && direction === FLIP ? null : (this.slots?.[direction] ?? null);
    }

    /** Whether a direction's slice can't be used as things are (shown greyed). */
    offAt(direction) {
        return Boolean(this.off?.includes(direction));
    }

    /** Whether a direction's slice turns the wheel over. */
    flipsAt(direction) {
        return Boolean(this.flip) && direction === FLIP;
    }

    /**
     * Grey out slices over the share of each still cooling down (0 to 1: `shares`, by
     * direction), swept from each slice's leading edge.
     */
    setCooldown(shares) {
        if (!this.open) {
            return;
        }

        for (const slice of this.element.querySelectorAll(".slice[data-action]")) {
            const [a0, a1] = edges(slice.dataset.direction);
            const shade = slice.querySelector(".cooldown");
            const left = shares[slice.dataset.direction] ?? 0;

            shade.setAttribute("d", left > 0.001 ? sectorPath(INNER, OUTER, a0, a0 + (a1 - a0) * left) : "");
            slice.classList.toggle("cooling", left > 0.001);
        }
    }

    /** Show a slice chosen (lit), refused (flashed red) or aimed at (the pointer over it), or none (null). */
    mark(direction, how) {
        for (const slice of this.element.querySelectorAll(".slice")) {
            const here = slice.dataset.direction === direction;

            slice.classList.toggle("chosen", here && how === "chosen");
            slice.classList.toggle("refused", here && how === "refused");
            slice.classList.toggle("aimed", here && how === "aimed");
        }
    }

    /**
     * Which slice is at a point on the screen (client pixels), on the wheel as it's drawn (a
     * DIRECTIONS direction), or null: its hub, or off it.
     */
    sliceAt(x, y) {
        const [dx, dy] = [x - (this.centre?.x ?? 0), y - (this.centre?.y ?? 0)];
        const reach = Math.hypot(dx, dy);

        return this.open && reach >= INNER - 2 && reach <= OUTER + 8 ? directionOf(dx, dy, 0) : null;
    }

    /**
     * The puck in the hub of a wheel slid away from the finger, put where the finger's going: it
     * `dx`, `dy` pixels from where it went down, flicking into a slice `dead` pixels from there,
     * so the puck's at the hub's edge as the finger flicks into the slice past it.
     */
    point(dx, dy, dead = INNER) {
        const puck = this.element.querySelector(".puck");
        const length = Math.hypot(dx, dy);

        if (!puck) {
            return;
        }

        const scale = length > 0 ? Math.min(length * (INNER / dead), INNER + PUCK) / length : 0;

        puck.setAttribute("cx", (dx * scale).toFixed(1));
        puck.setAttribute("cy", (dy * scale).toFixed(1));
    }

    /** Close it, after a moment if a slice was just chosen (so it shows). */
    hide({ after = 0 } = {}) {
        this.open = false;
        this.slots = null;
        this.clickable = false;
        clearTimeout(this.closing);
        this.closing = setTimeout(() => {
            if (!this.open) {
                this.element.hidden = true;
            }
        }, after);
    }
}
