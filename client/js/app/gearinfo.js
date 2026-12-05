// What a thing is, for the pack (app/pack.js) to show when it's tapped: its name in the colour of
// how well made it is, what kind of thing it is (a two-handed weapon, the off hand, a ring), what
// it does (a weapon's blows, armour, its own bonus and those rolled on it, a draught's use), the
// set it's part of and how far that set's worn, and, for gear in the pack (or a shop's, or
// another's), what putting it on would change (better or worse), and what it's worth. A shop's
// ware has what's rolled on it as it's bought said as what it could be. Each piece's level (core/
// gear.js levelOf), a legendary weapon's effect (core/legendary.js), and a unique's tale and that
// it's bound to its finder (core/rare.js UNIQUES). Pure: from the player's progress
// (core/progress.js), no DOM.

import { AFFIXES, affixesFor, blockMost, bonusCounts, disguiseOf, effectOf, GEAR, GEAR_SLOTS, gearLook, handsOf, levelFactor, levelOf, makersOf, offHandFits, ROLLS, setCounts, SETS, STATS, statsOf } from "../core/gear.js";
import { ADJECTIVES } from "../core/war/peoples.js";
import { CHARM_ROLLS, CHARMS, charmOf } from "../core/goods.js";
import { BLOW_EFFECTS, chargeOf, EFFECTS, effectAt, gradeWords, WARD_CHARGE } from "../core/legendary.js";
import { FAMILIES, INGREDIENTS, ON_BLOW } from "../core/materials.js";
import { mightOf } from "../core/might.js";
import { BOOSTS, gradeOf, ITEMS, priceOf, QUALITIES } from "../core/progress.js";
import { UNIQUES } from "../core/rare.js";
import { WEAPONS } from "../core/weapons.js";
import { t, tr } from "../core/words.js";
import { number, percentSaid, secondsSaid } from "./numbers.js";

/** Each make's name as shown (a common one, none), rarest last; and a unique's (core/rare.js). */
export const MAKES = Object.freeze({ common: t`Common`, fine: t`Fine`, masterwork: t`Masterwork`, rare: t`Rare`, veryRare: t`Very rare`, legendary: t`Legendary`, unique: t`Unique` });

// What each of a piece's looks is like, as its card says (core/gear.js GEAR `looks`: a mace's, the
// CC0 maces' models; a sword's or shield's design, DESIGNS, one of Dragon Motion's: characters/items.js
// HELD_MODELS), by its kind
const LOOK_WORDS = Object.freeze({
    mace: Object.freeze({
        ornate: t`an ornate mace: a flanged steel head on a twisted haft`,
        studded: t`a studded mace: a great square head, its grip bound in red`,
        star: t`a star-headed mace, its haft banded in violet`,
        bronze: t`a bronze-headed mace, spiked, on a dark haft`,
        morningStar: t`a morning star: a spiked steel ball on a long haft`,
    }),
    sword: Object.freeze({ knightly: t`a knight's sword, long in the grip, a green stone in its pommel`, blackened: t`a sword of blackened iron, its grip bound in brown leather` }),
    kiteShield: Object.freeze({
        azureCross: t`a gold cross on blue`,
        dragonCrown: t`a green dragon over a gold crown, on red`,
        lilyCross: t`a black cross between gold lilies on blue`,
        paleCross: t`a pale cross on bleached linen`,
        ringCross: t`a cross in a ring, on silver`,
        lilies: t`black lilies strewn on saffron`,
        whiteCross: t`a white cross, black and blue`,
        roundels: t`red roundels and a gold cross, quartered black and red`,
        silverScroll: t`silver scrollwork on white`,
        seaScroll: t`dark scrollwork on sea-green`,
        ironBands: t`iron bands about a boss, on black`,
        bendy: t`teal and gold bends about a boss`,
        swordLily: t`a gold lily and a sword, red and gold`,
        redDragon: t`a gold dragon on red, bordered green`,
        etched: t`etched steel about a boss`,
        crowned: t`a gold crown, quartered blue and white`,
        blackBeast: t`a black beast in a blue quarter, on red`,
        battle: t`knights in battle, painted`,
        darkDamask: t`dark damask`,
        verdigris: t`a verdigris damask`,
    }),
    towerShield: Object.freeze({
        paintedFigures: t`faded painted figures`,
        dragons: t`red dragons and a crown on green and gold`,
        heraldry: t`small coats of arms on a black lattice`,
        blackScroll: t`silver scrollwork on black`,
        lionAxes: t`a red lion and red axes, quartered red and blue`,
    }),
});

