// What a player wears and wields (docs/WAR.md, "Gear"): a slot for each part of them, and the
// pieces that go in each, as in the old dungeon games' inventories:
//
//  - head, amulet, cloak, chest, bracers, gloves, belt, legs, boots, two rings, and both hands;
//  - a weapon in the main hand; one held in both hands (a staff, a war hammer, a bow, spiked
//    gauntlets, a grimoire held open) leaves nothing for the other, except a bow, whose other
//    hand takes a quiver; one-handed, the other takes a shield (a sword or a mace, any; a wand,
//    only a mage's: a spellward);
//  - each shield as robust as it's made (`robust`), and how much of a blow it takes when it's
//    caught on it rolled when it's made, more the better made (BLOCK_MOST, rollBlock);
//  - each piece as well made as it was (progress.js QUALITIES), and, the better made, with more
//    bonuses rolled on it (a keen sword, a helm of the bear), and named for them;
//  - each piece of a level, 1 to 100, the might of whoever it was found or made for (core/might.js):
//    its armour, its own bonus and those rolled on it the stronger the higher (levelFactor), and
//    more bonuses likelier on it; and a legendary weapon with an effect of its own besides
//    (core/legendary.js), the stronger the higher its level;
//  - each people's soldiers' pieces (their uniform: `people`), whose sets bring bonuses of their
//    own worn together, and whose helm, chest and cloak together pass for one of them.
//
// Pure data and arithmetic, no DOM: the host (core/host.js) and the pack (app/pack.js) use it.
// How each piece looks on a character is characters/liveries.js's.

import { pow } from "./exact.js";
import { BLOW_EFFECTS, effectFor, EFFECTS } from "./legendary.js";
import { ON_BLOW } from "./materials.js";
import { ADJECTIVES } from "./war/peoples.js";
import { w } from "./words.js";

/**
 * The slots, as the pack shows them: what each takes (a piece's `slot`: a ring goes on either
 * hand).
 */
export const GEAR_SLOTS = Object.freeze([
    { id: "head", label: w`Head`, takes: "head" },
    { id: "amulet", label: w`Amulet`, takes: "amulet" },
    { id: "cloak", label: w`Cloak`, takes: "cloak" },
    { id: "chest", label: w`Chest`, takes: "chest" },
    { id: "bracers", label: w`Bracers`, takes: "bracers" },
    { id: "gloves", label: w`Gloves`, takes: "gloves" },
    { id: "belt", label: w`Belt`, takes: "belt" },
    { id: "legs", label: w`Legs`, takes: "legs" },
    { id: "boots", label: w`Boots`, takes: "boots" },
    { id: "ring1", label: w`Ring`, takes: "ring" },
    { id: "ring2", label: w`Ring`, takes: "ring" },
    { id: "mainHand", label: w`Main hand`, takes: "mainHand" },
    { id: "offHand", label: w`Off hand`, takes: "offHand" },
]);

/** The slots' ids, in order. */
export const SLOT_IDS = Object.freeze(GEAR_SLOTS.map(({ id }) => id));

/** The peoples whose soldiers wear a uniform of their own. */
export const UNIFORM_PEOPLES = Object.freeze(["human", "elf", "darkElf", "cat", "lizard", "orc"]);

/**
 * The designs some pieces come in, by whose make they are (rollGear `maker`): a people's
 * (core/worldplan/races.js), a band's (core/invasions.js BANDS: the sellswords'), the Order of
 * the Bell's (`bell`). Each piece of such a kind is made in one of its maker's (GEAR `looks`);
 * one of a maker with none of their own (wild lands' finds, the bandits'), as the game makes its
 * kind (`own`). Each design one of Dragon Motion's shields or swords (characters/items.js
 * HELD_MODELS), set by its colours and arms with those whose they are (characters/liveries.js
 * LIVERIES): the humans' blue and gold and their crowns, the lizard-folk's red and their dragons,
 * the Order's pale crosses.
 */
export const DESIGNS = Object.freeze({
    sword: Object.freeze({ human: Object.freeze(["knightly"]), orc: Object.freeze(["blackened"]), bell: Object.freeze(["knightly"]), sellswords: Object.freeze(["blackened"]) }),
    kiteShield: Object.freeze({
        human: Object.freeze(["azureCross", "lilyCross", "whiteCross", "crowned"]),
        elf: Object.freeze(["silverScroll", "seaScroll"]),
        darkElf: Object.freeze(["ironBands", "verdigris"]),
        cat: Object.freeze(["lilies", "swordLily", "battle"]),
        lizard: Object.freeze(["dragonCrown", "bendy", "redDragon"]),
        orc: Object.freeze(["roundels", "darkDamask"]),
        bell: Object.freeze(["paleCross", "ringCross"]),
        sellswords: Object.freeze(["etched", "blackBeast"]),
    }),
    towerShield: Object.freeze({
        human: Object.freeze(["heraldry"]),
        darkElf: Object.freeze(["blackScroll"]),
        cat: Object.freeze(["paintedFigures"]),
        lizard: Object.freeze(["dragons"]),
        sellswords: Object.freeze(["lionAxes"]),
    }),
});

