// The world map: the whole world, full screen, opened by holding a finger (or the mouse) on the
// minimap, or pressing M. What the player's set foot in is shown, and a fog lies over every
// chunk of the world (64 metres square) they haven't (core/explored.js): the lands in their
// colours, shaded by their hills, with the rivers, lakes and seas and the roads between the
// settlements; nearer in, each chunk they've been in as the minimap paints it, every square of it
// (painted a few at a time as they come into view, and kept); the settlements' names; icons over
// the buildings they've gone into (app/mapicons.js); and where they are, pointing the way they
// face. Drag a finger (or the mouse) to look about; spread two fingers to zoom in and bring them
// together to zoom out, what's under them staying under them as they move (or scroll); and tap
// the buttons to zoom or come back to where they are. Hold a finger (or the mouse) down somewhere
// to drop a pin there (or on the pin, to take it away), shown with the way there from where they
// are (the terrain plan's M7g) and how far that is beside it; tap twice somewhere to run there.
// In a party, the places another of it found for them are said to be theirs to find (from near
// in), and its pings are shown as they come, rings swelling out from each (app/mapicons.js PING).
// The player's markers (core/markers.js) are on it wherever they are, fog or no; tapped, one's
// chosen. What an icon is (a building's, a place's, a marker, a request's star) is said by it as
// the mouse comes over it, or as a finger taps it (TIP).
//
// Opened from a guild's portal (core/portals.js), it's the travel map: the same land and fog, but
// of the buildings only the guild's branches open to the player, each however far out it's
// zoomed, with its town's name and its fare; tapped, one's chosen.
//
// Opened at their ruler's (app/building.js), it's the building screen: of the buildings only their
// people's fortifications standing, each with its strength, and where the council would build
// more, each however far out it's zoomed, numbered best first, named, and whether the stores hold
// it now; tapped, one's chosen to counsel.

import { WET } from "../core/overworld.js";
import { BIOMES, CELL, CELLS, CHUNK, CHUNKS, WATER, WORLD_SIZE } from "../core/worldplan/plan.js";
import { MARKER_NAMES } from "../core/markers.js";
import { t, tr } from "../core/words.js";
import { drawBuildingIcon, drawMarker, drawMissionMark, drawPartyPin, drawPing, drawSearch, drawTracked, drawWarMark, FORT_ICONS, ICON_NAMES, MARKER_COLOURS } from "./mapicons.js";
import { FORD_MARK, grassOf, paintPatch, WATER_COLOURS } from "./minimap.js";
import { kilometresSaid, metresSaid, number } from "./numbers.js";
import { HOLD_MS } from "./press.js";

// The land's picture: pixels to a cell of the plan (32 metres)
const PIXELS = 4;

// How near it can be zoomed (metres to a pixel of the screen, least), and how far (the whole
// world fits the screen at most); and how much it shows of the world when it's opened (metres
// across the screen's shorter side)
const NEAREST = 0.25;
const OPENED = 900;

// The circles round about the places the player's heard tell of: never smaller than this (pixels,
// across the middle to the edge), in these colours (red, green, blue): the criers' a pale gold,
// a hell's cult's violet
const HEARD_LEAST = 10;
// A hell rift's red (its land, its ring, its tear: the rift's own)
const RIFT_COLOUR = "232, 52, 28";
const HEARD_COLOURS = Object.freeze({ told: "236, 214, 150", hell: "190, 140, 255" });

// A chunk the player has been in is shown as the minimap paints it from this near (metres to a
// pixel, at most), at this many pixels to the metre, painting at most this many a frame, keeping
// at most this many
const DETAIL_FROM = 4;
const DETAIL = 2;
const DETAIL_BUDGET = 6;
const DETAIL_KEEP = 240;

// Closed, it keeps this many of them (the latest drawn): the rest, and its other pictures, are
// painted again in a frame or two when it's opened
const DETAIL_RESTING = 48;

// The settlements' names from this near (metres to a pixel, at most), and the icons over the
// buildings gone into from this near, this big (pixels); and who found a place for the player
// (another of their party) said under its icon from this near, in this colour
const NAMES_FROM = 20;
const ICONS_FROM = 6;
const ICON_SIZE = 24;
const FINDERS_FROM = 3;
const FINDER_COLOUR = "#bfeec8";

// How often (ms) the party's pins are drawn again while the map's open, as they go
const PARTY_REDRAW = 400;

// The player's markers: their heads this big (pixels), their words under them from this near
// (metres to a pixel, at most), and how near a marker's head a tap chooses it (pixels)
const MARKER_SIZE = 24;
const MARKER_WORDS_FROM = 8;
const MARKER_REACH = 20;

// The travel map's branches: how big their icons (pixels), and how near one a tap chooses it
// (pixels, from its middle)
const BRANCH_SIZE = 30;
const BRANCH_REACH = 28;

// (What's said across the top of the travel map: how much of it, pixels, the branches keep clear of)
const BRANCH_TOP = 72;

// The building screen's: how big a plan's icon and a fortification standing's (pixels)
const PLAN_SIZE = 30;
const FORT_SIZE = 22;

// The war table's map (docs/WAR.md *The war table*): how big the war's marks are drawn (pixels),
// a town's dot and the ring round a seat's; the shade over what its people don't see now
const MARK_SIZE = 20;
const TOWN_DOT = 6;
const SEAT_RING = 10;
const SHROUD = "rgba(8, 6, 4, 0.5)";

// Roads' colours and widths (metres; a pixel at least)
const ROAD = { colour: "rgb(186, 160, 112)", width: 5 };

/**
 * A long press (HOLD_MS, as everywhere: app/press.js) without moving more than TAP_MOVE pixels
 * drops a pin; tapping twice this soon (ms) within DOUBLE_REACH pixels is a double tap; and a hold
 * this near the pin (pixels) takes it away.
 */
export { HOLD_MS };
const TAP_MOVE = 8;
const DOUBLE_MS = 350;
const DOUBLE_REACH = 18;
const PIN_REACH = 22;

// What an icon is, said by it (its words over it: the mouse over it, or tapped): how much further
// out than the icon itself the mouse or a tap finds it (pixels), and how long a tapped one's said
// (ms: or till the map's touched again)
const TIP = Object.freeze({ reach: 4, tapped: 4000 });

/**
 * What an icon on the world map is, in words (TIP): what the game says of it (`about`), else what
 * its kind is (mapicons.js ICON_NAMES); and who found it for the player (another of their party),
 * and whether it was tracked home by its trails.
 */
export function iconAbout({ kind, about = null, finder = null, tracked = false }) {
    return [tr(about ?? ICON_NAMES[kind] ?? ""), finder ? t`found by ${finder}` : "", tracked ? t`tracked home by its trails` : ""].filter(Boolean).join(" · ");
}

// The pin and the way to it: their colours (the column's blue in the world)
const PIN = { colour: "#64b4ff", glow: "rgba(100, 180, 255, 0.9)", way: "rgba(130, 196, 255, 0.85)" };

/** How far something is, in words: "640 m"; past a kilometre, to a tenth of one ("1.3 km"). */
export function distanceLabel(far) {
    return far > 1000 ? kilometresSaid(number(far / 1000, 1)) : metresSaid(Math.round(far));
}

// How far it is along a way ([[x, z], ...] metres)
function lengthAlong(way) {
    let length = 0;

    for (let k = 1; k < way.length; k++) {
        length += Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]);
    }

    return length;
}

// The fog: its colour (and how much its clouds vary from it), and how big a tile of its clouds is
// (pixels of the screen)
const FOG = [30, 27, 22];
const FOG_VARY = 14;
const CLOUDS = 256;

// A canvas that isn't on the page
function offscreen(width, height) {
    return globalThis.OffscreenCanvas ? new OffscreenCanvas(width, height) : Object.assign(document.createElement("canvas"), { width, height });
}

/**
 * The land's picture: each cell of the plan its land's grass colour (as the minimap has it),
 * shaded as if lit from the north-west; the seas, lakes and rivers as the minimap has them.
 */
