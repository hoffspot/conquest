// Other players' heroes in crowds (client/js/characters/herocrowd.js; app/game.js #heroRoom;
// generated/multiplayer_scaling_plan.md 5-2; docs/CHARACTERS.md "Other players in crowds"): a
// figure for each people and sex, the townsfolk's, each hero in their own colours and build; and
// how the game shares the bodies' budget with them
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { gatheredHeroes } from "../client/js/app/gathering.js";
import { HERO_PEOPLES } from "../client/js/app/hero-basics.js";
import { FOLK_BUILD, folkFigureLook } from "../client/js/characters/folkcrowd.js";
import { heroBuild, heroFigureLook, heroKind, heroPeople, heroSex, heroTint } from "../client/js/characters/herocrowd.js";

const heroes = gatheredHeroes(60, 4).map(({ hero }) => hero);

describe("a hero's kind of crowd (herocrowd.js heroKind)", () => {
    it("is their people's and their sex's: twelve kinds for the six peoples, however many heroes", () => {
        const kinds = new Set(heroes.map(heroKind));

        assert.equal(kinds.size, HERO_PEOPLES.length * 2);

        for (const { id } of HERO_PEOPLES) {
            assert.ok(kinds.has(`hero:${id}:m`) && kinds.has(`hero:${id}:f`), id);
        }

        for (const hero of heroes) {
            assert.equal(heroKind(hero), `hero:${hero.race}:${hero.shape.macro.gender < 0.5 ? "f" : "m"}`);
        }
    });

    it("takes one barely told of as a human man, and a people the crowds don't know as human", () => {
        assert.equal(heroKind({ name: "Ada", shape: {}, look: {} }), "hero:human:m");
        assert.equal(heroKind(undefined), "hero:human:m");
        assert.equal(heroPeople({ race: "dragon" }), "human");
        assert.equal(heroSex({ shape: { macro: { gender: 0.2 } } }), "f");
    });

    it("is made from the figure their people's townsfolk are: plain and light, nothing in hand", () => {
        for (const hero of heroes.slice(0, 12)) {
            assert.equal(heroFigureLook(hero), folkFigureLook({ people: hero.race, sex: heroSex(hero) }));
        }
    });
});

describe("a hero's own colours and build in their crowd (heroTint, heroBuild)", () => {
    it("dyes four parts, each a colour over the figure's lightness there, and tells heroes of one kind apart", () => {
        const humans = heroes.filter((hero) => heroKind(hero) === "hero:human:m");
        const tints = new Set(humans.map((hero) => [...heroTint(hero, ["shirt", "trousers"])].map((v) => v.toFixed(3)).join()));

        assert.ok(humans.length >= 3);
        assert.ok(tints.size >= 2, `${tints.size} tints`);

        for (const hero of heroes) {
            const tint = heroTint(hero, ["shirt", "trousers", "boots"]);

            assert.equal(tint.length, 16);
            assert.ok([...tint].every(Number.isFinite));
            // (Their skin and their hair are always dyed)
            assert.equal(tint[3], 1);
            assert.equal(tint[15], 1);
        }
    });

    it("goes by what they wear: another shirt, another colour above the hips; nothing known worn, their skin's", () => {
        const [hero] = heroes;
        const bare = heroTint(hero, []);

        assert.notDeepEqual([...heroTint(hero, ["shirt", "trousers"])].slice(4, 8), [...heroTint(hero, ["chemise", "trousers"])].slice(4, 8));
        assert.deepEqual([...heroTint(hero, ["no such thing"])], [...bare]);
        assert.equal(bare[7], 1);
    });

    it("draws them as broad and tall as they are, within the townsfolk's bounds; the figure's own for one barely told of", () => {
        const builds = new Set();

        for (const hero of heroes) {
            const [across, up] = heroBuild(hero);

            assert.ok(Math.abs(across - 1) <= FOLK_BUILD.most + 1e-9 && Math.abs(up - 1) <= FOLK_BUILD.most + 1e-9);
            builds.add(`${across.toFixed(3)} ${up.toFixed(3)}`);
        }

        assert.ok(builds.size > 20);
        assert.deepEqual(heroBuild({ name: "Ada", shape: {}, look: {} }), [1, 1]);
        assert.equal(heroTint({ name: "Ada", shape: {}, look: {} }, []).length, 16);
    });
});

