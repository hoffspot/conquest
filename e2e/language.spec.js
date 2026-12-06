import { readFile } from "node:fs/promises";
import { expect, playing, test } from "./fixtures.js";

// The game read in another language (client/js/core/words.js, app/language.js;
// docs/LANGUAGES.md): the page's own words said in it as the page starts, the language chosen at
// the title and kept, and the page's words found by the browser just as the tests' own reading of
// the page finds them (scripts/words.js), which is what holds every language to every key; a game
// played in Spanish, the core's names with it; and the rules page in Japanese.

test.beforeEach(async ({ page }) => {
    page.on("pageerror", (error) => {
        throw error;
    });
});

const title = async (page, address) => {
    await page.goto(address);
    await expect(page.locator("#title")).toBeVisible({ timeout: 120000 });
};

test("in English nothing's read and nothing's changed: no language's words, the page as it's written; and the languages offered on the title, each named in itself, English chosen", async ({ page }) => {
    await title(page, "/");

    expect(await page.evaluate(() => [document.documentElement.lang, typeof globalThis.PELLAGOS_WORDS, [...document.scripts].filter((each) => each.src.includes("/i18n/")).length])).toEqual(["en", "undefined", 0]);
    await expect(page.locator("#newbutton")).toHaveText("New character");
    await expect(page.locator("#titlelanguage")).toBeVisible();
    await expect(page.locator("#titlelanguagechoice")).toHaveValue("en");
    expect(await page.locator("#titlelanguagechoice option").allTextContents()).toEqual(["English", "Español", "日本語"]);
});

test("the page read in Japanese by its address: its words said in Japanese before anything's shown, a sentence's own elements kept and put where Japanese wants them; then Spanish chosen at the title, kept, and the page started again in it", async ({ page }) => {
    await title(page, "/?lang=ja");

    expect(await page.evaluate(() => document.documentElement.lang)).toBe("ja");

    const words = await page.evaluate(() => globalThis.PELLAGOS_WORDS);

    await expect(page.locator("#newbutton")).toHaveText(words["New character"]);
    await expect(page.locator("#titlename")).toHaveText("Pellagos");
    expect(words["New character"]).not.toBe("New character");
    expect(await page.locator("#debugswitch").locator("xpath=..").getAttribute("title")).toBe(words["Show how fast the game runs and what it draws"]);

    // (A sentence: the page's own elements, never made again, so what a script holds of them holds)
    const sentence = await page.evaluate(() => {
        const device = document.querySelector("#homescreendevice");

        return { inside: device.parentElement.tagName, strong: device.parentElement.querySelectorAll("strong").length, words: device.parentElement.textContent.replace(/\s+/g, " ").trim() };
    });

    expect(sentence.inside).toBe("LI");
    expect(sentence.strong).toBe(1);
    expect(sentence.words).toBe(Object.entries(words).find(([key]) => key.startsWith("<0>Your saves are kept.</0>"))[1].replace(/<\/?\d+\/?>/g, ""));

    // Its templates' words too: About, opened
    await page.locator("#aboutbutton").click();
    await expect(page.locator("#about")).toBeVisible();
    expect(await page.locator("#about").innerText()).not.toMatch(/Pellagos is a role-playing game you play in the browser/);
    await page.keyboard.press("Escape");

    // Spanish chosen: kept with the settings, and the page started again without ?lang=
    await expect(page.locator("#titlelanguage")).toBeVisible();
    await expect(page.locator("#titlelanguagechoice")).toHaveValue("ja");
    expect(await page.locator("#titlelanguagechoice option").allTextContents()).toEqual(["English", "Español", "日本語"]);
    await Promise.all([page.waitForNavigation(), page.locator("#titlelanguagechoice").selectOption("es")]);
    await expect(page.locator("#title")).toBeVisible({ timeout: 120000 });
    expect(new URL(page.url()).search).toBe("");
    expect(await page.evaluate(() => [document.documentElement.lang, JSON.parse(localStorage.getItem("pellagos.settings")).language])).toEqual(["es", "es"]);

    const spanish = await page.evaluate(() => globalThis.PELLAGOS_WORDS);

    await expect(page.locator("#newbutton")).toHaveText(spanish["New character"]);
    expect(spanish["New character"]).not.toBe(words["New character"]);
});

test("the browser finds the page's words just as the tests' reading of the page does, and the marked language marks every one of them", async ({ page, request }) => {
    await title(page, "/?lang=xx");

    // The page as the server gives it, read by the browser itself, apart from the page that's
    // running (whose scripts have filled it in)
    const html = await (await request.get("/")).text();
    const found = await page.evaluate(async (source) => {
        const { pageKeys } = await import("./js/app/pagewords.js");

        return pageKeys(new DOMParser().parseFromString(source, "text/html").body);
    }, html);
    const { pageKeys } = await import("../client/js/app/pagewords.js");
    const { readPage } = await import("../scripts/words.js");

    expect(found).toEqual(pageKeys(readPage(await readFile(new URL("../client/index.html", import.meta.url), "utf8"))));
    expect(found.length).toBeGreaterThan(400);

    // Marked: the title's own words, each in its marks
    await expect(page.locator("#newbutton")).toHaveText("⟦New character⟧");
    await expect(page.locator("#titlename")).toHaveText("Pellagos");
    expect(await page.evaluate(() => document.querySelector("#homescreendevice").parentElement.textContent.replace(/\s+/g, " ").trim())).toMatch(/^⟦Your saves are kept\. .* they're kept\.⟧$/);
});

test("a game played in Spanish: what the game's code words as it runs is said in Spanish too, a number in its sentence where Spanish wants it; the pack opened, its words Spanish", async ({ page }) => {
    await playing(page, "/?play&seed=12&lang=es");

    const words = await page.evaluate(() => globalThis.PELLAGOS_WORDS);
    const gold = await page.evaluate(() => window.pellagos.game.progress.gold);

    // The HUD's purse: a template of the code's (app/hud.js), its slot filled
    expect(words["{0} gold"]).not.toBe("{0} gold");
    await expect(page.locator("#hud")).toContainText(words["{0} gold"].replace("{0}", String(gold)));

    // The pack (app/pack.js), opened by its button
    await page.locator("#packbutton").click();
    await expect(page.locator("section.pack")).toBeVisible();
    await expect(page.locator("section.pack .pack-title")).toHaveText(words.Pack);
    await expect(page.locator("section.pack")).toContainText(words.Skills);
    expect([words.Pack, words.Skills]).not.toEqual(["Pack", "Skills"]);
    expect(await page.locator("section.pack").innerText()).not.toMatch(/\bSkills\b|\bPack\b/);

    // What the core names (core/gear.js: what's worn), said where the page shows it
    expect(words["Leather boots"]).not.toBe("Leather boots");
    await expect(page.locator("section.pack")).toContainText(words["Leather boots"]);
    expect(await page.locator("section.pack").innerText()).not.toMatch(/Leather boots/);
});

test("the rules page read in Japanese by its address: its own words said in it, and its links keeping the language", async ({ page }) => {
    await page.goto("/rules.html?lang=ja");
    await expect(page.locator("h1")).toBeVisible();

    const words = await page.evaluate(() => globalThis.PELLAGOS_WORDS);
    const said = Object.entries(words).filter(([key, value]) => key !== value);

    expect(await page.evaluate(() => document.documentElement.lang)).toBe("ja");
    expect(said.length).toBeGreaterThan(40);
    expect(Object.values(words)).toContain(await page.locator("h1").innerText());
    expect(await page.locator("a[href*='privacy.html']").first().getAttribute("href")).toContain("lang=ja");
});