// Whose make a design is, as its card says (core/gear.js DESIGNS)
const MAKER_WORDS = Object.freeze({ human: t`the humans'`, elf: t`the elves'`, darkElf: t`the dark elves'`, cat: t`the cat-folk's`, lizard: t`the lizard-folk's`, orc: t`the orcs'`, bell: t`the Order of the Bell's`, sellswords: t`the sellswords'` });

// Things told one after another with commas between, "a, b, c": the commas the language's own
const commas = (items) => (items.length ? items.reduce((all, each) => t`${all}, ${each}##a list, by commas`) : "");

/**
 * How rare a thing's shown as, its colour's name (styles.css `.rarity-…`): a unique's own
 * (core/rare.js UNIQUES), whatever it's made as; else its make's (core/progress.js gradeOf).
 */
export const rarityOf = (thing) => (thing?.unique && UNIQUES[thing.unique] ? "unique" : gradeOf(thing));

/** A bonus as shown: "+12% melee damage", "+5 hit points"; armour: "takes 4% off each blow". */
export function worded(stat, value) {
    const { label, share, less } = STATS[stat];
    const amount = share ? percentSaid(Math.round(value * 100)) : `${Math.round(value)}`;

    // (What's less the better shown less: a charm's "−8% fire's harm")
    return stat === "armor" ? t`Armour: takes ${amount} more off each blow` : t`${value < 0 !== Boolean(less) ? "−" : "+"}${amount.replace("-", "")} ${label.toLowerCase()}`;
}

// What each of the new blows a crafted weapon strikes does besides its harm, as its card says, by
// how much of the blow's harm it is (`amount`: "12%", "8–18%")
// (core/materials.js ON_BLOW; core/battle.js #onBlow)
const BLOW_WORDS = Object.freeze({
    fireBlow: (amount) => t`+${amount} of each blow's harm again as fire, setting the foe struck burning as often`,
    frostBlow: (amount) => t`+${amount} of each blow's harm again as frost, slowing the foe struck twice as often`,
    stormBlow: (amount) => t`+${amount} of each blow's harm again as lightning`,
    venomBlow: (amount) => t`+${amount} of each blow's harm again as venom, poisoning the foe struck twice as often`,
    acidBlow: (amount) => t`+${amount} of each blow's harm again as acid, eating through its armour`,
    holyBlow: (amount) => t`+${amount} of each blow's harm again as holy fire, on the restless dead and demons alone`,
    shadowBlow: (amount) => t`+${amount} of each blow's harm again as shadow, on all but the restless dead and demons, withering the foe struck as often`,
});

// Each of them in a word or two, where they're listed after "On each blow" (totals): by the same
// ids, never cut out of its label
const BLOW_SHORT = Object.freeze({
    fireBlow: () => t`fire##what a weapon adds on each blow`,
    frostBlow: () => t`frost##what a weapon adds on each blow`,
    stormBlow: () => t`lightning##what a weapon adds on each blow`,
    venomBlow: () => t`venom##what a weapon adds on each blow`,
    acidBlow: () => t`acid##what a weapon adds on each blow`,
    holyBlow: () => t`holy fire##what a weapon adds on each blow`,
    shadowBlow: () => t`shadow##what a weapon adds on each blow`,
});

/**
 * One of the new blows a crafted weapon strikes (core/materials.js ON_BLOW), on its card: "+12% of
 * each blow's harm again as fire, setting the foe struck burning as often".
 */
export function blowWorded(stat, value) {
    return BLOW_WORDS[stat](percentSaid(Math.round(value * 100)));
}

/**
 * A power a piece made at a crafter's could come out with (core/crafting.js powersOf: anywhere in
 * its range, [least, most], rounded as it's shown), in words: "+5–12% melee damage", "−3–7% fire's
 * harm", "+4–9 hit points"; one of the new blows (core/materials.js ON_BLOW), "+8–18% fire on each
 * blow", or (`full`, for the piece shown before it's made) what it does besides, as its card says it
 * once it's made (blowWorded): "+8–18% of each blow's harm again as fire, setting...".
 */
export function rangeWorded(stat, [least, most], { full = false } = {}) {
    if (!ON_BLOW[stat]) {
        const share = STATS[stat].share;
        const same = share ? Math.round(least * 100) === Math.round(most * 100) : Math.round(least) === Math.round(most);

        return same ? worded(stat, least) : spanned(stat, least, most);
    }

    const [from, to] = [Math.round(least * 100), Math.round(most * 100)];
    const amount = from === to ? percentSaid(from) : t`${from}–${to}%`;

    return full ? BLOW_WORDS[stat](amount) : t`+${amount} ${ON_BLOW[stat].label.toLowerCase()}`;
}

