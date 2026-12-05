// The peoples at war (docs/WAR.md): each people's temperament, and its rulers, rolled for each
// world.
//
// Each people has a core temperament (orcs warlike, elves slow to anger and slow to forget...),
// but its leader's traits are rolled a little either side of it in every world, so no people
// plays the same way twice. What the leader is like is told in rumours (describeLeader).
//
// Every trait is from 0 to 1:
//  - aggression: how ready to go to war, and to throw forces at the enemy;
//  - greed: how keen to take land, and to tax it;
//  - loyalty: how faithful to allies, and how slow to break with them;
//  - grudge: how deeply a wrong is felt, and how long it's remembered;
//  - caution: how ready to make peace when a war goes badly.

import { RACES } from "../worldplan/races.js";
import { w } from "../words.js";

export const TRAITS = Object.freeze(["aggression", "greed", "loyalty", "grudge", "caution"]);

/** Each people's colour: their banners, and how they're shown on the maps. */
export const COLOURS = Object.freeze({ human: "#f0c96a", elf: "#7fe6a2", darkElf: "#b98fff", cat: "#ffb35c", lizard: "#4fd8c8", orc: "#ff6b5c" });

/** What's said of one of a people ("an orcish guard"). */
export const ADJECTIVES = Object.freeze({ human: w`human`, elf: w`elven`, darkElf: w`dark elven`, cat: w`cat-folk`, lizard: w`lizard-folk`, orc: w`orcish` });

/**
 * What each kind of works is called (worldplan/races.js WORKS: its `kind` is its English word,
 * and worded here so a language has it), and what their wagons carry (their `yields`). A bare
 * noun, small, no article: what a sentence's slot takes ("a convoy of wood").
 */
export const WORKS_WORDS = Object.freeze({ "lumber mill": w`lumber mill`, mine: w`mine`, quarry: w`quarry` });
export const RESOURCE_WORDS = Object.freeze({ wood: w`wood`, metal: w`metal`, stone: w`stone` });

/** What's carried, in words: RESOURCE_WORDS', or the word as it is. */
export const resourceWord = (resource) => RESOURCE_WORDS[resource] ?? resource;

// A works by its name, each kind's whole (a language says "the mine of Calbury" its own way, and
// a mill's isn't a quarry's): as a sentence has it (`the`), as one begins with it (`first`), and
// with no article, as a request's target has it (`bare`)
const WORKS_NAMED = Object.freeze({
    "lumber mill": { the: (name) => w`the ${name} lumber mill`, first: (name) => w`The ${name} lumber mill`, bare: (name) => w`${name} lumber mill` },
    mine: { the: (name) => w`the ${name} mine`, first: (name) => w`The ${name} mine`, bare: (name) => w`${name} mine` },
    quarry: { the: (name) => w`the ${name} quarry`, first: (name) => w`The ${name} quarry`, bare: (name) => w`${name} quarry` },
});

/**
 * A works ({ name, kind }) by its name, in words: "the Calbury lumber mill" (`form` "the"), "The
 * Calbury lumber mill" ("first": a sentence begins with it), "Calbury lumber mill" ("bare").
 */
export function worksNamed(works, form = "the") {
    const named = WORKS_NAMED[works.kind]?.[form];

    if (named) {
        return named(works.name);
    }

    // (A kind with no words of its own: its name and its kind as they are)
    return form === "first" ? w`The ${works.name} ${works.kind}##a works: its name, its kind` : form === "bare" ? w`${works.name} ${works.kind}##a works: its name, its kind` : w`the ${works.name} ${works.kind}##a works: its name, its kind`;
}

