// Where the peoples live, and what lies between them: each people's capital, cities, towns and
// villages (every one with a branch of the adventurers' guild), named in their own tongue; the
// roads joining them, and the trade roads between the capitals; the sites in the land between
// (ruins, caves, shrines, standing stones, watchtowers, castles, each people's own buildings);
// the camps of the enemies who raid from the wild places; and, settled last (so the rest of the
// world is as it was before them), hamlets off the roads, a track to each, and farmsteads out in
// the fields near the villages and towns.

import { dungeonName, themeFor, THEMES } from "../dungeons/themes.js";
import { createRandom } from "../random.js";
import { LAIR_KINDS } from "../places.js";
import { Queue } from "./queue.js";
import { MASTER_SHOPS } from "../setpieces/pieces.js";
import { BIOME, BIOMES, FACTIONS, RACES, SITES, WORKS } from "./races.js";
import { CELL, CELLS, cellIndex, WATER } from "./terrain.js";
import { metresOf } from "../terrain/curve.js";
import { landHeight, stillWaterAt } from "../terrain/height.js";
import { aroundOf, baseOf, placedOf, reachOf, steepestOf } from "../terrain/scenes.js";
import { runningIn, watersOf } from "../terrain/waters.js";
import { w } from "../words.js";
import { atan2, cos, hypot, pow, sin, TAU } from "../exact.js";

/**
 * The kinds of settlement: how many each people has, how far (cells) they keep from others (two
 * settlements keep the average of theirs), and how far (metres) they spread round their middle;
 * whether they have a branch of the adventurers' guild (and a smithy and a church: every place
 * but a hamlet, which has a tavern only, and a farmstead, which hasn't even that).
 */
export const SETTLEMENTS = Object.freeze({
    capital: { count: [1, 1], apart: 30, radius: 200, guild: true },
    city: { count: [2, 3], apart: 24, radius: 125, guild: true },
    town: { count: [4, 6], apart: 16, radius: 60, guild: true },
    village: { count: [6, 9], apart: 9, radius: 30, guild: true },
    hamlet: { count: [5, 8], apart: 6, radius: 18, guild: false },
    farmstead: { count: [6, 10], apart: 3, radius: 12, guild: false },
});

// Farmsteads stand within this many cells of a village or town, on land that can be farmed if
// there's any
const FARMS_NEAR = 12;
const FARMLAND = new Set(["farmland", "meadow", "savannah", "heath"]);

// How far (cells) capitals, cities and towns keep from water
const DRY = 2;

// How far (metres) from its middle each kind of place's houses, walls and yards reach, every
// people's (as setpieces/town.js lays them out, a few metres more), where none's let stand in water;
// how far apart its ground's looked at for water; and how near (metres) a river's, a lake's, the
// sea's or a stream's cell must be for the ground in a cell to be looked at
export const BUILT = Object.freeze({ capital: 140, city: 110, town: 76, village: 52, hamlet: 32, farmstead: 28 });
// How far (metres) from its middle each kind of place reaches at most, its streets out to its edge
// (no place moved out of water to where it would reach into another's)
export const REACH = Object.freeze({ capital: 190, city: 148, town: 96, village: 66, hamlet: 42, farmstead: 36 });
const WET_EVERY = 12;
const WET_NEAR = 2 * CELL;

// Where round each point looked at for water a lake or the sea is looked for too (metres)
const STILL_ROUND = Object.freeze([[0, 0], [-WET_EVERY / 2, 0], [WET_EVERY / 2, 0], [0, -WET_EVERY / 2], [0, WET_EVERY / 2]]);

// How far (cells) a place that would stand in water is moved at most; and how far, at most, to
// keep as far from the others as places are laid out
const MOVE_MOST = 24;
const MOVE_KEEPING = 8;

/** The plan's `road` layer: none, a track (to a village), a road. */
export const ROAD = Object.freeze({ none: 0, track: 1, road: 2 });

// The enemies' camps: how many, and how many of them near where a player of each people starts
// (near enough to be of the first tier: the first they meet); how far (metres) from any
// settlement, how far apart (cells), how far their patrols roam (metres) and how many go out
const CAMPS = 72;
const HOME_CAMPS = 3;
const CAMP_CLEAR = 320;
const CAMPS_APART = 14;
const ROAM = [180, 320];
const PATROLS = [1, 3];

// How far (cells) sites keep from settlements and each other
const SITE_CLEAR = 5;
const SITES_APART = 8;

// The old graveyard outside each people's start town (core/places.js: its dead the first a new
// adventurer meets): how far out from the town's middle (cells: within its guild's reach and the
// wild's first tier); and how near a road it would rather be (cells), and how far a road's looked
// for
const GRAVEYARD = Object.freeze({ out: [8, 17], road: 2, look: 8 });

/**
 * The dungeons' ways in out in the wilds (core/dungeons: docs/DUNGEONS.md): about `per` a square
 * kilometre of land, at least `apart` cells from each other, `clear` cells from the settlements
 * (beyond their reach), `sites` from the other sites, `camps` from the camps, and off the roads by
 * `road` cells; `tries` darts thrown at the land at most.
 */
export const DUNGEON_SITES = Object.freeze({ per: 1, apart: 26, clear: 6, sites: 8, camps: 5, road: 1, tries: 30000 });

/**
 * The ants' nests in each people's lands: at least `least` of them (of the dungeons there, the
 * likeliest for one by its land made nests; failing those, more ways in thrown at its lands, at
 * least `apart` cells from the others, `tries` darts at most).
 */
export const NESTS = Object.freeze({ least: 2, apart: 16, tries: 8000 });

/**
 * The Dreadthorns' lairs (core/creatures.js LAIRS: the mightiest of the wild, each in its own):
 * `count` of them, one or two a world, out in the wild (no people's lands) on volcanic ground or
 * high in the mountains (`biomes`, on a hillside, `hills` high at least: or, if a world has too
 * little of that, any high wild land, `rather`), `clear` cells from the settlements, `sites` from
 * the other sites, `camps` from the camps, and `apart` cells from each other and from the drake's
 * lair; `tries` darts thrown at the land at most, the first `strict` share of them only where it'd
 * rather be.
 */
export const DREADTHORN_LAIRS = Object.freeze({ count: [1, 2], biomes: ["volcanic", "mountain"], rather: ["snow", "badlands", "tundra", "heath"], hills: 0.5, clear: 8, sites: 8, camps: 4, apart: 40, tries: 12000, strict: 0.6 });

/**
 * The werewolves' dens (core/creatures.js LAIRS: each the Moonfang's, with its werewolves and dire
 * wolves): as the Dreadthorns' lairs are found (DREADTHORN_LAIRS), one or two a world, in the deep
 * woods (`biomes`, low hills will do; failing that, any wooded or wild high land, `rather`), where
 * the land rises across its cell (`steep`: metres a metre at least, so there's a hillside near
 * to cut it into: the woods are mostly gentle), clear of the settlements, the sites, the camps and
 * the other great lairs and dens.
 */
export const WEREWOLF_DENS = Object.freeze({ count: [1, 2], biomes: ["darkwood", "woods"], rather: ["elfwood", "tundra", "heath", "mountain"], hills: 0.2, steep: 0.2, clear: 7, sites: 7, camps: 4, apart: 30, tries: 12000, strict: 0.6 });

/**
 * The hells' ways in (core/dungeons/themes.js `hell`, never one of the wild's dungeons), each a
 * cult's camp round its portal: `count` of them, two or three a world, out in the wild (no
 * people's lands), on the land the cults keep to (`biomes`: the cultists' own, worldplan/races.js
 * FACTIONS; failing that, any wild land), as far from every people's start as the wild goes (at
 * least `far` metres from each: failing that, a little nearer, `nearer` of it at a time), `clear`
 * cells from the settlements, `sites` from the other sites (the dungeons' ways in among them),
 * `camps` from the camps and `apart` from each other and from the great lairs and dens; `tries`
 * darts at most each time, the first `strict` share of them only on the cults' land.
 */
export const HELLS = Object.freeze({ count: [2, 3], biomes: ["marsh", "jungle", "darkwood", "volcanic"], far: 3200, nearer: 0.85, clear: 10, sites: 8, camps: 5, apart: 60, tries: 12000, strict: 0.6 });

/**
 * The Tower of Sar Mordal (core/creatures.js LAIRS "rift tower": the wizard Sinclair's, abandoned,
 * its rift's own creatures keeping it), one a world, so named (`name`): out in the wild (no people's lands) on bare,
 * lonely land (`biomes`: failing that, any wild land), as far from every people's start as the wild
 * goes (at least `far` metres from each: failing that, a little nearer, `nearer` of it at a time),
 * `clear` cells from the settlements, `sites` from the other sites, `camps` from the camps and
 * `apart` from the great lairs and dens and the hells' ways in; `tries` darts at most each time,
 * the first `strict` share of them only on the land it'd rather be on.
 */
export const RIFT_TOWER = Object.freeze({ name: w`The Tower of Sar Mordal`, biomes: ["heath", "badlands", "tundra", "mountain"], far: 1800, nearer: 0.85, clear: 9, sites: 8, camps: 5, apart: 30, tries: 12000, strict: 0.6 });

/**
 * The ruins of Harrowstone quarry (core/rare.js THREADS harrowstone: where Magister Aldric Venn's
 * golem was made and went mad, the Stone Golem's): the first of the LANDMARKS.
 */
