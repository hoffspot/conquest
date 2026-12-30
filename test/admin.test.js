// The world server's management (generated/world_server_plan.md §10, §15 S4), over real sockets:
// the page's own listener on the computer itself answers there alone, by its own names, from its own
// pages, each call carrying the page's cookie and header; from the Wi-Fi the admin key's traded for
// a session, never taken from the internet, and never answered to other sites; and a world's owner
// changes it (its heroes mode only while it's set aside), starts it, sets it aside, sends its
// players out, bans them, gives them new tickets, backs it up, restores it, exports it and deletes
// it (its name typed); its players' games send it crash reports, for the admin alone to see and
// clear; and the server's settings, creator keys, journal and health.
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { gunzipSync, gzipSync } from "node:zlib";
import { NET_VERSION, SPEAKS } from "../client/js/core/netplay.js";
import { VIEW_MODE } from "../client/js/core/viewfeed.js";
import { count, install, lap, uninstall } from "../client/js/core/probe.js";
import { decode, encode } from "../client/js/core/wire.js";
import { ADMIN_COOKIE, ADMIN_HEADER, ADMIN_VALUE, METRICS_PATH } from "../server/admin.js";
import { parseText, TEXT_TYPE } from "../server/metrics.js";
import { guard, Refusal } from "../server/guards.js";
import { CRASHES_PER_MINUTE, MEASURES_PER_MINUTE } from "../server/api.js";
import { clockOf, EXPORT_FORMAT, IMPORT_LIMIT } from "../server/manage.js";
import { PLAY_BINARY } from "../server/play.js";
import { CRASHES, CRASHES_FILE } from "../server/storage/crashes.js";
import { DEVICE_TESTS_FILE } from "../server/storage/devicetests.js";
import { CRITICAL_TESTS, criticalEntry } from "../server/criticaltests.js";
import { CRITICAL_FILE } from "../server/storage/critical.js";
import { GATES_FILE } from "../server/storage/gates.js";
import { PERFORMANCE_FILE } from "../server/storage/performance.js";
import { SERVER_TESTS_FILE } from "../server/storage/servertests.js";
import { MEASURES, MEASURES_FILE } from "../server/storage/measures.js";
import { deviceTest, resultOf } from "../client/js/app/devicetests.js";
import { SERVER_VERSION } from "../server/storage/versions.js";
import { WorldMetrics } from "../server/world-metrics.js";
import { LADDER } from "../server/storage/worlds.js";
import { WorldServer } from "../server/world-server.js";

// Short codes hashed cheaply in the tests
const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });
const HERO = Object.freeze({ name: "Ada", race: "human", shape: {}, look: {}, weapon: "sword" });

const made = [];
const servers = [];

after(async () => {
    await Promise.all(servers.map((server) => server.close().catch(() => {})));
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(test, what, ms = 30000) {
    const end = Date.now() + ms;

    while (!(await test())) {
        assert.ok(Date.now() < end, `waited for ${what}`);
        await wait(25);
    }
}

// A world server on loopback, with its management page's own listener (any free ports)
async function serve() {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-admin-"));
    const server = await WorldServer.open(folder, { cost: CHEAP, awake: () => ({ stop() {} }) });

    made.push(folder);
    servers.push(server);
    await server.settings.change({ setAsideMinutes: 0 });
    await server.listen(0, "127.0.0.1");
    await server.listenAdmin(0);

    return server;
}

// A raw HTTP request to a port (headers as given, Host among them; a body's length said, as a browser
// says it, whatever the method): { status, headers, json, body }
function raw(port, { method = "GET", route = "/", host = `localhost:${port}`, headers = {}, body = null }) {
    const text = body ? JSON.stringify(body) : null;

    return new Promise((resolve, reject) => {
        const request = http.request({ host: "127.0.0.1", port, path: route, method, headers: { Host: host, ...(text ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(text) } : {}), ...headers } }, (response) => {
            const parts = [];

            response.on("data", (part) => parts.push(part));
            response.on("end", () => {
                const bytes = Buffer.concat(parts);
                const text = bytes.toString("utf8");

                resolve({ status: response.statusCode, headers: response.headers, json: text.startsWith("{") ? JSON.parse(text) : null, body: bytes });
            });
        });

        request.on("error", reject);
        request.end(text ?? undefined);
    });
}

// The management page on the computer itself: loaded (its cookie taken), then its calls, as the page makes them
async function mac(server) {
    const page = await raw(server.adminPort, {});
    const cookie = page.headers["set-cookie"][0].split(";")[0];

    return {
        page,
        cookie,
        call: (method, route, body) => raw(server.adminPort, { method, route: `/api/v1${route}`, headers: { Cookie: cookie, [ADMIN_HEADER]: ADMIN_VALUE }, body }),
    };
}

// A file sent as it is (bytes, not JSON), as the page sends a world's file: { status, json }
function upload(port, route, bytes, headers = {}) {
    return new Promise((resolve, reject) => {
        const request = http.request({ host: "127.0.0.1", port, path: `/api/v1${route}`, method: "POST", headers: { Host: `localhost:${port}`, "Content-Type": "application/octet-stream", "Content-Length": bytes.length, ...headers } }, (response) => {
            const parts = [];

            response.on("data", (part) => parts.push(part));
            response.on("end", () => {
                const text = Buffer.concat(parts).toString("utf8");

                resolve({ status: response.statusCode, json: text.startsWith("{") ? JSON.parse(text) : null });
            });
        });

        request.on("error", (error) => (error.code === "EPIPE" || error.code === "ECONNRESET" ? resolve({ status: 413, json: null }) : reject(error)));
        request.end(bytes);
    });
}

// A call to the play port's API (from the Wi-Fi): { status, json }
const wifi = (server, method, route, { body, auth, headers = {} } = {}) =>
    raw(server.port, { method, route: `/api/v1${route}`, host: `127.0.0.1:${server.port}`, headers: { ...(auth ? { Authorization: auth } : {}), ...headers }, body });

// A player's game on the play socket, into a world by a session and hello'd as a new hero: { lines, line(start), close() }
async function play(server, world, session) {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}/play`, PLAY_BINARY);
    const game = { lines: [], messages: [] };

    socket.onmessage = ({ data }) => {
        // (A view's frames are bytes)
        if (typeof data !== "string") {
            return;
        }

        game.lines.push(data);

        if (data.startsWith("data\n")) {
            game.messages.push(decode(data.slice(5)));
        }
    };
    await new Promise((resolve, reject) => {
        socket.onopen = resolve;
        socket.onerror = reject;
    });
    game.line = (start) => game.lines.find((line) => line.startsWith(start)) ?? null;
    game.close = () => socket.close(1000);
    socket.send(`enter ${world} ${session}`);
    await until(() => game.line("entered") || game.line("closed"), "entered");
    socket.send(`data\n${encode({ kind: "hello", version: NET_VERSION, mode: VIEW_MODE, speaks: SPEAKS, character: { hero: HERO }, hero: "new" })}`);
    await until(() => game.messages.some((message) => message.kind === "welcome"), "welcome");
    socket.send(`data\n${encode({ kind: "ready" })}`);

    return game;
}

describe("the management page's own listener, on the server's computer (server/admin.js)", () => {
    let server;

    before(async () => {
        server = await serve();
    });

    it("serves the page, giving it the cookie its calls carry (kept from other sites' pages)", async () => {
        const { page, cookie } = await mac(server);

        assert.equal(page.status, 200);
        assert.match(page.body.toString("utf8"), /<title>Pellagos Server<\/title>/);
        assert.match(page.headers["set-cookie"][0], new RegExp(`^${ADMIN_COOKIE}=[A-Za-z0-9_-]{32}; Path=/; HttpOnly; SameSite=Strict$`));
        assert.ok(cookie.length > 20);
    });

    it("gives the server's metrics to a scraper on the computer itself, as Prometheus reads them: read-only, by its own names alone, to no other site's page; and never on the play port", async () => {
        const scraped = await raw(server.adminPort, { route: METRICS_PATH });
        const text = scraped.body.toString("utf8");
        const families = parseText(text);

        // (No header, no cookie: a scraper has no page to get them from)
        assert.equal(scraped.status, 200);
        assert.equal(scraped.headers["content-type"], TEXT_TYPE);
        assert.equal(scraped.headers["cache-control"], "no-store");
        assert.equal(scraped.headers["set-cookie"], undefined);
        assert.equal(scraped.headers["access-control-allow-origin"], undefined);
        assert.equal(families.pellagos_world_step_seconds.type, "histogram");
        assert.equal(families.pellagos_play_sockets.samples[0].value, 0);
        assert.ok(families.pellagos_rss_bytes.samples[0].value > 1e6);
        assert.ok(families.pellagos_heap_bytes.samples.some((sample) => sample.labels.thread === "supervisor" && sample.value > 0));
        assert.ok(families.pellagos_worlds.samples.some((sample) => sample.labels.kind === "stored"));
        assert.equal((await raw(server.adminPort, { route: METRICS_PATH, host: `127.0.0.1:${server.adminPort}` })).status, 200);

        const head = await raw(server.adminPort, { route: METRICS_PATH, method: "HEAD" });

        assert.equal(head.status, 200);
        assert.equal(head.body.length, 0);

        // (Read, never changed)
        for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
            assert.equal((await raw(server.adminPort, { route: METRICS_PATH, method })).status, 405, method);
        }

        // (Another name pointed at the computer, or another site's page in the computer's own
        // browser, which may send no Origin but says it's another site's: refused)
        assert.equal((await raw(server.adminPort, { route: METRICS_PATH, host: `evil.example:${server.adminPort}` })).status, 421);
        assert.equal((await raw(server.adminPort, { route: METRICS_PATH, headers: { Origin: "https://evil.example" } })).status, 403);
        assert.equal((await raw(server.adminPort, { route: METRICS_PATH, headers: { Origin: "null" } })).status, 403);
        assert.equal((await raw(server.adminPort, { route: METRICS_PATH, headers: { "Sec-Fetch-Site": "cross-site" } })).status, 403);
        assert.equal((await raw(server.adminPort, { route: METRICS_PATH, headers: { "Sec-Fetch-Site": "same-site" } })).status, 403);
        assert.equal((await raw(server.adminPort, { route: METRICS_PATH, headers: { "Sec-Fetch-Site": "same-origin", Origin: `http://localhost:${server.adminPort}` } })).status, 200);

        // (The play port, which the Wi-Fi, the internet and a tunnel reach, has no such route:
        // with the admin key or without, at any address the management page or the API has there)
        for (const route of [METRICS_PATH, `/admin${METRICS_PATH}`, `/api/v1${METRICS_PATH}`, `/api/v1/server${METRICS_PATH}`]) {
            const asked = await raw(server.port, { route, host: `127.0.0.1:${server.port}`, headers: { Authorization: `Key ${server.adminKey}`, [ADMIN_HEADER]: ADMIN_VALUE } });

            assert.equal(asked.status, 404, route);
            assert.doesNotMatch(asked.body.toString("utf8"), /pellagos_/);
        }

        // (Nor is its listener anywhere but on the computer itself)
        assert.equal(server.admin.http.address().address, "127.0.0.1");
    });

    it("answers its own names alone (no DNS rebinding), its own pages alone, and calls carrying both its header and its cookie", async () => {
        const { cookie, call } = await mac(server);
        const route = "/api/v1/server";

        // (Another name pointed at the computer: refused, the page and the API alike)
        assert.equal((await raw(server.adminPort, { host: "evil.example" })).status, 421);
        assert.equal((await raw(server.adminPort, { host: `evil.example:${server.adminPort}`, route, headers: { Cookie: cookie, [ADMIN_HEADER]: ADMIN_VALUE } })).status, 421);
        assert.equal((await raw(server.adminPort, { host: `127.0.0.1:${server.adminPort}` })).status, 200);

        // (Another site's page, in the computer's own browser: refused, whatever it carries)
        const foreign = await raw(server.adminPort, { route, headers: { Origin: "https://evil.example", Cookie: cookie, [ADMIN_HEADER]: ADMIN_VALUE } });

        assert.equal(foreign.status, 403);
        assert.equal(foreign.json.error, "origin");
        assert.equal(foreign.headers["access-control-allow-origin"], undefined);
        assert.equal((await raw(server.adminPort, { route, headers: { Origin: "null", Cookie: cookie, [ADMIN_HEADER]: ADMIN_VALUE } })).status, 403);

        // (A call without the header, or the cookie, or with another: refused)
        for (const headers of [{ Cookie: cookie }, { [ADMIN_HEADER]: ADMIN_VALUE }, { Cookie: `${ADMIN_COOKIE}=nope`, [ADMIN_HEADER]: ADMIN_VALUE }, { Cookie: cookie, [ADMIN_HEADER]: "please" }]) {
            const refused = await raw(server.adminPort, { route, headers });

            assert.equal(refused.status, 403);
            assert.equal(refused.json.error, "csrf");
        }

        // (Its own page's call: the admin, needing no key)
        const answered = await call("GET", "/server");

        assert.equal(answered.status, 200);
        assert.equal(answered.json.overview.mac, true);
        assert.equal(answered.json.overview.adminKey, server.adminKey, "the admin key shown on the computer itself");
        assert.equal(answered.json.overview.id, server.identity.id);
        assert.ok(answered.json.schema.worldsAtOnce && answered.json.worldSchema.listed);
        assert.match(answered.json.overview.recommended.words, /^Recommended: up to \d+ at once \(memory allows \d+, the processor \d+\)\.$/);

        // (The game's own calls aren't the page's)
        assert.equal((await call("POST", "/enter", { world: "aaaaaaaaaa" })).status, 404);
    });

    it("listens on loopback alone", () => {
        assert.equal(server.admin.http.address().address, "127.0.0.1");
    });
});

