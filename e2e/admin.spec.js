import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { FRAME, Meter } from "../client/js/app/measure.js";
import { PHASES } from "../client/js/app/telemetry.js";
import { SPEAKS } from "../client/js/core/netplay.js";
import { CRITICAL_TESTS, criticalEntry } from "../server/criticaltests.js";
import { SERVER_VERSION } from "../server/storage/versions.js";
import { WorldServer } from "../server/world-server.js";
import { expect, test } from "./fixtures.js";

// The world server's management page (generated/world_server_plan.md §10, §15 S4), in a browser, as
// its owner uses it on the server's own computer: a world made, started and set aside, backed up by
// hand and restored, a player's lost ticket reissued (the old one no longer works, the new one
// does), exported, deleted with its name typed, and brought in again from its export. And from
// the Wi-Fi, the page asks for the admin key first. And a world's crash reports, as its players'
// games sent them: shown, copied and cleared; and its measured runs, the same, with their minutes
// as a table. And its Updates: a newer version found, with its notes, and the commands that update
// a server run from a copy of the repository. And its
// Archive: the whole server archived, the archive opened, and its worlds brought in as new ones.
// And Health's charts: the last day and the last week drawn from what the server keeps of them.

test.describe.configure({ mode: "default" });

// Short codes hashed cheaply (the server's own cost is for a Mac, not a test)
const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });

let server;
let folder;
let releases;

test.beforeAll(async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-e2e-admin-"));

    // (The project's releases, as GitHub lists them: a newer server)
    releases = http.createServer((request, response) => {
        const asset = (name) => ({ name, browser_download_url: `http://127.0.0.1:${releases.address().port}/${name}` });

        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(JSON.stringify([{ tag_name: "server-v99.0.0", body: "Worlds bring their weather with them.", html_url: "https://example.invalid/99.0.0", assets: [asset("pellagos-server-99.0.0.tar.gz"), asset("pellagos-server-99.0.0.tar.gz.sig")] }]));
    });
    await new Promise((resolve) => releases.listen(0, "127.0.0.1", resolve));

    server = await WorldServer.open(folder, { cost: CHEAP, awake: () => ({ stop() {} }), update: { releases: `http://127.0.0.1:${releases.address().port}/releases` } });
    await server.listen(0, "127.0.0.1");
    await server.listenAdmin(0);
});

test.afterAll(async () => {
    await server?.close();
    await new Promise((resolve) => releases?.close(resolve) ?? resolve());
    await rm(folder, { recursive: true, force: true });
});

// A call to the play port's API, as a player's game makes it (it reads views): { status, json }
async function enter(body) {
    const response = await fetch(`http://127.0.0.1:${server.port}/api/v1/enter`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ speaks: SPEAKS, ...body }) });

    return { status: response.status, json: await response.json() };
}

test("the management page on the server's computer: a world made, started, set aside, backed up and restored, a player's ticket reissued, exported, deleted with its name typed, and brought in again", async ({ page }) => {
    test.setTimeout(360000);

    const errors = [];

    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`http://localhost:${server.adminPort}/`);

    // (On the computer itself: no key asked for, the admin key shown)
    await expect(page.locator("#who")).toContainText("on this computer");
    await expect(page.locator("#overview")).toContainText(server.adminKey);
    await expect(page.locator("#overview")).toContainText(server.identity.id);

    // Alerts (the scaling plan's 6A-6): off till an address is set; one that isn't https is
    // refused with why; set, it's never shown again; and stopped. (Nothing's sent here: the
    // rules are worked out by the server as it's run, server/serve.js)
    const alerts = page.locator("#overview section", { has: page.locator("[data-alerts]") });

    await expect(alerts.locator("[data-alerts-firing]")).toHaveText("Nothing's wrong that it knows of.");
    await expect(alerts).toContainText("Off: no address set");
    await alerts.locator("summary").click();
    await alerts.locator('input[name="webhook"]').fill("http://alerts.example.invalid/thornhold");
    await alerts.getByRole("button", { name: "Save" }).click();
    await expect(alerts.locator('[role="status"]')).toContainText("Only an https address is taken");
    await alerts.locator('input[name="webhook"]').fill("https://alerts.example.invalid/thornhold");
    await alerts.getByRole("button", { name: "Save" }).click();
    await expect(alerts).toContainText("On. None sent yet");
    await expect(page.locator("#overview")).not.toContainText("alerts.example.invalid");
    expect(await server.tokens.get("alerts:webhook")).toBe("alerts.example.invalid/thornhold");
    await alerts.locator("summary").click();
    await expect(alerts.getByRole("button", { name: "Send a test alert" })).toBeVisible();
    await alerts.getByRole("button", { name: "Stop alerts" }).click();
    await expect(alerts).toContainText("Off: no address set");
    expect(await server.tokens.get("alerts:webhook")).toBe(null);

    // A world made
    await page.locator('[data-tab="new"]').click();
    await page.locator('#new [name="name"]').fill("Ashby");
    await page.locator('#new [name="seed"]').fill("5");
    await page.locator('#new [name="characters"]').selectOption("own");
    await page.locator('#new button[type="submit"]').click();

    const shown = page.locator("#shown");

    await expect(shown.locator("#showntitle")).toHaveText("Ashby is made");

    const [ownerKey, playerKey] = await shown.locator(".shown-value").allTextContents();

    expect(playerKey).toMatch(/^[0-9A-Z]{5}(-[0-9A-Z]{5}){5}$/);
    await expect(shown.locator("a").first()).toHaveAttribute("href", new RegExp(`#server=localhost%3A${server.port}&id=${server.identity.id}&world=[a-z0-9]{10}&key=${ownerKey}$`));
    await page.locator("#shownclose").click();

    const card = page.locator("#worlds .card", { hasText: "Ashby" });

    await expect(card).toBeVisible();
    await expect(card.locator(".life")).toHaveText("Set aside");
    await expect(card).toContainText("Never played");

    const world = await card.getAttribute("data-world");

    // Its invite link: one for anyone, to the game on this server (on its Wi-Fi alone, the server
    // being closed to the internet), with the world's players' key, a code to scan and what they do
    await card.getByRole("button", { name: "Invite players" }).click();
    await expect(shown.locator("#showntitle")).toHaveText("Invite players to Ashby");
    await expect(shown).toContainText("It works only on this Wi-Fi");
    await expect(shown.locator(".qr img")).toBeVisible();
    await expect(shown.locator(".world-help li")).toHaveCount(3);
    await expect(shown.locator("a").first()).toHaveAttribute("href", new RegExp(`^http://[^/]+:${server.port}/#server=[^&]+&id=${server.identity.id}&world=${world}&key=${playerKey}$`));
    await page.locator("#shownclose").click();

    // Started, saved by hand, then set aside: saved
    await card.getByRole("button", { name: "Start" }).click();
    await expect(page.locator("#status")).toHaveText("Ashby is open.", { timeout: 60000 });
    await card.getByRole("button", { name: "Save now" }).click();
    await expect(page.locator("#status")).toHaveText("Ashby is saved.", { timeout: 60000 });
    await expect(card.getByRole("button", { name: "Set aside" })).toBeVisible();
    await card.getByRole("button", { name: "Set aside" }).click();
    await expect(page.locator("#status")).toHaveText("Ashby is set aside: saved, and using nothing.", { timeout: 60000 });
    await expect(card.locator(".life")).toHaveText("Set aside");
    await expect(card.locator(".words")).toContainText("Set aside: saved at day 1");

    // Backed up by hand, and restored from it (backed up as it was first)
    await card.getByRole("button", { name: "Backups" }).click();

    const dialog = page.locator("#world");

    await expect(dialog.locator("#worldname")).toHaveText("Ashby");
    await expect(dialog.locator("tbody tr", { hasText: "The latest save" })).toBeVisible();
    await dialog.getByRole("button", { name: "Back up now" }).click();

    const byHand = dialog.locator("tbody tr", { hasText: "Made by hand" });

    await expect(byHand).toBeVisible({ timeout: 30000 });
    await byHand.getByRole("button", { name: "Restore" }).click();
    await expect(page.locator("#confirmtitle")).toHaveText("Restore Ashby");
    await page.locator("#confirmgo").click();
    await expect(dialog.locator("tbody tr", { hasText: "Before a restore" })).toBeVisible({ timeout: 30000 });

    // A player who's lost their ticket given a new one: the old no longer works, the new one does
    const first = await enter({ world, key: playerKey });

    expect(first.status).toBe(200);

    // (And a hero of theirs kept here, which the world's owner exports as a character file)
    await server.worlds.get(world).heroes.keep(first.json.player, { hero: { name: "Ada", race: "human", weapon: "sword", shape: { macro: {} }, look: { skin: {}, hair: {} } }, progress: { gold: 12 } });
    await dialog.locator('[data-world-tab="players"]').click();

    const row = dialog.locator(`tr[data-player="${first.json.player}"]`);

    await expect(row).toBeVisible();
    await expect(row).toContainText("Heroes: Ada");

    const [heroes] = await Promise.all([page.waitForEvent("download"), row.getByRole("button", { name: "Export heroes" }).click()]);

    expect(heroes.suggestedFilename()).toBe("Ada.pellagos-character");
    expect(JSON.parse(await readFile(await heroes.path(), "utf8")).characters.map((one) => [one.save.hero.name, one.progress.gold])).toEqual([["Ada", 12]]);
    await row.getByRole("button", { name: "New ticket" }).click();
    await expect(shown.locator("#showntitle")).toContainText("A new ticket");

    const link = await shown.locator("a").first().getAttribute("href");
    const ticket = new URLSearchParams(link.slice(link.indexOf("#") + 1)).get("ticket");

    expect(link).toContain(`#server=`);
    expect(ticket).toMatch(/^[A-Za-z0-9_-]{22}$/);
    await page.locator("#shownclose").click();
    expect((await enter({ world, ticket: first.json.ticket })).json.error).toBe("key");
    expect((await enter({ world, ticket })).json.player).toBe(first.json.player);

    // What it does with its players' characters switched, while it's set aside
    await dialog.locator('[data-world-tab="settings"]').click();
    await dialog.locator('select[name="characters"]').selectOption("visiting");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.locator("#worldstatus")).toHaveText("Saved.");
    expect(server.metaOf(world).heroes).toBe("brought");
    await page.locator("#worldclose").click();
    await expect(card).toContainText("Visiting: players bring their own, kept on their devices");

    // Taken offline, asked first: nobody let in, its owner neither; then back online
    await card.getByRole("button", { name: "Take offline" }).click();
    await page.getByRole("button", { name: "Take it offline" }).click();
    await expect(card.locator(".life")).toHaveText("Offline");
    await expect(card).toContainText("Nobody: it's offline");
    expect((await enter({ world, key: ownerKey })).json.error).toBe("offline");
    await card.getByRole("button", { name: "Bring online" }).click();
    await expect(card.getByRole("button", { name: "Take offline" })).toBeVisible();
    expect((await enter({ world, key: ownerKey })).status).toBe(200);

    // What's happened to it, as Activity has it
    await page.locator('[data-tab="activity"]').click();
    await expect(page.locator("#activity")).toContainText("was given a new ticket");
    await expect(page.locator("#activity")).toContainText("Restored from");
    await page.locator('[data-tab="worlds"]').click();

    // Exported, to bring in again once it's gone
    const exported = page.waitForEvent("download");
    const file = path.join(folder, "ashby.pellagos.json.gz");

    await card.getByRole("button", { name: "Export" }).click();
    await (await exported).saveAs(file);
    await expect(page.locator("#status")).toHaveText("Ashby exported: it's in your downloads.");

    // Deleted, its name typed (the wrong name first)
    await card.getByRole("button", { name: "Delete" }).click();
    await page.locator("#confirmname").fill("Ash");
    await page.locator("#confirmgo").click();
    await expect(page.locator("#confirmstatus")).toHaveText('Type "Ashby" to go on.');
    await page.locator("#confirmname").fill("Ashby");
    await page.locator("#confirmgo").click();
    await expect(page.locator("#status")).toHaveText("Ashby was deleted.");
    await expect(page.locator("#worlds")).toContainText("No worlds yet");
    expect(server.metaOf(world)).toBe(null);

    // (The server's own journal keeps that it was)
    await page.locator('[data-tab="activity"]').click();
    await expect(page.locator("#activity")).toContainText('The world "Ashby"');

    // Brought in again from its export: a new world, with keys of its own, as it was
    await page.locator('[data-tab="new"]').click();
    await page.locator("#importbutton").click();
    await expect(page.locator("#importstatus")).toHaveText("Choose the exported file first (a .json.gz).");
    await page.locator("#importfile").setInputFiles(file);
    await page.locator("#importbutton").click();
    await expect(shown.locator("#showntitle")).toHaveText("Ashby is brought in", { timeout: 30000 });

    const [broughtOwner, broughtPlayer] = await shown.locator(".shown-value").allTextContents();

    expect([broughtOwner, broughtPlayer]).not.toContain(playerKey);
    await page.locator("#shownclose").click();

    const brought = page.locator("#worlds .card", { hasText: "Ashby" });

    await expect(brought).toBeVisible();
    await expect(brought).toContainText("Visiting: players bring their own, kept on their devices");
    expect(await brought.getAttribute("data-world")).not.toBe(world);
    expect(server.metaOf(await brought.getAttribute("data-world")).seed).toBe(5);

    expect(errors).toEqual([]);
});

