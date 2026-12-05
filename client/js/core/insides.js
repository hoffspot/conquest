// Going inside: every building that can be gone into (setpieces/pieces.js ENTERED: taverns,
// smithies, temples, adventurers' guilds, town halls, keeps and barracks) in every settlement,
// its front door one of the world's links, its floors made the first time they're wanted (the
// player's walking up to the door, or through it) and kept, each at a place of its own far off in
// the 3D world, with its folk.
//
// A building's door is where the art puts it (ENTRANCES: kits/landmarks.js builds it there): so
// far in from the front of its lot, so far along it, so wide; the squares in front of it are
// cleared to walk up to it (openEntrances). Its floors are plans (interiors.js readPlan), laid out
// for its kind: a tavern's taproom (its tables set out one of several ways, its hearth, bar and
// barrels, and stairs if it has a floor above) and upstairs, as its name has it (tavern lore:
// rooms to let with an innkeeper at the counter; rooms with a courtesan or two; or a madam's
// house); a smithy's workshop; a temple's nave; a guild's hall; a barracks' long room. Its folk
// are worked out from its plan: a barkeep behind the bar and at the barrels, serving wenches
// between the bar and the tables, patrons on the benches, whoever keeps upstairs, and the
// courtesans in their rooms; the smith and the apprentice at their work; the priest, an acolyte
// and worshippers in the pews; the guild's receptionist behind her counter and adventurers at the
// quest board and the tables. (A barracks' garrison is the host's, of whoever holds its town.)
//
// The town's own tavern, Wenches and Ale, is made with the town (world.js) and keeps its ids
// (taproom, upstairs, tavern-door, tavern-stairs) and its folk; it's registered here as made.
// Pure data, no DOM.

import { CREATURES, tierAt } from "./creatures.js";
import { buildDungeon } from "./dungeons/build.js";
import { THEMES } from "./dungeons/themes.js";
import { comeIn, FACING, offStairs, readPlan, tavernFolk, UPSTAIRS_PLAN } from "./interiors.js";
import { GOD_IDS, GODS } from "./lore/gods.js";
import { namePeople } from "./names.js";
import { TALK_CALLINGS } from "./rare.js";
import { createRandom } from "./random.js";
import { keepSiteOf, SCENERY, sceneryKeep, sceneryMap, sceneryWays } from "./scenery.js";
import { ENTERED, GROUND, PLOT, SHOP_LANDMARKS } from "./setpieces/pieces.js";
import { onWalk } from "./setpieces/town.js";
import { cos, hypot, sin } from "./exact.js";
import { Steps } from "./steps.js";
import { landAt, startFor } from "./worldplan/plan.js";
import { RACES } from "./worldplan/races.js";
import { w } from "./words.js";

/**
 * Where each kind of building's front door is, as the art builds it: how far in from the front of
 * its lot the door stands (metres), how far along the front from its middle (+ east as it would
 * face south), how wide and tall it is, and how high its sill (the plinth, or steps).
 */
export const ENTRANCES = Object.freeze({
    tavern: { depth: 1.8, offset: 0, width: 1.8, height: 2.3, floor: 0.3 },
    guild: { depth: 1.8, offset: 0, width: 2.2, height: 2.6, floor: 0.3 },
    church: { depth: 1.2, offset: 0, width: 1.6, height: 2.6, floor: 0.6 },
    blacksmith: { depth: 2.2, offset: -1.2, width: 1.3, height: 2.1, floor: 0.3 },
    hall: { depth: 1.8, offset: 0, width: 2, height: 2.5, floor: 0.3 },
    keep: { depth: 1.4, offset: 0, width: 2.4, height: 3.2, floor: 0.8 },
    barracks: { depth: 1.8, offset: 0, width: 1.8, height: 2.4, floor: 0.3 },
    // (The specialists' and the masters' shops, made over from houses as a barracks is: art/kits/
    // shopfront.js)
    ...Object.fromEntries(SHOP_LANDMARKS.map((name) => [name, { depth: 1.8, offset: 0, width: 1.6, height: 2.3, floor: 0.3 }])),
});

/**
 * Each people's shops' front doors (the specialists' and the masters': pieces.js SHOP_LANDMARKS)
 * where theirs are built to a door of their own, as ENTRANCES has them: the humans', of the house
 * kit (art/kits/kitshop.js), its door in the middle of a 2 m module of the kit's (kithouse.js
 * HOLES: 1.05 m wide, its head 2.06 m over its sill on the kit's plinth, 0.2 m), its leaf where
 * ENTRANCES' is; any other people's as ENTRANCES has them, till their own shops are built.
 */
export const SHOP_DOORS = Object.freeze({
    human: Object.freeze({ depth: 1.8, offset: 0, width: 1.05, height: 2.06, floor: 0.2 }),
});

/** Where a building's front door is (ENTRANCES), a shop's as its people's are built (SHOP_DOORS). */
export const entranceSpecOf = (piece) => (SHOP_LANDMARKS.includes(piece.name) && SHOP_DOORS[piece.people ?? "human"]) || ENTRANCES[piece.name];

/** The kinds that can be gone into. */
export const ENTERABLE = Object.freeze(["tavern", "blacksmith", "church", "guild", "hall", "keep", "barracks", ...SHOP_LANDMARKS]);

/**
 * The doors of the peoples' own places out in the land that can be gone into (a site's kind, then
 * its people), as ENTRANCES' (`depth` in from its lot's front, as the art builds it: art/peoples,
 * kits/castle.js `tower`), and what's within (`inside`, a kind of insides): each people's
 * watchtower (the orcs' an open deck on poles, none), kept; the elves' tree hall a great hall, as a
 * keep's; the cat folk's sun temple and the lizard folk's ziggurat temples, as an abbey's (their
 * patrons: SITE_PATRONS). A door up off the ground (`foot`: where its way in begins, as `depth`
 * and `offset` are) is gone into from the foot of its stair, as a castle's raised keep door
 * (sites.js entranceAt): the sun temple's in its middle tower's foot, up on its platform behind
 * its obelisk and altar, from the foot of its broad stair; the ziggurat's a portal at its foot,
 * beside its great stair. Their other places are open to the sky (the pits, the hatchery, the
 * spider shrine).
 */
export const STRUCTURE_DOORS = Object.freeze({
    watchtower: Object.freeze({
        human: { inside: "watchtower", depth: 0.3, offset: 0, width: 1.6, height: 2.2, floor: 0.3 },
        cat: { inside: "watchtower", depth: 0.2, offset: 0, width: 1.4, height: 2.2, floor: 0 },
        darkElf: { inside: "watchtower", depth: 1.4, offset: 0, width: 1.3, height: 2.6, floor: 0 },
        elf: { inside: "watchtower", depth: 1.2, offset: 0, width: 1.2, height: 2.6, floor: 0 },
        lizard: { inside: "watchtower", depth: 0.3, offset: 0, width: 1.2, height: 2.1, floor: 0 },
    }),
    "tree hall": Object.freeze({ elf: { inside: "keep", depth: 8.1, offset: 0, width: 2, height: 3.2, floor: 0.5 } }),
    "sun temple": Object.freeze({ cat: { inside: "church", depth: 19.9, offset: 0, width: 2.2, height: 3.4, floor: 2.5, foot: { depth: 0.8, offset: 0 } } }),
    ziggurat: Object.freeze({ lizard: { inside: "church", depth: 1.6, offset: -2.64, width: 1.6, height: 2.6, floor: 0.3 } }),
});

/**
 * Whose temple each of the peoples' own temples out in the land is (lore/gods.js): the sun
 * temple Aurelia's, the Dawnmother's, a golden sun her sign; the ziggurat Ithriel's, the Veiled
 * Star's, whose priests read the stars from its top.
 */
export const SITE_PATRONS = Object.freeze({ "sun temple": "aurelia", ziggurat: "ithriel" });

/**
 * Which settlement a building's in (a plan place's id, as the war has its towns): where the player
 * started (`home`), or its own; one out in the land (`site:`: a manor, a watchtower, a castle's
 * keep), the town nearest it the war has of its own people (or of anyone's, if they've none), whose
 * realm it keeps. Null if there's none.
 */
export function townOf(building, { plan, war, start }) {
    if (building.place === "home") {
        return start?.id ?? null;
    }

    if (building.place !== "site") {
        return building.place;
    }

    const [x, y] = building.at;
    const all = (plan?.places ?? []).filter((place) => war?.town(place.id));
    const own = all.filter((place) => place.race === building.people);
    const nearest = (own.length ? own : all).reduce((best, place) => (!best || hypot(place.at[0] - x, place.at[1] - y) < hypot(best.at[0] - x, best.at[1] - y) ? place : best), null);

    return nearest?.id ?? null;
}

/** A site's door, if it's a people's own place that can be gone into (STRUCTURE_DOORS), else null. */
export const structureDoor = (site) => (site.race && STRUCTURE_DOORS[site.kind]?.[site.race]) || null;

// The way to a door, cleared: at least this far either side of its middle, and from this far in
// behind it to this far out past the lot's front (metres)
const WAY_IN = Object.freeze({ across: 1.2, behind: 0.4, out: 1 });

/**
 * Where a building's front door is, and the way to it: { door: { x, z (metres, the middle of its
 * threshold), facing (as characters face: 0 south), width, height, floor }, front (the two squares
 * at the door), outside (the square to come out onto), clear (every square to clear to walk up to
 * it), facing, corner ([x, y]: its lot's north-west corner as it would stand facing south), size
 * ([width, depth] metres) }. Its piece is placed from `origin` (metres: [x, y], or a number for
 * both); its door where its kind's is (ENTRANCES), or where `spec` has it (STRUCTURE_DOORS: a
 * people's own place).
 */
export function entranceOf(piece, origin = 0, spec = entranceSpecOf(piece)) {
    const [ox, oy] = Array.isArray(origin) ? origin : [origin, origin];
    const [width, depth] = [piece.w * PLOT, piece.h * PLOT];
    const { facing } = piece;
    const [cx, cy] = [ox + piece.x, oy + piece.y];
    const [c, s] = [cos(facing), sin(facing)];

    // A point in the lot's own frame (facing south, metres from its north-west corner) turned to
    // face the way it does, about its middle, in the world
    const turn = (u, v) => {
        const [du, dv] = [u - width / 2, v - depth / 2];

        return [cx + du * c + dv * s, cy - du * s + dv * c];
    };
    const squareAt = (u, v) => turn(u, v).map(Math.floor);
    const [u, v] = [width / 2 + spec.offset, depth - spec.depth];
    const [dx, dz] = turn(u, v);
    const front = [squareAt(u - 0.5, v + 0.3), squareAt(u + 0.5, v + 0.3)];
    const outside = squareAt(u, depth + 0.6);
    const across = Math.max(WAY_IN.across, spec.width / 2 + 0.3);
    const clear = [];
    const reach = hypot(width, depth) / 2 + 2;

    for (let y = Math.floor(cy - reach); y <= Math.ceil(cy + reach); y++) {
        for (let x = Math.floor(cx - reach); x <= Math.ceil(cx + reach); x++) {
            const [px, py] = [x + 0.5 - cx, y + 0.5 - cy];
            const pu = width / 2 + px * c - py * s;
            const pv = depth / 2 + px * s + py * c;

            if (Math.abs(pu - u) <= across && pv >= v - WAY_IN.behind && pv <= depth + WAY_IN.out) {
                clear.push([x, y]);
            }
        }
    }

    return {
        door: { x: dx, z: dz, facing, width: spec.width, height: spec.height, floor: spec.floor },
        front,
        outside,
        clear: [...front, outside, ...clear],
        facing,
        corner: [cx - width / 2, cy - depth / 2],
        size: [width, depth],
    };
}

/**
 * Clear the way up to the door of every building of a layout's that can be gone into (its
 * squares not blocked, nor hiding what's behind them), in `blocked` and `opaque` ([y][x]: the
 * layout's own, or copies), its pieces placed from `origin`; but none of its lagoon's squares
 * (`water`: the layout's rows) that none of its plank walks (`walks`) is over.
 */
export function openEntrances(pieces, blocked, opaque, origin = 0, { water = null, walks = [] } = {}) {
    for (const piece of pieces) {
        if (piece.kind !== "landmark" || !ENTERED.includes(piece.name) || !ENTRANCES[piece.name]) {
            continue;
        }

        const [ox, oy] = Array.isArray(origin) ? origin : [origin, origin];

        for (const [x, y] of entranceOf(piece, origin).clear) {
            const [i, j] = [x - ox, y - oy];

            if (blocked[j]?.[i] !== undefined && !(water?.[j]?.[i] && !onWalk(walks, i + 0.5, j + 0.5))) {
                blocked[j][i] = 0;
                opaque[j][i] = 0;
            }
        }
    }
}

// --- Taverns ---

// A taproom, 18 by 15 metres as Wenches and Ale's: the hearth on the west wall, the bar along the
// east with the barrels behind it, the door in the middle of the south wall, and stairs along the
// north wall if there's a floor above; its tables set out one of these ways ([x, y, length]: each
// a table a metre deep with a bench along each side)
const TABLES = Object.freeze({
    four: [[4, 5, 2], [9, 5, 2], [4, 10, 2], [9, 10, 2]],
    long: [[4, 5, 7], [4, 10, 3]],
    six: [[4, 4, 2], [8, 4, 2], [4, 8, 2], [9, 8, 2], [4, 12, 2], [11, 12, 2]],
    hall: [[4, 5, 3], [9, 5, 3], [4, 9, 3], [9, 9, 3]],
    few: [[5, 5, 3], [4, 10, 2], [9, 10, 2]],
});

