// The world server on the Wi-Fi, end to end (generated/world_server_plan.md §15, S2): Node clients
// over real sockets make a world, come into it with a key, leave it (its clock stopped: the war's
// time just where it was), come back to the same hero in the same place, and are sent out when
// their key's revoked; a short code works once; a third world waits while two run; and the port
// refuses what it should (other hosts, other origins, the internet, query strings, too much), and
// stands up to garbage on its socket
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import zlib from "node:zlib";
import { isGuid } from "../client/js/core/guid.js";
import { NET_VERSION, SHOUT, SPEAKS } from "../client/js/core/netplay.js";
import { VIEW_MODE } from "../client/js/core/viewfeed.js";
import { decodeFrame } from "../client/js/core/view.js";
import { SHADOW_KIND } from "../client/js/core/viewfeed.js";
import { newPlayerSecret, playerIdOf, proofOf, publicKeyOf } from "../client/js/core/player.js";
import { decode, encode } from "../client/js/core/wire.js";
import { verifyIdentity } from "../server/access/identity.js";
import { heroName } from "../server/access/moderation.js";
import { WordFilter } from "../server/access/wordfilter.js";
import { cleanName } from "../client/js/app/hero-basics.js";
import { MADE_PER_HOUR } from "../server/api.js";
import { newToken } from "../server/access/tokens.js";
import { guard, hostsOf, originsOf, Refusal } from "../server/guards.js";
import { parseText } from "../server/metrics.js";
import { BINARY, PLAY_BINARY, PLAY_LIMITS, PLAY_PROTOCOL } from "../server/play.js";
import { RECONNECTING, Socket } from "../server/relay.js";
import { DATABASE_FILE, databaseAt, sqliteAvailable } from "../server/storage/sqlite.js";
import { REMEMBERED } from "../server/storage/visitors.js";
import { JOURNAL } from "../server/storage/worlds.js";
import { WorldServer } from "../server/world-server.js";

// Short codes hashed cheaply in the tests (the server's own cost takes 128 MiB and a good part of a second)
const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });
const HERO = Object.freeze({ name: "Ada", race: "human", shape: {}, look: {}, weapon: "sword" });

const made = [];
const servers = [];

async function scratch() {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-world-server-"));

    made.push(folder);

    return folder;
}

after(async () => {
    await Promise.all(servers.map((server) => server.close().catch(() => {})));
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Something said again and again till it's heard (in an `until`), no oftener than the world lets
// a player shout (SHOUT: `burst` lines in `burstMs`). Said every time the wait looked, 25 ms
// apart, three were out before the first came back on a busy machine, and the next line the
// test said, the one it was about, was refused as too many too fast and waited on for a minute
function paced(say, every = SHOUT.burstMs / SHOUT.burst + 200) {
    let last = -Infinity;

    return () => {
        if (Date.now() - last >= every) {
            last = Date.now();
            say();
        }
    };
}

async function until(test, what, ms = 30000) {
    const end = Date.now() + ms;

    while (!(await test())) {
        assert.ok(Date.now() < end, `waited for ${what}`);
        await wait(25);
    }
}

// A world server listening on loopback, its worlds set aside as soon as they're empty (unless `settings` say otherwise)
async function serve(settings = {}, work = null) {
    const server = await WorldServer.open(work ?? (await scratch()), { cost: CHEAP, awake: () => ({ stop() {} }) });

    await server.settings.change({ setAsideMinutes: 0, ...settings });
    await server.listen(0, "127.0.0.1");
    servers.push(server);

    const base = `http://127.0.0.1:${server.port}/api/v1`;

    // An API call: { status, json }
    server.call = async (method, route, { body, auth } = {}) => {
        const response = await fetch(base + route, { method, headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) }, body: body ? JSON.stringify(body) : undefined });

        return { status: response.status, json: await response.json() };
    };

    return server;
}

// A raw HTTP request (headers as given, Host and Origin among them): { status, json }
function raw(server, { method = "GET", route = "/api/v1/status", headers = {}, body = null }) {
    return new Promise((resolve, reject) => {
        const request = http.request({ host: "127.0.0.1", port: server.port, path: route, method, headers: { Host: `127.0.0.1:${server.port}`, ...headers } }, (response) => {
            const parts = [];

            response.on("data", (part) => parts.push(part));
            response.on("end", () => {
                const text = Buffer.concat(parts).toString("utf8");

                resolve({ status: response.statusCode, headers: response.headers, json: text.startsWith("{") ? JSON.parse(text) : text });
            });
        });

        request.on("error", reject);
        request.end(body);
    });
}

/**
 * A player's game in Node on the play socket: { lines, messages (the world's, decoded), send(line),
 * say(message) (to the world), welcome(), close(code) }.
 */
