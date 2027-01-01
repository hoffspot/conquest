import { STEP_MS } from "../client/js/core/battle.js";
import { PARTY_COLOURS } from "../client/js/app/mapicons.js";
import { SIZE } from "../client/js/core/invasions.js";
import { expect, playing, test, undrawn } from "./fixtures.js";

// Playing together (docs/WAR.md M11), in two browsers at once: one player opens their world to
// others from the menu, and is given a code; another, an elf, joins it by the code from the title,
// and comes into the world by their own people's town, as the host has it; what the one who's
// joined does is done in the host's world; told when the host's paused; their link dropped, back on
// a new one; they leave, and are gone from it; the host closes the world to others, and anyone
// still in it is told. Two players walking about a while: the joined copy compared with the host's
// every fifth of a second and never astray, and what's sent measured.

// (Two worlds drawn at once, without a GPU: more than the usual time; and these tests one after
// the other, never side by side: four worlds drawn at once slow each to a crawl)
test.setTimeout(660000);
test.describe.configure({ mode: "default" });

const ELF = {
    version: 1,
    seed: 777,
    created: "2026-09-02T12:00:00.000Z",
    hero: {
        name: "Syl",
        weapon: "bow",
        race: "elf",
        parts: [],
        shape: { macro: { gender: 0.1, muscle: 0.4, weight: 0.3, height: 0.7, bust: 0.4, african: 0.05, asian: 0.15, caucasian: 0.8 }, details: { earLength: 0.9, earPoint: 0.9 } },
        look: { skin: { tone: "#ecd0b6" }, eyes: { iris: "#3fa6e8" }, hair: { style: "long", beard: "none", colour: "#e8dcb0" } },
    },
};

// Two worlds drawn at once in software are slow enough to starve the pages of frames, so each is
// drawn cheaply: at low quality, half the pixels, no shadows (what's tested isn't how they look)
async function cheaply(...pages) {
    for (const page of pages) {
        await page.addInitScript(() => localStorage.setItem("pellagos.settings", JSON.stringify({ quality: "low", renderScale: 0.5, shadows: false })));
    }
}

// (Two games got ready side by side: each given longer than one alone to be playing)
const LONGER = { timeout: 120000 };

// How often a joined game's been sent the world again for anything but falling too far behind the
// host to catch up (core/netplay.js PACE.tooFar: as after a long load): its copy gone astray, or
// its link dropped
async function sentAgain(page) {
    return await page.evaluate(() => window.pellagos.game.remote.resyncs - window.pellagos.game.remote.skips);
}

// Something done by hand to the host's world (`done`, with `arg`: a test setting up), and the
// guest's copy of it given it as the host sends it the world again, asked for, till that copy has
// it (`had`). Not done to the guest's copy as well: a world the host sent it before, still on its
// way to a guest just come in and behind, would take it out again as it came (Host.adopt)
async function inHostsWorld(host, guest, done, had, arg = null) {
    await host.evaluate(done, arg);
    await guest.evaluate(() => window.pellagos.game.remote.resync());
    await expect.poll(() => guest.evaluate(had, arg), { timeout: 30000 }).toBe(true);
}

// The guest walked to a square, there in the host's world and in their copy alike. Told to go again
// if they've stopped short of it: whoever's going somewhere stops beside anyone who's there
// (core/battle.js #standsAt), and a townsperson crossing the square as they came was enough
async function walked(host, guest, to) {
    const square = () => window.pellagos.game.battle.actor("guest-1").square;

    await expect
        .poll(
            async () => {
                const { at, stopped } = await host.evaluate(() => {
                    const { square, path } = window.pellagos.game.battle.actor("guest-1");

                    return { at: square, stopped: !path.length };
                });

                if (stopped && `${at}` !== `${to}`) {
                    await guest.evaluate((to) => window.pellagos.game.remote.command({ type: "move", to }), to);
                }

                return at;
            },
            { timeout: 60000, intervals: [1000] },
        )
        .toEqual(to);
    await expect.poll(() => guest.evaluate(square), { timeout: 60000 }).toEqual(to);
}

test("a world opened to others: an elf joins it by its code, is brought in by the elves' town, walks in the host's world, and leaves; closed, whoever's in it is told", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), ELF);

    // The host plays, and opens their world from the menu: a code, and a link to join by. (Alone
    // in it, at home: the lantern in the minimap's corner)
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await expect(host.locator("#worldlink")).toHaveAttribute("data-link", "home");
    await expect(host.locator("#worldlink")).toHaveAttribute("aria-label", "Your own world, here on this device.");
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await expect(invite.locator("#invitelink")).toHaveText(new RegExp(`\\?join=${code}$`));
    await invite.getByRole("button", { name: "Back to the game" }).click();
    await expect(invite).toBeHidden();

    // The elf joins by the link: the title, the code in, their character named
    await guest.goto(`/?join=${code}`);

    const join = guest.locator("#join");

    await expect(join).toBeVisible({ timeout: 60000 });
    await expect(join.locator("#joincode")).toHaveValue(code);
    await expect(join.locator("#joinwho")).toContainText("You'll come as Syl (elf)");

    // (The link taken out of the page's address once it's read: loaded again, not asked again)
    expect(new URL(guest.url()).search).toBe("");

    await join.getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);

    // In the guest's world: themselves, of the elves, by the elves' town, drawn; and the host's
    // player among those playing, but leagues off by the humans', so not sent as one to draw

    const joined = await guest.evaluate(() => {
        const { game } = window.pellagos;
        const me = game.battle.actor(game.me);

        return { me: game.me, team: me.team, players: [...game.host.players.keys()].sort(), drawn: game.avatars.has(game.me), hostDrawn: game.avatars.has("player"), start: game.world.start.race };
    });

    expect(joined).toEqual({ me: "guest-1", team: "elf", players: ["guest-1", "player"], drawn: true, hostDrawn: false, start: "human" });

    // The host's told, and has them in the world, where the guest's copy has them
    await expect(host.locator("#banner")).toContainText("Syl has come into the world, of the Elves.", { timeout: 30000 });

    const there = await host.evaluate(() => {
        const { game } = window.pellagos;
        const guestActor = game.battle.actor("guest-1");

        return { square: guestActor.square, realm: game.host.players.get("guest-1").realm, others: game.others() };
    });

    expect(there.realm).toBe("elf");
    expect(there.others.map(({ name, people }) => `${name}, the ${people}`)).toEqual(["Syl, the Elves"]);

    // Away, both: the orb, glowing as well as the link holds, said for what it is. (Here, two pages
    // drawing the world in software, each holding up the other's words a frame or more: however
    // long that is.) Its first round trip, held up as the guest's page built the world, forgotten
    const orb = (page) => page.locator("#worldlink");
    const said = { strong: "good", fair: "fair", "weak: expect delays": "poor" };

    await expect(orb(guest)).toHaveAttribute("data-link", "away");
    await expect(orb(guest)).toHaveAttribute("aria-label", /^In .+'s world, linked (directly|through the server)\. A word there and back: \d+ ms\. The link's (strong|fair|weak: expect delays)\.$/, { timeout: 15000 });
    await expect(orb(host)).toHaveAttribute("data-link", "away");
    await expect(orb(host)).toHaveAttribute("aria-label", /^Your world, open to friends: 1 friend in it\. The slowest link: a word there and back in \d+ ms\. The link's (strong|fair|weak: expect delays)\.$/, { timeout: 15000 });

    // (Both read at once: the orb's drawn again as the link's timed, between two reads)
    for (const page of [guest, host]) {
        const [words, quality] = await orb(page).evaluate((element) => [element.getAttribute("aria-label"), element.dataset.quality]);

        expect(quality).toBe(said[words.match(/The link's (.+)\.$/)[1]]);
    }

    expect(await guest.evaluate(() => window.pellagos.game.remote.lately)).toBeLessThan(5000);

    // As good as can be (the guest's round trips 80 ms, and so its host's, no more timed meanwhile):
    // green, said so; tapped, said across the screen. The link dropped: red, flickering, and back
    await guest.evaluate(() => {
        const { remote } = window.pellagos.game;

        remote.ping = () => {};
        remote.trips = [80];
    });
    await host.evaluate(() => {
        const { hosting } = window.pellagos.game;

        for (const peer of hosting.players.keys()) {
            hosting.rtts.set(peer, 80);
        }
    });
    await expect(orb(guest)).toHaveAttribute("data-quality", "good");
    await expect(orb(guest)).toHaveAttribute("aria-label", /^In .+'s world, linked (directly|through the server)\. A word there and back: 80 ms\. The link's strong\.$/);
    await expect(orb(host)).toHaveAttribute("data-quality", "good");
    await expect(orb(host)).toHaveAttribute("aria-label", "Your world, open to friends: 1 friend in it. The slowest link: a word there and back in 80 ms. The link's strong.");
    await orb(guest).click();
    await expect(guest.locator("#banner")).toHaveText(/^In .+'s world, linked (directly|through the server)\. A word there and back: 80 ms\. The link's strong\.$/);
    await guest.evaluate(() => (window.pellagos.game.link = "lost"));
    await expect(orb(guest)).toHaveAttribute("data-quality", "lost");
    await expect(orb(guest)).toHaveAttribute("aria-label", /The link's dropped: reconnecting…$/);
    expect(await orb(guest).evaluate((button) => getComputedStyle(button.querySelector(".orb-ball")).animationName)).toBe("orb-flicker");
    await guest.evaluate(() => {
        const { game } = window.pellagos;

        game.link = null;
        delete game.remote.ping;
    });
    await expect(orb(guest)).not.toHaveAttribute("data-quality", "lost");

    // The guest walks: done in the host's world, and in their copy alike
    const to = await guest.evaluate(() => {
        const { game } = window.pellagos;
        const me = game.battle.actor(game.me);
        const to = [me.square[0] + 4, me.square[1]];

        game.remote.command({ type: "move", to });

        return to;
    });

    await walked(host, guest, to);

    // (Their copy's kept as the host's: never sent again, unless it was too far behind once it had loaded)
    expect(await sentAgain(guest)).toBe(0);

    // The host's page hidden (their phone gone to another app): the guest's told the host's game
    // is in the background (their world, on that phone, can't move on); shown again, on it goes,
    // the host's menu open, as hiding the page opened it, but nothing stopped by it
    const hide = (hidden) => {
        Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
        document.dispatchEvent(new Event("visibilitychange"));
    };

    await host.evaluate(hide, true);
    await expect(guest.locator("#netstatus")).toHaveText("The host's game is in the background: the world waits for them.", { timeout: 30000 });
    await host.evaluate(hide, false);
    await expect(guest.locator("#netstatus")).toBeHidden({ timeout: 30000 });
    await expect(host.locator("#menunote")).toHaveText("Others are playing: the world goes on.");

    // No one stops the world for everyone (the scaling plan's 2-7): the host's menu has no such
    // button, and the world goes on under it, in both games, till they resume
    await expect(host.locator("#pauseallbutton")).toHaveCount(0);
    await expect(host.locator("#menu").getByRole("button", { name: /Pause for everyone/ })).toHaveCount(0);

    const under = await guest.evaluate(() => window.pellagos.game.battle.time);

    await expect.poll(() => guest.evaluate(() => window.pellagos.game.battle.time), { timeout: 30000 }).toBeGreaterThan(under + 1000);
    await expect(guest.locator("#netstatus")).toBeHidden();
    await host.locator("#resumebutton").click();

    // Nothing from the host for a while (its world stopped, without a word): the guest's told
    // they're waiting for it
    await host.evaluate(() => window.pellagos.game.stop());
    await expect(guest.locator("#netstatus")).toHaveText("Waiting for the host…", { timeout: 30000 });
    await host.evaluate(() => window.pellagos.game.start());
    await expect(guest.locator("#netstatus")).toBeHidden({ timeout: 30000 });

    // The guest's link drops (given up on, as when it goes quiet): back on a new link before long,
    // sent the world again, and walking on in both worlds alike
    await guest.evaluate(() => window.pellagos.together.link.socket.close(4000));
    await expect.poll(() => sentAgain(guest), { timeout: 30000 }).toBe(1);
    await expect(guest.locator("#netstatus")).toBeHidden({ timeout: 30000 });

    // The guest's game stops a while (its page hidden, or a slow phone in a long fight): fallen too
    // far behind the host to catch up a step at a time, it's sent the world as it now is instead,
    // and carries on from it
    const tooFar = await guest.evaluate(async () => (await import("/js/core/netplay.js")).PACE.tooFar);
    const resent = () => guest.evaluate(() => [window.pellagos.game.remote.skips, window.pellagos.game.remote.resyncs]);
    const [skips, resyncs] = await resent();

    await guest.evaluate(() => window.pellagos.game.stop());
    await expect.poll(() => guest.evaluate(() => window.pellagos.game.remote.behind), { timeout: 30000 }).toBeGreaterThan(tooFar);
    await guest.evaluate(() => window.pellagos.game.start());
    await expect.poll(resent, { timeout: 30000 }).toEqual([skips + 1, resyncs + 1]);
    await expect(guest.locator("#netstatus")).toBeHidden({ timeout: 30000 });
    expect(await guest.evaluate(() => window.pellagos.game.remote.behind)).toBeLessThan(tooFar);

    const onward = await guest.evaluate(() => {
        const { game } = window.pellagos;
        const me = game.battle.actor(game.me);
        const to = [me.square[0], me.square[1] + 3];

        game.remote.command({ type: "move", to });

        return to;
    });

    await walked(host, guest, onward);
    expect(await host.evaluate(() => [...window.pellagos.game.host.players.keys()].sort())).toEqual(["guest-1", "player"]);

    // The guest goes back to the title: gone from the host's world
    await guest.locator("#menubutton").click();
    await guest.locator("#quitbutton").click();
    await expect(guest.locator("#title")).toBeVisible();
    await expect(host.locator("#banner")).toContainText("Syl has left the world.", { timeout: 30000 });
    expect(await host.evaluate(() => [...window.pellagos.game.host.players.keys()])).toEqual(["player"]);

    // They join again; the host closes the world to others: they're told, at the title
    await guest.locator("#multiplayerbutton").click();
    await guest.locator("#mpjoindevice").click();
    await join.locator("#joincode").fill(code);
    await join.getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await expect.poll(() => host.evaluate(() => window.pellagos.game.host.players.size), { timeout: 30000 }).toBe(2);

    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();
    await expect(invite.locator("#inviteplayers li")).toHaveText([/Syl/]);
    await invite.getByRole("button", { name: "Close the world to others" }).click();
    await expect(guest.locator("#titlenote")).toHaveText("The world's host has closed it to others.", { timeout: 30000 });
    expect(await host.evaluate(() => [...window.pellagos.game.host.players.keys()])).toEqual(["player"]);

    // (No world with that code any more)
    await guest.locator("#multiplayerbutton").click();
    await guest.locator("#mpjoindevice").click();
    await join.locator("#joincode").fill(code);
    await join.getByRole("button", { name: "Join", exact: true }).click();
    await expect(join.locator("#joinstatus")).toHaveText("There's no world open with that code.");

    await hostContext.close();
    await guestContext.close();
});

test("a visitor to a world on the host's device is remembered there by their own id: gone, what the world knows of them is kept with it, and back, they're where they left", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    // (The host plays a character kept on their device, in a world of their own there)
    await host.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), { ...ELF, seed: 2, hero: { ...ELF.hero, name: "Wren", race: "human" } });
    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), ELF);
    await host.goto("/");
    await host.locator("#continuebutton").click();
    await playing(host, null, LONGER);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await invite.getByRole("button", { name: "Back to the game" }).click();

    // Syl comes in, and walks a little way
    await guest.goto(`/?join=${code}`);
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);

    const guestId = () => host.evaluate(() => [...window.pellagos.game.host.players.keys()].find((id) => id !== "player"));

    await expect.poll(guestId, { timeout: 30000 }).toBeTruthy();

    const onward = await guest.evaluate(() => {
        const { game } = window.pellagos;
        const me = game.battle.actor(game.me);
        const to = [me.square[0], me.square[1] + 3];

        game.remote.command({ type: "move", to });

        return to;
    });

    await expect.poll(async () => host.evaluate((id) => window.pellagos.game.battle.actor(id).square, await guestId()), { timeout: 60000 }).toEqual(onward);

    // (They put a marker on the host's world map, the world's to remember with them; and set their
    // Action Bar, their device's to keep: core/host.js OWN)
    const quick = ["stun", "burn", null, null, null, null];

    await guest.evaluate((quick) => {
        window.pellagos.game.setQuick(quick);
        window.pellagos.game.addMarker([40, -12], { icon: "camp", words: "home" });
    }, quick);

    // Gone: what the host's world knows of them kept with it, by their own id
    await guest.locator("#menubutton").click();
    await guest.locator("#quitbutton").click();
    await expect(host.locator("#banner")).toContainText("Syl has left the world.", { timeout: 30000 });

    const guid = await guest.evaluate(() => JSON.parse(localStorage.getItem(`pellagos.${JSON.parse(localStorage.getItem("pellagos.characters")).last}.save`)).hero.guid);
    const remembered = await host.evaluate((guid) => {
        const id = JSON.parse(localStorage.getItem("pellagos.characters")).last;
        const world = JSON.parse(localStorage.getItem(`pellagos.${JSON.parse(localStorage.getItem(`pellagos.${id}.save`)).world}.about`));
        const place = world.places[guid];

        return place && { visitor: place.visitor, place: JSON.parse(localStorage.getItem(`pellagos.${place.id}.place`))?.place ?? null, progress: localStorage.getItem(`pellagos.${place.id}.progress`) };
    }, guid);

    expect(remembered).toMatchObject({ visitor: "Syl", progress: null });
    expect(remembered.place).toBeTruthy();

    // Back: where they left
    await guest.locator("#multiplayerbutton").click();
    await guest.locator("#mpjoindevice").click();
    await guest.locator("#join").locator("#joincode").fill(code);
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await expect.poll(async () => host.evaluate((id) => id && window.pellagos.game.battle.actor(id)?.square, await guestId()), { timeout: 60000 }).toEqual(onward);

    // (Their marker and Action Bar as they left them)
    expect(await guest.evaluate(() => window.pellagos.game.markerView().map(({ x, z, icon, words }) => ({ x, z, icon, words })))).toEqual([{ x: 40, z: -12, icon: "camp", words: "home" }]);
    expect(await guest.evaluate(() => window.pellagos.game.wheels.quick)).toEqual(quick);

    await hostContext.close();
    await guestContext.close();
});

