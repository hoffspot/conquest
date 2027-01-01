import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NET_VERSION, SPEAKS } from "../client/js/core/netplay.js";
import { WorldServer } from "../server/world-server.js";
import { expect, keeping, playing, test } from "./fixtures.js";

// Worlds on a world server, from the game (generated/world_server_plan.md §15 S3), in two browsers
// at once, both playing the game as the server itself serves it: one player adds the server by its
// address, makes a world with the key the server printed, goes in as a new hero, and makes an
// invite link from the World panel; another follows the link, goes in as a new hero of their own,
// and both are in the world; they leave, and the world stops and is set aside, its time just where
// it stopped; the second comes back from the Worlds screen to the same hero. And a server that
// proves to be another than the one pinned is sent no key. And getting people in (docs/SERVER.md):
// a newcomer with no character follows a world's invite link, makes one for it, and goes straight
// in; the server's own address shows its worlds on the title, one open to anyone joined with a tap.
// And a crash in a world on the server: its debug log sent there as the player comes back in.

// (Two worlds drawn at once, without a GPU: more than the usual time; these tests one after the
// other, never side by side)
test.setTimeout(660000);
test.describe.configure({ mode: "default" });

// Short codes hashed cheaply (the server's own cost is for a Mac, not a test)
const CHEAP = Object.freeze({ N: 2 ** 10, r: 8, p: 1, length: 32, maxmem: 32 * 1024 * 1024 });

const save = (name, race, weapon) => ({
    version: 1,
    seed: 777,
    created: "2026-10-13T12:00:00.000Z",
    hero: {
        name,
        weapon,
        race,
        parts: [],
        shape: { macro: { gender: 0.5, muscle: 0.5, weight: 0.4, height: 0.5, bust: 0.4, african: 0.2, asian: 0.2, caucasian: 0.6 }, details: {} },
        look: { skin: { tone: "#d9b394" }, eyes: { iris: "#5a7a3a" }, hair: { style: "short", beard: "none", colour: "#3a2a1a" } },
    },
});

let server;
let folder;
let base;

test.beforeAll(async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-e2e-worlds-"));
    // (Its Wi-Fi this computer's loopback: the invite links it makes, closed to the internet, are to it)
    server = await WorldServer.open(folder, { cost: CHEAP, awake: () => ({ stop() {} }), interfaces: { lo: [{ address: "127.0.0.1", family: "IPv4", internal: false }] } });
    await server.settings.change({ setAsideMinutes: 0 });
    await server.listen(0, "127.0.0.1");
    base = `http://127.0.0.1:${server.port}`;
});

// (One server for them all, and its title shows three worlds: each test's are taken off its list after)
test.afterEach(async () => {
    for (const stored of server.worlds.values()) {
        await stored.writeMeta({ settings: { ...stored.meta.settings, listed: false, open: false, public: false } });
    }
});

test.afterAll(async () => {
    await server?.close();
    await rm(folder, { recursive: true, force: true });
});

// Drawn cheaply (two worlds at once in software), a character kept already, and errors thrown
async function ready(page, character) {
    await page.addInitScript(
        ({ settings, character }) => {
            localStorage.setItem("pellagos.settings", JSON.stringify(settings));

            if (character && !localStorage.getItem("pellagos.characters")) {
                localStorage.setItem("pellagos.save", JSON.stringify(character));
            }
        },
        { settings: { quality: "low", renderScale: 0.5, shadows: false }, character },
    );
    page.on("pageerror", (error) => {
        throw error;
    });
}

// (A world on a server, made ready there and sent: given longer than one on the device to be
// playing; and not drawn once it is: what's looked at here is who's let into which world, as whom,
// in the menus and on the server)
const LONGER = { timeout: 180000, drawn: false };

// A new character made in the character maker, as `name`, for the world called `world`
async function makeNew(page, name, world) {
    await expect(page.locator("#createtitle")).toHaveText(`Your character for ${world}`, { timeout: 60000 });
    await page.getByRole("button", { name: "Next: weapon" }).click();
    await page.getByRole("button", { name: "Next: name" }).click();
    await page.locator("#nameinput").fill(name);
    await page.getByRole("button", { name: "Begin" }).click();
}

// The world's life on the server, and its clock
const lifeOf = (world) => server.registry.lifeOf(world);

