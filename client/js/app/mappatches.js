// The world map's patches (app/worldmap.js): each chunk the player's been in as the minimap paints
// it, kept as big as it's shown. Every one in view is painted once and kept while it's in view,
// however many there are: far out there are hundreds, too many to keep each as big as it's shown
// near, so they're kept small.
//
// (They were all kept big, and only the last 240 of them. With more than that in view, each frame
// painted a few more and let go of the few drawn first, the top rows: so it never finished, and a
// band of missing chunks rolled down the map, over and over, for as long as it was open.)

// How big a patch may be kept (pixels across), and how much smaller than it's shown it may be
export const PATCH_SIZES = Object.freeze([32, 64, 128]);
const SOFTEST = 0.7;

// How many are painted a frame at most, and for how long (ms; one at least)
export const PATCH_BUDGET = Object.freeze({ most: 12, ms: 10 });

// How many pixels of them are kept while the map's open, whatever's out of view smaller and then
// let go of to keep to it (what's in view is always kept); and while it's closed
export const PATCH_PIXELS = Object.freeze({ open: 240 * 128 * 128, resting: 48 * 128 * 128 });

/** How big a patch is kept (pixels across) shown `across` pixels of the screen wide. */
export function patchSize(across) {
    return PATCH_SIZES.find((size) => size >= across * SOFTEST) ?? PATCH_SIZES.at(-1);
}

export class MapPatches {
    #kept = new Map();
    #paint;
    #scale;
    #now;

    /**
     * @param {object} how
     * @param {(key: number, size: number) => { width: number }} how.paint - A chunk's picture
     *     painted, `size` pixels across.
     * @param {(image: { width: number }, size: number) => { width: number }} how.scale - A picture
     *     the same, `size` pixels across.
     * @param {() => number} [how.now] - The time (ms).
     */
    constructor({ paint, scale, now = () => performance.now() }) {
        this.#paint = paint;
        this.#scale = scale;
        this.#now = now;

        /** How many pixels are kept. */
        this.pixels = 0;
    }

    /** How many are kept. */
    get size() {
        return this.#kept.size;
    }

    /** A chunk's picture, or undefined if it isn't kept. */
    get(key) {
        return this.#kept.get(key);
    }

    /**
     * What's in view (`keys`, the most wanted first), each to be `size` pixels across at least: a
     * few of those that aren't are painted, those with no picture at all first. Returns whether
     * there are more to paint: call it again next frame.
     */
    view(keys, size) {
        const missing = keys.filter((key) => !this.#kept.has(key));
        const wanted = [...missing, ...keys.filter((key) => this.#kept.get(key)?.width < size)];
        const began = this.#now();
        let painted = 0;

        while (painted < wanted.length && painted < PATCH_BUDGET.most && (!painted || this.#now() - began < PATCH_BUDGET.ms)) {
            this.#keep(wanted[painted], this.#paint(wanted[painted], size));
            painted++;
        }

        // (The last in view the last let go of)
        for (const key of keys) {
            const image = this.#kept.get(key);

            if (image) {
                this.#kept.delete(key);
                this.#kept.set(key, image);
            }
        }

        this.#trim(PATCH_PIXELS.open, new Set(keys), size);

        return painted < wanted.length;
    }

    /** Closed: only so much kept, the latest in view of them. */
    rest() {
        this.#trim(PATCH_PIXELS.resting, new Set(), PATCH_SIZES[0]);
    }

    clear() {
        this.#kept.clear();
        this.pixels = 0;
    }

    #keep(key, image) {
        this.pixels += image.width ** 2 - (this.#kept.get(key)?.width ?? 0) ** 2;
        this.#kept.set(key, image);
    }

    // Down to `most` pixels: those out of view made small, the longest out of view first; then
    // those in view no bigger than they're shown (`size`); then those out of view let go of
    #trim(most, inView, size) {
        const smaller = (key, to) => {
            const image = this.#kept.get(key);

            if (image.width > to) {
                this.#keep(key, this.#scale(image, to));
            }
        };
        const away = [];

        if (this.pixels <= most) {
            return;
        }

        for (const key of this.#kept.keys()) {
            if (!inView.has(key)) {
                away.push(key);
            }
        }

        for (const [keys, change] of [
            [away, (key) => smaller(key, PATCH_SIZES[0])],
            [inView, (key) => this.#kept.has(key) && smaller(key, size)],
            [away, (key) => {
                this.pixels -= this.#kept.get(key).width ** 2;
                this.#kept.delete(key);
            }],
        ]) {
            for (const key of keys) {
                if (this.pixels <= most) {
                    return;
                }

                change(key);
            }
        }
    }
}