export const RUINED_QUARRY = Object.freeze({ id: "ruined-quarry-1", kind: "ruined quarry", name: w`Harrowstone`, numbers: Object.freeze([71, 43]), hills: Object.freeze([0.5, 0.78]), steep: 0.06, from: 2600, to: 4400, guild: 900, clear: 6, sites: 6, camps: 4, apart: 20, tries: 8000, strict: 0.7, wider: 1.25 });

/**
 * The Sundered Ring (core/rare.js THREADS exile: the broken stones where Vharzul the Greenflame,
 * the Pit's first lord, was cast up through a thin place, the Greenflame's): the second of the
 * LANDMARKS. Out on the wild lands the thin places are (the heaths, the dark woods, the badlands
 * and the marshes), on gentle ground, 2,800 to 4,600 m from the nearest people's start and within
 * 1,000 m of a village or bigger, where its rumour's told.
 */
export const SUNDERED_RING = Object.freeze({ id: "sundered-ring-1", kind: "sundered ring", name: "the Sundered Ring", numbers: Object.freeze([73, 47]), biomes: Object.freeze(["heath", "darkwood", "badlands", "marsh"]), steep: 0.07, from: 2800, to: 4600, guild: 1000, clear: 6, sites: 6, camps: 4, apart: 20, tries: 8000, strict: 0.7, wider: 1.25 });

/**
 * The places a world has one of, for a rare card's thread to send someone to (core/rare.js STEPS
 * `place`, its `site`: the kind, its nearest): each laid out after the Tower of Sar Mordal, in
 * order, from numbers of its own (`numbers`: the plan's seed times the first, plus the second), so
 * one added after another moves nothing laid out before it. Each is its `id`, of a `kind` (places.js
 * PLACE_KINDS: its layout setpieces/neutral.js LAYOUTS, what's at its heart its `scene`), so named
 * (`name`); kept, if it's given them:
 * - `hills`: the plan's height within [least, most] (Harrowstone: up in the hills, not down on the
 *   plain, nor up among the peaks' snows); `biomes`: in one of these lands (races.js BIOMES ids);
 * - `steep`: on ground no steeper than this (the plan's height between a cell and its neighbours);
 * - `from`, `to`: between so many metres from the nearest people's start;
 * - `guild`: within so many metres of a settlement with a guild (a village or bigger: where a
 *   rumour of it's told, core/rare.js THREADS `opens`);
 * and always on dry land off the beach, `clear` cells from the settlements, `sites` from the other
 * sites, `camps` from the camps and `apart` from the great lairs, the dens, the hells' ways in, the
 * Tower of Sar Mordal and the landmarks before it. `tries` darts at most each time, the first
 * `strict` share of them only where its `hills` and `biomes` have it; failing, each time its
 * distances a `wider` share looser. None, if nowhere will do. Its people the land's, if anyone's.
 */
export const LANDMARKS = Object.freeze([RUINED_QUARRY, SUNDERED_RING]);

/**
 * Bellhaven, the Order of the Bell's mother house, abandoned (core/scenery.js: a fixed scene of its
 * own, DmitriyDryzhak's White Castle, gone into from its road's end): one a world, set into the
 * land (terrain/scenes.js), its castle on its crag seen far off. Laid out after the LANDMARKS, from
 * numbers of its own (`numbers`), much as one of them is (`hills`, `biomes`, `from`, `to`, `guild`;
 * `strict`: how many rounds look only on the land it'd rather be on, up in the hills, and in the
 * first on one of its `biomes` too; `wider`: how much looser each round after those its distances
 * are; `land`: how its land's flatness is looked at, bellhavenOf), but on the flattest land there's
 * room on: no road or water within
 * `room` cells of its middle (the land round it's reshaped that far), no site or camp within
 * `stand` cells, `clear` cells beyond every settlement's edge; and a road within `road` metres, for
 * its own to come up from. It's turned (`back`) so its plain back walls are to the hills or the
 * woods: of `turns` ways round, the one where the land rises most behind it, and is most wooded
 * there (`out` metres behind its middle, `spread` radians either side: a rise of `rise` metres
 * weighs as much as all of it in `woods`, and its front toward its nearest road as `road` of
 * that), and where the hill its crags are eased down to the land over is gentlest at its
 * steepest (terrain/scenes.js SCENES `hill`, steepestOf: as steep as `steep`, rise over run,
 * weighs as much as all its woods against it); its road comes up to its front from there.
 */
export const BELLHAVEN = Object.freeze({
    id: "bellhaven-1",
    kind: "bellhaven",
    name: w`Bellhaven`,
    scenery: "bellhaven",
    numbers: Object.freeze([79, 53]),
    hills: Object.freeze([0.45, 0.8]),
    biomes: Object.freeze(["woods", "meadow", "heath", "farmland", "tundra", "savannah", "darkwood", "elfwood"]),
    from: 1800,
    to: 6000,
    guild: 2600,
    room: 11,
    stand: 8,
    clear: 10,
    road: 900,
    strict: 2,
    wider: 1.2,
    land: Object.freeze({ flattest: 160, round: Object.freeze([0, 90, 180, 270]), points: 12, most: 60 }),
    back: Object.freeze({ turns: 24, out: Object.freeze([350, 600, 900]), spread: 0.3, rise: 80, woods: Object.freeze(["woods", "darkwood", "elfwood", "jungle"]), road: 0.2, steep: 1 }),
});

// The kinds of settlement with an adventurers' guild (setpieces/town.js: a village or bigger)
const GUILDED = Object.freeze(["village", "town", "city", "capital"]);

// The kinds of place a beast keeps (a great lair, a den), each far from the others
const BEAST_LAIRS = Object.freeze([...LAIR_KINDS, "werewolf's den"]);

/**
 * Each people's works (races.js WORKS: docs/WAR.md *The works*), set out after everything else
 * from numbers of their own: in their lands, but not on their very edge (`inland`: how far into
 * them, as their lands were claimed: terrain.js claim's cost), on ground no steeper than `steep`
 * (the plan's height between a cell and its neighbours) and dry; as far from the settlements and
 * the other sites as the sites keep, `camps` cells from the wild camps, and two of a people's of
 * one kind `apart` cells from each other. Each would rather be within `road` cells of a road (for
 * its convoys: `off` as likely further off), and in the land it likes (`unliked` as likely in
 * any other), up in the hills for a mine or a quarry (`hills`: how high).
 */
const WORKINGS = Object.freeze({ inland: 48, steep: 0.05, camps: 4, apart: 24, road: 6, off: 0.3, unliked: 0.04, hills: 0.5 });

// Tiers of enemy camp: the first as far as TIER_FROM + TIER_EVERY metres from where the player
// starts, then one more for each TIER_EVERY metres further, up to TIERS; and the camps pitched
// round each start (HOME_CAMPS) within the first tier's reach
const TIER_FROM = 1200;
const TIER_EVERY = 850;
const TIERS = 8;
const NEAR_HOME = TIER_FROM + TIER_EVERY - 50;

// The land a road goes over: how much more a step costs (on top of 1) by what it's over, and
// less along a road already there
const ROAD_COST = { marsh: 1.5, jungle: 1.2, woods: 0.3, elfwood: 0.3, darkwood: 0.5, mountain: 5, snow: 8, volcanic: 3, beach: 0.5 };
const BRIDGE = 5;
const REUSE = 0.35;

const NEIGHBOURS = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, -1, Math.SQRT2],
];

const centre = (x, y) => [(x + 0.5) * CELL, (y + 0.5) * CELL];
const apart = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);

// A name in a people's tongue, not yet used, and easy to say (no part said twice running, like
// "Ingingwick", nor three vowels together)
function nameIn(race, random, used) {
    const { starts, middles, ends } = race.names;

    for (let tries = 0; ; tries++) {
        const name = random.pick(starts) + random.pick(middles) + random.pick(ends);
        const neat = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
        const awkward = /(..+)\1/.test(neat.toLowerCase()) || /[aeiouy]{3}/.test(neat.toLowerCase()) || /([aiu])\1/.test(neat.toLowerCase());

        if ((!used.has(neat) && !awkward) || tries > 80) {
            used.add(neat);

            return neat;
        }
    }
}

// The lands no one builds on
const UNBUILDABLE = [BIOME.beach, BIOME.mountain, BIOME.snow, BIOME.volcanic, BIOME.marsh];

// How good a cell is to build on: flat, dry, not too high, better by water
function buildable(land, x, y) {
    const k = cellIndex(x, y);
    const { height, water, biome } = land;

    if (k < 0 || water[k] || height[k] >= 0.62 || UNBUILDABLE.includes(biome[k])) {
        return 0;
    }

    let steep = 0;
    let wet = false;

    for (const [dx, dy] of NEIGHBOURS) {
        const n = cellIndex(x + dx, y + dy);

        if (n < 0 || water[n] === WATER.sea || water[n] === WATER.lake) {
            return 0;
        }

        steep = Math.max(steep, Math.abs(height[n] - height[k]));
    }

    for (let dy = -3; dy <= 3 && !wet; dy++) {
        for (let dx = -3; dx <= 3 && !wet; dx++) {
            const n = cellIndex(x + dx, y + dy);

            wet = n >= 0 && (water[n] === WATER.river || water[n] === WATER.lake);
        }
    }

    return Math.max(0, 1 - steep * 25) + (wet ? 0.4 : 0);
}

