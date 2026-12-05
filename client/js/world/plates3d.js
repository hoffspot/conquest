// Name plates drawn all at once (generated/multiplayer_scaling_plan.md 5-3; docs/GAME.md *Plates
// in one draw*): the bars over the heads of the other players who are no one to the player, each
// a name and a health bar, were a piece of the page apiece, moved every frame; a hundred of them
// a hundred pieces written to a frame. Here each has a cell of one picture (its panel, its name
// and its bar's track, drawn once with the canvas's own text), and all of them are one instanced
// draw over the world: where each stands on the screen, how big, how faint and how full its bar
// is are numbers in a buffer, and the bar's fill is drawn by the shader. The page isn't touched.
// The plates of whoever is someone to the player (their party, the one they're set on, whoever's
// set on them) stay pieces of the page, with all a plate can show (app/hud.js place).

import * as THREE from "three";
import { t } from "../core/words.js";

/**
 * A plate in the batch: as big as one of the page's (`width`, `height`, CSS pixels: app/hud.js
 * PLATE_BOX, styles.css .floater), in a cell `cell` wide of a picture `atlas` pixels square, drawn
 * `sharp` times as fine; its panel's `pad` and `radius`, its name's `font` size, and its bar
 * (`bar`: its left, top, width and height in the cell, CSS pixels). `most`: how many there can be
 * (the cells there are).
 */
export const PLATES = Object.freeze({
    width: 110,
    cell: 128,
    height: 38,
    sharp: 2,
    atlas: 2048,
    pad: 7,
    radius: 10,
    font: 13,
    bar: Object.freeze({ left: 16, top: 23, width: 96, height: 10 }),
    colours: Object.freeze({ panel: "rgba(22, 18, 14, 0.86)", border: "rgba(220, 180, 106, 0.32)", name: "#f3cf82", hostile: "#f0a08c", ally: "#a6f0b2", track: "rgba(0, 0, 0, 0.45)", away: "#ffd27a" }),
    fills: Object.freeze({ full: Object.freeze(["#a3dc79", "#86c35c"]), low: Object.freeze(["#f1995f", "#e2743c"]) }),
    low: 0.3,
});

/** How many cells the picture holds across and down, and in all. */
export const PLATE_CELLS = Object.freeze({
    across: Math.floor(PLATES.atlas / (PLATES.cell * PLATES.sharp)),
    down: Math.floor(PLATES.atlas / (PLATES.height * PLATES.sharp)),
    get most() {
        return this.across * this.down;
    },
});

/**
 * Which cell of the picture each plate has (pure: no canvas): a plate keeps its cell from frame
 * to frame, and is drawn again only when what's written on it changes (`label`: everything a
 * cell shows, as one string). With every cell taken, the one longest unused is given up.
 */
export class PlateCells {
    constructor(most = PLATE_CELLS.most) {
        this.most = most;
        /** Each plate's cell: key -> { cell, label, used }. */
        this.held = new Map();
        this.free = Array.from({ length: most }, (_, k) => most - 1 - k);
        this.clock = 0;
    }

    /**
     * The cell `key`'s plate is drawn in, saying `label`: { cell, fresh } (`fresh`: to be drawn,
     * new or changed), or null with none to be had (more plates this frame than cells).
     */
    take(key, label) {
        const stamp = ++this.clock;
        const has = this.held.get(key);

        if (has) {
            const fresh = has.label !== label;

            has.label = label;
            has.used = stamp;

            return { cell: has.cell, fresh };
        }

        let cell = this.free.pop();

        if (cell === undefined) {
            let oldest = null;

            for (const [other, one] of this.held) {
                if (one.used < this.frameBegan && (!oldest || one.used < this.held.get(oldest).used)) {
                    oldest = other;
                }
            }

            if (oldest === null) {
                return null;
            }

            cell = this.held.get(oldest).cell;
            this.held.delete(oldest);
        }

        this.held.set(key, { cell, label, used: stamp });

        return { cell, fresh: true };
    }

    /** A frame begun: cells used from now on aren't given up to another this frame. */
    begin() {
        this.frameBegan = ++this.clock;
    }

    /** A plate gone: its cell free for another. */
    forget(key) {
        const has = this.held.get(key);

        if (has) {
            this.held.delete(key);
            this.free.push(has.cell);
        }
    }

    /** Every plate to be drawn again (the fonts read since they were). */
    stale() {
        for (const one of this.held.values()) {
            one.label = null;
        }
    }
}

/** Where a cell is in the picture, by its number: [across, down] (cells). */
export const cellAt = (cell) => [cell % PLATE_CELLS.across, Math.floor(cell / PLATE_CELLS.across)];

/** What's written on a plate's cell, as one string (PlateCells' `label`). */
export const plateLabel = ({ name = "", hostile = false, ally = false, away = false }) => `${hostile ? "h" : ally ? "a" : "-"}${away ? "z" : "-"}${name}`;