// A kind's looks, one that comes in designs (DESIGNS): the game's own make first (what one made
// before it had them looks like: gearLook), then every maker's
const designed = (id) => Object.freeze(["own", ...new Set(Object.values(DESIGNS[id]).flat())]);

/** Whose make a design of a kind is (DESIGNS: makers, in order; none for its own look). */
export const makersOf = (id, look) => Object.keys(DESIGNS[id] ?? {}).filter((maker) => DESIGNS[id][maker].includes(look));

/**
 * Every piece of gear: its name, the slot it goes in, what a common one costs (gold) and does:
 * `armor` (the share of each blow it takes off), and any bonus of its own (`bonus`: as the rolled
 * ones: a belt's stamina); a weapon's hands (1 or 2); what a shield or a quiver goes with; a
 * uniform's piece (`uniform`: made by a people, `people` on each one); jewellery (`jewel`: only
 * bonuses, always at least one).
 */
export const GEAR = Object.freeze({
    // Weapons (core/weapons.js WEAPONS: how they fight)
    // (A sword, and a kite or tower shield, in one of its maker's designs: DESIGNS)
    sword: { label: w`Sword`, slot: "mainHand", hands: 1, price: 30, looks: designed("sword") },
    wand: { label: w`Wand`, slot: "mainHand", hands: 1, price: 40, magic: true, ward: true },
    staff: { label: w`Staff`, slot: "mainHand", hands: 2, price: 20 },
    hammer: { label: w`War hammer`, slot: "mainHand", hands: 2, price: 35 },
    greatsword: { label: w`Greatsword`, slot: "mainHand", hands: 2, price: 45 },
    axe: { label: w`Battle axe`, slot: "mainHand", hands: 2, price: 40 },
    // (A mace looks like one of `looks`, rolled on each as it's made: characters/equipment.js MACE_LOOKS)
    mace: { label: w`Mace`, slot: "mainHand", hands: 1, price: 32, looks: Object.freeze(["ornate", "studded", "star", "bronze", "morningStar"]) },
    bow: { label: w`Bow`, slot: "mainHand", hands: 2, price: 35, quiver: true },
    gauntlets: { label: w`Spiked gauntlets`, slot: "mainHand", hands: 2, price: 25 },
    // (Held open in both hands, its spells a quarter stronger again than a wand's: `spellTimes`)
    grimoire: { label: w`Grimoire`, slot: "mainHand", hands: 2, price: 45, magic: true, spellTimes: 1.25 },
    // The other hand: shields, with a one-handed weapon (a wand's, only a spellward: `ward`); a
    // quiver, with a bow. A shield's `robust`: how much of a blow it can take, as a share of
    // what a tower shield can (BLOCK_MOST); a spellward turns spells too (`spells`)
    roundShield: { label: w`Round shield`, slot: "offHand", armor: 0.06, price: 20, robust: 0.6 },
    kiteShield: { label: w`Kite shield`, slot: "offHand", armor: 0.1, price: 45, robust: 0.8, looks: designed("kiteShield") },
    towerShield: { label: w`Tower shield`, slot: "offHand", armor: 0.12, price: 70, robust: 1, looks: designed("towerShield") },
    spellward: { label: w`Spellward`, slot: "offHand", armor: 0.04, price: 50, robust: 0.5, spells: true, ward: true },
    shield: { label: w`Shield`, slot: "offHand", armor: 0.08, price: 40, uniform: true, robust: 0.7 },
    quiver: { label: w`Quiver`, slot: "offHand", bonus: { ranged: 0.05 }, price: 15, withBow: true },
    // The head
    cap: { label: w`Leather cap`, slot: "head", armor: 0.02, price: 8 },
    nasalHelm: { label: w`Nasal helm`, slot: "head", armor: 0.04, price: 30 },
    wizardHat: { label: w`Wizard's hat`, slot: "head", bonus: { spell: 0.05 }, price: 30 },
    helm: { label: w`Helm`, slot: "head", armor: 0.05, price: 40, uniform: true },
    // The body
    jerkin: { label: w`Leather jerkin`, slot: "chest", armor: 0.05, price: 15 },
    gambeson: { label: w`Gambeson`, slot: "chest", armor: 0.08, price: 25 },
    mail: { label: w`Mail shirt`, slot: "chest", armor: 0.14, price: 80 },
    plate: { label: w`Plate armour`, slot: "chest", armor: 0.2, price: 180 },
    hauberk: { label: w`Hauberk`, slot: "chest", armor: 0.16, price: 120, uniform: true },
    // The forearms and hands
    bracers: { label: w`Leather bracers`, slot: "bracers", armor: 0.015, price: 10 },
    vambraces: { label: w`Vambraces`, slot: "bracers", armor: 0.03, price: 30, uniform: true },
    gloves: { label: w`Gloves`, slot: "gloves", armor: 0.01, price: 6 },
    platedGloves: { label: w`Plated gloves`, slot: "gloves", armor: 0.025, price: 25 },
    warGloves: { label: w`Gauntlets`, slot: "gloves", armor: 0.025, price: 25, uniform: true },
    // The waist
    belt: { label: w`Belt`, slot: "belt", armor: 0.005, bonus: { stamina: 5 }, price: 5 },
    girdle: { label: w`War belt`, slot: "belt", armor: 0.01, bonus: { stamina: 5 }, price: 20, uniform: true },
    // The legs and feet
    trousers: { label: w`Trousers`, slot: "legs", armor: 0.005, price: 5 },
    breeches: { label: w`Leather breeches`, slot: "legs", armor: 0.02, price: 12 },
    greaves: { label: w`Greaves`, slot: "legs", armor: 0.04, price: 40 },
    legguards: { label: w`Leg guards`, slot: "legs", armor: 0.04, price: 40, uniform: true },
    leatherBoots: { label: w`Leather boots`, slot: "boots", armor: 0.015, price: 10 },
    sabatons: { label: w`Plate boots`, slot: "boots", armor: 0.03, price: 35 },
    warBoots: { label: w`War boots`, slot: "boots", armor: 0.03, price: 30, uniform: true },
    // (Spiked boots kick: core/weapons.js; worn with no weapon, they're all a player fights with)
    boots: { label: w`Spiked boots`, slot: "boots", armor: 0.02, price: 25, kicks: true },
    // The back
    travelCloak: { label: w`Travelling cloak`, slot: "cloak", armor: 0.005, bonus: { stamina: 5 }, price: 12 },
    cloak: { label: w`Cloak`, slot: "cloak", armor: 0.01, bonus: { stamina: 5 }, price: 25, uniform: true },
    // Jewellery
    amulet: { label: w`Amulet`, slot: "amulet", price: 60, jewel: true },
    ring: { label: w`Ring`, slot: "ring", price: 40, jewel: true },
});