// Whether a cell has no water (river, lake or sea) within `clear` cells: a town's, a city's and a
// capital's streets are laid out square to the land round them, clear of rivers
function dry(land, x, y, clear) {
    for (let dy = -clear; dy <= clear; dy++) {
        for (let dx = -clear; dx <= clear; dx++) {
            if (land.water[cellIndex(x + dx, y + dy)]) {
                return false;
            }
        }
    }

    return true;
}

// Each people's settlements: the capital near their heartland, then cities, towns and villages
// through their lands, each far enough from the others
function settle(land, random, used) {
    const places = [];

    RACES.forEach((race, r) => {
        const cells = [];

        for (let k = 0; k < CELLS * CELLS; k++) {
            if (land.territory[k] === r + 1 && land.cost[k] < 46) {
                const [x, y] = [k % CELLS, Math.floor(k / CELLS)];
                const score = buildable(land, x, y);

                if (score > 0.3) {
                    cells.push({ x, y, score, dry: dry(land, x, y, DRY) });
                }
            }
        }

        const [hx, hy] = land.heartlands[r];
        const mine = [];
        const add = (kind, { x, y }) => {
            const place = {
                id: `${race.id}-${kind}-${mine.filter((p) => p.kind === kind).length + 1}`,
                kind,
                race: race.id,
                name: nameIn(race, random, used),
                cell: [x, y],
                at: centre(x, y),
                radius: SETTLEMENTS[kind].radius,
                guild: SETTLEMENTS[kind].guild,
                seed: random.seed(),
            };

            mine.push(place);
            places.push(place);
        };

        // The capital: the best land near the heartland's middle (clear of water, if there's any)
        const close = cells.filter(({ x, y }) => hypot(x - hx, y - hy) < 12);
        const near = close.some((cell) => cell.dry) ? close.filter((cell) => cell.dry) : close;

        add("capital", near.reduce((best, cell) => (cell.score > best.score ? cell : best), near[0] ?? { x: hx, y: hy, score: 0 }));

        // Then the others, the bigger first, on the better land (in a random order, the better more
        // often first)
        for (const kind of ["city", "town", "village"]) {
            const want = random.int(...SETTLEMENTS[kind].count);
            const order = cells.filter((cell) => kind === "village" || cell.dry).map((cell) => ({ cell, key: pow(random.next(), 1 / (0.2 + cell.score)) })).sort((a, b) => b.key - a.key);

            for (const { cell } of order) {
                if (mine.filter((p) => p.kind === kind).length >= want) {
                    break;
                }

                const clear = mine.every((place) => apart(place.cell, [cell.x, cell.y]) >= (SETTLEMENTS[kind].apart + SETTLEMENTS[place.kind].apart) / 2);

                if (clear) {
                    add(kind, cell);
                }
            }
        }
    });

    return places;
}

// A way-finder over the land (`route(road, from, to)`): the cheapest way from one cell to another
// (A*), along roads already there where it can; null if there's none. One for all a world's roads,
// working in the same lists (each cell's cost so far, and where from), each way putting back only
// the cells it touched (a few thousand of 65,536) rather than every road making its own
function router(land) {
    const { height, water, biome } = land;
    const count = CELLS * CELLS;
    const cost = new Float64Array(count).fill(Infinity);
    const came = new Int32Array(count).fill(-1);
    const touched = [];
    const over = BIOMES.map(({ id }) => ROAD_COST[id] ?? 0);

    const search = (road, from, to) => {
        const queue = new Queue();
        const start = cellIndex(...from);
        const goal = cellIndex(...to);
        const guess = (k) => hypot((k % CELLS) - to[0], Math.floor(k / CELLS) - to[1]) * REUSE;

        cost[start] = 0;
        touched.push(start);
        queue.push(start, guess(start));

        while (queue.size) {
            const { item: k, key } = queue.pop();

            if (k === goal) {
                const path = [];

                for (let at = goal; at >= 0; at = came[at]) {
                    path.push([at % CELLS, Math.floor(at / CELLS)]);
                }

                return path.reverse();
            }

            if (key - guess(k) > cost[k] + 1e-9) {
                continue;
            }

            const [x, y] = [k % CELLS, Math.floor(k / CELLS)];

            for (const [dx, dy, step] of NEIGHBOURS) {
                const n = cellIndex(x + dx, y + dy);

                if (n < 0 || water[n] === WATER.sea || water[n] === WATER.lake) {
                    continue;
                }

                const next = cost[k] + step * (road[n] ? REUSE : 1 + over[biome[n]] + 10 * Math.abs(height[n] - height[k]) + (water[n] === WATER.river ? BRIDGE : 0));

                if (next < cost[n]) {
                    if (cost[n] === Infinity) {
                        touched.push(n);
                    }

                    cost[n] = next;
                    came[n] = k;
                    queue.push(n, next + guess(n));
                }
            }
        }

        return null;
    };

    return (road, from, to) => {
        try {
            return search(road, from, to);
        } finally {
            for (const k of touched) {
                cost[k] = Infinity;
                came[k] = -1;
            }

            touched.length = 0;
        }
    };
}

// The shortest joins making one network of `nodes` (Prim's), and then a few more, where going
// round by the network is much further than straight there
function network(nodes, extra) {
    const joined = [0];
    const edges = [];

    while (joined.length < nodes.length) {
        let best = null;

        for (const a of joined) {
            for (let b = 0; b < nodes.length; b++) {
                if (!joined.includes(b)) {
                    const d = apart(nodes[a].cell, nodes[b].cell);

                    if (!best || d < best.d) {
                        best = { a, b, d };
                    }
                }
            }
        }

        joined.push(best.b);
        edges.push([best.a, best.b]);
    }

    // How far round by the network
    const round = (from, to) => {
        const far = nodes.map(() => Infinity);
        const queue = new Queue();

        far[from] = 0;
        queue.push(from, 0);

        while (queue.size) {
            const { item, key } = queue.pop();

            for (const [a, b] of edges) {
                const other = a === item ? b : b === item ? a : -1;
                const d = other >= 0 ? key + apart(nodes[item].cell, nodes[other].cell) : Infinity;

                if (d < far[other]) {
                    far[other] = d;
                    queue.push(other, d);
                }
            }
        }

        return far[to];
    };
    const pairs = [];

    for (let a = 0; a < nodes.length; a++) {
        for (let b = a + 1; b < nodes.length; b++) {
            pairs.push({ a, b, d: apart(nodes[a].cell, nodes[b].cell) });
        }
    }

    pairs.sort((p, q) => p.d - q.d);

    for (const { a, b, d } of pairs) {
        if (extra <= 0) {
            break;
        }

        if (!edges.some(([p, q]) => (p === a && q === b) || (p === b && q === a)) && round(a, b) > d * 1.7) {
            edges.push([a, b]);
            extra--;
        }
    }

    return edges;
}

// The roads: each people's settlements joined up (tracks to the villages), and the capitals by
// trade roads; each laid over the land the easiest way, sharing the way where roads meet
function lay(land, places, route) {
    const road = new Uint8Array(CELLS * CELLS);
    const roads = [];
    const joins = [];

    for (const race of RACES) {
        const mine = places.filter((place) => place.race === race.id);

        for (const [a, b] of network(mine, 2)) {
            joins.push({ from: mine[a], to: mine[b], kind: mine[a].kind === "village" || mine[b].kind === "village" ? "track" : "road" });
        }
    }

    const capitals = places.filter(({ kind }) => kind === "capital");

    for (const [a, b] of network(capitals, 1)) {
        joins.push({ from: capitals[a], to: capitals[b], kind: "trade" });
    }

    // The trade roads first, then the roads, then the tracks (so the lesser join the greater)
    const rank = { trade: 0, road: 1, track: 2 };

    joins.sort((p, q) => rank[p.kind] - rank[q.kind] || apart(p.from.cell, p.to.cell) - apart(q.from.cell, q.to.cell));

    for (const { from, to, kind } of joins) {
        const cells = route(road, from.cell, to.cell);

        if (!cells) {
            continue;
        }

        for (const [x, y] of cells) {
            const k = cellIndex(x, y);

            road[k] = Math.max(road[k], kind === "track" ? ROAD.track : ROAD.road);
        }

        roads.push({ from: from.id, to: to.id, kind, cells, bridges: cells.filter(([x, y]) => land.water[cellIndex(x, y)] === WATER.river) });
    }

    return { road, roads };
}

// Whether a cell is at least `clear` cells beyond every settlement's edge
function clearOf(places, [x, y], clear) {
    return places.every((place) => apart(place.cell, [x, y]) >= place.radius / CELL + clear);
}

