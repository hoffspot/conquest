// What gear is made of at a crafter's (docs/CRAFTING.md): its ingredients, each a metal, a wood, a
// cloth, a leather, a gem or an essence (a creature's part kept for what's in it), and each of a
// make (progress.js QUALITIES), from the commonest to the legendary. The commoner metals, woods,
// cloths, leathers and gems are sold at the shops (MATERIALS); the rarer come only off the wild's
// creatures (spoils.js PARTS: the parts they've always left, and some new), or back from gear
// broken down at a crafter's (recipes.js SALVAGE).
//
// Each ingredient brings one power to what's made of it, its family's (FAMILIES): which of the
// gear's bonuses (gear.js STATS, and the new blows of ON_BLOW) it is depends on what's made, a
// weapon that strikes, a wand or grimoire, or anything worn. How strong, by its make (MAKE_STRENGTH)
// and the piece's level, rolled within its range as a found piece's bonuses are (crafting.js).
//
// Pure data, no DOM: the crafters' rules (crafting.js), the pack and the bestiary read it.

import { w } from "./words.js";

/**
 * The ingredients sold at the shops (the commoner grades: recipes.js CRAFTERS `sells`), and not
 * off any creature: each one's name, what it costs (gold), and what it looks like in the pack
 * (`icon`, a kind of picture, and `tint`, its colour: app/icons.js, as a creature's part's).
 */
export const MATERIALS = Object.freeze({
    // Metals, as ingots
    bronzeIngot: { label: w`Bronze ingot`, price: 6, icon: "ingot", tint: "#b8803a" },
    ironIngot: { label: w`Iron ingot`, price: 8, icon: "ingot", tint: "#6e7178" },
    steelIngot: { label: w`Steel ingot`, price: 24, icon: "ingot", tint: "#a9b4bf" },
    silverIngot: { label: w`Silver ingot`, price: 30, icon: "ingot", tint: "#d8dde4" },
    // Woods, sawn and seasoned
    pineWood: { label: w`Pine wood`, price: 4, icon: "wood", tint: "#d8b47a" },
    birchWood: { label: w`Birch wood`, price: 5, icon: "wood", tint: "#e6dcc4" },
    oakWood: { label: w`Oak wood`, price: 6, icon: "wood", tint: "#8a6234" },
    ashWood: { label: w`Ash wood`, price: 16, icon: "wood", tint: "#c8a878" },
    yewWood: { label: w`Yew wood`, price: 20, icon: "wood", tint: "#b0582e" },
    mahoganyWood: { label: w`Mahogany`, price: 22, icon: "wood", tint: "#6e2a1a" },
    // Cloths, by the bolt
    linenBolt: { label: w`Bolt of linen`, price: 4, icon: "bolt", tint: "#e8e0cc" },
    woolBolt: { label: w`Bolt of wool`, price: 5, icon: "bolt", tint: "#8a7a64" },
    silkBolt: { label: w`Bolt of silk`, price: 26, icon: "bolt", tint: "#c84a6a" },
    // Leathers, tanned and hardened
    tannedLeather: { label: w`Tanned leather`, price: 6, icon: "hide", tint: "#8a5a32" },
    hardenedLeather: { label: w`Hardened leather`, price: 18, icon: "hide", tint: "#5a3418" },
    // Gems, cut
    quartz: { label: w`Quartz`, price: 8, icon: "gem", tint: "#e8eef4" },
    jasper: { label: w`Jasper`, price: 8, icon: "gem", tint: "#a8402e" },
    amethyst: { label: w`Amethyst`, price: 28, icon: "gem", tint: "#9a5ad0" },
    garnet: { label: w`Garnet`, price: 26, icon: "gem", tint: "#8a1a2a" },
});

/** The kinds of ingredient, as a recipe's slots ask for them (recipes.js RECIPES). */
export const INGREDIENT_KINDS = Object.freeze(["metal", "wood", "cloth", "leather", "gem", "essence"]);

/**
 * The new blows a crafted weapon can strike (docs/CRAFTING.md *Blows*), each a bonus as gear.js
 * STATS are (a share: so much of each blow's harm again, of its element), its name as it's shown,
 * its element (the wards against it: a creature's `wards`, a player's charms and gear, battle.js
 * `charmed`), and what else it does:
 *
 *  - `afflict`: the foe struck left with that (core/afflictions.js), as often as `chance` times
 *    the share (frost's slowing in its frost `look`);
 *  - `bare`: its share of the blow's harm before armour (acid eats through it);
 *  - `only`: harming only those of UNHOLY (holy fire, the dead's and the demons' bane), or `not`:
 *    harming all but them (shadow, which is theirs already).
 *
 * Each is one of gear.js STATS, kept on what's made (progress.js thingOf) and totalled with the
 * rest of a hero's gear, no more than BLOW_CAP (progress.js bonuses); the battle lets them loose
 * on every blow of a weapon's (battle.js #onBlow: the actor's `blows`, host.js #outfit), and a
 * hero's fighting value counts them (strength.js weaponHarm).
 */
