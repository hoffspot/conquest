// Rumours of places nearby (docs/GAME.md *Rumours of places*): what's said in a town of the places
// out round it still to be found, the town's crier telling them (dialogue.js crier). Each says
// which way it is from the town, always true, and what stands by it: a farm, with its farmer
// named, or a hamlet or a village; or how far it is on foot; with a hook to bring the player out
// to it, and something wild said of it ("Livestock keeps going missing south-east of town, out
// by old Kemp's farm at Keldale. Someone swears they saw a bug as big as a wagon!"). Never false
// as to where; only the tales are tall.
//
// Which places, and whether found: the plan's places worth finding (its dungeons, but the hells'
// (core/cultword.js tells of those); its ruins, caves, lairs, shrines and stones; the wild's
// watchtowers and camps), the nearest first, those the player hasn't found yet (Explored
// knows: been near, or seen from high ground; the maps' rule, so a rumour's place and its icon on
// the maps can never disagree).
// Heard, each is kept with the character (app/game.js: memory.heard), written in the journal
// ("Heard tell"), and drawn on the world map as a faint circle round about where it is
// (circleOf), till the place is found.
//
// Pure and exact (core/exact.js), the same on every machine: the plan's sites and camps only.

import { cos, hypot, sin, TAU } from "./exact.js";
import { namePeople } from "./names.js";
import { compass } from "./ways.js";
import { filled, w } from "./words.js";

/**
 * How rumours are told: of places within `reach` metres of the town; what stands within
 * `landmark` metres of one named as what it's by; within `walk` metres of the town, under an
 * hour's walk; a crier telling `first` the first time he's asked, then one at a time, and none
 * more while `open` of those he's told are still to be found; and the circles on the world map,
 * `radius` metres, each one's middle off the place's by a share of its radius (`off`: from and
 * to), at most `kept` of them (the newest), the hells' besides.
 */
export const RUMOURS = Object.freeze({ reach: 2000, landmark: 900, walk: 1200, first: 2, open: 3, radius: 200, off: Object.freeze([0.3, 0.7]), kept: 8 });