test("the same character coming into a world on another device takes theirs over where they stand: the first device told it's let go and back at the title, the second told it carries on", async ({ ownBrowser: browser }) => {
    const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
    const [host, first, second] = await Promise.all(contexts.map((context) => context.newPage()));
    // (The same character on both devices: the same id of its own)
    const syl = { ...ELF, hero: { ...ELF.hero, guid: "6b8f2c1d-4e3a-4b5c-8d7e-9f0a1b2c3d4e" } };

    await cheaply(host, first, second);

    for (const page of [host, first, second]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await first.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), syl);
    await second.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), syl);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await invite.getByRole("button", { name: "Back to the game" }).click();

    // Syl comes in on the first, and walks a little way
    await first.goto(`/?join=${code}`);
    await first.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(first, null, LONGER);

    const guests = () => host.evaluate(() => [...window.pellagos.game.host.players.keys()].filter((id) => id !== "player"));

    await expect.poll(guests, { timeout: 30000 }).toHaveLength(1);

    const [id] = await guests();
    const onward = await first.evaluate(() => {
        const { game } = window.pellagos;
        const me = game.battle.actor(game.me);
        const to = [me.square[0], me.square[1] + 3];

        game.remote.command({ type: "move", to });

        return to;
    });

    await expect.poll(() => host.evaluate((id) => window.pellagos.game.battle.actor(id).square, id), { timeout: 60000 }).toEqual(onward);

    // On the second: Syl taken over, where they stand; the first told, back at the title
    await second.goto(`/?join=${code}`);
    await second.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(second, null, LONGER);
    await expect(second.locator("#banner")).toContainText("Your other session in this world was closed: you carry on here.", { timeout: 30000 });
    await expect(first.locator("#titlenote")).toHaveText("You went into this world on another device, so this one has let go.", { timeout: 30000 });
    expect(await first.evaluate(() => window.pellagos.playing)).toBe(false);
    expect(await guests()).toEqual([id]);
    expect(await second.evaluate(() => window.pellagos.game.me)).toBe(id);
    expect(await host.evaluate((id) => window.pellagos.game.battle.actor(id).square, id)).toEqual(onward);
    expect(await second.evaluate(() => window.pellagos.game.battle.actor(window.pellagos.game.me).square)).toEqual(onward);

    await Promise.all(contexts.map((context) => context.close()));
});

// A human who joins by the host's own town, its own id the same on two devices
const ADA = {
    version: 1,
    seed: 779,
    created: "2026-09-04T12:00:00.000Z",
    hero: {
        name: "Ada",
        guid: "2e7d4c3b-5a6f-4b8c-9d0e-1f2a3b4c5d6e",
        weapon: "sword",
        race: "human",
        parts: [],
        shape: { macro: { gender: 0.2, muscle: 0.5, weight: 0.4, height: 0.5, bust: 0.5, african: 0.1, asian: 0.1, caucasian: 0.8 }, details: {} },
        look: { skin: { tone: "#e0b896" }, eyes: { iris: "#6a4a2a" }, hair: { style: "bob", beard: "none", colour: "#3a2418" } },
    },
};

test("a guest taken over upstairs in Wenches and Ale from another device starts there: the room drawn at once, the tavern's own folk dressed with it, and no one else's, the townsfolk out in the streets not till they come out", async ({ ownBrowser: browser }) => {
    const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
    const [host, first, second] = await Promise.all(contexts.map((context) => context.newPage()));

    await cheaply(host, first, second);

    for (const page of [host, first, second]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await first.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), ADA);
    await second.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), ADA);
    await host.goto("/?play&seed=1");
    await playing(host, null, LONGER);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await invite.getByRole("button", { name: "Back to the game" }).click();

    // Ada in on the first: into the tavern and up its stairs
    await first.goto(`/?join=${code}`);
    await first.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(first, null, LONGER);

    const map = (page) => page.evaluate(() => window.pellagos.game.battle.actor(window.pellagos.game.me).map);

    await first.evaluate(() => window.pellagos.game.remote.command({ type: "enter", link: "tavern-door" }));
    await expect.poll(() => map(first), { timeout: 120000 }).toBe("taproom");
    await first.evaluate(() => window.pellagos.game.remote.command({ type: "enter", link: "tavern-stairs" }));
    await expect.poll(() => map(first), { timeout: 120000 }).toBe("upstairs");

    // (Others' folk in the world: another building's, and those out in the streets. The host's
    // told to go into each building got ready round them, and to stop: a building's folk are
    // made as a player's told to go in, and kept while one's within 40 metres of its door,
    // core/host.js Host.peopling, plan 1-23)
    expect(await host.evaluate(() => {
        const { game } = window.pellagos;
        let folk = 0;

        for (const key of [...game.host.open.keys()]) {
            if (game.host.command(game.me, { type: "enter", link: game.world.interiors.buildings.get(key).door.id }).ok) {
                folk += game.host.open.get(key).length;
            }
        }

        game.host.command(game.me, { type: "stop" });

        return folk;
    })).toBeGreaterThan(0);
    expect(await host.evaluate(() => window.pellagos.game.battle.actors.filter(({ kind, map }) => kind === "folk" && map !== "taproom" && map !== "upstairs").length)).toBeGreaterThan(10);

    // On the second: taken over, upstairs, the room shown; the five there of the tavern's twelve
    // dressed (those on the floor below aren't sent till they're gone down to), and a while
    // later still no one else's folk
    await second.goto(`/?join=${code}`);
    await second.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(second, null, LONGER);
    await expect(second.locator("#banner")).toContainText("Your other session in this world was closed: you carry on here.", { timeout: 30000 });

    const seen = () =>
        second.evaluate(() => {
            const { game } = window.pellagos;
            const folk = game.battle.actors.filter(({ kind, id }) => kind === "folk" && game.avatars.has(id));

            return { map: game.battle.actor(game.me).map, shown: game.mapId, room: game.interiors.get("upstairs")?.object.visible ?? false, town: game.town.object.visible, folk: folk.map(({ map }) => map).sort() };
        });
    const tavern = Array(5).fill("upstairs");

    await expect.poll(seen, { timeout: 60000 }).toEqual({ map: "upstairs", shown: "upstairs", room: true, town: false, folk: tavern });
    await second.waitForTimeout(10000);
    expect((await seen()).folk).toEqual(tavern);

    await Promise.all(contexts.map((context) => context.close()));
});

// A human who joins by the host's own town, carrying two wolf pelts
const BRYN = {
    version: 1,
    seed: 778,
    created: "2026-09-03T12:00:00.000Z",
    hero: {
        name: "Bryn",
        weapon: "sword",
        race: "human",
        parts: [],
        shape: { macro: { gender: 0.8, muscle: 0.6, weight: 0.4, height: 0.6, bust: 0.2, african: 0.1, asian: 0.1, caucasian: 0.8 }, details: {} },
        look: { skin: { tone: "#d9b08c" }, eyes: { iris: "#5a7a3a" }, hair: { style: "short", beard: "none", colour: "#4a3020" } },
    },
};

test("a guest whose game's reloaded goes straight back into the host's world by its code, each stage of the way shown, where they stood; a world no longer open there says so, to try again, or cancel", async ({ ownBrowser: browser }) => {
    const [hostContext, guestContext] = await Promise.all([browser.newContext(), browser.newContext()]);
    const [host, guest] = await Promise.all([hostContext.newPage(), guestContext.newPage()]);
    const syl = { ...ELF, hero: { ...ELF.hero, guid: "1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c5d" } };

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => {
        if (!localStorage.getItem("pellagos.characters")) {
            localStorage.setItem("pellagos.save", JSON.stringify(save));
        }
    }, syl);
    // (Each stage of the way back in, as it's marked: "reach:now", "reach:done", ...)
    await guest.addInitScript(() => {
        window.stagesSeen = [];
        document.addEventListener("DOMContentLoaded", () => {
            new MutationObserver((changes) => {
                for (const { target, attributeName } of changes) {
                    if (attributeName === "data-state" && target.dataset.state !== "waiting") {
                        window.stagesSeen.push(`${target.dataset.stage}:${target.dataset.state}`);
                    }
                }
            }).observe(document.querySelector("#rejoinstages"), { subtree: true, attributes: true });
        });
    });
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();
    const hostName = await host.evaluate(() => window.pellagos.game.self.hero.name);

    await invite.getByRole("button", { name: "Back to the game" }).click();

    // Syl joins by the code: where she is kept, written as she plays
    await guest.goto(`/?join=${code}`);
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);

    const guests = () => host.evaluate(() => [...window.pellagos.game.host.players.keys()].filter((id) => id !== "player"));
    const where = () => guest.evaluate(() => (({ x, y }) => ({ x, y }))(window.pellagos.game.battle.actor(window.pellagos.game.me)));
    const kept = () => guest.evaluate(() => JSON.parse(localStorage.getItem("pellagos.inworld")));

    await expect.poll(guests, { timeout: 30000 }).toHaveLength(1);
    expect(await kept()).toMatchObject({ kind: "friend", code, host: hostName, name: "Syl" });

    const stood = await where();
    const rejoin = guest.locator("#rejoin");

    // Reloaded (its join link gone from its address once it was read): straight back in by the
    // code all the same, the dialog naming whose world and who, each stage under way and then
    // done, in order; in again as Syl, where she stood
    expect(new URL(guest.url()).search).toBe("");
    await guest.reload();
    await expect(rejoin).toBeVisible({ timeout: 60000 });
    await expect(rejoin.locator("#rejointitle")).toHaveText(`Back into ${hostName}'s world`);
    await expect(rejoin.locator("#rejoinabout")).toHaveText(`By its code, ${code}, as Syl.`);
    await expect(guest.locator("#join")).toBeHidden();
    await playing(guest, null, LONGER);
    await expect(rejoin).toBeHidden();
    expect(await guest.evaluate(() => window.stagesSeen)).toEqual(["reach:now", "reach:done", "find:now", "find:done", "ask:now"]);
    expect(await guest.evaluate(() => document.querySelector("#playerplate .name").textContent)).toBe("Syl");
    await expect.poll(guests, { timeout: 30000 }).toHaveLength(1);

    const now = await where();

    expect(Math.hypot(now.x - stood.x, now.y - stood.y)).toBeLessThan(1.5);

    // Gone back into a world no longer open under its code: that stage crossed out, said why, Try
    // again; cancelled, the title, nothing to go back into. (Where she is, written again every
    // REJOIN.every as she plays (main.js inWorld), not let put the code back as it was before the
    // page is left: on CI it once did, and she went straight back in)
    await guest.evaluate(() => {
        const setItem = Storage.prototype.setItem;

        Storage.prototype.setItem = function (key, value) {
            if (key !== "pellagos.inworld") {
                setItem.call(this, key, value);
            }
        };
        setItem.call(localStorage, "pellagos.inworld", JSON.stringify({ ...JSON.parse(localStorage.getItem("pellagos.inworld")), code: "ZZZZ" }));
    });
    await guest.goto("/");
    await expect(rejoin.locator('li[data-stage="find"]')).toHaveAttribute("data-state", "failed", { timeout: 60000 });
    await expect(rejoin.locator('li[data-stage="reach"]')).toHaveAttribute("data-state", "done");
    await expect(rejoin.locator("#rejoinproblem")).toHaveText("There's no world open with that code.");
    await expect(rejoin.getByRole("button", { name: "Try again" })).toBeVisible();
    await rejoin.getByRole("button", { name: "Cancel" }).click();
    await expect(rejoin).toBeHidden();
    await expect(guest.locator("#title")).toBeVisible();
    expect(await kept()).toBeNull();
});