const VERTEX = /* glsl */ `
attribute vec4 aPlace;
attribute vec4 aLook;
uniform vec4 uRect;
uniform vec2 uSize;
uniform vec2 uCell;
varying vec2 vAt;
varying vec2 vUv;
varying vec3 vLook;

void main() {
    // (The corner: across 0 to 1, up 0 to 1; the plate stands on its point, its middle over it)
    vec2 corner = position.xy;
    vec2 px = aPlace.xy + vec2((corner.x - 0.5) * uSize.x, -corner.y * uSize.y) * aPlace.z;
    vec2 ndc = vec2((px.x - uRect.x) / uRect.z * 2.0 - 1.0, 1.0 - (px.y - uRect.y) / uRect.w * 2.0);

    vAt = vec2(corner.x, 1.0 - corner.y);
    vUv = (aLook.xy + vAt) * uCell;
    vLook = vec3(aPlace.w, aLook.z, aLook.w);
    gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uAtlas;
uniform vec2 uSize;
uniform vec4 uBar;
uniform vec3 uFull[2];
uniform vec3 uLow[2];
uniform float uLowAt;
varying vec2 vAt;
varying vec2 vUv;
varying vec3 vLook;

void main() {
    vec4 colour = texture2D(uAtlas, vUv);
    // (The bar's fill: within its track, rounded as it is, as far along as it's full)
    vec2 at = vAt * uSize - uBar.xy;
    float share = vLook.y;
    float flags = vLook.z;
    // (How far outside the track's rounded box a point is: under 0, inside it)
    vec2 mid = uBar.zw * 0.5;
    vec2 off = abs(at - mid) - mid + vec2(mid.y);
    float outside = length(max(off, 0.0)) + min(max(off.x, off.y), 0.0) - mid.y;

    if (outside < 0.0 && at.x < uBar.z * share) {
        float down = clamp(at.y / uBar.w, 0.0, 1.0);
        vec3 fill = share <= uLowAt ? mix(uLow[0], uLow[1], down) : mix(uFull[0], uFull[1], down);

        colour = vec4(fill, 1.0);
    }

    // (One the player can't act on yet: greyed)
    if (flags > 0.5) {
        float grey = dot(colour.rgb, vec3(0.2126, 0.7152, 0.0722));

        colour.rgb = mix(colour.rgb, vec3(grey), 0.9) * 0.75;
    }

    gl_FragColor = vec4(colour.rgb, colour.a * vLook.x);
    #include <colorspace_fragment>
}
`;

const linear = (hex) => new THREE.Color(hex).toArray();

/**
 * The plates drawn all at once. Each frame: `begin` (with where the canvas is on the page), `add`
 * for each plate shown, the first over the rest, then `end`.
 */
export class Plates3D {
    /**
     * @param {THREE.Scene} scene - The world's, drawn over.
     * @param {object} [options]
     * @param {string} [options.font] - The names' font family (the page's own, styles.css --font-display).
     */
    constructor(scene, { font = "Georgia, serif" } = {}) {
        const { atlas, cell, height, sharp, bar, fills, low } = PLATES;
        const most = PLATE_CELLS.most;

        this.scene = scene;
        this.font = font;
        this.cells = new PlateCells(most);
        this.canvas = document.createElement("canvas");
        this.canvas.width = this.canvas.height = atlas;
        this.context = this.canvas.getContext("2d");
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.flipY = false;
        this.texture.generateMipmaps = false;
        this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;

        const geometry = new THREE.InstancedBufferGeometry();

        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
        geometry.setIndex([0, 1, 2, 0, 2, 3]);
        this.place = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
        this.look = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
        this.place.setUsage(THREE.DynamicDrawUsage);
        this.look.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute("aPlace", this.place);
        geometry.setAttribute("aLook", this.look);
        geometry.instanceCount = 0;

        this.material = new THREE.ShaderMaterial({
            vertexShader: VERTEX,
            fragmentShader: FRAGMENT,
            uniforms: {
                uAtlas: { value: this.texture },
                uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
                uSize: { value: new THREE.Vector2(cell, height) },
                uCell: { value: new THREE.Vector2((cell * sharp) / atlas, (height * sharp) / atlas) },
                uBar: { value: new THREE.Vector4(bar.left, bar.top, bar.width, bar.height) },
                uFull: { value: fills.full.map((hex) => new THREE.Vector3(...linear(hex))) },
                uLow: { value: fills.low.map((hex) => new THREE.Vector3(...linear(hex))) },
                uLowAt: { value: low },
            },
            transparent: true,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            fog: false,
        });

        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.name = "plates";
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 100000;
        this.mesh.castShadow = this.mesh.receiveShadow = false;
        scene.add(this.mesh);

        /** How many are drawn this frame, and how many cells were drawn again (a test's to read). */
        this.count = 0;
        this.painted = 0;

        // (Names drawn before the page's fonts were read are drawn again once they are)
        globalThis.document?.fonts?.ready?.then(() => this.cells.stale());
    }

