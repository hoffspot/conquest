// The game's words, found in its code and its page, and checked against each language's
// (client/js/core/words.js; docs/LANGUAGES.md):
//
//   npm run words                 what each language hasn't said yet, and what it says that the
//                                 game no longer does: by file, counted
//   npm run words -- --missing ja every key Japanese lacks, as JSON ({ file: [key, ...] }), to
//                                 word from
//   npm run words -- --keys       every key, as JSON ({ file: [key, ...] })
//
// A key is an English sentence as the game's code has it: a t`...` or w`...` template with its
// slots numbered ("Sells for {0} gold"), or a run of the page's own words (js/app/pagewords.js).
// test/words.test.js holds every language to them.

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "acorn";
import { LANGUAGES } from "../client/js/core/words.js";
import { numbered, pageKeys } from "../client/js/app/pagewords.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const client = path.join(root, "client");

/** The pages whose own words are said in the player's language (paths from client/). */
export const PAGES = Object.freeze(["index.html", "privacy.html", "rules.html"]);

/** The folders of code whose words are (paths from client/), and those in them that aren't. */
export const CODE = Object.freeze(["js/main.js", "js/app", "js/core", "js/world", "js/audio", "js/beasts", "js/characters"]);
export const NOT_WORDED = Object.freeze(["js/app/assets.js", "js/app/manifest.js", "js/audio/catalog.js"]);

/** The tags that make a key of a template: t and w (core/words.js). */
export const TAGS = Object.freeze(["t", "w"]);

// --- A page read: a tree shaped like the DOM's, enough of it for pagewords.js ---

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const RAW = new Set(["script", "style"]);

// An element that's closed by another's start: li by li; p by a block; option by option...
const CLOSED_BY = {
    li: new Set(["li"]),
    option: new Set(["option", "optgroup"]),
    dt: new Set(["dt", "dd"]),
    dd: new Set(["dt", "dd"]),
    tr: new Set(["tr", "tbody", "tfoot"]),
    td: new Set(["td", "th", "tr", "tbody", "tfoot"]),
    th: new Set(["td", "th", "tr", "tbody", "tfoot"]),
    thead: new Set(["tbody", "tfoot"]),
    tbody: new Set(["tbody", "tfoot"]),
    p: new Set(["address", "article", "aside", "blockquote", "details", "div", "dl", "fieldset", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "main", "nav", "ol", "p", "pre", "section", "table", "ul"]),
};

// Where an implied end stops looking up the tree: an li's end isn't implied by an li in a list
// inside it
const SCOPES = new Set(["ul", "ol", "table", "select", "dl", "template", "body", "div", "section", "dialog"]);

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", middot: "·", times: "×", rsaquo: "›", lsaquo: "‹", larr: "←", rarr: "→", copy: "©" };

const decoded = (text) => text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === "#") {
        return String.fromCodePoint(name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
    }

    if (!Object.hasOwn(ENTITIES, name)) {
        throw new Error(`An entity this doesn't read: ${whole} (scripts/words.js ENTITIES)`);
    }

    return ENTITIES[name];
});

class Node {
    constructor(nodeType, localName = null, attributes = {}, nodeValue = null) {
        Object.assign(this, { nodeType, localName, attributes, nodeValue, childNodes: [] });
    }

    getAttribute(name) {
        return Object.hasOwn(this.attributes, name) ? this.attributes[name] : null;
    }
}