test("two players side by side trade face to face: one asks, the other says yes, each offers, both agree, and it changes hands in both worlds", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => {
        localStorage.setItem("pellagos.save", JSON.stringify(save));
        localStorage.setItem("pellagos.progress", JSON.stringify({ created: save.created, seed: save.seed, skills: {}, gold: 20, pack: [{ id: "wolfPelt", quality: "common", count: 2 }] }));
    }, BRYN);

    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    // (Neither world drawn: the trade's asked for and made in the pack)
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();
    const ada = await host.evaluate(() => window.pellagos.game.host.players.get("player").hero.name);

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // Bryn taps the host's player beside them: asked to trade, the host says yes
    await guest.evaluate(() => {
        const { game } = window.pellagos;
        const at = game.view.toScreen(game.avatars.get("player").point(0.5));

        game.tap(at.x, at.y);
    });
    await expect(host.locator("#banner")).toContainText("Bryn would trade with you.", { timeout: 30000 });
    await host.locator("#banner .banner-action").click();
    await expect(host.locator(".pack-title")).toHaveText("Trading with Bryn", { timeout: 30000 });
    await expect(guest.locator(".pack-title")).toHaveText(`Trading with ${ada}`, { timeout: 30000 });

    // Bryn offers both pelts; the host, ten gold
    await guest.locator('.pack-cell[data-item="wolfPelt"]').click();
    await guest.locator(".pack-about").getByRole("button", { name: /^Offer/ }).click();
    await guest.locator(".pack-ask").getByRole("button", { name: "Offer", exact: true }).click();
    await expect(host.locator(".pack-section", { hasText: "Bryn offers" })).toContainText("Wolf pelt ×2", { timeout: 30000 });
    await host.locator(".pack-section", { hasText: "Bryn offers" }).locator(".pack-peek").click();
    await expect(host.locator(".pack-section", { hasText: "Bryn offers" }).locator(".pack-peeked")).toContainText("The adventurers' guild pays");
    await expect(guest.locator('.pack-cell[data-item="wolfPelt"]')).toHaveClass(/offered/, { timeout: 30000 });

    await host.locator(".pack-barter").getByRole("button", { name: "Offer gold" }).click();
    await host.locator(".pack-ask").getByRole("button", { name: "Offer", exact: true }).click();
    await expect(guest.locator(".pack-section", { hasText: `${ada} offers` })).toContainText("10 gold", { timeout: 30000 });

    // Both agree: it's done, in both worlds alike
    await guest.locator(".pack-barter").getByRole("button", { name: /^Agree to trade/ }).click();
    await expect(host.locator(".pack-agreed")).toHaveText("Bryn agrees to this.", { timeout: 30000 });
    await host.locator(".pack-barter").getByRole("button", { name: /^Agree to trade/ }).click();
    await expect(host.locator("#banner")).toContainText("You trade with Bryn: you get 2 wolf pelts.", { timeout: 30000 });
    await expect(guest.locator("#banner")).toContainText(`You trade with ${ada}: you get 10 gold.`, { timeout: 30000 });
    await expect(host.locator(".pack-title")).toHaveText("Pack");

    for (const page of [host, guest]) {
        // (In the host's world, both; in the guest's, their own: what another has isn't sent them,
        // and their own's told within a second of its changing, where the trade's told at once)
        const held = () => page.evaluate(() => {
            const { game } = window.pellagos;

            return Object.fromEntries((game.viewed ? [game.me] : ["player", "guest-1"]).map((id) => [id, [game.host.players.get(id).progress.gold, game.host.players.get(id).progress.held("wolfPelt")]]));
        });

        await expect.poll(held, { timeout: 30000 }).toEqual(page === host ? { player: [10, 2], "guest-1": [30, 0] } : { "guest-1": [30, 0] });
    }

    expect(await sentAgain(guest)).toBe(0);

    await hostContext.close();
    await guestContext.close();
});

// Another player's garments are drawn all at once, one mesh with one picture of the whole outfit,
// as everyone's are but the player's own hero's (app/game.js #outfitting, characters/character.js
// merging): come into the world as it's played, they're dressed one by one in the frame they
// come and put together from the next; what they change is shown at once, one by one, and put
// together again once it's been as it is five seconds, a second change meanwhile starting that
// over; and any one of them can be put back to one by one for good (drawApart)
test("another player's outfit is one mesh with one picture; what they put on shows at once, piece by piece, and is put together again five seconds on, a second change starting over; one put back to piece by piece stays so", async ({ ownBrowser: browser }) => {
    test.setTimeout(480000);

    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    // (Bryn, with a mail hauberk and a helm of the humans' in her pack)
    await guest.addInitScript((save) => {
        const pack = [{ id: "hauberk", people: "human", quality: "common" }, { id: "helm", people: "human", quality: "common" }];

        localStorage.setItem("pellagos.save", JSON.stringify(save));
        localStorage.setItem("pellagos.progress", JSON.stringify({ created: save.created, seed: save.seed, skills: {}, gold: 20, pack }));
    }, BRYN);

    await host.goto("/?play&seed=2");
    await playing(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await invite.getByRole("button", { name: "Back to the game" }).click();

    // (What the host's game does with her outfit, as it does it: each time a body's dressed one
    // by one to be put together, `dressed`, and each time one's done with, `put`; from before
    // Bryn comes)
    await host.evaluate(() => {
        const { game } = window.pellagos;
        const set = game.outfits.set.bind(game.outfits);
        const done = game.outfits.delete.bind(game.outfits);
        const said = (id, character) => ({ id, clock: game.clock, apart: character.garments.filter((mesh) => mesh.userData.joins).length, merged: character.garments.some((mesh) => mesh.userData.merged), worn: [...character.equipment.values()] });

        window.dressed = [];
        window.put = [];
        game.outfits.set = (id, outfit) => {
            window.dressed.push({ ...said(id, outfit.character), since: outfit.since });

            return set(id, outfit);
        };
        game.outfits.delete = (id) => {
            if (game.outfits.has(id)) {
                window.put.push(said(id, game.outfits.get(id).character));
            }

            return done(id);
        };
    });
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });
    await undrawn(host);
    await undrawn(guest);

    // How Bryn's drawn in the host's game: her garments' meshes, and what's counted drawn with
    // and worn
    const bryn = () =>
        host.evaluate(() => {
            const { game } = window.pellagos;
            const id = [...game.host.players.keys()].find((each) => each !== "player");
            const character = game.avatars.get(id)?.character;
            const outfit = character?.garments.find((mesh) => mesh.userData.merged) ?? null;

            return {
                id,
                clock: game.clock,
                waiting: game.outfits.has(id),
                worn: character ? [...character.equipment.values()] : [],
                apart: character?.garments.filter((mesh) => mesh.userData.joins).map(({ name }) => name) ?? [],
                merged: outfit?.userData.merged ?? null,
                wearers: character?.composite ? game.kit.composites.get(character.composite).users : 0,
                // (The garments' own materials she's still counted drawing with)
                drawing: character?.drawn ?? [],
                mine: game.avatars.get("player").character.garments.some((mesh) => mesh.userData.merged),
            };
        });
    const said = () => host.evaluate(() => ({ dressed: window.dressed, put: window.put }));

    // Come into the world as it's played: dressed one by one in that frame, to be put together
    // from the next; and put together, one mesh of her garments, none of them drawn by itself
    // any more. The host's own hero is one by one, as ever
    await expect.poll(async () => (await said()).put.length, { timeout: 120000 }).toBe(1);

    const first = await bryn();
    const came = (await said()).dressed[0];

    expect(came).toMatchObject({ id: first.id, merged: false, since: -Infinity });
    expect(came.apart).toBeGreaterThanOrEqual(2);
    expect((await said()).put[0]).toMatchObject({ id: first.id, merged: true, apart: 0 });
    expect(first).toMatchObject({ waiting: false, apart: [], wearers: 1, drawing: [], mine: false });
    expect(first.merged).toHaveLength(came.apart);

    // Bryn puts on her hauberk: mail and a surcoat. Seen at once in the host's game, each
    // garment a mesh of its own again; and then her helm, the five seconds starting over
    await guest.evaluate(() => window.pellagos.game.pack.onCommand({ type: "equip", index: 0 }));
    await expect.poll(async () => (await said()).dressed.length, { timeout: 60000 }).toBe(2);
    await guest.evaluate(() => window.pellagos.game.pack.onCommand({ type: "equip", index: window.pellagos.game.progress.pack.findIndex((stack) => stack?.id === "helm") }));
    await expect.poll(async () => (await said()).dressed.length, { timeout: 60000 }).toBe(3);

    const [, changed, again] = (await said()).dressed;

    expect(changed.worn).toEqual(expect.arrayContaining(["mail.human", "surcoat.human"]));
    expect(changed).toMatchObject({ merged: false, since: changed.clock });
    expect(changed.apart).toBe(came.apart + 2);
    expect(again.worn).toEqual(expect.arrayContaining(["mail.human", "surcoat.human", "helm.human"]));
    expect(again).toMatchObject({ merged: false, since: again.clock, apart: changed.apart });

    // Put together again, one mesh, and not before it had been as it is five seconds of the
    // game's time: whenever it was put together, the last change before was five seconds gone
    await expect.poll(async () => (await bryn()).merged, { timeout: 180000 }).toEqual(expect.arrayContaining(["mail.human", "surcoat.human"]));

    const together = await bryn();
    const all = await said();

    expect(all.put.length).toBeGreaterThanOrEqual(2);
    expect(all.put.at(-1)).toMatchObject({ merged: true, apart: 0 });
    expect(all.put.at(-1).clock).toBeGreaterThanOrEqual(again.clock + 5);

    for (const done of all.put.slice(1)) {
        expect(done.clock - all.dressed.filter((each) => each.clock <= done.clock).at(-1).clock, JSON.stringify(all)).toBeGreaterThanOrEqual(5);
    }

    expect(together).toMatchObject({ waiting: false, apart: [], wearers: 1, drawing: [], mine: false });
    expect(together.merged).toHaveLength(again.apart);
    // (Her outfit worn by her alone, and the one she wore before worn by no one)
    expect(await host.evaluate(([now, before]) => [now, before].map((key) => window.pellagos.game.kit.composites.get(key)?.users ?? 0), [together.merged.join(" "), first.merged.join(" ")])).toEqual([1, 0]);

    // The way back for one: put to piece by piece, she's so at once and stays so; and back again
    await host.evaluate((id) => window.pellagos.game.drawApart(id), together.id);

    const apart = await bryn();

    expect(apart).toMatchObject({ waiting: false, merged: null, wearers: 0 });
    expect(apart.apart).toHaveLength(together.merged.length);
    expect(apart.drawing).toHaveLength(together.merged.length);
    await expect.poll(async () => (await bryn()).clock, { timeout: 60000 }).toBeGreaterThan(apart.clock + 6);
    expect(await bryn()).toMatchObject({ waiting: false, merged: null });
    await host.evaluate((id) => window.pellagos.game.drawApart(id, false), together.id);
    await expect.poll(async () => (await bryn()).merged?.length ?? 0, { timeout: 120000 }).toBe(together.merged.length);
    expect(await sentAgain(guest)).toBe(0);

    await hostContext.close();
    await guestContext.close();
});

// Two players make a party (core/host.js PARTY, the "party" command): asked from the party menu,
// said no to, asked again and said yes to; each has the other's icon at the top of their party,
// the leader crowned; allied in both worlds; they talk in its chat (core/netplay.js: sent to
// those in it alone), the Party button counting what's unseen; one leaves, and with one left,
// it's no more
test("two players make a party: one asks from the party menu, the other says no, then yes; each has the other's icon at the top of their party, the leader crowned, allied in both worlds; they talk in its chat, unread lines on the Party button; one leaves, and the party's no more", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    // (Neither world drawn: the party's made, talked in and left in its menu and chat)
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();
    const ada = await host.evaluate(() => window.pellagos.game.host.players.get("player").hero.name);

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // The host asks Bryn from the party menu; Bryn says no, and the host's told
    const menu = host.getByRole("dialog", { name: "Party" });
    const asking = menu.locator('.party-others .party-player[data-id="guest-1"] .party-invite');
    const asked = guest.getByRole("dialog", { name: `${ada} asks you to join their party.` });

    await host.locator("#partybutton").click();
    await expect(menu).toBeVisible();
    await expect(asking).toHaveText("Invite");
    await asking.click();
    await expect(asking).toHaveText("Asked", { timeout: 30000 });
    await expect(asking).toBeDisabled();
    await expect(asked).toBeVisible({ timeout: 30000 });
    await asked.getByRole("button", { name: "Decline" }).click();
    await expect(host.locator("#banner")).toContainText("Bryn says no to your party.", { timeout: 30000 });
    await expect(asking).toHaveText("Invite", { timeout: 30000 });

    // Asked again at once: not yet, a minute from the first asking (the plan's 2-34); the
    // minute up, asked, and Bryn says yes: a party of two, the host leading it
    const since = await host.evaluate(() => window.pellagos.game.host.askedLately.get("party|player|guest-1"));

    expect(typeof since).toBe("number");
    await asking.click();
    await expect(host.locator("#banner")).toContainText("You asked them a moment ago", { timeout: 30000 });
    await expect(asked).toBeHidden();
    await expect.poll(() => host.evaluate((from) => window.pellagos.game.host.battle.time - from, since), { timeout: 150000, intervals: [2000] }).toBeGreaterThanOrEqual(60000);
    await asking.click();
    await expect(asked).toBeVisible({ timeout: 30000 });
    await asked.getByRole("button", { name: "Accept" }).click();
    await expect(host.locator("#banner")).toContainText("Bryn joins the party.", { timeout: 30000 });
    await expect(guest.locator("#banner")).toContainText(`You join ${ada}'s party.`, { timeout: 30000 });
    await expect(menu.locator('.party-players .party-player[data-id="player"] .party-name')).toHaveText(`♛ ${ada} (you)`, { timeout: 30000 });
    await expect(menu.locator('.party-players .party-player[data-id="guest-1"]').getByRole("button", { name: "Make leader" })).toBeVisible();
    await menu.getByRole("button", { name: "Close" }).click();

    // Each has the other's icon at the top of their party, framed in their colour; the leader crowned
    await expect(host.locator("#party .member").first()).toHaveAttribute("data-id", "guest-1", { timeout: 30000 });
    await expect(host.locator('#party .member[data-id="guest-1"]')).toHaveClass(/\bplayer\b/);
    await expect(host.locator('#party .member[data-id="guest-1"]')).not.toHaveClass(/\bleader\b/);
    await expect(guest.locator("#party .member").first()).toHaveAttribute("data-id", "player", { timeout: 30000 });
    await expect(guest.locator('#party .member[data-id="player"]')).toHaveClass(/\bleader\b/);
    await expect(guest.locator('#party .member[data-id="player"]')).toHaveAttribute("aria-label", `${ada}, leading your party`);

    // Both worlds alike: the same party, and the two allied, whatever their peoples
    for (const page of [host, guest]) {
        const party = await page.evaluate(() => {
            const { game } = window.pellagos;
            const [ada, bryn] = [game.battle.actor("player"), game.battle.actor("guest-1")];
            const { leader, members } = game.host.partyFor("guest-1");

            return { leader, members, allied: game.battle.allied(ada, bryn), hostile: game.battle.hostile(ada, bryn) };
        });

        expect(party).toEqual({ leader: "player", members: ["player", "guest-1"], allied: true, hostile: false });
    }

    // Bryn says something in the party's chat: the host's Party button counts it, and the menu
    // opens on the chat, the line in it, and counts it seen
    const theirs = guest.getByRole("dialog", { name: "Party" });
    const badge = host.locator("#partyunread");

    await guest.locator("#partybutton").click();
    await expect(theirs).toBeVisible();
    await theirs.getByRole("tab", { name: "Chat" }).click();
    await theirs.getByRole("textbox", { name: "Something to say to your party" }).fill("Over here!");
    await theirs.getByRole("textbox", { name: "Something to say to your party" }).press("Enter");
    await expect(theirs.locator(".chat-line.mine").last()).toHaveText("You: Over here!", { timeout: 30000 });
    await expect(badge).toHaveText("1", { timeout: 30000 });
    await expect(host.locator("#partybutton")).toHaveAttribute("aria-label", "Party, 1 unread message");
    await host.locator("#partybutton").click();
    await expect(menu.getByRole("tab", { name: "Chat" })).toHaveAttribute("aria-selected", "true");
    await expect(menu.locator(".chat-line:not(.system)").last()).toHaveText("Bryn: Over here!");
    await expect(menu.locator(".chat-line.system").first()).toHaveText("Bryn joins the party.");
    await expect(badge).toBeHidden();

    // The host answers with a quick phrase: Bryn, on the chat already, sees it there (not counted)
    await menu.getByRole("button", { name: "On my way!" }).click();
    await expect(theirs.locator(".chat-line:not(.system)").last()).toHaveText(`${ada}: On my way!`, { timeout: 30000 });
    await expect(menu.locator(".chat-line.mine").last()).toHaveText("You: On my way!");
    await expect(guest.locator("#partyunread")).toBeHidden();
    await menu.getByRole("button", { name: "Close" }).click();

    // Bryn leaves (pressed twice, to be sure): the party's no more, in both worlds
    const leave = theirs.locator('.party-players .party-player[data-id="guest-1"] .party-sure');

    await theirs.getByRole("tab", { name: "Party" }).click();
    await expect(leave).toHaveText("Leave party");

    // (Both presses at once: two worlds drawn in software can starve a page of frames for longer
    // than the second press is waited for, DISMISS_SURE_MS, between two of Playwright's clicks)
    expect(await leave.evaluate((button) => {
        button.click();

        const asked = button.textContent;

        button.click();

        return asked;
    })).toBe("Leave?");
    await expect(guest.locator("#banner")).toContainText("You leave the party.", { timeout: 30000 });
    await expect(host.locator("#banner")).toContainText("The party's no more", { timeout: 30000 });
    await expect(host.locator('#party .member[data-id="guest-1"]')).toHaveCount(0, { timeout: 30000 });
    await expect(guest.locator('#party .member[data-id="player"]')).toHaveCount(0, { timeout: 30000 });

    for (const page of [host, guest]) {
        expect(await page.evaluate(() => window.pellagos.game.host.partyFor("guest-1"))).toBe(null);
    }

    // (Its comings and goings in the chat too; and there's no one to talk to now)
    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Chat" }).click();
    await expect(menu.locator(".chat-line.system").last()).toHaveText("The party's no more: no one's left in it with you.");
    await expect(menu.getByRole("textbox", { name: "Something to say to your party" })).toBeDisabled();

    expect(await sentAgain(guest)).toBe(0);

    await hostContext.close();
    await guestContext.close();
});

