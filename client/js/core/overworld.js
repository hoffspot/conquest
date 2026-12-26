// The world outside: all 8 kilometres of it (worldplan/plan.js lays it out), on 1-metre squares
// like the town's, made a chunk (CHUNK metres square) at a time as it's needed, and the same
// every time it's made again. The town (world.js) is set into it where a player of their people
// starts (a town near their capital), its streets carrying on along the plan's roads; every other
// settlement (settlements.js) is laid out as the world near it is first made, and set in the same
// way, the plan's roads carried on from its streets' ends.
//
// Each square of a chunk comes from the plan's cell under it (CELL metres square):
//
// - Lakes and the sea, their shores blended from cell to cell and a little ragged.
// - Rivers: a line from each river cell to the one it runs into, wandering, wider the more water
//   runs in them; where a road crosses one, a bridge: a straight deck along the road from bank to
//   bank, a little onto each.
// - Roads: along the plan's roads (smoothed from cell to cell), a trade road widest, a track
//   narrowest.
// - The ground: grass (drawn in each land's colours: world/chunks3d.js), soil in the fields of
//   farmland (fields.js: blocks of strips, each its own crop, grass verges and baulks between), road,
//   and planks on bridges.
// - Trees, as many as the land has (woods thick with them, meadows few, beaches none), of the
//   kinds that grow there; clear of roads and water, of the fields' strips (on their verges, as
//   hedgerow trees), and of the settlements, sites and camps still to be built.
//
// Water can't be walked into; trees block their squares and can't be seen through. Nothing here
// uses Three.js, so it runs in Node too.

import { ALONG, CROP, fieldAt, hedgeLine, sown } from "./fields.js";
import { MAP_ORIGINS } from "./interiors.js";
import { LONE_TREES, loneTreesNear, loneTreesOf, nearLone } from "./lonetrees.js";
import { hashOf } from "./noise.js";
import { createRandom } from "./random.js";
import { DEN, densOf } from "./dens.js";
import { Settlements, squareOf, waysOut } from "./settlements.js";
import { byRank, SIGNED, signpostBeside, signpostPiece } from "./signposts.js";
import { CLEARING, footprintOf } from "./war/forts.js";
import { squaresOf, STOCKADE } from "./war/stockade.js";
import { LAGOON, lagoonDepths, lagoonReach } from "./lagoons.js";
import { PEOPLE_TOWNS } from "./setpieces/town.js";
import { Sites } from "./sites.js";
import { Trails, TRAILS } from "./trails.js";
import { Interiors, placeSlot } from "./insides.js";
import { WENCHES } from "./lore/taverns.js";
import { cliffsOff, featuresOf } from "./wilds.js";
import { archesOf, archSquares, roomOf } from "./arches.js";
import { AQUEDUCTS, aqueductsOf, pierSquares } from "./aqueducts.js";
import { CORNERS, GRADE, Ground, PAD_EASE, ROAD } from "./terrain/ground.js";
import { SLOPE_CLASS, stillLevelAt, stillOf, stillWaterAt, woodsAt } from "./terrain/height.js";
import { FORD_WAY, WADE, wadeable, watersOf } from "./terrain/waters.js";
import { rounded, wayOver } from "./terrain/ways.js";
import { FLATS, flatSpot } from "./terrain/flats.js";
import { metresOf } from "./terrain/curve.js";
import { GROUND, HOME_TREES, PLOT, TREE_KINDS } from "./setpieces/pieces.js";
import { buildingOutline, fenceOutlines, propOutlines } from "./setpieces/standing.js";
import { generateWorld } from "./world.js";
import { BIOME, BIOMES, CELL, CELLS, CHUNK, CHUNKS, planWorld, RACES, startFor, WORLD_SIZE } from "./worldplan/plan.js";
import { cos, hypot, sin } from "./exact.js";
import { w } from "./words.js";

export { CHUNK, CHUNKS, WORLD_SIZE };

// How much room is kept round an aqueduct's pier (metres from its middle: no tree or feature in it)
const PIER_ROOM = 3.5;

// How much room is kept round an arch of rock past its legs (metres: no tree or feature in it)
const ARCH_ROOM = 4;

/** A chunk's squares, and each square's index in them: (y - y0) * CHUNK + (x - x0). */
export const SQUARES = CHUNK * CHUNK;

/** What's in a chunk's `water`: none, still water (a lake or the sea), a river. */
export const WET = Object.freeze({ none: 0, still: 1, river: 2 });

/**
 * What's in a chunk's `bridge` for a square of a deck raised over the ground on its own squares,
 * none further (an army's camp's walkway behind its wall, and the stairs up to it: setStockades),
 * rather than a bridge's or a citadel's (1).
 */
export const RAISED = 2;

/**
 * What's in a chunk's `opaque` for a square not seen through from the ground, but seen over from
 * a deck raised over the ground (RAISED: an army's camp's stakes, from the walkway behind them),
 * rather than one not seen through at all (1).
 */
export const LOW = 2;

/**
 * The trees of each kind of land: how many to 100 square metres, and of which kinds (as likely as
 * each other: listed twice, twice as likely).
 */
export const FLORA = Object.freeze({
    sea: { density: 0, kinds: [] },
    lake: { density: 0, kinds: [] },
    beach: { density: 0, kinds: [] },
    farmland: { density: 0.12, kinds: ["oak", "apple", "poplar", "beech"] },
    meadow: { density: 0.25, kinds: ["oak", "beech", "birch", "apple"] },
    woods: { density: 0.9, kinds: ["oak", "beech", "birch", "oak"] },
    heath: { density: 0.35, kinds: ["birch", "pine", "birch"] },
    marsh: { density: 0.6, kinds: ["birch", "poplar", "birch"] },
    elfwood: { density: 1, kinds: ["beech", "birch", "beech", "oak"] },
    darkwood: { density: 1.1, kinds: ["spruce", "pine", "spruce"] },
    savannah: { density: 0.18, kinds: ["apple", "oak"] },
    jungle: { density: 1.2, kinds: ["beech", "oak", "poplar"] },
    badlands: { density: 0.04, kinds: ["pine"] },
    volcanic: { density: 0.02, kinds: ["pine"] },
    tundra: { density: 0.4, kinds: ["spruce", "birch", "pine"] },
    snow: { density: 0.08, kinds: ["spruce"] },
    mountain: { density: 0.3, kinds: ["pine", "spruce"] },
});

// How many of the trees in a people's homeland are their own kind (HOME_TREES)
const HOME_TREE_SHARE = 0.7;

// Roads' half-widths (metres), by kind
const ROAD_HALF = Object.freeze({ trade: 2.2, road: 1.8, track: 1.1, path: TRAILS.half });

/**
 * How far a field's squares keep from a road's, or a settlement's street's (metres, between
 * their nearest edges): a verge of the wild's own grass between them.
 */
export const VERGE = 2;

// (From a road's side to a field's square's middle: the verge, and as far again as from a
// square's middle to its corner, so that no corner of it comes nearer a road's square)
const VERGE_REACH = VERGE + Math.SQRT2;

/**
 * Bridges: how far past the road's edge the deck reaches each side (metres), and how far onto
 * each bank; a road's crossings closer together than `join` metres are one bridge. Looked for
 * every `step` metres along the road. Stone bridges (`stone`): the roads that have them (`kinds`),
 * and how many of a track's crossings do (`tracks`, by where it crosses); how far onto each bank
 * they reach (metres: up a ramp from the road there); how high over the river their deck runs
 * level, by the road's kind (metres over its surface: room for the arches under it, a track's
 * packhorse bridge humped over one high arch, a trade road's level over a row of low ones); and
 * how near a capital or a city (metres past its edge) a trade road's has a gate tower on it.
 */
export const BRIDGE = Object.freeze({
    wider: 0.4,
    banks: 1.5,
    join: 3,
    step: 0.5,
    stone: Object.freeze({ kinds: Object.freeze(["trade", "road"]), tracks: 0.5, banks: 8, over: Object.freeze({ track: 4, road: 2.8, trade: 2.6 }), tower: 600 }),
});

// How far past a settlement's edge (metres) its main streets are looked along for a river they
// cross (#streetBridges): as far as a stone bridge reaches onto a bank, and a little, past any
// river there; but no further than STREETS_FAR
const STREETS_ON = BRIDGE.stone.banks + 2;
const STREETS_FAR = 80;

// How far past a bridge's ends and edges its deck's height is given (metres): its approaches, and
// a step off it, stood on as it
const DECK_GROW = 0.5;

// How far what stands about a settlement's open ground reaches from its middle (metres): a yard's
// fences, at its widest
const STANDING_REACH = 12;

// How far a building's outline reaches from its middle (metres: setpieces/standing.js
// buildingOutline): a capital's keep's or a city's church's lot, corner to corner
const BUILDING_REACH = 32;

// How far a town's gatehouse reaches from its middle (metres: three plots across, two along)
const GATE_REACH = 10;

/**
 * How far from a building's walls someone's put to stand (metres, from its outline: setpieces/
 * standing.js buildingOutline): as far as the navigation mesh keeps walkers from it (navigation/
 * settings.js AGENT's radius, and the half voxel tiles.js grows it by), and a little more, so
 * no one stands in its walls, or anywhere they couldn't walk away from.
 */
export const ROOM = 0.45;

// Whether a point is within `reach` of a convex shape ([[x, y], ...]), or inside it
function nearShape(corners, px, py, reach) {
    let [ahead, behind] = [true, true];

    for (let k = 0; k < corners.length; k++) {
        const [[ax, ay], [bx, by]] = [corners[k], corners[(k + 1) % corners.length]];
        const [dx, dy] = [bx - ax, by - ay];
        const along = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
        const cross = dx * (py - ay) - dy * (px - ax);

        if (hypot(px - ax - dx * along, py - ay - dy * along) < reach) {
            return true;
        }

        ahead &&= cross >= 0;
        behind &&= cross <= 0;
    }

    return ahead || behind;
}

// Trees: tried every TREE_GRID metres (and a random way in); how far (squares) they keep from
// roads and water; how far (metres) from the town, and from the edges of the settlements, sites
// and camps still to be built
const TREE_GRID = 4;
const TREE_CLEAR = 2;
const CLEAR_OF_TOWN = 3;
const CLEAR_OF_PLACES = 12;

/** How much further than its own flats' reach a camp's pitched if all near it is a place's ground. */
export const CAMP_FARTHER = 3;

/**
 * How many chunks are kept once made, at the least (the rest are made again when they're needed):
 * enough for one player's surroundings, a browser's. A world server, with players in several
 * places at once, keeps as many as they need (Overworld keep: server/ahead.js), or it would let
 * one go to make another, over and over.
 */
export const KEEP = 256;

/**
 * How many of the chunks read last are found again with nothing moved (Overworld.recently): the
 * four that meet at a corner. A search for free ground that finds none reads a ring's two sides
 * turn about, a chunk's edge between them, a thousand times and more.
 */
export const RECENT = 4;

/**
 * How a chunk's made a piece at a time (Overworld chunkWithin): its squares so many rows to a
 * piece, and no more than `most` chunks half made at once (the longest begun let go of, to be
 * begun again if it's asked for).
 */
export const MAKING = Object.freeze({ rows: 8, most: 4 });

// A camp's pad (metres from its middle), levelled into the ground: pitched on the flattest ground
// within FLATS.reach of its cell's middle (terrain/flats.js)
const CAMP_PAD = 10;

const VARIANTS_OF = Object.fromEntries([...new Set(TREE_KINDS.map(([kind]) => kind))].map((kind) => [kind, TREE_KINDS.flatMap(([k], variant) => (k === kind ? [variant] : []))]));

const cellAt = (v) => Math.min(CELLS - 1, Math.max(0, Math.floor(v / CELL)));
const inside = (x, y) => x >= 0 && y >= 0 && x < WORLD_SIZE && y < WORLD_SIZE;

// The bridge of those given whose deck a point (metres) is under, if any
function under(bridges, px, py) {
    return bridges.find(({ a, b, half }) => {
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const length = hypot(dx, dy);
        const along = ((px - a[0]) * dx + (py - a[1]) * dy) / length;

        return along >= 0 && along <= length && Math.abs((px - a[0]) * dy - (py - a[1]) * dx) / length <= half;
    });
}

// How far a point is from a line segment
function fromSegment(px, py, [ax, ay, bx, by]) {
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));

    return hypot(px - (ax + dx * t), py - (ay + dy * t));
}

// Roads over the land's steepest steps: a road is found its own way over a stretch where the
// plan's cells it runs through rise or fall `steep` times its grade or more from one of its points
// to the next (terrain/ways.js: in hairpins up the slope, from `before` points before it to
// `after` after it, within `room` metres of them)
const CLIMBS = Object.freeze({ steep: 6, before: 3, after: 2, room: 128 });

// A road's line (`points`, through its cells' middles, rounded) with any stretch too steep for its
// kind (GRADE) found its own way over (CLIMBS)
function climbing(plan, points, kind) {
    const grade = GRADE[kind];
    const rise = ([x, y]) => metresOf(plan.height[cellAt(y) * CELLS + cellAt(x)]);
    const stretches = [];

    for (let k = 1; k < points.length; k++) {
        const run = hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]) || 1;

        if (Math.abs(rise(points[k]) - rise(points[k - 1])) / run >= grade * CLIMBS.steep) {
            const [a, b] = [Math.max(0, k - CLIMBS.before), Math.min(points.length - 1, k + CLIMBS.after)];

            if (stretches.length && a <= stretches.at(-1)[1]) {
                stretches.at(-1)[1] = b;
            } else {
                stretches.push([a, b]);
            }
        }
    }

    // (From the last, so the earlier stretches' points stay where they were)
    let line = points;

    for (const [a, b] of stretches.reverse()) {
        const among = line.slice(a, b + 1);
        const box = [
            Math.max(0, Math.min(...among.map(([x]) => x)) - CLIMBS.room),
            Math.max(0, Math.min(...among.map(([, y]) => y)) - CLIMBS.room),
            Math.min(WORLD_SIZE - 1, Math.max(...among.map(([x]) => x)) + CLIMBS.room),
            Math.min(WORLD_SIZE - 1, Math.max(...among.map(([, y]) => y)) + CLIMBS.room),
        ];
        // (Found from its northern end, or western if they're level, whichever way the road runs:
        // roads sharing a stretch, one up it and one down, share its way too)
        const [from, to] = [line[a], line[b]];
        const way = from[1] < to[1] || (from[1] === to[1] && from[0] <= to[0]) ? wayOver(plan, from, to, { grade, box }) : wayOver(plan, to, from, { grade, box })?.reverse();

        if (way) {
            line = [...line.slice(0, a), ...rounded(way), ...line.slice(b + 1)];
        }
    }

    return line;
}

// A line through cells' middles, rounded at its corners (twice cut in, keeping its ends)
function smooth(points) {
    let line = points;

    for (let pass = 0; pass < 2 && line.length > 2; pass++) {
        const next = [line[0]];

        for (let k = 0; k < line.length - 1; k++) {
            const [[ax, ay], [bx, by]] = [line[k], line[k + 1]];

            next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
        }

        next.push(line.at(-1));
        line = next;
    }

    return line;
}

