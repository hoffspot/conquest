// The game's 3D view: the renderer, the scene with its sky, sun and shadows, and a camera that
// looks at the player from above and behind (the game turns and tilts it: app/camera.js). In the
// town it comes in closer than a building that would stand between it and the player, or failing
// that rises over it; indoors the walls on its side are cut away (world/interiors3d.js).
//
// Phones get less: fewer pixels, a smaller shadow map, thinner hair and smaller skin textures
// (QUALITY: hair is how much of a character's full head of hair to grow, seen from the game's
// camera). Debug mode can change the quality while playing, to see what each costs.
//
// Outdoors the world's drawn twice over: first what's far (the sky, and the far land out to the
// horizon: far/far.js), with a camera of its own that sees from FAR.from metres to the far land's
// edge; then, its depths forgotten, everything near, with the camera that sees to FAR.nearFar
// metres. What's near fades out before that (fog.js), but the ground, which goes on into the far
// land; and the haze thickens the further off, to all but gone at the far land's edge. Indoors
// it's drawn once, by the near camera seeing only to just past where the fog's thickest
// (INDOORS.clip): but on a floor high in a tower, open air round it (its `outlook`, Bellhaven's
// keep's), what's far drawn first as outdoors, from where the floor stands over the land, the
// floor over it.

import * as THREE from "three";
import { daylight } from "../core/daytime.js";
import { Steps } from "../core/steps.js";
import { w } from "../core/words.js";
import { SKY_GLOW, skyAt } from "./daytime.js";
import { WINDOW_LIGHT } from "./art/engine/atlas.js";
import { SIGN_SCREEN } from "./art/kits/signs.js";
import { bakeEnvironments, SkyLight } from "./environment.js";
import { FAR, FAR_LEVELS, farReach } from "./far/levels.js";
import { farHaze, GRADE, MIST } from "./fog.js";
import { GpuMemory } from "./gpumemory.js";
import { GpuTimer } from "./gputimer.js";
import { FAR_FIELDS } from "./ground.js";
import { hollowed } from "./landmarkdress.js";
import { FIRE_LIGHT, FIRE_LIGHTS, LIGHTS, lightNow } from "./lights.js";
import { fillNear, fillOf, nearestOf, pickLamps, ROOM_LIGHT, ROOM_LIGHTS, strengthOf } from "./roomlight.js";
import { sendSome } from "./sending.js";
import { setShadowView, watchShadows } from "./shadowpasses.js";
import { fadeShadowEdges, shadowMapOf, SHADOWS_ONLY, snapToTexels, stepShadows } from "./shadows.js";
import { Sky, SKY_COLOURS } from "./sky.js";
import { SUN_FROM } from "./sun.js";
import { CUTAWAY } from "./town3d.js";
import { WATER_DETAIL } from "./water.js";

/**
 * How much each quality level draws (`undergrowth`: how thick the grass and flowers grow; `grass`:
 * how far the tall grass reaches, its inner band (thicker, round the player), its near band, its
 * far and its distant (sparser, out to where the grass ends), metres, or null for none: grass.js;
 * `motes`: how many motes drift in the air round the player, motes.js; `smoke`: how many of each
 * chimney's puffs of smoke are drawn, smoke.js; `ground`: how far apart the ground's corners are drawn, metres, in the chunk the player's in,
 * the ring round it, and further off: chunks3d.js SPACING; `water`: 1 for the water's finer
 * ripples, water.js WATER_DETAIL; `fields`: 1 for the fields seen from afar, ground.js FAR_FIELDS;
 * `far`: how many levels the far land has, far/levels.js, so how
 * far off it reaches: 1, 2 or 4 km; `cliffs`: 1 for the cliffs of rock standing out of the ground
 * too steep to climb, kits/cliffs.js; `rocks`: how the rocks are drawn, kits/wilds.js
 * ROCK_TIERS ("low": with the rest, coarsely; "medium": with the cliffs' material, finely in the
 * chunk the player's in and round it; "high": finely everywhere, their lichen painted pixel by
 * pixel); `signs`: how finely the buildings' signs and boards and the roads' fingerboards are
 * painted (of their full size, each way: kits/signs.js signDetail; a capital's boards and signs
 * at full size were 78 MB on the graphics card), those within 40 m of the player, the rest as
 * little as a quarter (chunks3d.js SIGNS_KEPT); `crowd`: how many of those in view, the biggest on the
 * screen, can be drawn in full at once, the rest with fewer triangles: app/game.js,
 * characters/lod.js; `soldiers`: with a battle's soldiers about the player, its `full` nearest
 * are drawn in full and the rest in their crowds, each kind's figure with pictures `picture`
 * pixels square: app/game.js MARSHAL, world/crowd.js; `heroes`: how many of the other players'
 * heroes are drawn in full with Other players in full left to the game (Automatic: app/game.js
 * #heroesMost; the plan's 5-4), beside whoever's someone to the player; `heroKinds`: how many
 * kinds of hero's figures are alive at once at the most, made or being made (the plan's 5-8:
 * app/game.js #heroKindsKept); `contacts`: how many have the ground darkened under them, the
 * nearest the player (world/contacts.js; the plan's 5-9); `crowdEffects`: how many spells'
 * effects are shown at once of the players in crowds who are no one to the player (app/
 * sidecosts.js; 5-9); `bodies`: how many bodies can be held in full
 * at once (a body's about ten megabytes on Low and Medium, page and graphics card, more on High,
 * its skins four times the pixels; an iPhone's tab let go at 54 of them on Low, steady at 40), the
 * soldiers about past it drawn in their crowds, never fewer in full than `soldiers.full`:
 * app/game.js #marshal); `models`: how many of the wild's people-shaped creatures drawn from a
 * bought model, once it's read, can be held in full beside them (a copy of its kind's model, whose
 * shapes and pictures every copy shares, its skeleton and colours its own: app/game.js
 * #rationing), and how often (`frameRate`: at most, a second, app/pacing.js: 60 at every
 * level, the game's target, however fast the screen; 0 would be as often as it refreshes). Game options' Visual quality chooses among them, lowest first; Adaptive
 * (app/governor.js) draws a level or two lower, or fewer pixels, while a device can't keep up.
 */
export const QUALITY = Object.freeze({
    low: { label: w`Low`, pixelRatio: 1, shadows: 1024, lampShadows: { lamps: 0, size: 0, every: 0 }, antialias: false, hair: 0.2, skin: 512, undergrowth: 0.5, grass: null, motes: 0, smoke: 0.5, ground: [1, 2, 4], water: 0, fields: 0, far: FAR_LEVELS.low, farTrees: 0, cliffs: 0, rocks: "low", signs: 0.5, crowd: 2, soldiers: { full: 4, picture: 256 }, heroes: 4, heroKinds: 8, contacts: 48, crowdEffects: 6, bodies: 32, models: 40, frameRate: 60 },
    medium: { label: w`Medium`, pixelRatio: 1.5, shadows: 2048, lampShadows: { lamps: 1, size: 256, every: 4 }, antialias: true, hair: 0.3, skin: 512, undergrowth: 0.75, grass: { inner: 6, near: 12, far: 28, distant: 44 }, motes: 150, smoke: 0.75, ground: [1, 2, 4], water: 1, fields: 1, far: FAR_LEVELS.medium, farTrees: 700, cliffs: 1, rocks: "medium", signs: 1, crowd: 4, soldiers: { full: 6, picture: 256 }, heroes: 6, heroKinds: 8, contacts: 96, crowdEffects: 8, bodies: 32, models: 40, frameRate: 60 },
    high: { label: w`High`, pixelRatio: 2, shadows: 2048, lampShadows: { lamps: 1, size: 256, every: 2 }, antialias: true, hair: 0.45, skin: 1024, undergrowth: 1, grass: { inner: 9, near: 18, far: 40, distant: 62 }, motes: 300, smoke: 1, ground: [1, 1, 2], water: 1, fields: 1, far: FAR_LEVELS.high, farTrees: 1200, cliffs: 1, rocks: "high", signs: 1, crowd: 6, soldiers: { full: 10, picture: 512 }, heroes: 12, heroKinds: 10, contacts: 128, crowdEffects: 12, bodies: 24, models: 40, frameRate: 60 },
});

/**
 * How many pixels a metre's drawn across at most, a metre from the camera, anywhere on a screen
 * `pixels` tall that sees `fov` degrees from top to bottom and is `aspect` times as wide: at its
 * corners, where what faces the camera is drawn biggest for how far off it is (a metre `d` metres
 * away is this many pixels over `d`, or fewer).
 */
export function pixelsAcross(pixels, fov, aspect) {
    const tan = Math.tan((fov * Math.PI) / 360);

    return (pixels / (2 * tan)) * (1 + tan * tan * (1 + aspect * aspect));
}

/**
 * A scene's lights, kept from one asking to the next: `kept` (what this gave before, if anything)
 * again while the scene has as many things of its own in it as it had then; else found by walking
 * all of it, what's hidden too, and kept anew ({ lights, children }). (None is added or taken
 * away in play: three.js makes every lit shader again when one is. A likeness walked a town's
 * two thousand nodes for them twice, and the picture behind the pack once more.)
 */
export function sceneLights(scene, kept = null) {
    if (kept?.children === scene.children.length) {
        return kept;
    }

    const lights = [];

    scene.traverse((node) => node.isLight && lights.push(node));

    return { lights, children: scene.children.length };
}

// This device, as its browser tells of it: whether it's pointed at with a finger, its memory (GB:
// Chromium's alone tells) and cores, and what the browser says it is
const thisDevice = () => ({ touch: matchMedia("(pointer: coarse)").matches, memory: navigator.deviceMemory, cores: navigator.hardwareConcurrency, agent: navigator.userAgent });

/**
 * A quality level for a device (this one, unless another's told: `touch`, `memory`, `cores`,
 * `agent` as thisDevice has them): high for a computer; for a phone or a tablet, medium, or low
 * if it's an iPhone or has 4 GB of memory or 4 cores or fewer.
 *
 * An iPhone is Low because of its memory, and for nothing it says of itself: Safari tells a page
 * neither how much the device has nor how much the page holds, and closes the page at about 550
 * MB of what the game can count (docs/GAME.md, *Crash reports*). Low's pixels, shadow map, signs
 * and bodies are what keep the game under that. It came out Low before too, but by accident:
 * Safari tells no memory at all, and says 4 cores for any device with fewer than 8, which every
 * iPhone's chip has, so the cores caught it. The day an iPhone has 8, or Safari says otherwise,
 * it would have gone to Medium by itself: 2.25 times the pixels and four times the shadow map.
 * (An iPad, which says it's a Mac, goes by its cores as any tablet does, as it did.)
 */
export function detectQuality({ touch, memory = 8, cores = 8, agent = "" } = thisDevice()) {
    if (!touch) {
        return "high";
    }

    return /\biP(hone|od)\b/.test(agent) || memory <= 4 || cores <= 4 ? "low" : "medium";
}

// How far down from the horizon a phone held upright's framing is measured against (degrees:
// PORTRAIT, framed: it looks down all the more steeply the nearer it's asked to this, none looking
// level); and how far away the camera is (metres): to start with (and put back by R or a tap on
// the thumb stick: game.js recentre), tilted as camera.js startPitch says for how the screen's
// held: on one held sideways or a computer's, far enough back behind the player that the name
// board over a door (up to 5.3 m up, on a barracks' floor above) is in the picture with them
// standing 5 m from it (`start`); on a phone held upright, close behind them (`upright`, which
// PORTRAIT draws back from); and zooming between (startDistance)
export const PITCH = 35;
export const DISTANCE = Object.freeze({ least: 5, start: 10.5, upright: 5.5, most: 32 });

/** Where the camera starts back from the player (metres: DISTANCE), on a screen held upright or not. */
export const startDistance = (upright) => (upright ? DISTANCE.upright : DISTANCE.start);

// What the camera looks at (metres above the ground where the player stands): out of doors on a
// screen held sideways or a computer's, from the start's distance or further, a little over their
// head (`sideways`), so they stand in the lower middle of the picture with what's above the way
// ahead in it (a name board over a door they've walked up to; the camera looking over their head
// at the ground from 7 m on); nearer them (zoomed in, or drawn in by a wall behind them), coming
// down to their middle (`middle`) with it, so they're kept in the picture; looking out across the
// land, `level` degrees down from the horizon or less (the start's tilt, camera.js PITCH.start),
// over their head, and tilted down onto them, coming down to their middle with it, there from
// `down` degrees down (the higher view the camera once started in); eased to their middle as a
// phone's turned upright (PORTRAIT: as its framing is); and their middle indoors, under the
// ceilings (lookUpFor)
export const LOOK_UP = Object.freeze({ sideways: 2.4, middle: 0.8, level: 12, down: 35 });

/**
 * What the camera looks at from `distance` metres back, looking `pitch` degrees down from the
 * horizon (metres over the ground the player stands on: LOOK_UP), `upright` of the way (0 to 1) to
 * a phone held upright's framing, indoors (`room`) or out.
 */
export function lookUpFor(distance, upright = 0, room = false, pitch = LOOK_UP.level) {
    const back = Math.max(0, Math.min(1, distance / DISTANCE.start));
    const across = Math.max(0, Math.min(1, (LOOK_UP.down - pitch) / (LOOK_UP.down - LOOK_UP.level)));
    const out = room ? 0 : back * across * (1 - upright);

    return LOOK_UP.middle + (LOOK_UP.sideways - LOOK_UP.middle) * out;
}

// How far above the horizon the camera can look (degrees): outdoors, up into the sky; indoors,
// up at the ceiling
const INDOORS_UP = 40;

// How tall the camera's lens is (degrees) on a screen wider than tall. On one taller than wide (a
// phone held upright), which sees a third as much across with the same lens, `PORTRAIT`: out of
// doors, the camera looks down more steeply (up to `pitch` degrees more, the further down it
// looks, none looking level or up) from `distance` times as far back, so more of the ground round
// the player shows, as portrait games do; through a lens `fov` degrees tall (about 35 degrees
// across at 9:16, against 29 with the landscape lens widened only to 50). Eased into and out of
// at `ease` a second as the phone's turned. Indoors, only the lens: the room's ceiling and walls
// keep the camera where ROOM_VIEW has it. (The camera study: *Phones*, recommendation 1.)
export const LANDSCAPE_FOV = 36;
export const PORTRAIT = Object.freeze({ fov: 58, pitch: 15, distance: 1.3, ease: 4 });

