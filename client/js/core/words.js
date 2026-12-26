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
//  - filled("Well met, {player}.", { player }): a line with named places, filled: English and
//    remembered as w's are (the core's talk, cries and threads).
//  - listOf(items): "a, b and c", English and remembered as w's are (the core's); listed(items)
//    is the same said in the player's language, now (the page's).
//  - t`Key##of the keyboard`: the same words meant otherwise are told apart by what follows
//    "##" at a template's end. It's no part of the English ("Key"), and all of the key.
//  - A capital the code put on a sentence after making it ("The wolf flees.", from w's "the
//    wolf flees.") doesn't lose it its words: it's found as it was made, and said with a capital.
//  - What a language runs together once a slot's filled is run together (TIDIED): Spanish's
//    "de el Foso" is "del Foso"; and what follows the word before it is chosen by it: Korean's
//    "{0}을(를)" is "검을", "도끼를".
//  - lower(text), lowerFirst(text): words the page has said, set in small letters to go inside a
//    sentence, but for a language whose nouns keep their capitals (CAPITALS): German.
//  - tr(text): a sentence made with w (or any whole sentence a language lists) said in the
//    player's language; anything else as it is (a name, a number, words already said so). A
//    sentence that reached here as plain English (kept in a save; sent by another's game) is
//    said too, where it fits a sentence the language lists.
//
// With no language read (English; a server; the tests) each gives back the English and keeps
// nothing.

/**
 * The languages the game can be read in, by code, each named in itself: in the order they're
 * offered (the title's flags, from the left; Game options' list). English first.
 */
export const LANGUAGES = Object.freeze({ en: "English", ja: "日本語", es: "Español", "zh-Hans": "简体中文", ko: "한국어", de: "Deutsch", fr: "Français", "pt-BR": "Português (Brasil)", it: "Italiano", "zh-Hant": "繁體中文", id: "Bahasa Indonesia" });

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

// What's told apart with no slot (w`Oak##a tavern's sign`, a table's): kept for good, there being
// only as many as the code has, and a table made once is never made again
const meant = new Map();
const keptOf = (text) => made.get(text) ?? meant.get(text);
const LIST = Symbol("list");
const FILLED = Symbol("filled");
const PLACES = /\{([A-Za-z]\w*)\}/g;
let lists = null;
let smalls = null;

/**
 * Read a language: its code and its words ({ English: said }), or nothing for English.
 * (The page's are globalThis.PELLAGOS_WORDS, read below; a test gives its own.)
 */
export function setWords(code = "en", given = null) {
    language = given ? code : "en";
    words = given ? given : null;
    marked = Boolean(given) && code === MARKED;
    lists = null;
    smalls = null;
    fits = null;
    fitted.clear();
    made.clear();
    meant.clear();
}

/** The language the game's being read in: "en", or another of LANGUAGES (or "xx", marked). */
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

// A key's words without what tells it from another of the same words: "Key##of the keyboard"
// is "Key" in English, and a key of its own for a language (docs/LANGUAGES.md, *The same words,
// meant otherwise*)
const TOLD_APART = "##";
const bare = (text) => (text.includes(TOLD_APART) ? text.slice(0, text.lastIndexOf(TOLD_APART)) : text);

const english = (strings, values) => {
    let text = strings[0];

    for (let at = 1; at < strings.length; at++) {
        text += `${values[at - 1]}${strings[at]}`;
    }

    return strings[strings.length - 1].includes(TOLD_APART) ? text.slice(0, text.lastIndexOf(TOLD_APART)) : text;
};

const mark = (text) => (marked && text !== "" ? `${MARKS[0]}${text}${MARKS[1]}` : text);

// A sentence by its key, each slot's own words said in the language too
function say(key, values) {
    if (key === LIST) {
        // (As the language lists things: "a, b y c"; "a、b、c")
        lists ??= marked ? null : new Intl.ListFormat(language, { style: "long", type: "conjunction" });

        return lists ? lists.format(values.map(slot)) : listEnglish(values.map(slot));
    }

    if (key === FILLED) {
        const [line, names] = values;

        return unmarked(line).replace(PLACES, (whole, name) => (names[name] === undefined || names[name] === null ? whole : slot(names[name])));
    }

    const said = Object.hasOwn(words, key) ? words[key] : bare(key);

    return values.length ? said.replace(/\{(\d+)\}/g, (whole, at) => (Number(at) < values.length ? slot(values[Number(at)]) : whole)) : said;
}

// Where a slot's words begin, in a language that joins them to the words before only there
// (SEAMED): a mark no words have, taken out again as the sentence is tidied
const SEAM = "\uE000";

