// What the world's signs say: the names lettered on the boards over doors and on the signs hung
// by them (signs.js paints them). What's built is named in English, whatever the player reads (a
// material's "board Barracks", a picture kept by "board|Town Hall", the start town's tavern
// told by its name: landmarks.js), and a sign's words are said in the player's language only as
// they're painted (signSaid).
//
// Each is a key of its own, "Blacksmith##on a sign": what a sign says of a place isn't always
// what the place's keeper is called (Spanish's "Herrería" over the door, "Herrero" within).

import { languageOf, t, tr } from "../../../core/words.js";

// Each sign's words: in English, and as the player's language says them (test/signwords.test.js
// holds the two to the same words)
const WORDED = Object.freeze({
    guild: ["Adventurers' Guild", () => t`Adventurers' Guild##on a sign`],
    hall: ["Town Hall", () => t`Town Hall##on a sign`],
    blacksmith: ["Blacksmith", () => t`Blacksmith##on a sign`],
    smithy: ["Smithy", () => t`Smithy##on a sign`],
    forge: ["Forge", () => t`Forge##on a sign`],
    keep: ["The Keep", () => t`The Keep##on a sign`],
    stables: ["Stables", () => t`Stables##on a sign`],
    guardhouse: ["Guardhouse", () => t`Guardhouse##on a sign`],
    barracks: ["Barracks", () => t`Barracks##on a sign`],
    swordsmith: ["Swordsmith", () => t`Swordsmith##on a sign`],
    armorer: ["Armorer", () => t`Armorer##on a sign`],
    scriptorium: ["Occult Scriptorium", () => t`Occult Scriptorium##on a sign`],
    alchemist: ["Alchemist", () => t`Alchemist##on a sign`],
    masterSwordsmith: ["Master Swordsmith", () => t`Master Swordsmith##on a sign`],
    masterArmorer: ["Master Armorer", () => t`Master Armorer##on a sign`],
    emporium: ["Mystic Emporium", () => t`Mystic Emporium##on a sign`],
    bowyer: ["Bowyer", () => t`Bowyer##on a sign`],
    leatherworker: ["Leatherworker", () => t`Leatherworker##on a sign`],
    tailor: ["Tailor", () => t`Tailor##on a sign`],
    jeweller: ["Jeweller", () => t`Jeweller##on a sign`],
});

/**
 * The words on the signs of the places every town has, and of its shops (shopfront.js
 * SHOPFRONTS), in English: what they're built and kept by.
 */
export const SIGNS = Object.freeze(Object.fromEntries(Object.entries(WORDED).map(([id, [name]]) => [id, name])));

const said = new Map(Object.values(WORDED));

// The temples' signs' words, by their English: each god's name and what they're called
const temples = new Map();

/** A temple's sign's words, in English: its god's name and what they're called, "Solara the Dawnmother". */
export function templeSign(patron) {
    const name = `${patron.name} ${patron.title}`;

    temples.set(name, patron);

    return name;
}

/**
 * A sign's words as they're painted: in the player's language, if it says them (one of SIGNS,
 * a temple's, a tavern's name out of the core); a town's name, or any other, as it is.
 */
export function signSaid(name) {
    const patron = temples.get(name);

    if (patron) {
        return t`${patron.name} ${patron.title}##on a temple's sign: its god's name, what they're called`;
    }

    return said.has(name) ? said.get(name)() : tr(name);
}

/**
 * How far a fingerpost says a town is, "3.5 km": the number as the player's language writes it
 * (Spanish's "3,5 km"), English's as it ever was.
 */
export function signDistance(km, language = languageOf()) {
    const far = km.toFixed(1);

    if (language === "en") {
        return `${far} km`;
    }

    try {
        return `${new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false }).format(km)} km`;
    } catch {
        return `${far} km`;
    }
}
