// A figure before the first arrival (generated/multiplayer_scaling_plan.md 5-12; docs/GAME.md *A
// figure before the first arrival*): the plain figures that ship with the game (client/models/
// figures/, made by scripts/build-figures.js; characters/herocrowd.js SHIPPED_FIGURES), read as
// the figures a device keeps are; what another player's drawn as with nothing else made; the
// kinds asked for ahead of need; and how the game reads and asks for them
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, it } from "node:test";
import * as THREE from "three";
import { ASSETS } from "../client/js/app/assets.js";
import { gatheredHeroes } from "../client/js/app/gathering.js";
import { folkFigureLook } from "../client/js/characters/folkcrowd.js";
import { HERO_FIGURE, heroBuild, heroFigureOf, heroFigureSpec, heroKind, heroKindsAhead, HEROES_AHEAD, heroStandIn, heroTint, SHIPPED_FIGURES } from "../client/js/characters/herocrowd.js";
import { weaponOf } from "../client/js/core/weapons.js";
import { Crowd, CROWD_KEEP, FIGURE_MOST } from "../client/js/world/crowd.js";
import { figureFrom } from "../client/js/world/figurestore.js";

const fileOf = (path) => new URL(`../client/${path}`, import.meta.url);
const bytesOf = (path) => {
    const read = readFileSync(fileOf(path));

    return read.buffer.slice(read.byteOffset, read.byteOffset + read.byteLength);
};
const heroes = gatheredHeroes(60, 4).map(({ hero }) => hero);
const game = readFileSync(new URL("../client/js/app/game.js", import.meta.url), "utf8");