test("a party's ready check: its leader alone asks (Y, the party menu, or /ready), the other asked Ready or Not ready; each marked on their icon, and over, said; its leader's countdown, asked first with someone not ready, on both screens", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    // (Neither world drawn: the ready check's asked and answered in the party's menu, its icons and its chat)
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();
    const ada = await host.evaluate(() => window.pellagos.game.host.players.get("player").hero.name);

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // A party of two, the host leading it: its leader's row has Ready check, Bryn's none
    const menu = host.getByRole("dialog", { name: "Party" });
    const theirs = guest.getByRole("dialog", { name: "Party" });

    await host.locator("#partybutton").click();
    await menu.locator('.party-others .party-player[data-id="guest-1"] .party-invite').click();
    await guest.getByRole("dialog", { name: `${ada} asks you to join their party.` }).getByRole("button", { name: "Accept" }).click({ timeout: 30000 });
    await expect(host.locator("#banner")).toContainText("Bryn joins the party.", { timeout: 30000 });
    await expect(menu.locator('.party-players .party-player[data-id="player"]').getByRole("button", { name: "Ready check" })).toBeVisible({ timeout: 30000 });
    await menu.getByRole("button", { name: "Close" }).click();
    await guest.locator("#partybutton").click();
    await expect(theirs.locator('.party-players .party-player[data-id="guest-1"]')).toBeVisible({ timeout: 30000 });
    await expect(theirs.getByRole("button", { name: "Ready check" })).toHaveCount(0);
    await theirs.getByRole("button", { name: "Close" }).click();

    // Bryn's Y refused: theirs isn't the lead
    await guest.locator("body").press("y");
    await expect(guest.locator("#banner")).toContainText("Only your party's leader can call a ready check.", { timeout: 30000 });

    // The leader's Y: Bryn asked, the leader shown the check's panel, Bryn waiting on its icon
    const asked = guest.getByRole("dialog", { name: `${ada} asks: are you ready?` });
    const panel = host.getByRole("dialog", { name: "Ready check" });

    await host.locator("body").press("y");
    await expect(asked).toBeVisible({ timeout: 30000 });
    await expect(panel).toBeVisible({ timeout: 30000 });
    await expect(panel.locator('.ready-row[data-id="player"]')).toHaveClass(/\bready\b/);
    await expect(panel.locator('.ready-row[data-id="guest-1"]')).toHaveClass(/\bwaiting\b/);
    await expect(host.locator('#party .member[data-id="guest-1"] .member-ready')).toHaveText("⧗", { timeout: 30000 });
    await expect(panel.locator(".ready-left")).toContainText("s for everyone to say.");
    await expect(panel.getByRole("button", { name: "5 s" })).toHaveAttribute("aria-pressed", "true");

    // Bryn not ready: over, said on both screens, marked so on the leader's
    await asked.getByRole("button", { name: "Not ready" }).click();
    await expect(asked).toBeHidden();
    await expect(host.locator("#banner")).toContainText("Not ready: Bryn.", { timeout: 30000 });
    await expect(guest.locator("#banner")).toContainText("Not ready: Bryn.", { timeout: 30000 });
    await expect(panel.locator('.ready-row[data-id="guest-1"]')).toHaveClass(/\bnot\b/);
    await expect(panel.locator(".ready-left")).toHaveText("The ready check's over.");
    await expect(host.locator('#party .member[data-id="guest-1"] .member-ready')).toHaveText("✗");
    await expect(guest.locator('#party .member[data-id="player"] .member-ready')).toHaveText("✓", { timeout: 30000 });

    // A 3-second countdown, asked first with Bryn not ready, then on both screens: 3 ... Go!
    await panel.getByRole("button", { name: "3 s" }).click();
    await expect(panel.getByRole("button", { name: "3 s" })).toHaveAttribute("aria-pressed", "true");
    await panel.getByRole("button", { name: "Start countdown" }).click();
    await expect(panel.locator(".choice-title")).toHaveText("Not everyone is ready. Start anyway?");
    await panel.getByRole("button", { name: "Back" }).click();
    await expect(panel.locator(".choice-title")).toHaveText("Ready check");
    await panel.getByRole("button", { name: "Start countdown" }).click();
    await panel.getByRole("button", { name: "Start anyway" }).click();
    await expect(panel).toBeHidden();

    for (const page of [host, guest]) {
        await expect(page.locator(".countdown")).toBeVisible({ timeout: 30000 });
        await expect(page.locator(".countdown")).toHaveText("Go!", { timeout: 30000 });
    }

    await expect(host.locator(".countdown")).toBeHidden({ timeout: 30000 });

    // Again, by "/ready" in the party's chat: Bryn ready this time, everyone's ready
    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Chat" }).click();
    await expect(menu.locator(".chat-line.system").last()).toHaveText(`${ada} counts down from 3.`, { timeout: 30000 });
    await menu.getByRole("textbox", { name: "Something to say to your party" }).fill("/ready");
    await menu.getByRole("textbox", { name: "Something to say to your party" }).press("Enter");
    await menu.getByRole("button", { name: "Close" }).click();
    await asked.getByRole("button", { name: "Ready", exact: true }).click({ timeout: 30000 });
    await expect(host.locator("#banner")).toContainText("Everyone's ready!", { timeout: 30000 });
    await expect(guest.locator("#banner")).toContainText("Everyone's ready!", { timeout: 30000 });
    await expect(host.locator('#party .member[data-id="guest-1"] .member-ready')).toHaveText("✓");
    await expect(panel.locator('.ready-row[data-id="guest-1"]')).toHaveClass(/\bready\b/);

    // A squad (the plan's 2-29): the party's leader forms one from the party menu's Squad section,
    // and both have it there, the leading party crowned; only its leader has Disband squad
    await panel.getByRole("button", { name: "Close" }).click();
    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Party", exact: true }).click();
    await menu.getByRole("button", { name: "Form a squad" }).click();
    await expect(menu.locator(".party-squad .party-squad-party")).toHaveText([new RegExp(`♛ ${ada}'s party \\(yours\\)`)], { timeout: 30000 });
    await expect(menu.getByRole("button", { name: "Disband squad" })).toBeVisible();
    await expect(menu.getByRole("combobox", { name: "How parties join the squad" })).toHaveValue("ask");
    await guest.locator("#partybutton").click();
    await theirs.getByRole("tab", { name: "Party", exact: true }).click();
    await expect(theirs.locator(".party-squad .party-squad-party")).toHaveText([new RegExp(`♛ ${ada}'s party \\(yours\\)`)], { timeout: 30000 });
    await expect(theirs.getByRole("button", { name: "Disband squad" })).toHaveCount(0);
    await expect(theirs.getByRole("button", { name: "Form a squad" })).toHaveCount(0);

    // Its chat: To, Squad. Bryn, of the squad's one party, has the line as the squad's
    const toSquad = menu.getByRole("textbox", { name: "Something to say to your squad" });

    await menu.getByRole("tab", { name: "Chat" }).click();
    await menu.getByRole("combobox", { name: "Who to say it to" }).selectOption({ label: "Squad" });
    await toSquad.fill("Hold the gate");
    await toSquad.press("Enter");
    await expect(menu.locator(".chat-line.squad.mine")).toHaveText(["You, to the squad: Hold the gate"], { timeout: 30000 });
    await theirs.getByRole("tab", { name: "Chat" }).click();
    await expect(theirs.locator(".chat-line.squad")).toHaveText([`${ada}, to the squad: Hold the gate`], { timeout: 30000 });
    await expect(theirs.getByRole("combobox", { name: "Who to say it to" }).locator("option", { hasText: "Squad" })).toHaveCount(1);

    // Disbanded (asked twice): no squad, and no Squad to say a line to
    await menu.getByRole("tab", { name: "Party", exact: true }).click();
    await menu.getByRole("button", { name: "Disband squad" }).click();
    await menu.getByRole("button", { name: "Disband?" }).click();
    await expect(menu.getByRole("button", { name: "Form a squad" })).toBeVisible({ timeout: 30000 });
    await expect(theirs.getByRole("combobox", { name: "Who to say it to" }).locator("option", { hasText: "Squad" })).toHaveCount(0, { timeout: 30000 });
    await menu.getByRole("button", { name: "Close" }).click();
    await theirs.getByRole("button", { name: "Close" }).click();

    // (Nothing of it said in the chat as a line of the leader's: "/ready" isn't said)
    expect(await guest.evaluate(() => window.pellagos.game.chatLines?.some?.(({ text }) => text === "/ready") ?? false)).toBe(false);
    expect(await sentAgain(guest)).toBe(0);

    await hostContext.close();
    await guestContext.close();
});

test("the party menu's Players tab lists everyone playing in the world, the player first: each with their standing and people, how they stand and where they are; one in no party asked to the player's from there, and, in it, put out by its leader (pressed twice); away said", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    // (Neither world drawn: the Players tab's a list in the party's menu)
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();
    const ada = await host.evaluate(() => window.pellagos.game.host.players.get("player").hero.name);

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // The host's Players tab: themselves first, then Bryn; each a Commoner of their people, in no
    // party, somewhere; Bryn to be asked
    const menu = host.getByRole("dialog", { name: "Party" });
    const rows = menu.locator(".party-everyone-list .party-player");
    const bryn = menu.locator('.party-everyone-list .party-player[data-id="guest-1"]');
    const mine = menu.locator('.party-everyone-list .party-player[data-id="player"]');

    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Players" }).click();
    await expect(menu.getByRole("tab", { name: "Players" })).toHaveAttribute("aria-selected", "true");
    await expect(menu.locator(".party-everyone .journal-heading")).toHaveText("In this world (2)");
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toHaveAttribute("data-id", "player");
    await expect(mine.locator(".party-name")).toHaveText(`${ada} (you)`);
    await expect(mine.locator(".party-kind")).toHaveText("Commoner of the Humans");
    await expect(mine.locator(".player-chip")).toHaveText(["In no party"]);
    await expect(mine.locator(".party-where")).toHaveText(/^(At |In |Out in the wilds)/);
    await expect(mine.locator("button")).toHaveCount(0);
    await expect(bryn.locator(".party-name")).toHaveText("Bryn");
    await expect(bryn.locator(".party-kind")).toHaveText("Commoner of the Humans");
    await expect(bryn.locator(".player-chip")).toHaveText(["In no party"]);
    await expect(bryn.locator(".party-where")).toHaveText(/^(At |In |Out in the wilds)/);
    await expect(bryn.locator(".party-invite")).toHaveText("Invite");
    await expect(menu.locator(".party-everyone-note")).toHaveText("Invite anyone in no party: you'll lead the party you make together, up to four in it.");

    // Under headings: the player, then those near; found by name; one page, so nothing to turn
    const headings = menu.locator(".party-everyone-list .party-section");
    const find = menu.getByRole("searchbox", { name: "Find a player by name" });

    await expect(headings).toHaveText(["You (1)", "Nearby (1)"]);
    await expect(menu.locator(".party-pager")).toBeHidden();
    await find.fill("bry");
    await expect(rows).toHaveCount(1);
    await expect(headings).toHaveText(["Nearby (1)"]);
    await expect(menu.locator(".party-everyone .journal-heading")).toHaveText("In this world (2)");
    await find.fill("zz");
    await expect(rows).toHaveCount(0);
    await expect(headings).toHaveText(['No one here is called "zz".']);
    await find.fill("");
    await expect(rows).toHaveCount(2);

    // (A world on a device, not a server: no World button, the server's World panel)
    await expect(menu.getByRole("button", { name: "World" })).toBeHidden();

    // Asked from there: said so on both Players tabs, and Bryn says yes
    const asked = guest.getByRole("dialog", { name: `${ada} asks you to join their party.` });

    await bryn.locator(".party-invite").click();
    await expect(bryn.locator(".party-invite")).toHaveText("Asked", { timeout: 30000 });
    await expect(bryn.locator(".party-invite")).toBeDisabled();
    await expect(bryn.locator(".player-chip")).toHaveText(["Asked to your party"]);
    await expect(asked).toBeVisible({ timeout: 30000 });
    await asked.getByRole("button", { name: "Accept" }).click();
    await expect(host.locator("#banner")).toContainText("Bryn joins the party.", { timeout: 30000 });

    // In the party: the host crowned and leading it, Bryn in it, to be put out
    await expect(bryn.locator(".player-chip")).toHaveText(["In your party"], { timeout: 30000 });
    await expect(bryn.locator(".party-remove")).toHaveText("Dismiss");
    await expect(mine.locator(".party-name")).toHaveText(`♛ ${ada} (you)`);
    await expect(mine.locator(".player-chip")).toHaveText(["You lead your party"]);
    await expect(menu.locator(".party-everyone-note")).toHaveText("Invite anyone in no party to yours; Dismiss puts someone out of it.");
    await expect(menu.locator(".party-everyone-list .party-section")).toHaveText(["Your party (2)"]);

    // Bryn's own: the host leading their party, and no one for Bryn to put out of it (the host
    // there to message, or block)
    const theirs = guest.getByRole("dialog", { name: "Party" });
    const theirRows = theirs.locator(".party-everyone-list .party-player");

    await guest.locator("#partybutton").click();
    await theirs.getByRole("tab", { name: "Players" }).click();
    await expect(theirRows).toHaveCount(2);
    await expect(theirRows.first()).toHaveAttribute("data-id", "guest-1");
    await expect(theirRows.first().locator(".player-chip")).toHaveText(["In your party"]);
    await expect(theirRows.nth(1).locator(".party-name")).toHaveText(`♛ ${ada}`);
    await expect(theirRows.nth(1).locator(".player-chip")).toHaveText(["Leads your party"]);
    await expect(theirs.locator(".party-everyone-list .party-remove")).toHaveCount(0);
    await expect(theirRows.nth(1).locator("button")).toHaveText(["Duel", "Message", "Block"]);
    await expect(theirs.locator(".party-everyone-note")).toHaveText("Only your party's leader can dismiss anyone from it.");
    await theirs.getByRole("button", { name: "Close" }).click();

    // Bryn marked away (AFK: core/host.js AFK) in both worlds alike: said on the host's tab
    for (const page of [host, guest]) {
        await page.evaluate(() => (window.pellagos.game.host.players.get("guest-1").away = true));
    }

    await expect(bryn.locator(".player-chip")).toHaveText(["In your party", "Away (AFK)"], { timeout: 30000 });
    await expect(bryn).toHaveClass(/\baway\b/);

    for (const page of [host, guest]) {
        await page.evaluate(() => (window.pellagos.game.host.players.get("guest-1").away = false));
    }

    await expect(bryn.locator(".player-chip")).toHaveText(["In your party"], { timeout: 30000 });

    // Put out of the party by the host (both presses at once, as Leave party is, in the party test)
    expect(await bryn.locator(".party-remove").evaluate((button) => {
        button.click();

        const sure = button.textContent;

        button.click();

        return sure;
    })).toBe("Dismiss?");
    await expect(guest.locator("#banner")).toContainText("You're put out of the party.", { timeout: 30000 });
    await expect(bryn.locator(".player-chip")).toHaveText(["In no party"], { timeout: 30000 });
    await expect(bryn.locator(".party-invite")).toHaveText("Invite");
    await expect(mine.locator(".party-name")).toHaveText(`${ada} (you)`);

    for (const page of [host, guest]) {
        expect(await page.evaluate(() => window.pellagos.game.host.partyFor("guest-1"))).toBe(null);
    }

    await hostContext.close();
    await guestContext.close();
});