// The sites between the settlements, and each people's own buildings and castle in their lands
function scatter(land, road, places, random, used) {
    const sites = [];
    const { biome, water, height, territory } = land;
    const nearRoad = ([x, y], within) => {
        for (let dy = -within; dy <= within; dy++) {
            for (let dx = -within; dx <= within; dx++) {
                if (road[cellIndex(x + dx, y + dy)]) {
                    return true;
                }
            }
        }

        return false;
    };
    const put = ({ kind, count, biomes, wild, hills, near, race }) => {
        for (let placed = 0, tries = 0; placed < count && tries < 6000; tries++) {
            const cell = [random.int(4, CELLS - 5), random.int(4, CELLS - 5)];
            const k = cellIndex(...cell);
            const owner = territory[k] ? RACES[territory[k] - 1] : null;

            if (water[k] || biome[k] === BIOME.beach) {
                continue;
            }

            if ((biomes && !biomes.includes(BIOMES[biome[k]].id)) || (wild && owner) || (race && owner?.id !== race.id) || (hills && height[k] < 0.5 && tries < 4000)) {
                continue;
            }

            if (!clearOf(places, cell, SITE_CLEAR) || sites.some((site) => apart(site.cell, cell) < SITES_APART) || (near === "roads" && !nearRoad(cell, 2))) {
                continue;
            }

            const named = ["ruins", "ruined castle", "castle", ...LAIR_KINDS].includes(kind) || race;
            const tongue = owner ?? RACES[random.int(0, RACES.length - 1)];

            sites.push({
                id: `${kind.replace(/[^a-z]+/g, "-")}-${sites.length + 1}`,
                kind,
                race: owner?.id ?? null,
                name: named ? nameIn(tongue, random, used) : null,
                cell,
                at: centre(...cell),
                seed: random.seed(),
            });
            placed++;
        }
    };

    for (const race of RACES) {
        put({ kind: "castle", count: 1, near: "roads", race });

        for (const kind of race.structures) {
            put({ kind, count: 1, race });
        }
    }

    for (const site of SITES) {
        put(site);
    }

    return sites;
}

// The enemies' camps, out in the wild (a few near each people's lands, the rest anywhere), each
// of a faction that likes the land there, and near what it likes to be near
function encamp(land, road, places, sites, random) {
    const camps = [];
    const { biome, water, territory, cost } = land;
    const near = (cell, kinds, within) => sites.some((site) => kinds.includes(site.kind) && apart(site.cell, cell) <= within);
    const byRoad = ([x, y]) => {
        for (let dy = -6; dy <= 6; dy++) {
            for (let dx = -6; dx <= 6; dx++) {
                if (road[cellIndex(x + dx, y + dy)]) {
                    return true;
                }
            }
        }

        return false;
    };

    // A camp at a cell, if it can be there (in a people's lands only if `inside`)
    const pitch = (cell, inside) => {
        const k = cellIndex(...cell);

        if (k < 0 || water[k] || biome[k] === BIOME.beach || road[k] || (!inside && territory[k] && cost[k] < 38)) {
            return false;
        }

        if (!clearOf(places, cell, CAMP_CLEAR / CELL) || camps.some((camp) => apart(camp.cell, cell) < CAMPS_APART) || sites.some((site) => apart(site.cell, cell) < 3)) {
            return false;
        }

        const here = BIOMES[biome[k]].id;
        const fits = FACTIONS.map((faction) => {
            let weight = faction.biomes.includes(here) ? 1 : 0.05;

            if (faction.near === "roads" && byRoad(cell)) {
                weight += 1.5;
            } else if (faction.near === "caves" && near(cell, ["cave"], 12)) {
                weight += 1.5;
            } else if (faction.near === "ruins" && near(cell, ["ruins", "ruined castle"], 12)) {
                weight += 1.5;
            }

            return { faction, weight };
        });
        const { faction } = random.pickWeighted(fits, ({ weight }) => weight);

        camps.push({
            id: `camp-${camps.length + 1}`,
            faction: faction.id,
            cell,
            at: centre(...cell),
            roam: Math.round(random.range(...ROAM)),
            patrols: random.int(...PATROLS),
            seed: random.seed(),
        });

        return true;
    };

    // First a few round where a player of each people starts (in their lands or out of them), for
    // the first they meet
    for (const { id } of RACES) {
        const [sx, sy] = startTown(places, id).at;

        for (let placed = 0, tries = 0; placed < HOME_CAMPS && tries < 1500; tries++) {
            const angle = random.next() * Math.PI * 2;
            const out = random.range(900, NEAR_HOME);
            const cell = [Math.floor((sx + cos(angle) * out) / CELL), Math.floor((sy + sin(angle) * out) / CELL)];

            placed += pitch(cell, true) ? 1 : 0;
        }
    }

    // Then the rest, out in the wild
    for (let tries = 0; camps.length < CAMPS && tries < 20000; tries++) {
        pitch([random.int(4, CELLS - 5), random.int(4, CELLS - 5)], false);
    }

    return camps;
}

/**
 * Settle the land (terrain.js shapeLand's): { places (settlements), road (Uint8Array: ROAD),
 * roads ([{ from, to (place ids), kind: "trade" | "road" | "track", cells, bridges }]), sites,
 * camps }.
 */
export function settleLand(land, seed) {
    const random = createRandom(seed * 13 + 7);
    const used = new Set();
    const route = router(land);
    const places = settle(land, random, used);
    const { road, roads } = lay(land, places, route);
    const sites = scatter(land, road, places, random, used);
    const camps = encamp(land, road, places, sites, random);

    hamlets(land, road, roads, places, sites, camps, createRandom(seed * 29 + 3), used, route);

    // (Each people's start chosen as they're laid out, before any's moved: startTown)
    for (const { id } of RACES) {
        startTown(places, id).start = true;
    }

    // (Any place that would stand in water moved out of it, last of all, so everything else is
    // laid out where it would be anyway; and its roads laid again to where it's gone)
    const view = { water: land.water, flow: land.flow, height: land.height, level: land.level, biome: land.biome, volcano: land.volcano, seed };

    keepOutOfWater(land, { places, sites, camps, road, roads }, route, wetness(view));

    // (The graveyards outside the start towns last, where everything else has gone, from numbers
    // of their own: nothing else laid out moves for them)
    sites.push(...graveyards(land, road, places, sites, camps, createRandom(seed * 37 + 11)));

    // (And the dungeons' ways in, after them, from numbers of their own too: nothing else moves for
    // them, and their ids are their own count's)
    sites.push(...dungeons(land, road, places, sites, camps, createRandom(seed * 43 + 19)));

    // (Each people's works after them, the same way: docs/WAR.md *The works*)
    sites.push(...workings(land, road, places, sites, camps, createRandom(seed * 41 + 13), used));

    // (And the Dreadthorns' lairs after them, from numbers of their own too: nothing else laid out
    // moves for them, and their ids come after every other site's)
    sites.push(...beastLairs(land, places, sites, camps, createRandom(seed * 53 + 29), used));

    // (And the werewolves' dens after them, the same way, from numbers of their own: nothing laid
    // out before moves for them)
    sites.push(...beastLairs(land, places, sites, camps, createRandom(seed * 59 + 31), used, { kind: "werewolf's den", numbers: WEREWOLF_DENS, id: "werewolf-s-den" }));

    // (And the hells' ways in after them, the same way, from numbers of their own: nothing laid
    // out before moves for them)
    sites.push(...hells(land, places, sites, camps, createRandom(seed * 61 + 37)));

    // (And the Tower of Sar Mordal after them, the same way, from numbers of its own: nothing laid
    // out before moves for it)
    sites.push(...riftTower(land, places, sites, camps, createRandom(seed * 67 + 41)));

    // (And the landmarks after it, the same way, each from numbers of its own: nothing laid out
    // before moves for them)
    for (const landmark of LANDMARKS) {
        sites.push(...landmarkOf(landmark, land, places, sites, camps, createRandom(seed * landmark.numbers[0] + landmark.numbers[1])));
    }

    // (And Bellhaven after them, the same way, from numbers of its own: nothing laid out before
    // moves for it)
    sites.push(...bellhavenOf(land, view, road, places, sites, camps, createRandom(seed * BELLHAVEN.numbers[0] + BELLHAVEN.numbers[1])));

    // (And each people's master shops, last, from numbers of their own: nothing moves for them)
    masterShops(places, createRandom(seed * 47 + 23));

    // (And the land's waters, as far as they've been worked out, for the plan to take on: the same
    // land)
    return { places, road, roads, sites, camps, waters: watersOf(view) };
}

// Where each people keeps its master shops (setpieces/pieces.js MASTER_SHOPS: docs/WAR.md *Shops*):
// each in a village, town or city of theirs (not their capital), chosen at random, no two in the
// same (the place's `master`: which it is)
function masterShops(places, random) {
    for (const { id } of RACES) {
        const fit = places.filter(({ race, kind }) => race === id && ["village", "town", "city"].includes(kind));

        random.shuffle(fit).slice(0, MASTER_SHOPS.length).forEach((place, k) => {
            place.master = MASTER_SHOPS[k];
        });
    }
}