export function paintLand(plan) {
    const size = CELLS * PIXELS;
    const data = new Uint8ClampedArray(size * size * 4);
    const heightAt = (x, y) => plan.height[Math.min(CELLS - 1, Math.max(0, y)) * CELLS + Math.min(CELLS - 1, Math.max(0, x))];

    for (let y = 0; y < CELLS; y++) {
        for (let x = 0; x < CELLS; x++) {
            const k = y * CELLS + x;
            const water = plan.water[k];
            let colour;
            let shade = 1;

            if (water === WATER.river) {
                colour = WATER_COLOURS[WET.river];
            } else if (water) {
                colour = WATER_COLOURS[WET.still];
            } else {
                colour = grassOf(BIOMES[plan.biome[k]].id);
                shade = Math.min(1.3, Math.max(0.7, 1 + (heightAt(x - 1, y) - heightAt(x + 1, y) + heightAt(x, y - 1) - heightAt(x, y + 1)) * 3));
            }

            for (let dy = 0; dy < PIXELS; dy++) {
                for (let dx = 0; dx < PIXELS; dx++) {
                    const grain = water ? 1 : 0.97 + (((x * 7 + dx) * 13 + (y * 11 + dy) * 17) % 7) / 100;
                    const p = ((y * PIXELS + dy) * size + x * PIXELS + dx) * 4;

                    data[p] = colour[0] * shade * grain;
                    data[p + 1] = colour[1] * shade * grain;
                    data[p + 2] = colour[2] * shade * grain;
                    data[p + 3] = 255;
                }
            }
        }
    }

    const image = offscreen(size, size);

    image.getContext("2d").putImageData(new ImageData(data, size, size), 0, 0);

    return image;
}

/**
 * Where the fog lies: a pixel for every chunk of the world, solid where the player hasn't been
 * (`explored`: core/explored.js), clear where they have.
 */
export function paintFog(explored) {
    const data = new Uint8ClampedArray(CHUNKS * CHUNKS * 4);

    for (let cy = 0; cy < CHUNKS; cy++) {
        for (let cx = 0; cx < CHUNKS; cx++) {
            if (!explored.isVisited(cx, cy)) {
                data.set([...FOG, 255], (cy * CHUNKS + cx) * 4);
            }
        }
    }

    const image = offscreen(CHUNKS, CHUNKS);

    image.getContext("2d").putImageData(new ImageData(data, CHUNKS, CHUNKS), 0, 0);

    return image;
}

/**
 * The fog's clouds: a tile (CLOUDS pixels square, wrapping round so it tiles) of soft noise, a few
 * octaves of it, in shades of the fog's colour.
 */
function paintClouds() {
    const data = new Uint8ClampedArray(CLOUDS * CLOUDS * 4);
    let seed = 7;
    const next = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
    const octaves = [4, 8, 16, 32].map((cells) => ({ cells, values: Array.from({ length: cells * cells }, next) }));
    const smooth = (t) => t * t * (3 - 2 * t);

    for (let y = 0; y < CLOUDS; y++) {
        for (let x = 0; x < CLOUDS; x++) {
            let value = 0;
            let weight = 0;

            octaves.forEach(({ cells, values }, k) => {
                const [u, v] = [(x / CLOUDS) * cells, (y / CLOUDS) * cells];
                const [i, j] = [Math.floor(u), Math.floor(v)];
                const [fu, fv] = [smooth(u - i), smooth(v - j)];
                const at = (a, b) => values[(b % cells) * cells + (a % cells)];
                const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fu;
                const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fu;
                const amount = 1 / (k + 1);

                value += (top + (bottom - top) * fv) * amount;
                weight += amount;
            });

            const shade = (value / weight - 0.5) * 2 * FOG_VARY;

            data.set([FOG[0] + shade, FOG[1] + shade, FOG[2] + shade * 0.8, 255], (y * CLOUDS + x) * 4);
        }
    }

    const image = offscreen(CLOUDS, CLOUDS);

    image.getContext("2d").putImageData(new ImageData(data, CLOUDS, CLOUDS), 0, 0);

    return image;
}

export class WorldMap {
    /**
     * Where the player's been, as the game now has it (core/explored.js): given again whenever
     * the map's opened, and when a game in another's world is sent the world again (core/host.js
     * `adopt`: every player in its copy is made again, and what they've explored with them, so
     * the one it was given before is no longer theirs and learns of nothing more). Drawn again
     * if it's another than it had.
     */
    setExplored(explored) {
        if (explored && explored !== this.explored) {
            this.explored = explored;
            this.redraw();
        }
    }

