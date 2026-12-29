import { expect, keeping, test } from "./fixtures.js";

// The device tests (client/js/app/devicetests.js; docs/GAME.md *Device tests*), in a real
// browser: a pack of two run from a link, each measured a few seconds (`quick`), the page loading
// again for the second by itself; each one's result kept on the device with its verdict; and the
// debug overlay's Device tests: the tests to choose, and the results as text, copied at a tap.
// And the casting crowd.

test.beforeEach(async ({ page }) => {
    page.on("pageerror", (error) => {
        throw error;
    });
});

const KEY = "pellagos.devicetests";
const kept = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);

test("a pack of device tests runs itself from a link: each measured, judged and kept, the next begun; the overlay shows the results as text and copies them", async ({ page, context }) => {
    // (Copying asked of the browser as a tap asks it; what's on the clipboard isn't read back, a headless browser refusing that)
    // (Two games loaded, one after the other, and each measured half a minute: a frame a second is all a browser drawing in software makes)
    test.setTimeout(420000);

    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await keeping(page, { debug: true });

    // The first of the pack, as the overlay's Run the pack would begin it, but measured for half
    // of a minute each
    await page.goto("/?play&seed=1&quality=low&measure=solo-low&minutes=0.5&test=solo-low&pack=solo-medium&quick=0.5");
    // (Its result and what the page says of it taken together, the moment it's said: the next
    // test begins by itself a few seconds on, and a slow machine can spend those between looks)
    const ended = await page.waitForFunction(
        () => {
            const said = document.querySelector("#measure")?.textContent ?? "";

            return window.pellagos?.tested?.test === "solo-low" && said.includes("Solo, Low:") ? { tested: window.pellagos.tested, said } : null;
        },
        null,
        { timeout: 180000, polling: 100 },
    );
    const { tested: first, said } = await ended.jsonValue();

    expect(first.format).toBe(1);
    expect(first.quality).toBe("low");
    expect(first.device).toMatch(/^(Linux|Mac|Windows|A computer), /);
    expect(first.numbers.frames).toBeGreaterThan(10);
    expect(first.numbers.done).toBe(true);
    expect(["pass", "noted", "amber", "fail"]).toContain(first.verdict);
    expect(first.checks.map(({ key }) => key)).toEqual(["ran", "hz", "p95", "over50", "heat", "memory"]);
    expect(first.checks[0].verdict).toBe("pass");
    expect(said).toContain("Solo, Low:");
    expect(said).toContain("Kept on this device");
    expect(said).toContain("Next: Solo, Medium.");

    // The second begins by itself, at its own quality; and with it the pack's done: nothing more
    await page.waitForURL(/measure=solo-medium/, { timeout: 60000 });
    expect(new URL(page.url()).searchParams.get("quality")).toBe("medium");
    expect(new URL(page.url()).searchParams.get("pack")).toBe(null);
    await expect.poll(() => page.evaluate(() => window.pellagos?.tested?.test ?? null), { timeout: 180000, intervals: [1000] }).toBe("solo-medium");

    const results = (await kept(page)).results;

    expect(results.map(({ test: id }) => id)).toEqual(["solo-medium", "solo-low"]);
    expect(results[0].quality).toBe("medium");
    expect(results.every(({ sent }) => Array.isArray(sent) && !sent.length)).toBe(true);

    // The debug overlay's Device tests: every test to choose, the pack, and the results
    const debug = page.locator("#debug");

    await expect(debug.locator("#debugtest option")).toHaveCount(12);
    await expect(debug.locator("#debugtest")).toContainText("Checkpoint: P4: the forecast in a replicated world (5 min)");
    await expect(debug.locator("#debugtest")).toContainText("Crowd: 100 players in their crowds (12 min)");
    await expect(debug.locator("#debugtestpack")).toContainText("Run the pack (96 min)");
    await expect(debug.locator("#debugtestsaid")).toContainText("2 kept");

    // Results: this device's results as text, to select; Copy puts them on the clipboard
    await expect(debug.locator("#debugtestout")).toBeHidden();
    await debug.locator("#debugtestshow").click();
    await expect(debug.locator("#debugtestout")).toBeVisible();

    const shown = JSON.parse(await debug.locator("#debugtestout").inputValue());

    expect(shown.results.map(({ test: id }) => id)).toEqual(["solo-medium", "solo-low"]);
    expect(shown.results[0].sent).toBeUndefined();
    expect(shown.lastRun.name).toBe("solo-medium");
    expect(shown.lastRun.rows.length).toBeGreaterThan(0);
    await debug.locator("#debugtestcopy").click();
    await expect(debug.locator("#debugtestsaid")).toContainText("Copied");
    await debug.locator("#debugtestshow").click();
    await expect(debug.locator("#debugtestout")).toBeHidden();

    // Capture Critical Testing Data: Run Critical Tests plays the runs waited on from real
    // devices in a world on a world server; here, alone, it says why none can be run
    await expect(debug.locator("label.field", { hasText: "Capture Critical Testing Data" }).locator("#debugcritical")).toHaveText("Run Critical Tests");
    await debug.locator("#debugcritical").click();
    await expect(debug.locator("#debugtestsaid")).toContainText("None of the critical tests can be run here.");
    await expect(debug.locator("#debugtestsaid")).toContainText("P4: the forecast in a replicated world (only in a world on a world server)");
    // (And one of them asked for by itself says the same)
    await debug.locator("#debugtest").selectOption("p4-forecast");
    await debug.locator("#debugtestrun").click();
    await expect(debug.locator("#debugtestsaid")).toContainText("P4: the forecast in a replicated world: only in a world on a world server.");

    // Send results, with no server: said so
    await debug.locator("#debugtestsend").click();
    await expect(debug.locator("#debugtestsaid")).toContainText("Only from a world on a world server");
});

test("the overlay runs one test by loading its link; the casting crowd casts", async ({ page }) => {
    test.setTimeout(300000);

    await keeping(page, { debug: true });
    await page.goto("/?play&seed=1&quality=low&crowd=10&casting=1");
    await expect.poll(() => page.evaluate(() => window.pellagos?.game?.gathering?.size ?? 0), { timeout: 180000, intervals: [1000] }).toBe(10);
    expect(await page.evaluate(() => window.pellagos.game.gathering.casting)).toBe(true);
    // (Each given a time to cast, and some cast: taught the heal as they're told)
    await expect.poll(() => page.evaluate(() => [...window.pellagos.game.host.players].filter(([id, player]) => String(id).startsWith("crowd-") && (player.progress.spells ?? []).includes("renewal")).length), { timeout: 60000, intervals: [1000] }).toBeGreaterThan(3);

    // Run, in the overlay: the page goes to the test's own link
    await page.locator("#debugtest").selectOption("crowd-25-full");
    await Promise.all([page.waitForURL(/test=crowd-25-full/, { timeout: 30000, waitUntil: "commit" }), page.locator("#debugtestrun").click()]);

    const params = new URL(page.url()).searchParams;

    expect([params.get("crowd"), params.get("heroes"), params.get("quality"), params.get("measure"), params.get("minutes"), params.has("play"), params.get("pack")]).toEqual(["25", "all", "low", "crowd-25-full", "12", true, null]);
});
