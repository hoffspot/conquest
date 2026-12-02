// Other players' heroes drawn in crowds (world/crowd.js; app/game.js #heroRoom; generated/
// multiplayer_scaling_plan.md 5-2), past the bodies' budget and far from the camera: all of a
// people and a sex drawn as one figure, the one their people's townsfolk are drawn from
// (characters/folkcrowd.js folkFigureLook: plain and light, carrying nothing), each in their own
// colours (heroTint: their skin's, what they wear's and their hair's) and as tall and broad as
// they are (heroBuild). What their armour's shaped like and what they carry is seen by class (the
// plan's 5-8: heroClass): how heavy their armour is and what kind of arms they bear, a figure
// for each class of a people and a sex, and no more kinds of hero's figures alive at once than
// the quality has (heroKindsWanted); a hero whose own class has no figure is drawn as the
// nearest that has (heroStandIn). Pure data, no DOM.

import { weaponOf } from "../core/weapons.js";
import { EQUIPMENT } from "./equipment.js";
import { folkBuild, folkFigureLook, folkTint } from "./folkcrowd.js";
import { PEOPLES } from "./peoples.js";

/**
 * What a hero's figure in a crowd is made doing (heroFigureSpec): fighting bare-handed (no
 * weapon's seen on it) and casting, whatever they fight with.
 */
export const HERO_FIGURE = Object.freeze({ weapon: "gauntlets", cast: "castStun" });

/**
 * How heavy a hero's armour is, as their figure shows it (the plan's 5-8), the lightest first:
 * `light` (cloth, or nothing over it), `medium` (leather, a gambeson, mail), `heavy` (plate).
 * What each class's figure has on over its people's plain clothes (`wears`: characters/
 * equipment.js ids), and what a hero wears that puts them in it (`worn`: the ids' first parts).
 */
export const HERO_WEIGHTS = Object.freeze({
    light: Object.freeze({ wears: Object.freeze([]), worn: Object.freeze([]) }),
    medium: Object.freeze({ wears: Object.freeze(["jerkin"]), worn: Object.freeze(["jerkin", "gambeson", "mail", "hideVestTan", "hideVestDark", "hideVestRed"]) }),
    heavy: Object.freeze({ wears: Object.freeze(["mail", "breastplate", "gauntlets", "sabatons"]), worn: Object.freeze(["breastplate"]) }),
});

/**
 * The kinds of arms a hero bears, as their figure shows them (the plan's 5-8): the weapons of
 * each (`of`: core/weapons.js WEAPONS keys), the one its figure holds and fights with (`weapon`),
 * and what else it carries (`with`). `shield`: a one-handed weapon with a shield on the other
 * arm. `fists`: nothing in hand (spiked gauntlets, spiked boots), and any weapon no class has.
 * A caster's figure (`robed`) wears a robe when its armour's light.
 */
export const HERO_ARMS = Object.freeze({
    great: Object.freeze({ weapon: "hammer", of: Object.freeze(["hammer", "greatsword", "axe"]) }),
    blade: Object.freeze({ weapon: "sword", of: Object.freeze(["sword", "mace", "cleaver"]) }),
    shield: Object.freeze({ weapon: "sword", with: Object.freeze(["roundShield"]), of: Object.freeze([]) }),
    staff: Object.freeze({ weapon: "staff", of: Object.freeze(["staff", "wand", "grimoire"]), robed: "mageRobe" }),
    bow: Object.freeze({ weapon: "bow", of: Object.freeze(["bow"]) }),
    fists: Object.freeze({ weapon: null, of: Object.freeze(["gauntlets", "boots"]) }),
});

// An equipment id's first part ("breastplate.elf" is a breastplate)
const plainId = (id) => String(id).split(".")[0];

// Whether an equipment id is a shield, borne on the other arm
const isShield = (id) => EQUIPMENT[id]?.slot === "offHand" && /shield|bulwark|spellward/i.test(id);

/**
 * A hero's class, as their figure shows it: how heavy their armour is (HERO_WEIGHTS) and what
 * arms they bear (HERO_ARMS), from their weapon and what they have on (`equipment`: characters/
 * equipment.js ids, as their body in full is given).
 */
export function heroClass(hero, equipment = []) {
    const worn = new Set(equipment.map(plainId));
    const weight = ["heavy", "medium"].find((each) => HERO_WEIGHTS[each].worn.some((id) => worn.has(id))) ?? "light";
    const borne = Object.keys(HERO_ARMS).find((each) => HERO_ARMS[each].of.includes(hero?.weapon)) ?? "fists";

    return { weight, arms: borne === "blade" && equipment.some(isShield) ? "shield" : borne };
}

