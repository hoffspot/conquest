// The townsfolk out about their business (docs/GAME.md *Townsfolk*): in the streets of every
// settlement a player comes near, its people going to market and back with a pannier on the back
// or a jug in the hand, porters under sacks and firewood, field hands out to the fields with their
// hay forks, merchants about the market and the guild, sweepers with their brooms, friars between
// the church and the houses; and in a castle's wards, its servants, grooms and scribes. Each goes
// round its errands (its routine's stops: battle.js #routine), from one kind of place to another,
// lingering a while at each: more of them by day, a few at night. And in the square of every
// village and bigger, and in a castle's heart, its crier with his handbell, crying the war's news
// (crierOf), by night as by day.
//
// Where they go is worked out from the settlement's layout (setpieces/town.js layoutTown) or the
// castle's wards (sites.js), and who they are from the place and the world's seed, so the same
// folk are out whenever a player comes back, in every copy of the world. Pure data, no DOM.

import { atan2, cos, hypot, sin } from "./exact.js";
import { namePeople } from "./names.js";
import { createRandom } from "./random.js";
import { PLOT } from "./setpieces/pieces.js";
import { w } from "./words.js";

/** How many townsfolk are out in a settlement by day, by its kind (setpieces/town.js SETTLEMENT_KINDS'); and in a castle's wards. */
export const TOWNSFOLK = Object.freeze({ farmstead: 2, hamlet: 3, village: 5, town: 8, city: 12, capital: 14, castle: 5 });

/** At night, a third of them (at least one): the rest at home. */
export const NIGHT_SHARE = 1 / 3;

/**
 * How near a player comes to a settlement's edge (metres) before its townsfolk are out, and how far
 * every player's gone before they're home again (a castle's from its middle, its edge as far again).
 */
export const TOWNSFOLK_REACH = Object.freeze({ near: 100, far: 220 });

/**
 * Each calling: its title (a shopper's a townsman or townswoman, or in a village a villager), who's
 * of it (picked from: "f", "m"), and the kinds of place its errands take it to (errandsOf's); the
 * castle's in its wards.
 */
export const CALLINGS = Object.freeze({
    shopper: { title: null, sexes: ["f", "f", "m"], goes: ["stall", "trade", "well", "home", "market", "church"] },
    porter: { title: w`Porter`, sexes: ["m", "m", "f"], goes: ["trade", "stall", "yard", "exit", "market"] },
    fieldhand: { title: w`Field hand`, sexes: ["m", "f"], goes: ["exit", "yard", "well", "market", "home"] },
    merchant: { title: w`Merchant`, sexes: ["m", "f"], goes: ["market", "stall", "guild", "hall", "tavern", "trade"] },
    sweeper: { title: w`Sweeper`, sexes: ["m", "f"], goes: ["market", "stall", "church", "tavern", "hall", "home"] },
    friar: { title: w`Friar`, sexes: ["m", "m", "f"], goes: ["church", "market", "home", "well"] },
    servant: { title: w`Servant`, sexes: ["f", "m"], goes: ["court", "keep", "heart"] },
    groom: { title: w`Groom`, sexes: ["m", "f"], goes: ["heart", "court"] },
    scribe: { title: w`Scribe`, sexes: ["m", "f"], goes: ["keep", "court"] },
});

// Who's out, by the kind of place: the callings taken in turn from a shuffle of these
const MIX = Object.freeze({
    small: ["shopper", "fieldhand", "shopper", "porter", "fieldhand", "friar"],
    large: ["shopper", "porter", "merchant", "shopper", "sweeper", "friar", "fieldhand", "porter", "merchant", "shopper", "sweeper", "shopper", "porter", "merchant"],
    castle: ["servant", "groom", "scribe", "servant", "groom"],
});

// The settlements counted small: their townsfolk villagers
const SMALL = new Set(["farmstead", "hamlet", "village"]);