/**
 * The pitch (degrees) and distance (metres) the camera is placed by, for the pitch and distance
 * asked for (the follow camera's, the zoom's), `upright` of the way (0 to 1) to a phone held
 * upright's framing (PORTRAIT).
 */
export function framed(pitch, distance, upright, back = 1) {
    return {
        pitch: pitch + PORTRAIT.pitch * upright * Math.max(0, Math.min(1, pitch / PITCH)),
        distance: distance * (1 + (PORTRAIT.distance - 1) * upright) * back,
    };
}

// Fighting something much taller than the player (a wyvern, a dragon), or far from them (an
// archer, a caster), out of doors, the camera draws back to keep both in the picture: by `per` of
// its distance for each metre the foe stands over `over` metres, or by `far` for each metre it's
// further than `from` metres off; `most` times as far at most (and `colossal` times, the
// Behemoth of the Rift's 13 metres: game.js #colossalFoe, looking `lower` degrees less steeply
// down too, to see up to its head), eased at `ease` a second (the camera study, recommendation 5)
export const BIG_FOE = Object.freeze({ over: 2.5, per: 0.15, from: 4, far: 0.07, most: 1.5, colossal: 2.4, lower: 16, ease: 1.5 });

/** How much further back the camera draws for a foe `tall` metres tall, `apart` metres off (BIG_FOE), `most` times at most. */
export function backFor(tall, apart = 0, most = BIG_FOE.most) {
    return Math.min(most, Math.max(1, 1 + (tall - BIG_FOE.over) * BIG_FOE.per, 1 + (apart - BIG_FOE.from) * BIG_FOE.far));
}

// The layer the player's drawn on for the pack's paperdoll, and what's behind them there
const PREVIEW = 3;

// The layer someone's drawn on alone for a likeness of them (portrait: the icons of those
// attacking the player, hud.js attackers), how big it's drawn (pixels square), and how much of
// them is seen (`span`: of their height, top to bottom, round `at` of it up: head and shoulders);
// a creature not shaped as a person seen whole, from `aside` radians round from its front, near
// enough that the ball round it fills `snug` of the picture (its corners never reach the ball);
// toned `bright` times as bright as the screen, to read on an icon so small; its shaders waited
// for, made in the background, `patience` ms at the most (portrait)
const LIKENESS = Object.freeze({ layer: 4, size: 96, span: 0.42, at: 0.8, fov: 30, aside: 0.6, snug: 1.25, bright: 1.4, patience: 3000 });

// ACES, as three.js tones the picture on the screen (ACESFilmicToneMapping), for a portrait drawn
// into a picture of its own, which three.js leaves untoned: its matrices (each row a channel), and
// the fit between them
const ACES_IN = [
    [0.59719, 0.35458, 0.04823],
    [0.076, 0.90834, 0.01566],
    [0.0284, 0.13383, 0.83777],
];
const ACES_OUT = [
    [1.60475, -0.53108, -0.07367],
    [-0.10208, 1.10813, -0.00605],
    [-0.00327, -0.07276, 1.07602],
];
const acesFit = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
const toSrgb = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** A linear colour (r, g, b) toned as the screen is (ACES at `exposure`) and made sRGB: [0..255] x3. */
export function toneOf(r, g, b, exposure = 1) {
    const scale = exposure / 0.6;
    const input = [r * scale, g * scale, b * scale];
    const fitted = ACES_IN.map((row) => acesFit(row[0] * input[0] + row[1] * input[1] + row[2] * input[2]));

    return ACES_OUT.map((row) => Math.round(255 * toSrgb(Math.min(1, Math.max(0, row[0] * fitted[0] + row[1] * fitted[1] + row[2] * fitted[2])))));
}

const PREVIEW_BACKGROUND = new THREE.Color(0x221c16);

// The world behind the pack (#freeze): the screen as it was drawn, toned already, its colours
// taken down to `FROZEN_DIM` of what they were, as they are and no more (no tone or colour space
// of three.js's put on them again)
const FROZEN_DIM = 0.27;
const FROZEN_VERTEX = "varying vec2 vUv;\nvoid main() {\n    vUv = uv;\n    gl_Position = vec4(position.xy, 0.0, 1.0);\n}";
const FROZEN_FRAGMENT = "uniform sampler2D picture;\nuniform float dim;\nvarying vec2 vUv;\nvoid main() {\n    gl_FragColor = vec4(texture2D(picture, vUv).rgb * dim, 1.0);\n}";
const ABOVE_HORIZON = 45;

// Looking up, the camera comes down behind the player no lower than this over the ground
// (metres), and past that tilts up from where it is, the player sinking down the picture
const CAMERA_FLOOR = 0.45;

// How far out the screen's pointed at the ground is looked for (metres)
const PICK_REACH = 250;

// Indoors, the camera's anywhere over the ceiling (at least `over` metres over it), but under it,
// inside the room, `margin` metres in from its walls at least, `under` metres under the ceiling
// at least (clear of its beams, the deepest 0.32 m: interiors3d.js CEILINGS, by more than the
// camera's near plane), and no nearer than `least` metres to the player (as close as that, rather
// than through a wall or the ceiling). A room open to the sky (a broken tower's top) has no ceiling
// to keep under. Gone over the ceiling, it's back under only once it's `band` metres lower than it
// went over, and over again only `band` higher, so a slow drag or pinch there can't flicker it
// from one to the other
const ROOM = Object.freeze({ over: 0.25, under: 0.6, margin: 0.35, least: 1, band: 0.15 });

/**
 * How the camera looks on coming into a room (and back out, how it looked before): from behind
 * the player, `distance` metres off, `pitch` degrees down, under the ceiling (ROOM), looking
 * across the room to its far wall (core/interiors.js comeIn: far enough in for it).
 */
export const ROOM_VIEW = Object.freeze({ distance: 5.6, pitch: 22 });

/**
 * A dungeon's level's camera, by how much room there is round the player (the user's ask: in the
 * open more as a top-down game's, in its tunnels more as a third-person one's, feeling how tight
 * they are). How open it is (`openness`): the ground seen from where the camera looks, `rays` ways
 * round out to `reach` metres, against a clear circle that big; its share of the way from a
 * tunnel's to an open cavern's going from nothing at `tight` to all at `open`, eased as the player
 * goes at `settle` a second. Under its roof (`under`: looking `pitch` degrees down from `distance`
 * metres off) at none, up to `roofed` at `overAt`; past that, over its roof, the rock cut away
 * above `cut` metres over the floor while the camera's over it, from `over` up to `top` at all;
 * back under once it's less than `underAt`. Eased from one to the next at `ease` a second.
 */
export const DUNGEON_VIEW = Object.freeze({
    rays: 16,
    reach: 6,
    tight: 0.3,
    open: 0.7,
    settle: 1.2,
    under: Object.freeze({ pitch: 22, distance: 5 }),
    roofed: Object.freeze({ pitch: 30, distance: 5.6 }),
    over: Object.freeze({ pitch: 45, distance: 8.5 }),
    top: Object.freeze({ pitch: 58, distance: 11 }),
    overAt: 0.55,
    underAt: 0.4,
    cut: 2.3,
    ease: 2,
});

/**
 * How open it is round a point (x, z: world metres) of a dungeon's level (`rock`: rockOf's): the
 * ground seen from it, DUNGEON_VIEW.rays ways round out to DUNGEON_VIEW.reach metres, against a
 * clear circle that big (0 to 1: a tunnel three metres wide about 0.3, an open cavern 1).
 */
export function openness(rock, x, z) {
    const { rays, reach } = DUNGEON_VIEW;
    let seen = 0;

    for (let k = 0; k < rays; k++) {
        const [dx, dz] = [Math.sin((k * 2 * Math.PI) / rays), Math.cos((k * 2 * Math.PI) / rays)];
        let along = 0.25;

        while (along < reach && !rock(x + dx * along, z + dz * along)) {
            along += 0.25;
        }

        seen += Math.min(reach, along) ** 2;
    }

    return seen / (rays * reach * reach);
}

/** A dungeon's level's openness (0 to 1) as its share of the way from a tunnel's camera to an open cavern's (DUNGEON_VIEW). */
export function spaceShare(open) {
    const t = Math.max(0, Math.min(1, (open - DUNGEON_VIEW.tight) / (DUNGEON_VIEW.open - DUNGEON_VIEW.tight)));

    return t * t * (3 - 2 * t);
}

/**
 * The pitch (degrees) and distance (metres) a dungeon's level's camera takes `share` of the way
 * from its tunnels' to its open caverns' (DUNGEON_VIEW), under its roof or `over` it.
 */
export function dungeonPose(share, over) {
    const { under, roofed, top, overAt, underAt } = DUNGEON_VIEW;
    const [from, to, t] = over ? [DUNGEON_VIEW.over, top, (share - underAt) / (1 - underAt)] : [under, roofed, share / overAt];
    const at = Math.max(0, Math.min(1, t));

    return { pitch: from.pitch + (to.pitch - from.pitch) * at, distance: from.distance + (to.distance - from.distance) * at };
}

// A dungeon's level's rock (core/dungeons: its plan's opaque squares), as whether a point (world
// metres) is in it; null for any other inside, walled all round as its bounds are
function rockOf(map) {
    if (!map?.dungeon) {
        return null;
    }

    const [ox, oz] = map.origin;

    return (x, z) => Boolean(map.opaque[Math.floor(z - oz)]?.[Math.floor(x - ox)] ?? 1);
}

// A dungeon's level's roof, how high over a point (world metres) it closes (interiors3d.js roof:
// worked out up through the rock, slowly), as the camera asks it: a square at a time, each worked
// out once, the first time it's asked of (the level's own height where it's not a dungeon's rock)
function roofGrid(roof, [ox, oz], width, height) {
    const heights = new Float32Array(width * height).fill(Number.NaN);

    return (x, z) => {
        const [sx, sz] = [Math.floor(x - ox), Math.floor(z - oz)];

        if (sx < 0 || sz < 0 || sx >= width || sz >= height) {
            return null;
        }

        const k = sz * width + sx;

        if (Number.isNaN(heights[k])) {
            heights[k] = roof(ox + sx + 0.5, oz + sz + 0.5) ?? -1;
        }

        return heights[k] >= 0 ? heights[k] : null;
    };
}

// How far from (x, z) the way (dx, dz) goes before it's in the rock (`rock`: rockOf's), short of it
// by ROOM.margin; Infinity if it's clear for `distance` metres
function rockAlong(rock, x, z, dx, dz, distance) {
    for (let along = 0.25; along <= distance; along += 0.25) {
        if (rock(x + dx * along, z + dz * along)) {
            return Math.max(0, along - 0.25 - ROOM.margin);
        }
    }

    return Infinity;
}

// Whether the camera's well over a room's ceiling (ROOM.over, by its band either way from where it
// is now: ROOM.band), looking `pitch` degrees down from `distance` metres off a point `y` metres up
// (never in a dungeon's rock: it stays under the roof)
const overCeiling = (room, y, pitch, distance) => !room.rock && pitch > 0 && y + LOOK_UP.middle + Math.sin((pitch * Math.PI) / 180) * distance >= room.ceiling + ROOM.over + (room.over === true ? -ROOM.band : room.over === false ? ROOM.band : 0);

// Clear of a building in the way (the town's `buildings` heights): coming in closer than it,
// staying `margin` metres clear of it (along the camera's line, and `wide` metres either side of
// it: the lens is wider than a line), or rising over it (up to `highest` degrees), whichever leaves
// the camera furthest from the player, a degree higher counting as `lift` metres nearer; never
// nearer than `least` metres, and never left in the building there if rising clears it. Turning, it looks as far round as it'll have turned in `ahead`
// seconds (`most` radians at most), so it's in already as a wall comes round into the way. Coming
// in (and rising) this quickly, going back out this slowly (per second), and only once it's been
// clear for `hold` seconds, so a row of houses with gaps between doesn't pump it in and out; not
// held while where it looks goes faster than `fast` metres a second (faster than anyone runs: the
// player put somewhere else, the camera catching them up)
const PULL = Object.freeze({ least: 2.6, margin: 0.6, wide: 0.25, highest: 85, lift: 0.15, ahead: 0.25, most: Math.PI / 12, in: 12, out: 2.5, hold: 0.4, fast: 10 });

// The haze at the horizon: the fog's colour and the background's, which the sky pales to
const SKY = SKY_COLOURS.horizon;

// Outdoors: the sun, and the sky and the ground lighting everything from all round, at their
// own brightness (environment.js), the fog from `fog` to `fog` metres (with the far land, the
// haze from `haze` metres to its edge: fog.js); indoors, no sky, the sun shining in at the
// windows (on the room's sunny side, interiors3d.js daylightOf: a room without windows has
// none), the room lighting everything from all round only dimly, and its flames lighting it,
// flickering (roomlight.js): the two that matter most where the player is the view's two lamps,
// out of doors put out. (The lamps are always there, so that going in and out never makes
// Three.js rebuild every lit material's shaders.)
const OUTDOORS = Object.freeze({ background: SKY, fog: [55, 130], haze: 20, sun: [0xfff0d8, 3.5], sunFrom: SUN_FROM, environment: 1 });
// (Outdoors as it is with no land's look: look.js Look's form, sRGB colours 0 to 1)
const srgbOf = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((byte) => byte / 255);
const PLAIN = Object.freeze({ zenith: srgbOf(SKY_COLOURS.zenith), horizon: srgbOf(SKY), sun: srgbOf(OUTDOORS.sun[0]), strength: OUTDOORS.sun[1], mist: [0, 0, 20], grade: [0, 0, 0, 0] });
// (Indoors nothing's drawn further off than `clip` metres past where the fog's thickest, where
// all is the fog's colour: a dungeon's rock and what's in it beyond that isn't drawn at all)
const INDOORS = Object.freeze({ background: 0x140e0a, fog: [16, 38], clip: 4, sun: [0xffecd0, 4], sunFrom: [0.25, 1, 0.35], environment: 0.55 });
const LAMPS = 2;