/**
 * What a hero's kind's figure is made from (world/crowd.js makingTemplate's): the `figure` it
 * looks like (heroFigureLook), on its guard as one who fights with its class's weapon is (`arms`:
 * HERO_ARMS; none said, or `fists`, bare-handed), striking so, and casting.
 */
export function heroFigureSpec(figure, arms = "fists") {
    const blow = weaponOf(HERO_ARMS[arms]?.weapon ?? HERO_FIGURE.weapon)?.attacks[0] ?? weaponOf(HERO_FIGURE.weapon)?.attacks[0] ?? null;

    return { look: figure, guard: blow?.animation ?? null, attack: blow, cast: HERO_FIGURE.cast };
}

/**
 * The plain figures that ship with the game (generated/multiplayer_scaling_plan.md 5-12;
 * scripts/build-figures.js makes them): one of each sex, of `people`, as a hero's kind's figure
 * is made (heroFigureSpec of their people's plain look) but its picture `size` pixels, half a
 * figure's on Low; each a file of the catalog's `asset` (client/models/assets.json), laid out as
 * a figure kept between sessions is (world/figurestore.js). Other players are drawn as one, in
 * their own colours and build, only while no figure made on the device can be (heroStandIn), and
 * they're fetched only where there are other players (app/game.js #shippedFigures). Each no
 * bigger than `most` bytes, `all` together. Another player come while they're being read, with
 * nothing else to draw them as, isn't shown till they are, `wait` ms at the most.
 */
export const SHIPPED_FIGURES = Object.freeze({
    asset: "figure-plain",
    people: "human",
    size: 128,
    most: 640 * 1024,
    all: 1.2 * 1024 * 1024,
    wait: 3000,
    figures: Object.freeze([
        Object.freeze({ key: "plain:human:m", sex: "m", path: "models/figures/plain-m.bin" }),
        Object.freeze({ key: "plain:human:f", sex: "f", path: "models/figures/plain-f.bin" }),
    ]),
});

/**
 * How many kinds of hero's figures are asked for ahead of anyone being in a crowd (heroKindsAhead),
 * at the most: each some seconds of the processor to make, in the frames' time to spare.
 */
export const HEROES_AHEAD = Object.freeze({ most: 4 });

/** Whether a hero's drawn as a man or a woman in a crowd ("m", "f"), going by their body. */
export const heroSex = (hero) => ((hero?.shape?.macro?.gender ?? 1) < 0.5 ? "f" : "m");

/** The people a hero's figure is of: their own, a human's if it's none the crowds know. */
export const heroPeople = (hero) => (PEOPLES.includes(hero?.race) ? hero.race : "human");

/**
 * The kind of crowd a hero is drawn in (world/crowd.js Crowd's): their people's and sex's, and,
 * given their class (`of`: heroClass's { weight, arms }), that class's of them
 * ("hero:orc:f:heavy:great"); none given, the plain one all of them can be drawn in
 * ("hero:orc:f").
 */
export function heroKind(hero, of = null) {
    return `hero:${heroPeople(hero)}:${heroSex(hero)}${isClass(of) ? `:${of.weight}:${of.arms}` : ""}`;
}

// Whether something is a hero's class ({ weight, arms }: heroClass's)
function isClass(of) {
    return Boolean(of) && Object.hasOwn(HERO_WEIGHTS, of.weight) && Object.hasOwn(HERO_ARMS, of.arms);
}

// The classed figures' looks, each made once (frozen: the same object every time, as the plain ones)
const classed = new Map();

// A plain figure's look in a class's armour and arms: what the class wears put on over it (in
// place of what it had on there), a caster's robe if its armour's light, and what it carries
function classLook(plain, kind, { weight, arms }) {
    if (!classed.has(kind)) {
        const bears = HERO_ARMS[arms] ?? HERO_ARMS.fists;
        const wears = [...(HERO_WEIGHTS[weight] ?? HERO_WEIGHTS.light).wears, ...(weight === "light" && bears.robed ? [bears.robed] : [])];
        const carries = [...(bears.weapon ? (weaponOf(bears.weapon)?.equipment ?? []) : []), ...(bears.with ?? [])];
        const slots = new Set([...wears, ...carries].map((id) => EQUIPMENT[id]?.slot));

        classed.set(kind, Object.freeze({ ...plain, equipment: [...plain.equipment.filter((id) => !slots.has(EQUIPMENT[id]?.slot)), ...wears, ...carries] }));
    }

    return classed.get(kind);
}

/**
 * The look the figure of a hero's kind is made from: their people's and sex's townsfolk's; and,
 * for a class of them (`of`: heroClass's), that in the class's armour, carrying its arms.
 */