// (A capital letter by itself is a key of the keyboard or an initial, never a word: "W" isn't the
// map's west, nor "A" the word "a")
const LETTER = /^[A-Z]$/;

const slot = (value) => `${SEAMED.includes(language) ? SEAM : ""}${typeof value === "string" && !LETTER.test(value) ? unmarked(value) : value}`;

// (A slot's words aren't marked again inside a marked sentence)
function unmarked(text) {
    // (What w made first: it may be told apart from the same words meant otherwise)
    const kept = keptOf(text);

    if (kept) {
        return say(kept[0], kept[1]);
    }

    return Object.hasOwn(words, text) ? words[text] : (recased(text) ?? refit(text) ?? uncapped(text) ?? text);
}

// A sentence the code began with a capital after it was made ("The wolf flees.", from w's "the
// wolf flees."): its first letter set small again, or null if it's small already (or no letter:
// Japanese has neither).
function lowered(text) {
    const first = String.fromCodePoint(text.codePointAt(0));
    const small = first.toLowerCase();

    return small === first ? null : small + text.slice(first.length);
}

// A sentence begun with a capital: its first letter, past what a language opens a sentence with
// (French sets a no-break space after its own; German's low marks; Korean's and Chinese's)
const OPENS = `¡¿«“„‚‘"'(\u00A0\u202F${SEAM}`;

function capped(text) {
    let at = 0;

    while (at < text.length && OPENS.includes(text[at])) {
        at++;
    }

    if (at >= text.length) {
        return text;
    }

    const first = String.fromCodePoint(text.codePointAt(at));

    return text.slice(0, at) + first.toUpperCase() + text.slice(at + first.length);
}

// A sentence that isn't found as it's given, found as it was before the code began it with a
// capital, and said begun with one. Null if it isn't found so either.
function uncapped(text) {
    const small = lowered(text);

    if (small === null) {
        return null;
    }

    const kept = keptOf(small);
    const said = kept ? say(kept[0], kept[1]) : Object.hasOwn(words, small) ? words[small] : refit(small);

    return said === null ? null : capped(said);
}

// Korean's particles, written both ways after a slot ("{0}을(를)"): which one's said is by whether
// the word before ends in a consonant. A Hangul letter says so itself (its last 28th); a number's
// read as it's said (일, 이, 삼...); a name in Latin letters by how it's most often written in
// Korean (one ending in l, m, n or ng ends in a consonant), a measure's sign by its name (미터)
const PARTICLES = Object.freeze({ "은(는)": ["은", "는"], "이(가)": ["이", "가"], "을(를)": ["을", "를"], "과(와)": ["과", "와"], "(으)로": ["으로", "로"], "(이)": ["이", ""] });
const MEASURES = Object.freeze(["km", "m", "cm", "mm", "s", "ms", "kg", "KB", "MB", "GB"]);
const DIGIT_ENDS = "ㅇㄹ-ㅇ--ㅇㄹㄹ-";
const RIEUL = 8;

// What a word ends in: "" (a vowel), "ㄹ", or another consonant ("ㅇ", whichever it is)
function endOf(word) {
    const last = word.at(-1);
    const code = last.codePointAt(0) - 0xac00;

    if (code >= 0 && code < 11172) {
        return code % 28 === 0 ? "" : code % 28 === RIEUL ? "ㄹ" : "ㅇ";
    }

    if (last >= "0" && last <= "9") {
        return DIGIT_ENDS[Number(last)].replace("-", "");
    }

    if (MEASURES.includes(word.replace(/^\d+/, ""))) {
        return "";
    }

    return /l$/i.test(word) ? "ㄹ" : /(m|n|ng)$/i.test(word) ? "ㅇ" : "";
}

function particle(whole, word, between, form) {
    const end = endOf(word);
    const [closed, open] = PARTICLES[form];

    // (ㄹ takes 로, as a vowel does)
    return `${word}${between}${end === "" || (end === "ㄹ" && form === "(으)로") ? open : closed}`;
}

// Italian's little words, each run into the article after it: di + il is "del", in + gli "negli"
const ITALIAN = Object.freeze({ di: "de", a: "a", da: "da", in: "ne", su: "su" });
const ARTICLES = Object.freeze({ il: "l ", lo: "llo ", la: "lla ", "l’": "ll’", i: "i ", gli: "gli ", le: "lle " });