// What's said of each kind of place: a hook, ending with where it is ({where}: which way from the
// town, and what stands by it), then something wild of it. A dungeon's by its theme
// (dungeons/themes.js); a wild camp's by its faction (worldplan/races.js FACTIONS)
const LINES = Object.freeze({
    nest: {
        hooks: [w`Livestock keeps going missing {where}.`, w`There's holes opened up in the fields, wide as a cart, {where}.`, w`The dogs won't go near the fields {where}.`],
        tales: [w`Someone swears they saw a bug as big as a wagon!`, w`There's a clicking in the ground there at night, like a thousand knitting needles.`, w`A farmhand went down a hole there with a lantern. They found the lantern.`],
    },
    caves: {
        hooks: [w`There's a cave in the hills {where}.`, w`The hunters have stopped taking their dogs {where}.`, w`Something's been taking the deer {where}.`],
        tales: [w`There's a cave there that goes down further than anyone's followed it. You can hear something breathing in it.`, w`There's bones round the mouth of a cave there, and not all of them sheep's.`, w`Something big lives out there. A troll, the hunters reckon. Or worse.`],
    },
    hideout: {
        hooks: [w`Travellers keep getting robbed {where}.`, w`Carts go missing on the road, drivers and all, {where}.`],
        tales: [w`The outlaws vanish after, like the ground swallows them. There's a hideout, mark me.`, w`The reeve's men went looking and came back with nothing but bruises.`],
    },
    ancient: {
        hooks: [w`There's a barrow older than anyone remembers {where}.`, w`Diggers found a stone door in a hillside {where}.`],
        tales: [w`Lights move in it at night, and the dead don't stay down.`, w`Diggers opened it once, and shut it again quick. They won't say what they heard.`, w`Grave goods in it, they say. And whoever was buried with them.`],
    },
    ruins: {
        hooks: [w`There's old ruins {where}.`, w`A shepherd lost a ewe in the old ruins {where}.`, w`Folk give the old ruins a wide berth {where}.`],
        tales: [w`Bones walk there by moonlight, they say.`, w`Whoever goes in comes out white as milk, saying something called their name.`, w`There's treasure in them still, they say, if you can get past what guards it.`],
    },
    "ruined castle": {
        hooks: [w`There's a castle gone to ruin {where}.`, w`Nobody living keeps the old castle {where}.`],
        tales: [w`Its old lord never left, they say. Not even dying stopped him.`, w`You can see lights on its walls some nights, going round as if on watch.`],
    },
    cave: {
        hooks: [w`Outlaws have holed up in a cave {where}.`, w`Folk on the road keep getting robbed {where}.`, w`Rough-looking men come and go from the rocks {where}.`],
        tales: [w`They rob whoever comes by, and they're back in their cave before the reeve's out of bed.`, w`The robbers keep to a cave in the rocks, they say, and come out after dark.`],
    },
    "dragon's lair": {
        hooks: [w`Sheep are being taken whole {where}.`, w`There's a mountain that smokes {where}.`],
        tales: [w`The hillsides are scorched black. A drake, they say, big as a barn, sleeping on a pile of gold.`, w`A wing went over the town at dusk last spring. Blotted out the sun.`],
    },
    "dreadthorn's lair": {
        hooks: [w`Something with wings nests in the crags {where}.`, w`Cattle are being found with their backs broken {where}.`],
        tales: [w`Its cry curdles the milk in the pail, they say.`, w`A thorn-backed thing, the shepherds say, bigger than any eagle.`],
    },
    "werewolf's den": {
        hooks: [w`Every full moon, wolves howl {where}.`, w`Something's killing sheep {where}.`],
        tales: [w`There's a wolf there that walks on two legs, they say.`, w`The tracks there start out a wolf's, and end up a man's.`],
    },
    "rift tower": {
        hooks: [w`There's an old wizard's tower {where}, its top fallen in.`, w`There's a green light in the sky at night {where}, over the old tower.`, w`Nobody goes near Sar Mordal, the wizard's tower {where}.`],
        tales: [w`A wizard called Sinclair lived there. Tore a hole in the air, they say, and things came through it.`, w`Things came through his door and killed his wife. He went in after them, and he never came back.`, w`There's things round it the shape of the Behemoth, only small as a man. And hungry.`],
    },
    shrine: {
        hooks: [w`There's an old shrine {where}.`, w`Pilgrims come through on their way to a shrine {where}.`, w`There's a shrine to the old gods {where}.`],
        tales: [w`Pray there, and you'll walk away lighter, they say.`, w`My gran swore it healed her bad leg.`],
    },
    "standing stones": {
        hooks: [w`There's a ring of standing stones {where}.`, w`There's old stones stood in a ring {where}.`],
        tales: [w`They hum on still nights. My gran wouldn't go near them.`, w`Nobody knows who raised them. Not men, I'd wager.`],
    },
    watchtower: {
        hooks: [w`Outlaws hold the old watchtower {where}.`, w`The old watchtower's gone to outlaws {where}.`],
        tales: [w`They see you coming a mile off.`, w`They light a fire on top at night, to show they're there.`],
    },
    bandits: {
        hooks: [w`Bandits have made camp {where}.`, w`A carter was set upon, and his cart taken, {where}.`],
        tales: [w`They took a whole cart of wool last week, and the carter with it.`, w`Bold as you like, with a fire you can see from the road.`],
    },
    wolves: {
        hooks: [w`A wolf pack's denned up {where}.`, w`The shepherds are losing sheep every night {where}.`],
        tales: [w`Big as ponies, the leader is. Took three ewes in one night.`, w`You can hear them howling from the walls.`],
    },
    goblins: {
        hooks: [w`Goblins have camped {where}.`, w`Hen-houses are being raided {where}.`, w`Something's been at the grain stores {where}.`],
        tales: [w`They came for the chickens, and took the hen-house too.`, w`Little green devils, bold as you like, cackling all night.`],
    },
    spiders: {
        hooks: [w`There's giant spiders in the trees {where}.`, w`Folk have stopped going into the trees {where}.`],
        tales: [w`Webs strung between the trees as thick as rope.`, w`A woodcutter came back wrapped head to foot, and he's not said a word since.`],
    },
    undead: {
        hooks: [w`The dead walk {where}.`, w`Graves are turning up empty {where}.`, w`There's lights over the old graves at night {where}.`],
        tales: [w`My cousin saw the dead there, digging themselves out of their graves.`, w`They shamble about by night, and you can smell them on the wind.`],
    },
    trolls: {
        hooks: [w`There's trolls {where}.`, w`Something's been throwing boulders at carts {where}.`],
        tales: [w`There's footprints there you could bathe in.`, w`Something there ate a whole ox, horns and all, they say.`],
    },
    raiders: {
        hooks: [w`Raiders have camped {where}.`, w`Smoke's been rising every night {where}.`],
        tales: [w`They burn what they can't carry off.`, w`Riders with painted faces, come down from the wastes.`],
    },
    cultists: {
        hooks: [w`Robed folk have camped {where}.`, w`There's been chanting every night {where}.`],
        tales: [w`Fires burning odd colours, and the chanting never stops.`, w`Folk who go to look come back... changed.`],
    },
});

