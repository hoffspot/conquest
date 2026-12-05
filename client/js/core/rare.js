// Rare encounters (docs/WILDS.md *Rare encounters*; generated/rare_encounters_plan.md): now and
// then, instead of one of the wilds director's cards (core/director.js), something that isn't one
// of them: a card of a world's own deck of rare encounters, dealt to a player by a clock of their
// own whose chance rises with each card dealt instead, certain by the time it's long enough since
// the last; one at a time in a world. A *unique* card comes once in a world and once to a
// character, in any world; a *recurring* one now and then, hours apart. One not taken up, or taken
// up and not finished, goes back in the deck to come again; one done pays each who took part their
// own reward, an item found nowhere else (UNIQUES), and starts its thread (THREADS): the world's,
// step after step (a follow-up card, a place to go, someone to talk to, a guild's contract), each
// step's reward to those who take part in it and each changing the world as it's done (CHANGES: a
// shop's stock, its prices, a festival, a place revealed). A thread may come before its card
// instead (`opens`: a rumour heard first, its steps leading to the card). The cards are designed
// one at a time, each with its thread: the first, the Stone Golem of Harrowstone (stoneGolem: its
// thread begun by a guild mage's rumour, harrowstone); the second, the Orc King (orcKing: his
// thread, ironcrown, begun by a guild warrior's rumour of a border village his raiders burned);
// Vharzul the Greenflame (vharzul: his thread, exile, a temple priest's rumour); Ashmaw, the Hound
// Unchained (ashmaw: its thread, unchained, a guild ranger's rumour of a hell's hound broken
// loose); Ashkhar the Bellbound (ashkhar: its thread, bellbound, a guild rogue's rumour of a
// moorland shrine stripped of its silver chains); besides debug mode's sample (SAMPLE, its thread
// and the card that follows it).
//
// Pure data and arithmetic, no DOM; a world's host keeps its Legends and drives it with its own
// random (host.js #rare...), every copy alike.

import { DAY, timeOfDay } from "./daytime.js";
import { shuffled } from "./director.js";
import { atan2, cos, hypot, sin } from "./exact.js";
import { rollGear } from "./gear.js";
import { rollGrade } from "./legendary.js";
import { createRandom } from "./random.js";
import { filled, w } from "./words.js";

const MINUTE = 60000;
const HOUR = 60 * MINUTE;

/**
 * - `wilds`: a player's clock as they cross the wilds (ms out there since their last rare card, or
 *   since they first came out in the world): none before `least`, then at each of the director's
 *   cards a chance of the rare one instead, `step` more for each one dealt instead, and certain
 *   once it's `most`; the `first` a player meets in a world, and those `after` it.
 * - `inside`: their clock inside, its time all their play since their last rare card inside: from
 *   `least`, a chance on going into a floor, `step` more for each floor gone into instead.
 * - `ahead`: how far ahead of a player one's put (metres, [least, most]); `site`: how near one
 *   kept at a site a player must come for it to be dealt there (its tracks followed); `seen`: how
 *   near it's seen; `far`: how far away everyone's gone from one for it to be left; `wait`: how long after
 *   it's first seen it's kept, left so (ms); `reach`: how near it a player takes part; `gap`: how
 *   long after one ends the next may come (ms); `recur`: how long a recurring one's away once it's
 *   done (ms, [least, most]); `pass`: how often a card's gates may pass it over before it's dealt
 *   anyway; `calm`: how long since a foe was after a player for one to be dealt to them (ms);
 *   `health`: how much of their health they must have; `kept`: how many of what's been met a
 *   world keeps told.
 */
export const RARE = Object.freeze({
    wilds: Object.freeze({ first: Object.freeze({ least: 40 * MINUTE, most: 90 * MINUTE }), after: Object.freeze({ least: 100 * MINUTE, most: 150 * MINUTE }), step: 0.007 }),
    inside: Object.freeze({ first: Object.freeze({ least: 20 * MINUTE }), after: Object.freeze({ least: 60 * MINUTE }), step: 0.1 }),
    ahead: Object.freeze([90, 140]),
    site: 70,
    seen: 140,
    far: 220,
    wait: 10 * MINUTE,
    reach: 40,
    gap: 10 * MINUTE,
    recur: Object.freeze([4 * HOUR, 6 * HOUR]),
    pass: 3,
    calm: 5000,
    health: 0.5,
    kept: 40,
    // (Where a unique is each character's to overcome, core/host.js RULES `rares` "character":
    // how long one overcome is away from the world before it may be put out again; how many
    // players there are to each one out at once; and how far apart two out at once are, m)
    returns: 30 * MINUTE,
    each: 8,
    apart: 1500,
    // (And how long a thread's change to the world lasts there, none of them for good, and how
    // long after a thread's done it's the world's to begin again: three world days. The plan's
    // 2-26)
    lapse: 3 * DAY.length,
});

/**
 * How long a change to the world lasts (CHANGES: ms, or null for good): its own `lasts`; and
 * where a thread comes round again (`each`: core/host.js RULES `rares` "character"), RARE `lapse`
 * for one that says none, so none is for good.
 */
export const changeLasts = (change, each = false) => change.lasts ?? (each ? RARE.lapse : null);

/**
 * How many rare encounters may be out at once in a world of `players`, where a unique is each
 * character's to overcome (RARE `each`): one to every eight, and one at least. One, in any world
 * there can be today (none takes more than 8 players: server/access/cap.js), which is all the
 * legends keep out at once (`active`); two out at once, RARE `apart` from each other, come with
 * worlds of more.
 */
export const rareMost = (players) => Math.max(1, Math.ceil(players / RARE.each));

/** The venues a card's dealt in: out in the wilds, or inside (a dungeon's floor, a tower's). */
export const VENUES = Object.freeze(["wilds", "inside"]);

/**
 * The rare encounters in play, by id, each designed with its thread and its reward:
 * `{ id, title (as the journal has it), word (said as it's seen), kind ("unique" or "recurring"),
 * venue (VENUES), where ("ahead": dealt ahead of a player; "site": kept at a place its thread
 * picks, its card step's, dealt as someone who's not done it comes within RARE `site` of it),
 * gates? (when it's met: `hours`, `biomes`, `peoples`, each those it may be in), shape (what it is
 * in the world: SHAPES), reward ({ unique?, gold? }: UNIQUES), thread? (the thread it starts once
 * it's done: THREADS), requires? ({ thread, step }: a thread's follow-up, dealt only while the
 * thread's at that step, and before any other), last? (what's said to those who took part as its
 * foe falls: the Orc King's last words) }`.
 */
export const RARE_CARDS = Object.freeze({
    // (The Stone Golem of Harrowstone (creatures.js stoneGolem): a world's boss, once a world, kept
    // where its tracks lead from the Lantern Company's remains in the ruins of Harrowstone quarry
    // (its thread's card step), a rank above a dungeon's master, its bar across the top of the
    // screen; its reward the cleansed shard of its heart, and a purse of gold)
    stoneGolem: Object.freeze({
        id: "stoneGolem",
        title: w`The Stone Golem`,
        word: w`The ground shakes underfoot. Up among the rocks something huge and grey turns towards you, a violet light flickering in its chest: the golem of Harrowstone.`,
        kind: "unique",
        venue: "wilds",
        where: "site",
        shape: Object.freeze({ kind: "foe", creature: "stoneGolem", champion: "boss", up: 2, title: w`the Stone Golem of Harrowstone` }),
        reward: Object.freeze({ unique: "heartOfHarrowstone", gold: 750 }),
        requires: Object.freeze({ thread: "harrowstone", step: 1 }),
    }),
    // (The Orc King, Vorgash the Ironcrowned (creatures.js orcKing): a world's boss, once a world,
    // kept at his war camp in the marches, where his war band's tracks lead from the border village
    // they burned (his thread's card step), a rank above a dungeon's master; his champions roared
    // to him as he's worn down; his last words said as he falls (`last`); his reward his great axe,
    // Kingsplitter, and a purse of gold)
    orcKing: Object.freeze({
        id: "orcKing",
        title: w`The Orc King`,
        word: w`War drums beat under the smoke of the cooking fires. By the great fire a huge orc rises, an iron crown on his brow and a great axe in his fists: Vorgash, the Orc King.`,
        last: w`The Orc King sinks to his knees in the ashes of his fire, his crown rolled away from him. "Tell Urzag," he rasps, "my brother... he was right. The crown was never worth the clans' blood. I put my mark on him for saying so." He says no more.`,
        kind: "unique",
        venue: "wilds",
        where: "site",
        shape: Object.freeze({ kind: "foe", creature: "orcKing", champion: "boss", up: 2, title: w`Vorgash, the Orc King` }),
        reward: Object.freeze({ unique: "kingsplitter", gold: 900 }),
        requires: Object.freeze({ thread: "ironcrown", step: 1 }),
    }),
    // (Vharzul the Greenflame (creatures.js vharzul): the Pit's first lord, cast out by his brother;
    // a world's boss, once a world, kept at the Sundered Ring where he was cast up (his thread's card
    // step, `here`: the ring itself), and met only after dusk (`gates`), gone at dawn if no one's
    // taken him on; his fiends come through the thin place as he's worn down; his last words said as
    // he falls, his brand pointing the way to a hell; his reward a blade ground from his horn,
    // Greenbrand, and a purse of gold)
    vharzul: Object.freeze({
        id: "vharzul",
        title: w`Vharzul the Greenflame`,
        word: w`The glass between the broken stones flares green. Out of the scar a great winged shape rises, green fire running along its wings and over its black iron: Vharzul the Greenflame, who was lord of the Pit.`,
        last: w`Vharzul sinks to one knee in the scar he came through, and laughs. "Strong enough. At last, strong enough." He drives a burning claw into the nearest stone, and the mark smokes there, pointing away across the land. "The Choir sing their gate open at nightfall, there. Break their song and go down, and put my brother off my throne." His fire gutters out.`,
        kind: "unique",
        venue: "wilds",
        where: "site",
        gates: Object.freeze({ hours: Object.freeze(["dusk", "night"]) }),
        shape: Object.freeze({ kind: "foe", creature: "vharzul", champion: "boss", up: 2, title: w`Vharzul the Greenflame`, health: 1.5 }),
        reward: Object.freeze({ unique: "greenbrand", gold: 900 }),
        requires: Object.freeze({ thread: "exile", step: 1 }),
    }),
    // (Ashmaw, the Hound Unchained (creatures.js ashmaw): a hell's cerberus, broken loose; a world's
    // boss, once a world, kept where its tracks lead from the Hollow Choir's ruined camp at a hell's
    // way in (its thread's card step), a rank above a dungeon's master; the dead clawing up to its
    // howl as it's worn down; what's seen as it falls said (`last`); its reward a link of its chain
    // hammered into a ring, the Last Link, and a purse of gold)
    ashmaw: Object.freeze({
        id: "ashmaw",
        title: w`Ashmaw, the Hound Unchained`,
        word: w`A howl from three throats at once rolls over the land, and the grass ahead begins to smoulder. Out of the smoke pads a hound the size of a hay cart, grey as ash, its three heads low, the last links of a broken chain dragging from its necks: Ashmaw.`,
        last: w`Ashmaw's heads sink one after another, the fire going out of each throat. The chain about its necks cools from red to black, and the dead it called fall back into the earth. Somewhere far below, a way down stands unwatched.`,
        kind: "unique",
        venue: "wilds",
        where: "site",
        shape: Object.freeze({ kind: "foe", creature: "ashmaw", champion: "boss", up: 2, title: w`Ashmaw, the Hound Unchained`, health: 2.6 }),
        reward: Object.freeze({ unique: "lastLink", gold: 850 }),
        requires: Object.freeze({ thread: "unchained", step: 1 }),
    }),
    // (Ashkhar the Bellbound (creatures.js ashkhar): a demon of the Breach, bound under a moorland
    // shrine a hundred years in chains of blessed silver and loose again since the Magpies stripped
    // them; a world's boss, once a world, kept where its frosted prints lead from the shrine (its
    // thread's card step), a rank above a dungeon's master; the moor's restless dead come to its
    // roar as it's worn down; what's seen as it falls said (`last`); its reward a link of the
    // Order of the Bell's silver set as an amulet, Bellsilver, and a purse of gold)
    ashkhar: Object.freeze({
        id: "ashkhar",
        title: w`Ashkhar the Bellbound`,
        word: w`The air turns bitter cold, and frost runs out over the heather towards you. Something huge unfolds from a hollow in the moor, horned and long in the arm, its hide the blue of ice, a broken silver chain hanging from one wrist: Ashkhar the Bellbound.`,
        last: w`Ashkhar falls to its knees, and the frost goes out of its hide in a breath of steam, leaving it the red of a dying coal. For a moment it is fire again. Far off over the moor, a bell rings once, and the demon crumbles into ash and cold silver.`,
        kind: "unique",
        venue: "wilds",
        where: "site",
        shape: Object.freeze({ kind: "foe", creature: "ashkhar", champion: "boss", up: 2, title: w`Ashkhar the Bellbound`, health: 2.7 }),
        reward: Object.freeze({ unique: "bellsilver", gold: 850 }),
        requires: Object.freeze({ thread: "bellbound", step: 1 }),
    }),
});