// A road's line ({ points, kind, ... }) listed by the chunks its segments come near, as far as
// its shoulders can reach ([ax, ay, bx, by, kind, line, joined, which of its planned segments it
// is: the ground follows the road along them])
function lay(byChunk, line) {
    const { points, kind } = line;

    for (let k = 0; k < points.length - 1; k++) {
        const segment = [...points[k], ...points[k + 1], kind, line, false, k];
        const pad = ROAD_HALF[kind] + ROAD.most + 1;
        const [cx0, cx1] = [Math.floor((Math.min(segment[0], segment[2]) - pad) / CHUNK), Math.floor((Math.max(segment[0], segment[2]) + pad) / CHUNK)];
        const [cy0, cy1] = [Math.floor((Math.min(segment[1], segment[3]) - pad) / CHUNK), Math.floor((Math.max(segment[1], segment[3]) + pad) / CHUNK)];

        for (let cy = cy0; cy <= cy1; cy++) {
            for (let cx = cx0; cx <= cx1; cx++) {
                const key = cy * CHUNKS + cx;

                if (!byChunk.has(key)) {
                    byChunk.set(key, []);
                }

                byChunk.get(key).push(segment);
            }
        }
    }
}

/**
 * The world outside, on 1-metre squares, made a chunk at a time: a map (as the battle reads maps:
 * grid.js) whose squares are its `squares`.
 */
export class Overworld {
    /**
     * Whether the few chunks read last (RECENT) are found again with nothing moved, their place
     * among those kept (the longest unused is the first let go) brought up to date only once
     * another takes theirs or the order's wanted, as it always is; or each chunk read that isn't
     * the very last is moved to the end of them there and then, as it was: only for the tests
     * that check the chunks are kept and let go in the same order either way
     * (generated/multiplayer_scaling_plan.md 1-28).
     */
    static recently = true;

    /**
     * @param {object} options
     * @param {object} options.plan - The world plan (worldplan/plan.js planWorld).
     * @param {object} options.stamp - The town set into it: { at: [x, y] (its north-west square),
     *   width, height, blocked, opaque, ground, standing (its rows), yards (layoutTown's, in the
     *   world's metres), trunks ([{ x, y }]: its trees'), props (its pieces that are: both in the
     *   world's metres), middle and radius (its edge's), market (its market's middle: [x, y],
     *   the world's metres) }.
     * @param {object} options.start - The plan's settlement the town stands for.
     */
    constructor({ plan, stamp, start }) {
        this.id = "town";
        this.name = w`The world`;
        this.width = WORLD_SIZE;
        this.height = WORLD_SIZE;
        this.origin = MAP_ORIGINS.town;
        this.plan = plan;
        this.stamp = stamp;
        this.start = start;
        this.chunks = new Map();
        this.waters = watersOf(plan);
        this.last = null;

        // The chunks read last that are made (RECENT at most, the last read first: `last` is
        // the first of them, if there are any): each used since everything before it in
        // `chunks`, which has them where they were when they came in here (#settle)
        this.recent = [];

        /** How many chunks are kept once made (keep): KEEP, or more. */
        this.kept = KEEP;

        /** How many chunks it's made, in all: counted, as a navigation's tiles baked are (navigation.js baked). */
        this.chunksMade = 0;

        // The chunks being made a piece at a time (chunkWithin), by key: each one's making, to be
        // carried on
        this.making = new Map();

        /** The fortifications standing (setForts): by id, { kind, box (footprintOf's squares) }. */
        this.forts = new Map();

        /** What's fallen across the way (setObstacles: core/director.js OBSTACLES): by id, { box (its squares) }. */
        this.obstacles = new Map();

        /**
         * The armies' camps' stockades standing (setStockades): by the camp's id, { key (what
         * it's made from), box (its squares), cleared (with the ground round it), clearing (as
         * the trees keep clear of it: { at, radius }), wall, walk, stairs (squares: [[x, y],
         * ...]), trodden (boxes of squares), stockade (stockade.js stockadeOf's), decks (its
         * walkway's and stairs' decks, once they're wanted: #decksOf) }.
         */
        this.stockades = new Map();

        // The places trees keep clear of: the settlements (but the town, which is set in), the
        // sites, the camps, the arches of rock (arches.js: their own room round them) and the
        // aqueducts' piers
        // (Each people's castle and special places, set down as the world near them is made:
        // their clearings growing to their size, where they're set)
        // (Those a trail goes up to facing the way it comes: the trails are made below, before any
        // site is set down)
        this.sites = new Sites(plan, { landAt: (x, y) => this.landAt(x, y), clearing: CLEAR_OF_PLACES, facingOf: (site) => this.trails.facingOf(site), onSet: (set) => this.#enterSite(set) });
        this.arches = archesOf(plan);
        this.aqueducts = aqueductsOf(plan);
        // (The great lone trees, worked out now as the world's made, not as the first chunk is)
        this.loneTrees = loneTreesOf(plan);
        this.clearings = [
            ...plan.places.filter((place) => place !== start).map(({ at, radius }) => ({ at, radius: radius + CLEAR_OF_PLACES })),
            ...plan.sites.map(({ id }) => this.sites.clearings.get(id)),
            ...this.arches.map((arch) => ({ at: [arch.x, arch.y], radius: roomOf(arch) + ARCH_ROOM })),
            ...this.aqueducts.flatMap(({ piers }) => piers.map(({ x, y }) => ({ at: [x, y], radius: PIER_ROOM }))),
        ];
        // (The camps' own, where each is pitched: found as the world near it is made, campsNear)
        this.campSpots = new Map();
        // (The lizard folk's lagoons, by the town's or the place's pad id, each worked out once:
        // #lagoonOf; and the plank walks over them whose middles are in each chunk, by its key)
        this.lagoons = new Map();
        this.walked = new Map();
        // The other settlements, laid out as the world near them is made (their roads then joined
        // to their streets' ends: roads to them wait for that, `waiting`, by place)
        this.waiting = new Map();
        this.settlements = new Settlements(plan, {
            skip: start,
            landAt: (x, y) => this.landAt(x, y),
            onLaid: (settlement) => {
                settlement.bridges = this.#streetBridges(settlement);
                this.#join(settlement);
                this.#enter(settlement);
            },
        });
        // (The towns' fingerposts by their roads out, signposts.js: the squares each stands on.
        // The town's own raised once its roads are laid, the others' as each is laid out)
        this.fingerposts = new Set();
        this.roads = this.#layRoads();
        this.startPost = this.#raisePost(start, this.startRoads, this.stamp.at);

        if (this.startPost) {
            this.stamp.props?.push({ ...this.startPost, x: this.startPost.x + this.stamp.at[0], y: this.startPost.y + this.stamp.at[1] });
        }
        this.bridges = new Map();

        // The trails up into the hills, from the roads as planned, keeping out of the town and
        // the settlements (found as the land near each is first wanted: #roadsIn)
        const lines = new Set([...this.roads.values()].flatMap((segments) => segments.map((segment) => segment[5])));
        const keepOut = [
            [this.stamp.at[0] - 10, this.stamp.at[1] - 10, this.stamp.at[0] + this.stamp.width + 10, this.stamp.at[1] + this.stamp.height + 10],
            ...this.settlements.places.map((place) => {
                const { at: [sx, sy], size } = squareOf(place);

                return [sx - 2, sy - 2, sx + size + 2, sy + size + 2];
            }),
        ];

        this.trails = new Trails(plan, [...lines], keepOut);
        this.trailed = new Set();

        // The ground: the land's height, with the settlements, castles, places and camps on pads
        // and the roads levelled in (as planned: never the bits joined to a settlement's streets,
        // which wait on it being laid out, so it's the same whichever chunks are made first)
        this.ground = new Ground(plan, {
            padsNear: (cx, cy) => this.#padsNear(cx, cy),
            roadsNear: (cx, cy) => this.#roadsIn(cx, cy).filter((segment) => !segment[6]).map((segment) => ({ line: segment[5], k: segment[7], half: ROAD_HALF[segment[4]] })),
            settledNear: (cx, cy) => this.#padsNear(cx, cy, { settled: true }),
            sunkNear: (cx, cy) => this.#lagoonsNear(cx, cy),
        });

        const read = (layer, off) => (x, y) => {
            if (!inside(x, y)) {
                return off;
            }

            const chunk = this.chunkAt(x, y);

            return chunk[layer][(y - chunk.y0) * CHUNK + (x - chunk.x0)];
        };
        const blocked = read("blocked", 1);
        const opaque = read("opaque", 1);
        const decked = read("bridge", 0);

        /**
         * Its squares, as grid.js reads them; and which are on a deck raised over the ground
         * (`raised`: RAISED, an army's camp's walkway or a stair up to it), and which aren't seen
         * through but are seen over from one (`low`: LOW, its stakes).
         */
        this.squares = {
            width: WORLD_SIZE,
            height: WORLD_SIZE,
            blocked: (x, y) => blocked(x, y) === 1,
            opaque: (x, y) => opaque(x, y) !== 0,
            ground: read("ground", GROUND.grass),
            roomy: (x, y) => this.roomy(x, y),
            raised: (x, y) => this.stockades.size > 0 && decked(x, y) === RAISED,
            low: (x, y) => this.stockades.size > 0 && opaque(x, y) === LOW,
        };

        // (The humans' hill citadel set down at once, wherever the player is: its moat and the
        // ground it keeps clear of fields are wanted from afar)
        this.sites.settleCitadels();
    }

    /**
     * What's fallen across the way out in the wilds (core/director.js OBSTACLES; [{ id, box }]: a
     * fallen tree's or a rockslide's squares, [x0, y0, x1, y1]): those squares blocked as chunks
     * are made, and those made already that one's come down in or been cleared from let go, to be
     * made again. Returns the boxes of squares that changed, as setForts.
     */
    setObstacles(obstacles) {
        const next = new Map(obstacles.map(({ id, box }) => [id, { box: [...box] }]));
        const changed = [...[...this.obstacles].filter(([id]) => !next.has(id)), ...[...next].filter(([id]) => !this.obstacles.has(id))].map(([, { box }]) => box);

        this.obstacles = next;
        this.#remake(changed);

        return changed;
    }

    // The chunks over boxes of squares ([x0, y0, x1, y1]) let go, to be made again (and any half
    // made, chunkWithin, begun again when it's next asked for: what was made of it may have been
    // made as things stood before)
    #remake(boxes) {
        if (boxes.length) {
            this.making.clear();
        }

        for (const [x0, y0, x1, y1] of boxes) {
            this.#settle();

            for (let cy = Math.floor(y0 / CHUNK); cy <= Math.floor(y1 / CHUNK); cy++) {
                for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) {
                    this.chunks.delete(cy * CHUNKS + cx);

                    if (this.last?.cx === cx && this.last?.cy === cy) {
                        this.last = null;
                    }
                }
            }
        }
    }

    /**
     * The fortifications standing in the world (war.js forts; docs/WAR.md *Fortifications*): the
     * squares each stands over blocked as chunks are made, the ground round them cleared (CLEARING:
     * no crops, no trees), and those made already that one's gone up in or come down from let go,
     * to be made again. Returns the boxes of squares that changed ([x0, y0, x1, y1], with the
     * ground cleared round them), for what's worked out from them (the navigation mesh, what's
     * drawn) to be too.
     */
    setForts(forts) {
        const next = new Map(forts.map((fort) => [fort.id, { kind: fort.kind, box: footprintOf(fort), cleared: footprintOf(fort, CLEARING) }]));
        const changed = [...[...this.forts].filter(([id]) => !next.has(id)), ...[...next].filter(([id]) => !this.forts.has(id))].map(([, { cleared }]) => cleared);

        this.forts = next;

        this.#remake(changed);

        return changed;
    }

    /**
     * The armies' camps' stockades standing in the world (core/war/stockade.js; [{ stockade
     * (stockadeOf's), broken (its sections broken open: brokenOf) }]): the squares of each one's
     * wall blocked as chunks are made and not seen through from the ground (LOW: seen over from
     * its walkway), its walkway's and its stairs' decks raised over theirs (RAISED: walked on at
     * their height, STOCKADE.high over the ground), its gates and breaches open; its ground
     * cleared and round it (STOCKADE.clear: no crops, no trees, nothing else of the land's), its
     * street and parade ground trodden bare. Those made already that one's gone up in, come down
     * from, or been breached or mended in let go, to be made again. Returns the boxes of squares
     * that changed (with the ground cleared round them), as setForts.
     */
    setStockades(stockades) {
        const next = new Map(
            stockades.map(({ stockade, broken = [] }) => {
                const [x0, y0, x1, y1] = stockade.box;
                const clear = STOCKADE.clear;
                const { wall, walk } = squaresOf(stockade, broken);
                const [mx, my] = stockade.middle;
                const key = `${stockade.front}:${mx}:${my}:${[...broken].sort((a, b) => a - b)}`;

                // (One the same as it was kept as it was, its decks with it)
                if (this.stockades.get(stockade.id)?.key === key) {
                    return [stockade.id, this.stockades.get(stockade.id)];
                }

                return [stockade.id, { key, box: stockade.box, cleared: [x0 - clear, y0 - clear, x1 + clear, y1 + clear], clearing: { at: [mx + 0.5, my + 0.5], radius: (STOCKADE.half + clear) * Math.SQRT2 }, wall, walk, stairs: stockade.stairs.flatMap(({ squares }) => squares), trodden: stockade.trodden, stockade, decks: null }];
            }),
        );
        // (Each that's changed: where it was and where it is, once if that's the same)
        const changed = [...new Set([...this.stockades.keys(), ...next.keys()])]
            .filter((id) => this.stockades.get(id)?.key !== next.get(id)?.key)
            .flatMap((id) => [...new Set([this.stockades.get(id)?.cleared, next.get(id)?.cleared].filter(Boolean).map(String))].map((box) => box.split(",").map(Number)));

        this.stockades = next;

        this.#remake(changed);

        return changed;
    }

    /** Whether every chunk a box of squares touches has been made (and is kept). */
    made(x0, y0, x1, y1) {
        for (let cy = Math.max(0, Math.floor(y0 / CHUNK)); cy <= Math.min(CHUNKS - 1, Math.floor(y1 / CHUNK)); cy++) {
            for (let cx = Math.max(0, Math.floor(x0 / CHUNK)); cx <= Math.min(CHUNKS - 1, Math.floor(x1 / CHUNK)); cx++) {
                if (!this.chunks.has(cy * CHUNKS + cx)) {
                    return false;
                }
            }
        }

        return true;
    }

    /** The chunk a square is in (made if need be). */
    chunkAt(x, y) {
        return this.chunk(Math.floor(x / CHUNK), Math.floor(y / CHUNK));
    }

    /**
     * A chunk (cx, cy: chunks from the world's north-west corner): { cx, cy, x0, y0 (its
     * north-west square), blocked, opaque, ground, water (WET), bridge (Uint8Array, a square
     * each: under a bridge's deck), solid (blocked by what's built or stands there: the town's,
     * a settlement's or a place's buildings and walls, a feature; not water, a cliff or a tree,
     * whose trunk stands at its point), built (in the town, a settlement or a place, its own
     * squares'), trees ([{ x, y (a trunk's point, where four squares meet),
     * variant, size, turn }]), bridges (those whose middles are in it: [{ a, b ([x, y] metres:
     * its deck's ends, along the road), half (its deck's half-width) }]), walks (the plank walks
     * over a settlement's lagoon whose middles are in it, the same way), town (whether the town's
     * in it) }.
     */
    chunk(cx, cy) {
        const last = this.last;

        if (last && last.cx === cx && last.cy === cy) {
            return last;
        }

        const recent = this.recent;

        // (One of the few read last: the last read now, and nothing else moved)
        for (let k = 1; k < recent.length; k++) {
            const one = recent[k];

            if (one.cx === cx && one.cy === cy) {
                recent.copyWithin(1, 0, k);
                recent[0] = one;
                this.last = one;

                return one;
            }
        }

        const key = cy * CHUNKS + cx;
        let chunk = this.chunks.get(key);

        if (chunk && Overworld.recently) {
            // (Among the few read last, the first of them; the one of them read longest ago
            // put where it belongs among the rest: after all of them, the most recently used last)
            if (recent.length >= RECENT) {
                this.#put(recent.pop());
            }

            recent.unshift(chunk);
            this.last = chunk;

            return chunk;
        }

        if (chunk) {
            // (Most recently used last, for letting go of the oldest)
            this.chunks.delete(key);
        } else {
            // (One half made, chunkWithin, finished here and now: the same chunk either way)
            const making = this.making.get(key) ?? this.#making(cx, cy);

            this.making.delete(key);

            let step = making.next();

            while (!step.done) {
                step = making.next();
            }

            chunk = step.value;
            this.chunksMade++;
            this.#settle();
            this.#letGo();
        }

        this.chunks.set(key, chunk);
        this.last = chunk;

        return chunk;
    }