test("a world made on a server and shared by an invite link: both play in it, leave, and it waits; the second comes back to the same hero", async ({ ownBrowser: browser }) => {
    const ownerContext = await browser.newContext();
    const guestContext = await browser.newContext();
    const owner = await ownerContext.newPage();
    const guest = await guestContext.newPage();

    await ready(owner, save("Brand", "human", "sword"));
    await ready(guest, save("Syl", "elf", "bow"));

    // The owner hosts on the server (the game opened from it knows it: Multiplayer, Host on a
    // Server), making a world with the server's admin key; given its invite link, goes in
    await owner.goto(`${base}/`);
    await owner.locator("#multiplayerbutton").click();
    await owner.locator("#mphostserver").click();

    const host = owner.locator("#hostserver");
    const choice = host.locator(`#hostserverlist li[data-server="127.0.0.1:${server.port}"]`);

    await expect(choice).toContainText("Makes worlds for those with a creator key", { timeout: 30000 });
    await choice.getByRole("button").click();
    await host.locator("#hostserverkey").fill(server.adminKey);
    await host.locator("#hostservername").fill("Thornwick");
    await host.locator("#hostservercharacters").selectOption("own");
    await host.getByRole("button", { name: "Make the world" }).click();
    await expect(host.locator("#hostserverdonenote")).toContainText("Thornwick is on", { timeout: 60000 });
    await expect(host.locator("#hostserverlink")).toHaveText(/#server=.*&world=[a-z0-9]{10}&key=/);
    await host.getByRole("button", { name: "Go in" }).click();

    const ask = owner.locator("#worldask");

    // (A world whose characters are its own, and the owner's first time in: a new one, made in the character maker)
    await expect(ask.locator("#worldasktitle")).toHaveText("Who goes into Thornwick?", { timeout: 60000 });
    await expect(ask).toBeVisible();
    await expect(ask.locator("#worldasknote")).toHaveText("Characters in Thornwick are Thornwick's own, made there. This is your first time in.");
    await ask.getByRole("button", { name: /A new character/ }).click();
    await makeNew(owner, "Brand", "Thornwick");
    await playing(owner, null, LONGER);

    const world = [...server.worlds.keys()][0];
    const ownerId = await owner.evaluate(() => window.pellagos.game.me);

    expect(ownerId).toMatch(/^[0-9A-Z]{10}\.1$/);
    expect(server.metaOf(world).name).toBe("Thornwick");

    // The server's pinned: the owner's game knows its id
    expect(await owner.evaluate((key) => JSON.parse(localStorage.getItem("pellagos.servers")).servers.find((one) => one.key === key).id, `127.0.0.1:${server.port}`)).toBe(server.identity.id);

    // The World panel from the party menu too, playing alone (its World button), and back to the
    // game from it; the world held for no one while it's open
    const party = owner.getByRole("dialog", { name: "Party" });
    const panel = owner.locator("#worldpanel");

    await owner.locator("#partybutton").click();
    await expect(party).toBeVisible();
    await expect(party.getByRole("tab", { name: "Players" })).toBeHidden();
    await party.getByRole("button", { name: "World" }).click();
    await expect(panel).toBeVisible();
    await expect(party).toBeHidden();
    await expect(panel.locator("#worldpaneltitle")).toHaveText("Thornwick");
    await expect(panel.locator("#worldpanelpeople li")).toHaveText(["Brand(you)"]);
    await panel.getByRole("button", { name: "Back to the game" }).click();
    await expect(panel).toBeHidden();
    expect(await owner.evaluate(() => window.pellagos.game.running)).toBe(true);

    // An invite link from the World panel
    await owner.locator("#menubutton").click();
    await owner.locator("#worldbutton").click();
    await expect(panel.locator("#worldpaneltitle")).toHaveText("Thornwick");
    await panel.getByRole("button", { name: "Invite link" }).click();
    await expect(panel.locator("#worldpanelinvitelink")).toBeVisible({ timeout: 30000 });
    await expect(panel.locator("#worldpanelqr")).toHaveAttribute("src", /^data:image\/gif;base64,/);
    await expect(panel.locator("#worldpanelwhere")).toContainText("It works only on the server's own Wi-Fi");

    const link = await panel.locator("#worldpanelinvitelink").getAttribute("href");

    expect(link.startsWith(`http://127.0.0.1:${server.port}/#server=127.0.0.1%3A${server.port}`)).toBe(true);
    expect(link).toContain(`id=${server.identity.id}`);
    await panel.getByRole("button", { name: "Back to the game" }).click();

    // The guest follows the link: straight to choosing a hero (the key's never in their address bar)
    await guest.goto(link);
    await expect(guest.locator("#worldask #worldasktitle")).toHaveText("Who goes into Thornwick?", { timeout: 60000 });
    await expect(guest.locator("#worldask")).toBeVisible();
    expect(guest.url()).not.toContain("key=");
    await guest.locator("#worldask").getByRole("button", { name: /A new character/ }).click();
    await makeNew(guest, "Syl", "Thornwick");
    await playing(guest, null, LONGER);

    const guestId = await guest.evaluate(() => window.pellagos.game.me);

    expect(guestId).toMatch(/^[0-9A-Z]{10}\.1$/);
    expect(guestId).not.toBe(ownerId);

    // Both in the world, in each other's copy
    await expect.poll(() => owner.evaluate(() => window.pellagos.game.others().map(({ name }) => name)), { timeout: 60000 }).toEqual(["Syl"]);
    await expect.poll(() => lifeOf(world).state?.running, { timeout: 60000 }).toBe(true);

    // (The guest sets their Action Bar, puts a marker on the map, turns auto-snag on and the
    // battle cam off: their own, kept with their hero by the world, core/host.js OWN)
    const quick = ["stun", "burn", null, null, null, null];
    const flip = (page, switches) =>
        page.evaluate((switches) => {
            for (const [id, on] of switches) {
                const box = document.querySelector(id);

                box.checked = on;
                box.dispatchEvent(new Event("change"));
            }
        }, switches);

    await guest.evaluate((quick) => {
        window.pellagos.game.setQuick(quick);
        window.pellagos.game.addMarker([40, -12], { icon: "camp", words: "home" });
    }, quick);
    await flip(guest, [
        ["#snagswitch", true],
        ["#battlecamswitch", false],
    ]);

    // Both leave: the world stops, and is set aside (stored), its clock where it stopped
    for (const page of [guest, owner]) {
        await page.locator("#menubutton").click();
        await page.locator("#quitbutton").click();
        await expect(page.locator("#title")).toBeVisible();
    }

    await expect.poll(() => lifeOf(world).life, { timeout: 60000 }).toBe("stored");

    // (Their settings as another device or browser would have them, before they come back)
    await flip(guest, [
        ["#snagswitch", false],
        ["#battlecamswitch", true],
    ]);

    // The guest comes back from Multiplayer, Join a World Hosted on a Server: the world they hold a ticket for, and their hero kept there
    await guest.locator("#multiplayerbutton").click();
    await guest.locator("#mpjoinserver").click();

    const theirs = guest.locator(`#worlds li[data-world="${world}"]`);

    await expect(theirs).toContainText("Thornwick", { timeout: 30000 });
    await theirs.getByRole("button").click();

    const choose = guest.locator("#worldask");

    await expect(choose.locator("#worldasktitle")).toHaveText("Who goes into Thornwick?", { timeout: 60000 });
    await expect(choose).toBeVisible();
    await choose.getByRole("button", { name: /^Syl/ }).click();
    await playing(guest, null, LONGER);
    expect(await guest.evaluate(() => window.pellagos.game.me)).toBe(guestId);

    // (Their Action Bar, marker and settings as they left them: the settings this device's again)
    expect(await guest.evaluate(() => window.pellagos.game.wheels.quick)).toEqual(quick);
    expect(await guest.evaluate(() => [window.pellagos.game.autoSnag, window.pellagos.game.cameraSettings.battle])).toEqual([true, false]);
    await expect(guest.locator("#snagswitch")).toBeChecked();
    await expect(guest.locator("#battlecamswitch")).not.toBeChecked();
    expect(await guest.evaluate(() => window.pellagos.game.markerView().map(({ x, z, icon, words }) => ({ x, z, icon, words })))).toEqual([{ x: 40, z: -12, icon: "camp", words: "home" }]);

    await ownerContext.close();
    await guestContext.close();
});

test("a world that takes copies: a character on this device copied in once, told first what a copy is, and one from a file, told what was changed; each the world's own, never taken home; a world whose characters are its own: one made there taken home, out of it for good", async ({ page }) => {
    await ready(page, save("Ada", "human", "sword"));

    // (A world that takes copies and one whose characters are its own, their keys held by the game)
    const copies = await server.createWorld({ name: "Fernhollow", seed: 31, race: "human", characters: "copies" });
    const own = await server.createWorld({ name: "Ownby", seed: 33, race: "human", characters: "own" });
    const key = `127.0.0.1:${server.port}`;
    const created = "2025-05-05T05:05:05.000Z";
    const file = {
        format: "pellagos.character.1",
        characters: [
            {
                kind: "pellagos-solo-world",
                version: 1,
                saveVersion: 2,
                save: { version: 2, id: "oldbram1", hero: save("Old Bram", "human", "sword").hero, seed: 5, created, played: created },
                progress: { created, seed: 5, format: 2, skills: { blade: 80 }, gold: 41, pack: [{ id: "potion", count: 1 }, { id: "oldBlade", count: 1 }], gear: { mainHand: { id: "sword" } } },
            },
        ],
    };

    await page.addInitScript(
        ({ key, port, id, worlds }) => localStorage.setItem("pellagos.servers", JSON.stringify({ version: 1, servers: [{ key, host: "127.0.0.1", port, secure: false, id, name: null, seen: null, worlds }] })),
        { key, port: server.port, id: server.identity.id, worlds: { [copies.world]: { name: "Fernhollow", key: copies.playerKey }, [own.world]: { name: "Ownby", key: own.playerKey } } },
    );
    await page.goto(`${base}/`);

    const ask = page.locator("#worldask");
    const into = async (world, name) => {
        await page.locator("#multiplayerbutton").click();
        await page.locator("#mpjoinserver").click();
        await page.locator(`#worlds li[data-world="${world}"]`).getByRole("button").click();
        await expect(ask.locator("#worldasktitle")).toHaveText(`Who goes into ${name}?`, { timeout: 60000 });
    };
    const quit = async () => {
        await page.locator("#menubutton").click();
        await page.locator("#quitbutton").click();
        await expect(page.locator("#title")).toBeVisible();
    };
    // (Ada's own id, once the game's moved her under an id of her own and given her one)
    await expect.poll(() => page.evaluate(() => localStorage.getItem("pellagos.characters")), { timeout: 60000 }).not.toBeNull();

    const ada = await page.evaluate(() => JSON.parse(localStorage.getItem(`pellagos.${JSON.parse(localStorage.getItem("pellagos.characters")).ids[0]}.save`)).hero.guid);

    // One from a file copied in, told first what a copy is and what couldn't come
    await into(copies.world, "Fernhollow");
    await expect(ask.locator("#worldasknote")).toContainText("Fernhollow keeps a copy of each character brought in, once each.");

    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), ask.getByRole("button", { name: /^Copy one from a file/ }).click()]);

    await chooser.setFiles({ name: "Old Bram.pellagos-character", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
    await expect(ask.locator("#worldasktitle")).toHaveText("Copy Old Bram into Fernhollow?");
    await expect(ask.locator("#worldasknote")).toHaveText("A copy of Old Bram comes into Fernhollow and stays there, Fernhollow's own: it can't be taken out again. Changed to suit this version of the game: 1 thing the game no longer has: old blade.");
    await ask.getByRole("button", { name: "Copy Old Bram in" }).click();
    await playing(page, null, LONGER);
    expect(await page.evaluate(() => document.querySelector("#playerplate .name").textContent)).toBe("Old Bram");

    const [player] = (await page.evaluate(() => window.pellagos.game.me)).split(".");

    await quit();
    await expect.poll(async () => (await server.worlds.get(copies.world).heroes.list(player)).map(({ name }) => name), { timeout: 60000 }).toEqual(["Old Bram"]);

    // Ada, on this device, copied in: asked first, told what a copy is
    await into(copies.world, "Fernhollow");
    await expect(ask.getByRole("button", { name: /^Old Bram · Fernhollow's copy/ })).toBeVisible();
    await expect(ask.getByRole("button", { name: /^Take one home/ })).toHaveCount(0);
    await ask.getByRole("button", { name: /^Copy Ada in/ }).click();
    await expect(ask.locator("#worldasktitle")).toHaveText("Copy Ada into Fernhollow?");
    await expect(ask.locator("#worldasknote")).toContainText(`Ada on this device carries on as they are: nothing the copy does in Fernhollow comes back to them, and the copy can't be taken out again.`);
    await ask.getByRole("button", { name: "Copy Ada in" }).click();
    await playing(page, null, LONGER);
    expect(await page.evaluate(() => document.querySelector("#playerplate .name").textContent)).toBe("Ada");
    await quit();
    await expect.poll(async () => (await server.worlds.get(copies.world).heroes.list(player)).map(({ name, origin }) => [name, origin === ada]), { timeout: 60000 }).toEqual([["Old Bram", false], ["Ada", true]]);

    // Copied once: said so, not offered again
    await into(copies.world, "Fernhollow");
    await expect(ask.getByRole("button", { name: /^Ada · Fernhollow's copy/ })).toBeVisible();
    await expect(ask.getByRole("button", { name: /^Ada: copied in already/ })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(ask).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page.locator("#worlds")).toBeHidden();
    // (Back to Multiplayer, open under it: closed too)
    await expect(page.locator("#multiplayer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#multiplayer")).toBeHidden();

    // A world whose characters are its own: a new one, made in the character maker, and straight in
    // as them (kept on this device too, as any made here)
    await into(own.world, "Ownby");
    await ask.getByRole("button", { name: /^A new character/ }).click();
    await makeNew(page, "Una", "Ownby");
    await playing(page, null, LONGER);

    const [ownPlayer] = (await page.evaluate(() => window.pellagos.game.me)).split(".");

    await quit();
    await expect.poll(async () => (await server.worlds.get(own.world).heroes.list(ownPlayer)).map(({ name }) => name), { timeout: 60000 }).toEqual(["Una"]);

    // Taken home: asked first, out of Ownby for good, a character of their own on this device
    await into(own.world, "Ownby");
    await ask.getByRole("button", { name: /^Take one home/ }).click();
    await expect(ask.locator("#worldasktitle")).toHaveText("Take which character home?");
    await ask.getByRole("button", { name: /^Una/ }).click();
    await expect(ask.locator("#worldasktitle")).toHaveText("Take Una home?");
    await expect(ask.locator("#worldasknote")).toHaveText("Una will leave Ownby for good and be kept on this device instead. A copy of Ownby as it is now comes with them, as one of the worlds on this device. This can't be undone.");
    await ask.getByRole("button", { name: "Take Una home" }).click();

    const imported = page.locator("#imported");

    await expect(imported.locator("#importednote")).toHaveText("One character is now among the characters on this device.");
    await imported.getByRole("button", { name: "OK" }).click();

    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("pellagos.characters")).ids.map((id) => JSON.parse(localStorage.getItem(`pellagos.${id}.save`))).map(({ hero, seed }) => [hero.name, seed, hero.guid]));

    // (Ada; Una as she was made here, in a land of her own; and the Una of Ownby's, in its)
    expect(kept.map(([name]) => name).sort()).toEqual(["Ada", "Una", "Una"]);
    expect(kept.filter(([, seed]) => seed === 33 || seed === 777).map(([name, seed]) => [name, seed]).sort()).toEqual([["Ada", 777], ["Una", 33]]);
    expect(new Set(kept.map(([, , guid]) => guid)).size).toBe(3);
    expect(await server.worlds.get(own.world).heroes.list(ownPlayer)).toEqual([]);
});

test("a world on this device brought to a server (Host on a Server, a world from this device) with a character who's been in it: told what comes with it; refused a key that makes no worlds; then a world of the server's, in its land, its invite link given, its owner going in as that character; deleted by its owner from the World panel, its name typed", async ({ page }) => {
    await ready(page, save("Wren", "human", "sword"));

    const before = server.worlds.size;

    await page.goto(`${base}/`);
    await page.locator("#multiplayerbutton").click();
    await page.locator("#mphostserver").click();

    // The server chosen (the game opened from it knows it), and a world from this device: each
    // with who's been in it, and what comes with it
    const host = page.locator("#hostserver");
    const choice = host.locator(`#hostserverlist li[data-server="127.0.0.1:${server.port}"]`);

    await expect(choice).toContainText("Makes worlds for those with a creator key", { timeout: 30000 });
    await choice.getByRole("button").click();
    await host.getByRole("radio", { name: "A world from this device" }).click();
    await expect(host.getByRole("radio", { name: "A world from this device" })).toHaveAttribute("aria-checked", "true");
    await expect(host.locator("#hostserverwhich option")).toHaveText([/^Wren's world, as Wren/]);
    await expect(host.locator(".world-help")).toContainText("a copy of the character with it, kept there as your first character");
    await expect(host.locator("#hostservername")).toHaveValue("Wren's world");

    // The key that makes worlds: one that doesn't, refused, saying which will
    await host.locator("#hostserverkey").fill("NOT-A-KEY");
    await host.getByRole("button", { name: "Bring it to the server" }).click();
    await expect(host.locator("#hostserverstatus")).toContainText("That key doesn't make worlds on");
    expect(server.worlds.size).toBe(before);

    await host.locator("#hostserverkey").fill(server.adminKey);
    await host.locator("#hostservername").fill("Wren's Vale");
    await host.getByRole("button", { name: "Bring it to the server" }).click();

    // Brought: said what came of it, its invite link given, and in, as its owner, to Wren
    await expect(host.locator("#hostserverdonenote")).toContainText("Wren's Vale is on", { timeout: 120000 });
    await expect(host.locator("#hostserverdonenote")).toContainText("you're its owner. Wren's Vale came with its land");
    await expect(host.locator("#hostserverdonenote")).toContainText("Wren is kept there for you.");
    await expect(host.locator("#hostserverlink")).toHaveText(/#server=.*&world=[a-z0-9]{10}&key=/);

    const world = [...server.worlds.keys()].find((id) => server.metaOf(id).name === "Wren's Vale");

    expect(server.metaOf(world)).toMatchObject({ seed: 777, race: "human", heroes: "kept" });
    await host.getByRole("button", { name: "Go in" }).click();

    const ask = page.locator("#worldask");

    await expect(ask.locator("#worldasktitle")).toHaveText("Who goes into Wren's Vale?", { timeout: 60000 });
    // (A copy of theirs, the world's own: their Wren stays on this device as they are)
    await expect(ask.getByRole("button", { name: /^Wren · Wren's Vale's copy/ })).toBeVisible();
    await expect(ask.getByRole("button", { name: /^Take one home/ })).toHaveCount(0);
    await ask.getByRole("button", { name: /^Wren/ }).click();
    await playing(page, null, LONGER);
    expect(await page.evaluate(() => document.querySelector("#playerplate .name").textContent)).toBe("Wren");

    const [player, slot] = (await page.evaluate(() => window.pellagos.game.me)).split(".");

    expect(slot).toBe("1");
    expect(server.access.world(world).player(player).role).toBe("owner");

    // Done with it: its owner deletes it from the World panel, told first what goes with it; a
    // name not its own refused, and then its name typed
    await page.locator("#menubutton").click();
    await page.locator("#worldbutton").click();

    const panel = page.locator("#worldpanel");

    await expect(panel.locator("#worldpaneldeleting")).toBeVisible();
    await expect(panel.locator("#worldpaneldeletenote")).toContainText("Wren's Vale goes from");
    await expect(panel.locator("#worldpaneldeletenote")).toContainText("its land, its war and the heroes it keeps gone with it");
    await panel.getByRole("button", { name: "Delete this world…" }).click();
    await panel.locator("#worldpaneldeletename").fill("Wren's Val");
    await panel.getByRole("button", { name: "Delete it for good" }).click();
    await expect(panel.locator("#worldpanelstatus")).toHaveText("That isn't its name: type “Wren's Vale” exactly.");
    expect(server.worlds.has(world)).toBe(true);
    await panel.locator("#worldpaneldeletename").fill("Wren's Vale");
    await panel.getByRole("button", { name: "Delete it for good" }).click();
    await expect(page.locator("#titlenote")).toHaveText("Wren's Vale was deleted. The server keeps a backup of it, for its owner.", { timeout: 30000 });
    expect(server.worlds.has(world)).toBe(false);
    expect(await page.evaluate(({ key, id }) => JSON.parse(localStorage.getItem("pellagos.servers")).servers.find((one) => one.key === key).worlds[id] ?? null, { key: `127.0.0.1:${server.port}`, id: world })).toBeNull();
});

test("a server that proves to be another than the one pinned is sent no key", async ({ page }) => {
    await ready(page, save("Brand", "human", "sword"));

    // (A world made, and its key held by a game that pinned another server at that address)
    const made = await server.createWorld({ name: "Ashby", seed: 3, race: "human" });
    const key = `127.0.0.1:${server.port}`;

    await page.addInitScript(
        ({ key, port, world, playerKey }) =>
            localStorage.setItem(
                "pellagos.servers",
                JSON.stringify({ version: 1, servers: [{ key, host: "127.0.0.1", port, secure: false, id: "AAAAA-AAAAA-AAAAA-AAAAA-AAAAA", name: null, seen: null, worlds: { [world]: { name: "Ashby", key: playerKey } } }] }),
            ),
        { key, port: server.port, world: made.world, playerKey: made.playerKey },
    );

    const asked = [];

    page.on("request", (request) => {
        if (/\/api\/v1\/(enter|codes)/.test(request.url())) {
            asked.push(request.url());
        }
    });

    await page.goto(`${base}/`);
    await page.locator("#multiplayerbutton").click();
    await page.locator("#mpjoinserver").click();

    const theirs = page.locator(`#worlds li[data-world="${made.world}"]`);

    await expect(theirs).toContainText("Ashby", { timeout: 30000 });
    await theirs.getByRole("button").click();
    await expect(page.locator("#worldsstatus")).toContainText("This isn't the server you played on before", { timeout: 30000 });
    expect(asked).toEqual([]);
    expect(await page.evaluate((key) => JSON.parse(localStorage.getItem("pellagos.servers")).servers.find((one) => one.key === key).id, key)).toBe("AAAAA-AAAAA-AAAAA-AAAAA-AAAAA");
});

test("a newcomer with no character follows a world's invite link: makes a character, told it's for that world, and goes straight in", async ({ page }) => {
    await ready(page, null);

    const made = await server.createWorld({ name: "Brackenmoor", seed: 41, race: "human", heroes: "kept" });
    const { link } = await server.manage.invite(made.world);

    // (The game opened from the link: their character made first, for the world, with nothing to choose)
    await page.goto(link);
    await expect(page.locator("#createtitle")).toHaveText("Your character for Brackenmoor", { timeout: 60000 });
    await expect(page.locator("#worldask")).toBeHidden();
    await page.getByRole("button", { name: "Next: weapon" }).click();
    await page.getByRole("button", { name: "Next: name" }).click();
    await page.locator("#nameinput").fill("Wren");
    await page.getByRole("button", { name: "Begin" }).click();

    // (Straight in: never asked who goes in)
    await playing(page, null, LONGER);
    expect(await page.evaluate(() => window.pellagos.game.hero.name)).toBe("Wren");
    expect(server.access.world(made.world).players().map(({ role }) => role)).toEqual(["player"]);
});

test("the title of a game from a world server: its worlds over the menu, theirs first and three at most, the first the main button; one tapped goes straight to who goes in, and Back to the title; the rest a button away, on Join a World Hosted on a Server, this server first and the invite link's box under the worlds", async ({ page }) => {
    await ready(page, save("Ivo", "human", "sword"));

    // (Another server known before this one, by an address nothing answers at)
    const others = [{ key: "10.255.255.1:8480", host: "10.255.255.1", port: 8480, secure: false, name: "Elsewhere", seen: null, worlds: {} }];

    await page.addInitScript((servers) => localStorage.getItem("pellagos.servers") ?? localStorage.setItem("pellagos.servers", JSON.stringify({ version: 1, servers })), others);

    const primary = page.locator("#title .primary:visible");
    const cards = page.locator("#titleworlds li[data-world]");
    // (What's over what on the title: each one's top, down the card)
    const order = (...ids) => page.evaluate((ids) => ids.map((id) => [id, document.querySelector(id).getBoundingClientRect().top]).sort((a, b) => a[1] - b[1]).map(([id]) => id), ids);

    // None to go into: said under the menu, and Continue the main button, as from anywhere else
    await page.goto(`${base}/`);
    await expect(page.locator("#titleservernote")).toContainText("None of its worlds is open to everyone", { timeout: 60000 });
    await expect(page.locator("#titleworldsmore")).toBeHidden();
    expect(await order("#titlemenu", "#titleserver")).toEqual(["#titlemenu", "#titleserver"]);
    await expect(primary).toHaveText(["Continue as Ivo"]);
    await expect(page.locator("#continuebutton")).toBeFocused();

    // Two: over the menu, the first of them the main button
    const names = ["Ashcombe", "Birchmoor", "Coldwell", "Dunmere"];
    const made = [];

    for (const name of names.slice(0, 2)) {
        made.push(await server.createWorld({ name, seed: 43, race: "human", characters: "own", settings: { open: true } }));
    }

    await page.goto(`${base}/`);
    await expect(cards).toHaveCount(2, { timeout: 60000 });
    expect(await order("#titlemenu", "#titleserver")).toEqual(["#titleserver", "#titlemenu"]);
    await expect(primary).toHaveCount(1);
    await expect(primary).toContainText("Ashcombe");
    await expect(primary).toBeFocused();
    await expect(page.locator("#titleworldsmore")).toBeHidden();

    // On a phone, where the card's longer than there's room for: its top shown, the language and the
    // server's name over its worlds, though the first of them has the focus
    const size = page.viewportSize();
    const shown = (id) => page.evaluate((id) => {
        const [card, at] = [document.querySelector("#title .card").getBoundingClientRect(), document.querySelector(id).getBoundingClientRect()];

        return at.top >= card.top && at.bottom <= card.bottom;
    }, id);

    await page.setViewportSize({ width: 402, height: 620 });
    await page.goto(`${base}/`);
    await expect(cards).toHaveCount(2, { timeout: 60000 });
    await expect(primary).toBeFocused();
    expect(await page.evaluate(() => (({ scrollHeight, clientHeight }) => scrollHeight > clientHeight)(document.querySelector("#title .card"))), "more than there's room for").toBe(true);
    expect(await shown("#titleservername"), "the server's name").toBe(true);
    expect(await shown("#titlelanguage"), "the language").toBe(true);
    expect(await shown("#continuebutton"), "Continue, further down than there's room for").toBe(false);

    // (And come back to, the worlds there already: from making a character, given up)
    await page.locator("#newbutton").click();
    await expect(page.locator("#create")).toBeVisible({ timeout: 60000 });
    await page.locator("#createback").click();
    await expect(page.locator("#title")).toBeVisible();
    await expect(primary).toBeFocused({ timeout: 30000 });
    expect(await shown("#titleservername"), "the server's name, come back to").toBe(true);
    expect(await shown("#titlelanguage"), "the language, come back to").toBe(true);
    await page.setViewportSize(size);

    // Enter: straight to who goes in, no list of worlds between; Back, the title again
    const ask = page.locator("#worldask");

    await page.keyboard.press("Enter");
    await expect(ask.locator("#worldasktitle")).toHaveText("Who goes into Ashcombe?", { timeout: 60000 });
    await expect(page.locator("#worlds")).toBeHidden();
    await ask.getByRole("button", { name: "Back" }).click();
    await expect(ask).toBeHidden();
    await expect(page.locator("#worlds")).toBeHidden();
    await expect(page.locator("#title")).toBeVisible();

    // Given up before the server's answered: nothing's asked once it does
    let answer;
    const held = new Promise((resolve) => (answer = resolve));

    await page.route(`${base}/api/v1/enter`, async (route) => {
        await held;
        await route.continue();
    });
    await cards.nth(1).getByRole("button").click();
    await expect(ask.locator("#worldasktitle")).toHaveText("Into Birchmoor");
    await expect(ask.locator("#worldaskstatus")).toHaveText("Asking the server…");
    await page.keyboard.press("Escape");
    await expect(ask).toBeHidden();

    const answered = page.waitForResponse(`${base}/api/v1/enter`);

    answer();
    await (await answered).finished();
    await page.waitForTimeout(500);
    await expect(ask).toBeHidden();
    await page.unroute(`${base}/api/v1/enter`);

    // Four, the last of them one they've been in: three shown, theirs first, and a button for them all
    for (const name of names.slice(2)) {
        made.push(await server.createWorld({ name, seed: 43, race: "human", characters: "own", settings: { open: true } }));
    }

    await page.evaluate(
        ({ key, world, playerKey }) => {
            const kept = JSON.parse(localStorage.getItem("pellagos.servers"));

            kept.servers.find((one) => one.key === key).worlds = { [world]: { name: "Dunmere", key: playerKey } };
            localStorage.setItem("pellagos.servers", JSON.stringify(kept));
        },
        { key: `127.0.0.1:${server.port}`, world: made[3].world, playerKey: made[3].playerKey },
    );
    await page.goto(`${base}/`);
    await expect(cards).toHaveCount(3, { timeout: 60000 });
    await expect(cards.first()).toContainText("Dunmere");
    await expect(primary).toContainText("Dunmere");
    await expect(page.locator("#titleworldsmore")).toHaveText(/^All 4 worlds on /);
    await page.locator("#titleworldsmore").click();

    // All of them on Join a World Hosted on a Server: this server and its worlds first, then the
    // others known, and the invite link's box under them
    const list = page.locator("#worldslist");

    await expect(list.locator("li[data-world]")).toHaveCount(4, { timeout: 30000 });
    await expect(list.locator("li").first()).toHaveAttribute("data-server", `127.0.0.1:${server.port}`);
    await expect(list.locator('li[data-server="10.255.255.1:8480"]')).toBeAttached();
    expect(await list.locator("li").evaluateAll((rows) => rows.slice(1, 5).map((row) => Boolean(row.dataset.world)))).toEqual([true, true, true, true]);
    expect(await order("#worldslist", "#worldswho", "#worldsaddform", "#worldsback")).toEqual(["#worldslist", "#worldswho", "#worldsaddform", "#worldsback"]);
    await expect(page.locator("#worldsaddress")).not.toBeFocused();
});

test("the server's own address shows its worlds on the title: one open to anyone joined with a tap, no key or link, choosing which of theirs visits it; its play socket speaks bytes, 1,500 echoed whole", async ({ page }) => {
    await ready(page, save("Ivo", "human", "sword"));

    const made = await server.createWorld({ name: "Openfield", seed: 43, race: "human", heroes: "brought", settings: { open: true } });

    await page.goto(`${base}/`);

    const door = page.locator("#titleserver");
    const row = door.locator(`li[data-world="${made.world}"]`);

    await expect(door).toBeVisible({ timeout: 30000 });
    await expect(door.locator("#titleservername")).toHaveText(/^Worlds on /);
    await expect(row).toContainText("Openfield");
    await expect(row).toContainText("Open to anyone: tap to join");
    await expect(row).toContainText("Visit as your own");
    await row.getByRole("button").click();

    // (Which of theirs visits: the characters on this device, or a new one; told how visiting goes)
    const ask = page.locator("#worldask");

    await expect(ask.locator("#worldasktitle")).toHaveText("Who visits Openfield?", { timeout: 60000 });
    await expect(ask.locator("#worldasknote")).toHaveText("You visit Openfield as one of the characters on this device. What they gain there stays with them, kept as you play; when you leave, they leave Openfield with you.");
    await expect(ask.getByRole("button", { name: /^A new character/ })).toBeVisible();
    await ask.getByRole("button", { name: /^Ivo/ }).click();

    // (In as Ivo, by the world's open door: their ticket kept, to come back by)
    await playing(page, null, LONGER);

    const access = server.access.world(made.world);

    expect(access.players().map(({ via }) => via)).toEqual([access.door().id]);
    expect(await page.evaluate((world) => Boolean(JSON.parse(localStorage.getItem("pellagos.servers")).servers.find((one) => one.worlds?.[world])?.worlds[world].ticket), made.world)).toBe(true);

    // (The game's own link to the world speaks bytes with this server (pellagos.play.2; the scaling
    // plan's 3-12): 1,500 of them, the tests' echo, come back as they went, as a buffer)
    const echoed = await page.evaluate(async () => {
        const { link } = window.pellagos.together;
        const bytes = new Uint8Array(1500).map((_, k) => (k * 31 + 7) & 255);

        bytes[0] = 0;

        // (Half a minute for it: none back fails here, not at the test's eleven minutes. The world's
        // views come as bytes too, none of them beginning with a 0: the game's, as ever)
        const views = link.onBinary;
        const back = await new Promise((resolve) => {
            link.onBinary = (heard) => (new Uint8Array(heard)[0] === 0 ? resolve(heard) : views?.(heard));
            setTimeout(() => resolve(new ArrayBuffer(0)), 30000);
            link.sendBinary(bytes);
        });

        link.onBinary = views;

        const heard = new Uint8Array(back);

        return { spoken: link.spoken, buffer: back instanceof ArrayBuffer, length: heard.length, same: heard.every((byte, k) => byte === bytes[k]) };
    });

    expect(echoed).toEqual({ spoken: "pellagos.play.2", buffer: true, length: 1500, same: true });
    // (And its lines go on as ever: still in the world)
    expect(await page.evaluate(() => Boolean(window.pellagos.inWorld))).toBe(true);
});

test("a game opened with ?shadow in a world whose server's views are dark is sent its player's frames beside lockstep and holds each to its copy: a minute's, and no difference", async ({ page }) => {
    await ready(page, save("Una", "human", "sword"));
    // (Played by the backup, lockstep, with views made beside it: each world by its own setting)
    await server.settings.change({ worldsPlayed: "each", replication: "dark" });

    try {
        const made = await server.createWorld({ name: "Shadefield", seed: 47, race: "human", heroes: "brought", settings: { open: true } });

        await page.goto(`${base}/?shadow`);

        const row = page.locator(`#titleserver li[data-world="${made.world}"]`);

        await expect(row).toContainText("Shadefield", { timeout: 30000 });
        await row.getByRole("button").click();
        await page.locator("#worldask").getByRole("button", { name: /^Una/ }).click({ timeout: 60000 });
        await playing(page, null, LONGER);

        // (Its shadow, as its link's joining keeps it: frames coming, each held to the copy)
        const shadow = () => page.evaluate(() => {
            const held = window.pellagos.together?.joining.shadow;

            return held ? { live: held.live, counts: { ...held.counts }, differences: held.differences, lines: [...held.lines], known: held.mirror?.size ?? 0 } : null;
        });

        await expect.poll(async () => (await shadow())?.live, { timeout: 30000 }).toBe(true);

        // (The hero sent about meanwhile, so there's something to tell of)
        const walk = (dx, dy) => page.evaluate(([x, y]) => {
            const { game } = window.pellagos;
            const me = game.host.battle.actor(game.me);

            game.remote.command({ type: "move", to: [me.square[0] + x, me.square[1] + y], run: true });
        }, [dx, dy]);

        await walk(6, 3);

        // (A minute of the world's steps, 20 a second: by the frames held, not by the clock)
        await expect.poll(async () => (await shadow()).counts.compared, { timeout: 150000, intervals: [5000] }).toBeGreaterThanOrEqual(1200);
        await walk(-5, -2);
        await expect.poll(async () => (await shadow()).counts.compared, { timeout: 60000, intervals: [2000] }).toBeGreaterThanOrEqual(1300);

        const found = await shadow();

        expect(found.lines).toEqual([]);
        expect(found.differences).toBe(0);
        expect(found.known).toBeGreaterThanOrEqual(2);
        expect(found.counts.frames).toBeGreaterThanOrEqual(found.counts.compared);
        // (Lockstep as ever beside it: still in the world, its copy never astray)
        expect(await page.evaluate(() => Boolean(window.pellagos.inWorld) && !window.pellagos.together.joining.astray)).toBe(true);
        // (And nothing of it in the debug log, there being nothing to say)
        expect(await page.evaluate(() => (JSON.parse(localStorage.getItem("pellagos.debuglog") ?? "[]") ?? []).filter((event) => event?.kind === "shadow").length)).toBe(0);
    } finally {
        await server.settings.change({ worldsPlayed: "replicated", replication: "off" });
    }
});

test("a game opened with ?mirror draws the others where its player's frames say they are, a little behind its copy and beside it; its own hero and lockstep as ever", async ({ page }) => {
    await ready(page, save("Una", "human", "sword"));
    // (Played by the backup, lockstep, with views made beside it: each world by its own setting)
    await server.settings.change({ worldsPlayed: "each", replication: "dark" });

    try {
        const made = await server.createWorld({ name: "Glassfield", seed: 47, race: "human", heroes: "brought", settings: { open: true } });

        await page.goto(`${base}/?mirror`);

        const row = page.locator(`#titleserver li[data-world="${made.world}"]`);

        await expect(row).toContainText("Glassfield", { timeout: 30000 });
        await row.getByRole("button").click();
        await page.locator("#worldask").getByRole("button", { name: /^Una/ }).click({ timeout: 60000 });
        await playing(page, null, LONGER);

        // (Those drawn, as the game has them on the screen, beside where the frames and the copy say)
        const seen = () => page.evaluate(() => {
            const { game, together } = window.pellagos;
            const drawn = together?.joining.drawn;

            if (!drawn?.ready) {
                return null;
            }

            const now = game.remote.clock();
            const me = game.host.battle.actor(game.me);
            const found = { frames: drawn.frames, delay: drawn.playout.delay, faults: drawn.mirror.faults.length, known: drawn.mirror.size, shown: 0, drawnApart: 0, copyApart: 0, hidden: 0 };

            for (const actor of game.host.battle.actors) {
                const avatar = game.avatars.get(actor.id);
                const at = actor.id === game.me || actor.map !== me.map ? null : drawn.of(actor.id, now);

                if (!avatar || !at || at.alpha < 1) {
                    continue;
                }

                if (!avatar.object.visible) {
                    found.hidden++;

                    continue;
                }

                const [ox, oz] = game.originOf(actor.map);

                found.shown++;
                found.drawnApart = Math.max(found.drawnApart, Math.hypot(avatar.object.position.x - ox - at.x, avatar.object.position.z - oz - at.y));
                found.copyApart = Math.max(found.copyApart, Math.hypot(actor.x - at.x, actor.y - at.y));
            }

            return found;
        });

        await expect.poll(async () => (await seen())?.frames ?? 0, { timeout: 60000, intervals: [2000] }).toBeGreaterThanOrEqual(200);
        await page.evaluate(() => {
            const { game } = window.pellagos;
            const me = game.host.battle.actor(game.me);

            game.remote.command({ type: "move", to: [me.square[0] + 5, me.square[1] + 3], run: true });
        });
        await expect.poll(async () => (await seen()).frames, { timeout: 60000, intervals: [2000] }).toBeGreaterThanOrEqual(400);

        const found = await seen();

        expect(found.faults).toBe(0);
        expect(found.known).toBeGreaterThanOrEqual(2);
        expect(found.shown).toBeGreaterThanOrEqual(1);
        // (On the screen where the frames say, give or take what a body trails where it's put;
        // and that no further from the copy than someone goes in the time it's drawn behind)
        expect(found.drawnApart).toBeLessThan(1.5);
        expect(found.copyApart).toBeLessThan(4);
        expect(found.delay).toBeGreaterThanOrEqual(100);
        expect(found.delay).toBeLessThanOrEqual(400);
        // (Its own hero looked ahead from the mirror, the world's time told by its frames: 3-20)
        const looked = await page.evaluate(() => ({ ...window.pellagos.game.forecast.corrections }));

        expect(looked.mirrored).toBeGreaterThanOrEqual(10);
        expect(looked.timed).toBeGreaterThanOrEqual(400);
        expect(looked.snaps).toBe(0);
        // (Lockstep as ever beside it, and its shadow sound)
        expect(await page.evaluate(() => Boolean(window.pellagos.inWorld) && !window.pellagos.together.joining.astray && window.pellagos.together.joining.shadow.differences === 0)).toBe(true);
    } finally {
        await server.settings.change({ worldsPlayed: "replicated", replication: "off" });
    }
});

test("a replicated world: two players, neither's game holding a copy of it, see each other move, fight a foe, trade, go in at a door and make a party", async ({ ownBrowser: browser }) => {
    const pages = [];

    for (const [name, weapon] of [["Una", "sword"], ["Bram", "sword"]]) {
        const page = await (await browser.newContext()).newPage();

        await ready(page, save(name, "human", weapon));
        pages.push(page);
    }

    const [una, bram] = pages;

    // (By its own setting, for the kill switch at the end)
    await server.settings.change({ worldsPlayed: "each", replication: "on" });

    try {
        const made = await server.createWorld({ name: "Mirrormere", seed: 47, race: "human", heroes: "brought", settings: { open: true, netcode: "replicated", experimental: true } });

        for (const [page, name] of [[una, "Una"], [bram, "Bram"]]) {
            await page.goto(`${base}/`);

            const row = page.locator(`#titleserver li[data-world="${made.world}"]`);

            await expect(row).toContainText("Mirrormere", { timeout: 30000 });
            await row.getByRole("button").click();
            await page.locator("#worldask").getByRole("button", { name: new RegExp(`^${name}`) }).click({ timeout: 60000 });
            await playing(page, null, LONGER);
        }

        // What a game has of the world: its link, what it was sent, who it knows of
        const has = (page) => page.evaluate(() => {
            const { game, together } = window.pellagos;
            const link = together.joining;
            const me = game.host.battle.actor(game.me);

            return { me: game.me, mirror: Boolean(link.mirror), ops: link.received.ops ?? 0, world: link.received.state ?? 0, frames: link.frames, known: game.host.battle.actors.length, faults: link.mirror?.faults.length ?? -1, at: [me.x, me.y], gold: game.progress.gold, time: game.host.battle.time };
        });
        const [unaHas, bramHas] = [await has(una), await has(bram)];

        // (No copy: no world sent, no step of it; a few dozen characters, not the thousands the world has)
        for (const one of [unaHas, bramHas]) {
            expect(one.mirror).toBe(true);
            expect(one.ops + one.world).toBe(0);
            expect(one.faults).toBe(0);
            expect(one.known).toBeGreaterThanOrEqual(3);
            expect(one.known).toBeLessThan(400);
        }

        // Moving: Una walks; her own game and Bram's both have her where she went
        const where = (page, id) => page.evaluate((who) => {
            const { game } = window.pellagos;
            const actor = game.host.battle.actor(who);
            const avatar = game.avatars.get(who);
            const [ox, oz] = actor ? game.originOf(actor.map) : [0, 0];

            return actor ? { x: actor.x, y: actor.y, dead: actor.dead, hp: actor.hp, drawn: avatar ? [avatar.object.position.x - ox, avatar.object.position.z - oz] : null, shown: Boolean(avatar?.object.visible) } : null;
        }, id);
        const command = (page, sent) => page.evaluate((what) => new Promise((resolve) => {
            window.pellagos.game.remote.command(what, (result) => resolve(result ?? null));
        }), sent);

        expect(await command(una, { type: "move", to: [Math.floor(unaHas.at[0]) + 6, Math.floor(unaHas.at[1]) + 3], run: true })).toEqual({ ok: true });
        await expect.poll(async () => Math.abs((await where(una, unaHas.me)).x - unaHas.at[0]), { timeout: 30000 }).toBeGreaterThan(4);
        await expect.poll(async () => Math.abs((await where(bram, unaHas.me))?.x - unaHas.at[0]), { timeout: 30000 }).toBeGreaterThan(4);

        const seen = await where(bram, unaHas.me);

        // (Drawn in Bram's game, as herself, where his game has her)
        expect(seen.shown).toBe(true);
        expect(Math.hypot(seen.drawn[0] - seen.x, seen.drawn[1] - seen.y)).toBeLessThan(1.5);

        // (Her own hero looked ahead, from her frames' word of them: the scaling plan's 3-22)
        const ahead = await una.evaluate(() => {
            const { game, together } = window.pellagos;

            return { looks: game.forecast.corrections.looks, timed: game.forecast.corrections.timed, self: together.joining.self !== null, viewed: game.viewed, stamina: game.forecast.stamina, most: game.forecast.maxStamina };
        });

        expect(ahead.viewed && ahead.self).toBe(true);
        expect(ahead.looks).toBeGreaterThanOrEqual(5);
        expect(ahead.timed).toBeGreaterThanOrEqual(100);
        expect(ahead.stamina).toBeGreaterThan(0);
        expect(ahead.stamina).toBeLessThanOrEqual(ahead.most);

        // (And the town's folk and guards about her, each given a body from what the frames said they're drawn as)
        const drawn = await una.evaluate(() => {
            const { game } = window.pellagos;
            const count = (kind) => game.host.battle.actors.filter((actor) => actor.kind === kind && actor.map === game.mapId && game.avatars.get(actor.id)?.object.visible).length;

            return { folk: count("folk"), soldiers: count("soldier"), known: game.host.folk.size };
        });

        expect(drawn.known).toBeGreaterThanOrEqual(3);
        expect(drawn.folk + drawn.soldiers).toBeGreaterThanOrEqual(1);

        if (process.env.REPLICATED_SHOT) {
            await una.screenshot({ path: process.env.REPLICATED_SHOT });
        }

        // Fighting: Una sets on the orc by the town's edge, and it falls in her game as in the world
        expect((await command(una, { type: "engage", target: "orc", lock: true })).ok).toBe(true);
        await expect.poll(async () => (await where(una, "orc"))?.dead ?? false, { timeout: 150000, intervals: [3000] }).toBe(true);
        expect((await where(una, unaHas.me)).dead).toBe(false);
        // (Done with it: she stands where she is, so the two stay side by side for the trade)
        await command(una, { type: "unlock" });
        await command(una, { type: "stop" });

        // Trading: side by side, one asks, the other takes it up, gold's offered, both agree
        const beside = await where(una, unaHas.me);

        await command(bram, { type: "move", to: [Math.floor(beside.x) + 1, Math.floor(beside.y)], run: true });
        await expect.poll(async () => {
            const [a, b] = [await where(una, unaHas.me), await where(una, bramHas.me)];

            return b ? Math.hypot(a.x - b.x, a.y - b.y) : 99;
        }, { timeout: 90000, intervals: [2000] }).toBeLessThan(3);

        const trade = (page) => page.evaluate(() => {
            const { game } = window.pellagos;
            const now = game.worldview.trade(game.me);

            return now ? { open: now.open, rev: now.rev ?? 0, offers: now.offers } : null;
        });

        expect((await command(una, { type: "trade", with: bramHas.me })).ok).toBe(true);
        // (Asked: Bram's game has it, not yet open)
        await expect.poll(() => bram.evaluate(() => [...window.pellagos.game.host.trades.values()].map(({ open }) => open)), { timeout: 30000 }).toEqual([false]);
        expect((await command(bram, { type: "trade", with: unaHas.me })).ok).toBe(true);
        await expect.poll(async () => (await trade(una))?.open, { timeout: 30000 }).toBe(true);
        expect((await command(una, { type: "offer", gold: 5 })).ok).toBe(true);
        // (Her own offer's gold, by her id: an id may well have a 5 in it, so the offers' text isn't looked through for one)
        await expect.poll(async () => (await trade(bram))?.offers?.[unaHas.me]?.gold, { timeout: 30000 }).toBe(5);
        await expect.poll(async () => (await trade(una))?.offers?.[unaHas.me]?.gold, { timeout: 30000 }).toBe(5);

        const { rev } = await trade(una);
        const before = [(await has(una)).gold, (await has(bram)).gold];

        // (An agreeing refused says why, and how the two and their trade stood in that game just after)
        const agree = async (page) => {
            const result = await command(page, { type: "agree", rev });

            return result?.ok ? result : { ...result, rev, una: await where(page, unaHas.me), bram: await where(page, bramHas.me), trade: await trade(page) };
        };

        expect(await agree(una)).toEqual({ ok: true });
        expect(await agree(bram)).toEqual({ ok: true });
        await expect.poll(async () => (await has(bram)).gold, { timeout: 30000 }).toBe(before[1] + 5);
        await expect.poll(async () => (await has(una)).gold, { timeout: 30000 }).toBe(before[0] - 5);
        expect(await trade(una)).toBe(null);

        // Going in at a door (the scaling plan's 3-23): Una's game has made the tavern's floors
        // itself, from the world's seed; she's shown its taproom and those in it, and no one of
        // the town's left in her game; to Bram, out in the town, she's gone from sight
        const inside = (page) => page.evaluate(() => {
            const { game } = window.pellagos;
            const me = game.host.battle.actor(game.me);

            return {
                map: me.map,
                shown: game.mapId,
                room: game.interiors.get("taproom")?.object.visible ?? false,
                town: game.town.object.visible,
                folk: game.host.battle.actors.filter(({ kind, map, id }) => kind === "folk" && map === "taproom" && game.avatars.get(id)?.object.visible).length,
                others: game.host.battle.actors.filter(({ map }) => map !== me.map).length,
            };
        });

        expect((await command(una, { type: "enter", link: "tavern-door", run: true })).ok).toBe(true);
        await expect.poll(() => inside(una), { timeout: 120000, intervals: [1000] }).toMatchObject({ map: "taproom", shown: "taproom", room: true, town: false, others: 0 });
        await expect.poll(async () => (await inside(una)).folk, { timeout: 60000, intervals: [1000] }).toBeGreaterThanOrEqual(1);
        await expect.poll(() => where(bram, unaHas.me), { timeout: 30000 }).toBeNull();

        // What a talk and a shop need of the world (the plan's 3-24): asked of the server, by
        // a game that has no world to read them of, and answered as the world has them
        const asked = await una.evaluate(async () => {
            const { game } = window.pellagos;
            const keeper = game.host.battle.actors.find(({ kind, map, id }) => kind === "folk" && map === "taproom" && /keep|wife/.test(id))?.id ?? null;
            const [talk, shop] = keeper ? [await game.worldview.talk(game.me, keeper), await game.worldview.shop(keeper)] : [null, null];

            return { view: game.worldview.constructor.name, keeper, talk: talk && { times: talk.times, hired: talk.hired(keeper), menders: talk.menders().length }, shop: shop && { times: shop.times(), stock: shop.stock() === null || Array.isArray(shop.stock().wares) } };
        });

        expect(asked.view).toBe("ToldView");
        expect(asked.keeper).not.toBeNull();
        expect(asked.talk).toEqual({ times: 1, hired: false, menders: 0 });
        expect(asked.shop).toEqual({ times: 1, stock: true });

        // (And out again, to the town and to Bram's sight)
        expect((await command(una, { type: "enter", link: "tavern-door", run: true })).ok).toBe(true);
        await expect.poll(() => inside(una), { timeout: 60000, intervals: [1000] }).toMatchObject({ map: "town", shown: "town", room: false, town: true, others: 0 });
        // (Each has the other's body again where they stand: shown once they're in the camera's view)
        for (const [page, id] of [[bram, unaHas.me], [una, bramHas.me]]) {
            await expect.poll(async () => {
                const seen = await where(page, id);

                return seen?.drawn ? Math.hypot(seen.drawn[0] - seen.x, seen.drawn[1] - seen.y) : 99;
            }, { timeout: 30000 }).toBeLessThan(1.5);
        }

        // A party (the plan's 3-24): asked and taken up, each game has it and the other on its
        // maps; everyone in the world is on each game's roster, and its war is the world's
        const partied = (page) => page.evaluate(() => {
            const { game } = window.pellagos;

            return { members: game.worldview.partyFor(game.me)?.members.length ?? 0, asked: Boolean(game.worldview.invitation(game.me)), onMaps: game.partyView().map(({ name }) => name), roster: [...game.worldview.players.values()].map(({ hero }) => hero.name).sort(), towns: game.worldview.war?.towns.length ?? 0, turn: game.worldview.war?.turn ?? -1 };
        });

        expect((await command(una, { type: "party", do: "invite", who: bramHas.me })).ok).toBe(true);
        await expect.poll(async () => (await partied(bram)).asked, { timeout: 30000 }).toBe(true);
        expect((await command(bram, { type: "party", do: "accept" })).ok).toBe(true);
        await expect.poll(() => partied(una), { timeout: 30000 }).toMatchObject({ members: 2, onMaps: ["Bram"], roster: ["Bram", "Una"] });
        await expect.poll(() => partied(bram), { timeout: 30000 }).toMatchObject({ members: 2, asked: false, onMaps: ["Una"], roster: ["Bram", "Una"] });
        expect((await partied(una)).towns).toBeGreaterThanOrEqual(10);

        // The world at large and the props near her (the plan's 3-25): read of the summary,
        // each as the game reads it
        expect(await una.evaluate(() => {
            const view = window.pellagos.game.worldview;

            return { ground: view.ground instanceof Map, campfires: Array.isArray(view.campfires), legends: typeof view.legends.stepOf, invasions: Array.isArray(view.invasions), rifts: typeof view.hellRifts.next, camps: Array.isArray(view.war.camps), news: Array.isArray(view.war.log), battles: Array.isArray(view.engagements()), rules: typeof view.rules.rest };
        })).toEqual({ ground: true, campfires: true, legends: "function", invasions: true, rifts: "number", camps: true, news: true, battles: true, rules: typeof (await una.evaluate(() => window.pellagos.game.worldview.rules.rest)) });

        // Hidden and shown (the plan's 3-26): Una's page hidden a while, as a phone's is gone to
        // another app; shown, her view's asked for again and told from nothing, her game put
        // where the world is: its time going on, her party and the folk about as they were,
        // and no world sent for it
        const hide = (hidden) => {
            Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
            document.dispatchEvent(new Event("visibilitychange"));
        };
        const again = (page) => page.evaluate(() => window.pellagos.together.joining.resyncs);
        const [told, hiddenAt] = [await again(una), (await has(una)).time];

        await una.evaluate(hide, true);
        await una.waitForTimeout(2000);
        await una.evaluate(hide, false);
        await expect.poll(() => again(una), { timeout: 30000 }).toBe(told + 1);
        await expect.poll(async () => (await has(una)).time, { timeout: 30000 }).toBeGreaterThan(hiddenAt + 2000);
        await expect.poll(async () => (await has(una)).known, { timeout: 30000 }).toBeGreaterThanOrEqual(3);
        await expect.poll(() => partied(una), { timeout: 30000 }).toMatchObject({ members: 2, roster: ["Bram", "Una"] });
        expect(await una.evaluate(() => window.pellagos.together.joining.farBehind)).toBe(false);

        // (Still no copy, and nothing the frames said that couldn't be so)
        for (const one of [await has(una), await has(bram)]) {
            expect(one.ops + one.world).toBe(0);
            expect(one.faults).toBe(0);
        }

        // The kill switch: the server's replication turned off, both are sent out and told why,
        // and nobody's let back in while it's off (running worlds told as the management page's
        // change tells them: server/manage.js)
        await server.settings.change({ replication: "off" });

        for (const { thread } of server.registry.entries.values()) {
            thread?.replicate("off");
        }

        for (const page of [una, bram]) {
            await expect.poll(() => page.evaluate(() => Boolean(window.pellagos.inWorld)), { timeout: 30000 }).toBe(false);
            await expect(page.locator("body")).toContainText("turned off on its server for now", { timeout: 30000 });
        }
    } finally {
        await server.settings.change({ worldsPlayed: "replicated", replication: "off" });
    }
});

test("back into a world on a server after the game's reloaded: straight back in, each stage of the way shown as it's come to, as the same character where they stood; a stage that can't be got past says why, to try again; Cancel stops it and lets the world go", async ({ page }) => {
    await ready(page, save("Tamsin", "human", "sword"));
    // (Each stage of the way back in, as it's marked: "reach:now", "reach:done", ...)
    await page.addInitScript(() => {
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

    const made = await server.createWorld({ name: "Hollowmere", seed: 47, race: "human", heroes: "brought", settings: { open: true } });
    const rejoin = page.locator("#rejoin");
    const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("pellagos.inworld")));
    const where = () => page.evaluate(() => (({ x, y }) => ({ x, y }))(window.pellagos.game.battle.actor(window.pellagos.game.me)));
    const backIn = async () => {
        await playing(page, null, LONGER);
        await expect(rejoin).toBeHidden();
        expect(await page.evaluate(() => document.querySelector("#playerplate .name").textContent)).toBe("Tamsin");

        const now = await where();

        expect(Math.hypot(now.x - stood.x, now.y - stood.y)).toBeLessThan(1.5);
    };

    // In, as Tamsin, by the world's open door: where they are kept, written as they play
    await page.goto(`${base}/`);
    await page.locator(`#titleserver li[data-world="${made.world}"]`).getByRole("button").click({ timeout: 30000 });
    await page.locator("#worldask").getByRole("button", { name: /^Tamsin/ }).click({ timeout: 60000 });
    await playing(page, null, LONGER);

    const stood = await where();
    const record = await kept();

    expect(record).toMatchObject({ kind: "server", world: made.world, worldName: "Hollowmere", hero: null, name: "Tamsin" });
    expect(record.character).toEqual(expect.any(String));
    expect(Date.now() - record.at).toBeLessThan(60000);

    // Reloaded: straight back in, the dialog naming where and who, each stage marked under way and
    // then done, in order; then in the world again as Tamsin, where she stood
    await page.reload();
    await expect(rejoin).toBeVisible({ timeout: 60000 });
    await expect(rejoin.locator("#rejointitle")).toHaveText("Back into Hollowmere");
    await expect(rejoin.locator("#rejoinabout")).toHaveText(/, as Tamsin\.$/);
    await backIn();
    expect(await page.evaluate(() => window.stagesSeen)).toEqual(["reach:now", "reach:done", "prove:now", "prove:done", "enter:now", "enter:done", "open:now", "open:done", "ask:now"]);
    expect(server.access.world(made.world).players()).toHaveLength(1);

    // Its place in the world refused (the server unreachable for it): that stage crossed out, said
    // why, Try again; tried again once it's reachable, back in
    await page.route("**/api/v1/enter", (route) => route.abort());
    await page.reload();
    await expect(rejoin.locator('li[data-stage="enter"]')).toHaveAttribute("data-state", "failed", { timeout: 60000 });
    await expect(rejoin.locator('li[data-stage="prove"]')).toHaveAttribute("data-state", "done");
    await expect(rejoin.locator('li[data-stage="open"]')).toHaveAttribute("data-state", "waiting");
    await expect(rejoin.locator("#rejoinproblem")).toBeVisible();
    await expect(rejoin.locator("#rejoinproblem")).not.toBeEmpty();
    await page.unroute("**/api/v1/enter");
    await rejoin.getByRole("button", { name: "Try again" }).click();
    await backIn();

    // Held up finding its place, and cancelled: the title, the world let go of; reloaded again,
    // nothing to go back into
    await page.route("**/api/v1/enter", () => {});
    await page.reload();
    await expect(rejoin.locator('li[data-stage="enter"]')).toHaveAttribute("data-state", "now", { timeout: 60000 });
    await rejoin.getByRole("button", { name: "Cancel" }).click();
    await expect(rejoin).toBeHidden();
    await expect(page.locator("#title")).toBeVisible();
    expect(await kept()).toBeNull();
    await page.unroute("**/api/v1/enter");
    await page.reload();
    await expect(page.locator("#titleserver")).toBeVisible({ timeout: 30000 });
    await expect(rejoin).toBeHidden();
});

test("a crash in a world on a server: the debug log sent to the server as the player comes straight back in, once, and kept there; with Send crash reports turned off, nothing sent", async ({ page }) => {
    // (As ready() has it, but the settings laid down only the first time, kept from load to load as
    // a device keeps them; and the next load, once it's asked for, finding the last game's notes
    // never closed, as a page that fell over leaves them)
    await keeping(page, { renderScale: 0.5 });
    await page.addInitScript(
        ({ character }) => {
            const notes = JSON.parse(localStorage.getItem("pellagos.alive") ?? "null");

            if (!localStorage.getItem("pellagos.characters")) {
                localStorage.setItem("pellagos.save", JSON.stringify(character));
            }

            if (sessionStorage.getItem("crash") === "next" && notes) {
                sessionStorage.removeItem("crash");
                localStorage.setItem("pellagos.alive", JSON.stringify({ ...notes, closed: false }));
            }
        },
        { character: save("Bryony", "human", "sword") },
    );
    page.on("pageerror", (error) => {
        throw error;
    });

    const made = await server.createWorld({ name: "Fernhollow", seed: 51, race: "human", heroes: "brought", settings: { open: true } });
    const rejoin = page.locator("#rejoin");
    const sent = () => server.worlds.get(made.world).crashes.list();
    const waiting = () => page.evaluate(() => JSON.parse(localStorage.getItem("pellagos.crashreports") ?? "[]"));
    const crashes = () => page.evaluate(() => window.pellagos.telemetry.events.filter(({ kind }) => kind === "crash").length);
    const fallOver = async () => {
        await page.evaluate(() => sessionStorage.setItem("crash", "next"));
        await page.reload();
    };

    // In, as Bryony, by the world's open door
    await page.goto(`${base}/`);
    await page.locator(`#titleserver li[data-world="${made.world}"]`).getByRole("button").click({ timeout: 30000 });
    await page.locator("#worldask").getByRole("button", { name: /^Bryony/ }).click({ timeout: 60000 });
    await playing(page, null, LONGER);
    expect(await sent()).toEqual([]);

    // Fallen over: straight back in, and the log as it stood sent as she comes in (the crash first),
    // let go of here once it's taken
    await fallOver();
    await expect(rejoin).toBeVisible({ timeout: 60000 });
    expect(await crashes()).toBe(1);
    await playing(page, null, LONGER);
    await expect.poll(async () => (await sent()).length, { timeout: 30000 }).toBe(1);

    const [report] = await sent();

    expect(report.events[0]).toMatchObject({ kind: "crash", summary: "The game stopped while playing and loaded again (reload)" });
    expect(report).toMatchObject({ code: "dev", from: "home", player: server.access.world(made.world).players()[0].id });
    expect(Date.now() - Date.parse(report.crashed)).toBeLessThan(120000);
    expect(await waiting()).toEqual([]);

    // Game options, Debug log: Send crash reports, on to start with, turned off
    await page.locator("#menubutton").click();
    await page.locator("#optionsbutton").click();
    await page.locator("#logbutton").click();
    await expect(page.locator("#crashswitch")).toBeChecked();
    await page.locator("#menulog label.switch", { hasText: "Send crash reports" }).click();
    await expect(page.locator("#crashswitch")).not.toBeChecked();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("pellagos.settings")).sendCrashes)).toBe(false);

    // Fallen over again: the debug log keeps it, but nothing waits to be sent (her way back in held
    // up, and cancelled), and the server has only the first
    await page.route("**/api/v1/enter", () => {});
    await fallOver();
    await expect(rejoin.locator('li[data-stage="enter"]')).toHaveAttribute("data-state", "now", { timeout: 60000 });
    expect(await crashes()).toBe(2);
    expect(await waiting()).toEqual([]);
    await rejoin.getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator("#title")).toBeVisible();
    await page.unroute("**/api/v1/enter");
    expect(await sent()).toHaveLength(1);
});

test("You: the player's own name and id, the same on every server; their code carries them to a new device, where the world knows them as the same player, ticket or none", async ({ browser }) => {
    const first = await browser.newContext();
    const second = await browser.newContext();
    const page = await first.newPage();
    const other = await second.newPage();

    await ready(page, save("Wren", "human", "sword"));
    await ready(other, save("Bram", "human", "bow"));

    const made = await server.createWorld({ name: "Kinsmoor", seed: 44, race: "human", heroes: "brought", settings: { open: true } });
    const access = server.access.world(made.world);

    // You: going by the name of the character played last, till it's changed; their id; their code
    await page.goto(`${base}/`);
    await page.locator("#youbutton").click();

    const you = page.locator("#you");

    await expect(you.locator("#youname")).toHaveValue("Wren");
    await expect(you.locator("#youid")).toHaveText(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    await you.locator("#youname").fill("Wren the Bold");
    await you.getByRole("button", { name: "Keep this name" }).click();
    await expect(you.locator("#youstatus")).toContainText("Kept");
    await you.getByRole("button", { name: "Show my code" }).click();
    await expect(you.locator("#youcodetext")).toHaveText(/^([0-9A-Z]{6}-){8}[0-9A-Z]{6}$/);
    await expect(you.locator("#youqr")).toHaveAttribute("src", /^data:image\//);

    const id = await you.locator("#youid").textContent();
    const code = await you.locator("#youcodetext").textContent();

    await you.getByRole("button", { name: "Back" }).click();

    // In the open world: known by it, by the name they go by
    const door = (on) => on.locator(`#titleserver li[data-world="${made.world}"]`);

    await door(page).getByRole("button").click();
    await expect(page.locator("#worldasktitle")).toHaveText("Who visits Kinsmoor?", { timeout: 60000 });

    const known = access.playerByIdentity(id);

    expect([known?.playerName, access.players().length]).toEqual(["Wren the Bold", 1]);

    // A new device, with no ticket: their code used there, asked first
    await other.goto(`${base}/`);
    await other.locator("#youbutton").click();
    await expect(other.locator("#youname")).toHaveValue("Bram");
    expect(await other.locator("#youid").textContent()).not.toBe(id);
    await other.getByRole("button", { name: "Use my code from another device" }).click();

    const ask = other.locator("#worldask");

    await ask.locator("#worldaskplayercode").fill("not a code");
    await ask.getByRole("button", { name: "Use this code" }).click();
    await expect(ask.locator("#worldaskstatus")).toContainText("isn't a player code");
    await expect(ask.locator("#worldaskplayername")).toHaveValue("Bram");
    await ask.locator("#worldaskplayercode").fill(code.toLowerCase());
    await ask.locator("#worldaskplayername").fill("Wren the Bold");
    await ask.getByRole("button", { name: "Use this code" }).click();
    await expect(other.locator("#youid")).toHaveText(id);
    await expect(other.locator("#youstatus")).toHaveText("You're Wren the Bold here now too.");
    await other.locator("#you").getByRole("button", { name: "Back" }).click();

    // Into the same world from there: the same player, no ticket needed
    await door(other).getByRole("button").click();
    await expect(other.locator("#worldasktitle")).toHaveText("Who visits Kinsmoor?", { timeout: 60000 });
    expect(access.players().map((player) => player.id)).toEqual([known.id]);
    expect(access.playerByIdentity(id).playerName).toBe("Wren the Bold");

    await first.close();
    await second.close();
});

test("moderation: a player's shout reported from the Players tab, read on the management page's Moderation tab with what was said, the player muted from there and their next line refused; what was done in the audit log", async ({ browser }) => {
    test.setTimeout(480000);

    const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext()]);
    const [ada, bryn, admin] = await Promise.all(contexts.map((context) => context.newPage()));

    await ready(ada, null);
    await ready(bryn, null);

    // A public world, which keeps its players' own heroes, made in it. (No world can be made
    // public from the page yet: server/access/cap.js. Its setting's written here as the
    // management will write it, before its thread's started)
    const made = await server.createWorld({ name: "Courtfield", seed: 46, race: "human", characters: "own", settings: { open: true } });
    const stored = server.worlds.get(made.world);

    await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });

    // Each in by their own identity (the game shows it by itself), their hero made for the world
    for (const [page, name] of [[ada, "Ada"], [bryn, "Bryn"]]) {
        await page.goto(`${base}/`);
        await page.locator(`#titleserver li[data-world="${made.world}"]`).getByRole("button").click();
        // (A public world: when they were born and its rules, then their player code to save, each asked once)
        await answerAge(page);
        await expect(page.locator("#worldasktitle")).toHaveText("Save your player code first", { timeout: 60000 });
        await page.locator("#worldaskgo").click();
        await expect(page.locator("#createtitle")).toHaveText("Your character for Courtfield", { timeout: 60000 });
        await page.getByRole("button", { name: "Next: weapon" }).click();
        await page.getByRole("button", { name: "Next: name" }).click();
        await page.locator("#nameinput").fill(name);
        await page.getByRole("button", { name: "Begin" }).click();
        await playing(page, null, LONGER);
    }

    await expect(ada.locator("#banner")).toContainText("Bryn has come into the world", { timeout: 60000 });

    // Ada shouts; Bryn hears it
    const menu = ada.getByRole("dialog", { name: "Party" });
    const theirs = bryn.getByRole("dialog", { name: "Party" });
    const shout = async (text) => {
        await menu.getByRole("combobox", { name: "Who to say it to" }).selectOption({ label: "Shout (nearby)" });
        await menu.getByRole("textbox", { name: "Something to shout to everyone nearby" }).fill(text);
        await menu.getByRole("textbox", { name: "Something to shout to everyone nearby" }).press("Enter");
    };

    await ada.locator("#partybutton").click();
    await menu.getByRole("tab", { name: "Chat" }).click();
    await shout("Bryn is a fool");
    await expect(menu.locator(".chat-line.shout.mine").last()).toHaveText("You shout: Bryn is a fool", { timeout: 30000 });
    await bryn.locator("#partybutton").click();
    await theirs.getByRole("tab", { name: "Chat" }).click();
    await expect(theirs.locator(".chat-line.shout").last()).toContainText("Bryn is a fool", { timeout: 30000 });

    // Bryn reports Ada from the Players tab: the world takes reports, being public
    await theirs.getByRole("tab", { name: "Players" }).click();

    const row = theirs.locator(".party-everyone-list .party-player", { hasText: "Ada" });

    await row.locator(".party-report").click();
    await theirs.locator('.party-report-why[data-why="abuse"]').click();
    await expect(bryn.locator("#banner")).toContainText("Reported. Whoever runs this world will look at it.", { timeout: 30000 });
    await expect.poll(() => server.playerReports.counts().waiting).toBe(1);

    // The management page, on the server's own computer: the report on its Moderation tab, with
    // the line between them; Ada muted for an hour from there
    if (!server.adminPort) {
        await server.listenAdmin(0);
    }

    await admin.goto(`http://localhost:${server.adminPort}/`);
    await expect(admin.locator("#overview")).toContainText("Reports from players");
    await admin.locator('[data-tab="moderation"]').click();

    const card = admin.locator("#moderation [data-report]");

    await expect(card).toHaveCount(1);
    await expect(card.locator("h3")).toHaveText("Ada: Abuse or harassment");
    await expect(card).toContainText("Reported by Bryn in Courtfield");
    await expect(card.locator("[data-report-lines]")).toContainText("Ada (shout): Bryn is a fool");
    // (Held, for what's reported as against the law: kept past its twelve months till it's let go of again; 6B-11)
    await expect(admin.locator("#moderation [data-retention]")).toHaveText("What's past its time hasn't been let go of since the server started.");
    await server.retention.run();
    await admin.locator("#moderation").getByRole("button", { name: "Again", exact: true }).click();
    await expect(admin.locator("#moderation [data-retention]")).toContainText("reports and this log, 12 months");
    await card.getByRole("button", { name: "Hold (against the law)" }).click();
    await expect(admin.locator("#moderation [role=status]")).toHaveText("Held: kept, with the lines it carries, till you stop holding it.");
    await expect(admin.locator("#moderation [data-reports-held] li")).toContainText("Held: Ada, Abuse or harassment");
    expect(server.playerReports.list().reports[0].held).toBe(true);
    await admin.locator("#moderation [data-reports-held]").getByRole("button", { name: "Stop holding" }).click();
    await expect(admin.locator("#moderation [data-reports-held]")).toHaveCount(0);
    expect(server.playerReports.list().reports[0].held).toBeUndefined();
    await card.locator('input[name="reason"]').fill("Name-calling in the shouts");
    await card.locator('select[name="mute"]').selectOption("hour");
    await card.getByRole("button", { name: "Mute", exact: true }).click();
    await expect(admin.locator("#moderation [role=status]")).toHaveText("Ada can say nothing for 1 hour.");
    await expect(admin.locator("#moderation [data-reports-waiting]")).toHaveText("No reports are waiting.");
    // (By the name she goes by as a player, which the server's record of her holds: "Player", never changed here)
    await expect(admin.locator("#moderation [data-held]")).toContainText("Player: muted till");
    await expect(admin.locator("#moderation [data-audit] li")).toHaveCount(1);
    await expect(admin.locator("#moderation [data-audit]")).toContainText("Muted: Ada (Player)");
    await expect(admin.locator("#moderation [data-audit]")).toContainText("Name-calling in the shouts (the admin, on the server's computer, report r1)");

    // Ada's next line: refused, and she's told why
    await expect(async () => {
        await shout("Can anyone hear me?");
        await expect(ada.locator("#banner")).toContainText("You've been muted by whoever runs this server", { timeout: 5000 });
    }).toPass({ timeout: 60000 });
    await expect(theirs.locator(".chat-line.shout")).toHaveCount(1);

    // Lifted from the page: said again, and that's in the audit log too
    await admin.locator("#moderation [data-held]").getByRole("button", { name: "Lift" }).click();
    await expect(admin.locator("#moderation [data-held]")).toHaveText("Nobody is.");
    await expect(admin.locator("#moderation [data-audit] li")).toHaveCount(2);
    await expect(async () => {
        await shout("Sorry, Bryn");
        await expect(menu.locator(".chat-line.shout.mine").last()).toHaveText("You shout: Sorry, Bryn", { timeout: 5000 });
    }).toPass({ timeout: 60000 });


    // The Overview's Public worlds: on, what the server still lacks for them, who's in them; turned
    // off there, everyone in one is sent out at once and nobody's let in (the scaling plan's 6B-13)
    const inPublic = () => [...server.play.places.values()].filter((place) => place.world === made.world).length;

    await admin.locator('[data-tab="overview"]').click();

    const publics = admin.locator("#overview section.panel", { has: admin.getByRole("heading", { name: "Public worlds", exact: true }) });

    await expect(publics.locator("dl.facts")).toContainText("Public worldsOn");
    await expect(publics.locator("dl.facts")).toContainText("Ready for themNot yet");
    await expect(publics.locator("[data-public-lacks] li").first()).toContainText("a release of the server that opens public worlds and raises the cap past 8");
    expect(inPublic()).toBeGreaterThan(0);
    await publics.getByRole("button", { name: "Turn public worlds off" }).click();
    await expect(admin.locator("#confirmtitle")).toHaveText("Turn public worlds off");
    await expect(admin.locator("#confirmnote")).toContainText("Everyone in a public world is sent out now");
    await admin.locator("#confirmgo").click();
    await expect(publics.getByRole("button", { name: "Turn public worlds on" })).toBeVisible({ timeout: 30000 });
    await expect(publics.locator("dl.facts")).toContainText("Public worldsOff");
    await expect(publics.locator("dl.facts")).toContainText("Players in them now0");
    expect([server.settings.get("publicWorlds"), inPublic()]).toEqual([false, 0]);
    // (On again, for whatever's played after on this server)
    await publics.getByRole("button", { name: "Turn public worlds on" }).click();
    await expect(publics.getByRole("button", { name: "Turn public worlds off" })).toBeVisible({ timeout: 30000 });
    expect(server.settings.get("publicWorlds")).toBe(true);

    await Promise.all(contexts.map((context) => context.close()));
});

// What a public world asks before a player first goes in (the scaling plan's 6B-4), answered:
// born long ago, and their word on its rules
async function answerAge(page, { month = "6", year = "1990" } = {}) {
    await expect(page.locator("#worldasktitle")).toHaveText("Before you go into a public world", { timeout: 60000 });
    await page.locator("#worldaskmonth").selectOption(month);
    await page.locator("#worldaskyear").selectOption(year);
    await page.locator("#worldaskagree").check();
    await page.locator("#worldaskgo").click();
}

test("a public world: a newcomer's player code shown to save first, once; a new code made under You moves who they are on the server; that code on a second browser profile is the same player", async ({ browser }) => {
    test.setTimeout(480000);

    const [first, second] = [await browser.newContext(), await browser.newContext()];
    const [page, other] = [await first.newPage(), await second.newPage()];

    await ready(page, null);
    await ready(other, null);

    // (Public, written as the management will write it: server/access/cap.js)
    const made = await server.createWorld({ name: "Codefield", seed: 47, race: "human", characters: "own", settings: { open: true } });
    const stored = server.worlds.get(made.world);
    const access = server.access.world(made.world);
    const door = (on) => on.locator(`#titleserver li[data-world="${made.world}"]`);
    const code = /^([0-9A-Z]{6}-){8}[0-9A-Z]{6}$/;

    await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });

    // Their code first: shown, with why it matters; nothing more till they say it's saved
    await page.goto(`${base}/`);
    await door(page).getByRole("button").click();
    await answerAge(page);
    await expect(page.locator("#worldasktitle")).toHaveText("Save your player code first", { timeout: 60000 });
    await expect(page.locator("#worldasknote")).toContainText("Codefield is a public world. In it you're known by your player code alone");
    await expect(page.locator("#worldasksavecode")).toHaveText(code);
    await expect(page.locator("#createtitle")).toBeHidden();
    await page.locator("#worldaskgo").click();

    // Then their hero, made for the world, and in
    await expect(page.locator("#createtitle")).toHaveText("Your character for Codefield", { timeout: 60000 });
    await page.getByRole("button", { name: "Next: weapon" }).click();
    await page.getByRole("button", { name: "Next: name" }).click();
    await page.locator("#nameinput").fill("Wren");
    await page.getByRole("button", { name: "Begin" }).click();
    await playing(page, null, LONGER);

    const [known] = access.players();

    expect(access.players().length).toBe(1);
    expect(known.identity).toMatch(/^[0-9a-f-]{36}$/);

    // Asked once: back at the title and in again, straight to who plays, with no code to save
    await page.locator("#menubutton").click();
    await page.locator("#quitbutton").click();
    await expect(page.locator("#title")).toBeVisible();
    await door(page).getByRole("button").click();
    await expect(page.locator("#worldask").getByRole("button", { name: /^Wren/ })).toBeVisible({ timeout: 60000 });
    await expect(page.locator("#worldasktitle")).not.toHaveText("Save your player code first");
    // (Back from there is the title: no screen of worlds between)
    await page.locator("#worldaskback").click();
    await expect(page.locator("#worldask")).toBeHidden();
    await expect(page.locator("#worlds")).toBeHidden();

    // A new code, under You: pressed twice; the server knows them by it, the same player of the world
    await page.locator("#youbutton").click();

    const you = page.locator("#you");
    const was = await you.locator("#youid").textContent();

    expect(was).toBe(known.identity);
    await you.getByRole("button", { name: "Make a new code" }).click();
    await expect(you.locator("#youstatus")).toContainText("Press Make a new code again to go on.");
    expect(await you.locator("#youid").textContent()).toBe(was);
    await you.getByRole("button", { name: "Make a new code" }).click();
    await expect(you.locator("#youstatus")).toContainText("You have a new code. 1 server knows you by it now.", { timeout: 30000 });

    const now = await you.locator("#youid").textContent();

    expect(now).not.toBe(was);
    expect([server.access.players.get(was), server.access.players.get(now)?.name, access.playerByIdentity(now)?.id, access.playerByIdentity(was)]).toEqual([null, "Player", known.id, null]);
    await you.getByRole("button", { name: "Show my code" }).click();

    const mine = await you.locator("#youcodetext").textContent();

    expect(mine).toMatch(code);
    await you.getByRole("button", { name: "Back" }).click();

    // A second browser profile, with that code: the same player, their hero there to play; never asked to save it
    await other.goto(`${base}/`);
    await other.locator("#youbutton").click();
    await other.getByRole("button", { name: "Use my code from another device" }).click();
    await other.locator("#worldaskplayercode").fill(mine);
    await other.locator("#worldask").getByRole("button", { name: "Use this code" }).click();
    await expect(other.locator("#youid")).toHaveText(now);
    await other.locator("#you").getByRole("button", { name: "Back" }).click();
    await door(other).getByRole("button").click();
    await expect(other.locator("#worldask").getByRole("button", { name: /^Wren/ })).toBeVisible({ timeout: 60000 });
    await expect(other.locator("#worldasktitle")).not.toHaveText("Save your player code first");
    expect(access.players().map((player) => player.id)).toEqual([known.id]);

    await first.close();
    await second.close();
});

