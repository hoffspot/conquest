// A check of the navigation mesh over the world's hills: `npm run check:navigation`
// (contribution.md, section 2). It bakes blocks of tiles where the land's steepest (and some
// that roll, and some flat, to compare), and measures what a player would meet there:
//
//   squares   open squares (the grid's: a click lands there, folk are stood there) the mesh
//             doesn't reach, by how steep they are; and how far the nearest mesh is
//   seams     places where two tiles meet, walkable either side, that can't be walked across
//   islands   walkable ground cut off from the block's main part
//   heights   how far the mesh's drawn height is from the ground's
//   ways      ways found between points of the main part: none, short of the end, or much longer
//             than the squares' own shortest
//
// It reads only; nothing in the world changes. `--seed`, `--blocks` (how many of each kind of
// land), `--size` (tiles a side of each block), `--json <file>`, `--worst` (how many places are
// named for each finding, to go and look at with the debug view's Navigation mesh).

import { writeFileSync } from "node:fs";
import { Navigation, TILE } from "../client/js/core/navigation.js";
import { loadRecast } from "../client/js/core/navigation/recast.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { heightsOf } from "../client/js/core/terrain/height.js";
import { CHUNK } from "../client/js/core/worldplan/plan.js";

/** What the check holds a world to (the most of each, over all its hilly blocks). */
export const NAV_LIMITS = Object.freeze({
    // (Open squares further than `far` from any mesh, of all the open ones: a click there has
    // no way. What's left of them is slivers a square wide between cliffs, which the mesh's
    // own margin closes)
    farSquares: 0.002,
    far: 2,
    // (Walkable ground cut off from the rest, of all the open squares: shelves among cliffs)
    islands: 0.01,
    // (Unwalkable crossings between two tiles, of those walkable either side)
    seams: 0,
    // (Open squares off the mesh, of those within eight degrees of the steepest walked: a
    // hillside holed where nothing stands, which those walking it turn aside for)
    holes: 0.015,
    // (The mesh's height off the ground's, metres: the nearest of it is looked for 4 m up and down)
    height: 1,
    // (Ways between two points of the main part that aren't found, or stop short)
    lostWays: 0,
    // (A way's length over the squares' own shortest)
    detour: 1.5,
});

const args = process.argv.slice(2);
const arg = (name, otherwise) => {
    const at = args.indexOf(`--${name}`);

    return at < 0 ? otherwise : args[at + 1];
};

/** The steepest ground walked, degrees (terrain/height.js SLOPE.cliff; navigation/tiles.js CLIFF_COS). */
const CLIFF = 38;
const SLOPES = [[0, "0-10"], [10, "10-20"], [20, "20-30"], [30, "30-38"], [38, "38+"]];
const band = (degrees) => SLOPES.findLast(([from]) => degrees >= from)[1];

