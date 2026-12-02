// Other players' heroes drawn in crowds (world/crowd.js; app/game.js #heroRoom; generated/
// multiplayer_scaling_plan.md 5-2), past the bodies' budget and far from the camera: all of a
// people and a sex drawn as one figure, the one their people's townsfolk are drawn from
// (characters/folkcrowd.js folkFigureLook: plain and light, carrying nothing), each in their own
// colours (heroTint: their skin's, what they wear's and their hair's) and as tall and broad as
// they are (heroBuild). What they carry and what their armour's shaped like isn't seen so (the
// plan's 5-8). Pure data, no DOM.

import { weaponOf } from "../core/weapons.js";
import { folkBuild, folkFigureLook, folkTint } from "./folkcrowd.js";
import { PEOPLES } from "./peoples.js";

/**
 * What a hero's figure in a crowd is made doing (heroFigureSpec): fighting bare-handed (no
 * weapon's seen on it) and casting, whatever they fight with.
 */
export const HERO_FIGURE = Object.freeze({ weapon: "gauntlets", cast: "castStun" });

/**
 * What a hero's kind's figure is made from (world/crowd.js makingTemplate's): the `figure` it
 * looks like (heroFigureLook), on its guard as one who fights bare-handed is, striking so, and
 * casting.
 */
export function heroFigureSpec(figure) {
    const blow = weaponOf(HERO_FIGURE.weapon)?.attacks[0] ?? null;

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

/** The kind of crowd the heroes of a people and a sex are drawn in (world/crowd.js Crowd's). */
export function heroKind(hero) {
    return `hero:${heroPeople(hero)}:${heroSex(hero)}`;
}

/** The look the figure of a hero's kind is made from: their people's and sex's townsfolk's. */
export function heroFigureLook(hero) {
    return folkFigureLook({ people: heroPeople(hero), sex: heroSex(hero) });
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

    return (people === "human" || PEOPLES.includes(people)) && (sex === "m" || sex === "f") && (own !== "soldier" || parts.length >= 3) ? { people, sex, own } : null;
}

/**
 * The look a crowd's figure was made from, where a hero's colours can be worked out against it
 * (heroTint, heroBuild): a hero's kind's, the townsfolk's or a plain one shipped (SHIPPED_FIGURES),
 * the one figure they're all made from.
 * Null for a soldier's, in its uniform: a hero drawn as one is in the figure's own colours.
 */
export function heroFigureOf(key) {
    const kind = kindOf(key);

    return kind && kind.own !== "soldier" ? folkFigureLook({ people: kind.people, sex: kind.sex }) : null;
}

/**
 * The kind of crowd a hero is drawn in for now (generated/multiplayer_scaling_plan.md 5-6: never
 * invisible while their own kind's figure is made): their own, if it's `made` (a function of a
 * kind's key); else the nearest to it of the kinds made (`keys`: every kind's key, made or not):
 * their people's and sex's townsfolk's (the plain figure theirs is made from), then one of their
 * people of the other sex, then one of their sex of another people, then anyone's, a hero's or
 * the townsfolk's before a soldier's; and with none of those made, the plain figure of their sex
 * that ships with the game (SHIPPED_FIGURES, the plan's 5-12: at half the picture, so the last
 * drawn), or the other's. Null with none of those read either: nothing can be drawn yet.
 */
export function heroStandIn(hero, keys, made) {
    const own = heroKind(hero);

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
            // (Their people counts for most, then their sex, then how plain it is)
            const fits = (kind.people === people ? 8 : 0) + (kind.sex === sex ? 4 : 0) + (kind.own === "folk" ? 2 : kind.own === "hero" ? 1 : 0);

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
