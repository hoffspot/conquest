// Lists every file the game downloads before it starts, with its size, into
// client/js/app/manifest.js, so the loading screen can show exactly how far it has got; and the
// models it downloads only as they're wanted, from client/models/assets.json, into
// client/js/app/assets.js (the catalog):
//
//     npm run build:manifest
//
// `node scripts/build-manifest.js --root <folder>` makes them for a copy of client/ instead, in
// that copy: the site as the Pages deploy puts it together, whose code is stripped of its comments
// and whitespace first, so its hashes are its own (scripts/build-site.js).
//
// The game's code is followed from its entry modules through their imports and the workers they
// start (and the import map's "three" and "three/addons/" in index.html), leaving out what
// main.js imports itself (it is already loaded when the loader starts). The character data, masks
// and pictures, the fonts, and the navigation meshes' WebAssembly (Recast's glue fetches it
// itself), are listed too. test/manifest.test.js checks both lists are up to date.
//
// Every file is listed with a hash of their bytes too, as is every file in the catalog: they're
// fetched as path?h=hash, so each version is a different address to every cache, and the service
// worker (client/sw.js) keeps them by it, never checking them again (generated/
// asset_streaming_plan.md, sections 2 and 5). The page names its own release's code by those
// addresses: the import map in client/index.html, written here too, points every module (those
// main.js imports itself as well) at path?h=hash, and main.js's own script at its own
// (generated/game_delivery_plan.md, 3.1). The modules main.js imports itself are preloaded by the
// page, a link for each written after the import map, and the page's style sheet is asked for by
// its hash too (3.3a).

import { createHash } from "node:crypto";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GAME_BODY } from "../client/js/characters/body.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Where the game's files are, with those made here and those they're made from: the repository's
// client folder, or a copy of it (rootAt, `--root`)
let client;
let output;
let catalogOutput;
let catalogInput;
let page;

/**
 * Make the lists for the game's files in `folder`, a copy of client/, not for the repository's
 * own: the site as the Pages deploy puts it together, whose code is stripped, so that every hash
 * is of the file as the site serves it (scripts/build-site.js). The same as
 * `node scripts/build-manifest.js --root <folder>`. With no folder, the repository's own again.
 */
export function rootAt(folder = path.join(root, "client")) {
    client = path.resolve(folder);
    output = path.join(client, "js/app/manifest.js");
    catalogOutput = path.join(client, "js/app/assets.js");
    catalogInput = path.join(client, "models/assets.json");
    page = path.join(client, "index.html");
}

rootAt();

/**
 * Files changed after this is made, so they can't be named by a hash: version.js, stamped with
 * the commit by the Pages deploy and the Mac app, scripts/stamp-version.js. Asked for by name.
 */
export const UNHASHED = new Set(["js/app/version.js"]);

/** The manifest and the catalog, made here: their paths from the page. */
export const MADE = Object.freeze(["js/app/manifest.js", "js/app/assets.js"]);

// What the loading screen says each body is (body.js BODIES)
const BODY_DETAILS = {
    human: { body: "MakeHuman base mesh, skeleton and sliders", skin: "MakeHuman masks" },
    vitruvian: { body: "CharMorph's Vitruvian, with MakeHuman's sliders", skin: "Its own skin's pictures, MakeHuman masks carried over, and the mouth's inside" },
};

// The modules the game imports once everything is downloaded (main.js: import()), and those it
// imports only when they're first wanted (the action wheels' set-up, playing together, characters
// exported and brought in), so that they're there offline too
const ENTRIES = ["js/app/session.js", "js/app/creator.js", "js/app/worldmap.js", "js/app/wheelsetup.js", "js/app/together.js", "js/app/character-file.js"];

// A module's static imports and re-exports, and its import()s (minified code may have no spaces)
const STATIC = /(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]*?\s*from\s*)?["']([^"']+)["']/g;
const DYNAMIC = /import\s*\(\s*["']([^"']+)["']\s*\)/g;