/** The ways a taproom's tables can be set out. */
export const LAYOUTS = Object.freeze(Object.keys(TABLES));

/** What a taproom's walls can be: plastered and limewashed, or planked, or bare stone. */
export const FINISHES = Object.freeze(["plaster", "plaster-white", "plaster-ochre", "planks", "stone-warm"]);

/** A taproom's plan (interiors.js's characters): its tables set out `layout`'s way, stairs up if `stairs`. */
export function taproomPlan(layout, stairs) {
    const rows = Array.from({ length: 15 }, () => [..."..................".slice(0, 18)]);
    const put = (x, y, char) => {
        rows[y][x] = char;
    };

    if (stairs) {
        for (const y of [0, 1]) {
            put(0, y, "<");

            for (let x = 1; x <= 5; x++) {
                put(x, y, "S");
            }
        }
    }

    for (let y = 6; y <= 9; y++) {
        put(0, y, "H");
        put(1, y, "H");
    }

    for (let y = 3; y <= 10; y++) {
        put(14, y, "C");
    }

    for (let y = 1; y <= 12; y++) {
        put(17, y, "K");
    }

    for (const [x0, y, length] of TABLES[layout]) {
        for (let x = x0; x < x0 + length; x++) {
            put(x, y - 1, "b");
            put(x, y, "T");
            put(x, y + 1, "b");
        }
    }

    put(8, 14, "D");
    put(9, 14, "D");

    return rows.map((row) => row.join(""));
}

// What's upstairs, by the tavern's upstairs (taverns.js UPSTAIRS): who keeps it, and how many of
// its rooms have a courtesan
const KEEPERS = Object.freeze({ bordello: { keeper: "madam", courtesans: 4 }, mixed: { keeper: "innkeeper", courtesans: [1, 2] }, inn: { keeper: "innkeeper", courtesans: 0 } });

/**
 * A tavern's floors: [{ suffix, style (the art's: taproom, upstairs), look (upstairs: a madam's
 * house, "bordello", or an "inn"), finish (the taproom's walls), name, rows, ground, sound,
 * layout }], the taproom first. From its own seed: the taproom's layout and walls, and upstairs
 * as its name has it.
 */
export function tavernRooms(building) {
    const random = createRandom(building.seed);
    const upstairs = building.tavern?.storeys > 1 && building.tavern?.upstairs;
    const layout = random.pick(LAYOUTS);
    const finish = random.pick(FINISHES);
    const floors = [{ suffix: "taproom", style: "taproom", name: building.name, rows: taproomPlan(layout, Boolean(upstairs)), ground: GROUND.cobbles, sound: "taproom", layout, finish }];

    if (upstairs) {
        floors.push({ suffix: "upstairs", style: "upstairs", look: upstairs === "bordello" ? "bordello" : "inn", name: w`Upstairs at ${building.name}`, rows: UPSTAIRS_PLAN, ground: GROUND.planks, sound: "upstairs" });
    }

    return floors;
}

/**
 * A tavern's folk, worked out from its floors (readPlan's maps: the taproom, and upstairs if it
 * has one): [{ local (their part: barkeep, wench, drinker...), title, role, sex, map, square,
 * facing, routine }], as interiors.js tavernFolk's (without their looks: the game makes those from
 * their `seed`).
 */
export function tavernFolkOf(building, taproom, upstairs = null) {
    const random = createRandom(building.seed * 7 + 13);
    const { s, e, n, w: west } = FACING;
    const folk = [];
    const bar = taproom.pieces.find(({ kind }) => kind === "bar");
    const barrels = taproom.pieces.find(({ kind }) => kind === "barrels");
    const free = (x, y) => x >= 0 && y >= 0 && x < taproom.width && y < taproom.height && !taproom.blocked[y][x];
    const sex = () => (random.chance(0.5) ? "f" : "m");

    // The barkeep, behind the bar and at the barrels
    const rows = Array.from({ length: bar.h }, (_, k) => bar.y + k);
    const behind = rows.filter((_, k) => k % 3 === 1).map((y) => ({ square: [bar.x + 1, y], facing: west, group: "bar" }));
    const casks = [barrels.y + 2, barrels.y + Math.floor(barrels.h / 2), barrels.y + barrels.h - 3].map((y) => ({ square: [barrels.x - 1, y], facing: e, act: "pour", group: "barrels" }));

    folk.push({ local: "barkeep", title: w`Barkeep`, role: "barkeep", sex: "m", map: taproom.id, square: behind[0].square, facing: west, routine: { order: "alternate", wait: [2500, 6000], stops: [...behind, ...casks] } });

    // Serving wenches, between the bar and the tables' ends
    const atBar = [rows[2], rows.at(-3)].map((y) => ({ square: [bar.x - 1, y], facing: e, group: "bar" }));
    const atTables = taproom.pieces.filter(({ kind }) => kind === "table").flatMap((table) => [
        free(table.x - 1, table.y) ? { square: [table.x - 1, table.y], facing: e, act: "serve", group: "tables" } : null,
        free(table.x + table.w, table.y) ? { square: [table.x + table.w, table.y], facing: west, act: "serve", group: "tables" } : null,
    ]).filter(Boolean);
    const stops = [...atBar, ...atTables];
    const wenches = random.int(1, 2);

    for (let k = 0; k < wenches; k++) {
        const order = k === 0 ? stops : [...atTables, ...atBar];

        folk.push({ local: k === 0 ? "wench" : "wench2", title: w`Serving wench`, role: "barmaid", sex: "f", map: taproom.id, square: order[k === 0 ? 0 : 1].square, facing: s, routine: { order: "alternate", wait: [1500, 3500], stops: order } });
    }

    // Patrons on the benches, facing their tables (the first few with the parts the barkeep's
    // gossip names)
    const seats = random.shuffle([...(taproom.marks.b ?? [])]).slice(0, random.int(4, 6));
    const parts = [["drinker", w`Drinker`], ["alewife", w`Alewife`], ["farmer", w`Farmer`], ["greybeard", w`Greybeard`], ["tinker", w`Tinker`], ["drover", w`Drover`]];

    seats.forEach(([x, y], k) => {
        const facing = taproom.plan[y + 1]?.[x] === "T" ? s : n;
        const [local, title] = parts[k];
        const who = local === "alewife" ? "f" : local === "greybeard" || local === "farmer" ? "m" : sex();

        folk.push({ local, title, role: "patron", sex: who, map: taproom.id, square: [x, y], facing, routine: { seated: true } });
    });

    // Upstairs: whoever keeps it at the counter, and courtesans in their rooms (the same rooms as
    // Wenches and Ale's: interiors.js tavernFolk)
    if (upstairs) {
        const keep = KEEPERS[building.tavern.upstairs] ?? KEEPERS.inn;
        const theirs = tavernFolk().filter(({ map }) => map === "upstairs");
        const madam = theirs.find(({ id }) => id === "madam");
        const rooms = theirs.filter(({ role }) => role === "courtesan");
        const count = Array.isArray(keep.courtesans) ? random.int(...keep.courtesans) : keep.courtesans;

        folk.push({ ...madam, id: undefined, preset: undefined, local: keep.keeper, title: keep.keeper === "madam" ? w`Madam` : w`Innkeeper`, role: keep.keeper, sex: keep.keeper === "madam" ? "f" : sex(), map: upstairs.id });

        for (const [k, room] of random.shuffle([...rooms]).slice(0, count).entries()) {
            folk.push({ ...room, id: undefined, preset: undefined, local: k === 0 ? "courtesan" : `courtesan${k + 1}`, map: upstairs.id });
        }
    }

    return folk;
}

// --- Smithies ---

// A smithy, 16 by 12 metres: the forge against the north wall, its bellows beside it, a heap of
// charcoal and a rack of tools; the anvil before the forge; the quenching trough to the west; a
// grindstone; the workbench along the west wall and a rack of finished work along the east; the
// door in the middle of the south wall
const SMITHY = [
    "RRRRR..FFFF..OOO",
    ".......FFFF..OOO",
    "......PFFFF.....",
    "................",
    ".QQ.............",
    ".QQ.....A.......",
    "................",
    "...........G....",
    "X...............",
    "X..............R",
    "X..............R",
    "X......DD......R",
];

/** A smithy's floors: its workshop. */
export function smithyRooms(building) {
    return [{ suffix: "forge", style: "smithy", name: building.name, rows: SMITHY, ground: GROUND.soil, sound: "smithy" }];
}

/**
 * A smithy's folk, worked out from its plan: the smith going between the forge (heating the
 * work), the anvil (hammering it) and the trough (quenching it); and the apprentice, at the
 * bellows and the grindstone.
 */
export function smithyFolkOf(building, forge) {
    const random = createRandom(building.seed * 7 + 29);
    const { n, w: west } = FACING;
    const at = (kind) => forge.pieces.find((piece) => piece.kind === kind);
    const [fire, anvil, trough, bellows, stone] = ["forge", "anvil", "trough", "bellows", "grindstone"].map(at);
    const heat = { square: [fire.x + 1, fire.y + fire.h], facing: n, act: "heat", wait: [2500, 4000] };
    const hammer = { square: [anvil.x, anvil.y + 1], facing: n, act: "forge", wait: [4500, 7000] };
    const quench = { square: [trough.x + trough.w, trough.y], facing: west, act: "quench", wait: [2000, 3500] };
    const pump = { square: [bellows.x, bellows.y + 1], facing: n, act: "pump" };
    const crank = { square: [stone.x, stone.y + 1], facing: n, act: "crank" };

    return [
        { local: "smith", title: w`Blacksmith`, role: "smith", sex: random.chance(0.85) ? "m" : "f", map: forge.id, square: hammer.square, facing: n, routine: { order: "cycle", wait: [3000, 5000], stops: [heat, hammer, quench, hammer] } },
        { local: "apprentice", title: w`Apprentice`, role: "apprentice", sex: random.chance(0.7) ? "m" : "f", map: forge.id, square: pump.square, facing: n, routine: { order: "cycle", wait: [4000, 7000], stops: [pump, crank] } },
    ];
}

// --- Temples ---

// A temple of the Six, 16 by 18 metres: its patron's altar on a dais at the north end, their
// statue behind it; the other five's shrines along the walls (three west, two east) and a stand of
// votive candles; pews either side of the aisle, facing the altar; a basin of water either side of
// the door, in the middle of the south wall
const TEMPLE = [
    "................",
    "......ZZZZ......",
    "......aaaa......",
    "................",
    "s..............s",
    "................",
    "..pppp....pppp..",
    "................",
    "s.pppp....pppp.s",
    "................",
    "..pppp....pppp..",
    "................",
    "s.pppp....pppp.v",
    "................",
    "..pppp....pppp..",
    "................",
    "f..............f",
    ".......DD.......",
];

// An abbey's church (the humans' out in their lands): its nave as a town's temple's, but for the
// herbalist's counter in the north-west corner, their shelves of jars and books on the north wall
// behind it
const ABBEY = [
    "eee.............",
    TEMPLE[1],
    ".MMM..aaaa......",
    ...TEMPLE.slice(3),
];

/** A temple's floors: its nave, under its patron; an abbey's (a place worth finding) its herbalist's counter in it. */
export function templeRooms(building) {
    return [{ suffix: "nave", style: "temple", name: building.name, rows: building.place === "site" ? ABBEY : TEMPLE, ground: GROUND.cobbles, sound: "temple", patron: building.patron }];
}

/**
 * Which of the Six each of a temple's shrines is to, in the order they stand (north to south,
 * west then east): the five that aren't its patron, in the order they woke.
 */
export function shrinesOf(patron) {
    return GOD_IDS.filter((id) => id !== patron);
}

/**
 * A temple's folk, worked out from its plan: the priest, going between the altar (blessing the
 * pews) and the shrines (lighting their candles); an acolyte at the votive candles and the
 * basins; and two to four worshippers in the pews, facing the altar.
 */
export function templeFolkOf(building, nave) {
    const random = createRandom(building.seed * 7 + 41);
    const { n, s, e, w: west } = FACING;
    const altar = nave.pieces.find(({ kind }) => kind === "altar");
    const shrines = nave.pieces.filter(({ kind }) => kind === "shrine");
    const votive = nave.pieces.find(({ kind }) => kind === "votive");
    const basins = nave.pieces.filter(({ kind }) => kind === "basin");
    const before = (piece) => (piece.x === 0 ? { square: [1, piece.y], facing: west } : { square: [nave.width - 2, piece.y], facing: e });
    const bless = { square: [altar.x + Math.floor(altar.w / 2), altar.y + altar.h], facing: s, act: "bless", group: "altar", wait: [4000, 7000] };
    const folk = [
        {
            local: "priest",
            title: w`Priest`,
            role: "priest",
            sex: random.chance(0.5) ? "f" : "m",
            map: nave.id,
            square: bless.square,
            facing: s,
            routine: { order: "alternate", wait: [3000, 5000], stops: [bless, ...shrines.map((shrine) => ({ ...before(shrine), act: "light", group: "shrines" }))] },
        },
        {
            local: "acolyte",
            title: w`Acolyte`,
            role: "acolyte",
            sex: random.chance(0.5) ? "f" : "m",
            map: nave.id,
            square: before(votive).square,
            facing: e,
            routine: { order: "cycle", wait: [4000, 8000], stops: [{ ...before(votive), act: "light" }, ...basins.map((basin) => ({ ...before(basin), act: "light" }))] },
        },
    ];

    // Worshippers in the pews, each on a seat of their own, facing the altar
    const seats = random.shuffle([...(nave.marks.p ?? [])]).slice(0, random.int(2, 4));

    seats.forEach(([x, y], k) => {
        folk.push({ local: `worshipper${k + 1}`, title: w`Worshipper`, role: "worshipper", sex: random.chance(0.5) ? "f" : "m", map: nave.id, square: [x, y], facing: n, routine: { seated: true } });
    });

    // An abbey's herbalist behind their counter, turning to their shelves now and then
    const counter = nave.pieces.find(({ kind }) => kind === "counter");

    if (counter) {
        const serves = { square: [counter.x + 1, counter.y - 1], facing: s, wait: [7000, 12000] };
        const shelves = { square: [counter.x, counter.y - 1], facing: n, act: "file", wait: [3000, 5000] };

        folk.push({ local: "herbalist", title: w`Herbalist`, role: "herbalist", sex: random.chance(0.5) ? "f" : "m", map: nave.id, square: serves.square, facing: s, routine: { order: "alternate", wait: [7000, 12000], stops: [serves, shelves] } });
    }

    return folk;
}