    /**
     * @param {HTMLCanvasElement} canvas - Where to draw it (sized by the page's styles).
     * @param {object} world - From buildWorld (core/overworld.js).
     * @param {import("../core/explored.js").Explored} explored - Where the player's been.
     */
    constructor(canvas, world, explored) {
        this.canvas = canvas;
        this.context = canvas.getContext("2d");
        this.world = world;
        this.explored = explored;
        this.land = null;
        this.fog = null;
        // (Whose fog it is, and as of which change of theirs: painted again when either differs)
        this.fogOf = null;
        this.fogVersion = -1;

        // The fog's clouds (a pattern), and where the fog's drawn through its chunks
        this.clouds = null;
        this.layer = null;

        // Chunks painted in detail (by index: most recently drawn last), and the town's picture
        // (painted once, for every chunk it's in)
        this.details = new Map();
        this.town = null;

        // What's shown: metres to a pixel of the screen, and the world's point at the middle
        this.view = { scale: 4, x: WORLD_SIZE / 2, z: WORLD_SIZE / 2 };
        this.player = null;
        this.icons = [];
        this.frame = 0;
        this.fallback = 0;
        this.pointers = new Map();
        this.pinch = null;

        /** Heard with the point tapped ([x, z], metres) while picking somewhere (Wizard's Walk), or null. */
        this.onPick = null;
        this.pressed = null;

        /** Heard with the point held ([x, z], metres) and whether it's on the pin (to drop it, or take it away). */
        this.onHold = null;

        /** Heard with the point tapped twice ([x, z], metres): to run there. */
        this.onDoubleTap = null;

        /**
         * Asked for the party's pings to show, as they are now ([{ x, z (metres), age (seconds),
         * name, own }]: app/game.js pingView), or null (none shown).
         */
        this.pingsOf = null;

        /**
         * Asked for the player's markers, as they are now ([{ id, x, z (metres), icon, words, from
         * }]: app/game.js markerView), or null (none shown).
         */
        this.markersOf = null;

        /**
         * Asked for the other players in their party, where each is now ([{ id, name, colour, x, z
         * (metres), inside }]: app/game.js partyView), or null (none shown).
         */
        this.partyOf = null;

        /**
         * Heard with the point tapped once ([x, z], metres), before it's taken as the first of two:
         * whether it chose something (a marker: then it's not).
         */
        this.onTap = null;

        // The pin ({ x, z } metres, or null) and the way to it ([[x, z], ...] metres, or null);
        // the hold under way (its timer), and the last tap (for a double tap)
        this.pin = null;
        this.way = null;
        this.holding = 0;
        this.lastTap = null;

        /** What was drawn last (for tests): { chunks (shown in detail), fogged, names, icons }. */
        this.drawn = null;

        // What's said of an icon (TIP): where each drawn last is, and what it is ({ x, y, r, about }:
        // pixels, on the canvas); the words over the one said of, and which it is
        this.spots = [];
        this.tip = Object.assign(document.createElement("p"), { className: "worldmap-tip", hidden: true });
        this.tip.setAttribute("role", "status");
        canvas.parentElement?.append(this.tip);
        this.tipped = null;
        this.tipTimer = 0;

        /** The travel map's branches (core/portals.js branchesFrom), or null for the world map. */
        this.travel = null;

        /**
         * The building screen's plans and fortifications standing (app/building.js buildingView's
         * { plans, forts }), or null for the world map.
         */
        this.build = null;

        /**
         * The war table's map (app/battlemap.js battleMapView's: what a people's council sees of
         * the war), or null for the world map.
         */
        this.war = null;

        /** On the war table's map, the realm whose army's to be ordered (ringed in gold), or null. */
        this.selected = null;

        const listen = (type, listener, options) => {
            canvas.addEventListener(type, listener, options);
            this.listeners.push([type, listener]);
        };

        this.listeners = [];
        listen("pointerdown", (event) => this.#down(event));
        listen("pointermove", (event) => this.#move(event));
        listen("pointerup", (event) => this.#up(event));
        listen("pointercancel", (event) => this.#up(event));
        listen("pointerleave", (event) => {
            if (event.pointerType === "mouse") {
                this.#say(null);
            }
        });
        listen("wheel", (event) => this.#wheel(event), { passive: false });
        // (Nor the browser's own menu, "Save image as" and the like: a right click or a long press is the map's)
        listen("contextmenu", (event) => event.preventDefault());

        // (Safari's own pinch, on a phone, kept off the map: it zooms the map, not the page)
        for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
            listen(type, (event) => event.preventDefault(), { passive: false });
        }
    }

    /**
     * Open it on where the player is (`player` { x, z, facing }: metres, radians), with icons
     * over `icons` ([{ kind, x, z, rim }]: the buildings they've gone into, and the places worth
     * finding near where they've been, rimmed in who holds them), marks where their
     * requests take them (`marks`: [{ x, z, label }]), the places they've heard tell of and are
     * still to find (`heard`: [{ x, z, radius, hell }]: app/game.js heardCircles, faint circles
     * round about where each is), the circles to search for the treasures they're hunting
     * (`searches`: [{ x, z, radius, grade, own }]: app/game.js treasureCircles), and their pin (`pin`: { x, z }, or null)
     * and the way to it (`way`: [[x, z], ...], or null). Or as the travel map (`travel`: the
     * branches), the building screen (`build`: { plans, forts }), or the war table's map (`war`:
     * app/battlemap.js battleMapView's).
     */
    open({ player, icons = [], marks = [], heard = [], searches = [], rift = null, pin = null, way = null, travel = null, build = null, war = null }) {
        const only = Boolean(travel || build || war);

        this.land ??= paintLand(this.world.plan);
        this.player = player;
        this.travel = travel;
        this.build = build;
        this.war = war;
        this.icons = only ? [] : icons;
        this.marks = only ? [] : marks;
        this.heard = only ? [] : heard;
        this.searches = only ? [] : searches;
        this.rift = only ? null : rift;
        this.pin = only ? null : pin;
        this.way = only ? null : way;
        this.lastTap = null;

        const [width, height] = this.#size();

        this.view = { scale: Math.max(NEAREST, OPENED / Math.max(1, Math.min(width, height))), x: player.x, z: player.z };

        // (The travel map: every branch open to them in view, if they're far apart, a little
        // below the middle, clear of what's said across the top; the building screen: every plan,
        // and where they are; the war table's map: their own forces, camps and depots, and where
        // they are)
        const shown = travel ?? (build ? [...build.plans, ...(build.plans.length ? [] : build.forts), player] : war ? [...[...war.forces, ...war.camps, ...war.depots].filter(({ own }) => own), player] : null);

        if (shown?.length > 1) {
            const [xs, zs] = [shown.map(({ x }) => x), shown.map(({ z }) => z)];
            const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
            const scale = Math.max(this.view.scale, ((x1 - x0) * 1.5) / Math.max(1, width), ((z1 - z0) * 1.5) / Math.max(1, height - 2 * BRANCH_TOP));

            this.view = { scale, x: (x0 + x1) / 2, z: (z0 + z1) / 2 - (BRANCH_TOP / 2) * scale };
        }

        this.#clamp();
        this.draw();
    }

    /** The travel map's branch at a point (metres: [x, z]), tapped: the nearest near enough, or null. */
    branchAt(point) {
        return this.#nearest(this.travel, point);
    }

    /**
     * The player's marker at a point (metres: [x, z]), tapped: the one whose head (over its point)
     * is nearest it within MARKER_REACH pixels, or null.
     */
    markerAt([x, z]) {
        const lift = MARKER_SIZE * 0.95 * this.view.scale;
        let best = null;

        for (const marker of this.markersOf?.() ?? []) {
            const pixels = Math.hypot(marker.x - x, marker.z - lift - z) / this.view.scale;

            if (pixels <= MARKER_REACH && (!best || pixels < best.pixels)) {
                best = { marker, pixels };
            }
        }

        return best?.marker ?? null;
    }

    /** The building screen's plan at a point (metres: [x, z]), tapped: the nearest near enough, or null. */
    planAt(point) {
        return this.#nearest(this.build?.plans, point);
    }

    /**
     * What's on the war table's map at a point (metres: [x, z]), tapped: the nearest near enough
     * of the forces, camps, depots and fortifications, or else of the towns; or null.
     */
    warAt(point) {
        if (!this.war) {
            return null;
        }

        return this.#nearest([...this.war.forces, ...this.war.camps, ...this.war.depots, ...this.war.forts], point) ?? this.#nearest(this.war.towns, point);
    }

    /** The war table's map drawn again, as the war's gone on (`war`: battleMapView's). */
    setWar(war) {
        this.war = war;
        this.redraw();
    }

    // Of `list` ([{ x, z }]), the nearest a point (metres) within BRANCH_REACH pixels, or null
    #nearest(list, [x, z]) {
        let best = null;

        for (const each of list ?? []) {
            const pixels = Math.hypot(each.x - x, each.z - z) / this.view.scale;

            if (pixels <= BRANCH_REACH && (!best || pixels < best.pixels)) {
                best = { each, pixels };
            }
        }

        return best?.each ?? null;
    }

    /**
     * Show the pin somewhere else, or none (`pin`: { x, z }, or null), and the way to it (`way`:
     * [[x, z], ...], or null); or no pin at all (null).
     */
    setPin(shown) {
        this.pin = shown?.pin ?? null;
        this.way = shown?.way ?? null;
        this.redraw();
    }

    /** Whether a point on the canvas (pixels from its top left corner) is on the pin. */
    onPin(sx, sy) {
        if (!this.pin) {
            return false;
        }

        const [width, height] = this.#size();
        const [px, py] = [(this.pin.x - this.view.x) / this.view.scale + width / 2, (this.pin.z - this.view.z) / this.view.scale + height / 2];

        // (The pin's head stands over its point)
        return Math.hypot(sx - px, sy - (py - 14)) <= PIN_REACH;
    }

    /** The world's point (metres: [x, z]) at a point on the canvas (pixels from its top left corner). */
    pointAt(sx, sy) {
        const [width, height] = this.#size();

        return [this.view.x + (sx - width / 2) * this.view.scale, this.view.z + (sy - height / 2) * this.view.scale];
    }

    /** Whether somewhere's been uncovered (a point: metres). */
    uncovered([x, z]) {
        return this.explored?.visitedAt(x, z) ?? false;
    }

    /** Zoom in (`factor` below 1) or out, about the middle of the screen. */
    zoom(factor) {
        const [width, height] = this.#size();

        this.#zoomAt(factor, width / 2, height / 2);
    }

    /**
     * Move over the map by so many pixels across and down the screen (a game controller's stick:
     * app/padplay.js), as a drag the other way does.
     */
    pan(across, down) {
        this.view.x += across * this.view.scale;
        this.view.z += down * this.view.scale;
        this.#clamp();
        this.redraw();
    }

    /** Come back to where the player is. */
    centre() {
        if (this.player) {
            this.view.x = this.player.x;
            this.view.z = this.player.z;
            this.#clamp();
            this.redraw();
        }
    }

    /**
     * Draw it again, in the next frame (or, if the browser has no frame coming, as nothing else
     * on the page is changing, a moment later).
     */
    redraw() {
        if (this.frame) {
            return;
        }

        const now = () => {
            cancelAnimationFrame(this.frame);
            clearTimeout(this.fallback);
            this.frame = 0;
            this.draw();
        };

        this.frame = requestAnimationFrame(now);
        this.fallback = setTimeout(now, 50);
    }

    /** Draw it now. */
    draw() {
        const { canvas, context, view } = this;
        const [width, height] = this.#size();

        if (!width || !height || !this.land) {
            return;
        }

        const ratio = Math.min(2, globalThis.devicePixelRatio || 1);

        if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
        }

        const [left, top] = [view.x - (width / 2) * view.scale, view.z - (height / 2) * view.scale];
        const at = (x, z) => [(x - left) / view.scale, (z - top) / view.scale];
        const across = WORLD_SIZE / view.scale;
        const [ox, oy] = at(0, 0);

        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.fillStyle = `rgb(${FOG.join(",")})`;
        context.fillRect(0, 0, width, height);

        // The land, and the roads over it
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(this.land, ox, oy, across, across);
        this.#roads(at);

        // Near, the chunks the player's been in, every square of them
        const chunks = [];

        if (view.scale <= DETAIL_FROM) {
            const [c0, r0] = [Math.max(0, Math.floor(left / CHUNK)), Math.max(0, Math.floor(top / CHUNK))];
            const [c1, r1] = [Math.min(CHUNKS - 1, Math.floor((left + width * view.scale) / CHUNK)), Math.min(CHUNKS - 1, Math.floor((top + height * view.scale) / CHUNK))];
            let budget = DETAIL_BUDGET;
            let missing = false;

            for (let cy = r0; cy <= r1; cy++) {
                for (let cx = c0; cx <= c1; cx++) {
                    if (!this.explored.isVisited(cx, cy)) {
                        continue;
                    }

                    let detail = this.#detail(cx, cy, budget > 0);

                    if (detail === undefined) {
                        missing = true;
                        continue;
                    }

                    if (detail.fresh) {
                        budget--;
                        detail = detail.image;
                    }

                    const [x, y] = at(cx * CHUNK, cy * CHUNK);

                    context.drawImage(detail, x, y, CHUNK / view.scale, CHUNK / view.scale);
                    chunks.push(cy * CHUNKS + cx);
                }
            }

            // (The rest next frame)
            if (missing) {
                this.redraw();
            }
        }

        // The fog, over every chunk the player hasn't set foot in: its clouds (moving with the map
        // as it's dragged), kept to those chunks
        if (this.fogOf !== this.explored || this.fogVersion !== this.explored.version) {
            this.fog = paintFog(this.explored);
            this.fogOf = this.explored;
            this.fogVersion = this.explored.version;
        }

        this.#drawFog(ox, oy, across, ratio);

        // The war table's map: shaded but for what its people see now
        if (this.war) {
            this.#drawShroud(at, width, height, ratio);
        }

        // The fords where the player's been: further out than the chunks are drawn square by
        // square (which have them marked as the minimap has: minimap.js fordMark), as many stones
        // across as there's room for
        if (view.scale > DETAIL_FROM && view.scale <= NAMES_FROM) {
            this.#fords(at, width, height);
        }

        // The settlements' names, where the player's been
        const names = [];

        if (view.scale <= NAMES_FROM) {
            context.font = `600 ${view.scale <= 4 ? 15 : 13}px Georgia, "Times New Roman", serif`;
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.lineJoin = "round";

            const branches = new Set([...(this.travel ?? []), ...(this.war?.towns ?? [])].map(({ id }) => id));

            for (const place of this.world.plan.places) {
                const [px, pz] = place.at;

                if (!this.explored.isVisited(Math.floor(px / CHUNK), Math.floor(pz / CHUNK)) || branches.has(place.id)) {
                    continue;
                }

                const [x, y] = at(px, pz - place.radius * 0.8);

                if (x < -100 || y < -20 || x > width + 100 || y > height + 20) {
                    continue;
                }

                context.lineWidth = 4;
                context.strokeStyle = "rgba(20, 14, 8, 0.85)";
                context.strokeText(place.name, x, y);
                context.fillStyle = "#f6ead0";
                context.fillText(place.name, x, y);
                names.push(place.name);
            }
        }

        // The buildings the player's gone into (and the camps and lairs they've tracked home)
        const spots = [];
        const icons = [];
        const finders = [];
        const tracked = [];

        if (view.scale <= ICONS_FROM) {
            for (const icon of this.icons) {
                const [x, y] = at(icon.x, icon.z);

                if (x > -ICON_SIZE && y > -ICON_SIZE && x < width + ICON_SIZE && y < height + ICON_SIZE) {
                    drawBuildingIcon(context, icon.kind, x, y, ICON_SIZE, icon.rim);
                    icons.push(icon.kind);
                    spots.push({ x, y, r: ICON_SIZE / 2 + TIP.reach, about: iconAbout(icon) });

                    // (Found for them by another of their party: who, under it)
                    if (icon.finder && view.scale <= FINDERS_FROM) {
                        context.font = `italic 600 11px Georgia, "Times New Roman", serif`;
                        context.textAlign = "center";
                        context.textBaseline = "top";
                        context.lineJoin = "round";
                        context.lineWidth = 3;
                        context.strokeStyle = "rgba(20, 14, 8, 0.85)";
                        context.strokeText(t`found by ${icon.finder}`, x, y + ICON_SIZE * 0.6);
                        context.fillStyle = FINDER_COLOUR;
                        context.fillText(t`found by ${icon.finder}`, x, y + ICON_SIZE * 0.6);
                        finders.push(icon.finder);
                    }

                    // (Tracked home by its trails' signs: marked so, core/tracks.js)
                    if (icon.tracked) {
                        drawTracked(context, x, y, ICON_SIZE);
                        tracked.push(icon.id);
                    }
                }
            }
        }

        // The travel map's branches, however far out: each a guild's icon, with its town's name
        // and its fare (or that it's where they are, ringed); or, the moon roads', each a ring of
        // standing stones (its `icon`), with what's under it (its `note`)
        for (const branch of this.travel ?? []) {
            const [x, y] = at(branch.x, branch.z);

            if (x < -120 || y < -60 || x > width + 120 || y > height + 60) {
                continue;
            }

            if (branch.here) {
                context.beginPath();
                context.arc(x, y, BRANCH_SIZE * 0.72, 0, Math.PI * 2);
                context.lineWidth = 3;
                context.strokeStyle = "#8fd2ff";
                context.stroke();
            }

            drawBuildingIcon(context, branch.icon ?? "guild", x, y, BRANCH_SIZE);
            context.font = `600 14px Georgia, "Times New Roman", serif`;
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.lineJoin = "round";

            for (const [text, dy, colour] of [[branch.name, -BRANCH_SIZE * 0.85, "#f6ead0"], [branch.here ? t`You are here` : (branch.note ?? (branch.fare ? t`${branch.fare} gold` : t`Free`)), BRANCH_SIZE * 0.85, branch.here ? "#8fd2ff" : "#f0c96a"]]) {
                context.lineWidth = 4;
                context.strokeStyle = "rgba(20, 14, 8, 0.85)";
                context.strokeText(text, x, y + dy);
                context.fillStyle = colour;
                context.fillText(text, x, y + dy);
            }

            icons.push(branch.icon ?? "guild");
        }

        // The building screen: their people's fortifications standing, each with its strength
        // under it; and where the council would build, however far out, each ringed (in gold,
        // the one counselled), numbered best first, named, and whether the stores hold it now
        if (this.build) {
            this.#drawBuild(at, width, height, icons);
        }

        // The war table's map: the towns in their holders' colours, how strongly held where it's
        // seen; the forces, camps, depots and fortifications of their people and their friends,
        // and of everyone else where they're seen
        const war = this.war ? this.#drawWar(at, width, height, names) : null;

        // Round about where the places they've heard tell of are: a faint dashed circle, fog or
        // no, a "?" in its middle (a hell's cult's violet, with a crescent moon: found by night)
        for (const { x: hx, z: hz, radius, hell } of this.heard ?? []) {
            const [x, y] = at(hx, hz);
            const r = Math.max(HEARD_LEAST, radius / view.scale);

            if (x < -r || y < -r || x > width + r || y > height + r) {
                continue;
            }

            const colour = hell ? HEARD_COLOURS.hell : HEARD_COLOURS.told;

            context.save();
            context.beginPath();
            context.arc(x, y, r, 0, Math.PI * 2);
            context.fillStyle = `rgba(${colour}, 0.12)`;
            context.fill();
            context.setLineDash([5, 5]);
            context.lineWidth = 2;
            context.strokeStyle = `rgba(${colour}, 0.85)`;
            context.stroke();
            context.setLineDash([]);
            context.font = `bold ${Math.round(Math.min(18, Math.max(11, r * 0.6)))}px sans-serif`;
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.lineWidth = 3;
            context.strokeStyle = "rgba(20, 14, 8, 0.85)";
            context.fillStyle = `rgb(${colour})`;

            if (hell) {
                // (A crescent: a disc, less one a little off it)
                const moon = Math.min(8, Math.max(5, r * 0.3));

                context.beginPath();
                context.rect(x - moon * 2, y - moon * 2, moon * 4, moon * 4);
                context.arc(x + moon * 0.45, y - moon * 0.25, moon * 0.85, 0, Math.PI * 2);
                context.clip("evenodd");
                context.beginPath();
                context.arc(x, y, moon, 0, Math.PI * 2);
                context.fill();
            } else {
                context.strokeText("?", x, y);
                context.fillText("?", x, y);
            }

            context.restore();
        }

        // A hell rift open in the wilds (app/game.js riftView), fog or no: where its land's been
        // uncovered, its land red, a red ring round it and a tear in its middle; where it's not, a
        // red dashed ring round it, a "?" in its middle. Its time left on a tap
        if (this.rift) {
            const { x: rx, z: rz, radius, known, left } = this.rift;
            const [x, y] = at(rx, rz);
            const r = Math.max(HEARD_LEAST * 1.4, radius / view.scale);

            if (x > -r && y > -r && x < width + r && y < height + r) {
                context.save();
                context.beginPath();
                context.arc(x, y, r, 0, Math.PI * 2);
                context.fillStyle = `rgba(${RIFT_COLOUR}, ${known ? 0.3 : 0.12})`;
                context.fill();
                context.setLineDash(known ? [] : [6, 4]);
                context.lineWidth = known ? 2.5 : 2;
                context.strokeStyle = `rgba(${RIFT_COLOUR}, 0.95)`;
                context.stroke();
                context.setLineDash([]);

                if (known) {
                    // (A tear: a narrow lens, white-hot down its middle)
                    const tall = Math.min(14, Math.max(7, r * 0.45));

                    context.beginPath();
                    context.ellipse(x, y, tall * 0.32, tall, 0, 0, Math.PI * 2);
                    context.fillStyle = `rgb(${RIFT_COLOUR})`;
                    context.fill();
                    context.beginPath();
                    context.ellipse(x, y, tall * 0.12, tall * 0.7, 0, 0, Math.PI * 2);
                    context.fillStyle = "rgb(255, 226, 170)";
                    context.fill();
                } else {
                    context.font = `bold ${Math.round(Math.min(20, Math.max(12, r * 0.6)))}px sans-serif`;
                    context.textAlign = "center";
                    context.textBaseline = "middle";
                    context.lineWidth = 3;
                    context.strokeStyle = "rgba(20, 6, 4, 0.9)";
                    context.fillStyle = `rgb(${RIFT_COLOUR})`;
                    context.strokeText("?", x, y);
                    context.fillText("?", x, y);
                }

                context.restore();
                spots.push({ x, y, r: Math.min(r, 24) + TIP.reach, about: known ? t`A hell rift: sealed of itself in ${Math.max(1, Math.ceil(left / 60000))} min, unless it's closed first` : t`A hell rift, somewhere in it: sealed of itself in ${Math.max(1, Math.ceil(left / 60000))} min, unless it's closed first` });
            }
        }

        // The circles to search for the treasures they're hunting, fog or no: never smaller than a
        // heard-of place's
        for (const { x: sx, z: sz, radius, grade, own } of this.searches ?? []) {
            const [x, y] = at(sx, sz);
            const r = Math.max(HEARD_LEAST, radius / view.scale);

            if (x < -r || y < -r || x > width + r || y > height + r) {
                continue;
            }

            drawSearch(context, x, y, r, grade, { cross: Math.min(16, Math.max(8, r * 0.5)), own });
        }

        // Where the player's requests take them: a gold ring with a star in it, fog or no; their
        // war missions, the same in the war's red (mapicons.js drawMissionMark)
        for (const mark of this.marks ?? []) {
            const [x, y] = at(mark.x, mark.z);

            if (x < -20 || y < -20 || x > width + 20 || y > height + 20) {
                continue;
            }

            if (mark.war) {
                drawMissionMark(context, x, y);
                continue;
            }

            context.beginPath();
            context.arc(x, y, 9, 0, Math.PI * 2);
            context.fillStyle = "rgba(30, 20, 8, 0.75)";
            context.fill();
            context.lineWidth = 2.4;
            context.strokeStyle = "#f0c96a";
            context.stroke();
            context.beginPath();

            for (let k = 0; k < 10; k++) {
                const [r, angle] = [k % 2 ? 2.4 : 6, -Math.PI / 2 + (k * Math.PI) / 5];

                context.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
            }

            context.closePath();
            context.fillStyle = "#f0c96a";
            context.fill();
            spots.push({ x, y, r: 9 + TIP.reach, about: mark.label ? t`Your request: ${mark.label}` : t`Where a request of yours takes you` });
        }

        // The way to the pin, and the pin: blue, glowing, fog or no
        if (this.pin) {
            this.#drawPin(at);
        }

        // The player's markers, fog or no: their words under them, near in (or whose they were)
        const markers = this.markersOf?.() ?? [];

        for (const marker of markers) {
            const [x, y] = at(marker.x, marker.z);

            if (x < -60 || y < -20 || x > width + 60 || y > height + MARKER_SIZE * 2) {
                continue;
            }

            drawMarker(context, x, y, marker.icon, { size: MARKER_SIZE });
            spots.push({ x, y: y - MARKER_SIZE * 0.95, r: MARKER_REACH, about: [marker.words ? t`${MARKER_NAMES[marker.icon] ?? t`Marker`}: ${marker.words}##a name, what's said of it` : t`Your marker: ${MARKER_NAMES[marker.icon] ?? t`a marker`}`, marker.from ? t`from ${marker.from}` : ""].filter(Boolean).join(" · ") });

            const words = view.scale <= MARKER_WORDS_FROM ? (marker.words || (marker.from ? t`${marker.from}'s##a marker, whose it is` : "")) : "";

            if (words) {
                context.font = `600 12px Georgia, "Times New Roman", serif`;
                context.textAlign = "center";
                context.textBaseline = "top";
                context.lineJoin = "round";
                context.lineWidth = 3;
                context.strokeStyle = "rgba(20, 14, 8, 0.85)";
                context.strokeText(words, x, y + 3);
                context.fillStyle = MARKER_COLOURS[marker.icon] ?? FINDER_COLOUR;
                context.fillText(words, x, y + 3);
            }
        }

        // The party's pings, fog or no, each with who made it: kept moving while there are any
        const pings = this.pingsOf?.() ?? [];

        for (const ping of pings) {
            const [x, y] = at(ping.x, ping.z);

            if (x < -40 || y < -40 || x > width + 40 || y > height + 40) {
                continue;
            }

            drawPing(context, x, y, { size: 26, age: ping.age });
            context.font = `600 12px Georgia, "Times New Roman", serif`;
            context.textAlign = "center";
            context.textBaseline = "top";
            context.lineJoin = "round";
            context.lineWidth = 3;
            context.strokeStyle = "rgba(20, 14, 8, 0.85)";
            context.strokeText(ping.name, x, y + 10);
            context.fillStyle = FINDER_COLOUR;
            context.fillText(ping.name, x, y + 10);
        }

        if (pings.length) {
            this.redraw();
        }

        // The other players in their party, wherever they are, fog or no: each a pin in their own
        // colour with their name under it, and one inside somewhere, at its door, where they are;
        // drawn again as they go (PARTY_REDRAW)
        const party = this.partyOf?.() ?? [];

        context.font = `600 12px Georgia, "Times New Roman", serif`;
        context.textAlign = "center";
        context.textBaseline = "top";
        context.lineJoin = "round";

        for (const member of party) {
            const [x, y] = at(member.x, member.z);

            if (x < -60 || y < -40 || x > width + 60 || y > height + 40) {
                continue;
            }

            drawPartyPin(context, x, y, member.colour);

            for (const [line, k, colour] of [[member.name, 0, member.colour], ...(member.inside ? [[member.inside, 1, FINDER_COLOUR]] : [])]) {
                context.lineWidth = 3;
                context.strokeStyle = "rgba(20, 14, 8, 0.85)";
                context.strokeText(line, x, y + 3 + k * 14);
                context.fillStyle = colour;
                context.fillText(line, x, y + 3 + k * 14);
            }
        }

        if (party.length && !this.partyTimer) {
            this.partyTimer = setTimeout(() => {
                this.partyTimer = 0;
                this.redraw();
            }, PARTY_REDRAW);
        }

        // Where the player is, the way they face
        if (this.player) {
            const [x, y] = at(this.player.x, this.player.z);

            context.save();
            context.translate(x, y);
            context.rotate(-this.player.facing);
            context.beginPath();
            context.moveTo(0, 9);
            context.lineTo(6.5, -6);
            context.lineTo(0, -3);
            context.lineTo(-6.5, -6);
            context.closePath();
            context.fillStyle = "#fff1c4";
            context.fill();
            context.strokeStyle = "rgba(30, 20, 8, 0.95)";
            context.lineWidth = 1.6;
            context.stroke();
            context.restore();
        }

        // (The newest drawn over the rest: found first)
        this.spots = spots.reverse();
        this.#placeTip();
        this.drawn = { chunks, fogged: CHUNKS * CHUNKS - this.explored.chunksVisited, names, icons, finders, tracked, pings: pings.length, party: party.map(({ id }) => id), markers: markers.length, marks: (this.marks ?? []).length, heard: (this.heard ?? []).length, pin: Boolean(this.pin), way: this.pin && this.way ? this.way.length : 0, distance: this.pin ? this.pinDistance : null, scale: view.scale, branches: (this.travel ?? []).length, plans: (this.build?.plans ?? []).length, forts: (this.build?.forts ?? []).length, war, rift: this.rift ? (this.rift.known ? "known" : "unknown") : null };
    }

    // The war table's map: a shade over all but what its people see now (draw's)
    #drawShroud(at, width, height, ratio) {
        const { canvas, context } = this;

        if (!this.shroud || this.shroud.width !== canvas.width || this.shroud.height !== canvas.height) {
            this.shroud = offscreen(canvas.width, canvas.height);
        }

        const shade = this.shroud.getContext("2d");

        shade.setTransform(ratio, 0, 0, ratio, 0, 0);
        shade.globalCompositeOperation = "copy";
        shade.fillStyle = SHROUD;
        shade.fillRect(0, 0, width, height);
        shade.globalCompositeOperation = "destination-out";
        shade.fillStyle = "#000";

        for (const { x, z, reach } of this.war.sight) {
            const [sx, sy] = at(x, z);
            const r = reach / this.view.scale;

            if (sx + r > 0 && sy + r > 0 && sx - r < width && sy - r < height) {
                shade.beginPath();
                shade.arc(sx, sy, r, 0, Math.PI * 2);
                shade.fill();
            }
        }

        shade.globalCompositeOperation = "source-over";
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.drawImage(this.shroud, 0, 0);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);

        // (Round each camp, as far as its scout sees: a faint ring)
        context.save();
        context.setLineDash([4, 6]);
        context.lineWidth = 1.5;
        context.strokeStyle = "rgba(246, 234, 208, 0.45)";

        for (const { kind, x, z, reach } of this.war.sight) {
            if (kind === "scout") {
                const [sx, sy] = at(x, z);

                context.beginPath();
                context.arc(sx, sy, reach / this.view.scale, 0, Math.PI * 2);
                context.stroke();
            }
        }

        context.restore();
    }