async function connect(server, protocols = [PLAY_BINARY, PLAY_PROTOCOL]) {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}/play`, protocols);
    const game = { lines: [], messages: [], frames: [], told: [], done: -1, viewed: false, socket, closed: null };

    socket.binaryType = "arraybuffer";
    socket.onmessage = ({ data }) => {
        // (Bytes, where they're spoken: kept apart)
        if (typeof data !== "string") {
            game.frames.push(Buffer.from(data));

            // (A world played by views: what its frame says of what it's had of this game and of
            // what happened read, and the world told it's been seen, as a game does)
            const frame = game.viewed ? decodeFrame(new Uint8Array(data)) : null;

            if (frame) {
                game.done = frame.sections.done ?? game.done;
                game.told.push(frame.sections.events ?? "");
                game.say({ kind: "seen", step: frame.step });
            }

            return;
        }

        game.lines.push(data);

        if (data.startsWith("data\n")) {
            game.messages.push(decode(data.slice(5)));
        }
    };
    socket.onclose = ({ code }) => (game.closed = code);
    await new Promise((resolve, reject) => {
        socket.onopen = resolve;
        socket.onerror = reject;
    });
    game.send = (line) => socket.send(line);
    game.say = (message) => socket.send(`data\n${encode(message)}`);
    game.line = (start) => game.lines.find((line) => line.startsWith(start)) ?? null;
    // (Whether its world's had what it said by this number, and whether it's been told of something, whichever way it's played)
    game.had = (seq) => (game.message("self")?.seq ?? game.done) >= seq;
    game.heard = (text) => game.told.some((events) => events.includes(text)) || game.messages.some((message) => JSON.stringify(message).includes(text));
    game.message = (kind) => game.messages.findLast((message) => message.kind === kind) ?? null;
    game.close = (code = 1000) => socket.close(code);

    return game;
}

// How long a game may wait to be let into a world and welcomed (ms, by the clock). A world that
// isn't running is made and restored first, in a thread of its own: about 7 seconds of the
// processor's time over that thread and this (4 with its plan kept: test/plan-cache.js). By the
// clock that takes as many times longer as the machine is busy, with the other test files beside
// this one: at a load of 20 on 4 cores, 15 seconds wasn't enough, and half a minute might not be.
// A minute is eight times what it takes, and still far short of a world that never comes
const ENTERING = 60000;

// Into a world by its session, hello'd with a hero (a slot, or "new"), and ready: the game, once welcomed
async function play(server, world, session, { hero = "new", character = { hero: HERO }, protocols = [PLAY_BINARY, PLAY_PROTOCOL] } = {}) {
    const game = await connect(server, protocols);

    game.send(`enter ${world} ${session}`);
    await until(() => game.line("entered") || game.line("closed"), "entered", ENTERING);

    if (game.line("closed")) {
        return game;
    }

    // (A world played by views, as they are unless the server's worldsPlayed says otherwise: asked for so)
    game.viewed = server.playedAs(server.metaOf(world)) === "replicated";
    game.say({ kind: "hello", version: NET_VERSION, ...(game.viewed ? { mode: VIEW_MODE } : {}), speaks: SPEAKS, character, hero });
    await until(() => game.message("welcome") || game.message("refused"), "welcome", ENTERING);
    game.say({ kind: "ready" });

    return game;
}

describe("the world server on the Wi-Fi (server/world-server.js, api.js, play.js)", () => {
    let server;
    let world;

    before(async () => {
        // (Lockstep, the backup: what's read here is what it sends, the whole world. The same door
        // into worlds played by views, as they are: test/netcode.test.js)
        server = await serve({ worldsPlayed: "lockstep" });

        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Thornwick", race: "human", seed: 3 } });

        assert.equal(made.status, 200);
        world = made.json;
    });

    it("proves itself before anything secret's sent: its id, its public key, the nonce signed", async () => {
        const status = await server.call("GET", "/status");
        const game = await connect(server);
        const nonce = newToken();

        game.send(`hi ${nonce}`);
        await until(() => game.line("hi "), "the server's hi");

        const [, id, publicKey, signature] = game.line("hi ").split(" ");

        assert.equal(id, status.json.server.id);
        assert.ok(verifyIdentity({ id, publicKey, nonce, signature }));
        assert.equal(status.json.server.net, NET_VERSION);
        assert.deepEqual(status.json.worlds, [], "a new world's unlisted");
        game.close();
    });

    it("lets a player in by a key, freezes the world when they leave, brings them back to the same hero in the same place, and sends them out when their key's revoked", async () => {
        const entered = await server.call("POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS } });

        assert.equal(entered.status, 200);
        assert.equal(entered.json.role, "player");
        assert.match(entered.json.ticket, /^[A-Za-z0-9_-]{22}$/);
        assert.deepEqual(entered.json.heroes, []);

        // In: the clock runs
        const started = Date.now();
        let game = await play(server, world.world, entered.json.session);

        assert.equal(game.message("welcome").id, `${entered.json.player}.1`);
        assert.ok(Date.now() - started < ENTERING, "entered, the world made and restored, within a while");
        await until(() => server.registry.lifeOf(world.world).state?.running, "the clock to run");
        // (In till a second of the world's own time has run, as its thread tells it each second:
        // not 2 seconds by the clock, in which a world on a busy machine ran 850 ms of its own)
        await until(() => server.registry.lifeOf(world.world).state?.worldTime >= 1000, "a second of the world's time to run");

        // (How it's keeping up, as its thread says for the Health page: its steps; the whole of
        // each look at it, its steps among it, so never quicker than they; and how much of its
        // clock's time it's played, all of it unless it fell behind and let time go)
        const { steps, ticks, pace, dropped } = server.registry.lifeOf(world.world).state;

        assert.ok(steps.count >= 20 && ticks.count >= 10, `${steps.count} steps in ${ticks.count} looks`);
        assert.ok(ticks.worst >= steps.worst, "a look with a step in it took the step's time and more");
        assert.ok(pace > 0 && pace <= 1 && dropped >= 0, `pace ${pace}, ${dropped} ms let go`);

        // (And as numbers, added up by the supervisor from what its thread counts of itself and
        // tells each second: every step in a histogram, labelled by its world; its heap and who's
        // in it as they are now)
        const counted = (name, labels = {}) => {
            const families = parseText(server.metrics.registry.text());
            const family = families[name.replace(/_(bucket|sum|count)$/, "")] ?? families[name];

            return family?.samples.find((sample) => sample.name === name && sample.labels.world === world.world && Object.entries(labels).every(([label, value]) => sample.labels[label] === value))?.value;
        };

        await until(() => counted("pellagos_world_step_seconds_count") >= 20, "its steps to be counted");
        assert.ok(counted("pellagos_world_tick_seconds_count") >= 10 && counted("pellagos_world_tick_part_seconds_count", { kind: "ahead" }) >= 10);
        assert.ok(counted("pellagos_world_step_seconds_bucket", { le: "+Inf" }) === counted("pellagos_world_step_seconds_count"));
        assert.ok(counted("pellagos_world_messages_total") >= 1, "what its player's game said to it");
        assert.equal(counted("pellagos_world_players"), 1);
        assert.ok(counted("pellagos_heap_bytes", { thread: "world" }) > 1e6);
        assert.ok(counted("pellagos_world_cpu_seconds_total", { kind: "user" }) > 0);
        // (Its steps' own parts, timed by the probes its thread installs: the battle's pass begun
        // once a step, what's sent after each step timed too, and the steps themselves counted)
        await until(() => counted("pellagos_world_work_total", { kind: "steps" }) >= 20, "its steps' passes to be counted");
        assert.equal(counted("pellagos_world_pass_calls_total", { kind: "battle" }), counted("pellagos_world_work_total", { kind: "steps" }));
        assert.ok(counted("pellagos_world_pass_calls_total", { kind: "flush.ops" }) >= 20 && counted("pellagos_world_pass_seconds_total", { kind: "battle" }) > 0);
        // (And the supervisor's own of it: who was let in, and what the world's sent their game
        // and heard from it, as said and as it went on the wire, compressed)
        assert.equal(counted("pellagos_joins_total"), 1);
        assert.ok(counted("pellagos_play_sent_messages_total") >= 2 && counted("pellagos_play_received_bytes_total") > 0);
        assert.ok(counted("pellagos_play_sent_bytes_total") > 10000, "the world, as a player comes in");
        assert.ok(counted("pellagos_play_sent_wire_bytes_total") > 0 && counted("pellagos_play_sent_wire_bytes_total") <= counted("pellagos_play_sent_bytes_total"));
        assert.equal(parseText(server.metrics.registry.text()).pellagos_play_sockets.samples[0].value, 1);
        assert.equal(parseText(server.metrics.registry.text()).pellagos_worlds.samples.find((sample) => sample.labels.kind === "running").value, 1);

        // Out: the clock stops, and the world's set aside (setAsideMinutes 0)
        game.close();
        await until(() => server.registry.lifeOf(world.world).life === "stored", "set aside");

        const kept = await server.worlds.get(world.world).heroes.get(entered.json.player, 1);
        const stopped = server.worlds.get(world.world).meta.worldTime;

        assert.ok(stopped >= 1000, `it ran while they were in (${stopped} ms of the world's time)`);
        // (Set aside: its saves counted, what it counted kept, what was so of it while it ran let go of)
        assert.ok(counted("pellagos_world_save_seconds_count") >= 1);
        assert.ok(counted("pellagos_world_step_seconds_count") >= 20);
        assert.equal(counted("pellagos_world_players"), undefined);
        assert.equal(counted("pellagos_heap_bytes", { thread: "world" }), undefined);
        await wait(1000);
        assert.equal(server.worlds.get(world.world).meta.worldTime, stopped, "nothing moved while nobody was in it");

        // Back, by key and ticket: the same player, their hero to choose, the same hero where they left it
        const again = await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: world.world, key: world.playerKey, ticket: entered.json.ticket } });

        assert.equal(again.json.player, entered.json.player);
        assert.equal(again.json.ticket, null);
        assert.deepEqual(again.json.heroes, [{ slot: 1, name: "Ada", race: "human", origin: null }], "made here, no copy");

        game = await play(server, world.world, again.json.session, { hero: 1 });

        const actor = game.message("welcome").snapshot.battle.actors.find((one) => one.id === `${entered.json.player}.1`);

        assert.deepEqual([actor.x, actor.y], [kept.place.x, kept.place.y]);
        assert.equal(game.message("welcome").snapshot.battle.time, stopped, "the world's time just where it stopped");

        // Their key revoked by the owner: sent out, saying why; and not let back in by it
        const owner = await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: world.world, key: world.ownerKey } });
        const revoked = await server.call("DELETE", `/worlds/${world.world}/keys/${world.playerKey.slice(0, 4)}`, { auth: `Bearer ${owner.json.session}` });

        assert.equal(revoked.status, 200);
        await until(() => game.line("closed"), "sent out");
        assert.equal(game.line("closed"), "closed key-revoked");
        assert.equal((await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: world.world, key: world.playerKey, ticket: entered.json.ticket } })).json.error, "key");

        // (The journal's line is written as the key's revoked, not waited for: read till it's there)
        const file = path.join(server.worlds.get(world.world).folder, "journal.log");
        const readJournal = () => readFile(file, "utf8");

        await until(async () => /The key "Players' key" was revoked/.test(await readJournal()), "the key's revoking in the journal");

        const journal = await readJournal();

        assert.match(journal, /The key "Players' key" was revoked/);
        assert.ok(!journal.includes(world.playerKey) && !journal.includes(world.playerKey.replace(/-/g, "")), "no key in the journal");
    });

    it("lets a player come in again on another device, or after their link's gone dead, taking their hero over where it stands: the other link told and sent out; a dropped link's place kept five minutes", async () => {
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Dunmere", race: "human", seed: 4 } })).json;
        const entered = await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const first = await play(server, made.world, entered.json.session);
        const id = first.message("welcome").id;
        // (Back in by their ticket: a session of their own, the hero they have here)
        const back = async () => {
            const again = await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: made.world, key: made.playerKey, ticket: entered.json.ticket } });

            // (Their hero in the world now, not yet kept, theirs to choose)
            assert.equal(again.json.player, entered.json.player);
            assert.deepEqual(again.json.heroes, [{ slot: 1, name: "Ada", race: "human", origin: null }]);

            return play(server, made.world, again.json.session, { hero: 1 });
        };

        await until(() => server.registry.lifeOf(made.world).state?.running, "the clock to run");

        // On another device while the first's still in: theirs, taken over; the first told and sent out
        const second = await back();

        assert.equal(second.message("welcome").id, id);
        assert.equal(second.message("welcome").took, true);
        assert.ok(second.message("welcome").snapshot.players.some((player) => player.id === id));
        await until(() => first.line("closed"), "the first sent out");
        assert.equal(first.message("kicked").reason, "elsewhere");
        assert.equal(first.line("closed"), "closed elsewhere");

        // Its link gone dead without a word (its place kept), and in again: taken over, not refused
        second.close(RECONNECTING);
        await wait(500);

        const third = await back();

        assert.equal(third.message("welcome").id, id);
        assert.equal(third.message("welcome").took, true);
        assert.equal(third.message("refused"), null);
        assert.equal(PLAY_LIMITS.grace, 5 * 60 * 1000, "a dropped link's place kept five minutes, then let go of");
        third.close();
    });

    it("copies a character into a world that takes copies once, by anyone, as the world's own; never takes a copy home; takes one made in a world of its own home, out of it for good, only while they're not in it", async () => {
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Copperby", race: "human", seed: 3, characters: "copies" } })).json;
        const ada = { hero: { ...HERO, guid: "3f2b1c9e-7a4d-4e0f-9b21-5c6d7e8f9a0b" } };
        const first = await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } });

        assert.deepEqual([first.json.card.characters, first.json.card.heroes, first.json.card.firstHero], ["copies", "kept", "bring"]);

        // Copied in: the world's own, an id of its own, theirs its origin
        let game = await play(server, made.world, first.json.session, { hero: "copy", character: ada });

        assert.ok(game.message("welcome"), JSON.stringify(game.message("refused")));
        game.close();
        await until(() => server.registry.lifeOf(made.world).life === "stored", "set aside");

        const copy = await server.worlds.get(made.world).heroes.get(first.json.player, 1);

        assert.equal(copy.hero.origin, ada.hero.guid);
        assert.ok(isGuid(copy.hero.guid) && copy.hero.guid !== ada.hero.guid);

        // Once: not again, by them, nor by anyone else (another device, another player)
        const second = await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } });

        assert.notEqual(second.json.player, first.json.player);
        game = await play(server, made.world, second.json.session, { hero: "copy", character: ada });
        assert.equal(game.message("refused")?.reason, "copied");
        game.close();

        // Never taken home: a copy stays in the world it was copied into
        const again = await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, ticket: first.json.ticket, net: NET_VERSION, speaks: SPEAKS } });

        assert.deepEqual(again.json.heroes.map(({ slot, origin }) => [slot, origin]), [[1, ada.hero.guid]]);
        assert.equal((await server.call("POST", `/worlds/${made.world}/heroes/1/home`, { auth: `Bearer ${again.json.session}` })).json.error, "copy-stays");

        // A world of its own: one made there taken home, out of it for good; not while they're in it
        const own = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Ownby", race: "human", seed: 3, characters: "own" } })).json;
        const entered = await server.call("POST", "/enter", { body: { world: own.world, key: own.playerKey, net: NET_VERSION, speaks: SPEAKS } });

        assert.equal(entered.json.card.characters, "own");
        game = await play(server, own.world, entered.json.session, { hero: "copy", character: ada });
        assert.equal(game.message("refused")?.reason, "character", "no copies in a world of its own");
        game.close();
        game = await play(server, own.world, entered.json.session, { character: ada });
        assert.ok(game.message("welcome"));
        await until(() => server.registry.lifeOf(own.world).state?.players.some((one) => one.player === entered.json.player), "in");
        assert.equal((await server.call("POST", `/worlds/${own.world}/heroes/1/home`, { auth: `Bearer ${entered.json.session}` })).json.error, "playing", "not while they're in it");
        game.close();
        await until(() => server.registry.lifeOf(own.world).life === "stored", "set aside");

        const made1 = await server.worlds.get(own.world).heroes.get(entered.json.player, 1);

        assert.equal(made1.hero.origin, undefined, "made new here, no copy");

        const home = await server.call("POST", `/worlds/${own.world}/heroes/1/home`, { auth: `Bearer ${entered.json.session}` });

        assert.equal(home.status, 200, JSON.stringify(home.json));
        assert.equal(home.json.count, 1);
        assert.equal(decode(home.json.text).characters[0].save.hero.guid, made1.hero.guid, "the same character, their own id with them");
        assert.equal(await server.worlds.get(own.world).heroes.get(entered.json.player, 1), null, "gone from the world for good");
        assert.match(await readFile(path.join(server.worlds.get(own.world).folder, "journal.log"), "utf8"), /Ada \([^)]+\) taken home, out of the world for good\./);
    });

    it("remembers a visitor to a world whose players bring their own, for their player, by their character's own id: what the world knows of them, never what they carry, which comes from their device each time; another player bringing the same id gets none of it", async () => {
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Wayfare", race: "human", seed: 3, characters: "visiting" } })).json;
        const guid = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
        const ada = (gold) => ({ hero: { ...HERO, guid }, progress: { gold }, talks: { memory: {}, knowledge: ["what their own world taught them"] }, standing: { points: 40 } });
        const first = await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const player = first.json.player;
        const theirs = (game) => game.message("welcome").snapshot.players.find((one) => one.id === player);
        const visitors = server.worlds.get(made.world).visitors;

        // The first time: what they carry theirs; what their own world knew of them not this one's
        let game = await play(server, made.world, first.json.session, { character: ada(50) });

        assert.equal(theirs(game).progress.gold, 50);
        assert.deepEqual(theirs(game).talks.knowledge, []);
        assert.equal(theirs(game).standing.points ?? 0, 0);
        game.close();
        await until(() => server.registry.lifeOf(made.world).life === "stored", "set aside");

        // Gone: what the world knows of them remembered, for them, by their id; not what they carry
        const remembered = await visitors.get(player, guid);

        assert.ok(remembered.place && Number.isFinite(remembered.place.x), "where they stood");
        assert.ok(Object.keys(remembered).every((kind) => REMEMBERED.includes(kind)), Object.keys(remembered).join(", "));
        assert.equal("progress" in remembered, false);
        assert.deepEqual((await visitors.list(player)).map(({ guid: id, name }) => [id, name]), [[guid, "Ada"]]);

        // (What its folk learnt of them meanwhile, as it would be had they talked)
        await visitors.keep(player, { hero: { ...HERO, guid }, ...remembered, talks: { memory: { barkeep: { talks: 2, flags: [] } }, knowledge: ["the ford"] } });

        // Back: what the world remembers of them, where they left; what they carry as their device has it now
        const again = await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: made.world, key: made.playerKey, ticket: first.json.ticket } });

        game = await play(server, made.world, again.json.session, { character: ada(80) });

        const actor = game.message("welcome").snapshot.battle.actors.find((one) => one.id === player);

        assert.equal(theirs(game).progress.gold, 80, "what they carry, from their device");
        assert.deepEqual(theirs(game).talks.knowledge, ["the ford"]);
        assert.deepEqual([actor.x, actor.y], [remembered.place.x, remembered.place.y]);
        game.close();
        await until(() => server.registry.lifeOf(made.world).life === "stored", "set aside");

        // Another player bringing a character with the same id: none of it
        const other = await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } });

        game = await play(server, made.world, other.json.session, { character: ada(5) });
        assert.deepEqual(game.message("welcome").snapshot.players.find((one) => one.id === other.json.player).talks.knowledge, []);
        game.close();
        await until(() => server.registry.lifeOf(made.world).life === "stored", "set aside");
        assert.deepEqual((await visitors.get(player, guid)).talks.knowledge, ["the ford"], "and theirs untouched");
    });

    it("knows a player by their own identity in every world: proved each time, each proof good once and for this server alone; a ticket from before linked to it; their name kept; banned, by it too", async () => {
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Kinsmoor", race: "human", seed: 3 } })).json;
        const other = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Farrow", race: "human", seed: 4 } })).json;
        const secret = newPlayerSecret();
        const id = playerIdOf(publicKeyOf(secret));
        const shown = (name = "Wren") => proofOf(secret, { server: server.identity.id, name });
        const enter = (world, body) => server.call("POST", "/enter", { body: { world, net: NET_VERSION, speaks: SPEAKS, ...body } });

        // A ticket from before identities: linked to theirs the first time they show it with it
        const before = await enter(made.world, { key: made.playerKey });

        assert.equal(before.json.identity, null);

        const linked = await enter(made.world, { key: made.playerKey, ticket: before.json.ticket, player: shown() });

        assert.deepEqual([linked.json.player, linked.json.identity, linked.json.ticket], [before.json.player, id, null]);

        // Their identity alone (their code on another device): the same player, no ticket, their new name kept
        const again = await enter(made.world, { key: made.playerKey, player: shown("Wren the Bold") });

        assert.deepEqual([again.json.player, again.json.ticket], [before.json.player, null]);

        const owner = await enter(made.world, { key: made.ownerKey });
        const players = (await server.call("GET", `/worlds/${made.world}/players`, { auth: `Bearer ${owner.json.session}` })).json.players;
        const listed = players.find((one) => one.id === before.json.player);

        assert.deepEqual([listed.identity, listed.playerName], [id, "Wren the Bold"]);

        // In another world: a player of that world's, known by the same identity
        const there = await enter(other.world, { key: other.playerKey, player: shown() });

        assert.notEqual(there.json.player, before.json.player);
        assert.equal(there.json.identity, id);

        // The server's own record of them (6B-1), one across both worlds: their key and the name
        // they last gave, first and last seen, a day played; no address, no email, no birth date.
        // One who came in by a key alone, with no identity, has none
        const record = server.access.players.get(id);

        assert.deepEqual(Object.keys(record), ["id", "key", "name", "firstSeen", "lastSeen", "days", "minutes", "ageBand", "standing", "flags", "nanny", "agecheck", "attempts", "blocks"]);
        assert.deepEqual({ ...record, firstSeen: null, lastSeen: null }, { id, key: publicKeyOf(secret), name: "Wren", firstSeen: null, lastSeen: null, days: 1, minutes: 0, ageBand: null, standing: {}, flags: {}, nanny: null, agecheck: null, attempts: null, blocks: [] });
        assert.ok(Date.parse(record.firstSeen) <= Date.parse(record.lastSeen));
        assert.equal(server.access.players.size, 1);
        assert.deepEqual(Object.keys(JSON.parse(await readFile(path.join(server.root, "players.json"), "utf8")).players), [id]);

        // A proof shown twice isn't taken the second time (in by the key alone, someone new); nor
        // one made for another server
        const proof = shown();

        assert.equal((await enter(made.world, { key: made.playerKey, player: proof })).json.player, before.json.player);

        const replayed = await enter(made.world, { key: made.playerKey, player: proof });

        assert.equal(replayed.json.identity, null);
        assert.notEqual(replayed.json.player, before.json.player);
        assert.equal((await enter(made.world, { key: made.playerKey, player: proofOf(secret, { server: "ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ", name: "Wren" }) })).json.identity, null);

        // Banned: by their identity too, from anywhere, with no ticket
        assert.equal((await server.call("POST", `/worlds/${made.world}/players/${before.json.player}/ban`, { auth: `Bearer ${owner.json.session}` })).status, 200);
        assert.equal(server.access.policy.identify({ world: made.world, key: made.playerKey, identity: { id, name: "Wren" }, address: "203.0.113.9", from: "internet" }).principal.why, "banned");
        assert.equal(server.access.policy.identify({ world: made.world, key: made.playerKey, identity: { id: playerIdOf(publicKeyOf(newPlayerSecret())), name: "Bram" }, address: "203.0.113.9", from: "internet" }).principal.kind, "player", "another identity isn't");
        assert.equal((await server.call("POST", `/worlds/${made.world}/players/${before.json.player}/unban`, { auth: `Bearer ${owner.json.session}` })).status, 200);
    });

    it("takes a world offline for upkeep: everyone sent out, nobody let in, its owners neither, its character rule changed only then (or set aside); and back online", async () => {
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Offton", race: "human", seed: 3 } })).json;
        const admin = { auth: `Key ${server.adminKey}` };
        const entered = await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const game = await play(server, made.world, entered.json.session);

        assert.ok(game.message("welcome"));
        await until(() => server.registry.lifeOf(made.world).state?.running, "running");

        // (Not while anyone's in it)
        const running = await server.call("PATCH", `/worlds/${made.world}`, { ...admin, body: { characters: "visiting" } });

        assert.equal(running.status, 409);
        assert.match(running.json.message, /Take the world offline first/);

        const offline = await server.call("POST", `/worlds/${made.world}/offline`, admin);

        assert.equal(offline.status, 200, JSON.stringify(offline.json));
        assert.equal(offline.json.offline, true);
        await until(() => game.line("closed"), "sent out");
        assert.equal(game.line("closed"), "closed offline");

        for (const key of [made.playerKey, made.ownerKey]) {
            const refused = await server.call("POST", "/enter", { body: { world: made.world, key, net: NET_VERSION, speaks: SPEAKS } });

            assert.equal(refused.json.error, "offline");
        }

        assert.equal((await server.call("GET", `/worlds/${made.world}`, admin)).json.words, "Offline: nobody may come in till it's brought back online.");

        const listed = await server.call("PATCH", `/worlds/${made.world}`, { ...admin, body: { settings: { listed: true } } });

        assert.equal(listed.json.characters, "own");
        assert.equal((await server.call("GET", "/status")).json.worlds.find(({ id }) => id === made.world).offline, true, "said so to anyone who asks");

        // Offline: its character rule changed; a rule there isn't, refused
        assert.equal((await server.call("PATCH", `/worlds/${made.world}`, { ...admin, body: { characters: "sometimes" } })).status, 400);

        const changed = await server.call("PATCH", `/worlds/${made.world}`, { ...admin, body: { characters: "visiting" } });

        assert.deepEqual([changed.json.characters, changed.json.heroes, changed.json.firstHero], ["visiting", "brought", "new"]);

        // Back online: let in again
        assert.equal((await server.call("POST", `/worlds/${made.world}/online`, admin)).json.offline, false);

        const back = await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } });

        assert.equal(back.status, 200);
        assert.equal(back.json.card.characters, "visiting");
        assert.match(await readFile(path.join(server.worlds.get(made.world).folder, "journal.log"), "utf8"), /Taken offline by [^:]+: nobody may come in till it's brought back online\.[\s\S]*its characters: visiting[\s\S]*Brought back online/);
    });

    it("speaks bytes where a game asks for them (pellagos.play.2): 1,500 of them echoed whole, a world's sent on; pellagos.play.1 as ever, bytes closing it", async () => {
        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Bytewick", race: "human", seed: 5 } });
        const entered = await server.call("POST", "/enter", { body: { world: made.json.world, key: made.json.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const game = await play(server, made.json.world, entered.json.session, { protocols: [PLAY_BINARY, PLAY_PROTOCOL] });

        assert.equal(game.socket.protocol, PLAY_BINARY, "the newer of the two offered");
        assert.ok(game.message("welcome"), "and its lines as ever");

        // (The tests' echo: its first byte says so, the rest whatever)
        const bytes = Buffer.from(Array.from({ length: 1500 }, (_, k) => (k * 31 + 7) & 255));

        bytes[0] = BINARY.echo;
        game.socket.send(bytes);
        await until(() => game.frames.length, "the echo");
        assert.equal(game.frames[0].length, 1500);
        assert.ok(game.frames[0].equals(bytes), "every byte as it went");

        // (A world's own bytes for this player: handed from its thread to the socket, as its lines are)
        const peer = game.line("entered").split(" ")[1];
        const frame = new Uint8Array(1500).map((_, k) => (k * 13) & 255);
        const copy = Buffer.from(frame);

        server.registry.entries.get(made.json.world).thread.thread.emit("message", { type: "binary", peer, buffer: frame.buffer });
        await until(() => game.frames.length > 1, "the world's frame");
        assert.ok(game.frames[1].equals(copy));
        assert.equal(game.closed, null);

        // (Bytes that aren't the echo: nothing reads them yet)
        game.socket.send(Buffer.from([200, 1, 2]));
        await until(() => game.closed, "closed");
        assert.equal(game.closed, 1008);

        // (A game that offers only the first protocol gets it, and none of this)
        const old = await connect(server, PLAY_PROTOCOL);

        assert.equal(old.socket.protocol, PLAY_PROTOCOL);
        old.socket.send(bytes);
        await until(() => old.closed, "closed");
        assert.equal(old.closed, 1003);
    });

    it("tells a world when bytes wait unwritten on a player's socket, once as they begin to and once they've gone, and lets go of a game with a quarter of a megabyte of frames waiting", async () => {
        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Slowwick", race: "human", seed: 5 } });
        const entered = await server.call("POST", "/enter", { body: { world: made.json.world, key: made.json.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const game = await play(server, made.json.world, entered.json.session, { protocols: [PLAY_BINARY, PLAY_PROTOCOL] });
        const peer = game.line("entered").split(" ")[1];
        const world = server.registry.entries.get(made.json.world).thread;
        const told = [];
        const said = world.waiting.bind(world);
        const real = Object.getOwnPropertyDescriptor(Socket.prototype, "waiting");
        let [waits, its] = [null, null];
        const frame = () => world.thread.emit("message", { type: "binary", peer, buffer: new Uint8Array(200).fill(7).buffer });

        // (Its connection held up by hand, a slow link's not to be had on one machine: corked, what's
        // written to it waits, and goes when it's let. Only how much is a great deal is said for it)
        world.waiting = (who, bytes) => (told.push([who, bytes]), said(who, bytes));
        Object.defineProperty(Socket.prototype, "waiting", {
            configurable: true,
            get() {
                its = this;

                return waits ?? real.get.call(this);
            },
        });

        try {
            frame();
            await until(() => game.frames.length === 1, "a frame");
            assert.deepEqual(told, [], "nothing waiting, nothing said");

            // (A moment's hold-up, one frame's bytes waiting as the next is sent: the world told, once)
            const wire = its.socket;

            wire.cork();
            frame();
            assert.deepEqual(told, [], "nothing was waiting as it was sent");
            frame();
            frame();
            assert.equal(told.length, 1);
            assert.ok(told[0][0] === peer && told[0][1] > 0 && told[0][1] < 1000, JSON.stringify(told));

            // (Let go, and all written: the world told so, once, however little it was: a
            // connection's own "drain" is said only past its high-water mark, and never comes)
            assert.ok(wire.writableLength < wire.writableHighWaterMark);
            wire.uncork();
            await until(() => told.length === 2, "the world told they've gone");
            assert.deepEqual(told[1], [peer, 0]);
            await until(() => game.frames.length === 4, "the frames");
            frame();
            await until(() => game.frames.length === 5, "a frame");
            assert.equal(told.length, 2);

            // (Held up again, and back on a new link, the old one never let go: nothing waits on
            // this one, and the world's told so)
            wire.cork();
            frame();
            frame();
            assert.equal(told.length, 3);

            const again = await connect(server, [PLAY_BINARY, PLAY_PROTOCOL]);

            again.send(`reenter ${made.json.world} ${peer} ${game.line("entered").split(" ")[2]}`);
            await until(() => again.line("entered"), "back in");
            assert.deepEqual(told.slice(3), [[peer, 0]]);
            frame();
            await until(() => again.frames.length >= 1, "a frame on the new link");

            // (Waiting again, it's told again; and with more than a game's let wait, it's let go)
            const had = again.frames.length;

            waits = PLAY_LIMITS.frames;
            frame();
            await until(() => again.frames.length === had + 1, "a frame");
            assert.deepEqual(told[4], [peer, PLAY_LIMITS.frames]);
            assert.equal(PLAY_LIMITS.frames, 256 * 1024);
            waits = PLAY_LIMITS.frames + 1;
            frame();
            await until(() => again.closed, "closed");
            assert.equal(again.closed, 1008);
            assert.equal(again.frames.length, had + 1, "and sent no more");
        } finally {
            Object.defineProperty(Socket.prototype, "waiting", real);
        }

        // (Let go, its place is kept a while for it to come back to: the world taken offline,
        // so the next has room)
        assert.equal((await server.call("POST", `/worlds/${made.json.world}/offline`, { auth: `Key ${server.adminKey}` })).status, 200);
    });

    it("makes each player's views dark where the server's replication is, counted with the world's work and never sent; and stops when it's turned off, with no restart", async () => {
        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Darkwick", race: "human", seed: 6 } });
        const entered = await server.call("POST", "/enter", { body: { world: made.json.world, key: made.json.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const frames = () => parseText(server.metrics.registry.text()).pellagos_world_work_total?.samples.find((sample) => sample.labels.world === made.json.world && sample.labels.kind === "views.frames")?.value ?? 0;

        // (Dark before the world's opened: its thread begins so)
        await server.manage.changeSettings({ replication: "dark" });

        const game = await play(server, made.json.world, entered.json.session, { protocols: [PLAY_BINARY, PLAY_PROTOCOL] });

        await until(() => frames() > 0, "its frames to be counted", ENTERING);
        assert.deepEqual(game.frames, [], "none of them sent, though this game speaks bytes");
        assert.ok(parseText(server.metrics.registry.text()).pellagos_world_work_total.samples.some((sample) => sample.labels.world === made.json.world && sample.labels.kind === "views.bytes" && sample.value > 0));

        // (Off: the running world told at once. Whatever it had made is counted, then no more)
        await server.manage.changeSettings({ replication: "off" });

        let last = -1;
        let since = Date.now();

        await until(() => {
            if (frames() !== last) {
                [last, since] = [frames(), Date.now()];
            }

            return Date.now() - since > 2500;
        }, "its frames to stop", ENTERING);

        // (And dark again, as it runs)
        await server.manage.changeSettings({ replication: "dark" });
        await until(() => frames() > last, "its frames to be counted again", ENTERING);
        assert.deepEqual(game.frames, []);
        assert.equal(game.closed, null);
        await server.manage.changeSettings({ replication: "off" });
        game.close();
        await until(() => server.registry.lifeOf(made.json.world).life === "stored", "set aside");
    });

    it("renames a hero a world keeps, by whoever runs the server (6B-7): their player sent out first, the hero back by its new name; done as well with the world set aside; an audit line each", async () => {
        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Namewick", race: "human", seed: 13 } });
        const id = made.json.world;
        const entered = await server.call("POST", "/enter", { body: { world: id, key: made.json.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const { player } = entered.json;
        const stored = server.worlds.get(id);
        const named = () => server.registry.entries.get(id)?.thread?.state?.players.find((one) => one.player === player)?.name;
        let game = await play(server, id, entered.json.session, { character: { hero: { ...HERO, name: "Rudeword" } } });

        assert.equal(stored.meta.heroes, "kept");
        await until(() => named() === "Rudeword", "them in the world by that name", ENTERING);

        // What can't be: a name that isn't one, a hero they haven't
        const refused = async (asked) => server.moderation.act("rename", { world: id, player, slot: 1, name: "Bramble", ...asked }).then(() => null, (error) => error.error);

        assert.deepEqual([await refused({ name: "X" }), await refused({ name: "Br@mble 9" }), await refused({ name: "" }), await refused({ player: "NOBODY0000" })], ["bad-request", "bad-request", "bad-request", "no-player"]);
        assert.equal(heroName("  Bramble   o'the-Hill!!  "), "Bramble o'the-Hill");

        // (As the game's own maker cleans a name: the same for any)
        for (const name of ["  Bramble   o'the-Hill!!  ", "Élodie-Zoë", "x".repeat(40), "a  b", "12 Monkeys", " - ", ""]) {
            assert.equal(heroName(name), cleanName(name).trim(), JSON.stringify(name));
        }

        // In the world: sent out, and the hero kept by its new name
        const before = server.audit.list(1000).length;
        const done = await server.moderation.act("rename", { world: id, player, slot: 1, name: "Bramble", reason: "An offensive name" }, { by: "the admin" });

        assert.deepEqual(done.renamed, { slot: 1, was: done.renamed.was, name: "Bramble" });
        await until(() => game.closed !== null || game.line("closed"), "their game sent out", ENTERING);
        assert.deepEqual((await stored.heroes.list(player)).map(({ slot, name }) => [slot, name]), [[1, "Bramble"]]);
        assert.deepEqual([server.audit.list(1)[0].action, server.audit.list(1)[0].reason, server.audit.list(1)[0].target.world, server.audit.list(1)[0].target.player, server.audit.list(1000).length], ["rename", "An offensive name", id, player, before + 1]);

        // Back in as that hero: by the new name, to everyone
        const again = await server.call("POST", "/enter", { body: { world: id, key: made.json.playerKey, ticket: entered.json.ticket, net: NET_VERSION, speaks: SPEAKS } });

        assert.deepEqual(again.json.heroes.map(({ slot, name }) => [slot, name]), [[1, "Bramble"]]);
        game = await play(server, id, again.json.session, { hero: 1 });
        await until(() => named() === "Bramble", "them back by the new name", ENTERING);
        // (A hero they haven't: nothing renamed, and they're left where they are)
        assert.equal(await refused({ slot: 4, name: "Thistle" }), "no-hero");
        assert.equal(game.closed, null);
        game.close();
        await until(() => server.registry.lifeOf(id).life === "stored", "the world set aside", ENTERING);

        // With the world set aside: its file renamed where it lies
        const quiet = await server.moderation.act("rename", { world: id, player, slot: 1, name: "Thistle" }, { by: "the admin" });

        assert.deepEqual(quiet.renamed, { slot: 1, was: "Bramble", name: "Thistle" });
        assert.deepEqual((await stored.heroes.list(player)).map(({ name }) => name), ["Thistle"]);
        assert.equal(server.audit.list(1)[0].reason, "Bramble renamed Thistle", "(with no reason given, what was done)");
        assert.match(await readFile(path.join(server.root, "journal.log"), "utf8"), /Bramble of .+ in world .+ renamed Thistle by the admin\./);
    });

    it("lets nobody into a public world but by their own identity, and moves what it keeps of a player to a new code of theirs (6B-2): a private world still entered by a key alone", async () => {
        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Doorwick", race: "human", seed: 15 } });
        const id = made.json.world;
        const [wren, next] = [newPlayerSecret(), newPlayerSecret()];
        const [wrenId, nextId] = [playerIdOf(publicKeyOf(wren)), playerIdOf(publicKeyOf(next))];
        const proof = (secret, name = "Wren") => proofOf(secret, { server: server.identity.id, name });
        const enter = (body) => server.call("POST", "/enter", { body: { world: id, key: made.json.playerKey, net: NET_VERSION, speaks: SPEAKS, ...body } });

        // Not public: by a key alone, as ever; and by their identity, known by it from then
        assert.equal((await enter({})).status, 200);

        const first = await enter({ player: proof(wren) });

        assert.deepEqual([first.status, first.json.identity], [200, wrenId]);

        // Public (written as the management will write it): a key alone is refused, saying why
        const stored = server.worlds.get(id);

        await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });

        const refused = await enter({});

        assert.deepEqual([refused.status, refused.json.error], [401, "unproved"]);
        assert.match(refused.json.message, /needs your player identity/);
        assert.equal((await enter({ player: { ...proof(wren), signature: "AAAA" } })).json.error, "unproved", "(a proof that proves nothing)");
        // (And asked when they were born, once, before they first go in: 6B-4, below)
        assert.equal((await enter({ player: proof(wren) })).json.error, "ageAsked");
        assert.deepEqual((await server.call("POST", "/players/age", { body: { player: proof(wren), month: 3, year: 1988, rules: true } })).json, { asked: true });
        assert.deepEqual([(await enter({ player: proof(wren) })).json.player, (await enter({ ticket: first.json.ticket })).json.player], [first.json.player, first.json.player], "(by their identity; or by a ticket known by it from before)");

        // A new code: both proved, what's kept of them moved to the new one, in the server's
        // record and in every world's
        const rekey = (body) => server.call("POST", "/players/rekey", { body });

        server.access.players.mute(wrenId, { until: null, by: "the admin", why: "spam" });
        assert.equal((await rekey({ player: proof(wren) })).json.error, "unproved");
        assert.equal((await rekey({ player: proof(wren), next: proof(wren) })).json.error, "unproved", "(the same one)");
        assert.deepEqual((await rekey({ player: proof(wren), next: proof(next) })).json, { rekeyed: true });
        assert.deepEqual([server.access.players.get(wrenId), server.access.players.get(nextId).key, server.access.players.isMuted(nextId)], [null, publicKeyOf(next), true]);
        assert.equal(server.access.world(id).playerByIdentity(nextId).id, first.json.player);
        assert.equal(server.access.world(id).playerByIdentity(wrenId), null);
        assert.equal((await enter({ player: proof(next) })).json.player, first.json.player, "(the same player of the world, by the new code)");
        assert.match(await readFile(path.join(server.root, "journal.log"), "utf8"), /Wren made themselves a new player code/);

        // The old code: nobody the server knows now. Used again, it's a newcomer; rekeyed again, nothing moves
        assert.deepEqual((await rekey({ player: proof(wren), next: proof(newPlayerSecret()) })).json, { rekeyed: false });

        // (A newcomer to a public world, so asked their age as any is)
        assert.equal((await enter({ player: proof(wren, "Not Wren") })).json.error, "ageAsked");
        assert.equal((await server.call("POST", "/players/age", { body: { player: proof(wren, "Not Wren"), month: 3, year: 1988, rules: true } })).status, 200);

        const stranger = await enter({ player: proof(wren, "Not Wren") });

        assert.notEqual(stranger.json.player, first.json.player);
        // (And not onto someone it knows already)
        assert.equal((await rekey({ player: proof(next), next: proof(wren, "Not Wren") })).json.error, "known");
        server.access.players.mute(nextId, null);
    });

    it("reads names and what's shouted in a public world by its filter (6B-8): a hero or a player by a blocked or reserved name refused, a shout with a blocked word refused, its links taken out, the area channel on; none of it in a world that isn't public", async () => {
        // (A word of the server's own, as its blocked-words.txt would give it: read as the server's opened)
        server.blockedWords = ["grobnar"];
        server.words = new WordFilter(server.blockedWords);

        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Filterwick", race: "human", seed: 14 } });
        const id = made.json.world;
        const come = async (hero, player = null) => {
            const secret = newPlayerSecret();
            const enter = () => server.call("POST", "/enter", { body: { world: id, key: made.json.playerKey, net: NET_VERSION, speaks: SPEAKS, ...(player ? { player: proofOf(secret, { server: server.identity.id, name: player }) } : {}) } });
            let entered = await enter();

            // (A public world asks their age first, once: 6B-4)
            if (entered.json.error === "ageAsked") {
                const asked = await server.call("POST", "/players/age", { body: { player: proofOf(secret, { server: server.identity.id, name: player }), month: 6, year: 1990, rules: true } });

                // (A name the filter won't have is refused there too, the same way)
                if (asked.status !== 200) {
                    return asked;
                }

                entered = await enter();
            }

            return entered.status === 200 ? play(server, id, entered.json.session, { character: { hero: { ...HERO, name: hero } } }) : entered;
        };
        const kinds = (game, kind) => game.messages.filter((message) => message.kind === kind);

        // Not public: any name, anything shouted
        const first = await come("Grobnar", "Admin Tom");

        await until(() => first.message("welcome"), "a hero by any name in", ENTERING);
        first.say({ kind: "chat", text: "you grobnar, see example.com", shout: true });
        await until(() => kinds(first, "chat").length === 1, "the shout said as it was", ENTERING);
        assert.equal(kinds(first, "chat")[0].text, "you grobnar, see example.com");
        first.close();
        await until(() => server.registry.lifeOf(id).life === "stored", "set aside", ENTERING);

        // Made public (as the other tests make one): the filter reads names and shouts
        const stored = server.worlds.get(id);

        await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });

        // A player by a name that reads as the server's own, or with a blocked word: refused at the door
        const refused = await come("Bramble", "Admin Tom");

        assert.deepEqual([refused.status, refused.json.error], [400, "name"]);
        assert.equal((await come("Bramble", "Sir Gr0bnar")).json.error, "name");

        // A hero by such a name: refused, saying so; by another, in
        const rude = await come("Grobnar", "Wren");

        await until(() => rude.message("refused") || rude.message("welcome"), "the hero answered", ENTERING);
        assert.equal(rude.message("refused")?.reason, "name");
        rude.close();

        const ada = await come("Ada", "Ada");
        const bryn = await come("Bryn", "Bryn");

        await until(() => ada.message("welcome") && bryn.message("welcome"), "two in by names it'll have", ENTERING);
        await until(async () => (await server.manage.players(id)).filter((one) => one.here).length === 2, "both in the world", ENTERING);

        // A shout with a blocked word: refused. One with a link: said without it. The area channel's on
        await until(((say) => () => {
            say();

            return kinds(ada, "unsaid").some((message) => message.reason === "filtered");
        })(paced(() => ada.say({ kind: "chat", text: `you gr0bnar ${Math.random()}`, shout: true }))), "her shout refused", ENTERING);
        await until(((say) => () => {
            say();

            return kinds(bryn, "chat").some((message) => message.text.startsWith("Gold at [link] "));
        })(paced(() => ada.say({ kind: "chat", text: `Gold at cheap-gold.shop/deal ${Math.random()}`, shout: true }))), "her link taken out", ENTERING);
        await until(((say) => () => {
            say();

            return kinds(bryn, "chat").some((message) => message.text.startsWith("To the area"));
        })(paced(() => ada.say({ kind: "chat", text: `To the area ${Math.random()}`, area: true }))), "the area channel on", ENTERING);
        assert.equal(kinds(ada, "unsaid").some((message) => message.reason === "areaOff"), false);
        assert.equal(kinds(bryn, "chat").some((message) => /gr0bnar/.test(message.text)), false);

        ada.close();
        bryn.close();
        await until(() => server.registry.lifeOf(id).life === "stored", "set aside");
        server.blockedWords = [];
        server.words = new WordFilter();
    });

    it("keeps a player's blocks with them and never sends them a blocked player's lines; and says nothing for one whoever runs the server has muted, till it's lifted or runs out (6B-5)", async () => {
        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Blockwick", race: "human", seed: 9 } });
        const id = made.json.world;
        // (Each by their own identity, so the server has a record to keep their blocks with)
        const come = async (name) => {
            const secret = newPlayerSecret();
            const entered = await server.call("POST", "/enter", { body: { world: id, key: made.json.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proofOf(secret, { server: server.identity.id, name }) } });

            assert.equal(entered.status, 200, JSON.stringify(entered.json));

            return { identity: playerIdOf(publicKeyOf(secret)), game: await play(server, id, entered.json.session, { character: { hero: { ...HERO, name } } }) };
        };
        const wren = await come("Wren");
        const ash = await come("Ash");
        const chats = (game) => game.messages.filter((message) => message.kind === "chat").map((message) => message.text);
        const unsaid = (game) => game.messages.filter((message) => message.kind === "unsaid").map((message) => message.reason);
        const places = () => [...server.play.places.values()].filter((place) => place.world === id);
        const inWorld = async (identity) => {
            const one = () => server.registry.entries.get(id).thread.state?.players.find((player) => player.player === places().find((place) => place.identity === identity)?.player)?.id;

            await until(one, "their id in the world", ENTERING);

            return one();
        };
        // (Said till it's heard, or till it's refused: the world hears of a block or a mute a moment after the server does)
        const shouts = async (who, text, done, what) => {
            const say = paced(() => who.game.say({ kind: "chat", text: `${text} ${Math.random()}`, shout: true }));

            return until(() => {
                say();

                return done();
            }, what, ENTERING);
        };

        await until(() => places().length === 2, "both in the world", ENTERING);
        await shouts(ash, "Hello", () => chats(wren.game).some((text) => text.startsWith("Hello")), "Ash heard by Wren");

        // Wren blocks Ash: kept with Wren on the server, by who Ash is; Ash's lines no longer sent
        // her, and Ash none the wiser (their own line heard back, nothing refused)
        wren.game.say({ kind: "block", who: await inWorld(ash.identity), on: true });
        await until(() => server.access.players.blocksOf(wren.identity).length === 1, "the block kept", ENTERING);
        assert.deepEqual(server.access.players.blocksOf(wren.identity), [ash.identity]);
        await until(() => places().find((place) => place.identity === wren.identity).blocks.length === 1, "her world told", ENTERING);
        await new Promise((resolve) => setTimeout(resolve, 300));

        const before = chats(wren.game).length;

        ash.game.say({ kind: "chat", text: "Can you hear me?", shout: true });
        await until(() => chats(ash.game).includes("Can you hear me?"), "Ash's own line heard back", ENTERING);
        wren.game.say({ kind: "chat", text: "Anyone?", shout: true });
        await until(() => chats(ash.game).includes("Anyone?"), "Wren heard by Ash still", ENTERING);
        assert.deepEqual(chats(wren.game).slice(before), ["Anyone?"]);
        assert.deepEqual(unsaid(ash.game), []);

        // (Blocking themselves, or nobody there: nothing kept)
        wren.game.say({ kind: "block", who: await inWorld(wren.identity), on: true });
        wren.game.say({ kind: "block", who: "nobody.1", on: true });

        // Unblocked: heard again
        wren.game.say({ kind: "block", who: await inWorld(ash.identity), on: false });
        await until(() => server.access.players.blocksOf(wren.identity).length === 0, "the block let go of", ENTERING);
        await shouts(ash, "Again", () => chats(wren.game).some((text) => text.startsWith("Again")), "Ash heard by Wren again");

        // Muted by whoever runs the server (their standing, as the moderation page will set it:
        // 6B-7): nothing of Ash's said, on any channel; lifted, said again
        assert.equal(server.access.players.isMuted(ash.identity), false);
        server.access.players.mute(ash.identity, { until: null, by: "the admin", why: "abuse" });
        server.play.restand();
        await shouts(ash, "Muted?", () => unsaid(ash.game).includes("silenced"), "Ash's line refused");
        assert.deepEqual(server.access.players.get(ash.identity).standing, { muted: { until: null, by: "the admin", why: "abuse" } });
        server.access.players.mute(ash.identity, null);
        server.play.restand();
        await shouts(ash, "Lifted", () => chats(wren.game).some((text) => text.startsWith("Lifted")), "Ash heard once it's lifted");

        // A mute with an end: over when it's run out, with nobody lifting it
        server.access.players.mute(ash.identity, { until: Date.now() + 1500, by: "the admin", why: "spam" });
        server.play.restand();
        await shouts(ash, "Timed", () => unsaid(ash.game).filter((reason) => reason === "silenced").length > 1, "Ash's line refused again");
        await shouts(ash, "Over", () => chats(wren.game).some((text) => text.startsWith("Over")), "Ash heard once it's run out");

        // Muted in this world alone, by its owner or a moderator (access/moderation.js inWorld;
        // the plan's 6B-15): by their id in it, their standing on the server untouched; then lifted
        const ashHere = places().find((place) => place.identity === ash.identity).player;
        const refused = unsaid(ash.game).length;

        assert.equal((await server.moderation.inWorld(id, "mute", { player: ashHere, for: "hour", reason: "spam" }, { by: "a moderator (TEST)" })).audit.action, "mute");
        await shouts(ash, "Hushed", () => unsaid(ash.game).length > refused && unsaid(ash.game).at(-1) === "silenced", "Ash's line refused in this world");
        assert.equal(server.access.players.isMuted(ash.identity), false);
        assert.equal((await server.moderation.inWorld(id, "unmute", { player: ashHere }, { by: "a moderator (TEST)" })).unmuted, true);
        await shouts(ash, "Freed", () => chats(wren.game).some((text) => text.startsWith("Freed")), "Ash heard once the world's mute is lifted");

        wren.game.close();
        ash.game.close();
        await until(() => server.registry.lifeOf(id).life === "stored", "set aside");
    });

    it("keeps what's said in a public world and takes reports of its players (6B-6): nothing kept or taken in any other; a report kept with the lines between the two and where they stood; the third player to report someone mutes them, till the admin's looked and lifted it", async () => {
        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Reportwick", race: "human", seed: 8 } });
        const id = made.json.world;
        const come = async (name) => {
            const entered = await server.call("POST", "/enter", { body: { world: id, key: made.json.playerKey, net: NET_VERSION, speaks: SPEAKS } });

            return play(server, id, entered.json.session, { character: { hero: { ...HERO, name } } });
        };
        const kinds = (game, kind) => game.messages.filter((message) => message.kind === kind);
        const ada = await come("Ada");
        const bryn = await come("Bryn");
        const here = () => [...server.play.places.values()].filter((place) => place.world === id);

        await until(async () => (await server.manage.players(id)).filter((one) => one.here).length === 2, "both in the world", ENTERING);

        const [adaPlace, brynPlace] = here();
        // (Who someone is in the world, as their game knows them: the world's own word, world-worker.js report)
        const idOf = async (place) => {
            const one = () => server.registry.entries.get(id).thread.state?.players.find((player) => player.player === place.player)?.id;

            await until(one, "their id in the world", ENTERING);

            return one();
        };

        assert.notEqual(adaPlace.player, brynPlace.player);

        // Not a public world: nothing's said of reports, a line's kept nowhere, a report's refused
        ada.say({ kind: "chat", text: "Before it's public", shout: true });
        await until(() => kinds(bryn, "chat").length === 1, "the shout heard", ENTERING);
        bryn.say({ kind: "report", about: await idOf(adaPlace), why: "spam" });
        await until(() => kinds(bryn, "reported").length === 1, "the refusal", ENTERING);
        assert.deepEqual(kinds(bryn, "reported")[0], { kind: "reported", ok: false, reason: "reportsOff" });
        assert.deepEqual([kinds(ada, "reports"), kinds(bryn, "reports"), server.chat.recent.has(id), server.playerReports.counts()], [[], [], false, { waiting: 0, muted: 0 }]);

        // Made public. (No world can be yet: access/cap.js. Its setting's written here as the
        // management will write it, and its thread told the same way)
        const stored = server.worlds.get(id);

        await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });
        server.registry.entries.get(id).thread.meta({ settings: { public: true } });
        await until(() => kinds(ada, "reports").length === 1 && kinds(bryn, "reports").length === 1, "each game told it takes reports", ENTERING);
        assert.deepEqual(kinds(bryn, "reports"), [{ kind: "reports", on: true }]);

        // What's said is kept: who said it, on which channel, and to whom
        ada.say({ kind: "chat", text: "Now it is", shout: true });
        await until(() => server.chat.recent.get(id)?.length === 1, "the line kept", ENTERING);

        const [line] = server.chat.recent.get(id);

        assert.deepEqual({ ...line, at: null }, { at: null, from: adaPlace.player, identity: null, name: "Ada", channel: "shout", text: "Now it is", to: [brynPlace.player] });
        await server.chat.flush();

        // Two others have reported Ada lately (theirs made as the server makes them); Bryn's is
        // the third: kept with the line between them and where each stood, and Ada's muted
        for (const player of ["someone", "another"]) {
            assert.equal(server.playerReports.make({ world: id, why: "abuse", by: { player, identity: null, name: player }, about: { player: adaPlace.player, identity: null, name: "Ada" } }).muted, false);
        }

        bryn.say({ kind: "report", about: await idOf(adaPlace), why: "underage" });
        await until(() => kinds(bryn, "reported").length === 2, "the report answered", ENTERING);
        assert.deepEqual(kinds(bryn, "reported")[1], { kind: "reported", ok: true });

        const [report] = server.playerReports.list().reports;

        assert.deepEqual([report.why, report.by, report.about], ["underage", { player: brynPlace.player, identity: null, name: "Bryn" }, { player: adaPlace.player, identity: null, name: "Ada" }]);
        assert.deepEqual(report.lines.map((one) => [one.from, one.text]), [[adaPlace.player, "Now it is"]]);
        assert.ok(Number.isInteger(report.places.by.x) && Number.isInteger(report.places.about.y) && typeof report.places.about.map === "string");
        assert.deepEqual(server.manage.overview().reports, { waiting: 3, muted: 1 });
        assert.equal(adaPlace.muted, true);

        // Muted: her shout's refused; Bryn's is heard as ever
        const before = kinds(bryn, "chat").length;

        await until(((say) => () => {
            say();

            return kinds(ada, "unsaid").some((message) => message.reason === "muted");
        })(paced(() => ada.say({ kind: "chat", text: `Muted? ${Math.random()}`, shout: true }))), "her shout refused", ENTERING);
        bryn.say({ kind: "chat", text: "Still here", shout: true });
        await until(() => kinds(ada, "chat").some((message) => message.text === "Still here"), "his heard", ENTERING);
        assert.equal(kinds(bryn, "chat").filter((message) => message.text.startsWith("Muted?")).length <= 1, true, "(at most the one said before the world heard she was muted)");
        assert.ok(before >= 2);

        // The admin reads the reports, and lifts the mute: only they can
        // (As the management page calls: the admin's key and the management header)
        const admin = async (method, route, body = null) => {
            const response = await fetch(`http://127.0.0.1:${server.port}/api/v1${route}`, { method, headers: { Authorization: `Key ${server.adminKey}`, "X-Pellagos": "manage", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });

            return { status: response.status, json: await response.json() };
        };

        assert.ok((await server.call("GET", "/server/reports")).status >= 400);

        const read = await admin("GET", "/server/reports");

        assert.deepEqual([read.json.reports.length, read.json.muted.map((mute) => mute.key)], [3, [`${id}/${adaPlace.player}`]]);
        assert.equal((await admin("POST", "/server/reports/r999/review", {})).json.error, "no-report");

        const reviewed = await admin("POST", `/server/reports/${report.id}/review`, { lift: true });

        assert.deepEqual([reviewed.status, reviewed.json.lifted, reviewed.json.report.reviewed.lift], [200, true, true]);
        assert.deepEqual(server.manage.overview().reports, { waiting: 2, muted: 0 });
        await until(((say) => () => {
            say();

            return kinds(bryn, "chat").some((message) => message.text.startsWith("Unmuted"));
        })(paced(() => ada.say({ kind: "chat", text: `Unmuted ${Math.random()}`, shout: true }))), "her shout heard again", ENTERING);

        ada.close();
        bryn.close();
        await until(() => server.registry.lifeOf(id).life === "stored", "set aside");
    });

    it("keeps a player to the quick chat's phrases where the server's Nanny Mode says (6B-16): told to the world as they come in, said in its players lists, their typed line refused and a phrase said; and lifted at once when the setting's turned off, with no restart", async () => {
        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Nannywick", race: "human", seed: 6 } });
        const entered = await server.call("POST", "/enter", { body: { world: made.json.world, key: made.json.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const listed = async () => (await server.manage.players(made.json.world)).find((one) => one.here);
        const chats = () => game.messages.filter((message) => message.kind === "chat").map(({ text, quick }) => [text, quick ?? null]);
        const unsaid = () => game.messages.filter((message) => message.kind === "unsaid").map(({ reason }) => reason);

        // (Every world's, and no country looked up yet: everyone's is unknown, so everyone's in it)
        await server.manage.changeSettings({ nanny: "all" });

        const game = await play(server, made.json.world, entered.json.session);

        await until(async () => (await listed())?.nanny === true, "the players list to say so", ENTERING);
        assert.equal((await server.manage.details(made.json.world)).players[0].nanny, true);
        assert.equal([...server.play.places.values()].find((place) => place.world === made.json.world).nanny, true);

        // Their game's told who's in it, and why they are (6B-17: the chat panel's notice)
        const nannied = () => game.messages.filter((message) => message.kind === "nannied");

        await until(() => nannied().length === 1, "their game told", ENTERING);
        assert.equal(nannied()[0].ids.length, 1);
        assert.deepEqual(nannied()[0].mine, { why: "unknown", code: null, threshold: 18 });

        // A typed shout: refused. A phrase: said
        game.say({ kind: "chat", text: "Is anyone about?", shout: true });
        await until(() => unsaid().length === 1, "the refusal", ENTERING);
        assert.deepEqual(unsaid(), ["nanny"]);
        assert.deepEqual(chats(), []);
        game.say({ kind: "chat", text: "", quick: 13, shout: true });
        await until(() => chats().length === 1, "the phrase", ENTERING);
        assert.deepEqual(chats(), [["Hello!", 13]]);

        // In public worlds alone: this one isn't, so they're out of it, the world told as it runs
        await server.manage.changeSettings({ nanny: "public" });
        await until(async () => (await listed())?.nanny === false, "the players list to say they're out of it", ENTERING);
        await until(() => nannied().length === 2, "their game told they're out of it", ENTERING);
        assert.deepEqual([nannied()[1].ids, nannied()[1].mine], [[], null]);
        game.say({ kind: "chat", text: "Is anyone about now?", shout: true });
        await until(() => chats().length === 2, "the typed line", ENTERING);
        assert.deepEqual(chats().at(-1), ["Is anyone about now?", null]);
        assert.deepEqual(unsaid(), ["nanny"]);

        // On again for every world, then off: in, and out
        await server.manage.changeSettings({ nanny: "all" });
        await until(async () => (await listed())?.nanny === true, "the players list to say so again", ENTERING);
        await server.manage.changeSettings({ nanny: "all", nannyUnknown: false });
        await until(async () => (await listed())?.nanny === false, "unknown countries let be", ENTERING);

        // Their country by the server's country file (6B-19): a listed one, in it and told which;
        // one that isn't listed, out of it. (No file's fetched here: the lookup's stood in for)
        assert.deepEqual(server.manage.overview().countries, { month: null, fetchedAt: null, rows: null, stale: true, error: null, credit: { text: "IP Geolocation by DB-IP", href: "https://db-ip.com" } });

        // (What its Nanny Mode lacks for public worlds, 6B-23: on here, the list reviewed, but no country source)
        const lacks = server.manage.overview().nanny;

        assert.equal(lacks.ready, false);
        assert.equal(lacks.missing.length, 1);
        assert.match(lacks.missing[0], /^There's no country file yet/);
        assert.deepEqual(server.manage.overview().public.missing.at(-1), lacks.missing[0]);
        assert.equal(server.manage.overview().public.ready, false);
        server.countries.country = () => "GB";
        await server.manage.changeSettings({ nannyHoldDays: 29 });
        await until(async () => (await listed())?.nanny === true, "one from a listed country in it", ENTERING);
        await until(() => nannied().at(-1).mine?.why === "country", "told which country", ENTERING);
        assert.deepEqual(nannied().at(-1).mine, { why: "country", code: "GB", threshold: 16 });
        server.countries.country = () => "FR";
        await server.manage.changeSettings({ nannyHoldDays: 30 });
        await until(async () => (await listed())?.nanny === false, "one from a country that isn't listed out of it", ENTERING);
        await server.manage.changeSettings({ nanny: "off", nannyUnknown: true });
        assert.equal(game.closed, null);
        game.close();
        await until(() => server.registry.lifeOf(made.json.world).life === "stored", "set aside");
    });

    it("sends a game that asks its frames beside lockstep, as bytes, where the server's views are dark: one a step, read as frames; none to a game that doesn't ask, nor to one whose socket speaks no bytes", async () => {
        const made = await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Shadewick", race: "human", seed: 7 } });
        const enter = async () => (await server.call("POST", "/enter", { body: { world: made.json.world, key: made.json.ownerKey, net: NET_VERSION, speaks: SPEAKS } })).json;

        await server.manage.changeSettings({ replication: "dark" });

        // (Three games of the one world: one that asks, one that doesn't, one that asks on the first protocol)
        const [asks, quiet, old] = [await play(server, made.json.world, (await enter()).session, { protocols: [PLAY_BINARY, PLAY_PROTOCOL] }), await play(server, made.json.world, (await enter()).session, { protocols: [PLAY_BINARY, PLAY_PROTOCOL] }), await play(server, made.json.world, (await enter()).session, { protocols: PLAY_PROTOCOL })];

        assert.ok(asks.message("welcome") && quiet.message("welcome") && old.message("welcome"));
        asks.say({ kind: SHADOW_KIND, shadow: true });
        old.say({ kind: SHADOW_KIND, shadow: true });
        await until(() => asks.frames.length >= 40, "its frames", ENTERING);

        const frames = asks.frames.map((bytes) => decodeFrame(new Uint8Array(bytes)));

        assert.ok(frames.every(Boolean), "each a frame");
        assert.ok(frames.every((frame, k) => k === 0 || frame.step === frames[k - 1].step + 1), "one a step");
        assert.ok(JSON.parse(frames[0].sections.enters).some(([index, who]) => index === 0 && who.id === asks.message("welcome").id), "its own hero the first told of");
        assert.deepEqual([quiet.frames.length, old.frames.length], [0, 0]);
        assert.deepEqual([asks.closed, quiet.closed, old.closed], [null, null, null], "and no one the worse for asking");

        // (Asked to stop: no more)
        asks.say({ kind: SHADOW_KIND, shadow: false });
        await new Promise((resolve) => setTimeout(resolve, 400));

        const stopped = asks.frames.length;

        await new Promise((resolve) => setTimeout(resolve, 600));
        assert.equal(asks.frames.length, stopped);
        await server.manage.changeSettings({ replication: "off" });
        [asks, quiet, old].forEach((game) => game.close());
        await until(() => server.registry.lifeOf(made.json.world).life === "stored", "set aside");
    });

    it("trades a short code once for the world and its key", async () => {
        const owner = await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: world.world, key: world.ownerKey } });
        const key = await server.call("POST", `/worlds/${world.world}/keys`, { auth: `Bearer ${owner.json.session}`, body: { label: "Table", role: "player" } });
        const code = await server.call("POST", `/worlds/${world.world}/codes`, { auth: `Bearer ${owner.json.session}`, body: { key: key.json.record.id } });

        assert.equal(code.status, 200);

        const redeemed = await server.call("POST", "/codes/redeem", { body: { code: code.json.code } });

        assert.equal(redeemed.status, 200);
        assert.equal(redeemed.json.key, key.json.key);
        assert.equal(redeemed.json.world, world.world);
        assert.ok(redeemed.json.session);

        const twice = await server.call("POST", "/codes/redeem", { body: { code: code.json.code } });

        assert.equal(twice.status, 401);
        assert.equal(twice.json.error, "code");
    });

    it("lets only a world's owner (or a trusted player, if it allows) manage its keys", async () => {
        const owner = await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: world.world, key: world.ownerKey } });

        assert.equal(owner.json.role, "owner");

        const fresh = await server.call("POST", `/worlds/${world.world}/keys`, { auth: `Bearer ${owner.json.session}`, body: { label: "Guests" } });
        const guest = await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: world.world, key: fresh.json.key } });

        assert.equal((await server.call("GET", `/worlds/${world.world}/keys`, { auth: `Bearer ${guest.json.session}` })).status, 403);
        assert.equal((await server.call("POST", "/worlds", { auth: `Bearer ${guest.json.session}`, body: { name: "Mine", race: "elf" } })).status, 403, "only creators and the admin make worlds");
        assert.equal((await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: "nosuchwrld", key: fresh.json.key } })).json.error, "no-world");
    });
});

