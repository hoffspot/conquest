// What whoever runs the server can do about a player, and the audit line each leaves
// (generated/multiplayer_scaling_plan.md 6B-7): server/access/moderation.js, server/storage/audit.js,
// and the bans they set (server/access/policy.js, world.js; server/storage/players.js).

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

import { NET_VERSION, SPEAKS } from "../client/js/core/netplay.js";
import { newPlayerSecret, playerIdOf, proofOf, publicKeyOf } from "../client/js/core/player.js";
import { BAN_FOR, MODERATION_ACTIONS, MUTE_FOR, WORLD_ACTIONS, WORLD_FOR } from "../server/access/moderation.js";
import { AUDIT, AUDIT_ACTIONS, AUDIT_FILE, AuditLog } from "../server/storage/audit.js";
import { WorldServer } from "../server/world-server.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;
const CHEAP = { N: 1024, r: 8, p: 1 };
// (Who the admin is, by their key from the computer's own address: api.js byOf)
const BY = "the admin";

describe("the audit log (server/storage/audit.js)", () => {
    it("keeps a line for each thing done, scrubbed, twelve months; reads them back newest first; and takes no action there isn't", async () => {
        const root = await mkdtemp(path.join(os.tmpdir(), "pellagos-audit-"));

        try {
            let now = Date.parse("2026-11-28T12:00:00Z");
            const clock = () => now;
            let audit = await AuditLog.open(root, { clock });

            assert.deepEqual(AUDIT_ACTIONS, ["mute", "unmute", "kick", "ban", "unban", "rename", "dismiss", "flood"]);
            assert.deepEqual(AUDIT, { months: 12, reason: 200 });
            assert.deepEqual(audit.list(), []);
            assert.deepEqual(audit.add({ by: "the admin", action: "mute", target: { identity: "id-a", name: "Ada" }, reason: "Posted the key ABCDE-FGHIJ-KLMNO from 203.0.113.77", report: "r3", until: now + HOUR }), {
                at: "2026-11-28T12:00:00.000Z", by: "the admin", action: "mute", target: { identity: "id-a", world: null, player: null, name: "Ada" },
                reason: "Posted the key [key] from 203.0.113.x", report: "r3", until: "2026-11-28T13:00:00.000Z",
            });
            assert.equal(audit.add({ by: "the admin", action: "exile", target: {} }), null);
            now += DAY;
            audit.add({ by: "the admin", action: "ban", target: { world: "w1", player: "K7Q2MXD4RT" }, reason: "word ".repeat(100) });
            await audit.flush();
            assert.equal(audit.error, null);

            const written = (await readFile(path.join(root, AUDIT_FILE), "utf8")).trim().split("\n").map((line) => JSON.parse(line));

            assert.deepEqual(written.map((line) => [line.action, line.until, line.reason.length]), [["mute", "2026-11-28T13:00:00.000Z", 37], ["ban", null, 200]]);

            // Read again, newest first; a line that isn't one is passed over; a year on, the first is let go of
            await writeFile(path.join(root, AUDIT_FILE), `${written.map((line) => JSON.stringify(line)).join("\n")}\nnot a line\n`);
            audit = await AuditLog.open(root, { clock });
            assert.deepEqual(audit.list().map((line) => line.action), ["ban", "mute"]);
            assert.deepEqual(audit.list(1).map((line) => line.action), ["ban"]);
            now += AUDIT.months * 30 * DAY - 12 * HOUR;
            audit = await AuditLog.open(root, { clock });
            assert.deepEqual(audit.list().map((line) => line.action), ["ban"]);
            assert.equal((await readFile(path.join(root, AUDIT_FILE), "utf8")).trim().split("\n").length, 1);
        } finally {
            await rm(root, { recursive: true, force: true });
        }
    });
});

