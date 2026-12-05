// What the wild's creatures leave behind (docs/WILDS.md): their parts, each worth what the
// adventurers' guild pays for it (the stronger the creature, the more), some good to eat or drink;
// and what each creature might have on it, each thing with its chance (never certain). The
// people-shaped ones carry a little gold and gear, as the orc does.
//
// When one's brought down, everyone near who's playing finds their own bundle of it (rolled for
// each of them: rollSpoils), seen only by them, to pick up or leave (core/host.js).
//
// Pure data and arithmetic, no DOM.

import { CREATURES, tierPower } from "./creatures.js";
import { rollTome, tomeOf } from "./spells.js";
import { w } from "./words.js";

/**
 * The creatures' parts: each one's name, what the guild pays for it (gold), what it looks like in
 * the pack (`icon`: a kind of picture, app/icons.js; `tint`: its colour), and what it does if it's
 * eaten or drunk (`use`: as a draught's, progress.js ITEMS).
 */
export const PARTS = Object.freeze({
    ratTail: { label: w`Rat tail`, worth: 2, icon: "tail", tint: "#c9938a" },
    ratTooth: { label: w`Rat's incisors`, worth: 3, icon: "fang", tint: "#e6c77c" },
    quill: { label: w`Porcupine quill`, worth: 2, icon: "quill", tint: "#e8e0cc" },
    slimeGel: { label: w`Slime jelly`, worth: 3, icon: "gel", tint: "#58c040" },
    batWing: { label: w`Bat wing`, worth: 2, icon: "wing", tint: "#4a3a34" },
    wolfPelt: { label: w`Wolf pelt`, worth: 7, icon: "pelt", tint: "#6a655c" },
    wolfFang: { label: w`Wolf fang`, worth: 4, icon: "fang", tint: "#efe6d0" },
    boarTusk: { label: w`Boar tusk`, worth: 6, icon: "tusk", tint: "#ece2c8" },
    boarHide: { label: w`Boar hide`, worth: 6, icon: "hide", tint: "#6e5440" },
    boarMeat: { label: w`Boar meat`, worth: 3, icon: "meat", tint: "#b8483e", use: { heal: 15 } },
    snakeSkin: { label: w`Adder skin`, worth: 5, icon: "skin", tint: "#7a7a40" },
    venomSac: { label: w`Venom sac`, worth: 7, icon: "gland", tint: "#9ac04a" },
    bearPelt: { label: w`Bear pelt`, worth: 16, icon: "pelt", tint: "#5a3e28" },
    bearClaw: { label: w`Bear claw`, worth: 8, icon: "claw", tint: "#2a2018" },
    bearMeat: { label: w`Bear meat`, worth: 5, icon: "meat", tint: "#a0403a", use: { heal: 25 } },
    pumaPelt: { label: w`Puma pelt`, worth: 14, icon: "pelt", tint: "#b08050" },
    pumaClaw: { label: w`Puma claw`, worth: 7, icon: "claw", tint: "#3a2a1a" },
    direPelt: { label: w`Dire wolf pelt`, worth: 12, icon: "pelt", tint: "#2e2c2e" },
    direFang: { label: w`Dire wolf fang`, worth: 8, icon: "fang", tint: "#f4ecd8" },
    werewolfPelt: { label: w`Werewolf pelt`, worth: 26, icon: "pelt", tint: "#4a4440" },
    werewolfClaw: { label: w`Werewolf claw`, worth: 15, icon: "claw", tint: "#d8c8b0" },
    moonfangPelt: { label: w`The Moonfang's pelt`, worth: 90, icon: "pelt", tint: "#1c1a1c" },
    moonfangFang: { label: w`The Moonfang's fang`, worth: 55, icon: "fang", tint: "#e8eeff" },
    goblinEar: { label: w`Goblin ear`, worth: 4, icon: "ear", tint: "#6a8a3a" },
    boneDust: { label: w`Bone dust`, worth: 5, icon: "dust", tint: "#d8cfb4" },
    oldSkull: { label: w`Old skull`, worth: 6, icon: "skull", tint: "#d8cfb4" },
    cultSigil: { label: w`Cult sigil`, worth: 8, icon: "sigil", tint: "#8a2f5a" },
    trollHide: { label: w`Troll hide`, worth: 22, icon: "hide", tint: "#6b7a6a" },
    trollBlood: { label: w`Troll's blood`, worth: 15, icon: "vial", tint: "#4a7a3a", use: { heal: 40 } },
    ogreTooth: { label: w`Ogre tooth`, worth: 12, icon: "fang", tint: "#e0d0a0" },
    ogreHide: { label: w`Ogre hide`, worth: 18, icon: "hide", tint: "#a08060" },
    wyvernScale: { label: w`Wyvern scale`, worth: 20, icon: "scale", tint: "#3e5a4a" },
    wyvernSting: { label: w`Wyvern sting`, worth: 30, icon: "sting", tint: "#d8ccaa" },
    shuckFur: { label: w`Spectral fur`, worth: 18, icon: "pelt", tint: "#20202a" },
    shuckFang: { label: w`Shuck fang`, worth: 14, icon: "fang", tint: "#ff7a5a" },
    boggartCharm: { label: w`Boggart's charm`, worth: 10, icon: "charm", tint: "#8a6a3a" },
    badgerPelt: { label: w`Badger pelt`, worth: 6, icon: "pelt", tint: "#8a8680" },
    badgerClaw: { label: w`Badger claw`, worth: 4, icon: "claw", tint: "#1e1c1a" },
    bullHide: { label: w`Wild bull's hide`, worth: 12, icon: "hide", tint: "#e8e2d4" },
    bullHorn: { label: w`Wild bull's horn`, worth: 9, icon: "tusk", tint: "#e0d4b8" },
    beef: { label: w`Beef`, worth: 4, icon: "meat", tint: "#b8483e", use: { heal: 20 } },
    rookFeather: { label: w`Rook feather`, worth: 2, icon: "wing", tint: "#16161c" },
    knuckerScale: { label: w`Knucker scale`, worth: 18, icon: "scale", tint: "#3a4a3a" },
    knuckerFang: { label: w`Knucker fang`, worth: 12, icon: "fang", tint: "#efe6d0" },
    witchStraw: { label: w`Bewitched straw`, worth: 7, icon: "wood", tint: "#d8b860" },
    sackFace: { label: w`Hodmedod's sack face`, worth: 12, icon: "silk", tint: "#b89c6a" },
    wispEssence: { label: w`Wisp essence`, worth: 12, icon: "essence", tint: "#9ae8ff", use: { stamina: 1000 } },
    heartwood: { label: w`Blighted heartwood`, worth: 25, icon: "wood", tint: "#5a4a3a" },
    blightCap: { label: w`Blight cap`, worth: 12, icon: "fungus", tint: "#8a4a9a" },
    mandrakeRoot: { label: w`Mandrake root`, worth: 8, icon: "wood", tint: "#a88a5e", use: { heal: 18 } },
    houndPelt: { label: w`Otherworld hound's pelt`, worth: 16, icon: "pelt", tint: "#eceae4" },
    houndEar: { label: w`Red hound's ear`, worth: 9, icon: "ear", tint: "#a82a20" },
    pixieDust: { label: w`Pixie dust`, worth: 9, icon: "dust", tint: "#7ae8a8", use: { stamina: 500 } },
    hartHide: { label: w`Hart hide`, worth: 8, icon: "hide", tint: "#8a5634" },
    antler: { label: w`Hart's antler`, worth: 10, icon: "tusk", tint: "#d8c8a4" },
    venison: { label: w`Venison`, worth: 4, icon: "meat", tint: "#a8443a", use: { heal: 18 } },
    kelpieMane: { label: w`Kelpie's mane`, worth: 18, icon: "silk", tint: "#2a5a3a" },
    kelpieBridle: { label: w`Kelpie's bridle`, worth: 40, icon: "charm", tint: "#9ab8a8" },
    spiderSilk: { label: w`Spider silk`, worth: 6, icon: "silk", tint: "#e8e8f0" },
    venomGland: { label: w`Venom gland`, worth: 8, icon: "gland", tint: "#8a2020" },
    shadowPelt: { label: w`Shadow pelt`, worth: 30, icon: "pelt", tint: "#2a1e3a" },
    shadowClaw: { label: w`Shadow claw`, worth: 18, icon: "claw", tint: "#a060ff" },
    olmSkin: { label: w`Olm skin`, worth: 5, icon: "skin", tint: "#ead0c6" },
    olmGills: { label: w`Olm gills`, worth: 6, icon: "gland", tint: "#d8807e" },
    centipedeFang: { label: w`Centipede fang`, worth: 5, icon: "fang", tint: "#5a1a14" },
    basiliskEye: { label: w`Basilisk's eye`, worth: 26, icon: "core", tint: "#e8d040" },
    crownScale: { label: w`Basilisk's crown scale`, worth: 18, icon: "scale", tint: "#f0ecd8" },
    barrowRing: { label: w`Barrow ring`, worth: 24, icon: "charm", tint: "#c8a840" },
    rustedMail: { label: w`Rusted mail rings`, worth: 10, icon: "ingot", tint: "#4e4a42" },
    mareHair: { label: w`Mare's hair`, worth: 9, icon: "silk", tint: "#2a2430" },
    nightmareShard: { label: w`Nightmare shard`, worth: 20, icon: "shard", tint: "#d0a8ff" },
    hyenaHide: { label: w`Hyena hide`, worth: 6, icon: "hide", tint: "#a08a5a" },
    hyenaJaw: { label: w`Hyena jaw`, worth: 5, icon: "jaw", tint: "#e6dcc4" },
    scorpionSting: { label: w`Scorpion sting`, worth: 9, icon: "sting", tint: "#b89458" },
    carapace: { label: w`Carapace plate`, worth: 7, icon: "plate", tint: "#b89458" },
    jackalPelt: { label: w`Jackal pelt`, worth: 5, icon: "pelt", tint: "#b47c42" },
    jackalTooth: { label: w`Jackal tooth`, worth: 3, icon: "fang", tint: "#efe6d0" },
    buffaloHide: { label: w`Buffalo hide`, worth: 18, icon: "hide", tint: "#2c2622" },
    buffaloHorn: { label: w`Buffalo horn`, worth: 14, icon: "tusk", tint: "#4a4238" },
    nandiPelt: { label: w`Nandi bear pelt`, worth: 26, icon: "pelt", tint: "#6e5c48" },
    nandiClaw: { label: w`Nandi bear claw`, worth: 15, icon: "claw", tint: "#1e1812" },
    locusts: { label: w`Locusts`, worth: 2, icon: "meat", tint: "#8a8436", use: { heal: 8 } },
    cobraSkin: { label: w`Cobra skin`, worth: 10, icon: "skin", tint: "#6a5a40" },
    frogLegs: { label: w`Frog legs`, worth: 3, icon: "meat", tint: "#9ac060", use: { heal: 12 } },
    poisonSkin: { label: w`Poison frog skin`, worth: 8, icon: "skin", tint: "#5a7a2a" },
    crocHide: { label: w`Crocodile hide`, worth: 20, icon: "hide", tint: "#3e4a2c" },
    crocTooth: { label: w`Crocodile tooth`, worth: 8, icon: "fang", tint: "#e8e0c0" },
    leech: { label: w`Leech`, worth: 4, icon: "gel", tint: "#2e3020" },
    jaguarPelt: { label: w`Jaguar pelt`, worth: 16, icon: "pelt", tint: "#d09a42" },
    jaguarFang: { label: w`Jaguar fang`, worth: 9, icon: "fang", tint: "#f0e6d0" },
    boaSkin: { label: w`Boa skin`, worth: 20, icon: "skin", tint: "#8c7a58" },
    bloodflyWing: { label: w`Bloodfly wings`, worth: 2, icon: "wing", tint: "#b8c0c8" },
    ahuizotlPelt: { label: w`Ahuizotl pelt`, worth: 14, icon: "pelt", tint: "#16161a" },
    ahuizotlHand: { label: w`Ahuizotl's tail-hand`, worth: 16, icon: "claw", tint: "#3a2c26" },
    magmaCore: { label: w`Magma core`, worth: 18, icon: "core", tint: "#ff7020" },
    obsidian: { label: w`Obsidian shard`, worth: 10, icon: "shard", tint: "#2a2230" },
    stoneTusk: { label: w`Stone tusk`, worth: 22, icon: "tusk", tint: "#b8b0a0" },
    geodeHeart: { label: w`Geode heart`, worth: 30, icon: "core", tint: "#c080ff" },
    gilaSkin: { label: w`Gila monster skin`, worth: 6, icon: "skin", tint: "#e07a4a" },
    salamanderSkin: { label: w`Salamander skin`, worth: 12, icon: "skin", tint: "#1a1412" },
    emberGland: { label: w`Ember gland`, worth: 10, icon: "gland", tint: "#ffa020" },
    wormHide: { label: w`Death worm hide`, worth: 12, icon: "hide", tint: "#a83a2a" },
    acidSac: { label: w`Acid sac`, worth: 10, icon: "gland", tint: "#c8d040" },
    vultureFeather: { label: w`Vulture feather`, worth: 4, icon: "wing", tint: "#2a241e" },
    vultureTalon: { label: w`Vulture talon`, worth: 5, icon: "claw", tint: "#c8c0b0" },
    chimeraMane: { label: w`Chimera's mane`, worth: 34, icon: "pelt", tint: "#5a3216" },
    chimeraHorn: { label: w`Chimera's horn`, worth: 26, icon: "tusk", tint: "#9a8a70" },
    fireGland: { label: w`Fire gland`, worth: 30, icon: "gland", tint: "#ff8010" },
    // (A cerberus's: a fang as long as a dagger, still warm)
    hellFang: { label: w`Hellhound fang`, worth: 45, icon: "fang", tint: "#ff4a1a" },
    // (The Order of the Bell's: the little bronze bell each wears on a cord, the Bell's cross on it)
    bellToken: { label: w`Bell of the Order`, worth: 12, icon: "charm", tint: "#b08840" },
    // (A demon of the Breach's: a horn as long as a forearm, ridged and bone-pale)
    demonHorn: { label: w`Demon's horn`, worth: 50, icon: "tusk", tint: "#d8ccb4" },
    dragonScale: { label: w`Drake scale`, worth: 60, icon: "scale", tint: "#6e1812" },
    dragonFang: { label: w`Drake fang`, worth: 90, icon: "fang", tint: "#f0e4c8" },
    dragonHeart: { label: w`Drake's heart`, worth: 250, icon: "heart", tint: "#c02010" },
    dreadthornScale: { label: w`Dreadthorn scale`, worth: 140, icon: "scale", tint: "#3a2a1c" },
    dreadthornHorn: { label: w`Dreadthorn horn`, worth: 220, icon: "tusk", tint: "#2a2018" },
    dreadthornHeart: { label: w`Dreadthorn's heart`, worth: 700, icon: "heart", tint: "#ff5a14" },
    spectralVeil: { label: w`Spectral veil`, worth: 16, icon: "silk", tint: "#c8dcea" },
    ectoplasm: { label: w`Ectoplasm`, worth: 12, icon: "gel", tint: "#a8e8e0" },
    wraithShroud: { label: w`Wraith's shroud`, worth: 26, icon: "silk", tint: "#24202c" },
    soulShard: { label: w`Soul shard`, worth: 32, icon: "shard", tint: "#8affc0" },
    crownShard: { label: w`Wight crown shard`, worth: 120, icon: "shard", tint: "#c8a840" },
    graveIron: { label: w`Grave-iron`, worth: 60, icon: "ingot", tint: "#3a3f4a" },
    frostHeart: { label: w`Frost heart`, worth: 140, icon: "heart", tint: "#80d0ff" },
    antMandible: { label: w`Ant mandible`, worth: 4, icon: "fang", tint: "#7a2a14" },
    acidGland: { label: w`Ant's acid gland`, worth: 7, icon: "gland", tint: "#c8a030" },
    queenMandible: { label: w`Ant Monster's mandible`, worth: 45, icon: "fang", tint: "#1c1618" },
    royalJelly: { label: w`Royal jelly`, worth: 30, icon: "gland", tint: "#f0d890", use: { heal: 40 } },
    nightglowGland: { label: w`Nightglow gland`, worth: 22, icon: "gland", tint: "#ff6040" },
    waspStinger: { label: w`Wasp's stinger`, worth: 8, icon: "sting", tint: "#2a2018" },
    waspWing: { label: w`Wasp's wing`, worth: 4, icon: "wing", tint: "#b0a8d0" },
    widowGland: { label: w`Black widow's venom gland`, worth: 18, icon: "gland", tint: "#c81818" },
    frostHide: { label: w`Frost troll hide`, worth: 70, icon: "hide", tint: "#b8c8d8" },
    riftScale: { label: w`Behemoth's scale`, worth: 160, icon: "scale", tint: "#1c241c" },
    riftSpine: { label: w`Glowing dorsal spine`, worth: 320, icon: "shard", tint: "#40ff90" },
    riftHeart: { label: w`Heart of the Behemoth`, worth: 1200, icon: "heart", tint: "#3ad0ff" },
    riftlingScale: { label: w`Riftling's scale`, worth: 26, icon: "scale", tint: "#24301e" },
    riftGland: { label: w`Rift-fire gland`, worth: 75, icon: "gland", tint: "#5aff90" },
    golemStone: { label: w`Runed golem stone`, worth: 90, icon: "shard", tint: "#8a857a" },
    blightCrystal: { label: w`Blighted crystal shard`, worth: 260, icon: "shard", tint: "#8a4ad0" },
    // (The rarer stuff the crafters work, docs/CRAFTING.md (core/materials.js INGREDIENTS): a black
    // widow's silk, the orcs' black steel, and the gold the Goblin King, a bandit chief and a drake
    // keep, and a gilded scarab's made of; and what the crafters' quarry is made of and keeps in it,
    // the golems, the treants, the gloomweaver and the moon moth: creatures.js, materials.js
    // NEW_BEASTS)
    widowSilk: { label: w`Black widow silk`, worth: 22, icon: "silk", tint: "#2a2430" },
    blackSteelIngot: { label: w`Black steel ingot`, worth: 40, icon: "ingot", tint: "#2a2c30" },
    goldIngot: { label: w`Gold ingot`, worth: 45, icon: "ingot", tint: "#e8b830" },
    mythrilIngot: { label: w`Mythril ingot`, worth: 80, icon: "ingot", tint: "#8ac8f0" },
    adamantiteIngot: { label: w`Adamantite ingot`, worth: 160, icon: "ingot", tint: "#2e5a48" },
    orichalcumIngot: { label: w`Orichalcum ingot`, worth: 340, icon: "ingot", tint: "#e07a30" },
    ironwood: { label: w`Ironwood`, worth: 70, icon: "wood", tint: "#4a4a4e" },
    ghostwood: { label: w`Ghostwood`, worth: 150, icon: "wood", tint: "#c8dce8" },
    sylvanwood: { label: w`Sylvanwood`, worth: 330, icon: "wood", tint: "#c8d8b0" },
    gloomsilk: { label: w`Gloomsilk`, worth: 150, icon: "silk", tint: "#3a2a5a" },
    moonsilk: { label: w`Moonsilk`, worth: 320, icon: "silk", tint: "#e8f0ff" },
    sapphire: { label: w`Sapphire`, worth: 80, icon: "gem", tint: "#2a5ad8" },
    diamond: { label: w`Diamond`, worth: 170, icon: "gem", tint: "#eef6ff" },
    starRuby: { label: w`Star ruby`, worth: 360, icon: "gem", tint: "#d81a3a" },
    ancientSap: { label: w`Ancient's sap`, worth: 300, icon: "gel", tint: "#e8a830" },
});

