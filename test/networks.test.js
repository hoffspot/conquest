// The networks a ban closes to newcomers, and how many newcomers an address brings in a day
// (generated/multiplayer_scaling_plan.md 6B-10; server/access/networks.js), by a clock the tests
// move; and the same at a server's door, its visitors taken to be the internet's.

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { NET_VERSION, SPEAKS } from "../client/js/core/netplay.js";
import { newPlayerSecret, playerIdOf, proofOf, publicKeyOf } from "../client/js/core/player.js";
import { NETWORKS, NETWORKS_FILE, Networks } from "../server/access/networks.js";
import { WorldServer } from "../server/world-server.js";
import { fakeTailscale } from "./fake-tailscale.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;
const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });
const NAME = "studio-mac.tail1234.ts.net";
const folders = [];
const servers = [];

async function scratch() {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-networks-"));

    folders.push(folder);

    return folder;
}

after(async () => {
    await Promise.all(servers.map((server) => server.close()));
    await Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true })));
});

describe("networks (server/access/networks.js)", () => {
    it("closes a banned player's network to newcomers for a day, remembers it a week, and lets go of it then", async () => {
        const time = { now: Date.parse("2026-11-29T12:00:00Z") };
        const root = await scratch();
        const networks = await Networks.open(root, { clock: () => time.now });

        assert.deepEqual(NETWORKS, { banHours: 24, recentDays: 7, muteHours: 24, newcomersADay: 3 });
        assert.equal(networks.closed("203.0.113.7"), null);
        assert.equal(networks.ban(null, "ada"), null, "(one who only ever came from home: no network closed)");
        assert.deepEqual(networks.ban("203.0.113.7", "ada"), { prefix: "203.0.113.0/24", at: time.now, identity: "ada" });

        // The whole network, and no other; IPv6 by its /64
        assert.equal(networks.closed("203.0.113.200").identity, "ada");
        assert.equal(networks.closed("203.0.114.7"), null);
        networks.ban("2001:db8:12:3400::1", "bryn");
        assert.equal(networks.closed("2001:db8:12:3400:ffff::9").identity, "bryn");
        assert.equal(networks.closed("2001:db8:12:3401::1"), null);

        // A day on: open again, and still lately banned; a week on, neither
        time.now += NETWORKS.banHours * HOUR;
        assert.equal(networks.closed("203.0.113.200"), null);
        assert.equal(networks.recent("203.0.113.200").identity, "ada");
        time.now += (NETWORKS.recentDays - 1) * DAY;
        assert.equal(networks.recent("203.0.113.200"), null);

        // Banned again, then the ban lifted: as any other network
        networks.ban("203.0.113.7", "ada");
        assert.equal(networks.lift("ada"), true);
        assert.deepEqual([networks.closed("203.0.113.7"), networks.recent("203.0.113.7"), networks.lift("ada")], [null, null, false]);

        // Written, read back, and nothing older than it need be kept
        networks.ban("198.51.100.4", "cole");
        await networks.flush();

        const written = JSON.parse(await readFile(path.join(root, NETWORKS_FILE), "utf8"));

        assert.deepEqual(written.bans, [{ prefix: "198.51.100.0/24", at: time.now, identity: "cole" }], "(the old ones gone; a prefix, never the address)");
        assert.equal((await Networks.open(root, { clock: () => time.now })).closed("198.51.100.99").identity, "cole");
        time.now += NETWORKS.recentDays * DAY;
        assert.deepEqual((await Networks.open(root, { clock: () => time.now })).bans, []);
    });

    it("counts the new identities met from one address in a day", async () => {
        const time = { now: Date.parse("2026-11-29T12:00:00Z") };
        const networks = await Networks.open(await scratch(), { clock: () => time.now });

        networks.met("203.0.113.7");
        time.now += HOUR;
        networks.met("203.0.113.7");
        networks.met("203.0.113.8");
        networks.met(null);
        assert.deepEqual([networks.newcomersFrom("203.0.113.7"), networks.newcomersFrom("203.0.113.8"), networks.newcomersFrom("203.0.113.9")], [2, 1, 0], "(by the address, not its network)");
        time.now += DAY - HOUR;
        assert.equal(networks.newcomersFrom("203.0.113.7"), 1, "the first is a day old");
        time.now += HOUR;
        assert.equal(networks.newcomersFrom("203.0.113.7"), 0);
    });
});