/** Each people's core temperament, and how far either side of it a leader's traits are rolled. */
export const TEMPERAMENTS = Object.freeze({
    human: { aggression: 0.5, greed: 0.5, loyalty: 0.6, grudge: 0.45, caution: 0.55, spread: 0.25, nature: "steady" },
    elf: { aggression: 0.3, greed: 0.3, loyalty: 0.7, grudge: 0.75, caution: 0.6, spread: 0.2, nature: "aloof" },
    darkElf: { aggression: 0.6, greed: 0.65, loyalty: 0.3, grudge: 0.8, caution: 0.4, spread: 0.25, nature: "scheming" },
    cat: { aggression: 0.5, greed: 0.7, loyalty: 0.45, grudge: 0.35, caution: 0.45, spread: 0.3, nature: "proud" },
    lizard: { aggression: 0.4, greed: 0.4, loyalty: 0.6, grudge: 0.6, caution: 0.7, spread: 0.25, nature: "patient" },
    orc: { aggression: 0.8, greed: 0.6, loyalty: 0.5, grudge: 0.5, caution: 0.2, spread: 0.2, nature: "warlike" },
});

/**
 * What each people calls its realm, its ruler (a man's title, a woman's), and how its people's
 * given names end (their beginnings are those of its places: races.js names).
 */
export const REALMS = Object.freeze({
    human: { realm: w`Kingdom`, titles: [w`King`, w`Queen`], endings: ["ric", "win", "mund", "bert", "wyn", "ild", "helm", "a"] },
    elf: { realm: w`Court`, titles: [w`High Lord`, w`High Lady`], endings: ["ion", "iel", "dor", "wen", "las", "ith", "ael"] },
    darkElf: { realm: w`Dominion`, titles: [w`Archon`, w`Archon`], endings: ["ra", "zza", "ryn", "dril", "vek", "thra", "ss"] },
    cat: { realm: w`Prides`, titles: [w`Khan`, w`Khatun`], endings: ["ra", "sha", "hir", "kan", "ri", "zar", "mau"] },
    lizard: { realm: w`Covenant`, titles: [w`Great Speaker`, w`Great Speaker`], endings: ["ssk", "zul", "ix", "tl", "ath", "oq", "ish"] },
    orc: { realm: w`Horde`, titles: [w`Warchief`, w`Warchief`], endings: ["gash", "rok", "nak", "zug", "gul", "mak", "ush"] },
});

// A leader's given name, from their people's sounds
function nameOf(race, random) {
    const name = random.pick(race.names.starts) + random.pick(REALMS[race.id].endings);

    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

/**
 * A new leader for a people (a RACES id): { name, title, woman, traits } with each trait rolled
 * about the people's temperament. `random` is the war's (random.js).
 */
export function rollLeader(raceId, random) {
    const race = RACES.find(({ id }) => id === raceId);
    const temperament = TEMPERAMENTS[raceId];
    const woman = random.chance(0.5);
    const traits = Object.fromEntries(TRAITS.map((trait) => [trait, Math.round(Math.min(1, Math.max(0, temperament[trait] + random.range(-temperament.spread, temperament.spread))) * 100) / 100]));

    return { name: nameOf(race, random), title: REALMS[raceId].titles[woman ? 1 : 0], woman, traits };
}

// What's said of a leader for each trait, when it's marked (low, high)
const SAYINGS = Object.freeze({
    aggression: [w`slow to take up arms`, w`spoiling for a fight`],
    greed: [w`content with what they have`, w`hungry for land and gold`],
    loyalty: [w`fickle with their friends`, w`true to their allies`],
    grudge: [w`quick to forgive`, w`never forgets a wrong`],
    caution: [w`reckless`, w`wary, and quick to sue for peace`],
});

/**
 * What's said of a leader (their marked traits, the most marked first): [{ trait, high, saying }],
 * for rumours (and the war viewer). A trait near their people's usual isn't worth saying.
 */
export function describeLeader(leader, raceId) {
    const temperament = TEMPERAMENTS[raceId];

    return TRAITS.map((trait) => {
        const value = leader.traits[trait];
        const high = value >= 0.5;

        return { trait, high, value, marked: Math.abs(value - 0.5) + Math.abs(value - temperament[trait]) * 0.5, saying: SAYINGS[trait][high ? 1 : 0] };
    })
        .filter(({ value }) => Math.abs(value - 0.5) >= 0.2)
        .sort((a, b) => b.marked - a.marked)
        .map(({ trait, high, saying }) => ({ trait, high, saying }));
}
