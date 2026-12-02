import { expect, playing, test } from "./fixtures.js";
import { GATHERED_PEOPLES, GATHERING } from "../client/js/app/gathering.js";
import { MEASURING } from "../client/js/app/measuring.js";

// (The most a crowd's figure may hold on Low, bytes: world/crowd.js FIGURE_MOST, which a test
// can't read here, the module drawing with the browser's own; test/crowd.test.js has it the same)
const FIGURE_MOST = 2.5 * 1024 * 1024;

// The crowd harness (app/gathering.js; generated/multiplayer_scaling_plan.md 5-1; docs/GAME.md *A
// crowd of heroes*), in a real browser: `?crowd=N` beside the quick start joins N scripted heroes
// round the player, each drawn as another player is, and a measured run beside it keeps what they
// cost: the frames, the steps played and how long a step took, and what a frame draws.

test.beforeEach(async ({ page }) => {
    page.on("pageerror", (error) => {
        throw error;
    });
});

test("a crowd of heroes: ?crowd=25 joins 25 of mixed peoples round the player, all drawn and walking about; a measured run keeps the numbers; sent away, the player's alone again", async ({ page }) => {
    // (A game loaded, 25 full characters dressed in software, and fifteen seconds measured)
    test.setTimeout(420000);

    // (Every one of them in full, as other players all were: `&heroes=all`, what a game not on a
    // touch screen does anyway)
    await playing(page, "/?play&seed=1&crowd=25&heroes=all&measure=crowd&minutes=0.25&quality=low");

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

    // (A few more, asked for from the page)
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

test("other players past the limit are drawn in their people's crowds (the plan's 5-2): of 100 heroes 4 in full, a party member and the target besides, the rest figures; what the bodies hold is flat from 25 to 100, and they add under 60 draw calls; with all to be in full, they're dressed again", async ({ page }) => {
    // (A game loaded, two figures made in software, and a few bodies built again)
    test.setTimeout(900000);

    await playing(page, "/?play&seed=1&quality=low");

    const state = () => page.evaluate((prefix) => {
        const game = window.pellagos.game;
        const heroes = [...game.avatars].filter(([id]) => String(id).startsWith(prefix));
        const full = heroes.filter(([, avatar]) => !("crowd" in avatar)).map(([id]) => id);

        return { heroes: heroes.length, full, crowd: heroes.length - full.length, rationed: game.heroesRationed, calls: game.view.renderer.info.render.calls };
    }, GATHERING.prefix);
    // (A figure made for the men and one for the women, of whichever of their classes: the plan's 5-8)
    const figuresMade = () => page.evaluate(() => ["hero:human:m", "hero:human:f"].every((body) => [...(window.pellagos.game.crowds?.kinds ?? [])].some(([key, kind]) => key.startsWith(body) && kind.template)));

    // (What a frame draws with no one else about, to set theirs against; then four of them in
    // full at the most)
    await page.waitForTimeout(3000);

    const alone = (await state()).calls;

    await page.evaluate(() => (window.pellagos.game.othersInFull = 4));
    expect(await page.evaluate(() => window.pellagos.game.gather(25, { peoples: ["human"] }))).toBe(25);

    // (Each has an avatar from the first, whether its figure's made yet or not; never more than
    // four built in full)
    expect((await state()).heroes).toBe(25);
    expect((await state()).full.length).toBeLessThanOrEqual(4);
    await expect.poll(figuresMade, { timeout: 480000, intervals: [2000] }).toBe(true);
    // (Four in full and twenty-one in their crowds, of the twenty-five the game's looked at. Read
    // till it's so at one look: while a nearer hero takes another's place, the one let go goes
    // before the nearer one's built, and fewer than four are in full for a moment)
    await expect.poll(async () => {
        const { heroes, full, crowd, rationed } = await state();

        return [heroes, full.length, crowd, rationed?.heroes ?? 0];
    }, { timeout: 180000 }).toEqual([25, 4, 21, 25]);
    // (Four places at the most: one fewer for a moment while one nearer takes another's, who's
    // let go before the nearer one's built, so there are never more than four in full)
    await expect.poll(async () => (await state()).rationed.room, { timeout: 60000 }).toBe(4);

    const held = () => page.evaluate(() => window.pellagos.game.memoryNow().bodiesMB);
    const at25 = await held();

    // (A hundred: the same four in full, or as many, and what the bodies hold no more)
    expect(await page.evaluate(() => window.pellagos.game.gather(75, { peoples: ["human"] }))).toBe(75);
    await expect.poll(async () => (await state()).heroes, { timeout: 60000 }).toBe(100);

    for (let k = 0; k < 5; k++) {
        await page.waitForTimeout(2000);
        expect((await state()).full.length).toBeLessThanOrEqual(4);
    }

    await expect.poll(async () => (await state()).rationed, { timeout: 60000 }).toMatchObject({ heroes: 100, room: 4 });

    const at100 = await held();

    expect(at100).toBeLessThanOrEqual(at25 + 8);
    // (All hundred of them, four in full and two kinds of figure, in under 60 draw calls)
    await expect.poll(async () => (await state()).calls - alone, { timeout: 60000 }).toBeLessThanOrEqual(60);

    // (One of the party, and the one the player's set on: in full, beside the four, never in a crowd)
    const [friend, marked] = await page.evaluate((prefix) => {
        const game = window.pellagos.game;

        return [...game.avatars].filter(([id, avatar]) => String(id).startsWith(prefix) && "crowd" in avatar).map(([id]) => id).slice(0, 2);
    }, GATHERING.prefix);

    expect(await page.evaluate(([me, who]) => [window.pellagos.game.host.command(me, { type: "party", do: "invite", who }).ok, window.pellagos.game.host.command(who, { type: "party", do: "accept" }).ok], [await page.evaluate(() => window.pellagos.game.me), friend])).toEqual([true, true]);
    await expect.poll(async () => (await state()).full.includes(friend), { timeout: 180000 }).toBe(true);
    await expect.poll(async () => {
        await page.evaluate((id) => (window.pellagos.game.host.battle.actor(window.pellagos.game.me).target = id), marked);

        return (await state()).full.includes(marked);
    }, { timeout: 180000 }).toBe(true);
    expect((await state()).full.length).toBeLessThanOrEqual(6);
    expect((await state()).full).toContain(friend);

    test.info().annotations.push({ type: "100 heroes, 4 in full", description: JSON.stringify({ alone, with: (await state()).calls, bodiesMB: { at25, at100 } }) });

    // (Every other player to be in full, as they all were: those in their crowds dressed again)
    expect(await page.evaluate(() => window.pellagos.game.ungather())).toBe(100);
    await page.evaluate(() => (window.pellagos.game.othersInFull = 2));
    expect(await page.evaluate(() => window.pellagos.game.gather(6, { peoples: ["human"] }))).toBe(6);
    await expect.poll(async () => (await state()).crowd, { timeout: 120000 }).toBe(4);
    await page.evaluate(() => (window.pellagos.game.othersInFull = "all"));
    await expect.poll(async () => (await state()).crowd, { timeout: 240000 }).toBe(0);
    expect(await state()).toMatchObject({ heroes: 6, rationed: null });
});

test("the bars over other players' heads are drawn all at once (the plan's 5-3): forty heroes' in one draw with nothing written to the page for them, a party member's still a piece of the page; a hundred fit; with ?plates=dom every one's a piece of the page, as they were", async ({ page }) => {
    test.setTimeout(420000);

    await playing(page, "/?play&seed=1&quality=low&crowd=40&heroes=4");
    await expect.poll(() => page.evaluate(() => window.pellagos.game.gathering?.size ?? 0), { timeout: 60000 }).toBe(40);

    const bars = () => page.evaluate(() => {
        const game = window.pellagos.game;
        const plates = [...game.hud.tracked].filter(([id]) => game.battle.actor(id)?.kind === "player");
        const mesh = game.view.scene.getObjectByName("plates");

        return {
            batch: game.hud.batch?.count ?? null,
            drawn: mesh?.visible ? mesh.geometry.instanceCount : 0,
            meshes: game.view.scene.children.filter(({ name }) => name === "plates").length,
            batched: plates.filter(([, plate]) => plate.batched).length,
            // (Pieces of the page seen, of the other players')
            onPage: plates.filter(([, plate]) => !plate.hidden).length,
            tracked: plates.length,
        };
    });

    // (Every one of them has a bar; those not under another are in the batch, none on the page)
    await expect.poll(async () => (await bars()).batch, { timeout: 60000 }).toBeGreaterThanOrEqual(15);

    const now = await bars();

    expect(now).toMatchObject({ tracked: 40, batched: 40, onPage: 0, meshes: 1 });
    expect(now.drawn).toBe(now.batch);

    // (Three seconds of frames, heroes walking about, their breath going and coming: nothing of
    // the page written for them, where each bar was moved every frame)
    const written = await page.evaluate(async () => {
        const game = window.pellagos.game;
        const before = game.hud.batch.painted;
        let writes = 0;
        const seen = new MutationObserver((list) => {
            for (const { target } of list) {
                const plate = (target.nodeType === 1 ? target : target.parentElement)?.closest?.(".plate");

                if (plate?.batched) {
                    writes += 1;
                }
            }
        });

        seen.observe(document.querySelector("#floaters"), { subtree: true, attributes: true, childList: true, characterData: true });
        await new Promise((done) => setTimeout(done, 3000));
        seen.disconnect();

        return { writes, painted: game.hud.batch.painted - before };
    });

    expect(written).toEqual({ writes: 0, painted: 0 });

    // (One of the party: a piece of the page again, with all a bar shows, and out of the batch)
    const friend = await page.evaluate(() => {
        const game = window.pellagos.game;
        const who = [...game.hud.tracked].find(([id, plate]) => plate.batched && game.battle.actor(id)?.map === game.mapId)[0];

        game.host.command(game.me, { type: "party", do: "invite", who });
        game.host.command(who, { type: "party", do: "accept" });

        return who;
    });

    await expect.poll(() => page.evaluate((id) => {
        const plate = window.pellagos.game.hud.tracked.get(id);

        return [Boolean(plate.batched), plate.querySelector(".value").textContent.includes("/")];
    }, friend), { timeout: 30000 }).toEqual([false, true]);

    // (A hundred of them: a hundred in the one draw)
    expect(await page.evaluate(() => {
        const game = window.pellagos.game;
        const batch = game.hud.batch;

        batch.begin(game.view.canvas.getBoundingClientRect());

        for (let k = 0; k < 100; k++) {
            batch.add(`test-${k}`, { name: `Hero ${k}` }, 100 + (k % 10) * 110, 100 + Math.floor(k / 10) * 40, { share: k / 100 });
        }

        batch.end();

        const mesh = game.view.scene.getObjectByName("plates");
        const said = [batch.count, mesh.geometry.instanceCount, mesh.visible, game.view.scene.children.filter(({ name }) => name === "plates").length];

        for (let k = 0; k < 100; k++) {
            batch.forget(`test-${k}`);
        }

        return said;
    })).toEqual([100, 100, true, 1]);

    // (`?plates=dom`: no batch, every bar a piece of the page)
    await playing(page, "/?play&seed=1&quality=low&crowd=40&heroes=4&plates=dom");
    await expect.poll(() => page.evaluate(() => window.pellagos.game.gathering?.size ?? 0), { timeout: 60000 }).toBe(40);
    await expect.poll(async () => (await bars()).onPage, { timeout: 60000 }).toBeGreaterThanOrEqual(15);
    expect(await bars()).toMatchObject({ batch: null, drawn: 0, meshes: 0, batched: 0, tracked: 40 });
});

test("Other players in full (the plan's 5-4): All till it's chosen here; Automatic draws the quality's four in full, a party member and the target beside them, none of the rest while the frames come too slowly, and the four again after; All dresses every one again; the choice is kept", async ({ page }) => {
    // (A game loaded, two figures made in software, and a dozen bodies built a few times over)
    test.setTimeout(900000);

    await playing(page, "/?play&seed=1&quality=low");

    const set = () => page.evaluate(() => [window.pellagos.game.othersInFull, document.querySelector("#othersinfull").value, document.querySelector("#othersinfull").selectedOptions[0].textContent, JSON.parse(localStorage.getItem("pellagos.settings") ?? "{}").othersInFull ?? null]);
    // (Chosen as a player would, from the list on the Graphics page; the page's own tests have it shown there)
    const choose = (value) => page.evaluate((to) => {
        const choice = document.querySelector("#othersinfull");

        choice.value = to;
        choice.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
    const state = () => page.evaluate((prefix) => {
        const game = window.pellagos.game;
        const heroes = [...game.avatars].filter(([id]) => String(id).startsWith(prefix));
        const full = heroes.filter(([, avatar]) => !("crowd" in avatar)).map(([id]) => id);

        return { heroes: heroes.length, full, crowd: heroes.length - full.length };
    }, GATHERING.prefix);

    // (Not a touch screen, nothing chosen: every one of them, as they all were. Then left to the game)
    expect(await set()).toEqual(["all", "all", "All", null]);
    await choose("auto");
    expect(await set()).toEqual(["auto", "auto", "Automatic", "auto"]);

    expect(await page.evaluate(() => window.pellagos.game.gather(10, { peoples: ["human"] }))).toBe(10);
    await expect.poll(() => page.evaluate(() => ["hero:human:m", "hero:human:f"].every((body) => [...(window.pellagos.game.crowds?.kinds ?? [])].some(([key, kind]) => key.startsWith(body) && kind.template))), { timeout: 480000, intervals: [2000] }).toBe(true);

    // (Low's four in full, the other six in their crowds)
    await expect.poll(async () => {
        const { heroes, full, crowd } = await state();

        return [heroes, full.length, crowd];
    }, { timeout: 180000 }).toEqual([10, 4, 6]);
    expect(await page.evaluate(() => window.pellagos.game.telemetryState().heroesInFull)).toEqual({ most: 4, quality: 4 });

    // (One of the party and the one the player's set on, of those in their crowds: in full beside the four)
    const [friend, marked] = await page.evaluate((prefix) => [...window.pellagos.game.avatars].filter(([id, avatar]) => String(id).startsWith(prefix) && "crowd" in avatar).map(([id]) => id).slice(0, 2), GATHERING.prefix);
    const mark = () => page.evaluate((id) => (window.pellagos.game.host.battle.actor(window.pellagos.game.me).target = id), marked);

    await page.evaluate(([me, who]) => {
        window.pellagos.game.host.command(me, { type: "party", do: "invite", who });
        window.pellagos.game.host.command(who, { type: "party", do: "accept" });
    }, [await page.evaluate(() => window.pellagos.game.me), friend]);
    await expect.poll(async () => {
        await mark();

        const { full } = await state();

        return [full.includes(friend), full.includes(marked), full.length];
    }, { timeout: 240000 }).toEqual([true, true, 6]);

    // (Told the frames come too slowly, as app/throng.js would be, its own judging its unit
    // tests': with Adaptive on, none of the four in full any more; the two who are someone to
    // the player still are)
    await page.evaluate(() => {
        const { game, session } = window.pellagos;

        session.view.adaptive = true;
        game.heroThrong.observe = () => null;
        game.heroThrong.full = 0;
    });
    await expect.poll(async () => {
        await mark();

        return (await state()).full.sort();
    }, { timeout: 120000 }).toEqual([friend, marked].sort());

    // (Time to spare again: four more in full)
    await page.evaluate(() => (window.pellagos.game.heroThrong.full = 4));
    await expect.poll(async () => {
        await mark();

        const { full } = await state();

        return [full.includes(friend), full.includes(marked), full.length];
    }, { timeout: 240000 }).toEqual([true, true, 6]);

    // (A number chosen bypasses it: 8 of them, whatever the frames are said to do; and All, every one)
    await page.evaluate(() => (window.pellagos.game.heroThrong.full = 0));
    await choose("8");
    expect(await set()).toEqual([8, "8", "8", 8]);
    await expect.poll(async () => (await state()).full.length, { timeout: 240000 }).toBe(10);
    await choose("4");
    expect(await set()).toEqual([4, "4", "4", 4]);
    await expect.poll(async () => {
        await mark();

        return (await state()).full.length;
    }, { timeout: 120000 }).toBe(6);
    await choose("all");
    expect(await set()).toEqual(["all", "all", "All", "all"]);
    await expect.poll(async () => (await state()).crowd, { timeout: 240000 }).toBe(0);
});

test("a crowd of players come at once (the plan's 5-6): forty of every people in their crowds from the first, no more than one built in full in that frame; no one unseen once any figure's made, each drawn as the nearest to their own; and as their own kind once it's made", async ({ page }) => {
    // (A game loaded, and figures made in software till a hero's own is: a few minutes)
    test.setTimeout(900000);

    await playing(page, "/?play&seed=1&quality=low&heroes=4");
    expect(await page.evaluate(() => window.pellagos.game.othersInFull)).toBe(4);
    expect(await page.evaluate(() => window.pellagos.game.gather(40))).toBe(40);

    const state = () => page.evaluate((prefix) => {
        const game = window.pellagos.game;
        const made = (key) => Boolean(game.crowds?.made(key));
        const heroes = [...game.avatars].filter(([id]) => String(id).startsWith(prefix));
        const crowd = heroes.filter(([, avatar]) => "crowd" in avatar).map(([id, avatar]) => {
            // (Their own kind: their people's, their sex's and their class's, the plan's 5-8)
            const own = game.heroCrowdKind(id);

            return { id, as: avatar.key, own, seen: made(avatar.key), ownMade: made(own), dyed: Boolean(avatar.tint) };
        });

        return { heroes: heroes.length, full: heroes.length - crowd.length, crowd, made: [...(game.crowds?.kinds ?? [])].filter(([, kind]) => kind.template).map(([key]) => key) };
    }, GATHERING.prefix);

    // (All forty have an avatar at the first look, one built in full at the most: the rest are
    // in their crowds, their bodies to be built a step at a time)
    await expect.poll(async () => (await state()).heroes, { timeout: 30000, intervals: [100] }).toBe(40);
    expect((await state()).full).toBeLessThanOrEqual(1);

    // (Once any figure of a person's made, whoever's it is, no one's unseen: the look after)
    await expect.poll(async () => (await state()).made.length, { timeout: 480000, intervals: [1000] }).toBeGreaterThanOrEqual(1);

    const first = Date.now();

    await expect.poll(async () => (await state()).crowd.filter(({ seen }) => !seen).length, { timeout: 20000, intervals: [250] }).toBe(0);

    const within = Date.now() - first;
    const then = await state();

    expect(then.heroes).toBe(40);
    expect(then.full).toBeLessThanOrEqual(4);
    // (Twelve kinds of hero among them: most are drawn as someone else's figure for now)
    expect(new Set(then.crowd.map(({ own }) => own)).size).toBeGreaterThan(6);
    expect(then.crowd.filter(({ as, own }) => as !== own).length).toBeGreaterThan(10);

    // (And as their own kind once its figure's made, in their own colours)
    await expect.poll(async () => (await state()).made.filter((key) => key.startsWith("hero:")).length, { timeout: 480000, intervals: [2000] }).toBeGreaterThanOrEqual(2);
    await expect.poll(async () => (await state()).crowd.filter(({ as, own, ownMade }) => ownMade && as !== own).length, { timeout: 20000, intervals: [250] }).toBe(0);

    const later = await state();
    const theirs = later.crowd.filter(({ as, own }) => as === own);

    expect(theirs.length).toBeGreaterThan(0);
    expect(theirs.every(({ dyed, seen }) => dyed && seen)).toBe(true);
    expect(later.crowd.every(({ seen }) => seen)).toBe(true);
    expect(later.full).toBeLessThanOrEqual(4);

    // (What each figure made holds, the plan's 5-7: 2.5 MB at the most on Low, its picture the
    // most of it; and the canvas a figure's picture was drawn on emptied once it's been drawn
    // with, the page's copy of it gone)
    const figuresNow = () => page.evaluate(() => {
        const game = window.pellagos.game;
        const drawnAs = new Set([...game.avatars.values()].filter((avatar) => "crowd" in avatar && avatar.object.visible).map(({ key }) => key));

        return {
            told: game.memoryNow().held.figuresMB,
            kinds: [...game.crowds.kinds].filter(([, kind]) => kind.template).map(([key, { template }]) => ({
                key,
                held: template.held,
                canvas: template.picture.image?.getContext ? [template.picture.image.width, template.picture.image.height] : null,
                drawn: template.picture.userData?.drawn ?? null,
                used: drawnAs.has(key),
            })),
        };
    });

    // (The heroes' own kinds' made here, and drawn with round the player: the plain ones that
    // ship with the game never had a canvas, 5-12, and a soldier's out of sight has its own
    // till it's first drawn)
    const emptiedOf = ({ kinds }) => kinds.filter(({ key, used, canvas }) => key.startsWith("hero:") && used && canvas);

    await expect.poll(async () => emptiedOf(await figuresNow()).filter(({ canvas }) => canvas[0] === 1 && canvas[1] === 1).length, { timeout: 30000, intervals: [500] }).toBeGreaterThan(0);

    const figures = await figuresNow();

    expect(figures.kinds.length).toBeGreaterThanOrEqual(3);

    for (const { key, held } of figures.kinds) {
        expect(held.total, key).toBe(held.geometry + held.picture + held.moves);
        expect(held.total, key).toBeGreaterThan(500000);
        expect(held.total, key).toBeLessThanOrEqual(FIGURE_MOST);

        // (But the plain ones that ship with the game, their pictures at half the size: 5-12)
        if (!key.startsWith("plain:")) {
            expect(held.picture, key).toBeGreaterThan(held.moves);
        }
    }

    expect(figures.told).toBeCloseTo(figures.kinds.reduce((sum, { held }) => sum + held.total, 0) / 1048576, 0);

    const emptied = emptiedOf(figures).filter(({ canvas }) => canvas[0] === 1 && canvas[1] === 1);

    expect(emptied.length).toBeGreaterThan(0);

    for (const { key, drawn } of emptied) {
        expect(drawn[0] * drawn[1], key).toBeGreaterThan(64 * 64);
    }

    test.info().annotations.push({ type: "forty come at once", description: JSON.stringify({ allSeenMsAfterFirstFigure: within, madeThen: then.made, drawnAsOwn: theirs.length, figures: figures.kinds.map(({ key, held }) => `${key} ${(held.total / 1048576).toFixed(2)} MB (corners ${(held.geometry / 1048576).toFixed(2)}, picture ${(held.picture / 1048576).toFixed(2)}, moves ${(held.moves / 1048576).toFixed(2)})`) }) });
});

test("a hero's class in their figure (the plan's 5-8): forty heroes of every people, armour and arms have eight kinds of figure between them and never more, a people and a sex each; each is drawn as their own class's or the nearest made; plate with a two-hander and robes with a staff are different figures", async ({ page }) => {
    // (A game loaded, and ten figures made in software: some minutes)
    test.setTimeout(1200000);

    await playing(page, "/?play&seed=1&quality=low&heroes=4");
    expect(await page.evaluate(() => window.pellagos.game.view.quality.heroKinds)).toBe(8);
    expect(await page.evaluate(() => window.pellagos.game.gather(40))).toBe(40);

    const state = () => page.evaluate((prefix) => {
        const game = window.pellagos.game;
        const heroes = [...game.avatars].filter(([id]) => String(id).startsWith(prefix));
        const kinds = [...(game.crowds?.kinds ?? [])].filter(([key, kind]) => key.startsWith("hero:") && !kind.failed).map(([key, kind]) => ({ key, made: Boolean(kind.template), held: kind.template?.held ?? null }));

        return {
            heroes: heroes.length,
            kinds,
            crowd: heroes.filter(([, avatar]) => "crowd" in avatar).map(([id, avatar]) => ({ id, as: avatar.key, own: game.heroCrowdKind(id), seen: Boolean(game.crowds.made(avatar.key)), ownMade: Boolean(game.crowds.made(game.heroCrowdKind(id))), dyed: Boolean(avatar.tint) })),
        };
    }, GATHERING.prefix);
    const body = (key) => key.split(":").slice(0, 3).join(":");
    let most = 0;

    // (Till eight are made: at every look, no more than eight alive, made or being made)
    await expect.poll(async () => {
        const { kinds } = await state();

        most = Math.max(most, kinds.length);

        return kinds.filter(({ made }) => made).length;
    }, { timeout: 900000, intervals: [3000] }).toBe(8);
    expect(most).toBe(8);

    // (Whoever's own class has a figure is drawn as it; give the game a look to turn them to it)
    await expect.poll(async () => (await state()).crowd.filter(({ as, own, ownMade, seen }) => !seen || (ownMade && as !== own)).length, { timeout: 20000, intervals: [250] }).toBe(0);

    const now = await state();
    const wanted = new Set(now.crowd.map(({ own }) => own));

    expect(now.heroes).toBe(40);
    expect(now.kinds.length).toBe(8);

    // (Far more classes among them than figures: every one a class of a people and a sex)
    expect(wanted.size).toBeGreaterThan(16);

    for (const own of wanted) {
        expect(own).toMatch(/^hero:(human|elf|darkElf|cat|lizard|orc):[mf]:(light|medium|heavy):(great|blade|shield|staff|bow|fists)$/);
    }

    // (The eight are of eight peoples and sexes: no second class of one while another has none)
    expect(new Set(now.kinds.map(({ key }) => body(key))).size).toBe(8);

    // (Each figure wanted by someone; some drawn as their own, the rest as the nearest: of their
    // own people and sex wherever that has a figure, and in their own colours)
    for (const { key } of now.kinds) {
        expect(wanted.has(key), key).toBe(true);
    }

    const own = now.crowd.filter(({ as, own }) => as === own);
    const standing = now.crowd.filter(({ as, own }) => as !== own);
    const covered = new Set(now.kinds.map(({ key }) => body(key)));

    expect(own.length).toBeGreaterThanOrEqual(8);
    expect(standing.length).toBeGreaterThan(10);

    for (const { id, as, own: theirs, dyed } of standing.filter(({ own }) => covered.has(body(own)))) {
        expect(body(as), `${id}: ${theirs} as ${as}`).toBe(body(theirs));
        expect(dyed, id).toBe(true);
    }

    // (What they hold: 2.5 MB a kind at the most, 20 MB between the eight, of the 50 allowed)
    for (const { key, held: each } of now.kinds) {
        expect(each.total, key).toBeLessThanOrEqual(FIGURE_MOST);
    }

    expect(now.kinds.reduce((sum, { held }) => sum + held.total, 0)).toBeLessThanOrEqual(8 * FIGURE_MOST);

    // (No ninth, a while on: the heroes walk about, the same eight serve them)
    await page.waitForTimeout(5000);
    expect((await state()).kinds.map(({ key }) => key).sort()).toEqual(now.kinds.map(({ key }) => key).sort());

    // Plate with a two-hander, and robes with a staff: two figures of one people and sex, made
    // as the game makes them, differ in what they're drawn from (their corners, their triangles)
    const pair = await page.evaluate(async () => {
        const game = window.pellagos.game;
        const { heroFigureLook, heroFigureSpec, heroKind } = await import("./js/characters/herocrowd.js");
        const hero = { race: "human", shape: { macro: { gender: 1 } } };
        const classes = [{ weight: "heavy", arms: "great" }, { weight: "light", arms: "staff" }];
        const keys = classes.map((of) => heroKind(hero, of));

        // (Sent away first, so the game asks for nothing itself meanwhile)
        game.ungather();
        classes.forEach((of, k) => game.crowds.template(keys[k], heroFigureSpec(heroFigureLook(hero, of), of.arms)));

        return keys;
    });

    expect(pair).toEqual(["hero:human:m:heavy:great", "hero:human:m:light:staff"]);
    await expect.poll(() => page.evaluate((keys) => keys.every((key) => window.pellagos.game.crowds.made(key)), pair), { timeout: 480000, intervals: [2000] }).toBe(true);

    const [plated, robed] = await page.evaluate((keys) => keys.map((key) => {
        const { template } = window.pellagos.game.crowds.kinds.get(key);

        return { corners: template.geometry.attributes.position.count, near: template.nearIndex.count, held: template.held, height: template.height, moves: Object.keys(template.table).sort() };
    }), pair);

    expect(plated.corners).not.toBe(robed.corners);
    expect(Math.abs(plated.near - robed.near)).toBeGreaterThan(100);
    expect(plated.held.total).toBeLessThanOrEqual(FIGURE_MOST);
    expect(robed.held.total).toBeLessThanOrEqual(FIGURE_MOST);
    // (Both fight, each as its arms do, and cast)
    expect(plated.moves).toEqual(robed.moves);
    expect(plated.moves).toEqual(expect.arrayContaining(["attack", "cast", "guard", "walk"]));

    test.info().annotations.push({ type: "a hero's class in their figure", description: JSON.stringify({ wanted: wanted.size, kinds: now.kinds.map(({ key, held }) => `${key} ${(held.total / 1048576).toFixed(2)} MB`), asOwn: own.length, standingIn: standing.length, plated, robed }) });
});

test("a crowd's side-costs (the plan's 5-9): a hundred players in their crowds all casting at once add under 40 draw calls, six casts' effects shown at the most on Low and the rest thinned; a cast on the player is shown whatever; the ground's darkened under the nearest 48", async ({ page }) => {
    // (A game loaded, a hundred heroes joined, and a few figures made in software)
    test.setTimeout(600000);

    await playing(page, "/?play&seed=1&quality=low&heroes=4");
    expect(await page.evaluate(() => [window.pellagos.game.view.quality.crowdEffects, window.pellagos.game.view.quality.contacts])).toEqual([6, 48]);
    expect(await page.evaluate(() => window.pellagos.game.gather(100))).toBe(100);
    await expect.poll(() => page.evaluate((prefix) => [...window.pellagos.game.avatars].filter(([id, avatar]) => String(id).startsWith(prefix) && "crowd" in avatar).length, GATHERING.prefix), { timeout: 120000, intervals: [500] }).toBeGreaterThanOrEqual(90);
    // (Their bodies in full built, and the frames settled)
    await page.waitForTimeout(8000);

    // The ground darkened under no more than Low's 48, the nearest the player: players in their
    // crowds among them, none further off than one left without
    const shadows = await page.evaluate((prefix) => {
        const game = window.pellagos.game;
        const me = game.avatars.get(game.me).object.position;
        const matrix = game.contacts.mesh.instanceMatrix.array;
        const shadowed = Array.from({ length: game.contacts.mesh.count }, (_, k) => Math.hypot(matrix[k * 16 + 12] - me.x, matrix[k * 16 + 14] - me.z));
        const crowd = [...game.avatars].filter(([id, avatar]) => String(id).startsWith(prefix) && "crowd" in avatar && avatar.object.visible && game.crowds.made(avatar.key)).map(([, avatar]) => Math.hypot(avatar.object.position.x - me.x, avatar.object.position.z - me.z));

        return { count: shadowed.length, furthest: Math.max(...shadowed), crowd: crowd.length, crowdWithin: crowd.filter((away) => away < Math.max(...shadowed) - 0.5).length, listed: game.contacts.listed };
    }, GATHERING.prefix);

    expect(shadows.listed).toBeGreaterThan(48);
    expect(shadows.count).toBe(48);
    expect(shadows.crowd).toBeGreaterThan(48);
    // (Every figure nearer than the furthest shadow has one: there are no more of those than shadows)
    expect(shadows.crowdWithin).toBeLessThanOrEqual(48);
    expect(shadows.crowdWithin).toBeGreaterThan(20);

    // A hundred of them cast at once (a heal each on themselves, wounded for it: a sigil and a
    // pillar a cast, and its landing): the frames draw under 40 calls more than with them stood
    const cast = await page.evaluate(async (prefix) => {
        const game = window.pellagos.game;
        const ids = [...game.host.players.keys()].filter((id) => String(id).startsWith(prefix));
        const frames = async (count) => {
            const calls = [];

            for (let k = 0; k < count; k++) {
                await new Promise((resolve) => requestAnimationFrame(resolve));
                calls.push(game.view.renderer.info.render.calls);
            }

            return { most: Math.max(...calls), mean: Math.round(calls.reduce((sum, each) => sum + each, 0) / count) };
        };
        const before = await frames(20);
        const crowded = ids.filter((id) => "crowd" in game.avatars.get(id)).length;
        const told = { ...game.sideCosts.told };
        let ok = 0;
        let most = 0;

        for (const id of ids) {
            const player = game.host.players.get(id);
            const actor = game.battle.actor(id);

            player.progress.spells = [...new Set([...(player.progress.spells ?? []), "renewal"])];
            actor.hp = Math.max(1, Math.floor(actor.maxHp / 2));
            ok += game.host.command(id, { type: "cast", spell: "renewal", target: id }).ok ? 1 : 0;
        }

        // (While they're cast and land, and a while after: the most of their effects at once)
        const calls = [];

        for (let k = 0; k < 60; k++) {
            await new Promise((resolve) => requestAnimationFrame(resolve));
            calls.push(game.view.renderer.info.render.calls);
            most = Math.max(most, game.sideCosts.live(performance.now()));
        }

        return { before, during: { most: Math.max(...calls) }, ok, crowded, most, told: Object.fromEntries(Object.entries(game.sideCosts.told).map(([key, count]) => [key, count - told[key]])) };
    }, GATHERING.prefix);

    expect(cast.ok).toBe(100);
    expect(cast.crowded).toBeGreaterThanOrEqual(90);
    expect(cast.during.most - cast.before.mean).toBeLessThanOrEqual(40);
    // (Six casts' effects at the most at once; most of the hundred's thinned, and their heals')
    expect(cast.most).toBeGreaterThan(0);
    expect(cast.most).toBeLessThanOrEqual(6);
    expect(cast.told.shown).toBeGreaterThan(0);
    expect(cast.told.shown).toBeLessThanOrEqual(24);
    expect(cast.told.thinned).toBeGreaterThan(140);
    // (Their sounds asked for, the near ones all: played sparingly, never with the last voices)
    expect(cast.told.heard + cast.told.hushed).toBeGreaterThan(150);

    // One of them in a crowd casts on the player: shown, whatever else is showing, and not
    // counted among the crowd's
    await page.waitForTimeout(4000);

    const onMe = await page.evaluate(async (prefix) => {
        const game = window.pellagos.game;
        const me = game.battle.actor(game.me);
        const near = [...game.avatars].filter(([id, avatar]) => String(id).startsWith(prefix) && "crowd" in avatar).map(([id]) => game.battle.actor(id)).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
        const told = { ...game.sideCosts.told };

        const player = game.host.players.get(near.id);

        // (Another heal: the one they all cast is still cooling)
        player.progress.spells = [...new Set([...(player.progress.spells ?? []), "mendWounds"])];
        me.hp = Math.max(1, Math.floor(me.maxHp / 2));

        const result = game.host.command(near.id, { type: "cast", spell: "mendWounds", target: game.me });
        let casting = false;

        for (let k = 0; k < 40 && !casting; k++) {
            await new Promise((resolve) => requestAnimationFrame(resolve));
            casting = game.spellFx.casting.has(near.id);
        }

        return { result, casting, counted: game.sideCosts.told.shown + game.sideCosts.told.thinned - told.shown - told.thinned };
    }, GATHERING.prefix);

    expect(onMe.result.reason ?? "ok").toBe("ok");
    expect(onMe.casting).toBe(true);
    expect(onMe.counted).toBe(0);

    test.info().annotations.push({ type: "a crowd's side-costs", description: JSON.stringify({ shadows, cast }) });
});

// What's asked of the page for the plain figures that ship with the game (characters/herocrowd.js
// SHIPPED_FIGURES), kept as it's asked
function shippedAsked(page) {
    const asked = [];

    page.on("request", (request) => {
        if (/\/models\/figures\/plain-[mf]\.bin/.test(request.url())) {
            asked.push(new URL(request.url()).pathname.split("/").pop() + (new URL(request.url()).searchParams.has("h") ? "?h" : ""));
        }
    });

    return asked;
}

// Each of the harness's heroes as they're drawn: in full, or in a crowd as which figure, whether
// that's made, and whether they're in their own colours
const arrivals = (page) => page.evaluate((prefix) => {
    const game = window.pellagos.game;
    const made = (key) => Boolean(game.crowds?.made(key));
    const heroes = [...game.avatars].filter(([id]) => String(id).startsWith(prefix));
    const crowd = heroes.filter(([, avatar]) => "crowd" in avatar).map(([id, avatar]) => {
        const { shape } = game.worldview.players.get(id).hero;
        const sex = (shape?.macro?.gender ?? 1) < 0.5 ? "f" : "m";
        const own = game.heroCrowdKind(id);

        return { id, as: avatar.key, sex, own, seen: made(avatar.key), ownMade: made(own), dyed: Boolean(avatar.tint), shown: avatar.object.visible };
    });

    return { heroes: heroes.length, full: heroes.length - crowd.length, crowd, made: [...(game.crowds?.kinds ?? [])].filter(([, kind]) => kind.template).map(([key, { template }]) => ({ key, held: template.held?.total ?? 0 })) };
}, GATHERING.prefix);

test("a figure before the first arrival (the plan's 5-12): alone, the shipped figures are never fetched; twenty-five come at once to a fresh device are each a plain figure of their sex in their own colours from the first look, none a name and a bar only; their own kind's takes over as it's made", async ({ page }) => {
    // (A game loaded, and a hero's kind's figure made in software: a couple of minutes)
    test.setTimeout(600000);

    const asked = shippedAsked(page);

    await playing(page, "/?play&seed=1&quality=low&heroes=4");

    // (Played alone, no other player about: nothing of them fetched, no figure made)
    expect(asked).toEqual([]);
    expect(await page.evaluate(() => [...(window.pellagos.game.crowds?.kinds.keys() ?? [])].filter((key) => key.startsWith("plain:") || key.startsWith("hero:")))).toEqual([]);

    expect(await page.evaluate(() => window.pellagos.game.gather(25))).toBe(25);

    // (Both fetched once, by their hashes, before anyone came)
    expect([...asked].sort()).toEqual(["plain-f.bin?h", "plain-m.bin?h"]);

    // (At the first look with all twenty-five drawn: no figure's been made here, and no one's a
    // name and a bar: every one in a crowd is a plain figure of their own sex, dyed as they are)
    await expect.poll(async () => (await arrivals(page)).heroes, { timeout: 30000, intervals: [50] }).toBe(25);

    const first = await arrivals(page);

    expect(first.full).toBeLessThanOrEqual(4);
    expect(first.crowd.length).toBeGreaterThanOrEqual(21);
    expect(first.crowd.filter(({ seen }) => !seen)).toEqual([]);

    for (const { id, as, sex, dyed } of first.crowd.filter(({ ownMade }) => !ownMade)) {
        expect(as, id).toBe(`plain:human:${sex}`);
        expect(dyed, id).toBe(true);
    }

    expect(first.crowd.filter(({ as }) => as.startsWith("plain:")).length).toBeGreaterThanOrEqual(15);
    expect(first.crowd.some(({ shown }) => shown)).toBe(true);

    // (Small: each well under a megabyte on the graphics card)
    const plain = first.made.filter(({ key }) => key.startsWith("plain:"));

    expect(plain.map(({ key }) => key).sort()).toEqual(["plain:human:f", "plain:human:m"]);

    for (const { key, held } of plain) {
        expect(held, key).toBeGreaterThan(300000);
        expect(held, key).toBeLessThan(900000);
    }

    // (A hero's own kind's made in a while: those of it are drawn as it from then, the plain
    // figures still there for the rest)
    await expect.poll(async () => (await arrivals(page)).made.filter(({ key }) => key.startsWith("hero:")).length, { timeout: 420000, intervals: [2000] }).toBeGreaterThanOrEqual(1);
    await expect.poll(async () => (await arrivals(page)).crowd.filter(({ as, own, ownMade }) => ownMade && as !== own).length, { timeout: 20000, intervals: [250] }).toBe(0);

    const later = await arrivals(page);

    expect(later.crowd.filter(({ seen }) => !seen)).toEqual([]);
    expect(later.crowd.some(({ as, own }) => as === own)).toBe(true);
    expect(later.made.filter(({ key }) => key.startsWith("plain:")).length).toBe(2);
    expect(asked.length).toBe(2);

    test.info().annotations.push({ type: "a figure before the first arrival", description: JSON.stringify({ atFirstLook: { full: first.full, plain: first.crowd.filter(({ as }) => as.startsWith("plain:")).length, unseen: 0 }, plainHeld: plain, madeLater: later.made.map(({ key }) => key) }) });
});

test("with the shipped figures not to be had (the plan's 5-12, its way back): a crowd come at once is as it was, the first dressed in full and the rest in their crowds with their name and bar till a figure's made; nothing fails", async ({ page }) => {
    test.setTimeout(300000);

    // (Refused in the page itself: its service worker's fetches aren't a route's to refuse)
    await page.addInitScript(() => {
        const real = window.fetch;

        window.fetch = (input, ...rest) => (/\/models\/figures\//.test(String(input?.url ?? input)) ? Promise.reject(new TypeError("Not to be had")) : real(input, ...rest));
    });
    await playing(page, "/?play&seed=1&quality=low&heroes=4");
    expect(await page.evaluate(() => window.pellagos.game.gather(12))).toBe(12);
    await expect.poll(async () => (await arrivals(page)).heroes, { timeout: 30000, intervals: [50] }).toBe(12);

    const first = await arrivals(page);

    expect(first.made.filter(({ key }) => key.startsWith("plain:"))).toEqual([]);
    expect(first.full).toBeGreaterThanOrEqual(1);
    expect(first.full).toBeLessThanOrEqual(4);
    expect(first.crowd.length).toBeGreaterThanOrEqual(8);
    expect(await page.evaluate(() => window.pellagos.game.crowds.shipped)).toBe(true);
});