/** How long each lingers at each kind of place (ms: from and to). */
export const LINGER = Object.freeze({ market: [4000, 9000], stall: [5000, 12000], trade: [4000, 9000], well: [6000, 12000], home: [5000, 14000], church: [6000, 12000], exit: [2000, 5000], yard: [5000, 10000], tavern: [3000, 8000], guild: [3000, 7000], hall: [3000, 7000], court: [4000, 10000], keep: [4000, 9000], heart: [3000, 7000] });

// The landmarks errands go to the doors of, by their names
const DOORS = new Set(["church", "tavern", "guild", "hall"]);

// How far out in front of a building or a stall (metres, past its lot's front) someone stands at
// it; how far round a well; how far in from a way out of the settlement
const FRONT = 1.2;
const ROUND_WELL = 1.6;
const IN_FROM_EXIT = 4;

// The way to face to look from one point at another (battle.js: radians from south, towards east)
const facingTo = ([x, y], [tx, ty]) => atan2(tx - x, ty - y);

/**
 * Where a settlement's townsfolk go about their business: its layout (setpieces/town.js
 * layoutTown's) set down with its north-west corner at `origin` ([x, y] metres in the world), and
 * `free`, the square someone can be put to stand on nearest a point ([x, y] metres: a square, or
 * null). By kind: the market (its middle and round it), its stalls (in front of each), its well
 * (round it), its tradesmen's houses and the others (in front of each: `trade`, `home`), its
 * church's, tavern's, guild's and hall's doors (in front of their lots), its ways out (a little in
 * from each: the fields beyond) and its yards; each [{ square, facing }], each square once. None
 * to the houses in `burnt` (their layout's indices: core/burnt.js), no one's home or trade
 * there till they're built again, and no door to shelter at.
 */
export function errandsOf(layout, [ox, oy], free, { burnt = null } = {}) {
    const errands = Object.fromEntries(Object.keys(LINGER).map((kind) => [kind, []]));
    const seen = new Set();
    const add = (kind, [x, y], looking) => {
        const square = free([ox + x, oy + y]);

        if (!square || seen.has(`${square[0]},${square[1]}`)) {
            return;
        }

        seen.add(`${square[0]},${square[1]}`);
        // (A stable's: its stablemaster's alone, no one else's to linger at: stablemasterOf)
        (errands[kind] ??= []).push({ square, facing: facingTo([square[0] + 0.5 - ox, square[1] + 0.5 - oy], looking) });
    };
    // (In front of a piece: its middle, out along the way it faces past its lot's front)
    const before = (piece, out) => {
        const [fx, fy] = [sin(piece.facing ?? 0), cos(piece.facing ?? 0)];
        const reach = (piece.h * PLOT) / 2 + out;

        return [piece.x + fx * reach, piece.y + fy * reach];
    };
    const centre = layout.market?.centre ?? layout.centre;

    // The market: its middle, and round it
    add("market", centre, centre);

    for (let k = 0; k < 4; k++) {
        const angle = (k * Math.PI) / 2 + Math.PI / 4;
        const at = [centre[0] + cos(angle) * 5, centre[1] + sin(angle) * 5];

        add("market", at, centre);
    }

    for (const [index, piece] of layout.pieces.entries()) {
        if (piece.kind === "prop" && piece.name === "tent") {
            // (A stall's open front, the way it faces: stood at, looking in at its wares)
            add("stall", before(piece, FRONT / 2), [piece.x, piece.y]);
        } else if (piece.kind === "prop" && piece.name === "well") {
            for (let k = 0; k < 4; k++) {
                const angle = (k * Math.PI) / 2;

                add("well", [piece.x + cos(angle) * ROUND_WELL, piece.y + sin(angle) * ROUND_WELL], [piece.x, piece.y]);
            }
        } else if (piece.kind === "house" && !piece.back && !burnt?.has(index)) {
            add(piece.use ? "trade" : "home", before(piece, FRONT), [piece.x, piece.y]);
        } else if (piece.kind === "landmark" && DOORS.has(piece.name)) {
            add(piece.name === "church" ? "church" : piece.name, before(piece, FRONT), [piece.x, piece.y]);
        } else if (piece.kind === "landmark" && piece.name === "stable") {
            // (Where its stablemaster stands: before its doors, facing out to the street)
            add("stable", before(piece, STABLE_FRONT), before(piece, STABLE_FRONT + 4));
        }
    }

    for (const [x, y] of layout.exits ?? []) {
        const apart = hypot(centre[0] - x, centre[1] - y) || 1;

        add("exit", [x + ((centre[0] - x) / apart) * IN_FROM_EXIT, y + ((centre[1] - y) / apart) * IN_FROM_EXIT], [x, y]);
    }

    for (const yard of layout.yards ?? []) {
        add("yard", [yard.x, yard.y], [yard.x, yard.y + 1]);
    }

    return errands;
}