test("a shout from the Chat's To: heard by Bryn near, in no party, a moment on their screen and in their chat; Bryn turns Hear shouts off: sent none, no Shout in their To, kept with their settings; on again and too far off, not heard", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();
    const ada = await host.evaluate(() => window.pellagos.game.host.players.get("player").hero.name);

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // The host, in no party, shouts from the Chat: To, Shout (nearby)
    const menu = host.getByRole("dialog", { name: "Party" });
    const theirs = guest.getByRole("dialog", { name: "Party" });
    const to = menu.getByRole("combobox", { name: "Who to say it to" });
    const shouting = menu.getByRole("textbox", { name: "Something to shout to everyone nearby" });
    const shout = async (text) => {
        await to.selectOption({ label: "Shout (nearby)" });
        await shouting.fill(text);
        await shouting.press("Enter");
        await expect(menu.locator(".chat-line.shout.mine").last()).toHaveText(`You shout: ${text}`, { timeout: 30000 });
    };
    // (A message to Bryn alone, and Bryn's game having it: whatever was sent Bryn before it has come)
    const reached = async (text) => {
        await to.selectOption("guest-1");
        await menu.getByRole("textbox", { name: "Something to say to Bryn" }).fill(text);
        await menu.getByRole("textbox", { name: "Something to say to Bryn" }).press("Enter");
        await expect.poll(() => guest.evaluate((said) => window.pellagos.game.chatLines.some((line) => line.text === said), text), { timeout: 30000 }).toBe(true);
    };

    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Chat" }).click();
    await expect(menu.getByRole("checkbox", { name: "Hear shouts from players nearby" })).toBeChecked();
    await shout("Anyone about?");

    // Bryn, near: a moment on screen, and in their chat
    await expect(guest.locator("#hud .chatfeed-line").last()).toHaveText(`${ada} shouts: Anyone about?`, { timeout: 30000 });
    await guest.locator("#partybutton").click();
    await theirs.getByRole("tab", { name: "Chat" }).click();
    await expect(theirs.locator(".chat-line.shout")).toHaveText([`${ada} shouts: Anyone about?`]);

    // Bryn turns Hear shouts off: no Shout in their To, kept, the host told; the next isn't sent
    const hears = theirs.getByRole("checkbox", { name: "Hear shouts from players nearby" });

    await expect(theirs.getByRole("combobox", { name: "Who to say it to" }).locator("option")).toHaveText(["Party", "Shout (nearby)", "Area (this town, or this stretch of land)", ada]);
    await hears.uncheck();
    await expect(theirs.getByRole("combobox", { name: "Who to say it to" }).locator("option")).toHaveText(["Party", ada]);
    expect(await guest.evaluate(() => JSON.parse(localStorage.getItem("pellagos.settings")).hearShouts)).toBe(false);
    await expect.poll(() => host.evaluate(() => window.pellagos.game.hosting.session.dms.get("guest-1")?.shout), { timeout: 30000 }).toBe(false);
    await shout("Still about?");
    await reached("One");
    await expect(theirs.locator(".chat-line.shout")).toHaveCount(1);

    // On again, and heard again
    await hears.check();
    await expect.poll(() => host.evaluate(() => window.pellagos.game.hosting.session.dms.get("guest-1")?.shout), { timeout: 30000 }).toBe(true);
    await shout("And now?");
    await expect(theirs.locator(".chat-line.shout")).toHaveText([`${ada} shouts: Anyone about?`, `${ada} shouts: And now?`], { timeout: 30000 });

    // To the area (the plan's 2-27): To, Area. Bryn, in the same town, has it, as a line of its own
    const toArea = menu.getByRole("textbox", { name: "Something to say to everyone in this town, or on this stretch of land" });

    // (Counted with the shouts: three of either in ten seconds, so those just shouted let by)
    await host.waitForTimeout(10500);
    await to.selectOption({ label: "Area (this town, or this stretch of land)" });
    await toArea.fill("Market's open");
    await toArea.press("Enter");
    await expect(menu.locator(".chat-line.area.mine")).toHaveText(["You, to the area: Market's open"], { timeout: 30000 });
    await expect(theirs.locator(".chat-line.area")).toHaveText([`${ada}, to the area: Market's open`], { timeout: 30000 });

    // Bryn further off than a shout carries, in the host's world: not heard
    await host.evaluate(() => {
        window.pellagos.game.host.battle.actor("guest-1").x += 61;
    });
    await host.waitForTimeout(10500);
    await shout("Too far?");
    await reached("Two");
    await expect(theirs.locator(".chat-line.shout")).toHaveCount(2);

    await hostContext.close();
    await guestContext.close();
});

test("a direct message from the Players tab: To Bryn in the host's chat, From the host in Bryn's, a moment on Bryn's screen and gone; refused while Bryn takes no world messages, the host told; Bryn blocks the host: their messages and invites never reach Bryn, the host none the wiser; unblocked from Game options' Blocked players", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();
    const ada = await host.evaluate(() => window.pellagos.game.host.players.get("player").hero.name);

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // The host messages Bryn from the Players tab: the Chat, To Bryn, ready to type
    const menu = host.getByRole("dialog", { name: "Party" });
    const theirs = guest.getByRole("dialog", { name: "Party" });
    const say = (dialog, to) => dialog.getByRole("textbox", { name: `Something to say to ${to}` });

    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Players" }).click();
    await menu.locator('.party-everyone-list .party-player[data-id="guest-1"] .party-message').click();
    await expect(menu.getByRole("tab", { name: "Chat" })).toHaveAttribute("aria-selected", "true");
    await expect(menu.getByRole("combobox", { name: "Who to say it to" })).toHaveValue("guest-1");
    await expect(say(menu, "Bryn")).toBeFocused();
    await say(menu, "Bryn").fill("Meet me at the well");
    await say(menu, "Bryn").press("Enter");
    await expect(menu.locator(".chat-line.dm.mine").last()).toHaveText("To Bryn: Meet me at the well", { timeout: 30000 });

    // Bryn: a moment on screen, just above the Action Bar, then gone; counted on the Party
    // button, and in their chat, From the host
    const feed = guest.locator("#hud .chatfeed-line");

    await expect(feed.last()).toHaveText(`From ${ada}: Meet me at the well`, { timeout: 30000 });
    await expect(feed.last()).toHaveClass(/\bdm\b/);
    await expect(guest.locator("#partyunread")).toHaveText("1");
    await expect(feed).toHaveCount(0, { timeout: 15000 });
    await guest.locator("#partybutton").click();
    await expect(theirs.getByRole("tab", { name: "Chat" })).toHaveAttribute("aria-selected", "true");
    await expect(theirs.locator(".chat-line.dm").last()).toHaveText(`From ${ada}: Meet me at the well`);
    await theirs.getByRole("button", { name: "Close" }).click();

    // Bryn takes no world messages (Game options, Chat and players): the host's next isn't sent,
    // and the host's told
    const options = async (page, then) => {
        await page.locator("#menubutton").click();
        await page.locator("#optionsbutton").click();
        await page.locator("#chatbutton").click();
        await then();
        await page.locator("#chatback").click();
        await page.locator("#optionsback").click();
        await page.locator("#resumebutton").click();
    };

    await options(guest, async () => {
        await expect(guest.locator("#chatfeedswitch")).toBeChecked();
        await guest.locator("label:has(#worlddmswitch)").click();
        await expect(guest.locator("#worlddmswitch")).toBeChecked();
    });
    await say(menu, "Bryn").fill("Are you there?");
    await say(menu, "Bryn").press("Enter");
    await expect(host.locator("#banner")).toContainText("Bryn isn't taking direct messages.", { timeout: 30000 });
    await expect(menu.locator(".chat-line.dm.mine")).toHaveCount(1);
    await options(guest, async () => {
        await guest.locator("label:has(#worlddmswitch)").click();
        await expect(guest.locator("#worlddmswitch")).not.toBeChecked();
    });

    // Bryn blocks the host from the Players tab (pressed twice): Blocked there, no Message
    const hostRow = theirs.locator('.party-everyone-list .party-player[data-id="player"]');

    await guest.locator("#partybutton").click();
    await theirs.getByRole("tab", { name: "Players" }).click();
    await expect(hostRow.locator(".party-block")).toHaveText("Block");
    expect(await hostRow.locator(".party-block").evaluate((button) => {
        button.click();

        const sure = button.textContent;

        button.click();

        return sure;
    })).toBe("Block?");
    await expect(hostRow.locator(".player-chip.blocked")).toHaveText("Blocked");
    await expect(hostRow.locator(".party-unblock")).toHaveText("Unblock");
    await expect(hostRow.locator(".party-message")).toHaveCount(0);

    // Reports of players (the scaling plan's 6B-6): no Report in a world that takes none, as
    // this one. Where a world's said it takes them (a server's public world: said here in its
    // place), Report asks why, and the world's answer is shown: this host's, that it takes none
    await expect(hostRow.locator(".party-report")).toHaveCount(0);
    await guest.evaluate(() => {
        const { remote } = window.pellagos.game;

        remote.reports = true;
        remote.onReports(true);
    });
    await expect(hostRow.locator(".party-report")).toHaveText("Report");
    await expect(theirs.locator(".party-report-form")).toBeHidden();
    await hostRow.locator(".party-report").click();
    await expect(theirs.locator(".party-report-ask")).toContainText("Report ");
    await expect(theirs.locator(".party-report-why")).toHaveText(["Abuse or harassment", "Spam or adverts", "Cheating", "May be under age", "Something else"]);
    await theirs.locator(".party-report-cancel").click();
    await expect(theirs.locator(".party-report-form")).toBeHidden();
    await hostRow.locator(".party-report").click();
    await theirs.locator('.party-report-why[data-why="underage"]').click();
    await expect(theirs.locator(".party-report-form")).toBeHidden();
    await expect(guest.locator("#banner")).toContainText("Reports aren't taken in this world.", { timeout: 30000 });
    await guest.evaluate(() => {
        const { remote } = window.pellagos.game;

        remote.reports = false;
        remote.onReports(false);
    });
    await expect(hostRow.locator(".party-report")).toHaveCount(0);
    await theirs.getByRole("button", { name: "Close" }).click();

    // The host's message looks sent, but never reaches Bryn; nor does their invite
    const heard = () => guest.evaluate(() => window.pellagos.game.chatLines.length);
    const before = await heard();

    await say(menu, "Bryn").fill("Hello?");
    await say(menu, "Bryn").press("Enter");
    await expect(menu.locator(".chat-line.dm.mine").last()).toHaveText("To Bryn: Hello?", { timeout: 30000 });
    await menu.getByRole("tab", { name: "Players" }).click();
    await menu.locator('.party-everyone-list .party-player[data-id="guest-1"] .party-invite').click();
    await expect(menu.locator('.party-everyone-list .party-player[data-id="guest-1"] .party-invite')).toHaveText("Asked", { timeout: 30000 });
    await expect.poll(() => guest.evaluate(() => Boolean(window.pellagos.game.host.invitation("guest-1"))), { timeout: 30000 }).toBe(true);
    await guest.waitForTimeout(1500);
    expect(await heard()).toBe(before);
    await expect(feed).toHaveCount(0);
    await expect(guest.getByRole("dialog", { name: `${ada} asks you to join their party.` })).toHaveCount(0);

    // Unblocked from Game options' Blocked players: the host there, in this world
    await options(guest, async () => {
        await expect(guest.locator("#blockedsummary")).toHaveText("1 blocked, 1 in this world");
        await guest.locator("#blockedbutton").click();
        await expect(guest.locator("#blockedlist li .name")).toHaveText([ada]);
        await expect(guest.locator("#blockedlist li .about")).toContainText(["In this world"]);
        await guest.locator("#blockedlist").getByRole("button", { name: `Unblock ${ada}` }).click();
        await expect(guest.locator("#blockedlist li")).toHaveText(["No one's blocked."]);
        await guest.locator("#blockedback").click();
        await expect(guest.locator("#blockedsummary")).toHaveText("No one");
    });
    expect(await guest.evaluate(() => window.pellagos.game.isBlocked("player"))).toBe(false);

    // Heard again
    await menu.getByRole("tab", { name: "Chat" }).click();
    await say(menu, "Bryn").fill("There you are");
    await say(menu, "Bryn").press("Enter");
    await expect(feed.last()).toHaveText(`From ${ada}: There you are`, { timeout: 30000 });

    await hostContext.close();
    await guestContext.close();
});