/**
 * What an ingredient's for, briefly, as the bestiary says it beside what a creature leaves
 * (docs/CRAFTING.md *The bestiary*): its power in a weapon (core/materials.js FAMILIES `arms`),
 * "Fire on each blow, in a weapon"; or null for anything that's no ingredient (what's eaten).
 */
export function usedFor(id) {
    const family = Object.hasOwn(INGREDIENTS, id ?? "") ? FAMILIES[INGREDIENTS[id].family] : null;

    return family ? t`${STATS[family.arms].label}, in a weapon` : null;
}

/**
 * What a piece of gear (core/gear.js) does worn, as well made as it is, in words: its own bonuses
 * (armour as what it takes off a blow) and those rolled on it (`bonuses`): ["+5% spell power"].
 */
export function gearWords({ id, quality = "common", bonuses = {}, level = 1 }) {
    const own = Object.entries(statsOf({ id, level }, QUALITIES[quality]?.power ?? 1)).map(([stat, value]) => (stat === "armor" ? t`Armour: takes ${Math.round(value * 100)}% off each blow` : worded(stat, value)));

    return [...own, ...Object.entries(bonuses ?? {}).filter(([stat]) => STATS[stat]).map(([stat, value]) => worded(stat, value))];
}

/**
 * What a charm (core/goods.js) does carried, as well made as it is, in words: its own good, then
 * what was rolled on it (`bonuses`): ["−16% air's harm", "+6 stamina"].
 */
export function charmWords({ id, quality = "common", bonuses = null, level = 1 }) {
    const rolled = Object.entries(bonuses ?? {}).filter(([stat, value]) => CHARM_ROLLS[stat] && Number.isFinite(value));

    return [...Object.entries(charmOf(id, quality, level)), ...rolled].map(([stat, value]) => worded(stat, value));
}

/**
 * A piece's effect (core/legendary.js: a legendary weapon's, or a unique's), in words, at its
 * level (`level`) and grade (`grade`: a graded piece's, the Prior's), on a weapon (`weapon`, a
 * WEAPONS key: how many blows fill its charge; none, a piece worn): "Frostbind: every 7 blows,
 * ...", "Stoneheart: every blow on you 4% lighter...", or null for none.
 */