function articulated(whole, before, word, article) {
    const joined = `${ITALIAN[word.toLowerCase()]}${ARTICLES[article.trimEnd().replace("'", "’")]}`;

    return `${before}${word.charAt(0) === word.charAt(0).toUpperCase() ? `${joined.charAt(0).toUpperCase()}${joined.slice(1)}` : joined}`;
}

// How a word begins with a vowel, for French to run "de" and its like into it ("onze", "oui" and an h don't)
const VOWEL = "(?!on[zc]e|oui)[aeiouàâäéèêëîïôöùûüœæ]";

/**
 * What a language runs together once a sentence's slots are filled, by its code: each a pattern
 * and what's put for it. Spanish's "de el" is "del" and "a el" is "al" (a name that keeps its
 * own article, "de El Salvador", is left); French's "de le" is "du", and its "de", "le" and
 * their like lose their vowel before another; German's "in dem" is "im"; Korean's particles are
 * chosen; Portuguese's "de o" is "do" and its "a a" is "à"; Italian's "di il" is "del", its "gli"
 * is "i" before most consonants and its "il" "l’" before an 8 or an 11, and its "a" and "e" are
 * "ad" and "ed" before their own vowel. All but Spanish and Korean do it only where a slot's own
 * words begin (SEAMED), as "de le trouver" and "in dem Turm" may be meant. Never English's;
 * never what w makes.
 */
