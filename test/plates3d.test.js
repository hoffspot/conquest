// Name plates drawn all at once (client/js/world/plates3d.js; app/hud.js place; generated/
// multiplayer_scaling_plan.md 5-3; docs/GAME.md "Plates in one draw"): which cell of the picture
// each plate has, what's written on one, and how the HUD hands a plate to the batch without
// writing to the page
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { PLATE_BOX } from "../client/js/app/hud.js";
import { cellAt, PLATE_CELLS, PlateCells, plateLabel, PLATES } from "../client/js/world/plates3d.js";

describe("a batched plate's size and cells (plates3d.js PLATES, PLATE_CELLS)", () => {
    it("is as big as the page's own, in a cell that fits the picture, with room for a hundred and more", () => {
        assert.equal(PLATES.width, PLATE_BOX.width);
        assert.equal(PLATES.height, PLATE_BOX.height);
        assert.ok(PLATES.cell >= PLATES.width);
        assert.ok(PLATE_CELLS.across * PLATES.cell * PLATES.sharp <= PLATES.atlas);
        assert.ok(PLATE_CELLS.down * PLATES.height * PLATES.sharp <= PLATES.atlas);
        assert.equal(PLATE_CELLS.most, PLATE_CELLS.across * PLATE_CELLS.down);
        assert.ok(PLATE_CELLS.most >= 200, `${PLATE_CELLS.most} cells`);
    });

    it("has its bar inside its panel, and each cell its own place in the picture", () => {
        const { bar, cell, width, height, pad } = PLATES;
        const left = (cell - width) / 2;

        assert.ok(bar.left >= left + pad && bar.left + bar.width <= left + width - pad);
        assert.ok(bar.top + bar.height < height);
        assert.deepEqual(cellAt(0), [0, 0]);
        assert.deepEqual(cellAt(PLATE_CELLS.across), [0, 1]);
        assert.equal(new Set(Array.from({ length: PLATE_CELLS.most }, (_, k) => cellAt(k).join())).size, PLATE_CELLS.most);
        assert.ok(cellAt(PLATE_CELLS.most - 1)[1] < PLATE_CELLS.down);
    });
});

describe("which cell a plate has (PlateCells)", () => {
    it("keeps its cell from frame to frame, drawn only when new or when what's written on it changes", () => {
        const cells = new PlateCells(8);

        cells.begin();

        const first = cells.take("ada", "--Ada");

        assert.equal(first.fresh, true);
        assert.deepEqual(cells.take("bram", "--Bram").fresh, true);

        cells.begin();
        assert.deepEqual(cells.take("ada", "--Ada"), { cell: first.cell, fresh: false });
        assert.deepEqual(cells.take("ada", "-zAda"), { cell: first.cell, fresh: true });
        assert.deepEqual(cells.take("ada", "-zAda"), { cell: first.cell, fresh: false });
        assert.notEqual(cells.take("bram", "--Bram").cell, first.cell);
    });

    it("gives a hundred plates a hundred cells; one gone frees its cell; stale, every one's drawn again", () => {
        const cells = new PlateCells();
        const taken = new Set();

        cells.begin();

        for (let k = 0; k < 100; k++) {
            taken.add(cells.take(`hero-${k}`, `--Hero ${k}`).cell);
        }

        assert.equal(taken.size, 100);

        const was = cells.take("hero-7", "--Hero 7").cell;

        cells.forget("hero-7");
        cells.forget("no one");
        assert.equal(cells.take("someone new", "--New").cell, was);

        cells.stale();
        assert.equal(cells.take("hero-8", "--Hero 8").fresh, true);
        assert.equal(cells.take("hero-8", "--Hero 8").fresh, false);
    });

    it("with every cell taken, gives up the one longest unused, but none used this frame: then there's none to be had", () => {
        const cells = new PlateCells(3);

        cells.begin();

        const a = cells.take("a", "a").cell;

        cells.take("b", "b");
        cells.take("c", "c");

        // (All three used this frame: no fourth)
        assert.equal(cells.take("d", "d"), null);

        cells.begin();
        cells.take("b", "b");
        cells.take("c", "c");
        // (`a` wasn't shown this frame: its cell goes to `d`, drawn afresh)
        assert.deepEqual(cells.take("d", "d"), { cell: a, fresh: true });
        assert.equal(cells.take("a", "a"), null);
    });
});

describe("what's written on a plate (plateLabel)", () => {
    it("changes with the name, whose side they're on and whether they're away, and with nothing else", () => {
        const labels = [{ name: "Ada" }, { name: "Bram" }, { name: "Ada", hostile: true }, { name: "Ada", ally: true }, { name: "Ada", away: true }].map(plateLabel);

        assert.equal(new Set(labels).size, labels.length);
        assert.equal(plateLabel({ name: "Ada", hostile: false, ally: false, away: false, share: 0.4, scale: 2 }), plateLabel({ name: "Ada" }));
    });
});