    // The few chunks read last put where they belong among those kept: after the rest, the one
    // read last of all at the end (before the order's read or changed: one let go, one made, one
    // marked as wanted)
    #settle() {
        const recent = this.recent;

        for (let k = recent.length - 1; k >= 0; k--) {
            this.#put(recent[k]);
        }

        recent.length = 0;
    }

    // A chunk kept put last among those kept, the most recently used (if it's still kept)
    #put(chunk) {
        const key = chunk.cy * CHUNKS + chunk.cx;

        if (this.chunks.get(key) === chunk) {
            this.chunks.delete(key);
            this.chunks.set(key, chunk);
        }
    }

    /** The chunks kept (their keys, cy * CHUNKS + cx), the longest unused first: the order they'd be let go in. */
    order() {
        const recent = new Set(this.recent);

        return [...[...this.chunks].filter(([, chunk]) => !recent.has(chunk)).map(([key]) => key), ...this.recent.map(({ cx, cy }) => cy * CHUNKS + cx).reverse()];
    }

    // The chunk longest unused let go of, with as many kept as are to be (keep)
    #letGo() {
        while (this.chunks.size >= this.kept) {
            this.chunks.delete(this.chunks.keys().next().value);
        }
    }

    /**
     * A chunk made a piece at a time, for whoever makes the world ahead of need between the
     * world's steps or a page's frames (server/ahead.js, app/game.js): a piece of its making at
     * the least each time it's asked for, and more until `clock()` (ms) reaches `until`. Returns
     * the chunk once it's made (kept, as chunk keeps it; at once, if it was), else null: asked
     * again, it's carried on from where it was left. Asked for whole meanwhile (chunk), it's
     * finished there and then. The chunk is the same however it was made: nothing of a chunk
     * hangs on which others were made before it, or between its pieces.
     */
    chunkWithin(cx, cy, until, clock = () => performance.now()) {
        const key = cy * CHUNKS + cx;

        if (this.chunks.has(key)) {
            return this.chunk(cx, cy);
        }

        let making = this.making.get(key);

        if (!making) {
            // (No more than a few half made at once: the longest begun let go of)
            while (this.making.size >= MAKING.most) {
                this.making.delete(this.making.keys().next().value);
            }

            making = this.#making(cx, cy);
            this.making.set(key, making);
        }

        for (;;) {
            const step = making.next();

            if (step.done) {
                this.making.delete(key);
                this.chunksMade++;
                this.#settle();
                this.#letGo();
                this.chunks.set(key, step.value);

                return step.value;
            }

            if (clock() >= until) {
                return null;
            }
        }
    }

    /**
     * Whether a chunk's made (and kept); and if it is, it and its ground are marked as used just
     * now, the last to be let go: for whoever keeps the chunks its players need made (server/
     * ahead.js). A chunk a player's standing three chunks from is never read by the world's
     * steps, and without this it would be the first let go as another's made.
     */
    wanted(cx, cy) {
        const key = cy * CHUNKS + cx;
        const chunk = this.chunks.get(key);

        if (!chunk) {
            return false;
        }

        this.#settle();
        this.chunks.delete(key);
        this.chunks.set(key, chunk);
        this.ground.touch(cx, cy);

        return true;
    }

    /**
     * Keep as many chunks once made as this (never fewer than KEEP): a world server's, as its
     * players come and go (server/ahead.js). Its ground keeps as many chunks' heights
     * (terrain/ground.js). Fewer than are kept now, the longest unused are let go.
     */
    keep(most) {
        this.kept = Math.max(KEEP, Math.floor(most) || 0);
        this.ground.keep(this.kept);
        this.#settle();

        while (this.chunks.size > this.kept) {
            const oldest = this.chunks.keys().next().value;

            if (this.last && this.last.cy * CHUNKS + this.last.cx === oldest) {
                this.last = null;
            }

            this.chunks.delete(oldest);
        }
    }

    /** The land (BIOMES id) at a point (metres). */
    biomeAt(x, y) {
        return BIOMES[this.plan.biome[cellAt(y) * CELLS + cellAt(x)]].id;
    }

    /**
     * Whose homeland a square is (a people's id: the plan's territory, as it was first claimed,
     * whoever holds it now), or null in the wild between them.
     */
    homeAt(x, y) {
        const owner = this.plan.territory[cellAt(y) * CELLS + cellAt(x)];

        return owner ? RACES[owner - 1].id : null;
    }

    /**
     * Keep the buildings that can be gone into (insides.js Interiors) told of each settlement's as
     * it's laid out (and of those laid out already).
     */
    attach(interiors) {
        this.interiors = interiors;

        for (const settlement of this.settlements.laid.values()) {
            this.#enter(settlement);
        }

        for (const set of this.sites.set.values()) {
            if (set) {
                this.#enterSite(set);
            }
        }
    }

    // A site that can be gone into, added to the interiors as it's set down: a cave, the dragon's
    // lair, a broken watchtower by its own way in; the humans' abbey and manor as the church and
    // the keep they're built as (insides.js add: "Galingdale Abbey"), by the key `site:` and its id
    #enterSite(set) {
        if (set.entrance?.inside) {
            this.interiors?.addSite(set);
        } else if (set.entrance?.building) {
            const { kind, name, race } = set.site;

            this.interiors?.add({ ...set.pieces[0], id: set.site.id }, { place: "site", name: name ? `${name} ${kind[0].toUpperCase()}${kind.slice(1)}` : null, people: race ?? "human" });
        }
    }

    // A settlement's buildings that can be gone into, added to the interiors
    #enter(settlement) {
        // (Each drawn in a slot of its own by its place's number in the plan and its own among
        // its place's landmarks, whichever were made before it: insides.js INSIDE_SLOTS)
        const place = this.plan?.places.findIndex(({ id }) => id === settlement.place.id) ?? -1;
        let ordinal = 0;

        for (const piece of settlement.town.pieces) {
            if (piece.kind === "landmark") {
                this.interiors?.add(piece, { origin: settlement.at, place: settlement.place.id, people: settlement.place.race, slot: placeSlot(place, ordinal++) });
            }
        }
    }

    /**
     * Whether a square is in a town or settlement (inside its edge, or on its streets, buildings
     * or yards), not out in its fields or the land.
     */
    settled(x, y) {
        const { middle, radius } = this.stamp;

        if (middle && this.inTown(x, y) && hypot(x + 0.5 - middle[0], y + 0.5 - middle[1]) < radius) {
            return true;
        }

        const settlement = this.settlements.at(x, y);

        return Boolean(settlement && this.settlements.squareAt(settlement, x, y));
    }

    /** Whether a square is in the town. */
    inTown(x, y) {
        const { at, width, height } = this.stamp;

        return x >= at[0] && y >= at[1] && x < at[0] + width && y < at[1] + height;
    }

    /**
     * How high the ground stands at a point (metres): levelled where it's built on and along the
     * roads; on a bridge, its deck (terrain/ground.js); over a lagoon, the deck of a plank walk
     * over it, out to its edges (walked to them: navigation/tiles.js), not only on the squares
     * whose middles it's over; and a bridge's too, on a square next to one under it (a deck
     * running across the squares reaches over corners of some whose middles it doesn't: a stone
     * bridge's ramps, up over the banks, as the mesh has them).
     */
    heightAt(x, y) {
        const [px, py] = [Math.floor(x), Math.floor(y)];

        const chunk = inside(px, py) ? this.chunkAt(px, py) : null;
        const k = chunk ? (py - chunk.y0) * CHUNK + (px - chunk.x0) : -1;

        // (An army's camp's walkway or a stair up to it: its deck, on its own squares; a stair's
        // as far along it as the point is)
        if (chunk?.bridge[k] === RAISED) {
            const deck = this.#raisedAt(px, py);

            if (deck) {
                const [dx, dy] = [deck.b[0] - deck.a[0], deck.b[1] - deck.a[1]];

                return this.deckOf(deck, ((x - deck.a[0]) * dx + (y - deck.a[1]) * dy) / (dx * dx + dy * dy));
            }
        }

        if (chunk?.bridge[k] || (chunk?.water[k] && chunk.built[k]) || (chunk && this.#byBridge(px, py, chunk))) {
            const deck = this.#deckAt(x, y, chunk.bridge[k] ? DECK_GROW : 0);

            if (deck !== null) {
                return deck;
            }
        }

        return this.ground.heightAt(x, y);
    }

    // Whether any of the eight squares round a square (in `chunk`) is under a bridge's deck (or a
    // citadel's: not a deck RAISED on its own squares)
    #byBridge(px, py, chunk) {
        for (let y = py - 1; y <= py + 1; y++) {
            for (let x = px - 1; x <= px + 1; x++) {
                const own = x >= chunk.x0 && y >= chunk.y0 && x < chunk.x0 + CHUNK && y < chunk.y0 + CHUNK ? chunk : inside(x, y) ? this.chunkAt(x, y) : null;

                if (own?.bridge[(y - own.y0) * CHUNK + (x - own.x0)] === 1) {
                    return true;
                }
            }
        }

        return false;
    }

    // A bridge's deck's height at a point on it (or a citadel's deck's), or a plank walk's, or
    // null if the point's on none; on it means within `grow` metres of its ends and its edges
    #deckAt(x, y, grow = DECK_GROW) {
        const [cx, cy] = [Math.floor(x / CHUNK), Math.floor(y / CHUNK)];
        const on = ({ a, b, half }) => {
            const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
            const length = hypot(dx, dy);
            const along = ((x - a[0]) * dx + (y - a[1]) * dy) / length;

            return along >= -grow && along <= length + grow && Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / length <= half + grow ? along / length : null;
        };

        for (const bridge of [...this.#bridgesNear(cx, cy), ...this.#streetBridgesNear(cx, cy), ...this.sites.decksNear(cx, cy)]) {
            const t = on(bridge);

            if (t !== null) {
                return this.deckOf(bridge, t);
            }
        }

        // (Or a plank walk over a lagoon: its deck level, as the town's ground round it)
        for (let ny = cy - 1; ny <= cy + 1; ny++) {
            for (let nx = cx - 1; nx <= cx + 1; nx++) {
                for (const walk of nx >= 0 && ny >= 0 && nx < CHUNKS && ny < CHUNKS ? this.#walksIn(nx, ny) : []) {
                    if (on(walk) !== null) {
                        return walk.level;
                    }
                }
            }
        }

        return null;
    }

    // The deck RAISED on a square (an army's camp's walkway's or a stair's: #decksOf), or null
    #raisedAt(x, y) {
        for (const stockade of this.stockades.values()) {
            const [x0, y0, x1, y1] = stockade.box;

            if (x >= x0 && y >= y0 && x <= x1 && y <= y1) {
                return this.#decksOf(stockade).squares.get(y * WORLD_SIZE + x) ?? null;
            }
        }

        return null;
    }

    // A stockade's decks (setStockades), worked out the first time they're wanted: its walkway's,
    // one a square, level at STOCKADE.high over the ground at its middle (as it's drawn); and its
    // stairs', each from the ground at its foot up to the walkway's height beside its top: { a, b
    // ([x, y] metres), half, from, to }, as a citadel's (deckOf), and by the squares they're on
    // (`squares`: by y * WORLD_SIZE + x)
    #decksOf(entry) {
        if (!entry.decks) {
            const ground = (x, y) => this.ground.heightAt(x, y);
            const walk = entry.walk.map(([x, y]) => {
                const high = ground(x + 0.5, y + 0.5) + STOCKADE.high;

                return { square: [x, y], deck: { a: [x, y + 0.5], b: [x + 1, y + 0.5], half: 0.5, from: high, to: high } };
            });
            const stairs = entry.stockade.stairs.map(({ squares, foot, top, onto }) => {
                const [ox, oy] = onto[onto.length - 1];

                return { squares, deck: { a: [...foot], b: [...top], half: 0.5, from: ground(...foot), to: ground(ox + 0.5, oy + 0.5) + STOCKADE.high } };
            });
            const squares = new Map();

            for (const { square: [x, y], deck } of walk) {
                squares.set(y * WORLD_SIZE + x, deck);
            }

            for (const { squares: under, deck } of stairs) {
                for (const [x, y] of under) {
                    squares.set(y * WORLD_SIZE + x, deck);
                }
            }

            entry.decks = { all: [...walk, ...stairs].map(({ deck }) => deck), squares };
        }

        return entry.decks;
    }

    // The decks RAISED on the squares of the armies' camps' stockades reaching into a chunk
    #raisedNear(cx, cy) {
        const [x0, y0] = [cx * CHUNK, cy * CHUNK];
        const found = [];

        for (const stockade of this.stockades.values()) {
            const [bx0, by0, bx1, by1] = stockade.box;

            if (bx1 >= x0 && by1 >= y0 && bx0 < x0 + CHUNK && by0 < y0 + CHUNK) {
                found.push(...this.#decksOf(stockade).all.filter(({ a, b }) => Math.max(a[0], b[0]) + 0.5 >= x0 && Math.min(a[0], b[0]) - 0.5 < x0 + CHUNK && Math.max(a[1], b[1]) + 0.5 >= y0 && Math.min(a[1], b[1]) - 0.5 < y0 + CHUNK));
            }
        }

        return found;
    }

    /**
     * A bridge's deck's height (metres) a way `t` along it (0 at its end `a`, 1 at `b`): from the
     * ground at one end to the other's, arched to at least a metre over the river under its
     * middle; a stone bridge's level over the river, high enough for its arches, up a ramp from
     * each end. A citadel's deck (sites.js decksNear) from its height at one end to the other's.
     */
    deckOf({ a, b, stone = false, kind = "road", ramps = null, from, to }, t) {
        const along = Math.min(1, Math.max(0, t));

        if (from !== undefined) {
            return from + (to - from) * along;
        }

        const [ha, hb] = [this.ground.heightAt(...a), this.ground.heightAt(...b)];
        const river = this.waters.river((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 20);

        // A stone bridge: level over the river (high enough for its arches, and no lower than
        // halfway between its ends), up a straight ramp from each end to the river's edge
        if (stone) {
            const length = hypot(b[0] - a[0], b[1] - a[1]);
            const top = Math.max(river ? river.surface + BRIDGE.stone.over[kind] : -Infinity, (ha + hb) / 2);
            const [up, down] = [ramps[0] / length, 1 - ramps[1] / length];

            return along < up ? ha + ((top - ha) * along) / up : along > down ? hb + ((top - hb) * (1 - along)) / (1 - down) : top;
        }

        const least = river ? river.surface + 1 : -Infinity;
        const lift = Math.max(0, least - (ha + hb) / 2) * 4 * along * (1 - along);

        return ha + (hb - ha) * along + lift;
    }

    /**
     * Whether a square's ground is steep (30 degrees or more, by its slope as a whole:
     * terrain/height.js slopeClass), and none of it a road, a bridge or built on, which are
     * levelled or graded. Going up it is slow (battle.js CLIMB).
     */
    steepAt(x, y) {
        if (!inside(x, y)) {
            return false;
        }

        const chunk = this.chunkAt(x, y);
        const k = (y - chunk.y0) * CHUNK + (x - chunk.x0);

        return chunk.slopes[k] !== SLOPE_CLASS.open && !chunk.built[k] && !chunk.bridge[k] && chunk.ground[k] !== GROUND.road;
    }

    /**
     * Whether water this deep (metres) at a point (metres) can be waded: shallow enough, and
     * (in a river) slow enough (waters.js wadeable). A river is waded only where it can be waded
     * across (a ford: not its shallows along a deep one's banks); a mountain stream is narrow
     * enough to step across wherever it's shallow enough, however fast it runs.
     */
    wades(x, y, depth) {
        const river = this.waters.river(x, y, 0);

        if (!river || river.gap > 0) {
            return wadeable(depth, 0);
        }

        return river.stream ? depth <= WADE.deepest : wadeable(Math.max(depth, river.depth), river.speed);
    }

    /**
     * The height of the water's surface at a point (metres): a river's in its channel; out of it, a
     * lake's or the sea's wherever it's wet enough for that to stand, else the nearest river's
     * (within 24 m: `river`, if it's been looked for already), else the lake's or the sea's near,
     * else the ground's (where water's drawn, it's drawn at this). So a lake or the sea beside a
     * river higher up is never drawn at the river's height. A citadel's moat is at its own level,
     * and a lizard folk's lagoon LAGOON.below the town's ground round it (lagoons.js).
     */
    surfaceAt(x, y, river = this.waters.river(x, y, 24)) {
        // (A citadel's moat, at its own level; a lagoon, under the town's ground round it)
        const moat = this.sites.moatLevelAt(x, y) ?? this.#lagoonSurfaceAt(x, y);

        if (moat !== null) {
            return moat;
        }

        if (river && river.gap <= 0) {
            return river.surface;
        }

        const stands = stillLevelAt(this.plan, x, y);

        if (stands !== null || river) {
            return stands ?? river.surface;
        }

        return stillOf(this.plan, x, y)?.level ?? this.ground.heightAt(Math.min(WORLD_SIZE - 0.01, Math.max(0, x)), Math.min(WORLD_SIZE - 0.01, Math.max(0, y)));
    }

    /**
     * Where a camp of the plan's is pitched ([x, y], metres): on the flattest ground within
     * FLATS.reach of its cell's middle, clear of the plan's roads (terrain/flats.js), the same
     * whenever it's asked for.
     */
    campAt(camp) {
        if (!this.campSpots.has(camp.id)) {
            // (Off the roads, and clear of the settlements, the sites, the arches and the piers,
            // the camp's own ground with them: further off if all near is theirs, a citadel's)
            const road = (x, y) => this.plan.road[cellAt(y) * CELLS + cellAt(x)] > 0;
            const taken = (x, y) => road(x, y) || this.clearings.some(({ at, radius }) => hypot(x - at[0], y - at[1]) < radius + CLEAR_OF_PLACES);
            const near = flatSpot(this.plan, camp.at, { avoid: taken, size: WORLD_SIZE });

            this.campSpots.set(camp.id, taken(...near) ? flatSpot(this.plan, camp.at, { avoid: taken, size: WORLD_SIZE, reach: FLATS.reach * CAMP_FARTHER }) : near);
        }

        return this.campSpots.get(camp.id);
    }

    /** Where a camp's pitched if that's been worked out (campAt), else its plan's spot. */
    campPlacedAt(camp) {
        return this.campSpots.get(camp.id) ?? camp.at;
    }

    // The camps that could be pitched within `margin` of a box (metres), wherever they're pitched
    #campsNear(x0, y0, x1, y1, margin) {
        const reach = FLATS.reach + margin;

        return this.plan.camps.filter(({ at: [x, y] }) => x > x0 - reach && x < x1 + reach && y > y0 - reach && y < y1 + reach);
    }

    // The places near a chunk that trees and the land's features keep clear of: the settlements
    // still to be built, the sites, the camps and the roaming beasts' dens, where each is
    #clearingsNear(x0, y0) {
        const near = ({ at, radius }) => at[0] > x0 - radius && at[0] < x0 + CHUNK + radius && at[1] > y0 - radius && at[1] < y0 + CHUNK + radius;
        const camps = this.#campsNear(x0, y0, x0 + CHUNK, y0 + CHUNK, CLEAR_OF_PLACES).map((camp) => ({ at: this.campAt(camp), radius: CLEAR_OF_PLACES }));
        // (The dens: core/dens.js, as much round each as DEN.ground)
        const dens = this.plan ? densOf(this.plan).map(({ at }) => ({ at, radius: DEN.ground })) : [];
        // (And the armies' camps' stockades standing: setStockades)
        const stockades = [...this.stockades.values()].map(({ clearing }) => clearing);

        return [...this.clearings, ...camps, ...dens, ...stockades].filter(near);
    }

    // The pads (terrain/ground.js) reaching into a chunk: the town, the settlements' squares, the
    // sites set down (those near this chunk and its neighbours set down first, so a site's pad is
    // the same whenever it's asked for), and the camps; or (`settled`) only the town's and the
    // settlements', setting nothing down
    #padsNear(cx, cy, { settled = false } = {}) {
        const [x0, y0, x1, y1] = [cx * CHUNK - PAD_EASE, cy * CHUNK - PAD_EASE, (cx + 1) * CHUNK + PAD_EASE, (cy + 1) * CHUNK + PAD_EASE];
        const meets = (ax0, ay0, ax1, ay1) => ax1 > x0 && ax0 < x1 && ay1 > y0 && ay0 < y1;
        const pads = [];
        const { at, width, height } = this.stamp;

        if (meets(at[0], at[1], at[0] + width, at[1] + height)) {
            pads.push({ id: "town", x0: at[0], y0: at[1], x1: at[0] + width, y1: at[1] + height, tilt: this.start?.race !== "lizard" });
        }

        for (const place of this.settlements.places) {
            const { at: [sx, sy], size } = squareOf(place);

            if (meets(sx, sy, sx + size, sy + size)) {
                // (Lying with the land, but for the lizard folk's, round their lagoons' level water)
                pads.push({ id: `place ${place.id}`, x0: sx, y0: sy, x1: sx + size, y1: sy + size, tilt: place.race !== "lizard" });
            }
        }

        // (Only the town's and the settlements', if that's all that's asked: nothing settled)
        if (settled) {
            return pads;
        }

        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (cx + dx >= 0 && cy + dy >= 0 && cx + dx < CHUNKS && cy + dy < CHUNKS) {
                    this.sites.settle(cx + dx, cy + dy);
                }
            }
        }

        for (const set of this.sites.set.values()) {
            // (Those levelled into the land: not most of those no people keeps, which lie with it;
            // a citadel's terraces one above another, the outermost first: sorted by their ids)
            for (const [k, pad] of (set?.pads ?? (set?.pad ? [set.pad] : [])).entries()) {
                const reach = pad.radius + Math.max(0, (pad.ease ?? PAD_EASE) - PAD_EASE);

                if (meets(pad.at[0] - reach, pad.at[1] - reach, pad.at[0] + reach, pad.at[1] + reach)) {
                    pads.push({ id: set.pads ? `site ${set.site.id}/${k}` : `site ${set.site.id}`, ...pad });
                }
            }
        }

        for (const camp of this.#campsNear(x0, y0, x1, y1, CAMP_PAD)) {
            const at = this.campAt(camp);

            if (meets(at[0] - CAMP_PAD, at[1] - CAMP_PAD, at[0] + CAMP_PAD, at[1] + CAMP_PAD)) {
                pads.push({ id: `camp ${camp.id}`, at, radius: CAMP_PAD });
            }
        }

        return pads;
    }

    // The pad (terrain/ground.js) a settlement's laid out on, as #padsNear has it: the town's, if
    // it's the town (null), or a place's
    #padOf(place = null) {
        if (!place) {
            const { at, width, height } = this.stamp;

            return { id: "town", x0: at[0], y0: at[1], x1: at[0] + width, y1: at[1] + height, tilt: this.start?.race !== "lizard" };
        }

        const { at: [sx, sy], size } = squareOf(place);

        return { id: `place ${place.id}`, x0: sx, y0: sy, x1: sx + size, y1: sy + size, tilt: place.race !== "lizard" };
    }

    // The lagoon (lagoons.js) of the town (null) or a place laid out, or null if it hasn't one: its
    // corner (metres), its corners each way, how deep its bed's dug at each, the squares its
    // surface lies over, and (once asked for: `level`) the town's ground round it, as its pad's
    // levelled, its walks' decks laid at that. Worked out once.
    #lagoonOf(place = null) {
        const pad = this.#padOf(place);

        if (!this.lagoons.has(pad.id)) {
            const { at, town } = place ? this.settlements.of(place) : { at: this.stamp.at, town: { water: this.stamp.water } };
            const depths = lagoonDepths(town.water);

            this.lagoons.set(
                pad.id,
                depths && {
                    x0: at[0],
                    y0: at[1],
                    width: town.water[0].length,
                    height: town.water.length,
                    across: town.water[0].length + 1,
                    down: town.water.length + 1,
                    depths,
                    near: lagoonReach(town.water),
                    pad,
                },
            );
        }

        return this.lagoons.get(pad.id);
    }

    // The town's ground round a lagoon (metres: its pad's level)
    #levelOf(lagoon) {
        lagoon.level ??= this.ground.levelOf(lagoon.pad);

        return lagoon.level;
    }

    // The lagoons near a chunk: the town's, and those of the places near it whose people have them
    // (laid out now, if they weren't), each reaching into it
    #lagoonsNear(cx, cy) {
        const [x0, y0] = [cx * CHUNK, cy * CHUNK];
        const meets = (lagoon) => lagoon && lagoon.x0 + lagoon.across - 1 >= x0 && lagoon.x0 <= x0 + CHUNK && lagoon.y0 + lagoon.down - 1 >= y0 && lagoon.y0 <= y0 + CHUNK;
        const lagoons = this.stamp.water ? [this.#lagoonOf()] : [];

        for (const place of this.settlements.near(cx, cy)) {
            if (PEOPLE_TOWNS[place.race]?.water) {
                lagoons.push(this.#lagoonOf(place));
            }
        }

        return lagoons.filter(meets);
    }

    // The surface of a lagoon's water at a point (metres: LAGOON.below the town's ground round
    // it), where it's within LAGOON.reach of its water; else null
    #lagoonSurfaceAt(x, y) {
        const [cx, cy] = [Math.floor(x / CHUNK), Math.floor(y / CHUNK)];

        if (cx < 0 || cy < 0 || cx >= CHUNKS || cy >= CHUNKS) {
            return null;
        }

        for (const lagoon of this.#lagoonsNear(cx, cy)) {
            const [i, j] = [Math.floor(x - lagoon.x0), Math.floor(y - lagoon.y0)];

            if (i >= 0 && j >= 0 && i < lagoon.width && j < lagoon.height && lagoon.near[j * lagoon.width + i]) {
                return this.#levelOf(lagoon) - LAGOON.below;
            }
        }

        return null;
    }

    // The plank walks over the lagoons whose middles are in a chunk (the town's, and each
    // settlement's near it, laid out first), each with its deck's height (`level`: the town's
    // ground round its lagoon). The same whichever chunks were made before.
    #walksIn(cx, cy) {
        const key = cy * CHUNKS + cx;

        if (!this.walked.has(key)) {
            const inChunk = ({ a, b }) => Math.floor((a[0] + b[0]) / 2 / CHUNK) === cx && Math.floor((a[1] + b[1]) / 2 / CHUNK) === cy;
            const town = (this.stamp.walks ?? []).filter(inChunk);
            const level = town.length ? this.#levelOf(this.#lagoonOf()) : 0;

            this.settlements.settle(cx, cy);
            this.walked.set(key, [
                ...town.map((walk) => ({ ...walk, level })),
                ...this.settlements.walksIn(cx, cy).map(({ place, ...walk }) => ({ ...walk, level: this.#levelOf(this.#lagoonOf(place)) })),
            ]);
        }

        return this.walked.get(key);
    }

    // --- Making a chunk ---

    // A chunk made, a piece at a time (each `yield` the end of a piece: chunk runs it to the end
    // at once, chunkWithin as far as it has time for). What it reads of the world between its
    // pieces is either the same whenever it's asked (the plan, the settlements and sites near it
    // as they're laid out and set down, which its first piece does, the ground) or, what stands
    // there by the war's doing or the wild's (the fortifications, the stockades, what's fallen
    // across the way), lets go of every chunk half made when it changes (#remake): so a chunk is
    // never made of the world at two moments, and is the same chunk however many pieces it took
    *#making(cx, cy) {
        const [x0, y0] = [cx * CHUNK, cy * CHUNK];
        const blocked = new Uint8Array(SQUARES);
        const opaque = new Uint8Array(SQUARES);
        const ground = new Uint8Array(SQUARES);
        const water = new Uint8Array(SQUARES);
        const bridge = new Uint8Array(SQUARES);
        const built = new Uint8Array(SQUARES);
        const solid = new Uint8Array(SQUARES);
        const crops = new Uint8Array(SQUARES);
        const { stamp } = this;
        const settled = this.settlements.settle(cx, cy);
        // (Their bridges, where their streets cross a river: #streetBridges; and whether any
        // water's near enough to be under their streets, the plan's cells round the chunk looked
        // at)
        const decks = this.#streetBridgesNear(cx, cy);
        const wet = settled.length > 0 && this.#wetNear(cx, cy);
        let town = false;

        this.sites.settle(cx, cy);
        yield;

        for (let j = 0; j < CHUNK; j++) {
            // (A piece: so many rows of its squares)
            if (j > 0 && j % MAKING.rows === 0) {
                yield;
            }

            for (let i = 0; i < CHUNK; i++) {
                const [x, y] = [x0 + i, y0 + j];
                const k = j * CHUNK + i;

                if (this.inTown(x, y)) {
                    const [tx, ty] = [x - stamp.at[0], y - stamp.at[1]];

                    blocked[k] = stamp.blocked[ty][tx];
                    opaque[k] = stamp.opaque[ty][tx];
                    ground[k] = stamp.ground[ty][tx];
                    water[k] = stamp.water?.[ty]?.[tx] ? WET.still : WET.none;
                    // (Over its lagoon, where it's walked, a plank walk's deck)
                    bridge[k] = water[k] && !blocked[k] ? 1 : 0;
                    built[k] = 1;
                    // (Solid where a building stands: a prop, a tree, a fence or the lagoon's
                    // water is walked round as it's drawn, by the navigation mesh)
                    solid[k] = blocked[k] && stamp.standing[ty][tx] ? 1 : 0;
                    town = true;
                    continue;
                }

                // (A settlement's streets, buildings and yards, where it has them)
                const own = settled.length ? this.#settledAt(settled, x, y) : null;

                if (own) {
                    blocked[k] = own.blocked;
                    opaque[k] = own.opaque;
                    ground[k] = own.ground;
                    water[k] = own.water ? WET.still : WET.none;
                    bridge[k] = own.water && !own.blocked ? 1 : 0;
                    built[k] = 1;
                    solid[k] = blocked[k] && own.standing ? 1 : 0;

                    // (Its streets over the land's water, out through its fields: under one of
                    // its bridges, its planks, or a stone one's cobbles, as a road's bridge; and
                    // where there's none, the water's, waded or not as the land's is)
                    if (wet && !own.blocked && !own.water) {
                        const [px, py] = [x + 0.5, y + 0.5];
                        const deck = under(decks, px, py);
                        const river = this.waters.riverAt(px, py);
                        const still = !river && stillWaterAt(this.plan, px, py) !== null;

                        if (deck || river || still) {
                            water[k] = river ? WET.river : still ? WET.still : WET.none;
                            bridge[k] = deck ? 1 : 0;
                            built[k] = 0;
                            ground[k] = deck ? (deck.stone ? GROUND.cobbles : GROUND.planks) : ground[k];
                        }
                    }

                    continue;
                }

                const land = this.landAt(x, y);
                // (Or under a settlement's bridge, reaching past its edge)
                const deck = !land.bridge && decks.length ? under(decks, x + 0.5, y + 0.5) : null;

                // (No field up against a settlement's streets, out through its fields: a verge)
                const verge = Boolean(land.crop) && settled.length > 0 && this.#byStreet(settled, x, y);

                ground[k] = deck ? (deck.stone ? GROUND.cobbles : GROUND.planks) : verge ? GROUND.grass : land.ground;
                water[k] = land.water;
                bridge[k] = land.bridge || deck ? 1 : 0;
                crops[k] = deck || verge ? 0 : (land.crop ?? 0);
                blocked[k] = land.water && !bridge[k] ? 1 : 0;

                // (A town's fingerpost by its road out: #raisePost)
                if (this.fingerposts.has(y * WORLD_SIZE + x)) {
                    blocked[k] = 1;
                    crops[k] = 0;
                }

                // (A citadel's moat: still water, too deep to wade, over a bed of mud; the ground
                // under its far side's wall and just behind it built on, seen over)
                if (this.sites.moatAt(x, y)) {
                    water[k] = WET.still;
                    ground[k] = GROUND.soil;
                    crops[k] = 0;
                    blocked[k] = 1;
                } else if (this.sites.rimAt(x, y)) {
                    crops[k] = 0;
                    blocked[k] = 1;
                    solid[k] = 1;
                }

                // (A castle's, or a people's own place's: what's built there stands on it; a
                // citadel's wards are courtyards)
                const site = this.sites.squareAt(x, y);

                if (site) {
                    blocked[k] = 1;
                    opaque[k] = 1;
                    built[k] = 1;
                    solid[k] = 1;

                    if (site.paved) {
                        ground[k] = GROUND.courtyard;
                    }
                } else if (this.sites.courtAt(x, y) !== null) {
                    // (A castle's courtyard within its walls: open ground, flagged or trodden,
                    // nothing grown; or the bare earth round a hell's camp's ring)
                    ground[k] = this.sites.courtAt(x, y);
                    crops[k] = 0;
                }

                // (Under a citadel's deck, over its moat or up a stair: walked on at the deck's
                // height, whatever's under it)
                if (this.sites.deckAt(x, y)) {
                    bridge[k] = 1;
                    blocked[k] = 0;
                    crops[k] = 0;
                }
            }
        }

        yield;

        // The ground: too steep to climb is blocked, but for roads, bridges and what's built on
        // (levelled into it)
        const { heights, slopes } = this.ground.chunk(cx, cy);

        yield;

        for (let k = 0; k < SQUARES; k++) {
            if (slopes[k] === SLOPE_CLASS.cliff && !built[k] && !bridge[k] && ground[k] !== GROUND.road) {
                blocked[k] = 1;
            } else if (water[k] && !built[k] && !bridge[k]) {
                // (Water shallow and slow enough to wade: a ford, or a lake's or the sea's
                // shallows, walked through)
                const [i, j] = [k % CHUNK, Math.floor(k / CHUNK)];
                const c = j * CORNERS + i;
                const depth = this.surfaceAt(x0 + i + 0.5, y0 + j + 0.5) - Math.min(heights[c], heights[c + 1], heights[c + CORNERS], heights[c + CORNERS + 1]);

                // (Never a citadel's moat, even where its squares run on in under its far side's
                // wall, the glacis over its water there)
                blocked[k] = !this.sites.moatAt(x0 + i, y0 + j) && this.wades(x0 + i + 0.5, y0 + j + 0.5, depth) ? 0 : 1;
            }
        }

        const inChunk = ({ a, b }) => Math.floor((a[0] + b[0]) / 2 / CHUNK) === cx && Math.floor((a[1] + b[1]) / 2 / CHUNK) === cy;
        const bridges = [...this.#bridgesNear(cx, cy), ...this.#streetBridgesNear(cx, cy)].filter(inChunk);
        // (And the plank walks over a lagoon, the lizard folk's: the town's, and each settlement's)
        const walks = this.#walksIn(cx, cy);
        const chunk = { cx, cy, x0, y0, blocked, opaque, ground, water, bridge, solid, built, crops, heights, slopes, trees: [], bridges, walks, town };

        yield;
        this.#plant(chunk);
        yield;
        chunk.features = this.#features(chunk);
        yield;

        // The sites' own trees (a graveyard's yew): each one's trunk fills the four squares round
        // its point, as a planted tree's does, in this chunk or the next (a tree is in the chunk
        // its point's in)
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                for (const tree of this.sites?.treesIn(cx + dx, cy + dy) ?? []) {
                    const [x, y] = [Math.round(tree.x), Math.round(tree.y)];

                    for (const [sx, sy] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) {
                        if (sx >= x0 && sy >= y0 && sx < x0 + CHUNK && sy < y0 + CHUNK) {
                            blocked[(sy - y0) * CHUNK + (sx - x0)] = 1;
                            opaque[(sy - y0) * CHUNK + (sx - x0)] = 1;
                        }
                    }
                }
            }
        }

        // The settlements' own trees (their squares are blocked already), and the sites'
        for (const piece of [...this.settlements.piecesIn(cx, cy).filter(({ kind }) => kind === "tree"), ...(this.sites?.treesIn(cx, cy) ?? [])]) {
            const random = createRandom(Math.round(piece.x * 73 + piece.y * 37));

            chunk.trees.push({ x: Math.round(piece.x), y: Math.round(piece.y), variant: piece.variant, size: random.range(0.85, 1.05), turn: random.next() * Math.PI * 2 });
        }

        // What's fallen across the way in it (setObstacles): over its squares (put where they were
        // free: host.js #putObstacle), a feature of the land's, seen over
        for (const { box: [ox0, oy0, ox1, oy1] } of this.obstacles.values()) {
            if (ox1 < x0 || oy1 < y0 || ox0 >= x0 + CHUNK || oy0 >= y0 + CHUNK) {
                continue;
            }

            for (let y = Math.max(oy0, y0); y <= Math.min(oy1, y0 + CHUNK - 1); y++) {
                for (let x = Math.max(ox0, x0); x <= Math.min(ox1, x0 + CHUNK - 1); x++) {
                    blocked[(y - y0) * CHUNK + (x - x0)] = 1;
                    solid[(y - y0) * CHUNK + (x - x0)] = 1;
                }
            }
        }

        // The fortifications standing in it (setForts), over their squares; the ground round them
        // cleared, no crops and no tree growing there
        if (this.forts.size) {
            const forts = [...this.forts.values()];
            const under = (x, y) => forts.some(({ cleared: [fx0, fy0, fx1, fy1] }) => x >= fx0 && y >= fy0 && x <= fx1 && y <= fy1);
            const within = ([fx0, fy0, fx1, fy1], each) => {
                for (let y = Math.max(fy0, y0); y <= Math.min(fy1, y0 + CHUNK - 1); y++) {
                    for (let x = Math.max(fx0, x0); x <= Math.min(fx1, x0 + CHUNK - 1); x++) {
                        each((y - y0) * CHUNK + (x - x0));
                    }
                }
            };

            for (const { box, cleared } of forts) {
                within(cleared, (k) => {
                    crops[k] = 0;
                    ground[k] = ground[k] === GROUND.soil ? GROUND.grass : ground[k];
                });
                within(box, (k) => {
                    blocked[k] = 1;
                    solid[k] = 1;
                });
            }

            chunk.trees = chunk.trees.filter(({ x, y }) => ![[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].some(([sx, sy]) => under(sx, sy)));
        }

        // The armies' camps' stockades standing in it (setStockades): the ground within and round
        // each cleared (the trees and the land's features kept clear of it as they're made), its
        // street and parade ground trodden bare, its wall over its squares and not seen through
        // but from its walkway (LOW), its walkway's and stairs' decks raised over their own
        for (const { cleared, wall, walk, stairs, trodden } of this.stockades.values()) {
            const [sx0, sy0, sx1, sy1] = cleared;

            if (sx1 < x0 || sy1 < y0 || sx0 >= x0 + CHUNK || sy0 >= y0 + CHUNK) {
                continue;
            }

            const inChunk = ([x, y]) => x >= x0 && y >= y0 && x < x0 + CHUNK && y < y0 + CHUNK;
            const each = ([bx0, by0, bx1, by1], visit) => {
                for (let y = Math.max(by0, y0); y <= Math.min(by1, y0 + CHUNK - 1); y++) {
                    for (let x = Math.max(bx0, x0); x <= Math.min(bx1, x0 + CHUNK - 1); x++) {
                        visit((y - y0) * CHUNK + (x - x0));
                    }
                }
            };

            each(cleared, (k) => {
                crops[k] = 0;
                ground[k] = ground[k] === GROUND.soil ? GROUND.grass : ground[k];
            });

            // (Not where the land's own blocks the way, or there's water: trodden over, it would
            // be walked)
            for (const box of trodden) {
                each(box, (k) => {
                    ground[k] = blocked[k] || water[k] || bridge[k] ? ground[k] : GROUND.road;
                });
            }

            for (const square of wall.filter(inChunk)) {
                const k = (square[1] - y0) * CHUNK + (square[0] - x0);

                blocked[k] = 1;
                solid[k] = 1;
                opaque[k] = LOW;
            }

            for (const square of [...walk, ...stairs].filter(inChunk)) {
                const k = (square[1] - y0) * CHUNK + (square[0] - x0);

                bridge[k] = RAISED;
                blocked[k] = 0;
                solid[k] = 0;
                opaque[k] = 0;
            }
        }

        return chunk;
    }

    // What a laid-out settlement near has on a square (settlements.js squareAt), or null
    #settledAt(settled, x, y) {
        for (const settlement of settled) {
            const own = this.settlements.squareAt(settlement, x, y);

            if (own) {
                return own;
            }
        }

        return null;
    }

    // Whether a square is within a verge's width (VERGE, between their nearest edges) of one of
    // the settlements' streets (laid out, `settled`), where its fields leave off
    #byStreet(settled, x, y) {
        const reach = Math.ceil(VERGE) + 1;
        const apart = (d) => Math.max(0, Math.abs(d) - 1);

        for (const { at, size, town } of settled) {
            const [i, j] = [x - at[0], y - at[1]];

            if (i < -reach || j < -reach || i >= size + reach || j >= size + reach) {
                continue;
            }

            for (let dj = -reach; dj <= reach; dj++) {
                for (let di = -reach; di <= reach; di++) {
                    const street = town.ground[j + dj]?.[i + di];

                    if ((street === GROUND.road || street === GROUND.cobbles) && apart(di) * apart(di) + apart(dj) * apart(dj) < VERGE * VERGE) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    // Join the roads waiting on a settlement just laid out to its streets' ends: each from the end
    // nearest where it comes in (those chunks aren't made yet: they're within a chunk of it)
    #join(settlement) {
        const exits = settlement.town.exits.map(([x, y]) => [x + settlement.at[0], y + settlement.at[1]]);
        // (Each from its edge out, for its fingerpost)
        const out = [];

        for (const line of this.waiting.get(settlement.place.id) ?? []) {
            const end = line.ends[settlement.place.id];
            const from = end === "start" ? line.points[0] : line.points.at(-1);

            if (!exits.length) {
                continue;
            }

            const exit = exits.reduce((best, e) => (hypot(e[0] - from[0], e[1] - from[1]) < hypot(best[0] - from[0], best[1] - from[1]) ? e : best));

            if (end === "start") {
                line.points.unshift(exit);
            } else {
                line.points.push(exit);
            }

            this.#index(line, end === "start" ? [exit, from] : [from, exit]);
            out.push({ kind: line.kind, points: end === "start" ? line.points : [...line.points].reverse() });
        }

        this.waiting.delete(settlement.place.id);
        this.#raisePost(settlement.place, out, settlement.at, settlement.town.pieces);
    }

    // A town's fingerpost (signposts.js), beside its main road out (of `roads`: [{ kind, points
    // from the edge of its ground out }]; or, with no room by it, the next biggest) past the edge
    // of its ground, on squares clear of every settlement's, the water and its roads, and the
    // roads as planned (not what's laid as the world's made, the trails and the roads' joins to
    // the other settlements, so that it's the same whichever's made first): added to its
    // layout's pieces (if given: `origin` its north-west corner), its squares blocked as the
    // world's made. The piece, or null
    #raisePost(place, roads, origin, pieces = null) {
        if (!SIGNED.includes(place.kind)) {
            return null;
        }

        const off = (px, py, segment, kind) => fromSegment(px, py, segment) > ROAD_HALF[kind] + 0.5;
        const clear = (px, py) =>
            roads.every(({ kind, points }) => points.every((point, k) => k === 0 || off(px, py, [...points[k - 1], ...point], kind))) &&
            (this.roads.get(Math.floor(py / CHUNK) * CHUNKS + Math.floor(px / CHUNK)) ?? []).every((segment) => segment[6] || segment[4] === "path" || off(px, py, segment, segment[4]));
        const settled = (i, j) =>
            this.settlements.near(Math.floor(i / CHUNK), Math.floor(j / CHUNK)).some((each) => {
                const { at, size } = squareOf(each);

                return i >= at[0] && j >= at[1] && i < at[0] + size && j < at[1] + size;
            });
        const free = (i, j) => {
            const [px, py] = [i + 0.5, j + 0.5];

            return inside(i, j) && !this.inTown(i, j) && !settled(i, j) && !this.waters.riverAt(px, py) && stillWaterAt(this.plan, px, py) === null && clear(px, py);
        };
        const spot = byRank(roads).reduce((found, road) => found ?? signpostBeside(road.points, ROAD_HALF[road.kind], free), null);

        if (!spot) {
            return null;
        }

        for (const [i, j] of spot.squares) {
            this.fingerposts.add(j * WORLD_SIZE + i);
        }

        const piece = signpostPiece(this.plan, place, spot.at, origin);

        pieces?.push(piece);

        return piece;
    }

    // List a road's segment [a, b] by the chunks it passes through (one joined to a settlement's
    // street: marked so, for #bridgesNear)
    #index(line, [a, b]) {
        const segment = [...a, ...b, line.kind, line, true];
        // (Listed as far out as the fields keep from it)
        const pad = ROAD_HALF[line.kind] + VERGE_REACH + 1;
        const [cx0, cx1] = [Math.floor((Math.min(segment[0], segment[2]) - pad) / CHUNK), Math.floor((Math.max(segment[0], segment[2]) + pad) / CHUNK)];
        const [cy0, cy1] = [Math.floor((Math.min(segment[1], segment[3]) - pad) / CHUNK), Math.floor((Math.max(segment[1], segment[3]) + pad) / CHUNK)];

        for (let cy = cy0; cy <= cy1; cy++) {
            for (let cx = cx0; cx <= cx1; cx++) {
                const key = cy * CHUNKS + cx;

                if (!this.roads.has(key)) {
                    this.roads.set(key, []);
                }

                this.roads.get(key).push(segment);
            }
        }
    }

    /**
     * What a square outside the town is, from the plan alone: { ground (GROUND), water (WET),
     * bridge (under a bridge's deck), road (its kind, or null), crop (its field's, as chunk.crops
     * keeps it: 0 if it's in none) }.
     */
    landAt(x, y) {
        const { plan } = this;
        const [px, py] = [x + 0.5, y + 0.5];
        const road = this.#roadAt(px, py);
        const river = this.waters.riverAt(px, py);
        const still = !river && stillWaterAt(plan, px, py) !== null;
        const water = river ? WET.river : still ? WET.still : WET.none;

        // Under a bridge (over the river, or its ends on the banks): its planks, or a stone
        // one's cobbles (walked on as they're drawn, with no planks' thickness over its deck)
        const bridge = this.#bridgeAt(px, py);

        if (bridge) {
            return { ground: bridge.stone ? GROUND.cobbles : GROUND.planks, water, bridge: true, road: road ?? "bridge" };
        }

        // (Roads go round lakes, and cross rivers only on bridges)
        if (water) {
            return { ground: GROUND.soil, water, bridge: false, road: null };
        }

        if (road) {
            return { ground: GROUND.road, water, bridge: false, road };
        }

        // (Trodden bare up the banks either side of a ford, the way over it)
        if (this.#fordWayAt(px, py)) {
            return { ground: GROUND.road, water, bridge: false, road: null };
        }

        // Fields in farmland (each block's farmed if the land at its middle is): soil where a strip's
        // ploughed or sown, grass on its verges, baulks and fallow, and pasture; none on the ground a
        // citadel keeps clear round it
        // (None up against a road, or the way over a ford: a verge of grass along it, VERGE wide)
        const field = fieldAt(plan.seed, x, y);
        const [mx, my] = field.middle;
        const farmed = field.crop !== CROP.none && plan.biome[cellAt(my) * CELLS + cellAt(mx)] === BIOME.farmland && !this.sites?.clearedAt(px, py) && this.#roadAt(px, py, VERGE_REACH) === null && !this.#nearBridge(px, py, VERGE_REACH) && !this.#fordWayAt(px, py, VERGE_REACH);

        return { ground: farmed && sown(field.crop) ? GROUND.soil : GROUND.grass, water, bridge: false, road: null, crop: farmed ? field.crop + ALONG * field.along : 0 };
    }

    /**
     * Whether a hedgerow runs along a square: the edge of a farmed block of fields (fields.js), the
     * drawing's alone (in no one's way).
     */
    hedgeAt(x, y) {
        if (!hedgeLine(this.plan.seed, x, y) || this.sites.clearedAt(x + 0.5, y + 0.5)) {
            return false;
        }

        const [mx, my] = fieldAt(this.plan.seed, x, y).middle;

        return this.plan.biome[cellAt(my) * CELLS + cellAt(mx)] === BIOME.farmland;
    }

    /** The foot paths up into the hills (the trails' lines: { planned, kind }) that reach into a chunk. */
    pathsNear(cx, cy) {
        return [...new Set(this.#roadsIn(cx, cy).filter((segment) => !segment[6] && segment[4] === "path").map((segment) => segment[5]))];
    }

    /**
     * The bridges whose decks reach into a chunk: [{ a, b, half }] (see chunk); a citadel's decks
     * (the way over its moat, its stairs: sites.js decksNear), walked as theirs are; and the
     * armies' camps' walkways and the stairs up to them (RAISED: setStockades), as a citadel's.
     */
    bridgesNear(cx, cy) {
        return [...this.#bridgesNear(cx, cy), ...this.#streetBridgesNear(cx, cy), ...this.sites.decksNear(cx, cy), ...this.#raisedNear(cx, cy)];
    }

    /**
     * The yards behind the houses whose middles are in a chunk, in the world's metres: the town's
     * and the settlements' (Settlements.yardsIn: those that are there), [{ ...yard, x, y }]
     * (layoutTown's yards).
     */
    yardsIn(cx, cy) {
        const [x0, y0] = [cx * CHUNK, cy * CHUNK];
        const own = (this.stamp?.yards ?? []).filter(({ x, y }) => x >= x0 && y >= y0 && x < x0 + CHUNK && y < y0 + CHUNK);

        return [...own, ...this.settlements.yardsIn(cx, cy)];
    }

    /**
     * What stands about the town's and the settlements' open ground in a box (metres), walked round
     * as it's drawn (navigation/tiles.js), not by the squares it blocks: their props' outlines and
     * their yards' fences (setpieces/standing.js), each [[x, y], ...] in the world's metres: those
     * of the settlements laid out, as every one reaching into the box is once its chunks are made.
     */
    standingNear(x0, y0, x1, y1) {
        const meets = (points) => points.some(([x]) => x >= x0) && points.some(([x]) => x <= x1) && points.some(([, y]) => y >= y0) && points.some(([, y]) => y <= y1);
        const shapes = [];
        const add = (piece, yard) => {
            for (const points of yard ? fenceOutlines(yard) : propOutlines(piece)) {
                if (meets(points)) {
                    shapes.push(points);
                }
            }
        };

        for (const piece of this.stamp.props ?? []) {
            add(piece);
        }

        for (const yard of this.stamp.yards ?? []) {
            add(null, yard);
        }

        // (And the buildings, walked round as they stand: their walls, not their squares)
        shapes.push(...this.#buildingsIn(x0, y0, x1, y1));

        // (A settlement's, whose middles are in the chunks round the box: its widest's reach a
        // few metres from theirs)
        const reach = STANDING_REACH;

        for (let cy = Math.max(0, Math.floor((y0 - reach) / CHUNK)); cy <= Math.min(CHUNKS - 1, Math.floor((y1 + reach) / CHUNK)); cy++) {
            for (let cx = Math.max(0, Math.floor((x0 - reach) / CHUNK)); cx <= Math.min(CHUNKS - 1, Math.floor((x1 + reach) / CHUNK)); cx++) {
                for (const piece of this.settlements.piecesIn(cx, cy)) {
                    if (piece.kind === "prop") {
                        add(piece);
                    }
                }

                for (const yard of this.settlements.yardsIn(cx, cy)) {
                    add(null, yard);
                }
            }
        }

        return shapes;
    }

    /**
     * Whether someone can be put to stand on a square (x, y): its middle ROOM or more from every
     * building's walls as they're walked round (setpieces/standing.js buildingOutline), so they're
     * not stood in a wall, or its plinth. (Its squares only say what can't be stood on at all.)
     */
    roomy(x, y) {
        const [px, py] = [x + 0.5, y + 0.5];

        return !this.buildingsNear(Math.floor(x / CHUNK), Math.floor(y / CHUNK)).some((corners) => nearShape(corners, px, py, ROOM));
    }

    /**
     * The towns' gates reaching into a box (metres): the gatehouses of the town and of the
     * settlements laid out round it (setpieces/town.js), each { x, y (its middle), along ([x, y]:
     * the way through it, a unit), half (half its width, across the way), deep (half its depth,
     * along it) }.
     */
    gatesNear(x0, y0, x1, y1) {
        const gates = [];
        const add = (piece) => {
            const [half, deep] = [(piece.w * PLOT) / 2, (piece.h * PLOT) / 2];

            if (piece.kind === "gatehouse" && piece.x + half + deep >= x0 && piece.x - half - deep <= x1 && piece.y + half + deep >= y0 && piece.y - half - deep <= y1) {
                gates.push({ x: piece.x, y: piece.y, along: [sin(piece.facing), cos(piece.facing)], half, deep });
            }
        };

        for (const piece of this.stamp.gates ?? []) {
            add(piece);
        }

        for (let cy = Math.max(0, Math.floor((y0 - GATE_REACH) / CHUNK)); cy <= Math.min(CHUNKS - 1, Math.floor((y1 + GATE_REACH) / CHUNK)); cy++) {
            for (let cx = Math.max(0, Math.floor((x0 - GATE_REACH) / CHUNK)); cx <= Math.min(CHUNKS - 1, Math.floor((x1 + GATE_REACH) / CHUNK)); cx++) {
                for (const piece of this.settlements.piecesIn(cx, cy)) {
                    add(piece);
                }
            }
        }

        return gates;
    }

    /**
     * The buildings reaching within ROOM of a chunk (cx, cy), as they're walked round: the town's
     * and the settlements' laid out, [[[x, y] x 4], ...] in the world's metres (setpieces/
     * standing.js buildingOutline). Kept with the chunk once it's made (every settlement near it
     * laid out first).
     */
    buildingsNear(cx, cy) {
        const made = this.chunks.get(cy * CHUNKS + cx);

        if (made?.buildings) {
            return made.buildings;
        }

        const [x0, y0] = [cx * CHUNK, cy * CHUNK];
        const found = this.#buildingsIn(x0 - ROOM, y0 - ROOM, x0 + CHUNK + ROOM, y0 + CHUNK + ROOM);

        if (made) {
            made.buildings = found;
        }

        return found;
    }

    // The buildings' outlines reaching into a box (metres): the town's own, and those of the
    // settlements laid out whose middles are in the chunks round it (BUILDING_REACH)
    #buildingsIn(x0, y0, x1, y1) {
        const meets = (points) => points.some(([x]) => x >= x0) && points.some(([x]) => x <= x1) && points.some(([, y]) => y >= y0) && points.some(([, y]) => y <= y1);
        const shapes = [];
        const add = (piece) => {
            const outline = buildingOutline(piece);

            if (outline && meets(outline)) {
                shapes.push(outline);
            }
        };

        for (const piece of this.stamp.buildings ?? []) {
            add(piece);
        }

        for (let cy = Math.max(0, Math.floor((y0 - BUILDING_REACH) / CHUNK)); cy <= Math.min(CHUNKS - 1, Math.floor((y1 + BUILDING_REACH) / CHUNK)); cy++) {
            for (let cx = Math.max(0, Math.floor((x0 - BUILDING_REACH) / CHUNK)); cx <= Math.min(CHUNKS - 1, Math.floor((x1 + BUILDING_REACH) / CHUNK)); cx++) {
                for (const piece of this.settlements.piecesIn(cx, cy)) {
                    add(piece);
                }
            }
        }

        return shapes;
    }

    /**
     * The plank walks reaching into a box (metres): the town's and the settlements' near it,
     * [{ a, b, half, level }] (see chunk: `level` the height of its deck, under its planks' top).
     */
    walksNear(x0, y0, x1, y1) {
        const meets = ({ a, b, half }) => Math.max(a[0], b[0]) + half >= x0 && Math.min(a[0], b[0]) - half <= x1 && Math.max(a[1], b[1]) + half >= y0 && Math.min(a[1], b[1]) - half <= y1;
        const walks = [];

        for (let cy = Math.max(0, Math.floor(y0 / CHUNK) - 1); cy <= Math.min(CHUNKS - 1, Math.floor(y1 / CHUNK) + 1); cy++) {
            for (let cx = Math.max(0, Math.floor(x0 / CHUNK) - 1); cx <= Math.min(CHUNKS - 1, Math.floor(x1 / CHUNK) + 1); cx++) {
                walks.push(...this.#walksIn(cx, cy).filter(meets));
            }
        }

        return walks;
    }

    // The road's bridge whose deck a point's under, if any
    #bridgeAt(px, py) {
        return under(this.#bridgesNear(Math.floor(px / CHUNK), Math.floor(py / CHUNK)), px, py);
    }

    /**
     * Whether a square (x, y) is on the way over a ford (waters.js FORD_WAY): its bed under the
     * water there drawn as a foot track's (world/ground.js), the banks either side trodden bare.
     */
    onFordWay(x, y) {
        return this.#fordWayAt(x + 0.5, y + 0.5);
    }

    // Whether a point's on the way over a ford, or within `margin` of it: straight across it at
    // its middle, from one bank to the other and on up each (waters.js fordsNear)
    #fordWayAt(px, py, margin = 0) {
        for (const { banks: [[ax, ay], [bx, by]] } of this.waters.fordsNear(Math.floor(px / CHUNK), Math.floor(py / CHUNK))) {
            const long = hypot(bx - ax, by - ay) || 1;
            const [ux, uy] = [((bx - ax) / long) * FORD_WAY.approach, ((by - ay) / long) * FORD_WAY.approach];

            if (fromSegment(px, py, [ax - ux, ay - uy, bx + ux, by + uy]) <= FORD_WAY.half + margin) {
                return true;
            }
        }

        return false;
    }

    // Whether a point's within `reach` of a bridge's deck (a stone one's ends wider than its road)
    #nearBridge(px, py, reach) {
        const chunkOf = (v) => Math.max(0, Math.min(CHUNKS - 1, Math.floor(v / CHUNK)));
        const keys = new Set([-reach, reach].flatMap((dy) => [-reach, reach].map((dx) => chunkOf(py + dy) * CHUNKS + chunkOf(px + dx))));

        return [...keys].some((key) => this.#bridgesNear(key % CHUNKS, Math.floor(key / CHUNKS)).some(({ a, b, half }) => fromSegment(px, py, [...a, ...b]) <= half + reach));
    }

    // The bridges that reach into a chunk (the roads' through it)
    #bridgesNear(cx, cy) {
        const key = cy * CHUNKS + cx;

        if (!this.bridges.has(key)) {
            const [x0, y0] = [cx * CHUNK, cy * CHUNK];
            // (The roads through it as planned: not those only joined in since, which depends on
            // which settlements have been laid out)
            const lines = new Set(this.#roadsIn(cx, cy).filter((segment) => !segment[6]).map((segment) => segment[5]));
            const near = [...lines].flatMap((line) => this.#bridgesOf(line)).filter(({ a, b, half }) => Math.max(a[0], b[0]) + half >= x0 && Math.min(a[0], b[0]) - half < x0 + CHUNK && Math.max(a[1], b[1]) + half >= y0 && Math.min(a[1], b[1]) - half < y0 + CHUNK);
            const middle = ({ a, b }) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            const kept = [];

            // (Where roads share their way over a river, one bridge: the widest; of those as
            // wide, the westernmost, then the northernmost, whatever order they were listed in)
            const order = (p, q) => q.half - p.half || middle(p)[0] - middle(q)[0] || middle(p)[1] - middle(q)[1];

            for (const bridge of near.sort(order)) {
                const [mx, my] = middle(bridge);

                if (!kept.some((other) => hypot(middle(other)[0] - mx, middle(other)[1] - my) < 2 * other.half)) {
                    kept.push(bridge);
                }
            }

            this.bridges.set(key, kept);
        }

        return this.bridges.get(key);
    }

    // A road's bridges: where it crosses rivers (#crossings)
    #bridgesOf(line) {
        line.bridges ??= this.#crossings(line.planned, line.kind, ROAD_HALF[line.kind]);

        return line.bridges;
    }

    // The bridges along a way (its points, metres; the kind of road it is, and how far either side
    // of its middle it's wide): where it crosses rivers (looked for every BRIDGE.step metres along
    // it), each a straight deck from a little way onto one bank to a little way onto the other
    #crossings(points, kind, half) {
        const along = [];

        for (let k = 0; k < points.length - 1; k++) {
            const [[ax, ay], [bx, by]] = [points[k], points[k + 1]];
            const steps = Math.max(1, Math.ceil(hypot(bx - ax, by - ay) / BRIDGE.step));

            for (let j = k ? 1 : 0; j <= steps; j++) {
                const [x, y] = [ax + ((bx - ax) * j) / steps, ay + ((by - ay) * j) / steps];

                along.push({ at: [x, y], wet: this.waters.riverAt(x, y) });
            }
        }

        // Each run over a river (those nearly touching joined), and a little onto its banks
        const runs = [];

        along.forEach(({ wet }, k) => {
            if (!wet) {
                return;
            }

            const last = runs.at(-1);

            if (last && (k - last[1]) * BRIDGE.step <= BRIDGE.join) {
                last[1] = k;
            } else {
                runs.push([k, k]);
            }
        });

        return runs.map(([from, to]) => {
            // (Of stone on the bigger roads, and on some of the tracks' crossings, by where:
            // reaching further onto the banks, up ramps to its level over the river)
            const [mx, my] = along[Math.floor((from + to) / 2)].at;
            const stone = BRIDGE.stone.kinds.includes(kind) || (kind === "track" && hashOf(Math.floor(mx), Math.floor(my), this.plan.seed * 31 + 1931) < BRIDGE.stone.tracks);
            const banks = Math.round((stone ? BRIDGE.stone.banks : BRIDGE.banks) / BRIDGE.step);
            const [start, end] = [Math.max(0, from - banks), Math.min(along.length - 1, to + banks)];
            const bridge = { a: along[start].at, b: along[end].at, half: half + BRIDGE.wider };

            // (A stone bridge's ramps: from each end to the river's edge, metres; its road's
            // kind; and a trade road's near a capital or a city, a gate tower on it)
            const tower = kind === "trade" && this.plan.places.some((place) => (place.kind === "capital" || place.kind === "city") && hypot(place.at[0] - mx, place.at[1] - my) < place.radius + BRIDGE.stone.tower);

            return stone ? { ...bridge, stone: true, kind, ramps: [(from - start) * BRIDGE.step, (end - to) * BRIDGE.step], tower } : bridge;
        });
    }

    // A settlement's bridges (as it's laid out): where its main streets, out through its fields to
    // its edge and a little on (STREETS_ON), cross a river (#crossings): a town's and bigger's
    // roads, a village's and smaller's tracks; but none where a road's bridge (#bridgesNear)
    // crosses there already
    #streetBridges(settlement) {
        const { town, at, place } = settlement;
        const kind = ["capital", "city", "town"].includes(place.kind) ? "road" : "track";
        const bridges = [];

        for (const { points, width } of town.streets.filter(({ main }) => main)) {
            // (On past its end at the edge, where the road carries on from it, STREETS_ON past
            // any river it'd run into there, so a river it ends in or by is crossed to the far
            // bank)
            const [[px, py], [ex, ey]] = points.slice(-2);
            const length = hypot(ex - px, ey - py) || 1;
            const [ux, uy] = [(ex - px) / length, (ey - py) / length];
            let reach = STREETS_ON;

            for (let d = 0; d <= reach; d += BRIDGE.step) {
                if (this.waters.riverAt(at[0] + ex + ux * d, at[1] + ey + uy * d)) {
                    reach = Math.min(d + STREETS_ON, STREETS_FAR);
                }
            }

            const on = [...points, [ex + ux * reach, ey + uy * reach]];

            for (const bridge of this.#crossings(on.map(([x, y]) => [x + at[0], y + at[1]]), kind, width / 2)) {
                const [mx, my] = [(bridge.a[0] + bridge.b[0]) / 2, (bridge.a[1] + bridge.b[1]) / 2];
                const roads = this.#bridgesNear(Math.floor(mx / CHUNK), Math.floor(my / CHUNK));

                if (!roads.some((other) => hypot((other.a[0] + other.b[0]) / 2 - mx, (other.a[1] + other.b[1]) / 2 - my) < 2 * Math.max(other.half, bridge.half))) {
                    bridges.push(bridge);
                }
            }
        }

        return bridges;
    }

    // Whether any of the plan's water (a river, a stream, a lake or the sea) is in or beside a
    // chunk's cells
    #wetNear(cx, cy) {
        const { plan } = this;
        const running = this.waters.running;
        const per = CHUNK / CELL;

        for (let j = cy * per - 1; j <= (cy + 1) * per; j++) {
            for (let i = cx * per - 1; i <= (cx + 1) * per; i++) {
                if (i >= 0 && j >= 0 && i < CELLS && j < CELLS && (plan.water[j * CELLS + i] || running[j * CELLS + i])) {
                    return true;
                }
            }
        }

        return false;
    }

    // The settlements' bridges that reach into a chunk (#streetBridges: those near it laid out
    // first, so they're the same whichever chunks were made before)
    #streetBridgesNear(cx, cy) {
        const [x0, y0] = [cx * CHUNK, cy * CHUNK];

        return this.settlements.settle(cx, cy).flatMap(({ bridges }) => bridges ?? []).filter(({ a, b, half }) => Math.max(a[0], b[0]) + half >= x0 && Math.min(a[0], b[0]) - half < x0 + CHUNK && Math.max(a[1], b[1]) + half >= y0 && Math.min(a[1], b[1]) - half < y0 + CHUNK);
    }

    /**
     * Is a road (a trade road, a road, a track or a trail) within `within` metres of its side, from
     * a point in the world (x, y metres)? Those of the chunks round it too, as far as that reaches.
     */
    nearRoad(x, y, within) {
        for (let cy = Math.floor((y - within) / CHUNK); cy <= Math.floor((y + within) / CHUNK); cy++) {
            for (let cx = Math.floor((x - within) / CHUNK); cx <= Math.floor((x + within) / CHUNK); cx++) {
                if (cx < 0 || cy < 0 || cx >= CHUNKS || cy >= CHUNKS) {
                    continue;
                }

                if (this.#roadsIn(cx, cy).some((segment) => fromSegment(x, y, segment) <= (ROAD_HALF[segment[4]] ?? 1) + within)) {
                    return true;
                }
            }
        }

        return false;
    }

    // The kind of road at a point (the widest, where roads and paths meet: the same whichever
    // were listed first), or null
    /**
     * How far a point (px, py, metres) is from the nearest road's edge (metres; less than 0 on the
     * road), looking no further than `reach` beyond its edge: Infinity if none is that near. For
     * drawing what's kept back from a road along its own line (world/ground.js), not square by
     * square as the land's laid out.
     */
    roadEdgeAt(px, py, reach) {
        let nearest = Infinity;

        for (const segment of this.#roadsIn(Math.floor(px / CHUNK), Math.floor(py / CHUNK))) {
            const half = ROAD_HALF[segment[4]];

            if (px < Math.min(segment[0], segment[2]) - half - reach || px > Math.max(segment[0], segment[2]) + half + reach || py < Math.min(segment[1], segment[3]) - half - reach || py > Math.max(segment[1], segment[3]) + half + reach) {
                continue;
            }

            nearest = Math.min(nearest, fromSegment(px, py, segment) - half);
        }

        return nearest <= reach ? nearest : Infinity;
    }

    /**
     * A square's field as it would be sown (its crop and which way its strips run, as chunk.crops
     * keeps them) where the verge kept along a road (VERGE) is all that leaves it grass; else 0.
     * For the ground's painting (world/ground.js): the soil cut along the road's own line, not
     * square by square, a diagonal road's verge a staircase of whole squares.
     */
    fieldByRoad(x, y) {
        const [px, py] = [x + 0.5, y + 0.5];

        if (this.inTown(x, y) || this.#roadAt(px, py, VERGE_REACH) === null || this.#roadAt(px, py) !== null || this.#bridgeAt(px, py) || this.#fordWayAt(px, py)) {
            return 0;
        }

        const { plan } = this;
        const field = fieldAt(plan.seed, x, y);
        const [mx, my] = field.middle;

        if (!sown(field.crop) || plan.biome[cellAt(my) * CELLS + cellAt(mx)] !== BIOME.farmland || this.sites?.clearedAt(px, py) || this.#nearBridge(px, py, VERGE_REACH) || this.#fordWayAt(px, py, VERGE_REACH)) {
            return 0;
        }

        // (Nor where a settlement's street, a fingerpost or a castle's site keeps the field off it
        // as well: chunk.crops's own other verges)
        const settled = this.settlements.settle(Math.floor(x / CHUNK), Math.floor(y / CHUNK));

        if ((settled.length > 0 && (this.#settledAt(settled, x, y) || this.#byStreet(settled, x, y))) || this.fingerposts.has(y * WORLD_SIZE + x) || this.sites.moatAt(x, y) || this.sites.rimAt(x, y) || this.sites.squareAt(x, y)) {
            return 0;
        }

        const river = this.waters.riverAt(px, py);

        return river || stillWaterAt(plan, px, py) !== null ? 0 : field.crop + ALONG * field.along;
    }

    #roadAt(px, py, margin = 0) {
        let kind = null;

        for (const segment of this.#roadsIn(Math.floor(px / CHUNK), Math.floor(py / CHUNK))) {
            const half = ROAD_HALF[segment[4]] + margin;

            // (Not looked at closer if it's further off than its half-width by its bounds)
            if (px < Math.min(segment[0], segment[2]) - half || px > Math.max(segment[0], segment[2]) + half || py < Math.min(segment[1], segment[3]) - half || py > Math.max(segment[1], segment[3]) + half) {
                continue;
            }

            if ((kind === null || half > ROAD_HALF[kind] + margin) && fromSegment(px, py, segment) <= half) {
                kind = segment[4];
            }
        }

        return kind;
    }

    // The roads, as lines ([ax, ay, bx, by, kind, the road they're part of]) listed by the chunks
    // they pass through; those from the town start at its streets' ends rather than its middle
    #layRoads() {
        const { plan, start } = this;
        const byChunk = new Map();

        // (The town's own, from its streets' ends out: for its fingerpost)
        this.startRoads = [];
        const exits = this.#exits();
        const [sx, sy, sw, sh] = [this.stamp.at[0] - 10, this.stamp.at[1] - 10, this.stamp.width + 20, this.stamp.height + 20];
        const near = ([x, y]) => x >= sx && y >= sy && x < sx + sw && y < sy + sh;

        const places = new Map(plan.places.map((place) => [place.id, place]));

        for (const [index, road] of plan.roads.entries()) {
            let points = climbing(plan, smooth(road.cells.map(([x, y]) => [(x + 0.5) * CELL, (y + 0.5) * CELL])), road.kind);
            const ends = {};

            // At another settlement, the road stops where it comes to the settlement's square,
            // and waits to be joined to its streets once it's laid out
            for (const [id, end] of [[road.from, "start"], [road.to, "end"]]) {
                const place = places.get(id);

                if (!place || place === start || !this.settlements.places.includes(place)) {
                    continue;
                }

                const { at, size } = squareOf(place);
                const outside = ([x, y]) => x < at[0] - 2 || y < at[1] - 2 || x >= at[0] + size + 2 || y >= at[1] + size + 2;
                const order = end === "start" ? points : [...points].reverse();
                let out = order.findIndex(outside);

                if (out < 0) {
                    points = [];
                    break;
                }

                // (Never out in a river: on to dry land, so the bridge over it is the road's own,
                // not left to the bit joined to the settlement's streets, which has none)
                while (out > 0 && this.waters.riverAt(...order[out])) {
                    out--;
                }

                const kept = order.slice(out);

                points = end === "start" ? kept : kept.reverse();
                ends[id] = [end, 0];
            }

            if (points.length < 2) {
                continue;
            }

            if (road.from === start.id || road.to === start.id) {
                // From the town's end: from where its nearest street leaves it, once clear of it
                // (turned round to start there, so the settlement at its other end is at its end)
                if (road.to === start.id) {
                    points = [...points].reverse();

                    for (const end of Object.values(ends)) {
                        end[0] = end[0] === "start" ? "end" : "start";
                    }
                }

                const out = points.findIndex((point) => !near(point));

                if (out < 0 || !exits.length) {
                    continue;
                }

                const exit = exits.reduce((best, e) => (hypot(e[0] - points[out][0], e[1] - points[out][1]) < hypot(best[0] - points[out][0], best[1] - points[out][1]) ? e : best));

                points = [exit, ...points.slice(out)];
            }

            // (Its bridges are found when a chunk it goes through is first made, on the road as
            // planned: `planned`, never the bit joined to a settlement's street when it's laid
            // out, so that they're the same whichever chunks are made first)
            const line = { id: `road ${String(index).padStart(4, "0")}`, points, planned: [...points], kind: road.kind, bridges: null, ends: {} };

            if (road.from === start.id || road.to === start.id) {
                this.startRoads.push(line);
            }

            for (const [id, [end]] of Object.entries(ends)) {
                line.ends[id] = end;

                if (!this.waiting.has(id)) {
                    this.waiting.set(id, []);
                }

                this.waiting.get(id).push(line);
            }

            lay(byChunk, line);
        }

        return byChunk;
    }

    // The roads through a chunk (#layRoads' segments), and the trails up into the hills near it,
    // found the first time anything about the chunk's wanted (so before anything's made of it)
    #roadsIn(cx, cy) {
        const key = cy * CHUNKS + cx;

        if (!this.trailed.has(key)) {
            this.trailed.add(key);

            for (const trail of this.trails.near(cx, cy, CHUNK)) {
                if (!trail.laid) {
                    const points = this.trails.find(trail);

                    trail.laid = true;

                    if (points) {
                        lay(this.roads, { id: trail.id, points, planned: [...points], kind: "path", bridges: null, ends: {} });
                    }
                }
            }
        }

        return this.roads.get(key) ?? [];
    }

    // Where the town's streets leave it (metres: the middle of each at its edge)
    #exits() {
        const { at, width, height, ground } = this.stamp;
        const exits = [];
        const runs = (length, isRoad, place) => {
            let from = -1;

            for (let k = 0; k <= length; k++) {
                if (k < length && isRoad(k)) {
                    from = from < 0 ? k : from;
                } else if (from >= 0) {
                    exits.push(place((from + k) / 2));
                    from = -1;
                }
            }
        };

        runs(height, (k) => ground[k][0] === GROUND.road, (m) => [at[0], at[1] + m]);
        runs(height, (k) => ground[k][width - 1] === GROUND.road, (m) => [at[0] + width, at[1] + m]);
        runs(width, (k) => ground[0][k] === GROUND.road, (m) => [at[0] + m, at[1]]);
        runs(width, (k) => ground[height - 1][k] === GROUND.road, (m) => [at[0] + m, at[1] + height]);

        return exits;
    }

    // Trees in a chunk: tried every TREE_GRID metres, as many as its land has, clear of roads,
    // water, the town and the places still to be built; each trunk where four squares meet, the
    // four in the chunk, and filling them. And the great lone trees standing in it (lonetrees.js),
    // their trunks filling the sixteen squares round them, the others kept off them
    #plant(chunk) {
        const { plan, stamp } = this;
        const { x0, y0, blocked, opaque } = chunk;
        const random = createRandom((Math.imul(chunk.cx + 1, 73856093) ^ Math.imul(chunk.cy + 1, 19349663) ^ Math.imul(plan.seed, 83492791)) >>> 0);
        const clearings = this.#clearingsNear(x0, y0);
        const [tx0, ty0] = [stamp.at[0] - CLEAR_OF_TOWN, stamp.at[1] - CLEAR_OF_TOWN];
        const [tx1, ty1] = [stamp.at[0] + stamp.width + CLEAR_OF_TOWN, stamp.at[1] + stamp.height + CLEAR_OF_TOWN];
        // (On a hill a scene set into the land's raised, its trees on its cliffs too: blocked
        // only by how steep they are, and no one climbs them; terrain/scenes.js woodsOn)
        const clear = (x, y, hill = false) => {
            for (let dy = -TREE_CLEAR - 1; dy <= TREE_CLEAR; dy++) {
                for (let dx = -TREE_CLEAR - 1; dx <= TREE_CLEAR; dx++) {
                    const [sx, sy] = [x + dx, y + dy];
                    const within = sx >= x0 && sy >= y0 && sx < x0 + CHUNK && sy < y0 + CHUNK;
                    const k = (sy - y0) * CHUNK + (sx - x0);
                    const steep = hill && within && chunk.slopes[k] === SLOPE_CLASS.cliff && !chunk.built[k];

                    // (A scene set into the land's own terrain stood on by no one, but grown on: sites.js openOn)
                    if (!inside(sx, sy) || !this.sites.growsAt(sx, sy) || (within ? (blocked[k] && !steep && !this.sites.openOn(sx, sy)) || chunk.water[k] || chunk.ground[k] === GROUND.road || chunk.bridge[k] : this.#busy(sx, sy) && !this.sites.openOn(sx, sy))) {
                        return false;
                    }
                }
            }

            return true;
        };
        const steps = CHUNK / TREE_GRID;
        const lone = loneTreesNear(plan, [x0, y0, x0 + CHUNK, y0 + CHUNK], LONE_TREES.clear);
        const inTown = (x, y) => x >= tx0 && y >= ty0 && x < tx1 && y < ty1;

        // (A lone tree: where its whole crown's ground is clear, as for any tree, and none of the
        // sixteen squares its trunk fills is sown)
        for (const { x, y, variant, size, turn } of lone) {
            if (x < x0 + 2 || y < y0 + 2 || x > x0 + CHUNK - 2 || y > y0 + CHUNK - 2 || inTown(x, y) || clearings.some(({ at, radius }) => hypot(at[0] - x, at[1] - y) < radius)) {
                continue;
            }

            const squares = [];

            for (let by = y - 2; by < y + 2; by++) {
                for (let bx = x - 2; bx < x + 2; bx++) {
                    squares.push((by - y0) * CHUNK + (bx - x0));
                }
            }

            if (!clear(x - 1, y - 1) || !clear(x + 1, y + 1) || !clear(x - 1, y + 1) || !clear(x + 1, y - 1) || squares.some((k) => chunk.crops[k])) {
                continue;
            }

            for (const k of squares) {
                blocked[k] = 1;
                opaque[k] = 1;
            }

            chunk.trees.push({ x, y, variant, size, turn, lone: true });
        }

        for (let gy = 0; gy < steps; gy++) {
            for (let gx = 0; gx < steps; gx++) {
                // (The same random numbers for every try, planted or not, so a chunk's trees stay
                // the same whatever's round them)
                const x = Math.min(x0 + CHUNK - 1, Math.max(x0 + 1, Math.round(x0 + (gx + random.next()) * TREE_GRID)));
                const y = Math.min(y0 + CHUNK - 1, Math.max(y0 + 1, Math.round(y0 + (gy + random.next()) * TREE_GRID)));
                const [chance, pick, size, turn] = [random.next(), random.next(), random.range(0.85, 1.3), random.next() * Math.PI * 2];
                const flora = FLORA[this.biomeAt(x, y)];
                // (As thick as woods, at least, on a hill a scene set into the land's raised:
                // terrain/height.js woodsAt, as the far land's trees have it, world/far/trees.js)
                const woods = woodsAt(plan, x, y);

                if (chance >= (Math.max(flora.density, woods) * TREE_GRID * TREE_GRID) / 100) {
                    continue;
                }

                if (inTown(x, y) || clearings.some(({ at, radius }) => hypot(at[0] - x, at[1] - y) < radius) || nearLone(lone, x, y) || !clear(x, y, woods > 0)) {
                    continue;
                }

                // (None in a field's strips: on its verges, as hedgerow trees, but not in its crops)
                if (chunk.crops[(y - 1 - y0) * CHUNK + x - 1 - x0] || chunk.crops[(y - 1 - y0) * CHUNK + x - x0] || chunk.crops[(y - y0) * CHUNK + x - 1 - x0] || chunk.crops[(y - y0) * CHUNK + x - x0]) {
                    continue;
                }

                // (In a people's homeland, most of the trees are their own)
                const own = HOME_TREES[this.homeAt(x, y)];
                const kinds = own && (pick * 7.31) % 1 < HOME_TREE_SHARE ? [own] : flora.kinds;
                const kind = kinds[Math.floor(pick * kinds.length)];
                const variants = VARIANTS_OF[kind];
                const variant = variants[Math.floor(((pick * kinds.length) % 1) * variants.length)];

                for (const [bx, by] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) {
                    blocked[(by - y0) * CHUNK + (bx - x0)] = 1;
                    opaque[(by - y0) * CHUNK + (bx - x0)] = 1;
                }

                chunk.trees.push({ x, y, variant, size, turn });
            }
        }
    }

    // A chunk's own features (wilds.js: boulders, fallen trees, bushes...), clear of the trees,
    // roads, water, the town, the settlements and the places still to come, each taking its squares
    #features(chunk) {
        const { plan, stamp } = this;
        const { x0, y0, blocked, opaque } = chunk;
        const random = createRandom((Math.imul(chunk.cx + 7, 2654435761) ^ Math.imul(chunk.cy + 11, 40503) ^ Math.imul(plan.seed + 3, 97531)) >>> 0);
        const clearings = this.#clearingsNear(x0, y0);
        const [tx0, ty0] = [stamp.at[0] - CLEAR_OF_TOWN, stamp.at[1] - CLEAR_OF_TOWN];
        const [tx1, ty1] = [stamp.at[0] + stamp.width + CLEAR_OF_TOWN, stamp.at[1] + stamp.height + CLEAR_OF_TOWN];
        const free = (x, y, fields) => {
            const k = (y - y0) * CHUNK + (x - x0);
            const ground = chunk.ground[k];

            // (In a field's strips, only what's of the fields: haystacks, scarecrows)
            if (x < x0 || y < y0 || x >= x0 + CHUNK || y >= y0 + CHUNK || blocked[k] || chunk.water[k] || chunk.bridge[k] || (ground !== GROUND.grass && !(fields && ground === GROUND.soil)) || (chunk.crops[k] && !fields)) {
                return false;
            }

            if (x >= tx0 && y >= ty0 && x < tx1 && y < ty1) {
                return false;
            }

            const settlement = this.settlements.at(x, y);

            return !(settlement && this.settlements.squareAt(settlement, x, y)) && !clearings.some(({ at, radius }) => hypot(at[0] - x, at[1] - y) < radius) && this.sites.growsAt(x, y);
        };
        // (Rock falls from the land's own cliffs, as it lies before anything's built: asking for
        // them sets nothing down in the chunks round it, as their ground would)
        const below = cliffsOff({ x0, y0, size: CHUNK, heightAt: (x, y) => (x >= 0 && y >= 0 && x <= WORLD_SIZE && y <= WORLD_SIZE ? this.ground.landAt(x, y) : NaN) });
        const at = (x, y) => (y - y0) * CHUNK + (x - x0);
        const inChunk = (x, y) => x >= x0 && y >= y0 && x < x0 + CHUNK && y < y0 + CHUNK;
        const features = featuresOf({
            x0,
            y0,
            size: CHUNK,
            seed: plan.seed,
            random,
            landAt: (x, y) => this.biomeAt(x, y),
            homeAt: (x, y) => this.homeAt(x, y),
            free,
            cliffOff: (x, y) => (below && inChunk(x, y) ? below[at(x, y)] : Infinity),
            steepAt: (x, y) => inChunk(x, y) && chunk.slopes?.[at(x, y)] === SLOPE_CLASS.steep,
        });

        // (An arch of rock standing in it, its legs on its squares: unless any of them is a road's,
        // water, a bridge or built on, when it isn't there at all)
        for (const arch of this.arches) {
            if (Math.floor(arch.x / CHUNK) !== chunk.cx || Math.floor(arch.y / CHUNK) !== chunk.cy) {
                continue;
            }

            const squares = archSquares(arch);
            const stands = squares.every(([x, y]) => {
                const k = (y - y0) * CHUNK + (x - x0);

                return x >= x0 && y >= y0 && x < x0 + CHUNK && y < y0 + CHUNK && !chunk.water[k] && !chunk.bridge[k] && !chunk.solid[k] && chunk.ground[k] !== GROUND.road;
            });

            if (stands) {
                features.push({ kind: "arch", x: arch.x, y: arch.y, size: arch.span / 2, height: arch.rise, turn: arch.turn, variant: arch.variant, squares, opaque: true, arch });
            }
        }

        // (An aqueduct's piers in it (aqueducts.js): each standing on its squares, unless it's
        // fallen or any of its squares is a road's, water, a bridge or built on, when only its
        // rubble's there, on none)
        for (const aqueduct of this.aqueducts) {
            for (const [n, pier] of aqueduct.piers.entries()) {
                if (Math.floor(pier.x / CHUNK) !== chunk.cx || Math.floor(pier.y / CHUNK) !== chunk.cy) {
                    continue;
                }

                const squares = pierSquares(aqueduct, pier);
                const standing =
                    squares.length > 0 &&
                    squares.every(([x, y]) => {
                        const k = (y - y0) * CHUNK + (x - x0);

                        return x >= x0 && y >= y0 && x < x0 + CHUNK && y < y0 + CHUNK && !chunk.water[k] && !chunk.bridge[k] && !chunk.solid[k] && chunk.ground[k] !== GROUND.road;
                    });

                features.push({ kind: "aqueduct", x: pier.x, y: pier.y, size: AQUEDUCTS.pier[1] / 2, height: standing ? pier.height : 0, turn: aqueduct.turn, variant: aqueduct.variant, squares: standing ? squares : [], opaque: true, aqueduct, pier: n, standing });
            }
        }

        for (const { squares, opaque: hides } of features) {
            for (const [x, y] of squares) {
                const k = (y - y0) * CHUNK + (x - x0);

                blocked[k] = 1;
                chunk.solid[k] = 1;
                opaque[k] = hides ? 1 : opaque[k];
            }
        }

        return features;
    }

    // Whether a square outside a chunk being made is road or water (or the town)
    #busy(x, y) {
        const settlement = this.settlements.at(x, y);

        if (this.inTown(x, y) || (settlement && this.settlements.squareAt(settlement, x, y)) || this.sites.squareAt(x, y) || this.fingerposts.has(y * WORLD_SIZE + x) || this.#fordWayAt(x + 0.5, y + 0.5)) {
            return true;
        }

        const land = this.landAt(x, y);

        return land.water !== WET.none || land.road !== null;
    }
}