describe("players making worlds with no creator key (the server's anyoneMakes, madeEach and madeMost: api.js makerOf)", () => {
    // A player's own identity, and a fresh proof of it for `server` (each is good once)
    const playerFor = (server) => {
        const secret = newPlayerSecret();
        let shown = 0;

        return { id: playerIdOf(publicKeyOf(secret)), proof: () => proofOf(secret, { server: server.identity.id, name: `Wren ${(shown += 1)}` }) };
    };
    const make = (server, body) => server.call("POST", "/worlds", { body: { name: "Mine", race: "elf", seed: 5, ...body } });

    it("refuses anyone with no key while it's off, and says so on its card", async () => {
        const server = await serve();
        const wren = playerFor(server);

        assert.equal((await server.call("GET", "/status")).json.server.makers, null);

        const refused = await make(server, { player: wren.proof() });

        assert.equal(refused.status, 403);
        assert.equal(refused.json.error, "maker");
        assert.equal(server.worlds.size, 0);
    });

    it("lets each player make madeEach worlds, all players madeMost, by their own identity: theirs to own, its maker kept, its settings as asked; what's left on its card", async () => {
        const server = await serve({ anyoneMakes: true, madeEach: 1, madeMost: 2 });
        const [wren, ash, bryn] = [playerFor(server), playerFor(server), playerFor(server)];

        assert.deepEqual((await server.call("GET", "/status")).json.server.makers, { each: 1, left: 2 });

        // (No identity shown: nobody to count it against)
        const unproved = await make(server, {});

        assert.equal(unproved.status, 401);
        assert.equal(unproved.json.error, "unproved");

        const first = await make(server, { name: "Wren's Hollow", player: wren.proof(), settings: { listed: true, mostPlayers: 4 } });

        assert.equal(first.status, 200, JSON.stringify(first.json));
        assert.match(first.json.ownerKey, /^[0-9A-Z]{4}/);

        const meta = server.metaOf(first.json.world);

        assert.equal(meta.maker, wren.id);
        assert.match(meta.creator, new RegExp(`^Wren 1 \\(a player, ${wren.id}\\)$`));
        assert.equal(meta.settings.listed, true);
        assert.equal(meta.settings.mostPlayers, 4);
        assert.equal((await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: first.json.world, key: first.json.ownerKey } })).json.role, "owner", "theirs to own");
        assert.deepEqual((await server.call("GET", "/status")).json.server.makers, { each: 1, left: 1 });

        const again = await make(server, { player: wren.proof() });

        assert.equal(again.status, 409);
        assert.equal(again.json.error, "made-each");
        assert.equal((await make(server, { player: ash.proof() })).status, 200);
        assert.deepEqual((await server.call("GET", "/status")).json.server.makers, { each: 1, left: 0 });

        const full = await make(server, { player: bryn.proof() });

        assert.equal(full.status, 409);
        assert.equal(full.json.error, "made-most");

        // (A creator's key makes worlds as ever, uncounted)
        const creator = (await server.manage.issueCreator("Sam")).key;

        assert.equal((await server.call("POST", "/worlds", { auth: `Key ${creator}`, body: { name: "Sam's", race: "human", seed: 3 } })).status, 200);
        assert.equal(server.worlds.size, 3);
    });

    it("refuses a proof shown before, one for another server, and more than MADE_PER_HOUR from one address in an hour", async () => {
        const server = await serve({ anyoneMakes: true, madeEach: 10, madeMost: 50 });
        const wren = playerFor(server);
        const proof = wren.proof();

        assert.equal((await make(server, { player: proof })).status, 200);
        assert.equal((await make(server, { player: proof })).json.error, "unproved", "a proof's good once");
        assert.equal((await make(server, { player: proofOf(newPlayerSecret(), { server: "ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ", name: "Wren" }) })).json.error, "unproved", "nor for another server");

        for (let made = 1; made < MADE_PER_HOUR; made += 1) {
            assert.equal((await make(server, { player: wren.proof() })).status, 200);
        }

        const busy = await make(server, { player: wren.proof() });

        assert.equal(busy.status, 429);
        assert.equal(busy.json.error, "wait");
        assert.equal(server.worlds.size, MADE_PER_HOUR);
    });
});

