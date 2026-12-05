// The specialist shops' goods (docs/WAR.md *Shops*): an alchemist's draughts, elixirs and oils, an
// occult scriptorium's spell scrolls, and the charms carried for luck, sold there and at the
// Mystic Emporium. Each is one of progress.js ITEMS, as gear and the guild's draughts are.
//
// How rare each is (`rarity`, a progress.js QUALITIES make: the colour it's shown in, and which
// shops keep it) is its own: a draught or a scroll is only ever as it was made. A charm comes in
// every make, as gear does, the better made the stronger (CHARM_GRADE), and with more goods
// rolled on it besides (rollCharm).
//
// Pure, no DOM.

import { bonusCount, levelFactor, levelOf, ROLLS } from "./gear.js";
import { SCHOOLS, SPELLS } from "./spells.js";
import { w } from "./words.js";

// A boon in a bottle (host.js #use: on the drinker a while, one of each at a time)
const boon = (id, label, ms, effect) => ({ boon: { id, label, ms, ...effect } });

const MINUTES = 60000;

/**
 * The alchemist's brews: healing draughts stronger than the guild's, stamina draughts (breath back
 * at once, as a healing draught heals: a common one, and a greater and a superior), a draught of
 * endurance, the
 * elixirs (a boon to blows, shots, spells, armour or healing a while), the warding elixirs (a
 * ward's spell in a bottle, half an hour: spells.js resistFire...), a phial of shadows
 * (Invisibility, a minute), a glowcap draught (Light, a quarter of an hour), oils for a blade
 * (or arrows): each blow or shot a while likely to leave burning, frost or venom on what it hits;
 * and the rarest, an alchemist's daily special: an Elixir of Heroes, a phoenix draught.
 */