/** A random number from a seed (mulberry32), for the ways' ends. */
function random(seed) {
    let a = seed >>> 0;

    return () => {
        a = (a + 0x6d2b79f5) >>> 0;

        let t = a;

        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * The blocks to look at, none overlapping: `steep` (the most ground within ten degrees of the
 * steepest that's walked, open and shut mixed: hillsides broken by cliffs), `rolling` (the most
 * between 8 and 25 degrees), `flat` (to compare). Chosen from the plan's hills (its own heights,
 * which make none of the world), then by the ground itself, over a few dozen candidates. A
 * town's ground is left to the tests of towns: what's off the mesh there is beside its houses.
 */
export function blocksOf(world, { blocks, size }) {
    const town = world.maps.town;
    const tiles = Math.floor(town.squares.width / TILE);
    const span = size * TILE;
    const rough = [];

    for (let ty = 2; ty + size < tiles - 2; ty += size) {
        for (let tx = 2; tx + size < tiles - 2; tx += size) {
            // (How much its height differs across it, by the plan, and whether any is sea)
            const heights = heightsOf(world.plan, tx * TILE, ty * TILE, 5, span / 4);
            const [low, high] = [Math.min(...heights), Math.max(...heights)];

            if (low > 1) {
                rough.push({ tx, ty, relief: high - low });
            }
        }
    }

    rough.sort((a, b) => b.relief - a.relief);

    // (Candidates: evenly from the most relief to the least, most of them from the hillier half)
    const most = Math.min(rough.length, 60);
    const candidates = Array.from({ length: most }, (_, k) => rough[Math.floor((k / most) ** 1.6 * (rough.length - 1))]);
    const scored = candidates.map(({ tx, ty }) => {
        let [sum, count, edge, roll, open, built] = [0, 0, 0, 0, 0, 0];

        for (let y = ty * TILE; y < ty * TILE + span; y += 2) {
            for (let x = tx * TILE; x < tx * TILE + span; x += 2) {
                const here = town.heightAt(x, y);
                const degrees = Math.atan(Math.hypot(town.heightAt(x + 1, y) - here, town.heightAt(x, y + 1) - here)) * 180 / Math.PI;

                sum += degrees;
                count++;
                edge += degrees >= 28 && degrees < 48 ? 1 : 0;
                roll += degrees >= 8 && degrees < 25 ? 1 : 0;
                open += town.squares.blocked(x, y) ? 0 : 1;

                const chunk = town.chunkAt(x, y);

                built += chunk.built[(y - chunk.y0) * CHUNK + (x - chunk.x0)] ? 1 : 0;
            }
        }

        return { tx, ty, slope: sum / count, edge: edge / count, roll: roll / count, open: open / count, built: built / count };
    });
    const taken = new Set();
    const pick = (by, kind, fits) => scored.filter((one) => fits(one) && !taken.has(one)).sort(by).slice(0, blocks).map((block) => {
        taken.add(block);

        return { ...block, kind };
    });

    return [
        ...pick((a, b) => b.edge - a.edge, "steep", ({ open, built: town }) => open > 0.3 && open < 0.95 && town < 0.02),
        ...pick((a, b) => b.roll - a.roll, "rolling", ({ open, built: town }) => open > 0.5 && town < 0.02),
        ...pick((a, b) => a.slope - b.slope, "flat", ({ open }) => open > 0.5),
    ];
}

/** One block measured. */
export function measure(navigation, town, { tx, ty, kind, slope }, { size, ways = 40, seed = 1 }) {
    const [x0, y0, side] = [tx * TILE, ty * TILE, size * TILE];
    const { squares } = town;
    const at = (i, j) => j * side + i;
    const height = (x, y) => town.heightAt(x, y);
    const clock = { from: performance.now() };
    const lap = (name) => {
        clock[name] = Math.round(performance.now() - clock.from);
        clock.from = performance.now();
    };
    const result = { tx, ty, kind, ms: clock, slope: Math.round(slope * 10) / 10, squares: {}, far: [], seams: { tried: 0, shut: [] }, islands: { parts: 0, squares: 0, biggest: 0 }, height: { worst: 0, at: null }, ways: { tried: 0, lost: [], long: [], worst: 1 } };

    for (let j = 0; j < size; j++) {
        for (let i = 0; i < size; i++) {
            navigation.ensure(tx + i, ty + j);
        }
    }

    lap("bake");

    // Squares: the grid's open ones, on the mesh or off it
    const open = new Uint8Array(side * side);
    const on = new Uint8Array(side * side);

    for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
            const [x, y] = [x0 + i, y0 + j];

            if (squares.blocked(x, y)) {
                continue;
            }

            open[at(i, j)] = 1;

            const [nw, ne, sw, se] = [height(x, y), height(x + 1, y), height(x, y + 1), height(x + 1, y + 1)];
            const degrees = Math.atan(Math.hypot((ne - nw + se - sw) / 2, (sw - nw + se - ne) / 2)) * 180 / Math.PI;
            const tally = result.squares[band(degrees)] ??= { open: 0, off: 0 };

            tally.open++;

            if (navigation.walkable(x + 0.5, y + 0.5)) {
                on[at(i, j)] = 1;
                continue;
            }

            tally.off++;

            // (Why: the mesh takes each half of a square by its own slope, split from the
            // north-west to the south-east, where the grid takes the mean of the whole)
            const steeper = (p, q, r) => Math.atan(Math.hypot(q - p, r - q)) * 180 / Math.PI;

            if (Math.max(steeper(nw, sw, se), steeper(nw, ne, se)) >= CLIFF) {
                tally.half = (tally.half ?? 0) + 1;
            }

            // (Off it: how far to the nearest, if within the 2 m a way's end may be)
            if (i > 2 && j > 2 && i < side - 3 && j < side - 3 && !navigation.nearest([x + 0.5, y + 0.5])) {
                result.far.push([x, y, Math.round(degrees)]);
            }
        }
    }

    lap("squares");

    // Seams: across each line where two of the block's tiles meet, a metre apart
    const crossing = (a, b, where) => {
        if (!navigation.walkable(...a) || !navigation.walkable(...b) || Math.abs(height(...a) - height(...b)) > 0.6) {
            return;
        }

        result.seams.tried++;

        // (Shut: not walked straight over either way, here nor a step to either side along the
        // line, so it isn't a line that only touches something's corner)
        const [ux, uy] = [a[1] === b[1] ? 0 : 0.2, a[1] === b[1] ? 0.2 : 0];
        const stopped = (from, to) => {
            const ray = navigation.raycast(from, to);

            return !ray || ray.hit;
        };

        if ([-1, 0, 1].every((n) => stopped([a[0] + ux * n, a[1] + uy * n], [b[0] + ux * n, b[1] + uy * n]) && stopped([b[0] + ux * n, b[1] + uy * n], [a[0] + ux * n, a[1] + uy * n]))) {
            const way = navigation.path(a, b);
            const long = way.slice(1).reduce((sum, [x, y], k) => sum + Math.hypot(x - way[k][0], y - way[k][1]), 0);

            result.seams.shut.push([...where, way.length ? Math.round(long * 10) / 10 : null]);
        }
    };

    for (let k = 1; k < size; k++) {
        for (let n = 0.5; n < side; n++) {
            crossing([x0 + k * TILE - 0.4, y0 + n], [x0 + k * TILE + 0.4, y0 + n], [x0 + k * TILE, y0 + n]);
            crossing([x0 + n, y0 + k * TILE - 0.4], [x0 + n, y0 + k * TILE + 0.4], [x0 + n, y0 + k * TILE]);
        }
    }

    lap("seams");

    // Islands: the squares on the mesh, joined where one's middle is walked straight to the next's
    const part = new Int32Array(side * side).fill(-1);
    const sizes = [];
    const joined = (i, j, di, dj) => {
        const ray = navigation.raycast([x0 + i + 0.5, y0 + j + 0.5], [x0 + i + di + 0.5, y0 + j + dj + 0.5]);

        return Boolean(ray) && !ray.hit;
    };
    const links = new Uint8Array(side * side);

    for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
            if (!on[at(i, j)]) {
                continue;
            }

            // (East, south: each asked once)
            links[at(i, j)] = (i + 1 < side && on[at(i + 1, j)] && joined(i, j, 1, 0) ? 1 : 0) | (j + 1 < side && on[at(i, j + 1)] && joined(i, j, 0, 1) ? 2 : 0);
        }
    }

    const next = (i, j) => [
        i + 1 < side && links[at(i, j)] & 1 ? [i + 1, j] : null,
        j + 1 < side && links[at(i, j)] & 2 ? [i, j + 1] : null,
        i > 0 && links[at(i - 1, j)] & 1 ? [i - 1, j] : null,
        j > 0 && links[at(i, j - 1)] & 2 ? [i, j - 1] : null,
    ].filter(Boolean);

    for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
            if (!on[at(i, j)] || part[at(i, j)] >= 0) {
                continue;
            }

            const queue = [[i, j]];

            part[at(i, j)] = sizes.length;

            for (let q = 0; q < queue.length; q++) {
                for (const [ni, nj] of next(...queue[q])) {
                    if (part[at(ni, nj)] < 0) {
                        part[at(ni, nj)] = sizes.length;
                        queue.push([ni, nj]);
                    }
                }
            }

            sizes.push(queue.length);
        }
    }

    const main = sizes.indexOf(Math.max(0, ...sizes));

    // (An island: off the main part, and not at the block's edge, where it may be joined beyond)
    const inner = new Set();

    for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
            if (part[at(i, j)] >= 0 && (i < 2 || j < 2 || i >= side - 2 || j >= side - 2)) {
                inner.add(part[at(i, j)]);
            }
        }
    }

    const islands = sizes.map((count, id) => ({ id, count })).filter(({ id }) => id !== main && !inner.has(id));

    result.islands = { parts: islands.length, squares: islands.reduce((sum, { count }) => sum + count, 0), biggest: Math.max(0, ...islands.map(({ count }) => count)) };
    result.islands.at = islands.sort((a, b) => b.count - a.count).slice(0, 3).map(({ id, count }) => {
        const k = part.indexOf(id);

        return [x0 + k % side, y0 + Math.floor(k / side), count];
    });

    lap("islands");

    // Heights: the mesh's own corners against the ground under them
    for (let j = 0; j < size; j++) {
        for (let i = 0; i < size; i++) {
            const { positions } = navigation.polygons(tx + i, ty + j) ?? { positions: [] };

            for (let p = 0; p < positions.length; p += 3) {
                const off = Math.abs(positions[p + 1] - height(positions[p], positions[p + 2]));

                if (off > result.height.worst) {
                    result.height = { worst: Math.round(off * 100) / 100, at: [Math.round(positions[p]), Math.round(positions[p + 2])] };
                }
            }
        }
    }

    lap("heights");

    // Ways: between squares of the main part, against the squares' own shortest (eight ways,
    // a diagonal only where both squares beside it are joined)
    const mains = [];

    for (let k = 0; k < part.length; k++) {
        if (part[k] === main && main >= 0) {
            mains.push(k);
        }
    }

    const linked = (i, j, di, dj) => (di > 0 ? links[at(i, j)] & 1 : di < 0 ? i > 0 && links[at(i - 1, j)] & 1 : dj > 0 ? links[at(i, j)] & 2 : j > 0 && links[at(i, j - 1)] & 2) !== 0 && i + di >= 0 && j + dj >= 0 && i + di < side && j + dj < side;
    const far = new Float32Array(side * side);
    const shortest = (from, to) => {
        // (Dijkstra's, over a heap of [distance, square])
        const heap = [[0, from]];
        const push = (entry) => {
            let k = heap.push(entry) - 1;

            while (k > 0 && heap[(k - 1) >> 1][0] > heap[k][0]) {
                [heap[(k - 1) >> 1], heap[k]] = [heap[k], heap[(k - 1) >> 1]];
                k = (k - 1) >> 1;
            }
        };
        const pop = () => {
            const top = heap[0];
            const last = heap.pop();

            if (heap.length) {
                heap[0] = last;

                for (let k = 0; ;) {
                    const [l, r] = [2 * k + 1, 2 * k + 2];
                    let least = k;

                    least = l < heap.length && heap[l][0] < heap[least][0] ? l : least;
                    least = r < heap.length && heap[r][0] < heap[least][0] ? r : least;

                    if (least === k) {
                        break;
                    }

                    [heap[k], heap[least]] = [heap[least], heap[k]];
                    k = least;
                }
            }

            return top;
        };

        far.fill(Infinity);
        far[from] = 0;

        while (heap.length) {
            const [d, k] = pop();

            if (k === to) {
                return d;
            }

            if (d > far[k]) {
                continue;
            }

            const [i, j] = [k % side, Math.floor(k / side)];

            for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
                // (A diagonal: only where it's walked either way round the corner)
                const goes = di && dj ? linked(i, j, di, 0) && linked(i + di, j, 0, dj) && linked(i, j, 0, dj) && linked(i, j + dj, di, 0) : linked(i, j, di, dj);
                const cost = d + (di && dj ? Math.SQRT2 : 1);

                if (goes && cost < far[at(i + di, j + dj)]) {
                    far[at(i + di, j + dj)] = cost;
                    push([cost, at(i + di, j + dj)]);
                }
            }
        }

        return Infinity;
    };

    const roll = random(seed * 7919 + tx * 131 + ty);

    for (let n = 0; n < ways && mains.length > 50; n++) {
        const [a, b] = [mains[Math.floor(roll() * mains.length)], mains[Math.floor(roll() * mains.length)]];
        const [from, to] = [[x0 + a % side + 0.5, y0 + Math.floor(a / side) + 0.5], [x0 + b % side + 0.5, y0 + Math.floor(b / side) + 0.5]];
        const apart = Math.hypot(to[0] - from[0], to[1] - from[1]);

        if (apart < 12 || apart > 40) {
            continue;
        }

        result.ways.tried++;

        const way = navigation.path(from, to);
        const end = way.at(-1);
        const long = way.slice(1).reduce((sum, [x, y], k) => sum + Math.hypot(x - way[k][0], y - way[k][1]), 0);

        if (!end || Math.hypot(end[0] - to[0], end[1] - to[1]) > 0.5) {
            result.ways.lost.push([from.map(Math.floor), to.map(Math.floor), way.length ? "short" : "none"]);
            continue;
        }

        // (The squares' shortest is of eight directions: up to 8% longer than the true one)
        const ratio = long / Math.max(apart, shortest(a, b) / 1.08);

        result.ways.worst = Math.max(result.ways.worst, Math.round(ratio * 100) / 100);

        if (ratio > NAV_LIMITS.detour) {
            result.ways.long.push([from.map(Math.floor), to.map(Math.floor), Math.round(ratio * 100) / 100]);
        }
    }

    lap("ways");
    delete clock.from;

    return result;
}