export const ON_BLOW = Object.freeze({
    fireBlow: { label: w`Fire on each blow`, element: "fire", afflict: "burn", chance: 1 },
    frostBlow: { label: w`Frost on each blow`, element: "water", afflict: "slow", look: "frost", chance: 2 },
    stormBlow: { label: w`Lightning on each blow`, element: "air" },
    venomBlow: { label: w`Venom on each blow`, element: "earth", afflict: "poison", chance: 2 },
    acidBlow: { label: w`Acid on each blow`, element: "earth", bare: true },
    holyBlow: { label: w`Holy fire on each blow`, element: "magic", only: true },
    shadowBlow: { label: w`Shadow on each blow`, element: "magic", afflict: "wither", chance: 1, not: true },
});

/** The most of each blow's harm one of ON_BLOW adds, all of a hero's gear together. */
export const BLOW_CAP = 0.4;

/**
 * Those holy fire harms and shadow doesn't (ON_BLOW `only` and `not`): the restless dead, the
 * hells' and the Breach's demons, and the hounds of the dark (creatures.js ids).
 */
export const UNHOLY = Object.freeze([
    "skeleton", "draugr", "ghost", "wraith", "wightLord", "blackShuck", "flayling", "cinderHusk", "ossuaryPriest", "dirgeWarden", "flayedHierarch", "slagGorger", "forgeBrute", "chainedGlutton", "bloatGorger", "pitRavager", "gorgerWarlord", "henchman",
    "brimstoneWalker", "ashWalker", "hellwalker", "bileWalker", "fiend", "greaterDemon", "demonLord", "vharzul", "cerberus", "ashmaw", "demonBoss", "ashkhar",
]);

/**
 * The powers an ingredient brings, by its family: what it adds to (gear.js STATS, ON_BLOW) in a
 * weapon that strikes, or a quiver (`arms`: `melee` read as `ranged` on a bow or a quiver, whose
 * blows are shots); in a wand or a grimoire (`magic`); and in anything worn (`worn`: armour,
 * shields, clothes, jewellery). And the effect a legendary weapon made with it lets loose
 * (`legend`: core/legendary.js EFFECTS), its essence's, or with none its main material's.
 */
export const FAMILIES = Object.freeze({
    might: { label: w`Might`, arms: "melee", magic: "spell", worn: "armor", legend: "earthsunder" },
    stout: { label: w`Stoutness`, arms: "hp", magic: "hp", worn: "hp", legend: "earthsunder" },
    vigour: { label: w`Vigour`, arms: "stamina", magic: "stamina", worn: "endurance", legend: "ruinblast" },
    swift: { label: w`Swiftness`, arms: "haste", magic: "spell", worn: "dodge", legend: "stormlash" },
    keen: { label: w`Keenness`, arms: "bleed", magic: "spell", worn: "melee", legend: "ruinblast" },
    arcane: { label: w`The arcane`, arms: "spell", magic: "spell", worn: "spell", legend: "ruinblast" },
    mending: { label: w`Mending`, arms: "heal", magic: "heal", worn: "heal", legend: "ruinblast" },
    binding: { label: w`Binding`, arms: "stun", magic: "stun", worn: "stun", legend: "frostbind" },
    luck: { label: w`Luck`, arms: "fortune", magic: "fortune", worn: "haggle", legend: "ruinblast" },
    fire: { label: w`Fire`, arms: "fireBlow", magic: "spell", worn: "wardFire", legend: "cinderburst" },
    frost: { label: w`Frost`, arms: "frostBlow", magic: "stun", worn: "wardWater", legend: "frostbind" },
    storm: { label: w`Storm`, arms: "stormBlow", magic: "spell", worn: "wardAir", legend: "stormlash" },
    venom: { label: w`Venom`, arms: "venomBlow", magic: "stun", worn: "wardEarth", legend: "earthsunder" },
    acid: { label: w`Acid`, arms: "acidBlow", magic: "spell", worn: "wardEarth", legend: "earthsunder" },
    holy: { label: w`Holiness`, arms: "holyBlow", magic: "heal", worn: "wardMagic", legend: "ruinblast" },
    shadow: { label: w`Shadow`, arms: "shadowBlow", magic: "stun", worn: "dodge", legend: "ruinblast" },
    blood: { label: w`Blood`, arms: "leech", magic: "heal", worn: "hp", legend: "ruinblast" },
});

/**
 * How strong each power is ([least, most]) from a common ingredient, on a piece of the first
 * level: a share (as gear.js STATS shows it), or hit points and stamina, whole. Stronger the better
 * the ingredient's make (MAKE_STRENGTH) and the higher the piece's level (gear.js levelFactor).
 */
