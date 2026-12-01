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