test("a public world: asked the month and year they were born and its rules before first going in; an answer under 13 kept out, and remembered on the device", async ({ browser }) => {
    test.setTimeout(240000);

    const context = await browser.newContext();
    const page = await context.newPage();

    await ready(page, null);

    // (Public, written as the management will write it: server/access/cap.js)
    const made = await server.createWorld({ name: "Agefield", seed: 48, race: "human", characters: "own", settings: { open: true } });
    const stored = server.worlds.get(made.world);
    const door = page.locator(`#titleserver li[data-world="${made.world}"]`);
    const young = "You can't go into public worlds. You can still play on your own, or in a world someone you know invites you to.";
    const year = new Date().getFullYear();
    // (How many players the server knows, and how many of them it keeps as under 13: other
    // tests' players are there too)
    const known = () => Object.values(server.access.players.players).length;
    const kept = () => Object.values(server.access.players.players).filter((player) => player.ageBand === "under13").length;
    const before = known();

    await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });
    await page.goto(`${base}/`);
    await door.getByRole("button").click();

    // The question: neutral (nothing chosen for them, nothing saying which answers are let in), with the rules
    await expect(page.locator("#worldasktitle")).toHaveText("Before you go into a public world", { timeout: 60000 });
    await expect(page.locator("#worldasknote")).toHaveText("A public world is open to people you don't know. Tell us the month and the year you were born. Only an age range is kept, never the date.");
    await expect(page.locator("#worldaskmonth")).toHaveValue("");
    await expect(page.locator("#worldaskyear")).toHaveValue("");
    await expect(page.locator("#worldaskmonth option")).toHaveCount(13);
    await expect(page.locator("#worldaskyear option")).toHaveCount(122);
    await expect(page.locator("#worldaskyear option").nth(1)).toHaveText(String(year));
    await expect(page.locator("#worldaskrules li")).toHaveCount(5);
    for (const part of ["#worldasknote", "#worldaskrules", ".ask-agree"]) {
        await expect(page.locator(`#worldask ${part}`)).not.toContainText(/13|thirteen|old enough|too young|under/i);
    }

    // (Nor a link to anywhere that does: the server's rules and privacy pages are under You)
    await expect(page.locator("#worldask a")).toHaveCount(0);

    // Nothing goes anywhere without a month, a year and their word on the rules
    await page.locator("#worldaskgo").click();
    await expect(page.locator("#worldaskstatus")).toHaveText("Choose the month and the year you were born.");
    await page.locator("#worldaskmonth").selectOption("6");
    await page.locator("#worldaskyear").selectOption(String(year - 9));
    await page.locator("#worldaskgo").click();
    await expect(page.locator("#worldaskstatus")).toHaveText("A public world needs your word that you'll keep to its rules.");
    expect([known(), kept()]).toEqual([before, 0]);

    // Under 13: told they can't, the world not gone into; the server keeps the band alone
    await page.locator("#worldaskagree").check();
    await page.locator("#worldaskgo").click();
    await expect(page.locator("#worldaskstatus")).toHaveText(young, { timeout: 30000 });
    await expect(page.locator("#worldaskgo")).toBeHidden();
    await expect.poll(() => [known(), kept()]).toEqual([before + 1, 1]);
    expect(server.access.world(made.world).players()).toEqual([]);

    // Remembered: asked for the world again, they're told the same, and not asked
    await page.locator("#worldaskback").click();
    await door.getByRole("button").click();
    await expect(page.locator("#worldaskstatus")).toHaveText(young, { timeout: 30000 });
    await expect(page.locator("#worldaskmonth")).toHaveCount(0);

    // Remembered on the device too: as someone new (their identity gone), the question isn't asked again
    await page.evaluate(() => localStorage.removeItem("pellagos.player"));
    await page.goto(`${base}/`);
    await door.getByRole("button").click();
    await expect(page.locator("#worldaskstatus")).toHaveText(young, { timeout: 30000 });
    await expect(page.locator("#worldaskmonth")).toHaveCount(0);
    expect([known(), kept()]).toEqual([before + 1, 1]);

    await context.close();
});