export const RANGES = Object.freeze({
    armor: [0.008, 0.016],
    hp: [3, 8],
    stamina: [3, 8],
    melee: [0.02, 0.05],
    ranged: [0.02, 0.05],
    spell: [0.02, 0.05],
    heal: [0.03, 0.07],
    stun: [0.05, 0.12],
    haggle: [0.01, 0.025],
    dodge: [0.006, 0.014],
    haste: [0.01, 0.025],
    leech: [0.01, 0.025],
    bleed: [0.03, 0.07],
    fortune: [0.03, 0.07],
    endurance: [0.04, 0.09],
    wardFire: [0.02, 0.05],
    wardWater: [0.02, 0.05],
    wardAir: [0.02, 0.05],
    wardEarth: [0.02, 0.05],
    wardMagic: [0.015, 0.035],
    fireBlow: [0.03, 0.07],
    frostBlow: [0.03, 0.07],
    stormBlow: [0.03, 0.07],
    venomBlow: [0.03, 0.07],
    acidBlow: [0.03, 0.07],
    holyBlow: [0.06, 0.14],
    shadowBlow: [0.03, 0.07],
});

/** How many times as strong an ingredient's power is (RANGES) by its make. */
export const MAKE_STRENGTH = Object.freeze({ common: 1, fine: 1.25, masterwork: 1.5, rare: 1.75, veryRare: 2, legendary: 2.5 });

// An ingredient: its kind (INGREDIENT_KINDS), its make (progress.js QUALITIES), its family
// (FAMILIES), the word it gives a piece's name (crafting.js nameOf: its main material's, its
// essence's), and what it is
const of = (kind, make, family, word, about) => Object.freeze({ kind, make, family, word, about });

/**
 * Every ingredient (an ITEMS id: MATERIALS, or a creature's part, spoils.js PARTS), as it goes into
 * a recipe. A creature's part that's eaten (spoils.js `meat`) is none.
 */
