// The journal's bestiary (docs/GAME.md *The bestiary*): a page for each kind of creature the player
// has met, telling as much of it as they've found out (core/bestiary.js: its level), each level
// opening more of it:
// - Sighted: what it is (core/lore/bestiary.js), where it's met, and when;
// - Known: its ways (how it sets on whoever comes, how many go together), its home (the camps and
//   lairs it keeps to), the sign of it found on its trail, and how far out it's met;
// - Studied: how strong it is, what keeps harm off it, and how it fights;
// - Mastered: what it leaves, and the edge the player has on it.
// What's not yet found out is shown shut, with how to: watch for it, read its signs, slay it.
// Every word of it is the game's own (CREATURES, weapons.js, spoils.js): pageOf.

import { CAMP_FOLK, CREATURES, LAIRS, RITES, tierPower } from "../core/creatures.js";
import { DENS as BEAST_DENS } from "../core/dens.js";
import { MASTERED, RESEARCH, levelAt, payOf } from "../core/bestiary.js";
import { BESTIARY_LORE } from "../core/lore/bestiary.js";
import { AFFLICTIONS } from "../core/afflictions.js";
import { NATURAL, WEAPONS } from "../core/weapons.js";
import { SPOILS } from "../core/spoils.js";
import { gradeOf, itemLabel } from "../core/progress.js";
import { listed, t, tr, worded } from "../core/words.js";
import { usedFor } from "./gearinfo.js";
import { percentSaid } from "./numbers.js";

// Things told one after another with commas between, "a, b, c": the commas the language's own
const commas = (items) => (items.length ? items.reduce((all, each) => t`${all}, ${each}##a list, by commas`) : "");

// Each land a creature's met in, in words
const LANDS = Object.freeze({
    farmland: t`the farmland`,
    meadow: t`the meadows`,
    woods: t`the woods`,
    heath: t`the heaths`,
    marsh: t`the marshes`,
    elfwood: t`the elves' woods`,
    darkwood: t`the dark woods`,
    savannah: t`the savannah`,
    jungle: t`the jungle`,
    badlands: t`the badlands`,
    volcanic: t`the burning lands`,
    tundra: t`the tundra`,
    snow: t`the snows`,
    mountain: t`the mountains`,
    beach: t`the shores`,
});

// Each people's wilds, in words
const WILDS = Object.freeze({ human: t`the humans' wilds`, elf: t`the elves' wilds`, darkElf: t`the dark elves' wilds`, cat: t`the cat folk's wilds`, lizard: t`the lizard folk's wilds`, orc: t`the orcs' wilds` });

// Where the creatures met in no land of their own are (their `biomes` empty: the dungeons', the
// lairs', the hells', the Rift's, and those only met among others of theirs)
const PLACES = Object.freeze({
    banditChief: t`at the head of the outlaws holding a cave, a ruin or a watchtower`,
    goblinBomber: t`among the goblins' raiding parties`,
    goblinKing: t`at the head of a goblin war band, and on the goblin caves' throne`,
    orcWarlord: t`on a cave's throne, his goblins about him`,
    orcReaver: t`at the head of the outlaws in their hideout`,
    orcKing: t`in his war camp in the marches by the orcs' lands, once a world`,
    orcIronjaw: t`at the Orc King's side, at his first battlecry`,
    orcBloodtusk: t`at the Orc King's side, at his second battlecry`,
    orcRaider: t`among the ashes of a border village the Orc King's war band burned`,
    dragon: t`in the drake's lair`,
    dreadthorn: t`in the Dreadthorns' lairs`,
    moonfang: t`in the werewolves' dens`,
    ghost: t`in the ruins, the ruined castles and the graveyards`,
    wraith: t`in the ruins and the ruined castles`,
    wightLord: t`in the ruined castles`,
    cultLeader: t`at a hell's way in, by night`,
    riftling: t`at the Tower of Sar Mordal`,
    riftStalker: t`at the Tower of Sar Mordal`,
    kaiju: t`out of the Rift, against a town by night`,
    stoneGolem: t`in the hills by the ruins of Harrowstone quarry, once a world`,
    vharzul: t`at the Sundered Ring by night, once a world`,
    cerberus: t`in the hells, chained at the way down from the Halls of Bone`,
    ashmaw: t`in the wilds where its tracks lead from a hell's way in, once a world`,
    demonBoss: t`in the hells, holding the Breach`,
    ashkhar: t`in the wilds where its frosted prints lead from a moorland shrine, once a world`,
    bellInitiate: t`at Bellhaven, in its courts and its keep`,
    bellBrother: t`at Bellhaven, in its courts and its keep`,
    bellRider: t`on the roads round Bellhaven, two to a patrol`,
    choirRider: t`on the roads round Bellhaven, leading a patrol`,
    bellSpearman: t`at Bellhaven, in its courts and its keep`,
    bellMaceman: t`at Bellhaven, in its courts and its keep`,
    bellArcher: t`at Bellhaven, in its courts and its keep`,
    choirKnight: t`in the keep at Bellhaven`,
    priorVane: t`in the belfry of the keep at Bellhaven`,
});

