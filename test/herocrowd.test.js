// Other players' heroes in crowds (client/js/characters/herocrowd.js; app/game.js #heroRoom;
// generated/multiplayer_scaling_plan.md 5-2; docs/CHARACTERS.md "Other players in crowds"): a
// figure for each people and sex, the townsfolk's, each hero in their own colours and build; and
// how the game shares the bodies' budget with them
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { gatheredHeroes } from "../client/js/app/gathering.js";
import { HERO_PEOPLES } from "../client/js/app/hero-basics.js";
import { seated } from "../client/js/app/precedence.js";
import { FOLK_BUILD, folkFigureLook } from "../client/js/characters/folkcrowd.js";
import { heroBuild, heroFigureLook, heroFigureOf, heroKind, heroPeople, heroSex, heroStandIn, heroTint } from "../client/js/characters/herocrowd.js";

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

    it("keep whoever's someone to the player in full whatever the limit, and take the limit with a margin that grows with the crowd", () => {
        const seats = between("    #seats(me, viewer) {", "    #unqueue(id) {");

        assert.match(seats, /actor\.kind === "folk" \|\| actor\.kind === "player" \? first\(entry\)/);
        assert.match(seats, /const crowd = ranked\.filter\(\(entry\) => entry\.actor\.kind === "player" && !first\(entry\)\);/);
        assert.match(seats, /seated\(crowd, most, \{ held, margin: Math\.max\(MARSHAL\.margin, most \* MARSHAL\.heroes, Math\.ceil\(crowd\.length \* MARSHAL\.among\)\) \}\)\.now/);
        assert.match(game, /const MARSHAL = Object\.freeze\(\{ every: 0\.5, from: 24, margin: 3, share: 0\.5, heroes: 2, among: 0\.25 \}\);/);

        // (What that margin does, of a hundred about with four in full: one in full keeps its
        // place while it's among the nearest quarter, where three places' margin let it go for
        // whoever had come four nearer; and past the quarter it's let go, its place another's
        // once it has been)
        const hundred = Array.from({ length: 100 }, (_, k) => ({ k }));
        const held = (places) => ({ held: ({ k }) => places.includes(k), margin: Math.max(3, 4 * 2, Math.ceil(100 * 0.25)) });
        const places = (set) => [...set].map(({ k }) => k).sort((a, b) => a - b);

        assert.deepEqual(places(seated(hundred, 4, held([5, 12, 20, 24])).now), [5, 12, 20, 24]);
        assert.deepEqual(places(seated(hundred, 4, { ...held([5, 12, 20, 24]), margin: 3 }).now), [5]);

        const past = seated(hundred, 4, held([5, 12, 20, 40]));

        assert.deepEqual([places(past.now), places(past.next)], [[5, 12, 20], [0]]);
        assert.match(seats, /actor\.kind === "player" && !first\(entry\) && \(\(few && !few\.has\(entry\)\)/);
    });

    it("let a demoted body go, not hide it; dress one in a crowd again with room, or with all to be in full; and never build one in full that comes with no room", () => {
        const room = between("    #heroRoom(dt) {", "    // The crowd one of the townsfolk out in the world is drawn in");
        const toCrowd = between("    #heroToCrowd(actor, kind = this.#heroKind(actor)) {", "    #heroRoom(dt) {");

        // (A body begun for one who's lost their place is given up, not finished and then let go)
        assert.match(room, /if \(crowded\(id\)\) \{[^}]*if \(this\.enlistees\.has\(id\) \|\| this\.aside\.has\(id\)\) \{\s+this\.#unenlist\(\[id\]\);\s+\} else \{\s+this\.#unqueue\(id\);/);
        const mirror = between("    #mirror() {", "    #adopted(actor) {");

        assert.match(toCrowd, /this\.#toCrowd\(actor, this\.#heroDrawnAs\(kind\), 1\);\s+this\.#heroDyed\(id, kind\);/);
        assert.match(toCrowd, /avatar\.tint = figure \? heroTint\(kind\.hero, heroEquipment\(/);
        assert.match(between("    #toCrowd(actor, key, size = 1, own = {}) {", "    #handOver(id, crowd, avatar) {"), /old\.character\.dispose\(\);/);
        assert.doesNotMatch(toCrowd + room, /offstage\(/);
        assert.match(room, /if \(this\.othersInFull === "all" \|\| this\.#bodiesBudget\(\) === Infinity \|\| !heroes\.length\) \{\s+for \(const \{ id \} of heroes\) \{\s+if \(crowded\(id\) && !queued\(id\)\) \{\s+this\.enlisting\.push\(id\);/);
        assert.match(room, /if \(seats\.now\.has\(id\)\) \{\s+if \(crowded\(id\) && !queued\(id\) && !this\.#walledOff\(actor, me\)\) \{\s+this\.enlisting\.push\(id\);/);
        // (One who comes with no room is in a crowd from the first: the arrivals' own tests below)
        assert.match(mirror, /const room = this\.#heldInFull\(\) < this\.#bodiesBudget\(\) && this\.#heldInFull\(\(id\) => id !== this\.me && this\.battle\.actor\(id\)\?\.kind === "player"\) < this\.#heroesMost\(\);/);
    });

    it("leave one whose figure can't be made in full with room, and with only a name and bar past it", () => {
        assert.match(between("    #heroRoom(dt) {", "    // The crowd one of the townsfolk out in the world is drawn in"), /if \(made\(this\.#heroDrawnAs\(kind\)\) \|\| \(this\.crowds\.failed\(kind\.key\) && this\.#heldInFull\(\) > this\.#bodiesBudget\(\)\)\) \{\s+this\.#heroToCrowd\(actor, kind\);/);
    });

    it("are as the setting has them (test/others-in-full.test.js): all in full unless on a touch screen, till it's chosen", () => {
        assert.match(game, /this\.othersInFull = globalThis\.matchMedia\?\.\("\(pointer: coarse\)"\)\.matches \? "auto" : "all";/);
        assert.match(main, /const asked = params\.get\("heroes"\);/);
    });

    it("draw a crowded hero's horse and outfit no more, dye them again as they change what they wear, and show as little of one unseen", () => {
        assert.match(game, /\(actor\.mount \|\| this\.mounts\.horses\.has\(actor\.id\)\) && !\(avatar instanceof CrowdAvatar\)/);
        assert.match(between("    #regear({ id, weapon, worn, held = null }) {", "    drawApart(id, on = true) {"), /if \(avatar instanceof CrowdAvatar\) \{\s+this\.#heroDyed\(id\);/);
        assert.match(between("    #unseen(avatar, on) {", "    #companion({"), /if \(avatar instanceof CrowdAvatar\) \{\s+avatar\.shown = on \? 0\.22 : 1;/);
    });
});

describe("a hero drawn as another figure while their own's made (herocrowd.js heroStandIn; the plan's 5-6)", () => {
    const orc = { race: "orc", shape: { macro: { gender: 0.1 } }, look: {} };
    const of = (keys, made = keys) => heroStandIn(orc, keys, (key) => made.includes(key));

    it("is their own kind's once it's made, whatever else is", () => {
        assert.equal(of(["folk:orc:f", "hero:orc:f", "human:m:sword"]), "hero:orc:f");
    });

    it("is the nearest made till then: their people's and sex's townsfolk's, then their people's, then their sex's, then anyone's, a soldier's last", () => {
        assert.equal(of(["hero:orc:f", "folk:orc:f", "hero:orc:m", "hero:elf:f"], ["folk:orc:f", "hero:orc:m", "hero:elf:f"]), "folk:orc:f");
        assert.equal(of(["hero:orc:m", "folk:human:f", "orc:m:sword"]), "hero:orc:m");
        assert.equal(of(["orc:m:sword", "folk:elf:f"]), "orc:m:sword");
        assert.equal(of(["hero:elf:f", "hero:elf:m", "folk:human:m"]), "hero:elf:f");
        assert.equal(of(["folk:human:m", "hero:human:m", "human:m:sword"]), "folk:human:m");
        assert.equal(of(["human:m:sword", "human:f:bow"]), "human:f:bow");
    });

    it("is never a kind that isn't a person's of a people, nor one not made; with none, there's nothing to draw yet", () => {
        assert.equal(of(["herd:wolf:1", "wild:bandit:fighter:sword", "follower:human:m:fighter:3:sword:1"]), null);
        assert.equal(of(["folk:orc:f", "human:m:sword"], []), null);
        assert.equal(of([]), null);
        assert.equal(of(["wild:bandit:fighter:sword", "human:m:sword"]), "human:m:sword");
    });

    it("is dyed against the figure it's drawn as, where that's a hero's or the townsfolk's; a soldier's is in its own colours", () => {
        assert.equal(heroFigureOf("hero:orc:f"), folkFigureLook({ people: "orc", sex: "f" }));
        assert.equal(heroFigureOf("folk:elf:m"), folkFigureLook({ people: "elf", sex: "m" }));
        assert.equal(heroFigureOf("human:m:sword"), null);
        assert.equal(heroFigureOf("herd:wolf:1"), null);
        assert.equal(heroFigureOf("hero:dragon:f"), null);

        // (An orc's own green over an elf's fair figure isn't what it is over an orc's)
        assert.notDeepEqual([...heroTint(orc, [], heroFigureOf("folk:elf:f"))].slice(0, 3), [...heroTint(orc, [], heroFigureOf("hero:orc:f"))].slice(0, 3));
    });
});

describe("a crowd of players come at once (app/game.js #mirror, #heroRoom, #nextEnlistee; the plan's 5-6)", () => {
    const game = readFileSync(new URL("../client/js/app/game.js", import.meta.url), "utf8");
    const between = (from, to) => game.slice(game.indexOf(from), game.indexOf(to, game.indexOf(from)));

    it("are in a crowd from the first, drawn as the nearest figure made; one alone with room and nothing to draw them as is dressed at once, as they all were, and no second in that frame", () => {
        const mirror = between("    #mirror() {", "    #adopted(actor) {");

        assert.match(mirror, /let arrived = false;/);
        assert.match(mirror, /if \(kind && !\(room && !arrived && !this\.crowds\.made\(this\.#heroDrawnAs\(kind\)\)\)\) \{\s+this\.#heroToCrowd\(actor, kind\);\s+this\.hud\.track\(/);
        assert.match(mirror, /continue;\s+\}\s+arrived = true;/);
    });

    it("have their figures asked for, and are looked at, in the order they're held in full; those the order has no place for after the rest", () => {
        const room = between("    #heroRoom(dt) {", "    #heroShown(id, kind) {");

        assert.match(room, /const ranked = this\.orders\.heroes\.rank\(viewer, heroes, this\.#stature\)\.map\(\(\{ actor \}\) => actor\);/);
        assert.match(room, /const inTurn = \[\.\.\.ranked, \.\.\.heroes\.filter\(\(each\) => !inOrder\.has\(each\)\)\];[\s\S]*?for \(const actor of inTurn\) \{/);
        // (Asked for by how many are of each kind, within the kinds there may be: the plan's 5-8)
        assert.match(room, /this\.#heroKindsKept\(placeless\);/);
        assert.match(room, /if \(this\.crowds\.kinds\.has\(kind\.key\) && !made\(kind\.key\) && !this\.crowds\.failed\(kind\.key\)\) \{\s+wanted\.add\(kind\.key\);/);
        assert.match(room, /this\.crowds\.first\(\[\.\.\.wanted\]\);/);
    });

    it("are drawn as their own kind from the look after its figure's made, dyed and built against it afresh", () => {
        const shown = between("    #heroShown(id, kind) {", "    // The crowd one of the townsfolk out in the world is drawn in");

        assert.match(shown, /const key = this\.#heroDrawnAs\(kind\);\s+if \(key !== avatar\.key\) \{\s+avatar\.key = key;\s+this\.#heroDyed\(id, kind\);/);
        // (Looked at whether they're on their own kind's or not: one whose own isn't made yet is)
        assert.doesNotMatch(shown, /avatar\.key === kind\.key/);
        assert.match(between("    #heroDrawnAs(kind) {", "    #heroDyed(id"), /heroStandIn\(kind\.hero, this\.crowds\.kinds\.keys\(\), \(key\) => this\.crowds\.made\(key\), kind\.of\) \?\? kind\.key/);
    });

    it("have their bodies built a step at a time, whoever's someone to the player before the rest", () => {
        const next = between("    #nextEnlistee(put, busy = false) {", "    #walledOff(actor, me) {");

        assert.match(next, /const dear = \(actor\) => actor\.kind === "player" && actor\.id !== this\.me && standingOf\(this\.viewer, actor\) < STANDING\.rest;/);
        assert.match(next, /const order = \(actor\) => \[colossal\(actor\) \? 0 : 1, dear\(actor\) \? 0 : 1, later\(actor\) \? 1 : 0, far\(actor\)\];/);
        assert.match(next, /if \(!nearest \|\| before\(actor, nearest\)\) \{/);
    });
});