export const INGREDIENTS = Object.freeze({
    // Metals: from bronze and iron, sold at every smithy, to orichalcum, the drowned kings' metal
    bronzeIngot: of("metal", "common", "vigour", w`Bronze`, w`Copper and tin poured together: softer than iron, but it never rusts.`),
    ironIngot: of("metal", "common", "stout", w`Iron`, w`Plain iron from the bloomery: the smith's daily bread.`),
    rustedMail: of("metal", "common", "keen", w`Rusted`, w`Rings of a barrow's old mail, rusted together. Beaten out again, rust and all, it still bites.`),
    steelIngot: of("metal", "fine", "might", w`Steel`, w`Iron folded with charcoal till it holds an edge and bends without breaking.`),
    silverIngot: of("metal", "fine", "holy", w`Silver`, w`Pure silver. The restless dead and the werewolf shrink from it.`),
    blackSteelIngot: of("metal", "masterwork", "keen", w`Blacksteel`, w`The orcs' own steel, quenched in blood and oil, black as a crow's wing. It takes a wicked edge.`),
    goldIngot: of("metal", "masterwork", "luck", w`Gold`, w`Soft, heavy and bright. Too soft to fight in alone, but gold calls to gold, they say.`),
    mythrilIngot: of("metal", "rare", "swift", w`Mythril`, w`Silver-blue, light as a feather and harder than steel: what a mythril golem is made of.`),
    graveIron: of("metal", "rare", "shadow", w`Grave-iron`, w`Iron from a barrow king's grave goods, cold to the touch however long it's held.`),
    adamantiteIngot: of("metal", "veryRare", "might", w`Adamantite`, w`Dark green-black, the hardest thing there is: it blunts every file in the forge.`),
    orichalcumIngot: of("metal", "legendary", "might", w`Orichalcum`, w`Red-gold and warm to the touch, the metal of the drowned kings' crowns. Nothing made by hands is finer.`),
    // Woods: pine and birch to the sylvan ancients' silver wood
    pineWood: of("wood", "common", "vigour", w`Pine`, w`Light, straight and sappy: cheap staves and shields.`),
    birchWood: of("wood", "common", "arcane", w`Birch`, w`Pale birch, the hedge-witch's wand wood.`),
    oakWood: of("wood", "common", "stout", w`Oak`, w`Heavy and hard: the wood of shields, hafts and stout old staves.`),
    ashWood: of("wood", "fine", "keen", w`Ash`, w`Springy ash, for shafts and hafts that take a shock and come back.`),
    yewWood: of("wood", "fine", "might", w`Yew`, w`Heartwood and sapwood together, as a longbow wants it.`),
    mahoganyWood: of("wood", "fine", "luck", w`Mahogany`, w`Red jungle wood brought up the rivers: rich men's furniture, and a lucky grip.`),
    heartwood: of("wood", "masterwork", "arcane", w`Heartwood`, w`The black heart of a blighted treant, still faintly warm. It drinks spells like water.`),
    ironwood: of("wood", "rare", "might", w`Ironwood`, w`Grey wood as heavy as iron, from the ironbark treants of the orcs' lands. It sinks, and it turns an axe.`),
    ghostwood: of("wood", "veryRare", "shadow", w`Ghostwood`, w`Pale wood you can almost see through, from a tree that walks at night. It's cold, and it whispers.`),
    sylvanwood: of("wood", "legendary", "swift", w`Sylvanwood`, w`Silver-barked wood from an ancient of the elves' forests, light as a reed and stronger than steel.`),
    // Cloths: linen and wool to the moon moth's silk
    linenBolt: of("cloth", "common", "mending", w`Linen`, w`Flax woven plain: shirts, linings and bandages.`),
    woolBolt: of("cloth", "common", "stout", w`Wool`, w`Thick fulled wool. Warm even wet, as the shepherds say.`),
    silkBolt: of("cloth", "fine", "arcane", w`Silk`, w`Silk from far off, light as breath and dear as gold. Mages swear by it.`),
    spiderSilk: of("cloth", "fine", "swift", w`Spidersilk`, w`A spider's thread, wound off by the yard: fine, light and strong as wire.`),
    mareHair: of("cloth", "fine", "binding", w`Marehair`, w`Black hair from a mare's mane, the stuff of bad dreams. Woven, it holds.`),
    sackFace: of("cloth", "fine", "luck", w`Sackcloth`, w`A hodmedod's sacking face, stitched eyes and all. Scarecrows are lucky, for some.`),
    widowSilk: of("cloth", "masterwork", "venom", w`Widowsilk`, w`Black, glossy thread from a black widow's spinnerets, stronger than steel wire and bitter with venom.`),
    spectralVeil: of("cloth", "masterwork", "arcane", w`Spectral`, w`A ghost's veil, cold and weightless. Spells pass through it as it passes through walls.`),
    kelpieMane: of("cloth", "masterwork", "frost", w`Kelpie`, w`Weed-green hair from a kelpie's mane, forever damp and as cold as the loch.`),
    wraithShroud: of("cloth", "rare", "shadow", w`Wraith`, w`A wraith's shroud, black as a moonless night: whoever wears it is hard to make out.`),
    gloomsilk: of("cloth", "veryRare", "binding", w`Gloomsilk`, w`Violet-black thread from a gloomweaver's web. Whatever it touches is caught.`),
    moonsilk: of("cloth", "legendary", "holy", w`Moonsilk`, w`Spun from moonlight by the moon moth, the elves say: it glows, and nothing unholy bears its touch.`),
    // Leathers: tanned cowhide to the Dreadthorn's scales
    tannedLeather: of("leather", "common", "stout", w`Leather`, w`Cowhide tanned in oak bark: belts, boots, grips and jerkins.`),
    boarHide: of("leather", "common", "stout", w`Boarhide`, w`Bristly, thick and tough.`),
    badgerPelt: of("leather", "common", "stout", w`Badger`, w`Coarse grey fur, hard-wearing.`),
    snakeSkin: of("leather", "common", "venom", w`Snakeskin`, w`A shed adder's skin, patterned in zigzags.`),
    olmSkin: of("leather", "common", "frost", w`Olmskin`, w`A cave olm's pale skin, soft, cold and damp.`),
    hyenaHide: of("leather", "common", "vigour", w`Hyena`, w`Spotted, coarse and smelly. Its owner never tired, nor does it.`),
    jackalPelt: of("leather", "common", "swift", w`Jackal`, w`Light sandy fur from the cat folk's plains.`),
    hardenedLeather: of("leather", "fine", "might", w`Hardened`, w`Leather boiled in wax and shaped while hot: stiff as wood, and it turns a blade.`),
    wolfPelt: of("leather", "fine", "vigour", w`Wolfskin`, w`Grey wolf fur, warm and hard-wearing: a ranger's lining.`),
    pumaPelt: of("leather", "fine", "swift", w`Puma`, w`A mountain cat's tawny pelt, light and supple.`),
    direPelt: of("leather", "fine", "vigour", w`Direfur`, w`Thick black fur from a dire wolf.`),
    bullHide: of("leather", "fine", "vigour", w`Bullhide`, w`A wild bull's white hide, as thick as a door.`),
    hartHide: of("leather", "fine", "vigour", w`Harthide`, w`Supple red-brown deerskin.`),
    carapace: of("leather", "fine", "might", w`Chitin`, w`A plate of a great insect's shell, light and as hard as horn.`),
    cobraSkin: of("leather", "fine", "venom", w`Cobraskin`, w`A spitting cobra's banded skin.`),
    poisonSkin: of("leather", "fine", "venom", w`Frogskin`, w`Bright, slick skin from a poison frog. Handle it with gloves.`),
    ahuizotlPelt: of("leather", "fine", "frost", w`Ahuizotl`, w`Sleek black fur from the water-dog of the lizard folk's swamps, never dry.`),
    gilaSkin: of("leather", "fine", "venom", w`Gila`, w`Beaded skin, orange and black.`),
    salamanderSkin: of("leather", "fine", "fire", w`Salamander`, w`Black, glossy skin that never burns.`),
    wormHide: of("leather", "fine", "acid", w`Wormhide`, w`A death worm's red hide, pitted by its own acid.`),
    bearPelt: of("leather", "masterwork", "stout", w`Bearskin`, w`A brown bear's pelt, heavy and warm.`),
    trollHide: of("leather", "masterwork", "blood", w`Trollhide`, w`Grey-green and warty, and it still knits itself where it's cut.`),
    ogreHide: of("leather", "masterwork", "stout", w`Ogrehide`, w`Thick, leathery and scarred.`),
    werewolfPelt: of("leather", "masterwork", "blood", w`Werehide`, w`Coarse grey fur off a werewolf, that was someone once.`),
    shuckFur: of("leather", "masterwork", "shadow", w`Shuckfur`, w`Black fur that seems to drink the light.`),
    knuckerScale: of("leather", "masterwork", "frost", w`Knucker`, w`A water dragon's dark green scale, cold and slick.`),
    houndPelt: of("leather", "masterwork", "holy", w`Annwn`, w`White fur off a hound of the Otherworld, that never gets dirty.`),
    crownScale: of("leather", "masterwork", "binding", w`Crownscale`, w`A pale scale off a basilisk's crown. Look at it too long and your eyes ache.`),
    buffaloHide: of("leather", "masterwork", "stout", w`Buffalo`, w`A cape buffalo's black hide, thick enough to stop a spear.`),
    nandiPelt: of("leather", "masterwork", "keen", w`Nandi`, w`Shaggy brown fur off a Nandi bear.`),
    crocHide: of("leather", "masterwork", "might", w`Crocodile`, w`A marsh crocodile's armoured green hide.`),
    jaguarPelt: of("leather", "masterwork", "swift", w`Jaguar`, w`Golden fur, rosetted black.`),
    boaSkin: of("leather", "masterwork", "binding", w`Boaskin`, w`A great boa's skin, long enough to wrap a house in.`),
    riftlingScale: of("leather", "masterwork", "storm", w`Riftling`, w`A riftling's scale, glowing faintly at its edges.`),
    wyvernScale: of("leather", "rare", "storm", w`Wyvernscale`, w`A wyvern's scale, light as horn: the wind slides off it.`),
    shadowPelt: of("leather", "rare", "shadow", w`Shadowhide`, w`A shadow stalker's pelt: it's hard to see where it ends.`),
    chimeraMane: of("leather", "rare", "fire", w`Chimera`, w`A chimera's lion mane, singed at the ends and warm.`),
    dragonScale: of("leather", "veryRare", "fire", w`Drakescale`, w`A drake's scale, dark red and hot to the touch: proof against fire.`),
    frostHide: of("leather", "veryRare", "frost", w`Frosthide`, w`Rime-white hide off a frost troll, always cold.`),
    moonfangPelt: of("leather", "veryRare", "shadow", w`Moonfang`, w`The Moonfang's black pelt, a pale glow along its hairs.`),
    dreadthornScale: of("leather", "legendary", "fire", w`Dreadthorn`, w`A Dreadthorn's scale, as wide as a shield and harder than any steel.`),
    riftScale: of("leather", "legendary", "storm", w`Behemoth`, w`A scale off the Behemoth of the Rift, crackling faintly with the Rift's light.`),
    // Gems: quartz and jasper to the Star Ruby
    quartz: of("gem", "common", "arcane", w`Quartz`, w`Clear rock crystal: it takes a spell and holds it, a little.`),
    jasper: of("gem", "common", "stout", w`Jasper`, w`A red-brown stone, polished smooth: a soldier's lucky stone.`),
    amethyst: of("gem", "fine", "mending", w`Amethyst`, w`Violet crystal, said to keep the head clear and wounds clean.`),
    garnet: of("gem", "fine", "vigour", w`Garnet`, w`Deep red, like a drop of blood: a traveller's stone.`),
    obsidian: of("gem", "fine", "keen", w`Obsidian`, w`Black volcanic glass, sharper than steel and as brittle.`),
    basiliskEye: of("gem", "masterwork", "binding", w`Basilisk`, w`A basilisk's yellow eye, hard as a gem. Its stare still holds.`),
    nightmareShard: of("gem", "masterwork", "shadow", w`Nightmare`, w`A splinter of a mare's dream, violet and cold.`),
    geodeHeart: of("gem", "rare", "arcane", w`Geode`, w`Violet crystal from inside a rock tusker, where its heart should be.`),
    soulShard: of("gem", "rare", "blood", w`Soul`, w`Green crystal with a soul caught in it, faintly singing.`),
    sapphire: of("gem", "rare", "frost", w`Sapphire`, w`Deep blue and as cold as a winter lake, grown in a mythril golem's chest.`),
    crownShard: of("gem", "veryRare", "shadow", w`Crown`, w`A shard of a wight's crown, gold and dark stone.`),
    diamond: of("gem", "veryRare", "holy", w`Diamond`, w`The clearest and hardest of stones, from an adamantite golem's heart. It shines even in the dark.`),
    blightCrystal: of("gem", "legendary", "arcane", w`Blightstone`, w`A splinter of the flawed crystal at the Stone Golem of Harrowstone's heart, dark with the blight in it.`),
    starRuby: of("gem", "legendary", "fire", w`Star Ruby`, w`A ruby with a six-rayed star in it, from an orichalcum colossus's chest. It's warm, and it never dims.`),
    // Essences: the creatures' parts kept for what's in them, a power for whatever they go into
    ratTail: of("essence", "common", "luck", w`Rat`, w`A giant rat's long pink tail. Lucky, if you're a rat.`),
    ratTooth: of("essence", "common", "keen", w`Rat`, w`A giant rat's yellow incisors, chisel-sharp.`),
    quill: of("essence", "common", "keen", w`Quill`, w`A porcupine's barbed quill.`),
    slimeGel: of("essence", "common", "acid", w`Slime`, w`A blob of green slime, eating at whatever it's on.`),
    batWing: of("essence", "common", "swift", w`Bat`, w`A bat's wing, leathery and light.`),
    wolfFang: of("essence", "common", "keen", w`Wolf`, w`A wolf's fang, sharp and curved.`),
    goblinEar: of("essence", "common", "luck", w`Goblin`, w`A goblin's ear. Goblins steal, and their luck comes with it.`),
    boneDust: of("essence", "common", "shadow", w`Bone`, w`Old bone ground to dust: the dead's.`),
    badgerClaw: of("essence", "common", "keen", w`Badger`, w`A badger's digging claw.`),
    rookFeather: of("essence", "common", "storm", w`Rook`, w`A black rook's feather, that rides the gale.`),
    hyenaJaw: of("essence", "common", "keen", w`Hyena`, w`A hyena's jaw, that cracks bones.`),
    jackalTooth: of("essence", "common", "keen", w`Jackal`, w`A jackal's small, sharp tooth.`),
    leech: of("essence", "common", "blood", w`Leech`, w`A giant leech, alive and still hungry.`),
    bloodflyWing: of("essence", "common", "blood", w`Bloodfly`, w`A bloodfly's wings, veined red.`),
    antMandible: of("essence", "common", "keen", w`Ant`, w`A giant ant's mandible.`),
    waspWing: of("essence", "common", "swift", w`Wasp`, w`A wasp's wing, as thin as glass.`),
    vultureFeather: of("essence", "common", "storm", w`Vulture`, w`A vulture's dark flight feather, that rides the hot wind.`),
    vultureTalon: of("essence", "common", "keen", w`Vulture`, w`A vulture's hooked talon.`),
    centipedeFang: of("essence", "common", "venom", w`Centipede`, w`A centipede's venom fang.`),
    boarTusk: of("essence", "fine", "might", w`Boar`, w`A boar's curved tusk.`),
    venomSac: of("essence", "fine", "venom", w`Venom`, w`A snake's venom sac, full.`),
    bearClaw: of("essence", "fine", "keen", w`Bear`, w`A brown bear's claw, as long as a finger.`),
    pumaClaw: of("essence", "fine", "keen", w`Puma`, w`A puma's hooked claw.`),
    direFang: of("essence", "fine", "keen", w`Direwolf`, w`A dire wolf's fang, as long as a thumb.`),
    oldSkull: of("essence", "fine", "shadow", w`Skull`, w`An old skull out of a barrow.`),
    cultSigil: of("essence", "fine", "binding", w`Cult`, w`A cultist's iron sigil, a star in a circle.`),
    ogreTooth: of("essence", "fine", "might", w`Ogre`, w`An ogre's molar, as big as a fist.`),
    shuckFang: of("essence", "fine", "fire", w`Shuck`, w`A black shuck's fang, glowing red as its eyes did.`),
    boggartCharm: of("essence", "fine", "luck", w`Boggart`, w`A boggart's lucky charm, stolen from someone.`),
    bullHorn: of("essence", "fine", "might", w`Bull`, w`A wild bull's horn.`),
    knuckerFang: of("essence", "fine", "frost", w`Knucker`, w`A water dragon's fang, cold and wet.`),
    witchStraw: of("essence", "fine", "binding", w`Witch`, w`Straw from a hodmedod, bewitched: it twitches.`),
    wispEssence: of("essence", "fine", "holy", w`Wisp`, w`A will-o'-wisp's light in a bottle.`),
    ectoplasm: of("essence", "fine", "arcane", w`Ghost`, w`A ghost's ectoplasm, cold and clinging.`),
    blightCap: of("essence", "fine", "venom", w`Blight`, w`A violet toadstool off a blighted treant.`),
    mandrakeRoot: of("essence", "fine", "mending", w`Mandrake`, w`A mandrake root, shaped like a little man. It screams when it's cut.`),
    houndEar: of("essence", "fine", "luck", w`Hound`, w`A red hound's ear: it still twitches at a sound.`),
    pixieDust: of("essence", "fine", "arcane", w`Pixie`, w`A pinch of glittering pixie dust.`),
    antler: of("essence", "fine", "holy", w`Hart`, w`A hart's antler. The white hart's are holy, they say, and some of it rubs off on the rest.`),
    venomGland: of("essence", "fine", "venom", w`Spider`, w`A spider's venom gland.`),
    olmGills: of("essence", "fine", "frost", w`Olm`, w`A cave olm's pink, feathery gills.`),
    scorpionSting: of("essence", "fine", "venom", w`Scorpion`, w`A scorpion's sting, a bead of venom on its tip.`),
    buffaloHorn: of("essence", "fine", "might", w`Buffalo`, w`A cape buffalo's heavy horn.`),
    crocTooth: of("essence", "fine", "keen", w`Crocodile`, w`A crocodile's tooth.`),
    jaguarFang: of("essence", "fine", "keen", w`Jaguar`, w`A jaguar's fang.`),
    emberGland: of("essence", "fine", "fire", w`Ember`, w`A salamander's ember gland, glowing orange.`),
    acidSac: of("essence", "fine", "acid", w`Worm`, w`A death worm's acid sac.`),
    acidGland: of("essence", "fine", "acid", w`Ant`, w`A giant ant's acid gland.`),
    waspStinger: of("essence", "fine", "venom", w`Wasp`, w`A wasp's stinger.`),
    bellToken: of("essence", "fine", "holy", w`Bell`, w`The little bronze bell an initiate of the Order wears on a cord, the Bell's cross on it.`),
    werewolfClaw: of("essence", "masterwork", "blood", w`Werewolf`, w`A werewolf's claw, that leaves wounds slow to close.`),
    trollBlood: of("essence", "masterwork", "mending", w`Troll`, w`A troll's green blood in a vial, still trying to heal something.`),
    shadowClaw: of("essence", "masterwork", "shadow", w`Shadow`, w`A shadow stalker's violet claw.`),
    nandiClaw: of("essence", "masterwork", "keen", w`Nandi`, w`A Nandi bear's claw.`),
    ahuizotlHand: of("essence", "masterwork", "binding", w`Ahuizotl`, w`The ahuizotl's tail-hand, that drags swimmers under.`),
    magmaCore: of("essence", "masterwork", "fire", w`Magma`, w`A magma slime's molten heart, still glowing.`),
    stoneTusk: of("essence", "masterwork", "might", w`Tusker`, w`A rock tusker's stone tusk.`),
    chimeraHorn: of("essence", "masterwork", "might", w`Chimera`, w`A chimera's goat horn.`),
    nightglowGland: of("essence", "masterwork", "storm", w`Nightglow`, w`An elite spider's glowing gland, bright as a lantern and crackling.`),
    widowGland: of("essence", "masterwork", "venom", w`Widow`, w`A black widow's venom gland. Its venom cramps as it burns.`),
    barrowRing: of("essence", "masterwork", "luck", w`Barrow`, w`A gold ring off a draugr's finger. Whoever it was, they were rich.`),
    wyvernSting: of("essence", "rare", "venom", w`Wyvern`, w`A wyvern's tail sting, as long as a knife.`),
    kelpieBridle: of("essence", "rare", "binding", w`Kelpie`, w`A kelpie's bridle: whoever holds it is its master.`),
    fireGland: of("essence", "rare", "fire", w`Flame`, w`A fire gland, hot enough to light a pipe on.`),
    hellFang: of("essence", "rare", "fire", w`Hellhound`, w`A cerberus's fang, as long as a dagger and still warm.`),
    queenMandible: of("essence", "rare", "acid", w`Queen`, w`The Ant Monster's mandible, black and dripping.`),
    royalJelly: of("essence", "rare", "mending", w`Royal`, w`Royal jelly from an ants' nest, that heals whoever eats it.`),
    moonfangFang: of("essence", "rare", "blood", w`Moonfang`, w`The Moonfang's fang, pale as the moon.`),
    demonHorn: of("essence", "veryRare", "fire", w`Demon`, w`A horn as long as a forearm, ridged and bone-pale, off a demon of the Breach. It smoulders.`),
    dragonFang: of("essence", "veryRare", "fire", w`Drake`, w`A drake's fang, blackened at its root by its fire.`),
    golemStone: of("essence", "veryRare", "might", w`Golem`, w`A stone off the Stone Golem of Harrowstone, its maker's rune cut in it.`),
    riftGland: of("essence", "veryRare", "fire", w`Riftfire`, w`A gland of the Rift's green fire.`),
    dragonHeart: of("essence", "legendary", "fire", w`Drakeheart`, w`A drake's heart, still hot, still beating now and then.`),
    dreadthornHorn: of("essence", "legendary", "might", w`Dreadthorn`, w`A Dreadthorn's horn, as long as a man is tall.`),
    dreadthornHeart: of("essence", "legendary", "fire", w`Dreadthorn`, w`A Dreadthorn's heart, the furnace of its fire.`),
    frostHeart: of("essence", "legendary", "frost", w`Frostheart`, w`A heart of blue ice, that never melts.`),
    riftSpine: of("essence", "legendary", "storm", w`Riftspine`, w`A dorsal spine off the Behemoth, still glowing.`),
    riftHeart: of("essence", "legendary", "storm", w`Behemoth`, w`The Heart of the Behemoth of the Rift, lightning caught in it.`),
    ancientSap: of("essence", "legendary", "mending", w`Ancient`, w`Golden sap from a sylvan ancient, sweet as honey: the life of a tree a thousand years old.`),
});