// How much of a place of a kind at a point (metres) would stand in water: how many of its points
// looked at (every WET_EVERY metres, as far as BUILT) are over a river or stream, a lake or the
// sea, as the land's waters are drawn (`plan`: the land as it's laid out, and its seed); 0 where
// none's near enough to look, and no more counted than `most`
function wetness(plan) {
    const running = runningIn(plan);
    const waters = watersOf(plan);
    // (Each cell with any of the land's water in it or within WET_NEAR: only there's the ground
    // looked at)
    const near = new Uint8Array(CELLS * CELLS);
    const d = Math.ceil(WET_NEAR / CELL);

    for (let k = 0; k < CELLS * CELLS; k++) {
        if (plan.water[k] || running[k]) {
            const [i, j] = [k % CELLS, Math.floor(k / CELLS)];

            for (let y = Math.max(0, j - d); y <= Math.min(CELLS - 1, j + d); y++) {
                near.fill(1, y * CELLS + Math.max(0, i - d), y * CELLS + Math.min(CELLS - 1, i + d) + 1);
            }
        }
    }

    return ([mx, my], kind, most = Infinity) => {
        const reach = BUILT[kind];
        let wet = 0;

        for (let y = -reach; y <= reach && wet < most; y += WET_EVERY) {
            for (let x = -reach; x <= reach && wet < most; x += WET_EVERY) {
                const k = cellIndex(Math.floor((mx + x) / CELL), Math.floor((my + y) / CELL));

                if (x * x + y * y > reach * reach || k < 0 || !near[k]) {
                    continue;
                }

                // (A river or a stream, however narrow, within as far as any point of the ground is
                // from the nearest looked at; a lake or the sea there, or half the way to the
                // points looked at round it)
                const river = waters.river(mx + x, my + y, WET_EVERY);

                if ((river && river.gap <= WET_EVERY * 0.71) || STILL_ROUND.some(([u, v]) => stillWaterAt(plan, mx + x + u, my + y + v) !== null)) {
                    wet++;
                }
            }
        }

        return wet;
    };
}

// Each place that would stand in water (`wet`: wetness's) moved to the nearest land of its people
// good to build on that's clear of it, no more than MOVE_MOST cells off, as far from the other
// places as they're laid out if there's such within MOVE_KEEPING (or, where there's none, only
// clear of where they reach: REACH; and
// where there's none of that, the nearest that's least in it, if less than where it is), and clear
// of the sites and the camps; and the roads and tracks to it laid again to where it's gone
function keepOutOfWater(land, { places, sites, camps, road, roads }, route, wet) {
    const moved = new Set();

    for (const place of places) {
        const now = wet(place.at, place.kind);

        if (!now) {
            continue;
        }

        const r = RACES.findIndex(({ id }) => id === place.race) + 1;
        const small = place.kind === "hamlet" || place.kind === "farmstead";
        // (As far from the others as places are laid out: from its own people's, and a hamlet's
        // or a farmstead's from everyone's, the average of their kinds' "apart"; or, `near`, only
        // clear of where the others reach, and a cell between)
        const clear = (other, cell, near) => {
            const reach = (REACH[place.kind] + REACH[other.kind]) / CELL + 1;
            const kept = small || other.race === place.race || other.kind === "hamlet" || other.kind === "farmstead" ? (SETTLEMENTS[place.kind].apart + SETTLEMENTS[other.kind].apart) / 2 : 0;

            return apart(other.cell, cell) >= (near ? reach : Math.max(reach, kept));
        };
        const fits = (x, y, near) => {
            const at = centre(x, y);

            return places.every((other) => other === place || clear(other, [x, y], near)) && sites.every((site) => apart(site.cell, [x, y]) >= SITE_CLEAR) && camps.every((camp) => apart(camp.at, at) >= SETTLEMENTS[place.kind].radius + CAMP_CLEAR);
        };
        const cells = [];
        const [px, py] = place.cell;

        for (let y = Math.max(0, py - MOVE_MOST); y <= Math.min(CELLS - 1, py + MOVE_MOST); y++) {
            for (let x = Math.max(0, px - MOVE_MOST); x <= Math.min(CELLS - 1, px + MOVE_MOST); x++) {
                const k = cellIndex(x, y);

                if (land.territory[k] === r && land.cost[k] < 46 && !land.water[k] && buildable(land, x, y) > 0.3) {
                    cells.push({ x, y, far: apart(place.cell, [x, y]) });
                }
            }
        }

        // (The nearest dry as far from the others as places are laid out, within MOVE_KEEPING; or,
        // failing that, the nearest dry or least wet only clear of where they reach)
        cells.sort((a, b) => a.far - b.far);

        let [to, least] = [cells.find(({ x, y, far }) => far <= MOVE_KEEPING && fits(x, y, false) && !wet(centre(x, y), place.kind, 1)), now];

        to = to ? [to.x, to.y] : null;

        for (const { x, y } of to ? [] : cells) {
            if (!fits(x, y, true)) {
                continue;
            }

            const there = wet(centre(x, y), place.kind, least);

            if (there < least) {
                [to, least] = [[x, y], there];
            }

            if (!least) {
                break;
            }
        }

        if (to) {
            place.cell = to;
            place.at = centre(...to);
            moved.add(place.id);
        }
    }

    if (!moved.size) {
        return;
    }

    // (Its roads laid again, in the order they were all laid, each over those laid before it as
    // they now are; the others where they were)
    const byId = new Map(places.map((place) => [place.id, place]));

    road.fill(ROAD.none);

    for (const each of roads) {
        if (moved.has(each.from) || moved.has(each.to)) {
            each.cells = route(road, byId.get(each.from).cell, byId.get(each.to).cell) ?? [];
            each.bridges = each.cells.filter(([x, y]) => land.water[cellIndex(x, y)] === WATER.river);
        }

        for (const [x, y] of each.cells) {
            const k = cellIndex(x, y);

            road[k] = Math.max(road[k], each.kind === "track" ? ROAD.track : ROAD.road);
        }
    }
}

// The small places, settled last, each people's through their lands: hamlets on dry land clear of
// everything else, each with a track to the nearest bigger place of its people; farmsteads on
// land that can be farmed near a village or town, off the roads
function hamlets(land, road, roads, places, sites, camps, random, used, route) {
    RACES.forEach((race, r) => {
        const cells = [];

        for (let k = 0; k < CELLS * CELLS; k++) {
            if (land.territory[k] === r + 1 && land.cost[k] < 46 && !road[k] && !land.water[k]) {
                const [x, y] = [k % CELLS, Math.floor(k / CELLS)];
                const score = buildable(land, x, y);

                if (score > 0.3 && dry(land, x, y, 1)) {
                    cells.push({ x, y, score, biome: BIOMES[land.biome[k]].id });
                }
            }
        }

        const bigger = places.filter((place) => place.race === race.id);
        const mine = [];

        for (const kind of ["hamlet", "farmstead"]) {
            const want = random.int(...SETTLEMENTS[kind].count);
            // (Farmsteads on land that can be farmed if there's any near, and on any near if not)
            const near = cells.filter((cell) => bigger.some((place) => place.kind !== "capital" && apart(place.cell, [cell.x, cell.y]) <= FARMS_NEAR));
            const order = kind === "hamlet" ? random.shuffle([...cells]) : [...random.shuffle(near.filter((cell) => FARMLAND.has(cell.biome))), ...random.shuffle(near.filter((cell) => !FARMLAND.has(cell.biome)))];
            let placed = 0;

            for (const cell of order) {
                if (placed >= want) {
                    break;
                }

                const at = centre(cell.x, cell.y);
                const clear = places.every((place) => apart(place.cell, [cell.x, cell.y]) >= (SETTLEMENTS[kind].apart + SETTLEMENTS[place.kind].apart) / 2) && sites.every((site) => apart(site.cell, [cell.x, cell.y]) >= SITE_CLEAR) && camps.every((camp) => apart(camp.at, at) >= SETTLEMENTS[kind].radius + CAMP_CLEAR);

                if (!clear) {
                    continue;
                }

                const place = {
                    id: `${race.id}-${kind}-${placed + 1}`,
                    kind,
                    race: race.id,
                    name: nameIn(race, random, used),
                    cell: [cell.x, cell.y],
                    at,
                    radius: SETTLEMENTS[kind].radius,
                    guild: false,
                    seed: random.seed(),
                };

                places.push(place);
                mine.push(place);
                placed++;
            }
        }

        // A track from each hamlet to the nearest bigger place of its people
        for (const hamlet of mine.filter(({ kind }) => kind === "hamlet")) {
            const to = bigger.filter(({ kind }) => kind !== "hamlet" && kind !== "farmstead").reduce((best, place) => (!best || apart(place.cell, hamlet.cell) < apart(best.cell, hamlet.cell) ? place : best), null);
            const cells = to && route(road, hamlet.cell, to.cell);

            if (!cells) {
                continue;
            }

            for (const [x, y] of cells) {
                road[cellIndex(x, y)] = Math.max(road[cellIndex(x, y)], ROAD.track);
            }

            roads.push({ from: hamlet.id, to: to.id, kind: "track", cells, bridges: cells.filter(([x, y]) => land.water[cellIndex(x, y)] === WATER.river) });
        }
    });
}