/**
 * Firelight out of doors against the dark (the terrain plan's M7f, the light looked over): by day
 * a fire's light is what its kind has (lights.js LIGHTS), next to nothing beside the sun's; by
 * night, against the moon's and the stars' (and the eye used to the dark), it stands out as fire
 * does, `strength` times again as strong, and reaches `reach` again as far, its pool not cut short
 * (a lamp on its post lighting the cobbles round it, a camp fire the camp). The spells' flashes
 * (`priority`d) are as bright as they're made whatever the hour.
 */
export const NIGHT_FIRE = Object.freeze({ strength: 2, reach: 0.35 });

// The sky as the greatest spells change it (setOmen), at its fullest, by the omen's tint: its
// colours (sRGB 0 to 1), the clouds' light, and how much of the sun and of the light from all
// round is left. Fire's (the fire spells'): darkened and red, the clouds lit red from below; an
// eclipse's (Prismatic Destruction gathering): deep violet overhead, a pale violet glow round the
// horizon, the clouds lit lilac, the land dim; radiance (Prismatic Destruction let loose): white,
// the land lit brighter than day
const OMENS = Object.freeze({
    fire: Object.freeze({ zenith: [0.05, 0.01, 0.01], horizon: [0.4, 0.07, 0.02], clouds: [0.5, 0.14, 0.07], sun: 0.15, environment: 0.3 }),
    eclipse: Object.freeze({ zenith: [0.05, 0.02, 0.12], horizon: [0.42, 0.3, 0.7], clouds: [0.62, 0.45, 0.95], sun: 0.2, environment: 0.35 }),
    radiance: Object.freeze({ zenith: [0.9, 0.88, 1], horizon: [1, 0.98, 1], clouds: [1.6, 1.55, 1.75], sun: 1.35, environment: 1.8 }),
});
const _zenith = [0, 0, 0];
const _horizon = [0, 0, 0];
const _clouds = new THREE.Vector3();
const _lampFrom = Array.from({ length: LAMPS }, () => null);

// The lamps handed to other flames (a view's, its lamps lighting `_lampFrom`'s flames now): their
// shadows drawn again in the next frame drawn (lampShadowsDrawn)
function lampShadows(view) {
    view.lamps.forEach((lamp, k) => {
        if (lamp.from !== _lampFrom[k]) {
            lamp.from = _lampFrom[k];
            lamp.handed = true;
        }
    });
}

// The lamps' shadows to draw in a frame about to be drawn (a view's): a lamp's handed to another
// flame since the last, and one lit lamp's every so often (QUALITY lampShadows every: frames
// drawn, each lamp in turn), so that shadows dance with the flame and follow what moves. (Frames
// drawn, not the game's steps: however many steps a frame took, at most one lamp's drawn again
// for the dance)
function lampShadowsDrawn(view) {
    const { every = 0 } = view.quality?.lampShadows ?? {};
    let lamps = 0;

    for (const { light } of view.lamps) {
        lamps += light.castShadow ? 1 : 0;
    }

    view.lampFrame = (view.lampFrame ?? 0) + 1;

    view.lamps.forEach((lamp, k) => {
        if (!lamp.light.castShadow) {
            return;
        }

        if (lamp.handed) {
            lamp.light.shadow.needsUpdate = true;
        } else if (every && lamp.light.intensity > 0 && view.lampFrame % every === Math.floor((k * every) / lamps)) {
            lamp.light.shadow.needsUpdate = true;
        }

        lamp.handed = false;
    });
}

// The sun with no time of day to go by: where it shines from (towards the north-east, so shadows
// fall away from the camera); and how far round the player its shadows are drawn (metres)
const SUN_DIRECTION = new THREE.Vector3(...OUTDOORS.sunFrom).normalize();
const SHADOW_REACH = 24;

// The light from all round drawn again as the day turns (environment.js SkyLight) once it's
// changed by `change` since it was last (the sun moved that many radians, or the light or a sky's
// colour changed that much), at most every `every` ms; at once if it's changed by `sudden` (time
// passed at an inn, a new land's sky)
const REBAKE = Object.freeze({ change: 0.03, sudden: 0.3, every: 2000 });
const WHITE = Object.freeze([1, 1, 1]);

// The picture's exposure by day (the night's: daytime.js NIGHT_EYE)
const EXPOSURE = 1.05;

// The hole cut through buildings in front of the player: how big (times the player's height on
// the screen) and how quickly it opens and closes (per second)
const CUT_SIZE = 1.25;
const CUT_SPEED = 5;

// A wheel's notch or a zoom button's press eased in (zoomSmoothly), half the way there in this
// long (seconds), there once within `near` metres; a pinch follows the fingers as they go (zoom)
const ZOOM_EASE = Object.freeze({ half: 0.035, near: 0.01 });

/**
 * The opening fly-in, as a player comes into a world (fly: game.js): from `distance` metres off,
 * looking `pitch` degrees down (as near straight down as the camera goes: PULL.highest), north up
 * as on the map, down to where the camera's asked to be, over `seconds`, eased in and out; no frame
 * taking it on more than `step` seconds, so a slow first frame or two (the world's first drawing)
 * doesn't skip it.
 */
export const FLIGHT = Object.freeze({ distance: 110, pitch: 85, seconds: 4, step: 0.1 });

// The way through a flight (0 to 1, eased in and out)
const eased = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// How far round something's middle it's taken to reach, times its height, when asking whether
// it was in view (heightOnScreen): generous, for what it holds out and the camera's turning
const REACH_ROUND = 1;

// Indoors, a way to look at a fight from where the walls or the rock would crowd the camera in to
// less than this much of its distance counts as one of those fighting hidden (hiddenFrom): the
// battle cam looks from where there's room behind it
const CRAMPED = 0.6;

const _point = new THREE.Vector3();
const _up = new THREE.Vector3();
const _likeness = new THREE.Box3();
const _fitAhead = new THREE.Vector3();
const _fitAcross = new THREE.Vector3();
const _fitUp = new THREE.Vector3();
const _fitCorner = new THREE.Vector3();
const _likenessPart = new THREE.Box3();
const _toCamera = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _knee = new THREE.Vector3();
const _size = new THREE.Vector2();
const _viewProjection = new THREE.Matrix4();
// (Where the outlook stands its floor in the world, the far's camera from it, and the fog's colour
// kept while the far's drawn from it: #draw)
const _outlook = new THREE.Matrix4();
const _pivot = new THREE.Matrix4();
const _seen = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _fogColour = new THREE.Color();
const _sphere = new THREE.Sphere();
const _centre = new THREE.Vector3();
const _down = new THREE.Vector3();
const _colour = new THREE.Color();

// (What the camera sees, for what's sent to the graphics card: View.upload)
const _sent = new THREE.Frustum();
const _sentMatrix = new THREE.Matrix4();

