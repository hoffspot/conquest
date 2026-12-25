// A title, a part or a calling said of a woman (docs/LANGUAGES.md, *Said of a woman*).
//
// English has one word for a smith whoever they are; Spanish, French and German have two,
// "Herrero" and "Herrera", "Forgeron" and "Forgeronne", "Schmied" and "Schmiedin".
// The core's words for what someone is have no slot, so they can't be told apart there
// (core/words.js: w`Blacksmith` is "Blacksmith", whoever it's said of), and the core doesn't say
// them anyway: the page does, where it shows them, and there it knows who they're said of (the
// folk's, soldiers' and hired adventurers' `sex`: core/insides.js, core/townsfolk.js,
// core/host.js). So the page says them through here: `saidOf(title, sex)` is the title in the
// player's language, a woman's by its own key, `Blacksmith##a woman`, where it has one below.
//
// Only what some language says otherwise of a woman need be here. Anything else (a title with a
// name in it, "Lady of Calbury"; one that's the same of anyone, "Sentry"; one whose sex is never
// a woman's, "Barkeep") is said as tr says it. A hero's own ranks aren't here: a hero has a body
// (the character maker's slider, a woman's to a man's with all between), which isn't a gender.

import { t, tr } from "../core/words.js";

/**
 * What's said otherwise of a woman, by its English: each a key of its own, `...##a woman`, said
 * when it's asked for (so in the language read by then).
 */
export const WOMANS = Object.freeze({
    // The folk indoors (core/insides.js) and their shops' keepers
    Drinker: () => t`Drinker##a woman`,
    Tinker: () => t`Tinker##a woman`,
    Drover: () => t`Drover##a woman`,
    Innkeeper: () => t`Innkeeper##a woman`,
    Blacksmith: () => t`Blacksmith##a woman`,
    Priest: () => t`Priest##a woman`,
    Acolyte: () => t`Acolyte##a woman`,
    Adventurer: () => t`Adventurer##a woman`,
    Reeve: () => t`Reeve##a woman`,
    Petitioner: () => t`Petitioner##a woman`,
    Steward: () => t`Steward##a woman`,
    Councillor: () => t`Councillor##a woman`,
    Swordsmith: () => t`Swordsmith##a woman`,
    Armorer: () => t`Armorer##a woman`,
    "Master Swordsmith": () => t`Master Swordsmith##a woman`,
    "Master Armorer": () => t`Master Armorer##a woman`,
    Leatherworker: () => t`Leatherworker##a woman`,
    Jeweller: () => t`Jeweller##a woman`,
    Proprietor: () => t`Proprietor##a woman`,
    Apprentice: () => t`Apprentice##a woman`,
    Worshipper: () => t`Worshipper##a woman`,
    Herbalist: () => t`Herbalist##a woman`,
    Clerk: () => t`Clerk##a woman`,
    Quartermaster: () => t`Quartermaster##a woman`,
    Arcanist: () => t`Arcanist##a woman`,
    Ruler: () => t`Ruler##a woman`,
    Lookout: () => t`Lookout##a woman`,
    Scribe: () => t`Scribe##a woman`,
    Alchemist: () => t`Alchemist##a woman`,
    Bowyer: () => t`Bowyer##a woman`,
    Tailor: () => t`Tailor##a woman`,
    // The townsfolk out of doors (core/townsfolk.js, core/roles.js)
    "Town crier": () => t`Town crier##a woman`,
    "Village crier": () => t`Village crier##a woman`,
    Porter: () => t`Porter##a woman`,
    "Field hand": () => t`Field hand##a woman`,
    Sweeper: () => t`Sweeper##a woman`,
    Servant: () => t`Servant##a woman`,
    Groom: () => t`Groom##a woman`,
    Villager: () => t`Villager##a woman`,
    Townsfolk: () => t`Townsfolk##a woman`,
    Patron: () => t`Patron##a woman`,
    Merchant: () => t`Merchant##a woman`,
    Friar: () => t`Friar##a woman`,
    Shaman: () => t`Shaman##a woman`,
    Stablemaster: () => t`Stablemaster##a woman`,
    // Those met on the road (core/host.js)
    Pedlar: () => t`Pedlar##a woman`,
    Hunter: () => t`Hunter##a woman`,
    "Wounded traveller": () => t`Wounded traveller##a woman`,
    Messenger: () => t`Messenger##a woman`,
    // A hired adventurer's calling (core/followers.js CALLING_WORDS)
    warrior: () => t`warrior##a woman`,
    ranger: () => t`ranger##a woman`,
    rogue: () => t`rogue##a woman`,
    mage: () => t`mage##a woman`,
    cleric: () => t`cleric##a woman`,
});

/**
 * What someone is (their title, their part, their calling: the core's English), in the player's
 * language, said as it's said of a woman where `sex` is "f" and the language says it otherwise
 * of one. Anything else as tr says it.
 */
export const saidOf = (words, sex = null) => (sex === "f" && typeof words === "string" && Object.hasOwn(WOMANS, words) ? WOMANS[words]() : tr(words));
