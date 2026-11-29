// The filter for public worlds (generated/multiplayer_scaling_plan.md 6B-8):
// server/access/wordfilter.js. Its tables use words of the test's own (the shipped ones are kept
// as hashes, and aren't written here either).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { BLOCKED_HASHES, BLOCKED_WORDS_FILE, hashOf, INSIDE_LENGTHS, normalise, RESERVED, WORD_LENGTH, WordFilter, withoutLinks, wordsOf } from "../server/access/wordfilter.js";

describe("the filter for public worlds (server/access/wordfilter.js)", () => {
    it("reads text as letters: case, accents, digits for letters, look-alikes, what isn't a letter, and repeats", () => {
        for (const [text, read, once] of [
            ["Grobnar", "grobnar", "grobnar"],
            ["GROBNAR", "grobnar", "grobnar"],
            ["Gröbnár", "grobnar", "grobnar"],
            ["gr0bn4r", "grobnar", "grobnar"],
            ["g.r-o_b*n a r", "grobnar", "grobnar"],
            ["grооbnar", "groobnar", "grobnar"],
            ["grobnaaaar", "grobnaar", "grobnar"],
            ["gгobnar", "gobnar", "gobnar"],
            ["5733l", "steel", "stel"],
            ["@$!", "asi", "asi"],
            ["вамс", "bamc", "bamc"],
            ["１２３", "ie", "ie"],
            ["", "", ""],
            [null, "", ""],
        ]) {
            assert.deepEqual([normalise(text), normalise(text, { once: true })], [read, once], JSON.stringify(text));
        }
    });

    it("finds a blocked word whole, with an ending, spelled out, or a long one inside another; and leaves innocent words that hold a short one", () => {
        const filter = new WordFilter(["grobnar", "zib", "Flurbitude"]);

        for (const [text, blocked] of [
            ["you grobnar", true],
            ["GROBNAR!", true],
            ["gr0bn4r", true],
            ["g r o b n a r", true],
            ["g.r.o.b.n.a.r", true],
            ["grobnaaaaar", true],
            ["groooobnar", true],
            ["grobnars", true],
            ["grobnared", true],
            ["grobnaring", true],
            ["xXgrobnarXx", true],
            ["what a flurbitude", true],
            ["megaflurbitudes", true],
            ["zib", true],
            ["you ZIB.", true],
            ["z i b", true],
            ["zibs", true],
            // (A short word inside another: not it)
            ["zibeline", false],
            ["gazibo", false],
            ["the wizard's zibeline cloak", false],
            ["grob nar", false],
            ["hello there", false],
            ["a b c", false],
            ["", false],
        ]) {
            assert.equal(filter.blocked(text), blocked, JSON.stringify(text));
        }

        // With no words of its own: the shipped ones alone, and none of the test's
        const shipped = new WordFilter();

        assert.deepEqual([shipped.blocked("you grobnar"), shipped.blocked("Well met, traveller!"), shipped.blocked("therapist"), shipped.blocked("grape scrape drape"), shipped.blocked("Nigeria and Niger"), shipped.blocked("a snigger"), shipped.blocked("the second tycoon")], [false, false, false, false, false, false, false]);
    });

    it("keeps its shipped words as hashes alone: the file holds none of them", () => {
        const source = readFileSync(new URL("../server/access/wordfilter.js", import.meta.url), "utf8");

        assert.ok(BLOCKED_HASHES.length >= 20 && BLOCKED_HASHES.every((hash) => /^[0-9a-f]{16}$/.test(hash)));
        assert.equal(new Set(BLOCKED_HASHES).size, BLOCKED_HASHES.length);
        assert.deepEqual(WORD_LENGTH, { least: 3, most: 16, inside: 7 });
        assert.ok(INSIDE_LENGTHS.every((length) => length >= WORD_LENGTH.inside && length <= WORD_LENGTH.most));
        assert.match(hashOf("grobnar"), /^[0-9a-f]{16}$/);

        // (Every word in the file, read as the filter reads it: none is a shipped one)
        const shipped = new Set(BLOCKED_HASHES);

        assert.deepEqual([...new Set(source.match(/[\p{L}\p{N}@$!]+/gu))].filter((word) => shipped.has(hashOf(normalise(word))) || shipped.has(hashOf(normalise(word, { once: true })))), []);
    });

    it("reads a server's own words from its file: a word a line, notes and what's too short or long left out", () => {
        assert.equal(BLOCKED_WORDS_FILE, "blocked-words.txt");
        assert.deepEqual(wordsOf("Grobnar\n# a note\n  zib  # why\n\nab\nGROBNAR\nfl-urb 1tude\r\n" + "x".repeat(20)), ["grobnar", "zib", "flurbitude"]);
        assert.deepEqual([wordsOf(""), wordsOf(null)], [[], []]);
    });

    it("refuses a name with a blocked word in it, or one that reads as the server's own", () => {
        const filter = new WordFilter(["grobnar"]);

        assert.deepEqual(RESERVED, ["admin", "moderator", "pelagos", "sysop", "oficial"]);

        for (const [name, allowed] of [
            ["Bramble", true],
            ["Élodie-Zoë", true],
            ["Bram o'the Hill", true],
            ["Grobnar", false],
            ["Sir Grobnar", false],
            ["Gr0bnar", false],
            ["Gro Bnar", false],
            ["Admin", false],
            ["The Adm1n", false],
            ["Moderator Tom", false],
            ["Pellagos", false],
            ["PELLAG0S Staff", false],
            ["Official Helper", false],
            ["Mod", true],
            ["", false],
            ["---", false],
        ]) {
            assert.equal(filter.nameAllowed(name), allowed, JSON.stringify(name));
        }
    });

    it("takes the links out of a line, and refuses one with a blocked word", () => {
        const filter = new WordFilter(["grobnar"]);

        for (const [text, out] of [
            ["Come to https://example.com/buy-gold now", "Come to [link] now"],
            ["see www.example.org", "see [link]"],
            ["gold at cheap-gold.shop/deal?x=1 today", "gold at [link] today"],
            ["join discord.gg/abcdef", "join [link]"],
            ["Meet at the mill. Come now", "Meet at the mill. Come now"],
            ["It costs 3.50 and v1.2 is out", "It costs 3.50 and v1.2 is out"],
            ["e.g. the north gate", "e.g. the north gate"],
        ]) {
            assert.equal(withoutLinks(text), out, text);
            assert.deepEqual(filter.line(text), { ok: true, text: out });
        }

        assert.deepEqual(filter.line("you grobnar, see example.com"), { ok: false });
    });
});
