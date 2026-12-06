// Taverns' names, and the pictures on their signs: every tavern in the world named from its
// place's seed, the name and the sign going together (The Prancing Stag has a stag on its sign,
// The Three Bells three bells), in the ways old inns were named:
//
// - The (adjective) (thing): The Golden Crown, The Drunken Boar, The Rusty Anchor;
// - The (thing) and (thing): The Rose and Crown, The Fox and Hounds;
// - The (creature)'s Head: The Boar's Head, The Stag's Head;
// - The (number) (things): The Three Bells, The Seven Stars;
//
// and a house of pleasure's name is its own: The Velvet Garter, The Rosy Cheek.
//
// What's upstairs goes with the name: rooms to let at an inn, some of them let by the hour at
// most, and a whole house of courtesans at a few.

import { w } from "../words.js";

/**
 * The pictures a sign can have (signs.js paints each). Each has what it's called in a name, its
 * plural, and whether it's a creature (for "the ...'s Head").
 */
export const EMBLEMS = Object.freeze({
    boar: { word: w`Boar`, many: w`Boars`, creature: true },
    stag: { word: w`Stag`, many: w`Stags`, creature: true },
    fox: { word: w`Fox`, many: w`Foxes`, creature: true },
    swan: { word: w`Swan`, many: w`Swans`, creature: true },
    cockerel: { word: w`Cockerel`, many: w`Cockerels`, creature: true },
    dragon: { word: w`Dragon`, many: w`Dragons`, creature: true },
    crown: { word: w`Crown`, many: w`Crowns` },
    moon: { word: w`Moon`, many: w`Moons` },
    sun: { word: w`Sun`, many: w`Suns` },
    star: { word: w`Star`, many: w`Stars` },
    keys: { word: w`Keys`, many: w`Keys` },
    bell: { word: w`Bell`, many: w`Bells` },
    anchor: { word: w`Anchor`, many: w`Anchors` },
    tankard: { word: w`Tankard`, many: w`Tankards` },
    barrel: { word: w`Barrel`, many: w`Barrels` },
    horseshoe: { word: w`Horseshoe`, many: w`Horseshoes` },
    sword: { word: w`Sword`, many: w`Swords` },
    ship: { word: w`Ship`, many: w`Ships` },
    rose: { word: w`Rose`, many: w`Roses` },
    oak: { word: w`Oak`, many: w`Oaks` },
    lantern: { word: w`Lantern`, many: w`Lanterns` },
    harp: { word: w`Harp`, many: w`Harps` },
});

// What a tavern's like, each with the name it makes of what's on its sign. Each name's a sentence
// of its own: the same word's said otherwise of other things (silver the metal, a follower who's
// "Lucky", a "Black" cavern), and words with no slot can't be told apart (core/words.js)
const ADJECTIVES = [
    ["Golden", (thing) => w`The Golden ${thing}##a tavern's name`],
    ["Silver", (thing) => w`The Silver ${thing}##a tavern's name`],
    ["Drunken", (thing) => w`The Drunken ${thing}##a tavern's name`],
    ["Laughing", (thing) => w`The Laughing ${thing}##a tavern's name`],
    ["Prancing", (thing) => w`The Prancing ${thing}##a tavern's name`],
    ["Sleeping", (thing) => w`The Sleeping ${thing}##a tavern's name`],
    ["Crooked", (thing) => w`The Crooked ${thing}##a tavern's name`],
    ["Rusty", (thing) => w`The Rusty ${thing}##a tavern's name`],
    ["Jolly", (thing) => w`The Jolly ${thing}##a tavern's name`],
    ["Red", (thing) => w`The Red ${thing}##a tavern's name`],
    ["Black", (thing) => w`The Black ${thing}##a tavern's name`],
    ["White", (thing) => w`The White ${thing}##a tavern's name`],
    ["Green", (thing) => w`The Green ${thing}##a tavern's name`],
    ["Merry", (thing) => w`The Merry ${thing}##a tavern's name`],
    ["Wandering", (thing) => w`The Wandering ${thing}##a tavern's name`],
    ["Hungry", (thing) => w`The Hungry ${thing}##a tavern's name`],
    ["Lucky", (thing) => w`The Lucky ${thing}##a tavern's name`],
    ["Old", (thing) => w`The Old ${thing}##a tavern's name`],
    ["Blue", (thing) => w`The Blue ${thing}##a tavern's name`],
    ["Gilded", (thing) => w`The Gilded ${thing}##a tavern's name`],
    ["Leaping", (thing) => w`The Leaping ${thing}##a tavern's name`],
    ["Grinning", (thing) => w`The Grinning ${thing}##a tavern's name`],
];