describe("the HUD's bars and the batch (app/hud.js place; app/game.js #barsOverHeads)", () => {
    const hud = readFileSync(new URL("../client/js/app/hud.js", import.meta.url), "utf8");
    const game = readFileSync(new URL("../client/js/app/game.js", import.meta.url), "utf8");
    const main = readFileSync(new URL("../client/js/main.js", import.meta.url), "utf8");
    const plates = readFileSync(new URL("../client/js/world/plates3d.js", import.meta.url), "utf8");
    const between = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));

    it("hands over only another player's bar that's no one to the player: never the target's, the party's or an attacker's, nor one with something lingering on it", () => {
        const place = between(hud, "    place(id, point, {", "    threats(arrows) {");

        assert.match(hud, /plate\.batchable = kind === "player";/);
        assert.match(place, /if \(this\.batching && plate\.batchable && !always && id !== this\.targeted && plate\.plain !== false\) \{/);
        assert.match(between(hud, "    setAfflictions(id, ailments) {", "    setStamina(id, stamina, maxStamina) {"), /plate\.plain = ailments\.length === 0;/);
        assert.match(game, /hud\.place\(actor\.id, point, \{ scale, dim, over: place, always: standing <= STANDING\.attacker \|\| Boolean\(this\.allied\?\.has\(actor\.id\)\) \}\);/);
    });

    it("writes nothing to the page for one in the batch: its piece hidden once, its health and breath kept till it's a piece of the page again", () => {
        const place = between(hud, "    place(id, point, {", "    threats(arrows) {");
        const batched = place.slice(place.indexOf("if (this.batching && plate.batchable"), place.indexOf("if (plate.batched) {\n            this.#unbatch(plate);"));

        assert.match(batched, /if \(!plate\.batched\) \{\s+plate\.batched = true;\s+plate\.hidden = true;\s+\}/);
        assert.doesNotMatch(batched, /\.style\.|classList|textContent|setAttribute/);
        assert.match(batched, /return;\s+\}\s*$/);
        assert.match(between(hud, "    setHealth(id, hp, maxHp) {", "    setAfflictions(id, ailments) {"), /if \(plate\.batched\) \{\s+plate\.owed = \{ \.\.\.plate\.owed, health: \[hp, maxHp\] \};\s+return;/);
        assert.match(between(hud, "    setStamina(id, stamina, maxStamina) {", "    newsUnread(count) {"), /if \(plate\.batched\) \{[\s\S]+?return;\s+\}\s+this\.#setStamina\(plate, stamina, maxStamina\);/);
        assert.match(between(hud, "    #unbatch(plate) {", "    place(id, point, {"), /this\.#setBar\(plate, \.\.\.owed\.health\);/);
    });

    it("is one mesh, drawn over the world without depth, fog or tone mapping, the first placed over the rest", () => {
        assert.equal(plates.split("new THREE.Mesh(").length - 1, 1);
        assert.match(plates, /new THREE\.InstancedBufferGeometry\(\)/);
        assert.match(plates, /depthTest: false,\s+depthWrite: false,\s+toneMapped: false,\s+fog: false,/);
        assert.match(plates, /this\.mesh\.geometry\.instanceCount = count;/);
        // (No word the shading language keeps for itself as a name: `half` broke it once)
        assert.doesNotMatch(plates, /\b(vec[234]|float) (half|input|output|sample|filter|common|partition|active)\b/);
    });

    it("is made by the game when there's another player, begun and ended round the bars' placing, and let go of with them; ?plates=dom keeps every bar a piece of the page", () => {
        const bars = between(game, "    #barsOverHeads(mine) {", "    #plated = (entry) => {");

        assert.match(bars, /if \(this\.plates !== "dom" && !hud\.batch && this\.worldview\.players\.size > 1\) \{\s+hud\.batch = new Plates3D\(/);
        assert.match(bars, /hud\.placing\(this\.clock, hud\.batch && this\.plates !== "dom" \? /);
        assert.match(bars, /hud\.placed\(\);/);
        assert.match(between(hud, "    clear() {", "    #plateOf(id) {"), /this\.batch\?\.dispose\(\);\s+this\.batch = null;/);
        assert.match(between(hud, "    untrack(id) {", "    setHealth(id, hp, maxHp) {"), /this\.batch\?\.forget\(id\);/);
        assert.equal(main.split('game.plates = params.get("plates") === "dom" ? "dom" : "batch";').length - 1, 2);
    });
});