export class View {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {object} [options]
     * @param {string} [options.quality] - A QUALITY key.
     * @param {boolean} [options.far] - Whether the world's seen far off (the far land: setFar, and
     *     the haze out to it); else the fog closes in at 130 m, as the labs have it.
     */
    constructor(canvas, { quality = detectQuality(), far = false } = {}) {
        this.canvas = canvas;
        this.seesFar = far;
        this.qualityName = quality;
        this.quality = QUALITY[quality];
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality.antialias, powerPreference: "high-performance" });

        /** What the graphics card's been given to hold (the debug overlay and log: gpumemory.js). */
        this.gpuMemory = new GpuMemory().watch(this.renderer.getContext());
        // (Seeing far, graded as the land the player's in has it: ACES, then the grade, fog.js)
        this.renderer.toneMapping = far ? THREE.CustomToneMapping : THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = EXPOSURE;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFShadowMap;
        fadeShadowEdges();
        farHaze();
        this.renderer.info.autoReset = false;

        /**
         * Keeping up (Game options: Adaptive, app/governor.js): whether it's on (`adaptive`); the
         * quality chosen (`chosenQuality`: the most it draws, qualityName the level it draws now);
         * and the share of the pixels drawn (`adapt`).
         */
        this.adaptive = false;
        this.adaptiveScale = 1;
        this.chosenQuality = quality;

        /** How long the GPU takes to draw the world, while it's asked (timeGpu: debug mode). */
        this.gpuTimer = new GpuTimer(this.renderer.getContext());
        this.timingGpu = false;

        /** How many newly built meshes have been given to the graphics card before they were seen (sending.js). */
        this.sentAhead = 0;

        this.scene = new THREE.Scene();

        // (Only what's shown has its place in the world worked out before it's drawn (#updateShown),
        // not the floors and folk of the buildings got ready near the player, hidden till they're
        // gone into: over half the scene's nodes, in a town)
        this.scene.matrixWorldAutoUpdate = false;
        this.scene.background = new THREE.Color(SKY);
        this.scene.fog = new THREE.Fog(SKY, ...OUTDOORS.fog);
        this.indoors = false;

        // What's far, drawn first with its own camera (the sky, the far land: setFar), lit as the
        // near world is but for the sun's shadows, in the same haze
        this.far = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(36, 1, FAR.from, 2000), land: null };
        this.far.scene.background = new THREE.Color(SKY);
        this.far.scene.fog = this.scene.fog;
        this.far.sun = new THREE.DirectionalLight(...OUTDOORS.sun);
        this.far.scene.add(this.far.sun, this.far.sun.target);

        // What stands on the horizon (setHorizon): drawn with the far land, and its near copy with
        // the near world (only outdoors)
        this.horizon = { far: new THREE.Group(), near: new THREE.Group() };
        this.horizon.far.name = "horizon";
        this.horizon.near.name = "horizon (near)";
        this.far.scene.add(this.horizon.far);
        this.scene.add(this.horizon.near);
        this.#light();
        this.scene.environmentIntensity = OUTDOORS.environment;

        /**
         * Told when the drawing is lost (as a phone does when short of memory, or switching apps:
         * nothing is drawn until it's given back), and when it's given back.
         */
        this.onLost = null;
        this.onRestored = null;

        // (No menu of the browser's own over the world, "Save image as" and the like: a right
        // click, or a long press of a pen or a finger, is the game's, a drag turning the camera)
        canvas.addEventListener("contextmenu", (event) => event.preventDefault());
        canvas.addEventListener("webglcontextlost", () => {
            this.gpuMemory.reset();
            this.onLost?.();
        });
        canvas.addEventListener("webglcontextrestored", () => {
            this.#restore();
            this.onRestored?.();
        });

        // Fitted to the canvas whenever its size on the page changes, whatever changed it, not only
        // when the window says it's been resized: Chrome on Android says so while a phone's still
        // turning, the page half laid out, and not again once it's done, and the world was left
        // drawn stretched or squashed till the next. And drawn at the screen's pixels again if they
        // change (dragged to another screen)
        if (typeof ResizeObserver === "function") {
            new ResizeObserver(() => this.resize()).observe(canvas);
        }

        this.#watchPixels();

        this.sun = new THREE.DirectionalLight(...OUTDOORS.sun);
        this.sun.castShadow = true;
        this.sun.shadow.bias = -0.0005;
        this.sun.shadow.normalBias = 0.03;
        Object.assign(this.sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 120 });
        // (And what casts only shadows: a fixed scene's stand-ins, scenery3d.js)
        this.sun.shadow.camera.layers.enable(SHADOWS_ONLY);
        this.scene.add(this.sun, this.sun.target);

        // The lamps, out until the player goes in: { light }; and the room they're in, null out of
        // doors ({ x0, z0, x1, z1, ceiling: its walls and ceiling, world metres; open: to the sky;
        // over: whether the camera was over its ceiling, last it looked; lights, colours,
        // flares: its flames, roomlight.js; lamps: which of them the lamps are })
        this.lamps = Array.from({ length: LAMPS }, () => {
            const light = new THREE.PointLight(0xffffff, 0, 12, 2);

            // (Its shadows: drawn only when it's handed to another flame and now and then as its
            // flame dances (lampShadowsDrawn), not every frame; near, for a torch a hand off its wall)
            light.shadow.autoUpdate = false;
            light.shadow.camera.near = 0.1;
            light.shadow.bias = -0.003;
            light.shadow.normalBias = 0.02;
            this.scene.add(light);

            return { light, from: null, handed: false };
        });
        this.lampFrame = 0;
        // (Their shadow maps, and the sun's, drawn with only what they need: shadowpasses.js)
        watchShadows({ sun: this.sun, lamps: this.lamps.map(({ light }) => light) });
        this.room = null;
        // (A floor high in a tower looked out from, Bellhaven's keep's: how far its map's metres are
        // from the world's, [dx, dy, dz], and where it stands, [x, z]; setIndoors)
        this.outlook = null;
        // (How far the greatest spells have changed the sky, and to what: setOmen)
        this.omen = 0;
        this.omenTint = "fire";
        this.sunDirection = SUN_DIRECTION.clone();
        // (Where the shadows are cast from: the sun's way, moved on in steps: shadows.js stepShadows)
        this.shadowDirection = SUN_DIRECTION.clone();

        // The time of day (setTimeOfDay: { time, phase }; none, the fair day's sun, where it's
        // fixed), the sky and its light then (daytime.js skyAt's), and whether the room the player's
        // in has windows for the daylight to come in at
        this.day = null;
        this.daySky = null;
        this.windowLight = false;

        // The sky outdoors, its sun where the shadows come from (sky.js), drawn behind what's far
        this.sky = new Sky(this.sunDirection);
        this.far.scene.add(this.sky.object);
        this.far.sun.position.copy(this.sunDirection);

        this.camera = new THREE.PerspectiveCamera(LANDSCAPE_FOV, 1, 0.3, FAR.nearFar);

        // (The camera that draws the player alone on the pack's paperdoll: renderPreview)
        this.previewCamera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
        this.previewCamera.layers.set(PREVIEW);
        this.frozen = null;
        this.focus = new THREE.Vector3();
        this.distance = DISTANCE.start;
        // (A zoom being eased in: the distance it's going to, or null: zoomSmoothly)
        this.zoomTo = null;
        // (The opening fly-in: how far through it is (0 to 1, eased: FLIGHT), or null: fly)
        this.flight = null;

        // How far it's come to a phone held upright's framing (0 to 1: PORTRAIT), eased as it's
        // turned; and how much further back it draws for a big foe (BIG_FOE: asked, and eased to)
        this.upright = 0;
        this.drawBack = 1;
        this.back = 1;

        // How much less steeply it looks down for the colossal (degrees: BIG_FOE `lower`: asked,
        // and eased to)
        this.lowerBy = 0;
        this.lowered = 0;

        /**
         * Which way the camera looks from, in radians: 0 from the south, looking north, growing
         * towards the east (so π/2 is from the east, looking west).
         */
        this.yaw = 0;

        /** How far the camera looks down from the horizon, in degrees. */
        this.pitch = PITCH;

        // What might stand between the camera and the player (the town's height map, and its
        // buildings'), the point on the player to keep in view, and how open the hole cut round
        // them is (0 to 1)
        this.occluders = null;
        this.buildings = null;

        // How much nearer (metres) and higher (degrees) the camera is than asked, to be clear of
        // a building in the way
        this.pulled = 0;
        this.lifted = 0;
        this.subject = null;
        this.cut = 0;
        // (And whoever the player's fighting, and how tall: setFoe; its hole's as cut)
        this.foe = null;
        this.foeTall = 1.8;
        this.foeCut = 0;
        this.lastRender = performance.now();

        // What the camera saw when the world was last drawn (for heightOnScreen; none yet, all's
        // taken to be in view)
        this.frustum = null;

        this.setQuality(quality);
    }

    // The light the scene's materials take from all round, outdoors and in (environment.js):
    // made once (again if the drawing's lost); the sky's through the day made again as it turns
    // (#rebake: first when it's first needed)
    #light() {
        this.environments?.outdoors.dispose();
        this.environments?.indoors.dispose();
        this.environments = bakeEnvironments(this.renderer, SUN_DIRECTION);
        this.skyLight?.dispose();
        this.skyLight = null;
        this.baked = null;
        this.scene.environment = this.environments[this.indoors ? "indoors" : "outdoors"].texture;
        this.far.scene.environment = this.environments.outdoors.texture;
    }

    // The drawing given back: Three.js uploads the geometries and textures again as they're
    // drawn, but what was drawn into (the light, the shadows, the picture behind the pack) is
    // made again here, and the canvas sized afresh
    #restore() {
        this.gpuTimer.clear();
        this.#light();
        this.#outdoors();
        this.#shadowMap(this.sun);
        this.#thaw();
        this.size = null;
        this.resize();
    }

    /**
     * Get something newly put in the scene (a character, a creature) ready to draw: its shaders
     * compiled, in the background where the browser can, so that a kind not drawn before doesn't
     * stall the frame it's first drawn in. Resolves once it's ready (keep it hidden till then).
     */
    prepare(object) {
        return this.renderer.compileAsync(object, this.camera, this.scene);
    }

    /**
     * Send every picture what's shown is drawn with to the graphics card now (while the game's
     * loading, or a character before it's shown: app/game.js #sending), rather than in the first
     * frame it's drawn in, which would wait on it (on a phone, a long pause as play starts): what
     * the camera sees of the scene, and the far scene's (or all under `roots`, `hidden` too if
     * asked). Those already sent aren't sent again, and what's hidden or out of the camera's view
     * isn't given room on the graphics card till it's drawn. Returns how many there are.
     */
    upload(roots = null, { hidden = false } = {}) {
        const sent = new Set();
        const send = (value) => {
            if (value?.isTexture && !sent.has(value)) {
                sent.add(value);
                this.renderer.initTexture(value);
            }
        };

        // (What the camera sees, as three.js has it: what it'd cull isn't sent)
        this.camera.updateMatrixWorld();
        _sent.setFromProjectionMatrix(_sentMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse), this.camera.coordinateSystem);

        const each = roots ? roots.map((root) => [root, null]) : [[this.scene, _sent], [this.far.scene, null]];
        const culled = (node, frustum) => frustum && node.frustumCulled && (node.isMesh || node.isLine || node.isPoints) && !frustum.intersectsObject(node);

        for (const [root, frustum] of each) {
            send(root.environment);
            root[hidden ? "traverse" : "traverseVisible"]((node) => {
                if (culled(node, frustum)) {
                    return;
                }

                for (const material of [node.material ?? []].flat()) {
                    Object.values(material).forEach(send);
                    Object.values(material.uniforms ?? {}).forEach((uniform) => send(uniform?.value));
                }
            });
        }

        return sent.size;
    }

    /**
     * Wait till the graphics card's done all it's been given so far (pictures sent, shaders
     * compiled): the browser hands it on to be done after (a browser's graphics card work done
     * in a process of its own), so what's sent while the game's loading would otherwise hold up
     * the first frames drawn instead. A frame at a time, not holding the page up; `most` ms at
     * the most. Resolves at once without a way to tell (WebGL 1).
     */
    async settled({ most = 20000 } = {}) {
        const gl = this.renderer.getContext();

        if (typeof gl.fenceSync !== "function") {
            return;
        }

        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        const until = performance.now() + most;

        gl.flush();

        try {
            // (Its state changes only between the page's tasks: looked at again after each wait)
            while (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < until) {
                await new Promise((resolve) => setTimeout(resolve, 16));
            }
        } finally {
            gl.deleteSync(fence);
        }
    }

    /** Draw this share of the pixels the quality level and render scale would (app/governor.js). */
    adapt(scale) {
        this.adaptiveScale = scale;
        this.#pixelRatio();
        this.resize();
    }

    /** Draw fewer pixels than the quality level says (0.5 to 1), to see what it saves. */
    setRenderScale(scale) {
        this.renderScale = scale;
        this.setQuality(this.qualityName);
    }

    /** Time the GPU's drawing of the world or not (`gpuTimer.ms`, where the browser can say). */
    timeGpu(on) {
        this.timingGpu = on;

        if (!on) {
            this.gpuTimer.clear();
        }
    }

    /** Draw shadows or not (the sun's, and the lamps' the quality level has). */
    setShadows(on) {
        this.sun.castShadow = on;
        this.shadowsOn = on;
        this.#lampShadowing();
    }

    /**
     * How the world looks outdoors where the player is (look.js Look's: the sky's colours, the haze's
     * the horizon's, the sun's colour and strength, the mist and the grade; sRGB colours 0 to 1), by
     * day (as the time of day changes it: setTimeOfDay). Indoors, the look's kept for when they come
     * out. None (null): outdoors as it is with none.
     */
    setLook(look) {
        this.landLook = look;
        this.#outdoors();
    }

    /**
     * How far the greatest spells have changed the sky (0, not at all, to 1: spellfx.js darkness),
     * and to what (`tint`, OMENS: spellfx.js omenTint): fire's, its colours, the haze and the clouds
     * towards a burning dusk's, the sun and the light from all round dimmer, so their fire blazes
     * against it by day; an eclipse's, violet and dim; radiance, white and brighter than day.
     */
    setOmen(amount, tint = "fire") {
        const kind = OMENS[tint] ? tint : "fire";

        if (amount !== this.omen || kind !== this.omenTint) {
            this.omen = amount;
            this.omenTint = kind;
            this.#outdoors();
        }
    }

    /**
     * The time of day to light the world for (ms from midnight: core/daytime.js) and the moon's phase
     * (0 new, 0.5 full): the sun where it is then, or by night the moon, the sky's colours, the
     * stars, the light from all round and on what the sky alone lights (daytime.js skyAt). None
     * (null): the fair day's sun, fixed where it is with no world's clock to go by.
     */
    setTimeOfDay(time, phase = 0.5) {
        this.day = time === null ? null : { time, phase };
        this.#outdoors();
    }

    // Light the world outdoors for the land's look at the time of day (indoors, only the daylight
    // coming in at the windows: none at night)
    #outdoors() {
        if (this.indoors) {
            this.sun.intensity = this.windowLight ? INDOORS.sun[1] * (this.day ? daylight(this.day.time) : 1) : 0;
            this.renderer.toneMappingExposure = EXPOSURE;
            this.sun.shadow.intensity = 1;

            // (Looking out from a floor high in a tower: the sky beyond it the time of day's)
            if (this.outlook && this.day) {
                const sky = (this.daySky = skyAt(this.day.time, this.day.phase, this.landLook ?? PLAIN, this.daySky));

                this.far.scene.background.setRGB(sky.horizon[0], sky.horizon[1], sky.horizon[2], THREE.SRGBColorSpace);
                this.sky.setTime(sky);
                this.sky.uniforms.zenith.value.set(sky.zenith[0], sky.zenith[1], sky.zenith[2]);
                this.sky.uniforms.horizon.value.set(sky.horizon[0], sky.horizon[1], sky.horizon[2]);
                this.sky.setSun(sky.sun);
                this.far.sun.position.copy(sky.key);
            }

            return;
        }

        const look = this.landLook ?? PLAIN;
        const sky = this.day ? (this.daySky = skyAt(this.day.time, this.day.phase, look, this.daySky)) : null;
        // (The day's sky, sun and light, or the fair day's: the land's own, the sun fixed; as a
        // great spell has changed it)
        const omen = this.omen;
        const changed = OMENS[this.omenTint];
        const toward = (from, to, into) => into.map((_, c) => from[c] + (to[c] - from[c]) * omen);
        const zenith = omen ? toward((sky ?? look).zenith, changed.zenith, _zenith) : (sky ?? look).zenith;
        const horizon = omen ? toward((sky ?? look).horizon, changed.horizon, _horizon) : (sky ?? look).horizon;
        const [colour, keyStrength] = sky ? [sky.keyColour, sky.keyStrength] : [look.sun, look.strength];
        const strength = keyStrength * (1 - (1 - changed.sun) * omen);

        this.scene.fog.color.setRGB(horizon[0], horizon[1], horizon[2], THREE.SRGBColorSpace);
        this.scene.background.copy(this.scene.fog.color);
        this.far.scene.background.copy(this.scene.fog.color);
        this.sky.setTime(sky);
        this.sky.uniforms.zenith.value.set(zenith[0], zenith[1], zenith[2]);
        this.sky.uniforms.horizon.value.set(horizon[0], horizon[1], horizon[2]);
        this.sunDirection.copy(sky ? sky.key : SUN_DIRECTION);
        this.sky.setSun(sky ? sky.sun : SUN_DIRECTION);
        this.far.sun.position.copy(this.sunDirection);
        this.sun.color.setRGB(colour[0], colour[1], colour[2], THREE.SRGBColorSpace);
        this.sun.intensity = strength;
        this.far.sun.color.copy(this.sun.color);
        this.far.sun.intensity = strength;
        this.scene.environmentIntensity = OUTDOORS.environment * (1 - (1 - changed.environment) * omen);
        this.far.scene.environmentIntensity = this.scene.environmentIntensity;
        this.sky.uniforms.cloudLight.value.lerp(_clouds.set(...changed.clouds), omen);
        SKY_GLOW.value.setRGB(...(sky?.glow ?? WHITE));
        this.renderer.toneMappingExposure = EXPOSURE * (sky?.exposure ?? 1);
        this.sun.shadow.intensity = sky?.shadows ?? 1;
        [WINDOW_LIGHT.value.x, WINDOW_LIGHT.value.y] = sky?.windows ?? [0, 0];

        const [mist, grade] = [look.mist, sky?.grade ?? look.grade];

        MIST.value.x = mist[0];
        MIST.value.y = mist[1];
        MIST.value.z = mist[2];
        MIST.value.w = 0;
        GRADE.value.x = grade[0];
        GRADE.value.y = grade[1];
        GRADE.value.z = grade[2];
        GRADE.value.w = grade[3];

        const environment = sky ? this.#rebake(sky) : this.environments.outdoors.texture;

        this.scene.environment = environment;
        this.far.scene.environment = environment;
    }

    // The light from all round for the day's sky (skyAt's): drawn again when it's changed enough
    // since it was last (REBAKE), else as it was. Its texture.
    #rebake(sky) {
        const now = performance.now();
        const baked = this.baked;
        let change = Infinity;

        if (baked) {
            change = Math.max(baked.sun.angleTo(sky.sun), Math.abs(baked.light - sky.light));

            for (let c = 0; c < 3; c++) {
                change = Math.max(change, Math.abs(baked.zenith[c] - sky.zenith[c]), Math.abs(baked.horizon[c] - sky.horizon[c]));
            }
        }

        if (change >= REBAKE.sudden || (change >= REBAKE.change && now - baked.at >= REBAKE.every)) {
            this.skyLight ??= new SkyLight(this.renderer, this.sunDirection);
            this.skyLight.bake(sky, sky.light);
            this.baked = { at: now, sun: sky.sun.clone(), light: sky.light, zenith: [...sky.zenith], horizon: [...sky.horizon] };
        }

        return this.skyLight.target.texture;
    }

    /**
     * The far land (far/far.js's object) to draw behind everything near, outdoors (or none: null).
     */
    setFar(object) {
        if (this.far.land) {
            this.far.scene.remove(this.far.land);
        }

        this.far.land = object;

        if (object) {
            this.far.scene.add(object);
        }
    }

    /**
     * Something standing on the horizon (`far`: drawn with the far land; `near`: its copy for the
     * near world, leaving out what the far one draws) added, or taken away (`on` false).
     */
    setHorizon({ far, near }, on = true) {
        for (const [group, object] of [
            [this.horizon.far, far],
            [this.horizon.near, near],
        ]) {
            if (object && on) {
                group.add(object);
            } else if (object) {
                group.remove(object);
            }
        }
    }

    // How far the haze reaches outdoors (metres): to the far land's edge at this quality level (or
    // the fog's, not seeing far)
    #haze() {
        if (!this.indoors) {
            [this.scene.fog.near, this.scene.fog.far] = this.seesFar ? [OUTDOORS.haze, farReach(this.quality.far)] : OUTDOORS.fog;
        }

        this.far.camera.far = farReach(this.quality.far) * 1.5;
        this.far.camera.updateProjectionMatrix();
    }

    /** Draw at another quality level (a QUALITY key). */
    setQuality(name) {
        this.qualityName = name;
        this.quality = QUALITY[name];
        WATER_DETAIL.value = this.quality.water;
        FAR_FIELDS.value = this.quality.fields;
        this.#haze();
        this.#pixelRatio();
        this.sun.shadow.mapSize.set(this.quality.shadows, this.quality.shadows);
        this.#shadowMap(this.sun);
        this.#lampShadowing();
        this.resize();
    }

    // A light's shadow map made anew, as big as its shadow's now set (or the drawing lost and
    // given back): the one before let go of, and the view's own made in its place before three.js
    // makes its (shadows.js shadowMapOf: a quarter of the colour bytes, which nothing reads)
    #shadowMap(light) {
        light.shadow.map?.dispose();
        shadowMapOf(light);
    }

    // Which of the lamps cast shadows (QUALITY lampShadows: how many, their maps' size, how often
    // each's drawn again), shadows being drawn at all: as many as the quality chosen has, not the
    // level it's dropped to keeping up (every lit shader's made again when it changes: never
    // while it's struggling), their maps as big as the level now has
    #lampShadowing() {
        const { lamps } = (QUALITY[this.chosenQuality] ?? this.quality).lampShadows;
        const size = this.quality.lampShadows.size || 128;

        this.lamps.forEach(({ light }, k) => {
            light.castShadow = (this.shadowsOn ?? true) && k < lamps;
            light.shadow.mapSize.set(size, size);
            this.#shadowMap(light);
            light.shadow.needsUpdate = true;
        });
    }


    // Told when the screen's pixels to the page's change (devicePixelRatio: a window dragged to
    // another screen), once for each ratio: drawn at the new one
    #watchPixels() {
        const query = globalThis.matchMedia?.(`(resolution: ${globalThis.devicePixelRatio || 1}dppx)`);

        query?.addEventListener?.(
            "change",
            () => {
                this.#pixelRatio();
                this.resize();
                this.#watchPixels();
            },
            { once: true },
        );
    }

    // As many pixels as the screen has, as far as the quality level goes, times the render scale
    // (debug mode) and the share the device can keep up with (adapt)
    #pixelRatio() {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality.pixelRatio) * (this.renderScale ?? 1) * this.adaptiveScale);
    }

    /** What the camera looks at from `distance` metres back, `pitch` degrees down, how far over the ground the player stands on (metres: lookUpFor). */
    lookUpAt(distance = this.distance, pitch = this.pitch) {
        return lookUpFor(distance, this.upright, Boolean(this.room), pitch);
    }

    /** Whether the screen's held upright (taller than it's wide, as a phone's held: PORTRAIT). */
    get heldUpright() {
        const { clientWidth: width, clientHeight: height } = this.canvas;

        return width && height ? width < height : this.camera.aspect < 1;
    }

    /** Fit the drawing to the canvas's size on the page (if it has changed). */
    resize() {
        this.rect = null;

        const width = this.canvas.clientWidth || 1;
        const height = this.canvas.clientHeight || 1;
        const ratio = this.renderer.getPixelRatio();
        const size = `${width}x${height}@${ratio}`;

        // (How many pixels a metre's drawn across at most, a metre from the camera, anywhere on a
        // screen this size, with all the pixels the quality chosen draws, whatever share of them
        // it's keeping up with now: signs far off are painted no finer than they're seen by it,
        // kits/signs.js signsFar)
        SIGN_SCREEN.value = pixelsAcross(height * Math.min(window.devicePixelRatio || 1, (QUALITY[this.chosenQuality] ?? this.quality).pixelRatio) * (this.renderScale ?? 1), width < height ? PORTRAIT.fov : LANDSCAPE_FOV, width / height);

        // Setting a canvas's size, even to the same, makes WebGL start its drawing afresh
        if (size === this.size) {
            return;
        }

        this.size = size;
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;

        // Tall screens (a phone held upright) see less across: a wider lens (and, eased into as
        // the camera's next placed, a steeper look from further back: PORTRAIT)
        this.camera.fov = width < height ? PORTRAIT.fov : LANDSCAPE_FOV;
        this.camera.updateProjectionMatrix();
    }

    /**
     * Point the camera at a spot (metres), looking from `yaw` (radians, as `this.yaw`), `pitch`
     * degrees down; `dt` seconds on from the last look (to come in or out from a building in the
     * way smoothly: Infinity, at once).
     */
    look(point, yaw = this.yaw, pitch = this.pitch, dt = Infinity) {
        this.focus.copy(point);
        this.yaw = yaw;
        this.pitch = pitch;

        // (Flying in: on its way round from north up to the way it's asked to look)
        if (this.flight) {
            if (Number.isFinite(dt)) {
                this.flight.t = Math.min(1, this.flight.t + Math.min(dt, FLIGHT.step) / this.flight.seconds);
            }

            const way = eased(this.flight.t);

            this.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)) * way;

            if (this.flight.t >= 1) {
                this.land();
            }
        }

        if (this.zoomTo !== null) {
            this.distance += (this.zoomTo - this.distance) * (1 - 2 ** (-dt / ZOOM_EASE.half));

            if (Math.abs(this.zoomTo - this.distance) < ZOOM_EASE.near) {
                this.distance = this.zoomTo;
                this.zoomTo = null;
            }
        }

        this.upright += ((this.camera.aspect < 1 ? 1 : 0) - this.upright) * (1 - Math.exp(-PORTRAIT.ease * dt));
        this.back += (this.drawBack - this.back) * (1 - Math.exp(-BIG_FOE.ease * dt));
        this.lowered += (this.lowerBy - this.lowered) * (1 - Math.exp(-BIG_FOE.ease * dt));
        this.#clear(dt);
        this.#place();
    }

    // The pitch and distance the camera's placed by: those asked for, held upright looked down more
    // steeply from further back, out of doors (framed, PORTRAIT)
    #framed() {
        const asked = framed(this.room ? this.pitch : this.pitch - this.lowered, this.distance, this.room ? 0 : this.upright, this.room ? 1 : this.back);

        // (Flying in: from high overhead down to it)
        if (this.flight) {
            const way = eased(this.flight.t);

            return { pitch: FLIGHT.pitch + (asked.pitch - FLIGHT.pitch) * way, distance: FLIGHT.distance + (asked.distance - FLIGHT.distance) * way };
        }

        return asked;
    }

    /**
     * Fly in from high overhead (FLIGHT), north up, down to where the camera's asked to be, over
     * `seconds`: as a player comes into a world (game.js).
     */
    fly(seconds = FLIGHT.seconds) {
        this.flight = { t: 0, seconds };
    }

    /** Whether it's flying in (fly). */
    get flying() {
        return this.flight !== null;
    }

    /** Come down at once from a flight (fly), as the player does anything. */
    land() {
        this.flight = null;
    }

    /**
     * The lowest the camera may look from (degrees down from the horizon; up, less than 0):
     * outdoors, well up into the sky; indoors, up at the ceiling.
     */
    lowestPitch() {
        return this.indoors ? -INDOORS_UP : -ABOVE_HORIZON;
    }

    /**
     * The height maps ({ heights, buildings, props }, each with `at(x, z)`: how high what stands
     * on a square is, metres: town3d.js heightMap's), for seeing when anything hides the player,
     * coming in closer than buildings, and (with the props too) where to look at a fight from;
     * null for none (indoors).
     */
    setOccluders(town) {
        this.occluders = town?.heights ?? null;
        this.buildings = town?.buildings ?? null;
        this.props = town?.props ?? null;
        this.pulled = 0;
        this.lifted = 0;
    }

    /**
     * The ground's height at any point of the map in view (`at(x, z)`, metres: the world's
     * ground, core/terrain/ground.js), or null where it's flat at 0 (indoors): what the camera
     * keeps above, and what the screen's pointed at.
     */
    setGround(at) {
        this.ground = at ?? null;
    }

    /**
     * How far the camera can be from where it looks, along its line looking `pitch` degrees
     * down (from `yaw`), before a building's in the way of it or of the lines PULL.wide either
     * side of it (metres: Infinity if none is, out to `distance`).
     */
    clearance(pitch = this.pitch, distance = this.distance, yaw = this.yaw) {
        const heights = this.buildings;

        if (!heights) {
            return Infinity;
        }

        const tilt = (pitch * Math.PI) / 180;
        const [across, up] = [Math.cos(tilt), Math.sin(tilt)];
        const [dx, dz] = [Math.sin(yaw) * across, Math.cos(yaw) * across];
        const [x0, y0, z0] = [this.focus.x, this.focus.y + this.lookUpAt(distance, pitch), this.focus.z];
        let nearest = Infinity;

        for (const side of [0, -PULL.wide, PULL.wide]) {
            const [sx, sz] = [Math.cos(yaw) * side, -Math.sin(yaw) * side];

            for (let along = 0.4; along < Math.min(distance + PULL.margin, nearest + PULL.margin); along += 0.2) {
                // (The sides from where the camera's lens spreads out: none at the player)
                const spread = Math.min(1, along / 2);
                const height = heights.at(x0 + dx * along + sx * spread, z0 + dz * along + sz * spread);

                if (height > y0 + up * along - 0.3) {
                    nearest = Math.max(0, along - PULL.margin);
                    break;
                }
            }
        }

        return nearest;
    }

    /**
     * Indoors, how far the camera can be from where it looks, looking `pitch` degrees down from
     * `yaw` (metres, out to `distance`): as far as it likes if it's over the ceiling there; else no
     * further than the room's walls, and under the ceiling, clear of its beams (ROOM).
     */
    roomReach(pitch = this.pitch, distance = this.distance, yaw = this.yaw) {
        const { x0, z0, x1, z1, ceiling, open } = this.room;
        const tilt = (Math.max(0, pitch) * Math.PI) / 180;

        // (Over a dungeon's cut roof, or a room's ceiling: as far as it likes)
        if (this.room.overRoof || overCeiling(this.room, this.focus.y, pitch, distance)) {
            return distance;
        }

        // (Out along the way the camera's looking from, to the first wall, as far as that goes
        // along the camera's line; and looking down, up along it to under the ceiling)
        const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
        const [px, pz] = [this.focus.x, this.focus.z];
        const toward = (from, way, least, most) => (way > 1e-6 ? (most - ROOM.margin - from) / way : way < -1e-6 ? (least + ROOM.margin - from) / way : Infinity);
        const out = Math.max(0, Math.min(toward(px, dx, x0, x1), toward(pz, dz, z0, z1), this.room.rock ? rockAlong(this.room.rock, px, pz, dx, dz, distance) : Infinity));
        const up = pitch > 0 && !open ? (this.room.roof ? this.#underRoof(dx, dz, tilt, Math.min(distance, out / Math.max(0.05, Math.cos(tilt)))) : Math.max(0, ceiling - ROOM.under - this.focus.y - LOOK_UP.middle) / Math.sin(tilt)) : Infinity;

        return Math.max(ROOM.least, Math.min(distance, up, out / Math.max(0.05, Math.cos(tilt))));
    }

    // In a dungeon's level, how far along its line (going (dx, dz) across the ground, rising at
    // `tilt` radians) the camera can be, out to `most` metres, and stay ROOM.under the roof over
    // each point of it (the rock's own height there: interiors3d.js roof), a quarter metre at a time
    #underRoof(dx, dz, tilt, most) {
        const { roof, ceiling } = this.room;
        const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
        const from = this.focus.y + LOOK_UP.middle;

        for (let along = 0.25; along <= most; along += 0.25) {
            const over = roof(this.focus.x + dx * cos * along, this.focus.z + dz * cos * along) ?? ceiling;

            if (from + sin * along > over - ROOM.under) {
                return Math.max(0, along - 0.25);
            }
        }

        return Infinity;
    }

    /**
     * In a dungeon's level, how much room there is round where the camera looks (DUNGEON_VIEW):
     * its openness's share of the way from a tunnel's camera to an open cavern's, eased as the
     * player goes over `dt` seconds (at once, Infinity), whether the camera's to be over its
     * cut roof (`over`: by the room, unless it's said, true or false, for a camera the player's
     * set themselves), and whether the room would have it so (`roomy`); null anywhere else.
     */
    space(dt = Infinity, over = null) {
        const room = this.room;

        if (!room?.rock) {
            return null;
        }

        const share = spaceShare(openness(room.rock, this.focus.x, this.focus.z));

        room.share = room.share === undefined || !Number.isFinite(dt) ? share : room.share + (share - room.share) * (1 - Math.exp(-DUNGEON_VIEW.settle * dt));
        // (By the room: `roomy`. The camera set by the player, `over` said: over the roof or
        // under it as they have it, whatever the room: app/game.js DUNGEON_OWN)
        room.roomy = room.roomy ? room.share > DUNGEON_VIEW.underAt : room.share >= DUNGEON_VIEW.overAt;
        room.overRoof = over === null ? room.roomy : over;

        return { share: room.share, over: room.overRoof, roomy: room.roomy };
    }

    /**
     * In a dungeon's level, whether its rock stands between the camera and a point (world metres:
     * someone's chest), as it's drawn: over its roof, only below where it's cut away.
     */
    rockHides(point) {
        const room = this.room;

        if (!room?.rock || !point) {
            return false;
        }

        const eye = this.camera.position;
        const low = room.overRoof ? this.focus.y + DUNGEON_VIEW.cut : Infinity;
        const away = eye.distanceTo(point);

        // (From a little out from them, a quarter metre at a time, to a little short of the camera)
        for (let along = 0.4; along < away - 0.4; along += 0.25) {
            const t = along / away;
            const y = point.y + (eye.y - point.y) * t;

            if (y < low && room.rock(point.x + (eye.x - point.x) * t, point.z + (eye.z - point.z) * t)) {
                return true;
            }
        }

        return false;
    }

    /**
     * The dungeon's rock cut away (dungeons3d.js DUNGEON_CUT), as the camera's placed: from
     * DUNGEON_VIEW.cut metres over the floor where the player stands up to just over the camera,
     * while it's over the roof (or not yet back under it); else null.
     */
    roofCut() {
        const room = this.room;

        if (!room?.rock) {
            return null;
        }

        const camera = this.camera.position;
        const roof = room.roof?.(camera.x, camera.z) ?? room.ceiling;
        const above = camera.y > roof - ROOM.under + 0.05;

        return room.overRoof || above ? { low: this.focus.y + DUNGEON_VIEW.cut, top: camera.y + 0.3 } : null;
    }

    // Come in closer than a building in the way, or rise over it, whichever leaves the camera
    // further off (indoors, in closer than the walls, under the ceiling); or go back out once
    // it's not been in the way a moment (PULL.hold): quickly in, slowly out
    #clear(dt) {
        const { pitch, distance } = this.#framed();
        let pulled = 0;
        let lifted = 0;

        // (Turning: looking as far round as it'll have turned a moment on, too)
        const turned = Number.isFinite(dt) && dt > 0 && this.clearedYaw !== undefined ? Math.atan2(Math.sin(this.yaw - this.clearedYaw), Math.cos(this.yaw - this.clearedYaw)) / dt : 0;
        const ahead = Math.max(-PULL.most, Math.min(PULL.most, turned * PULL.ahead));
        const clearance = (tilt) => Math.min(this.clearance(tilt, distance), Math.abs(ahead) > 0.02 ? this.clearance(tilt, distance, this.yaw + ahead) : Infinity);

        this.clearedYaw = this.yaw;

        if (this.room) {
            pulled = distance - this.roomReach(pitch, distance);

            // (Going over the ceiling or back under it, there at once: never through it)
            const over = overCeiling(this.room, this.focus.y, pitch, distance);

            if (over !== this.room.over) {
                this.room.over = over;
                this.pulled = pulled;
            }
        } else if (this.buildings && clearance(Math.max(0, pitch)) < distance) {
            // (Looking up, the camera's no lower than level with the player: see #place)
            let best = -Infinity;

            for (let lift = 0; Math.max(0, pitch) + lift <= PULL.highest; lift += 5) {
                const room = clearance(Math.max(0, pitch) + lift);
                const reach = Math.max(PULL.least, Math.min(distance, room));
                // (Still in the building at its nearest, PULL.least: taken only if rising no
                // higher clears it. From close by, rising high over a house costs more than its
                // few metres, and it would sooner stay in the house)
                const score = reach - PULL.lift * lift - (room < PULL.least ? distance + PULL.highest * PULL.lift : 0);

                if (score > best) {
                    best = score;
                    lifted = lift;
                    pulled = distance - reach;
                }
            }
        }

        // (Going back out only once what it's to come clear of has been so a moment, since it last
        // came clear of more: till then held where it is. Not while it's catching the player up)
        const dropped = pulled < (this.pullTarget ?? pulled) - 0.01 || lifted < (this.liftTarget ?? lifted) - 0.01;
        const rushing = this.clearedAt !== undefined && Number.isFinite(dt) && dt > 0 && Math.hypot(this.focus.x - this.clearedAt.x, this.focus.z - this.clearedAt.z) / dt > PULL.fast;

        (this.clearedAt ??= new THREE.Vector3()).copy(this.focus);
        this.clearFor = rushing ? Infinity : dropped ? 0 : (this.clearFor ?? Infinity) + dt;
        this.pullTarget = pulled;
        this.liftTarget = lifted;

        const held = this.clearFor < PULL.hold;
        const toward = (from, to) => (held && to < from ? from : from + (to - from) * (1 - Math.exp(-(to > from ? PULL.in : PULL.out) * dt)));

        this.pulled = toward(this.pulled, pulled);
        this.lifted = toward(this.lifted, lifted);
    }

    /** The point to keep in view through anything in the way (the player's chest), or null. */
    setFocus(point) {
        this.subject = point ? (this.subject ?? new THREE.Vector3()).copy(point) : null;
    }

    /**
     * Whoever the player's fighting, kept in view through anything in the way too: their chest
     * (or null), and how tall they are (metres: the hole's as big); and out of doors drawn back
     * from for a big one, or one far from the player (`apart` metres: BIG_FOE), `most` times as
     * far at most.
     */
    setFoe(point, tall = 1.8, apart = 0, most = BIG_FOE.most) {
        this.foe = point ? (this.foe ?? new THREE.Vector3()).copy(point) : null;
        this.foeTall = tall;
        this.drawBack = point ? backFor(tall, apart, most) : 1;
        this.lowerBy = point && most > BIG_FOE.most ? BIG_FOE.lower : 0;
    }

    /** How many drawing buffer pixels a metre is, a metre from the camera (for sizing particles). */
    pixelsPerMetre() {
        return this.renderer.getDrawingBufferSize(_size).y / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    }

    /** Zoom in (factor < 1) or out, at once (a pinch, as the fingers go). */
    zoom(factor) {
        this.zoomTo = null;
        this.distance = Math.min(DISTANCE.most, Math.max(DISTANCE.least, this.distance * factor));
        this.#place();
    }

    /** Zoom in (factor < 1) or out, eased in over a moment as the camera's next placed (ZOOM_EASE: a wheel's notch, a zoom button). */
    zoomSmoothly(factor) {
        this.zoomTo = Math.min(DISTANCE.most, Math.max(DISTANCE.least, (this.zoomTo ?? this.distance) * factor));
    }

    /** Zoom to `distance` metres away, eased in as zoomSmoothly's (the camera put back behind the player). */
    zoomToDistance(distance) {
        this.zoomTo = Math.min(DISTANCE.most, Math.max(DISTANCE.least, distance));
    }

    #place() {
        const { focus, camera, yaw } = this;
        const asked = this.#framed();
        const distance = Math.max(Math.min(asked.distance, this.room ? ROOM.least : PULL.least), asked.distance - this.pulled);
        const looking = (Math.min(PULL.highest, asked.pitch + this.lifted) * Math.PI) / 180;
        // (Looking up, the camera comes down behind the player to just over the ground where they
        // stand, then tilts up from there)
        const floor = this.ground ? this.ground(focus.x, focus.z) : 0;
        const up = this.lookUpAt(distance, asked.pitch);
        const tilted = Math.max(looking, Math.asin(Math.max(-1, Math.min(0, (floor + CAMERA_FLOOR - focus.y - up) / distance))));
        let pitch = tilted;

        // (And it's kept over the ground behind the player all the way out, rising over a
        // hillside rather than going into it, still looking at the player; from a couple of
        // metres back, where the ground can be higher than where the player stands)
        if (this.ground) {
            let least = -1;

            for (let along = 2; along <= distance + 0.01; along += Math.max(1, distance / 8)) {
                const across = Math.cos(tilted) * along;
                const ground = this.ground(focus.x + Math.sin(yaw) * across, focus.z + Math.cos(yaw) * across);

                least = Math.max(least, (ground + CAMERA_FLOOR - focus.y - up) / along);
            }

            pitch = Math.max(pitch, Math.asin(Math.max(-1, Math.min(1, least))));
        }

        const across = Math.cos(pitch) * distance;

        camera.position.set(focus.x + Math.sin(yaw) * across, focus.y + up + Math.sin(pitch) * distance, focus.z + Math.cos(yaw) * across);
        camera.lookAt(focus.x, focus.y + up, focus.z);

        if (pitch === tilted && tilted > looking) {
            camera.rotateX(tilted - looking);
        }

        // (Its matrices made now, not only as it's drawn: what's put on the screen over the world
        // after it's placed and before it's drawn, the bars over heads above all, goes where this
        // frame's camera sees it, not where the last frame's did, a frame behind and shaking as
        // the camera turns, the more the faster: toScreen)
        camera.updateMatrixWorld();

        // The sun's shadows follow the player, a little ahead of them where more of the ground is
        // in view (the further out, the more), moved in whole shadow texels so they don't shimmer;
        // cast from the sun's way only as it's moved on in steps, so its texels stay put between
        // them (stepShadows)
        const ahead = Math.min(SHADOW_REACH / 2, distance * 0.35);

        stepShadows(this.shadowDirection, this.sunDirection);
        snapToTexels(_centre.set(focus.x - Math.sin(yaw) * ahead, focus.y, focus.z - Math.cos(yaw) * ahead), this.shadowDirection, (SHADOW_REACH * 2) / this.quality.shadows);
        this.sun.target.position.copy(_centre);
        this.sun.position.copy(_centre).addScaledVector(this.shadowDirection, 60);
    }

    /**
     * Light the scene for being indoors (`interior`: interiors3d.js's: its map's place and size,
     * its ceiling's height, its flames as lights, the way towards the sun shining in at its
     * windows; a dungeon's level's own air and the light the player carries in it, if its look
     * has them) or out (null).
     */
    setIndoors(interior) {
        const look = interior ? INDOORS : OUTDOORS;
        // (A place inside that's open to the sky, a broken tower's top: the sky over it)
        const open = Boolean(interior?.open);
        // (A floor high in a tower, open air round its walls: the sky and the land beyond seen past
        // them, from where it stands over the land: #draw)
        this.outlook = interior?.outlook ?? null;
        // (A place with its own air, closer and warmer, dust lying low in it: an ants' nest's)
        const air = interior?.air ?? null;
        const background = air?.background ?? look.background;
        const fog = air?.fog ?? look.fog;

        this.indoors = Boolean(interior);
        this.scene.background.set(open ? OUTDOORS.background : background);
        this.scene.fog.color.set(open ? OUTDOORS.background : background);

        if (interior) {
            [this.scene.fog.near, this.scene.fog.far] = fog;
        } else {
            this.#haze();
        }

        this.camera.far = interior ? fog[1] + look.clip : FAR.nearFar;
        this.camera.updateProjectionMatrix();

        this.sun.color.set(look.sun[0]);
        this.sun.intensity = look.sun[1];
        this.windowLight = Boolean(interior?.daylight);
        this.sunDirection.set(...(interior?.daylight ?? look.sunFrom)).normalize();
        this.far.sun.position.copy(this.sunDirection);
        this.scene.environment = this.environments[interior ? "indoors" : "outdoors"].texture;
        this.scene.environmentIntensity = look.environment;
        this.sky.object.visible = !interior || open || Boolean(this.outlook);
        this.horizon.near.visible = !interior;
        this.sky.setSun(this.sunDirection);

        // (Indoors no grade, the daylight at the windows as the time of day has it, and no mist but
        // the dust lying low over the floor where its air has that (fog.js MIST: from the floor,
        // under the near fog); out again, the land's look at the time of day)
        if (interior) {
            [MIST.value.x, MIST.value.y, MIST.value.z, MIST.value.w] = air?.mist ? [air.mist[0], 0, air.mist[1], 1] : [0, 0, MIST.value.z, 0];
            [GRADE.value.x, GRADE.value.y, GRADE.value.z, GRADE.value.w] = [0, 0, 0, 0];
        }

        this.#outdoors();

        // The room: its walls and ceiling for the camera, its flames lighting it (all out till
        // they flicker)
        if (interior) {
            const { origin, width, height } = interior.map;

            // (One with more flames than the list holds, a dungeon's level, lit by those nearest
            // the player: roomlight.js NEAR_FILL)
            this.room = { x0: origin[0], z0: origin[1], x1: origin[0] + width, z1: origin[1] + height, ceiling: interior.ceiling ?? 3, open: Boolean(interior.open), over: null, roof: interior.map?.dungeon && interior.roof ? roofGrid(interior.roof, origin, width, height) : null, overRoof: false, lights: interior.lights, colours: interior.lights.map(({ colour }) => new THREE.Color(colour)), strengths: [], flares: [], lamps: [], near: interior.lights.length > ROOM_LIGHTS ? [] : null, rock: rockOf(interior.map), carried: interior.carried ? { ...interior.carried, colour: new THREE.Color(interior.carried.colour) } : null };
        } else {
            this.room = null;
        }

        ROOM_LIGHT.fill.value.setRGB(0, 0, 0);

        for (const { light } of this.lamps) {
            light.intensity = 0;
        }

        ROOM_LIGHT.count.value = 0;

        this.pulled = 0;
        this.lifted = 0;
        this.#place();
    }

    /**
     * Light what's round the player out of doors by the lights near `near` (lights.js lightsOf's:
     * torches, lanterns, braziers, camp fires; and the spells' fire and flashes, `priority`d, first
     * whatever: world metres), each its own light, as strong as its fire is now (lights.js
     * lightNow: rising and falling with its flame, leaning with it, lit at night if it's lit only
     * then): the two that matter most are the view's two lamps (lighting everything fully, casting
     * shadows), each fading out towards its reach's edge so one's handed to another unseen; the
     * next nearest, up to FIRE_LIGHTS of them, light the world's materials on their own
     * (lights.js FIRE_LIGHT). `time` in seconds, the drawing's. Indoors the room's flames have the
     * lamps, and nothing's in the list.
     */
    lightNear(lights, near, time = WINDOW_LIGHT.value.z) {
        FIRE_LIGHT.count.value = 0;

        if (this.indoors) {
            return;
        }

        const lit = WINDOW_LIGHT.value.x;
        const chosen = (this.chosen ??= []);
        const pool = (this.lightPool ??= []);
        let used = 0;

        chosen.length = 0;

        // (Firelight against the dark: stronger and further at night, NIGHT_FIRE)
        const [stronger, further] = [1 + NIGHT_FIRE.strength * lit, 1 + NIGHT_FIRE.reach * lit];

        for (const light of lights) {
            // (A spell's flash, `priority`d, as bright as it's made whatever the hour)
            const [strong, far] = light.priority ? [1, 1] : [stronger, further];
            const reach = (light.reach ?? LIGHTS[light.kind]?.reach ?? 10) * far;
            const distance = Math.hypot(light.x - near.x, light.y - near.y, light.z - near.z);

            if (distance > reach * 1.5) {
                continue;
            }

            const now = lightNow(light, time, lit, (pool[used] ??= { strength: 0, colour: new THREE.Color(), x: 0, y: 0, z: 0, reach: 0, wall: 0 }));

            if (now.strength <= 0.01) {
                continue;
            }

            now.strength *= strong;
            now.reach *= far;

            used++;
            chosen.push({ light, distance, now, rank: distance - (light.priority ?? 0) * 1000 });
        }

        chosen.sort((a, b) => a.rank - b.rank);
        for (let k = 0; k < LAMPS; k++) {
            _lampFrom[k] = chosen[k]?.light ?? null;
        }

        lampShadows(this);

        this.lamps.forEach(({ light }, k) => {
            const pick = chosen[k];

            if (!pick) {
                light.intensity = 0;

                return;
            }

            const { now, distance } = pick;

            light.position.set(now.x, now.y, now.z);
            light.color.copy(now.colour);
            light.distance = now.reach;
            light.intensity = now.strength * (1 - THREE.MathUtils.smoothstep(distance, now.reach * 0.9, now.reach * 1.5));
        });

        // (The rest, nearest first, each on its own in the world's materials)
        let count = 0;

        for (let k = LAMPS; k < chosen.length && count < FIRE_LIGHTS; k++, count++) {
            const { light, now } = chosen[k];

            FIRE_LIGHT.at.value[count].set(now.x, now.y, now.z, now.reach);
            FIRE_LIGHT.colour.value[count].copy(now.colour).multiplyScalar(now.strength);
            FIRE_LIGHT.out.value[count].set(light.out?.[0] ?? 0, light.out?.[1] ?? 0, now.wall, light.out ? 1 : 0);
        }

        FIRE_LIGHT.count.value = count;
    }

    /**
     * Make the room's flames flicker, as flames do (`time` in seconds): each lighting the room,
     * the two lighting `near` most (the player: world metres) the view's lamps, lighting
     * everything else there too. Where the player carries a light (a dungeon's level's look's
     * `carried`), it's the last lamp, over them wherever they go (casting no shadows: QUALITY
     * lampShadows has only the first cast them), and the room's flames have the rest.
     */
    flicker(time, near = this.focus) {
        const room = this.room;

        if (!room) {
            return;
        }

        const carried = room.carried;
        const lamps = carried ? LAMPS - 1 : LAMPS;

        room.lights.forEach((light, k) => {
            room.strengths[k] = strengthOf(light, time, room.flares[k], WINDOW_LIGHT.value.z);
        });
        room.lamps = pickLamps(room.lights, room.strengths, near, lamps, room.lamps);
        for (let k = 0; k < LAMPS; k++) {
            _lampFrom[k] = k < lamps ? (room.lights[room.lamps[k]] ?? null) : carried;
        }

        lampShadows(this);
        if (room.near) {
            fillNear(room.lights, room.colours, room.strengths, near, ROOM_LIGHT.fill.value);
        } else {
            fillOf(room.colours, room.strengths, (room.x1 - room.x0) * (room.z1 - room.z0), ROOM_LIGHT.fill.value);
        }

        this.lamps.forEach(({ light }, k) => {
            if (k >= lamps) {
                light.intensity = carried.intensity;
                light.color.copy(carried.colour);
                light.distance = carried.distance;
                light.position.set(near.x, near.y + carried.up, near.z);

                return;
            }

            const index = room.lamps[k];
            const flame = room.lights[index];

            light.intensity = flame ? room.strengths[index] : 0;

            if (flame) {
                light.color.copy(room.colours[index]);
                light.distance = flame.distance;
                light.position.set(flame.x, flame.y, flame.z);
            }
        });

        // The rest in the list, one after another (the lamps left out); a big room's, the nearest
        // as many as it holds
        let count = 0;

        for (const k of room.near ? nearestOf(room.lights, near, room.near) : room.lights.keys()) {
            if (count >= ROOM_LIGHTS) {
                break;
            }

            if (!room.lamps.includes(k)) {
                const flame = room.lights[k];

                ROOM_LIGHT.at.value[count].set(flame.x, flame.y, flame.z, flame.distance);
                ROOM_LIGHT.colour.value[count].copy(room.colours[k]).multiplyScalar(room.strengths[k]);
                count += 1;
            }
        }

        ROOM_LIGHT.count.value = count;
    }

    /** Make one of the room's flames (the `k`th: a forge's fire) flare up, `amount` brighter, dying down over a second from `time`. */
    flare(k, amount, time) {
        if (this.room?.lights[k]) {
            this.room.flares[k] = { amount, at: time };
        }
    }

    /** The ray from the camera through a point on the screen (client pixels). */
    rayAt(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect();
        const pointer = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
        const ray = new THREE.Raycaster();

        ray.setFromCamera(pointer, this.camera);

        return ray.ray;
    }

    /**
     * The point on the ground under a point on the screen (client pixels), or null: where the ray
     * through it first meets the ground (setGround's; else the flat floor at 0).
     */
    pickGround(clientX, clientY) {
        const ray = this.rayAt(clientX, clientY);

        if (!this.ground) {
            return ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
        }

        // (Stepping along the ray until it's under the ground, finer near the camera, then
        // halving the step between the last point over it and the first under it)
        const { origin, direction } = ray;
        const below = (t) => origin.y + direction.y * t < this.ground(origin.x + direction.x * t, origin.z + direction.z * t);
        let [over, t] = [0, 0.5];

        while (t < PICK_REACH && !below(t)) {
            over = t;
            t += Math.max(0.5, t * 0.05);
        }

        if (t >= PICK_REACH) {
            return null;
        }

        for (let k = 0; k < 12; k++) {
            const middle = (over + t) / 2;

            [over, t] = below(middle) ? [over, middle] : [middle, t];
        }

        return new THREE.Vector3().copy(origin).addScaledVector(direction, t);
    }

    /**
     * Where a point in the world (metres) is on the screen, from the middle: -1 to 1 across (left
     * to right) and up (bottom to top), or null behind the camera.
     */
    fromMiddle(point) {
        const projected = _point.copy(point).project(this.camera);

        return projected.z > 1 ? null : { x: projected.x, y: projected.y };
    }

    /** Where a point in the world (metres) is on the screen, in client pixels (null behind the camera). */
    toScreen(point) {
        const projected = point.clone().project(this.camera);

        if (projected.z > 1) {
            return null;
        }

        // (Where the canvas is on the page, kept till it's resized: reading it after the page's
        // been written to, as a bar's been moved, makes the browser lay the page out again)
        this.rect ??= this.canvas.getBoundingClientRect();

        const rect = this.rect;

        return { x: rect.left + ((projected.x + 1) / 2) * rect.width, y: rect.top + ((1 - projected.y) / 2) * rect.height };
    }

    /**
     * Draw the player on the pack's paperdoll (app/pack.js dollView): the world as it was when
     * the pack opened behind it, still and dimmed (drawn once, into a picture: the world isn't drawn
     * while the pack's open), and the player alone, live, in the paperdoll's box, facing out, turned
     * by `turn` (radians).
     */
    renderPreview(element, subject, { height = 1.7, turn = 0, clip = null } = {}) {
        const renderer = this.renderer;
        const size = renderer.getDrawingBufferSize(_size);

        if (!this.frozen || this.frozen.width !== size.x || this.frozen.height !== size.y) {
            this.#freeze(size);
        }

        renderer.info.reset();
        renderer.setRenderTarget(null);
        renderer.render(this.frozen.scene, this.frozen.camera);

        const canvas = renderer.domElement.getBoundingClientRect();
        const onCanvas = (rect) => [rect.left - canvas.left, canvas.bottom - rect.bottom, rect.width, rect.height];

        // The paperdoll's box, on the canvas (as much of it as isn't scrolled out of sight)
        const box = element.getBoundingClientRect();
        const seen = clip?.getBoundingClientRect() ?? box;
        const top = Math.max(box.top, seen.top);
        const bottom = Math.min(box.bottom, seen.bottom);
        const [x, y, w, h] = onCanvas({ left: box.left, bottom, width: box.width, height: bottom - top });

        if (w < 4 || h < 4) {
            return;
        }

        // Just the player (and the lights), from in front of them
        subject.traverse((node) => node.layers.enable(PREVIEW));

        for (const light of this.frozen.lights) {
            light.layers.enable(PREVIEW);
        }

        const camera = this.previewCamera;
        const middle = subject.getWorldPosition(_point).add(_up.set(0, height * 0.52, 0));
        const facing = subject.rotation.y + turn;
        const back = (height * 0.62) / Math.tan((camera.fov * Math.PI) / 360);

        // (Framed on the whole box, even if some of it's scrolled away)
        camera.aspect = box.width / box.height;
        camera.updateProjectionMatrix();
        camera.setViewOffset(box.width, box.height, 0, top - box.top, w, h);
        camera.position.set(middle.x + Math.sin(facing) * back, middle.y + height * 0.05, middle.z + Math.cos(facing) * back);
        camera.lookAt(middle);

        const background = this.scene.background;
        const shadows = renderer.shadowMap.autoUpdate;
        // (Lit as on a fair day, whatever the time of day: indoors, by the daylight at the windows if
        // there are any)
        const lit = { colour: _colour.copy(this.sun.color), strength: this.sun.intensity, environment: this.scene.environment, exposure: renderer.toneMappingExposure };

        if (!this.indoors) {
            this.sun.color.set(OUTDOORS.sun[0]);
            this.sun.intensity = OUTDOORS.sun[1];
            this.scene.environment = this.environments.outdoors.texture;
        } else if (this.windowLight) {
            this.sun.intensity = INDOORS.sun[1];
        }

        renderer.toneMappingExposure = EXPOSURE;
        this.scene.background = PREVIEW_BACKGROUND;
        renderer.shadowMap.autoUpdate = false;
        renderer.setScissorTest(true);
        renderer.setScissor(x, y, w, h);
        renderer.setViewport(x, y, w, h);
        this.#updateShown();
        renderer.render(this.scene, camera);
        renderer.setScissorTest(false);
        camera.clearViewOffset();
        renderer.setViewport(0, 0, canvas.width, canvas.height);
        renderer.shadowMap.autoUpdate = shadows;
        this.scene.background = background;
        this.sun.color.copy(lit.colour);
        this.sun.intensity = lit.strength;
        this.scene.environment = lit.environment;
        renderer.toneMappingExposure = lit.exposure;
    }

    /**
     * A portrait of someone (`subject`: their object; `tall` metres; facing `facing` radians, as
     * the object's turned), head and shoulders from in front of them (or, `whole`, a creature not
     * shaped as a person, all of it, from a little to its side), alone on the paperdoll's dark
     * (LIKENESS): drawn once into a picture of its own and read back, `size` pixels square, toned
     * `bright` times as bright as the screen; lit as it is where it stands, or (`fair`) as on a fair
     * day, whatever the time of day, as the paperdoll is; and a creature whole framed on the ball
     * round it, or (`fit`) on all of it as it's seen from there, `fit` of the picture (a bestiary's
     * portrait: app/game.js portraitOf). Resolves with its pixels (an ImageData), or null where
     * they can't be read back.
     */
    async portrait(subject, { tall = 1.7, facing = subject.rotation.y, whole = false, size = LIKENESS.size, bright = LIKENESS.bright, fair = false, fit = null } = {}) {
        const renderer = this.renderer;
        const { layer, span, at, fov } = LIKENESS;

        // (Drawn as the screen is, untoned and linear, in a picture deep enough to tone after:
        // half floats where they can be read back, else bytes, clipped; one for each size)
        this.portraits ??= new Map();

        if (!this.portraits.has(size)) {
            const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType });
            const deep = renderer.capabilities.textureTypeReadable(THREE.HalfFloatType);
            const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 400);

            camera.layers.set(layer);
            this.portraits.set(size, { target: deep ? target : new THREE.WebGLRenderTarget(size, size), deep, camera });

            if (!deep) {
                target.dispose();
            }
        }

        const { target, deep, camera } = this.portraits.get(size);

        // (Its shaders for drawing into a picture of its own made first, in the background where
        // the browser can (KHR_parallel_shader_compile): three.js draws into one untoned and
        // linear, with a second shader for each of its materials, made as it was drawn, in the
        // middle of a fight, for each new kind of attacker. Drawn once they're ready, as it is
        // then, if it's still there)
        subject.traverse((node) => node.layers.enable(layer));
        this.#lights().forEach((light) => light.layers.enable(layer));
        renderer.setRenderTarget(target);

        const making = [...renderer.compile(subject, camera, this.scene)].map((material) => renderer.properties.get(material).currentProgram);
        const gl = renderer.getContext();
        const until = performance.now() + LIKENESS.patience;

        renderer.setRenderTarget(null);

        // (Sent on to be made, which the browser may not do till it's told: nothing drawn
        // meanwhile, they'd wait. Drawn after `patience` ms whatever, made then if they must be)
        gl.flush();

        while (making.some((program) => program && !program.isReady()) && performance.now() < until) {
            await new Promise((resolve) => setTimeout(resolve, 16));
            gl.flush();
        }

        if (!subject.parent) {
            subject.traverse((node) => node.layers.disable(layer));

            return null;
        }

        // (A creature's whole: as far as its parts reach, each as it was made, where it is; not
        // Box3.setFromObject, which takes a skinned part's bones' reach as it's posed and then
        // moves that where the part is again, far off)
        const box = _likeness.makeEmpty();

        if (whole) {
            subject.updateMatrixWorld(true);
            subject[fit ? "traverseVisible" : "traverse"]((node) => {
                if (node.visible && node.geometry) {
                    // (Framed on all of it, `fit`: what's shown of it, a skinned part as it's
                    // posed, not as it was made, which may be far bigger)
                    if (fit && node.isSkinnedMesh) {
                        node.computeBoundingBox();
                        box.union(_likenessPart.copy(node.boundingBox).applyMatrix4(node.matrixWorld));

                        return;
                    }

                    node.geometry.boundingBox ?? node.geometry.computeBoundingBox();
                    box.union(_likenessPart.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld));
                }
            });
        }

        if (!box.isEmpty() && fit) {
            // (Near enough that every corner of the box round it is within `fit` of the picture,
            // across and up, seen from where the camera looks from: its way round and a little above)
            const middle = box.getCenter(_point);
            const way = facing + LIKENESS.aside;
            const ahead = _fitAhead.set(-Math.sin(way), -0.25, -Math.cos(way)).normalize();
            const across = _fitAcross.crossVectors(ahead, _fitUp.set(0, 1, 0)).normalize();
            const up = _fitUp.crossVectors(across, ahead);
            const reach = Math.tan((fov * Math.PI) / 360) * fit;
            let back = 0;

            for (let k = 0; k < 8; k++) {
                const corner = _fitCorner.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).sub(middle);

                back = Math.max(back, corner.dot(ahead) + Math.abs(corner.dot(across)) / reach, corner.dot(ahead) + Math.abs(corner.dot(up)) / reach);
            }

            camera.position.copy(middle).addScaledVector(ahead, -back);
            camera.lookAt(middle);
        } else if (!box.isEmpty()) {
            const middle = box.getCenter(_point);
            const back = box.getSize(_up).length() / 2 / LIKENESS.snug / Math.sin((fov * Math.PI) / 360);
            const way = facing + LIKENESS.aside;

            camera.position.set(middle.x + Math.sin(way) * back, middle.y + back * 0.25, middle.z + Math.cos(way) * back);
            camera.lookAt(middle);
        } else {
            const middle = subject.getWorldPosition(_point).add(_up.set(0, tall * at, 0));
            const back = (tall * span) / 2 / Math.tan((fov * Math.PI) / 360);

            camera.position.set(middle.x + Math.sin(facing) * back, middle.y + tall * 0.04, middle.z + Math.cos(facing) * back);
            camera.lookAt(middle);
        }

        subject.traverse((node) => node.layers.enable(layer));
        this.#lights().forEach((light) => light.layers.enable(layer));

        const background = this.scene.background;
        const shadows = renderer.shadowMap.autoUpdate;
        // (Lit as on a fair day, `fair`, as the paperdoll is: the sun's and the sky's light as they
        // are out of doors at noon, and the screen's exposure)
        const lit = fair ? { colour: _colour.copy(this.sun.color), strength: this.sun.intensity, environment: this.scene.environment, exposure: renderer.toneMappingExposure } : null;

        if (lit) {
            this.sun.color.set(OUTDOORS.sun[0]);
            this.sun.intensity = OUTDOORS.sun[1];
            this.scene.environment = this.environments?.outdoors.texture ?? this.scene.environment;
            renderer.toneMappingExposure = EXPOSURE;
        }

        const exposure = renderer.toneMappingExposure;

        this.scene.background = PREVIEW_BACKGROUND;
        renderer.shadowMap.autoUpdate = false;
        subject.updateMatrixWorld(true);
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(this.scene, camera);
        renderer.setRenderTarget(null);
        renderer.shadowMap.autoUpdate = shadows;
        this.scene.background = background;
        subject.traverse((node) => node.layers.disable(layer));

        if (lit) {
            this.sun.color.copy(lit.colour);
            this.sun.intensity = lit.strength;
            this.scene.environment = lit.environment;
            renderer.toneMappingExposure = lit.exposure;
        }

        const read = deep ? new Uint16Array(size * size * 4) : new Uint8Array(size * size * 4);

        try {
            await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size, read);
        } catch {
            return null;
        }

        // (Toned and turned the right way up: read from the bottom row)
        const pixels = new ImageData(size, size);
        const linear = (k) => (deep ? THREE.DataUtils.fromHalfFloat(read[k]) : read[k] / 255);

        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const from = ((size - 1 - y) * size + x) * 4;
                const [r, g, b] = toneOf(linear(from), linear(from + 1), linear(from + 2), exposure * bright);

                pixels.data.set([r, g, b, 255], (y * size + x) * 4);
            }
        }

        return pixels;
    }

    // The world drawn once, onto the screen as every frame is, and copied into a picture to show
    // behind the pack, still and dimmed. (Not drawn into a picture of its own: three.js draws into
    // one untoned and linear, with a shader of its own for every material, so every one in sight
    // had a second made, all in that one frame: 40 at a town's gate, more than an iPhone could
    // take as the pack opened, the page lost)
    #freeze(size) {
        this.#thaw();
        Steps.begun?.("the world drawn behind the pack");

        const picture = new THREE.FramebufferTexture(size.x, size.y);
        const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { picture: { value: picture }, dim: { value: FROZEN_DIM } }, vertexShader: FROZEN_VERTEX, fragmentShader: FROZEN_FRAGMENT, depthTest: false, depthWrite: false, toneMapped: false }));
        const scene = new THREE.Scene();

        this.#cutAway(0);
        this.sky.update(this.camera, performance.now() / 1000);
        this.renderer.setRenderTarget(null);
        this.#updateShown();
        this.#draw(this.camera);
        this.renderer.copyFramebufferToTexture(picture);
        scene.add(quad);
        this.frozen = { picture, scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), width: size.x, height: size.y, lights: this.#lights() };
    }

    // The scene's lights (the sun, the lamps, any another hand's put in it), kept: sceneLights
    #lights() {
        this.lightsKept = sceneLights(this.scene, this.lightsKept);

        return this.lightsKept.lights;
    }

    // The picture of the world let go (the pack closed)
    #thaw() {
        if (this.frozen) {
            this.frozen.picture.dispose();
            this.frozen.scene.children[0].geometry.dispose();
            this.frozen.scene.children[0].material.dispose();
            this.frozen = null;
        }
    }

    render(scene = this.scene, camera = this.camera) {
        this.#thaw();

        const now = performance.now();
        const dt = Math.min(0.1, (now - this.lastRender) / 1000);

        this.lastRender = now;

        if (scene === this.scene) {
            this.#cutAway(dt);
            this.sky.update(camera, now / 1000);
            WINDOW_LIGHT.value.z = (now / 1000) % 1000;
            this.#updateShown();
            lampShadowsDrawn(this);
        }

        const timing = this.timingGpu && scene === this.scene;

        // (Whose shadows may be seen: from where the camera looks this frame, the sun's light
        // coming down as it does)
        if (scene === this.scene) {
            camera.updateMatrixWorld();
            setShadowView(camera, _down.subVectors(this.sun.target.position, this.sun.position));
        } else {
            setShadowView(null);
        }

        this.renderer.info.reset();

        if (timing) {
            this.gpuTimer.begin();
        }

        if (scene === this.scene) {
            this.#draw(camera);
            // (The next of what's newly built given to the graphics card, wherever the camera
            // looks: drawn once in a pass of its own, sending.js, which is none of what the frame
            // draws and no pixel of its picture)
            this.sentAhead += sendSome(this.renderer, scene, () => this.#lights());
        } else {
            this.renderer.render(scene, camera);
        }

        if (timing) {
            this.gpuTimer.end();
        }

        if (scene === this.scene && camera === this.camera) {
            this.frustum ??= new THREE.Frustum();
            this.frustum.setFromProjectionMatrix(_viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
        }
    }

    // The world drawn as `camera` sees it: outdoors what's far first (with a camera of its own,
    // where `camera` is), then, its depths forgotten, what's near over it
    #draw(camera) {
        const renderer = this.renderer;

        if (this.indoors && !this.outlook) {
            renderer.render(this.scene, camera);

            return;
        }

        const far = this.far.camera;

        far.position.copy(camera.position);
        far.quaternion.copy(camera.quaternion);

        // (Indoors on a floor high in a tower: the sky and the land seen from where it stands over
        // them, turned as it is (core/scenery.js keepOutlook), in the open air's haze, not its own
        // fog; and the tower's own walls not drawn round it, landmarkdress.js hollowed)
        const fog = this.scene.fog;
        const kept = this.indoors ? [fog.near, fog.far, _fogColour.copy(fog.color)] : null;

        if (kept) {
            const { pivot, at, y, turn } = this.outlook;

            // (Turned round the upright as three.js's makeRotationY turns, from its cos and sin)
            _outlook.set(turn[0], 0, turn[1], at[0], 0, 1, 0, y, -turn[1], 0, turn[0], at[1], 0, 0, 0, 1).multiply(_pivot.makeTranslation(-pivot[0], 0, -pivot[1]));
            _seen.multiplyMatrices(_outlook, camera.matrixWorld).decompose(far.position, far.quaternion, _scale);
            hollowed(this.outlook.hollow);
            this.sky.object.position.copy(far.position);
            this.sky.object.updateMatrix();
            [fog.near, fog.far] = this.seesFar ? [OUTDOORS.haze, farReach(this.quality.far)] : OUTDOORS.fog;
            fog.color.copy(this.far.scene.background);
        }

        if (far.fov !== camera.fov || far.aspect !== camera.aspect) {
            far.fov = camera.fov;
            far.aspect = camera.aspect;
            far.updateProjectionMatrix();
        }

        far.updateMatrixWorld();
        renderer.render(this.far.scene, far);

        if (kept) {
            [fog.near, fog.far] = kept;
            fog.color.copy(kept[2]);
            hollowed(null);
        }

        // (A scene's colour behind it clears what's drawn, however it's asked: none for the near)
        const background = this.scene.background;

        this.scene.background = null;
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(this.scene, camera);
        renderer.autoClear = true;
        this.scene.background = background;
    }

    /**
     * How tall something `height` metres tall standing at `position` looked when the world was
     * last drawn (drawing buffer pixels; `pixels`, pixelsPerMetre()), or 0 if it was out of view
     * (unless `anywhere`: how tall it would look, in view or not).
     */
    heightOnScreen(position, height, pixels = this.pixelsPerMetre(), { anywhere = false } = {}) {
        _sphere.center.set(position.x, position.y + height / 2, position.z);
        _sphere.radius = height * REACH_ROUND;

        if (!anywhere && this.frustum && !this.frustum.intersectsSphere(_sphere)) {
            return 0;
        }

        return (height * pixels) / Math.max(this.camera.near, _sphere.center.distanceTo(this.camera.position));
    }

    // The place in the world of everything shown worked out, as drawing would of everything
    #updateShown() {
        for (const child of this.scene.children) {
            if (child.visible) {
                child.updateMatrixWorld();
            }
        }
    }

    /**
     * Is anything on the height map (or `heights`, with `at(x, z)`) between the camera (or an `eye`:
     * a Vector3) and a point?
     */
    hidden(point, eye = this.camera.position, heights = this.occluders) {
        if (!heights) {
            return false;
        }

        _toCamera.copy(eye).sub(point);

        const away = Math.min(40, _toCamera.length());

        _toCamera.normalize();

        // Step along the line towards the camera until it's above anything that could be in the way
        // (or at the camera: what's behind it hides nothing)
        for (let distance = 0.5; distance < away; distance += 0.3) {
            _point.copy(point).addScaledVector(_toCamera, distance);

            if (_point.y > point.y + 25) {
                break;
            }

            const height = heights.at(_point.x, _point.z);

            if (height > _point.y) {
                return true;
            }
        }

        return false;
    }

    /**
     * How much of the distance it's asked to be from where it looks the camera could have, looking
     * from `yaw` (radians, as `this.yaw`) as far down as it does now (0 to 1): indoors, as the
     * room's walls, ceiling and rock let it (roomReach); in the town, before a building's in the
     * way (clearance); anywhere else, all of it.
     */
    roomAt(yaw) {
        const { pitch, distance } = this.#framed();
        const reach = this.room ? this.roomReach(pitch, distance, yaw) : this.buildings ? Math.min(distance, this.clearance(Math.max(0, pitch), distance, yaw)) : distance;

        return distance > 0 ? Math.min(1, reach / distance) : 1;
    }

    /**
     * How many of some points (Vector3s: those fighting's chests) would be hidden from the camera
     * looking from `yaw` (radians, as `this.yaw`) at where it looks now, as far off and as far down
     * as asked: out of doors, by anything on the height map; indoors, by a dungeon's rock between,
     * and as one more, where the walls or the rock would crowd the camera in to less than
     * CRAMPED of its distance. What the battle cam keeps clear of (camera.js).
     */
    hiddenFrom(yaw, points) {
        if (this.room) {
            return this.#hiddenInside(yaw, points);
        }

        if (!this.occluders) {
            return 0;
        }

        const { pitch, distance } = this.#framed();
        const tilt = (Math.max(0, pitch) * Math.PI) / 180;
        const across = Math.cos(tilt) * distance;

        const { occluders, props } = this;
        const heights = props ? { at: (x, z) => Math.max(occluders.at(x, z), props.at(x, z)) } : occluders;

        _eye.set(this.focus.x + Math.sin(yaw) * across, this.focus.y + this.lookUpAt(distance, pitch) + Math.sin(tilt) * distance, this.focus.z + Math.cos(yaw) * across);

        // (Each seen at its knees as well as its chest: a prop hides the one, a building both)
        return points.filter((point) => this.hidden(point, _eye, heights) || this.hidden(_knee.copy(point).setY(point.y - 0.6), _eye, heights)).length;
    }

    // Indoors, hiddenFrom's: crowded in by the walls or the rock, and hidden by the rock between
    #hiddenInside(yaw, points) {
        const { pitch, distance } = this.#framed();
        const reach = this.roomReach(pitch, distance, yaw);
        // (Over a dungeon's roof, its rock's cut away: it hides no one)
        const rock = this.room.overRoof ? null : this.room.rock;
        let unseen = reach < distance * CRAMPED ? 1 : 0;

        if (rock) {
            const tilt = (Math.max(0, pitch) * Math.PI) / 180;
            const across = Math.cos(tilt) * reach;
            const [ex, ez] = [this.focus.x + Math.sin(yaw) * across, this.focus.z + Math.cos(yaw) * across];

            for (const point of points) {
                const away = Math.hypot(point.x - ex, point.z - ez);

                // (Across the ground from the camera to them, a quarter metre at a time)
                for (let along = 0.25; along < away - 0.25; along += 0.25) {
                    if (rock(ex + ((point.x - ex) * along) / away, ez + ((point.z - ez) * along) / away)) {
                        unseen++;
                        break;
                    }
                }
            }
        }

        return unseen;
    }

    // Open a hole through whatever hides the player (or close it when nothing does)
    #cutAway(dt) {
        this.cut = this.#hole(this.subject, this.cut, 1, CUTAWAY.centre, CUTAWAY.radius, dt);
        this.foeCut = this.#hole(this.foe, this.foeCut, Math.max(1, this.foeTall / 1.8), CUTAWAY.foeCentre, CUTAWAY.foeRadius, dt);
    }

    // A hole round `subject` (a point, or null: its chest), opened (`cut`, 0 to 1, as it was) while
    // anything hides it, `size` times as big as a man's, into `centre` and `radius`: how far open
    // it is now
    #hole(subject, cut, size, centre, radius, dt) {
        const ground = subject && this.ground ? this.ground(subject.x, subject.z) : 0;
        const hidden = subject !== null && (this.hidden(subject) || this.hidden(_up.copy(subject).setY(ground + (subject.y - ground) * 1.6)));
        const open = cut + Math.sign((hidden ? 1 : 0) - cut) * Math.min(Math.abs((hidden ? 1 : 0) - cut), dt * CUT_SPEED);

        if (open <= 0 || !subject) {
            radius.value = 0;

            return open;
        }

        const { x: width, y: height } = this.renderer.getDrawingBufferSize(_size);
        const middle = _point.copy(subject).project(this.camera);
        const top = _up.copy(subject).setY(subject.y + 1).project(this.camera);
        const pixels = Math.abs(top.y - middle.y) * 0.5 * height;

        centre.value.set((middle.x * 0.5 + 0.5) * width, (middle.y * 0.5 + 0.5) * height, middle.z * 0.5 + 0.5);
        radius.value = pixels * CUT_SIZE * size * (0.35 + 0.65 * open);

        return open;
    }
}