    // The war table's map's towns, forces, camps, depots and fortifications (draw's); how many of
    // each were in view, and of everyone else's how many were seen ({ towns, forces, camps,
    // depots, forts, seen }). The towns' names go in `names`
    #drawWar(at, width, height, names) {
        const { context, view } = this;
        const inView = (x, y) => x > -60 && y > -40 && x < width + 60 && y < height + 40;
        const label = (text, x, y, colour, size = 12, align = "center") => {
            context.font = `600 ${size}px Georgia, "Times New Roman", serif`;
            context.textAlign = align;
            context.textBaseline = "middle";
            context.lineJoin = "round";
            context.lineWidth = 4;
            context.strokeStyle = "rgba(20, 14, 8, 0.9)";
            context.strokeText(text, x, y);
            context.fillStyle = colour;
            context.fillText(text, x, y);
        };
        const drawn = { towns: 0, forces: 0, camps: 0, depots: 0, forts: 0, seen: 0 };
        const count = (kind, each) => {
            drawn[kind]++;
            drawn.seen += each.ours ? 0 : 1;
        };

        // (Where their own armies, reserves and reinforcements are going: dashed, in their colour)
        context.save();
        context.setLineDash([6, 5]);
        context.lineWidth = 2;

        for (const force of this.war.forces) {
            if (force.way?.length > 1) {
                context.strokeStyle = force.colour;
                context.beginPath();
                force.way.forEach(([x, z], k) => (k ? context.lineTo(...at(x, z)) : context.moveTo(...at(x, z))));
                context.stroke();
            }
        }

