import assert from "node:assert/strict";
import { test } from "node:test";

import { MapPatches, PATCH_BUDGET, PATCH_PIXELS, PATCH_SIZES, patchSize } from "../client/js/app/mappatches.js";

// The world map's patches (app/mappatches.js), painted here by a stand-in that says what it's asked
// for and takes `cost` ms over each
function patches({ cost = 0 } = {}) {
    const painted = [];
    let clock = 0;
    const kept = new MapPatches({
        paint: (key, size) => {
            painted.push(key);
            clock += cost;

            return { width: size, height: size };
        },
        scale: (image, size) => ({ width: size, height: size }),
        now: () => clock,
    });

    return { kept, painted };
}

const range = (from, count) => Array.from({ length: count }, (_, k) => from + k);

// Drawn again and again till there's no more to paint, `most` times at most: how many it took
function settle(kept, keys, size, most = 2000) {
    for (let k = 1; k <= most; k++) {
        if (!kept.view(keys, size)) {
            return k;
        }
    }

    return Infinity;
}

test("a patch is kept about as big as it's shown", () => {
    assert.deepEqual([1, 16, 32, 45, 46, 64, 91, 128, 512].map(patchSize), [32, 32, 32, 32, 64, 64, 64, 128, 128]);
});

test("however many chunks are in view, each is painted once, and all of them are kept", () => {
    // (Over the 240 there used to be room for, as big as each could be: they were let go of and
    // painted again for as long as the map was open, top row first)
    for (const [count, size] of [[525, 64], [525, 128], [5000, 32]]) {
        const { kept, painted } = patches();
        const keys = range(0, count);

        assert.ok(settle(kept, keys, size) <= Math.ceil(count / PATCH_BUDGET.most), `${count} at ${size}`);
        assert.equal(painted.length, count);
        assert.equal(kept.size, count);

        // Drawn again, as the map's dragged or the party goes: nothing painted
        for (let k = 0; k < 20; k++) {
            assert.equal(kept.view(keys, size), false);
        }

        assert.equal(painted.length, count);
        assert.ok(keys.every((key) => kept.get(key).width === size));
    }
});

test("they're painted in the order they're given, a few a frame, one at least however long it takes", () => {
    const quick = patches();

    assert.equal(quick.kept.view(range(0, 40).reverse(), 64), true);
    assert.deepEqual(quick.painted, range(40 - PATCH_BUDGET.most, PATCH_BUDGET.most).reverse());

    const slow = patches({ cost: PATCH_BUDGET.ms * 3 });

    slow.kept.view(range(0, 40), 64);
    assert.deepEqual(slow.painted, [0]);
});

test("zoomed in, what's kept small is shown till it's painted bigger, those with no picture first", () => {
    const { kept, painted } = patches();

    settle(kept, range(0, 20), 32);
    painted.length = 0;
    kept.view(range(0, 24), 128);

    assert.deepEqual(painted, [...range(20, 4), ...range(0, PATCH_BUDGET.most - 4)]);
    assert.ok(range(0, 24).every((key) => kept.get(key)));
    settle(kept, range(0, 24), 128);
    assert.ok(range(0, 24).every((key) => kept.get(key).width === 128));

    // Zoomed out again: nothing to paint
    painted.length = 0;
    assert.equal(kept.view(range(0, 24), 32), false);
    assert.deepEqual(painted, []);
});

test("what's out of view is made small, then let go of, to keep to the room there is; closed, to less", () => {
    const { kept } = patches();
    const most = PATCH_PIXELS.open / 128 ** 2;

    settle(kept, range(0, most), 128);
    assert.equal(kept.pixels, PATCH_PIXELS.open);
    settle(kept, range(most, 100), 128);
    assert.ok(kept.pixels <= PATCH_PIXELS.open);
    assert.equal(kept.size, most + 100);
    assert.equal(kept.get(0).width, PATCH_SIZES[0]);
    assert.equal(kept.get(most - 1).width, 128);
    assert.ok(range(most, 100).every((key) => kept.get(key).width === 128));

    // Dragged on and on: no more than there's room for
    for (let k = 0; k < 40; k++) {
        settle(kept, range(1000 + k * 100, 100), 128);
        assert.ok(kept.pixels <= PATCH_PIXELS.open);
    }

    kept.rest();
    assert.ok(kept.pixels <= PATCH_PIXELS.resting);
    assert.ok(kept.size > 100);
    assert.ok(kept.get(4999));
    assert.equal(kept.pixels, range(0, 6000).reduce((sum, key) => sum + (kept.get(key)?.width ?? 0) ** 2, 0));
    kept.clear();
    assert.equal(kept.pixels + kept.size, 0);
});