test("Moderation: a report of a player whose hero the world keeps; the hero renamed from there, by its new name in the world's keeping and in the audit log; the report then dismissed", async ({ page }) => {
    const made = await server.createWorld({ name: "Namefield", seed: 51, race: "human", heroes: "kept" });
    const [rude, other] = [await enter({ world: made.world, key: made.playerKey }), await enter({ world: made.world, key: made.playerKey })];
    const heroes = server.worlds.get(made.world).heroes;

    await heroes.keep(rude.json.player, { hero: { name: "Rudeword", race: "human", weapon: "sword", shape: { macro: {} }, look: { skin: {}, hair: {} } }, progress: { gold: 3 } });

    const report = server.playerReports.make({ world: made.world, why: "other", by: { player: other.json.player, identity: null, name: "Wren" }, about: { player: rude.json.player, identity: null, name: "Rudeword" } });

    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="moderation"]').click();

    const card = page.locator(`#moderation [data-report="${report.id}"]`);

    await expect(card.locator("h3")).toHaveText("Rudeword: Something else");
    await expect(card).toContainText("Reported by Wren in Namefield");
    await expect(card).toContainText("They came in by a key alone");
    await expect(card.locator('[data-rename] select[name="hero"] option')).toHaveText(["Rudeword"]);

    // A name that isn't one: refused, said so, nothing changed
    await card.locator('input[name="reason"]').fill("An offensive name");
    await card.locator('[data-rename] input[name="name"]').fill("B4d!");
    await card.getByRole("button", { name: "Rename" }).click();
    await page.locator("#confirmgo").click();
    await expect(page.locator("#moderation [role=status]")).toContainText("A hero's name is 2 to 20 letters");
    expect((await heroes.list(rude.json.player)).map(({ name }) => name)).toEqual(["Rudeword"]);

    // Renamed: kept by the new name, the report upheld, and a line in the audit log
    await card.locator('[data-rename] input[name="name"]').fill("Bramble");
    await card.getByRole("button", { name: "Rename" }).click();
    await expect(page.locator("#confirmtitle")).toHaveText("Rename Rudeword");
    await page.locator("#confirmgo").click();
    await expect(page.locator("#moderation [role=status]")).toHaveText("Renamed Bramble.");
    expect((await heroes.list(rude.json.player)).map(({ name }) => name)).toEqual(["Bramble"]);
    await expect(page.locator("#moderation [data-audit]")).toContainText("Renamed: Rudeword. An offensive name");
    await expect(page.locator(`#moderation [data-report="${report.id}"]`)).toHaveCount(0);
    expect(server.playerReports.get(report.id).reviewed.outcome).toBe("upheld");

    // Another report, dismissed: gone from the tab, and that's in the log too
    const second = server.playerReports.make({ world: made.world, why: "spam", by: { player: rude.json.player, identity: null, name: "Bramble" }, about: { player: other.json.player, identity: null, name: "Wren" } });

    await page.locator("#moderation").getByRole("button", { name: "Again" }).click();
    await page.locator(`#moderation [data-report="${second.id}"]`).getByRole("button", { name: "Dismiss" }).click();
    await expect(page.locator("#moderation [role=status]")).toHaveText("Dismissed.");
    await expect(page.locator("#moderation [data-audit] li").first()).toContainText("Report dismissed: Wren");
    expect(server.playerReports.get(second.id).reviewed.outcome).toBe("dismissed");
});

test("from the Wi-Fi, the page at /admin asks for the admin key first", async ({ page }) => {
    await page.goto(`http://127.0.0.1:${server.port}/admin`);
    await expect(page.locator("#signin")).toBeVisible();
    await expect(page.locator("#tabs")).toBeHidden();

    await page.locator("#signinkey").fill("AAAAA-AAAAA-AAAAA-AAAAA-AAAAA-AAAAA");
    await page.locator("#signin button").click();
    await expect(page.locator("#signinstatus")).not.toBeEmpty();
    await expect(page.locator("#tabs")).toBeHidden();

    await page.locator("#signinkey").fill(server.adminKey);
    await page.locator("#signin button").click();
    await expect(page.locator("#who")).toContainText("from the Wi-Fi");
    await expect(page.locator("#overview")).toContainText("with the admin key");
    await expect(page.locator("#overview")).not.toContainText(server.adminKey);
});

