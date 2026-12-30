// How a world server's worlds are played (generated/multiplayer_scaling_plan.md 3-38, F-4): every
// one by views as it ships, whatever it says itself, with lockstep the backup, one switch back
// (worldsPlayed); or each by its own setting, changed only while nobody's in it; a world may be marked experimental, said
// on its card; the server's `replication` turns every world's replicated views off at once; and
// every such switch has a date it must be gone by.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { defaultHero } from "../client/js/app/heroes.js";
import { Host } from "../client/js/core/host.js";
import { NETCODES, NET_VERSION } from "../client/js/core/netplay.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { Viewing } from "../client/js/core/viewing.js";
import { addressOf, KnownServers, SERVER_REFUSALS, ServerClient } from "../client/js/app/servers.js";
import { ADMIN_HEADER, ADMIN_VALUE } from "../server/admin.js";
import { schemaReason, SETTINGS, settingReason } from "../server/storage/settings.js";
import { netcodeOf, NETCODE_WORDS, settingsOf, WORLD_SETTINGS } from "../server/storage/worlds.js";
import { WorldServer } from "../server/world-server.js";
import { unexpired } from "./helpers.js";

// Each switch of the two netcodes' coexistence, and the day it must be gone by (or argued for):
// a setting that chooses between ways of doing one thing, or marks a world as trying one
const SWITCHES = Object.freeze({
    "world netcode": "2027-11-12",
    "world experimental": "2027-11-12",
    // (How every world here is played: replicated as it ships since 29 December 2026, the owner's ruling, lockstep the backup. 3-38)
    "server worldsPlayed": "2027-11-12",
    "server replication": "2027-11-12",
    "server newWorlds": "2027-11-22",
    "world preset": "2027-11-22",
    "world public": "2027-11-22",
    // (Nanny Mode's scope, off till a country source exists and the owner rules public or all: 6B-16)
    "server nanny": "2027-11-27",
    // (What's in front of the tunnel's port, Tailscale Funnel as shipped: 6C-1)
    "server front": "2027-11-28",
    // (Whether worlds here may be made public at all, off as shipped: 6B-2)
    // (On as it ships since the plan's 6B-13, the owner's ruling: turned off, it closes them)
    "server publicWorlds": "2027-11-28",
    // (Sending out a player whose game floods: off till it's been watched counting, 6B-3)
    "server floodKicks": "2027-11-29",
    "server clientBeacons": "2027-11-30",
    // (Trading between players in a world, on as it ships: turned off, a way to stop trades: 6D-3)
    "world trading": "2027-12-03",
    "server storage": "2027-12-01",
    // (Who may send the device tests' results: admins, owners and moderators as it ships)
    "server deviceTests": "2027-12-03",
    // (When the machine's kept awake: only while players are in as it ships, all the time for a public world or always. 6C-5)
    "server keepAwakeWhen": "2027-12-03",
    // (How often a world's saved while it's played: each war turn as it ships, or twice a turn. 6D-7)
    "server saveEvery": "2027-12-05",
    // (Where a world's views are made: a thread of their own as it ships since 30 December 2026, the owner's ruling, or the world's own. 4-12)
    "server feedThread": "2027-12-08",
    // (How a world's summary and arrivals are paced: so many bytes a second as it ships since 25 December 2026, the owner's ruling, or a frame's worth a frame. Gate (b)'s worst second)
    "server feedPace": "2027-12-23",
});

const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });
const made = [];
const servers = [];