export function effectWords(effect, level = 1, weapon = null, grade = null) {
    const def = EFFECTS[effect];

    if (!def) {
        return null;
    }

    const numbers = effectAt(effect, level, grade);
    const seconds = (ms) => secondsSaid(number(Math.round(ms / 100) / 10));

    // (On every blow, with no charge to it: Greenbrand's witchfire, Kingsplitter's cleave)
    if (def.always && effect === "witchfire") {
        return numbers.leaps === 1
            ? t`${def.label}: every blow up close sets the foe struck alight with green fire, leaping on to the nearest foe within ${numbers.reach} m of them, each struck ${Math.round(numbers.share * 100)}% as hard and set alight`
            : t`${def.label}: every blow up close sets the foe struck alight with green fire, leaping on to the ${numbers.leaps} nearest foes within ${numbers.reach} m of them, each struck ${Math.round(numbers.share * 100)}% as hard and set alight`;
    }

    if (def.always) {
        return t`${def.label}: every blow up close cleaves on through every other foe within ${numbers.reach} m before you, each struck ${Math.round(numbers.share * 100)}% as hard`;
    }

    // (A shield's knell, let loose by the blows its bearer takes: the Bulwark's)
    if (effect === "knell") {
        return t`${def.label}: every ${WARD_CHARGE.blows} blows you take, your shield rings out like the Great Bell, and whoever struck the blow, and everyone ${numbers.radius} m round them, is stunned ${seconds(numbers.stun)}`;
    }

    // (A ward, let loose by the blows its wearer takes: Stoneheart's)
    if (def.ward) {
        const percent = (share) => percentSaid(Math.round(share * 100));

        return t`${def.label}: every blow on you ${percent(numbers.guard)} lighter; every ${WARD_CHARGE.blows} blows you take, your skin stone ${seconds(numbers.skin)}, blows on you ${percent(numbers.harden)} lighter again and none throwing you down`;
    }

    const [least, most] = numbers.damage.map((value) => Math.max(1, Math.round(value)));
    const harm = least === most ? `${least}` : `${least}–${most}`;
    // (Each said whole: a weapon's by how many blows fill its charge, `blows`; a piece worn's, "every
    // few blows")
    const blows = weapon ? chargeOf(weapon) : null;
    const label = def.label;
    const said = {
        frostbind: () =>
            blows === null
                ? t`${label}: every few blows, the foe struck frozen solid ${seconds(numbers.freeze)}, then slowed (${harm} damage, times your power)`
                : t`${label}: every ${blows} blows, the foe struck frozen solid ${seconds(numbers.freeze)}, then slowed (${harm} damage, times your power)`,
        cinderburst: () =>
            blows === null
                ? t`${label}: every few blows, fire bursting ${numbers.radius} m round the foe struck, setting it burning (${harm} damage, times your power)`
                : t`${label}: every ${blows} blows, fire bursting ${numbers.radius} m round the foe struck, setting it burning (${harm} damage, times your power)`,
        earthsunder: () =>
            blows === null
                ? t`${label}: every few blows, stone spears from the ground ${numbers.radius} m round the foe struck, throwing them down ${seconds(numbers.knockdown)} (${harm} damage, times your power)`
                : t`${label}: every ${blows} blows, stone spears from the ground ${numbers.radius} m round the foe struck, throwing them down ${seconds(numbers.knockdown)} (${harm} damage, times your power)`,
        stormlash: () =>
            numbers.leaps === 1
                ? blows === null
                    ? t`${label}: every few blows, lightning leaping from the foe struck to one more near it (${harm} damage, times your power)`
                    : t`${label}: every ${blows} blows, lightning leaping from the foe struck to one more near it (${harm} damage, times your power)`
                : blows === null
                  ? t`${label}: every few blows, lightning leaping from the foe struck to ${numbers.leaps} more near it (${harm} damage, times your power)`
                  : t`${label}: every ${blows} blows, lightning leaping from the foe struck to ${numbers.leaps} more near it (${harm} damage, times your power)`,
        ruinblast: () =>
            blows === null
                ? t`${label}: every few blows, an explosion ${numbers.radius} m round the foe struck, hurling them back (${harm} damage, times your power)`
                : t`${label}: every ${blows} blows, an explosion ${numbers.radius} m round the foe struck, hurling them back (${harm} damage, times your power)`,
        toll: () =>
            blows === null
                ? t`${label}: every few blows, it rings out like the Great Bell, everyone ${numbers.radius} m round the foe struck thrown back and stunned ${seconds(numbers.stun)} (${harm} damage, times your power)`
                : t`${label}: every ${blows} blows, it rings out like the Great Bell, everyone ${numbers.radius} m round the foe struck thrown back and stunned ${seconds(numbers.stun)} (${harm} damage, times your power)`,
    }[effect];

    return said ? said() : null;
}

// A bonus that could be anywhere from `least` to `most`, as shown: "+5–13% melee damage" (what's
// less the better, less: "−4–8% fire's harm")
function spanned(stat, least, most) {
    const { label, share, less } = STATS[stat];
    const [from, to] = share ? [Math.round(least * 100), Math.round(most * 100)] : [Math.round(least), Math.round(most)];
    const amount = `${from}–${to}${share ? "%" : ""}`;

    return stat === "armor" ? t`Armour: takes ${amount} more off each blow` : t`${less ? "−" : "+"}${amount} ${label.toLowerCase()}`;
}

/** What kind of thing a piece of gear (core/gear.js) is, in words: "Ring", "One-handed weapon". */
export function kindOf(id) {
    const def = GEAR[id];

    if (def.slot === "mainHand") {
        return def.quiver ? t`Two-handed weapon (a quiver in the other hand)` : handsOf(id) >= 2 ? t`Two-handed weapon` : t`One-handed weapon`;
    }

    if (def.withBow) {
        return t`Off hand, with a bow`;
    }

    if (def.robust) {
        return def.spells ? t`Off hand: a mage's shield (with a wand, a sword or a mace)` : t`Off hand: a shield (with a sword or a mace)`;
    }

    return def.slot === "ring" ? t`Ring` : tr(GEAR_SLOTS.find(({ takes }) => takes === def.slot)?.label ?? def.slot);
}

/** A weapon's blows, in words: damage (as well made, `power`, and as high a level as it is) and reach. */
export function blowsOf(id, power) {
    return (WEAPONS[id]?.attacks ?? []).map(({ damage: [least, most], reach, kind }) => (kind === "ranged" ? t`Shoots from ${reach} m: ${Math.round(least * power)}–${Math.round(most * power)} damage` : t`Up close: ${Math.round(least * power)}–${Math.round(most * power)} damage`));
}