// --- Adventurers' guilds ---

// A guild's hall, 20 by 16 metres: the counter across the north, the receptionist behind it and
// shelves of ledgers and scrolls on the wall behind her; the quest board along the west wall;
// tables with benches for the adventurers; a hearth on the east wall, across from the board, and
// the guild's portal beside it (to the other branches the player's been to: core/portals.js);
// on the hearth's other side, against the wall, the great chest that opens on each hero's own
// stash (core/strongroom.js); barrels either side of the door, in the middle of the south wall
const GUILD = [
    "eeeeeeee............",
    "....................",
    "..MMMMMMMM..........",
    "....................",
    "q..................+",
    "q.....bbb.....bbb..+",
    "q.....TTT.....TTT..H",
    "q.....bbb.....bbb..H",
    "q..................H",
    "......bbb.....bbb...",
    "......TTT.....TTT...",
    "......bbb.....bbb..U",
    "...................U",
    "...................U",
    "KK................KK",
    ".........DD.........",
];

/** A guild's floors: its hall. */
export function guildRooms(building) {
    return [{ suffix: "hall", style: "guild", name: building.name, rows: GUILD, ground: GROUND.planks, sound: "guild" }];
}

// What an adventurer can be (their look: characters/folk.js)
const CALLINGS = Object.freeze(["warrior", "ranger", "mage", "rogue", "cleric"]);

/**
 * A guild's folk, worked out from its plan: the receptionist behind the counter (stamping
 * notices, and at the shelves); adventurers reading the quest board, and one at the counter;
 * and more at the tables, drinking.
 */
export function guildFolkOf(building, hall) {
    const random = createRandom(building.seed * 7 + 53);
    const { n, s, w: west } = FACING;
    const counter = hall.pieces.find(({ kind }) => kind === "counter");
    const shelves = hall.pieces.find(({ kind }) => kind === "shelves");
    const board = hall.pieces.find(({ kind }) => kind === "board");
    const behind = [counter.x + 2, counter.x + counter.w - 3].map((x) => ({ square: [x, counter.y - 1], facing: s, act: "stamp", group: "counter" }));
    const filing = { square: [shelves.x + 2, shelves.y + 1], facing: n, act: "file", group: "shelves" };
    const reading = [1, 3].map((dy) => ({ square: [board.x + 1, board.y + dy], facing: west, act: "read", group: "board", wait: [5000, 9000] }));
    const asking = { square: [counter.x + 3, counter.y + 1], facing: n, group: "counter", wait: [6000, 10000] };
    const callings = random.shuffle([...CALLINGS]);
    const sex = () => (random.chance(0.5) ? "f" : "m");
    const folk = [
        { local: "receptionist", title: w`Guild receptionist`, role: "receptionist", sex: "f", map: hall.id, square: behind[0].square, facing: s, routine: { order: "alternate", wait: [3000, 6000], stops: [...behind, filing] } },
        { local: "adventurer", title: w`Adventurer`, role: "adventurer", look: callings[0], sex: sex(), map: hall.id, square: reading[0].square, facing: west, routine: { order: "alternate", wait: [4000, 8000], stops: [reading[0], asking] } },
        { local: "adventurer2", title: w`Adventurer`, role: "adventurer", look: callings[1], sex: sex(), map: hall.id, square: reading[1].square, facing: west, routine: { order: "cycle", wait: [6000, 12000], stops: [reading[1]] } },
    ];

    // More at the tables, drinking to their last job (patrons, as in a tavern, talking as
    // adventurers do)
    const seats = random.shuffle([...(hall.marks.b ?? [])]).slice(0, random.int(2, 4));

    seats.forEach(([x, y], k) => {
        const facing = hall.plan[y + 1]?.[x] === "T" ? s : n;

        folk.push({ local: `adventurer${k + 3}`, title: w`Adventurer`, role: "patron", talk: "adventurer", look: callings[(k + 2) % callings.length], sex: sex(), map: hall.id, square: [x, y], facing, routine: { seated: true, act: "toast", every: [9000, 18000] } });
    });

    // (One of every calling the threads' talk asks for among them always (core/rare.js
    // TALK_CALLINGS: a mage, who hears what other mages hear, a rumour of the world's to tell), the
    // last at the tables taking one up if none has it, then the one before them; never one of those
    // callings already)
    const spare = folk.filter(({ look }) => look && !TALK_CALLINGS.includes(look)).reverse();

    TALK_CALLINGS.filter((calling) => !folk.some(({ look }) => look === calling)).forEach((calling, k) => {
        if (spare[k]) {
            spare[k].look = calling;
        }
    });

    return folk;
}

// --- Town halls ---

// A town hall's chamber, 18 by 14 metres: shelves of the town's rolls along the north wall, the
// reeve's long desk before them; the council table in the middle with benches either side; the
// notices on the west wall; a hearth on the east; the strongboxes by the walls; benches for
// petitioners along the south wall either side of the door
const HALL = [
    "eeeee.......eeeee.",
    "..................",
    "...MMMMMMMMMM.....",
    ".................H",
    "q................H",
    "q...bbbbbbbb.....H",
    "q...TTTTTTTT......",
    "q...bbbbbbbb......",
    "..................",
    "c................c",
    "..................",
    "bbbb..........bbbb",
    "..................",
    "........DD........",
];

/** A town hall's floors: its chamber. */
export function hallRooms(building) {
    return [{ suffix: "chamber", style: "hall", name: building.name, rows: HALL, ground: GROUND.planks, sound: "hall" }];
}

/**
 * A town hall's folk, worked out from its plan: the reeve behind the desk (stamping, and at the
 * rolls); the clerk at the rolls and the notices; and petitioners on the benches, waiting.
 */
export function hallFolkOf(building, chamber) {
    const random = createRandom(building.seed * 11 + 17);
    const { n, s, w: west } = FACING;
    const desk = chamber.pieces.find(({ kind }) => kind === "counter");
    const shelves = chamber.pieces.filter(({ kind }) => kind === "shelves");
    const board = chamber.pieces.find(({ kind }) => kind === "board");
    const behind = [desk.x + 2, desk.x + desk.w - 3].map((x) => ({ square: [x, desk.y - 1], facing: s, act: "stamp", group: "desk" }));
    const rolls = shelves.map((each) => ({ square: [each.x + 2, each.y + 1], facing: n, act: "file", group: "rolls" }));
    const notices = [1, 2].map((dy) => ({ square: [board.x + 1, board.y + dy], facing: west, act: "read", group: "notices", wait: [4000, 8000] }));
    const sex = () => (random.chance(0.5) ? "f" : "m");
    const folk = [
        { local: "reeve", title: w`Reeve`, role: "reeve", sex: sex(), map: chamber.id, square: behind[0].square, facing: s, routine: { order: "alternate", wait: [4000, 7000], stops: [...behind, rolls[0]] } },
        { local: "clerk", title: w`Clerk`, role: "clerk", sex: sex(), map: chamber.id, square: rolls[1].square, facing: n, routine: { order: "cycle", wait: [4000, 8000], stops: [rolls[1], notices[0], rolls[0], notices[1]] } },
    ];

    // Petitioners on the benches by the door, waiting their turn
    const southern = (chamber.marks.b ?? []).filter(([, y]) => y > desk.y + 6);
    const seats = random.shuffle([...southern]).slice(0, random.int(1, 3));

    seats.forEach(([x, y], k) => {
        folk.push({ local: `petitioner${k + 1}`, title: w`Petitioner`, role: "petitioner", sex: sex(), map: chamber.id, square: [x, y], facing: n, routine: { seated: true } });
    });

    return folk;
}

// --- Keeps ---

// A keep's great hall, 22 by 16 metres: two thrones against the north wall, the carpet laid from
// them to the door in the middle of the south wall; the steward's desk to the west of the thrones
// and the armoury's racks in the north-west corner, shelves in the north-east and strongboxes
// by them; the council's two tables with their benches either side of the carpet; the war table
// below them to the west (core/wartable.js); a hearth in each side wall; pillars down the hall
const KEEP = [
    "RRR.......YY.......eee",
    "..........rr..........",
    "..MMM.....rr.....c..c.",
    "..........rr..........",
    "...I......rr......I...",
    "H.........rr.........H",
    "H..bbbbb..rr..bbbbb..H",
    "H..TTTTT..rr..TTTTT..H",
    "...bbbbb..rr..bbbbb...",
    "...I......rr......I...",
    ".....NNNN.rr..........",
    ".....NNNN.rr..........",
    "...I......rr......I...",
    "..........rr..........",
    "..........rr..........",
    "..........DD..........",
];

// A people's castle's keep (out in its lands, not a town's), its great hall as a town keep's but
// for the stairs down to its undercroft in the north-west corner, where the racks were (they're
// below now), the steward's desk to the east of the thrones
const CASTLE_KEEP = [
    ".SSSSS>...YY.......eee",
    ".SSSSS>...rr..........",
    "..........rr...MMM.c.c",
    ...KEEP.slice(3),
];

// Its undercroft, 24 by 16 metres, vaulted on four pillars: the stairs up to the great hall along
// the north wall, rising east from their foot in the north-west corner; the quartermaster's
// armoury beside them, the castle's arms racked on the wall behind their counter, a suit of
// armour on a stand either side of it; the castle's forge in the north-east (as a smithy's: its
// coals, bellows, anvil, quenching trough, grindstone and workbench); the garrison's long table
// and its benches between the pillars; the arcanist's corner in the south-west, their shelves of
// jars and bottles on the south wall behind their counter, their worktable beside it; barrels on
// the west wall and strongboxes in the south-east corner
const UNDERCROFT = [
    "<SSSSS...RRRRR.OOOFFFF..",
    "<SSSSS.........OOOFFFF..",
    "........nMMMMMn..PFFFF..",
    "........................",
    "..............QQ........",
    "..............QQ...A....",
    "........I.......I.......",
    "........................",
    "K.........bbbbb.........",
    "K.........TTTTT.......G.",
    "K.........bbbbb........X",
    "........I.......I......X",
    ".......................X",
    "..MMMM..................",
    "........TTT.............",
    ".eeeeee.TTT..........cc.",
];

/**
 * A keep's floors: its great hall; a people's castle's (out in its lands: its site's kind
 * "castle"), with its undercroft below.
 */
export function keepRooms(building) {
    if (building.siteKind !== "castle") {
        return [{ suffix: "great-hall", style: "keep", name: building.name, rows: KEEP, ground: GROUND.cobbles, sound: "keep" }];
    }

    return [
        { suffix: "great-hall", style: "keep", name: building.name, rows: CASTLE_KEEP, ground: GROUND.cobbles, sound: "keep" },
        { suffix: "undercroft", style: "undercroft", name: w`The undercroft of ${building.name}`, rows: UNDERCROFT, ground: GROUND.cobbles, sound: "undercroft" },
    ];
}

/**
 * A castle keep's undercroft's folk, worked out from its plan: the castle's smith and their
 * apprentice at its forge (as a smithy's); its quartermaster behind their counter, going to look
 * over the racks now and then; its arcanist behind theirs, at their shelves and at their
 * worktable in turn.
 */
export function undercroftFolkOf(building, under) {
    const random = createRandom(building.seed * 19 + 3);
    const { n, s } = FACING;
    const [smith, apprentice] = smithyFolkOf(building, under);
    const at = (kind, below) => under.pieces.find((piece) => piece.kind === kind && (below ? piece.y > under.height / 2 : piece.y < under.height / 2));
    const [armoury, arcane] = [at("counter", false), at("counter", true)];
    const table = under.pieces.find((piece) => piece.kind === "table" && piece.h > 1);
    const shelves = at("shelves", true);
    const sex = (share) => (random.chance(share) ? "f" : "m");
    const middle = (piece) => piece.x + Math.floor(piece.w / 2);
    const keeps = { square: [middle(armoury), armoury.y - 1], facing: s, wait: [7000, 12000] };
    const looks = { square: [armoury.x + armoury.w - 1, armoury.y - 1], facing: n, wait: [3000, 5000] };
    const serves = { square: [arcane.x + 1, arcane.y + 1], facing: n, wait: [7000, 12000] };
    const reaches = { square: [shelves.x + shelves.w - 2, shelves.y - 1], facing: s, wait: [3000, 5000] };
    const works = { square: [table.x + 1, table.y - 1], facing: s, act: "read", wait: [4000, 7000] };

    return [
        { ...smith, talk: "castleSmith" },
        apprentice,
        { local: "quartermaster", title: w`Quartermaster`, role: "quartermaster", sex: sex(0.3), map: under.id, square: keeps.square, facing: s, routine: { order: "alternate", wait: [7000, 12000], stops: [keeps, looks] } },
        { local: "arcanist", title: w`Arcanist`, role: "arcanist", sex: sex(0.5), map: under.id, square: serves.square, facing: n, routine: { order: "cycle", wait: [6000, 10000], stops: [serves, reaches, serves, works] } },
    ];
}

