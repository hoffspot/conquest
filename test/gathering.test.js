// The crowd harness (client/js/app/gathering.js; generated/multiplayer_scaling_plan.md 5-1;
// docs/GAME.md "A crowd of heroes"): scripted heroes of mixed peoples and gear, the same every
// time for a seed, joined to a world played alone as players, walked about near its player, and
// sent away again with nothing of them kept
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GATHERED_PEOPLES, gatheredHeroes, Gathering, GATHERING } from "../client/js/app/gathering.js";
import { HERO_PEOPLES } from "../client/js/app/hero-basics.js";
import { STEP_MS } from "../client/js/core/battle.js";
import { GEAR, SLOT_IDS } from "../client/js/core/gear.js";
import { HOST_PLAYER, Host } from "../client/js/core/host.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { STARTING_WEAPONS } from "../client/js/core/weapons.js";

const HERO = Object.freeze({ name: "Ada", shape: {}, look: {}, weapon: "sword", boots: false });

function hosted() {
    const host = new Host(buildWorld(1), { populate: false });

    host.join({ id: HOST_PLAYER, hero: { ...HERO } });

    return host;
}

function run(host, ms) {
    for (let t = 0; t < ms; t += STEP_MS) {
        host.advance(STEP_MS);
    }
}

describe("the crowd harness's heroes (app/gathering.js gatheredHeroes)", () => {
    it("are the same every time for a seed, and others for another; one's the same whoever's made with it", () => {
        assert.deepEqual(gatheredHeroes(12, 7), gatheredHeroes(12, 7));
        assert.notDeepEqual(gatheredHeroes(12, 7), gatheredHeroes(12, 8));
        assert.deepEqual(gatheredHeroes(4, 7, { from: 8 }), gatheredHeroes(12, 7).slice(8));
    });

    it("are of every people a hero can be, in turn, or only of those said; each with an id of the harness's, a name and a body of its people's", () => {
        const heroes = gatheredHeroes(60, 1);

        assert.deepEqual(GATHERED_PEOPLES, HERO_PEOPLES.map(({ id }) => id));
        assert.deepEqual(heroes.map(({ id }) => id), Array.from({ length: 60 }, (_, k) => `${GATHERING.prefix}${k + 1}`));

        for (const people of GATHERED_PEOPLES) {
            assert.equal(heroes.filter(({ hero }) => hero.race === people).length, 60 / GATHERED_PEOPLES.length, people);
        }

        for (const { hero } of heroes) {
            assert.ok(hero.name.length > 0);
            assert.equal(typeof hero.shape.macro.gender, "number");
            assert.ok(hero.look.skin && hero.look.eyes && hero.look.hair);
            assert.ok(Array.isArray(hero.parts));
        }

        assert.ok(new Set(heroes.map(({ hero }) => hero.name)).size > 20);
        assert.deepEqual([...new Set(gatheredHeroes(9, 1, { peoples: ["elf", "cat"] }).map(({ hero }) => hero.race))], ["elf", "cat"]);
        assert.deepEqual([...new Set(gatheredHeroes(3, 1, { peoples: [] }).map(({ hero }) => hero.race))], ["human"]);
    });

    it("carry each weapon a character can start with, and wear pieces that go where they're worn, some fine, not all alike", () => {
        const heroes = gatheredHeroes(120, 3);
        const outfits = new Set();
        const qualities = new Set();

        assert.deepEqual([...new Set(heroes.map(({ hero }) => hero.weapon))].sort(), [...STARTING_WEAPONS].sort());

        for (const { hero, progress: { gear } } of heroes) {
            assert.deepEqual(Object.keys(gear), SLOT_IDS);

            for (const [slot, piece] of Object.entries(gear)) {
                if (piece) {
                    assert.ok(GEAR[piece.id], piece.id);
                    assert.equal(GEAR[piece.id].slot, slot === "ring1" || slot === "ring2" ? "ring" : slot, `${piece.id} in ${slot}`);
                    qualities.add(piece.quality ?? "common");
                }
            }

            // (One who fights in spiked boots alone has them on still, and nothing in hand)
            if (hero.weapon === "boots") {
                assert.equal(gear.boots.id, "boots");
                assert.equal(gear.mainHand, null);
                assert.equal(hero.boots, true);
            } else {
                assert.equal(gear.mainHand.id, hero.weapon);
            }

            outfits.add(SLOT_IDS.map((slot) => gear[slot]?.id ?? "-").join(" "));
        }

        assert.ok(outfits.size > 60, `${outfits.size} outfits`);
        assert.ok(["common", "fine", "masterwork", "rare"].every((quality) => qualities.has(quality)));
    });
});

