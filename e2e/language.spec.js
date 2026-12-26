import { readFile } from "node:fs/promises";
import { expect, playing, test } from "./fixtures.js";

// The game read in another language (client/js/core/words.js, app/language.js;
// docs/LANGUAGES.md): the page's own words said in it as the page starts, the language chosen at
// the title (a flag for each, at its top) and kept, and the page's words found by the browser just as the tests' own reading of
// the page finds them (scripts/words.js), which is what holds every language to every key; a game
// played in Spanish, the core's names with it; a character made in Japanese, its colours and what
// it wakes in; and the rules page in Japanese.

test.beforeEach(async ({ page }) => {
    page.on("pageerror", (error) => {
        throw error;
    });
});

// The title's choice of language: a flag for each, named in itself
const NAMES = ["English", "日本語", "Español", "简体中文", "한국어", "Deutsch", "Français", "Português (Brasil)", "Italiano", "繁體中文", "Bahasa Indonesia"];
const CODES = ["en", "ja", "es", "zh-Hans", "ko", "de", "fr", "pt-BR", "it", "zh-Hant", "id"];
const flags = (page) => page.locator("#titlelanguage button");

// The flags as the title shows them: each a button with its language's own name as what it's
// called and what a mouse over it shows, its flag drawn in it, and only `chosen` pressed
async function flagsShown(page, chosen) {
    await expect(page.locator("#titlelanguage")).toBeVisible();
    await expect(flags(page)).toHaveCount(NAMES.length);
    expect(await flags(page).evaluateAll((buttons) => buttons.map((button) => [button.lang, button.title, button.getAttribute("aria-label"), button.getAttribute("aria-pressed"), button.querySelectorAll("svg.flag").length]))).toEqual(CODES.map((code, at) => [code, NAMES[at], NAMES[at], String(code === chosen), 1]));
}

const title = async (page, address) => {
    await page.goto(address);
    await expect(page.locator("#title")).toBeVisible({ timeout: 120000 });
};

test("in English nothing's read and nothing's changed: no language's words, the page as it's written; and the languages offered on the title, a flag for each, each named in itself, English's pressed", async ({ page }) => {
    await title(page, "/");

    expect(await page.evaluate(() => [document.documentElement.lang, typeof globalThis.PELLAGOS_WORDS, [...document.scripts].filter((each) => each.src.includes("/i18n/")).length])).toEqual(["en", "undefined", 0]);
    await expect(page.locator("#newbutton")).toHaveText("New character");
    await flagsShown(page, "en");
    await expect(page.locator("#titlelanguage")).toHaveAttribute("aria-label", "Language");

    // English pressed again: nothing kept, and the page not started again
    await page.evaluate(() => {
        window.stayed = true;
    });
    await flags(page).first().click();
    expect(await page.evaluate(() => [window.stayed, JSON.parse(localStorage.getItem("pellagos.settings")).language ?? ""])).toEqual([true, ""]);
});