/**
 * A keep's folk, worked out from its plan: the ruler on their throne (named for their people's
 * ruler by the host, as the war has them: core/host.js); the steward between the desk, the
 * shelves and the throne; councillors at the tables; and sentries either side of the thrones and
 * of the door.
 */
export function keepFolkOf(building, hall) {
    const random = createRandom(building.seed * 13 + 29);
    const { n, s, e } = FACING;
    const [throne] = hall.marks.Y;
    const desk = hall.pieces.find(({ kind }) => kind === "counter");
    const shelves = hall.pieces.find(({ kind }) => kind === "shelves");
    const [door] = hall.marks.D;
    const sex = () => (random.chance(0.5) ? "f" : "m");
    const stops = [
        { square: [desk.x + 1, desk.y - 1], facing: s, act: "stamp", group: "desk" },
        { square: [shelves.x + 1, shelves.y + 1], facing: n, act: "file", group: "shelves" },
        { square: [throne[0] - 1, throne[1] + 1], facing: e, group: "throne", wait: [5000, 9000] },
    ];
    const folk = [
        { local: "ruler", title: w`Ruler`, role: "ruler", sex: sex(), map: hall.id, square: [...throne], facing: s, routine: { seated: true } },
        { local: "steward", title: w`Steward`, role: "steward", sex: sex(), map: hall.id, square: stops[0].square, facing: s, routine: { order: "alternate", wait: [4000, 8000], stops } },
    ];

    // Councillors at the tables, a seat each
    const seats = random.shuffle([...(hall.marks.b ?? [])]).slice(0, random.int(2, 3));

    seats.forEach(([x, y], k) => {
        const facing = hall.plan[y + 1]?.[x] === "T" ? s : n;

        folk.push({ local: `councillor${k + 1}`, title: w`Councillor`, role: "councillor", sex: sex(), map: hall.id, square: [x, y], facing, routine: { seated: true } });
    });

    // Sentries: either side of the thrones, and inside the door
    const posts = [
        [[throne[0] - 2, throne[1] + 1], s],
        [[throne[0] + 3, throne[1] + 1], s],
        [[door[0] - 2, door[1] - 1], n],
        [[door[0] + 3, door[1] - 1], n],
    ];

    posts.forEach(([square, facing], k) => {
        folk.push({ local: `sentry${k + 1}`, title: w`Sentry`, role: "sentry", sex: random.chance(0.25) ? "f" : "m", map: hall.id, square, facing, routine: { order: "cycle", wait: [8000, 14000], stops: [{ square, facing }] } });
    });

    return folk;
}

// --- Barracks ---

// A barracks' long room, 18 by 14 metres (a village's guardhouse's the same): the racks of the
// garrison's arms along the north wall and its barrels beside them; the captain's desk in the
// north-east, their post behind it and the garrison's rolls on the shelves at their back; bunks
// along the west wall and at the south end of the east, the hearth between; the mess table and
// its benches in the middle; strongboxes by the door. Where the guardsmen stand (`g`), the
// furthest from the door first
const BARRACKS = [
    "RRRRRR.KK...eeeee.",
    ".............l....",
    "B...........MMMMM.",
    "B...g.............",
    "......bbbbbb.....H",
    "B.....TTTTTT..g..H",
    "B.....bbbbbb.....H",
    "...g..............",
    "B.............g..B",
    "B......g.........B",
    "..........g.......",
    "B................B",
    "B.............cc.B",
    "........DD........",
];

/** A barracks' floors: its long room (a village's guardhouse's as a barracks'). */
export function barracksRooms(building) {
    return [{ suffix: "quarters", style: "barracks", name: building.name, rows: BARRACKS, ground: GROUND.planks, sound: "hall" }];
}

/**
 * Where a barracks' garrison stands in it (host.js stands them there, of whoever holds its town):
 * its captain behind their desk, and its guardsmen at their posts, the furthest from the door
 * first. { captain: { square, facing }, posts: [{ square, facing }] }
 */
export function barracksPosts(quarters) {
    const { n, s } = FACING;
    const [captain] = quarters.marks.l;
    const [door] = quarters.marks.D;
    const posts = (quarters.marks.g ?? []).map(([x, y]) => ({ square: [x, y], facing: y < quarters.height / 2 ? s : n }));

    return { captain: { square: [...captain], facing: s }, posts: posts.sort((a, b) => hypot(b.square[0] - door[0], b.square[1] - door[1]) - hypot(a.square[0] - door[0], a.square[1] - door[1])) };
}

// --- The specialists', the masters' and the crafters' shops (docs/WAR.md *Shops*) ---

// A swordsmith's, 18 by 12 metres: racks of blades along the back wall and down the walls, shelves
// of hilts and scabbards between them, the counter across the room, two display tables either
// side of the runner up from the door, a whetting bench and a grindstone, strongboxes by the door
const SWORDSMITH = [
    "RRRR..eeeeee..RRRR",
    "..................",
    "R.....MMMMMM.....R",
    "R.......rr.......R",
    "R...TT..rr..TT...R",
    "R...TT..rr..TT...R",
    "........rr........",
    "X.......rr......G.",
    "X.......rr........",
    "R.......rr.......R",
    "c.......rr.......c",
    "........DD........",
];

// An armorer's: racks of shields behind the counter, shelves of helms and gauntlets either side,
// harness on its stands in two rows down the room, workbenches for fitting
const ARMORER = [
    "eeee..RRRRRR..eeee",
    "..................",
    "n.....MMMMMM.....n",
    "........rr........",
    "n..n....rr....n..n",
    "........rr........",
    "n..n....rr....n..n",
    "........rr........",
    "X.......rr.......X",
    "X.......rr.......X",
    "c.......rr.......c",
    "........DD........",
];

// An occult scriptorium: shelves of books and scrolls all round, the counter, two copying desks
// either side, candle stands, lecterns by the walls
const SCRIPTORIUM = [
    "eeeeee.eeee.eeeeee",
    "..................",
    "e.....MMMMMM.....e",
    "e.......rr.......e",
    "e..TT...rr...TT..e",
    "e..TT...rr...TT..e",
    "e.......rr.......e",
    "..v.....rr.....v..",
    "e.......rr.......e",
    "e..o....rr....o..e",
    "e.......rr.......e",
    "........DD........",
];

// An alchemist's: shelves of phials and jars all round, the counter, two worktables with their
// stills, casks along the walls
const ALCHEMIST = [
    "eeeeee.eeee.eeeeee",
    "..................",
    "K.....MMMMMM.....K",
    "K.......rr.......K",
    "e..TT...rr...TT..e",
    "e..TT...rr...TT..e",
    "e.......rr.......e",
    "........rr........",
    "K.......rr.......e",
    "K.......rr.......e",
    "c.......rr.......c",
    "........DD........",
];

// The Mystic Emporium: shelves of curios round the walls, the counter, a stand at each side
// wearing a robe of the arcane, two tables with the orbs and the jewels, candles
const EMPORIUM = [
    "eeeeee.eeee.eeeeee",
    "..................",
    "e.....MMMMMM.....e",
    "e.......rr.......e",
    "e..n....rr....n..e",
    "........rr........",
    "e..TT...rr...TT..e",
    "e..TT...rr...TT..e",
    "..v.....rr.....v..",
    "e.......rr.......e",
    "c.......rr.......c",
    "........DD........",
];

// --- The crafters' shops (docs/CRAFTING.md *The crafters*) ---

// A bowyer's: racks of bows and staves along the back wall and down the walls, shelves of
// quivers and sheaves of arrows between them, the counter, two tables of bows and staves either
// side of the runner, shaving benches by the walls, casks of shafts, strongboxes by the door
const BOWYER = [
    "RRRR..eeeeee..RRRR",
    "..................",
    "R.....MMMMMM.....R",
    "R.......rr.......R",
    "R...TT..rr..TT...R",
    "R...TT..rr..TT...R",
    "........rr........",
    "X.......rr.......X",
    "X.......rr.......X",
    "K.......rr.......K",
    "c.......rr.......c",
    "........DD........",
];

// A leatherworker's: hides stretched on their frames along the back wall and down the walls,
// shelves of what's made of them either side, the counter, two cutting tables, jerkins on their
// stands, benches with the awls and mallets, a tub of tan by the wall
const LEATHERWORKER = [
    "eeee..RRRRRR..eeee",
    "..................",
    "R.....MMMMMM.....R",
    "R.......rr.......R",
    "R..TT...rr...TT..R",
    "R..TT...rr...TT..R",
    "........rr........",
    "X.......rr.......X",
    "X.......rr.......X",
    "n.......rr.......K",
    "c.......rr.......c",
    "........DD........",
];

// A tailor's: shelves of bolts of cloth all round, the counter, dummies wearing what's made
// either side, two cutting tables, candle stands to sew by
const TAILOR = [
    "eeeeee.eeee.eeeeee",
    "..................",
    "e.....MMMMMM.....e",
    "e.......rr.......e",
    "e..n....rr....n..e",
    "........rr........",
    "e..TT...rr...TT..e",
    "e..TT...rr...TT..e",
    "..v.....rr.....v..",
    "e.......rr.......e",
    "c.......rr.......c",
    "........DD........",
];

// A jeweller's: shelves of caskets and plate all round, the counter, two glass cases of rings
// and amulets, benches with the loupe and the little anvil, candle stands, strongboxes
const JEWELLER = [
    "eeeeee.eeee.eeeeee",
    "..................",
    "e.....MMMMMM.....e",
    "e.......rr.......e",
    "e..TT...rr...TT..e",
    "e..TT...rr...TT..e",
    "..v.....rr.....v..",
    "X.......rr.......X",
    "X.......rr.......X",
    "e.......rr.......e",
    "c.......rr.......c",
    "........DD........",
];

/**
 * Each shop inside: its plan, and its keeper's part (`role`: how they dress), title, and the
 * name the shop goes by (`named`: by the keeper's family name, or its own).
 */
export const SHOP_INSIDES = Object.freeze({
    swordsmith: { rows: SWORDSMITH, role: "smith", title: w`Swordsmith`, named: (family) => w`${family}'s Blades` },
    armorer: { rows: ARMORER, role: "smith", title: w`Armorer`, named: (family) => w`${family}'s Harness` },
    scriptorium: { rows: SCRIPTORIUM, role: "arcanist", title: w`Scribe`, named: () => w`the Occult Scriptorium` },
    alchemist: { rows: ALCHEMIST, role: "herbalist", title: w`Alchemist`, named: (family) => w`${family}'s Apothecary` },
    masterSwordsmith: { rows: SWORDSMITH, role: "quartermaster", title: w`Master Swordsmith`, named: () => w`the Master Swordsmith's` },
    masterArmorer: { rows: ARMORER, role: "quartermaster", title: w`Master Armorer`, named: () => w`the Master Armorer's` },
    emporium: { rows: EMPORIUM, role: "arcanist", title: w`Proprietor`, named: () => w`the Mystic Emporium` },
    // (The crafters' keepers dressed for the work, as roles.js has them: the bowyer aproned, the
    // leatherworker as a smith is, the tailor and the jeweller in good plain cloth, as an
    // innkeeper is)
    bowyer: { rows: BOWYER, role: "apprentice", title: w`Bowyer`, named: (family) => w`${family}'s Bows` },
    leatherworker: { rows: LEATHERWORKER, role: "smith", title: w`Leatherworker`, named: (family) => w`${family}'s Leathers` },
    tailor: { rows: TAILOR, role: "innkeeper", title: w`Tailor`, named: (family) => w`${family}'s Tailoring` },
    jeweller: { rows: JEWELLER, role: "innkeeper", title: w`Jeweller`, named: (family) => w`${family}'s Jewels` },
});

/** A shop's floor: its one room (SHOP_INSIDES), drawn as its kind's (`look`). */
export function shopRooms(building) {
    return [{ suffix: "shop", style: "shop", look: building.kind, name: building.name, rows: SHOP_INSIDES[building.kind].rows, ground: GROUND.planks, sound: "shop" }];
}

/**
 * A shop's keeper, worked out from its plan: behind the counter, serving, and now and then at the
 * shelves or racks along the back wall; selling the shop's wares (core/progress.js SHOPS: its
 * `shop`, the shop's kind), and talking as its kind of keeper does (core/dialogue.js: `talk`).
 */
export function shopFolkOf(building, floor) {
    const random = createRandom(building.seed * 23 + 11);
    const { n, s } = FACING;
    const inside = SHOP_INSIDES[building.kind];
    const [counter] = floor.pieces.filter(({ kind }) => kind === "counter");
    const keeps = { square: [counter.x + Math.floor(counter.w / 2), counter.y - 1], facing: s, wait: [8000, 14000] };
    const back = floor.pieces.filter(({ kind, y }) => y === 0 && (kind === "shelves" || kind === "rack"));
    const reaches = random.shuffle(back).slice(0, 2).map((piece) => ({ square: [piece.x + Math.floor(piece.w / 2), 1], facing: n, wait: [2500, 4500] }));

    return [{ local: "keeper", title: inside.title, role: inside.role, talk: building.kind, shop: building.kind, sex: random.chance(0.45) ? "f" : "m", map: floor.id, square: keeps.square, facing: s, routine: { order: "cycle", wait: [6000, 10000], stops: [keeps, ...reaches.flatMap((reach) => [reach, keeps])] } }];
}