// The ants' nests' own, and the hells' (met nowhere else)
const NESTS = new Set(["ant", "greatCentipede", "dungeonSpider", "eliteDungeonSpider", "dungeonScorpion", "giantCockroach", "dungeonWasp", "blackWidow", "antMonster"]);
const HELLS = new Set(["flayling", "cinderHusk", "pyreAcolyte", "ossuaryPriest", "dirgeWarden", "flayedHierarch", "slagGorger", "forgeBrute", "chainedGlutton", "bloatGorger", "pitRavager", "gorgerWarlord", "demonLord", "greaterDemon", "fiend", "henchman", "brimstoneWalker", "ashWalker", "hellwalker", "bileWalker"]);

// The wild camps' holders, by faction (worldplan/races.js FACTIONS), and the lairs, in words
const CAMPS = Object.freeze({ bandits: t`the bandits' camps`, wolves: t`the wolf packs' camps`, goblins: t`the goblins' camps`, spiders: t`the giant spiders' camps`, undead: t`the restless dead's camps`, trolls: t`the trolls' camps`, raiders: t`the raiders' camps`, cultists: t`the cultists' camps` });
const DENS = Object.freeze({ "dragon's lair": t`the drake's lair`, "dreadthorn's lair": t`the Dreadthorns' lairs`, "werewolf's den": t`the werewolves' dens`, "ruined castle": t`the ruined castles`, "rift tower": t`the Tower of Sar Mordal`, hell: t`the hells' ways in, by night` });

// What each affliction a blow leaves does, in words
const LEAVES = Object.freeze({ poison: t`poisons`, venom: t`envenoms`, disease: t`sickens`, pox: t`sickens`, wither: t`withers`, burn: t`sets alight`, bleed: t`lays a wound open`, slow: t`slows`, fear: t`terrifies` });

// A list in words: "a", "a and b", "a, b and c" (core/words.js: as the player's language lists things)
export { listed };

const capital = (text) => (text ? text[0].toUpperCase() + text.slice(1) : text);

// A share in words: "half", "a quarter", "a tenth", or a percentage
function shareOf(share) {
    const named = [[0.5, t`half`], [0.25, t`a quarter`], [0.75, t`three quarters`], [0.1, t`a tenth`], [1 / 3, t`a third`], [0.2, t`a fifth`]].find(([value]) => Math.abs(value - share) < 0.005);

    return named?.[1] ?? percentSaid(Math.round(share * 100));
}

// How often, from a chance
const often = (chance) => (chance >= 0.75 ? t`nearly always` : chance >= 0.45 ? t`often` : chance >= 0.2 ? t`sometimes` : t`now and then`);

/** Where a kind's met, in words ("in the woods, the tundra and the heaths", "anywhere"...). */
export function whereOf(kind) {
    const spec = CREATURES[kind];

    if (PLACES[kind]) {
        return PLACES[kind];
    }

    if (NESTS.has(kind)) {
        return t`in the ants' nests`;
    }

    if (HELLS.has(kind)) {
        return t`in the hells`;
    }

    const lands = spec.biomes === null ? null : listed(spec.biomes.map((biome) => LANDS[biome] ?? biome));
    const camps = homesOf(kind);

    if (spec.people) {
        return lands ? t`in ${lands} of ${WILDS[spec.people]}` : t`anywhere in ${WILDS[spec.people]}`;
    }

    return lands ? t`in ${lands}##where a creature's found` : camps.length ? t`in ${listed(camps)}##where a creature's found` : t`anywhere`;
}

