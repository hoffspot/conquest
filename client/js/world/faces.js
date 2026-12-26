// The faces words are drawn in where they're painted on a canvas, not set by the page: the signs
// of the world (art/kits/signs.js) and the map's names (app/worldmap.js). The page's own faces
// are the style sheet's (client/styles.css, `html:lang(ja)` and its like): these are the same families, for
// what a style sheet can't reach.
//
// A sign's blackletter (UnifrakturMaguntia, client/fonts) has Latin letters only, Spanish's,
// German's and French's among them (á ñ ü ß ç œ), and nothing of Japanese, Chinese or Korean. A name is lettered whole in one face:
// in blackletter if it has every letter of it, and otherwise in a serif that has.

import { languageOf } from "../core/words.js";

/** The font the signs' names are lettered in, and where it's served from. */
export const SIGN_FONT = Object.freeze({ family: "UnifrakturMaguntia", url: "fonts/UnifrakturMaguntia.woff2" });

/**
 * The faces a language's own letters are drawn in, ahead of the Latin ones, by its code: the
 * device's own, as the page's are (client/styles.css `html:lang(ja)`, --font-display).
 */
export const LANGUAGE_FACES = Object.freeze({
    ja: "\"Hiragino Mincho ProN\", \"Yu Mincho\", \"Noto Serif CJK JP\", \"Noto Serif JP\"",
    "zh-Hans": "\"Songti SC\", \"STSong\", \"SimSun\", \"Noto Serif CJK SC\", \"Noto Serif SC\"",
    "zh-Hant": "\"Songti TC\", \"PMingLiU\", \"MingLiU\", \"Noto Serif CJK TC\", \"Noto Serif TC\"",
    ko: "\"AppleMyungjo\", \"Batang\", \"Noto Serif CJK KR\", \"Noto Serif KR\"",
});

/**
 * A list of faces (`latin`: as a canvas's font has them, "Georgia, serif") with the language's
 * own ahead of them, if it has any: the same list in English and any other in Latin letters.
 */
export function drawnFaces(latin, language = languageOf()) {
    return Object.hasOwn(LANGUAGE_FACES, language) ? `${LANGUAGE_FACES[language]}, ${latin}` : latin;
}

// What the blackletter has letters for: the Latin of English and of western Europe's languages
// (read out of the font: every letter here is drawn by it), and the marks set with them
const BLACKLETTER = /^[ -~¡-öø-ÿŒœŸ–—‘’“”…]*$/;

/** Whether the signs' blackletter has every letter of some words (so they're lettered in it whole). */
export function blackletterHas(text) {
    return BLACKLETTER.test(String(text));
}

// How big a plain serif's letters are drawn where blackletter's were to be: its letters (and
// Japanese's above all, each as tall as the line) fill more of their height
const PLAIN = 0.78;

/**
 * A canvas's font for a sign's name, `size` pixels in blackletter: the blackletter, if it has
 * every letter of the name; else a bold serif that has, the language's own first, a little
 * smaller. Never the two mixed in one name.
 */
export function signFont(size, text, language = languageOf()) {
    if (blackletterHas(text)) {
        return `${size}px "${SIGN_FONT.family}", "Palatino Linotype", Georgia, serif`;
    }

    return `bold ${Math.round(size * PLAIN)}px ${drawnFaces("\"Palatino Linotype\", Georgia, serif", language)}`;
}

/** A canvas's font for a fingerpost's letters: plain, bold and black, to be read from the road. */
export function roadFont(size, language = languageOf()) {
    return `bold ${size}px ${drawnFaces("Georgia, \"Palatino Linotype\", \"Times New Roman\", serif", language)}`;
}

/** The map's names' faces (app/worldmap.js): the language's own ahead of its serif's. */
export function mapFaces(language = languageOf()) {
    return drawnFaces("Georgia, \"Times New Roman\", serif", language);
}
