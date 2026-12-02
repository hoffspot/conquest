// Silhouette classes (generated/multiplayer_scaling_plan.md 5-8; docs/GAME.md *A hero's class in
// their figure*): a hero in a crowd drawn as a figure of their people, their sex, how heavy their
// armour is and what kind of arms they bear (client/js/characters/herocrowd.js heroClass); no
// more kinds of hero's figures alive than the quality has (heroKindsWanted); and one whose own
// class has no figure drawn as the nearest that has
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { EQUIPMENT } from "../client/js/characters/equipment.js";
import { folkFigureLook } from "../client/js/characters/folkcrowd.js";
import { HERO_ARMS, HERO_KINDS_MOST, HERO_KINDS_SPARE, HERO_WEIGHTS, heroClass, heroFigureLook, heroFigureOf, heroFigureSpec, heroKind, heroKindsWanted, heroStandIn, heroTint } from "../client/js/characters/herocrowd.js";
import { dress } from "../client/js/characters/liveries.js";
import { GEAR } from "../client/js/core/gear.js";
import { WEAPONS, weaponOf } from "../client/js/core/weapons.js";
import { FIGURE_MOST } from "../client/js/world/crowd.js";
import { QUALITY } from "../client/js/world/view.js";

const hero = (race, sex, weapon) => ({ race, weapon, shape: { macro: { gender: sex === "f" ? 0 : 1 } } });
const game = readFileSync(new URL("../client/js/app/game.js", import.meta.url), "utf8");

describe("a hero's class (herocrowd.js heroClass)", () => {
    it("is how heavy their armour is: plate heavy; leather, a gambeson or mail medium; cloth or nothing light", () => {
        const weight = (...pieces) => heroClass(hero("human", "m", "sword"), dress(pieces.map((id) => ({ id })))).weight;

        assert.equal(weight(), "light");
        assert.equal(weight("trousers", "leatherBoots", "travelCloak"), "light");
        assert.equal(weight("jerkin"), "medium");
        assert.equal(weight("gambeson"), "medium");
        assert.equal(weight("mail"), "medium");
        assert.equal(weight("plate"), "heavy");
        assert.equal(weight("plate", "jerkin"), "heavy");

        // (A people's own make of each, as their soldiers wear: the same)
        assert.equal(heroClass(hero("elf", "f", "bow"), ["mail.elf", "breastplate.elf"]).weight, "heavy");
        assert.equal(heroClass(hero("orc", "m", "axe"), ["hideVestDark"]).weight, "medium");
        assert.deepEqual(Object.keys(HERO_WEIGHTS), ["light", "medium", "heavy"]);

        // (Every piece of gear worn over the chest falls in one of them)
        for (const [id, piece] of Object.entries(GEAR)) {
            if (piece.slot === "chest") {
                assert.ok(Object.keys(HERO_WEIGHTS).includes(weight(id)), id);
            }
        }
    });

    it("is what arms they bear: every weapon in one class, a blade with a shield its own, anything else bare-handed", () => {
        const arms = (weapon, equipment = []) => heroClass(hero("human", "m", weapon), equipment).arms;

        assert.deepEqual(Object.keys(HERO_ARMS), ["great", "blade", "shield", "staff", "bow", "fists"]);
        assert.deepEqual(["hammer", "greatsword", "axe"].map((weapon) => arms(weapon)), ["great", "great", "great"]);
        assert.deepEqual(["sword", "mace", "cleaver"].map((weapon) => arms(weapon)), ["blade", "blade", "blade"]);
        assert.deepEqual(["staff", "wand", "grimoire"].map((weapon) => arms(weapon)), ["staff", "staff", "staff"]);
        assert.equal(arms("bow"), "bow");
        assert.deepEqual(["gauntlets", "boots", undefined, "nothing known"].map((weapon) => arms(weapon)), ["fists", "fists", "fists", "fists"]);

        // (A shield on the other arm, of any design; never with a two-hander or a staff)
        assert.equal(arms("sword", ["sword", "roundShield"]), "shield");
        assert.equal(arms("mace", ["kiteShieldRedDragon"]), "shield");
        assert.equal(arms("cleaver", ["towerShield"]), "shield");
        assert.equal(arms("hammer", ["kiteShield"]), "great");
        assert.equal(arms("grimoire", ["spellward"]), "staff");

        // (No weapon's left out, and none's in two)
        const classed = Object.values(HERO_ARMS).flatMap(({ of }) => of);

        assert.deepEqual([...classed].sort(), Object.keys(WEAPONS).sort());
        assert.equal(new Set(classed).size, classed.length);
    });
});