    /** A frame's plates about to be added: none yet. `rect`: where the canvas is on the page (client pixels). */
    begin(rect) {
        this.count = 0;
        this.cells.begin();
        this.material.uniforms.uRect.value.set(rect.left, rect.top, rect.width, rect.height);
    }

    /**
     * A plate shown this frame, standing on (`x`, `y`) (client pixels), `scale` of its size and as
     * faint as `opacity`, its bar `share` full, greyed if `dim`. Those added first are over those
     * added after. False with no cell to be had (it isn't drawn).
     */
    add(key, what, x, y, { scale = 1, opacity = 1, share = 1, dim = false } = {}) {
        const taken = this.count < this.cells.most ? this.cells.take(key, plateLabel(what)) : null;

        if (!taken) {
            return false;
        }

        if (taken.fresh) {
            this.#paint(taken.cell, what);
        }

        const [across, down] = cellAt(taken.cell);
        const at = this.count++ * 4;

        this.place.array.set([x, y, scale, opacity], at);
        this.look.array.set([across, down, Math.max(0, Math.min(1, share)), dim ? 1 : 0], at);

        return true;
    }

    /** The frame's plates all added: drawn from the next draw on, the first added over the rest. */
    end() {
        const count = this.count;

        // (Drawn in the buffer's order, the last over the rest: turned round)
        for (const { array } of [this.place, this.look]) {
            for (let low = 0, high = count - 1; low < high; low++, high--) {
                for (let k = 0; k < 4; k++) {
                    const kept = array[low * 4 + k];

                    array[low * 4 + k] = array[high * 4 + k];
                    array[high * 4 + k] = kept;
                }
            }
        }

        this.place.needsUpdate = this.look.needsUpdate = true;
        this.place.addUpdateRange?.(0, count * 4);
        this.look.addUpdateRange?.(0, count * 4);
        this.mesh.geometry.instanceCount = count;
        this.mesh.visible = count > 0;
    }

    /** A plate gone for good: its cell free for another. */
    forget(key) {
        this.cells.forget(key);
    }

    // A cell drawn: its panel, its name (hostile's red, an ally's green, "AFK" by one away) and
    // its bar's track; the fill is the shader's
    #paint(cell, { name = "", hostile = false, ally = false, away = false }) {
        const { cell: wide, width, height, sharp, pad, radius, font, bar, colours } = PLATES;
        const [across, down] = cellAt(cell);
        const context = this.context;

        context.save();
        context.setTransform(sharp, 0, 0, sharp, across * wide * sharp, down * height * sharp);
        context.clearRect(0, 0, wide, height);
        context.font = `600 ${font}px ${this.font}`;
        context.textBaseline = "middle";

        // (As wide as its name wants, the page's least at least, the cell at most)
        const mark = away ? ` ${t`AFK`}` : "";
        const wanted = context.measureText(name + mark).width + pad * 2 + 2;
        const panel = Math.min(wide - 1, Math.max(width, wanted));
        const left = (wide - panel) / 2;

        context.beginPath();
        context.roundRect(left + 0.5, 0.5, panel - 1, height - 1, radius);
        context.fillStyle = colours.panel;
        context.fill();
        context.strokeStyle = colours.border;
        context.lineWidth = 1;
        context.stroke();

        context.beginPath();
        context.roundRect(bar.left, bar.top, bar.width, bar.height, bar.height / 2);
        context.fillStyle = colours.track;
        context.fill();

        // (A name too long for the cell: drawn narrower)
        const room = wide - 1 - pad * 2;
        const text = context.measureText(name).width;
        const tail = mark ? context.measureText(mark).width : 0;
        const squeeze = Math.min(1, room / Math.max(1, text + tail));
        const from = wide / 2 - ((text + tail) * squeeze) / 2;

        context.fillStyle = hostile ? colours.hostile : ally ? colours.ally : colours.name;
        context.textAlign = "left";
        context.fillText(name, from, 12.5, text * squeeze);

        if (mark) {
            context.fillStyle = colours.away;
            context.font = `700 ${Math.round(font * 0.7)}px ${this.font}`;
            context.fillText(mark, from + text * squeeze, 12.5, tail * squeeze);
        }

        context.restore();
        this.texture.needsUpdate = true;
        this.painted += 1;
    }

    /** Let go of: off the scene, its picture and buffers freed. */
    dispose() {
        this.scene.remove(this.mesh);
        this.mesh.geometry.dispose();
        this.material.dispose();
        this.texture.dispose();
    }
}