/**
 * What a card is in the world (its `shape.kind`):
 * - `foe`: a foe of its own, ranked as a dungeon's are (`champion`: "mini" or "boss"), `up` tiers
 *   above the land, called by its `title`, its hit points its kind's times its `health` (1, but
 *   Vharzul's, Ashmaw's and Ashkhar's); of `creature`, or, none, what lives there; done once it falls.
 */
export const SHAPES = Object.freeze(["foe"]);

/**
 * The rewards found nowhere else, by id: `{ id, name, base (a piece of gear: gear.js GEAR), about
 * (what's said of it), effect? (its own: legendary.js EFFECTS, whatever it is, held or worn: a
 * weapon's blows let loose, or a ward the blows on its wearer do) }`; each made as a legendary of
 * its base at the level of who it's given to (makeUnique), at most one of each to a character.
 */
export const UNIQUES = Object.freeze({
    sampleSignet: Object.freeze({ id: "sampleSignet", name: w`Signet of the Sample`, base: "ring", about: w`Made to try the rare encounters with, in debug mode. Found nowhere else.` }),
    // (The Stone Golem's reward: an amulet, its effect a ward, legendary.js stoneheart)
    heartOfHarrowstone: Object.freeze({
        id: "heartOfHarrowstone",
        name: w`Heart of Harrowstone`,
        base: "amulet",
        effect: "stoneheart",
        about: w`A shard of the crystal that was the Stone Golem's heart, the blight that drove it mad burnt out of it as it fell, set in old silver. It is warm to the touch, and steady as a heartbeat. Blows land lighter on whoever wears it, and now and then their skin turns to stone. Found nowhere else.`,
    }),
    // (The Orc King's reward: his great axe, its effect a blow that cleaves, legendary.js cleave)
    kingsplitter: Object.freeze({
        id: "kingsplitter",
        name: w`Kingsplitter`,
        base: "axe",
        effect: "cleave",
        about: w`The Orc King's great axe, beaten out of the iron of the Horde's tribute, its edge nicked by every clan chief who stood against him. Each blow it strikes cleaves on through whoever else stands before its wielder, the harder the finer the axe. Found nowhere else.`,
    }),
    // (Vharzul the Greenflame's reward: a blade ground from one of his horns, its effect witchfire,
    // legendary.js: the foe struck set alight, the fire leaping on)
    greenbrand: Object.freeze({
        id: "greenbrand",
        name: w`Greenbrand`,
        base: "sword",
        effect: "witchfire",
        about: w`A blade ground from one of Vharzul the Greenflame's horns, the Pit's first lord, and it has never stopped burning. Every blow it strikes sets the foe alight with the green fire of the thin places, and the fire leaps on to whoever stands nearest them, the further the finer the blade. Found nowhere else.`,
    }),
    // (Ashmaw's reward: a link of the chain that held it, hammered into a ring, its effect
    // legendary.js cinderburst: now and then a blow its wearer strikes bursting into fire round the
    // foe)
    lastLink: Object.freeze({
        id: "lastLink",
        name: w`The Last Link`,
        base: "ring",
        effect: "cinderburst",
        about: w`The last link of the chain that held Ashmaw at the way down from a hell's Halls of Bone, bitten through and hammered shut again into a ring. It's as warm as a hearthstone, always. Now and then a blow its wearer strikes bursts into hellfire round the foe, setting them burning, and those beside them. Found nowhere else.`,
    }),
    // (The Prior of the Bell's own, one or the other each time he falls (spoils.js SPOILS priorVane
    // `uniques`), graded (`graded`: legendary.js GRADE, rollGrade), the finest the rarest: his mace,
    // its effect legendary.js toll; his shield, its ward legendary.js knell)
    vespers: Object.freeze({
        id: "vespers",
        name: w`Vespers`,
        base: "mace",
        effect: "toll",
        graded: true,
        about: w`Prior Osric Vane's war mace, steel the colour of old bone, its head a cluster of thorns over a band of gold. The brothers say it was cast from the Great Bell's own metal. Every so many blows it rings out as the bell does, and everyone round the foe it strikes is hurt, thrown back and stunned. No two ring alike. Found nowhere else.`,
    }),
    bulwark: Object.freeze({
        id: "bulwark",
        name: w`The Bulwark`,
        base: "kiteShield",
        effect: "knell",
        graded: true,
        about: w`Prior Osric Vane's shield: a tall kite of steel the colour of old bone, thorns along its edges and the Order's cross raised on its face, a little bell hung inside its rim. Every so many blows it takes it rings out like the Great Bell, and whoever struck the blow, and everyone round them, stands stunned. No two ring alike. Found nowhere else.`,
    }),
    // (Ashkhar's reward: a link of the silver that bound it, set as an amulet, its effect
    // legendary.js frostbind: now and then a blow its wearer strikes freezing the foe solid, then
    // slowing them)
    bellsilver: Object.freeze({
        id: "bellsilver",
        name: w`Bellsilver`,
        base: "amulet",
        effect: "frostbind",
        about: w`A link of the blessed silver that bound Ashkhar under the shrine on the moor for a hundred years, a little bell stamped in it, set on a chain of its own. It's as cold as a winter stream, always, and it rings faintly when no one is touching it. Now and then a blow its wearer strikes freezes the foe solid, then leaves them slowed. Found nowhere else.`,
    }),
});

/** The one card debug mode deals (never in a deck): a foe of what lives there, its reward a unique. */
export const SAMPLE = Object.freeze({
    id: "sample",
    title: w`The Sample`,
    word: w`Something waits ahead that has no business being there.`,
    kind: "unique",
    venue: "wilds",
    where: "ahead",
    shape: Object.freeze({ kind: "foe", creature: null, champion: "mini", up: 2, title: w`the Sample` }),
    reward: Object.freeze({ unique: "sampleSignet" }),
    thread: "sampleTrail",
    debug: true,
});

/** The card that follows the sample, its thread's fourth step: debug mode's too. */
export const SAMPLE_KIN = Object.freeze({
    id: "sampleKin",
    title: w`The Sample's Kin`,
    word: w`Something waits ahead that has the Sample's look about it.`,
    kind: "unique",
    venue: "wilds",
    where: "ahead",
    shape: Object.freeze({ kind: "foe", creature: null, champion: "mini", up: 2, title: w`the Sample's kin` }),
    reward: Object.freeze({ gold: 40 }),
    requires: Object.freeze({ thread: "sampleTrail", step: 3 }),
    debug: true,
});

/**
 * Debug mode's inside card: a foe of the floor's own on the floor gone into, its fall breaking the
 * ward on the door it brings (VAULT), its unique in the room behind.
 */
export const SAMPLE_DEEP = Object.freeze({
    id: "sampleDeep",
    title: w`The Sample Below`,
    word: w`Something waits on this floor that has no business being here.`,
    kind: "unique",
    venue: "inside",
    where: "ahead",
    shape: Object.freeze({ kind: "foe", creature: null, champion: "mini", up: 2, title: w`the Sample below` }),
    vault: Object.freeze({ opens: "ward", foes: 3, up: 1 }),
    reward: Object.freeze({ unique: "sampleSignet" }),
    debug: true,
});

/** Debug mode's cards, by id: never in a deck, dealt by its Rare encounter buttons. */
export const DEBUG_CARDS = Object.freeze({ [SAMPLE.id]: SAMPLE, [SAMPLE_KIN.id]: SAMPLE_KIN, [SAMPLE_DEEP.id]: SAMPLE_DEEP });

/**
 * An inside card's sealed room (a card's `vault`: { opens ("ward": its foe's fall breaks the ward on
 * its door; "key": its foe drops the key that opens it, spent going through), foes (how many keep
 * it), up (tiers above the floor's) }): its door added to the floor its foe fell on, against the
 * rock within `near` metres of where it fell and at least `clear` from the floor's ways in; the room
 * itself a map of its own (`rows`: rock, floor, its chest `h` at the back, its keepers `g`, its way
 * out `^`, a flight up into the rock, and its foot `<`), at origins of its own (`origins`: east of the hells', a row of `across`, `step` apart),
 * its torches on its walls (`lights`).
 */
export const VAULT = Object.freeze({
    near: 14,
    clear: 6,
    origins: Object.freeze({ x: 30000, step: 40, across: 50 }),
    rows: Object.freeze([
        "#############",
        "#...........#",
        "#...........#",
        "#.....h.....#",
        "#..g.....g..#",
        "#...........#",
        "#.....g.....#",
        "#...........#",
        "#...........#",
        "#.....<<....#",
        "######^^#####",
        "######^^#####",
    ]),
    lights: Object.freeze([Object.freeze({ at: [1, 4], kind: "torch", wall: [-1, 0] }), Object.freeze({ at: [11, 4], kind: "torch", wall: [1, 0] }), Object.freeze({ at: [1, 8], kind: "torch", wall: [-1, 0] }), Object.freeze({ at: [11, 8], kind: "torch", wall: [1, 0] })]),
});

/** Where a world's `n`th sealed room is drawn ([x, y] metres: VAULT `origins`). */
export const vaultOrigin = (n) => [VAULT.origins.x + ((n - 1) % VAULT.origins.across) * VAULT.origins.step, Math.floor((n - 1) / VAULT.origins.across) * VAULT.origins.step];

/** A card by its id: one in play, or one of debug mode's. */
export function cardOf(id) {
    return RARE_CARDS[id] ?? DEBUG_CARDS[id] ?? null;
}