for (const [device, viewport] of [["a phone held upright", { width: 390, height: 844 }], ["a phone on its side", { width: 844, height: 390 }], ["a desktop", { width: 1280, height: 800 }]]) {
    test(`the title's flags on ${device}: at the top of the title's card, seen at once without scrolling, each big enough to tap, none over another or over the title's words (on a phone held upright, as many as its card has room for, from the left, the rest dragged to); the one in use ringed, and one reached by the keyboard ringed as it's reached`, async ({ page }) => {
        // (Measured with the row still: it slides to show there's more of it, tested below)
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize(viewport);
        await title(page, "/");
        await flagsShown(page, "en");

        // Every flag, but on a phone held upright: there the first seven at the least, in their order
        const { whole } = await row(page);

        expect(whole).toEqual(CODES.slice(0, whole.length));
        expect(whole.length).toBeGreaterThanOrEqual(viewport.width < 500 ? 7 : CODES.length);

        // Nothing scrolled, and each of those wholly on the screen, in its top half, inside the card
        expect(await page.evaluate(() => [window.scrollY, document.querySelector("#title .card").scrollTop])).toEqual([0, 0]);

        const card = await page.locator("#title .card").boundingBox();
        const boxes = (await flags(page).evaluateAll((buttons) => buttons.map((button) => {
            const { x, y, width, height } = button.getBoundingClientRect();

            return { x, y, width, height };
        }))).slice(0, whole.length);

        for (const box of boxes) {
            await expect(flags(page).nth(boxes.indexOf(box))).toBeInViewport({ ratio: 1 });
            expect(box.width).toBeGreaterThanOrEqual(40);
            expect(box.height).toBeGreaterThanOrEqual(40);
            expect(box.y).toBeGreaterThanOrEqual(card.y);
            expect(box.y + box.height).toBeLessThanOrEqual(viewport.height / 2);
            expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width);
        }

        // Side by side in LANGUAGES' order, none over the next; above the title's own words and its buttons
        boxes.slice(1).forEach((box, at) => expect(box.x).toBeGreaterThanOrEqual(boxes[at].x + boxes[at].width));

        const below = await page.locator("#title .tagline").boundingBox();

        expect(Math.max(...boxes.map((box) => box.y + box.height))).toBeLessThanOrEqual(below.y + 1);
        expect((await page.locator("#newbutton").boundingBox()).y).toBeGreaterThan(below.y);

        // What's topmost at each flag's middle is the flag's own button: nothing lies over it
        expect((await flags(page).evaluateAll((buttons) => buttons.map((button) => {
            const { x, y, width, height } = button.getBoundingClientRect();

            return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        }))).slice(0, whole.length)).toEqual(whole.map(() => true));

        // The one in use ringed (its flag's shadow a ring, the others' a thin edge), and the
        // keyboard's focus shown: Tab from one flag reaches the next
        const rings = await flags(page).evaluateAll((buttons) => buttons.map((button) => getComputedStyle(button.querySelector(".flag")).boxShadow));

        expect(rings[0]).toContain("0px 0px 0px 3px");
        expect(rings[1]).not.toContain("0px 0px 0px 3px");
        expect(rings[1]).toBe(rings[2]);
        expect(rings[1]).not.toBe("none");

        await flags(page).first().focus();
        await page.keyboard.press("Tab");
        expect(await page.evaluate(() => [document.activeElement.dataset.language, getComputedStyle(document.activeElement).outlineStyle, document.activeElement.matches(":focus-visible")])).toEqual(["ja", "solid", true]);
    });
}

// Where the flags' row stands: how far it's dragged, how far it can be, and which flags are wholly in its box
const row = (page) => page.locator("#titlelanguage").evaluate((group) => {
    const box = group.getBoundingClientRect();

    return {
        at: Math.round(group.scrollLeft),
        most: group.scrollWidth - group.clientWidth,
        edges: ["more-before", "more-after"].filter((name) => group.classList.contains(name)),
        whole: [...group.children].filter((button) => button.getBoundingClientRect().left >= box.left - 1 && button.getBoundingClientRect().right <= box.right + 1).map((button) => button.dataset.language),
    };
});