export const BREWS = Object.freeze({
    greaterPotion: { label: w`Greater healing draught`, about: w`Heals 60 hit points.`, use: { heal: 60 }, price: 45, rarity: "fine", colour: "#d8203a" },
    superiorPotion: { label: w`Superior healing draught`, about: w`Heals 150 hit points.`, use: { heal: 150 }, price: 120, rarity: "masterwork", colour: "#ff3a5a" },
    staminaDraught: { label: w`Stamina draught`, about: w`Gives you back 40 stamina, at once.`, use: { stamina: 40 }, price: 10, rarity: "common", colour: "#d87414" },
    greaterStaminaDraught: { label: w`Greater stamina draught`, about: w`Gives you back 100 stamina, at once.`, use: { stamina: 100 }, price: 30, rarity: "fine", colour: "#ec8a1c" },
    superiorStaminaDraught: { label: w`Superior stamina draught`, about: w`Fills your stamina, at once.`, use: { stamina: 1000 }, price: 75, rarity: "masterwork", colour: "#ffad3a" },
    enduranceDraught: { label: w`Draught of Endurance`, about: w`Your breath comes back half again as fast, ten minutes.`, use: boon("endurance", w`Enduring`, 10 * MINUTES, { recoveryTimes: 1.6 }), price: 30, rarity: "fine", colour: "#e8a020" },
    elixirOfStrength: { label: w`Elixir of Strength`, about: w`Your blows 15% stronger, ten minutes.`, use: boon("strength", w`Strength`, 10 * MINUTES, { melee: 0.15 }), price: 55, rarity: "fine", colour: "#c83a1a" },
    elixirOfTheHawk: { label: w`Elixir of the Hawk`, about: w`Your shots 15% stronger, ten minutes.`, use: boon("hawk", w`Hawk-eyed`, 10 * MINUTES, { ranged: 0.15 }), price: 55, rarity: "fine", colour: "#d8c040" },
    elixirOfSorcery: { label: w`Elixir of Sorcery`, about: w`Your spells 15% stronger, ten minutes.`, use: boon("sorcery", w`Sorcery`, 10 * MINUTES, { spell: 0.15 }), price: 65, rarity: "masterwork", colour: "#7a4ae8" },
    elixirOfIronskin: { label: w`Elixir of Ironskin`, about: w`Your skin as hard as mail: 5% more armour, ten minutes.`, use: boon("ironskin", w`Ironskin`, 10 * MINUTES, { armor: 0.05 }), price: 65, rarity: "masterwork", colour: "#8a9aa8" },
    elixirOfMending: { label: w`Elixir of Mending`, about: w`Your healing 20% stronger, ten minutes.`, use: boon("mending", w`Mending`, 10 * MINUTES, { heal: 0.2 }), price: 50, rarity: "fine", colour: "#3ad06a" },
    elixirOfFireWarding: { label: w`Elixir of Fire Warding`, about: w`Resist Fire's ward on you, half an hour.`, use: { ward: "resistFire", ms: 30 * MINUTES }, price: 35, rarity: "fine", colour: "#ff6a1a" },
    elixirOfFrostWarding: { label: w`Elixir of Frost Warding`, about: w`Resist Water's ward on you, half an hour.`, use: { ward: "resistWater", ms: 30 * MINUTES }, price: 35, rarity: "fine", colour: "#4ab0ff" },
    elixirOfStormWarding: { label: w`Elixir of Storm Warding`, about: w`Resist Air's ward on you, half an hour.`, use: { ward: "resistAir", ms: 30 * MINUTES }, price: 35, rarity: "fine", colour: "#c8e8ff" },
    elixirOfStoneWarding: { label: w`Elixir of Stone Warding`, about: w`Resist Earth's ward on you, half an hour.`, use: { ward: "resistEarth", ms: 30 * MINUTES }, price: 35, rarity: "fine", colour: "#a8804a" },
    elixirOfSpellWarding: { label: w`Elixir of Spell Warding`, about: w`Resist Magic's ward on you, half an hour.`, use: { ward: "resistMagic", ms: 30 * MINUTES }, price: 70, rarity: "masterwork", colour: "#b07cff" },
    elixirOfVenomWarding: { label: w`Elixir of Venom Warding`, about: w`Resist Poison's ward on you, half an hour.`, use: { ward: "resistPoison", ms: 30 * MINUTES }, price: 30, rarity: "fine", colour: "#6ab018" },
    elixirOfPlagueWarding: { label: w`Elixir of Plague Warding`, about: w`Resist Disease's ward on you, half an hour.`, use: { ward: "resistDisease", ms: 30 * MINUTES }, price: 30, rarity: "fine", colour: "#a8b04a" },
    phialOfShadows: { label: w`Phial of Shadows`, about: w`Unseen a minute, or till you strike, cast, talk, trade or use anything (Invisibility's).`, use: { buff: "invisibility", ms: MINUTES }, price: 150, rarity: "rare", colour: "#2a2a3a" },
    glowcapDraught: { label: w`Glowcap draught`, about: w`A globe of light over your shoulder, a quarter of an hour (Light's).`, use: { buff: "light", ms: 15 * MINUTES }, price: 12, rarity: "common", colour: "#e8f0a0" },
    fireOil: { label: w`Fire oil`, about: w`Rubbed on your weapon: a blow or shot in four may set them burning, five minutes. One oil at a time.`, use: boon("fireOil", w`Fire oil`, 5 * MINUTES, { oil: { kind: "burn", chance: 0.25 } }), price: 40, rarity: "fine", colour: "#ff8a2a", oil: true },
    frostOil: { label: w`Frost oil`, about: w`Rubbed on your weapon: a blow or shot in four may chill them, slowing them, five minutes. One oil at a time.`, use: boon("frostOil", w`Frost oil`, 5 * MINUTES, { oil: { kind: "slow", look: "frost", chance: 0.25 } }), price: 40, rarity: "fine", colour: "#9ad8ff", oil: true },
    venomOil: { label: w`Venom oil`, about: w`Rubbed on your weapon: a blow or shot in four may poison them, five minutes. One oil at a time.`, use: boon("venomOil", w`Venom oil`, 5 * MINUTES, { oil: { kind: "poison", chance: 0.25 } }), price: 40, rarity: "fine", colour: "#7ac030", oil: true },
    // (The rarest: an alchemist's daily special)
    elixirOfHeroes: { label: w`Elixir of Heroes`, about: w`Your blows, shots, spells and healing 20% stronger, a quarter of an hour.`, use: boon("heroes", w`Heroic`, 15 * MINUTES, { melee: 0.2, ranged: 0.2, spell: 0.2, heal: 0.2 }), price: 380, rarity: "veryRare", colour: "#ffd040" },
    phoenixDraught: { label: w`Phoenix draught`, about: w`All your hurts healed and your breath back, at once.`, use: { heal: 1000, stamina: 1000 }, price: 650, rarity: "legendary", colour: "#ff7a1a" },
});