/** The kinds of place told of (LINES' keys: a dungeon's theme, a site's kind, a wild camp's faction). */
export const RUMOURED = Object.freeze(Object.keys(LINES));

// What's named as standing by a place: the settlements, of these kinds
const LANDMARKS = new Set(["farmstead", "hamlet", "village"]);

// (A whole number for an id: the same every time, FNV-1a)
function hashOf(text) {
    let hash = 2166136261;

    for (let k = 0; k < text.length; k++) {
        hash = Math.imul(hash ^ text.charCodeAt(k), 16777619) >>> 0;
    }

    return hash;
}

// (Each plan's places told of, worked out once)
const TOLD = new WeakMap();

/**
 * Every place in a world's plan a rumour can be of: [{ id, kind (RUMOURED's), at ([x, y] metres),
 * name (or null) }], its sites, then its wild camps.
 */
export function rumouredOf(plan) {
    if (!TOLD.has(plan)) {
        const sites = plan.sites
            .map((site) => ({ ...site, told: site.kind === "dungeon" ? site.theme : site.kind === "watchtower" && site.race ? null : site.kind }))
            .filter(({ told }) => told && LINES[told])
            .map(({ id, told, at, name }) => ({ id, kind: told, at, name: name ?? null }));
        const camps = (plan.camps ?? []).filter(({ faction }) => LINES[faction]).map(({ id, faction, at }) => ({ id, kind: faction, at, name: null }));
        const all = [...sites, ...camps];

        TOLD.set(plan, { all, by: new Map(all.map((one) => [one.id, one])) });
    }

    return TOLD.get(plan).all;
}

/** A place a rumour's of, by its id (rumouredOf's), or null. */
export function rumouredBy(plan, id) {
    rumouredOf(plan);

    return TOLD.get(plan).by.get(id) ?? null;
}

/**
 * The places round `at` ([x, y] metres: a town's) still to be found by the player (`explored`:
 * core/explored.js, its `knows`), within `reach` metres: rumouredOf's, each with how far it is
 * (`far`, metres), the nearest first (then by id).
 */
export function rumoursNear(plan, at, explored, { reach = RUMOURS.reach } = {}) {
    return rumouredOf(plan)
        .map((place) => ({ ...place, far: hypot(place.at[0] - at[0], place.at[1] - at[1]) }))
        .filter(({ id, far, at: [x, y] }) => far <= reach && !explored.knows(id, x, y))
        .sort((a, b) => a.far - b.far || (a.id < b.id ? -1 : 1));
}

/**
 * What stands by a place (`place`: rumouredOf's) to say it's by: the nearest farmstead, hamlet or
 * village within RUMOURS.landmark of it, and nearer it than the town it's said in is (`town`: {
 * id, at }): { name, kind, farmer (a farmstead's: his byname, "Kemp", named from its id as the
 * world's people are: names.js namePeople; otherwise null) }; or null with none.
 */
export function landmarkOf(plan, place, town) {
    const near = (one) => hypot(one.at[0] - place.at[0], one.at[1] - place.at[1]);
    const within = Math.min(RUMOURS.landmark, near(town));
    const by = plan.places
        .filter((one) => one.id !== town.id && LANDMARKS.has(one.kind) && near(one) < within)
        .sort((a, b) => near(a) - near(b) || (a.id < b.id ? -1 : 1))[0];

    if (!by) {
        return null;
    }

    const farmer = by.kind === "farmstead" ? namePeople([{ sex: "m" }], hashOf(by.id), by.race ?? "human")[0].name.split(" ").at(-1) : null;

    return { name: by.name, kind: by.kind, farmer };
}