test("a world's crash reports: those its players' games sent, the newest first, copied all together or one at a time, and cleared", async ({ page }) => {
    const errors = [];

    page.on("pageerror", (error) => errors.push(error.message));

    // (Two sent by a player's game, as it sends them coming back into the world it fell over in)
    const made = await server.createWorld({ name: "Wrenfold", seed: 9, race: "human" });
    const entered = await enter({ world: made.world, key: made.playerKey });
    const log = (summary, at) => ({ build: "b1", code: "abc1234567", built: null, events: [{ kind: "crash", summary, at, state: { quality: "low" } }, { kind: "freeze", summary: "A freeze", at }] });

    for (const [summary, at] of [["The game stopped while playing (one)", "2026-10-27T10:00:00.000Z"], ["The game stopped while playing (two)", "2026-10-27T11:00:00.000Z"]]) {
        const sent = await fetch(`http://127.0.0.1:${server.port}/api/v1/worlds/${made.world}/crashes`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${entered.json.session}` }, body: JSON.stringify({ report: log(summary, at) }) });

        expect(sent.status).toBe(200);
    }

    // The world's Crash reports: each, the newest first, who sent it and the code it was
    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="worlds"]').click();
    await page.locator("#worlds .card", { hasText: "Wrenfold" }).getByRole("button", { name: "Crash reports" }).click();

    const dialog = page.locator("#world");
    const rows = dialog.locator("tbody tr[data-crash]");

    await expect(dialog.locator('[data-world-tab="crashes"]')).toHaveAttribute("aria-current", "page");
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText("The game stopped while playing (two)");
    await expect(rows.last()).toContainText("The game stopped while playing (one)");
    await expect(rows.first()).toContainText(entered.json.player);
    await expect(rows.first()).toContainText("abc1234567");
    await expect(rows.first()).toContainText("2 events in its log");

    // Copied all together, and one alone: what's given the clipboard kept here (a headless
    // browser's clipboard not to be read back), or refused once `refused`
    await page.evaluate(() =>
        Object.defineProperty(navigator.clipboard, "writeText", {
            value: async (text) => {
                if (window.refused) {
                    throw new Error("Not allowed");
                }

                window.copied = text;
            },
        }),
    );
    await dialog.getByRole("button", { name: "Copy all" }).click();
    await expect(dialog.locator(".warning")).toHaveText("Copied all 2.");

    const all = JSON.parse(await page.evaluate(() => window.copied));

    expect(all.world).toEqual({ id: made.world, name: "Wrenfold" });
    expect(all.reports.map(({ events }) => events[0].summary)).toEqual(["The game stopped while playing (two)", "The game stopped while playing (one)"]);
    expect(all.reports[0]).toMatchObject({ player: entered.json.player, from: "home", build: "b1", code: "abc1234567", crashed: "2026-10-27T11:00:00.000Z" });

    await rows.last().getByRole("button", { name: "Copy" }).click();

    const one = JSON.parse(await page.evaluate(() => window.copied));

    expect(one.world).toEqual({ id: made.world, name: "Wrenfold" });
    expect(one.events.map(({ kind }) => kind)).toEqual(["crash", "freeze"]);
    expect(one.events[0].summary).toBe("The game stopped while playing (one)");

    // Where the browser won't copy: shown selected, to copy by hand
    await page.evaluate(() => (window.refused = true));
    await rows.first().getByRole("button", { name: "Copy" }).click();
    await expect(dialog.locator("textarea.copy-out")).toBeVisible();
    expect(JSON.parse(await dialog.locator("textarea.copy-out").inputValue()).events[0].summary).toBe("The game stopped while playing (two)");

    // Cleared, asked first: none, here and on the server
    await dialog.getByRole("button", { name: "Clear" }).click();
    await expect(page.locator("#confirmtitle")).toHaveText("Clear Wrenfold's crash reports");
    await page.locator("#confirmgo").click();
    await expect(dialog).toContainText("None: no game has fallen over in it and sent one.");
    await expect(rows).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Copy all" })).toBeDisabled();
    expect(await server.worlds.get(made.world).crashes.list()).toEqual([]);
    await page.locator("#worldclose").click();
    expect(errors).toEqual([]);
});

test("a world's measured runs: one a player's game sent, read by the admin with its minutes as a table, copied and cleared", async ({ page }) => {
    const errors = [];

    page.on("pageerror", (error) => errors.push(error.message));

    // (A run's report as the game makes it, client/js/app/measure.js: a minute and a half of
    // frames at 60 a second, one in fifty late, sent by a player in the world as the game sends it)
    const made = await server.createWorld({ name: "Marrowdene", seed: 9, race: "human" });
    const entered = await enter({ world: made.world, key: made.playerKey });
    const meter = new Meter({ minutes: 1.5 });

    for (let n = 0; !meter.done; n++) {
        meter.frame[FRAME.interval] = n % 50 ? 1000 / 60 : 70;
        meter.frame[FRAME.work] = 9;
        PHASES.forEach((name, k) => (meter.frame[FRAME.phases + k] = 1 + k / 4));
        meter.observe(n % 3 ? 0 : 1, 180);

        if (n % 120 === 0) {
            meter.memory(310 + (n % 7));
        }
    }

    const report = meter.report({ name: "kitchen-table", began: "2026-11-12T09:00:00.000Z", code: "abc1234567", build: "b1", quality: "high", hz: 60, world: { map: "town", players: 8 }, device: { agent: "test" } });
    const sent = await fetch(`http://127.0.0.1:${server.port}/api/v1/worlds/${made.world}/measures`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${entered.json.session}` }, body: JSON.stringify({ report }) });

    expect(sent.status).toBe(200);

    // The world's Measured runs: the run, who sent it, how long it was and how it went
    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="worlds"]').click();
    await page.locator("#worlds .card", { hasText: "Marrowdene" }).getByRole("button", { name: "Measured runs" }).click();

    const dialog = page.locator("#world");
    const rows = dialog.locator("tbody tr[data-measure]");

    await expect(dialog.locator('[data-world-tab="measures"]')).toHaveAttribute("aria-current", "page");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("kitchen-table");
    await expect(rows.first()).toContainText("1:30");
    await expect(rows.first()).toContainText(entered.json.player);
    await expect(rows.first()).toContainText("abc1234567");
    await expect(rows.first()).toContainText(`Frames ${report.total.interval.p50} ms (95 in 100 within ${report.total.interval.p95} ms)`);
    await expect(rows.first()).toContainText(`${Math.round((report.over[50] / report.frames) * 1000) / 10}% over 50 ms; held 316 MB`);
    await expect(rows.first()).toContainText(`drawn at high; 60 frames a second asked for; 8 in the world; heat ${report.heat}`);
    expect(report.heat).toBe(1);
    expect(report.gpuBound).toBe(null);

    // Its minutes, a row each: the whole one, and the half
    await rows.first().getByRole("button", { name: "Minutes" }).click();

    const minutes = dialog.locator("[data-measure-rows] tbody tr");

    await expect(minutes).toHaveCount(2);
    await expect(minutes.first().locator("td")).toHaveText(["1", String(report.rows[0].frames), String(report.rows[0].interval[0]), String(report.rows[0].interval[1]), "70", String(report.rows[0].work[1]), String(report.rows[0].perStep[1]), String(report.rows[0].over[1]), "316"]);
    await expect(minutes.last().locator("td").first()).toHaveText("2 (30 s)");

    // Copied: the report as it was sent, with who sent it and which world
    await page.evaluate(() => Object.defineProperty(navigator.clipboard, "writeText", { value: async (text) => (window.copied = text) }));
    await rows.first().getByRole("button", { name: "Copy" }).click();
    await expect(dialog.locator(".warning")).toHaveText("Copied.");

    const one = JSON.parse(await page.evaluate(() => window.copied));

    expect(one.world).toEqual({ id: made.world, name: "Marrowdene" });
    expect(one).toMatchObject({ player: entered.json.player, from: "home", run: "kitchen-table", minutes: 1.5, seconds: 90, done: true, code: "abc1234567" });
    expect(one.report).toEqual(report);

    await dialog.getByRole("button", { name: "Copy all" }).click();
    await expect(dialog.locator(".warning")).toHaveText("Copied the run.");
    expect(JSON.parse(await page.evaluate(() => window.copied)).runs.map(({ run }) => run)).toEqual(["kitchen-table"]);

    // Cleared, asked first: none, here and on the server
    await dialog.getByRole("button", { name: "Clear" }).click();
    await expect(page.locator("#confirmtitle")).toHaveText("Clear Marrowdene's measured runs");
    await page.locator("#confirmgo").click();
    await expect(dialog).toContainText("None: no game has been measured in it.");
    await expect(rows).toHaveCount(0);
    expect(await server.worlds.get(made.world).measures.list()).toEqual([]);
    await page.locator("#worldclose").click();
    expect(errors).toEqual([]);
});

test("Health's charts: the last day drawn from what the server's kept, the server's and a world's, and the last week when Week's chosen", async ({ page }) => {
    const errors = [];

    page.on("pageerror", (error) => errors.push(error.message));

    // (What the server would have kept, had it been up: three days ago, 40 games linked; from
    // three hours ago to two, 7 of them, and a world's slowest steps 20 ms, then 60: put in its
    // history as its own sampling puts them, a point every ten seconds' worth, oldest first)
    const made = await server.createWorld({ name: "Harrowmere", seed: 4, race: "human" });
    const now = Date.now();
    const hour = 3600000;

    server.history.record(now - 72 * hour, [{ id: "sockets", value: 40 }]);

    for (let at = now - 3 * hour; at <= now - 2 * hour; at += 60000) {
        server.history.record(at, [
            { id: "sockets", value: 7 },
            { id: "step-p99", world: made.world, value: at < now - 2.5 * hour ? 20 : 60 },
        ]);
    }

    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="health"]').click();

    const health = page.locator("#health");
    const charts = health.locator(".panel", { has: page.getByRole("button", { name: "Week" }) });
    const linked = charts.locator("figure.chart", { hasText: "Players' games linked" });
    const steps = charts.locator(".chart-group", { hasText: "Harrowmere" }).locator("figure.chart", { hasText: "Steps, slowest 1%" });

    // The last day: the hour of 7 drawn as a line of several points, and not the 40 of three days ago
    await expect(charts.locator("h2")).toHaveText("The last day");
    await expect(charts.getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "true");
    await expect(charts.getByRole("button", { name: "Week" })).toHaveAttribute("aria-pressed", "false");
    await expect(charts).toContainText("A point every 2 minutes");
    await expect(linked).toHaveAttribute("aria-label", /^Players' games linked: now .*, at most 7$/);
    await expect(linked.locator("path.chart-line")).toHaveAttribute("d", /^M[\d.]+ [\d.]+(L[\d.]+ [\d.]+){5,}/);

    // (The world's, under its name: its slowest steps, with the dashed line at a step's 50 ms)
    await expect(steps).toHaveAttribute("aria-label", /^Steps, slowest 1%, Harrowmere: now .*, at most 60 ms$/);
    await expect(steps.locator(".chart-foot")).toContainText("the dashed line is 50 ms");
    await expect(steps.locator("line.chart-limit")).toHaveCount(1);
    await expect(linked.locator("line.chart-limit")).toHaveCount(0);

    const day = await linked.locator("path.chart-line").getAttribute("d");

    // The last week: the same things, a point every fifteen minutes, the 40 among them
    await charts.getByRole("button", { name: "Week" }).click();
    await expect(charts.locator("h2")).toHaveText("The last week");
    await expect(charts.getByRole("button", { name: "Week" })).toHaveAttribute("aria-pressed", "true");
    await expect(charts.getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "false");
    await expect(charts).toContainText("A point every 15 minutes");
    await expect(linked).toHaveAttribute("aria-label", /^Players' games linked: now .*, at most 40$/);
    await expect(steps).toHaveAttribute("aria-label", /at most 60 ms$/);
    expect(await linked.locator("path.chart-line").getAttribute("d")).not.toBe(day);

    // And back to the day
    await charts.getByRole("button", { name: "Day" }).click();
    await expect(charts.locator("h2")).toHaveText("The last day");
    await expect(linked).toHaveAttribute("aria-label", /at most 7$/);
    expect(errors).toEqual([]);
});

test("Server tests: the server's own suites listed by group; a quick look played on the server's own computer from the page, followed as it goes, its result kept with its numbers and copied out as text; asked first with players in; cleared", async ({ page }) => {
    // (A world of 8 made and played 20 s in a process of its own: longer than most here)
    test.setTimeout(240000);

    const errors = [];

    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="servertests"]').click();

    const tab = page.locator("#servertests");
    const top = tab.locator(".panel", { hasText: "The server's own suites" });

    // Its suites, by group, each with about how long it takes; the pack in series; no results yet
    await expect(tab.locator(".panel h2")).toHaveText(["Capture Critical Testing Data", "Server tests", "Load", "Step", "Soak", "Restart", "Link", "The whole report", "The first replicated world: gate (a)", "More than 8 in a public world: gate (b)", "Restore drill", "Results"]);
    await expect(tab.locator('tr[data-test="load-gate"]')).toContainText("Stage 1's gate");
    await expect(tab.locator('tr[data-test="load-gate"]')).toContainText("about 15 min");
    await expect(tab.locator('tr[data-test="soak-120"]')).toContainText("about 2 hours");
    await expect(tab.locator('tr[data-test="load-table"]')).toContainText("noted, not judged");
    await expect(tab.locator('tr[data-test="drain-drill"]')).toContainText("no character lost");
    await expect(top.getByRole("button", { name: /^Run all in series \(7 tests, about \d+ min\)$/ })).toBeVisible();
    await expect(top).toContainText("Nobody's in: a good time to run them.");
    await expect(tab).toContainText("None yet: no test has been run here.");

    // The plan's gate (a), as this server can tell it: what the build holds met, and the seven
    // the owner waived on 26 December 2026 (each saying so, with nothing to say of it), the rest
    // not yet; the one left to its keeper said done here, and taken back; a test it reads run from its line
    const gate = tab.locator(".panel", { hasText: "The first replicated world: gate (a)" });

    await expect(gate.locator("#gatea")).toHaveText("13 of 17 conditions are met.");
    await expect(gate.locator("dl.facts")).toContainText("How worlds here are playedReplicated, every one");
    await expect(gate.locator('tr[data-gate="forecast"]')).toContainText("Met");
    await expect(gate.locator('tr[data-gate="forecast"]')).toContainText("Held by test/forecast.test.js");
    await expect(gate.locator('tr[data-gate="shadow"]')).toContainText("Not run here yet: Server tests, Shadow soak.");
    await expect(gate.locator('tr[data-gate="shadow"]').getByRole("button", { name: "Run its test" })).toBeEnabled();
    for (const waived of ["kill-switch", "rollback-mac", "rollback-linux", "p2", "p3", "p4", "p5"]) {
        await expect(gate.locator(`tr[data-gate="${waived}"]`)).toContainText("Met");
        await expect(gate.locator(`tr[data-gate="${waived}"]`)).toContainText("Waived by the owner, 26 December 2026.");
        await expect(gate.locator(`tr[data-gate="${waived}"]`).getByRole("button")).toHaveCount(0);
    }

    await expect(gate.locator('tr[data-gate="nights"]')).toContainText("The nightly Scale workflow on GitHub plays it");
    await gate.locator('tr[data-gate="nights"]').getByRole("button", { name: "Say it's done" }).click();
    await expect(tab.locator("#gatea")).toHaveText("14 of 17 conditions are met.");
    await expect(tab.locator('tr[data-gate="nights"]')).toContainText(/Said done by .+, \d{4}-\d\d-\d\d\./);
    await tab.locator('tr[data-gate="nights"]').getByRole("button", { name: "Take it back" }).click();
    await expect(tab.locator("#gatea")).toHaveText("13 of 17 conditions are met.");
    await expect(tab.locator('tr[data-test="soak-shadow"]')).toContainText("Shadow soak, 10 minutes");

    // And gate (b), the cap past 8: read from how the server's set and kept, and saying so raises nothing
    const second = tab.locator(".panel", { hasText: "More than 8 in a public world: gate (b)" });

    await expect(second.locator("#gateb")).toHaveText(/^\d+ of 27 conditions are met\.$/);
    await expect(second.locator("dl.facts")).toContainText("The most a world here may take now8");
    await expect(second.locator('tr[data-gate="offsite"]')).toContainText("No bucket's set for them");
    await expect(second.locator('tr[data-gate="soak-steps"]')).toContainText("Not played here yet: Performance, 20 players or more, starting fights.");
    await expect(second.locator('tr[data-gate="hardening"]')).toContainText("Held by test/hardening.test.js");
    await expect(second.locator('tr[data-gate="drain"]').getByRole("button", { name: "Run its test" })).toBeEnabled();
    await second.locator('tr[data-gate="legal"]').getByRole("button", { name: "Say it's done" }).click();
    await expect(tab.locator('tr[data-gate="legal"]')).toContainText(/Said done by .+, \d{4}-\d\d-\d\d\./);
    await tab.locator('tr[data-gate="legal"]').getByRole("button", { name: "Take it back" }).click();
    await expect(tab.locator('tr[data-gate="legal"]')).toContainText("Yours to do");
    await expect(second.locator("dl.facts")).toContainText("The most a world here may take now8");

    // The whole of it copied as one text, for whoever reads it and isn't at this computer
    await page.evaluate(() => Object.defineProperty(navigator.clipboard, "writeText", { value: async (text) => (window.copied = text), configurable: true }));
    await tab.locator("#copyreport").click();
    await expect(tab.locator('p.warning[role="status"]').first()).toHaveText("Copied the whole report: paste it to whoever reads it.");
    expect(await page.evaluate(() => window.copied)).toMatch(/^Pellagos server report[\s\S]*Gate \(a\), the first replicated world: 13 of 17 conditions met[\s\S]*Gate \(b\), more than 8 in a public world: \d+ of 27 conditions met[\s\S]*Server tests: the latest result of each/);

    // Begun: said to be going, with a way to stop it, and no other to be begun meanwhile; ended, its result
    await tab.locator('tr[data-test="load-quick"]').getByRole("button", { name: "Run" }).click();
    await expect(tab.locator("#servertestgoing")).toContainText("Going: A quick look", { timeout: 30000 });
    await expect(tab.getByRole("button", { name: "Stop" })).toBeVisible();
    await expect(tab.locator('tr[data-test="step-budget"]').getByRole("button", { name: "Run" })).toBeDisabled();

    const row = tab.locator('#servertestresults tr[data-test="load-quick"]');

    await expect(row).toBeVisible({ timeout: 200000 });
    await expect(row).toContainText("Noted");
    await expect(row).toContainText("Nobody");
    await expect(row).toContainText(/Step, mean: \d+\.\d\d ms/);
    await expect(row).toContainText("Players: 8");

    // Copied out: its whole text, shown too (to copy by hand where the page isn't let)
    await row.getByRole("button", { name: "Copy the result" }).click();

    const text = await tab.locator("textarea.copy-out").inputValue();

    expect(text).toContain("Pellagos server test result");
    expect(text).toContain("Test: A quick look (load-quick)");
    expect(text).toContain("Verdict: noted (its numbers are noted, not judged)");
    expect(text).toContain("The live server meanwhile: 0 players in");
    expect(text).toContain("=== 1 of 1: 8 players spread, walking, 20 s, seed 2");
    // (What the load itself says of the run: its steps' mean, and nothing gone wrong)
    expect(text).toMatch(/mean \d/);
    expect(text).not.toContain("(It ended with");

    // And the table, a line a result
    await tab.getByRole("button", { name: "Copy the table" }).click();
    expect(await tab.locator("textarea.copy-out").inputValue()).toMatch(/^Pellagos server tests\nstarted\ttest\tverdict[^\n]*\n[^\n]*\tA quick look\tnoted\t\d+ s\t0, 0, 0\tPlayers: 8; /);

    // With players in: asked first, saying what it costs them; not gone on with, nothing's begun; gone on with, it's played and its result says they were in
    server.registry.entries.set("somewhere", { thread: { state: { present: 2 } } });
    server.manage.serverTests.playing = async (script, args, onChild) => {
        onChild({ kill() {} });

        return { out: "Played.\n", said: "", code: 0, killed: false };
    };

    try {
        await tab.getByRole("button", { name: "Again" }).click();
        await expect(top).toContainText("2 players are in now: you'll be asked before a test starts.");
        await tab.locator('tr[data-test="drain-drill"]').getByRole("button", { name: "Run" }).click();
        await expect(page.locator("#confirmtitle")).toHaveText("2 players are in");
        await expect(page.locator("#confirm")).toContainText("they'll be slower meanwhile");
        await page.locator("#confirmback").click();
        expect(server.manage.serverTests.status().going).toBe(false);
        await tab.locator('tr[data-test="drain-drill"]').getByRole("button", { name: "Run" }).click();
        await page.locator("#confirmgo").click();

        const drill = tab.locator('#servertestresults tr[data-test="drain-drill"]');

        await expect(drill).toContainText("Passed", { timeout: 30000 });
        await expect(drill).toContainText("2 at the most");
    } finally {
        server.registry.entries.delete("somewhere");
    }

    // The restore drill: never proved yet, due weekly; run now (played here, as the drill writes
    // its report), and the backups are proved, with what it restored
    const drill = tab.locator(".panel", { has: page.locator("h2", { hasText: /^Restore drill$/ }) });

    await expect(drill.locator("#restoreverified")).toHaveText("The backups have never been proved to restore.");
    await expect(drill).toContainText("It runs by itself every 7 days, at night");
    server.restoreDrills.playing = async (script, args, onChild) => {
        onChild({ kill() {} });
        await writeFile(args.at(-1), JSON.stringify({ ok: true, took: 6500, worlds: [{}, {}, {}], heroes: 14, checked: 14, unbacked: ["abc"], failures: [] }));

        return { out: "", said: "", code: 0, killed: false };
    };
    await drill.getByRole("button", { name: "Run a restore drill now" }).click();
    await expect(drill.locator("#restoreverified")).toContainText("The backups were last proved to restore", { timeout: 30000 });
    await expect(drill.locator("#restorelast")).toContainText("3 worlds restored and stepped, 14 of 14 kept heroes read and brought in, in 7 s. 1 world has never been backed up.");

    // Cleared
    await tab.getByRole("button", { name: "Clear" }).click();
    await page.locator("#confirmgo").click();
    await expect(tab).toContainText("None yet: no test has been run here.");
    expect(errors).toEqual([]);
});

test("Capture Critical Testing Data: the runs development's waiting on listed with what's wanted and why; Run Critical Tests plays them all, one after another, followed as they go; each kept as its own test or run, and the capture copied out as one text; asked first with players in", async ({ page }) => {
    const errors = [];
    const played = [];
    let release = null;

    // (Each played here, as its script writes its report: the tests themselves are their own files')
    const held = async (script, args) => {
        played.push([path.basename(script), ...args.slice(0, -2).map(String)]);
        await new Promise((resolve) => (release = resolve));
    };

    server.manage.serverTests.playing = async (script, args, onChild) => {
        onChild({ kill() {} });
        await held(script, args);
        await writeFile(args.at(-1), JSON.stringify(args.includes("--gate") ? { gate: true, met: true, failed: false, rows: [1, 2, 3, 4, 5, 6], baselineFirst: true } : { players: 8, steps: 3600, views: { ms: 0.21, share: 0.2, bytesASecond: 4000, known: 7 }, step: { ms: 1.05 }, faults: 0 }));

        return { out: "Played.\n", said: "", code: 0, killed: false };
    };
    server.manage.performance.playing = async (script, args, { onChild }) => {
        onChild({ kill() {} });
        await held(script, args);
        await writeFile(args.at(-1), JSON.stringify(soakReport()));

        return { said: "Passed\n", code: 0, killed: false };
    };

    const next = async () => {
        await expect.poll(() => Boolean(release), { timeout: 30000 }).toBe(true);

        const go = release;

        release = null;
        go();
    };

    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="servertests"]').click();

    const panel = page.locator("#critical");
    const rows = panel.locator("#criticalentries tbody tr");

    // The server's own list as it's shipped: with nothing waiting, it says so and offers no run
    if (!CRITICAL_TESTS.length) {
        await expect(panel.locator("#criticalnone")).toHaveText("Nothing's outstanding: development is waiting on no run from here.");
        await expect(panel.locator("#runcritical")).toHaveCount(0);
    }

    // (A list as development keeps one, the first there was, of 23 December 2026: what's played
    // here, whatever the server's own holds)
    server.manage.critical.entries = [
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
    ].map(criticalEntry);
    await page.reload();
    await page.locator('[data-tab="servertests"]').click();

    // The list, as the server's version carries it: each run, what's wanted of it and why, about how long
    await expect(panel.locator("h2")).toHaveText("Capture Critical Testing Data");
    await expect(panel).toContainText("Nobody's in: a good time to run them.");
    await expect(rows).toHaveCount(3);
    await expect(panel.locator('tr[data-critical="views-flat-out"]')).toContainText("The view feed, flat out");
    await expect(panel.locator('tr[data-critical="views-flat-out"]')).toContainText("Wanted: What the view feed costs a step");
    await expect(panel.locator('tr[data-critical="gate-baseline"]')).toContainText("Why: Gate (a)'s first condition.");
    await expect(panel.locator('tr[data-critical="worst-second-paced"]')).toContainText("25 players from views alone for 120 minutes, starting fights, their views made on a thread of their own, the summary and arrivals paced by the second");
    await expect(panel.locator('tr[data-critical="worst-second-paced"]')).toContainText("about 2 hours; a performance run; waited on since 2026-12-23");
    await expect(rows.locator("td:last-child")).toHaveText(["Not yet", "Not yet", "Not yet"]);
    await expect(panel.locator("#copycritical")).toHaveCount(0);

    // One click: the first going, the rest to come; no other test begun meanwhile
    await expect(panel.locator("#runcritical")).toHaveText("Run Critical Tests");
    await panel.locator("#runcritical").click();
    await expect(panel.locator("#criticalgoing")).toContainText("Going: 1 of 3, The view feed, flat out");
    await expect(rows.locator("td:last-child")).toHaveText(["Going now", "To come", "To come"]);
    await expect(page.locator('#servertests tr[data-test="load-quick"]').getByRole("button", { name: "Run" })).toBeDisabled();
    await next();
    await expect(panel.locator("#criticalgoing")).toContainText("Going: 2 of 3, Stage 1's gate", { timeout: 30000 });
    await expect(rows.locator("td:last-child")).toHaveText(["Noted", "Going now", "To come"]);
    await next();
    await expect(panel.locator("#criticalgoing")).toContainText("Going: 3 of 3, 25 players from views alone for 120 minutes", { timeout: 30000 });
    await next();

    // Done: how each ended, each kept where its own tab keeps it, and the whole capture as one text
    await expect(panel.locator("#criticallast")).toContainText("Last captured", { timeout: 30000 });
    await expect(rows.locator("td:last-child")).toHaveText(["Noted", "Passed", "Passed"]);
    expect(played.map(([script]) => script)).toEqual(["view-budget.js", "load.js", "view-soak.js"]);
    expect(played[2]).toEqual(["view-soak.js", "--players", "25", "--minutes", "120", "--fights", "--feed-thread", "own", "--feed-pace", "second", "--report-bytes"]);
    await expect(page.locator('#servertestresults tr[data-test="load-gate"]')).toContainText("The baseline: this run, kept as this computer's first");
    await expect(page.locator('#servertestresults tr[data-test="view-budget"]')).toContainText("Noted");
    await panel.locator("#copycritical").click();

    const text = await panel.locator("textarea.copy-out").inputValue();

    expect(text).toMatch(/^Pellagos critical testing data/);
    expect(text).toContain("In short: views-flat-out noted (not judged); gate-baseline passed; worst-second-paced passed");
    expect(text).toContain("Wanted: Stage 1's gate on the Mac");
    expect(text).toContain("Pellagos server test result");
    expect(text).toContain("Pellagos performance test");

    // With players in: asked first; not gone on with, nothing's begun
    server.registry.entries.set("somewhere", { thread: { state: { present: 2 } } });

    try {
        await page.locator("#servertests").getByRole("button", { name: "Again" }).click();
        await expect(panel).toContainText("2 players are in now: you'll be asked before they start.");
        await panel.locator("#runcritical").click();
        await expect(page.locator("#confirmtitle")).toHaveText("2 players are in");
        await expect(page.locator("#confirm")).toContainText("The critical tests run on this computer");
        await page.locator("#confirmback").click();
        expect(server.manage.critical.status().going).toBe(false);
    } finally {
        server.registry.entries.delete("somewhere");
    }

    // (And what it kept put away, for the tests after)
    await server.serverTestResults.clear();
    await server.performanceRuns.clear();
    expect(errors).toEqual([]);
});