/** The pieces of each people's uniform (GEAR ids), as their soldiers wear them. */
export const UNIFORM = Object.freeze(Object.keys(GEAR).filter((id) => GEAR[id].uniform));

/** The weapons a people's soldier carries their uniform's shield with (one-handed blades: WEAPONS keys). */
export const SHIELD_ARMS = Object.freeze(["sword", "cleaver"]);

/** The shields (GEAR ids): each as robust as it is (`robust`). */
export const SHIELDS = Object.freeze(Object.keys(GEAR).filter((id) => GEAR[id].robust));

/**
 * How much of a blow caught on a shield it can take at the most, by its make: a tower shield's
 * (the most robust), the rest as much less as they're less robust (a spellward half of it). Each
 * one made has its own, rolled (rollBlock).
 */
export const BLOCK_MOST = Object.freeze({ common: 0.5, fine: 0.65, masterwork: 0.8, rare: 0.87, veryRare: 0.93, legendary: 1 });

/** The most a shield of a make can take of a blow (a share: BLOCK_MOST, as robust as it is). */
export const blockMost = (id, quality = "common") => Math.round((BLOCK_MOST[quality] ?? BLOCK_MOST.common) * (GEAR[id]?.robust ?? 0) * 100) / 100;

/**
 * How much of a blow a shield takes when it's caught on it, rolled as it's made (random.js
 * random): from half the most its make can (blockMost) to all of it, a whole percent, the higher
 * the rarer; the higher its level, the less it can fall short (BLOCK_LEAST: from a half of the
 * most at the first level to three quarters at the highest).
 */
export function rollBlock(id, quality, random, level = 1) {
    const roll = random.next();
    const least = BLOCK_LEAST[0] + ((BLOCK_LEAST[1] - BLOCK_LEAST[0]) * (levelOf(level) - 1)) / (LEVELS.most - 1);

    return Math.round(blockMost(id, quality) * (least + (1 - least) * roll * roll) * 100) / 100;
}

