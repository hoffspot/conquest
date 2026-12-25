// The gods of Pellagos: the Six of the Hearth, worshipped together in every temple, each temple
// under one of them as its patron; and the six gods of the wide world, the Wild Six, worshipped
// at the wayside shrines with the Six (core/shrines.js), never in a temple.
//
// In the beginning there was only the Silence, and in it one ember: the Hearth. It burned alone
// for an age of ages, and in its loneliness it broke into six sparks, and each spark woke as a god.

import { w } from "../words.js";

export const GODS = Object.freeze({
    aurelia: {
        name: w`Aurelia`,
        title: w`the Dawnmother`,
        domain: w`life, health and vigour`,
        colours: ["#e2b64a", "#5f8f3a"],
        symbol: w`a golden sun rising over a green bough`,
        story: w`Aurelia was first to wake, and she breathed on the cold world until it greened. Every heartbeat is a spark of her dawn; the sick are healed in her name, fields bless the harvest with her, and the strong give thanks to her for their strength.`,
        festival: w`Midsummer, the Longest Light`,
        sayings: [w`May your dawn be long.`, w`Aurelia keep your blood warm.`],
    },
    brannoc: {
        name: w`Brannoc`,
        title: w`the Red Horn`,
        domain: w`battle and the hunt`,
        colours: ["#9a2b22", "#b58a4a"],
        symbol: w`a stag's antlers over a crossed spear and bow`,
        story: w`Brannoc woke hungry, and ran the whole world in a night, horn to his lips. He taught the first people to hunt, and when the Hollow One came against the Hearth he stood before its door. Soldiers swear by his horn; hunters leave him the first cut of every kill.`,
        festival: w`The First Frost, when the herds come down`,
        sayings: [w`Brannoc guide your aim.`, w`Horn and blood, friend.`],
    },
    ithriel: {
        name: w`Ithriel`,
        title: w`the Veiled Star`,
        domain: w`magic and the arcane`,
        colours: ["#6b4a9a", "#b8c0d0"],
        symbol: w`an eye within a seven-pointed star`,
        story: w`Ithriel woke looking up, and in the stars she read how the world was made. She wove those laws into a veil and hid it, for they are too sharp for most hands; those who find a thread of it are mages. Scholars light a candle to her before they open a book.`,
        festival: w`The Night of Falling Stars, in late summer`,
        sayings: [w`May Ithriel lift the veil.`, w`Mind the thread you pull.`],
    },
    morvaine: {
        name: w`Morvaine`,
        title: w`the Keeper of the Last Gate`,
        domain: w`death and what lies after`,
        colours: ["#2a2a30", "#c8c8c0"],
        symbol: w`a lantern hanging from a key`,
        story: w`Morvaine woke last, and saw that everything the others made would one day end. Grieving, he built the Last Gate at the edge of the world and waits there with his lantern, so no soul need cross in the dark. He is gentle, and patient, and never late.`,
        festival: w`The Long Night, at midwinter`,
        sayings: [w`Morvaine keep your lantern lit.`, w`The Gate is patient.`],
    },
    seliane: {
        name: w`Seliane`,
        title: w`the Rose of Evening`,
        domain: w`love and romance`,
        colours: ["#b8465a", "#f0e4d8"],
        symbol: w`a red rose twined through two rings`,
        story: w`Seliane woke to find the others busy and cold, and she laughed, and the laugh made them turn and see each other. She taught hearts to find one another across a crowded room; lovers leave roses at her shrine, and weddings are made before her.`,
        festival: w`The Feast of Roses, in spring`,
        sayings: [w`Seliane smile on you.`, w`May your roses never wilt.`],
    },
    dunmar: {
        name: w`Dunmar`,
        title: w`Anvilhand`,
        domain: w`skills, crafts and trades`,
        colours: ["#3c5a7a", "#b07a3a"],
        symbol: w`a hammer crossed with a chisel over an anvil`,
        story: w`Dunmar woke with his hands already moving, and he built the hills and hollowed the rivers. He taught people every craft there is: the smith's, the mason's, the weaver's and the baker's. Every guild keeps his mark over its door, and apprentices swear their oaths to him.`,
        festival: w`Hammerday, the first day of autumn`,
        sayings: [w`Steady hands, by Dunmar.`, w`Measure twice, as Dunmar taught.`],
    },
});

/** The seventh spark, which went out: the enemy of the Six, whose shadow made the orcs. */
export const HOLLOW_ONE = Object.freeze({
    name: w`the Hollow One`,
    story: w`When the Hearth broke there was a seventh spark, and it would not wake; it only wanted, and fed on the others' light. The Six drove it into the dark under the world, but its hunger seeps out still, and the orcs are what it made of the first hunters it caught.`,
});

/** The gods' ids, in the order they woke. */
export const GOD_IDS = Object.freeze(Object.keys(GODS));

