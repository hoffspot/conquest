// A server's refusals, said by the game in its player's language (client/js/app/servers.js
// SERVER_REFUSALS, SERVER_SENTENCES, SERVER_MEANT; docs/LANGUAGES.md): every code a server can
// answer a player's game with has the game's own words, or a meaning to say where the server's
// sentence isn't one a language lists. The server's sentences aren't changed by any of it:
// English is what the server said, as ever.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, describe, it } from "node:test";
import { refusalSaid, SERVER_MEANT, SERVER_REFUSALS, SERVER_SENTENCES } from "../client/js/app/servers.js";
import { setWords } from "../client/js/core/words.js";
import { AGE_REFUSED } from "../server/access/agecheck.js";
import { REFUSED } from "../server/access/policy.js";

const read = (file) => readFile(new URL(`../server/${file}`, import.meta.url), "utf8");

// The codes a file refuses by, as it's written: new Refusal(403, "code", ...), refuse("code"...)
const CODES = /\b(?:new (?:Refusal|Refused|ModerationRefused)\([^,()]+(?:\([^()]*\))?[^,()]*,\s*|refuse\()"([A-Za-z-]+)"/g;
const codesOf = (source) => new Set([...source.matchAll(CODES)].map(([, code]) => code));

/**
 * The codes of the server's API (server/api.js, server/guards.js) that only its management
 * page meets (client/admin.html, which stays English): each by what answers with it.
 */
const MANAGEMENT = Object.freeze({
    csrf: "a management call without the management page's header",
    "not-now": "the offsite backup run by hand",
    "restore-drill": "a restore drill run by hand",
    "no-result": "a server test's result asked for again",
    "no-run": "a performance test's run asked for again",
});

/** What a player's game can be answered with by server/manage.js and server/access/moderation.js: taking a hero home, bringing a world, moderating one. */
const PLAYERS = Object.freeze(["no-world", "no-player", "no-hero", "no-report", "not-kept", "copy-stays", "playing", "not-a-world", "newer", "banned", "bad-request"]);

/** The codes this change gave the game's own words for, each the server's one sentence for it. */
const AS_SAID = Object.freeze(["not-found", "known", "playing", "copy-stays"]);

const worded = (code) => Object.hasOwn(SERVER_REFUSALS, code) || Object.hasOwn(SERVER_MEANT, code);

afterEach(() => setWords());

describe("a server's refusals in the game's words", () => {
    it("has every code of the server's policy", () => {
        assert.deepEqual(Object.keys(REFUSED).filter((code) => !Object.hasOwn(SERVER_REFUSALS, code)), []);
    });

    it("has every code the server's API answers a player's game with", async () => {
        const codes = new Set([...codesOf(await read("api.js")), ...codesOf(await read("guards.js"))]);

        // (The scan reads them: a few known to be there, and each management code too)
        for (const code of ["no-world", "wait", "bad-request", "too-big", "forbidden", "known", "confirm", "no-key", "no-report", "not-found", "internet", "secure", ...Object.keys(MANAGEMENT)]) {
            assert.ok(codes.has(code), `${code} is one of the API's codes`);
        }

        // (An age check's, answered by their own names: Nanny Mode's, which the game doesn't ask after itself)
        assert.deepEqual([...codes].filter((code) => !Object.hasOwn(MANAGEMENT, code) && !Object.hasOwn(AGE_REFUSED, code) && !worded(code)), []);
        assert.ok(worded("broken"), "and what it answers when it fails itself");
    });

    it("has every code met taking a hero home, bringing a world or moderating one", async () => {
        const codes = new Set([...codesOf(await read("manage.js")), ...codesOf(await read("access/moderation.js"))]);

        for (const code of PLAYERS) {
            assert.ok(codes.has(code), `${code} is one of the server's codes`);
            assert.ok(worded(code), `${code} has the game's words`);
        }
    });

    it("says a code's one sentence as the server says it, and lists the others' word for word", async () => {
        const sources = (await Promise.all(["api.js", "guards.js", "manage.js", "access/moderation.js"].map(read))).join("\n");
        const written = (sentence) => sources.includes(JSON.stringify(sentence)) || sources.includes(`'${sentence}'`);

        for (const code of AS_SAID) {
            assert.ok(written(SERVER_REFUSALS[code]), `${code}: ${SERVER_REFUSALS[code]}`);
        }

        for (const sentence of SERVER_SENTENCES) {
            assert.ok(written(sentence), sentence);
        }

        // (And none of those codes is one the server says two things by)
        for (const code of AS_SAID) {
            const said = new Set([...sources.matchAll(new RegExp(`"${code}"(?: : "[a-z-]+")?, (?:[a-z]+ === "[a-z]+" \\? )?("(?:[^"\\\\]|\\\\.)*"|\`[^\`]*\`|[a-z.]+\\b)`, "g"))].map(([, sentence]) => sentence));

            assert.equal(said.size, 1, `${code} is said one way: ${[...said].join(" | ")}`);
        }
    });

    it("leaves English as the server said it", () => {
        assert.equal(refusalSaid("bad-request", "There's no people called \"ents\"."), "There's no people called \"ents\".");
        assert.equal(refusalSaid("too-big", "That's more than this server takes (8 MB)."), "That's more than this server takes (8 MB).");
        assert.equal(refusalSaid("no-hero", "There's no hero of theirs kept there."), "There's no hero of theirs kept there.");
        assert.equal(refusalSaid("some-new-code", "Something a newer server says."), "Something a newer server says.");
        assert.equal(refusalSaid("full", "That world's full."), SERVER_REFUSALS.full);
        assert.equal(refusalSaid(undefined, undefined), undefined);
        assert.equal(refusalSaid("playing", "anything"), "Leave the world first: a character's taken home only while you're not in it.");
    });

    it("says the server's sentence in another language where it's listed, and what its code means where it isn't", () => {
        setWords("es", { "There's no hero of theirs kept there.": "Allí no hay guardado ningún héroe suyo." });

        assert.equal(refusalSaid("no-hero", "There's no hero of theirs kept there."), "Allí no hay guardado ningún héroe suyo.");
        assert.equal(refusalSaid("bad-request", "There's no people called \"ents\"."), SERVER_MEANT["bad-request"]);
        assert.equal(refusalSaid("too-big", undefined), SERVER_MEANT["too-big"]);
        assert.equal(refusalSaid("some-new-code", "Something a newer server says."), "Something a newer server says.");
    });
});