// The least share of the most a shield can take one's rolled with: at the first level, and the highest
const BLOCK_LEAST = Object.freeze([0.5, 0.75]);

/** What each bonus is called, and how it's shown (`share`: a percentage). */
export const STATS = Object.freeze({
    armor: { label: w`Armour`, share: true },
    hp: { label: w`Hit points` },
    stamina: { label: w`Stamina` },
    melee: { label: w`Melee damage`, share: true },
    ranged: { label: w`Ranged damage`, share: true },
    spell: { label: w`Spell power`, share: true },
    heal: { label: w`Healing`, share: true },
    stun: { label: w`Stun length`, share: true },
    block: { label: w`Block chance`, share: true },
    bash: { label: w`Shield bash`, share: true },
    haggle: { label: w`Haggling`, share: true },
    persuade: { label: w`Persuasion`, share: true },
    dodge: { label: w`Dodge`, share: true },
    haste: { label: w`Blow speed`, share: true },
    leech: { label: w`Life from blows`, share: true },
    bleed: { label: w`Bleeding blows`, share: true },
    // (A charm's, and a piece's ward rolled on it: core/goods.js CHARMS)
    fortune: { label: w`Gold found`, share: true },
    endurance: { label: w`Running's toll`, share: true, less: true },
    wardFire: { label: w`Fire's harm`, share: true, less: true },
    wardWater: { label: w`Water's harm`, share: true, less: true },
    wardAir: { label: w`Air's harm`, share: true, less: true },
    wardEarth: { label: w`Earth's harm`, share: true, less: true },
    wardMagic: { label: w`Spells' harm`, share: true, less: true },
    // (A crafted weapon's blows: so much of each blow's harm again, of an element, landing with it,
    // core/materials.js ON_BLOW, as its label says; battle.js lets them loose)
    ...Object.fromEntries(Object.entries(ON_BLOW).map(([stat, { label }]) => [stat, { label, share: true }])),
});

// Which pieces can have which bonuses (by slot, or a weapon by how it fights)
const MELEE_WEAPONS = ["sword", "staff", "hammer", "greatsword", "axe", "mace", "gauntlets"];
const MAGIC_WEAPONS = ["wand", "grimoire", "staff"];
const ARMOUR_SLOTS = ["head", "chest", "bracers", "gloves", "belt", "legs", "boots", "cloak", "offHand"];
const JEWELS = ["amulet", "ring"];

/**
 * The bonuses that can be rolled on a piece: each a word before its name (`prefix`: "Keen") or
 * after it ("of the Bear"), what it adds to (STATS), how much ([least, most] on a fine piece: more
 * on better ones), and what it can be on (slots, or weapons by id). A word that's said otherwise
 * of something else (a follower's "Tireless", followers.js) has the piece's name with it as one
 * sentence (`named`): words with no slot can't be told apart (core/words.js).
 */
