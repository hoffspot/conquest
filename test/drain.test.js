// The server's restart with notice (generated/multiplayer_scaling_plan.md 6C-3; server/manage.js
// drain): everyone in told, and told again; nobody new let in near the end; every world stopped
// as it stands, every link closed saying why; and each game back in by itself (client/js/app/
// rejoin.js RESTART), as the hero it was. The drill (scripts/drain-drill.js) plays the whole of
// it on a server of its own; the server's own tests run it from the admin page.

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { RESTART, restartTrying, restartWait } from "../client/js/app/rejoin.js";
import { SERVER_REFUSALS } from "../client/js/app/servers.js";
import { NOTICES, PAUSES, SPEAKS } from "../client/js/core/netplay.js";
import { DRAIN_DRILL, drainDrill, drillWords, judgeDrill, percentile } from "../scripts/drain-drill.js";
import { REFUSED } from "../server/access/policy.js";
import { ADMIN_HEADER, ADMIN_VALUE } from "../server/admin.js";
import { DRAIN, SERVER_JOURNAL } from "../server/manage.js";
import { WorldServer } from "../server/world-server.js";

const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });
const made = [];
const servers = [];

after(async () => {
    await Promise.all(servers.map((server) => server.close().catch(() => {})));
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(test, what, ms = 10000) {
    const end = Date.now() + ms;

    while (!(await test())) {
        assert.ok(Date.now() < end, `waited for ${what}`);
        await wait(20);
    }
}

// A world server on loopback (`options`: WorldServer.open's), with its management page's listener
async function serve(options = {}) {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-drain-"));
    const server = await WorldServer.open(folder, { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false, ...options });

    made.push(folder);
    servers.push(server);
    await server.listen(0, "127.0.0.1");
    await server.listenAdmin(0);

    return server;
}

function raw(port, { method = "GET", route = "/", headers = {}, body = null }) {
    const text = body ? JSON.stringify(body) : null;

    return new Promise((resolve, reject) => {
        const request = http.request({ host: "127.0.0.1", port, path: route, method, headers: { Host: `localhost:${port}`, ...(text ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(text) } : {}), ...headers } }, (response) => {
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

// The management page's calls, as the page on the computer itself makes them
async function admin(server) {
    const page = await raw(server.adminPort, {});
    const cookie = page.headers["set-cookie"][0].split(";")[0];

    return (method, route, body) => raw(server.adminPort, { method, route: `/api/v1${route}`, headers: { Cookie: cookie, [ADMIN_HEADER]: ADMIN_VALUE }, body });
}

// Someone "in": a world going with so many present, and what its thread's told kept (`told`)
function someoneIn(server, present = 2) {
    const told = [];

    server.registry.entries.set("somewhere", { thread: { state: { present }, notice: (seconds, why) => told.push(["notice", seconds, why]), restarting: (on) => told.push(["restarting", on]) } });

    return told;
}

describe("back in after a server's restart (client/js/app/rejoin.js RESTART)", () => {
    it("tries for three minutes, each wait twice the last up to ten seconds, shortened by up to half so players don't come back as one", () => {
        assert.deepEqual(RESTART, { for: 180000, first: 1500, most: 10000, jitter: 0.5 });
        assert.deepEqual([0, 1, 2, 3, 4, 9].map((tries) => restartWait(tries, 0)), [1500, 3000, 6000, 10000, 10000, 10000]);
        assert.deepEqual([0, 1, 3].map((tries) => restartWait(tries, 1)), [750, 1500, 5000]);
        assert.equal(restartWait(1, 0.5), 2250);
        // (Whatever it's handed: a wait within its bounds)
        assert.equal(restartWait(-3, 7), 750);
        assert.equal(restartWait(1e9, -2), 10000);

        for (let k = 0; k < 50; k++) {
            const waited = restartWait(k % 6);

            assert.ok(waited >= 750 && waited <= RESTART.most);
        }
    });

    it("is tried by itself only for a record that says when the restart began, for three minutes from then", () => {
        const record = { kind: "server", server: "s", world: "w", restart: 100000 };

        assert.equal(restartTrying(record, 100000), true);
        assert.equal(restartTrying(record, 100000 + RESTART.for - 1), true);
        assert.equal(restartTrying(record, 100000 + RESTART.for), false);
        assert.equal(restartTrying(record, 99999), false, "a clock gone back");
        assert.equal(restartTrying({ kind: "server", server: "s", world: "w" }, 100000), false);
        assert.equal(restartTrying({ ...record, restart: "soon" }, 100000), false);
        assert.equal(restartTrying(null, 100000), false);
    });

    it("has words for a link closed, a world stopped and a way in refused for the restart; and its kinds are the netcode's", () => {
        assert.match(SERVER_REFUSALS["server-restarting"], /restarting/);
        assert.match(REFUSED["server-restarting"], /restarting/);
        assert.ok(PAUSES.includes("restarting"));
        assert.deepEqual(NOTICES, ["restart", "update"]);
    });
});

describe("a drill's verdict (scripts/drain-drill.js judgeDrill)", () => {
    const back = (name, out, more = {}) => ({ name, out, tries: 1, notices: 2, paused: true, closed: "server-restarting", same: true, hero: true, ...more });

    it("takes the nearest rank for a percentile", () => {
        assert.equal(percentile([], 0.95), 0);
        assert.equal(percentile([5], 0.95), 5);
        assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.5), 5);
        assert.equal(percentile(Array.from({ length: 25 }, (_, k) => k + 1), 0.95), 24);
    });

    it("passes everyone back in time as who they were, and fails each way it can go wrong, by name", () => {
        const well = judgeDrill(Array.from({ length: 25 }, (_, k) => back(`Drill${k + 1}`, 4000 + k * 100)));

        assert.deepEqual(well, { times: { p50: 5200, p95: 6300, worst: 6400 }, back: 25, failures: [] });
        assert.equal(DRAIN_DRILL.back, 30000);
        assert.equal(DRAIN_DRILL.players, 25);

        // (The 95th percentile over 30 s; though one slow of 25 is within it)
        assert.deepEqual(judgeDrill([...Array.from({ length: 24 }, (_, k) => back(`D${k}`, 5000)), back("Slow", 90000)]).failures, []);
        assert.match(judgeDrill([...Array.from({ length: 23 }, (_, k) => back(`D${k}`, 5000)), back("Slow", 31000), back("Slower", 90000)]).failures[0], /95th percentile of the time out was 31\.0 s: over 30 s/);

        const badly = judgeDrill([back("Ada", 5000), back("Bram", null), back("Cy", 5000, { closed: "server-stopping" }), back("Dee", 5000, { notices: 0 }), back("Eve", 5000, { same: false }), back("Fen", 5000, { hero: false })]);

        assert.deepEqual(badly.failures, [
            "1 of 6 never came back: Bram",
            "1 of 6 weren't told their link closed for the restart: Cy",
            "1 of 6 weren't given notice: Dee",
            "1 of 6 came back as someone else: Eve",
            "1 of 6 came back without their hero (a character lost): Fen",
        ]);
        assert.equal(badly.back, 5);
    });
});

describe("the server's restart with notice (server/manage.js drain)", () => {
    it("can't restart a server that wasn't started by its launcher; says how it stands; and takes only a notice it can give", async () => {
        const server = await serve();

        assert.deepEqual(server.manage.drainState(), { can: false, playersIn: 0, minutes: { restart: 15, urgent: 5, most: 60 }, draining: null });
        await assert.rejects(server.manage.drain({ minutes: 5 }), { status: 409, error: "no-launcher" });
        await assert.rejects(server.manage.cancelDrain(), { status: 409, error: "not-draining" });

        const launched = await serve({ restarts: true, onRestart: () => {} });

        assert.equal(launched.manage.drainState().can, true);

        for (const minutes of [-1, 61, NaN, Infinity]) {
            await assert.rejects(launched.manage.drain({ minutes }), { status: 400, error: "bad-request" });
        }

        await assert.rejects(launched.manage.drain({ minutes: 5, why: "whim" }), { status: 400 });
        assert.equal(launched.manage.draining, null);
        assert.deepEqual(DRAIN, { restart: 15, urgent: 5, most: 60, marks: [300, 60, 10], shut: 60, settle: 400 });
    });

    it("tells everyone in now, lets nobody new in for its last minute, and can be taken back: everyone told it won't after all", async () => {
        let restarted = 0;
        const server = await serve({ restarts: true, onRestart: () => restarted++ });
        const told = someoneIn(server, 3);
        const world = await server.createWorld({ name: "Thornwick", seed: 5, race: "human", heroes: "brought" });
        const enter = () => raw(server.port, { method: "POST", route: "/api/v1/enter", body: { world: world.world, key: world.playerKey, speaks: SPEAKS } });

        assert.equal((await enter()).status, 200);

        const state = await server.manage.drain({ minutes: 15, by: "the admin" });

        assert.equal(state.playersIn, 3);
        assert.deepEqual({ ...state.draining, began: null, at: null }, { why: "restart", by: "the admin", began: null, at: null, minutes: 15, seconds: 900, shut: false, ending: false });
        assert.equal(Date.parse(state.draining.at) - Date.parse(state.draining.began), 900000);
        assert.deepEqual(told, [["notice", 900, "restart"]]);
        assert.match(await readFile(path.join(server.root, SERVER_JOURNAL), "utf8"), /The server gives 15 minutes' notice to restart, as the admin asked: 3 players in\./);

        // (Still let in, till its last minute; and not asked for twice)
        assert.equal((await enter()).status, 200);
        await assert.rejects(server.manage.drain({ minutes: 5 }), { status: 409, error: "draining" });

        // (Its last minute: nobody new, told the server's restarting)
        server.manage.draining.shut = true;

        const refused = await enter();

        assert.equal(refused.status, 503);
        assert.equal(refused.json.error, "server-restarting");
        assert.match(refused.json.message, /restarting: try again in a minute/);

        // (Taken back: told so, let in again, and no restart)
        assert.equal((await server.manage.cancelDrain({ by: "the admin" })).draining, null);
        assert.deepEqual(told.at(-1), ["notice", null, "restart"]);
        assert.equal((await enter()).status, 200);
        assert.match(await readFile(path.join(server.root, SERVER_JOURNAL), "utf8"), /notice to restart was taken back by the admin: it carries on\./);
        await wait(50);
        assert.equal(restarted, 0);
        assert.equal(server.restarting, false);
    });

    it("run out, stops every world as it stands, closes every link, lets nobody in, and stops the server to be started again", async () => {
        let restarted = 0;
        const server = await serve({ restarts: true, onRestart: () => restarted++ });
        const told = someoneIn(server, 1);
        const world = await server.createWorld({ name: "Ashby", seed: 6, race: "human", heroes: "brought" });

        // (A notice shorter than its last minute: nobody new from the start; told once, and again at 10 s were it longer)
        const state = await server.manage.drain({ minutes: 0.02, by: null });

        assert.equal(state.draining.shut, true);
        assert.equal(state.draining.seconds, 1);
        assert.deepEqual(told, [["notice", 1, "restart"]]);
        assert.equal(await server.manage.draining.done, true);
        await until(() => restarted === 1, "the server to be stopped to start again");
        assert.deepEqual(told.slice(1), [["restarting", true]]);
        assert.equal(server.restarting, true);
        assert.equal(server.manage.drainState().draining.ending, true);
        assert.equal((await raw(server.port, { method: "POST", route: "/api/v1/enter", body: { world: world.world, key: world.playerKey, speaks: SPEAKS } })).json.error, "server-restarting");
        await assert.rejects(server.manage.cancelDrain(), { status: 409, error: "drained" });
        assert.match(await readFile(path.join(server.root, SERVER_JOURNAL), "utf8"), /The server's drained to restart: no players sent out/);
    });

    it("with nobody to tell and no notice, restarts at once; and left drained without the restart (an update that couldn't be installed), carries on", async () => {
        let restarted = 0;
        const server = await serve({ restarts: true, onRestart: () => restarted++ });

        await server.manage.drain({ minutes: 0 });
        await until(() => restarted === 1, "the restart");

        // (Drained for someone else to carry on: no restart; undrained, players are let in again)
        const other = await serve();
        const told = someoneIn(other, 2);

        await other.manage.drain({ minutes: 0, why: "update", restart: false });
        assert.equal(await other.manage.draining.done, true);
        assert.equal(other.restarting, true);
        other.manage.undrain();
        assert.equal(other.restarting, false);
        assert.equal(other.manage.draining, null);
        assert.deepEqual(told.at(-1), ["restarting", false]);
    });

    it("is asked for, followed and taken back from the management page, by its admin alone", async () => {
        const server = await serve({ restarts: true, onRestart: () => {} });
        const call = await admin(server);

        someoneIn(server, 2);
        assert.equal((await raw(server.adminPort, { route: "/api/v1/server/drain" })).status, 403, "not without the page's own cookie and header");
        assert.deepEqual((await call("GET", "/server/drain")).json, { can: true, playersIn: 2, minutes: { restart: 15, urgent: 5, most: 60 }, draining: null });
        assert.equal((await call("POST", "/server/drain", {})).status, 400);

        const begun = await call("POST", "/server/drain", { minutes: 5 });

        assert.equal(begun.status, 200);
        assert.equal(begun.json.draining.seconds, 300);
        assert.equal(begun.json.draining.why, "restart");
        assert.match(begun.json.draining.by, /admin/);
        assert.equal((await call("POST", "/server/drain", { minutes: 5 })).json.error, "draining");
        assert.equal((await call("GET", "/server/drain")).json.draining.minutes, 5);
        assert.equal((await call("DELETE", "/server/drain")).json.draining, null);
        assert.equal((await call("DELETE", "/server/drain")).json.error, "not-draining");
    });
});

describe("the drain and restart drill (scripts/drain-drill.js; the plan's 6C-3 gate, small)", () => {
    it("gives its players notice, stops their world for the restart, closes their links saying why, and has each back in by itself as the hero it was", { timeout: 120000 }, async () => {
        const report = await drainDrill({ players: 3, notice: 2, play: 500, log: () => {} });

        assert.deepEqual(report.failures, []);
        assert.equal(report.back, 3);
        assert.ok(report.restart !== null && report.restart < 30000);
        assert.ok(report.times.p95 <= DRAIN_DRILL.back, `back within 30 s (${report.times.p95} ms)`);
        assert.equal(report.stopped, 3, "each saw the world stopped for the restart");

        for (const one of report.players) {
            assert.ok(one.notices >= 1, `${one.name} given notice`);
            assert.equal(one.closed, "server-restarting");
            assert.equal(one.same, true, `${one.name} came back as who they were`);
            assert.equal(one.hero, true, `${one.name}'s hero was there`);
            assert.ok(one.tries >= 1 && one.out > 0);
        }

        assert.match(drillWords(report), /^3 of 3 players back after 2 seconds' notice and the restart/);
        assert.match(drillWords(report), /Passed: everyone back in time, as who they were, no character lost\.$/);
    });
});
