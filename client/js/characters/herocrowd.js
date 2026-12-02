// Other players' heroes drawn in crowds (world/crowd.js; app/game.js #heroRoom; generated/
// multiplayer_scaling_plan.md 5-2), past the bodies' budget and far from the camera: all of a
// people and a sex drawn as one figure, the one their people's townsfolk are drawn from
// (characters/folkcrowd.js folkFigureLook: plain and light, carrying nothing), each in their own
// colours (heroTint: their skin's, what they wear's and their hair's) and as tall and broad as
// they are (heroBuild). What they carry and what their armour's shaped like isn't seen so (the
// plan's 5-8). Pure data, no DOM.

import { folkBuild, folkFigureLook, folkTint } from "./folkcrowd.js";
import { PEOPLES } from "./peoples.js";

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
// townsfolk's ("folk:orc:f"), a soldier's ("orc:f:sword"); null for any other (a herd's, a
// follower's own, one of the wild's)
function kindOf(key) {
    const parts = String(key).split(":");
    const [people, sex, own] = parts[0] === "hero" || parts[0] === "folk" ? [parts[1], parts[2], parts[0]] : [parts[0], parts[1], "soldier"];

    return (people === "human" || PEOPLES.includes(people)) && (sex === "m" || sex === "f") && (own !== "soldier" || parts.length >= 3) ? { people, sex, own } : null;
}

/**
 * The look a crowd's figure was made from, where a hero's colours can be worked out against it
 * (heroTint, heroBuild): a hero's kind's, or the townsfolk's, the one figure both are made from.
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
 * the townsfolk's before a soldier's. Null with none of those made: nothing can be drawn yet.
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

        if (kind) {
            // (Their people counts for most, then their sex, then how plain it is)
            const fits = (kind.people === people ? 8 : 0) + (kind.sex === sex ? 4 : 0) + (kind.own === "folk" ? 2 : kind.own === "hero" ? 1 : 0);

            if (fits > most) {
                [best, most] = [key, fits];
            }
        }
    }

    return best;
}