export const AFFIXES = Object.freeze({
    sturdy: { prefix: w`Sturdy`, stat: "armor", range: [0.01, 0.025], on: [...ARMOUR_SLOTS, "amulet"] },
    keen: { prefix: w`Keen`, stat: "melee", range: [0.04, 0.1], on: [...MELEE_WEAPONS, "gloves", "bracers", ...JEWELS] },
    trueShot: { prefix: w`True`, stat: "ranged", range: [0.04, 0.1], on: ["bow", "quiver", "gloves", "bracers", ...JEWELS] },
    arcane: { prefix: w`Arcane`, stat: "spell", range: [0.04, 0.1], on: [...MAGIC_WEAPONS, "spellward", "head", "cloak", ...JEWELS] },
    tireless: { prefix: "Tireless", named: (piece) => w`Tireless ${piece}##gear: a word before it, what it is`, stat: "stamina", range: [5, 15], on: ["mainHand", "quiver", "chest", "bracers", "boots", "legs", "belt", "cloak", ...JEWELS] },
    bear: { suffix: w`of the Bear`, stat: "hp", range: [5, 15], on: ["mainHand", "chest", "head", "bracers", "gloves", "belt", "legs", "boots", "cloak", "offHand", ...JEWELS] },
    mending: { suffix: w`of Mending`, stat: "heal", range: [0.05, 0.15], on: ["staff", "wand", "grimoire", "spellward", "head", "chest", "belt", "cloak", ...JEWELS] },
    binding: { suffix: w`of Binding`, stat: "stun", range: [0.08, 0.2], on: [...MAGIC_WEAPONS, "spellward", "gloves", "head", ...JEWELS] },
    stalwart: { prefix: "Stalwart", named: (piece) => w`Stalwart ${piece}##gear: a word before it, what it is`, stat: "block", range: [0.02, 0.05], on: SHIELDS },
    ram: { suffix: w`of the Ram`, stat: "bash", range: [0.15, 0.35], on: SHIELDS.filter((id) => !GEAR[id].spells) },
    fox: { suffix: w`of the Fox`, stat: "haggle", range: [0.02, 0.06], on: ["gloves", "belt", ...JEWELS] },
    eloquence: { suffix: w`of Eloquence`, stat: "persuade", range: [0.05, 0.12], on: ["head", "cloak", ...JEWELS] },
    // (Slipping blows; blows coming sooner; health from the harm they do; and blows that leave
    // their foe bleeding (core/afflictions.js bleed), as often as its share)
    nimble: { prefix: "Nimble", named: (piece) => w`Nimble ${piece}##gear: a word before it, what it is`, stat: "dodge", range: [0.01, 0.025], on: ["chest", "legs", "boots", "belt", "cloak", ...JEWELS] },
    swift: { prefix: w`Swift`, stat: "haste", range: [0.02, 0.05], on: ["mainHand", "gloves"] },
    leeching: { suffix: w`of Leeching`, stat: "leech", range: [0.02, 0.05], on: ["mainHand", ...JEWELS] },
    vicious: { prefix: w`Vicious`, stat: "bleed", range: [0.05, 0.12], on: [...MELEE_WEAPONS, "bow", "gloves", "bracers"] },
    // (Less of an element's harm, or of every spell's: as a charm's wards, core/goods.js)
    salamander: { suffix: w`of the Salamander`, stat: "wardFire", range: [0.02, 0.05], on: ["chest", "cloak", "boots", "offHand", "quiver", ...JEWELS] },
    kelpie: { suffix: w`of the Kelpie`, stat: "wardWater", range: [0.02, 0.05], on: ["chest", "cloak", "legs", "head", ...JEWELS] },
    wyvern: { suffix: w`of the Wyvern`, stat: "wardAir", range: [0.02, 0.05], on: ["head", "cloak", "gloves", "bracers", "quiver", ...JEWELS] },
    mountain: { suffix: w`of the Mountain`, stat: "wardEarth", range: [0.02, 0.05], on: ["chest", "legs", "boots", "belt", "offHand", ...JEWELS] },
    warding: { suffix: w`of Warding`, stat: "wardMagic", range: [0.02, 0.05], on: ["head", "cloak", "belt", "spellward", ...JEWELS] },
});

/**
 * How many bonuses a piece of each make has rolled on it (`count`: [least, most]), and how much
 * stronger each is. How many, rolled (bonusCount): the fewer the likelier, the more a little
 * likelier the higher its level.
 */
export const ROLLS = Object.freeze({
    common: { count: [0, 0], strength: 1 },
    fine: { count: [1, 2], strength: 1 },
    masterwork: { count: [2, 3], strength: 1.25 },
    rare: { count: [2, 4], strength: 1.3 },
    veryRare: { count: [3, 4], strength: 1.4 },
    legendary: { count: [3, 5], strength: 1.5 },
});

/**
 * Levels (a piece's `level`: the might it was found or made for, core/might.js): from 1 to `most`;
 * one of the highest `span` times as strong as one of the first (its armour, its own bonus, those
 * rolled on it: levelFactor). How much likelier each bonus past a make's least is than the one
 * before it (bonusCount): `fewer` at the first level, `more` at the highest.
 */
export const LEVELS = Object.freeze({ most: 100, span: 2, fewer: 0.5, more: 0.8 });

/** A piece's level as kept: a whole number from 1 to LEVELS.most (one made before levels, 1). */
export const levelOf = (level) => (Number.isFinite(level) ? Math.max(1, Math.min(LEVELS.most, Math.round(level))) : 1);

/** How much stronger a piece of a level is than one of the first (1 to LEVELS.span). */
export const levelFactor = (level) => 1 + ((LEVELS.span - 1) * (levelOf(level) - 1)) / (LEVELS.most - 1);

/**
 * How likely each number of bonuses is on a piece of a make and level ([{ count, chance }]): from
 * the make's least to its most (ROLLS `count`), each as likely as the one before it times a share
 * (LEVELS: `fewer` at the first level, up to `more` at the highest), so the fewest are always the
 * likeliest.
 */
export function bonusCounts(quality, level = 1) {
    const [least, most] = (ROLLS[quality] ?? ROLLS.common).count;
    const step = LEVELS.fewer + ((LEVELS.more - LEVELS.fewer) * (levelOf(level) - 1)) / (LEVELS.most - 1);
    const weights = Array.from({ length: most - least + 1 }, (each, k) => pow(step, k));
    const total = weights.reduce((sum, weight) => sum + weight, 0);

    return weights.map((weight, k) => ({ count: least + k, chance: weight / total }));
}