describe("a gathering in a world played alone (app/gathering.js Gathering)", () => {
    it("joins its heroes as players near the player, each with what it was made with on; more are others, numbered on", () => {
        const host = hosted();
        const me = host.battle.actor(HOST_PLAYER);
        const gathering = new Gathering(host, { seed: 5 });

        assert.equal(gathering.add(25, { square: me.square, map: me.map }), 25);
        assert.equal(gathering.size, 25);
        assert.equal(host.players.size, 26);

        const made = gatheredHeroes(25, 5);

        for (const { id, hero, progress } of made) {
            const player = host.players.get(id);
            const actor = host.battle.actor(id);

            assert.equal(actor.kind, "player");
            assert.equal(actor.map, me.map);
            assert.equal(player.realm, hero.race);
            assert.equal(player.hero.weapon, hero.weapon);
            assert.equal(player.progress.gear.chest?.id ?? null, progress.gear.chest?.id ?? null);
            assert.ok(Math.abs(actor.square[0] - me.square[0]) <= GATHERING.near + 8 && Math.abs(actor.square[1] - me.square[1]) <= GATHERING.near + 8, `${id} at ${actor.square}`);
            assert.ok(gathering.has(id));
        }

        // (No two on one square)
        assert.equal(new Set([...host.players.keys()].map((id) => host.battle.actor(id).square.join())).size, 26);
        assert.equal(gathering.has(HOST_PLAYER), false);

        assert.equal(gathering.add(5, { square: me.square, map: me.map }), 5);
        assert.equal(host.players.size, 31);
        assert.deepEqual(host.players.get(`${GATHERING.prefix}30`).hero.name, gatheredHeroes(30, 5)[29].hero.name);
    });

    it("walks them about: each told somewhere new near the player as it's due, so in a while most have moved, and no one's marked away", () => {
        const host = hosted();
        const me = host.battle.actor(HOST_PLAYER);
        const gathering = new Gathering(host, { seed: 2 });

        gathering.add(20, { square: me.square, map: me.map });

        const began = new Map([...gathering.due.keys()].map((id) => [id, [...host.battle.actor(id).square]]));
        let told = 0;

        for (let t = 0; t < 30000; t += 500) {
            told += gathering.step({ square: me.square, map: me.map });
            run(host, 500);
        }

        const moved = [...began].filter(([id, [x, y]]) => host.battle.actor(id).square[0] !== x || host.battle.actor(id).square[1] !== y).length;

        // (Each due two or three times in half a minute)
        assert.ok(told >= 20, `${told} told`);
        assert.ok(moved >= 12, `${moved} moved`);

        for (const id of began.keys()) {
            const actor = host.battle.actor(id);

            assert.ok(Math.abs(actor.square[0] - me.square[0]) <= GATHERING.roam + GATHERING.near + 8 && Math.abs(actor.square[1] - me.square[1]) <= GATHERING.roam + GATHERING.near + 8, `${id} at ${actor.square}`);
            assert.equal(host.players.get(id).away, false);
        }

        // (Not due: no one's told)
        gathering.step({ square: me.square, map: me.map });
        assert.equal(gathering.step({ square: me.square, map: me.map }), 0);
        // (The player somewhere else, inside: those out in the world left be)
        run(host, GATHERING.every + GATHERING.spread);
        assert.equal(gathering.step({ square: me.square, map: "somewhere" }), 0);
    });

    it("sends them all away: out of the world, the player alone in it again, and the same heroes never come twice", () => {
        const host = hosted();
        const me = host.battle.actor(HOST_PLAYER);
        const gathering = new Gathering(host, { seed: 2 });

        gathering.add(10, { square: me.square, map: me.map });
        assert.equal(gathering.dismiss(), 10);
        assert.equal(gathering.size, 0);
        assert.deepEqual([...host.players.keys()], [HOST_PLAYER]);
        assert.equal(host.battle.actors.filter(({ kind }) => kind === "player").length, 1);
        assert.equal(gathering.dismiss(), 0);

        gathering.add(2, { square: me.square, map: me.map });
        assert.deepEqual([...host.players.keys()], [HOST_PLAYER, `${GATHERING.prefix}11`, `${GATHERING.prefix}12`]);
    });
});

describe("the crowd harness in the game (app/game.js gather; main.js ?crowd)", () => {
    const game = readFileSync(new URL("../client/js/app/game.js", import.meta.url), "utf8");
    const main = readFileSync(new URL("../client/js/main.js", import.meta.url), "utf8");
    const debug = readFileSync(new URL("../client/js/app/debug.js", import.meta.url), "utf8");

    it("is refused joined or hosting, read only when asked for, capped on a touch screen, and sent away when the world's opened to others", () => {
        const gather = game.slice(game.indexOf("    async gather(count, { peoples: of = null, casting = false } = {}) {"), game.indexOf("    // The crowd harness's heroes walked about"));
        const gathered = game.slice(game.indexOf("    #gathered() {"), game.indexOf("    fieldBattle(size) {"));

        assert.match(gather, /if \(this\.remote \|\| this\.hosting \|\| this\.together\) \{\s+this\.hud\.message\(/);
        assert.match(gather, /await import\("\.\/gathering\.js"\)/);
        assert.match(gather, /\(pointer: coarse\)"\)\.matches \? GATHERING\.touch : GATHERING\.most/);
        assert.match(gathered, /if \(this\.hosting \|\| this\.together\) \{\s+this\.gathering\.dismiss\(\);/);
        assert.doesNotMatch(game, /^import .*gathering\.js/m);
        // (A phone's past its 25 in full drawn in their peoples' crowds: the plan's 5-2)
        assert.equal(GATHERING.touch, 100);
        assert.ok(GATHERING.most >= 100);
    });

    it("is asked for by ?crowd= beside the quick start alone, and by the debug overlay's Crowd of heroes", () => {
        assert.match(main, /let gatherAsked = params\.has\("play"\) && params\.has\("crowd"\);/);
        assert.match(main, /hostIfAsked\(game, save\);\n {4}gatherIfAsked\(game\);/);
        assert.match(debug, /"Crowd of heroes", heroes, gather, ungather\)/);
        assert.match(debug, /this\.game\?\.gather\(Number\(heroes\.value\)\)/);
    });
});