// A report as the view soak writes it (scripts/view-soak.js), six minutes with a battle in the third and fourth
const soakReport = ({ failures = [] } = {}) => ({
    seed: 2,
    minutes: 6,
    options: { players: 60, fights: true, layout: "spread" },
    samples: [12, 14, 58, 66, 21, 13].map((p99, k) => ({ minute: k + 1, world: { heap: (180 + k * 9) * 2 ** 20, count: 1200, mean: p99 / 3, p99, worst: p99 * 1.6, present: 60, actors: k === 2 || k === 3 ? 640 : 210, busy: k ? p99 / 110 : null, dropped: k === 3 ? 400 : 0 }, server: { rss: (700 + k * 12) * 2 ** 20 }, loop: { mean: 0.2, p99: 2 + k, max: 9 } })),
    histograms: { step: { bounds: [0.005, 0.01, 0.025, 0.05, 0.1], counts: [3000, 2500, 1400, 260, 38, 2], count: 7200, sum: 61.2 } },
    passes: { passes: { "battle.search": { seconds: 14.2, calls: 7200 }, "battle.think.patrol": { seconds: 11.5, calls: 7200 }, "flush.views": { seconds: 9.1, calls: 7200 }, fallen: { seconds: 3.3, calls: 7200 }, wilds: { seconds: 2.2, calls: 1440 } }, work: { "views.frames": 432000 } },
    late: [
        { at: 221400, ms: 104.2, pass: "battle.search", passes: { "battle.search": 41, "flush.views": 22.5, "battle.think.patrol": 19, fallen: 9.3, wilds: 2 } },
        { at: 190050, ms: 62, pass: "flush.views", passes: { "flush.views": 30, "battle.search": 18 } },
        { at: 171000, ms: 57.7, pass: "battle.search", passes: { "battle.search": 33 } },
    ],
    views: { ms: 1.264, frames: 432000, bytes: 3e8, bytesASecond: 14100, apart: 3.02 },
    viewers: { players: 60, frames: 432000, bytesASecond: 14100, most: 23500, rate: 1, faults: 0, arrivals: { p95: 61, p99: 118, worst: 420 }, failures: [] },
    loop: { mean: 0.2, p99: 7, max: 9 },
    judged: { flat: true, settled: 0, latest: 225 * 2 ** 20, growth: 0, worstP99: 66, slowMinutes: 2, pace: 0.9989, dropped: 400, failures },
    failures,
});