/**
 * Carried charms: each does its good (STATS: gear.js) while it's in the pack, the best made of a
 * kind counting, never two alike. A common one's as `charm` has it, a better made one the more
 * (CHARM_GRADE). Some add to what gear can (blows, shots, spells, hit points, healing,
 * haggling), some to what only a charm can: the gold found on the fallen (`fortune`), how little
 * running tires (`endurance`), and how much less an element's spells and blows hurt (`wardFire`,
 * `wardWater`, `wardAir`, `wardEarth`; every spell, `wardMagic`). A fine one or better has more
 * goods rolled on it as it's made (rollCharm), most likely those that suit it (`kin`).
 */
export const CHARMS = Object.freeze({
    rabbitsFoot: { label: w`Rabbit's foot`, about: w`Luck in a bargain.`, charm: { haggle: 0.03 }, kin: ["fortune", "endurance", "stamina"], price: 50, look: "foot" },
    luckyCoin: { label: w`Lucky coin`, about: w`More gold found on the fallen.`, charm: { fortune: 0.08 }, kin: ["haggle", "wardMagic", "hp"], price: 70, look: "coin" },
    wolfTooth: { label: w`Wolf-tooth charm`, about: w`A hunter's bite in your blows.`, charm: { melee: 0.03 }, kin: ["hp", "stamina", "endurance"], price: 70, look: "tooth" },
    hawkFeather: { label: w`Hawk-feather charm`, about: w`A hawk's eye for your shots.`, charm: { ranged: 0.03 }, kin: ["endurance", "wardAir", "stamina"], price: 70, look: "feather" },
    moonstone: { label: w`Moonstone charm`, about: w`Your spells a little stronger.`, charm: { spell: 0.03 }, kin: ["heal", "wardMagic", "wardWater"], price: 80, look: "moonstone" },
    oakHeart: { label: w`Heart of oak`, about: w`A sliver of an old oak's heart: more hit points.`, charm: { hp: 8 }, kin: ["heal", "wardEarth", "stamina"], price: 60, look: "oak" },
    swiftwind: { label: w`Swiftwind charm`, about: w`Running tires you less.`, charm: { endurance: 0.12 }, kin: ["stamina", "ranged", "wardAir"], price: 60, look: "whistle" },
    saintsToken: { label: w`Saint's token`, about: w`Your healing a little stronger.`, charm: { heal: 0.05 }, kin: ["hp", "wardMagic", "spell"], price: 60, look: "token" },
    emberStone: { label: w`Ember stone`, about: w`Fire hurts you a little less.`, charm: { wardFire: 0.08 }, kin: ["wardEarth", "stamina", "melee"], price: 65, look: "ember" },
    rimeStone: { label: w`Rime stone`, about: w`Water and frost hurt you a little less.`, charm: { wardWater: 0.08 }, kin: ["wardAir", "hp", "endurance"], price: 65, look: "rime" },
    stormGlass: { label: w`Storm glass`, about: w`Wind and lightning hurt you a little less.`, charm: { wardAir: 0.08 }, kin: ["wardWater", "endurance", "stamina"], price: 65, look: "storm" },
    hagStone: { label: w`Hag stone`, about: w`Stone and earth hurt you a little less.`, charm: { wardEarth: 0.08 }, kin: ["wardMagic", "wardFire", "hp"], price: 65, look: "hag" },
    witchEye: { label: w`Witch's eye`, about: w`Every spell hurts you a little less.`, charm: { wardMagic: 0.05 }, kin: ["spell", "wardFire", "wardWater"], price: 110, look: "eye" },
});

