import { expect, keeping, playing, test } from "./fixtures.js";

// A phone on its side (an iPhone's 874 by 402): too short for the minimap, the party and the thumb
// stick one under another, or for the foes' icons over the player's card. What's on the screen in a
// fight, each clear of the rest; and a creature's bar, one each, never left in the corner

const LAID = ["#minimap", "#partybutton", "#party", "#stick", "#attackers", "#playerplate", ".hud-top", ".quickbar", "#bossbar", "#riftchip"];

// The boxes of what's shown, and which of them lie over one another (more than a pixel; the Party
// button's in the party's own column)
const over = (page) => page.evaluate((selectors) => {
    // (The top buttons' row is as wide as the screen: from its first button to its last)
    const boxOf = (selector) => {
        const found = [...document.querySelectorAll(selector === ".hud-top" ? ".hud-top button" : selector)].map((each) => each.getBoundingClientRect()).filter((box) => box.width && box.height);
        const edge = (side, of) => Math[of](...found.map((box) => box[side]));
        const [left, top, right, bottom] = [edge("left", "min"), edge("top", "min"), edge("right", "max"), edge("bottom", "max")];

        return found.length ? { left, top, right, bottom, width: right - left, height: bottom - top } : null;
    };
    const boxes = selectors.map((selector) => [selector, boxOf(selector)]).filter(([, box]) => box?.width && box.height);
    const found = [];

    boxes.forEach(([a, one], k) => boxes.slice(k + 1).forEach(([b, other]) => {
        if (`${a} ${b}` !== "#partybutton #party" && Math.min(one.right, other.right) - Math.max(one.left, other.left) > 1 && Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 1) {
            found.push(`${a} over ${b}`);
        }
    }));

    return { found, shown: boxes.map(([selector]) => selector), off: boxes.filter(([, box]) => box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight).map(([selector]) => selector) };
}, LAID);

// (A phone: worded for touch, no keys or controller)
test.use({ hasTouch: true, isMobile: true });