/**
 * The kinds of step a thread has (THREADS `steps`):
 * - `card`: a follow-up card (`card`: one whose `requires` is this step), dealt before any other
 *   while the thread's at it; done once it's done. One kept at a site (its `where`) is kept `far`
 *   ([least, most] metres) from where the thread was last (that way from it that the nearest of a
 *   people's settlements is, if it's `toward` them), up on the highest open ground there (its
 *   place: its foe's prints leading there from where it was last, threadTracks, said as they're
 *   come upon in its words, `spoor`, {way} which way they lead; marked on the maps, `mark`); a camp
 *   pitched there while it is (`camp`: { people, tents }: campOf, world/camps3d.js). Or kept where
 *   the thread was last (`here`: the place of the step before, Vharzul's at the Sundered Ring).
 * - `place`: somewhere to go, `far` ([least, most] metres) from where the thread was last (its
 *   encounter, or the place of the step before), on open ground, or the plan's place of a kind
 *   (`site`: "ruined quarry", the nearest; a dungeon of a `theme`, "hell": a hell's way in, the
 *   Hollow Choir's camp there), or the one its opener's rumour told of (`at` "opener": the shrine
 *   on the moor the Bellbound's rogue tells of), marked on every player's maps; done once someone
 *   comes within `reach` of it. What's found there is its kind's (core/places.js PLACE_KINDS `scene`:
 *   setpieces/scenes.js, laid out at its heart), its writing given (`reward.writing`).
 * - `talk`: one of the folk (`role`: roles.js ROLES, a barkeep, a priest...; an adventurer of a
 *   `calling`, at its guild, or, none of that calling left there, any of them) in the settlement
 *   nearest where it was last (`home`: the one the thread was begun in, its rumour's): a word of
 *   the thread's (`ask`, and their `reply`) added to their talk; done once it's asked.
 * - `contract`: a contract on the board of that settlement's adventurers' guild: `need` beasts
 *   brought down near where it was last; done once it's reported done.
 * - `fight`: foes to drive out of somewhere (`at` "opener": the place its opener's rumour told of,
 *   a settlement, its `town`; else as a place step's), marked on every player's maps: its `foes`
 *   ([{ creature, count: [least, most], title?, champion? }], `up` tiers above the land there) put
 *   there as someone first comes within `reach` of it, let go again if everyone goes RARE `far`
 *   from it first; done once the last of them's fallen, those near taking part.
 * - `lock`: a lock opened (`lock`: LOCKS), as the thread comes to it, its way in marked on every
 *   player's maps; done once someone goes in by it.
 * - `enter`: a way in to go in by, the plan's dungeon of a theme nearest where the thread was last
 *   (`theme`: "hell", a hell's way in, its cult's camp; "keep", a scene's keep, Bellhaven's, gone
 *   into from its court), marked on every player's maps; done once someone goes in by it (by
 *   night, its rite broken, as anyone goes into a hell).
 * - `slay`: a dungeon's master to strike down, the plan's dungeon of a theme nearest where the
 *   thread was last (as an enter step's: "keep", the Prior at the top of the Keep of Bellhaven),
 *   marked on every player's maps; done once it falls, those in the dungeon then taking part.
 */
export const STEPS = Object.freeze(["card", "place", "talk", "contract", "lock", "fight", "enter", "slay"]);

/**
 * How a thread's step changes the world as it's done (a step's `change`), in the settlement it
 * was at (or nearest where it was last):
 * - `stock`: a ware (`ware`: { id, quality, count }) on a shop's shelves there (`shop`: progress.js
 *   SHOPS), each day;
 * - `price`: a shop's prices there (`shop`, or every shop's) times `times`;
 * - `festival`: a festival there (`name`), its shops' prices times `times`, cried as it begins;
 * - `reveal`: the place of the plan's nearest where it was last (`site`, a kind: "ruins") shown on
 *   every player's maps;
 * - `burn`: `count` of the settlement's houses set burning, as the Behemoth of the Rift burns
 *   them, built again over the days after (core/burnt.js): the border village the Orc King's
 *   raiders burned.
 * Each for `lasts` ms of the world's play, or, none, for good (but a burn: its houses are built
 * again). A thread's `begins` is one made as it's begun.
 */
export const CHANGES = Object.freeze(["stock", "price", "festival", "reveal", "burn"]);

/**
 * The threads, by id: what comes of a rare encounter once it's done, the world's, step by step:
 * `{ id, title (as the journal has it), opens? (a thread that comes before its card, begun by a
 * rumour: OPENERS), begins? (the world changed as it's begun: CHANGES, in its first step's
 * settlement), steps: [{ kind (STEPS), word (what's known of it, as it begins and in the
 * journal: {town} its settlement's name, {way} which way it is from where it was last), reward? ({
 * gold?, unique? (UNIQUES), writing? (writings.js WRITINGS) }: each who takes part in it given
 * their own), change? (CHANGES), and its kind's own }], then? (a thread begun once it's done, by
 * those who did its last step, if the world has its opener's place: the Bellbound's, the Order of
 * the Bell's) }`. The sample's, debug mode's, has one of
 * each kind; the Golem of Harrowstone's is begun by a rumour, and its card's its second step; the
 * Iron Crown's too, its first step a fight; the Exile's Road's, a priest's rumour, its last step a
 * hell's way in gone through; the Hound Unchained's, a ranger's rumour, its first step a hell's way
 * in come to; the Bellbound's, a rogue's rumour, its first step the shrine its rumour told of,
 * leading on to the Order of the Bell's; the Order of the Bell's, with no card, a priest's rumour or
 * its own courts' warning, its last steps its keep gone into and its Prior struck down there.
 */
