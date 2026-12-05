// Spells: actions a character casts, rather than blows with its weapon (docs/MAGIC.md). The
// player chooses them on the action wheel (app/wheel.js).
//
// Magic is in schools: Healing (five spells, one for each tier), and Fire, Earth, Air and Water
// (seven each). Everyone can cast the first of each; each school grows with the spells of it
// that land (core/progress.js schools: its experience), and each tier it comes to is the next
// spell of it, stronger and slower to come round again. Stun and Hold are the Hexes skill's.
//
// Casting takes `castTime` (the character stands still, hands raised), then the spell lands. Each
// spell has a cooldown of its own (`cooldown`); and after casting any, none can be cast for
// SPELL_COOLDOWN.
//
// Pure data, no DOM: the battle (battle.js) casts them.

import { w } from "./words.js";

/** How long after casting a spell before any spell can be cast again (ms). */
export const SPELL_COOLDOWN = 1000;

/**
 * The schools of magic: what each is called, its spells from the first tier to the last, and
 * the experience (cast by cast) each tier's reached at. Each spell that lands brings its school
 * SPELL_XP for each tier of it (a tier 5 spell five times what a tier 1 does).
 */
export const SCHOOLS = Object.freeze({
    healing: { label: w`Healing`, tiers: ["vigor", "mendWounds", "detraumatize", "renewal", "astralHeal"], xp: [0, 150, 700, 2000, 5000] },
    fire: { label: w`Fire`, tiers: ["burn", "fireball", "burstflame", "immolate", "flamefill", "inferno", "hellfire"], xp: [0, 150, 700, 2000, 5000, 11000, 24000] },
    earth: { label: w`Earth`, tiers: ["rumble", "stoneCrush", "shatterstone", "engulf", "earthquake", "acidify", "disintegrate"], xp: [0, 150, 700, 2000, 5000, 11000, 24000] },
    air: { label: w`Air`, tiers: ["hurt", "dustgust", "shockbolt", "lightning", "thunderbolt", "tornado", "ionize"], xp: [0, 150, 700, 2000, 5000, 11000, 24000] },
    water: { label: w`Water`, tiers: ["blister", "waterbolt", "steamblast", "bloodboil", "iceblade", "putrify", "absoluteZero"], xp: [0, 150, 700, 2000, 5000, 11000, 24000] },
});

/** A school's experience from a spell of it landing: this for each tier of the spell. */
export const SPELL_XP = 8;

/**
 * How far a spell cast on someone reaches, unless it's said otherwise (squares): across a street
 * or a clearing, past where most are seen from (battle.js SIGHT; a spell's caster sees as far as
 * it reaches). Each third tier of an attack spell reaches `tiers` further; the Hexes and Fear,
 * `hexes` further.
 */
export const SPELL_REACH = Object.freeze({ reach: 16, tiers: 2, hexes: 2 });

// A spell of healing (castable on anyone: never taken as an attack)
const healing = (tier, label, settings) => ({ label, school: "healing", tier, target: "any", reach: SPELL_REACH.reach, ...settings });

// An attack spell of an element (on an enemy in sight and reach)
const attack = (school, tier, label, settings) => ({ label, school, tier, target: "enemy", reach: SPELL_REACH.reach + SPELL_REACH.tiers * Math.floor(tier / 3), ...settings });

/** How long a spell that lasts lasts, unless it's said otherwise (ms): five minutes. */
export const LASTING = 300000;

/** How long a ward lasts (ms): an hour (it was five minutes, as LASTING). */
export const WARDING = 3600000;

/** How long Evaluate lasts (ms): half an hour. */
export const EVALUATING = 30 * 60000;

/**
 * How long a creature called to a player's side (Summon) or raised from the dead (Zombify) stays
 * with them (ms): an hour (it was five minutes, as LASTING).
 */
export const COMPANY = 3600000;

/** What's left of what a ward's against (a share): 30% less. */
export const WARD = 0.7;

/**
 * How rare each tome is (TOMES): its weight when one's found or given, and what one sells for
 * (gold) at the adventurers' guild.
 */
export const TOME_RARITY = Object.freeze({
    common: { weight: 10, price: 60 },
    uncommon: { weight: 5, price: 120 },
    rare: { weight: 2, price: 300 },
});