// --- The places worth finding gone into (core/places.js; sites.js entranceAt) ---

// An outlaws' cave, 16 by 16 metres: a passage in from its mouth (the door, south) to a chamber,
// their bedrolls and their fire in it, their chief by the chest at the back
const CAVE = [
    "################",
    "#####......#####",
    "###..........###",
    "##....l..h....##",
    "##............##",
    "#..g........g..#",
    "#..............#",
    "#..uu....x.....#",
    "#..............#",
    "##..g.......u.##",
    "###..........###",
    "#####......#####",
    "######....######",
    "#######..#######",
    "#######..#######",
    "#######DD#######",
];

// The dragon's lair, 22 by 18: a great cavern in from its mouth, bones about it, its hoard heaped
// at the back
const LAIR = [
    "######################",
    "#######........#######",
    "#####............#####",
    "####......hh......####",
    "###.....j.l..j.....###",
    "##..................##",
    "##..j...........j...##",
    "#....................#",
    "#.........j..........#",
    "#....................#",
    "##..g............g..##",
    "###................###",
    "####..j.......j...####",
    "######..........######",
    "########......########",
    "#########....#########",
    "#########....#########",
    "##########DD##########",
];

// A broken watchtower's two floors, 9 by 9: below, stairs up along the north wall (as a tavern's,
// rising east from their foot) and its door in the south wall; above, open to the sky where its
// top's fallen in, rubble about, its holders' chief by their chest
const TOWER = [
    "<SSSSS...",
    "<SSSSS...",
    ".........",
    "..g......",
    ".........",
    "......g..",
    ".........",
    ".........",
    "....DD...",
];
const TOWER_TOP = [
    ".SSSSS>..",
    ".SSSSS>..",
    ".........",
    ".........",
    "..l....#.",
    ".........",
    ".h.......",
    "....#....",
    ".........",
];

// The Tower of Sar Mordal's two floors (the wizard Sinclair's, abandoned: core/creatures.js LAIRS
// "rift tower"), 12 by 12. Below, his hall gone to ruin: the stairs up along the north wall, as a
// watchtower's; his shelves of books along the walls, the long table, heaps of what's fallen, old
// bones and someone who died there; the rift's green light seeping up through a crack across the
// floor; two of the riftlings keeping it. Above, his study, its top fallen in and open to the sky:
// his shelves, his table, his lectern (his journal on it), the rift stalker by his hoard, a
// riftling with it, rubble and bones about
const RIFT_HALL = [
    "<SSSSS..eeee",
    "<SSSSS......",
    "...........e",
    "e.......m..e",
    "e..g.......e",
    "e...TTT.....",
    "....TTT.....",
    "..j......g..",
    "m.......i...",
    "............",
    "..........m.",
    ".....DD.....",
];
const RIFT_STUDY = [
    ".SSSSS>.eeee",
    ".SSSSS>.....",
    "...........e",
    "e..........e",
    "e...o....l..",
    "e...........",
    "....TT......",
    "....TT...#..",
    "..g.........",
    ".h......j...",
    "..........#.",
    "m...........",
];

// A people's watchtower, kept (9 by 9, as a broken one): below, the guardroom, the stairs up along
// the north wall, the racks of their arms by them, a table and its benches, barrels by the west
// wall; above, its parapet whole, a brazier burning. Where outlaws holding it stand marked, as a
// broken one's
const KEPT_TOWER = [
    "<SSSSSRRR",
    "<SSSSS...",
    "...bbb...",
    "...TTT...",
    "..gbbb...",
    "K........",
    "K.....g..",
    ".........",
    "....DD...",
];
const KEPT_TOP = [
    ".SSSSS>..",
    ".SSSSS>..",
    ".........",
    ".........",
    "..l......",
    ".........",
    ".h.....x.",
    ".........",
    ".........",
];

/** A cave's floor: (insides.js `rooms`) */
export function caveRooms(building) {
    return [{ suffix: "cave", style: "cave", name: building.name, rows: CAVE, ground: GROUND.soil, sound: "cave" }];
}

// The crypt under an old hall's ruins, 16 by 18: down its stair (the door, south) into a vaulted
// aisle between two rows of pillars, tombs either side, bones about, to an apse at the back where
// the dead's master keeps their chest, candles burning either side before it
const CRYPT = [
    "################",
    "######.j..######",
    "#####..lh..#####",
    "####........####",
    "#..k........k..#",
    "#..............#",
    "#.tt..I..I..tt.#",
    "#..............#",
    "#.g..........g.#",
    "#.tt..I..I..tt.#",
    "#..............#",
    "#...j......j...#",
    "#.tt..I..I..tt.#",
    "#..............#",
    "####..g..g..####",
    "######....######",
    "#######..#######",
    "#######DD#######",
];

/** The crypt's floor, under an old hall's ruins. */
export function cryptRooms(building) {
    return [{ suffix: "crypt", style: "crypt", name: w`The crypt under ${building.name}`, rows: CRYPT, ground: GROUND.courtyard, sound: "crypt" }];
}

// A ruined castle's keep, its great hall, 20 by 16: open to the sky, its floors and roof fallen in
// heaps, two rows of its pillars standing (some broken), bones about; at the back the dais and its
// two thrones, the wight lord before them by its hoard, its skeletons guarding the hall; in by the
// breach where its door was (south)
const RUIN = [
    "####################",
    "#..j.....YY.....m..#",
    "#.......l..h.......#",
    "#..................#",
    "#..I....g..g....I..#",
    "#..................#",
    "#.mm...........j...#",
    "#..I............I..#",
    "#..........mm......#",
    "#..j...............#",
    "#..I....g..g....I..#",
    "#..................#",
    "#....m.........j...#",
    "#..................#",
    "#..................#",
    "#########DD#########",
];

/** A ruined castle's keep's great hall, open to the sky. */
export function ruinRooms(building) {
    return [{ suffix: "hall", style: "ruin", name: w`The great hall of ${building.name}`, rows: RUIN, ground: GROUND.cobbles, sound: "ruin" }];
}

/** The dragon's lair's floor. */
export function lairRooms(building) {
    return [{ suffix: "lair", style: "lair", name: building.name, rows: LAIR, ground: GROUND.soil, sound: "lair" }];
}

/** A broken watchtower's two floors. */
export function towerRooms(building) {
    return [
        { suffix: "ground", style: "tower", name: building.name, rows: TOWER, ground: GROUND.courtyard, sound: "tower" },
        { suffix: "top", style: "tower-top", name: w`The top of ${building.name}`, rows: TOWER_TOP, ground: GROUND.courtyard, sound: "tower" },
    ];
}

/** The Tower of Sar Mordal's two floors: Sinclair's hall, and his study at the top, his journal on its lectern (core/writings.js). */
export function riftTowerRooms(building) {
    return [
        { suffix: "hall", style: "rift-hall", name: building.name, rows: RIFT_HALL, ground: GROUND.courtyard, sound: "tower" },
        { suffix: "study", style: "rift-study", name: w`Sinclair's study`, rows: RIFT_STUDY, ground: GROUND.courtyard, sound: "tower", writing: "sinclair" },
    ];
}

/** A people's watchtower's two floors, kept (`look`: the art's). */
export function watchtowerRooms(building) {
    return [
        { suffix: "ground", style: "tower", look: "kept", name: building.name, rows: KEPT_TOWER, ground: GROUND.cobbles, sound: "tower" },
        { suffix: "top", style: "tower-top", look: "kept", name: w`The top of ${building.name}`, rows: KEPT_TOP, ground: GROUND.planks, sound: "tower" },
    ];
}

/**
 * A people's watchtower's folk, from its plans: a lookout at the top, going round its parapet,
 * looking out each way; a sentry below, by the door, and at the end of the table now and then;
 * and the garrison's quartermaster before the racks, selling what's on them (the watch's shop).
 */
export function watchFolkOf(building, ground, top) {
    const random = createRandom(building.seed * 17 + 5);
    const { n, s, e, w: west } = FACING;
    const [door] = ground.marks.D;
    const [table] = ground.marks.T;
    const looks = [
        { square: [4, 2], facing: n },
        { square: [top.width - 2, 4], facing: e },
        { square: [4, top.height - 2], facing: s },
        { square: [1, 5], facing: west },
    ];
    const below = [
        { square: [door[0] - 1, door[1] - 1], facing: s, wait: [8000, 14000] },
        { square: [table[0] + 3, table[1]], facing: west, wait: [4000, 7000] },
    ];

    // (The garrison's quartermaster before its racks, selling what's on them: the watch's own shop)
    const [rack] = ground.pieces.filter(({ kind }) => kind === "rack");
    const keeps = { square: [rack.x + 1, rack.y + 1], facing: s, wait: [7000, 12000] };
    const racked = { ...keeps, facing: n, wait: [3000, 5000] };

    return [
        { local: "lookout", title: w`Lookout`, role: "sentry", sex: random.chance(0.3) ? "f" : "m", map: top.id, square: looks[0].square, facing: n, routine: { order: "cycle", wait: [6000, 11000], stops: looks } },
        { local: "sentry", title: w`Sentry`, role: "sentry", sex: random.chance(0.3) ? "f" : "m", map: ground.id, square: below[0].square, facing: s, routine: { order: "alternate", wait: [8000, 14000], stops: below } },
        { local: "quartermaster", title: w`Quartermaster`, role: "quartermaster", talk: "watchQuartermaster", shop: "watch", sex: random.chance(0.3) ? "f" : "m", map: ground.id, square: keeps.square, facing: s, routine: { order: "alternate", wait: [7000, 12000], stops: [keeps, racked] } },
    ];
}

// --- The dungeons (core/dungeons: docs/DUNGEONS.md) ---

/**
 * How strong a dungeon is (its first level's packs: core/dungeons/build.js): its land's tier
 * (creatures.js tierAt), from how far its way in is from where any people's players start, so the
 * same for everyone who comes to it.
 */
export function dungeonTier(plan, site) {
    const homes = RACES.map(({ id }) => startFor(plan, id)?.at).filter(Boolean);

    return homes.length ? tierAt(site.at, homes, landAt(plan, ...site.at).biome) : 1;
}

// Which level of a dungeon a floor is, said ("the second level"); a hell's by its realm's name
// A people's place gone into, named for the place: "Silverbough Tree Hall". Each kind's whole (a
// language says "the tree hall of Silverbough" its own way, and a hall's isn't a tower's); a
// kind with no words of its own, its name and its kind as they are, each word begun with a capital
const SITES_NAMED = Object.freeze({
    castle: (name) => w`${name} Castle`,
    watchtower: (name) => w`${name} Watchtower`,
    "tree hall": (name) => w`${name} Tree Hall`,
    "sun temple": (name) => w`${name} Sun Temple`,
    ziggurat: (name) => w`${name} Ziggurat`,
    abbey: (name) => w`${name} Abbey`,
    manor: (name) => w`${name} Manor`,
});
const siteNamed = (site) => SITES_NAMED[site.kind]?.(site.name) ?? w`${site.name} ${site.kind.replace(/(^| )\w/g, (first) => first.toUpperCase())}##a place: its name, its kind`;

const DEEP = Object.freeze(["", w`the second level`, w`the third level`, w`the fourth level`]);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// What a dungeon's made from (buildDungeon's own), each part of it
const SAME_DUNGEON = Object.freeze(["seed", "theme", "tier", "generation"]);

/** What a dungeon's building is made from, as the dungeon builder takes it (core/dungeons/build.js buildDungeon): { seed, theme, tier, generation }. */
export const dungeonFrom = (building) => ({ seed: building.seed, theme: building.theme ?? "caves", tier: building.tier ?? 1, generation: building.generation ?? 0 });

/**
 * A dungeon's levels (insides.js `rooms`): cooked up by the dungeon builder from its site's seed
 * and theme, its tier and how many times it's been made (`generation`), each level a floor (a
 * hell's each its realm's: drawn, named and heard as its realm is); the dungeon itself kept on
 * the building (`dungeon`).
 */
export function dungeonRooms(building) {
    const from = dungeonFrom(building);
    // (Worked out elsewhere ahead of need from what it's made from here, Interiors give, or
    // here: the same either way)
    const given = building.given && SAME_DUNGEON.every((part) => building.given.from[part] === from[part]) ? building.given.dungeon : null;
    const dungeon = given ?? buildDungeon(from);

    building.given = null;
    building.dungeon = dungeon;

    return dungeonFloors(building, dungeon);
}

// A dungeon's levels as floors (dungeonRooms), for a building: named for it, each drawn, lit and
// heard as its level is, or as its dungeon is
function dungeonFloors(building, dungeon) {
    const realms = THEMES[dungeon.theme]?.realms ?? null;
    const named = building.name ?? dungeon.name;
    const arena = THEMES[dungeon.theme]?.arena ?? w`its arena`;

    return dungeon.levels.map((level, k) => ({
        suffix: `level-${k + 1}`,
        style: level.style ?? dungeon.style,
        look: level.look ?? dungeon.theme,
        name: level.arena ? (realms ? w`${capital(named)}: ${arena}##a place, a part of it` : w`${capital(named)}, ${arena}##a place, a part of it`) : realms ? w`${capital(named)}: ${realms[k]?.name ?? DEEP[k]}##a place, a part of it` : k ? w`${capital(named)}, ${DEEP[k]}##a place, a part of it` : w`${capital(named)}##a place's name, begun with a capital`,
        rows: level.rows,
        ground: level.ground ?? dungeon.ground,
        sound: level.sound ?? dungeon.sound,
        level,
    }));
}