test("a phone on its side, in a fight: the minimap, the party, the thumb stick, the foes' icons, a great foe's bar, a rift's time left and the player's card each clear of the rest, the minimap out or folded; upright, as it was", async ({ page }) => {
    await page.setViewportSize({ width: 874, height: 402 });
    // (Never full screen, which a phone's game goes as it begins: a window that has isn't to be resized)
    await keeping(page, { fullscreen: false });
    await playing(page, "/?play&seed=1");
    await page.evaluate(() => {
        const { game } = window.pellagos;

        document.body.dataset.stick = "on";
        document.body.dataset.stickFloat = "off";
        game.stop();
        game.battle.command("player", { type: "engage", target: "orc" });
        game.advance(0.1);
        game.hud.onPartyMember ??= () => {};
        // (It slides in as it's first shown: here from the start, and measured once it's in place)
        game.hud.boss({ name: "The Behemoth of the Rift", hp: 700, maxHp: 1000 });
        game.hud.rift({ left: 1421000, brimstone: 12 });
    });
    await expect(page.locator(".quickbar")).toHaveClass(/up/);

    // (Six foes, the most there are icons for, and three of the party's)
    const crowd = () => page.evaluate(() => {
        const { hud } = window.pellagos.game;
        const foe = (k) => ({ id: `foe-${k}`, name: "Wolf", hp: 5, maxHp: 10, target: k === 0, picture: null });
        const ours = (k) => ({ id: `ours-${k}`, name: "Knucker", kind: "summon", hp: 5, maxHp: 10, picture: null });

        hud.attackers([0, 1, 2, 3, 4, 5].map(foe));
        hud.party([0, 1, 2].map(ours));
    });
    const members = page.locator("#party .member:visible");

    for (const [width, height] of [[874, 402], [844, 390], [667, 375]]) {
        await page.setViewportSize({ width, height });

        for (const minimap of ["on", "off"]) {
            await page.evaluate((on) => {
                document.body.dataset.minimap = on ? "on" : "off";
                document.querySelector("#minimap").hidden = !on;
            }, minimap === "on");
            // (Measured again for a moment as things slide into place: hud.js #partyFit)
            await page.waitForTimeout(450);
            await crowd();

            const { found, shown, off } = await over(page);

            expect(found, `${width} by ${height}, the minimap ${minimap}`).toEqual([]);
            expect(off, `${width} by ${height}, off the screen`).toEqual([]);
            expect(shown).toEqual(LAID.filter((selector) => minimap === "on" || selector !== "#minimap"));

            // (What's said, and the hint as a game's begun: to the right of the party, not under it)
            const said = await page.evaluate(() => {
                const { hud } = window.pellagos.game;
                const box = (selector) => document.querySelector(selector).getBoundingClientRect();
                const hint = document.querySelector("#hint");

                hint.hidden = false;
                hint.style.animation = "none";
                hud.message("You trade with Bryn, who came a long way for it: you get 2 wolf pelts and 10 gold, and a word of thanks.", 0);

                const [right, party] = [innerWidth, Math.max(...["#party", "#partybutton", "#minimap"].map((each) => box(each).right))];
                const clear = ["#hint", "#banner"].map((each) => box(each)).map((at) => at.width > 100 && at.left >= party && at.right <= right);

                // (The hint clear of the thumb stick, the foes' icons and the player's card too)
                const tip = box("#hint");
                const under = ["#stick", "#attackers", "#playerplate", ".quickbar", "#riftchip"].filter((each) => {
                    const at = box(each);

                    return Math.min(at.right, tip.right) - Math.max(at.left, tip.left) > 1 && Math.min(at.bottom, tip.bottom) - Math.max(at.top, tip.top) > 1;
                });

                // (And moved clear of a fight across the middle: still not under the party)
                hud.keepClear([{ left: right / 2, top: 20, right: right - 10, bottom: innerHeight - 20 }]);

                const moved = box("#banner");

                hud.keepClear([]);
                hud.message("", 0);

                return { clear, under, moved: moved.left >= party - 1 };
            });

            expect(said, `${width} by ${height}, the minimap ${minimap}`).toEqual({ clear: [true, true], under: [], moved: true });

            if (minimap === "on") {
                await expect(members, "each of the party's own icon, not a +3").toHaveCount(3);
            }
        }
    }

    // (The hint as long as the longest language's, Spanish's and Portuguese's 361 letters, on the
    // smallest phone: still under a rift's time left, and over the player's card)
    const long = await page.evaluate(() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect();
        const hint = document.querySelector("#hint");
        const words = hint.innerHTML;

        document.body.dataset.minimap = "on";
        document.querySelector("#minimap").hidden = false;
        hint.textContent = "Toque no chão para andar, duas vezes para correr. ".repeat(8).slice(0, 361);

        const tip = box("#hint");

        hint.innerHTML = words;

        return { over: tip.top - box("#riftchip").bottom, under: box("#playerplate").top - tip.bottom };
    });

    expect(long.over, "the longest hint, under the rift's time left").toBeGreaterThanOrEqual(0);
    expect(long.under, "and over the player's card").toBeGreaterThanOrEqual(0);

    // Upright: under one another down the side, as ever
    await page.setViewportSize({ width: 402, height: 874 });
    await page.evaluate(() => {
        document.body.dataset.minimap = "on";
        document.querySelector("#minimap").hidden = false;
    });
    await page.waitForTimeout(450);
    await crowd();
    expect((await over(page)).found).toEqual([]);
    expect(await page.evaluate(() => document.querySelector("#partybutton").getBoundingClientRect().top - document.querySelector("#minimap").getBoundingClientRect().bottom)).toBeGreaterThan(0);
});

test("a creature's bar is over its head or not shown at all: none in the corner for one not drawn yet, nor one left behind as it's given another", async ({ page }) => {
    await playing(page, "/?play&seed=1");

    const bars = await page.evaluate(() => {
        const { game } = window.pellagos;
        const { hud } = game;
        const of = (id) => [...document.querySelectorAll("#floaters .plate")].filter((each) => each.dataset.id === id);
        const swarm = { name: "Locust swarm", hp: 39, maxHp: 39, kind: "beast", wild: { tier: 4 } };

        game.stop();

        // (Begun as the world's made, before it's drawn: game.js build)
        hud.track("swarm", swarm);

        const undrawn = of("swarm").map((each) => each.hidden);

        // (Drawn, and given its bar: placed)
        hud.track("swarm", swarm);
        hud.place("swarm", { x: 300, y: 200 });

        const drawn = of("swarm").map((each) => each.hidden);

        hud.untrack("swarm");

        return { undrawn, drawn, gone: of("swarm").length };
    });

    expect(bars).toEqual({ undrawn: [true], drawn: [false], gone: 0 });
});