describe("the server's management from the Wi-Fi (server/api.js /server)", () => {
    let server;

    before(async () => {
        server = await serve();
    });

    it("serves the page at /admin, and answers the admin key, traded for a session, with the management header", async () => {
        const page = await raw(server.port, { route: "/admin", host: `127.0.0.1:${server.port}` });

        assert.equal(page.status, 200);
        assert.match(page.body.toString("utf8"), /<title>Pellagos Server<\/title>/);
        assert.equal(page.headers["set-cookie"], undefined, "no cookie off the computer: the key's the proof");

        // (Nobody, or the wrong key: refused)
        assert.equal((await wifi(server, "GET", "/server", { headers: { [ADMIN_HEADER]: ADMIN_VALUE } })).status, 403);
        assert.equal((await wifi(server, "POST", "/server/session", { auth: "Key AAAAA-AAAAA-AAAAA-AAAAA-AAAAA-AAAAA", headers: { [ADMIN_HEADER]: ADMIN_VALUE } })).status, 401);

        // (The admin key without the header: refused, as another site's page would be)
        assert.equal((await wifi(server, "POST", "/server/session", { auth: `Key ${server.adminKey}` })).json.error, "csrf");

        const { json } = await wifi(server, "POST", "/server/session", { auth: `Key ${server.adminKey}`, headers: { [ADMIN_HEADER]: ADMIN_VALUE } });
        const answered = await wifi(server, "GET", "/server", { auth: `Bearer ${json.session}`, headers: { [ADMIN_HEADER]: ADMIN_VALUE } });

        assert.equal(answered.status, 200);
        assert.equal(answered.json.overview.mac, false);
        assert.equal(answered.json.overview.adminKey, null, "the admin key's shown on the computer itself alone");

        // (Its session manages worlds too)
        const world = await wifi(server, "POST", "/worlds", { auth: `Bearer ${json.session}`, body: { name: "Ashby", race: "human" } });

        assert.equal(world.status, 200);
        assert.equal((await wifi(server, "GET", `/worlds/${world.json.world}`, { auth: `Bearer ${json.session}` })).json.name, "Ashby");

        // (What's for the computer itself alone isn't here)
        assert.equal((await wifi(server, "POST", "/server/admin-key", { auth: `Key ${server.adminKey}`, headers: { [ADMIN_HEADER]: ADMIN_VALUE } })).status, 404);
        assert.equal((await wifi(server, "POST", "/server/stop", { auth: `Key ${server.adminKey}`, headers: { [ADMIN_HEADER]: ADMIN_VALUE } })).status, 404);
    });

    it("answers the server's management to its own pages alone: never the game's on GitHub Pages", async () => {
        const headers = { Origin: "https://hoffspot.github.io", [ADMIN_HEADER]: ADMIN_VALUE };
        const refused = await wifi(server, "GET", "/server", { auth: `Key ${server.adminKey}`, headers });

        assert.equal(refused.status, 403);
        assert.equal(refused.json.error, "origin");
        assert.equal(refused.headers["access-control-allow-origin"], undefined);

        // (Nor may another site's page send the header: it's never allowed across sites)
        const asked = await wifi(server, "OPTIONS", "/server", { headers: { Origin: "https://hoffspot.github.io", "Access-Control-Request-Headers": ADMIN_HEADER } });

        assert.doesNotMatch(asked.headers["access-control-allow-headers"], new RegExp(ADMIN_HEADER, "i"));

        // (From the server's own page: answered)
        assert.equal((await wifi(server, "GET", "/server", { auth: `Key ${server.adminKey}`, headers: { Origin: `http://127.0.0.1:${server.port}`, [ADMIN_HEADER]: ADMIN_VALUE } })).status, 200);
    });

    it("never takes the admin key from the internet", async () => {
        // (The port refuses the internet outright, until TLS comes)
        assert.throws(() => guard({ address: "203.0.113.7", host: `127.0.0.1:${server.port}`, origin: undefined }, server), (error) => error instanceof Refusal && error.error === "internet");

        // (And the access hooks never take the admin key from there, nor let it manage the server)
        const { principal } = server.access.policy.identify({ key: server.adminKey, address: "203.0.113.7", from: "internet" });

        assert.deepEqual([principal.kind, principal.why], ["refused", "home"]);
        assert.equal(server.access.policy.allows({ kind: "admin", from: "internet" }, "server.manage").why, "home");
        assert.equal(server.access.policy.allows({ kind: "admin", from: "home" }, "server.manage").yes, true);
        assert.equal(server.access.policy.allows({ kind: "admin", from: "mac" }, "server.manage").yes, true);
    });
});