// The old graveyard outside each people's start town: GRAVEYARD.out from its middle, clear of
// every settlement, site and camp, off the roads and the water, in the town's people's lands; by a
// road, so it's found (within GRAVEYARD.road cells of one, or else as near one as there's a spot)
function graveyards(land, road, places, sites, camps, random) {
    const { biome, water, territory } = land;
    const found = [];
    // (How far a cell is from the nearest road, in cells each way: GRAVEYARD.look + 1 if further)
    const toRoad = ([x, y]) => {
        for (let ring = 1; ring <= GRAVEYARD.look; ring++) {
            for (let dy = -ring; dy <= ring; dy++) {
                for (let dx = -ring; dx <= ring; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) === ring && road[cellIndex(x + dx, y + dy)]) {
                        return ring;
                    }
                }
            }
        }

        return GRAVEYARD.look + 1;
    };

    RACES.forEach((race, r) => {
        const town = startTown(places, race.id);
        const [tx, ty] = town.cell;
        const [near, far] = GRAVEYARD.out;
        const fits = [];

        for (let dy = -far; dy <= far; dy++) {
            for (let dx = -far; dx <= far; dx++) {
                const cell = [tx + dx, ty + dy];
                const k = cellIndex(...cell);
                const out = hypot(dx, dy);

                if (out < near || out > far || cell[0] < 4 || cell[1] < 4 || cell[0] > CELLS - 5 || cell[1] > CELLS - 5) {
                    continue;
                }

                if (water[k] || road[k] || biome[k] === BIOME.beach || territory[k] !== r + 1) {
                    continue;
                }

                if (!clearOf(places, cell, SITE_CLEAR) || [...sites, ...found].some((site) => apart(site.cell, cell) < SITES_APART) || camps.some((camp) => apart(camp.cell, cell) < 3)) {
                    continue;
                }

                fits.push(cell);
            }
        }

        const spots = fits.map((cell) => ({ cell, road: toRoad(cell) }));
        const nearest = Math.max(GRAVEYARD.road, Math.min(...spots.map(({ road: d }) => d)));
        const roadside = spots.filter(({ road: d }) => d <= nearest).map(({ cell }) => cell);
        const cell = roadside.length ? random.pick(roadside) : null;

        if (cell) {
            found.push({ id: `graveyard-${sites.length + found.length + 1}`, kind: "graveyard", race: race.id, name: null, cell, at: centre(...cell), seed: random.seed() });
        }
    });

    return found;
}

// The Dreadthorns' lairs (DREADTHORN_LAIRS), or the werewolves' dens (WEREWOLF_DENS: `kind`, its
// numbers and its sites' ids): darts thrown at the land, each kept where it's dry wild land, high
// enough and steep enough (`steep`, if it asks it), in the land it would rather be (or, failing
// that, in any it will do), clear of the settlements, the sites and the camps, and far from the
// other great lairs and dens. Each named in a people's tongue, as the drake's lair is
function beastLairs(land, places, sites, camps, random, used, { kind = "dreadthorn's lair", numbers = DREADTHORN_LAIRS, id = "dreadthorn-s-lair" } = {}) {
    const { biome, water, height, territory } = land;
    const { count, biomes, rather, hills, steep = 0, clear, sites: fromSites, camps: fromCamps, apart: away, tries, strict } = numbers;
    // (How steeply the land rises across a cell, metres a metre: from the cells either side)
    const rising = ([x, y]) => {
        const metres = (i, j) => metresOf(height[cellIndex(i, j)]);

        return hypot(metres(x + 1, y) - metres(x - 1, y), metres(x, y + 1) - metres(x, y - 1)) / (2 * CELL);
    };
    const wanted = random.int(count[0], count[1]);
    const found = [];
    const lairs = sites.filter((site) => BEAST_LAIRS.includes(site.kind));

    for (let k = 0; k < tries && found.length < wanted; k++) {
        const cell = [random.int(4, CELLS - 5), random.int(4, CELLS - 5)];
        const at = cellIndex(...cell);
        const where = BIOMES[biome[at]].id;
        const fits = k < tries * strict ? biomes.includes(where) && height[at] >= hills : (biomes.includes(where) || rather.includes(where)) && height[at] >= hills * 0.6;

        if (water[at] || biome[at] === BIOME.beach || territory[at] || !fits || !dry(land, ...cell, 1) || (steep && rising(cell) < steep)) {
            continue;
        }

        if (!clearOf(places, cell, clear) || [...sites, ...found].some((site) => apart(site.cell, cell) < fromSites) || camps.some((camp) => apart(camp.cell, cell) < fromCamps) || [...lairs, ...found].some((lair) => apart(lair.cell, cell) < away)) {
            continue;
        }

        const tongue = RACES[random.int(0, RACES.length - 1)];

        found.push({ id: `${id}-${sites.length + found.length + 1}`, kind, race: null, name: nameIn(tongue, random, used), cell, at: centre(...cell), seed: random.seed() });
    }

    return found;
}

// The hells' ways in (HELLS): darts thrown at the land, each kept where it's dry wild land, on the
// cults' land (or, failing that, any), as far from every people's start as it's wanted, clear of
// the settlements, the sites and the camps, and far from each other and the great lairs; failing enough so far out, a little nearer each time. Each a dungeon's site of the
// hell's theme, named as hells are, none the same as another's
function hells(land, places, sites, camps, random) {
    const { biome, water, territory } = land;
    const { count, biomes, far, nearer, clear, sites: fromSites, camps: fromCamps, apart: away, tries, strict } = HELLS;
    const starts = places.filter(({ start }) => start).map(({ at }) => at);
    const lairs = sites.filter((site) => BEAST_LAIRS.includes(site.kind));
    const wanted = random.int(count[0], count[1]);
    const found = [];

    for (let reach = far, round = 0; round < 8 && found.length < wanted; reach *= nearer, round++) {
        for (let k = 0; k < tries && found.length < wanted; k++) {
            const cell = [random.int(5, CELLS - 6), random.int(5, CELLS - 6)];
            const at = cellIndex(...cell);
            const spot = centre(...cell);

            if (water[at] || biome[at] === BIOME.beach || territory[at] || (k < tries * strict && !biomes.includes(BIOMES[biome[at]].id)) || !dry(land, ...cell, 1)) {
                continue;
            }

            if (starts.some(([x, y]) => hypot(x - spot[0], y - spot[1]) < reach) || !clearOf(places, cell, clear)) {
                continue;
            }

            if ([...sites, ...found].some((site) => apart(site.cell, cell) < fromSites) || camps.some((camp) => apart(camp.cell, cell) < fromCamps) || [...lairs, ...found].some((one) => apart(one.cell, cell) < away)) {
                continue;
            }

            const seed = random.seed();
            const names = found.map(({ name }) => name);
            const name = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => dungeonName(THEMES.hell, seed + n * 7919)).find((one) => !names.includes(one)) ?? dungeonName(THEMES.hell, seed);

            found.push({ id: `hell-${found.length + 1}`, kind: "dungeon", theme: "hell", race: null, name, cell, at: spot, seed });
        }
    }

    return found;
}

// The Tower of Sar Mordal (RIFT_TOWER): as the hells' ways in are found, one, kept where it's dry
// wild land, on the bare land it'd rather be on (or, failing that, any), far from every people's
// start, clear of the settlements, the sites and the camps, and far from the great lairs, the dens
// and the hells. None, if nowhere will do
function riftTower(land, places, sites, camps, random) {
    const { biome, water, territory } = land;
    const { name, biomes, far, nearer, clear, sites: fromSites, camps: fromCamps, apart: away, tries, strict } = RIFT_TOWER;
    const starts = places.filter(({ start }) => start).map(({ at }) => at);
    const kept = sites.filter((site) => BEAST_LAIRS.includes(site.kind) || site.theme === "hell");

    for (let reach = far, round = 0; round < 8; reach *= nearer, round++) {
        for (let k = 0; k < tries; k++) {
            const cell = [random.int(5, CELLS - 6), random.int(5, CELLS - 6)];
            const at = cellIndex(...cell);
            const spot = centre(...cell);

            if (water[at] || biome[at] === BIOME.beach || territory[at] || (k < tries * strict && !biomes.includes(BIOMES[biome[at]].id)) || !dry(land, ...cell, 1)) {
                continue;
            }

            if (starts.some(([x, y]) => hypot(x - spot[0], y - spot[1]) < reach) || !clearOf(places, cell, clear)) {
                continue;
            }

            if (sites.some((site) => apart(site.cell, cell) < fromSites) || camps.some((camp) => apart(camp.cell, cell) < fromCamps) || kept.some((one) => apart(one.cell, cell) < away)) {
                continue;
            }

            return [{ id: "rift-tower-1", kind: "rift tower", race: null, name, cell, at: spot, seed: random.seed() }];
        }
    }

    return [];
}

