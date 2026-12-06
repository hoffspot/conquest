// Places worth finding (the terrain plan's M7.5, §8 "Places worth finding"): every site the world
// plan puts out between the settlements (sites.js: each people's castle and its own special places,
// the watchtowers, and the ruins, caves, shrines, circles of stones, ruined castles, the drake's
// lair and the Dreadthorns' no people keeps) and the wild camps, as places: what each is, how big,
// the icon it has on the maps, and who holds it.
//
// Who holds a place is mixed by the war, a world at a time (the user's choice): each people's own
// castle is theirs; their other places theirs or taken by bandits; a watchtower out in the wild,
// and a cave, a band of outlaws'; the ruins the restless dead's (the bones, ghosts and wraiths of
// whoever lived there long ago, led by a wight guarding an old relic), and the old graveyard
// outside each people's start town theirs too (a few bones and ghosts, led by a skeleton: the
// first of the dead a new adventurer meets); the drake's lair the
// drake's, and a Dreadthorn's lair the Dreadthorn's; the shrines and the circles of stones no one's. Once a place's occupiers are put to
// the sword and their leader killed it's empty for a while (`PLACE_TIMES.retake`: a few days of
// the world's clock), and then a new band moves in, or the dead rise again (the war keeps when
// each was cleared: war.js clearPlace).
//
// Pure data, no DOM; the same for the same plan.

import { createRandom } from "./random.js";
import { w } from "./words.js";

/** Who can hold a place: its people (friendly to those not at war with them), outlaws, the restless dead, a great beast, or no one. */
export const HOLDERS = Object.freeze(["friendly", "bandits", "dead", "beast"]);

/**
 * The lairs a great winged beast keeps, a cave's mouth cut into a mountainside with its hoard
 * inside (setpieces/neutral.js, insides.js): the drake's (its key still "dragon's lair") and the
 * Dreadthorns'.
 */
export const LAIR_KINDS = Object.freeze(["dragon's lair", "dreadthorn's lair"]);

/**
 * Each kind of place: how big it is (`size`: small, medium or large, as many occupy it), its icon on
 * the maps (app/mapicons.js), and who may hold it (`holds`: [] no one; a people's places their
 * people's, or bandits' a share of worlds, `taken`).
 */
export const PLACE_KINDS = Object.freeze({
    // Each people's castle and the humans' own places
    castle: { size: "large", icon: "castle", holds: ["friendly"] },
    manor: { size: "medium", icon: "manor", holds: ["friendly", "bandits"] },
    abbey: { size: "medium", icon: "abbey", holds: ["friendly", "bandits"] },
    windmill: { size: "small", icon: "windmill", holds: ["friendly", "bandits"] },
    watchtower: { size: "small", icon: "watchtower", holds: ["friendly", "bandits"] },
    // The other peoples' own places: their halls and temples as the humans' manors and abbeys;
    // their holy pools and rocks theirs alone
    "tree hall": { size: "medium", icon: "greatHall", holds: ["friendly", "bandits"] },
    starwatch: { size: "small", icon: "watchtower", holds: ["friendly", "bandits"] },
    moonwell: { size: "small", icon: "spring", holds: ["friendly"] },
    "spider shrine": { size: "small", icon: "abbey", holds: ["friendly", "bandits"] },
    "obsidian spire": { size: "medium", icon: "watchtower", holds: ["friendly", "bandits"] },
    "shadow gate": { size: "small", icon: "greatHall", holds: ["friendly", "bandits"] },
    "sun temple": { size: "medium", icon: "abbey", holds: ["friendly", "bandits"] },
    "pride rock": { size: "small", icon: "rock", holds: ["friendly"] },
    "watering hole": { size: "small", icon: "spring", holds: ["friendly"] },
    ziggurat: { size: "large", icon: "abbey", holds: ["friendly", "bandits"] },
    hatchery: { size: "medium", icon: "greatHall", holds: ["friendly", "bandits"] },
    "serpent pool": { size: "small", icon: "spring", holds: ["friendly"] },
    "war totem": { size: "small", icon: "totem", holds: ["friendly"] },
    "skull pit": { size: "small", icon: "totem", holds: ["friendly", "bandits"] },
    "fighting pit": { size: "medium", icon: "greatHall", holds: ["friendly", "bandits"] },
    // The places no people keeps
    ruins: { size: "medium", icon: "ruins", holds: ["dead"] },
    "ruined castle": { size: "large", icon: "ruinedCastle", holds: ["dead"] },
    cave: { size: "medium", icon: "cave", holds: ["bandits"] },
    "dragon's lair": { size: "large", icon: "lair", holds: ["beast"] },
    "dreadthorn's lair": { size: "large", icon: "lair", holds: ["beast"] },
    "werewolf's den": { size: "medium", icon: "lair", holds: ["beast"] },
    // (The Tower of Sar Mordal: the wizard Sinclair's, abandoned, its rift's own keeping it)
    "rift tower": { size: "medium", icon: "riftTower", holds: ["beast"] },
    // (The ruins of Harrowstone quarry: no one's, its golem wandering the hills round it, met only
    // as its rare card's foe: core/rare.js; what's left of the Lantern Company at its heart, its
    // `scene`: setpieces/scenes.js SCENES)
    "ruined quarry": { size: "medium", icon: "quarry", holds: [], scene: "crushed" },
    // (The Sundered Ring: no one's, where Vharzul the Greenflame was cast up through a thin place,
    // met there by night as its rare card's foe: core/rare.js; those who came before him burnt at
    // its heart, its `scene`)
    "sundered ring": { size: "medium", icon: "stones", holds: [], scene: "challengers" },
    // (Bellhaven: the Order of the Bell's mother house, abandoned; its castle on its crag a fixed
    // scene of its own, set into the land, gone into at its road's end: core/scenery.js)
    bellhaven: { size: "large", icon: "ruinedCastle", holds: [] },
    shrine: { size: "small", icon: "shrine", holds: [] },
    "standing stones": { size: "small", icon: "stones", holds: [] },
    // (The old graveyard outside each people's start town: its dead their own band, PLACE_BANDS)
    graveyard: { size: "small", icon: "graveyard", holds: ["dead"], band: "graveyard" },
    // The wild camps (the world plan's): their faction's
    camp: { size: "medium", icon: "camp", holds: [] },
});