describe("worlds waiting their turn (server/registry.js, play.js)", () => {
    it("makes a third world wait while two run, and lets it in when one's set aside", async () => {
        const server = await serve({ worldsAtOnce: 2, setAsideMinutes: 10 });
        const worlds = [];

        for (const name of ["One", "Two", "Three"]) {
            worlds.push((await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name, race: "human", seed: 3 } })).json);
        }

        const sessions = await Promise.all(worlds.map(async ({ world, playerKey }) => (await server.call("POST", "/enter", { body: { speaks: SPEAKS, world, key: playerKey } })).json.session));
        const [first, second] = await Promise.all([play(server, worlds[0].world, sessions[0]), play(server, worlds[1].world, sessions[1])]);
        const third = await connect(server);

        third.send(`enter ${worlds[2].world} ${sessions[2]}`);
        await until(() => third.line("waiting"), "the third to wait");
        assert.equal(third.line("waiting"), "waiting 1");
        assert.equal(third.line("entered"), null);

        // (The second's left, and is set aside: the third goes)
        second.close();
        await until(() => server.registry.lifeOf(worlds[1].world).life === "empty", "the second empty");
        await server.registry.setAside(worlds[1].world);
        await until(() => third.line("entered"), "the third let in");
        first.close();
        third.close();
    });
});