// More than one of a kind, in words: "two wyverns", "three dire wolves"
const NUMBERS = [t`no`, t`a`, t`two##how many creatures`, t`three##how many creatures`, t`four##how many creatures`, t`five##how many creatures`, t`six##how many creatures`, t`seven##how many creatures`, t`eight##how many creatures`];
// (In another language, the kind by its own name and how many: its plurals aren't English's)
const many = (count, name) => (worded() && count > 1 ? t`${count} ${name}##so many of a thing` : t`${NUMBERS[count] ?? count} ${count === 1 ? name : name.replace(/wolf$/, "wolve").replace(/([^s])$/, "$1s")}##how many in words, creatures`);

/** Those who guard a kind's lair with it, in words ("two wyverns"), if it's a lair's master; or null. */
export function guardsOf(kind) {
    const lair = [...Object.values(LAIRS), ...Object.values(RITES)].find(({ master }) => master[0] === kind);

    if (!lair) {
        return null;
    }

    const counts = new Map();

    for (const [guard, count] of lair.guards) {
        counts.set(guard, (counts.get(guard) ?? 0) + count);
    }

    return listed([...counts].map(([guard, count]) => many(count, CREATURES[guard]?.name.toLowerCase() ?? guard)));
}

/** The homes a kind keeps to, in words: the camps, the dens (core/dens.js) and the lairs it holds or guards. */
export function homesOf(kind) {
    const homes = [];

    for (const [faction, folk] of Object.entries(CAMP_FOLK)) {
        if (folk.some(([creature]) => creature === kind)) {
            homes.push(CAMPS[faction] ?? t`${faction}' camps`);
        }
    }

    for (const { creature, all } of Object.values(BEAST_DENS)) {
        if (creature === kind) {
            homes.push(all);
        }
    }

    for (const [site, lair] of [...Object.entries(LAIRS), ...Object.entries(RITES)]) {
        if (lair.master[0] === kind || lair.guards.some(([creature]) => creature === kind)) {
            homes.push(DENS[site] ?? site);
        }
    }

    return [...new Set(homes)];
}

// Its ways: how it sets on whoever comes, and how many go together
function waysOf(kind) {
    const spec = CREATURES[kind];
    const [least, most] = spec.pack;
    const lines = [];

    const guards = guardsOf(kind);

    lines.push(spec.temper === "aggressive" ? t`Sets on whoever it sees.` : spec.temper === "territorial" ? t`Keeps its ground, and sets on whoever comes within ${spec.guard ?? 0} m of it.` : t`Fights only once it's struck.`);
    lines.push(guards ? t`Guarded by ${guards}.` : PLACES[kind] ? null : most <= 1 ? t`Goes alone.` : least === most ? t`Goes ${least} together.` : t`Goes ${least} to ${most} together.`);

    if (spec.band) {
        lines.push(t`Among them, now and then: ${listed(Object.keys(spec.band).map((member) => CREATURES[member]?.name.toLowerCase() ?? member))}.`);
    }

    if (spec.elite) {
        lines.push(t`At the head of the strongest of them: the ${CREATURES[spec.elite]?.name ?? spec.elite}.`);
    }

    if (spec.night) {
        lines.push(spec.night === "only" ? t`Out only by night.` : t`Out more by night.`);
    }

    return lines.filter(Boolean);
}