// Which adjectives suit which pictures (a creature can prance, a crown can't)
const MOVING = new Set(["Drunken", "Laughing", "Prancing", "Sleeping", "Wandering", "Hungry", "Leaping", "Grinning", "Jolly", "Merry"]);

// Pairs as old inns had them (the first thing's the sign's)
const PAIRS = [["rose", w`Crown`], ["fox", w`Hounds`], ["crown", w`Anchor`], ["tankard", w`Pipe`], ["barrel", w`Bung`], ["ship", w`Anchor`], ["moon", w`Stars`], ["sword", w`Shield`], ["stag", w`Hounds`], ["keys", w`Lantern`], ["swan", w`Rushes`], ["oak", w`Acorn`], ["harp", w`Fiddle`], ["bell", w`Lantern`], ["cockerel", w`Hen`], ["dragon", w`Knight`]];

const NUMBERS = [[w`Two`, 2], [w`Three`, 3], [w`Four`, 4], [w`Five`, 5], [w`Seven`, 7], [w`Nine`, 9]];

// Houses of pleasure's names, and the pictures on their signs
const HOUSES = [[w`The Velvet Garter`, "rose"], [w`The Rosy Cheek`, "rose"], [w`The Tipsy Maiden`, "tankard"], [w`The Silken Sheets`, "moon"], [w`The Wench and Barrel`, "barrel"], [w`The Scarlet Lantern`, "lantern"], [w`The Painted Swan`, "swan"], [w`The Merry Widow`, "harp"], [w`The Honeyed Rose`, "rose"], [w`The Midnight Moon`, "moon"]];

/** The start town's tavern: a whole house of courtesans upstairs (the first there ever was). */
export const WENCHES = Object.freeze({ name: w`Wenches and Ale`, emblem: "tankard", count: 1, upstairs: "bordello", storeys: 2 });

/**
 * What's upstairs in a tavern: rooms to let (an inn), rooms to let with some let by the hour
 * (a courtesan or two), or a whole house of courtesans.
 */
export const UPSTAIRS = Object.freeze({ inn: "inn", mixed: "mixed", bordello: "bordello" });

/**
 * A tavern's name and sign, and what's upstairs, from a random of its own: { name, emblem (an
 * EMBLEMS key), count (how many of it the name says there are: the sign shows them), upstairs (UPSTAIRS: null for none, one
 * storey), storeys }. `storeys` is how many it has (a bordello has two, a village tavern may
 * have one); `taken` the names already used nearby, not to be used again.
 */
export function nameTavern(random, { storeys = 2, taken = new Set() } = {}) {
    const upstairs = storeys < 2 ? null : random.pickWeighted([[UPSTAIRS.inn, 5], [UPSTAIRS.mixed, 3], [UPSTAIRS.bordello, 2]], ([, weight]) => weight)[0];

    for (let tries = 0; tries < 40; tries++) {
        const named = upstairs === UPSTAIRS.bordello && random.chance(0.7) ? house(random) : ordinary(random);

        if (!taken.has(named.name)) {
            return { ...named, upstairs, storeys };
        }
    }

    const fallback = ordinary(random);

    return { ...fallback, name: w`${fallback.name} ${random.int(2, 9)}##a tavern's name, and a number to tell it apart`, upstairs, storeys };
}

function house(random) {
    const [name, emblem] = random.pick(HOUSES);

    return { name, emblem, count: 1 };
}

function ordinary(random) {
    const emblems = Object.keys(EMBLEMS);
    const way = random.pickWeighted([["adjective", 6], ["pair", 3], ["head", 2], ["number", 2]], ([, weight]) => weight)[0];

    if (way === "pair") {
        const [emblem, other] = random.pick(PAIRS);

        return { name: w`The ${EMBLEMS[emblem].word} and ${other}`, emblem, count: 1 };
    }

    if (way === "head") {
        const emblem = random.pick(emblems.filter((id) => EMBLEMS[id].creature));

        return { name: w`The ${EMBLEMS[emblem].word}'s Head`, emblem, count: 1 };
    }

    if (way === "number") {
        const emblem = random.pick(emblems.filter((id) => id !== "keys"));
        const [number, count] = random.pick(NUMBERS);

        return { name: w`The ${number} ${EMBLEMS[emblem].many}##a tavern: how many, of what`, emblem, count };
    }

    const emblem = random.pick(emblems);
    const adjectives = ADJECTIVES.filter(([word]) => EMBLEMS[emblem].creature || !MOVING.has(word));
    const [, named] = random.pick(adjectives);

    return { name: named(EMBLEMS[emblem].word), emblem, count: 1 };
}
