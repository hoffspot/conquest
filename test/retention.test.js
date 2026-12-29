// The retention job, and a player's own export and deletion (generated/multiplayer_scaling_plan.md
// 6B-11; server/retention.js, server/access/personal.js): what's past its time let go of and
// nothing newer touched, by a clock the tests move; and everything kept of a player given to
// them, then let go of, by their own identity's proof.

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { NET_VERSION, SPEAKS } from "../client/js/core/netplay.js";
import { newPlayerSecret, playerIdOf, proofOf, publicKeyOf } from "../client/js/core/player.js";
import { publicReady } from "../server/access/cap.js";
import { RETENTION } from "../server/retention.js";
import { WorldServer } from "../server/world-server.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;
const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });
const folders = [];
const servers = [];

after(async () => {
    await Promise.all(servers.map((server) => server.close()));
    await Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true })));
});

// A world server on loopback, by a clock the test moves: { server, time, call, proof }
async function serve() {
    const time = { now: Date.parse("2026-11-29T12:00:00Z") };
    const root = await mkdtemp(path.join(os.tmpdir(), "pellagos-retention-"));

    folders.push(root);

    const server = await WorldServer.open(root, { cost: CHEAP, awake: () => ({ stop() {} }), clock: () => time.now });

    await server.settings.change({ setAsideMinutes: 0 });
    await server.listen(0, "127.0.0.1");
    servers.push(server);

    const call = async (method, route, { body, auth, headers = {} } = {}) => {
        const response = await fetch(`http://127.0.0.1:${server.port}/api/v1${route}`, { method, headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });

        return { status: response.status, json: await response.json() };
    };
    // (Each proof by the server's clock, a second on from the last: a proof's good once)
    const proof = (secret, name) => proofOf(secret, { server: server.identity.id, name, at: new Date((time.now += 1000)).toISOString() });

    return { server, time, call, proof };
}

const idOf = (secret) => playerIdOf(publicKeyOf(secret));
const one = (secret, player, name) => ({ player, identity: idOf(secret), name });

