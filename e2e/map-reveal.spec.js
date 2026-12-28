import { expect, playing, test } from "./fixtures.js";

// The world map's fog after a game's been sent the world again (app/worldmap.js `setExplored`;
// docs/GAME.md *The world map*). A game in another's world, a world server's among them, has its
// copy of the world set right now and then (core/host.js `adopt`: its link dropped and came
// back, or its copy went astray or fell behind), and every player in the copy is made again,
// what they've explored with them. The map was made once with the record it was first given, so
// from then on it showed the fog as it stood at that moment, however far the player went, till
// the page was loaded again. It's given the game's own each time it's opened now, and as the
// world's sent again.

test.beforeEach(async ({ page }) => {
    page.on("pageerror", (error) => {
        throw error;
    });
});

// The world map opened as a player opens it (the minimap held), and what it drew
async function openMap(page) {
    const box = await page.locator("#minimap").boundingBox();

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(800);
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector("#worldmap").open && window.pellagos.worldMap?.drawn, null, { polling: 100 });

    return page.evaluate(() => {
        const { game, worldMap } = window.pellagos;

        return { fogged: worldMap.drawn.fogged, visited: game.explored.chunksVisited, theirs: worldMap.explored === game.explored };
    });
}

async function closeMap(page) {
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("#worldmap").open, null, { polling: 100 });
}

test("the world map shows what's been explored since the game was sent the world again: the fog lifts as they go, without loading the page again", async ({ page }) => {
    test.setTimeout(240000);
    await playing(page, "/?play&seed=1&quality=low");

    // Opened once: made with where they've been, the fog over everywhere else
    const first = await openMap(page);

    expect(first.theirs).toBe(true);
    expect(first.fogged).toBe(128 * 128 - first.visited);
    await closeMap(page);

    // The world sent again, as a game in another's world has it: its copy carried on from a
    // snapshot, every player in it made again. Then they go on into five chunks they hadn't
    // been in; and as many more changes as bring the new record's count of them level with the
    // old one's, where a map that only compared the counts would paint nothing
    const went = await page.evaluate(() => {
        const { game, worldMap } = window.pellagos;
        const old = game.explored;

        game.host.adopt(JSON.parse(game.host.snapshotText()));
        game.rehost();

        const actor = game.battle.actor(game.me);
        const before = game.explored.chunksVisited;

        for (let k = 1; game.explored.chunksVisited < before + 5 || game.explored.version < old.version; k++) {
            game.explored.visit(actor.x + 64 * k, actor.y);
        }

        return { another: game.explored !== old, stale: worldMap.explored === old, level: game.explored.version >= old.version, more: game.explored.chunksVisited - before, oldVisited: old.chunksVisited };
    });

    expect(went.another).toBe(true);
    expect(went.stale).toBe(true);
    expect(went.level).toBe(true);
    expect(went.more).toBeGreaterThanOrEqual(5);
    expect(went.oldVisited).toBe(first.visited);

    // Opened again: it's the game's own record it draws from, and the fog's lifted where they went
    const again = await openMap(page);

    expect(again.theirs).toBe(true);
    expect(again.visited).toBe(first.visited + went.more);
    expect(again.fogged).toBe(128 * 128 - again.visited);
    expect(again.fogged).toBeLessThan(first.fogged);

    // And sent again with the map open: told whose record it now is, it draws from that at once
    const open = await page.evaluate(() => {
        const { game, worldMap } = window.pellagos;

        game.host.adopt(JSON.parse(game.host.snapshotText()));
        game.rehost();
        worldMap.setExplored(game.explored);

        const actor = game.battle.actor(game.me);

        game.explored.visit(actor.x, actor.y + 640);
        worldMap.redraw();

        return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve({ fogged: worldMap.drawn.fogged, visited: game.explored.chunksVisited, theirs: worldMap.explored === game.explored }))));
    });

    expect(open.theirs).toBe(true);
    expect(open.visited).toBe(again.visited + 1);
    expect(open.fogged).toBe(128 * 128 - open.visited);
});

test("the world map paints every chunk in view once and keeps them, however many have been explored: it doesn't let go of some to paint others for as long as it's open", async ({ page }) => {
    test.setTimeout(240000);
    await page.setViewportSize({ width: 1200, height: 800 });
    await playing(page, "/?play&seed=1&quality=low");

    // More of the world explored, all about them, than there was room to keep painted (240 chunks)
    await page.evaluate(() => {
        const { game } = window.pellagos;
        const me = game.battle.actor(game.me);

        for (let dy = -7; dy <= 7; dy++) {
            for (let dx = -10; dx <= 10; dx++) {
                game.explored.visit(me.x + dx * 64, me.y + dy * 64);
            }
        }
    });
    await openMap(page);

    const all = await page.evaluate(() => {
        const { game, worldMap } = window.pellagos;

        Object.assign(worldMap.view, { scale: 2.2 });
        worldMap.redraw();

        return game.explored.chunksVisited;
    });

    expect(all).toBeGreaterThanOrEqual(315);
    // (Every one drawn at once, in time)
    await page.waitForFunction((count) => window.pellagos.worldMap.drawn.chunks.length === count, all, { polling: 250, timeout: 120000 });

    const again = await page.evaluate(() => {
        const { worldMap } = window.pellagos;

        // (Those just painted in the frame it was seen in may leave some to be painted bigger)
        for (let k = 0; k < 100; k++) {
            worldMap.draw();
        }

        const keys = worldMap.drawn.chunks;
        const before = keys.map((key) => worldMap.details.get(key));

        for (let k = 0; k < 10; k++) {
            worldMap.draw();
        }

        return { drawn: worldMap.drawn.chunks.length, same: keys.filter((key, k) => worldMap.details.get(key) === before[k]).length };
    });

    expect(again).toEqual({ drawn: all, same: all });
    await closeMap(page);

    // Closed, it keeps no more than it has room for at rest
    expect(await page.evaluate(() => window.pellagos.worldMap.details.pixels)).toBeLessThanOrEqual(48 * 128 * 128);
});