describe("what the port refuses (server/guards.js)", () => {
    let server;

    before(async () => {
        server = await serve();
    });

    it("refuses another site's name for the server (DNS rebinding), other sites' pages, and a page from anywhere but the game's", async () => {
        assert.equal((await raw(server, { headers: { Host: "evil.example" } })).status, 421);
        assert.equal((await raw(server, { headers: { Origin: "https://evil.example" } })).status, 403);
        assert.equal((await raw(server, { headers: { Origin: "null" } })).status, 403);

        const game = await raw(server, { headers: { Origin: "https://hoffspot.github.io" } });

        assert.equal(game.status, 200);
        assert.equal(game.headers["access-control-allow-origin"], "https://hoffspot.github.io");
        assert.equal((await raw(server, { headers: { Origin: `http://127.0.0.1:${server.port}` } })).status, 200, "its own pages");

        // (The game's own files, behind the same guards)
        assert.equal((await raw(server, { route: "/" })).status, 200);
        assert.equal((await raw(server, { route: "/", headers: { Host: "evil.example" } })).status, 421);
    });

    it("takes nothing in a query string, nor a body past 64 KB", async () => {
        assert.equal((await raw(server, { route: "/api/v1/status?key=KQ2M9" })).status, 400);
        assert.equal((await raw(server, { method: "POST", route: "/api/v1/enter", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ world: "x".repeat(70000) }) })).status, 413);
        assert.equal((await raw(server, { method: "POST", route: "/api/v1/enter", headers: { "Content-Type": "application/json" }, body: "{not json" })).status, 400);
    });

    it("takes home addresses plain or over TLS; the internet over TLS alone, and only when it's open", () => {
        const hosts = hostsOf(8480, { interfaces: {}, hostname: "studio-mac", names: ["pellagos-sam.duckdns.org"] });
        const origins = originsOf(hosts);
        const refused = (why) => (error) => error instanceof Refusal && error.error === why;
        const ask = (address, { secure = false, internetClosed, host = "studio-mac.local:8480" } = {}) => guard({ address, host, secure }, { hosts, origins, ...(internetClosed === undefined ? {} : { internetClosed }) });

        // (Home: plain or TLS alike, as it's counted)
        assert.deepEqual(ask("192.168.1.20"), { address: "192.168.1.20", from: "home", tunnel: false });
        assert.deepEqual(ask("::ffff:10.0.0.4", { secure: true }), { address: "10.0.0.4", from: "home", tunnel: false });
        assert.deepEqual(ask("fe80::1%en0"), { address: "fe80::1", from: "home", tunnel: false });

        // (The internet, the carrier-grade NAT range among it: refused while it's closed, saying why, plain or TLS)
        for (const address of ["203.0.113.7", "100.64.1.1", "2001:db8::1"]) {
            assert.throws(() => ask(address), refused("internet"));
            assert.throws(() => ask(address, { secure: true }), refused("internet"));
            assert.throws(() => ask(address, { secure: true, internetClosed: "No certificate." }), (error) => refused("internet")(error) && error.message === "No certificate.");
        }

        // (Open: over TLS it's taken, by the certificate's name; plain it's refused, naming the secure address)
        const open = { internetClosed: null, host: "pellagos-sam.duckdns.org:8480" };

        assert.deepEqual(ask("203.0.113.7", { ...open, secure: true }), { address: "203.0.113.7", from: "internet", tunnel: false });
        assert.throws(() => ask("203.0.113.7", open), (error) => refused("secure")(error) && /https:\/\/pellagos-sam\.duckdns\.org:8480/.test(error.message));

        // (Still another site's name is refused before it's told anything: DNS rebinding)
        assert.throws(() => ask("203.0.113.7", { ...open, secure: true, host: "evil.example:8480" }), refused("host"));

        // (The secure origins are the server's own too, and a server on 443 is reached without its port)
        assert.ok(origins.has("https://pellagos-sam.duckdns.org:8480") && origins.has("http://studio-mac.local:8480"));
        assert.ok(hostsOf(443, { interfaces: {}, hostname: "studio-mac", names: ["pellagos.example.com"] }).has("pellagos.example.com"));

        // (Through a tunnel: the internet's, whatever loopback address it comes from, from
        // X-Forwarded-For's last address (earlier ones are anyone's say); plain is its own TLS; by the
        // tunnel's names alone; refused while the tunnel's closed)
        const tunnelHosts = new Set(["studio-mac.tail1234.ts.net", "127.0.0.1:8482"]);
        const through = (forwarded, extra = {}) => guard({ address: "127.0.0.1", host: "studio-mac.tail1234.ts.net", tunnel: true, forwarded, ...extra }, { hosts, tunnelHosts, origins, tunnelClosed: null, ...extra });

        assert.deepEqual(through("198.51.100.7"), { address: "198.51.100.7", from: "internet", tunnel: true });
        assert.deepEqual(through("10.0.0.9, 198.51.100.7"), { address: "198.51.100.7", from: "internet", tunnel: true });
        assert.deepEqual(through(undefined), { address: "tunnel", from: "internet", tunnel: true });
        assert.throws(() => through("198.51.100.7", { host: "studio-mac.local:8480" }), refused("host"));
        assert.throws(() => through("198.51.100.7", { tunnelClosed: "Closed." }), (error) => refused("internet")(error) && error.message === "Closed.");
    });

    it("holds a player to Nanny Mode once they've been seen from a listed country (6B-21): from another country the next time, in it still, told the country that holds them; no hold with Nanny Mode off; let go of when its days are set to none, or by a pass", async () => {
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Holdfast", race: "human", seed: 8 } })).json;
        const secret = newPlayerSecret();
        const id = playerIdOf(publicKeyOf(secret));
        const file = server.countries.country;
        let shown = 0;
        // (In by their own identity, and into the world: their game, and how the server has them)
        const come = async () => {
            const entered = await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proofOf(secret, { server: server.identity.id, name: `Wren ${(shown += 1)}` }) } });

            assert.equal(entered.status, 200, JSON.stringify(entered.json));

            const game = await play(server, made.world, entered.json.session);
            const place = [...server.play.places.values()].find((one) => one.world === made.world);

            return { game, place: { country: place.country, nanny: place.nanny, why: place.nannyWhy } };
        };
        const gone = async (game) => {
            game.close();
            await until(() => ![...server.play.places.values()].some((one) => one.world === made.world), "out of the world", ENTERING);
        };

        try {
            // Nanny Mode off: seen from the United Kingdom, and nothing held of it
            server.countries.country = () => "GB";

            const before = await come();

            assert.deepEqual([before.place, server.access.players.get(id).nanny], [{ country: "GB", nanny: false, why: null }, null]);
            await gone(before.game);

            // On, for listed countries alone: seen from the United Kingdom, in it, and held from now
            await server.manage.changeSettings({ nanny: "all", nannyUnknown: false });

            const home = await come();

            assert.deepEqual(home.place, { country: "GB", nanny: true, why: { why: "country", code: "GB", threshold: 16 } });
            assert.equal(server.access.players.get(id).nanny.seen, "GB");
            await gone(home.game);

            // From France the next time (a VPN turned on): in it still, held by the United Kingdom's rules
            server.countries.country = () => "FR";

            const away = await come();

            assert.deepEqual(away.place, { country: "FR", nanny: true, why: { why: "held", code: "GB", threshold: 16 } });

            // The hold's days set to none: let go of at once, as the settings change, and not kept
            await server.manage.changeSettings({ nannyHoldDays: 0 });
            await until(() => [...server.play.places.values()].find((one) => one.world === made.world)?.nanny === false, "let go of", ENTERING);
            assert.equal(server.access.players.get(id).nanny, null);
            await gone(away.game);

            // Held again, then a pass (6B-22's): let go of, whenever it was set
            await server.manage.changeSettings({ nannyHoldDays: 30 });
            server.countries.country = () => "GB";
            await gone((await come()).game);
            assert.equal(server.access.players.get(id).nanny.seen, "GB");
            assert.equal(server.access.players.release(id), true);
            server.countries.country = () => "FR";

            const passed = await come();

            assert.deepEqual(passed.place, { country: "FR", nanny: false, why: null });
            await gone(passed.game);
        } finally {
            server.countries.country = file;
            await server.manage.changeSettings({ nanny: "off", nannyUnknown: true, nannyHoldDays: 30 });
        }
    });

    it("closes a socket that hasn't entered a world, or speaks no sense; and stands up to garbage", async () => {
        // (Nonsense first: closed)
        const nonsense = await connect(server);

        nonsense.send("gimme everything");
        await until(() => nonsense.closed !== null, "nonsense closed");

        // (Random bytes on the raw port, a hundred times: each connection let go, the server still answering)
        for (let k = 0; k < 100; k++) {
            await new Promise((resolve) => {
                const socket = net.connect(server.port, "127.0.0.1", () => socket.end(randomBytes(1 + (k * 37) % 400)));

                socket.on("error", resolve);
                socket.on("close", resolve);
                socket.resume();
            });
        }

        // (Addresses that aren't addresses, and upgrades to anywhere but the play socket: refused, not thrown or left hanging)
        const raw = (lines) =>
            new Promise((resolve) => {
                let heard = "";
                const socket = net.connect(server.port, "127.0.0.1", () => socket.write(`${[...lines, `Host: 127.0.0.1:${server.port}`].join("\r\n")}\r\n\r\n`));

                socket.setTimeout(5000, () => socket.destroy());
                socket.on("data", (data) => (heard += data));
                socket.on("error", () => {});
                socket.on("close", () => resolve(heard.split("\r\n")[0]));
            });
        const upgrade = ["Connection: Upgrade", "Upgrade: websocket", "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==", `Sec-WebSocket-Protocol: ${PLAY_PROTOCOL}`];

        assert.match(await raw(["GET http://[ HTTP/1.1", "Connection: close"]), / 400 /);
        assert.match(await raw(["GET http://[ HTTP/1.1", ...upgrade]), / 404 /);
        assert.match(await raw(["GET /elsewhere HTTP/1.1", ...upgrade]), / 404 /);
        assert.equal((await server.call("GET", "/health")).status, 200);
    });
});