// The scripts it starts workers with: new Worker(new URL("...", import.meta.url))
const WORKER = /new\s+Worker\s*\(\s*new\s+URL\s*\(\s*["']([^"']+)["']/g;

// The import map in index.html: where it's written, and what it says
const IMPORT_MAP = /(<script type="importmap">)([\s\S]*?)(<\/script>)/;
const MAIN_SCRIPT = /<script type="module" src="js\/main\.js(?:\?h=[0-9a-f]{10})?"><\/script>/;

// The import map with the modules preloaded after it (pageSource), each a line of its own. Never
// before it: Safari 16 and 17 ignore an import map that comes after a module's preloaded
const PRELOADED = /(<script type="importmap">)([\s\S]*?)(<\/script>)((?:\n[ \t]*<link rel="modulepreload" href="[^"]*">)*)/;

// The page's style sheet: its path, and where the page asks for it
const STYLES = "styles.css";
const STYLE_SHEET = /<link rel="stylesheet" href="styles\.css(?:\?h=[0-9a-f]{10})?">/;

// The game's other languages (client/js/core/words.js): the scripts the page reads, before any
// module, for the one it's being read in. In the page, the line that names them
const LANGUAGES = "js/i18n";
const LANGUAGE_FILES = /const LANGUAGE_FILES = .*;/;

// The plain pages a player reads beside the game (client/privacy.html, client/rules.html): each
// reads only its language's own file of words for them, named in the page by its own line
const POLICY_PAGES = Object.freeze(["privacy.html", "rules.html"]);
const POLICY_WORDS = "policy.js";
const POLICY_FILES = /const POLICY_FILES = .*;/;

/** Each language's files, sorted: { es: ["js/i18n/es/page.js", ...], ja: [...] } (paths from the page). */
export async function languageFiles() {
    const found = {};

    // (A copy of the game without them has none)
    for (const entry of (await readdir(path.join(client, LANGUAGES), { withFileTypes: true }).catch(() => [])).filter((each) => each.isDirectory()).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        found[entry.name] = (await readdir(path.join(client, LANGUAGES, entry.name))).filter((name) => name.endsWith(".js")).sort().map((name) => `${LANGUAGES}/${entry.name}/${name}`);
    }

    return found;
}

// What the page's import map names by name ("three", "three/addons/"), as written by hand: the
// rest of it (each module at its hashed address) is made here
async function importMap() {
    const html = await readFile(page, "utf8");
    const imports = JSON.parse(html.match(IMPORT_MAP)[2]).imports;

    return Object.fromEntries(Object.entries(imports).filter(([name]) => !/^[./]/.test(name)).map(([name, target]) => [name, target.replace(/\?h=[0-9a-f]{10}$/, "")]));
}

// Where an import leads, as a path in the client folder (or null for anywhere else)
function resolve(specifier, from, map) {
    for (const [name, target] of Object.entries(map)) {
        if (name.endsWith("/") ? specifier.startsWith(name) : specifier === name) {
            return path.posix.normalize(path.posix.join(target, specifier.slice(name.length)));
        }
    }

    if (specifier.startsWith(".")) {
        return path.posix.normalize(path.posix.join(path.posix.dirname(from), specifier));
    }

    return null;
}

// Every module reachable from `entries` (client paths), following import()s too if `dynamic`
async function closure(entries, map, { dynamic = true } = {}) {
    const seen = new Set();
    const queue = [...entries];

    while (queue.length) {
        const file = queue.shift().replace(/^\.\//, "");

        if (seen.has(file)) {
            continue;
        }

        seen.add(file);

        // (The manifest and the catalog themselves, which main.js imports, may not have been made
        // yet)
        if (path.join(client, file) === output || path.join(client, file) === catalogOutput) {
            continue;
        }

        const source = await readFile(path.join(client, file), "utf8");
        const specifiers = [...source.matchAll(STATIC), ...(dynamic ? [...source.matchAll(DYNAMIC), ...source.matchAll(WORKER)] : [])].map(([, specifier]) => specifier);

        for (const specifier of specifiers) {
            const next = resolve(specifier, file, map);

            if (next && !seen.has(next)) {
                queue.push(next);
            }
        }
    }

    return seen;
}

const size = async (file) => (await stat(path.join(client, file))).size;
const sized = async (files) => Promise.all([...files].sort().map(async (file) => [file, await size(file)]));

/** A file's hash: the first 10 hex digits of the SHA-256 of its bytes (path from the page). */
export async function hashOf(file) {
    return createHash("sha256").update(await readFile(path.join(client, file))).digest("hex").slice(0, 10);
}

const hashedFiles = async (files) => Promise.all((await sized(files)).map(async ([file, bytes]) => [file, bytes, await hashOf(file)]));

/** The manifest's groups: [{ id, label, detail, files: [[path, bytes, hash?]] }]. */
export async function manifestGroups() {
    const map = await importMap();
    const loaded = await closure(["js/main.js"], map, { dynamic: false });
    const modules = [...(await closure(ENTRIES, map))].filter((file) => !loaded.has(file));
    const navigation = modules.filter((file) => file.startsWith("vendor/recast-navigation-"));
    const engine = modules.filter((file) => file.startsWith("vendor/") && !navigation.includes(file));
    const code = modules.filter((file) => !file.startsWith("vendor/"));
    const recast = navigation[0]?.match(/recast-navigation-([\d.]+)\//)?.[1];

    // (And the WebAssembly the glue fetches itself)
    if (recast) {
        const folder = `vendor/recast-navigation-${recast}`;

        navigation.push(...(await readdir(path.join(client, folder))).filter((name) => name.endsWith(".wasm")).map((name) => `${folder}/${name}`));
    }

    // (The game's body, body.js GAME_BODY, and the masks, pictures and skin pictures its manifest names)
    const body = JSON.parse(await readFile(path.join(client, `characters/${GAME_BODY}.json`), "utf8"));
    const masks = [...body.masks, ...Object.values(body.pictures ?? {}), ...Object.values(body.skin ?? {})].map((file) => `characters/${file}`).toSorted();
    const three = engine.find((file) => /three-r\d+/.test(file))?.match(/three-r(\d+)/)[1];

    return [
        { id: "engine", label: "3D engine", detail: `Three.js r${three}`, files: await hashedFiles(engine) },
        { id: "navigation", label: "Ways over the world", detail: `Recast and Detour (recast-navigation-js ${recast})`, files: await hashedFiles(navigation) },
        { id: "code", label: "Game code", detail: "Pellagos", files: await hashedFiles(code) },
        { id: "body", label: "Body and shapes", detail: BODY_DETAILS[GAME_BODY].body, files: await hashedFiles([`characters/${GAME_BODY}.json`, `characters/${GAME_BODY}.bin`]) },
        { id: "skin", label: "Skin details", detail: BODY_DETAILS[GAME_BODY].skin, files: await hashedFiles(masks) },
        { id: "fonts", label: "Lettering", detail: "UnifrakturMaguntia, for the tavern's signs", files: await hashedFiles((await readdir(path.join(client, "fonts"))).filter((name) => name.endsWith(".woff2")).map((name) => `fonts/${name}`)) },
    ];
}

/**
 * What the page loads itself, before the loader starts: the modules (main.js, and what it
 * imports) and the page's style sheet, each with its hash: [[path, hash]]. Not the manifest and
 * the catalog, which are made from everything else (their hashes are put in the import map once
 * they're written), nor what's UNHASHED.
 */
export async function startFiles() {
    const loaded = await closure(["js/main.js"], await importMap(), { dynamic: false });
    const made = new Set([path.relative(client, output), path.relative(client, catalogOutput)].map((file) => file.split(path.sep).join("/")));
    const files = [...loaded].filter((file) => !made.has(file) && !UNHASHED.has(file)).sort();

    return Promise.all([...files, STYLES].map(async (file) => [file, await hashOf(file)]));
}

/**
 * The modules the page preloads: those main.js imports itself (not main.js, the page's own
 * script), in the order they're come to (main.js's own imports, then theirs), each at the address
 * the import map gives it: with its hash, or by name for what has none (version.js). Without
 * them the browser learns of each level of imports only once the one before has come: nine round
 * trips, one after another, before the loading bar moves.
 *
 * @param {Array} started - What the page loads itself (startFiles).
 * @param {Array} made - The manifest and the catalog, each with its hash: [[path, hash]].
 */
export async function preloadsOf(started, made) {
    const loaded = await closure(["js/main.js"], await importMap(), { dynamic: false });
    const hashes = new Map([...started, ...made]);

    return [...loaded].filter((file) => file !== "js/main.js").map((file) => (hashes.has(file) ? `${file}?h=${hashes.get(file)}` : file));
}

/**
 * The page's line naming each language's files (languageFiles). By name, not by hash: they're
 * no part of what every player downloads before the game starts (the manifest's budget), nor
 * of a release's kept files. The one language a player reads is asked for by the page, each
 * time it starts, and the service worker keeps the copy it last had for when there's no network
 * (client/sw.js networkFirst).
 */
export async function languagesLine() {
    const files = await languageFiles();

    return `const LANGUAGE_FILES = ${JSON.stringify(files)};`;
}

/**
 * The privacy and rules pages' line naming each language's file of their words (POLICY_WORDS,
 * which says everything those pages and client/js/app/policy-page.js do: test/words.test.js):
 * by name, as the game's page names its own (languagesLine). A language without the file reads
 * those pages in English.
 */
export async function policyLine() {
    const files = Object.entries(await languageFiles()).map(([code, each]) => [code, each.filter((file) => file.endsWith(`/${POLICY_WORDS}`))]);

    return `const POLICY_FILES = ${JSON.stringify(Object.fromEntries(files.filter(([, each]) => each.length)))};`;
}

/** The privacy and rules pages (paths from the game's page), each with its line (policyLine) written: [[name, html]]. */
export async function policyPages() {
    const line = await policyLine();
    const pages = [];

    for (const name of POLICY_PAGES) {
        // (A copy of the game without them has none)
        const html = await readFile(path.join(client, name), "utf8").catch(() => null);

        if (html !== null) {
            pages.push([name, html.replace(POLICY_FILES, () => line)]);
        }
    }

    return pages;
}

/** The manifest module's source text. */
export async function manifestSource(groups) {
    groups ??= await manifestGroups();

    const lines = groups.map(({ id, label, detail, files }) => [
        `    {`,
        `        id: ${JSON.stringify(id)},`,
        `        label: ${JSON.stringify(label)},`,
        `        detail: ${JSON.stringify(detail)},`,
        `        files: [`,
        ...files.map((file) => `            [${file.map((each) => JSON.stringify(each)).join(", ")}],`),
        `        ],`,
        `    },`,
    ].join("\n"));

    return `// Made by scripts/build-manifest.js (npm run build:manifest), don't edit: every file the game
// downloads before it starts, in groups, with each file's size in bytes (paths from the page), so
// the loading screen can show exactly how far it has got. Data files have a hash of their bytes
// too, and are fetched as path?h=hash. test/manifest.test.js checks it's up to date.

export const MANIFEST = Object.freeze([
${lines.join("\n")}
]);
`;
}

// What a model in the catalog may be: wanted soon, as predicted (near), or only once it's needed
// (demand)
const TIERS = new Set(["near", "demand"]);

/**
 * The catalog: client/models/assets.json (or `catalog`, as it would be read from there), each
 * file with its size and hash (a licensed model's as assets.json keeps them). Throws if a model
 * has no files, an unknown tier, or a file that isn't there (a licensed model's may not be, but
 * may not differ from what assets.json keeps).
 */
export async function catalog(source) {
    source ??= JSON.parse(await readFile(catalogInput, "utf8"));

    const models = {};

    for (const [name, model] of Object.entries(source.models ?? {})) {
        if (!TIERS.has(model.tier)) {
            throw new Error(`${name}: its tier is "near" or "demand", not ${JSON.stringify(model.tier)}`);
        }

        if (!Array.isArray(model.files) || !model.files.length) {
            throw new Error(`${name}: lists no files`);
        }

        const files = [];

        for (const file of model.files) {
            // (A licensed model's file is kept in the private repository, not here
            // (docs/LICENSED_MODELS.md): its hash and size are kept in the catalog, so it comes out
            // the same with the file or without it, checked against the file where it's here)
            if (model.licensed) {
                if (!/^[0-9a-f]{10}$/.test(file.hash ?? "") || !Number.isInteger(file.bytes)) {
                    throw new Error(`${name}: a licensed model keeps each file's hash and size in client/models/assets.json (${file.path})`);
                }

                const bytes = await size(file.path).catch(() => null);

                if (bytes !== null && (bytes !== file.bytes || (await hashOf(file.path)) !== file.hash)) {
                    throw new Error(
                        `${name}: client/${file.path} isn't the file client/models/assets.json keeps (${file.bytes} bytes, ${file.hash}): npm run models:fetch for the private repository's, or its hash and size in assets.json for a new one`,
                    );
                }

                files.push({ ...file });
                continue;
            }

            const bytes = await size(file.path).catch(() => {
                throw new Error(`${name}: client/${file.path} isn't there`);
            });

            files.push({ ...file, hash: await hashOf(file.path), bytes });
        }

        models[name] = { ...model, files };
    }

    return { models };
}

/**
 * What names a release's set of kept files: a hash of their addresses (path?h=hash), the
 * manifest's, the catalog's and those main.js loads itself (`started`: [[path, hash]]), so it
 * changes exactly when one of them does.
 */
export function releaseOf(groups, { models }, started = []) {
    const addresses = [
        ...groups.flatMap(({ files }) => files.filter(([, , hash]) => hash).map(([file, , hash]) => `${file}?h=${hash}`)),
        ...Object.values(models).flatMap(({ files }) => files.map(({ path: file, hash }) => `${file}?h=${hash}`)),
        ...started.map(([file, hash]) => `${file}?h=${hash}`),
    ];

    return createHash("sha256").update(addresses.sort().join("\n")).digest("hex").slice(0, 10);
}

/** The catalog module's source text. */
export async function catalogSource(groups, models, started) {
    groups ??= await manifestGroups();
    models ??= await catalog();
    started ??= await startFiles();

    const listed = JSON.stringify(models.models, null, 4).replaceAll("\n", "\n    ");

    return `// Made by scripts/build-manifest.js (npm run build:manifest) from client/models/assets.json,
// don't edit: the models the game downloads only as they're wanted (not before it starts: that's
// manifest.js), each file with its size in bytes and a hash of its bytes, fetched as path?h=hash.
// \`release\` names this release's set of kept files (these and the manifest's data), which the
// page tells the service worker (client/sw.js), so it can let go of what no release in use lists.
// test/manifest.test.js checks it's up to date; generated/asset_streaming_plan.md, section 2,
// says what each field is for.

export const ASSETS = Object.freeze({
    release: ${JSON.stringify(releaseOf(groups, models, started))},
    models: ${listed},
});
`;
}

/**
 * The page's import map: what it names by name ("three" at its hashed address, "three/addons/" as
 * written, and each of the addons the game imports by name at its hashed address), and every
 * module, by its address from the page ("./js/app/game.js"), at its hashed address. As the
 * manifest's and the catalog's own hashes are in it, it's made once those are written. The
 * page's style sheet is named in it too, though it's no module: what the map names by hash is
 * what the page tells the service worker its release keeps (client/js/app/catalog.js mappedOf),
 * and what an update downloads before it's ready (updater.js), so the style sheet is kept, and
 * updated, with the code it goes with.
 *
 * @param {Array} groups - The manifest's groups (manifestGroups).
 * @param {Array} started - What the page loads itself (startFiles).
 * @param {Array} made - The manifest and the catalog, each with its hash: [[path, hash]].
 */
export async function importMapOf(groups, started, made) {
    const named = await importMap();
    const modules = [...groups.flatMap(({ files }) => files.map(([file, , hash]) => [file, hash])), ...started, ...made].filter(([file]) => (/\.m?js$/.test(file) || file === STYLES) && !UNHASHED.has(file));
    const hashOfFile = new Map(modules);
    const imports = {};

    for (const [name, target] of Object.entries(named)) {
        const file = target.replace(/^\.\//, "");

        if (name.endsWith("/")) {
            imports[name] = target;

            for (const [each, hash] of modules.filter(([each]) => each.startsWith(file))) {
                imports[`${name}${each.slice(file.length)}`] = `./${each}?h=${hash}`;
            }
        } else {
            imports[name] = hashOfFile.has(file) ? `./${file}?h=${hashOfFile.get(file)}` : target;
        }
    }

    for (const [file, hash] of modules.toSorted(([a], [b]) => a.localeCompare(b))) {
        imports[`./${file}`] = `./${file}?h=${hash}`;
    }

    return { imports };
}

/**
 * The page (index.html) with its import map (importMapOf), the modules main.js imports itself
 * preloaded after it (preloadsOf), and main.js's script and the style sheet each at its hashed
 * address, from the page as it is (`html`). The style sheet holds up the first paint: by its
 * hash, the service worker gives it from what's kept without asking the server, on every visit
 * after the first.
 */
export async function pageSource(html, groups, started, made) {
    html ??= await readFile(page, "utf8");
    groups ??= await manifestGroups();
    started ??= await startFiles();
    made ??= await Promise.all([output, catalogOutput].map(async (file) => {
        const relative = path.relative(client, file).split(path.sep).join("/");

        return [relative, await hashOf(relative)];
    }));

    const indent = html.match(/\n( *)<script type="importmap">/)[1];
    const map = JSON.stringify(await importMapOf(groups, started, made), null, 4).replaceAll("\n", `\n${indent}    `);
    const main = started.find(([file]) => file === "js/main.js");
    const sheet = started.find(([file]) => file === STYLES);
    const languages = await languagesLine();
    const preloads = (await preloadsOf(started, made)).map((address) => `\n${indent}<link rel="modulepreload" href="${address}">`).join("");

    return html
        .replace(PRELOADED, (_, open, __, close) => `${open}\n${indent}    ${map}\n${indent}${close}${preloads}`)
        .replace(MAIN_SCRIPT, `<script type="module" src="js/main.js?h=${main[1]}"></script>`)
        .replace(STYLE_SHEET, `<link rel="stylesheet" href="${STYLES}?h=${sheet[1]}">`)
        .replace(LANGUAGE_FILES, () => languages);
}

/**
 * Write the manifest, the catalog, the page's import map and each page's line of its languages'
 * files, for the folder rootAt names (the
 * repository's client folder, unless told). `made(source, file)` gives each of the two modules as
 * it's to be written (the Pages deploy's are stripped, as the rest of its code is).
 */
export async function build({ made = (source) => source } = {}) {
    const groups = await manifestGroups();
    const started = await startFiles();

    await writeFile(output, await made(await manifestSource(groups), MADE[0]));
    await writeFile(catalogOutput, await made(await catalogSource(groups, undefined, started), MADE[1]));
    await writeFile(page, await pageSource(undefined, groups, started));

    for (const [name, html] of await policyPages()) {
        await writeFile(path.join(client, name), html);
    }

    return { groups, started };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const at = process.argv.indexOf("--root");

    if (at >= 0) {
        if (!process.argv[at + 1]) {
            throw new Error("--root <folder>: a copy of client/ to make the lists for");
        }

        rootAt(process.argv[at + 1]);
    }

    await build();
    console.log(`Wrote ${path.relative(root, output)}, ${path.relative(root, catalogOutput)} and the import map in ${path.relative(root, page)}`);
}