/** How much stronger a charm is for each make (progress.js QUALITIES), than a common one. */
export const CHARM_GRADE = Object.freeze({ common: 1, fine: 1.25, masterwork: 1.5, rare: 1.75, veryRare: 2, legendary: 2.5 });

/** How strong a charm's own good is, for its make and its level (gear.js levelFactor): the strongest of a kind carried is the one that counts. */
export const charmPower = ({ quality = "common", level = 1 }) => (CHARM_GRADE[quality] ?? 1) * levelFactor(level);

/**
 * The goods that can be rolled on a charm besides its own (rollCharm), each as much as [least,
 * most] on a fine one, more on a better made one (gear.js ROLLS `strength`): from half of what a
 * common charm whose own good it is gives to all of it.
 */
export const CHARM_ROLLS = Object.freeze({
    melee: [0.015, 0.03],
    ranged: [0.015, 0.03],
    spell: [0.015, 0.03],
    heal: [0.025, 0.05],
    hp: [4, 8],
    stamina: [4, 8],
    haggle: [0.015, 0.03],
    fortune: [0.04, 0.08],
    endurance: [0.06, 0.12],
    wardFire: [0.04, 0.08],
    wardWater: [0.04, 0.08],
    wardAir: [0.04, 0.08],
    wardEarth: [0.04, 0.08],
    wardMagic: [0.025, 0.05],
});

/** How likely each good rolled on a charm is one that suits it (its `kin`), while one's left. */
export const CHARM_KIN = 0.75;

/**
 * A charm's good (its CHARMS `charm`, as strong as its make and level: charmPower): { stat: value },
 * each share to a whole percent's tenth, each number whole.
 */
export function charmOf(id, quality = "common", level = 1) {
    const grade = charmPower({ quality, level });

    return Object.fromEntries(Object.entries(CHARMS[id]?.charm ?? {}).map(([stat, value]) => [stat, Number.isInteger(value) ? Math.round(value * grade) : Math.round(value * grade * 1000) / 1000]));
}

/**
 * A charm as it's made (random.js random), of a `level` (gear.js levelOf): { id, quality, level
 * (past the first), bonuses ({ stat: value }) }. A fine one or better has as many goods rolled on
 * it besides its own as a piece of gear of its make and level has (gear.js bonusCount), each a
 * different one, and stronger the better made and the higher its level: most likely one that
 * suits it (its `kin`, CHARM_KIN of the time), else any (CHARM_ROLLS). Each share to a whole
 * percent, each number whole.
 */
export function rollCharm(id, quality = "common", random, { level = 1 } = {}) {
    const def = CHARMS[id];
    const at = levelOf(level);
    const item = { id, quality, ...(at > 1 ? { level: at } : {}) };
    const { strength } = ROLLS[quality] ?? ROLLS.common;
    const count = def ? bonusCount(quality, at, random) : 0;

    if (!def || !count) {
        return item;
    }

    const bonuses = {};

    for (let k = 0; k < count; k++) {
        const open = Object.keys(CHARM_ROLLS).filter((stat) => !(stat in def.charm) && !(stat in bonuses));
        const kin = def.kin.filter((stat) => open.includes(stat));
        const from = random.next() < CHARM_KIN && kin.length ? kin : open;
        const stat = from[Math.floor(random.next() * from.length) % from.length];
        const [least, most] = CHARM_ROLLS[stat];
        const value = (least + random.next() * (most - least)) * strength * levelFactor(at);

        bonuses[stat] = Number.isInteger(least) ? Math.round(value) : Math.max(0.01, Math.round(value * 100) / 100);
    }

    return { ...item, bonuses };
}

