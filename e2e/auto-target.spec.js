import { expect, playing, playUntil, test } from "./fixtures.js";

// Auto Target (Game options, on to start with: app/game.js #nextTarget): the player's target fallen,
// the nearest foe they can see is set on at once, where they stand

test.beforeEach(async ({ page }) => {
    page.on("pageerror", (error) => {
        throw error;
    });
});

// Slimes that don't stir, each so far off (metres) where the player can see it, none after them,
// and the orc out of the way: { id: metres }
async function slimes(page, far) {
    await page.evaluate((far) => {
        const { game } = window.pellagos;
        const { battle } = game;
        const player = battle.actor(game.me);
        const [px, py] = player.square;
        const taken = [];

        game.stop();
        Object.assign(battle.actor("orc"), { dead: true, respawnAt: Infinity });

        for (const [id, d] of Object.entries(far)) {
            for (let k = 0; k < 64; k++) {
                const angle = (k / 64) * 2 * Math.PI;
                const square = [px + Math.round(d * Math.cos(angle)), py + Math.round(d * Math.sin(angle))];

                if (!game.world.maps.town.squares.blocked(...square) && battle.canSee(player, { map: "town", square }, 40) && taken.every(([x, y]) => Math.hypot(x - square[0], y - square[1]) > 3)) {
                    taken.push(square);
                    battle.add({ id, kind: "beast", name: "Green slime", weapon: "slime", team: "wild", square, ai: null, hp: 5000, wild: { creature: "slime", tier: 1, temper: "defensive", guard: 0, roam: 0, leash: 12, pack: id, leader: null, menace: false, unique: false } });
                    battle.actor(id).stunnedUntil = Infinity;
                    game.enlisting.push(id);
                    break;
                }
            }
        }
    }, far);
    expect(await playUntil(page, `${JSON.stringify(Object.keys(far))}.every((id) => window.pellagos.game.avatars.has(id))`)).toBe(true);
}

// Whoever's struck down, by anyone: then whom the player's set on, locked on, and where they stand
const after = (page, fallen) =>
    page.evaluate((fallen) => {
        const { game } = window.pellagos;

        if (fallen) {
            Object.assign(game.battle.actor(fallen), { hp: 0, dead: true, respawnAt: Infinity });
        }

        game.advance(0.3);

        const { lock, order, square } = game.battle.actor(game.me);

        return { lock, order: order?.type ?? null, target: order?.target ?? null, marked: document.querySelector("#attackers .attacker.target")?.dataset.id ?? null, square: [...square] };
    }, fallen);

const setOn = (page, target) =>
    page.evaluate((target) => {
        const { game } = window.pellagos;

        game.host.command(game.me, { type: "engage", target, stand: true, lock: true });
        game.advance(0.3);
    }, target);

test("the player's target fallen, the nearest foe in sight is set on and locked on at once, though it's after no one; they stay where they are, and none's set on once there's none, or with it off", async ({ page }) => {
    test.setTimeout(240000);
    await playing(page, "/?play&seed=1");

    // On to start with, under Gameplay
    await page.locator("#menubutton").click();
    await page.locator("#optionsbutton").click();
    await page.locator("#gameplaybutton").click();

    const option = page.locator("#autotargetswitch");

    await expect(option).toBeChecked();
    expect(await page.evaluate(() => window.pellagos.game.autoTarget)).toBe(true);
    await page.locator("#gameplayback").click();
    await page.locator("#optionsback").click();
    await page.locator("#resumebutton").click();
    await slimes(page, { first: 9, near: 6, middle: 12, last: 15 });

    // Set on no one: none chosen for them
    const start = await after(page, null);

    expect(start).toMatchObject({ lock: null, marked: null });

    // The one they're set on down: the nearest, not the next in the list; then each next one out
    await setOn(page, "first");
    expect(await after(page, "first")).toEqual({ lock: "near", order: "engage", target: "near", marked: "near", square: start.square });

    // (Another than theirs down: theirs kept)
    expect(await after(page, "middle")).toMatchObject({ lock: "near", marked: "near" });
    expect(await after(page, "near")).toMatchObject({ lock: "last", marked: "last", square: start.square });

    // Let go of themselves: no one set on
    await page.evaluate(() => {
        const { game } = window.pellagos;

        game.host.command(game.me, { type: "unlock" });
    });
    expect(await after(page, null)).toMatchObject({ lock: null, marked: null });
    expect(await after(page, "last")).toMatchObject({ lock: null, marked: null });

    // Off: their target fallen, they've none till they choose one
    await page.evaluate(() => {
        window.pellagos.game.start();
    });
    await page.locator("#menubutton").click();
    await page.locator("#optionsbutton").click();
    await page.locator("#gameplaybutton").click();
    await page.locator("label:has(#autotargetswitch)").click();
    await expect(option).not.toBeChecked();
    expect(await page.evaluate(() => window.pellagos.game.autoTarget)).toBe(false);
    await page.locator("#gameplayback").click();
    await page.locator("#optionsback").click();
    await page.locator("#resumebutton").click();
    await slimes(page, { one: 6, two: 9 });
    await setOn(page, "one");
    expect(await after(page, "one")).toMatchObject({ lock: null, marked: null });
});

test("their target struck down as they walk somewhere, they walk on, locked on the next", async ({ page }) => {
    test.setTimeout(240000);
    await playing(page, "/?play&seed=1");
    await slimes(page, { one: 6, two: 9 });
    await setOn(page, "one");

    const goal = await page.evaluate(() => {
        const { game } = window.pellagos;
        const { square } = game.battle.actor(game.me);
        const { squares } = game.world.maps.town;
        const to = [[4, 0], [-4, 0], [0, 4], [0, -4]].map(([x, y]) => [square[0] + x, square[1] + y]).find((each) => !squares.blocked(...each));

        game.host.command(game.me, { type: "move", to });

        return to;
    });

    expect(await after(page, "one")).toMatchObject({ lock: "two", order: "move", marked: "two" });
    expect(await playUntil(page, () => !window.pellagos.game.battle.actor(window.pellagos.game.me).order, { seconds: 15 })).toBe(true);
    expect((await after(page, null)).square).toEqual(goal);
});