/**
 * A thing's description: { label, rarity (its make), kind, lines: [{ text, tone }] (tone: "base",
 * "bonus", "set", "note"), rolls (a shop's ware: what's rolled on it as it's bought, rolledOf; or
 * null), compare: [{ text, tone ("better", "worse", "note") }], price (sold) }. `index`: its slot
 * in the pack (to compare with what's worn); `outside`: not carried (another's: compared as if it
 * were); `ware`: a shop's, nothing rolled on it yet (compared as it is, but for its spell power);
 * `haggle`: the player's.
 */
export function describe(item, progress, { index = null, label = item.id, haggle = 0, outside = false, ware = false } = {}) {
    const def = GEAR[item.id];
    const quality = item.quality ?? "common";
    const lines = [];

    // (A charm, core/goods.js: what it's for; what it does carried, as well made as it is, and
    // what was rolled on it; or, a shop's, what could be as it's bought)
    if (!def && ITEMS[item.id]?.charm) {
        const own = Object.keys(charmOf(item.id, quality, item.level)).length;

        lines.push({ text: t`Level ${levelOf(item.level)}`, tone: "note" });
        lines.push({ text: tr(ITEMS[item.id].about).replace(/[.。]$/, ""), tone: "note" });
        charmWords(item).forEach((text, k) => lines.push({ text, tone: k < own ? "base" : "bonus" }));
        lines.push({ text: t`Carried in the pack: of each kind, the strongest counts (its make and level; of two as strong, the first)`, tone: "note" });

        return { label, rarity: quality, kind: t`Charm`, lines, rolls: ware ? charmRolledOf(item) : null, compare: [], price: priceOf(item, { haggle, selling: true }) };
    }

    if (!def) {
        return { label, rarity: quality, kind: null, lines, rolls: null, compare: [], price: priceOf(item, { haggle, selling: true }) };
    }

    const power = QUALITIES[quality]?.power ?? 1;

    // Its level (the might it was found or made for: core/might.js)
    lines.push({ text: t`Level ${levelOf(item.level)}`, tone: "note" });

    // (A unique, given for a rare encounter: found nowhere else, its tale, and kept by who it was
    // given to: core/rare.js UNIQUES)
    const unique = item.unique ? (UNIQUES[item.unique] ?? null) : null;

    if (unique) {
        // (A graded one, the Prior's, he gives up again each time the bell raises him)
        lines.push({ text: unique.graded ? t`Unique: found nowhere else, and bound to you (it can't be sold, traded, dropped or given away; thrown away, it's gone, though the Prior gives up his mace or his shield each time he falls)` : t`Unique: found nowhere else, and bound to you (it can't be sold, traded, dropped or given away; thrown away, it's gone for good)`, tone: "unique" });

        if (unique.about) {
            lines.push({ text: tr(unique.about), tone: "note" });
        }

        // (A graded one, the Prior's: how true it rings, the finest the rarest, legendary.js GRADE)
        if (unique.graded && Number.isFinite(item.grade)) {
            lines.push({ text: t`${gradeWords(item.grade)}: ${Math.round(item.grade * 100)} in 100`, tone: "unique" });
        }
    }

    // (Which of its kind's looks it has, one that comes in several: a mace's, core/gear.js GEAR
    // `looks`; a sword's or shield's design, and whose make it is, DESIGNS; none for one in the
    // game's own make; a unique looks as its own)
    const look = def.looks && !unique ? gearLook(item) : null;

    if (look && look !== "own") {
        // (Whose make: "the humans' or the elves'")
        const makers = makersOf(item.id, look).map((maker) => MAKER_WORDS[maker] ?? maker);
        const like = LOOK_WORDS[item.id]?.[look] ?? t`its kind`;

        lines.push({ text: makers.length ? t`Looks like ${like}, of ${makers.reduce((all, each) => t`${all} or ${each}`)} make` : t`Looks like ${like}`, tone: "note" });
    }

    // What it does
    if (def.slot === "mainHand") {
        for (const text of blowsOf(item.id, power * levelFactor(item.level))) {
            lines.push({ text, tone: "base" });
        }

        // (A legendary weapon bought: an effect of its own, one of those rolled on them)
        if (ware && quality === "legendary") {
            lines.push({ text: t`An effect of its own, one of ${commas(BLOW_EFFECTS.map((id) => tr(EFFECTS[id].label)))}: rolled as it's bought`, tone: "effect" });
        }
    }

    // (Its effect: a legendary weapon's, rolled on it as it's made; a unique's, whatever it is, held
    // or worn: core/gear.js effectOf)
    const effect = ware ? null : effectOf(item);

    if (effect) {
        lines.push({ text: effectWords(effect, item.level, def.slot === "mainHand" ? item.id : null, item.grade ?? null), tone: "effect" });
    }

    if (def.magic && ware) {
        lines.push({ text: boostsWorded(), tone: "base" });
    } else if (def.magic && item.boost) {
        lines.push({ text: t`+${Math.round(item.boost * 100)}% spell power`, tone: "base" });
    }

    if (def.spellTimes) {
        lines.push({ text: t`Held in both hands: spells ${Math.round((def.spellTimes - 1) * 100)}% stronger again`, tone: "base" });
    }

    // (A shield: how much of a blow caught on it it takes, of the most one of its make can; and a
    // spellward's spells)
    if (def.robust && ware) {
        const most = blockMost(item.id, quality);
        const least = 0.5 + (0.25 * (levelOf(item.level) - 1)) / 99;

        lines.push({ text: t`Blocks ${Math.round(most * least * 100)}–${Math.round(most * 100)}% of a blow caught on it, rolled as it's bought (the more, the rarer)`, tone: "base" });
    } else if (def.robust) {
        lines.push({ text: t`Blocks ${Math.round((item.boost ?? 0) * 100)}% of a blow caught on it (up to ${Math.round(blockMost(item.id, quality) * 100)}% for its make)`, tone: "base" });

        if (def.spells) {
            lines.push({ text: t`Catches spells as well as blows`, tone: "base" });
        }
    }

    if (def.kicks) {
        lines.push({ text: t`Kicks as well as fighting with what's in hand`, tone: "base" });
    }

    const own = statsOf({ id: item.id, level: item.level }, power);

    for (const [stat, value] of Object.entries(own)) {
        lines.push({ text: stat === "armor" ? t`Armour: takes ${Math.round(value * 100)}% off each blow` : worded(stat, value), tone: "base" });
    }

    // (What's rolled on it, or it's made with: a crafted weapon's fire and the rest, what each does)
    for (const [stat, value] of Object.entries(item.bonuses ?? {})) {
        if (STATS[stat]) {
            lines.push({ text: ON_BLOW[stat] ? blowWorded(stat, value) : worded(stat, value), tone: "bonus" });
        }
    }

    // The set it's part of, and how far it's worn
    if (def.uniform && item.people && SETS[item.people]) {
        const { name, bonus } = SETS[item.people];
        const worn = setCounts(progress.gear)[item.people] ?? 0;

        lines.push({ text: t`${name} (${ADJECTIVES[item.people]} uniform): ${worn} worn`, tone: "set" });

        for (const [count, bonuses] of Object.entries(bonus)) {
            lines.push({ text: t`${count} worn: ${commas(Object.entries(bonuses).map(([stat, value]) => worded(stat, value)))}`, tone: worn >= Number(count) ? "set" : "note" });
        }

        if (["head", "chest", "cloak"].includes(def.slot)) {
            lines.push({ text: t`With their helm, hauberk and cloak on, you pass for one of their soldiers.`, tone: "note" });
        }
    }

    // (Against what's worn: from the pack, or as if it were carried; a ware's rolled spell power
    // left out, not being known yet)
    const tried = index !== null ? progress.trying(index) : outside || ware ? progress.tryingOn(item) : null;
    const rolls = ware ? rolledOf(item) : null;
    const compare = tried ? comparing(progress, tried, item.id, { unknown: ware && def.magic ? ["spell"] : [], rolled: Boolean(rolls) }) : [];

    return { label, rarity: unique ? "unique" : quality, kind: kindOf(item.id), lines, rolls, compare, price: unique ? 0 : priceOf(item, { haggle, selling: true }) };
}

