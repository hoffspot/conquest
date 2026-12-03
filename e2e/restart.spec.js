// A world server's restart with notice, as a player's game meets it (the scaling plan's 6C-3;
// server/manage.js drain, client/js/app/rejoin.js RESTART; docs/GAME.md *A server's restart*): told
// it's to restart and how soon; told if it won't after all; then, its link closed for the
// restart, taken straight back in by itself once the server's up, as who they were, where they
// stood. The server's stopped and started again here as its launcher does it (server/launch.js),
// from the same folder on the same port.
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { WorldServer } from "../server/world-server.js";
import { expect, playing, test } from "./fixtures.js";

test.setTimeout(420000);

// Short codes hashed cheaply (the server's own cost is for a Mac, not a test)
const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });
// (A world on a server, made ready there and sent: given longer than one on the device)
const LONGER = { timeout: 180000, drawn: false };

const character = {
    version: 1,
    seed: 777,
    created: "2026-10-13T12:00:00.000Z",
    hero: {
        name: "Tamsin",
        weapon: "sword",
        race: "human",
        parts: [],
        shape: { macro: { gender: 0.5, muscle: 0.5, weight: 0.4, height: 0.5, bust: 0.4, african: 0.2, asian: 0.2, caucasian: 0.6 }, details: {} },
        look: { skin: { tone: "#d9b394" }, eyes: { iris: "#5a7a3a" }, hair: { style: "short", beard: "none", colour: "#3a2a1a" } },
    },
};

let server;
let folder;
let port;
let restarts = 0;

const open = () =>
    WorldServer.open(folder, {
        cost: CHEAP,
        awake: () => ({ stop() {} }),
        router: false,
        funnel: false,
        interfaces: { lo: [{ address: "127.0.0.1", family: "IPv4", internal: false }] },
        restarts: true,
        // (Its launcher's part: stopped, every world saved, and started again where it was)
        onRestart: async () => {
            await server.close();
            server = await open();
            await server.listen(port, "127.0.0.1");
            restarts++;
        },
    });

test.beforeAll(async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-e2e-restart-"));
    server = await open();
    await server.settings.change({ setAsideMinutes: 0 });
    await server.listen(0, "127.0.0.1");
    port = server.port;
});

test.afterAll(async () => {
    await server?.close();
    await rm(folder, { recursive: true, force: true });
});

test("a server's restart with notice: the player told it's coming, and that it isn't when it's taken back; then, given notice again and sent out as it restarts, taken straight back in by itself as who they were, where they stood", async ({ page }) => {
    await page.addInitScript(
        ({ settings, character }) => {
            localStorage.setItem("pellagos.settings", JSON.stringify(settings));

            if (!localStorage.getItem("pellagos.characters")) {
                localStorage.setItem("pellagos.save", JSON.stringify(character));
            }
        },
        { settings: { quality: "low", renderScale: 0.5, shadows: false }, character },
    );
    page.on("pageerror", (error) => {
        throw error;
    });

    const made = await server.createWorld({ name: "Hollowmere", seed: 47, race: "human", heroes: "brought", settings: { open: true } });
    const rejoin = page.locator("#rejoin");
    const banner = page.locator("#banner");
    const where = () => page.evaluate(() => (({ x, y }) => ({ x, y }))(window.pellagos.game.battle.actor(window.pellagos.game.me)));
    const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("pellagos.inworld")));

    await page.goto(`http://127.0.0.1:${port}/`);
    await page.locator(`#titleserver li[data-world="${made.world}"]`).getByRole("button").click({ timeout: 30000 });
    await page.locator("#worldask").getByRole("button", { name: /^Tamsin/ }).click({ timeout: 60000 });
    await playing(page, null, LONGER);

    const stood = await where();

    // Fifteen minutes' notice: said, with how long; taken back: said so, and they play on
    await server.manage.drain({ minutes: 15, by: "the admin" });
    await expect(banner).toContainText("The server restarts in 15 minutes. Everything's saved first, and you'll be taken back in as soon as it's up.", { timeout: 30000 });
    await server.manage.cancelDrain({ by: "the admin" });
    await expect(banner).toContainText("The server won't restart after all: carry on.", { timeout: 30000 });
    expect(await page.evaluate(() => window.pellagos.playing)).toBe(true);
    expect(restarts).toBe(0);

    // Notice again, short: told; then the link's closed for the restart, and the way back in is
    // shown, saying why, and tried by itself till the server's up
    await server.manage.drain({ minutes: 0.1, by: "the admin" });
    await expect(banner).toContainText("The server restarts in 6 seconds", { timeout: 30000 });
    await expect(rejoin).toBeVisible({ timeout: 60000 });
    await expect(rejoin.locator("#rejoinwhy")).toHaveText("The server's restarting: you'll be taken back in as soon as it's up.");
    await expect(rejoin.locator("#rejointitle")).toHaveText("Back into Hollowmere");
    // (No stage crossed out, and nothing for the player to press, while it's expected back)
    await expect(rejoin.locator("#rejoinretry")).toBeHidden();
    await expect(rejoin.locator('li[data-state="failed"]')).toHaveCount(0);

    // Back in: playing, as Tamsin, where she stood; the server restarted once, the one player in it again
    await playing(page, null, LONGER);
    await expect(rejoin).toBeHidden();
    expect(restarts).toBe(1);
    expect(await page.evaluate(() => document.querySelector("#playerplate .name").textContent)).toBe("Tamsin");

    const now = await where();

    expect(Math.hypot(now.x - stood.x, now.y - stood.y)).toBeLessThan(1.5);
    await expect.poll(() => server.registry.entries.get(made.world)?.thread?.state?.present ?? 0, { timeout: 30000 }).toBe(1);
    // (Where they are kept afresh: nothing left of the restart to try again for)
    await expect.poll(async () => (await kept())?.restart ?? null, { timeout: 30000 }).toBeNull();
    expect(await kept()).toMatchObject({ kind: "server", world: made.world, name: "Tamsin" });
});