/**
 * What each creature might leave: gold (the people-shaped: [least, most], at its first tier), and
 * things, each with its chance (0 to 1) and how many ([least, most]); and, a master's own, one of
 * its `uniques` each time it falls, made for each player there (core/rare.js UNIQUES, makeUnique:
 * the Prior of the Bell's mace or shield).
 */
export const SPOILS = Object.freeze({
    rat: { items: [{ id: "ratTail", chance: 0.5 }, { id: "ratTooth", chance: 0.2 }] },
    porcupine: { items: [{ id: "quill", chance: 0.7, count: [1, 3] }] },
    slime: { items: [{ id: "slimeGel", chance: 0.6 }] },
    bats: { items: [{ id: "batWing", chance: 0.6, count: [1, 2] }] },
    wolf: { items: [{ id: "wolfPelt", chance: 0.35 }, { id: "wolfFang", chance: 0.45 }] },
    boar: { items: [{ id: "boarTusk", chance: 0.4 }, { id: "boarHide", chance: 0.3 }, { id: "boarMeat", chance: 0.5 }] },
    snake: { items: [{ id: "snakeSkin", chance: 0.35 }, { id: "venomSac", chance: 0.3 }] },
    bandit: { gold: [3, 12], items: [{ id: "potion", chance: 0.2 }, { id: "sword", chance: 0.04 }] },
    banditChief: { gold: [15, 40], items: [{ id: "potion", chance: 0.6 }, { id: "sword", chance: 0.15 }, { id: "goldIngot", chance: 0.15 }] },
    bear: { items: [{ id: "bearPelt", chance: 0.35 }, { id: "bearClaw", chance: 0.45 }, { id: "bearMeat", chance: 0.4 }] },
    puma: { items: [{ id: "pumaPelt", chance: 0.35 }, { id: "pumaClaw", chance: 0.45 }] },
    direWolf: { items: [{ id: "direPelt", chance: 0.35 }, { id: "direFang", chance: 0.45 }] },
    moonfang: { gold: [40, 110], items: [{ id: "moonfangPelt", chance: 0.9 }, { id: "moonfangFang", chance: 0.7 }, { id: "werewolfClaw", chance: 0.8, count: [2, 3] }] },
    // (A werewolf was someone once: what was in their purse, besides its pelt and claws)
    werewolf: { gold: [4, 14], items: [{ id: "werewolfPelt", chance: 0.45 }, { id: "werewolfClaw", chance: 0.55, count: [1, 2] }] },
    goblin: { gold: [2, 9], items: [{ id: "goblinEar", chance: 0.5 }, { id: "potion", chance: 0.1 }, { id: "goblinBomb", chance: 0.15 }] },
    goblinBomber: { gold: [2, 9], items: [{ id: "goblinBomb", chance: 0.75, count: [1, 3] }, { id: "goblinEar", chance: 0.5 }] },
    goblinKing: { gold: [10, 30], items: [{ id: "goblinBomb", chance: 0.9, count: [3, 5] }, { id: "tomeExplosion", chance: 0.05 }, { id: "goblinEar", chance: 0.9 }, { id: "goldIngot", chance: 0.3 }] },
    // (The orcs on a dungeon's throne: what they've taken from those they lord it over)
    orcWarlord: { gold: [25, 60], items: [{ id: "potion", chance: 0.6 }, { id: "goblinBomb", chance: 0.5, count: [1, 3] }, { id: "goblinEar", chance: 0.4 }, { id: "blackSteelIngot", chance: 0.3 }] },
    orcReaver: { gold: [20, 50], items: [{ id: "potion", chance: 0.6 }, { id: "sword", chance: 0.15 }, { id: "blackSteelIngot", chance: 0.25 }] },
    // (The Orc King and his champions: the plunder of the border villages; his raiders, what they
    // carried off from the last one)
    orcKing: { gold: [90, 180], items: [{ id: "potion", chance: 0.95, count: [1, 2] }, { id: "sword", chance: 0.3 }, { id: "blackSteelIngot", chance: 0.8, count: [1, 2] }] },
    orcIronjaw: { gold: [30, 70], items: [{ id: "potion", chance: 0.6 }, { id: "blackSteelIngot", chance: 0.4 }] },
    orcBloodtusk: { gold: [30, 70], items: [{ id: "potion", chance: 0.6 }, { id: "blackSteelIngot", chance: 0.4 }] },
    orcRaider: { gold: [5, 16], items: [{ id: "potion", chance: 0.12 }, { id: "blackSteelIngot", chance: 0.08 }] },
    // (The Order of the Bell: what's in their purses, the little bells they wear, and what they
    // carry, a sword of the Order's own make, core/gear.js DESIGNS; the Black Choir's and their
    // Prior's more of each)
    bellInitiate: { gold: [3, 10], items: [{ id: "potion", chance: 0.15 }, { id: "bellToken", chance: 0.25 }] },
    bellBrother: { gold: [6, 18], items: [{ id: "potion", chance: 0.25 }, { id: "bellToken", chance: 0.5 }, { id: "sword", chance: 0.05, look: "knightly" }] },
    bellRider: { gold: [18, 40], items: [{ id: "potion", chance: 0.4 }, { id: "bellToken", chance: 0.8 }, { id: "sword", chance: 0.08, look: "knightly" }] },
    choirRider: { gold: [26, 60], items: [{ id: "potion", chance: 0.5 }, { id: "bellToken", chance: 0.9, count: [1, 2] }, { id: "sword", chance: 0.1, look: "knightly" }] },
    bellSpearman: { gold: [6, 18], items: [{ id: "potion", chance: 0.25 }, { id: "bellToken", chance: 0.5 }] },
    bellMaceman: { gold: [6, 18], items: [{ id: "potion", chance: 0.25 }, { id: "bellToken", chance: 0.5 }, { id: "mace", chance: 0.06 }] },
    bellArcher: { gold: [5, 16], items: [{ id: "potion", chance: 0.2 }, { id: "bellToken", chance: 0.45 }, { id: "bow", chance: 0.05 }] },
    choirKnight: { gold: [20, 50], items: [{ id: "potion", chance: 0.5 }, { id: "bellToken", chance: 0.9, count: [1, 2] }] },
    // (And the Prior's own, one or the other each time he falls, made for each player there,
    // graded: `uniques`, core/rare.js UNIQUES vespers and bulwark; the host's #spoils)
    priorVane: { gold: [80, 160], items: [{ id: "potion", chance: 0.95, count: [1, 2] }, { id: "bellToken", chance: 0.95, count: [2, 4] }], uniques: ["vespers", "bulwark"] },
    skeleton: { gold: [1, 6], items: [{ id: "boneDust", chance: 0.5 }, { id: "oldSkull", chance: 0.2 }] },
    cultist: { gold: [4, 12], items: [{ id: "cultSigil", chance: 0.3 }, { id: "potion", chance: 0.15 }] },
    cultLeader: { gold: [30, 70], items: [{ id: "cultSigil", chance: 0.9, count: [1, 2] }, { id: "soulShard", chance: 0.4 }, { id: "potion", chance: 0.5 }] },
    troll: { items: [{ id: "trollHide", chance: 0.35 }, { id: "trollBlood", chance: 0.3 }] },
    ogre: { gold: [6, 20], items: [{ id: "ogreTooth", chance: 0.4 }, { id: "ogreHide", chance: 0.25 }] },
    wyvern: { items: [{ id: "wyvernScale", chance: 0.45, count: [1, 3] }, { id: "wyvernSting", chance: 0.25 }] },
    blackShuck: { items: [{ id: "shuckFur", chance: 0.4 }, { id: "shuckFang", chance: 0.35 }] },
    boggart: { gold: [2, 8], items: [{ id: "boggartCharm", chance: 0.4 }] },
    badger: { items: [{ id: "badgerPelt", chance: 0.35 }, { id: "badgerClaw", chance: 0.4 }] },
    wildBull: { items: [{ id: "bullHide", chance: 0.35 }, { id: "bullHorn", chance: 0.35 }, { id: "beef", chance: 0.5 }] },
    rookFlock: { items: [{ id: "rookFeather", chance: 0.6, count: [1, 3] }] },
    knucker: { items: [{ id: "knuckerScale", chance: 0.45, count: [1, 2] }, { id: "knuckerFang", chance: 0.35 }] },
    hodmedod: { items: [{ id: "witchStraw", chance: 0.6, count: [1, 3] }, { id: "sackFace", chance: 0.2 }] },
    wisp: { items: [{ id: "wispEssence", chance: 0.5 }] },
    treant: { items: [{ id: "heartwood", chance: 0.4 }, { id: "blightCap", chance: 0.4, count: [1, 2] }] },
    mandrake: { items: [{ id: "mandrakeRoot", chance: 0.55 }] },
    cwnAnnwn: { items: [{ id: "houndPelt", chance: 0.3 }, { id: "houndEar", chance: 0.4 }] },
    pixies: { items: [{ id: "pixieDust", chance: 0.5 }] },
    hart: { items: [{ id: "hartHide", chance: 0.35 }, { id: "antler", chance: 0.4 }, { id: "venison", chance: 0.5 }] },
    kelpie: { items: [{ id: "kelpieMane", chance: 0.4 }, { id: "kelpieBridle", chance: 0.08 }] },
    caveSpider: { items: [{ id: "spiderSilk", chance: 0.5, count: [1, 2] }, { id: "venomGland", chance: 0.3 }] },
    shadowStalker: { items: [{ id: "shadowPelt", chance: 0.35 }, { id: "shadowClaw", chance: 0.4 }] },
    olm: { items: [{ id: "olmSkin", chance: 0.4 }, { id: "olmGills", chance: 0.3 }] },
    centipede: { items: [{ id: "centipedeFang", chance: 0.45 }, { id: "carapace", chance: 0.3 }] },
    ant: { items: [{ id: "antMandible", chance: 0.45 }, { id: "acidGland", chance: 0.25 }] },
    greatCentipede: { items: [{ id: "centipedeFang", chance: 0.6, count: [1, 2] }, { id: "carapace", chance: 0.45 }] },
    dungeonSpider: { items: [{ id: "spiderSilk", chance: 0.5, count: [1, 2] }, { id: "venomGland", chance: 0.3 }] },
    eliteDungeonSpider: { items: [{ id: "spiderSilk", chance: 0.8, count: [2, 3] }, { id: "venomGland", chance: 0.6 }, { id: "nightglowGland", chance: 0.35 }] },
    dungeonScorpion: { items: [{ id: "scorpionSting", chance: 0.6 }, { id: "carapace", chance: 0.5, count: [1, 2] }] },
    giantCockroach: { items: [{ id: "carapace", chance: 0.3 }] },
    dungeonWasp: { items: [{ id: "waspStinger", chance: 0.45 }, { id: "waspWing", chance: 0.5, count: [1, 2] }] },
    blackWidow: { items: [{ id: "spiderSilk", chance: 0.7, count: [1, 3] }, { id: "widowGland", chance: 0.5 }, { id: "widowSilk", chance: 0.4 }] },
    // (What's left in the Ant Monster's nest of those it's eaten, besides its mandibles and jelly)
    antMonster: { gold: [10, 30], items: [{ id: "queenMandible", chance: 0.8 }, { id: "royalJelly", chance: 0.6, count: [1, 2] }, { id: "acidGland", chance: 0.7, count: [1, 2] }] },
    basilisk: { items: [{ id: "basiliskEye", chance: 0.3 }, { id: "crownScale", chance: 0.4 }] },
    draugr: { gold: [2, 8], items: [{ id: "barrowRing", chance: 0.25 }, { id: "rustedMail", chance: 0.35 }, { id: "boneDust", chance: 0.4 }] },
    mare: { items: [{ id: "mareHair", chance: 0.4 }, { id: "nightmareShard", chance: 0.25 }] },
    hyena: { items: [{ id: "hyenaHide", chance: 0.35 }, { id: "hyenaJaw", chance: 0.35 }] },
    scorpion: { items: [{ id: "scorpionSting", chance: 0.4 }, { id: "carapace", chance: 0.4 }] },
    jackal: { items: [{ id: "jackalPelt", chance: 0.3 }, { id: "jackalTooth", chance: 0.4 }] },
    capeBuffalo: { items: [{ id: "buffaloHide", chance: 0.35 }, { id: "buffaloHorn", chance: 0.35 }, { id: "beef", chance: 0.5 }] },
    nandiBear: { items: [{ id: "nandiPelt", chance: 0.35 }, { id: "nandiClaw", chance: 0.45 }] },
    locustSwarm: { items: [{ id: "locusts", chance: 0.6, count: [1, 3] }] },
    spittingCobra: { items: [{ id: "cobraSkin", chance: 0.35 }, { id: "venomSac", chance: 0.35 }] },
    bogFrog: { items: [{ id: "frogLegs", chance: 0.55 }, { id: "poisonSkin", chance: 0.3 }] },
    crocodile: { items: [{ id: "crocHide", chance: 0.35 }, { id: "crocTooth", chance: 0.5, count: [1, 2] }] },
    giantLeech: { items: [{ id: "leech", chance: 0.5 }] },
    jaguar: { items: [{ id: "jaguarPelt", chance: 0.35 }, { id: "jaguarFang", chance: 0.45 }] },
    boa: { items: [{ id: "boaSkin", chance: 0.4 }] },
    bloodflies: { items: [{ id: "bloodflyWing", chance: 0.5, count: [1, 2] }] },
    ahuizotl: { items: [{ id: "ahuizotlPelt", chance: 0.35 }, { id: "ahuizotlHand", chance: 0.3 }] },
    magmaSlime: { items: [{ id: "magmaCore", chance: 0.4 }, { id: "obsidian", chance: 0.4 }] },
    rockTusker: { items: [{ id: "stoneTusk", chance: 0.45 }, { id: "geodeHeart", chance: 0.2 }] },
    gilaMonster: { items: [{ id: "gilaSkin", chance: 0.35 }, { id: "venomSac", chance: 0.3 }] },
    salamander: { items: [{ id: "salamanderSkin", chance: 0.35 }, { id: "emberGland", chance: 0.3 }] },
    deathWorm: { items: [{ id: "wormHide", chance: 0.35 }, { id: "acidSac", chance: 0.35 }] },
    vultureFlock: { items: [{ id: "vultureFeather", chance: 0.5, count: [1, 2] }, { id: "vultureTalon", chance: 0.3 }] },
    chimera: { items: [{ id: "chimeraMane", chance: 0.4 }, { id: "chimeraHorn", chance: 0.35 }, { id: "fireGland", chance: 0.3 }] },
    dragon: { gold: [30, 80], items: [{ id: "dragonScale", chance: 0.9, count: [2, 4] }, { id: "dragonFang", chance: 0.5 }, { id: "dragonHeart", chance: 0.3 }, { id: "goldIngot", chance: 0.6, count: [1, 2] }] },
    dreadthorn: { gold: [120, 240], items: [{ id: "dreadthornScale", chance: 0.95, count: [3, 5] }, { id: "dreadthornHorn", chance: 0.6 }, { id: "dreadthornHeart", chance: 0.5 }] },
    ghost: { items: [{ id: "spectralVeil", chance: 0.4 }, { id: "ectoplasm", chance: 0.35 }] },
    wraith: { items: [{ id: "wraithShroud", chance: 0.4 }, { id: "soulShard", chance: 0.3 }] },
    wightLord: { gold: [20, 60], items: [{ id: "crownShard", chance: 0.5 }, { id: "graveIron", chance: 0.5 }] },
    frostTroll: { items: [{ id: "frostHeart", chance: 0.45 }, { id: "frostHide", chance: 0.5 }] },
    fiend: { gold: [10, 30], items: [{ id: "fireGland", chance: 0.3 }, { id: "soulShard", chance: 0.2 }, { id: "obsidian", chance: 0.25 }] },
    // (The Behemoth of the Rift: scales off its hide, a spine that still glows, and its heart)
    kaiju: { items: [{ id: "riftScale", chance: 0.95, count: [4, 7] }, { id: "riftSpine", chance: 0.8, count: [1, 2] }, { id: "riftHeart", chance: 0.6 }] },
    riftling: { items: [{ id: "riftlingScale", chance: 0.7, count: [1, 2] }, { id: "riftGland", chance: 0.2 }] },
    riftStalker: { items: [{ id: "riftlingScale", chance: 0.9, count: [2, 4] }, { id: "riftGland", chance: 0.8 }, { id: "riftSpine", chance: 0.25 }] },
    // (The Stone Golem of Harrowstone: the stones its maker cut his runes in, and splinters of the
    // flawed crystal at its heart, dark with the blight in it; the cleansed shard its rare card's
    // own: core/rare.js UNIQUES)
    stoneGolem: { items: [{ id: "golemStone", chance: 0.95, count: [3, 6] }, { id: "blightCrystal", chance: 0.7, count: [1, 2] }] },
    // (The River of Fire's master: what the lord pays it in)
    greaterDemon: { gold: [40, 90], items: [{ id: "obsidian", chance: 0.7, count: [1, 2] }, { id: "soulShard", chance: 0.5 }, { id: "fireGland", chance: 0.4 }] },
    demonLord: { gold: [60, 140], items: [{ id: "obsidian", chance: 0.8, count: [2, 3] }, { id: "soulShard", chance: 0.6 }, { id: "fireGland", chance: 0.5 }] },
    // (Vharzul the Greenflame: the Lord's, his reward besides: core/rare.js RARE_CARDS vharzul)
    vharzul: { gold: [80, 160], items: [{ id: "obsidian", chance: 0.9, count: [2, 3] }, { id: "soulShard", chance: 0.8 }, { id: "fireGland", chance: 0.6 }] },
    // (A hell's cerberus, the Halls of Bone's master: its fangs, its fire's glands, the bones of the
    // dead it kept down; Ashmaw's the same, more of them, its reward besides: core/rare.js RARE_CARDS
    // ashmaw)
    cerberus: { gold: [30, 70], items: [{ id: "hellFang", chance: 0.9, count: [1, 2] }, { id: "fireGland", chance: 0.6 }, { id: "boneDust", chance: 0.5, count: [1, 2] }, { id: "soulShard", chance: 0.3 }] },
    ashmaw: { gold: [70, 140], items: [{ id: "hellFang", chance: 0.95, count: [2, 3] }, { id: "fireGland", chance: 0.8, count: [1, 2] }, { id: "soulShard", chance: 0.5 }] },
    // (The Demon Boss, the Breach's master: its horns, its fire's glands, the cult's offerings and
    // the obsidian it walks on; Ashkhar's horns, more of them, and the frost at its heart, its
    // reward besides: core/rare.js RARE_CARDS ashkhar)
    demonBoss: { gold: [35, 80], items: [{ id: "demonHorn", chance: 0.9, count: [1, 2] }, { id: "fireGland", chance: 0.5 }, { id: "obsidian", chance: 0.5, count: [1, 2] }, { id: "cultSigil", chance: 0.4, count: [1, 2] }, { id: "soulShard", chance: 0.3 }] },
    ashkhar: { gold: [70, 140], items: [{ id: "demonHorn", chance: 0.95, count: [2, 3] }, { id: "frostHeart", chance: 0.6 }, { id: "soulShard", chance: 0.5 }] },
    // (A hell's flayed: the Breach's with what the cult gave them and what burnt them, the Halls of
    // Bone's with their bones and their crowns' gold)
    flayling: { gold: [2, 8], items: [{ id: "boneDust", chance: 0.3 }, { id: "cultSigil", chance: 0.15 }] },
    cinderHusk: { gold: [3, 10], items: [{ id: "emberGland", chance: 0.35 }, { id: "obsidian", chance: 0.2 }] },
    pyreAcolyte: { gold: [6, 16], items: [{ id: "cultSigil", chance: 0.4 }, { id: "fireGland", chance: 0.25 }, { id: "potion", chance: 0.15 }] },
    ossuaryPriest: { gold: [8, 20], items: [{ id: "oldSkull", chance: 0.4 }, { id: "boneDust", chance: 0.5 }, { id: "soulShard", chance: 0.2 }] },
    dirgeWarden: { gold: [10, 26], items: [{ id: "graveIron", chance: 0.4 }, { id: "rustedMail", chance: 0.3 }] },
    flayedHierarch: { gold: [20, 50], items: [{ id: "crownShard", chance: 0.5 }, { id: "soulShard", chance: 0.4 }, { id: "oldSkull", chance: 0.3 }] },
    // (A hell's gorgers: what they've swallowed, and what the fire's made of it)
    slagGorger: { gold: [4, 12], items: [{ id: "magmaCore", chance: 0.3 }, { id: "obsidian", chance: 0.35 }] },
    forgeBrute: { gold: [8, 20], items: [{ id: "obsidian", chance: 0.4 }, { id: "fireGland", chance: 0.25 }, { id: "graveIron", chance: 0.2 }] },
    chainedGlutton: { gold: [15, 40], items: [{ id: "boneDust", chance: 0.5 }, { id: "oldSkull", chance: 0.35 }, { id: "soulShard", chance: 0.3 }] },
    bloatGorger: { gold: [4, 12], items: [{ id: "boneDust", chance: 0.4 }, { id: "rustedMail", chance: 0.2 }] },
    pitRavager: { gold: [6, 16], items: [{ id: "boneDust", chance: 0.35 }, { id: "rustedMail", chance: 0.3 }, { id: "oldSkull", chance: 0.2 }] },
    gorgerWarlord: { gold: [30, 70], items: [{ id: "crownShard", chance: 0.4 }, { id: "soulShard", chance: 0.5 }, { id: "obsidian", chance: 0.5, count: [1, 2] }] },
    // (The Lord of the Pit's henchmen: what he pays them in; a hell's walkers, what they've taken)
    henchman: { gold: [12, 30], items: [{ id: "soulShard", chance: 0.3 }, { id: "obsidian", chance: 0.3 }, { id: "crownShard", chance: 0.1 }] },
    ...Object.fromEntries(["brimstoneWalker", "ashWalker", "hellwalker", "bileWalker"].map((id) => [id, { gold: [6, 16], items: [{ id: "boneDust", chance: 0.35 }, { id: "soulShard", chance: 0.15 }, { id: "obsidian", chance: 0.2 }] }])),
    // (What's set out in a boss's arena to be broken: what was in it, an egg clutch's royal jelly,
    // an egg sac's silk, a soul jar's shard)
    antClutch: { items: [{ id: "royalJelly", chance: 0.3 }] },
    eggSac: { items: [{ id: "spiderSilk", chance: 0.6, count: [1, 2] }] },
    soulJar: { items: [{ id: "soulShard", chance: 0.3 }] },
    // (The crafters' quarry (docs/CRAFTING.md *New beasts*): the metal each golem's made of and the
    // stone grown in its chest; the gold a gilded scarab's shell is, and its plates; each treant's
    // wood, a ghostwood treant's ectoplasm and an ancient's sap; a gloomweaver's silk and its venom
    // gland; a moon moth's silk and the dust off its wings)
    mythrilGolem: { items: [{ id: "mythrilIngot", chance: 0.6, count: [1, 2] }, { id: "sapphire", chance: 0.15 }] },
    adamantiteGolem: { items: [{ id: "adamantiteIngot", chance: 0.55, count: [1, 2] }, { id: "diamond", chance: 0.12 }] },
    orichalcumColossus: { items: [{ id: "orichalcumIngot", chance: 0.6, count: [1, 2] }, { id: "starRuby", chance: 0.15 }] },
    gildedScarab: { items: [{ id: "goldIngot", chance: 0.12 }, { id: "carapace", chance: 0.4 }] },
    ironbarkTreant: { items: [{ id: "ironwood", chance: 0.5, count: [1, 2] }] },
    ghostwoodTreant: { items: [{ id: "ghostwood", chance: 0.5 }, { id: "ectoplasm", chance: 0.35 }] },
    sylvanAncient: { items: [{ id: "sylvanwood", chance: 0.6, count: [1, 2] }, { id: "ancientSap", chance: 0.3 }] },
    gloomweaver: { items: [{ id: "gloomsilk", chance: 0.6, count: [1, 2] }, { id: "widowGland", chance: 0.5 }] },
    moonMoth: { items: [{ id: "moonsilk", chance: 0.5 }, { id: "pixieDust", chance: 0.5, count: [1, 2] }] },
});