describe("the hand-written WebSocket frames, fuzzed (server/relay.js Socket)", () => {
    // A socket in memory: what's written to it, and what's read from it handed in
    function fake() {
        const handlers = {};

        return {
            written: [],
            destroyed: false,
            on: (event, handler) => (handlers[event] = handler),
            write(data) {
                this.written.push(data);
            },
            end() {},
            destroy() {
                this.destroyed = true;
            },
            setNoDelay() {},
            writableLength: 0,
            feed: (data) => handlers.data?.(data),
        };
    }

    // A client's frame (masked), as RFC 6455 has it: opcode, payload, fin
    function frame(opcode, payload, { fin = true, mask = randomBytes(4), length = payload.length } = {}) {
        const header = length < 126 ? Buffer.from([(fin ? 0x80 : 0) | opcode, 0x80 | length]) : length < 65536 ? Buffer.from([(fin ? 0x80 : 0) | opcode, 0x80 | 126, length >> 8, length & 255]) : Buffer.concat([Buffer.from([(fin ? 0x80 : 0) | opcode, 0x80 | 127]), (() => {
            const big = Buffer.alloc(8);

            big.writeBigUInt64BE(BigInt(length));

            return big;
        })()]);
        const masked = Buffer.from(payload).map((byte, k) => byte ^ mask[k & 3]);

        return Buffer.concat([header, mask, masked]);
    }

    it("takes and sends messages of bytes where they're spoken, never compressed, and closes on them where they aren't", () => {
        const bytes = Buffer.from(Array.from({ length: 1500 }, (_, k) => (k * 17 + 3) & 255));

        // (As a browser sends them where compression's agreed: compressed, marked so (RSV1))
        const deflated = zlib.deflateRawSync(bytes, { finishFlush: zlib.constants.Z_SYNC_FLUSH });
        const packed = deflated.subarray(0, deflated.length - 4);

        // (Spoken, on a socket that compresses its text: whole, in two pieces, and compressed)
        for (const frames of [[frame(0x2, bytes)], [frame(0x2, bytes.subarray(0, 700), { fin: false }), frame(0x0, bytes.subarray(700))], [frame(0x42, packed)]]) {
            const raw = fake();
            const socket = new Socket(raw, Buffer.alloc(0), { limit: 64 * 1024, deflate: true, binary: true });
            const heard = [];
            const lines = [];

            socket.onBinary = (message) => heard.push(message);
            socket.onMessage = (text) => lines.push(text);
            frames.forEach((one) => raw.feed(one));
            assert.equal(heard.length, 1);
            assert.ok(Buffer.from(heard[0]).equals(bytes));
            assert.deepEqual(lines, []);

            socket.sendBinary(bytes);

            const sent = Buffer.concat(raw.written);

            assert.equal(sent[0], 0x82, "one binary frame, not compressed (no RSV1)");
            assert.equal(sent[1], 126, "unmasked, its length in two bytes");
            assert.equal(sent.readUInt16BE(2), 1500);
            assert.ok(sent.subarray(4).equals(bytes));
            assert.deepEqual(socket.sent, { messages: 1, bytes: 1500, wire: 1500 });
            assert.ok(socket.open);
        }

        // (Not spoken: closed, can't be taken; and none sent)
        const raw = fake();
        const socket = new Socket(raw, Buffer.alloc(0), { limit: 64 * 1024 });
        let heard = 0;

        socket.onBinary = () => heard++;
        socket.onMessage = () => heard++;
        socket.sendBinary(bytes);
        assert.deepEqual(raw.written, []);
        raw.feed(frame(0x2, bytes));
        assert.equal(heard, 0);
        assert.equal(socket.open, false);
        assert.equal(Buffer.concat(raw.written).readUInt16BE(2), 1003);
    });

    it("reads whole messages however they're split, and closes on frames that break the rules, never throwing", () => {
        // (A message split into pieces at every byte)
        const message = "data\n" + "x".repeat(300);
        const bytes = frame(0x1, Buffer.from(message));

        for (const cut of [1, 2, 3, 7, 50, bytes.length - 1]) {
            const raw = fake();
            const socket = new Socket(raw, Buffer.alloc(0), { limit: 64 * 1024 });
            const heard = [];

            socket.onMessage = (text) => heard.push(text);
            raw.feed(bytes.subarray(0, cut));
            raw.feed(bytes.subarray(cut));
            assert.deepEqual(heard, [message], `split at ${cut}`);
        }

        // (Fragments put together; unmasked, too long, binary or out of order: closed)
        const raw = fake();
        const socket = new Socket(raw, Buffer.alloc(0), { limit: 1024 });
        const heard = [];

        socket.onMessage = (text) => heard.push(text);
        raw.feed(Buffer.concat([frame(0x1, Buffer.from("he"), { fin: false }), frame(0x0, Buffer.from("llo"))]));
        assert.deepEqual(heard, ["hello"]);

        for (const bad of [Buffer.from([0x81, 0x05, 104, 101, 108, 108, 111]), frame(0x1, Buffer.alloc(2000)), frame(0x2, Buffer.from("bin")), frame(0x1, Buffer.alloc(0), { length: 2 ** 40 })]) {
            const one = fake();
            const closing = new Socket(one, Buffer.alloc(0), { limit: 1024 });

            one.feed(bad);
            assert.ok(!closing.open, "closed");
        }

        // (Ten thousand random frames and bytes: never a throw)
        let seed = 42;
        const random = (n) => {
            seed = (seed * 1103515245 + 12345) % 2 ** 31;

            return seed % n;
        };

        for (let k = 0; k < 10000; k++) {
            const one = fake();
            const fuzzed = new Socket(one, Buffer.alloc(0), { limit: 4096 });
            const parts = random(2) ? [randomBytes(random(64))] : [frame(random(16), randomBytes(random(300)), { fin: Boolean(random(2)) }), randomBytes(random(8))];

            fuzzed.onMessage = () => {};
            assert.doesNotThrow(() => parts.forEach((part) => one.feed(part)));
        }
    });
});

describe("a flood, and the door's caps (the scaling plan's 6B-3; server/play.js)", () => {
    it("sends out a player whose game floods, with a line in the audit log, only where floodKicks is on", async () => {
        const server = await serve({ floodKicks: true });
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Floodmere", race: "human", seed: 3 } })).json;
        const entered = (await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } })).json;
        const game = await play(server, made.world, entered.session);

        assert.ok(game.message("welcome"));
        assert.deepEqual(server.play.floods, { seen: 0, kicked: 0 });

        // Far more said than anyone says, at once: let go of, then sent out for it
        for (let k = 0; k < 400; k++) {
            game.say({ kind: "chat", text: "x" });
        }

        await until(() => game.line("closed"), "sent out");
        assert.equal(game.line("closed"), "closed flood");
        assert.deepEqual(server.play.floods, { seen: 1, kicked: 1 });
        await server.audit.flush();

        const line = server.audit.lines.at(-1);

        assert.deepEqual([line.by, line.action, line.target.world, line.target.player, line.until], ["the server", "flood", made.world, entered.player, null]);
        assert.match(line.reason, /^Sent out for flooding: .*\(chat\)/);

        // Off, as it ships: only counted, and they play on
        await server.settings.change({ floodKicks: false });

        const again = (await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: made.world, key: made.playerKey, ticket: entered.ticket } })).json;
        const back = await play(server, made.world, again.session, { hero: 1 });

        assert.ok(back.message("welcome"), "they can come back");

        for (let k = 0; k < 400; k++) {
            back.say({ kind: "chat", text: "x" });
        }

        await until(() => server.play.floods.seen === 2, "counted");
        back.send("ping");
        await until(() => back.line("pong"), "still there");
        assert.equal(back.line("closed"), null);
        assert.deepEqual(server.play.floods, { seen: 2, kicked: 1 });
        assert.equal(server.audit.lines.length, 1);
        back.close();
    });

    it("takes no more sockets from one network than its cap, nor more waiting at the door from one address", async () => {
        const server = await WorldServer.open(await scratch(), { cost: CHEAP, awake: () => ({ stop() {} }), limits: { socketsPerPrefix: 3, waitingPerAddress: 2 } });

        await server.settings.change({ setAsideMinutes: 0 });
        await server.listen(0, "127.0.0.1");
        servers.push(server);

        const base = `http://127.0.0.1:${server.port}/api/v1`;
        const call = async (route, body, auth) => (await fetch(base + route, { method: "POST", headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) }, body: JSON.stringify(body) })).json();
        const made = await call("/worlds", { name: "Doormere", race: "human", seed: 3 }, `Key ${server.adminKey}`);
        const entered = await call("/enter", { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS });

        // Two waiting at the door: a third from the same address is refused
        const [one, two] = [await connect(server), await connect(server)];

        await assert.rejects(connect(server), "no third waiting");

        // One of them into the world: no longer waiting, so another may come to the door
        one.send(`enter ${made.world} ${entered.session}`);
        await until(() => one.line("entered"), "entered", ENTERING);

        const three = await connect(server);

        // Three from the one network now: no more, though only two wait
        await assert.rejects(connect(server), "no fourth from the network");

        // One gone: room for one again
        two.close();
        await until(() => two.closed !== null, "closed");
        await until(async () => {
            try {
                (await connect(server)).close();

                return true;
            } catch {
                return false;
            }
        }, "room again");
        one.close();
        three.close();
    });
});

describe("what a public world asks before a player first goes in (the scaling plan's 6B-4; server/access/age.js)", () => {
    it("asks the month and year they were born and their word on its rules, once; keeps a band alone; and keeps out one who answers under 13, for good", async () => {
        const server = await serve();
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Askmere", race: "human", seed: 3 } })).json;
        const other = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Homemere", race: "human", seed: 4 } })).json;
        const stored = server.worlds.get(made.world);
        const [wren, kit] = [newPlayerSecret(), newPlayerSecret()];
        const proof = (secret, name) => proofOf(secret, { server: server.identity.id, name });
        const enter = (secret, name, world = made) => server.call("POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proof(secret, name) } });
        const age = (body) => server.call("POST", "/players/age", { body });
        const year = new Date().getUTCFullYear();
        const idOf = (secret) => playerIdOf(publicKeyOf(secret));

        await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });

        // Not asked yet: refused at the door, saying so
        const asked = await enter(wren, "Wren");

        assert.deepEqual([asked.status, asked.json.error], [403, "ageAsked"]);
        assert.match(asked.json.message, /asks when you were born/);

        // (Being asked isn't a try that failed: more newcomers than an address's strikes meet it, and none is made to wait)
        for (let k = 0; k < 25; k++) {
            assert.equal((await enter(newPlayerSecret(), `Newcomer ${k}`)).json.error, "ageAsked");
        }

        assert.equal((await enter(wren, "Wren")).json.error, "ageAsked");

        // An answer needs who they are, a month and a year, and their word on the rules
        assert.deepEqual([(await age({ month: 6, year: year - 30, rules: true })).status, (await age({ player: proof(wren, "Wren"), month: 13, year: year - 30, rules: true })).json.error], [401, "born"]);
        assert.equal((await age({ player: proof(wren, "Wren"), month: 6, year: year + 1, rules: true })).json.error, "born");
        assert.equal((await age({ player: proof(wren, "Wren"), month: 6, year: year - 30 })).json.error, "rules");
        assert.equal(server.access.players.get(idOf(wren))?.ageBand ?? null, null, "nothing kept of any of those");

        // Answered: a band kept, and the day; in from then on, and never asked again
        assert.deepEqual((await age({ player: proof(wren, "Wren"), month: 6, year: year - 30, rules: true })).json, { asked: true });
        assert.deepEqual([server.access.players.get(idOf(wren)).ageBand, server.access.players.get(idOf(wren)).flags.rules], ["adult", new Date().toISOString().slice(0, 10)]);
        assert.equal((await enter(wren, "Wren")).status, 200);
        assert.deepEqual((await age({ player: proof(wren, "Wren"), month: 6, year: year - 5, rules: true })).json, { asked: true }, "(another answer changes nothing)");
        assert.equal(server.access.players.get(idOf(wren)).ageBand, "adult");
        assert.equal((await enter(wren, "Wren")).status, 200);

        // Under 13: told so, and kept out of the public world from then on, whatever they answer next
        const young = await age({ player: proof(kit, "Kit"), month: 6, year: year - 9, rules: true });

        assert.deepEqual([young.status, young.json.error], [403, "tooYoung"]);
        assert.match(young.json.message, /can't go into public worlds/);
        assert.equal(server.access.players.get(idOf(kit)).ageBand, "under13");
        assert.deepEqual([(await enter(kit, "Kit")).status, (await enter(kit, "Kit")).json.error], [403, "tooYoung"]);
        assert.equal((await age({ player: proof(kit, "Kit"), month: 6, year: year - 30, rules: true })).json.error, "tooYoung", "(remembered)");
        assert.equal((await enter(kit, "Kit")).json.error, "tooYoung");

        // A world that isn't public asks nothing of anyone
        assert.equal((await enter(kit, "Kit", other)).status, 200);
        assert.equal((await enter(newPlayerSecret(), "Ada", other)).status, 200);

        // Nothing of the month or the year is written anywhere
        await server.access.players.flush();
        assert.doesNotMatch(await readFile(path.join(server.root, "players.json"), "utf8"), new RegExp(`${year - 9}|${year - 30}|month|born`));
        assert.doesNotMatch(await readFile(path.join(server.root, "journal.log"), "utf8").catch(() => ""), new RegExp(`${year - 9}|born in`));
    });
});

describe("trust tiers in a public world (the scaling plan's 6B-9; server/access/trust.js, play.js)", () => {
    it("marks a player new till they've played two hours over two days with no report upheld of them, holds a new player's trade, and reads no tier in a world that isn't public", async () => {
        const server = await serve();
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Trustmere", race: "human", seed: 3 } })).json;
        const other = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Kinmere", race: "human", seed: 4 } })).json;
        const stored = server.worlds.get(made.world);
        const [ada, bryn] = [newPlayerSecret(), newPlayerSecret()];
        const proof = (secret, name) => proofOf(secret, { server: server.identity.id, name });
        const idOf = (secret) => playerIdOf(publicKeyOf(secret));
        const come = async (secret, name, world = made) => {
            if (world === made) {
                assert.equal((await server.call("POST", "/players/age", { body: { player: proof(secret, name), month: 6, year: 1990, rules: true } })).status, 200);
            }

            const entered = await server.call("POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proof(secret, name) } });

            assert.equal(entered.status, 200);

            return play(server, world.world, entered.json.session, { character: { hero: { ...HERO, name } } });
        };
        const placeOf = (secret, world = made) => [...server.play.places.values()].find((place) => place.world === world.world && place.identity === idOf(secret));

        await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });

        const [adaGame, brynGame] = [await come(ada, "Ada"), await come(bryn, "Bryn")];

        await until(() => adaGame.message("welcome") && brynGame.message("welcome"), "both welcomed", ENTERING);
        await until(async () => (await server.manage.players(made.world)).filter((one) => one.here).length === 2, "both in the world", ENTERING);
        assert.deepEqual([placeOf(ada).fresh, placeOf(bryn).fresh], [true, true], "new, both");

        // A new player's trade is held: whoever asked is told why (in lockstep, every game, to refuse it alike)
        const inWorld = (secret) => server.registry.entries.get(made.world).thread.state?.players.find((player) => player.player === placeOf(secret).player)?.id;

        await until(() => inWorld(ada) && inWorld(bryn), "their ids in the world", ENTERING);
        brynGame.say({ kind: "command", seq: 1, command: { type: "trade", with: inWorld(ada) } });
        await until(() => brynGame.heard('"tooNew"'), "the held trade told", ENTERING);

        // Ada's played two hours over two days: established, as the server next looks
        Object.assign(server.access.players.players[idOf(ada)], { minutes: 120, days: 2 });
        server.play.restand();
        assert.deepEqual([placeOf(ada).fresh, placeOf(bryn).fresh], [false, true]);

        // Still held: the one she's asked isn't
        adaGame.say({ kind: "command", seq: 1, command: { type: "trade", with: inWorld(bryn) } });
        await until(() => adaGame.heard('"tooNewThem"'), "held for who's asked", ENTERING);

        // A report of her upheld: new again for a while
        const report = server.playerReports.make({ world: made.world, by: { player: placeOf(bryn).player, identity: idOf(bryn), name: "Bryn" }, about: { player: placeOf(ada).player, identity: idOf(ada), name: "Ada" }, why: "cheating" });

        await server.playerReports.review(report.id, { by: "the admin", outcome: "upheld" });
        server.play.restand();
        assert.equal(placeOf(ada).fresh, true);

        // A world that isn't public reads no tier: nobody's new there
        const kin = await come(newPlayerSecret(), "Cole", other);

        await until(() => kin.message("welcome"), "welcomed", ENTERING);
        assert.equal([...server.play.places.values()].find((place) => place.world === other.world).fresh, false);

        for (const game of [adaGame, brynGame, kin]) {
            game.close();
        }
    });
});