/**
 * Where the dungeons' levels are drawn in the 3D world: beyond the buildings' columns, each
 * dungeon a column of its own by its number (so the same wherever it's made, and made again),
 * `across` to a row, its levels `step` apart, a row `row` deep: room for three levels and an
 * arena (build.js), each under 120 metres across.
 */
export const DUNGEON_ORIGINS = Object.freeze({ x: 20000, step: 120, across: 40, row: 600, lane: 16000 });

/**
 * Where the hells' levels are drawn (a theme never found in a wild dungeon: themes.js `wild`),
 * beyond the dungeons', as theirs are: four levels deep, so a row the deeper.
 */
export const HELL_ORIGINS = Object.freeze({ x: 26000, step: 120, across: 10, row: 600 });

/**
 * Where a scene's keep's levels are drawn (core/scenery.js SCENERY `keep`: Bellhaven's, its theme
 * never a wild dungeon's), beyond the hells', its floors `step` apart: one a world.
 */
export const KEEP_ORIGINS = Object.freeze({ x: 30000, step: 120, across: 1, row: 600 });

// Each kind's floors (the first is the one its front door opens into) and its folk
const KINDS = Object.freeze({
    tavern: { first: "taproom", rooms: tavernRooms, folk: (building, [taproom, upstairs]) => tavernFolkOf(building, taproom, upstairs) },
    blacksmith: { first: "forge", rooms: smithyRooms, folk: (building, [forge]) => smithyFolkOf(building, forge) },
    church: { first: "nave", rooms: templeRooms, folk: (building, [nave]) => templeFolkOf(building, nave) },
    guild: { first: "hall", rooms: guildRooms, folk: (building, [hall]) => guildFolkOf(building, hall) },
    hall: { first: "chamber", rooms: hallRooms, folk: (building, [chamber]) => hallFolkOf(building, chamber) },
    keep: { first: "great-hall", rooms: keepRooms, folk: (building, [hall, under]) => [...keepFolkOf(building, hall), ...(under ? undercroftFolkOf(building, under) : [])] },
    // (A barracks: no folk, its garrison the host's, of whoever holds its town: barracksPosts)
    barracks: { first: "quarters", rooms: barracksRooms, folk: () => [] },
    // (The specialists' and the masters' shops: each its keeper)
    ...Object.fromEntries(SHOP_LANDMARKS.map((name) => [name, { first: "shop", rooms: shopRooms, folk: (building, [floor]) => shopFolkOf(building, floor) }])),
    // (The places worth finding: no folk of their own, those who hold them the wild's: host.js)
    cave: { first: "cave", rooms: caveRooms, folk: () => [] },
    lair: { first: "lair", rooms: lairRooms, folk: () => [] },
    crypt: { first: "crypt", rooms: cryptRooms, folk: () => [] },
    ruin: { first: "hall", rooms: ruinRooms, folk: () => [] },
    tower: { first: "ground", rooms: towerRooms, folk: () => [] },
    // (The Tower of Sar Mordal: no folk, its rift's own the host's)
    riftTower: { first: "hall", rooms: riftTowerRooms, folk: () => [] },
    // (A people's watchtower: kept, its sentries in it)
    watchtower: { first: "ground", rooms: watchtowerRooms, folk: (building, [ground, top]) => watchFolkOf(building, ground, top) },
    // (A dungeon: its levels the dungeon builder's, those in it the host's)
    dungeon: { first: "level-1", rooms: dungeonRooms, folk: () => [] },
    // (A place drawn from a fixed scene of its own, Bellhaven's castle: one map, walked as its
    // walk has it, core/scenery.js; no folk of its own)
    scenery: { first: "grounds", rooms: null, folk: () => [] },
});

/** The kinds of the places worth finding that can be gone into (a site's entrance's `inside`). */
export const SITE_INSIDES = Object.freeze(["cave", "lair", "crypt", "ruin", "tower", "riftTower", "watchtower", "dungeon", "scenery"]);

// What those holding a building not theirs gather by: a temple's altar, a keep's thrones
const HELD_BY = Object.freeze({ church: "altar", keep: "throne" });

// Where they guard its way in: either side of the aisle up from the door, four and eight steps in,
// and two more off it (by its first door square and how many it has, `wide`)
const HELD_GUARDS = Object.freeze([[-1, -4], ["wide", -4], [-1, -8], ["wide", -8], [-3, -6], ["wide+2", -6]]);

/**
 * Where those holding a building that isn't theirs stand, for a kind whose plan doesn't mark it
 * (a cave's and a tower's do: "l", "h", "g"): outlaws in the humans' abbeys and manors (core/host.js
 * #inside), on its first floor (`map`, readPlan's): their leader before the altar or the thrones,
 * the chest beside them, their guards up the aisle from the door. { leader, chest, guards } ([x, y]
 * squares, each free and none the same), or null for a kind with nothing to gather by.
 */
export function heldWithin(kind, map) {
    const by = map.pieces.filter((piece) => piece.kind === HELD_BY[kind]);

    if (!by.length || !map.marks.D) {
        return null;
    }

    const taken = new Set();
    // (The free square nearest one, not taken already)
    const nearest = ([x, y]) => {
        for (let reach = 0; reach < Math.max(map.width, map.height); reach++) {
            for (let dy = -reach; dy <= reach; dy++) {
                for (let dx = -reach; dx <= reach; dx++) {
                    const [i, j] = [x + dx, y + dy];

                    if (Math.max(Math.abs(dx), Math.abs(dy)) === reach && i >= 0 && j >= 0 && i < map.width && j < map.height && !map.blocked[j][i] && !taken.has(j * map.width + i)) {
                        taken.add(j * map.width + i);

                        return [i, j];
                    }
                }
            }
        }

        return null;
    };
    const x0 = Math.min(...by.map(({ x }) => x));
    const x1 = Math.max(...by.map(({ x, w }) => x + w));
    const y1 = Math.max(...by.map(({ y, h }) => y + h));
    const [door] = map.marks.D;
    const wide = map.marks.D.filter(([, y]) => y === door[1]).length;
    const across = { wide, "wide+2": wide + 2 };

    return {
        leader: nearest([Math.floor((x0 + x1) / 2), y1]),
        chest: nearest([x1, y1 - 1]),
        guards: HELD_GUARDS.map(([dx, dy]) => nearest([door[0] + (across[dx] ?? dx), door[1] + dy])),
    };
}

/**
 * How far (rings of squares) those holding a place gone into stand from where anyone comes in (a
 * door's or a stair's arriving square): past a party's followers round whoever came in (two
 * rings) and a summoned one behind them (two more), and a step more, so no one's within a blow of
 * them as they come in.
 */
export const WAY_IN_CLEAR = 5;

/**
 * Where those holding a floor of a place gone into stand (`posts`, [x, y] each, its leader first),
 * kept clear of its ways in (`entries`, the squares anyone arrives on: WAY_IN_CLEAR rings): each
 * post far enough off kept, and each one too near moved to the far side, as near the leader as
 * there's room, or as far from the ways in as the floor allows. Free squares only, none the same,
 * none a door's or a stair's; the same squares every time for the same floor.
 */
export function clearOfWaysIn(map, entries, posts, { clear = WAY_IN_CLEAR } = {}) {
    if (!entries.length) {
        return posts;
    }

    const ways = new Set(["D", "<", ">"].flatMap((char) => (map.marks[char] ?? []).map(([x, y]) => y * map.width + x)));
    const rings = ([x, y], [u, v]) => Math.max(Math.abs(x - u), Math.abs(y - v));
    const from = (square) => Math.min(...entries.map((entry) => rings(square, entry)));
    const free = [];

    for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
            if (!map.blocked[y][x] && !ways.has(y * map.width + x)) {
                free.push([x, y]);
            }
        }
    }

    const taken = new Set();
    const placed = [];

    for (const post of posts) {
        const key = post ? post[1] * map.width + post[0] : -1;
        let at = post && !taken.has(key) && from(post) >= clear ? post : null;

        if (!at) {
            // (As far as the floor allows, up to clear; of those, the nearest the leader, or for
            // the leader the furthest of all; then the first along the rows)
            const open = free.filter(([x, y]) => !taken.has(y * map.width + x));
            const reach = Math.max(...open.map((square) => Math.min(clear, from(square))));
            const [lead] = placed;

            at = open
                .filter((square) => Math.min(clear, from(square)) === reach)
                .map((square) => ({ square, rank: lead ? rings(square, lead) : -from(square) }))
                .sort((a, b) => a.rank - b.rank || a.square[1] - b.square[1] || a.square[0] - b.square[0])[0]?.square ?? null;
        }

        if (at) {
            taken.add(at[1] * map.width + at[0]);
        }

        placed.push(at);
    }

    return placed;
}

// --- The buildings ---

// What a building's called that has no name of its own
const NAMES = Object.freeze({ swordsmith: w`the swordsmith's`, armorer: w`the armorer's`, scriptorium: w`the Occult Scriptorium`, alchemist: w`the alchemist's`, masterSwordsmith: w`the Master Swordsmith's`, masterArmorer: w`the Master Armorer's`, emporium: w`the Mystic Emporium`, bowyer: w`the bowyer's`, leatherworker: w`the leatherworker's`, tailor: w`the tailor's`, jeweller: w`the jeweller's`, blacksmith: w`the smithy`, guild: w`the Adventurers' Guild`, hall: w`the town hall`, keep: w`the keep`, barracks: w`the barracks`, guardhouse: w`the guardhouse`, cave: w`the cave`, lair: w`the drake's lair`, crypt: w`the crypt`, ruin: w`the ruined keep`, tower: w`the watchtower`, riftTower: w`the Tower of Sar Mordal`, watchtower: w`the watchtower`, dungeon: w`the dungeon`, scenery: w`the castle` });

// Where the buildings' floors are drawn in the 3D world: past the world's edge (and Wenches and
// Ale's), a hundred metres apart, each building's floors in a column
const ORIGINS = Object.freeze({ x: 10200, step: 100, across: 60 });

/**
 * Which column of ORIGINS a building's floors are drawn in: its slot, its own by what it is in
 * the world's plan, so the same whichever buildings were made before it, in a world made again
 * and in any copy of it (generated/multiplayer_scaling_plan.md 3-11: a game told of a world by
 * its server makes an inside as its hero goes in, and knows no order). A settlement's building
 * has its place's number in the plan times `each`, and its own among its place's landmarks
 * (placeSlot); a site's the sites' block's first and its site's number in the plan (siteSlot). A
 * building with none (more than `each` to a place, more places or sites than there's room for,
 * or one added with no word of where it is) is drawn after `most` of them, in the order such
 * are made, as every building was.
 */
export const INSIDE_SLOTS = Object.freeze({ each: 48, places: 320, sites: 1024, most: 48 * 320 + 1024 });

/** A settlement's building's slot: its place's number in the plan and its own among the place's landmarks; null with no room for it. */
export function placeSlot(place, ordinal) {
    return Number.isInteger(place) && Number.isInteger(ordinal) && place >= 0 && place < INSIDE_SLOTS.places && ordinal >= 0 && ordinal < INSIDE_SLOTS.each ? place * INSIDE_SLOTS.each + ordinal : null;
}

/** A site's building's slot, by its site's number in the plan; null with no room for it. */
export function siteSlot(site) {
    return Number.isInteger(site) && site >= 0 && site < INSIDE_SLOTS.sites ? INSIDE_SLOTS.each * INSIDE_SLOTS.places + site : null;
}

/**
 * Every building that can be gone into, by key (`${place}:${piece id}`): its front door among the
 * world's links from the moment it's known (`add`), its floors and folk made the first time
 * they're wanted (`make`, `ensure`). Changes the world's `maps` and `links` in place, so the battle
 * and whatever else holds them sees what's added.
 */
export class Interiors {
    /** @param {object} world - The world (overworld.js buildWorld's): its maps and links. */
    constructor(world) {
        this.world = world;

        /** Each building: { key, kind, name, piece, place, people, seed, entrance, made, maps (ids), folk }. */
        this.buildings = new Map();

        // Which building each map is in, and how many with no slot of their own have been given
        // a place to be drawn (INSIDE_SLOTS)
        this.byMap = new Map();
        this.placed = 0;

        /**
         * The buildings made (their keys), in the order they were: where each is drawn follows
         * from it, so a world made again (a saved one, or a joining player's: core/host.js) makes
         * them in the same order.
         */
        this.order = [];

        /** Bumped whenever a building is added or made (for the doors to catch up). */
        this.version = 0;

        /**
         * How many times each dungeon's been cleared and made again (by key), so its levels are
         * made as they were (a saved world's, a joining player's: core/host.js).
         */
        this.generations = new Map();
        // (The tier a dungeon's to be made at, if not its land's: its finders', by key, setTier)
        this.tiers = new Map();
    }

    /**
     * Add a building that's been made already, with its maps and folk (Wenches and Ale, made with
     * the town), and where its middle is (`at`: [x, y] metres, in the world).
     */
    adopt({ key, kind, name, maps, folk, piece = null, tavern = null, at = null, people = "human" }) {
        const building = { key, kind, name, piece, tavern, place: null, people, seed: 0, at, entrance: null, made: true, maps, folk };

        this.buildings.set(key, building);

        for (const id of maps) {
            this.byMap.set(id, building);
        }

        this.version++;

        return building;
    }