describe("moderation (server/access/moderation.js, POST /server/moderation/<action>)", () => {
    let root;
    let server;
    let world;
    const time = { now: Date.now() };
    const call = async (method, route, { body = null, admin = false } = {}) => {
        const response = await fetch(`http://127.0.0.1:${server.port}/api/v1${route}`, { method, headers: { ...(admin ? { Authorization: `Key ${server.adminKey}`, "X-Pellagos": "manage" } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });

        return { status: response.status, json: await response.json() };
    };
    // (When a proof says it was made: by the server's clock, and never the same twice, since each is good once)
    let shown = 0;
    const stamp = () => new Date(time.now + (shown += 1)).toISOString();
    const act = (action, body) => call("POST", `/server/moderation/${action}`, { body, admin: true });
    // Someone come into the world by their own identity: who they are, and how the server answered
    const someone = (name) => {
        const secret = newPlayerSecret();

        return { name, identity: playerIdOf(publicKeyOf(secret)), enter: () => call("POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proofOf(secret, { server: server.identity.id, name, at: stamp() }) } }) };
    };
    const last = () => server.audit.list(1)[0];

    before(async () => {
        root = await mkdtemp(path.join(os.tmpdir(), "pellagos-moderation-"));
        server = await WorldServer.open(root, { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false, clock: () => time.now });
        await server.listen({ port: 0, host: "127.0.0.1" });
        world = (await call("POST", "/worlds", { body: { name: "Modwick", race: "human", seed: 11 }, admin: true })).json;
    });

    after(async () => {
        await server.close();
        await rm(root, { recursive: true, force: true });
    });

    it("is the admin's alone, and refuses what isn't an action or names nobody", async () => {
        assert.deepEqual(MODERATION_ACTIONS, ["mute", "unmute", "kick", "ban", "unban", "rename", "dismiss"]);
        assert.deepEqual([MUTE_FOR, BAN_FOR], [{ hour: HOUR, day: DAY, week: 7 * DAY }, { day: DAY, week: 7 * DAY, month: 30 * DAY, forever: null }]);
        assert.ok((await call("GET", "/server/moderation")).status >= 400);
        assert.ok((await call("POST", "/server/moderation/mute", { body: {} })).status >= 400);
        assert.deepEqual([(await act("exile", {})).status, (await act("mute", { identity: "nobody", for: "hour" })).json.error, (await act("kick", { world: world.world, player: "NOBODY0000" })).json.error], [400, "no-player", "no-player"]);
        assert.deepEqual(server.audit.list(), []);

        const shown = (await call("GET", "/server/moderation", { admin: true })).json;

        assert.deepEqual([shown.reports, shown.muted, shown.standing, shown.audit, shown.muteFor, shown.banFor, shown.worlds], [[], [], [], [], ["hour", "day", "week"], ["day", "week", "month", "forever"], { [world.world]: "Modwick" }]);
    });

    it("mutes for an hour, a day or a week, and lifts it: their standing, and a line each", async () => {
        const ada = someone("Ada");

        assert.equal((await ada.enter()).status, 200);
        assert.equal((await act("mute", { identity: ada.identity, for: "fortnight" })).status, 400);

        for (const [length, ms] of Object.entries(MUTE_FOR)) {
            const muted = await act("mute", { identity: ada.identity, for: length, reason: "Shouting abuse" });

            assert.deepEqual([muted.status, muted.json.until], [200, new Date(time.now + ms).toISOString()]);
            assert.deepEqual(server.access.players.get(ada.identity).standing.muted, { until: time.now + ms, by: BY, why: "Shouting abuse" });
            assert.deepEqual(last(), { at: new Date(time.now).toISOString(), by: BY, action: "mute", target: { identity: ada.identity, world: null, player: null, name: "Ada" }, reason: "Shouting abuse", report: null, until: new Date(time.now + ms).toISOString() });
        }

        assert.deepEqual((await call("GET", "/server/moderation", { admin: true })).json.standing.map((one) => [one.name, one.muted.until, one.banned]), [["Ada", new Date(time.now + 7 * DAY).toISOString(), null]]);
        assert.equal(server.access.players.isMuted(ada.identity, time.now), true);

        const lifted = await act("unmute", { identity: ada.identity, reason: "Said sorry" });

        assert.deepEqual([lifted.json.unmuted, server.access.players.isMuted(ada.identity, time.now), last().action, last().reason, last().until], [true, false, "unmute", "Said sorry", null]);
        assert.equal((await act("unmute", { identity: ada.identity })).json.unmuted, false);

        // (One who came in by a key alone has no record to hold a mute: said so)
        const keyed = await call("POST", "/enter", { body: { world: world.world, key: world.playerKey, net: NET_VERSION, speaks: SPEAKS } });
        const refused = await act("mute", { world: world.world, player: keyed.json.player, for: "hour" });

        assert.deepEqual([refused.status, /key alone/.test(refused.json.message)], [400, true]);
        assert.match(await readFile(path.join(root, "journal.log"), "utf8"), /Ada muted by the admin till /);
    });

    it("sends a player out of every world, or of one: a line each", async () => {
        const bryn = someone("Bryn");
        const entered = await bryn.enter();
        const everywhere = await act("kick", { identity: bryn.identity, reason: "Come back calmer" });

        assert.deepEqual([everywhere.status, everywhere.json.kicked, last().action, last().target.identity, last().reason], [200, 0, "kick", bryn.identity, "Come back calmer"]);

        const one = await act("kick", { world: world.world, player: entered.json.player });

        assert.deepEqual([one.status, last().target], [200, { identity: null, world: world.world, player: entered.json.player, name: "Bryn" }]);
        assert.equal((await bryn.enter()).status, 200, "(they can come back)");
    });

    it("bans from the server by who someone is, for a time or for good, refusing them at every world's door; and lifts it", async () => {
        const cass = someone("Cass");

        assert.equal((await cass.enter()).status, 200);
        assert.equal((await act("ban", { identity: cass.identity, for: "century" })).status, 400);

        const banned = await act("ban", { identity: cass.identity, for: "week", reason: "Threats" });

        assert.deepEqual([banned.status, banned.json.until], [200, new Date(time.now + 7 * DAY).toISOString()]);
        assert.deepEqual([last().action, last().target.identity, last().until, last().reason], ["ban", cass.identity, new Date(time.now + 7 * DAY).toISOString(), "Threats"]);

        const refused = await cass.enter();

        assert.deepEqual([refused.status, refused.json.error, refused.json.message], [403, "banished", "You've been banned from this server."]);

        const other = (await call("POST", "/worlds", { body: { name: "Elsewick", race: "human", seed: 12 }, admin: true })).json;
        const there = await call("POST", "/enter", { body: { world: other.world, key: other.playerKey, net: NET_VERSION, speaks: SPEAKS, player: proofOf(newPlayerSecret(), { server: server.identity.id, name: "Dee", at: stamp() }) } });

        assert.equal(there.status, 200, "(nobody else is)");

        // It runs out by itself; for good, it holds till it's lifted
        time.now += 7 * DAY + 1;
        assert.equal((await cass.enter()).status, 200);
        assert.equal((await act("ban", { identity: cass.identity, for: "forever" })).json.until, null);
        time.now += 400 * DAY;
        assert.equal((await cass.enter()).json.error, "banished");
        assert.deepEqual((await call("GET", "/server/moderation", { admin: true })).json.standing.filter((one) => one.banned).map((one) => [one.name, one.banned.until]), [["Cass", null]]);

        const lifted = await act("unban", { identity: cass.identity });

        assert.deepEqual([lifted.json.unbanned, last().action, (await cass.enter()).status], [true, "unban", 200]);
        assert.equal((await act("unban", { identity: cass.identity })).json.unbanned, false);
    });

    it("bans from one world, for a time or for good: that world's own ban, lifted by itself when its time's up", async () => {
        const dee = someone("Dee");
        const entered = await dee.enter();
        const target = { world: world.world, player: entered.json.player };
        const timed = await act("ban", { ...target, for: "day", reason: "Griefing" });

        assert.deepEqual([timed.status, timed.json.until, last().target, last().until], [200, new Date(time.now + DAY).toISOString(), { identity: null, ...target, name: "Dee" }, new Date(time.now + DAY).toISOString()]);
        assert.deepEqual([(await dee.enter()).status, (await dee.enter()).json.error], [403, "banned"]);
        time.now += DAY + 1000;
        assert.equal((await dee.enter()).status, 200, "(its time's up)");
        assert.equal(server.access.world(world.world).player(entered.json.player).role, "player");

        // For good: till it's lifted
        assert.equal((await act("ban", { ...target, for: "forever" })).json.until, null);
        time.now += 400 * DAY;
        assert.equal((await dee.enter()).json.error, "banned");
        assert.deepEqual([(await act("unban", target)).json.unbanned, last().action, (await dee.enter()).status], [true, "unban", 200]);
    });

    it("dismisses a report, lifting the mute it put on whoever it's about; and marks one upheld when something's done about it", async () => {
        const [eve, fin] = [someone("Eve"), someone("Fin")];
        const [evePlace, finPlace] = [(await eve.enter()).json.player, (await fin.enter()).json.player];
        const about = { player: evePlace, identity: eve.identity, name: "Eve" };
        const made = ["one", "two", "three"].map((player) => server.playerReports.make({ world: world.world, why: "abuse", by: { player, identity: null, name: player }, about }));

        assert.deepEqual(made.map((one) => one.muted), [false, false, true]);
        assert.equal(server.playerReports.isMuted(eve.identity), true);
        assert.equal((await act("dismiss", { report: "r999" })).json.error, "no-report");

        const dismissed = await act("dismiss", { report: made[2].id, reason: "A pile-on" });

        assert.deepEqual([dismissed.status, dismissed.json.lifted, server.playerReports.isMuted(eve.identity)], [200, true, false]);
        assert.deepEqual([last().action, last().report, last().reason, last().target.identity, last().target.world], ["dismiss", made[2].id, "A pile-on", eve.identity, world.world]);
        assert.equal(server.playerReports.get(made[2].id).reviewed.outcome, "dismissed");

        // Something done about a report: upheld, and the line says which
        const filed = server.playerReports.make({ world: world.world, why: "spam", by: { player: evePlace, identity: eve.identity, name: "Eve" }, about: { player: finPlace, identity: fin.identity, name: "Fin" } });

        await act("mute", { identity: fin.identity, for: "day", reason: "Adverts", report: filed.id });
        assert.deepEqual([last().report, server.playerReports.get(filed.id).reviewed.outcome, server.playerReports.counts().waiting], [filed.id, "upheld", 2]);

        // (A mute by reports is lifted by unmute too, by who they are)
        for (const player of ["four", "five", "six"]) {
            server.playerReports.make({ world: world.world, why: "abuse", by: { player, identity: null, name: player }, about });
        }

        assert.equal(server.playerReports.isMuted(eve.identity), true);
        assert.equal((await act("unmute", { identity: eve.identity })).json.unmuted, true);
        assert.equal(server.playerReports.isMuted(eve.identity), false);

        // Every line is in the file, for a server started later
        await server.audit.flush();
        assert.equal((await readFile(path.join(root, AUDIT_FILE), "utf8")).trim().split("\n").length, server.audit.list(1000).length);
    });
});

describe("a world's own moderation (GET, POST /worlds/<id>/moderation; the plan's 6B-15)", () => {
    let root;
    let server;
    let world;
    let other;
    const time = { now: Date.now() };
    const call = async (method, route, { body = null, admin = false, session = null } = {}) => {
        const response = await fetch(`http://127.0.0.1:${server.port}/api/v1${route}`, { method, headers: { ...(admin ? { Authorization: `Key ${server.adminKey}`, "X-Pellagos": "manage" } : session ? { Authorization: `Bearer ${session}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });

        return { status: response.status, json: await response.json() };
    };
    // Someone come into the world by a key of it: their id there, and a session to ask by
    const come = async (key, into = world) => {
        const { json } = await call("POST", "/enter", { body: { world: into.world, key, net: NET_VERSION, speaks: SPEAKS } });

        const one = { player: json.player, session: json.session, ticket: json.ticket, role: json.role };

        // (Come in again by their ticket: a new session to ask by, the old one's hours up or not)
        one.again = async () => {
            const back = await call("POST", "/enter", { body: { world: into.world, ticket: json.ticket, net: NET_VERSION, speaks: SPEAKS } });

            one.session = back.json.session ?? one.session;

            return back;
        };

        return one;
    };
    const made = async (role) => {
        const one = await come(world.playerKey);

        assert.equal((await call("POST", `/worlds/${world.world}/players/${one.player}/role`, { body: { role }, admin: true })).status, 200);

        return one;
    };
    const mod = (who, action, body) => call("POST", `/worlds/${world.world}/moderation/${action}`, { body, session: who.session });
    const last = () => server.audit.list(1)[0];
    // (Each refusal's a strike against the address it came from, and these tests make many from one)
    const forgiven = () => server.access.blocks.addresses.clear();

    before(async () => {
        root = await mkdtemp(path.join(os.tmpdir(), "pellagos-moderator-"));
        server = await WorldServer.open(root, { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false, clock: () => time.now });
        await server.listen({ port: 0, host: "127.0.0.1" });
        world = (await call("POST", "/worlds", { body: { name: "Wardwick", race: "human", seed: 12 }, admin: true })).json;
        other = (await call("POST", "/worlds", { body: { name: "Elsewhere", race: "human", seed: 13 }, admin: true })).json;
    });

    after(async () => {
        await server.close();
        await rm(root, { recursive: true, force: true });
    });

    it("is for a world's owners and moderators alone, and a moderator is made by its owner", async () => {
        assert.deepEqual([WORLD_ACTIONS, WORLD_FOR], [["mute", "unmute", "kick", "ban", "dismiss"], { hour: 1, day: 24 }]);

        const [owner, ann] = [await come(world.ownerKey), await come(world.playerKey)];

        assert.deepEqual([owner.role, ann.role], ["owner", "player"]);
        assert.deepEqual([(await call("GET", `/worlds/${world.world}/moderation`)).status, (await call("GET", `/worlds/${world.world}/moderation`, { session: ann.session })).json.error, (await mod(ann, "kick", { player: owner.player })).json.error], [401, "role", "role"]);

        // Made one by the world's owner, from their own session; and told so when they next come in
        assert.equal((await call("POST", `/worlds/${world.world}/players/${ann.player}/role`, { body: { role: "moderator" }, session: owner.session })).status, 200);
        assert.equal((await ann.again()).json.role, "moderator");

        const shown = await call("GET", `/worlds/${world.world}/moderation`, { session: ann.session });

        assert.deepEqual([shown.status, shown.json.world, shown.json.reports, shown.json.muted, shown.json.banned, shown.json.muteFor, shown.json.banFor], [200, world.world, [], [], [], ["hour", "day"], ["hour", "day"]]);

        // (Of their own world alone)
        assert.equal((await call("GET", `/worlds/${other.world}/moderation`, { session: ann.session })).status, 401);
        assert.deepEqual(server.audit.list(), []);
    });

    it("lets a moderator mute, send out and ban for a day at most a player under them; never an owner, another moderator, or for longer", async () => {
        const [owner, ann, bob, cat, dan] = [await come(world.ownerKey), await made("moderator"), await made("moderator"), await made("trusted"), await come(world.playerKey)];
        const by = `a moderator (${ann.player})`;
        const access = server.access.world(world.world);

        // Muted for an hour, in this world: kept with its player there; a line in the audit log
        const muted = await mod(ann, "mute", { player: dan.player, for: "hour", reason: "Spamming the shout channel" });

        assert.deepEqual([muted.status, muted.json.until, access.isMuted(dan.player, new Date(time.now))], [200, new Date(time.now + HOUR).toISOString(), true]);
        assert.deepEqual([last().by, last().action, last().target, last().reason, last().until], [by, "mute", { identity: null, world: world.world, player: dan.player, name: "" }, "Spamming the shout channel", new Date(time.now + HOUR).toISOString()]);
        assert.deepEqual((await call("GET", `/worlds/${world.world}/moderation`, { session: bob.session })).json.muted.map((one) => [one.player, one.by]), [[dan.player, by]]);
        assert.deepEqual([(await mod(ann, "unmute", { player: dan.player })).json.unmuted, access.isMuted(dan.player, new Date(time.now)), last().action], [true, false, "unmute"]);

        // A trusted player too; for a day; never a week, nor with no length said
        assert.equal((await mod(ann, "mute", { player: cat.player, for: "day" })).status, 200);
        assert.deepEqual([(await mod(ann, "mute", { player: dan.player, for: "week" })).json.error, (await mod(ann, "mute", { player: dan.player })).json.error, (await mod(ann, "ban", { player: dan.player, for: "forever" })).json.error, (await mod(ann, "ban", { player: dan.player, for: "week" })).json.error], ["long", "long", "long", "long"]);

        // Never an owner, another moderator, themselves, or nobody
        forgiven();

        const lines = server.audit.list(1000).length;

        for (const action of ["mute", "kick", "ban"]) {
            for (const { player } of [owner, bob, ann, { player: "NOBODY0000" }]) {
                const refused = await mod(ann, action, { player, for: "hour" });

                assert.deepEqual([refused.status, refused.json.error], [403, "outranked"], `${action} ${player}`);
            }

            forgiven();
        }

        assert.equal((await mod(ann, "unmute", { player: bob.player })).json.error, "outranked");
        assert.equal(server.audit.list(1000).length, lines);

        // Sent out (they can come back); banned for a day, and back when it's up
        assert.deepEqual([(await mod(ann, "kick", { player: dan.player, reason: "Cool off" })).status, last().action, last().by], [200, "kick", by]);
        assert.equal((await dan.again()).status, 200);

        const banned = await mod(ann, "ban", { player: dan.player, for: "day", reason: "Griefing" });

        assert.deepEqual([banned.status, banned.json.until, last().action, last().until, (await dan.again()).json.error], [200, new Date(time.now + DAY).toISOString(), "ban", new Date(time.now + DAY).toISOString(), "banned"]);
        assert.deepEqual((await call("GET", `/worlds/${world.world}/moderation`, { session: ann.session })).json.banned.map((one) => [one.player, one.until]), [[dan.player, new Date(time.now + DAY).toISOString()]]);

        forgiven();

        // (A ban's an owner's to lift, and a ban for good an owner's to give: by the players' own routes too)
        assert.deepEqual([(await call("POST", `/worlds/${world.world}/players/${dan.player}/unban`, { session: ann.session })).json.error, (await call("POST", `/worlds/${world.world}/players/${cat.player}/ban`, { session: ann.session })).json.error, (await call("POST", `/worlds/${world.world}/players/${owner.player}/kick`, { session: ann.session })).json.error, (await call("POST", `/worlds/${world.world}/players/${cat.player}/kick`, { session: ann.session })).status], ["role", "long", "outranked", 200]);
        time.now += DAY + 1000;
        assert.equal((await dan.again()).status, 200, "(its time's up)");
        await Promise.all([ann.again(), owner.again()]);

        forgiven();

        // Nothing else that's an owner's: a part given, a setting, a key taken back, the world deleted
        assert.deepEqual([(await call("POST", `/worlds/${world.world}/players/${dan.player}/role`, { body: { role: "moderator" }, session: ann.session })).json.error, (await call("PATCH", `/worlds/${world.world}`, { body: { name: "Mine" }, session: ann.session })).status >= 400, (await call("DELETE", `/worlds/${world.world}`, { session: ann.session })).status >= 400], ["role", true, true]);
        assert.ok(server.worlds.has(world.world));

        // An owner's ban by the same route may be longer, and of a moderator
        const long = await mod(owner, "ban", { player: bob.player, for: "week" });

        assert.deepEqual([long.status, long.json.until, last().by], [200, new Date(time.now + 7 * DAY).toISOString(), `an owner (${owner.player})`]);
        assert.equal((await call("POST", `/worlds/${world.world}/players/${bob.player}/unban`, { session: owner.session })).json.unbanned, true);
        assert.equal(access.player(bob.player).role, "moderator", "(back in the part they had)");
    });

    it("shows a moderator the reports made in their world, by ids in it alone, and lets them answer one", async () => {
        forgiven();

        const [ann, dan, eve] = [await made("moderator"), await come(world.playerKey), await come(world.playerKey)];
        const elsewhere = await come(other.playerKey, other);
        const filed = server.playerReports.make({ world: world.world, why: "spam", by: { player: eve.player, identity: "0b1c2d3e-aaaa-8bbb-8ccc-0123456789ab", name: "Eve" }, about: { player: dan.player, identity: "0b1c2d3e-aaaa-8bbb-8ccc-0123456789ac", name: "Dan" }, lines: [{ at: "t", who: "about", text: "Buy gold" }] });
        const away = server.playerReports.make({ world: other.world, why: "abuse", by: { player: "one", identity: null, name: "One" }, about: { player: elsewhere.player, identity: null, name: "Far" } });
        const shown = (await call("GET", `/worlds/${world.world}/moderation`, { session: ann.session })).json.reports;

        assert.deepEqual(shown.map((report) => [report.id, report.why, report.by, report.about, report.lines.length, report.reviewed]), [[filed.id, "spam", { player: eve.player, name: "Eve" }, { player: dan.player, name: "Dan" }, 1, null]]);
        assert.ok(!JSON.stringify(shown).includes("0b1c2d3e"), "(nobody's identity on the server)");

        // Another world's report is no report here
        assert.deepEqual([(await mod(ann, "dismiss", { report: away.id })).json.error, (await mod(ann, "mute", { player: dan.player, for: "hour", report: away.id })).json.error, (await mod(ann, "dismiss", { report: "r999" })).json.error], ["no-report", "no-report", "no-report"]);
        assert.equal(server.playerReports.get(away.id).reviewed, null);

        // Something done about it: upheld, the line saying which; another dismissed
        assert.equal((await mod(ann, "mute", { player: dan.player, for: "day", reason: "Adverts", report: filed.id })).status, 200);
        assert.deepEqual([last().report, server.playerReports.get(filed.id).reviewed.outcome, server.playerReports.get(filed.id).reviewed.by], [filed.id, "upheld", `a moderator (${ann.player})`]);

        const second = server.playerReports.make({ world: world.world, why: "abuse", by: { player: dan.player, identity: null, name: "Dan" }, about: { player: eve.player, identity: null, name: "Eve" } });

        assert.deepEqual([(await mod(ann, "dismiss", { report: second.id, reason: "Tit for tat" })).status, server.playerReports.get(second.id).reviewed.outcome, last().action], [200, "dismissed", "dismiss"]);
    });
});