test("under You: a file of what the servers they play on keep of them, then deleted (pressed twice); the server's privacy and rules pages, with how to reach whoever runs it", async ({ browser }) => {
    test.setTimeout(360000);

    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();

    await ready(page, null);

    // (Public, written as the management will write it: server/access/cap.js)
    const made = await server.createWorld({ name: "Keptfield", seed: 49, race: "human", characters: "own", settings: { open: true } });
    const stored = server.worlds.get(made.world);
    const access = server.access.world(made.world);

    await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });
    await page.goto(`${base}/`);
    await page.locator(`#titleserver li[data-world="${made.world}"]`).getByRole("button").click();

    await answerAge(page);
    await expect(page.locator("#worldasktitle")).toHaveText("Save your player code first", { timeout: 60000 });
    await page.locator("#worldaskgo").click();
    await expect(page.locator("#createtitle")).toHaveText("Your character for Keptfield", { timeout: 60000 });
    await page.getByRole("button", { name: "Next: weapon" }).click();
    await page.getByRole("button", { name: "Next: name" }).click();
    await page.locator("#nameinput").fill("Wren");
    await page.getByRole("button", { name: "Begin" }).click();
    await playing(page, null, LONGER);

    const [known] = access.players();

    expect(server.access.players.get(known.identity)?.ageBand).toBe("adult");
    await page.locator("#menubutton").click();
    await page.locator("#quitbutton").click();
    await expect(page.locator("#title")).toBeVisible();

    // What this server keeps of them, as a file: their record, and who they are in the world
    await page.locator("#youbutton").click();

    const you = page.locator("#you");
    const [download] = await Promise.all([page.waitForEvent("download"), you.getByRole("button", { name: "See what servers keep of me" }).click()]);
    const kept = JSON.parse(await (await import("node:fs/promises")).readFile(await download.path(), "utf8"));

    expect(download.suggestedFilename()).toMatch(/^Pellagos-kept-.+\.json$/);
    await expect(you.locator("#youstatus")).toHaveText("Saved what 1 server keeps of you as a file.");
    expect(kept.player).toBe(known.identity);
    expect(kept.servers.length).toBe(1);
    expect([kept.servers[0].kept.player.id, kept.servers[0].kept.player.ageBand]).toEqual([known.identity, "adult"]);
    expect(kept.servers[0].kept.worlds.map((world) => [world.world, world.name, world.player, world.heroes.map((hero) => hero.name)])).toEqual([[made.world, "Keptfield", known.id, ["Wren"]]]);
    await expect(you.locator(".you-links a")).toHaveText(["What a server keeps about you", "The rules of public worlds"]);

    // Deleted: said first what it does; pressed again, the server keeps nothing of them by name
    await you.getByRole("button", { name: "Delete what servers keep of me" }).click();
    await expect(you.locator("#youstatus")).toContainText("Press Delete what servers keep of me again to go on.");
    expect(server.access.players.get(known.identity)).not.toBeNull();
    await you.getByRole("button", { name: "Delete what servers keep of me" }).click();
    await expect(you.locator("#youstatus")).toHaveText("1 server deleted what it kept of you. Still kept: reports others made of you, for up to 12 months.", { timeout: 30000 });
    expect(server.access.players.get(known.identity)).toBeNull();
    expect(access.playerByIdentity(known.identity)).toBeNull();
    expect(access.players().map((player) => [player.id, player.identity])).toEqual([[known.id, null]]);

    // Asked again, there's nothing to give
    const [again] = await Promise.all([page.waitForEvent("download"), you.getByRole("button", { name: "See what servers keep of me" }).click()]);

    expect(JSON.parse(await (await import("node:fs/promises")).readFile(await again.path(), "utf8")).servers[0].kept).toBeNull();

    // The server's own pages: what's kept and the rules, and how to reach whoever runs it once that's set
    await page.goto(`${base}/privacy.html`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What a server keeps about you");
    await expect(page.locator("#contact")).toHaveText("Their address is on the server's own page.");
    await expect(page.locator("table tbody tr")).toHaveCount(10);

    const contact = server.settings.get("contact");

    await server.settings.change({ contact: "owner@example.org" });
    await page.reload();
    await expect(page.locator("#contact")).toContainText("owner@example.org");
    await page.getByRole("link", { name: "The rules of public worlds" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The rules of public worlds");
    await expect(page.locator("#rules li")).toHaveCount(5);
    await expect(page.locator("#contact")).toContainText("owner@example.org");
    await server.settings.change({ contact });

    await context.close();
});

test("Multiplayer, Public Worlds: a server's public worlds listed, with none that isn't public; one tapped is asked what a public world asks, and gone into", async ({ browser }) => {
    test.setTimeout(360000);

    const context = await browser.newContext();
    const page = await context.newPage();

    await ready(page, null);
    // (The game's own list of servers names the official one, which isn't here: this server's own, for the test)
    await page.route("**/public-servers.json", (route) => route.fulfill({ json: { version: 1, servers: [{ name: "Here", address: base }] } }));

    const made = await server.createWorld({ name: "Listfield", seed: 50, race: "human", characters: "own", settings: { open: true } });
    const other = await server.createWorld({ name: "Hearthfield", seed: 51, race: "human", characters: "own", settings: { open: true } });
    const stored = server.worlds.get(made.world);
    const row = (world) => page.locator(`#publicslist li[data-world="${world.world}"]`);

    // Not public yet: neither's among the public worlds (others' may be, from the tests before)
    await page.goto(`${base}/`);
    await page.locator("#multiplayerbutton").click();
    await page.locator("#mppublic").click();
    await expect(page.locator("#publicstitle")).toHaveText("Public Worlds");
    await expect(page.locator("#publicsnote")).not.toHaveText("Looking for public worlds…", { timeout: 30000 });
    await expect(row(made)).toHaveCount(0);
    await expect(row(other)).toHaveCount(0);
    await page.locator("#publicsback").click();

    // Made public: listed, by its name, its server and who's in; the other still isn't
    await stored.writeMeta({ settings: { ...stored.meta.settings, public: true } });
    await page.locator("#mppublic").click();
    await expect(row(made).locator(".name")).toHaveText("Listfield", { timeout: 30000 });
    await expect(row(made).locator(".badge")).toContainText("Public");
    await expect(row(made).locator(".about")).toHaveText(/^On .+ · 0 of \d+ in$/);
    await expect(row(other)).toHaveCount(0);

    // Tapped: what a public world asks first, then their hero, and in
    await row(made).getByRole("button").click();
    await expect(page.locator("#publics")).toBeHidden();
    await answerAge(page);
    await expect(page.locator("#worldasktitle")).toHaveText("Save your player code first", { timeout: 60000 });
    await page.locator("#worldaskgo").click();
    await expect(page.locator("#createtitle")).toHaveText("Your character for Listfield", { timeout: 60000 });
    await page.getByRole("button", { name: "Next: weapon" }).click();
    await page.getByRole("button", { name: "Next: name" }).click();
    await page.locator("#nameinput").fill("Wren");
    await page.getByRole("button", { name: "Begin" }).click();
    await playing(page, null, LONGER);
    expect(server.access.world(made.world).players().length).toBe(1);

    await context.close();
});

test("a world's moderator: Moderate this world from the World panel shows the reports made in it; a player muted and the mute lifted, banned for a day, a report dismissed; what a moderator may not do refused, saying why", async ({ page }) => {
    await ready(page, null);

    const made = await server.createWorld({ name: "Wardenfell", seed: 43, race: "human", heroes: "kept" });
    const { link } = await server.manage.invite(made.world);
    const { key } = await server.access.issueKey(made.world, { label: "Moderators", role: "moderator" });
    const access = server.access.world(made.world);
    // Two others who've been in: a player, and the world's owner; and a report of each
    const come = async (by) => (await (await fetch(`${base}/api/v1/enter`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ world: made.world, key: by, net: NET_VERSION, speaks: SPEAKS }) })).json()).player;
    const [pest, owner] = [await come(made.playerKey), await come(made.ownerKey)];

    expect([access.player(pest).role, access.player(owner).role]).toEqual(["player", "owner"]);

    // (In by a moderator's key: a character made for the world first)
    await page.goto(link.replace(/key=[^&]+/, `key=${key}`));
    await expect(page.locator("#createtitle")).toHaveText("Your character for Wardenfell", { timeout: 60000 });
    await page.getByRole("button", { name: "Next: weapon" }).click();
    await page.getByRole("button", { name: "Next: name" }).click();
    await page.locator("#nameinput").fill("Wren");
    await page.getByRole("button", { name: "Begin" }).click();
    await playing(page, null, LONGER);

    const me = (await page.evaluate(() => window.pellagos.game.me)).split(".")[0];

    expect(access.player(me).role).toBe("moderator");

    const first = server.playerReports.make({ world: made.world, why: "spam", by: { player: me, identity: null, name: "Wren" }, about: { player: pest, identity: null, name: "Pest" }, lines: [{ at: new Date().toISOString(), from: pest, name: "Pest", channel: "shout", text: "Buy gold at grobnar dot zib", to: [me] }] });
    const second = server.playerReports.make({ world: made.world, why: "abuse", by: { player: pest, identity: null, name: "Pest" }, about: { player: owner, identity: null, name: "Bram" } });

    expect([first.ok, second.ok]).toEqual([true, true]);

    // The World panel: Moderation, for a moderator; never the world's deletion
    await page.locator("#menubutton").click();
    await page.locator("#worldbutton").click();

    const panel = page.locator("#worldpanel");
    const mod = page.locator("#worldmod");

    await expect(panel.locator("#worldpanelnote")).toContainText("You came in as its moderator.");
    await expect(panel.locator("#worldpanelmod")).toBeVisible();
    await expect(panel.locator("#worldpaneldeleting")).toBeHidden();
    await panel.getByRole("button", { name: "Moderate this world…" }).click();
    await expect(mod).toBeVisible();
    await expect(mod.locator("#worldmodnote")).toContainText("You're a moderator of this world.");

    // Its reports, newest first, with what was said; who's here (themselves, with nothing to do to themselves)
    const reports = mod.locator("#worldmodreports li");

    await expect(reports).toHaveCount(2);
    await expect(reports.nth(0)).toContainText("Bram: Abuse");
    await expect(reports.nth(1)).toContainText("Pest: Spam");
    await expect(reports.nth(1)).toContainText("Reported by Wren");
    await expect(reports.nth(1)).toContainText("Pest: Buy gold at grobnar dot zib");
    await expect(mod.locator("#worldmodhere li")).toHaveCount(1);
    await expect(mod.locator("#worldmodhere li")).toContainText("Wren");
    await expect(mod.locator("#worldmodhere li")).toContainText("You");
    await expect(mod.locator("#worldmodhere li button")).toHaveCount(0);
    await expect(mod.locator("#worldmodmuted")).toContainText("Nobody's muted in this world.");

    // An owner is nobody a moderator may act on: refused, saying why, and nothing done
    await reports.nth(0).getByRole("button", { name: "Mute" }).click();
    await expect(mod.locator("#worldmodstatus")).toHaveText("You can't do that to an owner or another moderator of this world.");
    expect(access.isMuted(owner)).toBe(false);
    await reports.nth(0).getByRole("button", { name: "Dismiss" }).click();
    await expect(mod.locator("#worldmodstatus")).toHaveText("Report dismissed.");
    await expect(reports).toHaveCount(1);
    expect(server.playerReports.get(second.id).reviewed.outcome).toBe("dismissed");

    // The pest muted for an hour, with why: the report answered, the mute listed; then lifted
    await mod.locator("#worldmodfor").selectOption("hour");
    await mod.locator("#worldmodreason").fill("Adverts in shout");
    await reports.nth(0).getByRole("button", { name: "Mute" }).click();
    await expect(mod.locator("#worldmodstatus")).toHaveText("Pest muted.");
    await expect(mod.locator("#worldmodreports")).toContainText("No reports waiting.");
    await expect(mod.locator("#worldmodmuted li")).toContainText("Adverts in shout");
    expect(access.isMuted(pest)).toBe(true);
    expect(server.playerReports.get(first.id).reviewed.outcome).toBe("upheld");
    expect(server.audit.list(1)[0]).toMatchObject({ by: `a moderator (${me})`, action: "mute", reason: "Adverts in shout", report: first.id });
    expect(Date.parse(server.audit.list(1)[0].until) - Date.now()).toBeLessThanOrEqual(3600000);
    await mod.locator("#worldmodmuted li").getByRole("button", { name: "Lift" }).click();
    await expect(mod.locator("#worldmodstatus")).toHaveText("Mute lifted.");
    expect(access.isMuted(pest)).toBe(false);

    // Banned for a day, from another report of them: listed, and not a moderator's to lift
    const third = server.playerReports.make({ world: made.world, why: "cheating", by: { player: owner, identity: null, name: "Bram" }, about: { player: pest, identity: null, name: "Pest" } });

    expect(third.ok).toBe(true);
    await page.locator("#worldmodback").click();
    await panel.getByRole("button", { name: "Moderate this world…" }).click();
    await expect(reports).toHaveCount(1);
    await expect(reports.nth(0)).toContainText("Pest: Cheating");
    await mod.locator("#worldmodfor").selectOption("day");
    await reports.nth(0).getByRole("button", { name: "Ban" }).click();
    await expect(mod.locator("#worldmodstatus")).toHaveText("Pest banned.");
    await expect(mod.locator("#worldmodbanned li")).toContainText("Pest");
    await expect(mod.locator("#worldmodbanned li")).toContainText("Till ");
    await expect(mod.locator("#worldmodbanned li button")).toHaveCount(0);
    expect(access.player(pest).role).toBe("banned");
    expect(Date.parse(access.player(pest).banned.until) - Date.now()).toBeGreaterThan(23 * 3600000);
    await page.locator("#worldmodback").click();
    await expect(mod).toBeHidden();
    await expect(panel).toBeVisible();
});

