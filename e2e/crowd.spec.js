import { expect, playing, test } from "./fixtures.js";
import { GATHERED_PEOPLES, GATHERING } from "../client/js/app/gathering.js";
import { MEASURING } from "../client/js/app/measuring.js";

// The crowd harness (app/gathering.js; generated/multiplayer_scaling_plan.md 5-1; docs/GAME.md *A
// crowd of heroes*), in a real browser: `?crowd=N` beside the quick start joins N scripted heroes
// round the player, each drawn as another player is, and a measured run beside it keeps what they
// cost: the frames, the steps played and how long a step took, and what a frame draws.

test.beforeEach(async ({ page }) => {
    page.on("pageerror", (error) => {
        throw error;
    });
});

test("a crowd of heroes: ?crowd=25 joins 25 of mixed peoples round the player, all drawn and walking about; a measured run keeps the numbers; more are refused on a touch screen; sent away, the player's alone again", async ({ page }) => {
    // (A game loaded, 25 full characters dressed in software, and fifteen seconds measured)
    test.setTimeout(420000);

    await playing(page, "/?play&seed=1&crowd=25&measure=crowd&minutes=0.25&quality=low");

    // (All 25 in the world as players, none said to have come one by one)
    await expect.poll(() => page.evaluate(() => window.pellagos.game.gathering?.size ?? 0), { timeout: 60000 }).toBe(25);

    const others = await page.evaluate(() => window.pellagos.game.others());

    expect(others).toHaveLength(25);
    expect(others.every(({ hostile }) => !hostile)).toBe(true);
    expect(new Set(others.map(({ people }) => people)).size).toBeGreaterThan(1);
    expect(new Set(others.map(({ people }) => people)).size).toBeLessThanOrEqual(GATHERED_PEOPLES.length);
    expect(await page.evaluate(() => [window.pellagos.game.host.players.size, window.pellagos.game.host.pausable])).toEqual([26, false]);

    // (Each dressed as another player's hero is, a full character, near the player)
    await expect.poll(() => page.evaluate((prefix) => [...window.pellagos.game.avatars.keys()].filter((id) => String(id).startsWith(prefix)).length, GATHERING.prefix), { timeout: 240000 }).toBe(25);

    const stood = await page.evaluate((prefix) => {
        const game = window.pellagos.game;
        const me = game.battle.actor(game.me);

        return game.battle.actors.filter(({ id }) => String(id).startsWith(prefix)).map(({ id, kind, map, square }) => ({ id, kind, map, far: Math.max(Math.abs(square[0] - me.square[0]), Math.abs(square[1] - me.square[1])), square }));
    }, GATHERING.prefix);

    expect(stood).toHaveLength(25);
    expect(stood.every(({ kind, map }) => kind === "player" && map === "town")).toBe(true);
    expect(Math.max(...stood.map(({ far }) => far))).toBeLessThanOrEqual(GATHERING.roam + GATHERING.near + 8);

    // (And walking about: in a while some are somewhere else)
    await expect.poll(() => page.evaluate((before) => {
        const game = window.pellagos.game;

        return before.filter(({ id, square }) => {
            const now = game.battle.actor(id)?.square;

            return now && (now[0] !== square[0] || now[1] !== square[1]);
        }).length;
    }, stood), { timeout: 90000 }).toBeGreaterThanOrEqual(5);

    // (The measured run beside it: the "before" numbers, with the steps played and what a step
    // took beside the frames, and what a frame draws)
    await expect.poll(() => page.evaluate(() => window.pellagos.measured?.done ?? false), { timeout: 180000 }).toBe(true);

    const report = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), MEASURING.key);

    expect(report).toMatchObject({ name: "crowd", done: true, quality: "low", world: { map: "town", together: null, players: 26, gathered: 25 } });
    expect(report.frames).toBeGreaterThan(3);
    expect(report.stepsPlayed).toBeGreaterThan(0);
    expect(report.stepMs).toBeGreaterThan(0);
    expect(report.rows[0]).toMatchObject({ stepsPlayed: report.stepsPlayed });
    expect(report.rows[0].stepMs).toBeGreaterThan(0);
    expect(report.calls.mean).toBeGreaterThan(25);
    expect(report.drawn.calls).toBeGreaterThan(25);
    expect(report.drawn.triangles).toBeGreaterThan(25 * 1000);

    test.info().annotations.push({ type: "crowd of 25, before", description: JSON.stringify({ frames: report.frames, seconds: report.seconds, interval: report.total.interval, work: report.total.work, stepsPlayed: report.stepsPlayed, stepMs: report.stepMs, calls: report.calls, drawn: report.drawn, heldMB: report.heldMB, avatars: report.world.avatars }) });

    // (On a touch screen, 25 at the most: no more come; and a few more elsewhere)
    expect(await page.evaluate(async () => {
        const real = window.matchMedia;

        window.matchMedia = (query) => (query === "(pointer: coarse)" ? { matches: true } : real.call(window, query));

        try {
            return await window.pellagos.game.gather(10);
        } finally {
            window.matchMedia = real;
        }
    })).toBe(0);
    expect(await page.evaluate(() => window.pellagos.game.gather(3))).toBe(3);
    expect(await page.evaluate(() => window.pellagos.game.others().length)).toBe(28);

    // (Sent away: gone from the world and from the screen)
    expect(await page.evaluate(() => window.pellagos.game.ungather())).toBe(28);
    await expect.poll(() => page.evaluate((prefix) => [window.pellagos.game.others().length, [...window.pellagos.game.avatars.keys()].filter((id) => String(id).startsWith(prefix)).length, window.pellagos.game.host.pausable], GATHERING.prefix), { timeout: 30000 }).toEqual([0, 0, true]);
});

test("the debug overlay's Crowd of heroes gathers as many as chosen and sends them away; none come till asked", async ({ page }) => {
    test.setTimeout(240000);

    await playing(page, "/?play&seed=1&quality=low");
    expect(await page.evaluate(() => window.pellagos.game.gathering)).toBe(null);

    await page.evaluate(() => window.pellagos.debug.show(true));
    await page.locator("#debuggathersize").selectOption("10");
    await page.locator("#debuggather").click();
    await expect.poll(() => page.evaluate(() => window.pellagos.game.others().length), { timeout: 60000 }).toBe(10);
    await page.locator("#debugungather").click();
    await expect.poll(() => page.evaluate(() => window.pellagos.game.others().length), { timeout: 30000 }).toBe(0);
});