// A spell learnt from a tome (of no school: it doesn't come with a school's growing), as rare as
// `rarity` is to find
const tome = (label, rarity, settings) => ({ label, tome: rarity, reach: SPELL_REACH.reach, castTime: 700, ...settings });

// A ward (a tome's): on oneself or anyone not an enemy, 30% less from what it's against for an
// hour (WARDING; as `ward` says: attack spells of those schools, `hits` of those natural attacks'
// elements, and those afflictions, both how much they hurt and how long they last)
const ward = (label, about, against) => tome(label, "common", { about, target: "friend", cooldown: 15000, lasts: WARDING, ward: { schools: [], elements: [], afflictions: [], looks: [], ...against } });

// A cure (a tome's): on anyone, friend or foe (never taken as an attack), ending an affliction
const cure = (label, about, ...kinds) => tome(label, "common", { about, target: "any", castTime: 500, cooldown: 6000, cures: kinds });

// A spell that grows as it's used (a tome's): its own experience (progress.js spellXp), each that
// lands SPELL_XP more, reaching each of five levels at these
export const GROWTH_XP = Object.freeze([0, 60, 200, 500, 1200]);

/**
 * Every spell: its name and what it does (`about`); its school and tier (for those of a school);
 * who it's cast on ("self", "any": anyone, friend or foe, or "enemy"); how long it takes to cast
 * (ms); how far it reaches (squares; whoever it's cast on must be in sight); its own cooldown
 * (ms); and what it does when it lands:
 *  - heal: [least, most] hit points back (a whole number rolled evenly between them), or `full`;
 *    `cures`: the afflictions it ends as well (core/afflictions.js kinds; "all" for every one);
 *  - damage: [least, most] hit points off (as strong as the caster's spell power), `area`: to
 *    every enemy of the caster's within so many metres of whoever it's cast on, `chain`: leaping
 *    on to so many more enemies near them (each hit at `falls` of the last), and what else it may
 *    do: `effect` (an affliction taking hold, `chance` of the time: its `kind` and `look`),
 *    `knockdown` or `stun` (ms), `stagger` (ms, as a blow's), and `hazard`: what it leaves on the
 *    ground round them a while (battle.js HAZARDS: its `kind`, `ms`, `radius` in metres);
 *  - blast (Explosion's): instead, a blast round them (battle.js #blast), `area` metres round,
 *    hurting every enemy of the caster's in it, the nearer its heart the more, and throwing them
 *    (`toss`: how far, times battle.js TOSS);
 *  - stun: stops the target for so many ms (Hexes);
 *  - `reaction`: how whoever's struck by it reacts (as a weapon's blow: characters/actions.js).
 * A spell that grows as it's used (`grows`: GROWTH_XP) does more at each of its five levels; for
 * Summon and Zombify, `company` is how many of what each brings can be at the caster's side at
 * once, at each level (host.js #companion).
 * Healing restores less as damage is dealt more: tier 1 of either is weak, as a new adventurer is.
 */