export function heroFigureLook(hero, of = null) {
    const plain = folkFigureLook({ people: heroPeople(hero), sex: heroSex(hero) });

    return isClass(of) ? classLook(plain, heroKind(hero, of), of) : plain;
}

// A hero as the townsfolk's colours and build are worked out from ({ shape, look, equipment }):
// what's missing of a hero barely told of (a test's, a load's bot) as the figure's own
function lookOf(hero, equipment, figure) {
    return {
        shape: { macro: { ...figure.shape.macro, ...hero?.shape?.macro } },
        look: { skin: { ...figure.look.skin, ...hero?.look?.skin }, hair: { ...figure.look.hair, ...hero?.look?.hair } },
        equipment: [...(equipment ?? [])],
    };
}

/**
 * The colours a hero's dyed in their crowd (CrowdAvatar `tint`, as folkTint's): their skin, what
 * they wear above their hips and below (`equipment`: what they have on, characters/equipment.js
 * ids, as their body in full is given), and their hair.
 */
export function heroTint(hero, equipment, figure = heroFigureLook(hero)) {
    return folkTint(lookOf(hero, equipment, figure), figure);
}

/** How much broader and taller a hero's drawn than the figure ([across, up], as folkBuild's). */
export function heroBuild(hero, figure = heroFigureLook(hero)) {
    return folkBuild(lookOf(hero, [], figure), figure);
}

// A kind of crowd's people and sex, where its key says them: a hero's ("hero:orc:f"), the
// townsfolk's ("folk:orc:f"), a plain one shipped ("plain:human:f"), a soldier's ("orc:f:sword");
// null for any other (a herd's, a
// follower's own, one of the wild's)
function kindOf(key) {
    const parts = String(key).split(":");
    const [people, sex, own] = parts[0] === "hero" || parts[0] === "folk" || parts[0] === "plain" ? [parts[1], parts[2], parts[0]] : [parts[0], parts[1], "soldier"];
    // (A hero's class's: "hero:orc:f:heavy:great")
    const of = own === "hero" && HERO_WEIGHTS[parts[3]] && HERO_ARMS[parts[4]] ? { weight: parts[3], arms: parts[4] } : null;

    return (people === "human" || PEOPLES.includes(people)) && (sex === "m" || sex === "f") && (own !== "soldier" || parts.length >= 3) ? { people, sex, own, of } : null;
}

/**
 * The look a crowd's figure was made from, where a hero's colours can be worked out against it
 * (heroTint, heroBuild): a hero's kind's, the townsfolk's or a plain one shipped (SHIPPED_FIGURES),
 * the one figure they're all made from.
 * Null for a soldier's, in its uniform: a hero drawn as one is in the figure's own colours.
 */
export function heroFigureOf(key) {
    const kind = kindOf(key);

    if (!kind || kind.own === "soldier") {
        return null;
    }

    const plain = folkFigureLook({ people: kind.people, sex: kind.sex });

    return kind.of ? classLook(plain, `hero:${kind.people}:${kind.sex}:${kind.of.weight}:${kind.of.arms}`, kind.of) : plain;
}

/**
 * The kind of crowd a hero is drawn in for now (generated/multiplayer_scaling_plan.md 5-6: never
 * invisible while their own kind's figure is made): their own (their class's, `of`: heroClass's,
 * if it's given), if it's `made` (a function of a kind's key); else the nearest to it of the kinds made (`keys`: every kind's key, made or not):
 * their people's and sex's townsfolk's (the plain figure theirs is made from), then one of their
 * people of the other sex, then one of their sex of another people, then anyone's, a hero's or
 * the townsfolk's before a soldier's; and with none of those made, the plain figure of their sex
 * that ships with the game (SHIPPED_FIGURES, the plan's 5-12: at half the picture, so the last
 * drawn), or the other's. Null with none of those read either: nothing can be drawn yet.
 */
export function heroStandIn(hero, keys, made, theirs = null) {
    const of = isClass(theirs) ? theirs : null;
    const own = heroKind(hero, of);

    if (made(own)) {
        return own;
    }

    const people = heroPeople(hero);
    const sex = heroSex(hero);
    let best = null;
    let most = -1;

    for (const key of keys) {
        const kind = made(key) ? kindOf(key) : null;

        if (kind && kind.own !== "plain") {
            // (Their people counts for most, then their sex; then, of their class (`of`), a
            // figure bearing their kind of arms, and one in armour as heavy; then how plain it
            // is: the townsfolk's, a hero's plain one, a hero's of another class, and a
            // soldier's, in its uniform, the last)
            const fits =
                (kind.people === people ? 64 : 0) +
                (kind.sex === sex ? 32 : 0) +
                (of && kind.of?.arms === of.arms ? 16 : 0) +
                (of && kind.of?.weight === of.weight ? 8 : 0) +
                (kind.own === "folk" ? 3 : kind.own === "hero" ? (kind.of && of ? 1 : 2) : 0);

            if (fits > most) {
                [best, most] = [key, fits];
            }
        }
    }

    if (best) {
        return best;
    }

    const plain = SHIPPED_FIGURES.figures.filter(({ key }) => made(key));

    return (plain.find((each) => each.sex === sex) ?? plain[0])?.key ?? null;
}