describe("a class's kind and its figure (herocrowd.js heroKind, heroFigureLook, heroFigureSpec)", () => {
    it("is keyed by people, sex, weight and arms; with no class given, the plain kind as before", () => {
        const orc = hero("orc", "f", "hammer");

        assert.equal(heroKind(orc), "hero:orc:f");
        assert.equal(heroKind(orc, { weight: "heavy", arms: "great" }), "hero:orc:f:heavy:great");
        assert.equal(heroKind(orc, { weight: "light", arms: "staff" }), "hero:orc:f:light:staff");
        // (Not a class: the plain kind)
        assert.equal(heroKind(orc, 3), "hero:orc:f");
        assert.equal(heroKind(orc, { weight: "vast", arms: "great" }), "hero:orc:f");
        assert.equal(heroFigureLook(orc), folkFigureLook({ people: "orc", sex: "f" }));
        assert.equal(heroFigureLook(orc, { weight: "vast", arms: "great" }), folkFigureLook({ people: "orc", sex: "f" }));
    });

    it("wears the class's armour over its people's plain clothes and carries its arms, nothing twice in a slot", () => {
        for (const people of ["human", "elf", "darkElf", "cat", "lizard", "orc"]) {
            for (const sex of ["m", "f"]) {
                const plain = folkFigureLook({ people, sex });

                for (const weight of Object.keys(HERO_WEIGHTS)) {
                    for (const arms of Object.keys(HERO_ARMS)) {
                        const of = { weight, arms };
                        const one = hero(people, sex, "sword");
                        const look = heroFigureLook(one, of);
                        const kind = heroKind(one, of);

                        assert.equal(look, heroFigureLook(one, of), "made once");
                        assert.equal(look, heroFigureOf(kind), "and found by its kind's key");
                        assert.equal(look.shape, plain.shape);
                        assert.equal(look.look, plain.look);

                        for (const id of look.equipment) {
                            assert.ok(EQUIPMENT[id], `${kind}: ${id}`);
                        }

                        // (One thing in a slot; a quiver and a bow, a glove on each hand, are two slots)
                        const slots = look.equipment.map((id) => EQUIPMENT[id].slot);

                        assert.equal(new Set(slots).size, slots.length, `${kind}: ${look.equipment}`);

                        for (const id of HERO_WEIGHTS[weight].wears) {
                            assert.ok(look.equipment.includes(id), `${kind} wears ${id}`);
                        }

                        const weapon = HERO_ARMS[arms].weapon;

                        for (const id of [...(weapon ? WEAPONS[weapon].equipment : []), ...(HERO_ARMS[arms].with ?? [])]) {
                            assert.ok(look.equipment.includes(id), `${kind} carries ${id}`);
                        }

                        // (Nothing in hand bare-handed; a caster in light armour robed)
                        assert.equal(look.equipment.some((id) => ["mainHand", "offHand"].includes(EQUIPMENT[id].slot)), arms !== "fists", kind);
                        assert.equal(look.equipment.includes("mageRobe"), arms === "staff" && weight === "light", kind);
                    }
                }
            }
        }
    });

    it("differs between plate with a two-hander and robes with a staff, and from the plain figure", () => {
        const one = hero("human", "m", "hammer");
        const plated = heroFigureLook(one, { weight: "heavy", arms: "great" }).equipment;
        const robed = heroFigureLook(one, { weight: "light", arms: "staff" }).equipment;
        const plain = heroFigureLook(one).equipment;

        assert.ok(plated.includes("breastplate") && plated.includes("warHammer") && !plated.includes("mageRobe"));
        assert.ok(robed.includes("mageRobe") && robed.includes("staff") && !robed.includes("breastplate") && !robed.includes("trousers"));
        assert.ok(!plain.includes("breastplate") && !plain.includes("mageRobe") && !plain.some((id) => ["mainHand", "offHand"].includes(EQUIPMENT[id].slot)));
    });

    it("fights as its arms do: its guard and blow its class's weapon's, bare-handed with none; and casts", () => {
        const figure = heroFigureLook(hero("elf", "f", "bow"), { weight: "medium", arms: "bow" });

        for (const [arms, { weapon }] of Object.entries(HERO_ARMS)) {
            const blow = weaponOf(weapon ?? "gauntlets").attacks[0];

            assert.deepEqual(heroFigureSpec(figure, arms), { look: figure, guard: blow.animation, attack: blow, cast: "castStun" }, arms);
        }

        assert.deepEqual(heroFigureSpec(figure), heroFigureSpec(figure, "fists"));
        assert.equal(heroFigureSpec(figure, "great").guard, "hammer");
        assert.equal(heroFigureSpec(figure, "staff").guard, "staff");
    });

    it("is dyed against what the class's figure wears: a hero in their own colours on it", () => {
        const one = { ...hero("human", "m", "sword"), look: { skin: { tone: "#8d5a3c" }, hair: { colour: "#201008", style: "short" } } };
        const of = { weight: "medium", arms: "blade" };
        const tint = heroTint(one, ["greenTunic", "jerkin", "trousers"], heroFigureLook(one, of));

        assert.equal(tint.length, 16);
        assert.ok([...tint].every(Number.isFinite));
        // (Skin, above the hips, below them, hair: all dyed)
        assert.deepEqual([tint[3], tint[7], tint[11], tint[15]], [1, 1, 1, 1]);
    });
});