// One of its attacks, in words: "Bite: 2 to 4 (lays a wound open now and then)"
function attackOf(attack) {
    if (attack.either) {
        return attack.either.map(attackOf).reduce((all, one) => t`${all}; or ${one}`);
    }

    const [least, most] = attack.damage ?? [0, 0];
    const name = capital(String(attack.id ?? attack.kind).replace(/([A-Z])/g, " $1").toLowerCase());
    const more = [
        attack.kind === "ranged" && attack.reach ? t`from up to ${attack.reach} m` : null,
        attack.afflict ? t`${often(attack.afflict.chance ?? 1)} ${LEAVES[attack.afflict.kind] ?? AFFLICTIONS[attack.afflict.kind]?.label.toLowerCase() ?? attack.afflict.kind}##how often, what a blow leaves` : null,
        attack.knockdown ? t`knocks down` : null,
        attack.drain ? t`heals it` : null,
        attack.bomb ? t`bursts as a bomb` : null,
    ].filter(Boolean);
    const harm = least === most ? least : t`${least} to ${most}`;

    return more.length ? t`${name}: ${harm} (${commas(more)})` : t`${name}: ${harm}##an attack, its harm`;
}

// How strong it is, what keeps harm off it, and how it fights
function fightOf(kind) {
    const spec = CREATURES[kind];
    const [least, most] = spec.tiers;
    const hp = (tier) => Math.round(spec.hp * tierPower(tier));
    const weapon = NATURAL[spec.weapon] ?? WEAPONS[spec.weapon];
    const lines = [least === most ? t`${hp(least)} hit points.` : t`${hp(least)} hit points at level ${least}, ${hp(most)} at level ${most}.`];

    if (spec.armor) {
        lines.push(t`Turns ${shareOf(spec.armor)} of every blow.`);
    }

    for (const [element, share] of Object.entries(spec.wards ?? {})) {
        lines.push(t`Keeps ${shareOf(share)} of ${element}'s harm off itself.`);
    }

    if (spec.steady) {
        lines.push(t`Never thrown by a blast.`);
    }

    if (spec.darkSight) {
        lines.push(t`Sees in the dark.`);
    }

    if (spec.hover) {
        lines.push(t`Takes to the air when it's badly hurt, out of reach of blows.`);
    }

    if (spec.call) {
        lines.push(t`Calls more of its kind to it as it fights: ${CREATURES[spec.call.kind]?.name.toLowerCase() ?? spec.call.kind}.`);
    }

    if (spec.burst) {
        lines.push(t`Bursts where it falls dead: step away.`);
    }

    if (spec.bomb) {
        lines.push(t`Lobs a bomb at whoever keeps off.`);
    }

    if (spec.keep) {
        lines.push(t`Keeps ${spec.keep} m off whoever it's after.`);
    }

    lines.push(...(weapon?.attacks ?? []).map(attackOf));

    return lines;
}

// What it leaves: { lines, parts: [{ id, rarity, before, label, after, use }] }, a part for each of
// the first lines, each a thing it leaves in its make's colour (progress.js gradeOf: an
// ingredient's make) with what it's for, briefly (gearinfo.js usedFor: "Fire on each blow, in a
// weapon"), its card a tap away (docs/CRAFTING.md *The bestiary*)
function spoilsOf(kind) {
    const spoils = SPOILS[kind];
    const parts = (spoils?.items ?? []).map(({ id, chance, count }) => ({
        id,
        rarity: gradeOf({ id }),
        before: `${capital(often(chance))}: `,
        label: tr(itemLabel({ id })),
        after: `${count && count[1] > 1 ? ` (${t`${count[0]} to ${count[1]}`})` : ""}.`,
        use: usedFor(id),
    }));
    const lines = parts.map(({ before, label, after, use }) => `${before}${label}${after}${use ? ` ${use}.` : ""}`);

    if (spoils?.gold) {
        lines.push(t`Gold, in its purse.`);
    }

    return { lines: lines.length ? lines : [t`Nothing worth taking.`], parts };
}

/**
 * A kind's page, as far as `entry` (Bestiary entry: { points, seen, signs, slain }) has it: {
 * kind, name, level (0 to `levels`, MASTERED), title (its level's name), next (the next level's
 * name, or null at the last), points, from and to (the points its level and the next take: to
 * null at the last), counts (a line: how many seen, read, slain), sections: [{ heading, level
 * (the level it opens at), open, lines (or, shut, how to open it), parts (open, what it leaves:
 * the things its first lines are, each in its make's colour, and what it's for: spoilsOf) }] }.
 */
