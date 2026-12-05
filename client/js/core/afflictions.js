// What lingers after some of the wild's creatures' blows (docs/WILDS.md): poison, disease,
// wither, burning, bleeding, and being slowed (webbed, rooted, chilled); and what can be caught
// upstairs at a bordello (the pox: host.js COMPANY). Each hurts a little now and then, or
// hinders, until it wears off; or a cure from the adventurers' guild ends it at once
// (core/progress.js ITEMS: a thing whose `use` is a `cure`). The battle keeps them (battle.js
// afflict, cure), each on whoever has it: { kind, until, next (when it next hurts), damage (each
// time), by (who did it), look (how it shows: a web, roots, frost; else as its kind) }.

import { w } from "./words.js";

/**
 * Each affliction: what it's called, what it is, how long it lasts (ms), how often it hurts
 * (`every`, ms) and how much (hit points each time, at the first tier: times the power of
 * whoever did it), and what else it does while it lasts: `speed` (the share of their pace kept),
 * `healing` (the share of healing that takes), `recovery` (the share of stamina got back). `cure`:
 * the thing (an ITEMS id) that ends it.
 */
export const AFFLICTIONS = Object.freeze({
    poison: { label: w`Poisoned`, about: w`Venom in the blood: it hurts every moment or two, a while.`, ms: 9000, every: 1500, damage: 1, cure: "antidote" },
    // (A black widow's: three times poison's hurt and more, longer, the cramps it brings slowing
    // them by a quarter; the same draught cures it)
    venom: { label: w`Envenomed`, about: w`A black widow's venom: it burns and cramps, hurting every moment and slowing you by a quarter, a while.`, ms: 12000, every: 1200, damage: 2, speed: 0.75, cure: "antidote" },
    disease: { label: w`Diseased`, about: w`A sickness: it hurts now and then, and the breath's slow to come back.`, ms: 45000, every: 5000, damage: 1, recovery: 0.4, cure: "cureDisease" },
    // (Caught at a bordello: diseased an hour, and as the wild's sickness the breath's slow to
    // come back; but it doesn't hurt, as an hour of that would be the end of anyone. The same
    // draught cures it)
    pox: { label: w`Diseased`, about: w`Something caught at a bordello: the breath's slow to come back, an hour.`, ms: 60 * 60000, recovery: 0.4, cure: "cureDisease" },
    wither: { label: w`Withered`, about: w`A curse drawing the life out: it hurts, and healing takes only half as well.`, ms: 20000, every: 2500, damage: 1, healing: 0.5, cure: "invigorate" },
    burn: { label: w`Burning`, about: w`Aflame: it hurts fast, till it's out.`, ms: 4000, every: 800, damage: 1, cure: "burnSalve" },
    bleed: { label: w`Bleeding`, about: w`A deep wound, bleeding: it hurts every couple of moments.`, ms: 10000, every: 2000, damage: 1, cure: "bandage" },
    slow: { label: w`Slowed`, about: w`Held back: moving at half the pace.`, ms: 5000, speed: 0.5, cure: "quickening" },
    // (Fear, the spell's: running blindly away from whoever cast it, and nothing else. No draught
    // for it: Embolden ends it)
    fear: { label: w`Afraid`, about: w`Terrified: running blindly away.`, ms: 10000, flee: true },
});

/**
 * The cures (sold at the adventurers' guild: progress.js SHOPS): each ends one affliction at
 * once. What each's called and costs (gold), and what it cures.
 */
export const CURES = Object.freeze({
    antidote: { label: w`Cure poison draught`, cure: "poison", price: 12 },
    cureDisease: { label: w`Cure disease draught`, cure: "disease", price: 18 },
    invigorate: { label: w`Invigorating draught`, cure: "wither", price: 22 },
    burnSalve: { label: w`Burn salve`, cure: "burn", price: 8 },
    bandage: { label: w`Bandage`, cure: "bleed", price: 5 },
    quickening: { label: w`Quickening draught`, cure: "slow", price: 10 },
});

/**
 * What a cure for one kind of affliction ends: every kind its draught cures (the wild's
 * sickness and the pox, the one Cure disease draught).
 */
export function curedWith(kind) {
    const cure = AFFLICTIONS[kind]?.cure;

    return cure ? Object.keys(AFFLICTIONS).filter((each) => AFFLICTIONS[each].cure === cure) : [];
}

/** How much a thing about someone (their `kind` of affliction's `share`: speed, healing, recovery) is as it is now: 1, or less while it lasts. */
export function shareOf(actor, share) {
    let kept = 1;

    for (const { kind } of actor.afflictions ?? []) {
        kept *= AFFLICTIONS[kind]?.[share] ?? 1;
    }

    return kept;
}