test("Performance: the soak asked for on the page (its players, minutes and the rest), followed as it goes with what it's said; ended, its statistics shown (each minute charted, where a step's time went, the steps' lengths, the late steps) and copied out as text; asked first with players in; cleared", async ({ page }) => {
    const errors = [];
    let release = null;
    let asked = null;
    let report = soakReport({ failures: ["Steps were over their budget in 2 minutes: 58.0 ms and 66.0 ms at the 99th percentile"] });

    // (The soak played here, as it writes its report: the soak itself is test/view-soak.test.js's)
    server.manage.performance.playing = async (script, args, { onChild, onLine }) => {
        onChild({ kill() {} });
        asked = args.slice(0, -2).map(String);
        onLine("World abc (seed 2), replicated, on 127.0.0.1:50000");
        onLine("60 players in, each sent views and holding no copy, starting fights");
        await new Promise((resolve) => (release = resolve));
        await writeFile(args.at(-1), JSON.stringify(report));

        return { said: "World abc (seed 2), replicated\n60 players in\nFailed:\n  Steps were over their budget\n", code: report.failures.length ? 1 : 0, killed: false };
    };

    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="performance"]').click();

    const tab = page.locator("#performance");
    const form = tab.locator("#performanceform");

    await expect(tab.locator(".panel h2")).toHaveText(["Performance testing", "Runs", "Client test runs"]);
    await expect(tab).toContainText("Nobody's in: a good time to run it.");
    await expect(tab).toContainText("None yet: no run has ended here.");
    await expect(form.locator('[name="players"]')).toHaveValue("25");
    await expect(form.locator('[name="minutes"]')).toHaveValue("10");
    await expect(form.locator('[name="players"]')).toHaveAttribute("max", "100");

    // Asked for, and begun: said to be going, with what it's said so far and a way to stop it
    await form.locator('[name="players"]').fill("60");
    await form.locator('[name="minutes"]').fill("6");
    await form.locator('[name="oneTown"]').check();
    await expect(form.locator('[name="feedThread"]')).toHaveValue("own");
    await form.locator('[name="feedThread"]').selectOption("world");
    await form.getByRole("button", { name: "Run the soak" }).click();
    await expect(tab.locator("#performancegoing")).toContainText("Going: 60 players from views alone for 6 minutes, starting fights, all in one town, their views made on the world's own thread");
    await expect(tab.locator("#performancelines")).toContainText("60 players in, each sent views");
    await expect(tab.locator("progress")).toBeVisible();
    await expect(tab.getByRole("button", { name: "Stop" })).toBeVisible();
    expect(asked).toEqual(["--players", "60", "--minutes", "6", "--fights", "--one-town", "--feed-thread", "world", "--feed-pace", "second", "--report-bytes"]);

    // Ended: its run listed and shown of itself, with its statistics
    await expect.poll(() => Boolean(release)).toBe(true);
    release();

    const row = tab.locator("#performanceruns tbody tr").first();

    await expect(row).toContainText("Failed", { timeout: 20000 });
    await expect(row).toContainText("worst minute 66 ms");
    await expect(tab.locator(".panel h2")).toHaveText(["Performance testing", "Runs", "The run", "Client test runs"]);

    const run = tab.locator(".panel", { has: page.locator("h2", { hasText: /^The run$/ }) });

    await expect(run.locator("#performanceverdict")).toContainText("Failed. 60 players from views alone for 6 minutes");
    await expect(run.locator("#performancefailures")).toContainText("Steps were over their budget in 2 minutes");
    await expect(run).toContainText("7200; mean 8.50 ms");
    await expect(run).toContainText("half 10.0 ms, 90 in a hundred 25.0 ms, 99 in a hundred 50.0 ms");
    await expect(run).toContainText("66.0 ms (2 minutes over the budget)");
    await expect(run).toContainText("99.9%");
    await expect(run).toContainText("3; the longest in them: battle.search (2), flush.views (1)");
    await expect(run).toContainText("1.26 ms on the world's thread, 3.02 ms on their own");
    await expect(run.locator("#performanceminutes figure.chart")).toHaveCount(6);
    await expect(run.locator("#performanceminutes figure.chart").first()).toHaveAttribute("aria-label", /A step, 99th percentile: now 13 ms, at most 66 ms/);
    await expect(run.locator("#performancepasses .bar")).toHaveCount(5);
    await expect(run.locator('#performancepasses .bar[data-bar="battle.search"]')).toContainText("14.2 s");
    await expect(run.locator('#performancepasses .bar[data-bar="battle.search"]')).toContainText("35.2%; 1.972 ms a call");
    await expect(run.locator("#performancesteps .bar")).toHaveCount(6);
    await expect(run.locator("#performancesteps .bar").last()).toContainText("over 100 ms");
    await expect(run.locator("#performancelate tbody tr")).toHaveCount(3);
    await expect(run.locator("#performancelate tbody tr").first()).toContainText("104.2 ms");
    await expect(run.locator("#performancelate tbody tr").first().locator("td").first()).toHaveText("3:41");
    await expect(run).toContainText("235.9 MB at the end; 235.9 MB at the most");
    await expect(run.locator("#performancelate tbody tr").first()).toContainText("battle.search 41 ms, flush.views 22.5 ms");

    // (The bars drawn to scale: the dearest pass's the whole track, the others their share of it)
    const widths = await run.locator("#performancepasses .bar-fill").evaluateAll((fills) => fills.map((fill) => fill.getBoundingClientRect().width / fill.parentElement.getBoundingClientRect().width));

    expect(widths[0]).toBeGreaterThan(0.99);
    expect(widths[2]).toBeGreaterThan(0.6);
    expect(widths[2]).toBeLessThan(0.68);

    // Copied out, as text
    await run.getByRole("button", { name: "Copy it as text" }).click();

    const text = await tab.locator("textarea.copy-out").inputValue();

    expect(text).toContain("Pellagos performance test");
    expect(text).toContain("Verdict: fail");
    expect(text).toContain("minute\tsteps\tmean ms\tp99 ms");
    expect(text).toContain("battle.search\t14.2\t7200\t1.972\t35.2%");

    // With players in: asked first; gone on with, a second run, nothing failing, shown in its turn
    server.registry.entries.set("somewhere", { thread: { state: { present: 2 } } });
    report = soakReport();
    release = null;

    try {
        await tab.getByRole("button", { name: "Again" }).click();
        await expect(tab).toContainText("2 players are in now: you'll be asked before it starts.");
        await expect(form.locator('[name="players"]')).toHaveValue("60");
        await form.getByRole("button", { name: "Run the soak" }).click();
        await expect(page.locator("#confirmtitle")).toHaveText("2 players are in");
        await page.locator("#confirmback").click();
        expect(server.manage.performance.status().going).toBe(false);
        await form.getByRole("button", { name: "Run the soak" }).click();
        await page.locator("#confirmgo").click();
        await expect(tab.locator("#performancegoing")).toBeVisible();
        await expect.poll(() => Boolean(release)).toBe(true);
        release();
        await expect(tab.locator("#performanceruns tbody tr")).toHaveCount(2, { timeout: 20000 });
        await expect(tab.locator("#performanceverdict")).toContainText("Nothing failed.");
        await expect(tab.locator("#performanceverdict + p")).toContainText("2 players were in this server's worlds at the most meanwhile");
        await expect(tab.locator("#performancefailures")).toHaveCount(0);
    } finally {
        server.registry.entries.delete("somewhere");
    }

    // The earlier one shown again; and cleared
    await tab.locator("#performanceruns tbody tr").nth(1).getByRole("button", { name: "Show" }).click();
    await expect(tab.locator("#performanceverdict")).toContainText("Failed.");
    // (The runs' own Clear: the client test runs have theirs, Clear client runs)
    await tab.getByRole("button", { name: "Clear", exact: true }).click();
    await page.locator("#confirmgo").click();
    await expect(tab).toContainText("None yet: no run has ended here.");
    await expect(tab.locator(".panel h2")).toHaveText(["Performance testing", "Runs", "Client test runs"]);
    expect(errors).toEqual([]);
});