export function pageOf(kind, entry = {}) {
    const spec = CREATURES[kind];
    const lore = BESTIARY_LORE[kind];
    const points = entry.points ?? 0;
    const level = levelAt(points);
    const homes = homesOf(kind);
    const [least, most] = spec.tiers;
    const pay = payOf(kind);
    const spoils = spoilsOf(kind);
    const sections = [
        { heading: t`What it is`, level: 1, lines: [tr(lore?.lore ?? ""), t`Met ${whereOf(kind)}.`] },
        { heading: t`Its ways`, level: 2, lines: [...waysOf(kind), ...(homes.length ? [t`Keeps to ${listed(homes)}.`] : []), ...(lore?.sign ? [t`On its trail: ${lore.sign}.`] : []), least === most ? t`Met at level ${least}.` : t`Met from level ${least} to ${most}.`] },
        { heading: t`How it fights`, level: 3, lines: fightOf(kind) },
        { heading: t`What it leaves`, level: MASTERED, lines: [...spoils.lines, t`You know where to strike it: ${Math.round((RESEARCH.edge - 1) * 100)}% harder.`, t`The adventurers' guilds pay ${pay.gold} gold for your notes on it.`], parts: spoils.parts },
    ];

    return {
        kind,
        name: spec.name,
        level,
        levels: MASTERED,
        title: RESEARCH.levels[level - 1]?.name ?? t`Unknown`,
        next: RESEARCH.levels[level]?.name ?? null,
        points,
        from: RESEARCH.levels[level - 1]?.points ?? 0,
        to: RESEARCH.levels[level]?.points ?? null,
        counts: [entry.seen ? t`Seen` : null, entry.signs ? (entry.signs === 1 ? t`${entry.signs} sign read` : t`${entry.signs} signs read`) : null, entry.slain ? t`${entry.slain} slain` : null].filter(Boolean).join(" · "),
        sections: sections.map((section) => ({ ...section, open: level >= section.level, lines: level >= section.level ? section.lines.filter(Boolean) : [t`At ${RESEARCH.levels[section.level - 1].name}: watch for it, read the signs it leaves, and slay it to learn more.`], parts: level >= section.level ? (section.parts ?? []) : [] })),
    };
}

/**
 * Where each kind met falls in the bestiary: the wilds anywhere, each people's wilds, the camps and
 * lairs' masters, the ants' nests, the hells (a heading for each, in that order).
 */
export function groupOf(kind) {
    const spec = CREATURES[kind];

    if (NESTS.has(kind)) {
        return t`The ants' nests`;
    }

    if (HELLS.has(kind) || kind === "cultLeader") {
        return t`The hells`;
    }

    if (spec.perilous || PLACES[kind]) {
        return t`Lairs and strongholds`;
    }

    return spec.people ? capital(WILDS[spec.people]) : t`The wilds`;
}

/** The bestiary's contents: every kind met ({ kind, name, level, title, group }), by group, then the most known first, then by name. */
export function contentsOf(kinds) {
    const order = [t`The wilds`, ...Object.values(WILDS).map(capital), t`Lairs and strongholds`, t`The ants' nests`, t`The hells`];

    return Object.entries(kinds)
        .filter(([kind]) => CREATURES[kind])
        .map(([kind, entry]) => {
            const level = levelAt(entry.points ?? 0);

            return { kind, name: CREATURES[kind].name, level, title: RESEARCH.levels[level - 1]?.name ?? t`Unknown`, group: groupOf(kind) };
        })
        .filter(({ level }) => level > 0)
        .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || b.level - a.level || a.name.localeCompare(b.name));
}

/**
 * The bestiary as the journal shows it (app/journal.js), from what's been found out about each kind
 * (`kinds`: Bestiary's): { met (contentsOf), of (how many kinds there are), levels, pageOf(kind) }.
 */
export function bestiaryOf(kinds) {
    return { met: contentsOf(kinds), of: Object.keys(CREATURES).length, levels: MASTERED, pageOf: (kind) => (kinds[kind] && CREATURES[kind] ? pageOf(kind, kinds[kind]) : null) };
}