/** The whole check: { blocks, totals, failed (what's over NAV_LIMITS) }. */
export async function navcheck({ seed = 1, blocks = 4, size = 2, ways = 40, log = () => {} } = {}) {
    const recast = await loadRecast();
    const world = buildWorld({ seed });
    const town = world.maps.town;
    const measured = [];

    for (const block of blocksOf(world, { blocks, size })) {
        // (A mesh for each: none kept from the last, nor baked beyond it but for a way)
        const navigation = new Navigation(recast, town);

        try {
            measured.push(measure(navigation, town, block, { size, ways, seed }));
        } finally {
            navigation.dispose();
        }

        log(measured.at(-1));
    }

    const hilly = measured.filter(({ kind }) => kind !== "flat");
    const sum = (list, pick) => list.reduce((total, one) => total + pick(one), 0);
    const totals = {
        farSquares: sum(hilly, ({ far }) => far.length),
        seams: sum(hilly, ({ seams }) => seams.shut.length),
        seamsTried: sum(hilly, ({ seams }) => seams.tried),
        islands: sum(hilly, ({ islands }) => islands.parts),
        islandSquares: sum(hilly, ({ islands }) => islands.squares),
        height: Math.max(0, ...hilly.map(({ height }) => height.worst)),
        lostWays: sum(hilly, ({ ways: all }) => all.lost.length),
        longWays: sum(hilly, ({ ways: all }) => all.long.length),
        waysTried: sum(hilly, ({ ways: all }) => all.tried),
        detour: Math.max(1, ...hilly.map(({ ways: all }) => all.worst)),
        squares: Object.fromEntries(SLOPES.map(([, name]) => [name, { open: sum(hilly, ({ squares }) => squares[name]?.open ?? 0), off: sum(hilly, ({ squares }) => squares[name]?.off ?? 0), half: sum(hilly, ({ squares }) => squares[name]?.half ?? 0) }])),
    };

    totals.open = Math.max(1, sum(Object.values(totals.squares), ({ open }) => open));
    totals.holes = totals.squares["30-38"].open ? totals.squares["30-38"].off / totals.squares["30-38"].open : 0;

    const failed = [
        totals.farSquares / totals.open > NAV_LIMITS.farSquares && `${totals.farSquares} of ${totals.open} open squares are over ${NAV_LIMITS.far} m from the mesh`,
        totals.islandSquares / totals.open > NAV_LIMITS.islands && `${totals.islandSquares} of ${totals.open} open squares are on ground cut off from the rest`,
        totals.seams > NAV_LIMITS.seams && `${totals.seams} of ${totals.seamsTried} crossings between tiles can't be walked`,
        totals.holes > NAV_LIMITS.holes && `${(totals.holes * 100).toFixed(1)}% of the open squares from 30 to 38 degrees are off the mesh`,
        totals.height > NAV_LIMITS.height && `the mesh is ${totals.height} m off the ground's height`,
        totals.lostWays > NAV_LIMITS.lostWays && `${totals.lostWays} of ${totals.waysTried} ways not found or short`,
        totals.detour > NAV_LIMITS.detour && `a way ${totals.detour} times the shortest`,
    ].filter(Boolean);

    return { seed, blocks: measured, totals, failed };
}