    /**
     * Add a settlement's building (a layout piece of a kind that can be gone into), placed from
     * `origin` (metres: its layout's corner in the world), in the place `place` (an id): its
     * front door joins the world's links; its folk of the people `people` (a RACES id: whose
     * the place is). Returns it (null if it can't be gone into).
     */
    add(piece, { origin = 0, place = "home", name = null, people = "human", slot = null } = {}) {
        if (!ENTERABLE.includes(piece.name)) {
            return null;
        }

        const key = `${place}:${piece.id}`;

        if (this.buildings.has(key)) {
            return this.buildings.get(key);
        }

        const entrance = entranceOf(piece, origin);
        const inside = `${key}/${KINDS[piece.name].first}`;
        const [ox, oy] = Array.isArray(origin) ? origin : [origin, origin];
        const building = {
            key,
            kind: piece.name,
            name: name ?? piece.tavern?.name ?? (piece.patron ? w`the Temple of ${GODS[piece.patron].name}` : null) ?? (piece.name === "barracks" ? NAMES[piece.grade] : null) ?? NAMES[piece.name] ?? piece.name,
            piece,
            tavern: piece.tavern ?? null,
            patron: piece.patron ?? null,
            place,
            people: people ?? "human",
            seed: piece.seed ?? 1,
            // (Where its floors are drawn: INSIDE_SLOTS; a site's by its site's number in the plan)
            slot: slot ?? (place === "site" ? this.#siteSlot(piece.id) : null),
            // (Its middle, in the world: metres)
            at: [ox + piece.x, oy + piece.y],
            entrance,
            made: false,
            maps: [],
            folk: [],
        };
        // (Its inside end is where it'll be once its floors are made)
        building.door = {
            id: `${key}/door`,
            kind: "door",
            building: key,
            ends: [
                { map: "town", squares: entrance.front, arrive: entrance.outside, facing: entrance.facing, door: entrance.door },
                { map: inside, squares: [], arrive: null, facing: FACING.n, pending: true },
            ],
        };
        this.buildings.set(key, building);
        this.byMap.set(inside, building);
        this.world.links.push(building.door);
        this.version++;

        return building;
    }

    /**
     * Add a place worth finding that can be gone into (sites.js: a site set down with an
     * `entrance`: a cave, the dragon's lair, a broken watchtower; a people's watchtower, the
     * elves' tree hall), by the key `site:${its id}`: its way in among the world's links, its
     * floors made the first time they're wanted, as a building's; a people's theirs, named for the
     * place ("Silverbough Tree Hall"). Returns it (null if it has no way in).
     */
    addSite({ site, entrance }) {
        if (!entrance || !KINDS[entrance.inside] || (entrance.inside === "scenery" && !SCENERY[entrance.scenery])) {
            return null;
        }

        const key = `site:${site.id}`;

        if (this.buildings.has(key)) {
            return this.buildings.get(key);
        }

        const dungeon = entrance.inside === "dungeon";
        const generation = dungeon ? (this.generations.get(key) ?? 0) : 0;
        const inside = dungeon ? dungeonLevel(key, generation, 0) : `${key}/${KINDS[entrance.inside].first}`;
        const [ox, oy] = entrance.outside;
        const building = {
            key,
            kind: entrance.inside,
            name: site.name ? (site.race ? siteNamed(site) : site.name) : NAMES[entrance.inside],
            piece: { id: site.id, name: entrance.inside },
            tavern: null,
            patron: SITE_PATRONS[site.kind] ?? null,
            place: "site",
            site: site.id,
            siteKind: site.kind,
            slot: this.#siteSlot(site.id),
            people: site.race ?? "human",
            seed: site.seed ?? 1,
            // (Where it stands in the world, for its way in: the ground before it)
            at: [ox + 0.5, oy + 0.5],
            entrance,
            made: false,
            maps: [],
            folk: [],
            // (A dungeon's: its theme, how strong, and how many times it's been made)
            ...(dungeon ? { theme: site.theme ?? "caves", tier: this.tiers.get(key) ?? (this.world.plan ? dungeonTier(this.world.plan, site) : 1), generation, flights: [], dungeon: null } : {}),
            // (A scene's: which, core/scenery.js SCENERY)
            ...(entrance.inside === "scenery" ? { scenery: entrance.scenery } : {}),
        };
        building.door = {
            id: `${key}/door`,
            kind: "door",
            building: key,
            ends: [
                { map: "town", squares: entrance.front, arrive: entrance.outside, facing: entrance.facing, door: entrance.door },
                { map: inside, squares: [], arrive: null, facing: FACING.n, pending: true },
            ],
        };
        this.buildings.set(key, building);
        this.byMap.set(inside, building);
        this.world.links.push(building.door);
        this.version++;

        if (entrance.inside === "scenery" && SCENERY[entrance.scenery].keep) {
            this.#addKeep(building, site);
        }

        return building;
    }

    // A scene's keep (core/scenery.js SCENERY `keep`: Bellhaven's), a dungeon of its own, its
    // floors made the first time they're wanted, as a dungeon's: gone into by its doors off the
    // scene's court, on the scene's map, whoever comes back out of it standing before them; kept by
    // the key `site:${its site's id}` (scenery.js keepSiteOf: the scene's site's, and `-keep`)
    #addKeep(scene, site) {
        const keep = sceneryKeep(scene.scenery);
        const own = keepSiteOf(site);
        const key = `site:${own.id}`;
        const generation = this.generations.get(key) ?? 0;
        const inside = dungeonLevel(key, generation, 0);
        const building = {
            key,
            kind: "dungeon",
            name: capital(keep.name),
            piece: { id: own.id, name: "dungeon" },
            tavern: null,
            patron: null,
            place: "site",
            site: own.id,
            siteKind: "dungeon",
            people: "human",
            seed: own.seed,
            at: scene.at,
            // (Its way in from the world is the scene's: where anyone in it is, out there, host.js
            // #whereIs)
            entrance: scene.entrance,
            scene: scene.key,
            made: false,
            maps: [],
            folk: [],
            theme: own.theme,
            tier: this.tiers.get(key) ?? (this.world.plan ? dungeonTier(this.world.plan, own) : 1),
            generation,
            flights: [],
            dungeon: null,
        };
        building.door = {
            id: `${key}/door`,
            kind: "door",
            building: key,
            ends: [
                { map: `${scene.key}/${KINDS.scenery.first}`, squares: keep.squares, arrive: keep.arrive, facing: keep.facing, door: keep.door },
                { map: inside, squares: [], arrive: null, facing: FACING.n, pending: true },
            ],
        };
        this.buildings.set(key, building);
        this.byMap.set(inside, building);
        this.world.links.push(building.door);
        this.version++;
    }

    /** The building a map's in (or null for the world outside). */
    of(mapId) {
        return this.byMap.get(mapId) ?? null;
    }

    /** Make a map's building's floors and folk, if they're not made yet; whether the map's there now. */
    ensure(mapId) {
        if (this.world.maps[mapId]) {
            return true;
        }

        const building = this.of(mapId);

        if (!building || building.made) {
            return Boolean(this.world.maps[mapId]);
        }

        this.make(building.key);

        return Boolean(this.world.maps[mapId]);
    }

    // A site's slot, by its number in the world's plan (siteSlot); null with no plan, or not in it
    #siteSlot(id) {
        const number = this.world.plan?.sites?.findIndex((site) => site.id === id) ?? -1;