/**
 * Where a castle's folk go in its wards (sites.js: a castle set down): its courtyard's squares
 * (`courts`, [[x, y], ...]), its heart (`heart`, [x, y] metres: its middle) and its keep's door
 * (`keep`: the square in front of it, [x, y] metres); each kind [{ square, facing }] as
 * errandsOf's, on squares someone can be put to stand on (`free`). A dozen of the courts'
 * squares, spread through them, each facing the keep.
 */
export function wardErrandsOf({ courts, heart, keep }, free) {
    const errands = { court: [], keep: [], heart: [] };
    const middle = keep ?? heart;
    const seen = new Set();
    const add = (kind, [x, y], looking) => {
        const square = free([x, y]);

        if (square && !seen.has(`${square[0]},${square[1]}`)) {
            seen.add(`${square[0]},${square[1]}`);
            errands[kind].push({ square, facing: facingTo([square[0] + 0.5, square[1] + 0.5], looking) });
        }
    };

    if (keep) {
        add("keep", keep, keep);
    }

    if (heart) {
        add("heart", heart, middle);
    }

    const step = Math.max(1, Math.floor(courts.length / 12));

    for (let k = 0; k < courts.length; k += step) {
        add("court", [courts[k][0] + 0.5, courts[k][1] + 0.5], middle);
    }

    return errands;
}

/**
 * A settlement's townsfolk (or a castle's folk), as the host keeps its folk: [{ id, local, title,
 * role: "townsfolk", look (their calling: characters/folk.js), sex, name, seed, people, map: "town",
 * square, facing, routine, place, townName }], `count` of them, each going round three to five of
 * its errands (errandsOf's: of the kinds its calling goes to, one of each it can find), from one
 * kind to another (`order: "alternate"`), starting at whichever `start` picks (square → whether
 * they can be put there now: out of every player's sight), or their first. None with fewer than
 * two errands to go round.
 * @param {object} options
 * @param {string} options.place - The place's id (its townsfolk's ids are `townsfolk:${place}/${k}`).
 * @param {string} options.kind - Its kind: a settlement's (SETTLEMENT_KINDS'), or "castle".
 * @param {string} [options.people] - Whose people its folk are (a RACES id).
 * @param {string} [options.name] - Its name.
 * @param {object} options.errands - Where they go (errandsOf's, wardErrandsOf's).
 * @param {number} options.count - How many are out.
 * @param {number} options.seed - The world's seed.
 */
export function townsfolkOf({ place, kind, people = "human", name = "", errands, count, seed, start = () => true }) {
    const random = createRandom(hashOf(`${place}|${seed}`));
    const mix = kind === "castle" ? MIX.castle : SMALL.has(kind) ? MIX.small : MIX.large;
    const callings = random.shuffle([...mix]);
    const folk = [];

    for (let k = 0; k < count; k++) {
        const calling = callings[k % callings.length];
        const { goes, sexes } = CALLINGS[calling];
        const sex = random.pick(sexes);
        // (One errand of each kind it goes to, each picked from those there are)
        const stops = goes.filter((each) => errands[each]?.length).map((each) => ({ ...random.pick(errands[each]), group: each, wait: [...LINGER[each]] }));

        if (stops.length < 2) {
            continue;
        }

        const first = stops.findIndex(({ square }) => start(square));
        const at = stops[Math.max(0, first)];

        folk.push({
            id: `townsfolk:${place}/${k}`,
            local: calling,
            title: titleOf(calling, kind, sex, people),
            role: "townsfolk",
            look: calling,
            sex,
            seed: hashOf(`${place}/folk-${k}|${seed}`),
            people,
            map: "town",
            square: [...at.square],
            facing: at.facing,
            routine: { order: "alternate", wait: [4000, 10000], stops },
            place,
            townName: name,
        });
    }

    return namePeople(folk, hashOf(`${place}|names|${seed}`), people);
}