/**
 * What each kind of place is called: a kind is its own English word (a plan's site has it as its
 * `kind`), and it's worded here so a language has it. `word`: the bare noun, small, no article,
 * as a slot takes it ("Oakmere (watchtower)"); `the`: as a sentence names a place with no name
 * of its own ("Outlaws hold the cave"), whole, the article the language's own.
 */
export const PLACE_WORDS = Object.freeze({
    castle: { word: w`castle`, the: w`the castle` },
    manor: { word: w`manor`, the: w`the manor` },
    abbey: { word: w`abbey`, the: w`the abbey` },
    windmill: { word: w`windmill`, the: w`the windmill` },
    watchtower: { word: w`watchtower`, the: w`the watchtower` },
    "tree hall": { word: w`tree hall`, the: w`the tree hall` },
    starwatch: { word: w`starwatch`, the: w`the starwatch` },
    moonwell: { word: w`moonwell`, the: w`the moonwell` },
    "spider shrine": { word: w`spider shrine`, the: w`the spider shrine` },
    "obsidian spire": { word: w`obsidian spire`, the: w`the obsidian spire` },
    "shadow gate": { word: w`shadow gate`, the: w`the shadow gate` },
    "sun temple": { word: w`sun temple`, the: w`the sun temple` },
    "pride rock": { word: w`pride rock`, the: w`the pride rock` },
    "watering hole": { word: w`watering hole`, the: w`the watering hole` },
    ziggurat: { word: w`ziggurat`, the: w`the ziggurat` },
    hatchery: { word: w`hatchery`, the: w`the hatchery` },
    "serpent pool": { word: w`serpent pool`, the: w`the serpent pool` },
    "war totem": { word: w`war totem`, the: w`the war totem` },
    "skull pit": { word: w`skull pit`, the: w`the skull pit` },
    "fighting pit": { word: w`fighting pit`, the: w`the fighting pit` },
    ruins: { word: w`ruins`, the: w`the ruins` },
    "ruined castle": { word: w`ruined castle`, the: w`the ruined castle` },
    cave: { word: w`cave`, the: w`the cave` },
    "dragon's lair": { word: w`dragon's lair`, the: w`the dragon's lair` },
    "dreadthorn's lair": { word: w`dreadthorn's lair`, the: w`the dreadthorn's lair` },
    "werewolf's den": { word: w`werewolf's den`, the: w`the werewolf's den` },
    "rift tower": { word: w`rift tower`, the: w`the rift tower` },
    "ruined quarry": { word: w`ruined quarry`, the: w`the ruined quarry` },
    "sundered ring": { word: w`sundered ring`, the: w`the sundered ring` },
    bellhaven: { word: w`bellhaven`, the: w`the bellhaven` },
    shrine: { word: w`shrine`, the: w`the shrine` },
    "standing stones": { word: w`standing stones`, the: w`the standing stones` },
    graveyard: { word: w`graveyard`, the: w`the graveyard` },
    camp: { word: w`camp`, the: w`the camp` },
});

/** A kind of place, in a word: PLACE_WORDS', or the kind as it is. */
export const placeWord = (kind) => PLACE_WORDS[kind]?.word ?? kind;

/** A place with no name of its own, by its kind: "the ruins". */
export const placeThe = (kind) => PLACE_WORDS[kind]?.the ?? w`the ${kind}##a kind of place`;