        return number >= 0 ? siteSlot(number) : null;
    }

    /** Make a building's floors and folk (once): its maps among the world's, its door's inside end, its stairs. */
    make(key) {
        const building = this.buildings.get(key);

        if (!building || building.made) {
            return building;
        }

        // (A dungeon's levels all made at once: told, if it's slow, to the debug log, as work done
        // a step at a time is: steps.js Steps.slow)
        if (building.kind === "dungeon") {
            const start = performance.now();
            const made = this.#makeDungeon(building);
            const ms = performance.now() - start;

            if (ms > Steps.SLOW) {
                Steps.slow?.(`making the dungeon ${building.name ?? key}`, ms);
            }

            return made;
        }

        if (building.kind === "scenery") {
            return this.#makeScenery(building);
        }

        const kind = KINDS[building.kind];
        const floors = kind.rooms(building);
        // (Its own slot's column; with none, the next after them all, in the order such are made)
        const column = building.slot ?? INSIDE_SLOTS.most + this.placed++;
        const origin = [ORIGINS.x + (column % ORIGINS.across) * ORIGINS.step, Math.floor(column / ORIGINS.across) * ORIGINS.step * 2];
        const maps = floors.map((floor, k) => {
            const map = readPlan(`${key}/${floor.suffix}`, floor.name, floor.rows, { ground: floor.ground });

            Object.assign(map, { origin: [origin[0], origin[1] + k * ORIGINS.step], style: floor.style, look: floor.look ?? null, finish: floor.finish ?? null, patron: floor.patron ?? null, writing: floor.writing ?? null, sound: floor.sound, building: key, layout: floor.layout ?? null, people: building.people ?? "human" });

            return map;
        });

        for (const map of maps) {
            this.world.maps[map.id] = map;
            this.byMap.set(map.id, building);
            building.maps.push(map.id);
        }

        // Its door's inside end: well in, facing into the room (as Wenches and Ale's)
        const [ground, upstairs] = maps;

        Object.assign(building.door.ends[1], { squares: ground.marks.D, ...comeIn(ground), pending: false });

        if (upstairs) {
            // (Their foot below and their top above: up from a tavern's taproom, down from a
            // castle keep's great hall to its undercroft)
            const [below, above] = ground.marks["<"] ? [ground, upstairs] : [upstairs, ground];

            building.stairs = {
                id: `${key}/stairs`,
                kind: "stairs",
                building: key,
                ends: [
                    { map: below.id, squares: below.marks["<"], ...offStairs(below, [1, 3]) },
                    { map: above.id, squares: above.marks[">"], ...offStairs(above, [6, 3]) },
                ],
            };
            this.world.links.push(building.stairs);
        }

        // Its folk, named from its seed, each with an id of their own in the world
        building.folk = namePeople(kind.folk(building, maps), building.seed, building.people).map((one) => ({ ...one, id: `${key}/${one.local}`, people: building.people, seed: building.seed * 31 + one.local.length * 7 + one.square[0] * 131 + one.square[1] }));

        // (A smithy's known by its smith: "Hayward's Forge"; a shop by its keeper, or its own name:
        // "Ashdown's Blades", "the Mystic Emporium")
        const smith = building.kind === "blacksmith" ? building.folk.find(({ local }) => local === "smith") : null;
        const keeper = SHOP_INSIDES[building.kind] ? building.folk.find(({ local }) => local === "keeper") : null;

        if (smith || keeper) {
            building.name = smith ? w`${smith.name.split(" ")[1]}'s Forge` : SHOP_INSIDES[building.kind].named(keeper.name.split(" ")[1] ?? keeper.name);

            for (const map of maps) {
                map.name = building.name;
            }
        }
        building.made = true;
        this.order.push(key);
        this.version++;

        return building;
    }

    // A scene's map made (core/scenery.js sceneryMap), drawn at its own column of SCENERY_ORIGINS:
    // its door's inside end where it's come into (the slope up to Bellhaven's bridge) and the
    // squares that take whoever's on them back out (the slope's foot, the road's end outside)
    #makeScenery(building) {
        const map = sceneryMap(building.scenery, `${building.key}/${KINDS.scenery.first}`, { name: building.name, building: building.key });
        const { arrive, facing, out } = sceneryWays(building.scenery);

        // (Nothing in it marked as a plan's floor marks them: no chief, guards or chest of a
        // place worth finding's, host.js #inside)
        Object.assign(map, { pieces: [], marks: {}, people: building.people ?? "human" });
        this.world.maps[map.id] = map;
        this.byMap.set(map.id, building);
        building.maps.push(map.id);
        Object.assign(building.door.ends[1], { squares: out, arrive, facing, pending: false });
        building.folk = [];
        building.made = true;
        this.order.push(building.key);
        this.version++;

        return building;
    }

    // One of a dungeon's levels' floors (`floor`: dungeonRooms', the `k`th of `count`), a map by
    // the id `id`, drawn at its dungeon's column of DUNGEON_ORIGINS (a hell's of HELL_ORIGINS, a
    // keep's of KEEP_ORIGINS). Nothing of the world changes for its making
    #levelMap(building, id, floor, k, count) {
        // (A party's run of it, addRun: its site's column, in a lane of its own)
        const number = Number(/(\d+)$/.exec(building.base ?? building.site ?? "")?.[1] ?? 1);
        const keep = Boolean(building.scene);
        const column = keep ? 0 : Math.max(0, number - 1);
        const block = keep ? KEEP_ORIGINS : THEMES[building.theme]?.wild === false ? HELL_ORIGINS : DUNGEON_ORIGINS;
        const origin = [block.x + (column % block.across) * block.step, Math.floor(column / block.across) * block.row];
        const map = readPlan(id, floor.name, floor.rows, { ground: floor.ground });

        Object.assign(map, {
            // (Each making of it that stands here in a lane of its own: setGeneration)
            origin: [origin[0], origin[1] + k * block.step + (building.lane ?? 0) * DUNGEON_ORIGINS.lane],
            style: floor.style,
            look: floor.look,
            finish: null,
            patron: null,
            sound: floor.sound,
            building: building.key,
            layout: null,
            people: "human",
            // (What the art and the minimap want of the level: its theme, how deep, its torches
            // and fires, its rooms, and where those that lurk under its roof wait: a widow's web
            // is drawn about each)
            dungeon: { theme: floor.look, level: k, levels: count, lights: floor.level.lights, rooms: floor.level.rooms, balconies: floor.level.balconies ?? [], lurks: floor.level.packs.flatMap(({ foes }) => foes).filter(({ creature }) => CREATURES[creature]?.lurk).map(({ at }) => at), ...(THEMES[building.theme]?.portals ? { portals: true } : {}), ...(floor.level.arena ? { arena: true } : {}) },
        });

        return map;
    }

    /**
     * A dungeon's levels' floors made ahead of its making, between steps (server/ahead.js;
     * generated/multiplayer_scaling_plan.md 1-29), from the levels worked out ahead for it
     * (give): one more of them each time it's asked, kept with what was given, and taken when
     * the dungeon's made if it's made as just that (#makeDungeon); if not, they're made there
     * as ever, as each not made here yet is. Nothing of the world changes for it: a floor is the
     * same wherever it's made, and none is among the world's maps till its dungeon's made.
     * Returns the floors made so far and whether that's all of them ({ maps, done }); null for
     * a building with nothing given, or made already. Asked with `make` false, it makes none:
     * only says.
     */
    prepare(key, { make = true } = {}) {
        const building = this.buildings.get(key);
        const given = building?.kind === "dungeon" && !building.made ? building.given : null;

        if (!given?.dungeon) {
            return null;
        }

        // (As dungeonRooms would have them, were it made as what was given: for its tier and
        // how many times it's been made, those it was given for)
        given.floors ??= dungeonFloors(building, given.dungeon);
        given.maps ??= [];

        const k = given.maps.length;

        if (make && k < given.floors.length) {
            given.maps.push(this.#levelMap(building, dungeonLevel(key, given.from.generation, k), given.floors[k], k, given.floors.length));
        }

        return { maps: given.maps, done: given.maps.length === given.floors.length };
    }

    // A dungeon's levels made (dungeonRooms), each a floor drawn at its column of DUNGEON_ORIGINS
    // (a hell's of HELL_ORIGINS), its front door's inside end on the first, and stairs down from
    // each level to the next (its stairs down's landing above, the foot of its stairs up below),
    // all among the world's links. A hell's go down through portals, each sealed (`seal`: the
    // level and pack whose first foe's death breaks it, from the map above: host.js `enter`) till
    // the boss of the level above falls; and from beyond its throne a portal out, back to the
    // wilds before its way in, one way (no squares outside to go in by), sealed till its lord falls
    #makeDungeon(building) {
        const { key } = building;
        // (Its levels' floors made ahead of it, prepare: taken, each that's the floor that would
        // be made here, if the dungeon it's made as is the one they were made from)
        const given = building.given;
        const floors = dungeonRooms(building);
        const ready = given?.maps && building.dungeon === given.dungeon ? given.maps : [];
        const maps = floors.map((floor, k) => {
            const id = dungeonLevel(key, building.generation, k);

            return ready[k]?.id === id && ready[k].name === floor.name ? ready[k] : this.#levelMap(building, id, floor, k, floors.length);
        });

        for (const map of maps) {
            this.world.maps[map.id] = map;
            this.byMap.set(map.id, building);
            building.maps.push(map.id);
        }

        const levels = floors.map(({ level }) => level);

        Object.assign(building.door.ends[1], { map: maps[0].id, squares: maps[0].marks.D, arrive: [...levels[0].entry.arrive], facing: levels[0].entry.facing, pending: false });
        // (What seals a way on: the first of a pack of the level it's gone through from, slain)
        const sealOf = (k, role, refusal) => {
            const pack = levels[k].packs.find((one) => one.role === role);

            return pack ? { seal: { map: maps[k].id, level: k, pack: pack.id, refusal } } : {};
        };

        // (Each level's way on barred while its own boss stands: a hell's portal, the keep's stair
        // up, a wild dungeon's stairs down; and the way into the arena (its `arena`) shut while
        // its boss's fight is on: host.js #arenaShut)
        const theme = THEMES[building.theme];
        const refusal = theme?.portals ? "sealed" : theme?.rises ? "barred" : "downBarred";

        building.flights = levels.slice(0, -1).map((above, k) => {
            const below = levels[k + 1];

            return {
                id: `${dungeonLevel(key, building.generation, k)}/stairs`,
                kind: "stairs",
                building: key,
                ends: [
                    { map: maps[k + 1].id, squares: below.entry.squares.map((square) => [...square]), arrive: [...below.entry.arrive], facing: below.entry.facing },
                    { map: maps[k].id, squares: above.down.squares.map((square) => [...square]), arrive: [...above.down.arrive], facing: above.down.facing },
                ],
                ...sealOf(k, "warden", refusal),
                ...(below.arena ? { arena: true } : {}),
            };
        });

        const last = levels.length - 1;
        const exit = levels[last].exit;

        if (exit) {
            building.flights.push({
                id: `${dungeonLevel(key, building.generation, last)}/exit`,
                kind: "stairs",
                building: key,
                ends: [
                    { map: building.door.ends[0].map, squares: [], arrive: [...building.door.ends[0].arrive], facing: building.door.ends[0].facing },
                    { map: maps[last].id, squares: exit.squares.map((square) => [...square]), arrive: [...exit.arrive], facing: exit.facing },
                ],
                ...sealOf(last, "boss", "throne"),
            });
        }
        this.world.links.push(...building.flights);
        building.made = true;
        this.order.push(key);
        this.version++;

        return building;
    }

    /**
     * A dungeon's levels worked out elsewhere ahead of its making (off the page's or the world's
     * thread: world/layouts.js delve), from what it would be made from were its finders to come
     * to it as they are (`from`: { seed, theme, tier, generation }, core/host.js soon): kept on
     * its building, and taken when it's made if it's made from just that (dungeonRooms); if not
     * (a mightier finder's come, so its tier's another), it's worked out there as ever. Nothing
     * of the world changes for it: the dungeon is the same wherever it was worked out. Given
     * none (`dungeon` null: its finders gone by), what was kept for it is let go.
     */
    give(key, from, dungeon) {
        const building = this.buildings.get(key);

        if (building?.kind === "dungeon" && !building.made) {
            building.given = dungeon ? { from: { seed: from.seed, theme: from.theme, tier: from.tier, generation: from.generation }, dungeon } : null;
        }
    }

    /**
     * One of a dungeon's makings (a run of it: `generation`, the one in use unless said) taken out
     * of the world: its levels, and its stairs out of the links. The one in use, its building's
     * to be made again the next time its levels are wanted, of whichever making is then in use
     * (setGeneration); one standing aside (`runs`), forgotten. The building, or null for one that
     * isn't a dungeon, or a making of it that isn't here. (The scaling plan's 2-20: this was
     * `remake`, which also began its next making; the host does that itself now.)
     */
    retire(key, generation = null) {
        const building = this.buildings.get(key);

        if (building?.kind !== "dungeon") {
            return null;
        }

        const inUse = generation === null || generation === building.generation;
        const run = inUse ? building : building.runs?.get(generation);

        if (!run) {
            return null;
        }

        for (const id of run.maps) {
            delete this.world.maps[id];
            this.byMap.delete(id);
        }

        for (const link of run.flights) {
            const at = this.world.links.indexOf(link);

            if (at >= 0) {
                this.world.links.splice(at, 1);
            }
        }

        if (!inUse) {
            building.runs.delete(generation);
            this.version++;

            return building;
        }

        if (this.order.includes(key)) {
            this.order.splice(this.order.indexOf(key), 1);
        }

        Object.assign(building, { made: false, maps: [], flights: [], dungeon: null });
        Object.assign(building.door.ends[1], { squares: [], arrive: null, pending: true });
        // (Its front door leads where it did, to be made: still its building's)
        this.byMap.set(building.door.ends[1].map, building);
        this.version++;

        return building;
    }

    /**
     * A run of a dungeon of its own beside it (the scaling plan's 2-21, a run for each party:
     * host.js RULES `instances` "party"): a dungeon's building as its site's is (the same seed and
     * theme, so the same dungeon at whatever tier its finders make it), kept by `site:${id}` (`id`
     * the run's own, host.js runSite: nothing else's), with its own levels, stairs and seals, drawn
     * in a lane of its own (DUNGEON_ORIGINS `lane`: the first no run of its site standing here is
     * in, past the site's own), and a door of its own that only leads out, to where the site's
     * does: who goes in by the site's front door is sent through to their run's (battle.js
     * `doorFor`). The run's building (as it is, if it's here already); or null if the site's isn't
     * a dungeon here.
     */
    addRun(key, id, at = null) {
        const base = this.buildings.get(key);
        const own = `site:${id}`;

        if (base?.kind !== "dungeon" || base.base) {
            return null;
        }

        if (this.buildings.has(own)) {
            return this.buildings.get(own);
        }

        const lanes = new Set([...this.buildings.values()].filter((each) => each.base === base.site).map(({ lane }) => lane));
        // (In the lane said, `at`: a run set down again where it was drawn before)
        let lane = at ?? 1;

        while (at === null && lanes.has(lane)) {
            lane++;
        }

        const inside = dungeonLevel(own, 0, 0);
        const [outside] = base.door.ends;
        const building = {
            ...base,
            key: own,
            piece: { id, name: "dungeon" },
            site: id,
            base: base.site,
            lane,
            made: false,
            maps: [],
            folk: [],
            tier: this.tiers.get(own) ?? base.tier,
            generation: 0,
            flights: [],
            dungeon: null,
            given: null,
            runs: null,
            vaults: undefined,
        };

        building.door = {
            id: `${own}/door`,
            kind: "door",
            building: own,
            ends: [
                { map: outside.map, squares: [], arrive: [...outside.arrive], facing: outside.facing },
                { map: inside, squares: [], arrive: null, facing: FACING.n, pending: true },
            ],
        };
        this.buildings.set(own, building);
        this.byMap.set(inside, building);
        this.world.links.push(building.door);
        this.version++;

        return building;
    }

    /** A run of a dungeon (addRun) taken out of the world: its levels, its stairs, its door and its building. Whether it was here. */
    dropRun(id) {
        const own = `site:${id}`;
        const building = this.buildings.get(own);

        if (!building?.base) {
            return false;
        }

        this.retire(own);
        this.byMap.delete(building.door.ends[1].map);
        this.tiers.delete(own);

        const at = this.world.links.indexOf(building.door);

        if (at >= 0) {
            this.world.links.splice(at, 1);
        }

        this.buildings.delete(own);
        this.version++;

        return true;
    }

    /**
     * The tier a dungeon's made at, its finders' (host.js #dungeons: the higher of its land's and
     * the mightiest's near it, kept with the world): kept, and its building's, if it's here and not
     * made yet.
     */
    setTier(key, tier) {
        this.tiers.set(key, tier);

        const building = this.buildings.get(key);

        if (building?.kind === "dungeon" && !building.made) {
            building.tier = tier;
        }
    }

    /**
     * Which making of a dungeon is in use (how many times it's been made: a saved world's, one
     * hosted elsewhere, or the next after one retired): kept, and its building's, its front door
     * leading to that making's first level. A making already made here and not retired stands
     * aside as it is (`runs`, by its generation: its levels still in the world, in the lane of
     * DUNGEON_ORIGINS they were drawn in), and one asked for that's standing aside is taken up
     * again as it was; so several makings of one site can be here at once, each with its own
     * maps and its own lane (the scaling plan's 2-20; one's in use at a time).
     */
    setGeneration(key, generation) {
        this.generations.set(key, generation);

        const building = this.buildings.get(key);

        if (building?.kind !== "dungeon" || building.generation === generation) {
            return;
        }

        building.runs ??= new Map();

        // (The one in use till now, made: stood aside, with all that's its own)
        if (building.made) {
            building.runs.set(building.generation, { generation: building.generation, lane: building.lane ?? 0, maps: building.maps, flights: building.flights, dungeon: building.dungeon, door: { ...building.door.ends[1] } });

            if (this.order.includes(key)) {
                this.order.splice(this.order.indexOf(key), 1);
            }
        } else {
            this.byMap.delete(building.door.ends[1].map);
        }

        const stood = building.runs.get(generation);

        if (stood) {
            building.runs.delete(generation);
            Object.assign(building, { generation, lane: stood.lane, made: true, maps: stood.maps, flights: stood.flights, dungeon: stood.dungeon });
            Object.assign(building.door.ends[1], stood.door);
            this.order.push(key);
        } else {
            const inside = dungeonLevel(key, generation, 0);
            // (Drawn in the first lane no making of it standing here is drawn in)
            const lanes = new Set([...building.runs.values()].map(({ lane }) => lane));
            let lane = 0;

            while (lanes.has(lane)) {
                lane++;
            }

            Object.assign(building, { generation, lane, made: false, maps: [], flights: [], dungeon: null });
            Object.assign(building.door.ends[1], { map: inside, squares: [], arrive: null, pending: true });
            this.byMap.set(inside, building);
        }

        this.version++;
    }
}

/**
 * A dungeon's level's map id: `${key}/level-N` for its first making, `${key}/gG/level-N` once it's
 * been made again (so a level made again is a new map to everything that keeps one).
 */
export const dungeonLevel = (key, generation, index) => `${key}/${generation ? `g${generation}/` : ""}level-${index + 1}`;