describe("a world's management (server/manage.js)", () => {
    let server;
    let admin;
    let world;

    before(async () => {
        server = await serve();
        admin = await mac(server);
        world = (await admin.call("POST", "/worlds", { name: "Thornwick", race: "human", seed: 3, settings: { mostPlayers: 4 } })).json;
    });

    it("shows a world's state in words and its clock, and changes it: its heroes mode only while it's set aside", async () => {
        const details = await admin.call("GET", `/worlds/${world.world}`);

        assert.equal(details.status, 200);
        assert.equal(details.json.life, "stored");
        assert.match(details.json.words, /^Never played/);
        assert.equal(details.json.settings.mostPlayers, 4);
        assert.deepEqual(clockOf(0), { day: 1, hour: "07:12" }, "a new world's mid-morning");

        // (Bad changes refused, every reason given, nothing changed)
        const bad = await admin.call("PATCH", `/worlds/${world.world}`, { name: "", heroes: "everyone's", settings: { mostPlayers: 99 }, colour: "red" });

        assert.equal(bad.status, 400);
        assert.match(bad.json.message, /a name.*kept or brought.*mostPlayers.*"colour"/s);
        assert.equal(server.metaOf(world.world).name, "Thornwick");

        // (Set aside: its heroes mode, name and rules change)
        const changed = await admin.call("PATCH", `/worlds/${world.world}`, { name: "Thornwick Vale", heroes: "brought", settings: { listed: true } });

        assert.equal(changed.status, 200);
        assert.deepEqual([changed.json.name, changed.json.heroes, changed.json.settings.listed, changed.json.settings.mostPlayers], ["Thornwick Vale", "brought", true, 4]);
        assert.equal((await wifi(server, "GET", "/status")).json.worlds[0].heroes, "brought", "listed now, as it's changed");

        // (Going: its heroes mode can't change, its rules can, and its thread's told)
        const started = await admin.call("POST", `/worlds/${world.world}/start`, {});

        assert.equal(started.status, 200);
        await until(() => server.registry.lifeOf(world.world).state, "the world open");

        const refused = await admin.call("PATCH", `/worlds/${world.world}`, { heroes: "kept" });

        assert.equal(refused.status, 409);
        assert.equal(refused.json.error, "running");
        assert.equal((await admin.call("PATCH", `/worlds/${world.world}`, { settings: { mostPlayers: 6 } })).status, 200);

        // (Set aside: saved, and its heroes mode changes; what its thread wrote kept what was changed while it ran)
        const aside = await admin.call("POST", `/worlds/${world.world}/aside`, {});

        assert.equal(aside.status, 200);
        assert.equal(aside.json.life, "stored");
        assert.match(aside.json.words, /^Set aside: saved at day 1/);
        assert.equal(server.metaOf(world.world).settings.mostPlayers, 6);
        assert.equal(server.metaOf(world.world).name, "Thornwick Vale");
        assert.equal((await admin.call("PATCH", `/worlds/${world.world}`, { heroes: "kept" })).json.heroes, "kept");
    });

    it("sends a player out, gives them a new ticket (the old no longer works), bans them and lifts it, and changes their part", async () => {
        // (A game of another version first: refused, saying the server's, for the game to say which is the newer)
        const other = await wifi(server, "POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION + 1, speaks: SPEAKS } });

        assert.equal(other.status, 409);
        assert.deepEqual({ error: other.json.error, net: other.json.net, version: other.json.version }, { error: "version", net: NET_VERSION, version: SERVER_VERSION });

        // (And one that can't play the world the way it's played, by views: refused in words, told
        // which way that is. One that doesn't say what it speaks speaks lockstep alone)
        const mute = await wifi(server, "POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: ["views.1"] } });

        assert.equal(mute.status, 409);
        assert.deepEqual({ error: mute.json.error, netcode: mute.json.netcode }, { error: "netcode", netcode: "replicated" });
        assert.match(mute.json.message, /reload the game for the newest version/);

        const entered = await wifi(server, "POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS } });

        assert.equal(entered.status, 200);

        const game = await play(server, world.world, entered.json.session);
        const player = entered.json.player;

        await until(async () => (await admin.call("GET", `/worlds/${world.world}/players`)).json.players[0]?.here, "the player shown in");

        const players = (await admin.call("GET", `/worlds/${world.world}/players`)).json.players;

        assert.deepEqual([players.length, players[0].id, players[0].role, players[0].name, players[0].via], [1, player, "player", "Ada", "Players' key"]);

        // (Sent out, saying why)
        assert.equal((await admin.call("POST", `/worlds/${world.world}/players/${player}/kick`, {})).json.kicked, 1);
        await until(() => game.line("closed"), "sent out");
        assert.equal(game.line("closed"), "closed kicked");

        // (A new ticket: the old no longer brings them back; the new does, as themselves)
        const { ticket } = (await admin.call("POST", `/worlds/${world.world}/players/${player}/ticket`, {})).json;

        assert.equal((await wifi(server, "POST", "/enter", { body: { speaks: SPEAKS, world: world.world, ticket: entered.json.ticket } })).json.error, "key");

        const back = await wifi(server, "POST", "/enter", { body: { speaks: SPEAKS, world: world.world, ticket } });

        assert.equal(back.status, 200);
        assert.equal(back.json.player, player);

        // (Banned: refused by their ticket; lifted: back)
        assert.equal((await admin.call("POST", `/worlds/${world.world}/players/${player}/ban`, {})).status, 200);
        assert.equal((await wifi(server, "POST", "/enter", { body: { speaks: SPEAKS, world: world.world, ticket } })).json.error, "banned");
        assert.equal((await admin.call("POST", `/worlds/${world.world}/players/${player}/role`, { role: "trusted" })).json.error, "banned");
        assert.equal((await admin.call("POST", `/worlds/${world.world}/players/${player}/unban`, {})).json.unbanned, true);

        // (Made trusted)
        assert.equal((await admin.call("POST", `/worlds/${world.world}/players/${player}/role`, { role: "trusted" })).status, 200);
        assert.equal((await wifi(server, "POST", "/enter", { body: { speaks: SPEAKS, world: world.world, ticket } })).json.role, "trusted");
        assert.equal((await admin.call("POST", `/worlds/${world.world}/players/AAAAAAAAAA/kick`, {})).status, 404);

        await until(() => server.registry.lifeOf(world.world).life === "stored", "set aside once they're gone");
    });

    it("lists its saves and backups, backs it up by hand, restores one (backed up first), and exports it", async () => {
        const listed = (await admin.call("GET", `/worlds/${world.world}/backups`)).json.backups;
        const kinds = (kind, why) => listed.filter((backup) => backup.kind === kind && (!why || backup.why === why));

        assert.ok(kinds("autosave").some((backup) => backup.id === "now"), "its latest save");
        assert.equal(kinds("backup", "hourly").length, 1, "an hourly backup made as it was first saved");
        assert.equal(kinds("backup", "daily").length, 1, "and a daily one");
        assert.ok(LADDER.hourly.keep === 12 && LADDER.daily.keep === 7);

        // (By hand)
        const after = (await admin.call("POST", `/worlds/${world.world}/backups`, {})).json.backups;
        const byHand = after.find((backup) => backup.why === "by-hand");

        assert.ok(byHand, "made by hand");

        // (Restored: what it was before backed up first, its journal told)
        const timeBefore = server.metaOf(world.world).worldTime;
        const restored = await admin.call("POST", `/worlds/${world.world}/backups/${byHand.id}/restore`, {});

        assert.equal(restored.status, 200);
        assert.equal(server.metaOf(world.world).worldTime, timeBefore);
        assert.ok((await admin.call("GET", `/worlds/${world.world}/backups`)).json.backups.some((backup) => backup.why === "before-restore"));
        assert.equal((await admin.call("POST", `/worlds/${world.world}/backups/nothing-here/restore`, {})).status, 404);
        assert.equal((await admin.call("POST", `/worlds/${world.world}/backups/..%2F..%2Fsecrets/restore`, {})).status, 404);

        // (Exported: one gzipped JSON file, its world, its latest snapshot and its kept heroes, nothing of who may come in)
        const exported = await raw(server.adminPort, { route: `/api/v1/worlds/${world.world}/export`, headers: { Cookie: admin.cookie, [ADMIN_HEADER]: ADMIN_VALUE } });

        assert.equal(exported.status, 200);
        assert.match(exported.headers["content-disposition"], /^attachment; filename="Thornwick-Vale-.*\.pellagos\.json\.gz"$/);

        const bundle = JSON.parse(gunzipSync(exported.body).toString("utf8"));

        assert.equal(bundle.format, EXPORT_FORMAT);
        assert.equal(bundle.world.name, "Thornwick Vale");
        assert.equal(decode(bundle.snapshot).battle.time, timeBefore);
        assert.ok(!JSON.stringify(bundle).includes(world.playerKey), "no key in it");
    });

    it("restores it from each kind of backup: its latest save and autosaves, hourly, daily, by hand, and from before a restore", async () => {
        const listed = (await admin.call("GET", `/worlds/${world.world}/backups`)).json.backups;
        const kinds = new Map();

        for (const backup of listed) {
            kinds.set(backup.kind === "autosave" ? backup.id.replace(/-\d+$/, "") : backup.why, backup);
        }

        assert.deepEqual([...kinds.keys()].filter((kind) => ["now", "hourly", "daily", "by-hand", "before-restore"].includes(kind)).sort(), ["before-restore", "by-hand", "daily", "hourly", "now"]);

        for (const [kind, backup] of kinds) {
            const restored = await admin.call("POST", `/worlds/${world.world}/backups/${backup.id}/restore`, {});

            assert.equal(restored.status, 200, `restored from ${kind} (${backup.id})`);
            assert.equal(restored.json.id, world.world);
        }
    });

    it("brings a world in from its file: a world of its own with its save, its time, its kept heroes and what it remembers of its visitors, and new keys; refusing what isn't one, a newer one, one too big, and anyone who can't make worlds", async () => {
        // (What it remembers of a visitor, for their player, by their character's id: storage/visitors.js)
        const guid = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";

        await server.worlds.get(world.world).visitors.keep("visitor-1", { hero: { name: "Wren", guid }, talks: { memory: {}, knowledge: ["the ford"] } });

        const exported = (await raw(server.adminPort, { route: `/api/v1/worlds/${world.world}/export`, headers: { Cookie: admin.cookie, [ADMIN_HEADER]: ADMIN_VALUE } })).body;
        const bundle = JSON.parse(gunzipSync(exported).toString("utf8"));

        assert.deepEqual(Object.keys(bundle.visitors["visitor-1"]), [`${guid}.json`]);
        const page = { Cookie: admin.cookie, [ADMIN_HEADER]: ADMIN_VALUE };
        const brought = await upload(server.adminPort, "/worlds/import", exported, page);

        assert.equal(brought.status, 200, JSON.stringify(brought.json));
        assert.notEqual(brought.json.world, world.world, "an id of its own");
        assert.equal(brought.json.name, bundle.world.name);
        assert.match(brought.json.ownerKey, /^[0-9A-Z]{4}/);
        assert.match(brought.json.playerKey, /^[0-9A-Z]{4}/);

        const details = (await admin.call("GET", `/worlds/${brought.json.world}`)).json;

        assert.equal(details.seed, bundle.world.seed);
        assert.equal(server.metaOf(brought.json.world).worldTime, decode(bundle.snapshot).battle.time, "its time, from its save");
        assert.ok((await admin.call("GET", `/worlds/${brought.json.world}/backups`)).json.backups.some((backup) => backup.id === "now"), "its save kept");
        assert.ok((await readdir(path.join(server.root, "worlds", brought.json.world))).includes("journal.log"));
        assert.deepEqual((await server.worlds.get(brought.json.world).visitors.get("visitor-1", guid)).talks.knowledge, ["the ford"]);

        // (Its players come in by its own new keys: the old world's don't open it)
        assert.equal((await wifi(server, "POST", "/enter", { body: { speaks: SPEAKS, world: brought.json.world, key: world.playerKey } })).json.error, "key");
        assert.equal((await wifi(server, "POST", "/enter", { body: { speaks: SPEAKS, world: brought.json.world, key: brought.json.playerKey } })).status, 200);

        // (Not a world's file; a newer server's; too big; and a player, who can't make worlds)
        const refused = async (bytes, headers = page) => {
            const answered = await upload(server.adminPort, "/worlds/import", bytes, headers);

            return answered.json?.error ?? `status ${answered.status}`;
        };

        assert.equal(await refused(Buffer.from("not a world")), "not-a-world");
        assert.equal(await refused(gzipSync(Buffer.from(JSON.stringify({ format: "pellagos.world.9", world: {} })))), "not-a-world");
        assert.equal(await refused(gzipSync(Buffer.from(JSON.stringify({ ...bundle, snapshot: encode({ ...decode(bundle.snapshot), version: 9999 }) })))), "newer");
        assert.match(await refused(Buffer.alloc(IMPORT_LIMIT + 1)), /^(too-big|status 413)$/);
        assert.equal((await upload(server.port, "/worlds/import", exported, { Host: `127.0.0.1:${server.port}`, Authorization: `Key ${world.playerKey}` })).status, 401, "a player's key makes no worlds");
        assert.equal(server.worlds.size, 2, "nothing left of those refused");
        assert.equal((await admin.call("DELETE", `/worlds/${brought.json.world}`, { confirm: brought.json.name })).status, 200);
    });

    it("deletes it only with its name typed: everyone sent out, its backups kept", async () => {
        const wrong = await admin.call("DELETE", `/worlds/${world.world}`, { confirm: "Thornwick" });

        assert.equal(wrong.status, 400);
        assert.equal(wrong.json.error, "confirm");
        assert.ok(server.metaOf(world.world));

        const deleted = await admin.call("DELETE", `/worlds/${world.world}`, { confirm: "Thornwick Vale" });

        assert.equal(deleted.status, 200);
        assert.equal(server.metaOf(world.world), null);
        assert.deepEqual(await readdir(path.join(server.root, "worlds")), []);
        assert.ok((await readdir(path.join(server.root, "backups", world.world))).some((name) => name.endsWith("before-delete")), "a last backup kept");
        assert.equal((await wifi(server, "POST", "/enter", { body: { speaks: SPEAKS, world: world.world, key: world.playerKey } })).json.error, "no-world");
        assert.match((await admin.call("GET", "/server/journal")).json.activity[0].text, /"Thornwick Vale" .* was deleted by the admin, on the server's computer/);
    });
});

describe("a world's crash reports (server/api.js, manage.js, storage/crashes.js)", () => {
    let server;
    let admin;
    let world;

    before(async () => {
        server = await serve();
        admin = await mac(server);
        world = (await admin.call("POST", "/worlds", { name: "Thornwick", race: "human", seed: 3 })).json;
    });

    // The debug log as the game sends it (client/js/app/telemetry.js text()), the crash first
    const log = (summary) => ({ build: "b1", code: "abc1234567", built: null, events: [{ kind: "crash", summary, at: "2026-10-27T11:00:00.000Z", state: { quality: "low" } }, { kind: "freeze", summary: "A freeze", at: "2026-10-27T10:58:00.000Z" }] });

    it("takes them from a player in the world alone, keeps them with it, and shows and clears them for the server's admin alone", async () => {
        const entered = (await wifi(server, "POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS } })).json;
        const player = `Bearer ${entered.session}`;
        const route = `/worlds/${world.world}/crashes`;

        // (Nobody's, and another world's: refused; what isn't one, refused)
        assert.equal((await wifi(server, "POST", route, { body: { report: log("Crash 1") } })).status, 401);
        assert.equal((await wifi(server, "POST", "/worlds/nosuchwrld/crashes", { auth: player, body: { report: log("Crash 1") } })).json.error, "no-world");

        const notOne = await wifi(server, "POST", route, { auth: player, body: { report: { events: [{ kind: "freeze" }] } } });

        assert.equal(notOne.status, 400);
        assert.match(notOne.json.message, /a crash among its events/);

        // (Too big: refused before it's read through)
        const big = { report: { ...log("Crash 1"), events: [{ ...log("Crash 1").events[0], padding: "x".repeat(CRASHES.bytes) }] } };

        assert.equal((await upload(server.port, route, Buffer.from(JSON.stringify(big)), { Host: `127.0.0.1:${server.port}`, "Content-Type": "application/json", Authorization: player })).status, 413);

        // (A player's: kept, said in the world's journal)
        const sent = await wifi(server, "POST", route, { auth: player, body: { report: log("Crash 1") } });

        assert.equal(sent.status, 200);
        assert.match(sent.json.id, /^[0-9a-f]{12}$/);
        assert.equal((await wifi(server, "POST", route, { auth: player, body: { report: log("Crash 2") } })).status, 200);
        assert.match(await readFile(path.join(server.root, "worlds", world.world, "journal.log"), "utf8"), new RegExp(`A crash report came in from a player \\(${entered.player}\\)'s game\\.`));

        // (Too often from one place: refused for a moment)
        const statuses = [];

        for (let n = 0; n < CRASHES_PER_MINUTE; n++) {
            statuses.push((await wifi(server, "POST", route, { auth: player, body: { report: log("Crash again") } })).status);
        }

        assert.equal(statuses.at(-1), 429);

        // (The admin's: the newest first, who sent each, and the log as it was sent)
        const shown = await admin.call("GET", `/server${route}`);

        assert.equal(shown.status, 200);
        assert.ok(shown.json.crashes.length <= CRASHES.kept);
        assert.deepEqual(shown.json.crashes.filter(({ events }) => events[0].summary !== "Crash again").map(({ events }) => events[0].summary), ["Crash 2", "Crash 1"]);
        assert.deepEqual({ ...shown.json.crashes.at(-1), id: null, received: null }, { id: null, received: null, crashed: "2026-10-27T11:00:00.000Z", player: entered.player, name: null, from: "home", build: "b1", code: "abc1234567", built: null, events: log("Crash 1").events });
        assert.deepEqual((JSON.parse(await readFile(path.join(server.root, "worlds", world.world, CRASHES_FILE), "utf8"))).reports, shown.json.crashes, "kept in the world's folder");

        // (And every world's together, for Health: how many from each build, the latest with their
        // worlds; with what players' games' beacons have said, none yet and the setting off. The plan's 6A-7)
        const together = await admin.call("GET", "/server/clients");

        assert.equal(together.status, 200);
        assert.deepEqual([together.json.on, together.json.beacons, together.json.devices], [false, 0, []]);
        assert.deepEqual([together.json.crashes.count, together.json.crashes.builds.map(({ build, count, worlds }) => [build, count, worlds])], [shown.json.crashes.length, [["b1", shown.json.crashes.length, 1]]]);
        assert.deepEqual(Object.keys(together.json.crashes.latest[0]).sort(), ["build", "code", "id", "received", "world", "worldName"], "(a line each: no log, and nobody's name)");
        assert.equal(together.json.crashes.latest[0].world, world.world);
        assert.equal((await wifi(server, "GET", "/server/clients", { auth: player, headers: { "x-pellagos": "manage" } })).status, 403);

        // (Never the player's to see or clear, nor the game's on GitHub Pages)
        assert.equal((await wifi(server, "GET", `/server${route}`, { auth: player, headers: { "x-pellagos": "manage" } })).status, 403);
        assert.equal((await wifi(server, "DELETE", `/server${route}`, { auth: player, headers: { "x-pellagos": "manage" } })).status, 403);
        assert.equal((await wifi(server, "GET", route, { auth: player })).status, 404, "nothing to read them by on the game's side");
        assert.equal((await raw(server.port, { route: `/api/v1/server${route}`, host: `127.0.0.1:${server.port}`, headers: { Authorization: `Key ${server.adminKey}`, Origin: "https://hoffspot.github.io", "x-pellagos": "manage" } })).status, 403);

        // (Cleared by the admin: none, said in the journal)
        const cleared = await admin.call("DELETE", `/server${route}`);

        assert.deepEqual(cleared.json, { cleared: shown.json.crashes.length });
        assert.deepEqual((await admin.call("GET", `/server${route}`)).json.crashes, []);
        assert.match(await readFile(path.join(server.root, "worlds", world.world, "journal.log"), "utf8"), /Its crash reports \(\d\) were cleared by the admin, on the server's computer\./);
    });
});

describe("the device tests' results (server/api.js, storage/devicetests.js; client/js/app/devicetests.js)", () => {
    let server;
    let admin;
    let world;

    before(async () => {
        server = await serve();
        admin = await mac(server);
        world = (await admin.call("POST", "/worlds", { name: "Thornwick", race: "human", seed: 3 })).json;
    });

    // A result as a game sends it (devicetests.js resultOf), of a run that passed
    const result = (test, k, given = {}) =>
        JSON.parse(
            JSON.stringify(
                resultOf(
                    deviceTest(test),
                    { measure: 1, quality: "low", hz: 60, guard: 0, minutes: 12, seconds: 720, done: true, frames: 43200, over: { 50: 10 }, calls: { mean: 120, most: 150 }, heldMB: 300, heat: 1.1, total: { interval: { p50: 16, p95: 20, p99: 28, worst: 80 } }, held: { mb: [280, 290] }, device: { agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1", screen: "393x852", ratio: 3 }, ...given },
                    { id: `adm-${test}-${k}`, at: new Date(Date.UTC(2026, 11, 3, 8, k)) },
                ),
            ),
        );

    it("says on the way in whether this player may send, takes results from whoever the setting lets, and shows and clears them for the admin alone", async () => {
        const enter = async (key) => (await wifi(server, "POST", "/enter", { body: { world: world.world, key, net: NET_VERSION, speaks: SPEAKS } })).json;
        const [player, owner] = [await enter(world.playerKey), await enter(world.ownerKey)];
        const route = `/worlds/${world.world}/tests`;
        const as = (entered) => `Bearer ${entered.session}`;

        // (As it ships: its admin, and a world's owners and moderators)
        assert.equal((await admin.call("GET", "/server")).json.settings.deviceTests, "staff");
        assert.equal(owner.deviceTests, true);
        assert.equal(player.deviceTests, undefined);

        // (Nobody's, a world there isn't, a player's who isn't let: refused; and what isn't a list)
        assert.equal((await wifi(server, "POST", route, { body: { results: [result("solo-low", 1)] } })).status, 401);
        assert.equal((await wifi(server, "POST", "/worlds/nosuchwrld/tests", { auth: as(owner), body: { results: [result("solo-low", 1)] } })).json.error, "no-world");

        const refused = await wifi(server, "POST", route, { auth: as(player), body: { results: [result("solo-low", 1)] } });

        assert.equal(refused.status, 403);
        assert.equal(refused.json.error, "forbidden");
        assert.match(refused.json.message, /owners and moderators/);
        assert.equal((await wifi(server, "POST", route, { auth: as(owner), body: { results: "all of them" } })).status, 400);

        // (An owner's: kept for the whole server, its verdict worked out here)
        const sent = await wifi(server, "POST", route, { auth: as(owner), body: { results: [result("solo-low", 1), { ...result("crowd-100", 2), verdict: "fail" }, { nothing: true }] } });

        assert.equal(sent.status, 200);
        assert.deepEqual(sent.json, { taken: ["adm-solo-low-1", "adm-crowd-100-2"], refused: 1, kept: 2 });
        assert.equal(JSON.parse(await readFile(path.join(server.root, DEVICE_TESTS_FILE), "utf8")).results.length, 2);

        // (The admin alone reads them: the results and their table by test and device)
        assert.equal((await wifi(server, "GET", "/server/tests", { auth: as(owner) })).status, 403);

        const read = (await admin.call("GET", "/server/tests")).json;

        assert.equal(read.senders, "staff");
        assert.deepEqual(read.results.map(({ id, role, world: where, verdict }) => [id, role, where, verdict]), [["adm-crowd-100-2", "owner", world.world, "noted"], ["adm-solo-low-1", "owner", world.world, "pass"]]);
        assert.deepEqual(read.table.map(({ test, devices }) => [test, devices.map(({ device, runs }) => [device, runs])]), [["solo-low", [["iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)", 1]]], ["crowd-100", [["iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)", 1]]]]);

        // (Everyone: a player's taken too, and told so on the way in; off: nobody's, the admin's own included)
        assert.equal((await admin.call("PATCH", "/server", { settings: { deviceTests: "everyone" } })).status, 200);
        assert.equal((await enter(world.playerKey)).deviceTests, true);
        assert.deepEqual((await wifi(server, "POST", route, { auth: as(player), body: { results: [result("solo-high", 3)] } })).json, { taken: ["adm-solo-high-3"], refused: 0, kept: 1 });
        assert.equal((await admin.call("PATCH", "/server", { settings: { deviceTests: "off" } })).status, 200);
        assert.equal((await enter(world.ownerKey)).deviceTests, undefined);

        const off = await wifi(server, "POST", route, { auth: as(owner), body: { results: [result("solo-medium", 4)] } });

        assert.equal(off.status, 403);
        assert.match(off.json.message, /takes no device tests' results/);
        assert.equal((await admin.call("PATCH", "/server", { settings: { deviceTests: "nobody at all" } })).status, 400);

        // (Cleared, by the admin)
        assert.deepEqual((await admin.call("DELETE", "/server/tests")).json, { cleared: 3 });
        assert.deepEqual((await admin.call("GET", "/server/tests")).json.results, []);
    });
});

describe("a world's measured runs (server/api.js, manage.js, storage/measures.js)", () => {
    let server;
    let admin;
    let world;

    before(async () => {
        server = await serve();
        admin = await mac(server);
        world = (await admin.call("POST", "/worlds", { name: "Thornwick", race: "human", seed: 3 })).json;
    });

    // A run's report as the game sends it (client/js/app/measure.js Meter.report), one minute of it
    const report = (name) => ({ measure: 1, name, began: "2026-11-12T09:00:00.000Z", code: "abc1234567", build: "b1", quality: "high", minutes: 1, seconds: 60, done: true, frames: 3600, rows: [{ minute: 1, seconds: 60, frames: 3600, interval: [16.7, 17.1, 33.4, 51], draw: [4, 6, 9, 30] }], device: { agent: "test" } });

    it("takes them from a player in the world alone, keeps them with it, and shows and clears them for the server's admin alone", async () => {
        const entered = (await wifi(server, "POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS } })).json;
        const player = `Bearer ${entered.session}`;
        const route = `/worlds/${world.world}/measures`;

        // (Nobody's, and another world's: refused; what isn't one, refused)
        assert.equal((await wifi(server, "POST", route, { body: { report: report("run 1") } })).status, 401);
        assert.equal((await wifi(server, "POST", "/worlds/nosuchwrld/measures", { auth: player, body: { report: report("run 1") } })).json.error, "no-world");

        const notOne = await wifi(server, "POST", route, { auth: player, body: { report: { events: [{ kind: "crash" }] } } });

        assert.equal(notOne.status, 400);
        assert.match(notOne.json.message, /a row for each minute/);

        // (Too big: refused before it's read through)
        const big = { report: { ...report("run 1"), padding: "x".repeat(MEASURES.bytes) } };

        assert.equal((await upload(server.port, route, Buffer.from(JSON.stringify(big)), { Host: `127.0.0.1:${server.port}`, "Content-Type": "application/json", Authorization: player })).status, 413);

        // (A player's: kept, said in the world's journal)
        const sent = await wifi(server, "POST", route, { auth: player, body: { report: report("run-1") } });

        assert.equal(sent.status, 200);
        assert.match(sent.json.id, /^[0-9a-f]{12}$/);
        assert.equal((await wifi(server, "POST", route, { auth: player, body: { report: report("run-2") } })).status, 200);
        assert.match(await readFile(path.join(server.root, "worlds", world.world, "journal.log"), "utf8"), new RegExp(`A measured run \\("run-1"\\) came in from a player \\(${entered.player}\\)'s game\\.`));

        // (Too often from one place: refused for a moment)
        const statuses = [];

        for (let n = 0; n < MEASURES_PER_MINUTE; n++) {
            statuses.push((await wifi(server, "POST", route, { auth: player, body: { report: report("again") } })).status);
        }

        assert.equal(statuses.at(-1), 429);

        // (The admin's: the newest first, who sent each, and the report as it was sent)
        const shown = await admin.call("GET", `/server${route}`);

        assert.equal(shown.status, 200);
        assert.ok(shown.json.measures.length <= MEASURES.kept);
        assert.deepEqual(shown.json.measures.filter(({ run }) => run !== "again").map(({ run }) => run), ["run-2", "run-1"]);
        assert.deepEqual({ ...shown.json.measures.at(-1), id: null, received: null }, { id: null, received: null, player: entered.player, name: null, from: "home", run: "run-1", began: "2026-11-12T09:00:00.000Z", minutes: 1, seconds: 60, done: true, code: "abc1234567", build: "b1", report: report("run-1") });
        assert.deepEqual((JSON.parse(await readFile(path.join(server.root, "worlds", world.world, MEASURES_FILE), "utf8"))).runs, shown.json.measures, "kept in the world's folder");

        // (Never the player's to see or clear, nor the game's on GitHub Pages; and not among the crash reports)
        assert.equal((await wifi(server, "GET", `/server${route}`, { auth: player, headers: { "x-pellagos": "manage" } })).status, 403);
        assert.equal((await wifi(server, "DELETE", `/server${route}`, { auth: player, headers: { "x-pellagos": "manage" } })).status, 403);
        assert.equal((await wifi(server, "GET", route, { auth: player })).status, 404, "nothing to read them by on the game's side");
        assert.equal((await raw(server.port, { route: `/api/v1/server${route}`, host: `127.0.0.1:${server.port}`, headers: { Authorization: `Key ${server.adminKey}`, Origin: "https://hoffspot.github.io", "x-pellagos": "manage" } })).status, 403);
        assert.deepEqual((await admin.call("GET", `/server/worlds/${world.world}/crashes`)).json.crashes, []);

        // (Cleared by the admin: none, said in the journal)
        const cleared = await admin.call("DELETE", `/server${route}`);

        assert.deepEqual(cleared.json, { cleared: shown.json.measures.length });
        assert.deepEqual((await admin.call("GET", `/server${route}`)).json.measures, []);
        assert.match(await readFile(path.join(server.root, "worlds", world.world, "journal.log"), "utf8"), /Its measured runs \(\d\) were cleared by the admin, on the server's computer\./);
    });
});

describe("the server's settings, creator keys, journal and health (server/manage.js)", () => {
    let server;
    let admin;

    before(async () => {
        server = await serve();
        admin = await mac(server);
    });

    it("changes its settings, each checked; makes and revokes creator keys; journals both; says how it's keeping up", async () => {
        assert.equal((await admin.call("PATCH", "/server", { settings: { worldsAtOnce: 0 } })).status, 400);

        const changed = await admin.call("PATCH", "/server", { settings: { worldsAtOnce: 3, adminPort: 9481 } });

        assert.equal(changed.status, 200);
        assert.equal(changed.json.restart, true, "a port changes when it's next started");
        assert.equal(server.settings.get("worldsAtOnce"), 3);

        const creator = await admin.call("POST", "/server/creators", { label: "Sam" });

        assert.equal(creator.status, 200);
        assert.equal((await wifi(server, "POST", "/worlds", { auth: `Key ${creator.json.key}`, body: { name: "Sam's", race: "elf" } })).status, 200);
        assert.equal((await admin.call("DELETE", `/server/creators/${creator.json.creator.id}`)).status, 200);
        assert.equal((await wifi(server, "POST", "/worlds", { auth: `Key ${creator.json.key}`, body: { name: "Again", race: "elf" } })).json.error, "key", "a revoked creator key opens nothing");

        const activity = (await admin.call("GET", "/server/journal")).json.activity.map((entry) => entry.text).join("\n");

        assert.match(activity, /settings were changed by the admin, on the server's computer: worldsAtOnce 3/);
        assert.match(activity, /A creator key, "Sam", was made/);
        assert.match(activity, /A creator key \(.{4}\) was revoked/);
        assert.match(activity, /Made by Sam: "Sam's"/);

        const health = await admin.call("GET", "/server/health");

        assert.equal(health.json.health, "ok");
        assert.deepEqual(health.json.worlds, []);
        assert.ok(health.json.server.rss > 0 && health.json.machine.cores >= 1);

        // (And how it's been keeping up, for Health's charts: the last day or week, the admin's alone)
        server.metrics.sample();
        server.metrics.sample();

        const day = await admin.call("GET", "/server/history/day");
        const week = await admin.call("GET", "/server/history/week");

        assert.equal(day.status, 200);
        assert.deepEqual([day.json.span, day.json.step, week.json.span, week.json.step], ["day", 120000, "week", 900000]);
        assert.ok(day.json.series.some((one) => one.id === "rss" && one.unit === "bytes" && one.values.length === 720 && one.values.at(-1) > 1e6));
        assert.equal((await admin.call("GET", "/server/history/year")).status, 404);
        assert.equal((await wifi(server, "GET", "/server/history/day", { headers: { [ADMIN_HEADER]: ADMIN_VALUE } })).status, 403, "not without the admin key");

        // (A new admin key, from the computer itself: the old one no longer works)
        const old = server.adminKey;
        const renewed = await admin.call("POST", "/server/admin-key", {});

        assert.equal(renewed.status, 200);
        assert.notEqual(renewed.json.key, old);
        assert.equal((await wifi(server, "POST", "/server/session", { auth: `Key ${old}`, headers: { [ADMIN_HEADER]: ADMIN_VALUE } })).status, 401);
        assert.equal((await wifi(server, "POST", "/server/session", { auth: `Key ${renewed.json.key}`, headers: { [ADMIN_HEADER]: ADMIN_VALUE } })).status, 200);
    });

    it("goes by the name its owner gives it, wherever players see it, at once (its status, on the Wi-Fi, the management page, its archives); kept; refused unless it's one line of 40 characters at most; left empty, the computer's own again", async () => {
        const own = server.ownName;

        assert.equal(server.name, own, "the computer's own, till it's given one");
        assert.equal((await admin.call("GET", "/server")).json.settings.name, "");

        for (const name of ["x".repeat(41), "É".repeat(35), " Pellagos", "Pellagos\nHome", 7]) {
            assert.equal((await admin.call("PATCH", "/server", { settings: { name } })).status, 400, JSON.stringify(name));
        }

        assert.equal((await admin.call("PATCH", "/server", { settings: { name: "Pellagos Home Server" } })).status, 200);
        assert.equal(server.name, "Pellagos Home Server");
        assert.equal((await wifi(server, "GET", "/status")).json.server.name, "Pellagos Home Server", "the game's lists and invites");
        assert.equal(server.bonjourCard().name, "Pellagos Home Server", "on the Wi-Fi");

        const { overview } = (await admin.call("GET", "/server")).json;

        assert.equal(overview.name, "Pellagos Home Server");
        assert.equal(overview.ownName, own, "the computer's own, for the page to say");
        assert.match((await server.manage.archive()).name, /^Pellagos-Home-Server-.*\.pellagos-archive$/);
        assert.equal(JSON.parse(await readFile(path.join(server.root, "server.json"), "utf8")).name, "Pellagos Home Server", "kept with its settings");

        // (Left empty: the computer's own again)
        assert.equal((await admin.call("PATCH", "/server", { settings: { name: "" } })).status, 200);
        assert.equal((await wifi(server, "GET", "/status")).json.server.name, own);

        const activity = (await admin.call("GET", "/server/journal")).json.activity.map((entry) => entry.text).join("\n");

        assert.ok(activity.includes("settings were changed by the admin, on the server's computer: name “Pellagos Home Server”"));
        assert.ok(activity.includes(`settings were changed by the admin, on the server's computer: name the computer's own (“${own}”)`));
    });
});

describe("a world's late steps, on a server (generated/multiplayer_scaling_plan.md 0-13)", () => {
    let server;
    let admin;

    before(async () => {
        server = await serve();
        admin = await mac(server);
    });

    it("lists a faked 70 ms pass by its name on Health, with its parts, and counts it on /metrics by that name alone", async () => {
        const world = (await admin.call("POST", "/worlds", { name: "Thornwick", race: "human", seed: 3 })).json;
        const entered = await wifi(server, "POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const game = await play(server, world.world, entered.json.session);

        // (The world's going, its thread saying how it is: with no late step yet, on a machine that keeps up)
        await until(async () => (await admin.call("GET", "/server/health")).json.worlds[0]?.steps?.count > 0, "the world's steps on Health");

        const before = (await admin.call("GET", "/server/health")).json.worlds[0];

        assert.ok(Array.isArray(before.late), "every world going has its list");

        // (A step as the world's thread reads one off its probes, world-worker.js tick, its muster
        // made to take 70 ms by a clock that says so: told to the server as the thread tells it,
        // in how it says it is)
        let now = 0;
        const thread = new WorldMetrics({ node: false, clock: () => now });
        const installed = uninstall();

        try {
            install(thread.probes);
            thread.late.begin(5000, 4, 9, 0);
            lap("battle");
            now += 11;
            lap("muster");
            count("muster.pairs", 240);
            now += 70;
            lap("flush.ops");
            now += 2;
            lap(null);
            assert.equal(thread.late.end(5050, 10, 11, 0)?.pass, "muster");
        } finally {
            uninstall();

            if (installed) {
                install(installed);
            }
        }

        const entry = [...server.registry.going].find((one) => one.id === world.world);
        const counted = thread.take();
        // (The world's own first steps, its town mustered as its player came in, may well have been late too: counted before)
        const scrape = async () => parseText((await raw(server.adminPort, { route: METRICS_PATH })).body.toString("utf8")).pellagos_world_late_steps_total;
        const had = (await scrape()).samples.find((sample) => sample.labels.kind === "muster")?.value ?? 0;

        assert.equal(counted.late.length, 1);
        server.registry.onState(world.world, { ...entry.thread.state, metrics: counted });

        const health = (await admin.call("GET", "/server/health")).json;
        const [late] = health.worlds[0].late.filter((one) => one.at === 5050);

        assert.deepEqual({ ms: late.ms, pass: late.pass, passes: late.passes, counts: late.counts, made: late.made }, { ms: 83, pass: "muster", passes: { muster: 70, battle: 11, "flush.ops": 2 }, counts: { "muster.pairs": 240 }, made: { chunks: 6, tiles: 2, floors: 0 } });
        assert.ok(Math.abs(late.when - Date.now()) < 60000);

        // (And on /metrics: one counter, the pass's name its only label)
        const family = await scrape();
        const muster = family.samples.filter((sample) => sample.labels.kind === "muster");

        assert.equal(family.type, "counter");
        assert.deepEqual(muster.map((sample) => [Object.keys(sample.labels), sample.value >= had + 1]), [[["kind"], true]]);
        assert.ok(family.samples.every((sample) => Object.keys(sample.labels).join() === "kind"));

        // (Nothing of who was in it or how they got in is in either)
        for (const text of [JSON.stringify(health.worlds[0].late), JSON.stringify(family)]) {
            assert.ok(!text.includes(entered.json.player) && !text.includes(world.playerKey) && !text.includes(server.adminKey));
        }

        game.close();
    });
});

// A list as development keeps one (the first there was, of 23 December 2026): the tests play this
// and not the server's own, which is empty whenever nothing's waiting.
const LISTED = Object.freeze([
        {
            id: "views-flat-out",
            test: "view-budget",
            wanted: "What the view feed costs a step with the processor kept busy (Views, a step, flat out), on the Mac.",
            why: "The Mac's soak said dark views cost 0.77 ms a step, 0.5 the line of gate (a). The flat-out measure says whether that's the feed's real cost or a soak's idle processor being slow to wake: which decides whether there's work to do or only which measure the gate reads (the plan's change 173).",
            since: "2026-12-23",
        },
        {
            id: "gate-baseline",
            test: "load-gate",
            wanted: "Stage 1's gate on the Mac, its six runs and verdict. The first run that misses no line is kept as the Mac's baseline.",
            why: "Gate (a)'s first condition. No report from the Mac from before the scaling work exists, so by the owner's ruling the first gate run there is the baseline (the plan's change 175).",
            since: "2026-12-23",
        },
        {
            id: "worst-second-paced",
            performance: { players: 25, minutes: 120, fights: true, feedPace: "second" },
            wanted: "A client's worst second over two hours with the summary and arrivals paced by the second, and the soak's own line saying when that second fell and what was in it.",
            why: "Gate (b) holds a client's worst second to 30 KB. Unpaced the Mac's was 63.8 KB; paced, the container's is 22 KB. The Mac's figure decides whether the pace ships on (the plan's change 174). It also says whether the server's memory still grows in the second hour.",
            since: "2026-12-23",
        },
].map((entry) => Object.freeze(entry)));

describe("the management page's Capture Critical Testing Data (server/criticaltests.js; docs/SERVER.md, Capture Critical Testing Data)", () => {
    it("lists the runs development's waiting on, plays them all by one ask (asked first with players in, never beside another test), each kept by its own runner, and gives the capture back as one text; the admin's alone", async () => {
        const server = await serve();
        const { call } = await mac(server);
        const played = [];
        let release = null;

        // (Each played here, not in a process of its own: a server test's report as the step budget and the gate write theirs, a soak's as the view soak does)
        server.manage.serverTests.playing = async (script, args, onChild) => {
            onChild({ kill() {} });
            played.push([path.basename(script), ...args.slice(0, -2).map(String)]);
            await new Promise((resolve) => (release = resolve));
            await writeFile(args.at(-1), JSON.stringify(args.includes("--gate") ? { gate: true, met: true, failed: false, rows: [1, 2, 3, 4, 5, 6], baselineFirst: true } : { players: 8, steps: 3600, views: { ms: 0.21, share: 0.2, bytesASecond: 4000, known: 7 }, step: { ms: 1.05 }, faults: 0 }));

            return { out: `${path.basename(script)} played\n`, said: "", code: 0, killed: false };
        };
        server.manage.performance.playing = async (script, args, { onChild }) => {
            onChild({ kill() {} });
            played.push([path.basename(script), ...args.slice(0, -2).map(String)]);
            await new Promise((resolve) => (release = resolve));
            await writeFile(args.at(-1), JSON.stringify(SOAK_REPORT));

            return { said: "Passed\n", code: 0, killed: false };
        };

        const next = async () => {
            await until(() => release, "the next run to begin");

            const go = release;

            release = null;
            go();
        };

        assert.equal((await raw(server.port, { route: "/api/v1/server/critical" })).status, 403);

        // (The server's own list as it's shipped; with nothing waiting, there's nothing to begin)
        const shipped = (await call("GET", "/server/critical")).json;

        assert.deepEqual(shipped.entries.map(({ id, kind }) => [id, kind]), CRITICAL_TESTS.map((entry) => [entry.id, entry.test ? "test" : "performance"]));

        if (!CRITICAL_TESTS.length) {
            const none = await call("POST", "/server/critical", {});

            assert.deepEqual([none.status, none.json.error], [409, "critical"]);
            assert.match(none.json.message, /Nothing's outstanding/);
        }

        server.manage.critical.entries = LISTED.map(criticalEntry);

        const first = (await call("GET", "/server/critical")).json;

        assert.deepEqual([first.going, first.playersIn, first.testing, first.last], [false, 0, false, null]);
        assert.deepEqual(first.entries.map(({ id, kind }) => [id, kind]), LISTED.map((entry) => [entry.id, entry.test ? "test" : "performance"]));
        assert.equal(first.minutes, first.entries.reduce((sum, entry) => sum + entry.minutes, 0));
        assert.match((await call("GET", "/server/critical/report")).json.text, /No capture's been run here yet\./);

        // (With players in, not without being confirmed)
        server.registry.entries.set("somewhere", { thread: { state: { present: 2 } } });
        assert.equal((await call("POST", "/server/critical", {})).json.error, "players-in");

        const begun = (await call("POST", "/server/critical", { confirmed: true })).json;

        assert.deepEqual([begun.going, begun.now.at, begun.now.of, begun.now.entry], [true, 1, LISTED.length, LISTED[0].id]);
        server.registry.entries.delete("somewhere");

        // (One at a time: not again, and no test of either kind beside it)
        assert.deepEqual([(await call("POST", "/server/critical", {})).status, (await call("POST", "/server/critical", {})).json.error], [409, "critical"]);
        assert.match((await call("POST", "/server/performance", { options: {} })).json.message, /The critical tests are going/);
        assert.match((await call("POST", "/server/servertests", { test: "load-quick" })).json.message, /A server test is going|The critical tests are going/);

        for (let k = 0; k < LISTED.length; k++) {
            await next();
        }

        await server.manage.critical.done;

        // (Each played as listed: a server test by its script, the soak as asked for; the gate given the server's folder for its baseline)
        assert.equal(played.length, LISTED.length);
        assert.deepEqual(played.find(([script]) => script === "view-soak.js"), ["view-soak.js", "--players", "25", "--minutes", "120", "--fights", "--feed-thread", "own", "--feed-pace", "second", "--report-bytes"]);
        assert.ok(played.find((one) => one.includes("--gate")).includes("--baseline-kept"));

        const after = (await call("GET", "/server/critical")).json;

        assert.equal(after.going, false);
        assert.deepEqual(after.last.entries.map(({ id, verdict }) => [id, verdict]), [["views-flat-out", "noted"], ["gate-baseline", "pass"], ["worst-second-paced", "pass"]]);
        assert.ok(after.last.entries.every((one) => typeof one.result === "string"));
        assert.match(after.last.by, /admin/);
        // (Each kept where its own runner keeps it, as if run from its own tab)
        assert.deepEqual((await call("GET", "/server/servertests")).json.results.map(({ test }) => test).sort(), ["load-gate", "view-budget"]);
        assert.equal((await call("GET", "/server/performance")).json.runs.length, 1);
        assert.ok(JSON.parse(await readFile(path.join(server.root, CRITICAL_FILE), "utf8")).entries.length === LISTED.length, "kept in the server's folder");

        const { text } = (await call("GET", "/server/critical/report")).json;

        assert.match(text, /^Pellagos critical testing data/);
        assert.match(text, /In short: views-flat-out noted \(not judged\); gate-baseline passed; worst-second-paced passed/);
        assert.match(text, /######## gate-baseline: Stage 1's gate\nEnded: passed\nWanted: /);
        assert.match(text, /The baseline: this run, kept as this computer's first/);
        assert.match(text, /Pellagos performance test/);
        assert.match((await readFile(path.join(server.root, "journal.log"), "utf8")), /The critical tests begun by .*: views-flat-out, gate-baseline, worst-second-paced\./);

        // (Stopped: the one going ends, and none after it's begun)
        await call("POST", "/server/critical", {});
        await until(() => release, "the first to begin again");
        assert.equal((await call("DELETE", "/server/critical/going")).json.now.stopping, true);
        release();
        await server.manage.critical.done;
        assert.deepEqual((await call("GET", "/server/critical")).json.last.entries.map(({ verdict }) => verdict), ["stopped", "not-run", "not-run"]);
    });
});

describe("the management page's Server tests (server/servertests.js; docs/SERVER.md, Server tests)", () => {
    it("lists the server's tests, begins one or the pack (asked first with players in), follows it, keeps its result to read whole, and clears them; the admin's alone", async () => {
        const server = await serve();
        const { call } = await mac(server);
        let release = null;

        // (Each run played here, not in a process of its own: held till let go, then a report as the drill writes it)
        server.manage.serverTests.playing = async (script, args, onChild) => {
            onChild({ kill() {} });
            await new Promise((resolve) => (release = resolve));
            await writeFile(args.at(-1), JSON.stringify({ back: 25, options: { players: 25 }, times: { p50: 5000, p95: 7000, worst: 7100 }, restart: 100, failures: [] }));

            return { out: "The drill, played\n", said: "", code: 0, killed: false };
        };

        assert.equal((await raw(server.port, { route: "/api/v1/server/servertests" })).status, 403);

        const first = (await call("GET", "/server/servertests")).json;

        assert.equal(first.going, false);
        assert.equal(first.playersIn, 0);
        assert.deepEqual(first.results, []);
        assert.ok(first.tests.some(({ id, group }) => id === "drain-drill" && group === "Restart"));
        assert.ok(first.pack.tests.includes("load-gate") && first.pack.minutes > 30);

        // (Not a test; and, with players in, not without being confirmed)
        assert.equal((await call("POST", "/server/servertests", { test: "format-the-disk" })).json.error, "servertests");
        server.registry.entries.set("somewhere", { thread: { state: { present: 2 } } });

        const asked = await call("POST", "/server/servertests", { test: "drain-drill" });

        assert.equal(asked.status, 409);
        assert.equal(asked.json.error, "players-in");
        assert.match(asked.json.message, /2 players are in: a test takes the processors/);

        const begun = (await call("POST", "/server/servertests", { test: "drain-drill", confirmed: true })).json;

        assert.equal(begun.going, true);
        assert.equal(begun.now.test, "drain-drill");
        assert.equal((await call("POST", "/server/servertests", { test: "load-quick", confirmed: true })).json.error, "servertests");
        assert.equal((await call("GET", "/server/servertests")).json.playersIn, 2);
        await until(() => release, "the run to begin");
        release();
        await server.manage.serverTests.done;
        server.registry.entries.delete("somewhere");

        // (Its result kept: listed without its text, read whole with it)
        const after = (await call("GET", "/server/servertests")).json;

        assert.equal(after.going, false);
        assert.equal(after.results.length, 1);

        const [listed] = after.results;

        assert.deepEqual([listed.test, listed.verdict, listed.players.before, listed.pack], ["drain-drill", "pass", 2, false]);
        assert.deepEqual(listed.numbers[2], ["Out of the world, 95th percentile", "7.0 s"]);
        assert.ok(!("text" in listed));
        assert.match(listed.by, /admin/);

        const whole = (await call("GET", `/server/servertests/${listed.id}`)).json;

        assert.match(whole.text, /^Pellagos server test result/);
        assert.match(whole.text, /Verdict: pass/);
        assert.match(whole.text, /2 players in 1 worlds going before/);
        assert.match(whole.text, /The drill, played/);
        assert.equal((await call("GET", "/server/servertests/nothing-here")).status, 404);
        assert.ok(JSON.parse(await readFile(path.join(server.root, SERVER_TESTS_FILE), "utf8")).results.length === 1, "kept in the server's folder");

        // (The pack, begun and stopped: the one going ends, none after it)
        release = null;
        assert.deepEqual((await call("POST", "/server/servertests", { pack: true })).json.now.queue.length, after.pack.tests.length - 1);
        await until(() => release, "the pack's first run to begin");
        assert.equal((await call("DELETE", "/server/servertests/going")).json.now.stopping, true);
        release();
        await server.manage.serverTests.done;
        assert.deepEqual((await call("GET", "/server/servertests")).json.results.map(({ verdict, pack }) => [verdict, pack]), [["stopped", true], ["pass", false]]);

        assert.deepEqual((await call("DELETE", "/server/servertests")).json, { cleared: 2 });
        assert.deepEqual((await call("GET", "/server/servertests")).json.results, []);
    });
});

describe("the management page's gate (a) (server/access/gate.js; docs/SERVER.md, The first replicated world)", () => {
    it("says which of the gate's conditions are met, from the server's own tests' results and what its keeper's said, which is kept in its folder; the admin's alone", async () => {
        const server = await serve();
        const { call } = await mac(server);

        assert.equal((await raw(server.port, { route: "/api/v1/server/gates" })).status, 403);

        const first = (await call("GET", "/server/gates")).json.a;

        assert.deepEqual([first.ready, first.met, first.of], [false, 13, 17]);
        assert.deepEqual([first.worldsPlayed, first.replication, first.newWorlds, first.replicated], ["replicated", "off", "lockstep", 0]);
        assert.equal(first.conditions.find(({ id }) => id === "shadow-reports").met, true);

        // (A shadow soak's result kept: read at once)
        await server.serverTestResults.add({ id: "x-soak-shadow", test: "soak-shadow", verdict: "pass", started: "2026-12-14T01:00:00.000Z", version: "2.0.1", machine: "linux x64", numbers: [["Views, a step", "0.40 ms"], ["Views sent to each player", "5000 bytes a second"], ["Frames held to a copy", "1000"], ["Shadow differences", "0"]] });
        // (And the feed measured flat out: what its cost is read from, never the soak's own figure)
        await server.serverTestResults.add({ id: "x-view-budget", test: "view-budget", verdict: "noted", started: "2026-12-14T02:00:00.000Z", version: "2.0.1", machine: "linux x64", numbers: [["Views, a step, flat out", "0.091 ms"], ["Views sent to each player", "3302 bytes a second"]] });

        const read = (await call("GET", "/server/gates")).json.a;

        assert.deepEqual(["shadow", "feed-cost"].map((id) => read.conditions.find((one) => one.id === id).met), [true, true]);
        // (With the seven the owner waived on 26 December 2026, each met and saying so)
        assert.equal(read.met, 15);
        assert.equal(read.conditions.find(({ id }) => id === "kill-switch").why, "Waived by the owner, 26 December 2026.");

        // (The one left to its keeper said done, and taken back; one the server reads isn't for saying, nor one waived)
        const said = await call("POST", "/server/gates/a", { id: "nights", done: true });

        assert.equal(said.status, 200);
        assert.equal(said.json.a.met, 16);
        assert.match(said.json.a.conditions.find(({ id }) => id === "nights").why, /^Said done by .*admin/);
        assert.ok(JSON.parse(await readFile(path.join(server.root, GATES_FILE), "utf8")).a.nights.when);
        assert.deepEqual([(await call("POST", "/server/gates/a", { id: "stage1", done: true })).json.error, (await call("POST", "/server/gates/a", { id: "nothing", done: true })).json.error, (await call("POST", "/server/gates/a", { id: "kill-switch", done: true })).json.error, (await call("POST", "/server/gates/a", { id: "p2", done: true })).json.error], ["bad-request", "bad-request", "bad-request", "bad-request"]);
        assert.equal((await call("POST", "/server/gates/a", { id: "nights", done: false })).json.a.met, 15);
        assert.match((await call("GET", "/server/journal")).text ?? JSON.stringify((await call("GET", "/server/journal")).json), /Gate \(a\), .*nights running.*no longer said done/i);

        // (Gate (b), the cap past 8: read from how the server's set and kept; its keeper's own said the same way, and its own)
        const second = (await call("GET", "/server/gates")).json.b;
        const of = (gate, id) => gate.conditions.find((one) => one.id === id);

        assert.deepEqual([second.ready, second.of, second.cap], [false, 27, 8]);
        assert.deepEqual(["gate-a", "contact", "front", "offsite", "restore", "drain", "soak-steps"].map((id) => of(second, id).met), [false, false, false, false, false, false, false]);
        assert.deepEqual(["public-built", "ledger", "hardening"].map((id) => of(second, id).met), [true, true, true]);
        assert.match(of(second, "offsite").why, /No bucket/);

        const told = (await call("POST", "/server/gates/b", { id: "legal", done: true })).json;

        assert.equal(of(told.b, "legal").met, true);
        assert.equal(told.b.met, second.met + 1);
        assert.equal(told.a.met, 15, "(gate (a)'s are its own)");
        assert.deepEqual([(await call("POST", "/server/gates/b", { id: "kill-switch", done: true })).json.error, (await call("POST", "/server/gates/a", { id: "legal", done: true })).json.error, (await call("POST", "/server/gates/c", { id: "legal", done: true })).status], ["bad-request", "bad-request", 404]);
        assert.ok(JSON.parse(await readFile(path.join(server.root, GATES_FILE), "utf8")).b.legal.when);
        // (And no cap's raised by any of it)
        assert.equal(server.settings.get("mostPlayersCeiling"), 8);

        // (All of it as one text for someone who isn't here: the admin's alone, and no key in it)
        const report = (await call("GET", "/server/report")).json.text;

        assert.match(report, /^Pellagos server report/);
        assert.match(report, /Gate \(a\), the first replicated world: 15 of 17 conditions met/);
        assert.match(report, /\[met\] shadow \(read by the server\): /);
        assert.match(report, /\[met\] kill-switch \(waived by the owner\): .*Waived by the owner, 26 December 2026\./);
        assert.match(report, /\[NOT YET\] nights \(the keeper's to say\): .*Yours to do/);
        assert.match(report, /\[met\] legal \(the keeper's to say\): .*Said done by/);
        assert.match(report, /The most a world here may take now: 8/);
        assert.match(report, /The canary's count: 0\.00 player-hours in replicated worlds; 0 view\(s\) sent again/);
        assert.match(report, /Shadow soak, 10 minutes: pass; started 2026-12-14T01:00:00\.000Z/);
        assert.match(report, /\n {6}Views, a step: 0\.40 ms/);
        assert.match(report, /Performance: the newest 0 of 0 run\(s\) kept\n {2}None played here yet\./);
        assert.ok(!report.includes(server.adminKey ?? "\u0000no key"), "no key in it");
        assert.equal((await fetch(`http://127.0.0.1:${server.port}/api/v1/server/report`)).status, 403);
    });
});

// A soak's report as scripts/view-soak.js writes one, in little: what a performance run played here (not in a process of its own) leaves
const SOAK_REPORT = { seed: 2, samples: [{ minute: 1, world: { count: 1200, mean: 5, p99: 20, worst: 31, present: 30, actors: 90, busy: 0.2, heap: 1e8, dropped: 0 }, server: { rss: 5e8 }, loop: { p99: 1 } }], histograms: { step: { bounds: [0.01, 0.05], counts: [1100, 99, 1], count: 1200, sum: 6 } }, passes: { passes: { fallen: { seconds: 2, calls: 1200 } }, work: {} }, late: [{ at: 4000, ms: 61, pass: "fallen", passes: { fallen: 40 } }], views: { ms: 1.2, bytesASecond: 9000 }, judged: { worstP99: 20, pace: 1, slowMinutes: 0, latest: 1e8, failures: [] }, failures: [] };

describe("the management page's Performance (server/performance.js; docs/SERVER.md, Performance testing)", () => {
    it("says what can be asked for, begins the soak as asked (asked first with players in, never beside a server test), follows it, keeps the run with its statistics to read whole, and clears them; the admin's alone", async () => {
        const server = await serve();
        const { call } = await mac(server);
        let release = null;
        let asked = null;

        // (The run played here, not in a process of its own: held till let go, then a report as the soak writes it)
        server.manage.performance.playing = async (script, args, { onChild, onLine }) => {
            onChild({ kill() {} });
            asked = [path.basename(script), ...args.slice(0, -2).map(String)];
            onLine("World made, replicated");
            await new Promise((resolve) => (release = resolve));
            await writeFile(args.at(-1), JSON.stringify(SOAK_REPORT));

            return { said: "World made, replicated\nPassed\n", code: 0, killed: false };
        };

        assert.equal((await raw(server.port, { route: "/api/v1/server/performance" })).status, 403);

        const first = (await call("GET", "/server/performance")).json;

        assert.deepEqual([first.going, first.playersIn, first.testing, first.runs, first.kept], [false, 0, false, [], 12]);
        assert.deepEqual(first.limits.players, { least: 2, most: 100, usual: 25 });

        // (Not a run; and, with players in, not without being confirmed)
        const bad = await call("POST", "/server/performance", { options: { players: 5000 } });

        assert.deepEqual([bad.status, bad.json.error], [409, "performance"]);
        server.registry.entries.set("somewhere", { thread: { state: { present: 2 } } });
        assert.equal((await call("POST", "/server/performance", { options: { players: 30, minutes: 1 } })).json.error, "players-in");

        const begun = (await call("POST", "/server/performance", { options: { players: 30, minutes: 1, fights: true, feedThread: "own" }, confirmed: true })).json;

        assert.equal(begun.going, true);
        assert.equal(begun.now.title, "30 players from views alone for 1 minute, starting fights, their views made on a thread of their own, the summary and arrivals paced by the second");
        await until(() => release, "the run to begin");
        assert.deepEqual(asked, ["view-soak.js", "--players", "30", "--minutes", "1", "--fights", "--feed-thread", "own", "--feed-pace", "second", "--report-bytes"]);
        assert.deepEqual((await call("GET", "/server/performance")).json.now.lines, ["World made, replicated"]);

        // (One test of either kind at a time)
        assert.equal((await call("POST", "/server/performance", { options: {}, confirmed: true })).json.error, "performance");
        assert.match((await call("POST", "/server/servertests", { test: "load-quick", confirmed: true })).json.message, /A performance test is going/);
        release();
        await server.manage.performance.done;
        server.registry.entries.delete("somewhere");

        const after = (await call("GET", "/server/performance")).json;

        assert.equal(after.going, false);
        assert.equal(after.runs.length, 1);

        const [listed] = after.runs;

        assert.deepEqual([listed.verdict, listed.players.before, listed.options.players], ["pass", 2, 30]);
        assert.deepEqual(listed.measured, { steps: 1200, mean: 5, p99: 50, worstP99: 20, pace: 1, late: 1, views: 1.2, failures: 0 });
        assert.ok(!("statistics" in listed) && !("said" in listed));
        assert.match(listed.by, /admin/);

        const whole = (await call("GET", `/server/performance/${listed.id}`)).json;

        assert.deepEqual(whole.statistics.passes, [{ name: "fallen", seconds: 2, calls: 1200, each: 1.667, share: 1 }]);
        assert.deepEqual(whole.statistics.lateBy, { fallen: 1 });
        assert.match(whole.text, /^Pellagos performance test/);
        assert.match(whole.text, /Passed/);
        assert.equal((await call("GET", "/server/performance/nothing-here")).json.error, "no-run");
        assert.ok(JSON.parse(await readFile(path.join(server.root, PERFORMANCE_FILE), "utf8")).runs.length === 1, "kept in the server's folder");

        // (And not while a server test's going)
        let let2 = null;

        server.manage.serverTests.playing = async (script, args, onChild) => {
            onChild({ kill() {} });
            await new Promise((resolve) => (let2 = resolve));

            return { out: "", said: "", code: 0, killed: false };
        };
        await call("POST", "/server/servertests", { test: "load-quick" });
        assert.equal((await call("GET", "/server/performance")).json.testing, true);
        assert.match((await call("POST", "/server/performance", { options: {} })).json.message, /A server test is going/);
        await until(() => let2, "the server test to begin");
        let2();
        await server.manage.serverTests.done;

        // (Stopped: kept as stopped, with no statistics)
        release = null;
        await call("POST", "/server/performance", { options: { players: 2, minutes: 1 } });
        await until(() => release, "the second run to begin");
        assert.equal((await call("DELETE", "/server/performance/going")).json.now.stopping, true);
        release();
        await server.manage.performance.done;
        assert.deepEqual((await call("GET", "/server/performance")).json.runs.map(({ verdict }) => verdict), ["stopped", "pass"]);
        assert.deepEqual((await call("DELETE", "/server/performance")).json, { cleared: 2 });
        assert.deepEqual((await call("GET", "/server/performance")).json.runs, []);
    });
});