describe("a hero drawn as the nearest figure made to their class's (herocrowd.js heroStandIn)", () => {
    const her = hero("elf", "f", "staff");
    const of = { weight: "light", arms: "staff" };
    const only = (...made) => (key) => made.includes(key);
    const drawn = (...made) => heroStandIn(her, made, only(...made), of);

    it("is their own class's once it's made, whatever else is", () => {
        assert.equal(drawn("hero:elf:f", "hero:elf:f:light:staff", "folk:elf:f"), "hero:elf:f:light:staff");
    });

    it("till then: their people and sex first, then their arms, then their armour's weight, then the plainest", () => {
        // (Their arms before their armour)
        assert.equal(drawn("hero:elf:f:heavy:staff", "hero:elf:f:light:great"), "hero:elf:f:heavy:staff");
        // (Either before a figure of neither, and before the plain ones)
        assert.equal(drawn("hero:elf:f:light:great", "hero:elf:f", "folk:elf:f"), "hero:elf:f:light:great");
        assert.equal(drawn("hero:elf:f:heavy:staff", "hero:elf:f", "folk:elf:f"), "hero:elf:f:heavy:staff");
        // (A class with nothing of theirs: the plain figures before it)
        assert.equal(drawn("hero:elf:f:heavy:great", "hero:elf:f"), "hero:elf:f");
        assert.equal(drawn("hero:elf:f:heavy:great", "folk:elf:f"), "folk:elf:f");
        assert.equal(drawn("hero:elf:f:heavy:great"), "hero:elf:f:heavy:great");
        // (A hero's figure of another class before a soldier's of their people, in its uniform)
        assert.equal(drawn("elf:f:bow", "hero:elf:f:heavy:great"), "hero:elf:f:heavy:great");
        assert.equal(drawn("hero:elf:f:heavy:great", "elf:f:bow"), "hero:elf:f:heavy:great");
        // (Their people and sex before any class: an orc's staff is no nearer than an elf woman's sword)
        assert.equal(drawn("hero:orc:f:light:staff", "hero:elf:f:heavy:great"), "hero:elf:f:heavy:great");
        assert.equal(drawn("hero:elf:m:light:staff", "hero:elf:f:heavy:great"), "hero:elf:f:heavy:great");
        assert.equal(drawn("hero:orc:f:light:staff", "hero:elf:m:heavy:great"), "hero:elf:m:heavy:great");
        // (Among other peoples', their sex, then their class)
        assert.equal(drawn("hero:orc:m:light:staff", "hero:orc:f:heavy:great"), "hero:orc:f:heavy:great");
        assert.equal(drawn("hero:orc:f:light:staff", "hero:orc:f:heavy:great"), "hero:orc:f:light:staff");
        // (Anything made here before the plain figures that ship with the game)
        assert.equal(drawn("plain:human:f", "hero:orc:m:heavy:great"), "hero:orc:m:heavy:great");
        assert.equal(drawn("plain:human:f", "plain:human:m"), "plain:human:f");
        assert.equal(drawn(), null);
    });

    it("with no class told, is as it was: the plain kind theirs, a classed figure of their people before another's", () => {
        const plainly = (...made) => heroStandIn(her, made, only(...made));

        assert.equal(plainly("hero:elf:f", "hero:elf:f:light:staff"), "hero:elf:f");
        assert.equal(plainly("folk:elf:f", "hero:elf:f:light:staff"), "folk:elf:f");
        assert.equal(plainly("hero:elf:f:light:staff", "hero:orc:f"), "hero:elf:f:light:staff");
    });
});