export const SPELLS = Object.freeze({
    // --- Healing: five tiers, each on anyone (friend, neutral or foe: it never starts a fight).
    // Each one past Vigor heals more at once, for an emergency, but no more over a fight than
    // Vigor does on its own (its cooldown the longer): cast all in turn, they heal about three
    // times what Vigor does, not five, so that three set on someone together are beaten by
    // fighting, stunning and healing, not by healing alone ---
    vigor: healing(1, w`Vigor`, { about: w`A breath of strength: heals a little.`, castTime: 500, cooldown: 4000, heal: [8, 12] }),
    mendWounds: healing(2, w`Mend Wounds`, { about: w`Knits cuts and bruises: heals a fair deal.`, castTime: 700, cooldown: 12000, heal: [16, 24] }),
    detraumatize: healing(3, w`Detraumatize`, { about: w`Soothes body and mind: heals well, and stops bleeding.`, castTime: 900, cooldown: 24000, heal: [28, 40], cures: ["bleed"] }),
    renewal: healing(4, w`Renewal`, { about: w`Renews the flesh: heals greatly, and purges poison, venom, sickness and bleeding.`, castTime: 1100, cooldown: 45000, heal: [45, 65], cures: ["bleed", "poison", "venom", "disease"] }),
    astralHeal: healing(5, w`Astral Heal`, { about: w`Light from beyond the stars: heals fully, and ends everything lingering.`, castTime: 1400, cooldown: 180000, full: true, cures: "all" }),

    // --- Fire: burning ---
    burn: attack("fire", 1, w`Burn`, { about: w`A lick of flame: may set them burning.`, castTime: 450, cooldown: 2500, damage: [9, 15], effect: { kind: "burn", chance: 0.2 }, reaction: "fire" }),
    fireball: attack("fire", 2, w`Fireball`, { about: w`A ball of fire: may set them burning.`, castTime: 600, cooldown: 3500, damage: [12, 18], effect: { kind: "burn", chance: 0.3 }, reaction: "fire" }),
    burstflame: attack("fire", 3, w`Burstflame`, { about: w`Fire bursting round them: burns all near.`, castTime: 700, cooldown: 5000, damage: [16, 24], area: 1.5, effect: { kind: "burn", chance: 0.35 }, reaction: "fire" }),
    immolate: attack("fire", 4, w`Immolate`, { about: w`Wreathes them in fire: sets them burning.`, castTime: 800, cooldown: 7000, damage: [20, 30], effect: { kind: "burn", chance: 1 }, reaction: "fire" }),
    flamefill: attack("fire", 5, w`Flamefill`, { about: w`Floods the ground round them with fire, that burns a while.`, castTime: 900, cooldown: 9000, damage: [26, 38], area: 2.2, effect: { kind: "burn", chance: 0.5 }, hazard: { kind: "fire", ms: 5000, radius: 2.2 }, reaction: "fire" }),
    inferno: attack("fire", 6, w`Inferno`, { about: w`A roaring inferno: everything near burns.`, castTime: 1000, cooldown: 12000, damage: [34, 50], area: 3, effect: { kind: "burn", chance: 0.6 }, stagger: 400, reaction: "fire" }),
    hellfire: attack("fire", 7, w`Hellfire`, { about: w`Fire from below: it falls on them and all round them, burning, throwing them down.`, castTime: 1200, cooldown: 16000, damage: [44, 62], area: 4, effect: { kind: "burn", chance: 1 }, knockdown: 900, hazard: { kind: "fire", ms: 6000, radius: 3 }, reaction: "fire" }),

    // --- Earth: stone and ground ---
    rumble: attack("earth", 1, w`Rumble`, { about: w`The ground shudders under them: may slow them.`, castTime: 450, cooldown: 2500, damage: [9, 15], effect: { kind: "slow", chance: 0.2, look: "rubble" }, reaction: "crush" }),
    stoneCrush: attack("earth", 2, w`Stone Crush`, { about: w`A stone slams into them, staggering them.`, castTime: 600, cooldown: 3500, damage: [12, 18], stagger: 500, reaction: "crush" }),
    shatterstone: attack("earth", 3, w`Shatterstone`, { about: w`Stone bursts into shards round them: they may bleed.`, castTime: 700, cooldown: 5000, damage: [16, 24], area: 1.5, effect: { kind: "bleed", chance: 0.3 }, reaction: "pierce" }),
    engulf: attack("earth", 4, w`Engulf`, { about: w`The earth rises round them and holds them back: they're slowed.`, castTime: 800, cooldown: 7000, damage: [20, 30], effect: { kind: "slow", chance: 1, look: "earth" }, reaction: "crush" }),
    earthquake: attack("earth", 5, w`Earthquake`, { about: w`The ground heaves: everyone near's thrown down.`, castTime: 900, cooldown: 9000, damage: [26, 38], area: 3, knockdown: 1200, reaction: "crush" }),
    acidify: attack("earth", 6, w`Acidify`, { about: w`Acid wells up round them, eating at them, and pools there a while.`, castTime: 1000, cooldown: 12000, damage: [34, 50], area: 2, effect: { kind: "poison", chance: 1, look: "acid" }, hazard: { kind: "acid", ms: 5000, radius: 2 }, reaction: "arcane" }),
    disintegrate: attack("earth", 7, w`Disintegrate`, { about: w`Unmakes them: a beam that grinds flesh and stone to dust, and all near it.`, castTime: 1200, cooldown: 16000, damage: [48, 66], area: 1.5, stagger: 600, reaction: "crush" }),

    // --- Air: wind and lightning ---
    hurt: attack("air", 1, w`Hurt`, { about: w`A cutting gust.`, castTime: 400, cooldown: 2500, damage: [9, 15], reaction: "slash" }),
    dustgust: attack("air", 2, w`Dustgust`, { about: w`A gust full of grit: may blind them a moment.`, castTime: 550, cooldown: 3500, damage: [12, 18], stun: 500, stunChance: 0.35, reaction: "arcane" }),
    shockbolt: attack("air", 3, w`Shockbolt`, { about: w`A crackling bolt: may stun them.`, castTime: 600, cooldown: 5000, damage: [16, 24], stun: 900, stunChance: 0.4, reaction: "arcane" }),
    lightning: attack("air", 4, w`Lightning`, { about: w`Lightning that leaps on to two more foes near them.`, castTime: 700, cooldown: 7000, damage: [20, 30], chain: 2, falls: 0.7, reaction: "arcane" }),
    thunderbolt: attack("air", 5, w`Thunderbolt`, { about: w`A thunderbolt that throws them down.`, castTime: 900, cooldown: 9000, damage: [26, 38], knockdown: 1000, reaction: "arcane" }),
    tornado: attack("air", 6, w`Tornado`, { about: w`A whirlwind round them: everyone near's lifted and tossed.`, castTime: 1000, cooldown: 12000, damage: [34, 50], area: 3, stun: 1200, stunChance: 1, reaction: "arcane" }),
    ionize: attack("air", 7, w`Ionize`, { about: w`The air itself turns to lightning: it leaps from foe to foe, stunning them.`, castTime: 1200, cooldown: 16000, damage: [44, 62], area: 2, chain: 4, falls: 0.8, stun: 800, stunChance: 1, reaction: "arcane" }),

    // --- Water: scalding, bleeding, freezing, rotting ---
    blister: attack("water", 1, w`Blister`, { about: w`Scalding water: may leave them burning.`, castTime: 450, cooldown: 2500, damage: [9, 15], effect: { kind: "burn", chance: 0.15, look: "scald" }, reaction: "arcane" }),
    waterbolt: attack("water", 2, w`Waterbolt`, { about: w`A bolt of water that sends them reeling.`, castTime: 600, cooldown: 3500, damage: [12, 18], stagger: 500, reaction: "punch" }),
    steamblast: attack("water", 3, w`Steamblast`, { about: w`A blast of steam round them: it scalds all near.`, castTime: 700, cooldown: 5000, damage: [16, 24], area: 1.5, effect: { kind: "burn", chance: 0.4, look: "scald" }, reaction: "arcane" }),
    bloodboil: attack("water", 4, w`Bloodboil`, { about: w`Their blood boils in them: they bleed.`, castTime: 800, cooldown: 7000, damage: [20, 30], effect: { kind: "bleed", chance: 1 }, reaction: "arcane" }),
    iceblade: attack("water", 5, w`Iceblade`, { about: w`A blade of ice: it chills them, slowing them.`, castTime: 900, cooldown: 9000, damage: [26, 38], effect: { kind: "slow", chance: 1, look: "frost" }, reaction: "slash" }),
    putrify: attack("water", 6, w`Putrify`, { about: w`Foul water that rots: sickens everyone near, and lies there festering a while.`, castTime: 1000, cooldown: 12000, damage: [34, 50], area: 2, effect: { kind: "disease", chance: 1 }, hazard: { kind: "rot", ms: 6000, radius: 2 }, reaction: "arcane" }),
    absoluteZero: attack("water", 7, w`Absolute Zero`, { about: w`Cold beyond cold: everyone near's frozen solid, then slowed.`, castTime: 1200, cooldown: 16000, damage: [44, 62], area: 3, stun: 1500, stunChance: 1, effect: { kind: "slow", chance: 1, look: "frost" }, reaction: "arcane" }),

    // --- Hexes (the Hexes skill: core/progress.js). On a boss a stun lasts half as long, and each
    // one within 20 s of the last half as long again (battle.js STUNS) ---
    stun: { label: w`Stun`, about: w`Stuns an enemy a few moments. A boss only half as long, and less each time.`, target: "enemy", castTime: 400, reach: SPELL_REACH.reach + SPELL_REACH.hexes, cooldown: 5000, stun: 3000 },
    hold: { label: w`Hold`, about: w`Holds an enemy fast a good while. A boss only half as long, and less each time.`, target: "enemy", castTime: 600, reach: SPELL_REACH.reach + SPELL_REACH.hexes, cooldown: 6000, stun: 6000, like: "stun" },

    // --- Learnt from tomes (each once found or given: progress.js TOMES) ---
    // Wards: on oneself or a friend, an hour (WARDING)
    resistFire: ward(w`Resist Fire`, w`Wards against fire, an hour: 30% less from fire spells and flames, and burning ends sooner and hurts less.`, { schools: ["fire"], elements: ["fire"], afflictions: ["burn"] }),
    resistWater: ward(w`Resist Water`, w`Wards against water and ice, an hour: 30% less from water spells, scalding and frost, and chills end sooner.`, { schools: ["water"], elements: ["water"], looks: ["frost", "scald"] }),
    resistAir: ward(w`Resist Air`, w`Wards against wind and lightning, an hour: 30% less from air spells, and stuns from them end sooner.`, { schools: ["air"], elements: ["air"] }),
    resistEarth: ward(w`Resist Earth`, w`Wards against stone and soil, an hour: 30% less from earth spells, and roots and rubble hold them less long.`, { schools: ["earth"], elements: ["earth"], looks: ["roots", "rubble", "earth", "acid"] }),
    resistMagic: ward(w`Resist Magic`, w`Wards against all magic, an hour: 30% less from every spell, curses and wisps' bolts, and hexes hold less long.`, { schools: ["fire", "water", "air", "earth", "magic"], elements: ["magic"], afflictions: ["wither"] }),
    resistPoison: ward(w`Resist Poison`, w`Wards against venom, an hour: poison and a black widow's venom hurt 30% less, and end sooner.`, { afflictions: ["poison", "venom"] }),
    resistDisease: ward(w`Resist Disease`, w`Wards against sickness, an hour: disease hurts 30% less, and ends sooner.`, { afflictions: ["disease"] }),

    // Cures: on anyone
    curePoison: cure(w`Cure Poison`, w`Draws the venom out: ends poisoning, and a black widow's venom, on anyone.`, "poison", "venom"),
    cureSickness: cure(w`Cure Disease`, w`Purges a sickness: ends disease, on anyone.`, "disease"),
    liftCurse: cure(w`Lift Curse`, w`Breaks a curse: ends withering, on anyone.`, "wither"),
    quench: cure(w`Quench`, w`Puts out the flames: ends burning, on anyone.`, "burn"),
    staunch: cure(w`Staunch`, w`Closes a wound: ends bleeding, on anyone.`, "bleed"),
    unbind: cure(w`Unbind`, w`Frees the limbs: ends being slowed (webs, roots, frost), on anyone.`, "slow"),
    embolden: tome(w`Embolden`, "common", { about: w`Courage: ends Fear, on anyone.`, target: "any", castTime: 500, cooldown: 6000, cures: ["fear"] }),

    // Wonders
    zombify: tome(w`Zombify`, "uncommon", { about: w`Raises an enemy fallen in the last half minute near you to follow you and fight for you, an hour. One at a time at first; the more you use it, the more at once, up to five (the oldest let go for a new one). Needs a grimoire in hand.`, target: "corpse", needs: "grimoire", castTime: 1200, cooldown: 30000, lasts: COMPANY, grows: true, company: [1, 2, 3, 4, 5] }),
    teleport: tome(w`Teleport`, "uncommon", { about: w`Takes you in an instant to somewhere, anywhere, in the world. Those with you are left behind.`, target: "self", castTime: 1500, cooldown: 60000 }),
    swole: tome(w`Swole`, "uncommon", { about: w`Strength swelling in you: running and fighting take a quarter of the breath, five minutes.`, target: "self", castTime: 600, cooldown: 30000, lasts: LASTING, stamina: 0.25 }),
    reflect: tome(w`Reflect`, "uncommon", { about: w`A barrier round you turning a fifth of every blow and spell back on whoever dealt it, five minutes. Needs a wand in hand.`, target: "self", needs: "wand", castTime: 800, cooldown: 30000, lasts: LASTING, reflect: 0.2 }),
    invisibility: tome(w`Invisibility`, "rare", { about: w`Unseen, five minutes, or till you strike, cast, talk, trade or use anything: most won't see you at all, the mightiest may, the longer you're near them.`, target: "self", castTime: 1000, cooldown: 60000, lasts: LASTING }),
    wordOfRecall: tome(w`Word of Recall`, "uncommon", { about: w`Takes you in an instant to the door of the nearest temple. Those with you are left behind. Needs a grimoire in hand.`, target: "self", needs: "grimoire", castTime: 2000, cooldown: 60000 }),
    wizardsWalk: tome(w`Wizard's Walk`, "rare", { about: w`Walk the world's paths in a step: to anywhere on the map you've uncovered. Those with you are left behind. Needs a wand in hand.`, target: "place", needs: "wand", castTime: 1200, cooldown: 300000 }),
    summon: tome(w`Summon`, "common", { about: w`Calls a creature of these parts to your side to fight with you, an hour, as strong as you are. One at a time at first; the more you use it, the more at once, up to five (the oldest let go for a new one). Or calls another player (of a people not your enemy) to you, if they'll come.`, target: "summon", castTime: 1500, cooldown: 60000, lasts: COMPANY, grows: true, company: [1, 2, 3, 4, 5] }),
    levitate: tome(w`Levitate`, "common", { about: w`Float a hand's breadth above the ground, five minutes: nothing on it (traps, pools, fire) touches you.`, target: "self", castTime: 600, cooldown: 20000, lasts: LASTING }),
    fear: tome(w`Fear`, "uncommon", { about: w`Terror: an enemy runs blindly away, ten seconds (half that cast on them again soon after; a third time, nothing). The mighty may shrug it off; the unique always do.`, target: "enemy", castTime: 500, cooldown: 8000, reach: SPELL_REACH.reach + SPELL_REACH.hexes, flee: 10000 }),
    // (Not learnt: cast with the Prismatic sigil whole, the four elements' chains cast through,
    // and only then: core/prismatic.js)
    prismatic: { label: w`Prismatic Destruction`, about: w`The four elements at once, on an enemy and every foe within eight metres of them: it kills them, all but the mightiest (a dungeon's boss, an elite, a seat's ruler, one of the perilous places' own, a player), who lose three quarters of their whole health. Cast with the Prismatic sigil whole, the four elements' chains cast through.`, target: "enemy", reach: SPELL_REACH.reach + 2 * SPELL_REACH.tiers, castTime: 1500, cooldown: SPELL_COOLDOWN, area: 8, prismatic: true, knockdown: 1500, reaction: "arcane", like: "stun" },
    // (Nor these: each cast with its element's piece of the sigil just earned, spending the sigil,
    // a quarter of Prismatic Destruction: core/prismatic.js PRISMATIC, battle.js. Each struck loses
    // a quarter of their whole health, the mightiest three sixteenths, or as much as the element's
    // last spell would deal them, whichever's more; each thrown down, and more, its element's way)
    prismaticFire: { label: w`Prismatic Fire`, about: w`Fire's piece of the Prismatic sigil let loose: on an enemy and every foe within four metres of them, past wards and shields, each losing a quarter of their whole health (the mightiest, three sixteenths), or as much as Hellfire would deal them, whichever's more; thrown down, set burning, the ground left aflame. Cast with fire's piece of the sigil just earned, spending the sigil.`, target: "enemy", reach: SPELL_REACH.reach + 2 * SPELL_REACH.tiers, castTime: 1500, cooldown: SPELL_COOLDOWN, area: 4, prismatic: "fire", knockdown: 1500, effect: { kind: "burn", chance: 1 }, hazard: { kind: "fire", ms: 6000, radius: 4 }, reaction: "fire", like: "fire" },
    prismaticEarth: { label: w`Prismatic Earth`, about: w`Earth's piece of the Prismatic sigil let loose: on an enemy and every foe within four metres of them, past wards and shields, each losing a quarter of their whole health (the mightiest, three sixteenths), or as much as Disintegrate would deal them, whichever's more; thrown down and kept down twice as long. Cast with earth's piece of the sigil just earned, spending the sigil.`, target: "enemy", reach: SPELL_REACH.reach + 2 * SPELL_REACH.tiers, castTime: 1500, cooldown: SPELL_COOLDOWN, area: 4, prismatic: "earth", knockdown: 3000, stagger: 1500, reaction: "crush", like: "earth" },
    prismaticAir: { label: w`Prismatic Air`, about: w`Air's piece of the Prismatic sigil let loose: on an enemy and every foe within four metres of them, leaping on to four more beyond, past wards and shields, each losing a quarter of their whole health (the mightiest, three sixteenths), or as much as Ionize would deal them, whichever's more, a little less each leap; thrown down and stunned. Cast with air's piece of the sigil just earned, spending the sigil.`, target: "enemy", reach: SPELL_REACH.reach + 2 * SPELL_REACH.tiers, castTime: 1500, cooldown: SPELL_COOLDOWN, area: 4, prismatic: "air", knockdown: 1500, chain: 4, falls: 0.8, stun: 1500, reaction: "arcane", like: "air" },
    prismaticWater: { label: w`Prismatic Water`, about: w`Water's piece of the Prismatic sigil let loose: on an enemy and every foe within four metres of them, past wards and shields, each losing a quarter of their whole health (the mightiest, three sixteenths), or as much as Absolute Zero would deal them, whichever's more; thrown down, frozen solid three seconds, then slowed. Cast with water's piece of the sigil just earned, spending the sigil.`, target: "enemy", reach: SPELL_REACH.reach + 2 * SPELL_REACH.tiers, castTime: 1500, cooldown: SPELL_COOLDOWN, area: 4, prismatic: "water", knockdown: 1500, stun: 3000, effect: { kind: "slow", chance: 1, look: "frost" }, reaction: "arcane", like: "water" },
    explosion: tome(w`Explosion`, "rare", { about: w`A blast of fire round an enemy: every foe within four metres is hurt (the nearer, the worse) and thrown through the air, and is a few moments getting up. It never hurts or throws you or your allies.`, target: "enemy", castTime: 1400, cooldown: 20000, damage: [20, 32], area: 4, blast: { toss: 1.5 }, reaction: "crush" }),
    polymorph: tome(w`Polymorph`, "rare", { about: w`Turns a creature into another of the world's creatures, any at all, at full strength and as mighty as that kind can be: a gamble. The mighty may resist; the unique, elites and a dungeon's bosses can't be changed.`, target: "enemy", castTime: 900, cooldown: 20000 }),
    attraction: tome(w`Attraction`, "uncommon", { about: w`A puff of smoke, and out of it one of the creatures of these parts.`, target: "self", castTime: 800, cooldown: 30000 }),
    inertialBarrier: tome(w`Inertial Barrier`, "uncommon", { about: w`A barrier against blows and arrows: a quarter less from them, five minutes. No help against spells.`, target: "friend", castTime: 700, cooldown: 20000, lasts: LASTING, physical: 0.75 }),
    // (How strong each foe seen is, over its head: core/might.js powerOf, app/hud.js)
    evaluate: tome(w`Evaluate`, "common", { about: w`Sizes up your foes, half an hour: over each one's head, its power (0 to 100, on the scale of your might), coloured by how a fight with it would go for you.`, target: "friend", castTime: 700, cooldown: 15000, lasts: EVALUATING }),
    surge: tome(w`Surge`, "uncommon", { about: w`Fighting fury: blows and arrows 30% stronger, but everything hurts you 15% more, two minutes.`, target: "self", castTime: 500, cooldown: 60000, lasts: 120000, might: 1.3, exposed: 1.15 }),
    pacify: tome(w`Pacify`, "uncommon", { about: w`Calms an enemy: it's no longer hostile to you (till you strike it). The mighty may resist; the unique can't be calmed.`, target: "enemy", castTime: 800, cooldown: 15000 }),
    vampirism: tome(w`Vampirism`, "uncommon", { about: w`Draws the life out of an enemy into you: the more you use it, the more it draws.`, target: "enemy", castTime: 700, cooldown: 6000, grows: true, drain: [[6, 10], [9, 14], [13, 19], [18, 26], [24, 34]] }),
    dodge: tome(w`Dodge`, "uncommon", { about: w`Quick as a cat: a chance to slip every blow and spell, five minutes; from one in ten, as you use it, to one in four.`, target: "self", castTime: 500, cooldown: 30000, lasts: LASTING, grows: true, dodge: [0.1, 0.14, 0.18, 0.22, 0.25] }),
    light: tome(w`Light`, "common", { about: w`A globe of light over your shoulder, fifteen minutes: the dark round you as bright as day (12 m), to see by and be seen. Cast again to put it out.`, target: "self", castTime: 500, cooldown: 3000, lasts: 15 * 60000, price: 10 }),
    poison: tome(w`Poison`, "common", { about: w`Poisons an enemy: it hurts them every moment or two, a while; the more you use it, the worse.`, target: "enemy", castTime: 500, cooldown: 5000, grows: true, venom: [2, 3, 4, 5, 7] }),
});