/** How many bonuses a piece of a make and level has rolled on it (random.js random), as bonusCounts has it. */
export function bonusCount(quality, level, random) {
    const counts = bonusCounts(quality, level);
    let pick = random.next();

    return (counts.find(({ chance }) => (pick -= chance) < 0) ?? counts.at(-1)).count;
}

// A legendary piece's name of its own: a first half, and a second by what it is
const LEGEND = Object.freeze({
    first: ["Dawn", "Grim", "Storm", "Ember", "Frost", "Oath", "Night", "Sun", "Iron", "Blood", "Star", "Thorn", "Wyrm", "Ash", "Gold", "Raven"],
    weapon: ["fang", "bane", "brand", "song", "reaver", "keeper", "fall"],
    armour: ["ward", "guard", "mantle", "hide", "shell", "aegis", "wall"],
    jewel: ["heart", "eye", "tear", "band", "sigil", "star", "spark"],
});

/**
 * Each people's set (its uniform's pieces worn together): its name, and what it brings with
 * this many of them on (3 and 6).
 */
export const SETS = Object.freeze({
    human: { name: w`Kingdom's Guard`, bonus: { 3: { armor: 0.03 }, 6: { hp: 20, melee: 0.05 } } },
    elf: { name: w`Court Wardens`, bonus: { 3: { ranged: 0.08 }, 6: { stamina: 20, heal: 0.1 } } },
    darkElf: { name: w`Dominion's Shadow`, bonus: { 3: { stun: 0.15 }, 6: { spell: 0.1, melee: 0.05 } } },
    cat: { name: w`Pride of the Sun`, bonus: { 3: { stamina: 15 }, 6: { melee: 0.1, haggle: 0.05 } } },
    lizard: { name: w`Covenant Scales`, bonus: { 3: { hp: 15 }, 6: { heal: 0.15, armor: 0.03 } } },
    orc: { name: w`Horde Ironhide`, bonus: { 3: { melee: 0.08 }, 6: { hp: 25, stun: 0.1 } } },
});

/** The pieces that together pass for one of a people's soldiers (all of theirs). */
export const DISGUISE = Object.freeze(["head", "chest", "cloak"]);

/** A weapon's hands (1 or 2; none, 0). */
export const handsOf = (id) => GEAR[id]?.hands ?? 0;

/**
 * Whether a piece can go in the other hand with a weapon (GEAR ids; none: bare-handed, or
 * kicking in spiked boots): null, or why not ("twoHanded": the weapon takes both hands; "quiver":
 * a quiver goes only with a bow; "bow": a bow's other hand takes only a quiver; "ward": a wand's
 * takes only a mage's shield, a spellward).
 */
export function offHandFits(weapon, piece) {
    const def = GEAR[piece];

    if (!weapon) {
        return def?.withBow ? "quiver" : null;
    }

    if (GEAR[weapon]?.quiver) {
        return def?.withBow ? null : "bow";
    }

    if (def?.withBow) {
        return "quiver";
    }

    if (handsOf(weapon) >= 2) {
        return "twoHanded";
    }

    return GEAR[weapon]?.ward && def?.robust && !def.spells ? "ward" : null;
}

/** Whether a weapon leaves the other hand free for anything (false: it's greyed out, or a quiver's only). */
export const offHandFree = (weapon) => !weapon || handsOf(weapon) < 2;

// A seeded pick from a list (random.js random)
const pick = (random, list) => list[Math.floor(random.next() * list.length) % list.length];

/** The bonuses a piece of gear (a GEAR id) can have rolled on it (AFFIXES keys). */
export function affixesFor(id) {
    const { slot } = GEAR[id] ?? {};

    return Object.keys(AFFIXES).filter((key) => AFFIXES[key].on.includes(id) || AFFIXES[key].on.includes(slot));
}

// A bonus's value, rounded as it's shown (a whole percent, or a whole number)
const rounded = (stat, value) => (STATS[stat].share ? Math.round(value * 100) / 100 : Math.round(value));