/**
 * A wand's or grimoire's spell power, as it's rolled when it's bought, or (`as`: "made") made at a
 * crafter's (core/progress.js rollBoost): from the least to the most there is, and under what most
 * are.
 */
export function boostsWorded(as = "bought") {
    const total = BOOSTS.reduce((sum, { weight }) => sum + weight, 0);
    let sum = 0;
    const most = BOOSTS.find(({ weight }) => (sum += weight) > total / 2).band[1];

    const [from, to, under] = [Math.round(BOOSTS[0].band[0] * 100), Math.round(BOOSTS.at(-1).band[1] * 100), Math.round(most * 100)];

    return as === "made" ? t`+${from}–${to}% spell power, rolled as it's made (most under +${under}%)` : t`+${from}–${to}% spell power, rolled as it's bought (most under +${under}%)`;
}

/**
 * What's rolled on a piece of a make as it's bought (core/gear.js rollGear: a shop's ware), or null
 * for nothing: { count (how many bonuses, each a different one), title (that, in words), choices:
 * [{ name (the word it puts in the piece's name), text (how much it could add) }] }.
 */
export function rolledOf({ id, quality = "common", level = 1 }) {
    const def = GEAR[id];
    const { strength } = ROLLS[quality] ?? ROLLS.common;
    const choices = affixesFor(id);
    const counts = bonusCounts(quality, level).map(({ count }) => Math.min(Math.max(count, def?.jewel ? 1 : 0), choices.length));
    const [fewest, most] = [Math.min(...counts), Math.max(...counts)];
    const scaled = strength * levelFactor(level);

    if (!def || !most) {
        return null;
    }

    // (How many, said whole: one; none or one; so many; from so many to so many; a legendary one's
    // name with them)
    const named = quality === "legendary";
    const title =
        fewest === most
            ? most === 1
                ? named
                    ? t`Comes with one of these bonuses, rolled as it's bought, and a name of its own:`
                    : t`Comes with one of these bonuses, rolled as it's bought:`
                : named
                  ? t`Comes with ${most} of these bonuses, each different, rolled as it's bought, and a name of its own:`
                  : t`Comes with ${most} of these bonuses, each different, rolled as it's bought:`
            : most === 1
              ? named
                  ? t`Comes with ${fewest} to ${most} of these bonuses, rolled as it's bought, and a name of its own:`
                  : t`Comes with ${fewest} to ${most} of these bonuses, rolled as it's bought:`
              : named
                ? t`Comes with ${fewest} to ${most} of these bonuses (the fewer, the likelier), each different, rolled as it's bought, and a name of its own:`
                : t`Comes with ${fewest} to ${most} of these bonuses (the fewer, the likelier), each different, rolled as it's bought:`;

    return {
        count: most,
        title,
        choices: choices.map((key) => {
            const { prefix, suffix, stat, range: [least, top] } = AFFIXES[key];

            return { name: tr(prefix ?? suffix), text: spanned(stat, least * scaled, top * scaled) };
        }),
    };
}