/**
 * Who holds a place held by outlaws or the dead, and how many (host.js #places): the band (`folk`:
 * one kind, or several taken in turn, member by member: bandFolk) and its leader (`leader`, `lead`
 * tiers above the band, in the middle by the chest: the dead's, a wight lord, the greater one
 * guarding their old relic, `relic`, in it: progress.js rollRelic); `count` of
 * the band by the place's size, one more for every `per` tiers of its land's danger (creatures.js
 * tierAt); the band round the middle `ring` metres off, by its size, each going for anyone who
 * comes within `guard` metres of them; put out once a player's within `near` metres, let go once
 * every one's further than `far`. The ruined castles and the dragon's lair keep their own masters
 * (creatures.js LAIRS). A kind of place with a band of its own (PLACE_KINDS' `band`: the
 * graveyards') has it in place of its holder's: bandOf.
 */
export const PLACE_BANDS = Object.freeze({
    bandits: { folk: "bandit", leader: "banditChief" },
    // (The restless dead of whoever lived there long ago: their bones, their ghosts, and a wraith)
    dead: { folk: ["skeleton", "ghost", "skeleton", "wraith", "ghost"], leader: "wightLord", relic: true },
    // (A graveyard's dead, risen from its graves: bones and a ghost, a skeleton leading them, and
    // no relic to guard)
    graveyard: { folk: ["skeleton", "ghost", "skeleton"], leader: "skeleton" },
    count: { small: 3, medium: 5, large: 7 },
    per: 3,
    lead: 2,
    ring: { small: 4, medium: 6, large: 9 },
    guard: 10,
    near: 90,
    far: 180,
});

/**
 * The band holding a place for whoever holds it (`holder`: holderOf's): its kind's own, if it has
 * one (PLACE_KINDS' `band`), or its holder's (PLACE_BANDS); null if no band holds it.
 */
export function bandOf(place, holder) {
    const band = PLACE_BANDS[holder];

    return band?.leader ? (PLACE_BANDS[PLACE_KINDS[place.kind]?.band] ?? band) : null;
}

/** Which kind of creature a band's `k`th member is (PLACE_BANDS: its one kind, or its kinds in turn). */
export function bandFolk(band, k) {
    const kinds = [band.folk].flat();

    return kinds[k % kinds.length];
}

/** How much more gold a chest holds for each tier of its land's danger above the first. */
export const CHEST_GOLD = 0.35;

/**
 * How long a cleared place stays empty before it's held again (the war's turns: a day is 60) and
 * what share of a people's places that may be taken are held by bandits at the start.
 */
export const PLACE_TIMES = Object.freeze({ retake: 120, taken: 0.35 });

/** A site's place: { id, kind, race, name, at ([x, y] metres), size, icon, holds }, or null if the kind isn't one. */
export function placeOf(site) {
    const kind = PLACE_KINDS[site.kind];

    if (!kind) {
        return null;
    }

    // (A watchtower out in the wild is no one's but outlaws')
    const holds = site.kind === "watchtower" && !site.race ? ["bandits"] : kind.holds;

    return { id: site.id, kind: site.kind, race: site.race ?? null, name: site.name ?? null, at: site.at, size: kind.size, icon: kind.icon, holds };
}

// (Each plan's places, worked out once)
const PLACES = new WeakMap();

/** Every place in a world (its plan's sites, then its wild camps), the same every time. */
export function placesOf(plan) {
    if (!PLACES.has(plan)) {
        const sites = plan.sites.map(placeOf).filter(Boolean);
        const camps = (plan.camps ?? []).map((camp) => ({ id: camp.id, kind: "camp", race: null, name: null, at: camp.at, size: "medium", icon: "camp", holds: [], faction: camp.faction }));

        PLACES.set(plan, [...sites, ...camps]);
    }

    return PLACES.get(plan);
}

/**
 * Who holds a place when the world begins: its first of `holds`, or, for a people's place that may
 * be taken, bandits in about PLACE_TIMES.taken of worlds (by the plan's seed and the site's); or
 * null for no one.
 */
export function heldAtStart(plan, place) {
    if (!place.holds.length) {
        return null;
    }

    if (place.holds.length === 1) {
        return place.holds[0];
    }

    const random = createRandom((Math.imul(plan.seed ?? 0, 0x9e3779b1) ^ hashId(place.id)) >>> 0);

    return random.next() < PLACE_TIMES.taken ? "bandits" : place.holds[0];
}

/**
 * Who holds a place now: as at the start (heldAtStart), unless its occupiers were put to the sword
 * (`kept`: the war's record of it, { cleared: the turn, times }) less than PLACE_TIMES.retake turns
 * ago (`turn`, the war's), when it's empty ("cleared"). A people's own hold isn't cleared.
 */
export function holderOf(plan, place, kept, turn) {
    const start = heldAtStart(plan, place);

    if (start && start !== "friendly" && kept && turn - kept.cleared < PLACE_TIMES.retake) {
        return "cleared";
    }

    return start;
}

// (A whole number for an id: the same every time)
function hashId(id) {
    let hash = 2166136261;

    for (let k = 0; k < id.length; k++) {
        hash = Math.imul(hash ^ id.charCodeAt(k), 16777619) >>> 0;
    }

    return hash;
}