test("its Restart: a server that can't start itself again says so; one that can gives those in notice, counting down, to be taken back; and says whether it restarts by itself", async ({ page }) => {
    const errors = [];

    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="settings"]').click();

    const panel = page.locator("#settings .panel", { has: page.locator("h2", { hasText: /^Restart$/ }) });

    // Not started by its launcher: nothing to press
    await expect(panel).toContainText("This server wasn't started by its launcher, so it can't start itself again");
    await expect(panel).toContainText("It never restarts by itself");
    await expect(panel.getByRole("button")).toHaveCount(0);

    // Started by it, with players in: notice, 5 minutes or 15
    let restarted = 0;

    server.restarts = true;
    server.onRestart = () => restarted++;
    server.registry.entries.set("somewhere", { thread: { state: { present: 2 }, notice() {}, restarting() {} } });

    try {
        await page.locator('[data-tab="overview"]').click();
        await page.locator('[data-tab="settings"]').click();
        await expect(panel).toContainText("2 players are in.");
        await expect(panel.getByRole("button", { name: "Restart with 15 minutes' notice" })).toBeVisible();
        await panel.getByRole("button", { name: "Restart with 5 minutes' notice" }).click();
        await expect(page.locator("#confirmtitle")).toHaveText("Restart with 5 minutes' notice");
        await expect(page.locator("#confirm")).toContainText("their games bring them back in by themselves");
        await page.locator("#confirmgo").click();
        await expect(panel.locator("#draining")).toContainText(/The server restarts at .+ \(in 5 minutes\), as .+ asked\. 2 players are in, and nobody new is let in for its last minute\./);
        expect(server.manage.draining.minutes).toBe(5);

        // Taken back: as it was
        await panel.getByRole("button", { name: "Take the notice back" }).click();
        await expect(panel.getByRole("button", { name: "Restart with 5 minutes' notice" })).toBeVisible();
        expect(server.manage.draining).toBeNull();
        expect(restarted).toBe(0);

        // Set to restart by itself: said, with its notice
        await server.settings.change({ restartEvery: 7 });
        await page.locator('[data-tab="overview"]').click();
        await page.locator('[data-tab="settings"]').click();
        await expect(panel).toContainText("It restarts by itself once it's been running 7 days");
        await expect(panel).toContainText("with 15 minutes' notice to anyone in");
    } finally {
        server.registry.entries.delete("somewhere");
        server.restarts = false;
        server.onRestart = null;
        await server.settings.change({ restartEvery: 0 });
    }

    expect(errors).toEqual([]);
});