/**
 * A piece of gear as it's made (random.js random), of a `level` (1 to LEVELS.most: the might it's
 * found or made for): { id, quality, level (past the first), people (a uniform's), bonuses
 * ({ stat: value }), affixes (AFFIXES keys, for its name), name (a legendary one's own), boost (a
 * shield's: how much of a blow it takes, rollBlock), effect (a legendary weapon's:
 * core/legendary.js) }. As many bonuses as its make and level roll (bonusCount; jewellery at least
 * one), each different, stronger the better made and the higher its level; two, a word before its
 * name and one after. A graded piece (`grade`, 0 to 1: core/rare.js UNIQUES `graded`), as many and
 * as strong as its grade has it. One that comes in several looks (GEAR `looks`: a mace's), one of
 * them (`look`), unless it's to look as its own (`looked`: false, a unique's: core/rare.js); one
 * that comes in designs (DESIGNS: a sword's, a kite or tower shield's), one of its `maker`'s (a
 * people's, a band's, the Order of the Bell's: whose make it is, the `people` it's made by or
 * found among unless said), none if they've none of their own: it looks as the game makes it.
 */
export function rollGear(id, quality = "common", random, { people = null, maker = people, level = 1, grade = null, looked = true } = {}) {
    const def = GEAR[id];
    const item = { id, quality };
    const at = levelOf(level);

    if (!def) {
        return item;
    }

    if (at > 1) {
        item.level = at;
    }

    if (def.uniform) {
        item.people = UNIFORM_PEOPLES.includes(people) ? people : "human";
    }

    const { strength, count: [fewest, most] } = ROLLS[quality] ?? ROLLS.common;
    // (A graded piece, core/rare.js UNIQUES `graded`: as many bonuses, and each as strong, as its
    // grade has it, the finest the most and the strongest, as much as the dice)
    const graded = Number.isFinite(grade) ? Math.max(0, Math.min(1, grade)) : null;
    const count = Math.max(graded === null ? bonusCount(quality, at, random) : fewest + Math.round(graded * (most - fewest)), def.jewel ? 1 : 0);
    const choices = affixesFor(id);
    const chosen = [];

    // (Each adding to something different; a masterwork's two a word before its name and one
    // after, if it can have both)
    for (let k = 0; k < count; k++) {
        const open = choices.filter((key) => !chosen.some((other) => AFFIXES[other].stat === AFFIXES[key].stat));
        const side = count === 2 ? open.filter((key) => Boolean(AFFIXES[key][k ? "suffix" : "prefix"])) : open;
        const from = side.length ? side : open;

        if (!from.length) {
            break;
        }

        chosen.push(pick(random, from));
    }

    if (chosen.length) {
        item.affixes = chosen;
        item.bonuses = Object.fromEntries(chosen.map((key) => {
            const { stat, range: [least, most] } = AFFIXES[key];

            const share = graded === null ? random.next() : (random.next() + graded) / 2;

            return [stat, rounded(stat, (least + share * (most - least)) * strength * levelFactor(at))];
        }));
    }

    // (A shield: how much of a blow it takes, as `boost`, a wand's is how much it strengthens
    // spells)
    if (def.robust) {
        item.boost = rollBlock(id, quality, random, at);
    }

    if (quality === "legendary") {
        const kind = def.slot === "mainHand" ? "weapon" : def.jewel ? "jewel" : "armour";

        item.name = `${pick(random, LEGEND.first)}${pick(random, LEGEND[kind])}`;
    }

    // (A legendary weapon: an effect of its own besides, one of those blows let loose:
    // core/legendary.js)
    if (quality === "legendary" && def.slot === "mainHand") {
        item.effect = pick(random, BLOW_EFFECTS);
    }

    // (Its look, the last thing rolled: what's rolled before it is as it was before maces had them;
    // a design, one of its maker's, none rolled if they've none)
    const looks = def.looks && looked ? (DESIGNS[id] ? (Object.hasOwn(DESIGNS[id], maker ?? "") ? DESIGNS[id][maker] : null) : def.looks) : null;

    if (looks?.length) {
        item.look = pick(random, looks);
    }

    return item;
}

/**
 * A piece's look (GEAR `looks`: one of them, its first if it has none, or none it can have: a
 * sword or shield made before they came in designs, the game's own), or null if it has no looks.
 */
export const gearLook = ({ id, look = null }) => (GEAR[id]?.looks ? (GEAR[id].looks.includes(look) ? look : GEAR[id].looks[0]) : null);

/**
 * The effect a piece has (core/legendary.js EFFECTS key), or null: its own, whatever it is, held
 * or worn (a legendary weapon's, rolled on it; a unique's, core/rare.js UNIQUES: a ring's, an
 * amulet's, a helm's...); or, a legendary weapon made before they had them, one of them as
 * `effectFor` has it (the same wherever it's asked).
 */
export function effectOf(item) {
    const slot = GEAR[item?.id]?.slot;

    if (!slot) {
        return null;
    }

    if (EFFECTS[item.effect]) {
        return item.effect;
    }

    return item.quality === "legendary" && slot === "mainHand" ? effectFor(item) : null;
}