/**
 * A sum of a world's ground: its height (to the millimetre) at `within` by `within` points a few
 * metres apart, in each of `cells` by `cells` places spread across the whole of it, folded into
 * one number. Two engines that make the same world from the same seed give the same sum; the
 * cross-engine soak holds each to the host's (scripts/soak.js). Each place's ground is made to be
 * asked, so it takes a few seconds.
 */
export function groundSum(world, { cells = 8, within = 4 } = {}) {
    const land = world.maps.town;
    const apart = WORLD_SIZE / cells;
    let sum = 2166136261;

    for (let j = 0; j < cells; j++) {
        for (let i = 0; i < cells; i++) {
            for (let v = 0; v < within; v++) {
                for (let u = 0; u < within; u++) {
                    sum = Math.imul(sum ^ Math.round(land.heightAt((i + 0.5) * apart + u * 3.25, (j + 0.5) * apart + v * 3.25) * 1000), 16777619) >>> 0;
                }
            }
        }
    }

    return sum;
}

/**
 * The world for a seed: the plan, the town set into it where a player of `race` starts, and the
 * world outside round it, in the shape generateWorld's (world.js) is, but in the world's metres
 * and squares (the town's north-west corner at `origin` [x, y]): { seed, plan, start (the plan's
 * settlement the town stands for), width, height (the world's, metres), plot, origin, town, trees
 * (the town's own), spawns, patrol, tavern, maps ({ town: the Overworld, taproom, upstairs }),
 * links, folk, stamp (the town's own squares and where they are), home (the town as generateWorld
 * made it, in its own metres) }.
 */