        context.restore();

        // (The towns: a dot in their holder's colour, a seat's ringed; how many hold it under it,
        // where that's seen; their names over them, near enough)
        for (const town of this.war.towns) {
            const [x, y] = at(town.x, town.z);

            if (!inView(x, y)) {
                continue;
            }

            context.beginPath();
            context.arc(x, y, TOWN_DOT, 0, Math.PI * 2);
            context.fillStyle = town.colour;
            context.fill();
            context.lineWidth = 2;
            context.strokeStyle = "#140e08";
            context.stroke();

            if (town.seat) {
                context.beginPath();
                context.arc(x, y, SEAT_RING, 0, Math.PI * 2);
                context.strokeStyle = town.colour;
                context.stroke();
            }

            if (view.scale <= NAMES_FROM) {
                label(town.name, x, y - SEAT_RING - 9, "#f6ead0", view.scale <= 4 ? 15 : 13);
                names.push(town.name);
            }

            if (town.garrison !== null) {
                label(String(town.garrison), x, y + SEAT_RING + 8, town.colour);
            }

            count("towns", town);
        }

        for (const fort of this.war.forts) {
            const [x, y] = at(fort.x, fort.z);

            if (inView(x, y)) {
                drawBuildingIcon(context, FORT_ICONS[fort.kind], x, y, FORT_SIZE, fort.colour);
                count("forts", fort);
            }
        }

