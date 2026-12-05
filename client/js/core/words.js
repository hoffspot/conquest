// The game's words in another language (docs/LANGUAGES.md). The game's written in English, and
// its English is the key to every other language's words: a language is a list of English
// sentences, each with how it's said (client/js/i18n/<language>/*.js), read by the page before
// any of the game's code (client/index.html), so it's here by the time anything's worded.
//
//  - t`Sells for ${price} gold`: said in the player's language, now. The page's own way
//    (client/js/app, main.js). Its key is the sentence with its slots numbered, "Sells for {0}
//    gold"; a language says it with the slots where it wants them, "{0}ゴールドで売れる".
//  - w`The ${people} have declared war`: English, always, and remembered: tr() of it, later and
//    by the page, says it in the player's language, its slots' own words said so too. The
//    core's way (client/js/core): what a host makes, keeps and sends is the same whatever
//    language its player reads, so nothing here may use t.
//  - listOf(items): "a, b and c", English and remembered as w's are (the core's); listed(items)
//    is the same said in the player's language, now (the page's).
//  - tr(text): a sentence made with w (or any whole sentence a language lists) said in the
//    player's language; anything else as it is (a name, a number, words already said so).
//
// With no language read (English; a server; the tests) each gives back the English and keeps
// nothing.

/** The languages the game can be read in, by code, each named in itself. */
export const LANGUAGES = Object.freeze({ en: "English", es: "Español", ja: "日本語" });

/**
 * A language for looking for what's not been worded yet: everything said through t, w or tr is
 * set in these marks, so what's left bare on the screen is what's still to do (?lang=xx).
 */
export const MARKED = "xx";
export const MARKS = Object.freeze(["⟦", "⟧"]);

/** How many of w's sentences are remembered at once: the oldest are let go past twice this. */
export const REMEMBERED = 4000;

let language = "en";
let words = null;
let marked = false;

// What w made: its English → [key, values] (a list: [LIST, items])
const made = new Map();
const LIST = Symbol("list");
let lists = null;

/**
 * Read a language: its code and its words ({ English: said }), or nothing for English.
 * (The page's are globalThis.PELLAGOS_WORDS, read below; a test gives its own.)
 */
export function setWords(code = "en", given = null) {
    language = given ? code : "en";
    words = given ? given : null;
    marked = Boolean(given) && code === MARKED;
    lists = null;
    made.clear();
}

/** The language the game's being read in: "en", "es", "ja" (or "xx", marked). */
export const languageOf = () => language;

/** Whether the game's read in anything but English. */
export const worded = () => words !== null;

const keyOf = (strings) => {
    let key = strings[0];

    for (let at = 1; at < strings.length; at++) {
        key += `{${at - 1}}${strings[at]}`;
    }

    return key;
};

const english = (strings, values) => {
    let text = strings[0];

    for (let at = 1; at < strings.length; at++) {
        text += `${values[at - 1]}${strings[at]}`;
    }

    return text;
};

const mark = (text) => (marked && text !== "" ? `${MARKS[0]}${text}${MARKS[1]}` : text);

// A sentence by its key, each slot's own words said in the language too
function say(key, values) {
    if (key === LIST) {
        // (As the language lists things: "a, b y c"; "a、b、c")
        lists ??= marked ? null : new Intl.ListFormat(language, { style: "long", type: "conjunction" });

        return lists ? lists.format(values.map(slot)) : listEnglish(values.map(slot));
    }

    const said = Object.hasOwn(words, key) ? words[key] : key;

    return values.length ? said.replace(/\{(\d+)\}/g, (whole, at) => (Number(at) < values.length ? slot(values[Number(at)]) : whole)) : said;
}

const slot = (value) => (typeof value === "string" ? unmarked(value) : String(value));

// (A slot's words aren't marked again inside a marked sentence)
function unmarked(text) {
    if (Object.hasOwn(words, text)) {
        return words[text];
    }

    const kept = made.get(text);

    return kept ? say(kept[0], kept[1]) : text;
}

const listEnglish = (items) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : String(items[0] ?? ""));

function remember(text, key, values) {
    if (words !== null) {
        if (made.size >= REMEMBERED * 2) {
            let over = REMEMBERED;

            for (const each of made.keys()) {
                made.delete(each);

                if (--over <= 0) {
                    break;
                }
            }
        }

        made.delete(text);
        made.set(text, [key, values]);
    }

    return text;
}

/** English, remembered for tr (the core's): w`The ${people} have declared war`. */
export function w(strings, ...values) {
    return remember(english(strings, values), words === null ? null : keyOf(strings), values);
}

/** Things listed, "a, b and c": English, remembered for tr (the core's). */
export function listOf(items) {
    const each = [...items];

    return remember(listEnglish(each), LIST, each);
}

/** Things listed as the player's language lists them, now (the page's). */
export function listed(items) {
    const each = [...items];

    return words === null ? listEnglish(each) : mark(say(LIST, each));
}

/** In the player's language, now (the page's): t`Sells for ${price} gold`. */
export function t(strings, ...values) {
    return words === null ? english(strings, values) : mark(say(keyOf(strings), values));
}

/**
 * What w made, or a whole sentence a language lists, in the player's language; anything else
 * as it's given.
 */
export function tr(text) {
    if (words === null || typeof text !== "string" || text === "") {
        return text;
    }

    if (Object.hasOwn(words, text)) {
        return mark(words[text]);
    }

    const kept = made.get(text);

    return kept ? mark(say(kept[0], kept[1])) : text;
}

/** Whether a sentence would be said otherwise than as it's given (a language lists it, or w made it). */
export const known = (text) => words !== null && typeof text === "string" && (Object.hasOwn(words, text) || made.has(text));

// The page's language, read before any module (client/index.html)
if (globalThis.PELLAGOS_WORDS) {
    setWords(globalThis.PELLAGOS_LANGUAGE, globalThis.PELLAGOS_WORDS);
}