/** The spells learnt from tomes, by their ids. */
export const TOMES = Object.freeze(Object.keys(SPELLS).filter((id) => SPELLS[id].tome));

/**
 * The first spell of each element's school (Burn, Rumble, Hurt, Blister): not known to begin with,
 * but learnt from its tome, sold at any adventurers' guild (progress.js SHOPS), which opens the
 * school: its later spells come as it grows (progress.js known).
 */
export const ELEMENT_TOMES = Object.freeze(Object.keys(SCHOOLS).filter((school) => school !== "healing").map((school) => SCHOOLS[school].tiers[0]));

/** What an element's tome costs at the adventurers' guild (gold). */
export const ELEMENT_TOME_PRICE = 25;

/**
 * The tomes every adventurers' guild sells besides the elements' (progress.js SHOPS): Light's, for
 * the dark (the terrain plan's M7e, §9 Day and night).
 */
export const GUILD_TOMES = Object.freeze(["light"]);

/** The thing (progress.js ITEMS id) that's a spell's tome: "tomeFear" for Fear. */
export const tomeOf = (spell) => `tome${spell[0].toUpperCase()}${spell.slice(1)}`;

/** A tome's spell, found or given (random.js random): any, each as likely as its rarity has it. */
export const rollTome = (random) => random.pickWeighted(TOMES, (id) => TOME_RARITY[SPELLS[id].tome].weight);