/**
 * The new creatures, each so that a rarer ingredient has one to come off (docs/CRAFTING.md *New
 * beasts*), in the world as creatures.js CREATURES, spoils.js SPOILS, the dungeons' packs
 * (dungeons/themes.js), beasts/model.js MODELS and beasts/looks.js LOOKS have them (the tests hold
 * them to this): each one's name; the creature whose body and fight it borrows (`like`), drawn
 * `size` times as big in its own colour (`tint`), or the borrowed model's skin (`skin`); its hit
 * points at the first tier where they're not the borrowed creature's (`hp`: the perilous whose kind
 * is small, as many as the other perilous foes met in the wilds have); the catalog entry its own model will be, once one's bought (`model`: beasts/model.js OWN_MODELS); its
 * tiers, where it's met (its `people`'s lands' wilds, or `biomes`; and the dungeons' `themes`),
 * when (`night`), whether it's `perilous`; and what it leaves (as spoils.js SPOILS `items`).
 */
export const NEW_BEASTS = Object.freeze({
    mythrilGolem: { name: w`Mythril golem`, like: "stoneGolem", skin: "frost", tint: "#8ac8f0", size: 0.8, model: "beast-mythril-golem", tiers: [6, 9], biomes: ["mountain", "snow", "tundra"], themes: ["caves"], items: [{ id: "mythrilIngot", chance: 0.6, count: [1, 2] }, { id: "sapphire", chance: 0.15 }] },
    adamantiteGolem: { name: w`Adamantite golem`, like: "stoneGolem", skin: "moss", tint: "#2e5a48", size: 1, model: "beast-adamantite-golem", tiers: [8, 10], biomes: ["volcanic", "badlands", "mountain"], themes: ["caves"], items: [{ id: "adamantiteIngot", chance: 0.55, count: [1, 2] }, { id: "diamond", chance: 0.12 }] },
    orichalcumColossus: { name: w`Orichalcum colossus`, like: "stoneGolem", skin: "ember", tint: "#e07a30", size: 1.6, model: "beast-orichalcum-colossus", tiers: [10, 10], perilous: true, biomes: ["volcanic"], themes: ["hell"], items: [{ id: "orichalcumIngot", chance: 0.6, count: [1, 2] }, { id: "starRuby", chance: 0.15 }] },
    gildedScarab: { name: w`Gilded scarab`, like: "giantCockroach", tint: "#e8b830", size: 1.4, model: "beast-gilded-scarab", tiers: [3, 7], people: "cat", themes: [], items: [{ id: "goldIngot", chance: 0.12 }, { id: "carapace", chance: 0.4 }] },
    ironbarkTreant: { name: w`Ironbark treant`, like: "treant", tint: "#4a4a4e", size: 1.1, model: "beast-ironbark-treant", tiers: [6, 9], people: "orc", themes: [], items: [{ id: "ironwood", chance: 0.5, count: [1, 2] }] },
    ghostwoodTreant: { name: w`Ghostwood treant`, like: "treant", tint: "#c8dce8", size: 1.15, model: "beast-ghostwood-treant", tiers: [8, 10], night: "only", biomes: ["darkwood", "marsh"], themes: ["ancient"], items: [{ id: "ghostwood", chance: 0.5 }, { id: "ectoplasm", chance: 0.35 }] },
    sylvanAncient: { name: w`Sylvan ancient`, like: "treant", tint: "#c8d8b0", size: 1.6, model: "beast-sylvan-ancient", tiers: [8, 10], perilous: true, people: "elf", themes: [], items: [{ id: "sylvanwood", chance: 0.6, count: [1, 2] }, { id: "ancientSap", chance: 0.3 }] },
    gloomweaver: { name: w`Gloomweaver`, like: "blackWidow", hp: 80, tint: "#3a2a5a", size: 1.5, model: "beast-gloomweaver", tiers: [8, 10], perilous: true, people: "darkElf", themes: ["nest"], items: [{ id: "gloomsilk", chance: 0.6, count: [1, 2] }, { id: "widowGland", chance: 0.5 }] },
    moonMoth: { name: w`Moon moth`, like: "dungeonWasp", hp: 70, tint: "#e8f0ff", size: 2.2, model: "beast-moon-moth", tiers: [8, 10], perilous: true, night: "only", biomes: ["elfwood", "meadow"], themes: [], items: [{ id: "moonsilk", chance: 0.5 }, { id: "pixieDust", chance: 0.5, count: [1, 2] }] },
});