/**
 * A piece's name: a legendary one's own ("Stormward"), or its make's words round what it is: a
 * word before it, its people's ("Orcish helm"), and one after ("Keen orcish helm of the Bear").
 * `follows`: as it stands after another word, its first letter small (progress.js itemLabel).
 */
export function gearName({ id, people = null, affixes = [], name = null }, { follows = false } = {}) {
    const def = GEAR[id];
    // (Its first letter: a capital, or small after another word, `follows`: "Fine orcish helm")
    const begun = (text) => (follows ? text.charAt(0).toLowerCase() : text.charAt(0).toUpperCase()) + text.slice(1);

    if (!def) {
        return follows ? begun(id) : id;
    }

    if (name) {
        return follows ? begun(name) : name;
    }

    const before = affixes.map((key) => AFFIXES[key]).find((affix) => affix?.prefix);
    const prefix = before?.prefix;
    const suffix = affixes.map((key) => AFFIXES[key]?.suffix).find(Boolean);
    const adjective = ADJECTIVES[people] ?? people;
    // (Each part set as it'll stand before it's worded, the whole one name: what's worded can't
    // be set in small letters or begun with a capital after)
    const own = people && def.uniform ? w`${prefix ? adjective.toLowerCase() : begun(adjective)} ${def.label.toLowerCase()}##a people's, a piece of gear` : prefix ? def.label.toLowerCase() : def.label;
    // (A word before it that's said with it, whole: AFFIXES `named`)
    const told = before?.named?.(own);
    const words = told ? (suffix ? w`${told} ${suffix}##gear: what it is, a word after` : told) : prefix && suffix ? w`${prefix} ${own} ${suffix}##gear: a word before it, what it is, a word after` : prefix ? w`${prefix} ${own}##gear: a word before it, what it is` : suffix ? w`${own} ${suffix}##gear: what it is, a word after` : own;

    return begun(words);
}

/**
 * What a piece does (as well made as it is: `power`, progress.js QUALITIES; and as high its level:
 * levelFactor): { stat: value }, its armour, its own bonus, and those rolled on it (rolled as
 * strong as its level already).
 */
export function statsOf({ id, bonuses = null, level = 1 }, made = 1) {
    const def = GEAR[id] ?? {};
    const power = made * levelFactor(level);
    const stats = {};
    const add = (stat, value) => {
        stats[stat] = (stats[stat] ?? 0) + value;
    };

    if (def.armor) {
        add("armor", def.armor * power);
    }

    for (const [stat, value] of Object.entries(def.bonus ?? {})) {
        add(stat, value * power);
    }

    for (const [stat, value] of Object.entries(bonuses ?? {})) {
        if (STATS[stat]) {
            add(stat, value);
        }
    }

    return stats;
}

/** How many of each people's uniform pieces are worn (a gear: slot to piece): { people: count }. */
export function setCounts(gear) {
    const counts = {};

    for (const piece of Object.values(gear)) {
        if (piece && GEAR[piece.id]?.uniform && piece.people) {
            counts[piece.people] = (counts[piece.people] ?? 0) + 1;
        }
    }

    return counts;
}

/** What the sets worn bring together: { stat: value }. */
export function setBonuses(gear) {
    const totals = {};

    for (const [people, count] of Object.entries(setCounts(gear))) {
        for (const [needed, bonus] of Object.entries(SETS[people]?.bonus ?? {})) {
            if (count >= Number(needed)) {
                for (const [stat, value] of Object.entries(bonus)) {
                    totals[stat] = (totals[stat] ?? 0) + value;
                }
            }
        }
    }

    return totals;
}

/** The people a player passes for (their uniform's helm, chest and cloak, all a people's), or null. */
export function disguiseOf(gear) {
    const peoples = DISGUISE.map((slot) => (GEAR[gear[slot]?.id]?.uniform ? gear[slot].people : null));

    return peoples[0] && peoples.every((people) => people === peoples[0]) ? peoples[0] : null;
}

/** Whether two pieces are alike (the same, made alike, as high a level, with the same bonuses, effect, grade and look): they stack. */
export function sameGear(a, b) {
    const bonuses = (item) => JSON.stringify(Object.entries(item.bonuses ?? {}).sort());

    return (a.people ?? null) === (b.people ?? null) && (a.name ?? null) === (b.name ?? null) && (a.unique ?? null) === (b.unique ?? null) && (a.grade ?? null) === (b.grade ?? null) && (a.look ?? null) === (b.look ?? null) && levelOf(a.level) === levelOf(b.level) && (a.effect ?? null) === (b.effect ?? null) && bonuses(a) === bonuses(b) && JSON.stringify(a.affixes ?? []) === JSON.stringify(b.affixes ?? []);
}