/**
 * Which of the Six a temple is under (its patron: its main altar is theirs, the others' shrines
 * round it), from a random of the place's own; a big place's temple more likely to Aurelia or
 * Dunmar, a small one's to anyone.
 */
export function patronOf(random) {
    return random.pick(GOD_IDS);
}

/**
 * The gods of the wide world, the Wild Six: not the Hearth's sparks but the world's own, worshipped
 * at the wayside shrines out in the land (core/shrines.js), each shrine to one of them or to one
 * of the Six; never in a temple. Lunara's are the rings of standing stones.
 */
export const WILD_GODS = Object.freeze({
    tharos: {
        name: w`Tharos`,
        title: w`the Thunderlord`,
        domain: w`the sky, storms and kings`,
        colours: ["#3a5a8a", "#e8e0b0"],
        symbol: w`a crown of three lightning bolts`,
        story: w`Tharos was born of the first storm that broke over the Hearth's smoke, and he has ruled the sky since. Kings swear by his crown, and when thunder rolls over the hills the old folk say he is counting his lightning. He favours the bold and strikes down the oathbreaker.`,
        festival: w`The Day of Thunders, when the summer storms come`,
        sayings: [w`By the Thunderlord's crown.`, w`May Tharos hold his hand.`],
    },
    nerreth: {
        name: w`Nerreth`,
        title: w`the Deep-Caller`,
        domain: w`the sea, the rivers and all deep water`,
        colours: ["#1f5a6a", "#9ad0c8"],
        symbol: w`a trident wound with kelp`,
        story: w`Nerreth lay down in the Hearth's tears and became the sea. He keeps every river that runs to him and every drowned thing they carry. Fishers leave him the first of the catch, and sailors pour wine over the side before they sail out of sight of land.`,
        festival: w`The Turning Tide, at the spring equinox`,
        sayings: [w`Nerreth keep you afloat.`, w`The Deep remembers.`],
    },
    ceryn: {
        name: w`Ceryn`,
        title: w`the Harvest Mother`,
        domain: w`fields, flocks and plenty`,
        colours: ["#c89a3a", "#7a5a2a"],
        symbol: w`a sheaf of wheat bound with a red ribbon`,
        story: w`Ceryn walked behind Aurelia's dawn and planted where it fell. Every furrow is hers and every full barn a gift of hers; the last sheaf of each harvest is plaited into her likeness and kept over the door till spring.`,
        festival: w`Harvest Home, when the last sheaf is cut`,
        sayings: [w`Ceryn fill your barn.`, w`May your bread rise.`],
    },
    lunara: {
        name: w`Lunara`,
        title: w`the Silver Lady`,
        domain: w`the moon, the night and the old stones`,
        colours: ["#c8d0e0", "#3a3a6a"],
        symbol: w`a crescent moon over a ring of stones`,
        story: w`Lunara is the Hearth's reflection in the dark water, and she watches over all that walks by night. The rings of standing stones are her roads: on the right night, under the right moon, they carry those who step into them from one ring to another. Wolves sing to her and hunters by night pray she lights their way.`,
        festival: w`The Silver Night, the first full moon of autumn`,
        sayings: [w`Lunara light your road.`, w`By the Silver Lady.`],
    },
    wick: {
        name: w`Wick`,
        title: w`the Wayfarer`,
        domain: w`roads, luck and clever hands`,
        colours: ["#6a7a3a", "#d8b060"],
        symbol: w`a coin with a door on each face`,
        story: w`Wick was a spark that would not settle; it ran off down the first road the world had and has never stopped. He is the god of travellers and traders, of the lucky throw and the light-fingered. Coins left at his shrines are gone by morning, and no one minds.`,
        festival: w`Fools' Day, at the turn of the year`,
        sayings: [w`Wick turn your coin.`, w`Luck on your road.`],
    },
    bacchar: {
        name: w`Bacchar`,
        title: w`the Merry Lord`,
        domain: w`wine, feasts and revels`,
        colours: ["#7a2a5a", "#d0a040"],
        symbol: w`a cup wreathed in vines`,
        story: w`Bacchar found the first grapes rotting on the vine, and laughed, and made wine of them. He loosens tongues and mends quarrels, and makes cowards brave for an evening; every tavern keeps a cup for him on the high shelf, filled and never drunk.`,
        festival: w`The Pressing, when the grapes come in`,
        sayings: [w`Bacchar fill your cup.`, w`To the Merry Lord.`],
    },
});

/** Every god there is, the Six of the Hearth and the Wild Six: those the shrines are to. */
export const PANTHEON = Object.freeze({ ...GODS, ...WILD_GODS });

/** The twelve's ids: the Six in the order they woke, then the Wild Six. */
export const PANTHEON_IDS = Object.freeze(Object.keys(PANTHEON));