/**
 * The places with a crier (docs/GAME.md *The crier*), and what he's called there: every settlement
 * with a square to cry the news in (a village and bigger), and every castle (its herald, in its
 * heart); not a hamlet or a farmstead.
 */
export const CRIERS = Object.freeze({ village: w`Village crier`, town: w`Town crier`, city: w`Town crier`, capital: w`Town crier`, castle: w`Herald` });

/**
 * Where a crier cries the news (his routine's stops, in turn: by the market's middle, facing it,
 * then by its well; in a castle, its heart, then before its keep's door: errandsOf's and
 * wardErrandsOf's kinds, [kind, which of them], the first kind found), and how long he stays at
 * each (ms: from and to). Not on the market's very middle: that's where a new hero first stands.
 */
export const CRYING = Object.freeze({ stops: [[["market", 1], ["heart", 0]], [["well", 0], ["keep", 0]]], wait: [[20000, 40000], [8000, 16000]] });

/**
 * A place's crier, as the host keeps its folk (townsfolkOf's, his role "crier", his id
 * `crier:${place}`): out by the market's middle and by its well, a castle's heart and its keep's
 * door, going between them (CRYING), whoever comes near; or null where there's none (CRIERS: a
 * hamlet, a farmstead), or nowhere for him to stand. Who he is comes from the place and the
 * world's seed, as the townsfolk's does: the same crier there whenever a player comes back.
 * @param {object} options - As townsfolkOf's, but for `count` and `start` (he's always out).
 */
export function crierOf({ place, kind, people = "human", name = "", errands, seed }) {
    const title = CRIERS[kind];
    const stops = CRYING.stops
        .map((kinds, k) => {
            const [group, which] = kinds.find(([each]) => errands[each]?.length) ?? [];

            return group ? { ...(errands[group][which] ?? errands[group][0]), group, wait: [...CRYING.wait[k]] } : null;
        })
        .filter(Boolean);

    if (!title || !stops.length) {
        return null;
    }

    const sex = createRandom(hashOf(`${place}|crier|${seed}`)).pick(["m", "m", "f"]);
    const crier = { id: `crier:${place}`, local: "crier", title, role: "crier", look: "crier", sex, seed: hashOf(`${place}/crier|${seed}`), people, map: "town", square: [...stops[0].square], facing: stops[0].facing, routine: { order: "alternate", wait: [4000, 10000], stops }, place, townName: name };

    return namePeople([crier], hashOf(`${place}|crier's name|${seed}`), people)[0];
}

// How far before a stable its stablemaster stands (metres)
const STABLE_FRONT = 1.6;

/**
 * A place's stablemaster (core/mounts.js; docs/GAME.md *Riding*), as the host keeps its folk
 * (townsfolkOf's, their role "stablemaster", their id `stablemaster:${place}`): out before its
 * stable (errandsOf's "stable"), by the road in, whoever comes near, selling horses and bringing
 * back fallen ones; or null where there's none (a village, a hamlet: no stable). Who they are
 * comes from the place and the world's seed, as the townsfolk's does.
 * @param {object} options - As crierOf's.
 */
export function stablemasterOf({ place, people = "human", name = "", errands, seed }) {
    const [stand] = errands.stable ?? [];

    if (!stand) {
        return null;
    }

    const sex = createRandom(hashOf(`${place}|stablemaster|${seed}`)).pick(["m", "m", "f"]);
    const one = { id: `stablemaster:${place}`, local: "stablemaster", title: w`Stablemaster`, role: "stablemaster", look: "stablemaster", sex, seed: hashOf(`${place}/stablemaster|${seed}`), people, map: "town", square: [...stand.square], facing: stand.facing, routine: { order: "alternate", wait: [6000, 14000], stops: [{ ...stand, group: "stable", wait: [30000, 60000] }] }, place, townName: name };

    return namePeople([one], hashOf(`${place}|stablemaster's name|${seed}`), people)[0];
}