test("Nanny Mode in the chat panel (the scaling plan's 6B-17): nothing of it drawn till someone's in it; Bryn kept to the quick phrases by the host's world, the host's typed shout never reaches Bryn and the host's told, a phrase does; Bryn has the notice, why and how it's lifted, and phrases in place of the input; Bryn's name carries the icon and its label, and where they are isn't told; lifted, it's all gone", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();
    const ada = await host.evaluate(() => window.pellagos.game.host.players.get("player").hero.name);

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    const LABEL = "Nanny Mode: quick phrases only";
    const menu = host.getByRole("dialog", { name: "Party" });
    const theirs = guest.getByRole("dialog", { name: "Party" });
    const to = menu.getByRole("combobox", { name: "Who to say it to" });
    const shouting = menu.getByRole("textbox", { name: "Something to shout to everyone nearby" });
    const row = menu.locator('.party-everyone-list .party-player[data-id="guest-1"]');

    // Nobody in it: nothing of it drawn, in either game
    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Players" }).click();
    await expect(row.locator(".party-where")).not.toHaveText("");
    await expect(menu.locator(".nanny-icon:visible")).toHaveCount(0);
    await menu.getByRole("tab", { name: "Chat" }).click();
    await expect(menu.locator(".chat-nanny, .chat-nanny-what, .chat-nanny-note, .chat-phrases")).toHaveCount(4);
    await expect(menu.locator(".chat-nanny:visible, .chat-nanny-what:visible, .chat-nanny-note:visible, .chat-phrases:visible")).toHaveCount(0);
    await guest.locator("#partybutton").click();
    await theirs.getByRole("tab", { name: "Chat" }).click();
    await expect(theirs.locator(".chat-nanny")).toBeHidden();
    await expect(theirs.locator(".chat-input")).toBeVisible();

    // Bryn kept to the quick phrases, by a test's setting of the host's world (as a server's
    // world says of one connecting from a listed country: server/access/nanny.js)
    await host.evaluate(() => {
        const { hosting } = window.pellagos.game;

        hosting.restricted = (id) => id === "guest-1";
        hosting.restrictedWhy = () => ({ why: "country", code: "GB", threshold: 16 });
        hosting.tellNannied();
    });

    // Bryn: the notice, why, and how it's lifted; no input, every phrase in its place
    const notice = theirs.locator(".chat-nanny");

    await expect(notice).toBeVisible({ timeout: 30000 });
    await expect(notice).toContainText("Nanny Mode is on. You can send and see quick phrases only.");
    await expect(notice.locator(".chat-nanny-why")).toHaveText("The rules where you seem to be connecting from (United Kingdom) limit typed chat with players you don't know until your age has been checked.");
    await expect(notice.locator(".chat-nanny-off")).toHaveText("Age checks aren't set up on this server yet, so Nanny Mode can't be turned off here for now.");
    await expect(theirs.locator(".chat-input")).toBeHidden();
    await expect(theirs.locator(".chat-send")).toBeHidden();
    await expect(theirs.locator(".chat-phrases .chat-phrase")).toHaveCount(18);
    await expect(theirs.locator(".chat-phrases")).toBeVisible();
    await expect(theirs.locator(".chat-nanny-what")).toBeVisible();
    await expect(theirs.locator(".chat-nanny-what a")).toHaveAttribute("href", "https://db-ip.com");
    expect(await theirs.locator(".chat-nanny-what a").textContent()).toBe("IP Geolocation by DB-IP");

    // (And its row under Game options, Chat and players, says the world has it on for them)
    expect(await guest.locator("#nannysummary").textContent()).toContain("This world has it on for you by its own rules");
    expect(await guest.locator("#nannystate").textContent()).toBe("Off: on in this world by its rules");
    expect(await host.locator("#nannysummary").textContent()).not.toContain("This world has it on");

    // The host: Bryn's name with the icon, which carries its label, and the chip; where Bryn is
    // isn't told, and they're under Everyone else
    await menu.getByRole("tab", { name: "Players" }).click();
    await expect(row.locator(".nanny-icon")).toHaveAttribute("aria-label", LABEL, { timeout: 30000 });
    await expect(row.locator(".nanny-icon title")).toHaveText(LABEL);
    await expect(row.locator(".player-chip.nanny")).toHaveText(LABEL);
    await expect(row.locator(".party-where")).toHaveText("");
    expect(await row.evaluate((one) => {
        let heading = one.previousElementSibling;

        while (heading && !heading.classList.contains("party-section")) {
            heading = heading.previousElementSibling;
        }

        return heading?.textContent ?? "";
    })).toMatch(/^Everyone else/);

    // A message to Bryn alone: the phrases in place of the input, under the icon and its label
    await row.locator(".party-message").click();
    await expect(to).toHaveValue("guest-1");
    await expect(to.locator('option[value="guest-1"]')).toHaveText("Bryn ☂");
    await expect(menu.locator(".chat-input")).toBeHidden();
    await expect(menu.locator(".chat-phrases-head")).toContainText(LABEL);
    await expect(menu.locator(".chat-phrases-head .nanny-icon")).toHaveAttribute("aria-label", LABEL);

    // The host's typed shout: the sender's note says who won't see it; it never reaches Bryn,
    // and the host's told so
    await to.selectOption({ label: "Shout (nearby)" });
    await expect(menu.locator(".chat-nanny-note")).toHaveText("1 of 1 here is in Nanny Mode: they'll see quick phrases, not typed lines");
    await shouting.fill("Meet me at the well");
    await shouting.press("Enter");
    await expect(menu.locator(".chat-line.shout.mine").last()).toHaveText("You shout: Meet me at the well", { timeout: 30000 });
    await expect(host.locator("#hud")).toContainText("One player wasn't sent that: they take the quick phrases only.");

    // A phrase arrives
    await menu.locator('.chat-quick:not(.chat-phrases) .chat-phrase[data-quick="4"]').click();
    await expect(theirs.locator(".chat-line.shout").last()).toContainText(`${ada} shouts: Help!`, { timeout: 30000 });
    await expect(theirs.locator(".chat-log")).not.toContainText("Meet me at the well");
    expect(await guest.evaluate(() => window.pellagos.game.chatLines.map(({ text }) => text))).toEqual(["Help!"]);

    // Bryn answers with one: heard by the host, the icon by Bryn's name
    await theirs.getByRole("combobox", { name: "Who to say it to" }).selectOption({ label: "Shout (nearby)" });
    await theirs.locator('.chat-phrases .chat-phrase[data-quick="6"]').click();
    await expect(menu.locator(".chat-line.shout:not(.mine)").last()).toContainText("Thanks!", { timeout: 30000 });
    await expect(menu.locator(".chat-line.shout:not(.mine)").last().locator(".nanny-icon")).toHaveAttribute("aria-label", LABEL);

    // Lifted: nothing of it drawn again, and Bryn types as ever
    await host.evaluate(() => {
        const { hosting } = window.pellagos.game;

        hosting.restricted = () => false;
        hosting.tellNannied();
    });
    await expect(notice).toBeHidden({ timeout: 30000 });
    await expect(theirs.locator(".chat-input")).toBeVisible();
    await expect(theirs.locator(".chat-phrases")).toBeHidden();
    await expect(menu.locator(".chat-nanny-note")).toBeHidden();
    await expect(menu.locator(".chat-nanny-what")).toBeHidden();
    await menu.getByRole("tab", { name: "Players" }).click();
    await expect(row.locator(".nanny-icon")).toHaveCount(0);
    await expect(row.locator(".party-where")).not.toHaveText("");

    await hostContext.close();
    await guestContext.close();
});

test("Nanny Mode by a player's own choice (the scaling plan's 6B-18): Bryn switches it on in Game options, Chat and players, in a world a browser hosts; told they chose it, phrases in place of the input, the host's typed shout kept from them and their name with the icon; locked with a code, it isn't switched off without it, the wrong code refused, the code itself never kept; unlocked, they type as ever", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    const LABEL = "Nanny Mode: quick phrases only";
    const menu = host.getByRole("dialog", { name: "Party" });
    const theirs = guest.getByRole("dialog", { name: "Party" });
    const row = menu.locator('.party-everyone-list .party-player[data-id="guest-1"]');
    // (Game options, Chat and players, Nanny Mode, opened; and shut again, back to the game)
    const toOptions = async () => {
        await guest.locator("#menubutton").click();
        await guest.locator("#optionsbutton").click();
        await guest.locator("#chatbutton").click();
        await guest.locator("#nannybutton").click();
    };
    const fromOptions = async () => {
        await guest.locator("#nannyback").click();
        await guest.locator("#chatback").click();
        await guest.locator("#optionsback").click();
        await guest.locator("#resumebutton").click();
    };
    const nanny = guest.getByRole("switch", { name: /^Nanny Mode/ });
    const lock = guest.locator("#nannylock");

    // Off to start with, and no lock offered
    await toOptions();
    await expect(nanny).not.toBeChecked();
    await expect(lock).toBeHidden();
    await expect(guest.locator("#nannysummary")).toHaveText("Quick phrases only: nothing typed is sent to you or by you, in any world.");

    // Switched on: the host's world keeps Bryn to the phrases, with nothing set by the host
    await guest.locator("#nannyrow").click();
    await expect(nanny).toBeChecked();
    await expect(guest.locator("#nannysummary")).toHaveText("On: quick phrases only, in every world.");
    await expect(lock).toBeVisible();
    expect(await guest.locator("#nannystate").textContent()).toBe("On");
    await expect.poll(() => host.evaluate(() => [window.pellagos.game.hosting.kept("guest-1"), window.pellagos.game.hosting.restricted("guest-1")]), { timeout: 30000 }).toEqual([true, false]);
    await fromOptions();

    // Bryn's Chat: the notice, that they chose it, and how it's switched off; phrases, no input
    await guest.locator("#partybutton").click();
    await theirs.getByRole("tab", { name: "Chat" }).click();

    const notice = theirs.locator(".chat-nanny");

    await expect(notice).toContainText("Nanny Mode is on.", { timeout: 30000 });
    await expect(notice.locator(".chat-nanny-why")).toHaveText("You switched it on.");
    await expect(notice.locator(".chat-nanny-off")).toHaveText("You switched Nanny Mode on in Game options, under Chat and players. Switch it off there, with the lock code if one was set.");
    await expect(theirs.locator(".chat-input")).toBeHidden();
    await expect(theirs.locator(".chat-phrases")).toBeVisible();

    // The host: the icon and its label by Bryn's name; a typed shout kept from Bryn
    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Players" }).click();
    await expect(row.locator(".nanny-icon")).toHaveAttribute("aria-label", LABEL, { timeout: 30000 });
    await menu.getByRole("tab", { name: "Chat" }).click();
    await menu.getByRole("combobox", { name: "Who to say it to" }).selectOption({ label: "Shout (nearby)" });
    await menu.getByRole("textbox", { name: "Something to shout to everyone nearby" }).fill("Meet me at the well");
    await menu.getByRole("textbox", { name: "Something to shout to everyone nearby" }).press("Enter");
    await expect(host.locator("#hud")).toContainText("One player wasn't sent that: they take the quick phrases only.", { timeout: 30000 });
    expect(await guest.evaluate(() => window.pellagos.game.chatLines.length)).toBe(0);
    await theirs.getByRole("button", { name: "Close" }).click();

    // Locked with a code: too short a one isn't taken; one that fits is, and only its digest is kept
    await toOptions();
    await guest.locator("#nannycode").fill("12");
    await guest.locator("#nannylockbutton").click();
    await expect(guest.locator("#nannylocknote")).toHaveText("A code is 4 to 12 characters, with no spaces.");
    await guest.locator("#nannycode").fill("2468");
    await guest.locator("#nannylockbutton").click();
    await expect(guest.locator("#nannysummary")).toHaveText("On, and locked: quick phrases only, in every world. Its code's needed to switch it off.");
    await expect(lock).toBeHidden();
    expect(await guest.locator("#nannystate").textContent()).toBe("On, and locked");

    const kept = await guest.evaluate(() => JSON.parse(localStorage.getItem("pellagos.settings")));

    expect(kept.nannyMode).toBe(true);
    expect(kept.nannyLock).toMatch(/^[0-9a-f]{16}:[0-9a-f]{64}$/);
    expect(JSON.stringify(kept)).not.toContain("2468");

    // Switched off without the code: on still, and the code asked for; the wrong one refused
    await guest.locator("#nannyrow").click();
    await expect(nanny).toBeChecked();
    await expect(guest.locator("#nannylocklabel")).toHaveText("Enter the lock code to switch Nanny Mode off");
    await guest.locator("#nannycode").fill("1357");
    await guest.locator("#nannylockbutton").click();
    await expect(guest.locator("#nannylocknote")).toHaveText("That isn't the code.");
    await expect(nanny).toBeChecked();
    expect(await host.evaluate(() => window.pellagos.game.hosting.kept("guest-1"))).toBe(true);

    // The code: off, the lock gone, and the host's world lets Bryn be
    await guest.locator("#nannycode").fill("2468");
    await guest.locator("#nannylockbutton").click();
    await expect(nanny).not.toBeChecked();
    await expect(lock).toBeHidden();
    expect(await guest.evaluate(() => JSON.parse(localStorage.getItem("pellagos.settings")).nannyLock)).toBe("");
    await expect.poll(() => host.evaluate(() => window.pellagos.game.hosting.kept("guest-1")), { timeout: 30000 }).toBe(false);
    await fromOptions();
    await guest.locator("#partybutton").click();
    await theirs.getByRole("tab", { name: "Chat" }).click();
    await expect(notice).toBeHidden({ timeout: 30000 });
    await expect(theirs.locator(".chat-input")).toBeVisible();
    await menu.getByRole("tab", { name: "Players" }).click();
    await expect(row.locator(".nanny-icon")).toHaveCount(0);

    await hostContext.close();
    await guestContext.close();
});

test("two players walk about a while in a world hosted as Classic (the backup): the joined copy's checked against the host's every fifth of a second and never drifts; the guest's hero drawn going at once; what's sent measured", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);
    // (The guest's debug overlay shown: how the link's going)
    await guest.addInitScript(() => localStorage.setItem("pellagos.settings", JSON.stringify({ quality: "low", renderScale: 0.5, shadows: false, debug: true })));
    // (The backup, lockstep: the host's Classic switched on)
    await host.addInitScript(() => localStorage.setItem("pellagos.settings", JSON.stringify({ quality: "low", renderScale: 0.5, shadows: false, classicHosting: true })));

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // (The guest's first frames drawn before the walking's timed: in software, without a GPU, the
    // first takes seconds, and its drawing seconds more before the next comes)
    await guest.waitForFunction(() => window.pellagos.game.clock > 0.3, null, { timeout: 60000, polling: 250 });

    const sentAtFirst = await host.evaluate(() => ({ at: performance.now(), ...window.pellagos.game.hosting.sent }));
    const every = await guest.evaluate(async () => (await import("/js/core/netplay.js")).CHECK_EVERY);
    const checking = () => guest.evaluate(() => ({ time: window.pellagos.game.battle.time, checks: window.pellagos.game.remote.checks }));
    const checkedAtFirst = await checking();
    let checkedLast = checkedAtFirst;

    // Both walk about for a while, here and there round where they are: the host's player as the
    // host's game has them; the guest by tapping the ground, as a player would
    for (let round = 0; round < 12; round++) {
        await host.evaluate((round) => {
            const { game } = window.pellagos;
            const me = game.battle.actor(game.me);

            game.host.command(game.me, { type: "move", to: [me.square[0] + (round % 2 ? -6 : 6), me.square[1] + (round % 3) - 1], run: round % 4 === 0 });
        }, round);

        const drawn = await guest.evaluate((round) => {
            const { game } = window.pellagos;
            const me = game.battle.actor(game.me);

            game.mapTap({ x: me.x + (round % 2 ? 5 : -5), z: me.y + (round % 3) - 1, reach: 0, run: round % 3 === 0 });

            // (Sent, not yet done here: drawn setting off all the same, the forecast told of it)
            return game.forecast.sent.length > 0;
        }, round);

        expect(drawn).toBe(true);
        // (Walked a while, which is what's tested; then all the guest sent heard of back, waited
        // for: two worlds drawn in software answer each other in their own time, not within three
        // seconds every time)
        await guest.waitForTimeout(3000);
        await expect.poll(() => guest.evaluate(() => window.pellagos.game.forecast.sent.length), { timeout: 30000 }).toBe(0);

        const net = await guest.evaluate(() => {
            const { remote, forecast } = window.pellagos.game;

            return { desyncs: remote.desyncs, resyncs: remote.resyncs - remote.skips, pending: forecast.sent.length, told: forecast.self !== null, snaps: forecast.corrections.snaps };
        });

        // (Its hero as the host has them told it, all it sent heard of back, and never put
        // somewhere at once: drawn going all the way)
        expect(net).toMatchObject({ desyncs: 0, resyncs: 0, pending: 0, told: true, snaps: 0 });

        // (Its world gone on, and checked against how the host said its own stood once each
        // CHECK_EVERY steps of it, a fifth of a second: by its world's time, not the clock's,
        // which two worlds drawn in software leave at a quarter of it or so, faster or slower
        // with the machine)
        const checked = await checking();
        const due = (checked.time - checkedAtFirst.time) / (STEP_MS * every);

        expect(checked.time).toBeGreaterThan(checkedLast.time);
        expect(checked.checks - checkedAtFirst.checks).toBeGreaterThanOrEqual(Math.floor(due) - 1);
        expect(checked.checks - checkedAtFirst.checks).toBeLessThanOrEqual(Math.ceil(due) + 1);
        checkedLast = checked;
    }

    // What the host sent the guest a second, all told, and of that what was done (how the world
    // should stand among it). Where its characters stood, the motion stream, isn't sent: it was
    // half of all this, and the sums tell a copy gone astray as soon
    const sent = await host.evaluate((first) => {
        const { sent } = window.pellagos.game.hosting;
        const seconds = (performance.now() - first.at) / 1000;
        const per = (kind) => ((sent[kind] ?? 0) - (first[kind] ?? 0)) / seconds;

        return { all: Object.keys(sent).reduce((sum, kind) => sum + per(kind), 0), motion: per("motion"), ops: per("ops") };
    }, sentAtFirst);

    test.info().annotations.push({ type: "bandwidth", description: `host to one joined: ${(sent.all / 1000).toFixed(2)} KB/s (ops ${(sent.ops / 1000).toFixed(2)})` });
    expect(sent.motion).toBe(0);
    expect(sent.ops).toBeGreaterThan(0);
    expect(sent.all).toBeLessThan(10000);

    // The guest's overlay says how the link's going
    await expect(guest.locator("#debugstats")).toContainText(/Net joined: RTT \d+ ms/, { timeout: 10000 });

    // The guest's copy has its navigation's tiles baked off the page's thread, those round its
    // hero and under the ways the host sent (a copy baked none ahead: each in the step that first
    // asked the mesh about it, as one walker stepped round another). How many its steps still
    // baked is noted, not held to none: one asked about before it's back is baked there, as ever
    const tiles = await guest.evaluate(() => {
        const { navBaker } = window.pellagos.game;

        return { worker: Boolean(navBaker?.worker), added: navBaker?.navigation.added ?? 0, inSteps: navBaker?.navigation.baked ?? 0 };
    });

    test.info().annotations.push({ type: "navigation", description: `the guest's copy: ${tiles.added} tiles in its mesh, ${tiles.inSteps} of them baked in its steps` });
    expect(tiles.worker).toBe(true);
    expect(tiles.added - tiles.inSteps).toBeGreaterThanOrEqual(9);

    // The host's world stopped, all it did sent: the guest's copy comes to just the same
    await host.evaluate(() => {
        const { game } = window.pellagos;

        game.stop();
        game.hosting.flush();
    });

    const hostWorld = await host.evaluate(() => {
        const { game } = window.pellagos;

        return { time: game.battle.time, sum: game.host.checksum(), at: game.battle.actors.map(({ id, x, y }) => `${id} ${x.toFixed(3)} ${y.toFixed(3)}`) };
    });

    await expect.poll(() => guest.evaluate(() => window.pellagos.game.battle.time), { timeout: 30000 }).toBe(hostWorld.time);

    const guestWorld = await guest.evaluate(() => {
        const { game } = window.pellagos;

        return { time: game.battle.time, sum: game.host.checksum(), at: game.battle.actors.map(({ id, x, y }) => `${id} ${x.toFixed(3)} ${y.toFixed(3)}`), desyncs: game.remote.desyncs, resyncs: game.remote.resyncs - game.remote.skips };
    });

    expect(guestWorld).toEqual({ ...hostWorld, desyncs: 0, resyncs: 0 });

    await hostContext.close();
    await guestContext.close();
});