export const THREADS = Object.freeze({
    sampleTrail: Object.freeze({
        id: "sampleTrail",
        title: w`The Sample's trail`,
        steps: Object.freeze([
            Object.freeze({ kind: "place", far: Object.freeze([150, 250]), reach: 15, word: w`The Sample came from somewhere {way} of where it fell. Its trail leads there.`, reward: Object.freeze({ gold: 20 }), change: Object.freeze({ kind: "reveal", site: "ruins" }) }),
            Object.freeze({ kind: "talk", role: "barkeep", word: w`The barkeep in {town} may have heard where the Sample came from.`, ask: w`Have you heard tell of the Sample?`, reply: w`The Sample? Aye, it's all anyone talks of. Out of the old places it came, they say, and its kin with it. The town's feasting that it's gone.`, reward: Object.freeze({ gold: 15 }), change: Object.freeze({ kind: "festival", name: w`the Feast of the Sample`, times: 0.8, lasts: DAY.length }) }),
            Object.freeze({ kind: "contract", need: 2, word: w`The guild in {town} wants the beasts the Sample stirred up brought down, out {way}.`, reward: Object.freeze({ gold: 10 }), change: Object.freeze({ kind: "stock", shop: "tavern", ware: Object.freeze({ id: "potion", quality: "common", count: 3 }) }) }),
            Object.freeze({ kind: "card", card: "sampleKin", word: w`The Sample's kin is out in the wilds somewhere. It will come to you.` }),
            Object.freeze({ kind: "lock", lock: "sampleDoor", word: w`The Sample's kin bore the mark that opens the sealed way into {place}, {way} of where it fell. It's open now.`, reward: Object.freeze({ gold: 25 }) }),
        ]),
    }),
    // (The Golem of Harrowstone (docs/WILDS.md *The Stone Golem*): begun by a guild mage's rumour in
    // the settlement nearest the ruins of Harrowstone quarry; the Lantern Company's remains found
    // there, Tamsin's note on them, the golem's prints leading away up into the hills; the golem
    // (RARE_CARDS stoneGolem); and word of it all taken back to the mage, who pays the guild's old
    // bounty on it)
    harrowstone: Object.freeze({
        id: "harrowstone",
        title: w`The Golem of Harrowstone`,
        opens: Object.freeze({
            kind: "talk",
            role: "adventurer",
            calling: "mage",
            near: "ruined quarry",
            ask: w`Heard anything worth knowing?`,
            tale: Object.freeze([
                Object.freeze({ say: w`You've not heard of Harrowstone? Sit, then. Twenty years back the quarry up in the hills {way} of here was the richest in the land, and its master wanted it richer. He paid Magister Aldric Venn to make it so: a mage with more power in his little finger than this whole guild has, and less will to use it than a cat in the sun.`, ask: w`Go on.` }),
                Object.freeze({ say: w`Venn wasn't going to stand in a pit raising stone with his own two hands. He shut himself in his tower a winter and made a golem to do it for him: four metres of cut stone, his runes up its arms. For its heart he bought a crystal off a pedlar, cheap. There was a hair of black in it. He never looked closely enough to see it.`, ask: w`What happened?` }),
                Object.freeze({ say: w`It worked a season, day and night, and never tired. Then one morning it stopped in the middle of the pit, and turned round. It broke the cranes like kindling. It went through the cutters, then the guards who came running, and when Venn came down to put it right, it took him too. There was no one left to bury them.`, ask: w`And the golem?` }),
                Object.freeze({ say: w`Still up there. It's wandered those hills twenty years, round and round the ruins, as if it's looking for work. Drovers go miles out of their way. Ten days ago the Lantern Company went up after it: Bram, Ilsa, old Corwin, and Tamsin, who learnt her first spells beside me. They swore they'd bring back its heart. They haven't come back at all.` }),
            ]),
            take: w`I'll find out what became of them.`,
            taken: w`Then go with care, and keep your eyes on the hills. If there's anything of them left to find, bring me word. Tamsin was the best I ever taught; she'd not have run from it.`,
            leave: w`Not for me.`,
            back: Object.freeze({ ask: w`About the Lantern Company: I'll see it through after all.`, reply: w`Good. I didn't think you'd leave them up there. The ruins are where they were, and so is the golem. Go carefully.` }),
        }),
        steps: Object.freeze([
            Object.freeze({ kind: "place", site: "ruined quarry", reach: 18, word: w`The Lantern Company went up to the ruins of Harrowstone quarry, {way} of {town}, after its golem, and never came back. Find out what became of them.`, reward: Object.freeze({ gold: 30, writing: "tamsin" }) }),
            Object.freeze({ kind: "card", card: "stoneGolem", far: Object.freeze([110, 170]), spoor: w`Great footprints of stone, sunk deep in the ground: the stone golem's. They lead off to the {way}.`, word: w`What's left of the Lantern Company lies crushed in the ruins of Harrowstone. Great round footprints lead away from them, {way} up into the hills: the golem's. Follow them, and finish what the Company began.` }),
            Object.freeze({
                kind: "talk",
                role: "adventurer",
                calling: "mage",
                home: true,
                word: w`The golem of Harrowstone is rubble. Take word of the Lantern Company, and Tamsin's note, to the mage at the guild in {town}.`,
                ask: w`I found the Lantern Company. And the golem.`,
                reply: w`Then they're... no. I knew, really, when the days went by. Thank you for finding them, and for the note. So the crystal was flawed, and Venn never knew. Twenty years, and he's only now buried. Here: the guild posted a bounty on that golem the year it went mad, and no one ever thought to take it down.`,
                reward: Object.freeze({ gold: 150 }),
            }),
        ]),
    }),
    // (The Iron Crown (docs/WILDS.md *The Orc King*): begun by a guild warrior's rumour in the
    // settlement nearest the border village the Orc King's raiders burned, the orcs' neighbours'
    // nearest the orcs (borderOf), its houses set burning as it's taken up; the raiders left among
    // the ashes driven out, their leader carrying the King's orders; his war band's tracks followed
    // to his war camp in the marches, towards the orcs' lands, and the King (RARE_CARDS orcKing);
    // and word of it taken back to the warrior, who pays the guild's bounty. The Orc Reaver is the
    // brother he cast out: hinted at in the rumour, the orders, his last words and the Reaver's
    // page in the bestiary, never said outright)
    ironcrown: Object.freeze({
        id: "ironcrown",
        title: w`The Iron Crown`,
        opens: Object.freeze({
            kind: "talk",
            role: "adventurer",
            calling: "warrior",
            near: Object.freeze({ border: "orc" }),
            ask: w`Heard anything worth knowing?`,
            tale: Object.freeze([
                Object.freeze({ say: w`You've not heard? {place} burned two nights back, the village out {way} of here by the marches. Orcs. Not a Horde war band under the Warchief's banners: raiders, painted for war, torches in their fists.`, ask: w`Orcs of the Horde?` }),
                Object.freeze({ say: w`No. The Horde's Warchief outlawed them a year ago. They follow Vorgash, clan-king of the Ashfang, who calls himself the Orc King. He fought the chiefs of the Ironjaw, the Bloodtusk and the Gravemaw one after another, and took their clans for his own: four clans under one iron crown. They say he had a brother who spoke against it. No one's seen the brother since.`, ask: w`What does he want?` }),
                Object.freeze({ say: w`Land. The Horde gave him none, so he takes ours. His war band burns a village on the border, falls back to his camp out in the marches, and comes again somewhere else. Those who got out of {place} say some of the raiders stayed behind to pick through the ashes.`, ask: w`And no one's gone after them?` }),
                Object.freeze({ say: w`The guild sent two of ours. Neither came back. The lords say it's the Horde's business; the Horde says he's no orc of theirs. Someone has to drive those raiders out of {place} before they burn the rest of it. And then someone has to find the King.` }),
            ]),
            take: w`I'll go to {place}.`,
            leave: w`Not for me.`,
            back: Object.freeze({ ask: w`About the Orc King: I'll go after him after all.`, reply: w`Good. The lords won't, and the border can't wait on the Horde. Pick it up where you left it, and keep clear of his axe.` }),
        }),
        begins: Object.freeze({ kind: "burn", count: 6 }),
        steps: Object.freeze([
            Object.freeze({
                kind: "fight",
                at: "opener",
                reach: 45,
                foes: Object.freeze([Object.freeze({ creature: "orcRaider", count: Object.freeze([4, 5]) }), Object.freeze({ creature: "orcRaider", count: Object.freeze([1, 1]), champion: "mini", title: w`Grukk of the Gravemaw` })]),
                word: w`The Orc King's raiders burned {town}, by the marches, and some of them are still there among the ashes. Drive them out.`,
                reward: Object.freeze({ gold: 60, writing: "ironcrown" }),
            }),
            Object.freeze({ kind: "card", card: "orcKing", far: Object.freeze([220, 320]), toward: "orc", mark: true, spoor: w`The war band's tracks: many heavy boots, trampling the grass flat. They lead off to the {way}, towards the Orc King's war camp.`, camp: Object.freeze({ people: "orc", tents: 7 }), word: w`The raiders' leader carried the Orc King's orders: his war band falls back to his camp in the marches. Their tracks lead {way} out of {town}, towards the orcs' lands. Follow them to his war camp, and end this.` }),
            Object.freeze({
                kind: "talk",
                role: "adventurer",
                calling: "warrior",
                home: true,
                word: w`The Orc King is dead and his war band broken. Take word of it, and his orders, to the warrior at the guild in {town}.`,
                ask: w`Vorgash is dead. His war band's broken.`,
                reply: w`Dead? Then the clans will go back to the Horde, or scatter into the hills, and the border can sleep. A brother, you say, in his orders? There's an orc at the head of the outlaws up in the hills, by all accounts: Urzag, they call him, with a brand between his shoulders. If he was the one who spoke against the crown... well. That's a tale for another night. Here: the guild's bounty on the Orc King, and the border's thanks. They're rebuilding already.`,
                reward: Object.freeze({ gold: 200 }),
            }),
        ]),
    }),
    // (The Exile's Road (docs/WILDS.md *Vharzul the Greenflame*): begun by a temple priest's rumour
    // in the settlement nearest the Sundered Ring, of green fire on the hill there and the three who
    // went up after it at midsummer; what's left of them found at the ring, the knight Maelis's note
    // on her; Vharzul, met there after dusk (RARE_CARDS vharzul); and, his brand pointing the way,
    // the Hollow Choir's rite at the nearest hell's way in broken and its portal gone through)
    exile: Object.freeze({
        id: "exile",
        title: w`The Exile's Road`,
        opens: Object.freeze({
            kind: "talk",
            role: "priest",
            post: "temple",
            near: "sundered ring",
            ask: w`Something weighs on you.`,
            tale: Object.freeze([
                Object.freeze({ say: w`Green fire. Out at the Sundered Ring, {way} of here: the old standing stones on the hill, split down the middle and black as if the sky struck them. The shepherds see it after dark and won't graze the hill. I've seen it myself, from the bell tower.`, ask: w`What is the Sundered Ring?` }),
                Object.freeze({ say: w`A thin place. You know the Six drove the Hollow One down under the world? The dark it lies in is the hells, and where the world's skin wears thin, the hells press up against it. By night, things can come through at such places. The Ring is one. Something came through it years ago, and split the stones doing it.`, ask: w`And the robed folk out in the wilds?` }),
                Object.freeze({ say: w`The Hollow Choir, they call themselves. They say the Hollow One was the seventh spark, cheated by the Six, and that feeding it will wake it. Every night they sing a gate open at a thin place they keep, and feed it whatever they've taken. Whatever burns at the Ring is no friend of theirs, mind. They give that hill a wide berth too.`, ask: w`Has anyone gone up there?` }),
                Object.freeze({ say: w`Three went up at midsummer: Maelis, a knight of the Red Horn, a hunter called Tobin, and a young mage who should have known better. They meant to put the fire out. They haven't come back, and the fire hasn't gone out. I pray for them every night, and every night it burns.` }),
            ]),
            take: w`I'll go up to the Ring.`,
            taken: w`Then go by day first, and see what's become of them. Whatever it is comes with the dark. Aurelia's light go with you.`,
            leave: w`Not for me.`,
            back: Object.freeze({ ask: w`About the Sundered Ring: I'll go up there after all.`, reply: w`Thank the Six. It burned again last night. Go by day, and come back with the dawn.` }),
        }),
        steps: Object.freeze([
            Object.freeze({ kind: "place", site: "sundered ring", reach: 18, word: w`Maelis, Tobin and a young mage went up to the Sundered Ring, {way} of {town}, after the green fire there, and never came back. Go and see what's become of them.`, reward: Object.freeze({ gold: 40, writing: "maelis" }) }),
            Object.freeze({ kind: "card", card: "vharzul", here: true, word: w`Whatever burns at the Sundered Ring comes only after dark: Maelis met it at dusk. Go back to the ring when the sun's down, and face it.` }),
            Object.freeze({ kind: "enter", theme: "hell", word: w`Vharzul's brand, burnt into a stone of the Sundered Ring, points {way} to where the Hollow Choir sing their gate open: a hell's way in. Break their rite by night, and go down through it.`, reward: Object.freeze({ gold: 250 }) }),
        ]),
    }),
    // (The Hound Unchained (docs/WILDS.md *Ashmaw*): begun by a guild ranger's rumour in the
    // settlement nearest a hell's way in (`near` { theme }), of the Hollow Choir's camp there torn
    // apart and a chain bitten through, the old tale of the hound every hell keeps chained in its
    // Halls of Bone, and the guild's tracker Hollis, gone after it, her dogs come home without her;
    // her notes found at the Choir's camp (a place step at the hell's way in, `site` and `theme`);
    // the hound's prints followed out into the wilds to Ashmaw (RARE_CARDS ashmaw); and word of it
    // taken back to the ranger, who pays the bounty the farms got up)
    unchained: Object.freeze({
        id: "unchained",
        title: w`The Hound Unchained`,
        opens: Object.freeze({
            kind: "talk",
            role: "adventurer",
            calling: "ranger",
            near: Object.freeze({ theme: "hell" }),
            ask: w`Heard anything worth knowing?`,
            tale: Object.freeze([
                Object.freeze({ say: w`You know the hell's way in out {way} of here? {place}, the old maps call it. The Hollow Choir keep a camp at it, and sing their gate open every night. Ten nights back the singing stopped. A drover went by at dawn and found the camp torn to rags, and a chain lying across the way in, every link as thick as my wrist, the end of it bitten through.`, ask: w`Bitten through?` }),
                Object.freeze({ say: w`My grandmother used to say every hell keeps a hound in its Halls of Bone: three heads, chained at the way down so the dead stay down. I took it for a tale to keep children in at night. Seems the Choir sang their gate open wider than they meant, and it came up after them.`, ask: w`And now?` }),
                Object.freeze({ say: w`Now it hunts. Sheep gone from the folds with the hurdles burnt black, a woodcutter's hut, two carters on the road. Prints as wide as a shield, the grass scorched round every one. The drovers have started calling it Ashmaw.`, ask: w`Has anyone gone after it?` }),
                Object.freeze({ say: w`Hollis did. Best tracker this guild ever had, and her dogs the best in the land. She went out to the Choir's camp four days ago to pick up its trail. Last night her dogs came home without her, singed, and they won't go out past the gate. Someone has to find out what became of her, and put that thing down before it finds a village.` }),
            ]),
            take: w`I'll go out to the Choir's camp.`,
            taken: w`Then go by day, and watch for smoke. If Hollis left any sign of where it went, it'll be at the camp. She always did.`,
            leave: w`Not for me.`,
            back: Object.freeze({ ask: w`About the hound: I'll go after it after all.`, reply: w`Good. It took another flock last night. The camp's where it was, and the trail with it. Mind the ground where it smoulders.` }),
        }),
        steps: Object.freeze([
            Object.freeze({ kind: "place", site: "dungeon", theme: "hell", reach: 18, word: w`Something came up out of the hell's way in {way} of {town} and tore the Hollow Choir's camp there apart, and Hollis went out after it and never came back. Go to the camp, and find out what became of her.`, reward: Object.freeze({ gold: 40, writing: "hollis" }) }),
            Object.freeze({ kind: "card", card: "ashmaw", far: Object.freeze([140, 220]), spoor: w`Paw prints as wide as a shield, the grass burnt black round each, and here and there a link of broken chain: Ashmaw's. They lead off to the {way}.`, word: w`Hollis tracked the hound out from the Choir's camp before it turned on her. Its prints lead away {way}, the grass burnt black round each. Follow them, and put it down.` }),
            Object.freeze({
                kind: "talk",
                role: "adventurer",
                calling: "ranger",
                home: true,
                word: w`Ashmaw is dead. Take word of it, and Hollis's notes, to the ranger at the guild in {town}.`,
                ask: w`The hound's dead. And I found Hollis's notes.`,
                reply: w`Dead? Then the farms can sleep. And Hollis... she wrote it all down to the last, didn't she. That's her: the trail first, herself after. Her dogs are with me; I'll see they're kept. Here: the farms got a bounty up between them when the flocks started going, and the guild's put to it. Someone will have to tell the priests the hound's chain is empty, down there.`,
                reward: Object.freeze({ gold: 200 }),
            }),
        ]),
    }),
    // (The Bellbound (docs/WILDS.md *Ashkhar the Bellbound*): begun by a guild rogue's rumour in the
    // settlement nearest a shrine (`near` "shrine": the first of the plan's), of the shrine on the
    // moor the Order of the Bell built over a demon of the Breach a hundred years ago, bound there in
    // chains of blessed silver; of the rogue's old crew, the Magpies, who stripped the silver once
    // the shrine's last keeper was dead, the frost that came that night and the four found frozen in
    // the bog; and of Corbin, the last of them, gone back to the shrine with what silver he had left.
    // His confession found at the shrine (a place step at the one the rumour told of, `at`
    // "opener"); the demon's frosted prints followed out over the moor to Ashkhar (RARE_CARDS
    // ashkhar); and word of it taken back to the rogue, who pays the Magpies' share and the guild's
    // bounty)
    bellbound: Object.freeze({
        id: "bellbound",
        title: w`The Bellbound`,
        opens: Object.freeze({
            kind: "talk",
            role: "adventurer",
            calling: "rogue",
            near: "shrine",
            ask: w`You look like you've seen a ghost.`,
            tale: Object.freeze([
                Object.freeze({ say: w`Not a ghost. Worse, maybe. You know the old shrine out on the moor, {way} of here? The shepherds call it the bell shrine. The Order of the Bell built it a hundred years back, over a pit, and there were chains of silver going down into the pit, every link stamped with a little bell.`, ask: w`Chains? To hold what?` }),
                Object.freeze({ say: w`Brother Aldous kept the shrine till he died last winter, and he'd tell anyone who stopped: a demon came up out of the hells through a thin place on that moor, in his grandfather's day, and the Order bound it under the shrine with blessed silver and prayer. The cold of the silver put its fire out, he said. Everyone took it for an old man's tale.`, ask: w`And someone took the silver.` }),
                Object.freeze({ say: w`My old crew did. The Magpies. Five of them went up the week after Aldous was buried, with crowbars and a cart. Silver's silver, they said. I wasn't with them, and I'd like that known. They drew the chains up and loaded the cart, and that night there was frost over the whole moor, in high summer.`, ask: w`What became of them?` }),
                Object.freeze({ say: w`Four of them were found in the bog by the shrine, frozen solid, every face turned the same way. Corbin got back to town with his fingers white as ice and wouldn't say a word. Two days ago he took what silver he had left and walked back out towards the shrine. He hasn't come back. Someone has to go and see, before whatever's up there comes down off the moor.` }),
            ]),
            take: w`I'll go up to the shrine.`,
            taken: w`Go by day, and take something warm. If Corbin got there, he'll have left word. He always had to have the last word.`,
            leave: w`Not for me.`,
            back: Object.freeze({ ask: w`About the shrine on the moor: I'll go up there after all.`, reply: w`Good. There was frost on the guild's windows this morning, and it's no season for it. The shrine's where it was.` }),
        }),
        steps: Object.freeze([
            Object.freeze({ kind: "place", at: "opener", site: "shrine", reach: 18, word: w`The Magpies stripped the silver chains from the shrine on the moor {way} of {town}, and whatever was bound under it woke. Corbin, the last of them, went back there and hasn't come back. Go to the shrine, and find out what became of him.`, reward: Object.freeze({ gold: 40, writing: "corbin" }) }),
            Object.freeze({ kind: "card", card: "ashkhar", far: Object.freeze([140, 220]), spoor: w`Prints as long as a man's arm, frost rimed in each though the day is warm, and here and there a link of tarnished silver: Ashkhar's. They lead off to the {way}.`, word: w`Corbin's confession names what was bound under the shrine: Ashkhar the Bellbound. Its frosted prints lead away {way} across the moor. Follow them, and put it down before it comes to a village.` }),
            Object.freeze({
                kind: "talk",
                role: "adventurer",
                calling: "rogue",
                home: true,
                word: w`Ashkhar is dead. Take word of it, and Corbin's confession, to the rogue at the guild in {town}.`,
                ask: w`The demon's dead. And I found what Corbin wrote.`,
                reply: w`Dead. Good. And Corbin went back to put the silver back, didn't he. The fool. The brave fool. He never could leave a job half done. Here: the Magpies' share, what's left of it, and the guild's bounty with it. Spend it on something that doesn't shine. And one more thing, for nothing: the night Corbin went back, they say a bell rang up at Bellhaven, the old Order's own house. The Order of the Bell's back in it, they say. Whatever they're ringing, it's no friend of yours or mine.`,
                reward: Object.freeze({ gold: 200 }),
            }),
        ]),
        then: "bellhaven",
    }),
    // (The Bell Tolls Again (docs/WILDS.md *The Order of the Bell*): the Order of the Bell come back
    // to its mother house, Bellhaven, under Prior Osric Vane, who rang its Great Bell; begun by a
    // temple priest's rumour in the settlement nearest Bellhaven, by the Order's own warning to a
    // stranger in its courts (core/scenery.js SCENERY bellhaven `court.thread`), or by the
    // Bellbound's end (`then`). The Order's cleansers driven off a farmstead they're putting to the
    // torch, their captain carrying the Prior's writ; the writ taken to the priest, who reads it out
    // and shows the way to Bellhaven; the keep gone into, past its courts, the Order crossed so; the
    // Prior struck down at the top of it, by his bell (a `slay` step: the keep's master), his book
    // found there; and word of it all taken back to the priest)
    bellhaven: Object.freeze({
        id: "bellhaven",
        title: w`The Bell Tolls Again`,
        opens: Object.freeze({
            kind: "talk",
            role: "priest",
            post: "temple",
            near: "bellhaven",
            ask: w`You keep looking towards the hills.`,
            tale: Object.freeze([
                Object.freeze({ say: w`Towards Bellhaven, yes. The old castle on the crag, {way} of here: the Order of the Bell's mother house. It stood empty longer than anyone in this town has been alive. This spring the Great Bell in its keep rang again, at dusk, three times. We heard it from here.`, ask: w`The Order of the Bell?` }),
                Object.freeze({ say: w`Knights and priests of the Six, once. They kept watch on the thin places, where the hells press close, and bound what came through in blessed silver. The Order dwindled away a lifetime ago, and their bell hung silent, its clapper chained. Then a hedge-priest named Osric Vane climbed up to the empty keep and rang it. He calls himself the Prior now. The bell, he says, speaks to him with the Six's own voice.`, ask: w`And people believe him?` }),
                Object.freeze({ say: w`Hundreds do. The poor, the frightened, the grandsons of old Order families. He puts them in white with a blue cross on the breast, and those closest to him in black: the Black Choir, who say they hear the bell even when it's still. They keep the courts of Bellhaven now, and they don't care for strangers.`, ask: w`What's the harm in that?` }),
                Object.freeze({ say: w`They've started riding out. Cleansings, they call them. A farm that won't kneel to the bell's word, a hamlet that keeps to the old shrines: burned, and whoever's in it. The lords call it zeal and look away. The Six never asked for fire. Someone has to stop them, and find out what's really speaking in that bell.` }),
            ]),
            take: w`I'll go after the cleansers.`,
            taken: w`Then go carefully. They wear the Six's colours, and that makes folk slow to raise a hand to them. If you find anything that shows what they are, bring it to me, and I'll read it from the temple steps.`,
            leave: w`Not for me.`,
            back: Object.freeze({ ask: w`About the Order of the Bell: I'll take it up after all.`, reply: w`Thank the Six. They burned another farm last night; we saw the smoke from the tower. Take it up where you left it.` }),
        }),
        steps: Object.freeze([
            Object.freeze({
                kind: "fight",
                far: Object.freeze([160, 240]),
                reach: 45,
                foes: Object.freeze([Object.freeze({ creature: "bellInitiate", count: Object.freeze([3, 4]) }), Object.freeze({ creature: "bellBrother", count: Object.freeze([1, 2]) }), Object.freeze({ creature: "bellBrother", count: Object.freeze([1, 1]), champion: "mini", title: w`Brother Anselm the Cleanser` })]),
                word: w`The Order of the Bell's cleansers are out {way} of {town}, putting a farmstead to the torch for not kneeling to their bell. Drive them off before they finish it.`,
                reward: Object.freeze({ gold: 60, writing: "writ" }),
            }),
            Object.freeze({
                kind: "talk",
                role: "priest",
                home: true,
                word: w`Brother Anselm carried a writ under the Prior's own seal, naming the farms to be cleansed. Take it to the priest at the temple in {town}.`,
                ask: w`The cleansers carried this: a writ, under the Prior's seal.`,
                reply: w`Let me see. The unrung shall not stand in the bell's hearing... Osric Vane, Prior, the Voice of the Bell. And at the foot: the Black Choir shall see it done. This is no zeal. It's murder in a holy coat. I'll read it from the temple steps tonight, and send copies to every temple in the land. But it won't stop him. He's up in the keep at Bellhaven with his bell. Here: I've marked the way on your map. Someone has to go in after him.`,
                reward: Object.freeze({ gold: 40 }),
                change: Object.freeze({ kind: "reveal", site: "bellhaven" }),
            }),
            Object.freeze({ kind: "enter", theme: "keep", word: w`The Prior keeps to the Keep of Bellhaven, behind his Order's courts. Go up through them and into the keep. Once you're inside, the whole Order will know your face.` }),
            Object.freeze({ kind: "slay", theme: "keep", word: w`Prior Osric Vane waits at the top of the Keep of Bellhaven, in the belfry beside the Great Bell, his Black Choir about him. Climb to him, and silence the bell's voice.`, reward: Object.freeze({ gold: 150, writing: "bell" }) }),
            Object.freeze({
                kind: "talk",
                role: "priest",
                home: true,
                word: w`Prior Osric Vane is dead, and his bell is silent. Take his book, and word of it, to the priest at the temple in {town}.`,
                ask: w`The Prior's dead. This book was by his bell.`,
                reply: w`So it was never the Six. Something the old Order sealed in the bell's silver, and he rang it loose, and called it holy. The Rule says the bell must never be rung, and he never read that far. And it says more: what's in that bell keeps its voice. When it tolls again, he'll be standing under it again, and his Order with him, and every one of them will know your face. Go back up as often as you have the stomach for it, and take what he carries off him each time. Here: the temple's alms, and the land's thanks. Tonight we'll ring every bell in town for you. Every bell but that one.`,
                reward: Object.freeze({ gold: 250 }),
                change: Object.freeze({ kind: "festival", name: w`the Feast of the Silent Bell`, times: 0.85, lasts: DAY.length }),
            }),
        ]),
    }),
});