        for (const [kind, list] of [["camp", this.war.camps], ["depot", this.war.depots]]) {
            for (const each of list) {
                const [x, y] = at(each.x, each.z);

                if (inView(x, y)) {
                    drawWarMark(context, kind, x, y, MARK_SIZE, each.colour, { going: !each.up });
                    count(`${kind}s`, each);
                }
            }
        }

        // (The forces, how strong beside them; their own army and reserve ringed, to be found)
        for (const force of this.war.forces) {
            const [x, y] = at(force.x, force.z);

            if (!inView(x, y)) {
                continue;
            }

            if (force.own && (force.kind === "army" || force.kind === "reserve")) {
                context.beginPath();
                context.arc(x, y, MARK_SIZE * 0.8, 0, Math.PI * 2);
                context.lineWidth = 2;
                context.strokeStyle = "rgba(255, 246, 220, 0.9)";
                context.stroke();
            }

            // (The army to be ordered: ringed in gold)
            if (force.command && force.command === this.selected) {
                context.beginPath();
                context.arc(x, y, MARK_SIZE * 0.95, 0, Math.PI * 2);
                context.lineWidth = 3;
                context.strokeStyle = "#f0c96a";
                context.stroke();
            }

            drawWarMark(context, force.kind, x, y, MARK_SIZE, force.colour);

            if (force.kind !== "envoy") {
                label(String(force.size), x + MARK_SIZE * 0.62, y + MARK_SIZE * 0.3, force.colour, 12, "left");
            }

            count("forces", force);
        }