describe("no more kinds of hero's figures alive than there may be (herocrowd.js heroKindsWanted)", () => {
    it("asks for the kinds most are of while there's room, the first wanted first among those as many are of", () => {
        assert.deepEqual(heroKindsWanted(["a", "b", "b", "c", "b", "c"], [], 8), { ask: ["b", "c", "a"], drop: [] });
        assert.deepEqual(heroKindsWanted(["a", "b", "c"], [], 2), { ask: ["a", "b"], drop: [] });
        assert.deepEqual(heroKindsWanted(["a", "b", "b", "c", "c", "c"], [], 2), { ask: ["c", "b"], drop: [] });
        assert.deepEqual(heroKindsWanted([], [], 8), { ask: [], drop: [] });
    });

    it("covers every people and sex it can before a second class of one: no one's drawn as another people's with room for their own", () => {
        // (Six orc women of three classes and two elf men of two: a figure of each people and sex
        // first, the class most of them are of, then the next most wanted)
        const wanted = ["hero:orc:f:heavy:great", "hero:orc:f:heavy:great", "hero:orc:f:heavy:great", "hero:orc:f:light:staff", "hero:orc:f:light:staff", "hero:orc:f:medium:bow", "hero:elf:m:light:bow", "hero:elf:m:medium:blade"];

        assert.deepEqual(heroKindsWanted(wanted, [], 2).ask, ["hero:orc:f:heavy:great", "hero:elf:m:light:bow"]);
        assert.deepEqual(heroKindsWanted(wanted, [], 3).ask, ["hero:orc:f:heavy:great", "hero:elf:m:light:bow", "hero:orc:f:light:staff"]);
        // (A people and sex with a figure alive already counts for no more than its own)
        assert.deepEqual(heroKindsWanted(wanted, ["hero:elf:m:medium:blade"], 2).ask, ["hero:orc:f:heavy:great"]);
        assert.deepEqual(heroKindsWanted(wanted, ["hero:orc:f:medium:bow"], 2).ask, ["hero:orc:f:heavy:great"]);
        assert.deepEqual(heroKindsWanted(wanted, ["hero:orc:f:heavy:great"], 2).ask, ["hero:elf:m:light:bow"]);

        // (Forty heroes of the twelve peoples and sexes, each of a class of their own: with
        // eight kinds, eight peoples and sexes)
        const many = Array.from({ length: 40 }, (_, k) => `hero:p${k % 6}:${Math.floor(k / 6) % 2 ? "f" : "m"}:c${k}`);

        assert.equal(new Set(heroKindsWanted(many, [], 8).ask.map((key) => key.split(":").slice(0, 3).join(":"))).size, 8);
    });

    it("never asks past the most, nor for one alive already", () => {
        assert.deepEqual(heroKindsWanted(["a", "b", "c", "d"], ["a", "b"], 3), { ask: ["c"], drop: [] });
        assert.deepEqual(heroKindsWanted(["a", "b", "c"], ["a", "b", "c"], 3), { ask: [], drop: [] });
        assert.deepEqual(heroKindsWanted(["a", "b", "c", "d", "e"], ["a", "b", "c"], 3), { ask: [], drop: [] });

        // (However many heroes of however many kinds: never more alive)
        for (let most = 1; most <= 16; most++) {
            const wanted = Array.from({ length: 100 }, (_, k) => `k${(k * 7) % 41}`);
            const alive = [];

            for (let tick = 0; tick < 5; tick++) {
                const { ask, drop } = heroKindsWanted(wanted, alive, most);

                drop.forEach((key) => alive.splice(alive.indexOf(key), 1));
                alive.push(...ask);
                assert.ok(alive.length <= most, `${alive.length} alive of ${most}`);
                assert.equal(new Set(alive).size, alive.length);
            }

            assert.equal(alive.length, most);
        }
    });

    it("lets go of a kind no one's of for one that's wanted, with no room; never one someone's of", () => {
        // (Two asked for ahead of need, no one of them: let go for the two wanted)
        assert.deepEqual(heroKindsWanted(["a", "b", "c"], ["a", "x", "y"], 3), { ask: ["b", "c"], drop: ["y", "x"] });
        // (One spare only: one more kind, and no more)
        assert.deepEqual(heroKindsWanted(["a", "d", "b", "c"], ["a", "d", "x"], 3), { ask: ["b"], drop: ["x"] });
        assert.deepEqual(heroKindsWanted(["a", "b", "c", "d"], ["a", "d", "x"], 3), { ask: ["b"], drop: ["x"] });
        // (With room, a spare kind's left be: it's let go in its own time, a minute unused)
        assert.deepEqual(heroKindsWanted(["a", "b"], ["x"], 3), { ask: ["a", "b"], drop: [] });
        assert.deepEqual(heroKindsWanted(["a"], ["a", "x", "y"], 3), { ask: [], drop: [] });
        // (Nor one no one's been of only a moment: kept, though another's wanted)
        assert.deepEqual(heroKindsWanted(["a", "b", "c"], ["a", "x", "y"], 3, { keep: ["x"] }), { ask: ["b"], drop: ["y"] });
        assert.deepEqual(heroKindsWanted(["a", "b", "c"], ["a", "x", "y"], 3, { keep: ["x", "y"] }), { ask: [], drop: [] });
        assert.equal(HERO_KINDS_SPARE, 20000);
    });

    it("keeps the hero figures within 50 MB of graphics memory at every quality", () => {
        assert.equal(HERO_KINDS_MOST, 8);
        assert.deepEqual([QUALITY.low.heroKinds, QUALITY.medium.heroKinds, QUALITY.high.heroKinds], [8, 8, 10]);

        // (2.5 MB a kind at the most on Low, world/crowd.js FIGURE_MOST: 20 MB there and on
        // Medium, whose figures are the same size)
        assert.equal(QUALITY.low.soldiers.picture, QUALITY.medium.soldiers.picture);
        assert.equal((QUALITY.low.heroKinds * FIGURE_MOST) / 1048576, 20);

        // (On High a figure's picture is four times the pixels at the most: its corners and
        // moves the same, some 2.5 MB of picture more. Ten of them within 50 MB still)
        const high = FIGURE_MOST + ((QUALITY.high.soldiers.picture / QUALITY.low.soldiers.picture) ** 2 - 1) * 0.83 * 1024 * 1024;

        assert.ok(QUALITY.high.heroKinds * high <= 50 * 1024 * 1024, `${((QUALITY.high.heroKinds * high) / 1048576).toFixed(1)} MB`);
    });
});