/**
 * A spell's tome (spells.js TOMES), carried now and then by a creature with hands (creatures.js
 * `hands`: never a beast) from the middle tiers on (`tier`): as likely as `chance` at that tier, a
 * little likelier each tier beyond (`perTier`); on one of the perilous places' unique creatures,
 * `perilous`. Which tome, as rare as each is (spells.js TOME_RARITY).
 */
export const TOME_DROP = Object.freeze({ tier: 4, chance: 0.03, perTier: 0.005, perilous: 0.2 });

/** How likely any foe of the wild's, of any tier, is to leave a Tome of Evaluate (spells.js evaluate): about one in forty. */
export const EVALUATE_DROP = 0.025;

/**
 * What an elite (creatures.js ELITES; docs/WILDS.md *Elites*) leaves each player near it when it
 * falls, beyond what one of its kind would: its kind's gold `gold` times over (and a `purse`
 * [least, most] as much, for a kind that carries none); its kind's things likelier, as if found
 * `better` tiers above its least; its tome, on one with hands, `tome` times as likely, from any
 * tier. And always a prize: a piece of gear, or (`charm` of the time) a charm, made as a cache's
 * gear `up` tiers further out would be (caches.js elitePrize).
 */
export const ELITE_SPOILS = Object.freeze({ gold: 3, purse: [3, 8], better: 8, tome: 4, charm: 0.3, up: 2 });