/**
 * How a thread that comes before its card is begun (THREADS `opens`): a rumour told by one of the
 * folk (`kind` "talk": an adventurer of a `calling`, `role`'s, at the guild in the settlement, or
 * another of the folk where they keep, `post`: a priest at its temple; the settlement
 * nearest the plan's place of a kind, `near`, or a dungeon of a theme's, `near` { theme }, or a
 * people's border village, `near` { border }:
 * openerOf; none of that calling left there, any of its adventurers), asked of them (`ask`), the
 * tale told a piece at a time (`tale`: each piece's words, {way} which way the place is from there
 * and {place} its name, and what's asked for the next), then taken up (`take`: the thread begun,
 * its home that settlement; their parting words `taken`, the talk over) or left (`leave`). Only
 * while the card it leads to is in play and not done in the world, and the thread not begun.
 * Given up by a player since (Legends `giveUp`), the one who told it takes them back on it
 * (`back`: what they ask, and the reply; keeperOf, TAKE_BACK).
 */
export const OPENERS = Object.freeze(["talk"]);

/**
 * The callings the threads' talk asks for of a guild's adventurers (THREADS `opens` and steps of
 * `kind` "talk", their `calling`): every guild has one of each (core/insides.js guildFolkOf).
 */
export const TALK_CALLINGS = Object.freeze(
    [...new Set(Object.values(THREADS).flatMap(({ opens = null, steps }) => [opens, ...steps].filter((def) => def?.kind === "talk" && def.calling).map(({ calling }) => calling)))].sort(),
);

/**
 * Who takes a player back on a thread they gave up (Legends `giveUp`), as they'd be talked to
 * (talksFor): the one who told its rumour, if it's begun by one (THREADS `opens`: an adventurer of
 * its `calling` at the guild in its home settlement, `home`; or another of the folk where they keep,
 * its `post`: the Exile's Road's priest at the temple), else the receptionist at any guild.
 * { role, calling, home, post }.
 */