describe("public worlds turned off (the scaling plan's 6B-13; server/manage.js changeSettings)", () => {
    it("sends everyone in a public world out at once, lets nobody into one (nor lists one) till they're on again, and leaves every other world alone", async () => {
        // (On as it ships: nothing's asked of a server for its public worlds to be open)
        const server = await serve();

        assert.equal(server.settings.get("publicWorlds"), true);

        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Shutmere", race: "human", seed: 3, settings: { listed: true } } })).json;
        const other = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Homemere", race: "human", seed: 4, settings: { listed: true } } })).json;
        const stored = server.worlds.get(made.world);
        const [ada, bryn] = [newPlayerSecret(), newPlayerSecret()];
        const proof = (secret, name) => proofOf(secret, { server: server.identity.id, name });
        const enter = (secret, name, world = made) => server.call("POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proof(secret, name) } });
        const listed = async () => (await server.call("GET", "/status")).json.worlds.map((world) => world.name).sort();
        const shown = async () => (await server.manage.overview()).public;

        await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });

        for (const [secret, name] of [[ada, "Ada"], [bryn, "Bryn"]]) {
            assert.equal((await server.call("POST", "/players/age", { body: { player: proof(secret, name), month: 6, year: 1990, rules: true } })).status, 200);
        }

        // On: Ada's in the public world, Bryn in the other; both listed; the page told how it stands
        const adaGame = await play(server, made.world, (await enter(ada, "Ada")).json.session, { character: { hero: { ...HERO, name: "Ada" } } });
        const brynGame = await play(server, other.world, (await enter(bryn, "Bryn", other)).json.session, { character: { hero: { ...HERO, name: "Bryn" } } });
        const held = (await enter(bryn, "Bryn")).json.session;

        await until(() => adaGame.message("welcome") && brynGame.message("welcome"), "both welcomed", ENTERING);
        assert.deepEqual(await listed(), ["Homemere", "Shutmere"]);

        const before = await shown();

        assert.deepEqual([before.on, before.ready, before.worlds, before.players], [true, false, 1, 1]);
        assert.ok(before.missing.length >= 3, "what public worlds still lack, said");

        // Off: Ada's sent out at once, saying why; Bryn plays on in a world that isn't public
        await server.manage.changeSettings({ publicWorlds: false }, { by: "the admin" });
        await until(() => adaGame.line("closed"), "sent out");
        assert.equal(adaGame.line("closed"), "closed public-off");
        brynGame.send("ping");
        await until(() => brynGame.line("pong"), "still there");
        assert.equal(brynGame.line("closed"), null);

        // Nobody into it, by a proof or by a session held from before; not listed; the other as ever
        const refused = await enter(ada, "Ada");

        assert.deepEqual([refused.status, refused.json.error], [403, "publicOff"]);
        assert.match(refused.json.message, /closed on this server for now/);

        const late = await connect(server);

        late.send(`enter ${made.world} ${held}`);
        await until(() => late.line("closed"), "refused at the socket");
        assert.equal(late.line("closed"), "closed public-off");
        assert.deepEqual(await listed(), ["Homemere"]);
        assert.equal((await enter(ada, "Ada", other)).status, 200);

        const after = await shown();

        assert.deepEqual([after.on, after.worlds, after.players], [false, 1, 0]);
        assert.match(await readFile(path.join(server.root, "journal.log"), "utf8"), /Public worlds turned off by the admin: 1 player was sent out/);

        // (Refused so isn't a try that failed: twenty-five of them, and nobody's made to wait)
        for (let k = 0; k < 25; k++) {
            assert.equal((await enter(ada, "Ada")).json.error, "publicOff");
        }

        // On again: in as before, her hero kept
        await server.manage.changeSettings({ publicWorlds: true }, { by: "the admin" });

        const back = await enter(ada, "Ada");

        assert.deepEqual([back.status, back.json.heroes.map((hero) => hero.name)], [200, ["Ada"]]);
        assert.deepEqual(await listed(), ["Homemere", "Shutmere"]);

        for (const game of [brynGame, late]) {
            game.close();
        }
    });
});

describe("the anomaly log in a public world (the scaling plan's 6B-14; server/access/anomalies.js, play.js)", () => {
    it("counts what a player in a public world does, opens a report of them as a count passes its threshold, and counts nothing in a world that isn't public", async () => {
        const { ANOMALY } = await import("../server/access/anomalies.js");
        const server = await serve();
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Countmere", race: "human", seed: 3 } })).json;
        const other = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Kinmere", race: "human", seed: 4 } })).json;
        const stored = server.worlds.get(made.world);
        const [ada, bryn] = [newPlayerSecret(), newPlayerSecret()];
        const proof = (secret, name) => proofOf(secret, { server: server.identity.id, name });
        const idOf = (secret) => playerIdOf(publicKeyOf(secret));
        const come = async (secret, name, world) => {
            const entered = await server.call("POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proof(secret, name) } });

            assert.equal(entered.status, 200);

            return play(server, world.world, entered.json.session, { character: { hero: { ...HERO, name } } });
        };
        const placeOf = (secret, world) => [...server.play.places.values()].find((place) => place.world === world.world && place.identity === idOf(secret));

        await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });
        assert.equal((await server.call("POST", "/players/age", { body: { player: proof(ada, "Ada"), month: 6, year: 1990, rules: true } })).status, 200);

        const [adaGame, brynGame] = [await come(ada, "Ada", made), await come(bryn, "Bryn", other)];

        await until(() => adaGame.message("welcome") && brynGame.message("welcome"), "both welcomed", ENTERING);
        await until(() => placeOf(ada, made) && placeOf(bryn, other), "both in", ENTERING);

        // The world's thread counts what's asked of it: told as she leaves, and kept in her hour
        for (let seq = 1; seq <= 12; seq++) {
            adaGame.say({ kind: "command", seq, command: { type: "stop" } });
            brynGame.say({ kind: "command", seq, command: { type: "stop" } });
        }

        await wait(500);

        const adaPeer = placeOf(ada, made).peer;

        // (What the thread would tell of far more than anyone does: a report of her, by the server, saying what it counted)
        assert.deepEqual(server.play.tallied(made.world, adaPeer, { kills: 10 }), []);
        assert.deepEqual(server.play.tallied(made.world, adaPeer, { kills: ANOMALY.kills }), [{ kind: "kills", count: ANOMALY.kills + 10, most: ANOMALY.kills }]);
        assert.deepEqual(server.play.tallied(made.world, adaPeer, { kills: 500 }), [], "once an hour");

        const [report] = server.playerReports.list().reports;

        assert.deepEqual([server.playerReports.list().reports.length, report.why, report.by.name, report.about.identity, report.note], [1, "cheating", "The server", idOf(ada), `Counted this hour: kills ${ANOMALY.kills + 10} (more than ${ANOMALY.kills}).`]);
        assert.equal(server.playerReports.isMuted(idOf(ada)), false, "nothing's done to her: a person reads it");

        // A world that isn't public counts nothing, whatever's told of it
        assert.deepEqual(server.play.tallied(other.world, placeOf(bryn, other).peer, { kills: ANOMALY.kills * 5 }), []);
        // (The world's own count of her commands, asked for now and not at its next minute)
        server.registry.entries.get(made.world).thread.tally();
        server.registry.entries.get(other.world).thread.tally();
        await until(async () => (await server.anomalies.of(idOf(ada)))[0]?.commands >= 12, "her commands counted", ENTERING);
        adaGame.close();
        brynGame.close();

        const [hour] = await server.anomalies.of(idOf(ada));

        assert.deepEqual([hour.world, hour.name, hour.kills, hour.over], [made.world, "Ada", ANOMALY.kills + 510, ["kills"]]);
        assert.deepEqual(await server.anomalies.of(idOf(bryn)), []);
        assert.equal(server.playerReports.list().reports.length, 1);

        // Hers to have, and to have let go of
        assert.equal((await server.call("POST", "/players/export", { body: { player: proof(ada, "Ada") } })).json.kept.play.length, 1);
        assert.equal((await server.call("POST", "/players/delete", { body: { player: proof(ada, "Ada"), confirm: "delete" } })).json.play, 1);
        assert.deepEqual(await server.anomalies.of(idOf(ada)), []);
    });
});

describe("beacons over the play socket (the scaling plan's 6A-7; server/beacons.js, play.js)", () => {
    it("takes none unless the server's setting is on and says so as a game comes in; then one a game, no sooner than half a minute apart, counted with nothing kept of who sent it", async () => {
        const { BEACON } = await import("../server/beacons.js");
        const server = await serve();
        const made = (await server.call("POST", "/worlds", { auth: `Key ${server.adminKey}`, body: { name: "Beaconsfield", race: "human", seed: 5 } })).json;
        const beacon = { frame: { p50: 16.7, p95: 24, p99: 48 }, memory: "under512", rtt: 40, errors: 2, build: "b1f2c3", device: "phone" };
        const taken = () => parseText(server.metrics.registry.text()).pellagos_client_beacons_total?.samples.reduce((sum, sample) => sum + sample.value, 0) ?? 0;
        const linked = () => [...server.play.places.values()].find((place) => place.world === made.world);

        // Off as shipped: a game's told nothing of beacons, and one sent all the same is let go of, its link kept
        const first = await server.call("POST", "/enter", { body: { world: made.world, key: made.ownerKey, net: NET_VERSION, speaks: SPEAKS } });

        assert.deepEqual([first.status, "beacons" in first.json], [200, false]);

        const game = await play(server, made.world, first.json.session);

        await until(() => game.message("welcome"), "welcomed", ENTERING);
        game.send(`beacon\n${JSON.stringify(beacon)}`);
        game.send("ping");
        await until(() => game.line("pong"), "still linked");
        assert.equal(taken(), 0);

        // Turned on: said to a game as it comes in, and its beacon counted
        await server.settings.change({ clientBeacons: true });
        assert.equal((await server.call("POST", "/enter", { body: { world: made.world, ticket: first.json.ticket, net: NET_VERSION, speaks: SPEAKS } })).json.beacons, true);
        game.send(`beacon\n${JSON.stringify(beacon)}`);
        await until(() => taken() === 1, "the beacon counted");

        const text = server.metrics.registry.text();
        const client = text.split("\n").filter((line) => line.startsWith("pellagos_client_"));

        assert.ok(client.some((line) => line.startsWith("pellagos_client_errors_total{build=\"b1f2c3\"} 2")));
        assert.ok(!client.some((line) => line.includes(made.world) || line.includes(first.json.player) || line.includes("127.0.0.1")), "(no world, player or address)");

        // Another at once is too soon; what isn't a beacon is passed over; neither closes the link
        game.send(`beacon\n${JSON.stringify(beacon)}`);
        game.send("beacon\n{not json");
        game.send(`beacon\n${JSON.stringify({ ...beacon, device: "fridge" })}`);
        game.send("beacon");
        game.say({ kind: "command", seq: 1, command: { type: "stop" } });
        await new Promise((resolve) => setTimeout(resolve, 200));
        assert.equal(taken(), 1);
        assert.ok(linked().socket, "(still in the world)");

        // Half a minute on, the next is taken
        linked().beaconAt -= BEACON.leastMs;
        game.send(`beacon\n${JSON.stringify({ ...beacon, errors: 0 })}`);
        await until(() => taken() === 2, "the next beacon counted");

        // Turned off again: none taken
        await server.settings.change({ clientBeacons: false });
        linked().beaconAt -= BEACON.leastMs;
        game.send(`beacon\n${JSON.stringify(beacon)}`);
        await new Promise((resolve) => setTimeout(resolve, 200));
        assert.equal(taken(), 2);

        game.close();
        await until(() => server.registry.lifeOf(made.world).life === "stored", "set aside");
    });
});