// One of the LANDMARKS: as the Tower of Sar Mordal is found, one, kept where it's to be (its
// heights, its lands, gentle enough), as far from the nearest start as it should be and near a
// settlement with a guild if it's to be, clear of the settlements, the sites and the camps, and far
// from the great lairs, the dens, the hells, the tower and the landmarks before it; its people the
// land's, if anyone's. None, if nowhere will do
function landmarkOf(landmark, land, places, sites, camps, random) {
    const { biome, water, territory, height } = land;
    const { id, kind, name, hills = null, biomes = null, steep = null, from = null, to = null, guild = null, clear, sites: fromSites, camps: fromCamps, apart: away, tries, strict, wider } = landmark;
    const starts = places.filter(({ start }) => start).map(({ at }) => at);
    const towns = places.filter(({ kind: each }) => GUILDED.includes(each));
    const kinds = LANDMARKS.map(({ kind: each }) => each);
    const kept = sites.filter((site) => BEAST_LAIRS.includes(site.kind) || site.theme === "hell" || site.kind === "rift tower" || kinds.includes(site.kind));
    const steeply = ([x, y]) => steep !== null && NEIGHBOURS.some(([dx, dy]) => Math.abs(height[cellIndex(x + dx, y + dy)] - height[cellIndex(x, y)]) > steep);
    const wrongly = (at) => (hills !== null && (height[at] < hills[0] || height[at] > hills[1])) || (biomes !== null && !biomes.includes(BIOMES[biome[at]].id));

    for (let round = 0, loose = 1; round < 6; round++, loose *= wider) {
        for (let k = 0; k < tries; k++) {
            const cell = [random.int(5, CELLS - 6), random.int(5, CELLS - 6)];
            const at = cellIndex(...cell);
            const spot = centre(...cell);

            if (water[at] || biome[at] === BIOME.beach || (k < tries * strict && wrongly(at)) || steeply(cell) || !dry(land, ...cell, 1)) {
                continue;
            }

            const home = starts.length ? Math.min(...starts.map(([x, y]) => hypot(x - spot[0], y - spot[1]))) : (from ?? 0);

            if ((from !== null && home < from / loose) || (to !== null && home > to * loose) || (guild !== null && !towns.some(({ at: [x, y] }) => hypot(x - spot[0], y - spot[1]) <= guild * loose))) {
                continue;
            }

            if (!clearOf(places, cell, clear) || sites.some((site) => apart(site.cell, cell) < fromSites) || camps.some((camp) => apart(camp.cell, cell) < fromCamps) || kept.some((one) => apart(one.cell, cell) < away)) {
                continue;
            }

            return [{ id, kind, race: territory[at] ? RACES[territory[at] - 1].id : null, name, cell, at: spot, seed: random.seed() }];
        }
    }

    return [];
}

// Bellhaven (BELLHAVEN): of the cells with room for all it stands on and a road near enough, as
// near the nearest start as it should be and a settlement with a guild, the one whose land's
// flattest round it (the land's set under it from its road's end, and the less it rises and falls
// the less it's reshaped): the `flattest` few by the plan's heights within `stand` cells, then of
// those the one whose land itself (`view`'s: terrain/height.js landHeight, its ridges and
// roughness too) rises and falls least over `round` (rings of points, metres out, `points` a
// ring), the first of those as flat; on the land it'd rather be on if anywhere there's flat enough
// (`hills`, `biomes`; rising and falling no more than `most` metres), and each round after the
// first `strict` its distances a `wider` share looser, till one is flat enough (or the flattest of
// all the rounds, if none is). Turned with its back to the hills or the woods (`back`: backedOf),
// its front toward its road as far as that allows (radians, 0 toward +y). None, if nowhere will do
function bellhavenOf(land, view, road, places, sites, camps, random) {
    const { biome, water, territory, height } = land;
    const { id, kind, name, scenery, hills, biomes, from, to, guild, room, stand, clear, road: roadReach, strict } = BELLHAVEN;
    const starts = places.filter(({ start }) => start).map(({ at }) => at);
    const towns = places.filter(({ kind: each }) => GUILDED.includes(each));
    const reach = Math.ceil(roadReach / CELL);
    // (The land it'd rather be on: up in the hills, and in the first round on one of its lands too)
    const rather = (k, round) => height[k] >= hills[0] && height[k] <= hills[1] && (round > 0 || biomes.includes(BIOMES[biome[k]].id));
    const metres = Float64Array.from(height, (h) => metresOf(h));
    // (No road or water within `room` cells)
    const roomy = (x, y) => {
        for (let dy = -room; dy <= room; dy++) {
            for (let dx = -room; dx <= room; dx++) {
                const k = cellIndex(x + dx, y + dy);

                if (dx * dx + dy * dy <= room * room && (k < 0 || water[k] || road[k])) {
                    return false;
                }
            }
        }

        return true;
    };
    // (The nearest road cell's middle within `road` metres, or null)
    const nearestRoad = (x, y) => {
        let best = null;

        for (let dy = -reach; dy <= reach; dy++) {
            for (let dx = -reach; dx <= reach; dx++) {
                const k = cellIndex(x + dx, y + dy);
                const far = hypot(dx, dy) * CELL;

                if (k >= 0 && road[k] && far <= roadReach && (!best || far < best.far)) {
                    best = { far, at: centre(x + dx, y + dy) };
                }
            }
        }

        return best;
    };
    // (How far its land rises and falls within `stand` cells, metres)
    const spread = (x, y) => {
        let [low, high] = [Infinity, -Infinity];

        for (let dy = -stand; dy <= stand; dy++) {
            for (let dx = -stand; dx <= stand; dx++) {
                if (dx * dx + dy * dy <= stand * stand) {
                    const m = metres[cellIndex(x + dx, y + dy)];

                    [low, high] = [Math.min(low, m), Math.max(high, m)];
                }
            }
        }

        return high - low;
    };

    // (How far the land itself rises and falls round a spot, metres)
    const { flattest, round: rings, points, most } = BELLHAVEN.land;
    const lie = ([x, y]) => {
        let [low, high] = [Infinity, -Infinity];

        for (const r of rings) {
            for (let k = 0; k < (r ? points : 1); k++) {
                const h = landHeight(view, x + r * cos((k * TAU) / points), y + r * sin((k * TAU) / points));

                [low, high] = [Math.min(low, h), Math.max(high, h)];
            }
        }

        return high - low;
    };

    let chosen = null;

    for (let round = 0, loose = 1; round < 6; round++, loose *= round > strict ? BELLHAVEN.wider : 1) {
        const found = [];

        for (let y = room + 1; y < CELLS - room - 1; y++) {
            for (let x = room + 1; x < CELLS - room - 1; x++) {
                const at = cellIndex(x, y);
                const spot = centre(x, y);

                if (water[at] || biome[at] === BIOME.beach || (round < strict && !rather(at, round))) {
                    continue;
                }

                const home = starts.length ? Math.min(...starts.map(([sx, sy]) => hypot(sx - spot[0], sy - spot[1]))) : from;

                if (home < from / loose || home > to * loose || !towns.some(({ at: [tx, ty] }) => hypot(tx - spot[0], ty - spot[1]) <= guild * loose)) {
                    continue;
                }

                if (!clearOf(places, [x, y], clear) || sites.some((site) => apart(site.cell, [x, y]) < stand) || camps.some((camp) => apart(camp.cell, [x, y]) < stand) || !roomy(x, y)) {
                    continue;
                }

                const near = nearestRoad(x, y);

                if (near) {
                    found.push({ cell: [x, y], at, spot, flat: spread(x, y), facing: atan2(near.at[0] - spot[0], near.at[1] - spot[1]) });
                }
            }
        }

        // (The flattest few by the plan, in the order they were found if as flat; then the one
        // whose land itself is flattest, the first of those as flat)
        const few = found
            .map((each, k) => ({ ...each, k }))
            .sort((a, b) => a.flat - b.flat || a.k - b.k)
            .slice(0, flattest)
            .map((each) => ({ ...each, land: lie(each.spot) }));
        const best = few.reduce((most, each) => (!most || each.land < most.land ? each : most), chosen);

        // (Taken if it's flat enough; else looked for on, the flattest yet kept)
        chosen = best;

        if (chosen && chosen.land <= most) {
            break;
        }
    }

    if (!chosen) {
        return [];
    }

    const { cell, at, spot, facing: toRoad } = chosen;
    const facing = backedOf(land, view, spot, toRoad, { road, places, sites, camps }).facing;

    return [{ id, kind, race: territory[at] ? RACES[territory[at] - 1].id : null, name, cell, at: spot, seed: random.seed(), scenery, facing }];
}

/**
 * How Bellhaven's turned at a spot (`spot`, [x, y] metres; `toRoad`, the way to its nearest road,
 * radians, 0 toward +y) so its back's to the hills or the woods (BELLHAVEN.back): of its `turns`
 * ways, the one that weighs most, { facing, ways: [{ facing, rise (metres: how far the land behind
 * it is over its own, on the average), woods (the share of it in woods), steep (how steep its hill
 * round it would be at its steepest, rise over run: steepestOf; 0 without `around`), weight }] }.
 * `around`: the roads, the places, the sites and the camps round it, for what its hill stops short
 * of (terrain/scenes.js aroundOf).
 */
export function backedOf(land, view, [x, y], toRoad, around = null) {
    const { turns, out, spread, rise: risen, woods: wooded, road, steep: steeply } = BELLHAVEN.back;
    const own = landHeight(view, x, y);
    const ways = [];
    const lie = (px, py) => landHeight(view, px, py);
    const site = { scenery: BELLHAVEN.scenery, at: [x, y], facing: 0 };
    const near = around ? aroundOf({ road: around.road, water: land.water, running: runningIn(land), sites: around.sites, camps: around.camps, places: around.places }, [x, y], reachOf(placedOf(site))) : null;

    for (let t = 0; t < turns; t++) {
        const facing = (t * TAU) / turns - TAU / 2;
        const back = facing + TAU / 2;
        let [rise, woods, count, steep] = [0, 0, 0, 0];

        // (Its hill round it: its own 0 set by its road's end, turned so, as the land has it)
        if (near) {
            const placed = placedOf({ ...site, facing });

            steep = steepestOf({ ...placed, base: baseOf(placed, lie) }, near, lie);
        }

        for (const r of out) {
            for (const side of [-spread, 0, spread]) {
                const [bx, by] = [x + r * sin(back + side), y + r * cos(back + side)];
                const k = cellIndex(Math.floor(bx / CELL), Math.floor(by / CELL));

                rise += landHeight(view, bx, by) - own;
                woods += k >= 0 && wooded.includes(BIOMES[land.biome[k]].id) ? 1 : 0;
                count++;
            }
        }

        [rise, woods] = [rise / count, woods / count];
        ways.push({ facing, rise, woods, steep, weight: rise / risen + woods + road * cos(facing - toRoad) - steep / steeply });
    }

    const best = ways.reduce((most, way) => (way.weight > most.weight ? way : most));

    return { facing: best.facing, ways };
}