/**
 * All a charm does carried (`bonuses`: what was rolled on it, rollCharm): its own good, as strong
 * as its make (charmOf), and what was rolled on it. { stat: value }.
 */
export function charmStats({ id, quality = "common", level = 1, bonuses = null }) {
    const stats = charmOf(id, quality, level);

    for (const [stat, value] of Object.entries(bonuses ?? {})) {
        if (CHARM_ROLLS[stat] && Number.isFinite(value)) {
            stats[stat] = (stats[stat] ?? 0) + value;
        }
    }

    return stats;
}

// A school spell's scroll by its tier: how rare it is, and what it costs
const TIER_SCROLLS = Object.freeze([
    { rarity: "common", price: 15 },
    { rarity: "common", price: 30 },
    { rarity: "fine", price: 55 },
    { rarity: "masterwork", price: 95 },
    { rarity: "rare", price: 160 },
    { rarity: "veryRare", price: 260 },
    { rarity: "legendary", price: 420 },
]);

// A tome's spell's scroll by how rare its tome is (spells.js TOME_RARITY)
const TOME_SCROLLS = Object.freeze({ common: { rarity: "fine", price: 30 }, uncommon: { rarity: "masterwork", price: 75 }, rare: { rarity: "rare", price: 180 } });

// The Hexes' (spells.js stun, hold)
const HEX_SCROLLS = Object.freeze({ stun: { rarity: "fine", price: 40 }, hold: { rarity: "masterwork", price: 80 } });

/**
 * The spells there are scrolls of (an occult scriptorium's): every school's (spells.js SCHOOLS),
 * the Hexes', and the tomes' cast on an enemy, oneself or a friend with nothing in hand (not a
 * place, the fallen or a summons; not the wards' and cures', which come in bottles; not
 * Explosion's, only ever its tome).
 */
export const SCROLL_SPELLS = Object.freeze([
    ...Object.values(SCHOOLS).flatMap(({ tiers }) => tiers),
    ...Object.keys(HEX_SCROLLS),
    ...Object.keys(SPELLS).filter((id) => SPELLS[id].tome && !SPELLS[id].ward && !SPELLS[id].cures && !SPELLS[id].needs && ["enemy", "self", "friend"].includes(SPELLS[id].target) && id !== "teleport" && !SPELLS[id].blast),
]);

/** A spell's scroll's item id ("scrollFireball"). */
export const scrollOf = (spell) => `scroll${spell.charAt(0).toUpperCase()}${spell.slice(1)}`;

/** The scrolls a new adventurer might want (the adventurers' guild's): each school's first spell's, and Stun's. */
export const STARTING_SCROLLS = Object.freeze([...Object.values(SCHOOLS).map(({ tiers }) => tiers[0]), "stun"].map(scrollOf));

/**
 * Each spell scroll: read, it casts its spell (spells.js) as its reader would, though they've
 * never learnt it, and it's gone: on the foe they're set on (or the nearest they can see in its
 * reach), or on themselves. As rare and dear as the spell's great.
 */
export const SCROLLS = Object.freeze(
    Object.fromEntries(
        SCROLL_SPELLS.map((spell) => {
            const def = SPELLS[spell];
            const { rarity, price } = def.tier ? TIER_SCROLLS[def.tier - 1] : (HEX_SCROLLS[spell] ?? TOME_SCROLLS[def.tome]);

            // (Worded as they're read, not once as the table's made: what's worded with a slot in
            // it is remembered only a while, core/words.js)
            return [
                scrollOf(spell),
                {
                    get label() {
                        return w`Scroll of ${def.label}`;
                    },
                    get about() {
                        const reads = w`Read it to cast ${def.label} once, though you've never learnt it.`;

                        return def.about ? w`${reads} ${def.about}##sentence, sentence` : reads;
                    },
                    scroll: true,
                    use: { cast: spell },
                    price,
                    rarity,
                    spell,
                },
            ];
        }),
    ),
);