export function keeperOf(id) {
    const opens = THREADS[id]?.opens;

    return opens?.kind === "talk" ? { role: opens.role, calling: opens.calling ?? null, home: true, post: opens.post ?? "guild" } : { role: "receptionist", calling: null, home: false, post: "guild" };
}

/** What a player asks to take a thread they gave up back up, and the reply, if its opener says nothing of its own (`opens.back`): {title} its title. */
export const TAKE_BACK = Object.freeze({ ask: w`About {title}: I'd take it up again.`, reply: w`Then it's yours again, as it stood when you left it.` });

/** The kinds of settlement with an adventurers' guild (setpieces/town.js: a village or bigger). */
export const GUILD_KINDS = Object.freeze(["village", "town", "city", "capital"]);

/**
 * The plan's place of a kind a thread's opener's near (`opens.near`; or a dungeon of a theme's,
 * `near` { theme }: a hell's way in): the first of them (`plan`'s sites), or null; and the
 * settlement with a guild nearest it (GUILD_KINDS), the rumour's. Or a
 * people's border village (`near` { border }: borderOf), and the settlement with a guild nearest
 * it but it, not theirs either. The same on every copy: { site, town } (the plan's), or null.
 */
export function openerOf(plan, thread) {
    const opens = THREADS[thread]?.opens;

    if (opens?.near?.border) {
        return borderOf(plan, opens.near.border);
    }

    // (A dungeon of a theme's, `near` { theme }: a hell's way in)
    const near = (one) => (opens.near?.theme ? one.kind === "dungeon" && one.theme === opens.near.theme : one.kind === opens.near);
    const site = opens ? ((plan?.sites ?? []).filter(near).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0] ?? null) : null;

    if (!site) {
        return null;
    }

    const towns = (plan.places ?? []).filter((place) => GUILD_KINDS.includes(place.kind));
    const town = nearestOf(towns, site.at);

    return town ? { site, town } : null;
}

// The one of `places` nearest `at` (the first, at the same distance), or null
const nearestOf = (places, at) => places.reduce((best, place) => (!best || hypot(place.at[0] - at[0], place.at[1] - at[1]) < hypot(best.at[0] - at[0], best.at[1] - at[1]) ? place : best), null);

/**
 * A people's border village (the plan's: `people`, a RACES id): the village of another people's
 * nearest any settlement of theirs; and the settlement with a guild nearest it but it, not theirs
 * either (GUILD_KINDS), where it's talked of. The same on every copy: { site (the village), town },
 * or null.
 */
export function borderOf(plan, people) {
    const places = plan?.places ?? [];
    const theirs = places.filter((place) => place.race === people);
    const near = (place) => Math.min(...theirs.map((one) => hypot(one.at[0] - place.at[0], one.at[1] - place.at[1])));
    const villages = places.filter((place) => place.kind === "village" && place.race && place.race !== people);
    const site = theirs.length ? villages.reduce((best, place) => (!best || near(place) < near(best) ? place : best), null) : null;
    const town = site ? nearestOf(places.filter((place) => GUILD_KINDS.includes(place.kind) && place.id !== site.id && place.race !== people), site.at) : null;

    return site && town ? { site, town } : null;
}

/**
 * Where a camp's pitched (a thread's card step's `camp`: the Orc King's war camp) about its place
 * (`at`, [x, y] metres: its foe stands there): its fire CAMP.fire metres to its north, `tents` in
 * a ring CAMP.ring round the fire, each facing it (battle.js facings), the first to the south-west.
 * { fire, tents: [{ at, facing }] }.
 */
export function campOf([x, y], tents) {
    const fire = [x, y - CAMP.fire];

    return {
        fire,
        tents: Array.from({ length: tents }, (_, k) => {
            const angle = Math.PI * 0.75 + (k / tents) * Math.PI * 2;
            const at = [fire[0] + cos(angle) * CAMP.ring, fire[1] + sin(angle) * CAMP.ring];

            return { at, facing: atan2(fire[0] - at[0], fire[1] - at[1]) };
        }),
    };
}

/** A thread's camp (campOf): how far its fire is from where its foe stands, and its tents from its fire (metres). */
export const CAMP = Object.freeze({ fire: 4, ring: 9 });

/**
 * Whether one of the folk (`folk`: { role, talk, look }; `hall`, the rest at their guild) is one
 * a thread's talk (`def`: a step's, or an opener's) is for: of its role (an adventurer's talk, at
 * a guild's table, as an adventurer's), and, it wanting one of a calling, of it, or none of it left
 * there.
 */
export function talksFor(def, folk, hall = []) {
    const adventurer = (one) => one.role === "adventurer" || one.talk === "adventurer";
    const role = def.role === "adventurer" ? adventurer(folk) : folk.role === def.role;

    return role && (!def.calling || folk.look === def.calling || !hall.some((one) => adventurer(one) && one.look === def.calling));
}

/**
 * The world's locks, by id: a way in kept shut, a thread's (`thread`), till the thread comes to it
 * (a `lock` step): `{ id, thread, on (the kinds of place, the plan's sites, one of which it's put
 * on, chosen from the world's seed: lockSite), hint (said as its door's chosen, of what might open
 * it) }`. One's shut from the world's making while its thread's a card's in play, else (a debug
 * thread's) once its thread's begun: none in a world nothing's been dealt in. None's in play yet
 * but the sample's.
 */
export const LOCKS = Object.freeze({
    sampleDoor: Object.freeze({ id: "sampleDoor", thread: "sampleTrail", on: Object.freeze(["ruins", "cave"]), hint: w`Its way in is sealed, a mark like the Sample's pressed into the seal. Whatever opens it, the Sample's kin will have it.` }),
});

/**
 * The place a lock's put on in a world (`plan`: its sites; `seed`, the world's): one of its kinds
 * (`on`), the same on every copy and every time it's asked; or null, the world having none.
 */