test.describe("on a phone too narrow for every flag", () => {
    test.use({ viewport: { width: 320, height: 640 }, hasTouch: true });

    test("the flags run off the right edge, English first: dragged along by a finger and by a mouse, a drag choosing nothing, the edge with more past it faded; a flag reached by the keyboard comes into view, and so does the one in use", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await title(page, "/");
        await flagsShown(page, "en");
        await page.evaluate(() => {
            window.stayed = true;
        });

        const start = await row(page);

        expect(start.most).toBeGreaterThan(10);
        expect(start.at).toBe(0);
        expect(start.edges).toEqual(["more-after"]);
        expect(start.whole.slice(0, 3)).toEqual(["en", "ja", "es"]);
        expect(start.whole).not.toContain("id");
        // (The page itself is no wider for them)
        expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.querySelector("#title .card").scrollWidth - document.querySelector("#title .card").clientWidth])).toEqual([320, 0]);

        // A finger's drags to the left, as the browser takes them: the row goes along with each, to its end
        const box = await page.locator("#titlelanguage").boundingBox();
        const middle = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
        const client = await page.context().newCDPSession(page);

        for (let drags = 0, at = 0; at < start.most; drags++) {
            expect(drags).toBeLessThan(6);
            await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [middle] });

            for (let by = 8; by <= 96; by += 8) {
                await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: middle.x - by, y: middle.y }] });
            }

            await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
            await expect.poll(async () => (await row(page)).at).toBeGreaterThan(Math.min(at + 60, start.most - 1));
            ({ at } = await row(page));
        }

        expect((await row(page)).edges).toEqual(["more-before"]);
        expect((await row(page)).whole).toContain("id");

        // A mouse's, back to the right: the row goes with it, and the flag it's let go over isn't pressed
        await page.mouse.move(middle.x, middle.y);
        await page.mouse.down();
        await page.mouse.move(middle.x + 60, middle.y, { steps: 4 });
        await page.mouse.move(middle.x + 100, middle.y, { steps: 4 });
        expect((await row(page)).at).toBe(start.most - 100);
        // (Held on to past the row's own edge)
        await page.mouse.move(middle.x + start.most + 10, middle.y, { steps: 6 });
        expect((await row(page)).at).toBe(0);
        await page.mouse.move(middle.x + 100, middle.y);
        await page.mouse.up();
        await page.mouse.move(middle.x, middle.y);
        await page.mouse.down();
        await page.mouse.move(middle.x + start.most + 10, middle.y, { steps: 6 });
        await page.mouse.up();
        expect((await row(page)).at).toBe(0);
        expect(await page.evaluate(() => [window.stayed, JSON.parse(localStorage.getItem("pellagos.settings") ?? "{}").language ?? ""])).toEqual([true, ""]);

        // The keyboard's focus at the last brings it into view
        await flags(page).last().focus();
        await expect.poll(async () => (await row(page)).whole).toContain("id");

        // The last pressed (a press with no drag chooses it): the page starts again with it in view, ringed
        await Promise.all([page.waitForNavigation(), flags(page).last().click()]);
        await expect(page.locator("#title")).toBeVisible({ timeout: 120000 });
        await flagsShown(page, "id");
        await expect.poll(async () => (await row(page)).whole).toContain("id");
    });

    // Each slide of the row: which way its first flag's sent, and when
    const slides = (page) => page.evaluate(() => window.slides);
    const watched = (page) => page.addInitScript(() => {
        const { animate } = Element.prototype;

        window.slides = [];
        Element.prototype.animate = function (frames, timing) {
            if (this.matches(".language-flag:first-child")) {
                window.slides.push(Math.sign(parseFloat(/translateX\((.+)px/.exec(frames[1].transform)[1])));
            }

            return animate.call(this, frames, timing);
        };
    });

    test("the row shows there's more of it: a moment after the title's seen it slides towards the rest and back, twice and no more, where it stands and what's chosen unchanged; from its end, the other way", async ({ page }) => {
        await watched(page);
        await title(page, "/");

        // (Seen on its way, the first flag moved over with the rest)
        await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector(".language-flag")).transform).e < -8, null, { polling: "raf" });
        await expect.poll(() => slides(page), { timeout: 12_000 }).toEqual([-1, -1]);
        await page.waitForTimeout(6500);
        expect(await slides(page)).toEqual([-1, -1]);
        expect(await flags(page).first().evaluate((button) => getComputedStyle(button).transform)).toBe("none");
        expect((await row(page)).at).toBe(0);
        await flagsShown(page, "en");

        await title(page, "/?lang=id");
        await expect.poll(async () => (await slides(page))[0]).toBe(1);
    });

    test("the row touched, it slides no more; nor ever for a player who's asked for less motion, nor where every flag fits", async ({ page }) => {
        await watched(page);
        await title(page, "/");
        await expect.poll(async () => (await slides(page)).length).toBe(1);
        await flags(page).first().click();
        await page.waitForTimeout(6000);
        expect(await slides(page)).toEqual([-1]);

        await page.emulateMedia({ reducedMotion: "reduce" });
        await title(page, "/");
        await page.waitForTimeout(2500);
        expect(await slides(page)).toEqual([]);

        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.setViewportSize({ width: 844, height: 390 });
        await title(page, "/");
        await page.waitForTimeout(2500);
        expect(await slides(page)).toEqual([]);
    });
});