test("a game in a world on a server that takes beacons tells it how the game runs, counted on Health with nothing of who; with Send crash reports turned off, it tells nothing", async ({ page, browser }) => {
    const made = await server.createWorld({ name: "Lanternreach", seed: 44, race: "human", heroes: "kept" });
    const { link } = await server.manage.invite(made.world);
    const beacons = () => server.metrics.clients().beacons;
    const into = async (one, name, { crashes = true } = {}) => {
        await ready(one, null);

        if (!crashes) {
            await one.addInitScript(() => localStorage.setItem("pellagos.settings", JSON.stringify({ ...JSON.parse(localStorage.getItem("pellagos.settings") ?? "{}"), sendCrashes: false })));
        }

        // (`?beacon=2`: one every two seconds, where a game sends one a minute)
        await one.goto(link.replace("/#", "/?beacon=2#"));
        await expect(one.locator("#createtitle")).toHaveText("Your character for Lanternreach", { timeout: 60000 });
        await one.getByRole("button", { name: "Next: weapon" }).click();
        await one.getByRole("button", { name: "Next: name" }).click();
        await one.locator("#nameinput").fill(name);
        await one.getByRole("button", { name: "Begin" }).click();
        await playing(one, null, LONGER);
    };

    expect(link).toContain("/#");
    await server.settings.change({ clientBeacons: true });

    try {
        // Crash reports off: in the world a while, and nothing told
        const quiet = await (await browser.newContext()).newPage();

        await into(quiet, "Hush", { crashes: false });
        await quiet.waitForTimeout(7000);
        expect(beacons()).toBe(0);
        await quiet.context().close();

        // As shipped (crash reports on): a beacon, counted by the kind of device and the build alone
        await into(page, "Wren");
        await expect.poll(beacons, { timeout: 30000 }).toBeGreaterThan(0);

        const told = server.metrics.clients();

        expect(told.devices.map((one) => one.device)).toEqual(["desktop"]);
        expect(told.devices[0].frame.p50).toBeGreaterThan(0);
        expect(told.memory.length).toBe(1);

        const text = server.metrics.registry.text().split("\n").filter((line) => line.startsWith("pellagos_client_")).join("\n");
        const me = (await page.evaluate(() => window.pellagos.game.me)).split(".")[0];

        expect(text).not.toContain(me);
        expect(text).not.toContain(made.world);
        expect(text).not.toContain("Wren");
    } finally {
        await server.settings.change({ clientBeacons: false });
    }
});