// The dungeons' ways in (DUNGEON_SITES): darts thrown at the land, each kept where it's dry land,
// off the beach and the roads, clear of the settlements, the sites and the camps, and far enough
// from every way in kept already; as many as the land's square kilometres (`per` each). Each a
// theme by its land (core/dungeons/themes.js themeFor) and a name by its theme; and at least
// NESTS.least of them ants' nests in each people's lands
function dungeons(land, road, places, sites, camps, random) {
    const { biome, water, territory } = land;
    const { per, apart: away, clear, sites: fromSites, camps: fromCamps, road: fromRoad, tries } = DUNGEON_SITES;
    let dry = 0;

    for (let k = 0; k < CELLS * CELLS; k++) {
        dry += water[k] || biome[k] === BIOME.beach ? 0 : 1;
    }

    const wanted = Math.round(((dry * CELL * CELL) / 1e6) * per);
    const found = [];
    const offRoad = ([x, y]) => {
        for (let dy = -fromRoad; dy <= fromRoad; dy++) {
            for (let dx = -fromRoad; dx <= fromRoad; dx++) {
                if (road[cellIndex(x + dx, y + dy)] || water[cellIndex(x + dx, y + dy)]) {
                    return false;
                }
            }
        }

        return true;
    };

    for (let k = 0; k < tries && found.length < wanted; k++) {
        const cell = [random.int(5, CELLS - 6), random.int(5, CELLS - 6)];
        const at = cellIndex(...cell);

        if (water[at] || biome[at] === BIOME.beach || !offRoad(cell) || !clearOf(places, cell, clear)) {
            continue;
        }

        if (found.some((one) => apart(one.cell, cell) < away) || sites.some((site) => apart(site.cell, cell) < fromSites) || camps.some((camp) => apart(camp.cell, cell) < fromCamps)) {
            continue;
        }

        const seed = random.seed();
        const theme = themeFor(seed, BIOMES[biome[at]].id);
        // (Named as its theme names them, none the same as another's)
        const names = found.map(({ name }) => name);
        const name = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => dungeonName(THEMES[theme], seed + k * 7919)).find((one) => !names.includes(one)) ?? dungeonName(THEMES[theme], seed);

        found.push({ id: `dungeon-${found.length + 1}`, kind: "dungeon", theme, race: null, name, cell, at: centre(...cell), seed });
    }

    // At least NESTS.least ants' nests in each people's lands: those of its dungeons on the land a
    // nest's likeliest in made nests first (named as nests are, none the same as another's); and
    // if it hasn't enough dungeons, more ways in thrown at its lands
    const nestIn = (one) => THEMES.nest.lands?.[BIOMES[biome[cellIndex(...one.cell)]].id] ?? 1;
    const nested = (one) => {
        const names = found.filter((other) => other !== one).map(({ name }) => name);

        one.theme = "nest";
        one.name = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => dungeonName(THEMES.nest, one.seed + k * 7919)).find((each) => !names.includes(each)) ?? dungeonName(THEMES.nest, one.seed);
    };

    for (let r = 1; r <= RACES.length; r++) {
        const theirs = found.filter((one) => territory[cellIndex(...one.cell)] === r);
        const others = theirs.filter(({ theme }) => theme !== "nest").sort((a, b) => nestIn(b) - nestIn(a) || a.seed - b.seed);
        let nests = theirs.length - others.length;

        for (const one of others.slice(0, Math.max(0, NESTS.least - nests))) {
            nested(one);
            nests += 1;
        }

        for (let k = 0; k < NESTS.tries && nests < NESTS.least; k++) {
            const cell = [random.int(5, CELLS - 6), random.int(5, CELLS - 6)];
            const at = cellIndex(...cell);

            if (territory[at] !== r || water[at] || biome[at] === BIOME.beach || !offRoad(cell) || !clearOf(places, cell, clear)) {
                continue;
            }

            if (found.some((one) => apart(one.cell, cell) < NESTS.apart) || sites.some((site) => apart(site.cell, cell) < fromSites) || camps.some((camp) => apart(camp.cell, cell) < fromCamps)) {
                continue;
            }

            const one = { id: `dungeon-${found.length + 1}`, kind: "dungeon", theme: "nest", race: null, name: null, cell, at: centre(...cell), seed: random.seed() };

            found.push(one);
            nested(one);
            nests += 1;
        }
    }

    return found;
}

// Each people's works (races.js WORKS): in their lands, where each kind would rather be
// (WORKINGS), by a road if it can be; each named in its people's tongue
function workings(land, road, places, sites, camps, random, used) {
    const { biome, water, territory, cost, height } = land;
    const found = [];
    // (The cells too near a settlement, a site or a wild camp for a works, marked round each)
    const near = new Uint8Array(CELLS * CELLS);

    for (const [things, within] of [
        [places, (place) => place.radius / CELL + SITE_CLEAR],
        [sites, () => SITES_APART],
        [camps, () => WORKINGS.camps],
    ]) {
        for (const thing of things) {
            stamp(near, thing.cell, within(thing));
        }
    }

    // (Whether a road's within WORKINGS.road cells)
    const byRoad = ([x, y]) => {
        for (let dy = -WORKINGS.road; dy <= WORKINGS.road; dy++) {
            for (let dx = -WORKINGS.road; dx <= WORKINGS.road; dx++) {
                if (road[cellIndex(x + dx, y + dy)]) {
                    return true;
                }
            }
        }

        return false;
    };
    // (How steep the ground's round a cell: the most it rises or falls to a neighbour)
    const steep = ([x, y]) => NEIGHBOURS.some(([dx, dy]) => Math.abs(height[cellIndex(x + dx, y + dy)] - height[cellIndex(x, y)]) > WORKINGS.steep);
    // (Every cell of each people's lands a works could stand on, whatever's put out before it)
    const cells = RACES.map(() => []);

    for (let k = 0; k < CELLS * CELLS; k++) {
        const cell = [k % CELLS, Math.floor(k / CELLS)];

        if (!territory[k] || near[k] || cost[k] >= WORKINGS.inland || water[k] || road[k] || biome[k] === BIOME.beach) {
            continue;
        }

        if (cell[0] < 4 || cell[1] < 4 || cell[0] > CELLS - 5 || cell[1] > CELLS - 5 || steep(cell) || !dry(land, ...cell, 1)) {
            continue;
        }

        cells[territory[k] - 1].push({ cell, k, road: byRoad(cell) });
    }

    RACES.forEach((race, r) => {
        for (const { kind, count, biomes, hills } of WORKS) {
            for (let placed = 0; placed < count; placed++) {
                const fits = cells[r].filter(({ cell }) =>
                    found.every((site) => {
                        const [dx, dy] = [site.cell[0] - cell[0], site.cell[1] - cell[1]];
                        const d = site.kind === kind && site.race === race.id ? WORKINGS.apart : SITES_APART;

                        return dx * dx + dy * dy >= d * d;
                    }),
                );

                if (!fits.length) {
                    break;
                }

                const liking = ({ k, road: by }) => (biomes.includes(BIOMES[biome[k]].id) || (hills && height[k] >= WORKINGS.hills) ? 1 : WORKINGS.unliked) * (by ? 1 : WORKINGS.off);
                const { cell } = random.pickWeighted(fits, liking);

                found.push({ id: `${kind.replace(/[^a-z]+/g, "-")}-${sites.length + found.length + 1}`, kind, race: race.id, name: nameIn(race, random, used), cell, at: centre(...cell), seed: random.seed() });
            }
        }
    });

    return found;
}

// Mark the cells nearer a cell than `within` cells (by their middles, exactly: their squares)
function stamp(marks, [x, y], within) {
    const reach = Math.ceil(within);

    for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
            const k = cellIndex(x + dx, y + dy);

            if (k >= 0 && dx * dx + dy * dy < within * within) {
                marks[k] = 1;
            }
        }
    }
}

/**
 * How strong a camp's enemies are (1 to 8): stronger the further it is from where the player
 * started (`from`: [x, y] metres), so the danger grows as they go further afield.
 */
export function campTier(camp, from) {
    return Math.min(TIERS, 1 + Math.floor(Math.max(0, apart(camp.at, from) - TIER_FROM) / TIER_EVERY));
}

/**
 * Where a player of a people starts: of their towns, the one nearest their capital, as they were
 * laid out (marked `start`, before any was moved out of water: settleLand).
 */
export function startTown(places, raceId) {
    const marked = places.find((place) => place.race === raceId && place.start);

    if (marked) {
        return marked;
    }

    const capital = places.find((place) => place.race === raceId && place.kind === "capital");
    const towns = places.filter((place) => place.race === raceId && place.kind === "town");

    return towns.reduce((best, town) => (apart(town.at, capital.at) < apart(best.at, capital.at) ? town : best), towns[0]);
}