/** Spells known by other names before (a wheel kept from then). */
export const RENAMED = Object.freeze({ heal: "vigor", greaterHeal: "mendWounds" });

/**
 * The spell a spell looks as (its school; or itself, or the one it's a greater form of; a tome's,
 * as healing if it's a kindness, as a hex if it's cast at an enemy).
 */
export const lookOf = (id) => SPELLS[id]?.like ?? (SPELLS[id]?.school === "healing" ? "heal" : SPELLS[id]?.tome ? (SPELLS[id].target === "enemy" ? "stun" : "heal") : (SPELLS[id]?.school ?? id));

/** How much a heal restores: a whole number from its least to its most, each as likely. */
export function rollHeal(spell, random) {
    return random.int(spell.heal[0], spell.heal[1]);
}

/** How much an attack spell does, before the caster's power: a whole number from its least to its most. */
export function rollSpell(spell, random) {
    return random.int(spell.damage[0], spell.damage[1]);
}

/** A school's tier for so much experience in it (1 at least). */
export function tierAt(school, xp) {
    return SCHOOLS[school].xp.filter((at) => xp >= at).length;
}

/** Why a spell can't be cast, for people: the reasons battle.cast() gives. */
export const CAST_FAILURES = Object.freeze({
    cooldown: w`Not ready yet`,
    lifeless: w`Nothing there to cast on`,
    busy: w`Can't cast right now`,
    healthy: w`Already at full health`,
    range: w`Out of range`,
    sight: w`Something's in the way`,
    dark: w`Out of range in the dark`,
    friendly: w`Not something to cast that on`,
    uncursed: w`Nothing there for it to cure`,
    wand: w`Needs a wand in hand`,
    grimoire: w`Needs a grimoire in hand`,
    corpse: w`No one fallen near enough`,
    hostile: w`Not on an enemy`,
    unread: w`Not learnt yet: its tome's sold at any adventurers' guild`,
    sigil: w`Nothing in the Prismatic sigil to cast: an element's spells cast in order, first to last, earn its piece`,
});

/** A spell that grows's level (1 to 5) for so much experience in it. */
export const growthAt = (xp) => GROWTH_XP.filter((at) => xp >= at).length;