export function buildWorld({ seed = 1, race = "human", plan = planWorld(seed) } = {}) {
    const start = startFor(plan, race);
    const town = generateWorld({ seed, exits: waysOut(plan, start), people: start.race, master: start.master ?? null });
    const at = [Math.round(start.at[0] - town.width / 2), Math.round(start.at[1] - town.height / 2)];

    const walks = town.town.walks.map(({ a, b, ...walk }) => ({ ...walk, a: [a[0] + at[0], a[1] + at[1]], b: [b[0] + at[0], b[1] + at[1]] }));
    const yards = town.town.yards.map((yard) => ({ ...yard, x: yard.x + town.origin + at[0], y: yard.y + town.origin + at[1] }));
    // (Its trees' trunks, in the fields and in the town: where the navigation mesh walks round them)
    const trunks = [...town.trees, ...town.town.pieces.filter(({ kind }) => kind === "tree")].map(({ x, y }) => ({ x: x + town.origin + at[0], y: y + town.origin + at[1] }));
    // (And its props, walked round as they're drawn, and its buildings as they stand: setpieces/standing.js)
    const props = town.town.pieces.filter(({ kind }) => kind === "prop").map((piece) => ({ ...piece, x: piece.x + town.origin + at[0], y: piece.y + town.origin + at[1] }));
    const buildings = town.town.pieces.filter(({ kind }) => kind === "house" || kind === "landmark").map((piece) => ({ ...piece, x: piece.x + town.origin + at[0], y: piece.y + town.origin + at[1] }));
    // (And its gatehouses, that wagons go through along the middle of: Overworld gatesNear)
    const gates = town.town.pieces.filter(({ kind }) => kind === "gatehouse").map((piece) => ({ ...piece, x: piece.x + town.origin + at[0], y: piece.y + town.origin + at[1] }));
    const stamp = { at, width: town.width, height: town.height, blocked: town.blocked, opaque: town.opaque, ground: town.ground, standing: town.town.standing, water: town.town.water, walks, yards, trunks, props, buildings, gates, middle: [town.town.centre[0] + town.origin + at[0], town.town.centre[1] + town.origin + at[1]], radius: town.town.radius, market: town.town.market && [town.town.market.centre[0] + town.origin + at[0], town.town.market.centre[1] + town.origin + at[1]] };
    const overworld = new Overworld({ plan, stamp, start });

    // (Its fingerpost, by its main road out: Overworld's, in its own metres)
    if (overworld.startPost) {
        town.town.pieces.push(overworld.startPost);
    }
    const move = ([x, y]) => [x + at[0], y + at[1]];
    const tavern = town.tavern && {
        ...town.tavern,
        x: town.tavern.x + at[0],
        y: town.tavern.y + at[1],
        door: { ...town.tavern.door, x: town.tavern.door.x + at[0], z: town.tavern.door.z + at[1] },
        front: town.tavern.front.map(move),
        outside: move(town.tavern.outside),
        clear: town.tavern.clear.map(move),
    };
    const links = town.links.map((link) => ({
        ...link,
        ends: link.ends.map((end) => (end.map === "town" ? { ...end, squares: end.squares.map(move), arrive: move(end.arrive), door: link.id === "tavern-door" ? tavern.door : end.door } : end)),
    }));
    const world = {
        seed,
        plan,
        start,
        width: WORLD_SIZE,
        height: WORLD_SIZE,
        plot: town.plot,
        origin: [town.origin + at[0], town.origin + at[1]],
        town: town.town,
        trees: town.trees.map(({ x, y, variant }) => ({ x: x + at[0], y: y + at[1], variant })),
        spawns: { player: move(town.spawns.player), orc: move(town.spawns.orc) },
        patrol: town.patrol.map(move),
        tavern,
        maps: { ...town.maps, town: overworld },
        links,
        folk: town.folk,
        stamp,
        home: town,
    };

    // Every building that can be gone into: the town's own tavern, made with it; the town's other
    // buildings; and each settlement's as it's laid out (insides.js)
    const interiors = new Interiors(world);

    if (tavern) {
        const piece = town.town.pieces.find((one) => one.tavern === WENCHES);
        const [ox, oy] = Array.isArray(world.origin) ? world.origin : [world.origin, world.origin];

        interiors.adopt({ key: "home:tavern", kind: "tavern", name: WENCHES.name, tavern: WENCHES, maps: ["taproom", "upstairs"], folk: town.folk, piece, at: piece ? [ox + piece.x, oy + piece.y] : null, people: start.race });
    }

    // (Each drawn in a slot of its own, the home town's place's in the plan: INSIDE_SLOTS)
    const home = world.plan?.places.findIndex(({ id }) => id === start.id) ?? -1;
    let ordinal = 0;

    for (const piece of town.town.pieces) {
        if (piece.kind === "landmark" && piece.tavern !== WENCHES) {
            interiors.add(piece, { origin: world.origin, place: "home", people: start.race, slot: placeSlot(home, ordinal) });
        }

        ordinal += piece.kind === "landmark" ? 1 : 0;
    }

    world.interiors = interiors;
    overworld.attach(interiors);

    return world;
}