/**
 * What's rolled on a charm of a make as it's bought (core/goods.js rollCharm: a shop's ware), or
 * null for nothing: as rolledOf has it, the goods that suit it named "Likely", and any other
 * charm's good "Now and then".
 */
export function charmRolledOf({ id, quality = "common", level = 1 }) {
    const { strength } = ROLLS[quality] ?? ROLLS.common;
    const counts = bonusCounts(quality, level).map(({ count }) => count);
    const [fewest, count] = [Math.min(...counts), Math.max(...counts)];
    const def = CHARMS[id];
    const scaled = strength * levelFactor(level);

    if (!def || !count) {
        return null;
    }

    const span = (stat) => spanned(stat, CHARM_ROLLS[stat][0] * scaled, CHARM_ROLLS[stat][1] * scaled);
    const title =
        fewest === count
            ? count === 1
                ? t`Comes with one more good, rolled as it's bought:`
                : t`Comes with ${count} more goods, each different, rolled as it's bought:`
            : t`Comes with ${fewest} to ${count} more goods, each different (the fewer, the likelier), rolled as it's bought:`;

    return {
        count,
        title,
        choices: [...def.kin.map((stat) => ({ name: t`Likely`, text: span(stat) })), { name: t`Now and then`, text: t`any other a charm can give` }],
    };
}

// What putting on a piece would change (as progress.trying has it), `id` the piece's: each total
// better or worse (but those `unknown`), and what would come off; and (`rolled`: a ware with
// bonuses to come) that that's before them
function comparing(progress, { reason, before, after, off, weapon }, id, { unknown = [], rolled = false } = {}) {
    if (reason) {
        return [{ text: REASONS[reason] ?? t`Can't be put on now.`, tone: "note" }];
    }

    const changes = Object.keys(STATS)
        .filter((stat) => !unknown.includes(stat) && Math.abs((after[stat] ?? 0) - (before[stat] ?? 0)) > 1e-6)
        .map((stat) => {
            const change = after[stat] - before[stat];

            return { text: stat === "armor" ? (change > 0 ? t`+${Math.abs(Math.round(change * 100))}% armour` : t`−${Math.abs(Math.round(change * 100))}% armour`) : worded(stat, change), tone: change > 0 ? "better" : "worse" };
        });

    const was = progress.gear.mainHand?.id ?? null;

    if (GEAR[id]?.slot === "mainHand" && weapon !== was) {
        changes.unshift({ text: t`Fights with a ${WEAPONS[weapon]?.label.toLowerCase() ?? weapon} instead`, tone: "note" });
    }

    const taken = off.filter((piece) => piece.id !== id || GEAR[piece.id]?.slot !== GEAR[id]?.slot);

    // (What else comes off, and why: the weapon's other hand not free for it)
    for (const piece of taken.slice(1)) {
        changes.push({ text: t`${OFF_HANDS[offHandFits(id, piece.id)] ?? t`Takes both hands`}: the ${GEAR[piece.id]?.label.toLowerCase() ?? piece.id} comes off`, tone: "worse" });
    }

    if (!changes.length) {
        return [{ text: rolled ? t`No better or worse than what's worn, before what's rolled on it` : t`No better or worse than what's worn`, tone: "note" }];
    }

    return rolled ? [...changes, { text: t`Before what's rolled on it`, tone: "note" }] : changes;
}