describe("the retention job (server/retention.js)", () => {
    it("lets go of addresses, chat, crash reports, reports and audit lines once they're as old as they're kept, and nothing newer; a report held is kept", async () => {
        const { server, time, call, proof } = await serve();
        const [ada, bryn] = [newPlayerSecret(), newPlayerSecret()];
        const made = await server.createWorld({ name: "Keepmere", seed: 5, race: "human" });
        const access = server.access.world(made.world);
        const stored = server.worlds.get(made.world);
        const enter = (secret, name) => call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proof(secret, name) } });

        assert.deepEqual(RETENTION, { addressDays: 30, crashDays: 30, everyHours: 6, freshHours: 24 });

        // Kept today: two players' addresses, a line said, a crash report, two reports (one held), an audit line
        const [adaIn, brynIn] = [(await enter(ada, "Ada")).json, (await enter(bryn, "Bryn")).json];

        assert.deepEqual([access.playerByIdentity(idOf(ada)).address, access.playerByIdentity(idOf(bryn)).address], ["127.0.0.1", "127.0.0.1"]);
        server.chat.add(made.world, { from: adaIn.player, identity: idOf(ada), name: "Ada", channel: "shout", text: "hello there", to: [brynIn.player] });
        await stored.crashes.add({ crashed: new Date(time.now).toISOString(), build: "b", code: "c", built: null, events: [] }, { player: adaIn.player, when: new Date(time.now) });

        const report = (by, about) => server.playerReports.make({ world: made.world, by, about, why: "abuse" }).id;
        const [plain, held] = [report(one(ada, adaIn.player, "Ada"), one(bryn, brynIn.player, "Bryn")), report(one(bryn, brynIn.player, "Bryn"), one(ada, adaIn.player, "Ada"))];

        assert.equal((await call("POST", `/server/reports/${held}/hold`, { auth: `Key ${server.adminKey}`, headers: { "X-Pellagos": "manage" }, body: { on: true } })).json.report.held, true);
        server.audit.add({ by: "the admin", action: "kick", target: { identity: idOf(bryn), name: "Bryn" }, reason: "a test" });
        await Promise.all([server.chat.flush(), server.audit.flush(), server.playerReports.flush()]);

        // Run now: nothing's old enough to go, and it says it ran
        assert.equal(server.retention.fresh(), false, "not run yet");
        assert.match(publicReady({ retention: server.retention.state() }).missing.at(-1), /retention job run in the last day/);
        assert.deepEqual(await server.retention.run(), { addresses: 0, chat: 0, crashes: 0, reports: 0, audit: 0, networks: 0, anomalies: 0 });
        assert.equal(server.retention.fresh(), true);
        assert.doesNotMatch(publicReady({ retention: server.retention.state() }).missing.join("\n"), /retention/);

        const state = await call("GET", "/server/retention", { auth: `Key ${server.adminKey}`, headers: { "X-Pellagos": "manage" } });

        assert.deepEqual([state.json.fresh, state.json.error, state.json.ranAt], [true, null, new Date(time.now).toISOString()]);
        time.now += RETENTION.freshHours * HOUR;
        assert.equal(server.retention.fresh(), false, "a day on, it's stale till it runs again");

        // Twenty-nine days on, Bryn comes back: then, past thirty, Ada's address, the chat and the crash report go; Bryn's address stays
        time.now += 28 * DAY;
        await enter(bryn, "Bryn");
        time.now += 2 * DAY;

        const month = await server.retention.run();

        assert.deepEqual([month.addresses, month.chat, month.crashes, month.reports, month.audit], [1, 1, 1, 0, 0]);
        assert.deepEqual([access.playerByIdentity(idOf(ada)).address, access.playerByIdentity(idOf(bryn)).address], [null, "127.0.0.1"]);
        assert.deepEqual(await stored.crashes.list(), []);
        assert.deepEqual(await server.chat.saidBy(idOf(ada)), []);
        assert.deepEqual(await server.retention.run(), { addresses: 0, chat: 0, crashes: 0, reports: 0, audit: 0, networks: 0, anomalies: 0 }, "(run again: nothing more)");

        // A year on: the plain report and the audit line go; the held one stays till it's let go of
        time.now += 12 * 30 * DAY;

        const year = await server.retention.run();

        assert.deepEqual([year.reports, year.audit], [1, 1]);
        assert.deepEqual(server.playerReports.list().reports.map((kept) => kept.id), [held]);
        assert.equal(server.playerReports.get(plain), null);
        assert.equal(server.audit.lines.length, 0);
        await server.playerReports.hold(held, false);
        assert.equal((await server.retention.run()).reports, 1);
        assert.deepEqual(server.playerReports.list().reports, []);
    });
});

