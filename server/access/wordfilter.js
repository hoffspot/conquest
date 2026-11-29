// The filter for public worlds (generated/multiplayer_scaling_plan.md 6B-8): what a hero or a
// player may not be called there, and what may not be shouted or said to the area channel.
//
// It is short on purpose. It catches the handful of words nobody should have to read from a
// stranger, however they're dressed up, and names that pass for the server's own; reports and
// moderators do the rest (docs/MODERATION.md). It isn't run in any world that isn't public.
//
// How a word's found. The text is split at its spaces, and each piece **normalised**
// (`normalise`): lower case, accents taken off, look-alike letters and digits read as the letters
// they stand for (0 as o, 1 as i, 3 as e, 4 as a, 5 as s, 7 as t, @ as a, $ as s, the Cyrillic and
// Greek letters that look Latin as Latin), and everything that isn't a letter dropped (so dots and
// dashes between letters go). A letter said three times or more is read twice, and, a second
// way, any letter repeated is read once. Then:
//   - a piece that **is** a blocked word, with or without a common ending (s, es, ed, er, ing, y);
//   - single letters spaced out, read together ("b a d");
//   - a blocked word of seven letters or more **inside** a longer piece.
// Shorter words are only ever matched whole: looked for inside others, they'd catch "therapist"
// and "grape". That lets some dressing-up through, which is what reports are for.
//
// The shipped words aren't in this file: only their hashes are (BLOCKED_HASHES, of the
// normalised word), so the repository holds no slurs. A server's owner adds their own in
// `blocked-words.txt` in the data folder, a word a line (`wordsOf`); those are plain, and theirs.
//
// **Reserved** words are for names alone: a hero or a player can't be called anything that reads
// as the server's own voice (RESERVED).
//
// **Links** are taken out of what's shouted or said to the area (`withoutLinks`): the line's
// still said, with "[link]" where one was.

import { createHash } from "node:crypto";

/** The server's own blocked words, in its data folder: a word a line. */
export const BLOCKED_WORDS_FILE = "blocked-words.txt";

/** What a look-alike's read as. */
const ALIKE = Object.freeze({
    0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", "@": "a", $: "s", "!": "i", "|": "i", "€": "e", "£": "l",
    а: "a", в: "b", е: "e", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", х: "x", і: "i", ј: "j", ѕ: "s",
    α: "a", β: "b", ε: "e", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x",
});

/** Names nobody but the server speaks under: a name that has one in it (normalised) is refused. */
export const RESERVED = Object.freeze(["admin", "moderator", "pelagos", "sysop", "oficial"]);

/** The shipped blocked words, as the hash of each normalised (`hashOf`): never the words. */
export const BLOCKED_HASHES = Object.freeze([
    "09a3bc4eb665d6b7", "1935712e9712a8cc", "1c2ccf77d13b991c", "1cb18cd14057eb9f", "1d9a2eead3841e79", "291a19ec58981208",
    "3da6830bdbb278ed", "40882524e85618e3", "40fe457ddd854679", "46226e0746383942", "46cd68b577b571c8", "4b474f9e13580d85",
    "59af2fc5b624782d", "5a0bbd571e9e1644", "683a3b1f594965f7", "6b5f09bc0e357076", "7276ec5cc2f4ec0a", "8b6374ee7d7fcaef",
    "8c227efdaa3d5fa8", "9f857eeb4e328909", "a0174b0b88a701be", "a0747bacc5db1401", "ca707e3d02f25f7a", "cf9e15555bedcf2f",
    "d50ed4fe801592a6", "d6e2b4fa5355de74", "dfc8b466259edfb8", "eafecc1293f37736", "f3236a71f5d71890", "fbd55839bd3c045f",
    "ff75a388f6ad873a",
]);

/** The longest and shortest a blocked word may be (normalised), and how long one must be to be looked for inside a longer piece. */
export const WORD_LENGTH = Object.freeze({ least: 3, most: 16, inside: 7 });

/** The lengths of the shipped words that are looked for inside longer pieces (their hashes don't say). */
export const INSIDE_LENGTHS = Object.freeze([7, 9, 10, 12]);