test("its Updates: a newer version found, with its notes, and how this copy of the repository is updated", async ({ page }) => {
    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="settings"]').click();

    const updates = page.locator("#settings .panel", { hasText: "Updates" });

    await expect(updates).toContainText(`This is version ${SERVER_VERSION}.`);
    await updates.getByRole("button", { name: "Check now" }).click();
    await expect(updates.locator("h3")).toHaveText("Version 99.0.0 is out");
    await expect(updates.locator(".notes")).toHaveText("Worlds bring their weather with them.");
    await expect(updates).toContainText("This server is run from a copy of the repository: update it in Terminal.");
    await expect(updates.locator("pre.commands")).toContainText("git pull");
    await expect(updates.getByRole("button", { name: /Update to/ })).toHaveCount(0);
});

test("an update followed as the server starts again: what it's doing, then, the server back as the new version (and refusing the page loaded before), the page loaded again saying the update's complete, on Updates as usual", async ({ page }) => {
    // (How updating stands as a server that updates itself says, as it goes: the newer version
    // offered; downloaded, then starting again; not answering; back, but not to this page, whose
    // cookie went with the server before (admin.js); then, to the page loaded again, the new version)
    const offered = {
        version: SERVER_VERSION,
        install: { kind: "release", commands: null },
        checks: true,
        overnight: { on: true, from: 3, hours: 2, notice: 0 },
        restart: { every: 0, notice: 15, since: new Date().toISOString() },
        checked: { at: new Date().toISOString() },
        newer: { version: "99.0.0", notes: "Worlds bring their weather with them.", page: "https://example.invalid/99.0.0" },
        key: false,
        checkedBy: "sha256",
        playersIn: 0,
        busy: null,
        failed: null,
        last: null,
        current: null,
    };
    const updated = { ...offered, version: "99.0.0", newer: null, last: { outcome: "updated", from: SERVER_VERSION, to: "99.0.0", when: new Date().toISOString() } };
    const asked = [];
    let stage = "offered";
    // (Each time the page's loaded: the server back refuses every call from a page loaded before it
    // started again, as many times as it's asked, and answers one loaded since)
    let loads = 0;
    let backAt = null;

    page.on("framenavigated", (frame) => {
        if (frame === page.mainFrame()) {
            loads++;
        }
    });

    await page.route("**/api/v1/server/update", async (route) => {
        if (route.request().method() === "POST") {
            stage = "restarting";

            return route.fulfill({ json: { updating: "99.0.0" } });
        }

        asked.push(stage === "back" && loads > backAt ? "updated" : stage);

        if (stage === "restarting") {
            stage = "down";

            return route.fulfill({ json: { ...offered, busy: { version: "99.0.0", stage: "restarting", by: "the admin" } } });
        }

        if (stage === "down") {
            stage = "back";
            backAt = loads;

            return route.abort("connectionrefused");
        }

        if (stage === "back") {
            return loads === backAt ? route.fulfill({ status: 403, json: { error: "csrf", message: "Management calls come from the management page itself: open it again." } }) : route.fulfill({ json: updated });
        }

        return route.fulfill({ json: offered });
    });

    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="settings"]').click();

    const updates = page.locator("#settings .panel", { hasText: "Updates" });

    await updates.getByRole("button", { name: "Update to 99.0.0" }).click();
    await expect(page.locator("#confirmtitle")).toHaveText("Update to 99.0.0");
    await page.locator("#confirmgo").click();

    // What it's doing as it goes
    await expect(updates.locator('[role="status"]')).toHaveText("Saving every world, then starting again as the new version…");
    await expect(updates.locator('[role="status"]')).toHaveText("Starting again as the new version…");

    // Back as the new version: the page loaded again, saying so, on Updates as usual; and the update
    // no longer followed
    await expect(page.locator("#status")).toHaveText(`Update complete: this server is now version 99.0.0 (it was ${SERVER_VERSION}).`, { timeout: 20000 });
    await expect(page.locator("#settings")).toBeVisible();
    await expect(updates).toContainText("This is version 99.0.0.");
    await expect(updates).toContainText(`Updated from ${SERVER_VERSION} to 99.0.0`);
    await expect(updates).toContainText("It's the newest version.");
    await expect(updates).not.toContainText("Starting again");
    expect(await page.evaluate(() => sessionStorage.getItem("pellagos.admin.update"))).toBe(null);
    expect(asked).toEqual(expect.arrayContaining(["restarting", "down", "back", "updated"]));
    expect(loads).toBe(2);
});

test("its name, given in Settings, is the server's at once: the page's own, its Overview's, and the game's opened from it; left empty, the computer's own again", async ({ page }) => {
    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="settings"]').click();

    const settings = page.locator("#settings .panel").filter({ has: page.locator('input[name="name"]') });
    const name = settings.locator('input[name="name"]');

    await expect(name).toHaveValue("");
    await expect(name).toHaveAttribute("placeholder", server.ownName);

    // (Under Nanny Mode's countries: the country file, none yet, and whose it is, server/net/geoip.js)
    await expect(settings.locator("[data-countries]")).toContainText("No country file yet: every connection's country is unknown.");
    await expect(settings.locator("[data-countries] a")).toHaveText("IP Geolocation by DB-IP");
    await expect(settings.locator("[data-countries] a")).toHaveAttribute("href", "https://db-ip.com");
    await name.fill("  Pellagos   Home Server ");
    await settings.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("#who")).toContainText("Pellagos Home Server · version");
    await expect(name).toHaveValue("Pellagos Home Server");
    expect(server.name).toBe("Pellagos Home Server");

    await page.locator('[data-tab="overview"]').click();
    await expect(page.locator("#overview")).toContainText(`Pellagos Home Server · its own name (Settings), the computer's ${server.ownName}`);

    // (The game opened from it: its worlds on the title, under its name)
    const game = await page.context().newPage();

    await game.goto(`http://127.0.0.1:${server.port}/`);
    await expect(game.locator("#titleservername")).toHaveText("Worlds on Pellagos Home Server", { timeout: 60000 });
    await game.close();

    // (Left empty: the computer's own again; the page opened afresh, so its Settings are drawn
    // once, not drawn again under what's typed)
    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="settings"]').click();
    await expect(name).toHaveValue("Pellagos Home Server");
    await name.fill("");
    await settings.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("#who")).toContainText(`${server.ownName} · version`);
    expect(server.name).toBe(server.ownName);
});

test("its Off-site backups: off till a bucket's set; an address that isn't one refused with why; set, its recovery key shown once and its secret never again; a set sent by hand, sealed; and stopped", async ({ page }) => {
    test.setTimeout(120000);

    // A bucket of the test's own, on this computer: what's put in it kept (the signing's own
    // tests are test/offsite.test.js)
    const put = new Map();
    const bucket = http.createServer((request, response) => {
        const chunks = [];

        request.on("data", (chunk) => chunks.push(chunk));
        request.on("end", () => {
            if (request.method === "PUT" && /^AWS4-HMAC-SHA256 Credential=E2EKEYID0001\//.test(request.headers.authorization ?? "")) {
                put.set(request.url, Buffer.concat(chunks));
                response.writeHead(200).end();
            } else {
                response.writeHead(403).end();
            }
        });
    });

    await new Promise((resolve) => bucket.listen(0, "127.0.0.1", resolve));

    try {
        await page.goto(`http://localhost:${server.adminPort}/`);
        await page.locator('[data-tab="settings"]').click();

        const offsite = page.locator("#settings section", { has: page.locator("[data-offsite]") });

        await expect(offsite).toContainText("Off: no bucket set");
        await expect(offsite.getByRole("button", { name: "Send a set now" })).toHaveCount(0);
        await offsite.locator("summary").click();
        await offsite.locator('input[name="bucket"]').fill("https://sets.example.invalid");
        await offsite.locator('input[name="keyId"]').fill("E2EKEYID0001");
        await offsite.locator('input[name="secret"]').fill("e2eSecret/Key+0123456789abcdefghij");
        await offsite.getByRole("button", { name: "Save" }).click();
        await expect(offsite.locator('[role="status"]')).toContainText("A bucket's address ends with the bucket's name");

        await offsite.locator('input[name="bucket"]').fill(`http://127.0.0.1:${bucket.address().port}/thornhold-sets`);
        await offsite.getByRole("button", { name: "Save" }).click();

        // (Its recovery key, this once)
        const shown = page.locator("#shown");

        await expect(shown.locator("#showntitle")).toHaveText("The off-site set's recovery key");
        await expect(shown).toContainText("can't be opened without it");

        const recovery = await shown.locator(".shown-value").textContent();

        expect(recovery).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(await server.tokens.get("offsite:recovery")).toBe(recovery);
        expect(await server.tokens.get("offsite:secret")).toBe("e2eSecret/Key+0123456789abcdefghij");
        await page.locator("#shownclose").click();
        await expect(offsite).toContainText("None yet");
        await expect(page.locator("#settings")).not.toContainText(recovery);
        await expect(page.locator("#settings")).not.toContainText("e2eSecret");

        // (A set sent by hand: in the bucket under its hour, its day and the note of the newest, sealed)
        await offsite.locator("summary").click();
        await expect(offsite.locator('input[name="secret"]')).toHaveValue("");
        await expect(offsite.locator('input[name="secret"]')).toHaveAttribute("placeholder", "Set: type a new one to change it");
        await offsite.getByRole("button", { name: "Send a set now" }).click();
        await expect(offsite.locator('[role="status"]')).toContainText("A set's being made and sent");
        await expect(offsite).toContainText(/Last sent.*as hourly-\d\d/, { timeout: 30000 });

        const names = [...put.keys()].map((url) => url.split("/").at(-1)).sort();

        expect(names).toEqual([expect.stringMatching(/^daily-\d\.pgos$/), expect.stringMatching(/^hourly-\d\d\.pgos$/), "latest.json"]);
        expect(put.get([...put.keys()].find((url) => url.includes("hourly-"))).subarray(0, 6).toString("latin1")).toBe("PGOS1\n");

        // (And stopped: its secret let go of)
        await offsite.locator("summary").click();
        await offsite.getByRole("button", { name: "Stop sending sets" }).click();
        await expect(offsite).toContainText("Off: no bucket set");
        expect(await server.tokens.get("offsite:secret")).toBe(null);
    } finally {
        await new Promise((resolve) => bucket.close(resolve));
    }
});