export function lockSite(plan, lock, seed = 1) {
    const sites = (plan?.sites ?? []).filter((site) => lock.on.includes(site.kind)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const random = createRandom([...`${lock.id}:lock`].reduce((hash, character) => (Math.imul(hash, 31) + character.charCodeAt(0)) | 0, seed) >>> 0);

    return sites.length ? sites[Math.floor(random.next() * sites.length)] : null;
}

/** The door of a site's building (insides.js addSite): its link's id. */
export const siteDoor = (site) => `site:${site.id}/door`;

/**
 * A thread step's words (`word`) filled in: {town}, the settlement's name; {way}, which way it is
 * from where the thread was last; {place}, the name of the place it leads to.
 */
export const threadWords = (text, { town = w`the nearest town`, way = w`near##which way`, place = w`the place` } = {}) => filled(text, { town, way, place });

/**
 * How much the world's changes (Legends `changes`, as they are now: `played`) put a shop's prices
 * up or down in a settlement (`town`, a plan place's id; `shop`, progress.js SHOPS): its prices
 * times this.
 */
export function priceTimes(changes, { town, shop, played }) {
    return changes.filter((change) => (change.kind === "price" || change.kind === "festival") && change.town === town && (!change.shop || change.shop === shop) && lasting(change, played)).reduce((times, change) => times * change.times, 1);
}

/** The wares the world's changes put on a shop's shelves in a settlement: [{ id, quality, count }]. */
export function threadWares(changes, { town, shop, played }) {
    return changes.filter((change) => change.kind === "stock" && change.town === town && change.shop === shop && lasting(change, played)).map(({ ware }) => ({ id: ware.id, quality: ware.quality ?? "common", count: ware.count ?? 1 }));
}

// Whether a change is still in the world, `played` ms in
const lasting = (change, played) => change.until === null || change.until === undefined || played < change.until;

/**
 * One of the folk's talk (`tree`: dialogue.js TREES) with a thread's word added (`thread`'s, at
 * its `step`: `ask`, their `reply`): asked from their first choices, its doing `{ thread }` sent on
 * (host.js #threadTalk), back to those choices after. Or, `step` null, its opener's rumour (OPENERS:
 * its `tale` told a piece at a time, each piece's question asked for the next, then taken up, its
 * doing `{ thread, step: null }` sent on, or left), its words filled in (`fill`: {way}).
 */
export function threadTalk(tree, { thread, step, back = false }, fill = (text) => text) {
    const def = back ? { kind: "talk" } : step === null ? THREADS[thread]?.opens : THREADS[thread]?.steps[step];

    if (!def || def.kind !== "talk" || !THREADS[thread]) {
        return tree;
    }

    const start = tree.start ?? "greet";
    const first = tree.nodes[start];
    const choices = typeof first.choices === "string" ? (tree.nodes[first.choices]?.choices ?? []) : (first.choices ?? []);
    const node = `thread:${thread}`;

    // (A thread they gave up, taken back up: asked of the one who'd take them back on it, keeperOf)
    if (back) {
        const words = THREADS[thread].opens?.back ?? TAKE_BACK;
        const titled = (text) => fill(filled(text, { title: THREADS[thread].title }));

        return {
            ...tree,
            nodes: {
                ...tree.nodes,
                [start]: { ...first, choices: [{ say: titled(words.ask), next: `${node}:back`, do: [{ thread, back: true }] }, ...choices] },
                [`${node}:back`]: { say: [titled(words.reply)], choices: [{ say: w`Thank you.`, next: start }, { say: w`Farewell.`, next: null }] },
            },
        };
    }

    if (step === null) {
        const pieces = def.tale.map(({ say, ask }, k) => {
            const last = k === def.tale.length - 1;
            const next = last ? [{ say: def.take, next: def.taken ? `${node}:taken` : start, do: [{ thread, step: null }] }, { say: def.leave, next: start }] : [{ say: ask, next: `${node}:${k + 1}` }, { say: w`Another time.`, next: start }];

            return [`${node}:${k}`, { say: [fill(say)], choices: next }];
        });

        // (Taken up, their parting words, if they've any, and the talk's over: talked to again, it's
        // not offered)
        const taken = def.taken ? [[`${node}:taken`, { say: [fill(def.taken)], choices: [{ say: w`Farewell.`, next: null }] }]] : [];

        return { ...tree, nodes: { ...tree.nodes, [start]: { ...first, choices: [{ say: def.ask, next: `${node}:0` }, ...choices] }, ...Object.fromEntries([...pieces, ...taken]) } };
    }

    return {
        ...tree,
        nodes: {
            ...tree.nodes,
            [start]: { ...first, choices: [{ say: def.ask, next: node, do: [{ thread, step }] }, ...choices] },
            [node]: { say: [fill(def.reply)], choices: [{ say: w`Thank you.`, next: start }, { say: w`Farewell.`, next: null }] },
        },
    };
}

/**
 * The tracks a card kept at a site leaves (STEPS `card`, its `where` "site": the Stone Golem's),
 * while its thread's at its step: from where the thread was last (the Lantern Company's remains)
 * to the card's place, wandering a little either side of the way (`wander` metres, every `every`),
 * the same on every copy. [{ id, creature (its shape's), spoor (what's said as they're come upon:
 * its step's words, {way} which way they lead; or null), points ([[x, y]]) }]. None of one kept
 * where the thread was last (`here`: Vharzul, who comes up out of the Sundered Ring's scar, not
 * walking there). `legends`: the world's (Legends, or as it's kept).
 */
export function threadTracks(legends) {
    return Object.entries(legends?.threads ?? {}).flatMap(([id, thread]) => {
        const def = !thread.done ? THREADS[id]?.steps[thread.step] : null;
        const card = def?.kind === "card" ? cardOf(def.card) : null;

        if (card?.where !== "site" || !thread.place || !card.shape?.creature || def.here) {
            return [];
        }

        const [[ax, ay], [bx, by]] = [thread.at, thread.place];
        const length = hypot(bx - ax, by - ay);
        const count = Math.max(2, Math.round(length / TRACKS_WANDER.every));
        const [nx, ny] = length > 0 ? [-(by - ay) / length, (bx - ax) / length] : [0, 0];
        const phase = [...id].reduce((sum, character) => sum + character.charCodeAt(0), 0) % 7;
        const points = Array.from({ length: count + 1 }, (_, k) => {
            const u = k / count;
            const off = sin(u * Math.PI) * TRACKS_WANDER.wander * sin(u * 5.3 + phase);

            return [ax + (bx - ax) * u + nx * off, ay + (by - ay) * u + ny * off];
        });

        return [{ id: `thread:${id}`, creature: card.shape.creature, spoor: def.spoor ?? null, points }];
    });
}

// How far a card's tracks wander either side of the way to its place, and how often they turn
// (threadTracks: metres)
const TRACKS_WANDER = Object.freeze({ wander: 9, every: 14 });

/** The hour it is when the world's been going `elapsed` ms: "dawn", "day", "dusk" or "night" (daytime.js DAY). */
export function hourOf(elapsed) {
    const time = timeOfDay(elapsed);

    return time >= DAY.dawn && time < DAY.day ? "dawn" : time >= DAY.day && time < DAY.dusk ? "day" : time >= DAY.dusk && time < DAY.night ? "dusk" : "night";
}

/**
 * Whether a card's gates hold (`gates`: `hours`, `biomes`, `peoples`, each those it may be met in;
 * none, it may be met anywhere, any time) where and when it'd be dealt (`at`: { hour ("dawn",
 * "day", "dusk" or "night"), biome, people }).
 */
export function gatesHold(card, at) {
    const { hours = null, biomes = null, peoples = null } = card.gates ?? {};

    return (!hours || hours.includes(at.hour)) && (!biomes || biomes.includes(at.biome)) && (!peoples || peoples.includes(at.people));
}

/**
 * A unique (UNIQUES) made for a player at `level` (gear.js levelOf: their might's): a legendary of
 * its base, with its own name, its own effect if it has one, and its id (`unique`): bound to them.
 * A graded one (`graded`: the Prior's) a grade of its own (`grade`, legendary.js rollGrade, the
 * finest the rarest), its bonuses and its effect as strong as that has them.
 */
export function makeUnique(id, level, random) {
    const def = UNIQUES[id];
    const grade = def.graded ? rollGrade(random) : null;
    const item = { ...rollGear(def.base, "legendary", random, { level, looked: false, ...(grade === null ? {} : { grade }) }), name: def.name, unique: def.id };

    if (def.effect) {
        item.effect = def.effect;
    }

    if (grade !== null) {
        item.grade = grade;
    }

    return item;
}

/**
 * A world's rare encounters: what's been met there and what's to come.
 * - `played`: how long the world's been played (ms): what every time here's counted by.
 * - `clocks`: each player's (by id), for each venue: { since (ms of it since their last), misses
 *   (chances of it gone by since), due (its chance come up, not dealt yet), had (one met) }.
 * - `decks`: for each venue, the cards still to come, the next first: those in play shuffled once,
 *   a card dealt put to the back.
 * - `active`: the one out, or null: { n, card, venue, at ([x, y]), map, to (who it was dealt to),
 *   dealt (when), stage ("put", "seen" or "taken"), seen (when first), near (when someone last
 *   was), told (who's seen it), took (who's taken part), ids (what of it's in the world) }.
 * - `done`: what's been met, newest last (RARE kept): { n, card, at, map, when, how ("done",
 *   "failed" or "passed"), by (who took part) }.
 * - `gone`: the unique cards done in this world, never to come again in it.
 * - `recurs`: when each recurring card done may come again (`played`).
 * - `spots`: where each was left unseen or passed over ([[x, y]]), not put there again.
 * - `passes`: how often each's gates have passed it over since it was last dealt.
 * - `owed`: by player id, the cards whose rewards they're owed, gone before they were given.
 * - `last`: when the last ended (`played`), or null; `next`: the next one's number.
 * - `threads`: the threads begun, by id (THREADS): { id, step (the step it's at; past the last,
 *   it's done), at (where it was last: [x, y]), town (the settlement of a talk or contract step,
 *   or a place step's nearest), place (a place step's: [x, y]; a card's kept at a site), home (the
 *   settlement its rumour was told in, an opener's), began (when), by (the names of those who've
 *   taken part), took (their ids), left (the players who've given it up: giveUp), fell (those
 *   fallen to its card where it's kept: fellTo), done }.
 * - `changes`: the world's changes (CHANGES), each { kind, thread, town, ..., from, until }.
 * - `opened`: the locks opened (LOCKS).
 * - `vaults`: the sealed rooms inside cards have brought, by their number (VAULT): { n, card,
 *   building (the dungeon's key), generation (its), level, floor (the map its door's on), door ({
 *   square, arrive, facing }), opens, open (its ward broken, or its key gone through), took (those
 *   who took part, theirs its rewards), woken (its keepers roused), keepers (their ids), cleared
 *   (they've fallen), given (its chest opened) }.
 *
 * `cards`, by id, those it deals from: those in play and debug mode's (or a test's own).
 */
export class Legends {
    constructor(was = null, { cards = { ...RARE_CARDS, ...DEBUG_CARDS } } = {}) {
        // (As it was kept, on a device or a server: anything that isn't as it should be let go)
        const json = was && typeof was === "object" ? was : {};

        this.cards = cards;
        this.played = Number.isFinite(json.played) ? json.played : 0;
        this.clocks = new Map(Object.entries(json.clocks ?? {}).map(([id, clock]) => [id, Object.fromEntries(VENUES.map((venue) => [venue, { since: 0, misses: 0, due: false, had: false, ...clock?.[venue] }]))]));
        this.decks = Object.fromEntries(VENUES.map((venue) => [venue, [...(json.decks?.[venue] ?? [])]]));
        this.active = json.active ? structuredClone(json.active) : null;
        this.done = [...(json.done ?? [])];
        this.gone = new Set(json.gone ?? []);
        this.recurs = { ...json.recurs };
        this.spots = structuredClone(json.spots ?? {});
        this.passes = { ...json.passes };
        this.owed = structuredClone(json.owed ?? {});
        this.last = json.last ?? null;
        this.next = json.next ?? 1;
        this.threads = structuredClone(json.threads ?? {});
        this.changes = structuredClone(json.changes ?? []);
        this.opened = new Set(json.opened ?? []);
        this.vaults = structuredClone(json.vaults ?? {});
        // (What each player's done that's marked them in this world, by player: { [id]: [mark,
        // ...] }: "order", the Order of the Bell crossed, its courts against them and their party)
        this.marks = structuredClone(json.marks ?? {});
        // (Which steps of which threads each player's been rewarded for, where a thread comes
        // round again, RARE `lapse`: { [thread]: { [player]: [step, ...] } }, kept as the thread
        // is begun again, so none's rewarded for a step twice)
        this.paid = structuredClone(json.paid ?? {});
    }

    /** Mark a player in this world (`what`: "order"...). Whether they weren't so already. */
    mark(id, what) {
        const theirs = (this.marks[id] ??= []);

        if (theirs.includes(what)) {
            return false;
        }

        theirs.push(what);

        return true;
    }

    /** Whether a player's been marked so in this world. */
    marked(id, what) {
        return Boolean(this.marks[id]?.includes(what));
    }

    toJSON() {
        return {
            played: this.played,
            clocks: Object.fromEntries(this.clocks),
            decks: this.decks,
            active: this.active,
            done: this.done,
            gone: [...this.gone],
            recurs: this.recurs,
            spots: this.spots,
            passes: this.passes,
            owed: this.owed,
            last: this.last,
            next: this.next,
            threads: this.threads,
            changes: this.changes,
            opened: [...this.opened],
            vaults: this.vaults,
            marks: this.marks,
            ...(Object.keys(this.paid).length ? { paid: this.paid } : {}),
        };
    }

    /** The world played on `ms`. */
    pass(ms) {
        this.played += ms;
    }

    /** A player's clocks (made, the first time), by venue. */
    clock(id) {
        if (!this.clocks.has(id)) {
            this.clocks.set(id, Object.fromEntries(VENUES.map((venue) => [venue, { since: 0, misses: 0, due: false, had: false }])));
        }

        return this.clocks.get(id);
    }

    /** A player's time counted towards their next in `venue` (ms). */
    count(id, venue, ms) {
        this.clock(id)[venue].since += ms;
    }

    /**
     * Whether a player's due a rare card in `venue` now, at one of its chances (one of the
     * director's cards, or a floor gone into): from RARE `least`, its chance rolled with `random`,
     * a `step` more for each that's gone by; certain once it's `most`; once come up, due till it's
     * dealt.
     */
    due(id, venue, random) {
        const clock = this.clock(id)[venue];
        const { least, most = Infinity } = RARE[venue][clock.had ? "after" : "first"];

        if (clock.due) {
            return true;
        }

        if (clock.since < least) {
            return false;
        }

        clock.misses += 1;
        clock.due = clock.since >= most || random.next() < Math.min(1, clock.misses * RARE[venue].step);

        return clock.due;
    }

    /** Whether one may be dealt now: none out, and the gap since the last ended gone by (one kept at a site, `site`, whenever none's out). */
    free({ site = false } = {}) {
        return !this.active && (site || this.last === null || this.played - this.last >= RARE.gap);
    }

    /**
     * Whether a thread's opener's rumour may be told now (THREADS `opens`): the thread not begun,
     * and the card it leads to (one that `requires` it), if it has a card step, among those dealt
     * from, none of debug mode's, and not done in this world.
     */
    opening(id) {
        const card = THREADS[id]?.steps.find((step) => step.kind === "card");

        return Boolean(THREADS[id]?.opens) && !this.threads[id] && (!card || Object.values(this.cards).some((one) => one.requires?.thread === id && !one.debug && !this.gone.has(one.id)));
    }

    /**
     * The card to deal in `venue` to those met it'd be dealt to (`met`: the cards their characters
     * have done, in any world) where and when it'd be (`at`: gatesHold), the first in the deck that
     * may be (a thread's follow-up first, only while the thread's at it): a unique card not done in
     * this world nor by any of them; a recurring one come round again; dealt ahead of a player (one
     * kept at a site comes as it's come to); its gates holding, or they've passed it over RARE
     * `pass` times; or none. The deck made (shuffled with `random`)
     * from the cards in play the first time, any new since put in at the back; none of debug mode's.
     */
    pick(venue, { met = new Set(), at, random, each = false }) {
        const cards = this.cards;
        const playing = Object.values(cards).filter((card) => card.venue === venue && !card.debug);
        const deck = this.decks[venue].filter((id) => cards[id]);
        const fresh = playing.map(({ id }) => id).filter((id) => !deck.includes(id));

        this.decks[venue] = [...deck, ...(fresh.length ? shuffled(random, null, fresh) : [])];

        // (A thread's follow-up first, while the thread's at it: any other card only when none's
        // wanting; one wanted by none, never)
        const wanted = this.decks[venue].filter((id) => cards[id].requires && this.wants(cards[id]));
        const rest = this.decks[venue].filter((id) => !cards[id].requires);

        for (const id of [...wanted, ...rest]) {
            const card = cards[id];
            // (`each`: a unique each character's to overcome, not the world's once: away only a
            // while after it's overcome, as a recurring one is, `away`)
            const may = card.where === "ahead" && !met.has(id) && (card.kind === "unique" ? !this.away(id, each) : this.played >= (this.recurs[id] ?? 0));

            if (!may) {
                continue;
            }

            if (gatesHold(card, at) || (this.passes[id] ?? 0) >= RARE.pass) {
                return id;
            }

            this.passes[id] = (this.passes[id] ?? 0) + 1;
        }

        return null;
    }

    /**
     * A card dealt (`card`: its id) in `venue`, put at `at` on `map` for player `to`, what of it's
     * in the world `ids`: out now, to the back of its deck, its gates' passes forgotten, and the
     * clock that dealt it no longer due. The one out.
     */
    deal(card, { venue, at, map, to, ids = [] }) {
        const deck = this.decks[venue];

        this.decks[venue] = [...deck.filter((id) => id !== card), ...(deck.includes(card) ? [card] : [])];
        delete this.passes[card];
        this.clock(to)[venue].due = false;
        this.active = { n: this.next++, card, venue, at: [...at], map, to, dealt: this.played, stage: "put", seen: null, near: this.played, told: [], took: [], ids: [...ids] };

        return this.active;
    }

    /**
     * Those who've seen the one out now (`ids`: players within RARE `seen` of it): told, their clocks
     * for its venue begun again; the first time, it's seen. Those newly told.
     */
    sees(ids) {
        const active = this.active;
        const fresh = ids.filter((id) => !active.told.includes(id));

        for (const id of fresh) {
            const clock = this.clock(id)[active.venue];

            active.told.push(id);
            Object.assign(clock, { since: 0, misses: 0, due: false, had: true });
        }

        if (fresh.length && active.stage === "put") {
            active.stage = "seen";
            active.seen = this.played;
        }

        return fresh;
    }

    /** Those taking part in the one out now (`ids`: players within RARE `reach` of it, or fighting it): it's taken up. Those newly taking part. */
    takes(ids) {
        const active = this.active;
        const fresh = ids.filter((id) => !active.took.includes(id));

        active.took.push(...fresh);

        if (ids.length) {
            active.stage = "taken";
            active.near = this.played;
        }

        return fresh;
    }

    /**
     * Whether the one out's to be left now (`near`: whether anyone's within RARE `far` of it; `over`:
     * whether its hour's past, a night one's at dawn): "passed" (seen by no one, everyone far; or
     * seen and not taken up, everyone far and RARE `wait` since it was seen, or its hour past),
     * "failed" (taken up, then everyone far, `wait` since anyone last was), or null.
     */
    left({ near, over = false }) {
        const active = this.active;

        if (near) {
            active.near = this.played;
        }

        if (active.stage === "put") {
            return near ? null : "passed";
        }

        if (active.stage === "seen") {
            return over || (!near && this.played - active.seen >= RARE.wait) ? "passed" : null;
        }

        return !near && this.played - active.near >= RARE.wait ? "failed" : null;
    }

    /**
     * The one out ended, `how` ("done", "failed" or "passed"), by those who took part (`by`, their
     * names as told); `random` for when a recurring one comes again. Done: a unique gone from this
     * world, a recurring one away a while (RARE `recur`). Failed or passed: where it was not put
     * again, and it comes again in its turn. Kept as met. What ended.
     */
    end(how, { by = [], random = null, each = false } = {}) {
        const active = this.active;
        const card = this.cards[active.card];
        const ended = { n: active.n, card: active.card, at: active.at, map: active.map, when: this.played, how, by: [...by] };

        if (how === "done" && card?.kind === "recurring") {
            const [least, most] = RARE.recur;

            this.recurs[active.card] = this.played + least + (random ? random.next() : 0.5) * (most - least);
        } else if (how === "done" && each) {
            // (Each character's to overcome: back in the world once RARE `returns` has gone by)
            this.recurs[active.card] = this.played + RARE.returns;
        } else if (how === "done") {
            this.gone.add(active.card);
        } else {
            (this.spots[active.card] ??= []).push([...active.at]);
        }

        this.done = [...this.done, ended].slice(-RARE.kept);
        this.active = null;
        this.last = this.played;

        return ended;
    }

    /**
     * Whether a unique card (its id) isn't the world's to put out now: done in this world, for
     * good; or, where a unique is each character's to overcome (`each`), done and not yet back
     * (RARE `returns`: whatever was done in the world before the rule was its, forgotten).
     */
    away(id, each = false) {
        return each ? this.played < (this.recurs[id] ?? 0) : this.gone.has(id);
    }

    /** A player owed the rewards of `card`, gone before it was given. */
    owe(id, card) {
        (this.owed[id] ??= []).push(card);
    }

    /** The cards whose rewards a player's owed, forgotten as they're given. */
    owedTo(id) {
        const owed = this.owed[id] ?? [];

        delete this.owed[id];

        return owed;
    }

    /** Whether a card's wanted now: one that follows a thread (`requires`), while the thread's at that step; any other, always. */
    wants(card) {
        const thread = card.requires ? this.threads[card.requires.thread] : null;

        return !card.requires || Boolean(thread && !thread.done && thread.step === card.requires.step);
    }

    /**
     * A thread begun (THREADS: `id`), at `at` (where its encounter was done, or its rumour told), by
     * those who took part in it (`ids`, and their names `by`), its `home` the settlement its rumour
     * was told in (a plan place's id, or null): at its first step. It, or null (no such thread, or
     * begun already: a world's thread begins once).
     */
    begin(id, { at, ids = [], by = [], home = null }) {
        if (!THREADS[id] || this.threads[id]) {
            return null;
        }

        this.threads[id] = { id, step: 0, at: [...at], town: null, place: null, home, began: this.played, by: [...new Set(by)], took: [...new Set(ids)], done: false };

        return this.threads[id];
    }

    // A thread by its id: one begun here, and nothing every object has by that name (an id
    // comes from a player's game: "__proto__" is no thread, and what's set on what it names
    // is set on everything)
    #threadOf(id) {
        return typeof id === "string" && Object.hasOwn(this.threads, id) ? this.threads[id] : undefined;
    }

    /**
     * A thread given up by a player (`who`: their id): not theirs to follow (its steps done by
     * others, its card not dealt them, its rewards not theirs) till they take it back up
     * (`takeBack`), where it stands then; it goes on for anyone else. Whether it was now (begun, not
     * done, not given up by them already).
     */
    giveUp(id, who) {
        const thread = this.#threadOf(id);

        if (!thread || thread.done || (thread.left ?? []).includes(who)) {
            return false;
        }

        thread.left = [...(thread.left ?? []), who];
        thread.fell = (thread.fell ?? []).filter((one) => one !== who);

        return true;
    }

    /** A thread a player gave up taken back up by them: theirs to follow again, at the step it's at. Whether it was now. */
    takeBack(id, who) {
        const thread = this.#threadOf(id);

        if (!thread || thread.done || !(thread.left ?? []).includes(who)) {
            return false;
        }

        thread.left = thread.left.filter((one) => one !== who);

        return true;
    }

    /** Whether a player's given a thread up (and not taken it back up). */
    gaveUp(id, who) {
        return Boolean(this.threads[id]?.left?.includes(who));
    }

    /**
     * A player fallen to the card a thread's at, kept at its site (STEPS `card`, its `where` "site":
     * the Stone Golem): where it's kept known to them from then (on their maps, in their journal)
     * while the thread's at that step. Whether it was now.
     */
    fellTo(id, who) {
        const thread = this.#threadOf(id);

        if (!thread || thread.done || !thread.place || (thread.fell ?? []).includes(who) || (thread.left ?? []).includes(who)) {
            return false;
        }

        thread.fell = [...(thread.fell ?? []), who];

        return true;
    }

    /** The step a thread's at (THREADS), or null (not begun, or done). */
    stepOf(id) {
        const thread = this.#threadOf(id);

        return thread && !thread.done ? (THREADS[id]?.steps[thread.step] ?? null) : null;
    }

    /**
     * A thread's step done, by those who took part in it (`ids`, their names `by`), where it was
     * done (`at`; else its place, or where it was last): on to the next, or done with the last.
     * What was done: { thread, step (its index), def (THREADS'), next (the next's def, or null) }.
     */
    advance(id, { ids = [], by = [], at = null } = {}) {
        const thread = this.#threadOf(id);
        const def = this.stepOf(id);

        if (!def) {
            return null;
        }

        const step = thread.step;

        thread.at = [...(at ?? thread.place ?? thread.at)];
        thread.by = [...new Set([...thread.by, ...by])];
        thread.took = [...new Set([...thread.took, ...ids])];
        thread.step += 1;
        thread.town = null;
        thread.place = null;
        thread.fell = [];
        thread.foes = null;
        thread.done = thread.step >= THREADS[id].steps.length;

        // (When it was done: what its coming round again is counted from, `lapsed`)
        if (thread.done) {
            thread.ended = this.played;
        }

        return { thread: id, step, def, next: this.stepOf(id) };
    }

    /**
     * A change to the world (CHANGES) made now: lasting its `lasts` ms, or for good; or, where a
     * thread comes round again (`each`), RARE `lapse` if it says no shorter, and never for good
     * (changeLasts). Those past let go. The change.
     */
    change(change, { each = false } = {}) {
        const rest = { ...change };
        const lasts = changeLasts(change, each);

        delete rest.lasts;
        const made = { ...rest, from: this.played, until: lasts === null ? null : this.played + lasts };

        this.changes = [...this.changes.filter((each) => lasting(each, this.played)), made];

        return made;
    }

    /**
     * Whether a player's to be rewarded for a thread's step (`step`: its index), where a thread
     * comes round again: yes the first time, and kept so; never again for that step, however
     * often the thread's begun.
     */
    pay(id, player, step) {
        const had = ((this.paid[id] ??= {})[player] ??= []);

        if (had.includes(step)) {
            return false;
        }

        had.push(step);

        return true;
    }

    /** The threads done RARE `lapse` ago or more: the world's to begin again (`reopen`). */
    lapsed() {
        return Object.values(this.threads).filter((thread) => thread.done && this.played - (thread.ended ?? thread.began ?? 0) >= RARE.lapse).map(({ id }) => id);
    }

    /**
     * A thread done let go of, to be begun again as it first was (by its rumour, or its card):
     * its record, and the locks it had opened shut again (LOCKS). Who's been rewarded for its
     * steps is kept (`paid`). Whether it was there.
     */
    reopen(id) {
        if (!this.#threadOf(id)?.done) {
            return false;
        }

        delete this.threads[id];

        for (const lock of [...this.opened]) {
            if (LOCKS[lock]?.thread === id) {
                this.opened.delete(lock);
            }
        }

        return true;
    }

    /**
     * Whether a lock (LOCKS) keeps its way in shut now: not opened, and its thread a card's in play
     * (`cards`: those dealt from) or begun.
     */
    shut(id) {
        const lock = LOCKS[id];

        return Boolean(lock) && !this.opened.has(id) && (Boolean(this.threads[lock.thread]) || Object.values(this.cards).some((card) => card.thread === lock.thread && !card.debug));
    }

    /** The world's changes still in it. */
    lasting() {
        return this.changes.filter((change) => lasting(change, this.played));
    }

    /** Whether `at` is where `card` was left unseen or passed over before (within RARE `seen`). */
    spent(card, [x, y]) {
        return (this.spots[card] ?? []).some(([sx, sy]) => hypot(sx - x, sy - y) < RARE.seen);
    }
}