describe("how the game keeps to them (app/game.js)", () => {
    const body = (name) => {
        const from = game.indexOf(`\n    ${name}(`);

        assert.ok(from > 0, name);

        return game.slice(from, game.indexOf("\n    }\n", from));
    };

    it("takes a hero's class from what they have on and their weapon, and makes its figure fight as its arms do", () => {
        const kind = body("#heroKind");

        assert.match(kind, /heroClass\(hero, heroEquipment\(hero\.weapon, player\.progress\.worn\(\), hero\.parts \?\? \[\], player\.progress\.wielded\(\)\)\)/);
        assert.match(kind, /key: heroKind\(hero, of\), spec: heroFigureSpec\(figure, of\.arms\), figure, hero, of/);
    });

    it("asks for no figure but through the cap: by how many are of each kind, the quality's most alive", () => {
        const kept = body("#heroKindsKept");

        assert.match(kept, /heroKindsWanted\(kinds\.map\(\(\{ key \}\) => key\)\.filter\(\(key\) => !this\.crowds\.failed\(key\)\), alive, this\.#heroKindsMost\(\), \{ keep \}\)/);
        // (One no one's been of only a moment is kept)
        assert.match(kept, /now - idle\.get\(key\) < HERO_KINDS_SPARE/);
        assert.match(kept, /this\.crowds\.letGo\(key\);/);
        assert.match(kept, /this\.crowds\.template\(key, specs\.get\(key\)\);/);
        assert.match(body("#heroKindsMost"), /this\.view\.quality\.heroKinds \?\? HERO_KINDS_MOST/);
        assert.match(body("#heroKindsAlive"), /key\.startsWith\("hero:"\) && !this\.crowds\.failed\(key\)/);

        // (Nowhere else is a hero's kind's figure asked for, but ahead of need, with room)
        assert.equal(game.split("this.crowds.template(kind.key, kind.spec)").length - 1, 1, "the townsfolk's only");
        assert.match(body("#heroFiguresAhead"), /this\.crowds\.kinds\.has\(key\) \|\| this\.#heroKindsAlive\(\)\.length < this\.#heroKindsMost\(\)/);
        assert.doesNotMatch(body("#heroToCrowd"), /crowds\.template/);
    });

    it("draws each as the nearest figure made to their class's", () => {
        assert.match(body("#heroDrawnAs"), /heroStandIn\(kind\.hero, this\.crowds\.kinds\.keys\(\), \(key\) => this\.crowds\.made\(key\), kind\.of\) \?\? kind\.key/);
    });
});