describe("a player's own export and deletion (server/access/personal.js)", () => {
    it("gives a player everything kept of them by their own proof, and lets go of it; keeps what holds a ban to them", async () => {
        const { server, time, call, proof } = await serve();
        const [ada, bryn, cole] = [newPlayerSecret(), newPlayerSecret(), newPlayerSecret()];
        const made = await server.createWorld({ name: "Ownmere", seed: 5, race: "human" });
        const access = server.access.world(made.world);
        const enter = (secret, name) => call("POST", "/enter", { body: { world: made.world, key: made.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proof(secret, name) } });
        const [adaIn, brynIn] = [(await enter(ada, "Ada")).json, (await enter(bryn, "Bryn")).json];

        server.chat.add(made.world, { from: adaIn.player, identity: idOf(ada), name: "Ada", channel: "shout", text: "hello there", to: [brynIn.player] });
        server.chat.add(made.world, { from: brynIn.player, identity: idOf(bryn), name: "Bryn", channel: "shout", text: "hello Ada", to: [adaIn.player] });
        server.playerReports.make({ world: made.world, by: one(ada, adaIn.player, "Ada"), about: one(bryn, brynIn.player, "Bryn"), why: "spam" });
        server.playerReports.make({ world: made.world, by: one(bryn, brynIn.player, "Bryn"), about: one(ada, adaIn.player, "Ada"), why: "abuse" });
        server.audit.add({ by: "the admin", action: "mute", target: { identity: idOf(ada), name: "Ada" }, reason: "spam", until: time.now + HOUR });
        server.access.players.block(idOf(bryn), idOf(ada), true);

        // Asked without a proof, or with one that proves nothing: nothing given
        assert.deepEqual([(await call("POST", "/players/export", { body: {} })).json.error, (await call("POST", "/players/export", { body: { player: { ...proof(ada, "Ada"), signature: "AAAA" } } })).json.error], ["unproved", "unproved"]);
        assert.deepEqual((await call("POST", "/players/export", { body: { player: proof(cole, "Cole") } })).json, { kept: null }, "nobody it knows");

        // Ada's: her record, her world, her line, the report she made, what was done about her; none of Bryn's
        const { kept } = (await call("POST", "/players/export", { body: { player: proof(ada, "Ada") } })).json;

        assert.deepEqual([kept.server, kept.player.id, kept.player.name, kept.player.key], [server.identity.id, idOf(ada), "Ada", publicKeyOf(ada)]);
        assert.deepEqual(kept.worlds.map((world) => [world.world, world.name, world.player, world.role, world.address, world.playerName]), [[made.world, "Ownmere", adaIn.player, "player", "127.0.0.1", "Ada"]]);
        assert.deepEqual(kept.said.map((line) => [line.world, line.text]), [[made.world, "hello there"]]);
        assert.deepEqual([kept.reports.made.map((report) => report.why), kept.reports.madeOfYou], [["spam"], 1]);
        assert.deepEqual(kept.moderation.map((line) => [line.action, line.reason]), [["mute", "spam"]]);
        assert.doesNotMatch(JSON.stringify(kept), new RegExp(`${idOf(bryn)}|hello Ada|abuse`), "nothing of who reported her, nor why");

        // Deleted: only if she says so plainly; then nothing of her is to be had
        assert.equal((await call("POST", "/players/delete", { body: { player: proof(ada, "Ada") } })).json.error, "confirm");

        const done = (await call("POST", "/players/delete", { body: { player: proof(ada, "Ada"), confirm: "delete" } })).json;

        assert.deepEqual([done.deleted, done.record, done.worlds, done.said, done.reports], [true, "gone", 1, 1, 1]);
        assert.equal(done.kept.length, 2);
        assert.equal(server.access.players.get(idOf(ada)), null);
        assert.equal(access.playerByIdentity(idOf(ada)), null);
        assert.deepEqual([access.players().find((player) => player.id === adaIn.player).identity, access.players().find((player) => player.id === adaIn.player).playerName], [null, null], "her place stays, with no one's name to it");
        assert.deepEqual(server.access.players.blocksOf(idOf(bryn)), [], "and nobody's block names her");
        assert.deepEqual(server.playerReports.list().reports.map((report) => [report.by.identity, report.about.identity]).sort(), [[idOf(bryn), idOf(ada)], [null, idOf(bryn)]].sort(), "her report stays, not hers by name; the one of her is kept as it was");
        await server.chat.flush();
        assert.doesNotMatch(await readFile(path.join(server.root, "chat", made.world, `${new Date(time.now).toISOString().slice(0, 10)}.jsonl`), "utf8"), new RegExp(idOf(ada)));
        assert.match(await readFile(path.join(server.root, "journal.log"), "utf8"), /A player had what the server kept of them deleted, by their own asking\./);

        const after = (await call("POST", "/players/export", { body: { player: proof(ada, "Ada") } })).json.kept;

        assert.deepEqual([after.player, after.worlds, after.said, after.reports.made, after.reports.madeOfYou, after.moderation.length], [null, [], [], [], 1, 1], "what's kept, and said to be: the report of her and what was done");
        assert.deepEqual((await call("POST", "/players/delete", { body: { player: proof(cole, "Cole"), confirm: "delete" } })).json.deleted, false);

        // Bryn's banned: deleting keeps the ban, and nothing else of him
        server.access.players.ban(idOf(bryn), { until: null, by: "the admin", why: "abuse" });

        const banned = (await call("POST", "/players/delete", { body: { player: proof(bryn, "Bryn"), confirm: "delete" } })).json;

        assert.deepEqual([banned.record, banned.kept.length], ["held", 3]);

        const stub = server.access.players.get(idOf(bryn));

        assert.deepEqual([stub.name, stub.minutes, stub.ageBand, stub.blocks, stub.standing.banned.why, server.access.players.isBanned(idOf(bryn))], ["", 0, null, [], "abuse", true]);
        assert.equal((await enter(bryn, "Bryn")).json.error, "banished", "still banned");
    });
});
