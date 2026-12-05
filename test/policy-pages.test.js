// The privacy and rules pages (generated/multiplayer_scaling_plan.md 6B-11; client/privacy.html,
// client/rules.html): plain pages that must say what the code does. Each time on the privacy
// page is held to the constant the server keeps to, and the rules page to the rules a player
// agrees to before a public world; and the server says how to reach whoever runs it.

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { ANOMALY } from "../server/access/anomalies.js";
import { publicReady } from "../server/access/cap.js";
import { REPORTS } from "../server/access/reports.js";
import { RETENTION } from "../server/retention.js";
import { AUDIT } from "../server/storage/audit.js";
import { CHATLOG } from "../server/storage/chatlog.js";
import { SETTINGS } from "../server/storage/settings.js";
import { WorldServer } from "../server/world-server.js";

const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });
const client = new URL("../client/", import.meta.url);
const read = (name) => readFile(new URL(name, client), "utf8");
const folders = [];
const servers = [];

after(async () => {
    await Promise.all(servers.map((server) => server.close()));
    await Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true })));
});

describe("the privacy page (client/privacy.html)", () => {
    it("says each time as the server keeps it", async () => {
        const page = await read("privacy.html");
        const said = (kind, name) => [...page.matchAll(new RegExp(`<span data-${kind}="${name}">(\\d+)</span>`, "g"))].map(([, count]) => Number(count));

        assert.deepEqual(said("days", "address"), [RETENTION.addressDays]);
        assert.deepEqual(said("days", "chat"), [CHATLOG.days]);
        assert.deepEqual(said("days", "crashes"), [RETENTION.crashDays]);
        assert.deepEqual(said("days", "play"), [ANOMALY.days]);
        assert.deepEqual(said("months", "reports"), [REPORTS.months, REPORTS.months]);
        assert.equal(REPORTS.months, AUDIT.months, "(reports and the audit log, said as one time)");
    });

    it("says what a game's beacon tells the server, that none of it is kept with the player, and how to send none (the plan's 6A-7)", async () => {
        const page = await read("privacy.html");
        const row = page.split("\n").find((line) => line.includes("How the game runs for you"));

        assert.ok(row, "a row for it");

        for (const said of ["frame times", "memory", "round trip", "errors", "version", "phone, tablet or computer", "Not kept with you", "Turn off Send crash reports"]) {
            assert.ok(row.includes(said), said);
        }
    });

    it("names what a delete leaves kept, the two buttons under You, and links the rules", async () => {
        const [page, index] = [await read("privacy.html"), await read("index.html")];

        for (const words of ["See what servers keep of me", "Delete what servers keep of me"]) {
            assert.ok(page.includes(`<strong>${words}</strong>`) && index.includes(`>${words}</button>`), words);
        }

        assert.match(page, /a server still keeps three things: reports other players made of you[^<]+<span[^>]+>12<\/span> months; a ban or mute that's still running[^;]+; and your heroes in each world, with no name attached\./);
        assert.match(page, /href="rules\.html"/);
        assert.match(index, /href="privacy\.html"[^>]*>What a server keeps about you<\/a> · <a href="rules\.html"/);
    });
});

describe("the rules page (client/rules.html)", () => {
    it("has the rules a player agrees to before a public world, word for word", async () => {
        const [page, main] = [await read("rules.html"), await read("js/main.js")];
        const agreed = [...main.slice(main.indexOf("const PUBLIC_RULES = ["), main.indexOf("];", main.indexOf("const PUBLIC_RULES = ["))).matchAll(/^\s+"(.+)",$/gm)].map(([, rule]) => rule);
        const listed = [...page.slice(page.indexOf('<ol id="rules">'), page.indexOf("</ol>")).matchAll(/<li>(.+)<\/li>/g)].map(([, rule]) => rule);

        assert.equal(agreed.length, 5);
        assert.deepEqual(listed, agreed);
        assert.match(page, /href="privacy\.html"/);
    });
});

describe("the two pages in the player's language (docs/LANGUAGES.md)", () => {
    it("each names itself to its module, which says its title and description in the language: the same words as the page's own", async () => {
        const module = await read("js/app/policy-page.js");

        for (const name of ["privacy", "rules"]) {
            const page = await read(`${name}.html`);
            const [, title] = page.match(/<title>(.+)<\/title>/);
            const [, description] = page.match(/<meta name="description" content="(.+)">/);

            assert.match(page, new RegExp(`<html lang="en" data-page="${name}">`));
            assert.match(module, new RegExp(`\\n    ${name}: \\[t\`${title}\`, t\`${description}\`\\],\\n`), name);
        }
    });

    it("the rules a player agrees to are a language's to say from the rules page's own words, and said in the game with tr", async () => {
        const main = await read("js/main.js");
        const { gameKeys } = await import("../scripts/words.js");
        const rules = (await gameKeys())["rules.html"];
        const agreed = [...main.slice(main.indexOf("const PUBLIC_RULES = ["), main.indexOf("];", main.indexOf("const PUBLIC_RULES = ["))).matchAll(/^\s+"(.+)",$/gm)].map(([, rule]) => rule);

        assert.equal(agreed.length, 5);
        assert.ok(agreed.every((rule) => rules.includes(rule)));
        assert.match(main, /PUBLIC_RULES\.map\(\(rule\) => Object\.assign\(document\.createElement\("li"\), \{ textContent: tr\(rule\) \}\)\)/);
    });
});

describe("how to reach whoever runs a server (the `contact` setting)", () => {
    it("is said in /status once it's set, served with the pages, and needed before public worlds", async () => {
        const root = await mkdtemp(path.join(os.tmpdir(), "pellagos-pages-"));

        folders.push(root);

        const server = await WorldServer.open(root, { cost: CHEAP, awake: () => ({ stop() {} }) });

        await server.listen(0, "127.0.0.1");
        servers.push(server);

        const base = `http://127.0.0.1:${server.port}`;
        const status = async () => (await (await fetch(`${base}/api/v1/status`)).json()).server;

        assert.deepEqual([SETTINGS.contact.kind, SETTINGS.contact.default], ["text", ""]);
        assert.equal(Object.hasOwn(await status(), "contact"), false, "unset, unsaid");
        assert.match(publicReady({ contact: "" }).missing.join("\n"), /how to reach whoever runs the server/);
        await server.settings.change({ contact: "owner@example.org" });
        assert.equal((await status()).contact, "owner@example.org");
        assert.doesNotMatch(publicReady({ contact: "owner@example.org" }).missing.join("\n"), /how to reach/);

        // The pages themselves, and what they need, from the server
        for (const name of ["privacy.html", "rules.html", "pages.css", "js/app/policy-page.js"]) {
            assert.equal((await fetch(`${base}/${name}`)).status, 200, name);
        }
    });
});

describe("public worlds, listed (the scaling plan's 6B-12)", () => {
    it("names the official server in the game's own list, as an address the game can read", async () => {
        const { DEFAULT_SERVERS } = await import("../client/js/app/servers.js");
        const { addressOf } = await import("../client/js/app/invites.js");
        const list = JSON.parse(await read("public-servers.json"));

        assert.equal(list.version, 1);
        assert.deepEqual(list.servers.map((server) => server.address), [...DEFAULT_SERVERS]);

        for (const server of list.servers) {
            assert.ok(server.name && addressOf(server.address)?.secure === true, server.address);
        }
    });

    it("has a server list every public world in /status, marked so, whatever else it's set to; none while none is public", async () => {
        const root = await mkdtemp(path.join(os.tmpdir(), "pellagos-public-"));

        folders.push(root);

        const server = await WorldServer.open(root, { cost: CHEAP, awake: () => ({ stop() {} }) });

        await server.listen(0, "127.0.0.1");
        servers.push(server);

        const worlds = async () => (await (await fetch(`http://127.0.0.1:${server.port}/api/v1/status`)).json()).worlds.map((world) => [world.name, world.public]);
        const [quiet, listed] = [await server.createWorld({ name: "Quietmere", seed: 5, race: "human" }), await server.createWorld({ name: "Listmere", seed: 6, race: "human", settings: { listed: true } })];

        assert.deepEqual(await worlds(), [["Listmere", false]], "an unlisted world isn't told of; none is public");

        const stored = server.worlds.get(quiet.world);

        await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });
        assert.deepEqual((await worlds()).sort(), [["Listmere", false], ["Quietmere", true]]);
        assert.ok(listed.world);
    });
});