after(async () => {
    await Promise.all(servers.map((server) => server.close().catch(() => {})));
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

async function until(test, what, ms = 30000) {
    const end = Date.now() + ms;

    while (!(await test())) {
        assert.ok(Date.now() < end, `waited for ${what}`);
        await new Promise((resolve) => setTimeout(resolve, 25));
    }
}

// An HTTP request to a port on loopback: { status, headers, json }
function raw(port, { method = "GET", route = "/", host = `localhost:${port}`, headers = {}, body = null }) {
    const text = body ? JSON.stringify(body) : null;

    return new Promise((resolve, reject) => {
        const request = http.request({ host: "127.0.0.1", port, path: route, method, headers: { Host: host, ...(text ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(text) } : {}), ...headers } }, (response) => {
            const parts = [];

            response.on("data", (part) => parts.push(part));
            response.on("end", () => {
                const said = Buffer.concat(parts).toString("utf8");

                resolve({ status: response.statusCode, headers: response.headers, json: said.startsWith("{") ? JSON.parse(said) : null });
            });
        });

        request.on("error", reject);
        request.end(text ?? undefined);
    });
}

describe("the schema of a setting that's one of a few (server/storage/settings.js)", () => {
    it("takes a world's netcode as lockstep alone, and nothing that would let more than 8 in", () => {
        assert.deepEqual([...WORLD_SETTINGS.netcode.of], [...NETCODES]);
        assert.deepEqual([...NETCODES], ["lockstep", "replicated"]);
        assert.equal(WORLD_SETTINGS.netcode.default, "lockstep");
        assert.equal(schemaReason(WORLD_SETTINGS, "netcode", "lockstep"), null);
        assert.equal(schemaReason(WORLD_SETTINGS, "netcode", "views.1"), 'netcode must be one of lockstep, replicated, not "views.1".');
        assert.match(schemaReason(WORLD_SETTINGS, "netcode", true), /must be one of lockstep, replicated, not true/);
        assert.deepEqual(Object.keys(NETCODE_WORDS), [...NETCODES], "each named for the management page");

        assert.equal(WORLD_SETTINGS.experimental.default, false);
        assert.equal(schemaReason(WORLD_SETTINGS, "experimental", "yes"), 'experimental must be true or false, not "yes".');

        // (The owner's decision: no world above 8 until the new netcode exists)
        assert.equal(WORLD_SETTINGS.mostPlayers.max, 8);
    });

    it("takes the server's replication as off, dark or on, off unless it's set", () => {
        assert.deepEqual(SETTINGS.replication.of, ["off", "dark", "on"]);
        assert.equal(SETTINGS.replication.default, "off");
        assert.deepEqual(Object.keys(SETTINGS.replication.words), SETTINGS.replication.of);

        for (const value of ["off", "dark", "on"]) {
            assert.equal(settingReason("replication", value), null);
        }

        assert.equal(settingReason("replication", "shadow"), 'replication must be one of off, dark, on, not "shadow".');
        assert.match(settingReason("replication", false), /not false/);
    });

    it("reads a world made before either setting as lockstep and not experimental", () => {
        const older = { settings: { mostPlayers: 6, listed: true } };

        assert.equal(netcodeOf(older), "lockstep");
        assert.equal(netcodeOf(null), "lockstep");
        assert.equal(netcodeOf({ settings: { netcode: "views.1" } }), "views.1");
        assert.deepEqual(Object.keys(settingsOf(older)), Object.keys(WORLD_SETTINGS));
        assert.deepEqual({ ...settingsOf(older) }, { ...Object.fromEntries(Object.entries(WORLD_SETTINGS).map(([key, { default: value }]) => [key, value])), mostPlayers: 6, listed: true });
    });
});

describe("a world's netcode and the server's replication, on a world server that plays each by its own (server/api.js, manage.js)", () => {
    let server;
    let admin;
    let world;

    const enter = (speaks) => raw(server.port, { method: "POST", route: "/api/v1/enter", host: `127.0.0.1:${server.port}`, body: { world: world.world, key: world.playerKey, net: NET_VERSION, ...(speaks ? { speaks } : {}) } });

    before(async () => {
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-netcode-"));

        server = await WorldServer.open(folder, { cost: CHEAP, awake: () => ({ stop() {} }) });
        made.push(folder);
        servers.push(server);
        await server.settings.change({ setAsideMinutes: 0, worldsPlayed: "each" });
        await server.listen(0, "127.0.0.1");
        await server.listenAdmin(0);

        const page = await raw(server.adminPort, {});
        const cookie = page.headers["set-cookie"][0].split(";")[0];

        admin = (method, route, body) => raw(server.adminPort, { method, route: `/api/v1${route}`, headers: { Cookie: cookie, [ADMIN_HEADER]: ADMIN_VALUE }, body });
        world = (await admin("POST", "/worlds", { name: "Thornwick", race: "human", seed: 3, settings: { listed: true } })).json;
    });

    it("makes a world lockstep and not experimental, says both on its card, and gives the management page each choice in words", async () => {
        const details = (await admin("GET", `/worlds/${world.world}`)).json;
        const card = (await raw(server.port, { route: "/api/v1/status", host: `127.0.0.1:${server.port}` })).json.worlds[0];
        const page = (await admin("GET", "/server")).json;

        assert.deepEqual([details.settings.netcode, details.settings.experimental], ["lockstep", false]);
        assert.deepEqual([card.netcode, card.experimental, card.most], ["lockstep", false, 8]);
        assert.equal(page.settings.replication, "off");
        assert.deepEqual(page.schema.replication.of, ["off", "dark", "on"]);
        assert.deepEqual(page.worldSchema.netcode.of, ["lockstep", "replicated"]);
        assert.match(page.worldSchema.netcode.words.replicated, /^Replicated/);
        assert.match(page.worldSchema.netcode.words.lockstep, /^Lockstep/);
    });

    it("refuses a netcode there isn't, marks a world experimental, and turns the server's replication to dark and back", async () => {
        const bad = await admin("PATCH", `/worlds/${world.world}`, { settings: { netcode: "views.1" } });

        assert.equal(bad.status, 400);
        assert.match(bad.json.message, /netcode must be one of lockstep, replicated/);
        assert.equal((await admin("POST", "/worlds", { name: "Too many", race: "human", seed: 4, settings: { mostPlayers: 9 } })).status, 400, "and no world of more than 8");

        const marked = await admin("PATCH", `/worlds/${world.world}`, { settings: { experimental: true, netcode: "lockstep" } });

        assert.equal(marked.status, 200);
        assert.equal(marked.json.settings.experimental, true);
        assert.equal((await raw(server.port, { route: "/api/v1/status", host: `127.0.0.1:${server.port}` })).json.worlds[0].experimental, true);

        assert.equal((await admin("PATCH", "/server", { settings: { replication: "maybe" } })).status, 400);

        const dark = await admin("PATCH", "/server", { settings: { replication: "dark" } });

        assert.equal(dark.status, 200);
        assert.equal(dark.json.settings.replication, "dark");

        // (Dark does nothing yet: a lockstep world's entered as ever)
        assert.equal((await enter()).status, 200);
        assert.equal((await admin("PATCH", "/server", { settings: { replication: "off" } })).json.settings.replication, "off");
    });

    it("lets nobody into a world played another way while replication's off, and changes how a world's played only while nobody's in it", async () => {
        const stored = server.worlds.get(world.world);

        // (A world set to views, as a later server will set one: there's no way to here)
        await stored.writeMeta({ settings: { ...stored.meta.settings, netcode: "views.1" } });

        // (A game that speaks lockstep alone, said or not: told it can't play it, in words)
        for (const speaks of [undefined, ["lockstep"]]) {
            const refused = await enter(speaks);

            assert.equal(refused.status, 409);
            assert.deepEqual([refused.json.error, refused.json.netcode], ["netcode", "views.1"]);
        }

        // (One that says it speaks it: the kill switch, at off; and at on too, on a server that can't play it)
        const off = await enter(["lockstep", "views.1"]);

        assert.equal(off.status, 409);
        assert.deepEqual([off.json.error, off.json.netcode], ["replication", "views.1"]);
        assert.match(off.json.message, /turned off on its server for now\. It's saved/);
        assert.equal(off.json.message, SERVER_REFUSALS.replication);
        await server.settings.change({ replication: "on" });
        assert.equal((await enter(["lockstep", "views.1"])).json.error, "replication");
        await server.settings.change({ replication: "off" });

        // (A world set to replicated, which this server can play: let in while replication's on,
        // and by a game that speaks it; refused while it's off, its save kept)
        await stored.writeMeta({ settings: { ...stored.meta.settings, netcode: "replicated" } });
        assert.deepEqual([(await enter(["lockstep"])).json.error, (await enter(["lockstep", "replicated"])).json.error], ["netcode", "replication"]);
        await server.settings.change({ replication: "on" });
        assert.equal((await enter(["lockstep", "replicated"])).status, 200);
        assert.equal((await enter(["lockstep"])).json.error, "netcode");
        await server.settings.change({ replication: "off" });
        assert.equal((await enter(["lockstep", "replicated"])).json.error, "replication");
        await stored.writeMeta({ settings: { ...stored.meta.settings, netcode: "views.1" } });

        // (Going: how it's played can't change; set aside, it reopens as lockstep, its save as it was)
        assert.equal((await admin("POST", `/worlds/${world.world}/start`, {})).status, 200);
        await until(() => server.registry.lifeOf(world.world).state, "the world open");

        const going = await admin("PATCH", `/worlds/${world.world}`, { settings: { netcode: "lockstep" } });

        assert.equal(going.status, 409);
        assert.equal(going.json.error, "running");
        assert.match(going.json.message, /how it's played changes only while nobody's in it/);
        assert.equal((await admin("POST", `/worlds/${world.world}/aside`, {})).status, 200);

        const back = await admin("PATCH", `/worlds/${world.world}`, { settings: { netcode: "lockstep" } });

        assert.equal(back.status, 200);
        assert.equal(back.json.settings.netcode, "lockstep");
        assert.equal((await enter()).status, 200);
    });
});

describe("how every world on a server is played (the worldsPlayed setting; the plan's 3-38)", () => {
    const HERO = { ...defaultHero(), name: "Ada" };
    let server;
    let world;

    const life = () => server.registry.lifeOf(world.world).life;
    const memory = () => {
        const items = new Map();

        return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)), removeItem: (key) => items.delete(key) };
    };
    let client;

    // In as a game goes in (app/servers.js), by the server's word of how the world's played: { entered, joining, welcome, closed, close() }
    const play = async (hero) => {
        const entered = await client.enter({ world: world.world, key: world.playerKey });
        const game = { entered, closed: null, welcome: null };
        const { joining, close } = await client.play({ world: world.world, session: entered.session, netcode: entered.card.netcode, character: { hero: HERO }, hero, onClosed: (reason) => (game.closed = reason) });

        Object.assign(game, { joining, close });
        joining.onRefused = (reason) => (game.closed = reason);
        joining.onWelcome = (welcome) => {
            game.welcome = welcome;

            if (welcome.snapshot === undefined) {
                joining.attach(new Host(buildWorld({ seed: welcome.seed, race: welcome.race }), { populate: false }), welcome);
            }

            // (As the page says, once it has its world: nothing's sent it till then)
            joining.ready();
        };
        await until(() => game.welcome || game.closed, "the welcome", 60000);
        assert.equal(game.closed, null);

        return game;
    };

    before(async () => {
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-played-"));

        server = await WorldServer.open(folder, { cost: CHEAP, awake: () => ({ stop() {} }) });
        made.push(folder);
        servers.push(server);
        await server.settings.change({ setAsideMinutes: 0 });
        await server.listen(0, "127.0.0.1");
        world = await server.createWorld({ name: "Everwick", race: "human", seed: 3 });

        const known = new KnownServers(memory());

        client = new ServerClient(known.remember(addressOf(`127.0.0.1:${server.port}`)), { servers: known, secure: false });
    });

    it("is replicated as it ships, for a world kept as lockstep too, with replication off as it ships; lockstep the backup, for every world; and each its own setting if that's asked", async () => {
        assert.deepEqual(SETTINGS.worldsPlayed.of, ["replicated", "each", "lockstep"]);
        assert.equal(SETTINGS.worldsPlayed.default, "replicated", "the owner's ruling, 29 December 2026");
        assert.deepEqual(Object.keys(SETTINGS.worldsPlayed.words), SETTINGS.worldsPlayed.of);

        const meta = server.metaOf(world.world);
        const [views, lockstep, later] = ["replicated", "lockstep", "views.9"].map((netcode) => ({ settings: { netcode } }));
        const says = () => [lockstep, views].map((one) => [server.playedAs(one), server.viewsFor(one)]);

        assert.equal(netcodeOf(meta), "lockstep", "what it's kept as, as every world made before is");
        assert.equal(server.settings.get("replication"), "off");
        assert.deepEqual(says(), [["replicated", "on"], ["replicated", "on"]]);
        // (A way only a newer server knows: never taken for one of these)
        assert.deepEqual([server.playedAs(later), server.viewsFor(later)], ["views.9", "off"]);

        await server.settings.change({ worldsPlayed: "each" });
        assert.deepEqual(says(), [["lockstep", "off"], ["replicated", "off"]]);
        await server.settings.change({ replication: "on" });
        assert.deepEqual(says(), [["lockstep", "on"], ["replicated", "on"]]);

        await server.settings.change({ worldsPlayed: "lockstep" });
        assert.deepEqual(says(), [["lockstep", "off"], ["lockstep", "off"]]);
        await server.settings.change({ replication: "dark" });
        assert.deepEqual(says(), [["lockstep", "dark"], ["lockstep", "dark"]], "views still made and counted beside it");

        await server.settings.change({ worldsPlayed: "replicated", replication: "off" });
        assert.equal(netcodeOf(server.metaOf(world.world)), "lockstep", "and nothing about any world changed");
    });

    it("plays a world by views: in, seen where the world has them, out and the world set aside, and back to the same hero in the same place; switched to lockstep and back with them in it, sent out to come back as after a restart, everything of theirs kept", async () => {
        const mute = await raw(server.port, { method: "POST", route: "/api/v1/enter", host: `127.0.0.1:${server.port}`, body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: ["lockstep"] } });

        assert.deepEqual([mute.status, mute.json.error, mute.json.netcode], [409, "netcode", "replicated"], "a game that can't is told so");

        let game = await play("new");
        const { player } = game.entered;

        assert.deepEqual([game.entered.card.netcode, game.entered.card.most], ["replicated", 8]);
        assert.ok(game.joining instanceof Viewing);
        assert.equal(game.welcome.snapshot, undefined, "no copy of the world");

        const standing = (one) => {
            while (one.joining.step()) {
                // (Played)
            }

            const me = one.joining.host?.battle.actors.find(({ id }) => id === one.joining.me);

            return me && one.joining.frames >= 5 ? [me.x, me.y] : null;
        };

        await until(() => standing(game), "their hero, from its frames", 60000);
        game.close();
        await until(() => life() === "stored", "set aside", 60000);

        const kept = (await server.worlds.get(world.world).heroes.get(player, 1)).place;
        const near = ([x, y], place) => Math.abs(x - place.x) < 1 && Math.abs(y - place.y) < 1;

        // Back, by views still
        game = await play(1);
        assert.deepEqual([game.entered.player, game.entered.heroes.map(({ slot, name }) => [slot, name])], [player, [[1, "Ada"]]]);
        await until(() => standing(game), "their hero again", 60000);
        assert.ok(near(standing(game), kept), "where they left it");

        // Lockstep, the backup, with them in it: out, told what a restart tells them (their game comes
        // back by itself), the world saved and set aside; back in, and it's the whole world they're sent
        await server.manage.changeSettings({ worldsPlayed: "lockstep" }, { by: "a test" });
        await until(() => game.closed, "sent out");
        assert.equal(game.closed, "server-restarting");
        assert.equal(life(), "stored");

        game = await play(1);
        assert.equal(game.entered.card.netcode, "lockstep");
        assert.ok(!(game.joining instanceof Viewing));

        const actor = game.welcome.snapshot.battle.actors.find(({ id }) => id === game.welcome.id);

        assert.ok(near([actor.x, actor.y], kept), "the same hero in the same place");

        // And replicated again, from it
        await server.manage.changeSettings({ worldsPlayed: "replicated" }, { by: "a test" });
        await until(() => game.closed, "sent out again");
        assert.equal(game.closed, "server-restarting");
        game = await play(1);
        assert.ok(game.joining instanceof Viewing);
        await until(() => standing(game), "their hero once more", 60000);
        assert.ok(near(standing(game), kept));

        // (Set to what it is already: nobody's sent out)
        await server.manage.changeSettings({ worldsPlayed: "replicated" }, { by: "a test" });
        assert.equal(game.closed, null);
        assert.equal(netcodeOf(server.metaOf(world.world)), "lockstep");
        game.close();
    });
});