test("a flag chosen by the keyboard: Enter on Japanese's starts the page again in Japanese, its flag the one pressed", async ({ page }) => {
    await title(page, "/");
    await flagsShown(page, "en");
    await flags(page).nth(CODES.indexOf("ja")).focus();
    await Promise.all([page.waitForNavigation(), page.keyboard.press("Enter")]);
    await expect(page.locator("#title")).toBeVisible({ timeout: 120000 });
    expect(await page.evaluate(() => [document.documentElement.lang, JSON.parse(localStorage.getItem("pellagos.settings")).language])).toEqual(["ja", "ja"]);
    await flagsShown(page, "ja");

    // The flags' group is named in the language; the languages' own names never change
    const words = await page.evaluate(() => globalThis.PELLAGOS_WORDS);

    expect(words.Language).not.toBe("Language");
    await expect(page.locator("#titlelanguage")).toHaveAttribute("aria-label", words.Language);
});

test("the page read in Japanese by its address: its words said in Japanese before anything's shown, a sentence's own elements kept and put where Japanese wants them; then Spanish chosen at the title by its flag, kept, and the page started again in it", async ({ page }) => {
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
    await flagsShown(page, "ja");
    await Promise.all([page.waitForNavigation(), flags(page).nth(CODES.indexOf("es")).click()]);
    await expect(page.locator("#title")).toBeVisible({ timeout: 120000 });
    expect(new URL(page.url()).search).toBe("");
    expect(await page.evaluate(() => [document.documentElement.lang, JSON.parse(localStorage.getItem("pellagos.settings")).language])).toEqual(["es", "es"]);
    await flagsShown(page, "es");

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

test("a game played in Spanish: what the game's code words as it runs is said in Spanish too, a number in its sentence where Spanish wants it; the pack opened, its words Spanish; and what one of the townsfolk is, said of a woman and of a man", async ({ page }) => {
    await playing(page, "/?play&seed=12&lang=es");

    const words = await page.evaluate(() => globalThis.PELLAGOS_WORDS);
    const gold = await page.evaluate(() => window.pellagos.game.progress.gold);

    // The HUD's purse: a template of the code's (app/hud.js), its slot filled
    const purse = words["{0} gold##a purse's or a price's, where there's little room"];

    expect(purse).not.toBe("{0} gold");
    await expect(page.locator("#hud")).toContainText(purse.replace("{0}", String(gold)));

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
    await page.locator("section.pack .pack-close").click();
    await expect(page.locator("section.pack")).toBeHidden();

    // What someone is, said as Spanish says it of a woman and of a man (app/titles.js): two of the
    // townsfolk out in the square whose calling Spanish has two words for, talked to in turn
    const folk = await page.evaluate(async () => {
        const { WOMANS } = await import("./js/app/titles.js");
        const { game } = window.pellagos;
        const out = [...game.worldview.folk.values()].filter(({ id, title }) => Object.hasOwn(WOMANS, title) && game.battle.actor(id)?.map === "town");

        return ["f", "m"].map((sex) => out.find((one) => one.sex === sex)).map((one) => one && { id: one.id, title: one.title, sex: one.sex });
    });

    expect(folk.map((one) => one?.sex)).toEqual(["f", "m"]);

    for (const { id, title: english, sex } of folk) {
        const talked = await page.evaluate((who) => {
            const { game } = window.pellagos;
            const one = game.battle.actor(who);
            const player = game.battle.actor("player");

            Object.assign(player, { square: [one.square[0] + 2, one.square[1]], x: one.square[0] + 2.5, y: one.square[1] + 0.5, to: null, path: [], order: null });
            game.approaching = who;
            game.battle.command("player", { type: "approach", target: who });

            for (let k = 0; k < 200 && !game.talking; k++) {
                game.advance(0.1, { render: false });
            }

            return game.talking?.id ?? null;
        }, id);
        const said = sex === "f" ? words[`${english}##a woman`] : words[english];

        expect(talked).toBe(id);
        expect(said).toBeTruthy();
        await expect(page.locator(".talk .talk-title")).toHaveText(said);
        await page.locator(".talk .talk-close").click();
        await expect(page.locator(".talk")).toBeHidden();
    }

    expect(words[`${folk[0].title}##a woman`]).not.toBe(words[folk[0].title]);
});

test("a character made in Japanese: every colour to choose named in Japanese, the hero's height, and what they'll wake in said whole, no word of it left in English or as it's written in the code", async ({ page }) => {
    await title(page, "/?lang=ja");
    await page.locator("#newbutton").click();
    await expect(page.locator("#create")).toBeVisible({ timeout: 120000 });
    await page.waitForFunction(() => document.querySelectorAll("#create .swatches button").length > 0, null, { timeout: 120000 });

    const words = await page.evaluate(() => globalThis.PELLAGOS_WORDS);

    // The colours (app/creator.js TONE_WORDS, IRIS_WORDS, HAIR_WORDS): each button's name what
    // Japanese says for it, its hint the same; none the table's own name ("darkBrown"), and none
    // the same English words meant otherwise ("Light", the spell: 灯り)
    const colours = await page.evaluate(() => [...document.querySelectorAll("#create .swatches")].map((group) => [...group.querySelectorAll("button")].map((button) => [button.title, button.getAttribute("aria-label")])));

    expect(colours.map((group) => group.length)).toEqual([9, 6, 10]);

    for (const [said, label] of colours.flat()) {
        expect(said).toBe(label);
        expect(said).not.toMatch(/[A-Za-z]/);
    }

    expect(colours[0].map(([said]) => said)).toContain(words["Light##a colour of skin"]);
    expect(colours[0].map(([said]) => said)).not.toContain(words.Light);
    expect(colours[2].map(([said]) => said)).toContain(words["Dark brown##a colour of hair"]);
    // (Their height, a number in its measure)
    expect(await page.evaluate(() => [...document.querySelectorAll("#create-body output")].map((output) => output.textContent))).toContainEqual(expect.stringMatching(/^\d{3} cm$/));

    // What they'll wake in (the name step's summary): Japanese but for their own name and the game's
    await page.locator("#createnext").click();
    await page.locator("#createnext").click();
    await page.locator("#nameinput").fill("Tamsin");

    const summary = page.locator("#namesummary");

    await expect(summary).toContainText("Tamsin");
    await expect(summary).toContainText(words.tunic);
    await expect(summary).toContainText(words["arming sword"]);
    await expect(summary).toContainText(words["leather pants"]);
    expect((await summary.innerText()).replace(/Tamsin|Pellagos/g, "")).not.toMatch(/[A-Za-z]/);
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

test("the rules page read in each of the other languages by its address: its heading and its links' words said in it, in letters the page asks the device's own faces for", async ({ page }) => {
    const headings = new Set();

    for (const code of CODES.filter((each) => each !== "en")) {
        await page.goto(`/rules.html?lang=${code}`);
        await expect(page.locator("h1")).toBeVisible();

        const heading = await page.locator("h1").innerText();
        const [lang, face, words] = await page.evaluate(() => [document.documentElement.lang, getComputedStyle(document.body).fontFamily, globalThis.PELLAGOS_WORDS]);

        expect(lang).toBe(code);
        expect(Object.values(words)).toContain(heading);
        expect(words[heading] ?? "").not.toBe(heading);
        expect(face.includes({ ja: "Hiragino Sans", "zh-Hans": "PingFang SC", "zh-Hant": "PingFang TC", ko: "Apple SD Gothic Neo" }[code] ?? "system-ui")).toBe(true);
        expect(await page.locator("a[href*='privacy.html']").first().getAttribute("href")).toBe(`privacy.html?lang=${code}`);
        headings.add(heading);
    }

    expect(headings.size).toBe(CODES.length - 1);
});

test("a game loaded and played in Korean: the loading list, the pack, the spellbook, the journal and the options, each opened and pressed through, and nothing in them left in English", async ({ page }) => {
    test.setTimeout(180_000);

    // (English left: words in Latin letters with no Korean by them, but for the hero's own name;
    // a town's or a king's, in Latin letters by design, is in a Korean sentence)
    const left = (selector) =>
        page.evaluate((within) => {
            const found = [];
            const name = globalThis.pellagos?.game?.save?.hero?.name ?? null;

            for (const root of document.querySelectorAll(within)) {
                const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

                while (walker.nextNode()) {
                    const { nodeValue, parentElement } = walker.currentNode;
                    const text = nodeValue.trim();

                    // (A language's own name in the list of them; a key's; the keys' and buttons' names)
                    if (parentElement.checkVisibility() && !parentElement.closest("option, kbd, .bind-slot") && /[A-Za-z]{3,}/.test(text) && !/[\uac00-\ud7af]/.test(text) && text !== name) {
                        found.push(text);
                    }
                }
            }

            return found;
        }, selector);

    await page.goto("/?play&seed=12&lang=ko");
    await expect(page.locator("#loadlist .label").first()).toBeAttached();
    expect(await page.locator("#loadlist .label").allInnerTexts()).toHaveLength(6);

    for (const label of await page.locator("#loadlist .label").allTextContents()) {
        expect(label).toMatch(/[\uac00-\ud7af]/);
    }

    await page.waitForFunction(() => globalThis.pellagos?.game?.running && !document.querySelector("#hud").hidden, null, { timeout: 120_000 });

    for (const [opens, panel] of [["#packbutton", ".pack"], ["#spellbookbutton", ".spellbook"], ["#journalbutton", ".journal"]]) {
        await page.evaluate((id) => document.querySelector(id).click(), opens);
        await expect(page.locator(`${panel}:visible`).first()).toBeVisible();
        expect(await left(panel), opens).toEqual([]);

        // (Each of its tabs and parts pressed in turn: what's shown then)
        for (let k = 0; k < 12; k++) {
            const pressed = await page.evaluate(
                ([within, at]) => {
                    const button = [...document.querySelectorAll(`${within} button`)].filter((each) => each.checkVisibility() && !/close/.test(each.className))[at];

                    button?.click();

                    return Boolean(button);
                },
                [panel, k],
            );

            if (!pressed) {
                break;
            }

            await page.waitForTimeout(60);
            expect(await left(panel), `${opens}, its button ${k}`).toEqual([]);
        }

        await page.evaluate(() => [...document.querySelectorAll(".pack-close, .journal-close")].filter((each) => each.checkVisibility()).forEach((each) => each.click()));
        await expect(page.locator(".pack:visible, .journal:visible")).toHaveCount(0);
    }

    await page.evaluate(() => document.querySelector("#optionsbutton").click());
    expect(await left("#options")).toEqual([]);
});