test("its Archive: the whole server archived, the archive opened, its worlds brought in as new ones with keys of their own (restoring's for a server with none)", async ({ page }) => {
    test.setTimeout(180000);

    const { world } = await server.createWorld({ name: "Archived Vale", seed: 3, race: "human" });
    const before = server.worlds.size;

    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="settings"]').click();

    const archive = page.locator("#settings .panel", { hasText: "Archive everything" });
    const downloaded = page.waitForEvent("download");

    await archive.getByRole("button", { name: "Archive everything" }).click();

    const file = path.join(folder, "..", `${path.basename(folder)}.pellagos-archive`);

    await (await downloaded).saveAs(file);
    await expect(archive).toContainText("The archive's in your downloads.");

    // (Opened: what's in it, and since this server has worlds, not to be restored over them)
    await archive.locator('input[type="file"]').setInputFiles(file);
    await archive.getByRole("button", { name: "Open it" }).click();
    await expect(archive.locator(".archive")).toContainText("Archived Vale");
    await expect(archive.getByRole("button", { name: "Restore everything" })).toBeDisabled();
    await expect(archive.locator(".archive")).toContainText("has worlds of its own");

    // (Just the one ticked, and brought in: a new world, its keys shown)
    for (const tick of await archive.locator('.archive input[type="checkbox"]').all()) {
        if ((await tick.getAttribute("value")) !== world) {
            await tick.uncheck();
        }
    }

    await archive.getByRole("button", { name: "Bring them in as new worlds" }).click();
    await expect(archive.locator(".brought h3")).toHaveText("Archived Vale is brought in");
    await expect(archive.locator(".brought")).toContainText("The owner's key:");
    expect(server.worlds.size).toBe(before + 1);
    await rm(file, { force: true });
});

test("Device tests: what players' devices made of the tests, by test and device, with each one's checks; copied and cleared", async ({ page }) => {
    const { deviceTest, resultOf } = await import("../client/js/app/devicetests.js");
    const run = (device, p95, calls) => ({ measure: 1, quality: "low", hz: 60, guard: 0, minutes: 12, seconds: 720, done: true, frames: 43200, over: { 50: 10 }, calls: { mean: calls, most: calls + 30 }, heldMB: 300, heat: 1.1, total: { interval: { p50: 16, p95, p99: 40, worst: 90 }, bodies: { p95: 1, worst: 20 } }, held: { mb: [280, 290] }, device });
    const phone = { agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1", screen: "393x852", ratio: 3 };
    const mac = { agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.1 Safari/605.1.15", screen: "1728x1117", ratio: 2 };
    const result = (test, device, p95, calls, k) => JSON.parse(JSON.stringify(resultOf(deviceTest(test), run(device, p95, calls), { id: `e2e-${k}`, at: new Date(Date.UTC(2026, 11, 3, 8, k)) })));

    await server.deviceTests.clear();
    await server.deviceTests.add([result("solo-low", phone, 18, 90, 1), result("crowd-100", phone, 22, 140, 2), result("crowd-100", phone, 41, 150, 3), result("crowd-100", mac, 9, 120, 4)], { world: "w1", player: "p1", name: "Ada", role: "moderator", from: "home" });

    await page.goto(`http://localhost:${server.adminPort}/`);
    await page.locator('[data-tab="tests"]').click();

    const tests = page.locator("#tests");

    await expect(tests.getByRole("heading", { name: "Device tests" })).toBeVisible();
    await expect(tests).toContainText("Sent by the server's admin and worlds' owners and moderators");
    await expect(tests.getByRole("heading", { name: "Baseline: Solo, Low" })).toBeVisible();
    await expect(tests.getByRole("heading", { name: "Crowd: 100 players in their crowds" })).toBeVisible();

    // The crowd of a hundred: a row a device; the phone's two runs, one passed and one failed, the last failed
    const crowd = tests.locator('[data-test="crowd-100"] tbody tr');

    await expect(crowd).toHaveCount(2);

    const row = tests.locator('[data-test="crowd-100"] tr[data-device="iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)"]');

    await expect(row.locator("td").nth(1)).toContainText("2");
    await expect(row.locator("td").nth(1)).toContainText("1 passed, 1 failed");
    await expect(row.locator("td").nth(2)).toContainText("Failed");
    await expect(row.locator("td").nth(3)).toContainText("22");
    await expect(row.locator("td").nth(3)).toContainText("worst 41");
    await expect(tests.locator('[data-test="crowd-100"] tr[data-device="Mac, Safari"] td').nth(2)).toContainText("Noted");

    // Its last run's checks: each with what it came to and what it's held to; the players' draw
    // calls set against that phone's solo run
    await row.getByRole("button", { name: "Checks" }).click();

    const checks = tests.locator('[data-result="e2e-3"]');

    await expect(checks).toContainText("100 players in their crowds on iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)");
    await expect(checks).toContainText("sent by Ada (moderator)");
    await expect(checks.locator("tr", { hasText: "Frame time, 95th percentile" })).toContainText("≤ 25 ms");
    await expect(checks.locator("tr", { hasText: "Frame time, 95th percentile" })).toContainText("Failed");
    await expect(checks.locator("tr", { hasText: "Draw calls the players add" })).toContainText("60");
    await expect(checks.locator("tr", { hasText: "Draw calls the players add" })).toContainText("Passed");

    // Cleared, its name typed nowhere: asked first
    await tests.getByRole("button", { name: "Clear" }).click();
    await page.getByRole("button", { name: "Clear them" }).click();
    await expect(tests).toContainText("None yet: no device has sent a test's result.");
    expect(await server.deviceTests.list()).toEqual([]);

    // The same results on the Performance tab, Client test runs: what each device is (its
    // topology) and what its runs came to, what's come in for each run waited on from a real
    // device, the file they're kept in; and cleared there by its own command
    const link = { netcode: "lockstep", rtt: 48.12, rttWorst: 90, late: 12.4, kbIn: 9.766, resyncs: 0, astray: 0, dropped: 0, hidden: 1, forecast: { looks: 120, mirrored: 0, small: 3, big: 1, snaps: 0, timed: 5, most: 1.2 }, shadow: { compared: 5900, differences: 0 } };
    const built = { ...phone, gpu: "Apple GPU", view: "393x659", buffer: "1179x1977", cores: 6, touch: 5, texture: 16384, connection: "cellular", link: "4g", downlink: 9.5, saveData: false, installed: true };
    const checkpoint = JSON.parse(JSON.stringify(resultOf(deviceTest("p2-shadow"), { ...run(built, 19, 90), minutes: 5, seconds: 300, net: link }, { id: "e2e-p2", at: new Date(Date.UTC(2026, 11, 26, 9, 0)) })));

    const walked = JSON.parse(JSON.stringify(resultOf(deviceTest("p4-forecast"), { ...run(built, 19, 90), minutes: 5, seconds: 300, net: { ...link, netcode: "replicated", shadow: null } }, { id: "e2e-p4", at: new Date(Date.UTC(2026, 11, 26, 9, 10)) })));

    await server.deviceTests.add([checkpoint, walked, result("solo-low", mac, 9, 80, 7)], { world: "w1", player: "p1", name: "Ada", role: "owner", from: "home" });
    await page.locator('[data-tab="performance"]').click();

    const client = page.locator("#performance .panel", { has: page.getByRole("heading", { name: "Client test runs" }) });

    await expect(client).toContainText("Debug mode's overlay has Run Critical Tests (Capture Critical Testing Data)");
    await expect(client.locator("code")).toHaveText(server.deviceTests.file);
    await expect(client.locator("dl.facts")).toContainText("Results kept3");
    await expect(client.locator("dl.facts")).toContainText("Devices2");
    await expect(client.locator("dl.facts")).toContainText("Round trip (ms)48.1 (worst 48.1)");
    await expect(client.locator("dl.facts")).toContainText("Shadow: frames held to a copy5900");
    await expect(client.locator("dl.facts")).toContainText("Shadow: differences0");
    await expect(client.locator('#clientcritical tr[data-critical="phone-p4"]')).toContainText("1 from 1 device");
    await expect(client.locator('#clientcritical tr[data-critical="phone-p4"]')).toContainText("Passed");
    await expect(client.locator('#clientcritical tr[data-critical="phone-p5"]')).toContainText("None yet");
    await expect(client.locator("#clientdevices tbody tr")).toHaveCount(2);

    const device = client.locator('#clientdevices tr[data-device="iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)"]');

    await expect(device.locator("td").nth(0)).toContainText("iOS, Safari");
    await expect(device.locator("td").nth(1)).toContainText("Apple GPU, 6 cores, textures to 16384");
    await expect(device.locator("td").nth(2)).toContainText("screen 393x852 @3, page 393x659, drawn 1179x1977, touch, installed");
    await expect(device.locator("td").nth(3)).toContainText(/cellular, 9\.5 Mbit\/s, (lockstep, replicated|replicated, lockstep)/);
    await expect(device.locator("td").nth(4)).toContainText("2 passed");
    await expect(device.locator("td").nth(7)).toContainText("9.77");
    await expect(device.locator("td").nth(8)).toHaveText("0");

    // (The file, as the page would save it: every result as kept)
    const file = await page.evaluate(async () => (await fetch("/api/v1/server/tests/file", { headers: { "x-pellagos": "manage" } })).json());

    expect(file.results.map(({ id }) => id).sort()).toEqual(["e2e-7", "e2e-p2", "e2e-p4"]);
    expect(file.results.find(({ id }) => id === "e2e-p2").topology.gpu).toBe("Apple GPU");

    await client.getByRole("button", { name: "Clear client runs" }).click();
    await expect(page.locator("#confirm")).toContainText("Clear the client test runs");
    await page.getByRole("button", { name: "Clear them" }).click();
    await expect(client).toContainText("None yet: no device has sent a run.");
    await expect(client.getByRole("button", { name: "Clear client runs" })).toBeDisabled();
    expect(await server.deviceTests.list()).toEqual([]);
});