for (const classic of [false, true]) {
test(`${classic ? "hosted as Classic (the backup), " : ""}a world joined in the thick of an invasion: the guest's game holds no more of its soldiers in full than there's room for, the rest drawn in their crowds as their figures are made, the fallen never dressed; the figures of the kinds of those near her made while she loads, so they're seen from the first frame; and only Wenches and Ale's floors built, though the world comes with others' plans`, async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    // (Both on Low, as the iPhone that let the game's tab go joining such a world was: 132 of its
    // soldiers dressed in full before the first frame, 582 MB, and 59 buildings' floors, 87 MB)
    await cheaply(host, guest);

    if (classic) {
        await host.addInitScript(() => localStorage.setItem("pellagos.settings", JSON.stringify({ quality: "low", renderScale: 0.5, shadows: false, classicHosting: true })));
    }

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), { ...ELF, hero: { ...ELF.hero, name: "Ada", race: "human" } });

    // The host plays, the buildings round the start town's square got ready (their plans made),
    // and northmen fall on the town, as small an invasion as comes
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await host.evaluate((least) => {
        const { game } = window.pellagos;

        game.host.command(game.me, { type: "budget", invasion: least });
        game.invade("northmen");
    }, SIZE.least);
    await host.waitForFunction(() => window.pellagos.game.battle.actors.filter(({ id }) => id.startsWith("invasion-")).length >= 20, null, { timeout: 60000, polling: 500 });
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await invite.getByRole("button", { name: "Back to the game" }).click();

    // Ada comes in, in the midst of it: the invasion's soldiers not dressed in full before the
    // first frame, but as there's room for them; and none of the buildings' floors built but
    // Wenches and Ale's (no other's door near her), though the world she's sent comes with their
    // plans
    await guest.goto(`/?join=${code}`);
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);

    // (`fell`: those fallen a while before, by id)
    const held = (fell = []) =>
        guest.evaluate((fell) => {
            const { game } = window.pellagos;
            const inFull = (id) => game.avatars.has(id) && !game.crowds?.members.has(game.avatars.get(id));
            const invasion = game.battle.actors.filter(({ id, kind }) => kind === "soldier" && id.startsWith("invasion-"));
            const planned = Object.values(game.world.maps).filter(({ building }) => building);

            return {
                soldiers: invasion.filter(({ dead }) => !dead).length,
                inFull: invasion.filter(({ id }) => inFull(id)).length,
                crowded: invasion.filter(({ id }) => game.crowds?.members.has(game.avatars.get(id))).length,
                bodies: [...game.avatars.keys()].filter(inFull).length,
                room: game.marshalled?.room ?? game.view.quality.soldiers.full,
                budget: game.view.quality.bodies,
                planned: planned.length,
                // (A floor held of a building got ready, not built: its door far off)
                stray: [...game.interiors.keys()].filter((id) => game.world.maps[id]?.building && game.visits.get(game.world.maps[id].building)?.bare !== false),
                floors: [...game.interiors.keys()].filter((id) => !game.world.maps[id]?.building).sort(),
                // (Those fallen a while before still in line to be dressed, or waiting on their
                // figure: none, the line looked at again since; those drawn in full seen to fall)
                fallen: fell.filter((id) => game.enlisting.includes(id) || game.crowdWaiting.has(id)).length,
                // (Those of it within 60 metres of her, FIGURES.reach: their kinds, and those of a
                // kind whose figure's made not drawn at all)
                near: (() => {
                    const me = game.battle.actor(game.me);
                    const them = invasion.filter(({ id, dead, map, x, y }) => !dead && map === me.map && Math.hypot(x - me.x, y - me.y) <= 60 && game.host.soldiers.has(id));
                    const kindOf = ({ id, weapon }) => {
                        const { people = "human", sex = "m", weapon: held = weapon } = game.host.soldiers.get(id);

                        return `${people}:${sex}:${held}`;
                    };
                    const kinds = new Set(them.map(kindOf));

                    return { soldiers: them.length, kinds: kinds.size, made: [...kinds].filter((key) => game.crowds?.made(key)).length, unseen: them.filter((actor) => game.crowds?.made(kindOf(actor)) && !game.avatars.has(actor.id)).map(({ id }) => id) };
                })(),
                mustering: game.timings.figures ?? 0,
            };
        }, fell);

    const joined = await held();

    expect(joined.soldiers).toBeGreaterThanOrEqual(20);
    expect(joined.inFull, JSON.stringify(joined)).toBeLessThanOrEqual(joined.room + 3);

    // (Those near her seen from the first frame: their kinds' figures made while she loaded, the
    // nearest first, for at most 10 seconds (FIGURES.most); and everyone of a kind made drawn in
    // their crowd, those nearest built in full in their place, drawn in it till they are. Any
    // still not drawn, of a kind made, come since the marshal last looked (twice a second:
    // MARSHAL.every), and drawn when it next does: a second and a half on, none)
    expect(joined.near.soldiers, JSON.stringify(joined)).toBeGreaterThan(0);
    expect(joined.near.made, JSON.stringify(joined)).toBeGreaterThan(0);
    expect(joined.crowded, JSON.stringify(joined)).toBeGreaterThan(0);
    expect(joined.mustering).toBeLessThan(11000);

    // (A second and a half on by the game's own clock, the one the marshal looks by: a frame moves
    // it a tenth of a second at most (game.js #frame), so on a machine drawing a frame or two a
    // second, as a loaded runner was, a second and a half by the wall was 0.3 s of it, not even
    // one of the marshal's looks)
    const looked = await guest.evaluate(() => window.pellagos.game.clock);

    await guest.waitForFunction((from) => window.pellagos.game.clock >= from + 1.5, looked, { timeout: 60000, polling: 250 });
    expect(
        await guest.evaluate((ids) => ids.filter((id) => window.pellagos.game.battle.actor(id) && !window.pellagos.game.battle.actor(id).dead && !window.pellagos.game.avatars.has(id)), joined.near.unseen),
        JSON.stringify(joined),
    ).toEqual([]);
    expect(joined.planned).toBeGreaterThan(0);
    expect(joined.stray).toEqual([]);
    expect(joined.floors).toEqual(["taproom", "upstairs"]);

    // As it's played: no more of them in full than the marshal has room for (and a few let go of
    // as it goes), nor of everyone than the quality's budget; the rest come into their crowds as
    // their figures are made; and once some have fallen, none of those dressed
    await guest.waitForFunction(() => window.pellagos.game.crowds?.members.size > 0, null, { timeout: 180000, polling: 1000 });

    // (Three of them fallen within a minute by the game's own clock: here it takes 18 s of it, 102 s
    // by the wall, a frame moving it a tenth of a second at most; on a runner drawing a frame a
    // second, as many seconds by the wall as tenths by the game's. Waited for by the game's clock,
    // the wall's only for the game stopping)
    const dying = await guest.evaluate(() => window.pellagos.game.clock);

    await guest.waitForFunction(
        (from) => window.pellagos.game.battle.actors.filter(({ id, kind, dead }) => kind === "soldier" && id.startsWith("invasion-") && dead).length >= 3 || window.pellagos.game.clock >= from + 60,
        dying,
        { timeout: 480000, polling: 1000 },
    );

    const dead = await guest.evaluate((from) => ({ fallen: window.pellagos.game.battle.actors.filter(({ id, kind, dead }) => kind === "soldier" && id.startsWith("invasion-") && dead).length, seconds: +(window.pellagos.game.clock - from).toFixed(1) }), dying);

    expect(dead.fallen, JSON.stringify(dead)).toBeGreaterThanOrEqual(3);

    // (Those fallen by now; and a second and a half on by the game's own clock, the line looked at
    // again since: the marshal looks by it, twice a second, MARSHAL.every, and a second and a half
    // by the wall on a loaded runner was less than one of its looks, one fallen still waiting)
    const fell = await guest.evaluate(() => window.pellagos.game.battle.actors.filter(({ id, kind, dead }) => kind === "soldier" && id.startsWith("invasion-") && dead).map(({ id }) => id));
    const counted = await guest.evaluate(() => window.pellagos.game.clock);

    await guest.waitForFunction((from) => window.pellagos.game.clock >= from + 1.5, counted, { timeout: 60000, polling: 250 });

    const later = await held(fell);

    expect(later.crowded).toBeGreaterThan(0);
    expect(later.inFull, JSON.stringify(later)).toBeLessThanOrEqual(later.room + 3);
    expect(later.bodies, JSON.stringify(later)).toBeLessThanOrEqual(later.budget);
    expect(later.fallen).toBe(0);
    expect(later.stray).toEqual([]);

    await hostContext.close();
    await guestContext.close();
});
}

test("two players in a party on the maps: what each had found before is the other's as they join, told; on the minimap the other's a dot in their own colour, as on their icon, and far off a badge at its edge with their initial and an arrow the way they are, tapped to say who and where; on the world map a pin with their name", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    // (Neither world drawn: what's looked at is on the minimap and the world map, each a picture of its own)
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // (Bryn had been somewhere Ada hasn't, far off: the same in both worlds, the host's and the
    // guest's as it's sent it)
    const far = await host.evaluate(() => {
        const me = window.pellagos.game.battle.actor("player");

        return [me.x + 64 * 12 + 32, me.y + 32];
    });

    await inHostsWorld(
        host,
        guest,
        ([x, y]) => {
            window.pellagos.game.host.players.get("guest-1").explored.visit(x, y);
        },
        ([x, y]) => window.pellagos.game.host.players.get("guest-1").explored.visitedAt(x, y),
        far,
    );

    expect(await host.evaluate(([x, y]) => window.pellagos.game.explored.visitedAt(x, y), far)).toBe(false);

    // Asked and joined: Bryn's map Ada's too, and told so
    const menu = host.getByRole("dialog", { name: "Party" });
    const asking = menu.locator('.party-others .party-player[data-id="guest-1"] .party-invite');
    const asked = guest.getByRole("dialog", { name: /asks you to join their party\./ });

    await host.locator("#partybutton").click();
    await asking.click();
    await expect(asked).toBeVisible({ timeout: 30000 });
    await asked.getByRole("button", { name: "Accept" }).click();
    await expect(menu.locator('.party-players .party-player[data-id="guest-1"] .party-swatch')).toHaveAttribute("style", /background/, { timeout: 30000 });
    await menu.getByRole("button", { name: "Close" }).click();

    // (In each world, the host's and the guest's: told, if it isn't so, what that world has of it,
    // Ada's and Bryn's maps there, the party each is in and how often the guest's been sent the
    // world again. The guest's has Bryn's own map alone: Ada's isn't sent it, only the two of a party)
    for (const [whose, page, has] of [
        ["the host's", host, /"ada":true,"bryn":true,"parties":\["([^"]+)","\1"\]/],
        ["the guest's", guest, /"ada":null,"bryn":true,"parties":\["([^"]+)","\1"\]/],
    ]) {
        const there = () =>
            page.evaluate(([x, y]) => {
                const { game } = window.pellagos;
                const been = (id) => game.host.players.get(id)?.explored?.visitedAt(x, y) ?? null;

                return JSON.stringify({ ada: been("player"), bryn: been("guest-1"), parties: [game.host.partyIds?.get("player") ?? null, game.host.partyIds?.get("guest-1") ?? null], sentAgain: game.remote?.resyncs ?? null });
            }, far);

        await expect.poll(there, { message: `Bryn's land on Ada's map in ${whose} world`, timeout: 30000, intervals: [250] }).toMatch(has);
    }

    expect(await host.evaluate(([x, y]) => window.pellagos.game.explored.visitedAt(x, y), far)).toBe(true);
    await host.waitForFunction(() => window.pellagos.game.messages.some((message) => (message.text ?? String(message)).startsWith("Bryn's map is yours too: ")), null, { timeout: 30000, polling: 250 });

    // On the minimap, each the other in their own colour (their place in the party: Ada first,
    // Bryn second), as their icon's framed
    await host.waitForFunction(() => window.pellagos.game.minimap.party?.length === 1, null, { timeout: 30000, polling: 250 });
    expect(await host.evaluate(() => ({ drawn: window.pellagos.game.minimap.party.map(({ id, edge }) => ({ id, edge })), view: window.pellagos.game.partyView().map(({ id, name, colour }) => ({ id, name, colour })) }))).toEqual({ drawn: [{ id: "guest-1", edge: false }], view: [{ id: "guest-1", name: "Bryn", colour: PARTY_COLOURS[1] }] });
    expect(await guest.evaluate(() => window.pellagos.game.partyView().map(({ id, colour }) => ({ id, colour })))).toEqual([{ id: "player", colour: PARTY_COLOURS[0] }]);
    await expect(host.locator('#party .member[data-id="guest-1"]')).toHaveAttribute("style", new RegExp(`--member-colour: ${PARTY_COLOURS[1]}`), { timeout: 30000 });

    // Bryn runs off west, past what the minimap shows: at its edge, the way Bryn is
    await guest.evaluate(() => {
        const { game } = window.pellagos;
        const me = game.battle.actor(game.me);

        game.mapTap({ x: me.x - 110, z: me.y, run: true });
    });
    await host.waitForFunction(() => window.pellagos.game.minimap.party?.[0]?.edge === true, null, { timeout: 90000, polling: 250 });

    // Tapped there: who it is, and which way
    const badge = await host.evaluate(() => {
        const { minimap } = window.pellagos.game;
        const rect = minimap.canvas.getBoundingClientRect();
        const [{ x, y }] = minimap.party;

        return [rect.left + x, rect.top + y, x < rect.width / 2];
    });

    expect(badge[2], "(west: on the left)").toBe(true);
    await host.mouse.click(badge[0], badge[1]);
    await expect(host.locator("#banner")).toContainText(/Bryn: .*west/, { timeout: 10000 });

    // On the world map: Bryn's pin, with Bryn's name
    await host.keyboard.press("m");
    await host.waitForFunction(() => document.querySelector("#worldmap").open && window.pellagos.worldMap?.drawn?.party?.includes("guest-1"), null, { timeout: 30000, polling: 250 });

    await hostContext.close();
    await guestContext.close();
});

