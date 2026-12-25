// What the loading screen says of each group of files the manifest lists (scripts/build-manifest.js
// makes it: app/manifest.js, English, by its `id`), in the player's language: what it is, and of
// those not just a product's name, whose it is or what it's of. test/words.test.js holds these to
// the manifest: a group added there, or reworded, is worded here too.

import { t } from "../core/words.js";

export const GROUP_LABELS = Object.freeze({
    engine: t`3D engine`,
    navigation: t`Ways over the world`,
    code: t`Game code`,
    body: t`Body and shapes`,
    skin: t`Skin details`,
    fonts: t`Lettering`,
});

export const GROUP_DETAILS = Object.freeze({
    body: t`CharMorph's Vitruvian, with MakeHuman's sliders`,
    skin: t`Its own skin's pictures, MakeHuman masks carried over, and the mouth's inside`,
    fonts: t`UnifrakturMaguntia, for the tavern's signs`,
});

/** A group's label and detail as they're shown: its own words, or the manifest's for one with none (a product's name). */
export const labelOf = ({ id, label }) => GROUP_LABELS[id] ?? label;
export const detailOf = ({ id, detail }) => GROUP_DETAILS[id] ?? detail;