/**
 * The townsfolk taking shelter from the Behemoth of the Rift (host.js #sheltering): while it comes
 * on their town and still stands, each runs (`pace` m/s) to the nearest door on any of their
 * place's townsfolk's rounds (errandsOf's and wardErrandsOf's kinds in `doors`: a house's, a
 * tradesman's, the church's, the tavern's, the guild's, the hall's, a castle's keep's) and goes in,
 * or ducks in wherever they are once they've been `within` ms on the way; their crier stays out,
 * crying it. Once it's slain or gone, they come out of the doors they went in by, one every `apart`
 * ms, and go about their business again.
 */
export const SHELTER = Object.freeze({ pace: 3.2, within: 40000, apart: 1500, doors: Object.freeze(["home", "trade", "church", "tavern", "guild", "hall", "keep"]) });

/** The doors on a place's townsfolk's rounds (`folk`: townsfolkOf's, their routines' stops of SHELTER's kinds): [{ square, facing }], each once. */
export function doorsOf(folk) {
    const seen = new Set();
    const doors = [];

    for (const { square, facing, group } of folk.flatMap(({ routine }) => routine?.stops ?? [])) {
        const key = `${square[0]},${square[1]}`;

        if (SHELTER.doors.includes(group) && !seen.has(key)) {
            seen.add(key);
            doors.push({ square: [...square], facing });
        }
    }

    return doors;
}

/**
 * Where one of the townsfolk at `at` ([x, y] metres) takes shelter (SHELTER): the nearest of
 * `doors` (doorsOf's), as a routine going there at a run (battle.js #routine: its one stop, the
 * door, facing it); or null if there's none.
 */
export function shelterOf([x, y], doors) {
    const door = doors.reduce((best, each) => (!best || hypot(each.square[0] + 0.5 - x, each.square[1] + 0.5 - y) < hypot(best.square[0] + 0.5 - x, best.square[1] + 0.5 - y) ? each : best), null);

    return door ? { order: "cycle", pace: SHELTER.pace, wait: [0, 0], stops: [{ square: [...door.square], facing: door.facing, group: "shelter", wait: [0, 0] }] } : null;
}

/** How many are out at a place of a kind: TOWNSFOLK's by day, NIGHT_SHARE of them at night. */
export function countOut(kind, night = false) {
    const day = TOWNSFOLK[kind] ?? 0;

    return night ? Math.max(day ? 1 : 0, Math.ceil(day * NIGHT_SHARE)) : day;
}

// Each people's own name for a friar's calling (their priests about the town, characters/dress.js
// their dress): the elves' moon-priests, the dark elves' web-priests, the cat folk's sun-priests,
// the lizard folk's serpent-priests, the orcs' shamans; [a man's, a woman's]
const PRIESTS = Object.freeze({ elf: [w`Moon-priest`, w`Moon-priestess`], darkElf: [w`Web-priest`, w`Web-priestess`], cat: [w`Sun-priest`, w`Sun-priestess`], lizard: [w`Serpent-priest`, w`Serpent-priestess`], orc: [w`Shaman`, w`Shaman`] });

// A calling's title: a shopper's by where they live and who they are, a friar's by their people
function titleOf(calling, kind, sex, people) {
    if (calling === "friar" && PRIESTS[people]) {
        return PRIESTS[people][sex === "f" ? 1 : 0];
    }

    if (calling !== "shopper") {
        return CALLINGS[calling].title;
    }

    if (SMALL.has(kind)) {
        return w`Villager`;
    }

    return sex === "f" ? w`Townswoman` : w`Townsman`;
}

// A whole number from a string (FNV-1a), for seeds
function hashOf(text) {
    let hash = 2166136261;

    for (let k = 0; k < text.length; k++) {
        hash = Math.imul(hash ^ text.charCodeAt(k), 16777619) >>> 0;
    }

    return hash;
}