export const TIDIED = Object.freeze({
    es: Object.freeze([
        [/(^|[^\p{L}\p{N}])([Dd])e el(?![\p{L}\p{N}])/gu, "$1$2el"],
        [/(^|[^\p{L}\p{N}])([Aa]) el(?![\p{L}\p{N}])/gu, "$1$2l"],
    ]),
    ko: Object.freeze([
        [/([\p{L}\p{N}]+|%)((?:<\/?\d+\/?>|["'”’」』)\]»〉》…!?.])*)(은\(는\)|이\(가\)|을\(를\)|과\(와\)|\(으\)로|\(이\))/gu, particle],
    ]),
    de: Object.freeze([
        [/(^|[^\p{L}\p{N}])([IiAa])n \uE000+dem (?=\S)/gu, "$1$2m "],
        [/(^|[^\p{L}\p{N}])([IiAa])n \uE000+das (?=\S)/gu, "$1$2ns "],
        [/(^|[^\p{L}\p{N}])([Zz])u \uE000+de([mr]) (?=\S)/gu, "$1$2u$3 "],
        [/(^|[^\p{L}\p{N}])([Vv])on \uE000+dem (?=\S)/gu, "$1$2om "],
        [/(^|[^\p{L}\p{N}])([Bb])ei \uE000+dem (?=\S)/gu, "$1$2eim "],
    ]),
    fr: Object.freeze([
        [/(^|[^\p{L}\p{N}])([Dd])e \uE000+le (?=\S)/gu, "$1$2u "],
        [/(^|[^\p{L}\p{N}])([Dd])e \uE000+les (?=\S)/gu, "$1$2es "],
        [/(^|[^\p{L}\p{N}])à \uE000+le(s?) (?=\S)/gu, (whole, before, many) => `${before}au${many ? "x" : ""} `],
        [/(^|[^\p{L}\p{N}])À \uE000+le(s?) (?=\S)/gu, (whole, before, many) => `${before}Au${many ? "x" : ""} `],
        [new RegExp(`(^|[^\\p{L}\\p{N}])(?:(d|n|s|m|t|qu|jusqu|lorsqu|puisqu)e|(l)[ea]) \\uE000+(?=${VOWEL})`, "giu"), "$1$2$3’"],
    ]),
    "pt-BR": Object.freeze([
        [/(^|[^\p{L}\p{N}])([Dd])e \uE000+([oa]s?) (?=\S)/gu, "$1$2$3 "],
        [/(^|[^\p{L}\p{N}])em \uE000+([oa]s?) (?=\S)/gu, "$1n$2 "],
        [/(^|[^\p{L}\p{N}])Em \uE000+([oa]s?) (?=\S)/gu, "$1N$2 "],
        [/(^|[^\p{L}\p{N}])([Pp])or \uE000+([oa]s?) (?=\S)/gu, "$1$2el$3 "],
        [/(^|[^\p{L}\p{N}])([Aa]) \uE000+(os?) (?=\S)/gu, "$1$2$3 "],
        [/(^|[^\p{L}\p{N}])a \uE000+a(s?) (?=\S)/gu, "$1à$2 "],
        [/(^|[^\p{L}\p{N}])A \uE000+a(s?) (?=\S)/gu, "$1À$2 "],
    ]),
    it: Object.freeze([
        // (Written "gli {0}", "degli {0}" for so many of anything: "i", "dei" before most consonants)
        [/(^|[^\p{L}\p{N}])((?:de|a|da|ne|su)?g)li \uE000+(?!gn|ps|pn)(?=[bcdfglmpqrtv]|s[aeiou])/giu, (whole, before, word) => `${before}${word.length > 1 ? word.slice(0, -1) : ""}${word === "G" ? "I" : "i"} `],
        [/(^|[^\p{L}\p{N}])([Dd]i|[Aa]|[Dd]a|[Ii]n|[Ss]u) \uE000+((?:il|lo|la|i|gli|le) (?=\S)|l[’'](?=\p{L}))/gu, articulated],
        // (A number that's said with a vowel first: uno, otto and all that begin so, undici)
        [/(^|[^\p{L}\p{N}])(i|de|a|da|ne|su)l \uE000+(?=8|11(?!\d)|1(?![\d.]))/giu, (whole, before, word) => `${before}${/^i$/i.test(word) ? (word === "I" ? "L’" : "l’") : `${word}ll’`}`],
        [/(^|[^\p{L}\p{N}])([Aa]) \uE000+(?=[aàá])/giu, "$1$2d "],
        [/(^|[^\p{L}\p{N}])([Ee]) \uE000+(?=[eèé])/giu, "$1$2d "],
    ]),
});
/** The languages whose words are joined only where a slot's begin. */
const SEAMED = Object.freeze(["de", "fr", "pt-BR", "it"]);

function tidied(text) {
    const each = Object.hasOwn(TIDIED, language) ? TIDIED[language] : null;

    if (!each) {
        return text;
    }

    let tidy = text;

    for (const [pattern, put] of each) {
        tidy = tidy.replace(pattern, put);
    }

    return tidy.replaceAll(SEAM, "");
}

/** The languages whose nouns keep their capitals wherever they are: their words are never set in small letters. */
export const CAPITALS = Object.freeze(["de"]);

/**
 * Words set in small letters, to go inside a sentence (the page's): said in the player's
 * language already or not. A language whose nouns keep their capitals has them as it says them.
 * Nothing given is given back (`lower(kind?.name) ?? t`something``).
 */
export const lower = (text) => (typeof text !== "string" || CAPITALS.includes(language) ? text : text.toLowerCase());

/** A sentence that's to follow another's colon, its first letter set small, the same way. */
export const lowerFirst = (text) => (typeof text !== "string" || CAPITALS.includes(language) ? text : `${text.charAt(0).toLowerCase()}${text.slice(1)}`);

// A sentence that reached here as plain English: kept in a save, sent by another's game, or
// made so long ago it's no longer remembered. It's said all the same if it fits a sentence the
// language lists: its slots are read back out of it, and each said in its turn. Only sentences
// with enough of their own words to be told by (FITTED) are tried, the longest first; one told
// apart by what it means ("The Red {0}##a tavern's name", "{0} Castle##...") needs fewer
// (FITTED_MEANT): the code said what it is.
const FITTED = 8;
const FITTED_MEANT = 4;
const FITS_KEPT = 4000;
let fits = null;
const fitted = new Map();
let fitting = 0;

function fitsOf() {
    const found = new Map();

    for (const key of Object.keys(words)) {
        const parts = bare(key).split(/(\{\d+\}|\{[A-Za-z]\w*\})/);

        if (parts.length < 3) {
            continue;
        }

        const own = parts.filter((_, at) => at % 2 === 0).join("");

        if (own.replace(/\s/g, "").length < (key.includes(TOLD_APART) ? FITTED_MEANT : FITTED)) {
            continue;
        }

        const slots = parts.filter((_, at) => at % 2 === 1).map((part) => part.slice(1, -1));
        const source = parts.map((part, at) => (at % 2 ? "([\\s\\S]+?)" : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("");
        const from = parts[0].length >= 3 ? parts[0].slice(0, 3) : "";

        found.set(from, [...(found.get(from) ?? []), { key, slots, own: own.length, fit: new RegExp(`^${source}$`) }]);
    }

    for (const each of found.values()) {
        each.sort((a, b) => b.own - a.own);
    }

    return found;
}

// What a sentence fits: [key, values] as w would have kept it, or null
function fit(text) {
    if (text.length < FITTED || !text.includes(" ") || fitting > 3) {
        return null;
    }

    if (fitted.has(text)) {
        return fitted.get(text);
    }

    fits ??= fitsOf();

    let kept = null;

    for (const { key, slots, fit: pattern } of [...(fits.get(text.slice(0, 3)) ?? []), ...(fits.get("") ?? [])]) {
        const match = pattern.exec(text);

        if (match) {
            if (/^\d+$/.test(slots[0])) {
                const values = [];

                slots.forEach((slot, at) => (values[Number(slot)] ??= match[at + 1]));
                kept = [key, values];
            } else {
                kept = [FILLED, [key, Object.fromEntries(slots.map((slot, at) => [slot, match[at + 1]]).reverse())]];
            }

            break;
        }
    }

    if (fitted.size >= FITS_KEPT) {
        fitted.clear();
    }

    fitted.set(text, kept);

    return kept;
}

// A sentence said by what it fits, or null
function refit(text) {
    const kept = fit(text);

    if (!kept) {
        return null;
    }

    fitting++;

    try {
        return say(kept[0], kept[1]);
    } finally {
        fitting--;
    }
}

// A slot's words that the code set in small letters, or began with a capital, before putting
// them in a sentence ("giant rat", from the core's "Giant rat"; "Orcish", from "orcish"): what
// the language says for them as they were, set the same way. Null if it says nothing for them.
function recased(text) {
    if (smalls === null) {
        smalls = new Map();

        for (const key of Object.keys(words)) {
            const small = key.toLowerCase();

            if (!smalls.has(small)) {
                smalls.set(small, key);
            }
        }
    }

    const key = smalls.get(text.toLowerCase());

    if (key === undefined || key.includes("{")) {
        return null;
    }

    const said = words[key];

    return text === key.toLowerCase() ? lower(said) : text[0] !== key[0] && text[0] === key[0].toUpperCase() ? said[0].toUpperCase() + said.slice(1) : said;
}

const listEnglish = (items) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : String(items[0] ?? ""));

function remember(text, key, values) {
    if (words !== null && values.length === 0 && typeof key === "string" && key !== text) {
        meant.set(text, [key, values]);
    } else if (words !== null) {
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

/**
 * English, remembered for tr (the core's): w`The ${people} have declared war`. (Words with no
 * slot, a table's "Giant rat", are their own key: nothing's kept for them, unless they're told
 * apart from the same words meant otherwise.)
 */
export function w(strings, ...values) {
    if (words === null || (strings.length === 1 && !strings[0].includes(TOLD_APART))) {
        return english(strings, values);
    }

    return remember(english(strings, values), keyOf(strings), values);
}

/**
 * A line with named places in it filled in, "Well met, {player}." (the core's: talk, cries,
 * threads): English, remembered for tr, which says the line in the player's language and fills
 * it with the same, each said so too. A place `names` hasn't is left as it's written (so a
 * line can be filled again, with more).
 */
export function filled(text, names) {
    const line = String(text);
    const full = line.replace(PLACES, (whole, name) => names[name] ?? whole);

    // (A line nothing's filled into is its own key, or what w or an earlier filling made it:
    // nothing more's kept for it)
    return full === line ? line : remember(full, FILLED, [line, names]);
}

/** Things listed, "a, b and c": English, remembered for tr (the core's). */
export function listOf(items) {
    const each = [...items];

    return remember(listEnglish(each), LIST, each);
}

/** Things listed as the player's language lists them, now (the page's). */
export function listed(items) {
    const each = [...items];

    return words === null ? listEnglish(each) : mark(tidied(say(LIST, each)));
}

/** In the player's language, now (the page's): t`Sells for ${price} gold`. */
export function t(strings, ...values) {
    return words === null ? english(strings, values) : mark(tidied(say(keyOf(strings), values)));
}

/**
 * What w made, or a whole sentence a language lists, in the player's language; anything else
 * as it's given. (One the code began with a capital after it was made is found without it, and
 * said with one.)
 */
export function tr(text) {
    if (words === null || typeof text !== "string" || text === "") {
        return text;
    }

    const kept = keptOf(text);

    if (kept) {
        return mark(tidied(say(kept[0], kept[1])));
    }

    if (Object.hasOwn(words, text)) {
        return mark(tidied(words[text]));
    }

    // (As it's given; or as it was before the code began it with a capital)
    const again = refit(text) ?? uncapped(text);

    return again === null ? text : mark(tidied(again));
}

/** Whether a sentence would be said otherwise than as it's given (a language lists it, or w made it). */
export const known = (text) => words !== null && typeof text === "string" && (Object.hasOwn(words, text) || keptOf(text) !== undefined);

// The page's language, read before any module (client/index.html)
if (globalThis.PELLAGOS_WORDS) {
    setWords(globalThis.PELLAGOS_LANGUAGE, globalThis.PELLAGOS_WORDS);
}