/** How much likelier a thing is to be found for each tier a creature's above its least (up to MOST_CHANCE). */
export const CHANCE_PER_TIER = 0.04;
const MOST_CHANCE = 0.95;

/**
 * What one player finds on a creature they were near when it fell (random.js random): { gold,
 * items: [{ id, quality, count }] }, for its tier: its gold that much more (as its strength is:
 * creatures.js tierPower), each thing a little likelier. Often nothing at all. More, on an
 * `elite` (ELITE_SPOILS; its prize apart: caches.js elitePrize). On an `extra` one (one more of
 * its pack than there'd have been against a player alone: docs/WILDS.md *What they leave*), its
 * gold and its parts only: no gear, no tome, nothing else it carried.
 */
export function rollSpoils(creature, tier, random, least = tier, { elite = false, extra = false } = {}) {
    const table = SPOILS[creature];

    if (!table) {
        return { gold: 0, items: [] };
    }

    const above = Math.max(0, tier - least) + (elite ? ELITE_SPOILS.better : 0);
    const purse = table.gold ?? (elite ? ELITE_SPOILS.purse : null);
    const gold = purse ? Math.round(random.int(...purse) * tierPower(tier) * (elite ? ELITE_SPOILS.gold : 1)) : 0;
    const items = [];

    for (const { id, chance, count = [1, 1], look = null } of table.items) {
        if (random.chance(Math.min(MOST_CHANCE, chance + above * CHANCE_PER_TIER))) {
            items.push({ id, quality: "common", count: random.int(...count), ...(look ? { look } : {}) });
        }
    }

    // (Now and then, carried by one with hands, from the middle tiers on: a tome; likelier, and
    // at any tier, on an elite)
    const { hands, perilous } = CREATURES[creature] ?? {};

    if (hands && (tier >= TOME_DROP.tier || elite) && random.chance(perilous ? TOME_DROP.perilous : (TOME_DROP.chance + Math.max(0, tier - TOME_DROP.tier) * TOME_DROP.perTier) * (elite ? ELITE_SPOILS.tome : 1))) {
        items.push({ id: tomeOf(rollTome(random)), quality: "common", count: 1 });
    }

    // (On any of them, now and then: a Tome of Evaluate, EVALUATE_DROP)
    if (random.chance(EVALUATE_DROP)) {
        items.push({ id: tomeOf("evaluate"), quality: "common", count: 1 });
    }

    // (One more than there'd have been against a player alone: its gold and its parts, no more;
    // rolled all the same, so the world's dice go on as they would)
    return { gold, items: extra ? items.filter(({ id }) => PARTS[id]) : items };
}