describe("a trade kept whole (the scaling plan's 6D-3; server/world-worker.js, storage/store.js)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    // A server keeping its worlds in its database too (it takes effect as it starts), a world
    // on it, and two players in it by heroes it keeps: Ada with 60 gold, Bryn with 5
    async function trading(name) {
        const work = await scratch();
        const first = await WorldServer.open(work, { cost: CHEAP, awake: () => ({ stop() {} }) });

        await first.settings.change({ storage: "both" });
        await first.close();

        const server = await serve({}, work);
        // (Made by the server itself: its admin key's told once only, as it first starts)
        const made = await server.createWorld({ name, race: "human", seed: 3 });
        const stored = server.worlds.get(made.world);
        const players = [];

        assert.equal(stored.store.kind, "both");

        for (const [hero, gold] of [["Ada", 60], ["Bryn", 5]]) {
            const entered = (await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } })).json;

            await stored.store.characters.keep(entered.player, { hero: { ...HERO, name: hero }, progress: { gold } }, { slot: 1 });
            players.push({ ...entered, name: hero });
        }

        const enter = async (one) => {
            const again = (await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: made.world, key: made.playerKey, ticket: one.ticket } })).json;

            assert.deepEqual(again.heroes.map((hero) => hero.name), [one.name]);
            one.game = await play(server, made.world, again.session, { hero: 1 });
            one.id = one.game.message("welcome").id;
            one.seq = 0;
            // (A command, and the world's word that it's had it: each in its own step, in the order given)
            one.does = async (command) => {
                const { game } = one;
                const seq = ++one.seq;

                game.say({ kind: "command", seq, command });
                await until(() => game.had(seq) || game.line("closed"), `${one.name}'s ${command.type} to be had`);
            };
        };

        for (const one of players) {
            await enter(one);
        }

        await until(() => server.registry.lifeOf(made.world).state?.running, "the clock to run");

        const database = databaseAt(path.join(work, DATABASE_FILE));
        const gold = async (from, one) => (from === "rows" ? JSON.parse(database.heroRead(made.world, one.player, 1).record).character : (await stored.store.heroes.files.read(one.player, 1)).character).progress.gold;
        const [ada, bryn] = players;
        // (Ada gives Bryn 25 gold for nothing: asked, taken, offered, and agreed by both)
        const trade = async () => {
            await ada.does({ type: "trade", with: bryn.id });
            await bryn.does({ type: "trade", with: ada.id });
            await ada.does({ type: "offer", gold: 25, items: [] });
            await ada.does({ type: "agree", rev: 1 });
            await bryn.does({ type: "agree", rev: 1 });
        };

        // (Its ledger's rows of what was kept: not its marks of saves, nor of what it undid)
        const rows = (kind = null) => database.ledgerSince(made.world).filter(({ entry }) => (kind ? entry.kind === kind : !["save", "undone"].includes(entry.kind)));

        return { server, world: made.world, stored, database, ada, bryn, gold, trade, enter, rows, journal: () => readFile(path.join(stored.folder, JOURNAL), "utf8") };
    }

    it("keeps both traders and a row of what changed hands as the trade's made, they still in the world; and a world that then stops dead opens again from its save with neither half of it", async () => {
        const { server, world, stored, ada, bryn, gold, trade, enter, rows, journal } = await trading("Tradewick");

        // (A save with both in it as they came: what the world would open again from; marked in its ledger)
        await server.manage.save(world);
        assert.deepEqual([rows(), rows("save").length > 0, await gold("rows", ada), await gold("rows", bryn)], [[], true, 60, 5]);
        // (And its supply counted as it was saved: all its gold, on /metrics. The plan's 6D-4; supply.js)
        await until(() => (parseText(server.metrics.registry.text()).pellagos_world_gold?.samples ?? []).some((sample) => sample.labels.world === world && sample.value === 65), "its gold counted");
        assert.equal(server.supplies.latest(world).heroes, 2);
        await trade();
        await until(() => rows().length, "the trade in the ledger");

        const [row] = rows();

        assert.match(row.key, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
        assert.deepEqual([row.entry.kind, row.entry.from, row.entry.to, row.entry.given[ada.id], row.entry.given[bryn.id]], ["trade", ada.id, bryn.id, { gold: 25, items: [] }, { gold: 0, items: [] }]);
        assert.deepEqual(row.entry.heroes, [{ player: ada.player, slot: 1 }, { player: bryn.player, slot: 1 }]);
        assert.ok(Number.isFinite(row.entry.worldTime));
        // (Both, at once with it: neither's left, and no save's been made since)
        assert.deepEqual([await gold("rows", ada), await gold("rows", bryn)], [35, 30]);
        assert.equal(server.registry.lifeOf(world).state.players.length, 2);
        await until(async () => (await gold("files", ada)) === 35 && (await gold("files", bryn)) === 30, "their files written after");

        // Stopped dead (its thread gone, nothing saved, nobody kept as they left): both told
        await server.registry.entries.get(world).thread.thread.terminate();
        await until(() => ada.game.line("closed") && bryn.game.line("closed"), "both told");
        assert.deepEqual([ada.game.line("closed"), bryn.game.line("closed"), server.registry.lifeOf(world).life], ["closed broken", "closed broken", "stored"]);

        // Opened again from its save, made before the trade: the trade's undone with the world,
        // both halves of it, and each is as the save has them. Nothing's had twice, nor lost by one alone
        await enter(ada);
        await until(async () => /Opened from a save made before the last thing its ledger kept: 2 heroes were put back to how that save had each/.test(await journal()), "the journal's word of it");
        assert.deepEqual([await gold("rows", ada), await gold("rows", bryn), await gold("files", bryn)], [60, 5, 5]);
        await enter(bryn);
        await server.manage.setAside(world);
        assert.deepEqual([await gold("rows", ada), await gold("rows", bryn), await gold("files", ada), await gold("files", bryn)], [60, 5, 60, 5], "65 gold between them, as there always was");
        assert.deepEqual([rows("trade").length, rows("undone").length, rows("leave").length], [1, 1, 2]);
        assert.equal(stored.store.kind, "both");

        // And a trade the world saved after is in its save: stopped dead then, it stands
        await enter(ada);
        await enter(bryn);
        await until(() => server.registry.lifeOf(world).state?.running, "the clock to run");
        await trade();
        await until(() => rows("trade").length === 2, "the second trade in the ledger");
        await server.manage.save(world);
        await server.registry.entries.get(world).thread.thread.terminate();
        await until(() => server.registry.lifeOf(world).life === "stored", "stored again");
        await enter(ada);
        await enter(bryn);
        await server.manage.setAside(world);
        assert.deepEqual([await gold("rows", ada), await gold("rows", bryn), rows("undone").length], [35, 30, 1]);
    });

    it("stops the world where a trade can't be kept: nobody told it was made, its journal told why, and both as they were", async () => {
        const { server, world, database, ada, bryn, gold, trade, rows, journal } = await trading("Stopwick");

        await server.manage.save(world);
        // (The database's ledger out of reach, as a full disk or a spoilt file would leave it)
        database.db.exec("ALTER TABLE ledger RENAME TO ledger_away");
        await trade();
        await until(() => ada.game.line("closed") && bryn.game.line("closed"), "both told the world's stopped");
        database.db.exec("ALTER TABLE ledger_away RENAME TO ledger");
        assert.deepEqual([ada.game.line("closed"), bryn.game.line("closed"), server.registry.lifeOf(world).life], ["closed broken", "closed broken", "stored"]);
        assert.match(await journal(), /A trade couldn't be kept \(.*\): the world's stopped here, to be opened again as it last saved\./);
        await until(async () => /Its thread ended unexpectedly \(code 1\): stored, from its last save\./.test(await journal()), "the server's own word of it");
        // (Neither half kept, anywhere; and neither was told the trade was done)
        assert.deepEqual([rows(), await gold("rows", ada), await gold("rows", bryn), await gold("files", ada), await gold("files", bryn)], [[], 60, 5, 60, 5]);

        for (const one of [ada, bryn]) {
            assert.ok(!one.game.messages.some((message) => JSON.stringify(message).includes('"change":"done"')), "no word of a trade done");
        }
    });

    it("puts a world back to an older save of itself with its heroes as that save had them: a trade made since goes back with it, both halves", async () => {
        const { server, world, ada, bryn, gold, trade, enter, rows, journal } = await trading("Backwick");

        // (A save with both in it before the trade; the trade; and the world saved again after it)
        await server.manage.save(world);

        const before = (await server.manage.backups(world)).find((one) => one.id === "now").when;

        await trade();
        await until(() => rows().length, "the trade in the ledger");
        await server.manage.setAside(world);
        assert.deepEqual([await gold("rows", ada), await gold("rows", bryn)], [35, 30]);

        const older = (await server.manage.backups(world)).find((one) => one.kind === "autosave" && one.id !== "now" && one.when === before);

        assert.ok(older, "the save from before the trade is still among its autosaves");
        await server.manage.restore(world, older.id, { by: "a test" });
        // (Both went back with the world, in the database and in their files)
        assert.deepEqual([await gold("rows", ada), await gold("rows", bryn), await gold("files", ada), await gold("files", bryn)], [60, 5, 60, 5]);
        assert.match(await journal(), /Restored from .* by a test: .* 2 heroes kept since that save went back with it\./);

        // Opened from it: both in the world as it has them, and nothing more to undo
        await enter(ada);
        await enter(bryn);
        await server.manage.setAside(world);
        assert.deepEqual([await gold("rows", ada), await gold("rows", bryn), await gold("files", ada), await gold("files", bryn), rows("undone").length], [60, 5, 60, 5, 1]);
    });

    it("takes no new trade while the world's trading is off (its own setting, changed as it runs), and takes them again once it's on", async () => {
        const { server, world, ada, bryn, gold, trade, rows } = await trading("Shutwick");
        const heldOff = (one) => one.game.heard('"tradingOff"');

        assert.equal(server.worlds.get(world).meta.settings.trading, true, "on, as every world is unless it says");
        await server.manage.change(world, { settings: { trading: false } }, { by: "a test" });
        await trade();
        await until(() => heldOff(ada) && heldOff(bryn), "each told the trade they asked for was held");
        assert.deepEqual([rows(), await gold("rows", ada), await gold("rows", bryn)], [[], 60, 5]);

        await server.manage.change(world, { settings: { trading: true } }, { by: "a test" });
        await trade();
        await until(() => rows().length, "the trade in the ledger");
        assert.deepEqual([await gold("rows", ada), await gold("rows", bryn)], [35, 30]);
        await assert.rejects(server.manage.change(world, { settings: { trading: "sometimes" } }), /trading must be true or false/);
    });

    it("gives one who leaves and comes straight back the hero just kept; and takes a hero home only as the world's own save has them", async () => {
        const { server, world, ada, bryn, gold, trade, enter, rows } = await trading("Racewick");

        await server.manage.save(world);
        await trade();
        await until(() => rows("trade").length, "the trade in the ledger");
        // (Gone, and back before her hero's file can have been written: the one just kept all the same)
        ada.game.close();
        await enter(ada);
        await until(() => rows("leave").length, "her leaving in the ledger");
        assert.equal(await gold("rows", ada), 35);

        // Ada leaves and takes her hero home, the world going: saved first, so her leaving's in
        // its save; and stopped dead after, Bryn's as that save has him, the gold as it was
        ada.game.close();
        await until(() => rows("leave").length === 2, "her leaving again");

        const saves = rows("save").length;
        const home = await server.manage.takeHome(world, ada.player, 1);

        assert.ok(rows("save").length > saves, "saved before she was let go");
        assert.match(home.text, /"gold":35/);
        await server.registry.entries.get(world).thread.thread.terminate();
        await until(() => server.registry.lifeOf(world).life === "stored", "stored again");
        await enter(bryn);
        await server.manage.setAside(world);
        assert.deepEqual([await gold("rows", bryn), rows("undone").length], [30, 0]);
        assert.equal(server.worlds.get(world).store.database.heroRead(world, ada.player, 1), null, "hers is out of the world for good");
    });

    it("puts a hero made new since the save back to how the world first made them, with all a hero's made with, not gone and not empty-handed", async () => {
        const work = await scratch();
        const first = await WorldServer.open(work, { cost: CHEAP, awake: () => ({ stop() {} }) });

        await first.settings.change({ storage: "both" });
        await first.close();

        const server = await serve({}, work);
        const made = await server.createWorld({ name: "Newwick", race: "human", seed: 3 });
        const database = databaseAt(path.join(work, DATABASE_FILE));
        const kept = (one) => JSON.parse(database.heroRead(made.world, one.player, 1)?.record ?? "null");
        const players = [];

        // (Two who make their heroes here, now: nothing's kept of either yet)
        for (const name of ["Ada", "Bryn"]) {
            const entered = (await server.call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS } })).json;
            const game = await play(server, made.world, entered.session, { hero: "new", character: { hero: { ...HERO, name } } });
            const one = { ...entered, name, game, id: game.message("welcome").id, seq: 0 };

            one.does = async (command) => {
                const seq = ++one.seq;

                game.say({ kind: "command", seq, command });
                await until(() => game.had(seq) || game.line("closed"), `${name}'s ${command.type} to be had`);
            };
            players.push(one);
        }

        const [ada, bryn] = players;

        await until(() => server.registry.lifeOf(made.world).state?.running, "the clock to run");
        assert.deepEqual([kept(ada), kept(bryn)], [null, null]);
        await ada.does({ type: "trade", with: bryn.id });
        await bryn.does({ type: "trade", with: ada.id });
        await ada.does({ type: "offer", gold: 5, items: [] });
        await ada.does({ type: "agree", rev: 1 });
        await bryn.does({ type: "agree", rev: 1 });
        await until(() => kept(ada), "the trade kept");
        assert.deepEqual([kept(ada).character.progress.gold, kept(bryn).character.progress.gold], [15, 25]);

        // Stopped dead before any save has them: opened again, each is as the world first made
        // them (a hero's 20 gold, where they stood), theirs to come back as
        await server.registry.entries.get(made.world).thread.thread.terminate();
        await until(() => server.registry.lifeOf(made.world).life === "stored", "stored again");

        // (And stopped before her hero's file was written, as it can be: the trade's in the
        // database at once, its files after. She's listed all the same, her file made sure of
        // as she asks, not missing till the world's next opened)
        const file = path.join(work, "worlds", made.world, "heroes", ada.player, "1.json");

        await rm(file, { force: true });

        const again = (await server.call("POST", "/enter", { body: { speaks: SPEAKS, world: made.world, key: made.playerKey, ticket: ada.ticket } })).json;

        assert.deepEqual(again.heroes.map((hero) => hero.name), ["Ada"]);
        assert.equal(JSON.parse(await readFile(file, "utf8")).character.progress.gold, 15, "(as the database had her, till the world's opened and its ledger undone)");

        const back = await play(server, made.world, again.session, { hero: 1 });

        assert.ok(back.message("welcome"), JSON.stringify(back.message("refused")));
        await until(() => kept(bryn)?.character.progress.gold === 20, "Bryn's put back");
        assert.deepEqual([kept(ada).character.progress.gold, kept(bryn).character.progress.gold, kept(bryn).character.hero.name, Number.isFinite(kept(bryn).character.place?.x)], [20, 20, "Bryn", true]);
        assert.equal((await server.worlds.get(made.world).store.characters.holdings()).gold, 40);
    });
});

describe("where a world's views are made (the server's feedThread setting; the scaling plan's 4-12)", () => {
    it("is a thread of their own as it ships (the owner's ruling, 30 December 2026); set to the world's own, a world started after takes it, and one going already is as it was", async () => {
        const server = await serve();

        assert.equal(server.settings.get("feedThread"), "own");

        const first = await server.createWorld({ name: "Onewick", race: "human", seed: 3 });

        await server.manage.start(first.world);
        await until(() => server.registry.lifeOf(first.world).state?.feedThread, "its thread to say where its views are made");
        assert.equal(server.registry.lifeOf(first.world).state.feedThread, "own");

        assert.equal((await server.settings.change({ feedThread: "shared" })).ok, false, "(only what it knows of)");
        assert.equal((await server.settings.change({ feedThread: "world" })).ok, true);

        const second = await server.createWorld({ name: "Twowick", race: "human", seed: 4 });

        await server.manage.start(second.world);
        await until(() => server.registry.lifeOf(second.world).state?.feedThread, "its thread to say where its views are made");
        assert.equal(server.registry.lifeOf(second.world).state.feedThread, "world");
        assert.equal(server.registry.lifeOf(first.world).state.feedThread, "own", "(one going already is as it was till it's next started)");

        // (And set aside with its feed's thread running: closed as any world)
        await server.manage.setAside(first.world);
    });
});

describe("a game still loading, first into a world played by views", () => {
    for (const feedThread of ["own", "world"]) {
        it(`is sent its first frame at once, the world stopped again till it's ready (its views made on ${feedThread === "own" ? "a thread of their own" : "the world's own thread"})`, async () => {
            const server = await serve({ feedThread });
            const made = await server.createWorld({ name: "Firstwick", race: "human", seed: 3, settings: { open: true } });
            const entered = await server.call("POST", "/enter", { body: { world: made.world, net: NET_VERSION, speaks: SPEAKS, key: made.playerKey } });
            const game = await connect(server);
            const time = () => server.registry.lifeOf(made.world).state?.worldTime;

            game.viewed = true;
            game.send(`enter ${made.world} ${entered.json.session}`);
            await until(() => game.line("entered"), "entered", ENTERING);
            game.say({ kind: "hello", version: NET_VERSION, mode: VIEW_MODE, speaks: SPEAKS, character: { hero: HERO }, hero: "new" });
            await until(() => game.message("welcome") || game.message("refused"), "welcome", ENTERING);
            assert.equal(game.message("welcome")?.mode, VIEW_MODE);

            // (A game's made on its first frame, and is ready only once it's made: it waits for that
            // frame while the world has no one ready. It was a minute, WORKER.loading, each waiting
            // on the other)
            const since = Date.now();

            await until(() => game.frames.length > 0, "its first frame", 20000);
            assert.ok(Date.now() - since < 20000);

            // (And no more: the world doesn't go on round a hero no one's playing yet)
            await until(() => server.registry.lifeOf(made.world).state?.running === false, "the world stopped");
            // (What its last step or two had on their way from the feed's thread come)
            await wait(500);

            const [frames, stopped] = [game.frames.length, time()];

            assert.ok(frames < 20, `${frames} frames`);
            await wait(2500);
            assert.deepEqual([game.frames.length, time()], [frames, stopped], "stopped as it was");

            // (Told its view from nothing while it loads, as its link's come back: a first frame again)
            game.say({ kind: "again" });
            await until(() => game.message("viewed") && game.frames.length > frames, "its first frame again", 20000);
            await until(() => server.registry.lifeOf(made.world).state?.running === false, "the world stopped again");

            // (Ready: the world goes on)
            const before = game.frames.length;

            game.say({ kind: "ready" });
            await until(() => game.frames.length > before + 20, "the world going on");
            game.close();
        });
    }
});

describe("how a world's summary and arrivals are paced (the server's feedPace setting; core/viewfeed.js PACE)", () => {
    it("is held to the second as it ships (the owner's ruling, 25 December 2026); set to a frame's worth a frame, a world started after takes it, and one going already is as it was", async () => {
        const server = await serve();

        assert.equal(server.settings.get("feedPace"), "second");

        const first = await server.createWorld({ name: "Onewick", race: "human", seed: 3 });

        await server.manage.start(first.world);
        await until(() => server.registry.lifeOf(first.world).state?.feedPace, "its thread to say how it's paced");
        assert.equal(server.registry.lifeOf(first.world).state.feedPace, "second");

        assert.equal((await server.settings.change({ feedPace: "minute" })).ok, false, "(only what it knows of)");
        assert.equal((await server.settings.change({ feedPace: "frame" })).ok, true);

        const second = await server.createWorld({ name: "Twowick", race: "human", seed: 4 });

        await server.manage.start(second.world);
        await until(() => server.registry.lifeOf(second.world).state?.feedPace, "its thread to say how it's paced");
        assert.equal(server.registry.lifeOf(second.world).state.feedPace, "frame");
        assert.equal(server.registry.lifeOf(first.world).state.feedPace, "second", "(one going already is as it was till it's next started)");
    });
});

describe("how often a world's saved (the server's saveEvery setting; the scaling plan's 6D-7)", () => {
    it("is each war turn as it ships; set to twice a turn, a world started after takes it; and each save's hold on the world's thread is in its metrics", async () => {
        const server = await serve();

        assert.equal(server.settings.get("saveEvery"), "turn");

        const first = await server.createWorld({ name: "Onewick", race: "human", seed: 3 });

        await server.manage.start(first.world);
        await until(() => server.registry.lifeOf(first.world).state?.saveEvery, "its thread to say how it's saved");
        assert.equal(server.registry.lifeOf(first.world).state.saveEvery, "turn");

        assert.equal((await server.settings.change({ saveEvery: "hourly" })).ok, false, "(only what it knows of)");
        assert.equal((await server.settings.change({ saveEvery: "half-turn" })).ok, true);

        const second = await server.createWorld({ name: "Twowick", race: "human", seed: 4 });

        await server.manage.start(second.world);
        await until(() => server.registry.lifeOf(second.world).state?.saveEvery, "its thread to say how it's saved");
        assert.equal(server.registry.lifeOf(second.world).state.saveEvery, "half-turn");
        assert.equal(server.registry.lifeOf(first.world).state.saveEvery, "turn", "(one going already is as it was till it's next started)");

        // (A save, and how long it held the thread: counted with the world's other times)
        const held = () => server.metrics.registry.text().match(new RegExp(`pellagos_world_save_step_seconds_count\\{world="${second.world}"\\} (\\d+)`))?.[1];

        assert.equal((await server.registry.entries.get(second.world).thread.save("saved for the test")).ok, true);
        await until(() => Number(held()) >= 1, "the save's hold on its thread to be counted");
    });
});