/** Endings a blocked word may carry and still be it. */
const ENDINGS = Object.freeze(["s", "z", "es", "ed", "er", "ers", "ing", "y"]);

/** A normalised word's hash, as the shipped list keeps them. */
export const hashOf = (word) => createHash("sha256").update(`pellagos-words:${word}`).digest("hex").slice(0, 16);

/**
 * Text as the filter reads it: letters alone, look-alikes read as what they stand for; a letter
 * said three times or more read twice, or, with `once`, any letter repeated read once.
 */
export function normalise(text, { once = false } = {}) {
    let out = "";

    for (const char of String(text ?? "").normalize("NFKD").toLowerCase()) {
        const letter = ALIKE[char] ?? char;

        if (/^[a-z]$/.test(letter) && !(letter === out.at(-1) && (once || letter === out.at(-2)))) {
            out += letter;
        }
    }

    return out;
}

/** A server's own blocked words, from its file's text: a word a line, as letters; "#" begins a note; too short or long left out. */
export function wordsOf(text) {
    return [...new Set(String(text ?? "").split(/\r?\n/).map((line) => normalise(line.split("#")[0])).filter((word) => word.length >= WORD_LENGTH.least && word.length <= WORD_LENGTH.most))];
}

export class WordFilter {
    /** @param {string[]} [extra] - The server's own blocked words (wordsOf), beside the shipped ones. */
    constructor(extra = []) {
        const own = extra.flatMap((word) => [normalise(word), normalise(word, { once: true })]).filter((word) => word.length >= WORD_LENGTH.least);

        this.hashes = new Set([...BLOCKED_HASHES, ...own.map(hashOf)]);
        this.inside = [...new Set([...INSIDE_LENGTHS, ...own.map((word) => word.length).filter((length) => length >= WORD_LENGTH.inside)])];
    }

    // Whether a piece (normalised) is a blocked word, with or without an ending, or has a long one inside it
    #piece(letters) {
        if (this.hashes.has(hashOf(letters)) || ENDINGS.some((ending) => letters.length > ending.length + 2 && letters.endsWith(ending) && this.hashes.has(hashOf(letters.slice(0, -ending.length))))) {
            return true;
        }

        for (const length of this.inside) {
            for (let from = 0; from + length <= letters.length; from++) {
                if (this.hashes.has(hashOf(letters.slice(from, from + length)))) {
                    return true;
                }
            }
        }

        return false;
    }

    /** Whether text has a blocked word in it, however it's dressed. */
    blocked(text) {
        const pieces = String(text ?? "").split(/\s+/).filter(Boolean);
        const read = [];
        let spelled = "";

        // (Single letters spaced out, read together)
        for (const piece of [...pieces, ""]) {
            const letters = normalise(piece);

            if (letters.length === 1) {
                spelled += letters;
            } else {
                if (spelled.length > 1) {
                    read.push(spelled);
                }

                spelled = "";
                read.push(piece);
            }
        }

        return read.some((piece) => [normalise(piece), normalise(piece, { once: true })].some((letters) => letters.length >= WORD_LENGTH.least && this.#piece(letters)));
    }

    /** Whether a name may be gone by in a public world: no blocked word in it, and none of the server's own (RESERVED). */
    nameAllowed(name) {
        const letters = normalise(name, { once: true });

        return letters.length > 0 && !RESERVED.some((word) => letters.includes(word)) && !this.blocked(name) && !this.blocked(String(name).replace(/[\s'-]+/g, ""));
    }

    /**
     * A line to be shouted or said to the area in a public world: { ok: true, text } with its
     * links taken out, or { ok: false } with a blocked word in it.
     */
    line(text) {
        return this.blocked(text) ? { ok: false } : { ok: true, text: withoutLinks(text) };
    }
}

const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|gg|io|co|me|tv|ly|xyz|info|biz|ru|cn|uk|de|fr|app|dev|link|site|online|shop|club|top)\b(?:\/\S*)?/giu;

/** Text with "[link]" where each web address was. */
export function withoutLinks(text) {
    return String(text ?? "").replace(LINK, "[link]").replace(/\s+/g, " ").trim();
}