// Why what's in the other hand comes off with a weapon put on (core/gear.js offHandFits), in words
const OFF_HANDS = Object.freeze({ twoHanded: t`Takes both hands`, bow: t`A bow's other hand takes only a quiver`, ward: t`A wand's other hand takes only a spellward` });

/** Why a piece can't be put on (core/progress.js equip), in words. */
export const REASONS = Object.freeze({
    item: t`That can't be worn.`,
    slot: t`That doesn't go there.`,
    twoHanded: t`The weapon in hand takes both hands.`,
    bow: t`A bow's other hand takes only a quiver.`,
    quiver: t`A quiver goes only with a bow.`,
    ward: t`A wand's other hand takes only a mage's shield, a spellward.`,
    unarmed: t`That would leave nothing to fight with: put on another weapon, or spiked boots.`,
    full: t`There's no room in the pack for what comes off.`,
    room: t`There's no room in the pack for it.`,
});

/**
 * The totals of everything worn and grown into, as the pack shows them beside the paperdoll:
 * [{ label, value }], and the sets worn ([{ name, people, count, of, next }]) and who they pass for.
 */
export function totals(progress, { hp = 50, stamina = 50, might = mightOf(progress) } = {}) {
    const bonus = progress.bonuses();
    const shield = progress.guard(bonus);
    const pct = (value) => percentSaid(Math.round(value * 100));
    const blows = Object.keys(ON_BLOW).filter((stat) => bonus[stat] > 0);
    const rows = [
        { label: t`Armour`, value: t`${pct(bonus.armor)} off each blow` },
        { label: t`Dodge`, value: t`${pct(bonus.dodge)} of blows and shots` },
        { label: t`Block`, value: shield ? (shield.spells ? t`${pct(shield.chance)} of blows from in front and spells, ${pct(shield.share)} of each` : t`${pct(shield.chance)} of blows from in front, ${pct(shield.share)} of each`) : t`No shield in hand` },
        { label: t`Hit points`, value: String(hp + bonus.hp) },
        { label: t`Stamina`, value: String(stamina + bonus.stamina) },
        { label: t`Melee`, value: `+${pct(bonus.melee)}` },
        { label: t`Ranged`, value: `+${pct(bonus.ranged)}` },
        { label: t`Spells`, value: `+${pct(bonus.spell)}` },
        { label: t`Healing`, value: `+${pct(bonus.heal)}` },
        { label: t`Stuns`, value: `+${pct(bonus.stun)}` },
        { label: t`Blow speed`, value: `+${pct(bonus.haste)}` },
        { label: t`Life from blows`, value: pct(bonus.leech) },
        { label: t`Bleeding blows`, value: t`${pct(bonus.bleed)} of blows` },
        // (A crafted weapon's fire, frost and the rest, those there are: core/materials.js ON_BLOW)
        ...(blows.length ? [{ label: t`On each blow`, value: commas(blows.map((stat) => t`+${pct(bonus[stat])} ${BLOW_SHORT[stat]()}`)) }] : []),
        { label: t`Haggling`, value: pct(bonus.haggle) },
        { label: t`Persuasion`, value: pct(bonus.persuade) },
        { label: t`Might##how mighty you are`, value: t`${might} of 100`, about: t`How mighty you are: your gear, skills, spells and charms (not your followers, nor anything that passes). What you find is made for it.` },
    ];
    const sets = Object.entries(setCounts(progress.gear)).map(([people, count]) => {
        const next = Object.keys(SETS[people].bonus).map(Number).find((at) => at > count) ?? null;

        return { people, name: SETS[people].name, count, next };
    });

    return { rows, sets, disguise: disguiseOf(progress.gear) };
}