        return drawn;
    }

    // The building screen's fortifications and plans (draw's)
    #drawBuild(at, width, height, icons) {
        const context = this.context;
        const label = (text, x, y, colour, size = 13) => {
            context.font = `600 ${size}px Georgia, "Times New Roman", serif`;
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.lineJoin = "round";
            context.lineWidth = 4;
            context.strokeStyle = "rgba(20, 14, 8, 0.85)";
            context.strokeText(text, x, y);
            context.fillStyle = colour;
            context.fillText(text, x, y);
        };
        const inView = (x, y) => x > -120 && y > -60 && x < width + 120 && y < height + 60;

        for (const fort of this.build.forts) {
            const [x, y] = at(fort.x, fort.z);

            if (!inView(x, y)) {
                continue;
            }

            drawBuildingIcon(context, FORT_ICONS[fort.kind], x, y, FORT_SIZE, "#e2c25a");

            // (Its strength: a bar under it)
            const [w, h, share] = [FORT_SIZE, 4, Math.max(0, Math.min(1, fort.hp / fort.maxHp))];

            context.fillStyle = "rgba(20, 14, 8, 0.85)";
            context.fillRect(x - w / 2 - 1, y + FORT_SIZE * 0.62 - 1, w + 2, h + 2);
            context.fillStyle = share > 0.5 ? "#7fcf6a" : share > 0.25 ? "#e8c35a" : "#e0634a";
            context.fillRect(x - w / 2, y + FORT_SIZE * 0.62, w * share, h);
            icons.push(FORT_ICONS[fort.kind]);
        }

        for (const plan of this.build.plans) {
            const [x, y] = at(plan.x, plan.z);

            if (!inView(x, y)) {
                continue;
            }

            context.save();
            context.beginPath();
            context.arc(x, y, PLAN_SIZE * 0.7, 0, Math.PI * 2);
            context.setLineDash(plan.counselled ? [] : [5, 4]);
            context.lineWidth = plan.counselled ? 3 : 2;
            context.strokeStyle = plan.counselled ? "#f0c96a" : "rgba(246, 234, 208, 0.85)";
            context.stroke();
            context.restore();
            context.globalAlpha = plan.affordable ? 1 : 0.7;
            drawBuildingIcon(context, FORT_ICONS[plan.kind], x, y, PLAN_SIZE);
            context.globalAlpha = 1;

            // (Its place in the council's order, on a gold badge by it)
            const [bx, by] = [x + PLAN_SIZE * 0.5, y - PLAN_SIZE * 0.5];

            context.beginPath();
            context.arc(bx, by, 8, 0, Math.PI * 2);
            context.fillStyle = "#f0c96a";
            context.fill();
            context.lineWidth = 1.5;
            context.strokeStyle = "#2a1608";
            context.stroke();
            context.font = `700 11px Georgia, "Times New Roman", serif`;
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.fillStyle = "#2a1608";
            context.fillText(String(plan.place), bx, by + 0.5);

            label(plan.kind === "garrison" ? t`Forward garrison` : t`Guard tower`, x, y - PLAN_SIZE * 0.95, "#f6ead0");
            label(plan.counselled ? t`Counselled` : plan.affordable ? t`The stores hold it` : t`Saving for it`, x, y + PLAN_SIZE * 0.95, plan.counselled ? "#f0c96a" : plan.affordable ? "#a8e08c" : "#e8b07a", 12);
            icons.push(FORT_ICONS[plan.kind]);
        }
    }

    /**
     * Closed: let go of what's quickly painted again, rather than keep it the whole game (25 to 30
     * MB of pictures): its fog's layer, all but the latest chunks painted in detail, and its own
     * pixels (the canvas's made the screen's size again when it's next drawn).
     */
    rest() {
        cancelAnimationFrame(this.frame);
        clearTimeout(this.fallback);
        clearTimeout(this.holding);
        this.#say(null);
        this.frame = 0;
        this.layer = null;
        this.shroud = null;

        for (const key of [...this.details.keys()].slice(0, Math.max(0, this.details.size - DETAIL_RESTING))) {
            this.details.delete(key);
        }

        this.canvas.width = this.canvas.height = 1;
    }

    /** Stop listening, and let go of what it painted. */
    dispose() {
        for (const [type, listener] of this.listeners) {
            this.canvas.removeEventListener(type, listener);
        }

        clearTimeout(this.holding);
        cancelAnimationFrame(this.frame);
        clearTimeout(this.fallback);
        this.frame = 0;
        this.details.clear();
    }

    // The canvas's size on the page (pixels)
    #size() {
        return [this.canvas.clientWidth, this.canvas.clientHeight];
    }

    // The fog's clouds through where it lies (the world's corner at ox, oy and `across` pixels
    // wide on the screen), onto the map
    #drawFog(ox, oy, across, ratio) {
        const { canvas, context } = this;

        if (!this.layer || this.layer.width !== canvas.width || this.layer.height !== canvas.height) {
            this.layer = offscreen(canvas.width, canvas.height);
        }

        const fog = this.layer.getContext("2d");

        this.clouds ??= fog.createPattern(paintClouds(), "repeat");
        fog.setTransform(1, 0, 0, 1, 0, 0);
        fog.globalCompositeOperation = "copy";
        fog.imageSmoothingEnabled = false;
        fog.drawImage(this.fog, ox * ratio, oy * ratio, across * ratio, across * ratio);
        fog.globalCompositeOperation = "source-in";
        this.clouds.setTransform(new DOMMatrix([1, 0, 0, 1, ox * ratio, oy * ratio]));
        fog.fillStyle = this.clouds;
        fog.fillRect(0, 0, this.layer.width, this.layer.height);

        // (The war table's map: lifted where its people see now, as well as where they've been)
        if (this.war) {
            const pixels = (across / WORLD_SIZE) * ratio;

            fog.globalCompositeOperation = "destination-out";
            fog.fillStyle = "#000";

            for (const { x, z, reach } of this.war.sight) {
                fog.beginPath();
                fog.arc(ox * ratio + x * pixels, oy * ratio + z * pixels, reach * pixels, 0, Math.PI * 2);
                fog.fill();
            }
        }

        fog.globalCompositeOperation = "source-over";

        context.setTransform(1, 0, 0, 1, 0, 0);
        context.drawImage(this.layer, 0, 0);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    // The way to the pin (a glowing blue line, from where the player is), and the pin over its
    // point: a blue head on a pin, glowing, and how far it is beside it (along the way, or as the
    // crow flies when there's none)
    #drawPin(at) {
        const { context } = this;

        context.save();
        context.lineCap = context.lineJoin = "round";
        context.shadowColor = PIN.glow;

        if (this.way?.length > 1) {
            context.shadowBlur = 8;
            context.strokeStyle = PIN.way;
            context.lineWidth = 3;
            context.setLineDash([]);
            context.beginPath();
            this.way.forEach(([x, z], k) => context[k ? "lineTo" : "moveTo"](...at(x, z)));
            context.stroke();
        }

        const [x, y] = at(this.pin.x, this.pin.z);

        context.shadowBlur = 14;
        context.strokeStyle = "rgba(20, 30, 50, 0.9)";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x, y - 12);
        context.stroke();
        context.beginPath();
        context.arc(x, y - 16, 7, 0, Math.PI * 2);
        context.fillStyle = PIN.colour;
        context.fill();
        context.shadowBlur = 0;
        context.lineWidth = 1.6;
        context.stroke();
        context.beginPath();
        context.arc(x - 2, y - 18, 2.2, 0, Math.PI * 2);
        context.fillStyle = "rgba(255, 255, 255, 0.8)";
        context.fill();

        const far = this.way?.length > 1 ? lengthAlong(this.way) : this.player ? Math.hypot(this.pin.x - this.player.x, this.pin.z - this.player.z) : null;

        this.pinDistance = far === null ? null : distanceLabel(far);

        if (this.pinDistance) {
            // (On the pin's right, or its left if that's off the edge)
            const [width] = this.#size();

            context.font = `600 13px Georgia, "Times New Roman", serif`;
            context.textBaseline = "middle";

            const wide = context.measureText(this.pinDistance).width;
            const left = x + 12 + wide > width - 6;

            context.textAlign = left ? "right" : "left";
            context.lineWidth = 3.5;
            context.strokeStyle = "rgba(10, 20, 40, 0.9)";
            context.strokeText(this.pinDistance, left ? x - 12 : x + 12, y - 16);
            context.fillStyle = "#e6f3ff";
            context.fillText(this.pinDistance, left ? x - 12 : x + 12, y - 16);
        }

        context.restore();
    }

    // The fords (core/terrain/waters.js fords) in the chunks the player's been in: a row of three
    // pale stones straight across the river at each, a few pixels apart whatever the scale
    #fords(at, width, height) {
        const { context } = this;

        context.fillStyle = FORD_MARK.colour;
        context.strokeStyle = FORD_MARK.edge;
        context.lineWidth = 1;

        for (const { at: [fx, fz], banks: [[ax, az], [bx, bz]] } of this.world.maps?.town?.waters?.fords() ?? []) {
            if (!this.explored.isVisited(Math.floor(fx / CHUNK), Math.floor(fz / CHUNK))) {
                continue;
            }

            const [x, y] = at(fx, fz);

            if (x < -10 || y < -10 || x > width + 10 || y > height + 10) {
                continue;
            }

            const long = Math.hypot(bx - ax, bz - az) || 1;
            const [ux, uy] = [(bx - ax) / long, (bz - az) / long];

            for (const k of [-1, 0, 1]) {
                context.beginPath();
                context.arc(x + ux * k * 4, y + uy * k * 4, 1.8, 0, Math.PI * 2);
                context.fill();
                context.stroke();
            }
        }
    }

    // The roads between the settlements, as the plan has them (from cell middle to cell middle)
    #roads(at) {
        const { context, view } = this;

        context.lineCap = context.lineJoin = "round";
        context.strokeStyle = ROAD.colour;
        context.lineWidth = Math.max(1, ROAD.width / view.scale);
        context.beginPath();

        for (const road of this.world.plan.roads) {
            road.cells.forEach(([x, y], k) => {
                const [sx, sy] = at((x + 0.5) * CELL, (y + 0.5) * CELL);

                context[k ? "lineTo" : "moveTo"](sx, sy);
            });
        }

        context.stroke();
    }

    // A chunk's picture, every square as the minimap paints it: painted if it hasn't been (if
    // `paint`: { fresh, image }), or undefined for one to paint later
    #detail(cx, cy, paint) {
        const key = cy * CHUNKS + cx;
        const kept = this.details.get(key);

        if (kept) {
            this.details.delete(key);
            this.details.set(key, kept);

            return kept;
        }

        if (!paint) {
            return undefined;
        }

        const patch = paintPatch(this.world, cx * CHUNK, cy * CHUNK, CHUNK, this.town);
        const image = offscreen(CHUNK * DETAIL, CHUNK * DETAIL);
        const context = image.getContext("2d");

        this.town = patch.town;
        context.imageSmoothingQuality = "high";
        context.drawImage(patch, 0, 0, CHUNK * DETAIL, CHUNK * DETAIL);

        if (this.details.size >= DETAIL_KEEP) {
            this.details.delete(this.details.keys().next().value);
        }

        this.details.set(key, image);

        return { fresh: true, image };
    }

    // Keep the view on the world: no nearer than NEAREST, no further than the whole of it, and
    // the world in the middle whichever way it's smaller than the screen
    #clamp() {
        const [width, height] = this.#size();
        const view = this.view;
        const furthest = (WORLD_SIZE * 1.1) / Math.max(1, Math.min(width, height));

        view.scale = Math.min(furthest, Math.max(NEAREST, view.scale));

        for (const [axis, pixels] of [["x", width], ["z", height]]) {
            const half = (pixels / 2) * view.scale;

            view[axis] = half * 2 >= WORLD_SIZE ? WORLD_SIZE / 2 : Math.min(WORLD_SIZE - half, Math.max(half, view[axis]));
        }
    }

    // Zoom by `factor` keeping the world's point under (sx, sy) (pixels) where it is
    #zoomAt(factor, sx, sy) {
        const [width, height] = this.#size();
        const view = this.view;
        const [wx, wz] = [view.x + (sx - width / 2) * view.scale, view.z + (sy - height / 2) * view.scale];

        view.scale *= factor;
        this.#clamp();
        view.x = wx - (sx - width / 2) * view.scale;
        view.z = wz - (sy - height / 2) * view.scale;
        this.#clamp();
        this.redraw();
    }

    // --- Dragging, pinching and scrolling ---

    // --- What an icon is (TIP) ---

    /** The icon at a point on the canvas (pixels from its top left corner), drawn last: { x, y, r, about }, or null. */
    spotAt(sx, sy) {
        return this.spots.find(({ x, y, r }) => Math.hypot(sx - x, sy - y) <= r) ?? null;
    }

    // Say what an icon is, over it (`spot`, or null: nothing said); a tapped one (`tapped`) for a
    // few seconds, or till the map's touched again
    #say(spot, { tapped = false } = {}) {
        clearTimeout(this.tipTimer);
        this.tipped = spot?.about ? { about: spot.about, x: spot.x, y: spot.y, r: spot.r } : null;
        this.tip.textContent = this.tipped?.about ?? "";
        this.tip.hidden = !this.tipped;
        this.#placeTip();

        if (tapped && this.tipped) {
            this.tipTimer = setTimeout(() => this.#say(null), TIP.tapped);
        }
    }

    // The words said of an icon over it, kept to the map (drawn again, as it was: its spot as it now is)
    #placeTip() {
        if (!this.tipped) {
            return;
        }

        const spot = this.spots.find(({ about, x, y }) => about === this.tipped.about && Math.hypot(x - this.tipped.x, y - this.tipped.y) < 1) ?? this.tipped;
        const box = this.canvas.getBoundingClientRect();
        const holder = this.tip.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };

        this.tip.style.left = `${box.left - holder.left + spot.x}px`;
        this.tip.style.top = `${box.top - holder.top + spot.y - spot.r}px`;
    }

    // The mouse moving over the map, no button down: what's under it said
    #hover(event) {
        if (event.pointerType !== "mouse" || this.onPick) {
            return;
        }

        const rect = this.canvas.getBoundingClientRect();
        const spot = this.spotAt(event.clientX - rect.left, event.clientY - rect.top);

        if (spot?.about !== this.tipped?.about || spot?.x !== this.tipped?.x || spot?.y !== this.tipped?.y) {
            this.#say(spot);
        }
    }

    #down(event) {
        this.canvas.setPointerCapture?.(event.pointerId);

        // (Touched again: what was said of an icon let go of, unless it's the mouse's, over it still)
        if (event.pointerType !== "mouse") {
            this.#say(null);
        }

        this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        this.pressed = this.pointers.size === 1 ? { x: event.clientX, y: event.clientY, moved: 0, held: false } : null;

        // (Held still long enough: a pin dropped, or taken away; not while picking somewhere)
        clearTimeout(this.holding);

        if (this.pressed && this.onHold && !this.onPick) {
            const pressed = this.pressed;

            this.holding = setTimeout(() => {
                if (this.pressed !== pressed || pressed.moved >= TAP_MOVE) {
                    return;
                }

                const rect = this.canvas.getBoundingClientRect();
                const [sx, sy] = [pressed.x - rect.left, pressed.y - rect.top];

                pressed.held = true;
                this.lastTap = null;
                this.onHold(this.pointAt(sx, sy), this.onPin(sx, sy));
            }, HOLD_MS);
        }

        if (this.pointers.size === 2) {
            const [a, b] = [...this.pointers.values()];

            this.pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), middle: [(a.x + b.x) / 2, (a.y + b.y) / 2] };
        }
    }

    #move(event) {
        const pointer = this.pointers.get(event.pointerId);

        if (!pointer) {
            this.#hover(event);

            return;
        }

        const [dx, dy] = [event.clientX - pointer.x, event.clientY - pointer.y];

        pointer.x = event.clientX;
        pointer.y = event.clientY;

        if (this.pressed) {
            this.pressed.moved += Math.abs(dx) + Math.abs(dy);
        }

        // (Two fingers: the map follows the middle between them as they move, and zooms about it as
        // they spread, in, or come together, out, so what's under them stays under them)
        if (this.pointers.size === 2 && this.pinch) {
            const [a, b] = [...this.pointers.values()];
            const distance = Math.hypot(a.x - b.x, a.y - b.y);
            const middle = [(a.x + b.x) / 2, (a.y + b.y) / 2];
            const rect = this.canvas.getBoundingClientRect();

            this.view.x -= (middle[0] - this.pinch.middle[0]) * this.view.scale;
            this.view.z -= (middle[1] - this.pinch.middle[1]) * this.view.scale;

            if (distance > 0 && this.pinch.distance > 0) {
                this.#zoomAt(this.pinch.distance / distance, middle[0] - rect.left, middle[1] - rect.top);
            } else {
                this.#clamp();
                this.redraw();
            }

            this.pinch = { distance, middle };

            return;
        }

        if (Math.abs(dx) + Math.abs(dy) > 0) {
            this.view.x -= dx * this.view.scale;
            this.view.z -= dy * this.view.scale;
            this.#clamp();
            this.redraw();
        }
    }

    #up(event) {
        this.pointers.delete(event.pointerId);
        clearTimeout(this.holding);

        const tapped = this.pressed && this.pressed.moved < TAP_MOVE && !this.pressed.held && event.type === "pointerup";
        const rect = this.canvas.getBoundingClientRect();
        const [sx, sy] = [event.clientX - rect.left, event.clientY - rect.top];
        const spot = tapped && !this.onPick && event.pointerType !== "mouse" ? this.spotAt(sx, sy) : null;

        // (Picking somewhere: a tap, not a drag)
        if (this.onPick && tapped) {
            this.onPick(this.pointAt(sx, sy));
        } else if (tapped && this.onTap?.(this.pointAt(sx, sy))) {
            // (Something chosen with it: not the first of two)
            this.lastTap = null;
        } else if (this.onDoubleTap && tapped) {
            // (On an icon: what it is said, the first tap of two still)
            if (spot) {
                this.#say(spot, { tapped: true });
            }

            // (Twice, quickly, in the same place: run there)
            const last = this.lastTap;
            const now = event.timeStamp;

            if (last && now - last.time <= DOUBLE_MS && Math.hypot(sx - last.x, sy - last.y) <= DOUBLE_REACH) {
                this.lastTap = null;
                this.onDoubleTap(this.pointAt(sx, sy));
            } else {
                this.lastTap = { time: now, x: sx, y: sy };
            }
        }

        this.pressed = null;

        if (this.pointers.size < 2) {
            this.pinch = null;
        }
    }

    #wheel(event) {
        event.preventDefault();

        const rect = this.canvas.getBoundingClientRect();

        this.#zoomAt(Math.exp(event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top);
    }
}