/**
 * The kinds of hero's figures to ask for ahead of need in a world with other players in it, or
 * that can have (the plan's 5-12), in the order they're to be made, HEROES_AHEAD.most at the
 * most: the player's own people's (`own`: their hero), their own sex's first, then those of the
 * `others` there (their heroes, in their order). Each { key, figure } (heroKind, heroFigureLook).
 */
export function heroKindsAhead(own, others = [], most = HEROES_AHEAD.most) {
    const kinds = new Map();
    const add = (hero) => {
        if (hero && !kinds.has(heroKind(hero))) {
            kinds.set(heroKind(hero), heroFigureLook(hero));
        }
    };

    if (own) {
        const sex = heroSex(own);

        add(own);
        // (One of their people of the other sex: all that's read of them here is their body's)
        add({ race: own.race, shape: { macro: { gender: sex === "m" ? 0 : 1 } } });
    }

    others.forEach(add);

    return [...kinds].slice(0, most).map(([key, figure]) => ({ key, figure }));
}

/**
 * How many kinds of hero's figures are alive at once at the most (made or being made: the plan's
 * 5-8), where the quality doesn't say (world/view.js QUALITY heroKinds: 8 on Low and Medium, 10
 * on High): each holds 2.5 MB at the most on Low (world/crowd.js FIGURE_MOST).
 */
export const HERO_KINDS_MOST = 8;

/**
 * How long a kind of hero's figure that no one in a crowd is of is kept before it can be let go
 * of for another (ms): whoever was of it may only have stepped near and been dressed in full,
 * and be back in their crowd in a moment, their figure some seconds to make again.
 */
export const HERO_KINDS_SPARE = 20000;

/**
 * Which kinds of hero's figures to have (the plan's 5-8), no more than `most` alive: of those
 * `wanted` (each hero in a crowd's own kind's key, in the order they're held: the first matters
 * most) and those `alive` (the keys of the hero's kinds made or being made), returns
 * { ask: the kinds to ask for now, drop: the kinds alive to let go of first }. A kind alive that
 * someone wants is kept. With room, the kinds that serve the most heroes are asked for: a kind
 * counts for the heroes of it, and, while no figure of its people and sex is alive or asked for,
 * for all the heroes of that people and sex too (they'd be drawn as it, not as another people's:
 * heroStandIn); as many, the first wanted. Without room, a kind alive that no one wants is let
 * go of for each (the figures asked for ahead of need, a class no one's of any more), and never
 * one that's wanted, nor one of `keep` (those no one's wanted only a moment: HERO_KINDS_SPARE).
 */
export function heroKindsWanted(wanted, alive, most = HERO_KINDS_MOST, { keep = [] } = {}) {
    // (A kind's people and sex: "hero:orc:f" of "hero:orc:f:heavy:great")
    const body = (key) => String(key).split(":").slice(0, 3).join(":");
    const counts = new Map();
    const bodies = new Map();

    for (const key of wanted) {
        counts.set(key, (counts.get(key) ?? 0) + 1);
        bodies.set(body(key), (bodies.get(body(key)) ?? 0) + 1);
    }

    const have = new Set(alive);
    const kept = new Set(keep);
    const spare = [...have].filter((key) => !counts.has(key) && !kept.has(key));
    const covered = new Set([...have].filter((key) => counts.has(key) || have.size < most).map(body));
    const lacking = [...counts.keys()].filter((key) => !have.has(key));
    const worth = (key) => counts.get(key) + (covered.has(body(key)) ? 0 : bodies.get(body(key)));
    const ask = [];
    const drop = [];
    let room = most - have.size;

    while (lacking.length) {
        // (The most worth having now; the first wanted of those worth as much)
        const next = lacking.reduce((best, key) => (worth(key) > worth(best) ? key : best));

        if (room <= 0 && spare.length) {
            drop.push(spare.pop());
            room += 1;
        }

        if (room <= 0) {
            break;
        }

        lacking.splice(lacking.indexOf(next), 1);
        covered.add(body(next));
        ask.push(next);
        room -= 1;
    }

    return { ask, drop };
}