/**
 * What's said of a place (`place`: rumouredOf's) in a town (`town`: { id, at }): which way it is
 * from the town, what stands by it (landmarkOf's) or else how far it is on foot, a hook, and
 * something wild of it, each picked by the place and the town (so the same said every time).
 * Shown it from somewhere else (a shrine, core/shrines.js), `from` says what: "the shrine".
 */
export function rumourWord(plan, place, town, { from = w`town##north of town` } = {}) {
    const lines = LINES[place.kind];
    const which = hashOf(`${place.id}:${town.id}`);
    const far = hypot(place.at[0] - town.at[0], place.at[1] - town.at[1]);
    const by = landmarkOf(plan, place, town);
    const way = compass(town.at, place.at);
    // (Where it is, whole: which way, and what stands by it or how far it is)
    const where = by ? (by.farmer ? w`${way} of ${from}, out by old ${by.farmer}'s farm at ${by.name}` : w`${way} of ${from}, out by ${by.name}`) : far <= RUMOURS.walk ? w`${way} of ${from}, not an hour's walk` : w`${way} of ${from}, an hour or two on foot`;

    return w`${filled(lines.hooks[which % lines.hooks.length], { where })} ${lines.tales[Math.floor(which / 7) % lines.tales.length]}##sentence, sentence`;
}

// What's said of each kind of place out beyond somewhere, without saying what it is (an
// adventurers' guild's clerk's warning: standing.js offerContract, its beasts out towards it)
const WARNINGS = Object.freeze({
    nest: w`There's holes in the ground out that way, wide as a cart, and something clicking down them at night.`,
    caves: w`There's a hole in the hills out that way that goes down further than anyone's followed it.`,
    hideout: w`Folk who take the road on out that way get robbed, and the robbers vanish like the ground swallowed them.`,
    ancient: w`There's old stonework in the hills out that way. Folk say it goes down further than it should.`,
    ruins: w`There's old walls out that way, and folk say the dead walk there.`,
    "ruined castle": w`There's an old castle out that way, and lights on its walls at night.`,
    cave: w`There's rough men out that way who come and go from the rocks.`,
    "dragon's lair": w`The hills out that way are scorched black, and the sheep there get taken whole.`,
    "dreadthorn's lair": w`Something with wings nests in the crags out that way.`,
    "werewolf's den": w`Out that way, the wolves howl at the full moon, and their tracks end up a man's.`,
    "rift tower": w`There's an old tower out that way with a green light over it at night, and things round it that aren't from here.`,
    shrine: w`There's an old altar out that way. Harmless, they say, but folk speak low there.`,
    "standing stones": w`There's old stones stood in a ring out that way, that hum on still nights.`,
    watchtower: w`There's an old tower out that way, and outlaws watching from it.`,
    bandits: w`There's a fire out that way at night, and armed men round it.`,
    wolves: w`There's a wolf pack denned up out that way.`,
    goblins: w`Something small and green's been raiding the hen-houses out that way.`,
    spiders: w`There's webs in the trees out that way as thick as rope.`,
    undead: w`The dead walk out that way. Don't be there after dark.`,
    trolls: w`There's footprints out that way you could bathe in.`,
    raiders: w`There's smoke out that way every night, and riders with painted faces.`,
    cultists: w`There's robed folk out that way, chanting all night.`,
});

/**
 * What's said of a place (`place`: rumouredOf's) out beyond somewhere, without saying what it
 * is: as an adventurers' guild's clerk warns of it (standing.js offerContract, its beasts
 * on a hunting ground short of it).
 */
export const warningOf = (place) => WARNINGS[place.kind];

/**
 * The circle a rumour of a place (`id`, at `at`: [x, y] metres) draws on the world map: round
 * about where it is, never on it, RUMOURS.radius across, its middle off the place's by a share of
 * that (RUMOURS.off), which way by the place's id: { at: [x, y], radius } (metres). The same for
 * everyone in a world, and inside it the place always is.
 */
export function circleOf(id, [x, y]) {
    const hash = hashOf(id);
    const [from, to] = RUMOURS.off;
    const off = RUMOURS.radius * (from + (((hash >>> 8) % 1000) / 1000) * (to - from));
    const angle = ((hash % 360) / 360) * TAU;

    return { at: [x + cos(angle) * off, y + sin(angle) * off], radius: RUMOURS.radius };
}