if (import.meta.url === `file://${process.argv[1]}`) {
    const worst = Number(arg("worst", 4));
    const started = Date.now();
    const report = await navcheck({
        seed: Number(arg("seed", 1)),
        blocks: Number(arg("blocks", 4)),
        size: Number(arg("size", 2)),
        ways: Number(arg("ways", 40)),
        log: (block) => {
            const off = Object.entries(block.squares).map(([name, { open, off: out, half = 0 }]) => `${name}° ${out}/${open}${half ? ` (${half} by half a square)` : ""}`).join("  ");

            console.log(`${block.kind.padEnd(7)} tiles ${block.tx},${block.ty} (${block.slope}° mean)  off the mesh: ${off}`);
            console.log(`        far ${block.far.length}  seams ${block.seams.shut.length}/${block.seams.tried}  islands ${block.islands.parts} (${block.islands.squares} squares)  height ${block.height.worst} m  ways lost ${block.ways.lost.length}, long ${block.ways.long.length} of ${block.ways.tried} (worst ${block.ways.worst})  ${JSON.stringify(block.ms)} ms`);

            for (const [name, list] of [["far", block.far], ["seam", block.seams.shut], ["island", block.islands.at ?? []], ["lost", block.ways.lost], ["long", block.ways.long]]) {
                for (const one of list.slice(0, worst)) {
                    console.log(`        ${name}: ${JSON.stringify(one)}`);
                }
            }
        },
    });

    console.log(`\nOver the hilly blocks: ${JSON.stringify(report.totals)}`);
    console.log(report.failed.length ? `FAILED: ${report.failed.join("; ")}` : "Within the limits.");
    console.log(`(${Math.round((Date.now() - started) / 1000)} s)`);

    if (arg("json")) {
        writeFileSync(arg("json"), JSON.stringify(report, null, 1));
    }

    process.exitCode = report.failed.length ? 1 : 0;
}