test("a request shared with the party from the journal: in a party, each request has its Share; shared, the other's given it as it stands and told who shared it, their journal saying so; shared again, they're said to have it", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    // (Neither world drawn: the request's shared in the journal and told in the chat)
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // A bounty the host carries, part done, at war with the orcs as a reeve asks for one only in a
    // war (the same in both worlds, the host's and the guest's as it's sent it)
    const { name, home } = await host.evaluate(() => {
        const { game } = window.pellagos;

        return { name: game.host.players.get("player").hero.name, home: { id: game.world.start.id, name: game.world.start.name } };
    });

    await inHostsWorld(
        host,
        guest,
        (town) => {
            const { host: hosting } = window.pellagos.game;

            hosting.war.relations["human|orc"] = { state: "hostile", since: 0 };
            hosting.players
                .get("player")
                .standing.take({ kind: "bounty", title: "Thin their numbers", from: { id: "reeve", name: "Ann Hale", title: "Reeve", town: town.id, townName: town.name, post: "hall" }, given: 0, state: "open", count: 2, key: "orc", target: { realm: "orc", need: 4 }, text: "Bring down 4 of the orcs.", until: 999, reward: { standing: 28, gold: 16 } });
        },
        // (What the host carries is the host's to know: the guest's is sent the war alone)
        () => {
            const { game } = window.pellagos;

            return game.host.war.hostile("human", "orc") && (game.viewed || game.host.players.get("player").standing.requests.some(({ title }) => title === "Thin their numbers"));
        },
        home,
    );

    // Alone, the journal has no Share
    const journal = host.getByRole("dialog", { name: "Journal" });
    const share = journal.getByRole("button", { name: "Share Thin their numbers with your party" });

    await host.keyboard.press("j");
    await expect(journal.locator(".journal-request-title")).toHaveText(["Thin their numbers"]);
    await expect(journal.getByRole("button", { name: "Give up Thin their numbers" })).toBeVisible();
    await expect(share).toHaveCount(0);
    await host.keyboard.press("j");
    await expect(journal).toBeHidden();

    // Asked and joined
    const menu = host.getByRole("dialog", { name: "Party" });
    const asked = guest.getByRole("dialog", { name: /asks you to join their party\./ });

    await host.locator("#partybutton").click();
    await menu.locator('.party-others .party-player[data-id="guest-1"] .party-invite').click();
    await expect(asked).toBeVisible({ timeout: 30000 });
    await asked.getByRole("button", { name: "Accept" }).click();
    await expect(menu.locator('.party-players .party-player[data-id="guest-1"] .party-swatch')).toHaveAttribute("style", /background/, { timeout: 30000 });
    await menu.getByRole("button", { name: "Close" }).click();

    // Shared from the journal: Bryn given it as it stands (2 of 4 felled), and told by whom
    // (Every line each is told is kept as it's said: the banner holds one at a time, and a
    // messenger's coming, said just after, takes the share's place before it's read here. Kept
    // where it's said, app/hud.js `message`, not by watching the banner: two lines said in the
    // same moment leave a watcher only the second)
    for (const page of [host, guest]) {
        await page.evaluate(() => {
            const { hud } = window.pellagos.game;
            const say = hud.message.bind(hud);

            window.told = [];
            hud.message = (text, ...rest) => {
                window.told.push(String(text ?? ""));

                return say(text, ...rest);
            };
        });
    }

    const told = (page, line) => expect.poll(() => page.evaluate((said) => window.told.some((text) => text.includes(said)), line), { timeout: 30000 }).toBe(true);

    await host.keyboard.press("j");
    await share.click();
    await told(host, "Shared with Bryn.");
    await told(guest, `${name} shared a request with you: Thin their numbers.`);

    // (The guest's told of it at once, and what they carry a few steps after: core/summary.js
    // SUMMARY.own)
    for (const page of [host, guest]) {
        await expect
            .poll(() => page.evaluate(() => window.pellagos.game.host.players.get("guest-1").standing.requests.map(({ kind, count, until, shared }) => ({ kind, count, until, shared }))), { timeout: 10000 })
            .toEqual([{ kind: "bounty", count: 2, until: 999, shared: name }]);
    }

    const theirs = guest.getByRole("dialog", { name: "Journal" });

    await guest.keyboard.press("j");
    await expect(theirs.locator(".journal-request-title")).toHaveText(["Thin their numbers"]);
    await expect(theirs.locator(".journal-request-progress")).toContainText(`shared by ${name}`);

    // Shared again: Bryn has it
    await share.click();
    await told(host, "None of your party could take it. Bryn has it already.");
    expect(await guest.evaluate(() => window.pellagos.game.standing.requests.length)).toBe(1);

    await hostContext.close();
    await guestContext.close();
});

test("a duel between two players: asked from the Players tab, the other's asked and says yes, and it begins, the two enemies of each other; yielded from the tab, it's over and they're at peace; with Accept duels off, whoever asks is told they aren't accepting duels and they're shown nothing", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await undrawn(host);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");

    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });

    const code = await invite.locator("#invitecode").textContent();
    const ada = await host.evaluate(() => window.pellagos.game.host.players.get("player").hero.name);

    await invite.getByRole("button", { name: "Back to the game" }).click();
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await undrawn(guest);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    // (Bryn beside the host, in both worlds: a duel's asked of one near)
    await inHostsWorld(
        host,
        guest,
        () => {
            const { battle } = window.pellagos.game.host;
            const [me, bryn] = [battle.actor("player"), battle.actor("guest-1")];
            const [x, y] = [me.square[0] + 2, me.square[1]];

            Object.assign(bryn, { map: me.map, square: [x, y], x: x + 0.5, y: y + 0.5, path: [], order: null, target: null });
        },
        () => {
            const { battle } = window.pellagos.game.host;
            const [me, bryn] = [battle.actor("player"), battle.actor("guest-1")];

            return Boolean(me && bryn) && me.map === bryn.map && Math.abs(me.square[0] - bryn.square[0]) <= 3 && Math.abs(me.square[1] - bryn.square[1]) <= 3;
        },
    );

    // (Every line each is told is kept as it's said: the banner holds one at a time)
    for (const page of [host, guest]) {
        await page.evaluate(() => {
            const banner = document.querySelector("#banner");

            window.told = [];
            new MutationObserver(() => window.told.push(banner.textContent)).observe(banner, { childList: true, characterData: true, subtree: true });
        });
    }

    const told = (page, line) => expect.poll(() => page.evaluate((said) => window.told.some((text) => text.includes(said)), line), { timeout: 30000 }).toBe(true);
    const enemies = (page) => page.evaluate(() => window.pellagos.game.host.battle.hostile(window.pellagos.game.host.battle.actor("player"), window.pellagos.game.host.battle.actor("guest-1")));
    const menu = host.getByRole("dialog", { name: "Party" });
    const asking = menu.locator('.party-everyone-list .party-player[data-id="guest-1"] .party-duel');
    const asked = guest.getByRole("dialog", { name: `${ada} challenges you to a duel.` });

    // Asked from the Players tab; Bryn says yes; it begins, and the two are enemies in both worlds
    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Players" }).click();
    await expect(asking).toHaveText("Duel");
    expect(await enemies(host)).toBe(false);
    await asking.click();
    await told(host, "You challenge Bryn to a duel.");
    await expect(asking).toHaveText("Challenged", { timeout: 30000 });
    await expect(asking).toBeDisabled();
    await expect(asked).toBeVisible({ timeout: 30000 });
    await asked.getByRole("button", { name: "Accept" }).click();
    await told(host, "Your duel with Bryn begins.");
    await told(guest, `Your duel with ${ada} begins.`);
    await expect(asking).toHaveText("Yield", { timeout: 30000 });

    for (const page of [host, guest]) {
        await expect.poll(() => enemies(page), { timeout: 30000 }).toBe(true);
    }

    // Yielded from the tab: over, Bryn's, and they're at peace
    await asking.click();
    await told(host, "You yield the duel to Bryn.");
    await told(guest, `${ada} yields: the duel is yours.`);
    await expect(asking).toHaveText("Duel", { timeout: 30000 });

    for (const page of [host, guest]) {
        await expect.poll(() => enemies(page), { timeout: 30000 }).toBe(false);
    }

    await menu.getByRole("button", { name: "Close" }).click();

    // Bryn turns Accept duels off (Game options, Chat and players): the host's told when they
    // ask, and Bryn's shown nothing
    await expect(guest.locator("#duelswitch")).toBeChecked();
    await guest.locator("#menubutton").click();
    await guest.locator("#optionsbutton").click();
    await guest.locator("#chatbutton").click();
    await guest.locator("label:has(#duelswitch)").click();
    await expect(guest.locator("#duelswitch")).not.toBeChecked();
    await guest.locator("#chatback").click();
    await guest.locator("#optionsback").click();
    await guest.locator("#resumebutton").click();
    await expect.poll(() => host.evaluate(() => window.pellagos.game.host.acceptsDuels("guest-1")), { timeout: 30000 }).toBe(false);

    const before = await guest.evaluate(() => window.told.length);

    await host.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Players" }).click();
    await asking.click();
    await told(host, "This player is not accepting duels.");
    await expect(asking).toHaveText("Duel");
    await host.waitForTimeout(1500);
    await expect(guest.getByRole("dialog", { name: /challenges you to a duel/ })).toHaveCount(0);
    expect(await guest.evaluate(() => window.told.length)).toBe(before);
    expect(await host.evaluate(() => window.pellagos.game.host.challenge("guest-1"))).toBe(null);
    expect(await guest.evaluate(() => JSON.parse(localStorage.getItem("pellagos.settings")).acceptDuels)).toBe(false);

    await hostContext.close();
    await guestContext.close();
});

test("a world opened to others: its guest's sent views and no copy of the world, walks where they tap and is seen walking by the host, and sees the host walk; Classic, the backup, switched on and off again with nobody in, each opens it anew; switched on with a guest in, the next time it's opened", async ({ ownBrowser: browser }) => {
    const hostContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const host = await hostContext.newPage();
    const guest = await guestContext.newPage();

    await cheaply(host, guest);

    for (const page of [host, guest]) {
        page.on("pageerror", (error) => {
            throw error;
        });
    }

    await guest.addInitScript((save) => localStorage.setItem("pellagos.save", JSON.stringify(save)), BRYN);
    await host.goto("/?play&seed=2");
    await playing(host, null, LONGER);
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();

    const invite = host.locator("#invite");
    const classic = invite.locator("#inviteclassic");

    // By views to start with
    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });
    await expect(classic).not.toBeChecked();
    expect(await host.evaluate(() => window.pellagos.together.netcode)).toBe("replicated");

    const codes = [await invite.locator("#invitecode").textContent()];

    // The backup on, with nobody else in it, and off again: opened anew each time, under another
    // code; and kept for this device
    for (const [on, netcode] of [[true, "lockstep"], [false, "replicated"]]) {
        await invite.locator("#inviteclassicoption").click();
        await expect(classic).toBeChecked({ checked: on });
        await expect.poll(() => host.evaluate(() => window.pellagos.together?.netcode ?? null), { timeout: 30000 }).toBe(netcode);
        await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });
        codes.push(await invite.locator("#invitecode").textContent());
        expect(await host.evaluate(() => JSON.parse(localStorage.getItem("pellagos.settings")).classicHosting)).toBe(on);
    }

    const code = codes.at(-1);

    expect(new Set(codes).size).toBe(3);
    expect(await host.evaluate(() => ({ netcode: window.pellagos.game.hosting.session.netcode, views: window.pellagos.game.hosting.views.mode }))).toEqual({ netcode: "replicated", views: "on" });
    await invite.getByRole("button", { name: "Back to the game" }).click();

    // The guest joins by the code, as ever: told how the world's played by its host, and played from views
    await guest.goto(`/?join=${code}`);
    await expect(guest.locator("#join")).toBeVisible({ timeout: 60000 });
    await guest.locator("#join").getByRole("button", { name: "Join", exact: true }).click();
    await playing(guest, null, LONGER);
    await expect(host.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 30000 });

    const has = () =>
        guest.evaluate(() => {
            const { game, together } = window.pellagos;
            const me = game.battle.actor(game.me);

            return { me: game.me, viewed: game.viewed, netcode: together.netcode, frames: together.joining.frames, known: game.battle.actors.length, at: me ? [me.x, me.y] : null, host: game.battle.actor("player") ? [game.battle.actor("player").x, game.battle.actor("player").y] : null };
        });

    await expect.poll(async () => (await has()).frames, { timeout: 60000 }).toBeGreaterThan(20);

    const came = await has();
    const world = await host.evaluate((id) => {
        const { game } = window.pellagos;
        const them = game.battle.actor(id);

        return { all: game.battle.actors.length, them: [them.x, them.y], viewing: game.hosting.session.viewing.size, others: game.others().map(({ name }) => name) };
    }, came.me);

    expect(came).toMatchObject({ viewed: true, netcode: "replicated" });
    expect(world.others).toEqual(["Bryn"]);
    expect(world.viewing).toBe(1);
    // (No copy: only what's near their hero, the host's player with it, where the world has them)
    expect(came.known).toBeLessThan(world.all);
    expect(came.host).not.toBeNull();
    expect(Math.hypot(came.at[0] - world.them[0], came.at[1] - world.them[1])).toBeLessThan(2);

    // The guest taps the ground and walks: seen going in the host's world
    await guest.evaluate(() => {
        const { game } = window.pellagos;
        const me = game.battle.actor(game.me);

        game.mapTap({ x: me.x + 6, z: me.y + 2, reach: 0, run: true });
    });
    await expect.poll(() => host.evaluate(({ id, from }) => Math.hypot(window.pellagos.game.battle.actor(id).x - from[0], window.pellagos.game.battle.actor(id).y - from[1]), { id: came.me, from: world.them }), { timeout: 60000 }).toBeGreaterThan(4);
    await expect.poll(async () => Math.hypot((await has()).at[0] - came.at[0], (await has()).at[1] - came.at[1]), { timeout: 60000 }).toBeGreaterThan(4);

    // And the host walks: seen going in the guest's
    await host.evaluate(() => {
        const { game } = window.pellagos;
        const me = game.battle.actor(game.me);

        game.host.command(game.me, { type: "move", to: [me.square[0] - 6, me.square[1] + 1], run: true });
    });
    await expect.poll(async () => Math.hypot((await has()).host[0] - came.host[0], (await has()).host[1] - came.host[1]), { timeout: 60000 }).toBeGreaterThan(4);
    expect((await has()).frames).toBeGreaterThan(came.frames + 10);

    // Classic switched on with the guest in: for the next time, said so, and nothing changes now
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();
    await expect(invite.locator("#invitecode")).toHaveText(code);
    await invite.locator("#inviteclassicoption").click();
    await expect(classic).toBeChecked();
    await expect(invite.locator("#inviteclassicnote")).toContainText("the next time");
    await expect(invite.locator("#invitecode")).toHaveText(code);
    expect(await host.evaluate(() => window.pellagos.together.netcode)).toBe("replicated");

    // Closed and opened again: Classic
    await invite.getByRole("button", { name: "Close the world to others" }).click();
    await host.locator("#menubutton").click();
    await host.locator("#invitebutton").click();
    await expect(invite.locator("#invitecode")).toHaveText(/^[A-Z]{4}$/, { timeout: 15000 });
    await expect(classic).toBeChecked();
    expect(await host.evaluate(() => ({ netcode: window.pellagos.together.netcode, views: window.pellagos.game.hosting.views.mode }))).toEqual({ netcode: "lockstep", views: "off" });

    await hostContext.close();
    await guestContext.close();
});