describe("the other players in the bodies' budget (app/game.js #heroRoom, #seats)", () => {
    const game = readFileSync(new URL("../client/js/app/game.js", import.meta.url), "utf8");
    const main = readFileSync(new URL("../client/js/main.js", import.meta.url), "utf8");
    const between = (from, to) => game.slice(game.indexOf(from), game.indexOf(to, game.indexOf(from)));

    it("share the room with the soldiers, the creatures and the folk, but the player's own hero, and not at all with every other player to be in full", () => {
        assert.match(game, /this\.#streetFolk\(actor\) \|\| this\.#roomedHero\(actor\)\)\]/);
        assert.match(between("    #roomedHero(actor) {", "    #heroKind(actor) {"), /actor\.kind === "player" && actor\.id !== this\.me && this\.othersInFull !== "all"/);
        assert.match(game, /const room = \{ soldier: 0, beast: 0, folk: 0, player: 0 \};/);
    });

    it("keep whoever's someone to the player in full whatever the limit, and take the limit with the room's own margin", () => {
        const seats = between("    #seats(me, viewer) {", "    #unqueue(id) {");

        assert.match(seats, /actor\.kind === "folk" \|\| actor\.kind === "player" \? first\(entry\)/);
        assert.match(seats, /seated\(ranked\.filter\(\(entry\) => entry\.actor\.kind === "player" && !first\(entry\)\), most, \{ held, margin: MARSHAL\.margin \}\)\.now/);
        assert.match(seats, /actor\.kind === "player" && !first\(entry\) && \(\(few && !few\.has\(entry\)\)/);
    });

    it("let a demoted body go, not hide it; dress one in a crowd again with room, or with all to be in full; and never build one in full that comes with no room", () => {
        const room = between("    #heroRoom(dt) {", "    // The crowd one of the townsfolk out in the world is drawn in");
        const toCrowd = between("    #heroToCrowd(actor, kind = this.#heroKind(actor)) {", "    #heroRoom(dt) {");
        const mirror = between("    #mirror() {", "    #adopted(actor) {");

        assert.match(toCrowd, /this\.#toCrowd\(actor, kind\.key, 1, \{ tint: heroTint\(/);
        assert.match(between("    #toCrowd(actor, key, size = 1, own = {}) {", "    #handOver(id, crowd, avatar) {"), /old\.character\.dispose\(\);/);
        assert.doesNotMatch(toCrowd + room, /offstage\(/);
        assert.match(room, /if \(this\.othersInFull === "all" \|\| this\.#bodiesBudget\(\) === Infinity \|\| !heroes\.length\) \{\s+for \(const \{ id \} of heroes\) \{\s+if \(crowded\(id\) && !queued\(id\)\) \{\s+this\.enlisting\.push\(id\);/);
        assert.match(room, /if \(seats\.now\.has\(id\)\) \{\s+if \(crowded\(id\) && !queued\(id\) && !this\.#walledOff\(actor, me\)\) \{\s+this\.enlisting\.push\(id\);/);
        assert.match(mirror, /if \(this\.#roomedHero\(actor\) && \(this\.#heldInFull\(\) >= this\.#bodiesBudget\(\) \|\| this\.#heldInFull\(\(id\) => id !== this\.me && this\.battle\.actor\(id\)\?\.kind === "player"\) >= this\.#heroesMost\(\)\)\) \{/);
    });

    it("leave one whose figure can't be made in full with room, and with only a name and bar past it", () => {
        assert.match(between("    #heroRoom(dt) {", "    // The crowd one of the townsfolk out in the world is drawn in"), /this\.crowds\.template\(kind\.key, kind\.spec\) \|\| \(this\.crowds\.failed\(kind\.key\) && this\.#heldInFull\(\) > this\.#bodiesBudget\(\)\)/);
    });

    it("are as the setting has them (test/others-in-full.test.js): all in full unless on a touch screen, till it's chosen", () => {
        assert.match(game, /this\.othersInFull = globalThis\.matchMedia\?\.\("\(pointer: coarse\)"\)\.matches \? "auto" : "all";/);
        assert.match(main, /const asked = params\.get\("heroes"\);/);
    });

    it("draw a crowded hero's horse and outfit no more, dye them again as they change what they wear, and show as little of one unseen", () => {
        assert.match(game, /\(actor\.mount \|\| this\.mounts\.horses\.has\(actor\.id\)\) && !\(avatar instanceof CrowdAvatar\)/);
        assert.match(between("    #regear({ id, weapon, worn, held = null }) {", "    drawApart(id, on = true) {"), /if \(avatar instanceof CrowdAvatar\) \{\s+avatar\.tint = heroTint\(/);
        assert.match(between("    #unseen(avatar, on) {", "    #companion({"), /if \(avatar instanceof CrowdAvatar\) \{\s+avatar\.shown = on \? 0\.22 : 1;/);
    });
});