/** A page's body read (its <body>, or all of it where there's none): a tree for pagewords.js. */
export function readPage(html) {
    const top = new Node(1, "#top");
    const open = [top];
    const TOKEN = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-z][a-z0-9-]*)\s*>|<([a-z][a-z0-9-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/gi;
    let from = 0;
    let match;

    const text = (upTo) => {
        if (upTo > from) {
            open.at(-1).childNodes.push(new Node(3, null, {}, decoded(html.slice(from, upTo))));
        }
    };

    while ((match = TOKEN.exec(html))) {
        const [whole, closing, opening, attributes, selfClosed] = match;

        text(match.index);
        from = match.index + whole.length;

        if (closing) {
            const name = closing.toLowerCase();
            const at = open.findLastIndex((each) => each.localName === name);

            if (at > 0) {
                open.length = at;
            }
        } else if (opening) {
            const name = opening.toLowerCase();

            // (What this start closes, as a browser has it)
            for (let at = open.length - 1; at > 0 && !SCOPES.has(open[at].localName); at--) {
                if (CLOSED_BY[open[at].localName]?.has(name)) {
                    open.length = at;
                    break;
                }
            }

            const given = {};

            for (const [, key, , double, single, bare] of attributes.matchAll(/([^\s"'>/=]+)(\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
                given[key.toLowerCase()] = decoded(double ?? single ?? bare ?? "");
            }

            const element = new Node(1, name, given);

            open.at(-1).childNodes.push(element);

            if (RAW.has(name)) {
                const end = html.toLowerCase().indexOf(`</${name}`, from);

                TOKEN.lastIndex = from = end < 0 ? html.length : html.indexOf(">", end) + 1;
            } else if (!VOID.has(name) && !selfClosed) {
                open.push(element);
            }
        }
    }

    text(html.length);

    const find = (node, name) => (node.localName === name ? node : node.childNodes.reduce((found, child) => found ?? find(child, name), null));

    return find(top, "body") ?? top;
}

// --- The code read ---

async function filesIn(folder) {
    const found = [];

    for (const entry of await readdir(path.join(client, folder), { withFileTypes: true })) {
        const each = `${folder}/${entry.name}`;

        if (entry.isDirectory()) {
            found.push(...(await filesIn(each)));
        } else if (entry.name.endsWith(".js")) {
            found.push(each);
        }
    }

    return found.sort();
}

/** A module's keys: every t`...` and w`...` in it, each once, in the order they're written. */
export function codeKeys(source) {
    const keys = new Set();
    const walk = (node) => {
        if (!node || typeof node !== "object") {
            return;
        }

        if (Array.isArray(node)) {
            node.forEach(walk);

            return;
        }

        if (node.type === "TaggedTemplateExpression" && node.tag.type === "Identifier" && TAGS.includes(node.tag.name)) {
            keys.add(node.quasi.quasis.map(({ value }, at) => (at ? `{${at - 1}}` : "") + value.cooked).join(""));
        }

        for (const key in node) {
            if (key !== "type" && key !== "start" && key !== "end") {
                walk(node[key]);
            }
        }
    };

    walk(parse(source, { ecmaVersion: "latest", sourceType: "module" }));

    return [...keys];
}

/** Every key the game has, by the file it's in: { "index.html": [...], "js/app/hud.js": [...] }. */
export async function gameKeys() {
    const found = {};

    for (const page of PAGES) {
        found[page] = pageKeys(readPage(await readFile(path.join(client, page), "utf8")));
    }

    for (const each of CODE) {
        for (const file of each.endsWith(".js") ? [each] : await filesIn(each)) {
            if (NOT_WORDED.includes(file)) {
                continue;
            }

            const keys = codeKeys(await readFile(path.join(client, file), "utf8"));

            if (keys.length) {
                found[file] = keys;
            }
        }
    }

    return found;
}

// --- A language's words ---

/** A language's words, read from its files (client/js/i18n/<code>/*.js): { key: said }. */
export async function wordsOf(code) {
    const folder = path.join(client, "js/i18n", code);
    const before = [globalThis.PELLAGOS_WORDS, globalThis.PELLAGOS_LANGUAGE];
    const words = {};

    try {
        for (const name of (await readdir(folder)).filter((each) => each.endsWith(".js")).sort()) {
            globalThis.PELLAGOS_WORDS = {};
            // (Read anew each time: a file's read for what it does to PELLAGOS_WORDS)
            await import(`${pathToFileURL(path.join(folder, name)).href}?read=${Date.now()}${Math.random()}`);

            for (const [key, said] of Object.entries(globalThis.PELLAGOS_WORDS)) {
                if (Object.hasOwn(words, key)) {
                    throw new Error(`${code}: "${key}" is said twice (again in ${name})`);
                }

                words[key] = said;
            }
        }
    } finally {
        [globalThis.PELLAGOS_WORDS, globalThis.PELLAGOS_LANGUAGE] = before;
    }

    return words;
}

const slotsOf = (text) => [...String(text).matchAll(/\{(\d+)\}/g)].map(([, at]) => Number(at)).sort((a, b) => a - b);

/**
 * What's wrong with how a language says a key, or null: its slots aren't the key's (each as
 * often), or the elements it numbers aren't.
 */
export function wrongWith(key, said) {
    if (typeof said !== "string" || said.trim() === "") {
        return "says nothing";
    }

    if (slotsOf(key).join() !== slotsOf(said).join()) {
        return `its slots aren't the key's ({${slotsOf(key).join("}, {")}})`;
    }

    if (numbered(key).join() !== numbered(said).join()) {
        return "the elements it numbers aren't the key's";
    }

    return null;
}

/**
 * A language held to the game: { missing: { file: [key] }, wrong: [[key, why]], gone: [key] }
 * (`gone`: what it says that the game no longer does).
 */
export async function heldTo(code, keys) {
    keys ??= await gameKeys();

    const words = await wordsOf(code);
    const all = new Set(Object.values(keys).flat());
    const missing = {};
    const seen = new Set();

    for (const [file, each] of Object.entries(keys)) {
        const lacking = each.filter((key) => !Object.hasOwn(words, key) && !seen.has(key));

        lacking.forEach((key) => seen.add(key));

        if (lacking.length) {
            missing[file] = lacking;
        }
    }

    return {
        missing,
        wrong: Object.entries(words).map(([key, said]) => [key, wrongWith(key, said)]).filter(([, why]) => why),
        gone: Object.keys(words).filter((key) => !all.has(key)),
    };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const keys = await gameKeys();
    const asked = process.argv.indexOf("--missing");

    if (process.argv.includes("--keys")) {
        console.log(JSON.stringify(keys, null, 1));
    } else if (asked >= 0) {
        console.log(JSON.stringify((await heldTo(process.argv[asked + 1], keys)).missing, null, 1));
    } else {
        const count = Object.values(keys).flat().length;

        console.log(`${count} keys in ${Object.keys(keys).length} files`);

        for (const code of Object.keys(LANGUAGES).filter((each) => each !== "en")) {
            const { missing, wrong, gone } = await heldTo(code, keys);

            console.log(`\n${LANGUAGES[code]} (${code}): ${Object.values(missing).flat().length} to say, ${wrong.length} wrong, ${gone.length} gone`);

            for (const [file, each] of Object.entries(missing)) {
                console.log(`  ${file}: ${each.length}`);
            }

            for (const [key, why] of wrong) {
                console.log(`  wrong: ${JSON.stringify(key)}: ${why}`);
            }

            for (const key of gone) {
                console.log(`  gone: ${JSON.stringify(key)}`);
            }
        }
    }
}