describe("the switches' expiry (test/helpers.js unexpired)", () => {
    it("fails once a switch's date has passed, and not before", () => {
        assert.doesNotThrow(() => unexpired("a switch", "2027-05-01", new Date("2027-04-30T23:59:59Z")));
        assert.throws(() => unexpired("a switch", "2027-05-01", new Date("2027-05-01T00:00:00Z")), /The switch "a switch" expired on 2027-05-01: take it out/);
        assert.throws(() => unexpired("a switch", "next spring"), /an expiry as 2027-05-01/);
    });

    it("has a date for every switch there is, none of them passed", () => {
        // (A setting that's one of a few is a switch, and so is a world's experimental mark: one
        // added without a date here fails)
        const switches = [...Object.entries(WORLD_SETTINGS).map(([key, setting]) => [`world ${key}`, setting]), ...Object.entries(SETTINGS).map(([key, setting]) => [`server ${key}`, setting])].filter(([name, { kind }]) => kind === "choice" || name === "world experimental" || name === "world public" || name === "world trading" || name === "server publicWorlds" || name === "server floodKicks" || name === "server clientBeacons").map(([name]) => name);

        assert.deepEqual(switches.sort(), Object.keys(SWITCHES).sort());

        for (const [name, date] of Object.entries(SWITCHES)) {
            unexpired(name, date);
        }
    });
});