describe("a public world's door, for visitors from the internet (server/api.js, access/moderation.js)", () => {
    it("meets three new players from one address in a day; a ban closes the banned player's network to newcomers, and one new from it within a week starts muted", async () => {
        const time = { now: Date.parse("2026-11-29T12:00:00Z") };
        // (Through the tunnel listener, as the funnel's tests come: everything's the internet's,
        // from the address its front says)
        const server = await WorldServer.open(await scratch(), { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: { run: fakeTailscale() }, tunnelPort: 0, home: () => false, clock: () => time.now });

        await server.settings.change({ setAsideMinutes: 0, internet: true, funnel: true });
        await server.listen(0, "127.0.0.1");
        servers.push(server);

        const call = (route, body, from = "203.0.113.7") =>
            new Promise((resolve, reject) => {
                const asked = http.request({ host: "127.0.0.1", port: server.tunnelPort, path: `/api/v1${route}`, method: "POST", agent: false, headers: { Host: NAME, "X-Forwarded-For": from, "Content-Type": "application/json" } }, (response) => {
                    const parts = [];

                    response.on("data", (part) => parts.push(part));
                    response.on("end", () => resolve({ status: response.statusCode, json: JSON.parse(Buffer.concat(parts).toString("utf8")) }));
                });

                asked.on("error", reject);
                asked.end(JSON.stringify(body));
            });
        const made = await server.createWorld({ name: "Netmere", seed: 5, race: "human", characters: "own", settings: { open: true } });
        const stored = server.worlds.get(made.world);

        await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });

        // (Each proof by the server's clock, a second on from the last: a proof's good once)
        const proof = (secret, name) => proofOf(secret, { server: server.identity.id, name, at: new Date((time.now += 1000)).toISOString() });
        const idOf = (secret) => playerIdOf(publicKeyOf(secret));
        const age = (secret, name, from) => call("/players/age", { player: proof(secret, name), month: 6, year: 1990, rules: true }, from);
        const enter = (secret, name, from) => call("/enter", { world: made.world, net: NET_VERSION, speaks: SPEAKS, player: proof(secret, name) }, from);
        const [ada, bryn, cole, dana, eve, finn] = Array.from({ length: 6 }, () => newPlayerSecret());

        // Three new in a day from the one address; the fourth told to come back tomorrow, and nothing kept of them
        for (const [secret, name] of [[ada, "Ada"], [bryn, "Bryn"], [cole, "Cole"]]) {
            assert.deepEqual((await age(secret, name)).json, { asked: true }, name);
        }

        const many = await age(dana, "Dana");

        assert.deepEqual([many.status, many.json.error], [429, "manyNew"]);
        assert.match(many.json.message, /Try again tomorrow/);
        assert.equal(server.access.players.get(idOf(dana)), null);
        assert.deepEqual((await age(ada, "Ada")).json, { asked: true }, "(one it knows isn't new)");
        time.now += DAY;
        assert.deepEqual((await age(dana, "Dana")).json, { asked: true }, "a day on");

        // Ada in the world, then banned from the server: her network closed to newcomers
        assert.equal((await enter(ada, "Ada")).status, 200);
        assert.equal((await enter(bryn, "Bryn")).status, 200);
        await server.moderation.act("ban", { identity: idOf(ada), for: "day", reason: "abuse" }, { by: "the admin" });
        assert.equal(server.networks.closed("203.0.113.7").identity, idOf(ada));
        assert.equal((await enter(ada, "Ada")).json.error, "banished");

        // (From another address of the same network; one from another network comes as ever)
        const closed = await age(eve, "Eve", "203.0.113.99");

        assert.deepEqual([closed.status, closed.json.error], [403, "network"]);
        assert.equal(server.access.players.get(idOf(eve)), null);
        assert.deepEqual((await age(newPlayerSecret(), "Gil", "198.51.100.20")).json, { asked: true });
        // (Those it knew before the ban come and go as ever)
        assert.equal((await enter(bryn, "Bryn")).status, 200);
        assert.equal((await enter(cole, "Cole")).status, 200);

        // A day on: open to newcomers again, and one new from it starts muted, with a line in the audit log
        time.now += NETWORKS.banHours * HOUR;
        assert.deepEqual((await age(eve, "Eve", "203.0.113.99")).json, { asked: true });
        assert.equal(server.access.players.isMuted(idOf(eve)), true);
        assert.equal(server.access.players.get(idOf(eve)).standing.muted.by, "the server");

        const line = server.audit.lines.at(-1);

        assert.deepEqual([line.by, line.action, line.target.identity, line.reason], ["the server", "mute", idOf(eve), "New, from a network someone was lately banned from"]);
        assert.equal((await enter(eve, "Eve", "203.0.113.99")).status, 200, "(muted, not kept out)");
        time.now += NETWORKS.muteHours * HOUR;
        assert.equal(server.access.players.isMuted(idOf(eve)), false, "for a day");

        // A week after the ban: a newcomer from there is as any other
        time.now += NETWORKS.recentDays * DAY;
        assert.deepEqual((await age(finn, "Finn")).json, { asked: true });
        assert.equal(server.access.players.isMuted(idOf(finn)), false);
    });
});