describe("the plain figures that ship with the game (herocrowd.js SHIPPED_FIGURES)", () => {
    it("are one of each sex, human, at half a figure's picture on Low, in the catalog to be fetched only as wanted", () => {
        assert.deepEqual(SHIPPED_FIGURES.figures.map(({ key, sex }) => [key, sex]), [["plain:human:m", "m"], ["plain:human:f", "f"]]);
        assert.equal(SHIPPED_FIGURES.people, "human");
        assert.equal(SHIPPED_FIGURES.size, 128);

        const entry = ASSETS.models[SHIPPED_FIGURES.asset];

        assert.equal(entry.tier, "demand", "not downloaded before the game starts");
        assert.deepEqual(entry.files.map(({ path }) => path), SHIPPED_FIGURES.figures.map(({ path }) => path));
        assert.ok(entry.files.every(({ hash, bytes }) => /^[0-9a-f]{10}$/.test(hash) && bytes > 0));
    });

    it("are there, each within its size and both within the 1.2 MB the plan allows the download", () => {
        let all = 0;

        for (const { path } of SHIPPED_FIGURES.figures) {
            assert.ok(existsSync(fileOf(path)), `${path}: npm run build:figures`);

            const { size } = statSync(fileOf(path));

            assert.ok(size <= SHIPPED_FIGURES.most, `${path} is ${size} bytes`);
            all += size;
        }

        assert.ok(all <= SHIPPED_FIGURES.all, `${all} bytes together`);
        assert.equal(SHIPPED_FIGURES.all, 1.2 * 1024 * 1024);
    });

    it("each read as a figure of its kind as this code lays one out (else: npm run build:figures), with all a hero's figure does", () => {
        for (const { key, path } of SHIPPED_FIGURES.figures) {
            const figure = figureFrom(bytesOf(path), key);

            assert.equal(figure.key, key);
            assert.equal(figure.packed, true);
            assert.ok(figure.height > 1.4 && figure.height < 2.1, `${key} stands ${figure.height} m`);
            assert.ok(figure.nearIndex.count > figure.farIndex.count && figure.farIndex.count > 0);

            // (What the crowds' shader draws a figure from: world/crowd.js PACKED)
            for (const name of ["position", "normal", "uv", "crowdBones", "crowdWeights"]) {
                assert.ok(figure.geometry.attributes[name], `${key} has no ${name}`);
            }

            // (On its guard, walking and running, struck, striking, casting, falling)
            for (const move of ["guard", "walk", "run", "attack", "cast", "hit", "die"]) {
                assert.ok(figure.table[move], `${key} has no ${move}`);
            }

            assert.equal(figure.picture.image.width % SHIPPED_FIGURES.size, 0);
            assert.throws(() => figureFrom(bytesOf(path), "hero:human:m"), /not hero:human:m's/);
        }
    });

    it("given to the crowds, are drawn with at once, kept though no one's of them, and far under a figure's most", () => {
        const crowd = new Crowd(new THREE.Scene(), {}, { store: null });
        const [{ key, path }] = SHIPPED_FIGURES.figures;

        assert.equal(crowd.made(key), false);
        assert.equal(crowd.give(key, bytesOf(path)), true);
        assert.equal(crowd.made(key), true);
        assert.equal(crowd.busy, false, "nothing's made for it");
        assert.equal(crowd.give(key, bytesOf(path)), false, "once");
        assert.ok(crowd.held().each.get(key).total < FIGURE_MOST / 2);

        // (No one of its kind for longer than a made figure's kept: still there)
        const camera = new THREE.PerspectiveCamera();

        camera.updateMatrixWorld();
        crowd.draw(camera, 0, 1000);
        crowd.draw(camera, 0, 1000 + CROWD_KEEP * 3);
        assert.equal(crowd.made(key), true);

        // (Bytes that are no figure's: refused, nothing thrown)
        const warn = console.warn;

        console.warn = () => {};

        try {
            assert.equal(crowd.give("plain:human:f", new ArrayBuffer(64)), false);
            assert.equal(crowd.made("plain:human:f"), false);
        } finally {
            console.warn = warn;
        }

        crowd.dispose();
    });
});

describe("what a hero's kind's figure is made doing (herocrowd.js heroFigureSpec)", () => {
    it("is the look given on its guard bare-handed, striking so, and casting", () => {
        const figure = folkFigureLook({ people: "elf", sex: "f" });
        const blow = weaponOf(HERO_FIGURE.weapon).attacks[0];

        assert.deepEqual(heroFigureSpec(figure), { look: figure, guard: blow.animation, attack: blow, cast: HERO_FIGURE.cast });
        assert.deepEqual(HERO_FIGURE, { weapon: "gauntlets", cast: "castStun" });
    });
});

describe("a hero drawn as a plain figure shipped (herocrowd.js heroStandIn, heroFigureOf)", () => {
    const [man, woman] = SHIPPED_FIGURES.figures.map(({ key }) => key);
    const her = heroes.find((hero) => heroKind(hero) === "hero:elf:f");
    const him = heroes.find((hero) => heroKind(hero) === "hero:orc:m");

    it("only with nothing else made: of their sex, or the other with only that read", () => {
        const keys = [man, woman, "hero:elf:f", "hero:orc:m", "human:m:sword"];
        const only = (...made) => (key) => made.includes(key);

        assert.equal(heroStandIn(her, keys, only()), null, "nothing at all: their name and bar");
        assert.equal(heroStandIn(her, keys, only(man, woman)), woman);
        assert.equal(heroStandIn(him, keys, only(man, woman)), man);
        assert.equal(heroStandIn(her, keys, only(man)), man);
        assert.equal(heroStandIn(him, keys, only(woman)), woman);

        // (Anything made here is drawn before them: even a soldier of another people and sex)
        assert.equal(heroStandIn(her, keys, only(man, woman, "human:m:sword")), "human:m:sword");
        assert.equal(heroStandIn(her, keys, only(man, woman, "hero:orc:m")), "hero:orc:m");
        assert.equal(heroStandIn(her, keys, only(man, woman, "hero:elf:f")), "hero:elf:f");
    });

    it("is in their own colours and build against it: the human townsfolk's plain look", () => {
        for (const { key, sex } of SHIPPED_FIGURES.figures) {
            const figure = heroFigureOf(key);

            assert.equal(figure, folkFigureLook({ people: "human", sex }));
            assert.equal(heroTint(her, [], figure).length, heroTint(her, []).length);
            assert.equal(heroBuild(her, figure).length, 2);
        }
    });
});

describe("the figures asked for ahead of need (herocrowd.js heroKindsAhead)", () => {
    it("are the player's own people's, their own sex's first, then those of the players there, each once, a few at the most", () => {
        const own = heroes.find((hero) => heroKind(hero) === "hero:lizard:f");
        const others = ["hero:elf:m", "hero:lizard:m", "hero:elf:m", "hero:orc:f", "hero:human:m"].map((kind) => heroes.find((hero) => heroKind(hero) === kind));
        const ahead = heroKindsAhead(own, others);

        assert.equal(HEROES_AHEAD.most, 4);
        assert.deepEqual(ahead.map(({ key }) => key), ["hero:lizard:f", "hero:lizard:m", "hero:elf:m", "hero:orc:f"]);
        assert.equal(ahead[0].figure, folkFigureLook({ people: "lizard", sex: "f" }));
        assert.equal(ahead[1].figure, folkFigureLook({ people: "lizard", sex: "m" }));
        assert.deepEqual(heroKindsAhead(own, others, 8).map(({ key }) => key), ["hero:lizard:f", "hero:lizard:m", "hero:elf:m", "hero:orc:f", "hero:human:m"]);

        // (A man's people's women after his own; no one told of, none)
        assert.deepEqual(heroKindsAhead(others[0]).map(({ key }) => key), ["hero:elf:m", "hero:elf:f"]);
        assert.deepEqual(heroKindsAhead(null, [undefined, others[3]]).map(({ key }) => key), ["hero:orc:f"]);
        assert.deepEqual(heroKindsAhead(null), []);
    });
});

describe("how the game reads and asks for them (app/game.js)", () => {
    const body = (name) => {
        const from = game.indexOf(`\n    ${name}(`);

        assert.ok(from > 0, name);

        return game.slice(from, game.indexOf("\n    }\n", from));
    };

    it("asks ahead only in a world with other players in it or that can have, while they can be in crowds at all: never in a game played alone", () => {
        const ahead = body("#heroFiguresAhead");

        assert.match(ahead, /this\.othersInFull === "all" \|\| this\.#bodiesBudget\(\) === Infinity \|\| !\(this\.remote \|\| this\.hosting \|\| this\.together\)/);
        assert.match(ahead, /this\.#shippedFigures\(\);/);
        assert.match(ahead, /asked\.size >= HEROES_AHEAD\.most/);
        assert.match(ahead, /this\.crowds\.template\(key, heroFigureSpec\(figure\)\)/);
        assert.match(body("#heroRoom"), /this\.heroClock = MARSHAL\.every;\n\s+this\.#heroFiguresAhead\(\);/);
    });

    it("fetches the shipped figures by their hashes, once for the crowds, never waited on for longer than their wait", () => {
        const shipped = body("#shippedFigures");

        assert.match(shipped, /crowds\.shipping/);
        assert.match(shipped, /ASSETS\.models\[SHIPPED_FIGURES\.asset\]/);
        assert.match(shipped, /fetch\(new URL\(hashed\(file\.path, file\.hash\), page\)\.href\)/);
        assert.match(shipped, /crowds\.give\(key, await answer\.arrayBuffer\(\)\)/);
        assert.match(shipped, /Promise\.race\(\[read, new Promise\(\(resolve\) => setTimeout\(resolve, SHIPPED_FIGURES\.wait\)\)\]\)/);
        assert.equal(SHIPPED_FIGURES.wait, 3000);

        // (Only from where there are other players, or are about to be)
        assert.equal(game.split("this.#shippedFigures()").length - 1, 3);
        assert.match(body("async gather"), /if \(this\.othersInFull !== "all"\) \{\n\s+this\.crowds \?\?= new Crowd\([^\n]*\n\s+await this\.#shippedFigures\(\);/);
    });

    it("shows no arrival as a name and a bar while they're read: not mirrored till they are, with nothing else to draw them as", () => {
        const mirror = body("#mirror");

        assert.match(mirror, /this\.#shippedFigures\(\);\n[^;]*\n[^;]*\n[^;]*\n\s+if \(kind && !this\.crowds\.shipped && !this\.crowds\.made\(this\.#heroDrawnAs\(kind\)\)\) \{\n\s+continue;/);
    });
});
