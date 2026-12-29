// The game's page-side modules that need no screen: saving, heroes, the loader
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { cleanName, defaultHero, HERO_PEOPLES, heroOfPeople, HUMAN_TONES, randomHero, suggestName, tonesOf } from "../client/js/app/heroes.js";
import { LOOKS } from "../client/js/characters/peoples.js";
import { formatBytes, Loader } from "../client/js/app/loader.js";
import { ICONS, ITEM_ICONS } from "../client/js/app/icons.js";
import { messagePlace, PARTY_ICON, partyFit, PLATE_SIZE, plateScale } from "../client/js/app/hud.js";
import { memberKind, musterWords, NANNY_LABEL, NANNY_WHAT, nannyNote, nannyWords, PLAYERS_PAGE, playersPage, playerStatus, QUICK_PHRASES, timeLeft, unreadLabel } from "../client/js/app/partypanel.js";
import { buildingsOf, compassTurn, interiorColours, mapColours, Minimap, paintPatch, paintingPatch, treesOf } from "../client/js/app/minimap.js";
import { ACTIONS, actionOf, assignable, DIRECTIONS, directionOf, drawWheel, flicked, flickReach, FLIP, iconOf, offensive, pickerEntries, PLACES, QUICK, QUICK_SHOWN, QUICK_TWO, readWheels, ROLES, rolesOf, sectorPath, wheelPlace, WHEELS, whomFor } from "../client/js/app/wheel.js";
import { SPELLS } from "../client/js/core/spells.js";
import { EMOTES } from "../client/js/core/emotes.js";
import { ABILITIES, ITEMS, Progress } from "../client/js/core/progress.js";
import { isGuid } from "../client/js/core/guid.js";
import { BLOCKS, blocksOf, clearSave, enterWorld, exportCharacter, forgetCharacter, forgetWorld, hearRefusal, importCharacter, isHero, keepCharacter, keepVisitor, keepWorldClassic, loadCharacters, loadExplored, loadLegends, loadLocalWorld, loadMarkers, loadMessages, loadPin, loadPlace, loadProgress, loadSave, loadSettings, loadStanding, loadTalks, loadTold, loadVitals, loadWheels, loadWorld, loadWorlds, makeWorld, MOST_CHARACTERS, MOST_WORLDS, newSeed, PLAY_SETTINGS, playedSave, playSettingsOf, renameWorld, SAVE_VERSION, saveExplored, saveMarkers, saveMessages, savePin, savePlace, saveProgress, saveSettings, saveStanding, saveTalks, saveTold, saveVitals, saveWheels, saveWorld, SETTINGS_DEFAULTS, stayOf, visitorOf, MOST_VISITORS, writeSave, worldClassic } from "../client/js/app/save.js";
import { ago, KEPT_FROM, keepMessage, MESSAGES_KEPT } from "../client/js/app/journal.js";
import { encode } from "../client/js/core/wire.js";
import { Standing } from "../client/js/core/standing.js";
import { Explored } from "../client/js/core/explored.js";
import { BEARDS, HAIRSTYLES } from "../client/js/characters/hair.js";
import { MACRO_DEFAULTS } from "../client/js/characters/macro.js";
import { createRandom } from "../client/js/core/random.js";
import { GROUND } from "../client/js/core/setpieces/pieces.js";
import { WEAPONS } from "../client/js/core/weapons.js";
import { aboutOf, guardOf, heroEquipment, HOST_EVENTS } from "../client/js/app/game.js";
import { BOUGHT } from "../client/js/core/host.js";
import { UNIT_ORDERS } from "../client/js/core/followers.js";
import { distanceLabel, iconAbout } from "../client/js/app/worldmap.js";
import { ICON_KINDS, ICON_NAMES } from "../client/js/app/mapicons.js";
import { clearAlong, weaponNumbers } from "../client/js/app/creator.js";
import { generateWorld } from "../client/js/core/world.js";
import { buildWorld } from "../client/js/core/overworld.js";

// A stand-in for the browser's local storage (or one that refuses, as in private browsing)
function useStorage({ refuse = false } = {}) {
    const items = new Map();

    globalThis.localStorage = {
        getItem: (key) => {
            if (refuse) {
                throw new Error("SecurityError");
            }

            return items.get(key) ?? null;
        },
        setItem: (key, value) => {
            if (refuse) {
                throw new Error("QuotaExceededError");
            }

            items.set(key, String(value));
        },
        removeItem: (key) => items.delete(key),
    };

    return items;
}

describe("saving (save.js)", () => {
    it("keeps the hero and the seed of their world, and gives them back", () => {
        useStorage();

        const hero = { ...defaultHero(), name: "Wren", weapon: "bow" };
        const made = { hero, seed: 99, created: "2026-10-07T10:00:00.000Z" };

        assert.equal(writeSave(made), true);
        assert.match(made.id, /^[a-z0-9]{8}$/, "given an id of its own");

        const save = loadSave(WEAPONS);

        assert.equal(save.version, SAVE_VERSION);
        assert.deepEqual([save.id, save.seed, save.created], [made.id, 99, made.created], "started when it was made (what's kept of it is marked so)");
        assert.ok(isGuid(made.hero.guid), "their own id, the same wherever they go");
        assert.deepEqual(save.hero, { ...hero, guid: made.hero.guid });
        writeSave(save);
        assert.equal(loadSave(WEAPONS).hero.guid, made.hero.guid, "and kept");

        clearSave();
        assert.equal(loadSave(WEAPONS), null);
    });

    it("sets aside saves it can't play: another version, a nameless hero, an unknown weapon", () => {
        const items = useStorage();
        const hero = { ...defaultHero(), name: "Wren" };
        const id = "abcd1234";
        const created = "2026-10-07T10:00:00.000Z";

        items.set("pellagos.characters", JSON.stringify({ ids: [id], last: id }));

        for (const save of [{ version: 0, hero, seed: 1 }, { version: SAVE_VERSION, hero: { ...hero, name: "  " }, seed: 1 }, { version: SAVE_VERSION, hero: { ...hero, weapon: "rocket" }, seed: 1 }, { version: SAVE_VERSION, hero, seed: "x" }, { version: SAVE_VERSION, hero, seed: 1, id: "other123" }]) {
            items.set(`pellagos.${id}.save`, JSON.stringify({ id, created, ...save }));
            assert.equal(loadSave(WEAPONS), null);
            assert.deepEqual(loadCharacters(WEAPONS), []);
        }

        items.set(`pellagos.${id}.save`, "{ not json");
        assert.equal(loadSave(WEAPONS), null);
        assert.equal(isHero(hero, WEAPONS), true);
    });

    it("keeps up to six characters, each apart from the others; carries on with the one played last; a seventh isn't kept till one's forgotten", () => {
        useStorage();

        const hero = (name) => ({ ...defaultHero(), name });
        const made = ["Ash", "Briar", "Cole", "Dun", "Ember", "Fen"].map((name, i) => ({ hero: hero(name), seed: 10 + i, created: `2026-10-0${i + 1}T10:00:00.000Z` }));

        for (const save of made) {
            assert.equal(writeSave(save), true);
        }

        assert.equal(MOST_CHARACTERS, 6);
        assert.equal(new Set(made.map(({ id }) => id)).size, 6);
        assert.equal(loadSave(WEAPONS).hero.name, "Fen", "the last made, the last played");
        assert.deepEqual(loadCharacters(WEAPONS).map(({ hero: { name } }) => name), ["Fen", "Ember", "Dun", "Cole", "Briar", "Ash"], "the one played last first");

        // Each's own: what one's kept isn't another's
        assert.equal(saveTalks(made[0], { memory: { barkeep: { talks: 1, flags: [] } }, knowledge: new Set() }), true);
        assert.deepEqual(loadTalks(made[1]), { memory: {}, knowledge: [] });
        assert.deepEqual(loadTalks(made[0]).memory, { barkeep: { talks: 1, flags: [] } });

        // Played: the one carried on with
        assert.equal(playedSave(made[2]), true);
        assert.equal(loadSave(WEAPONS).hero.name, "Cole");
        assert.equal(loadCharacters(WEAPONS)[0].hero.name, "Cole");

        // A seventh: not till one's forgotten
        const seventh = { hero: hero("Gale"), seed: 99, created: "2026-10-08T10:00:00.000Z" };

        assert.equal(writeSave(seventh), false);
        assert.equal(seventh.id, undefined);
        assert.equal(loadCharacters(WEAPONS).length, 6);
        assert.equal(forgetCharacter(made[0].id), true);
        assert.equal(writeSave(seventh), true);
        assert.deepEqual(loadCharacters(WEAPONS).map(({ hero: { name } }) => name).sort(), ["Briar", "Cole", "Dun", "Ember", "Fen", "Gale"]);
        assert.equal(loadSave(WEAPONS).hero.name, "Gale");
    });

    it("forgets a character for good, everything kept of them and their place in each world with it, the worlds staying; carries on with the latest played of those left", () => {
        const items = useStorage();
        const [ash, briar] = [
            { hero: { ...defaultHero(), name: "Ash" }, seed: 10, created: "2026-10-01T10:00:00.000Z", played: "2026-10-05T10:00:00.000Z" },
            { hero: { ...defaultHero(), name: "Briar" }, seed: 11, created: "2026-10-02T10:00:00.000Z", played: "2026-10-06T10:00:00.000Z" },
        ];

        writeSave(ash);
        writeSave(briar);
        saveProgress(briar, new Progress({ gold: 30 }));
        saveWorld(briar, { version: 1, seed: 11, turn: 3 });
        savePlace(briar, { x: 1, y: 2, facing: 0 });
        saveVitals(briar, { hp: 5 });
        assert.ok([...items.keys()].some((key) => key.startsWith(`pellagos.${briar.id}.`)));

        assert.equal(forgetCharacter(briar.id), true);
        assert.equal(loadSave(WEAPONS).hero.name, "Ash");
        assert.deepEqual([loadProgress(briar), loadPlace(briar), loadVitals(briar)], [{}, null, null]);

        // (Their world stays, its war with it, with nobody in it: what's kept under their id is its)
        assert.deepEqual([...items.keys()].filter((key) => key.startsWith(`pellagos.${briar.id}.`)).sort(), [`pellagos.${briar.id}.about`, `pellagos.${briar.id}.world`], "nothing of them left");
        assert.deepEqual(loadLocalWorld(briar.id).places, {});
        assert.equal(loadWorld(briar).turn, 3);

        // (One that isn't kept: nothing to forget)
        assert.equal(forgetCharacter(briar.id), false);
        assert.equal(forgetCharacter(ash.id), true);
        assert.equal(loadSave(WEAPONS), null);
    });

    it("moves the one character kept before there could be several under an id of its own, all of it, even what was kept a moment out from it; once, however often what's under the old keys comes back", () => {
        const items = useStorage();
        const hero = { ...defaultHero(), name: "Wren" };
        const old = { version: 1, hero, seed: 7, created: "2026-10-01T10:00:00.000Z" };

        items.set("pellagos.save", JSON.stringify(old));
        items.set("pellagos.progress", JSON.stringify({ created: old.created, seed: 7, format: 2, gold: 55, skills: { blade: 40 } }));
        // (Kept a moment out from it, as a new character's first keys could be: its still)
        items.set("pellagos.talks", JSON.stringify({ created: "2026-10-01T10:00:00.001Z", seed: 7, memory: { barkeep: { talks: 3, flags: [] } }, knowledge: ["orc"] }));
        items.set("pellagos.world", encode({ created: old.created, seed: 7, war: { version: 1, seed: 7, turn: 12 } }));
        // (Another world's: not its)
        items.set("pellagos.place", JSON.stringify({ created: old.created, seed: 8, place: { x: 1, y: 2, facing: 0 } }));

        const save = loadSave(WEAPONS);

        assert.deepEqual([save.version, save.hero, save.seed, save.created], [SAVE_VERSION, { ...hero, guid: save.hero.guid }, 7, old.created]);
        assert.ok(isGuid(save.hero.guid), "given an id of its own, as one kept before characters had ids");
        assert.equal(loadSave(WEAPONS).hero.guid, save.hero.guid, "and kept with it");
        assert.equal(loadProgress(save).gold, 55);
        assert.deepEqual(loadTalks(save), { memory: { barkeep: { talks: 3, flags: [] } }, knowledge: ["orc"] });
        assert.equal(loadWorld(save).turn, 12);
        assert.equal(loadPlace(save), null);
        assert.deepEqual([...items.keys()].filter((key) => /^pellagos\.[a-z]+$/.test(key)).sort(), ["pellagos.characters", "pellagos.worlds"], "the old keys let go (their world one of the worlds now)");

        // The old keys back again (as a page's script might put them): the same character, moved already
        saveProgress(save, new Progress({ gold: 80 }));
        items.set("pellagos.save", JSON.stringify(old));
        items.set("pellagos.progress", JSON.stringify({ created: old.created, seed: 7, format: 2, gold: 55 }));

        assert.deepEqual(loadCharacters(WEAPONS).map(({ id }) => id), [save.id]);
        assert.equal(loadProgress(loadSave(WEAPONS)).gold, 80, "what it's grown into since kept");
        assert.equal(items.has("pellagos.progress"), false);
    });

    it("keeps worlds apart from characters: one kept before given a world of their own, named for them, what was kept of them there as it was; another made, and gone into, what they carry going with them and what each world keeps of them staying in it", () => {
        const items = useStorage();
        const hero = { ...defaultHero(), name: "Wren" };
        const id = "abcd1234";
        const created = "2026-10-01T10:00:00.000Z";
        const old = { created, seed: 7 };

        // Kept before worlds were apart: their save, and what's kept of them and their world
        items.set("pellagos.characters", JSON.stringify({ ids: [id], last: id }));
        items.set(`pellagos.${id}.save`, JSON.stringify({ version: SAVE_VERSION, id, hero, seed: 7, created, played: created }));
        saveTalks({ id, ...old }, { memory: { barkeep: { talks: 3, flags: [] } }, knowledge: new Set(["orc"]) });
        saveProgress({ id, ...old }, new Progress({ gold: 55 }));
        saveWorld({ id, ...old }, { version: 1, seed: 7, turn: 12 });

        const [wren] = loadCharacters(WEAPONS);
        const [own] = loadWorlds();

        assert.deepEqual([own.id, own.name, own.seed, own.created], [id, "Wren's world", 7, created], "their own, under their id, made from their seed when they were");
        assert.equal(wren.world, id);

        const home = stayOf(wren);

        assert.deepEqual([home.place, home.war], [{ id, created, seed: 7 }, { id, created, seed: 7 }], "what was kept of them, where it was");
        assert.deepEqual(loadTalks(home.place).knowledge, ["orc"]);
        assert.equal(loadWorld(home.war).turn, 12);
        assert.equal(loadProgress(wren).gold, 55);

        // Another world made, and gone into: theirs from now; what they carry goes with them, and
        // what its folk know of them is its own
        const { world: vale } = makeWorld({ name: "  Thornvale ", seed: 21 });

        assert.deepEqual([vale.name, vale.seed, vale.places], ["Thornvale", 21, {}]);
        assert.notEqual(vale.id, id);

        const there = enterWorld(wren, vale.id);

        assert.equal(wren.world, vale.id);
        assert.equal(loadSave(WEAPONS).world, vale.id, "and kept so");
        assert.equal(there.world.seed, 21);
        assert.equal(there.place.seed, 21);
        assert.ok(![id, vale.id].includes(there.place.id), "a place of their own in it");
        assert.deepEqual(loadTalks(there.place), { memory: {}, knowledge: [] }, "nobody there knows them");
        assert.equal(loadWorld(there.war), null, "its war not begun");
        saveTalks(there.place, { memory: {}, knowledge: new Set(["troll"]) });
        saveWorld(there.war, { version: 1, seed: 21, turn: 2 });
        saveProgress(wren, new Progress({ gold: 80 }));

        // Back in their own: as they left it, with what they carry now
        const back = enterWorld(wren, id);

        assert.deepEqual(back.place, home.place);
        assert.deepEqual(loadTalks(back.place).knowledge, ["orc"]);
        assert.equal(loadWorld(back.war).turn, 12);
        assert.equal(loadProgress(wren).gold, 80);
        assert.deepEqual(loadTalks(enterWorld(wren, vale.id).place).knowledge, ["troll"], "and Thornvale's as they left it");
        assert.deepEqual(loadWorlds().map(({ name }) => name).sort(), ["Thornvale", "Wren's world"]);

        // (Renamed; and not into a world that isn't kept)
        assert.equal(renameWorld(vale.id, "Thornwood"), true);
        assert.equal(loadLocalWorld(vale.id).name, "Thornwood");
        assert.equal(renameWorld(vale.id, "  "), false);
        assert.equal(enterWorld(wren, "zzzz9999"), null);
        assert.equal(wren.world, vale.id);

        // (How each is opened to others is its own: by views till it's set to Classic, kept with
        // the world through a rename and a going in, and nothing to do with another's)
        const other = loadWorlds().find(({ id }) => id !== vale.id);

        assert.deepEqual([worldClassic(vale.id), worldClassic(other.id), worldClassic("zzzz9999")], [false, false, false]);
        assert.equal(keepWorldClassic(vale.id, true), true);
        assert.deepEqual([worldClassic(vale.id), worldClassic(other.id)], [true, false]);
        assert.equal(renameWorld(vale.id, "Thornvale"), true);
        enterWorld(wren, vale.id);
        assert.equal(worldClassic(vale.id), true, "kept with it");
        assert.equal(loadLocalWorld(vale.id).name, "Thornvale");
        assert.equal(keepWorldClassic(vale.id, false), true);
        assert.equal(worldClassic(vale.id), false);
        assert.equal(keepWorldClassic("zzzz9999", true), false, "not one that isn't kept");
    });

    it("forgets a world for good: its war, and what it kept of each character who's been in it; the characters stay, in no world till they go into another", () => {
        const items = useStorage();
        const ash = { hero: { ...defaultHero(), name: "Ash" }, seed: 10, created: "2026-10-01T10:00:00.000Z" };
        const briar = { hero: { ...defaultHero(), name: "Briar" }, seed: 11, created: "2026-10-02T10:00:00.000Z" };

        writeSave(ash);
        writeSave(briar);

        const { world } = makeWorld({ name: "Fernhollow" });
        const stays = [ash, briar].map((save) => enterWorld(save, world.id));

        saveWorld(stays[0].war, { version: 1, seed: world.seed, turn: 5 });
        stays.forEach(({ place }) => saveTalks(place, { memory: {}, knowledge: new Set(["orc"]) }));
        saveProgress(ash, new Progress({ gold: 30 }));

        assert.equal(forgetWorld(world.id), true);
        assert.equal(loadLocalWorld(world.id), null);
        assert.deepEqual(loadWorlds().map(({ name }) => name).sort(), ["Ash's world", "Briar's world"]);
        assert.deepEqual([...items.keys()].filter((key) => [world.id, ...stays.map(({ place }) => place.id)].some((each) => key.startsWith(`pellagos.${each}.`))), [], "nothing of it left");
        assert.deepEqual(loadCharacters(WEAPONS).map(({ hero: { name }, world: at }) => [name, at]).sort(), [["Ash", null], ["Briar", null]]);
        assert.equal(stayOf(loadSave(WEAPONS)), null);
        assert.equal(loadProgress(ash).gold, 30, "with all they carry");
        assert.equal(forgetWorld(world.id), false);

        // Up to MOST_WORLDS: another not till one's forgotten; nor one without a name
        for (let i = loadWorlds().length; i < MOST_WORLDS; i++) {
            assert.ok(makeWorld({ name: `World ${i}` }).world);
        }

        assert.equal(MOST_WORLDS, 8);
        assert.deepEqual(makeWorld({ name: "One more" }), { error: "full" });
        assert.equal(forgetWorld(loadWorlds()[0].id), true);
        assert.deepEqual(makeWorld({ name: " " }), { error: "name" });
        assert.ok(makeWorld({ name: "One more" }).world);
    });

    it("exports a character with the world they're in, or another they've been in, as if it were theirs alone; brought in on another device, it's a world of its own there, named as it was", () => {
        useStorage();

        const wren = { hero: { ...defaultHero(), name: "Wren" }, seed: 7, created: "2026-10-01T10:00:00.000Z" };

        writeSave(wren);
        loadCharacters(WEAPONS);

        const { world: vale } = makeWorld({ name: "Thornvale", seed: 21 });
        const there = enterWorld(wren, vale.id);

        saveTalks(there.place, { memory: {}, knowledge: new Set(["troll"]) });
        saveWorld(there.war, { version: 1, seed: 21, turn: 2 }, { played: 90000, next: 3 });
        saveProgress(wren, new Progress({ gold: 80 }));

        const exported = exportCharacter(wren);

        assert.deepEqual([exported.save.seed, exported.save.created, "world" in exported.save], [21, wren.created, false], "the world's seed, as a character's export always had");
        assert.deepEqual([exported.world.name, exported.world.war.turn, exported.world.legends], ["Thornvale", 2, { played: 90000, next: 3 }]);

        const read = importCharacter(exported);

        assert.deepEqual(read.talks.knowledge, ["troll"]);
        assert.equal(read.progress.gold, 80);
        assert.equal(read.war.turn, 2);
        assert.deepEqual(read.legends, { played: 90000, next: 3 }, "its legends with it (core/rare.js)");

        // (Or with their own, as they left it)
        const own = exportCharacter(wren, { world: wren.id });

        assert.deepEqual([own.save.seed, own.world, own.talks], [7, null, null]);

        // On another device: kept, with a world of its own, named as it was, them in it
        useStorage();

        const { save } = keepCharacter(exported);
        const [world] = loadWorlds();

        assert.deepEqual([world.name, world.seed, save.world], ["Thornvale", 21, world.id]);

        const stay = stayOf(save);

        assert.deepEqual(loadTalks(stay.place).knowledge, ["troll"]);
        assert.equal(loadWorld(stay.war).turn, 2);
        assert.deepEqual(loadLegends(stay.war), { played: 90000, next: 3 });
        assert.equal(loadProgress(save).gold, 80);
        assert.deepEqual(keepCharacter(exported), { error: "here" });

        // (Not with MOST_WORLDS kept already)
        useStorage();

        for (let i = 0; i < MOST_WORLDS; i++) {
            makeWorld({ name: `World ${i}` });
        }

        assert.deepEqual(keepCharacter(exported), { error: "worlds" });
        assert.deepEqual(loadCharacters(WEAPONS), []);
    });

    it("remembers visitors to a world on this device by their own id: what it knows of them kept as they go, given back the next time with what they carry their own; up to twelve, the one gone longest forgotten; forgotten with the world", () => {
        const items = useStorage();
        const { world } = makeWorld({ name: "Thornvale", seed: 21 });
        const wren = { ...defaultHero(), name: "Wren", guid: "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d" };

        // The first time: nothing known of them, what they carry theirs
        const first = visitorOf(world.id, { hero: wren, progress: { gold: 50 } });

        assert.deepEqual([first.progress.gold, first.talks, first.standing, first.followers, first.place], [50, { memory: {}, knowledge: [] }, {}, [], null]);

        // Gone: what the world knows of them kept, by their id (what they carry isn't)
        assert.equal(keepVisitor(world.id, { hero: wren, progress: { gold: 99 }, talks: { memory: { barkeep: { talks: 2, flags: [] } }, knowledge: ["the ford"] }, explored: { entered: ["home:tavern"], visited: "" }, standing: { points: 40, requests: [] }, followers: [{ name: "Pip", calling: "warrior" }], place: { x: 10, y: 12, facing: 1 }, vitals: { hp: 5 } }), true);

        const place = loadLocalWorld(world.id).places[wren.guid];

        assert.equal(place.visitor, "Wren");
        assert.equal([...items.keys()].some((key) => key === `pellagos.${place.id}.progress`), false);

        // Back: as the world left them, what they carry as they bring it
        const again = visitorOf(world.id, { hero: wren, progress: { gold: 80 } });

        assert.equal(again.progress.gold, 80);
        assert.deepEqual(again.talks.knowledge, ["the ford"]);
        assert.equal(again.standing.points, 40);
        assert.deepEqual(again.followers.map(({ name }) => name), ["Pip"]);
        assert.deepEqual(again.place, { x: 10, y: 12, facing: 1 });
        assert.deepEqual(again.vitals, { hp: 5 });
        assert.deepEqual(loadLocalWorld(world.id).places[wren.guid].id, place.id, "the same place");

        // (Without an id, or in a world not kept here: remembered nowhere)
        assert.deepEqual(visitorOf(world.id, { hero: { ...wren, guid: undefined }, progress: {} }).talks, { memory: {}, knowledge: [] });
        assert.equal(keepVisitor("zzzz9999", { hero: wren }), false);

        // Up to MOST_VISITORS: the one gone longest forgotten for a new one, one with nobody
        // following them before one with a company (Wren's Pip kept, though Wren's gone longest)
        const guid = (n) => `9a1b2c3d-4e5f-4a6b-8c7d-${String(n).padStart(12, "0")}`;
        const guest = (n) => keepVisitor(world.id, { hero: { ...wren, name: `Guest ${n}`, guid: guid(n) }, talks: { memory: {}, knowledge: [] } });

        for (let n = 1; n < MOST_VISITORS + 1; n++) {
            guest(n);
        }

        let kept = Object.values(loadLocalWorld(world.id).places).filter((one) => typeof one.visitor === "string");
        const firstGuest = loadLocalWorld(world.id).places[guid(1)];

        assert.equal(MOST_VISITORS, 12);
        assert.equal(kept.length, MOST_VISITORS);
        assert.ok(loadLocalWorld(world.id).places[wren.guid], "Wren, gone longest, kept: someone follows them");
        assert.deepEqual(visitorOf(world.id, { hero: wren, progress: {} }).followers.map(({ name }) => name), ["Pip"]);
        assert.equal(firstGuest, undefined, "the first guest, with nobody, forgotten");

        // (With no one left who's nobody following them: the one gone longest, company or not)
        for (let n = 2; n <= MOST_VISITORS; n++) {
            const one = loadLocalWorld(world.id).places[guid(n)];

            if (one) {
                keepVisitor(world.id, { hero: { ...wren, name: `Guest ${n}`, guid: guid(n) }, followers: [{ name: `Hob ${n}`, calling: "warrior" }] });
            }
        }

        guest(MOST_VISITORS + 1);
        kept = Object.values(loadLocalWorld(world.id).places).filter((one) => typeof one.visitor === "string");
        assert.equal(kept.length, MOST_VISITORS);
        assert.equal(loadLocalWorld(world.id).places[wren.guid], undefined, "Wren, gone longest of those with a company, forgotten at last");
        assert.deepEqual([...items.keys()].filter((key) => key.startsWith(`pellagos.${place.id}.`)), [], "and all of it");

        // Forgotten with the world
        assert.equal(forgetWorld(world.id), true);
        assert.deepEqual([...items.keys()].filter((key) => kept.some((one) => key.startsWith(`pellagos.${one.id}.`))), []);
    });

    it("keeps how a saved character was when it last stopped (host.js vitalsOf), to carry on so; not for another", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-10-07T10:00:00.000Z" };
        const vitals = { hp: 30, stamina: 12, afflictions: [{ kind: "poison", left: 4000, damage: 1, look: null }], buffs: [], boons: [{ id: "blessing", left: 50000 }], abilities: {}, spell: 0, spells: {} };

        assert.equal(loadVitals(save), null);
        assert.equal(saveVitals(save, vitals), true);
        assert.deepEqual(loadVitals(save), vitals);
        assert.equal(loadVitals({ ...save, seed: 13 }), null);
        assert.equal(loadVitals({ ...save, id: "other123" }), null);
        assert.equal(saveVitals({ seed: 1 }, vitals), false, "a game not saved (?play) keeps nothing");
        assert.equal(saveVitals(save, null), false);
    });

    it("remembers settings over their defaults", () => {
        useStorage();
        assert.deepEqual(loadSettings(), SETTINGS_DEFAULTS);
        assert.equal(SETTINGS_DEFAULTS.minimap, true, "the minimap starts on");
        assert.equal(SETTINGS_DEFAULTS.sound, true, "and so does the sound");
        assert.deepEqual([SETTINGS_DEFAULTS.dragSpeed, SETTINGS_DEFAULTS.invertTilt, SETTINGS_DEFAULTS.shake], [1, false, true], "and the camera's turning as it's always been");
        assert.deepEqual([SETTINGS_DEFAULTS.cameraFollows, SETTINGS_DEFAULTS.battleCam], [false, true], "not following round behind the player, but framing fights");
        assert.deepEqual([SETTINGS_DEFAULTS.stick, SETTINGS_DEFAULTS.stickFloats], [true, false], "the thumb stick there, waiting in its corner");
        assert.equal(SETTINGS_DEFAULTS.fullscreen, true, "full screen while playing");
        assert.equal(SETTINGS_DEFAULTS.quickAlways, false, "the Action Bar up only in a fight, as it always was");
        assert.deepEqual([SETTINGS_DEFAULTS.autoSnag, SETTINGS_DEFAULTS.snagGrades, SETTINGS_DEFAULTS.snagKinds], [false, null, null], "loot left for a tap, as it always was (auto-snag off, set to take everything)");

        saveSettings({ debug: true });
        saveSettings({ quality: "low" });
        assert.deepEqual(loadSettings(), { ...SETTINGS_DEFAULTS, debug: true, quality: "low" });

        // Volumes are kept on today's scale...
        saveSettings({ musicVolume: 0.2 });
        assert.equal(loadSettings().musicVolume, 0.2);
    });

    it("reads the settings for how the player plays (a hero a world keeps keeps them: core/host.js OWN) as the game takes them, each the kind its default is, the rest left out", () => {
        assert.ok(PLAY_SETTINGS.every((key) => key in SETTINGS_DEFAULTS));
        assert.ok(!PLAY_SETTINGS.some((key) => ["sound", "musicVolume", "stick", "quality", "fullscreen", "minimap", "cameraFollows", "dragSpeed", "tiltSpeed"].includes(key)), "the screen, the sound, the stick, and the camera turned by hand and following, this device's");
        assert.deepEqual(playSettingsOf({ autoSnag: true, battleCam: false, openWay: false, dragSpeed: 1.5, cameraFollows: true, snagGrades: ["legendary"], snagKinds: null, sound: false, quality: "low" }), { autoSnag: true, battleCam: false, openWay: false, snagGrades: ["legendary"], snagKinds: null });
        assert.deepEqual(playSettingsOf({ autoSnag: "yes", openWay: Number.NaN, snagGrades: [3], shake: null, autoLock: 1, autoTarget: "on" }), {});
        assert.deepEqual([playSettingsOf(null), playSettingsOf(["autoSnag"])], [{}, {}]);
        assert.deepEqual(Object.keys(playSettingsOf(SETTINGS_DEFAULTS)), [...PLAY_SETTINGS], "every one of them, as they start");
        assert.ok(["refuseInvites", "refusePartyDms", "refuseWorldDms", "hearShouts"].every((key) => PLAY_SETTINGS.includes(key)), "whose invites, direct messages and shouts they take, theirs");
        assert.equal(SETTINGS_DEFAULTS.hearShouts, true, "(shouts heard, till they're turned off)");
        assert.ok(!PLAY_SETTINGS.includes("chatOnScreen") && !PLAY_SETTINGS.includes("blocked"), "(the chat on screen this device's; whom they've blocked kept by world: main.js keptSettings)");
    });

    it("keeps the players blocked as words, each once (the last kept), in every world together, a most kept; starting with no one, every direct message taken, and the chat on screen", () => {
        const items = useStorage();

        assert.deepEqual([SETTINGS_DEFAULTS.blocked, SETTINGS_DEFAULTS.refusePartyDms, SETTINGS_DEFAULTS.refuseWorldDms, SETTINGS_DEFAULTS.chatOnScreen], [[], false, false, true]);

        const cai = { world: "server:host:8480:w1", who: "K7Q2MXD4RT", name: "Cai" };
        const bryn = { world: "world:2", who: "7c1d0d1e-5f3a-4c55-9a2e-11a2b3c4d5e6", name: "Bryn" };

        assert.deepEqual(blocksOf([cai, bryn]), [cai, bryn]);
        assert.deepEqual(blocksOf([{ ...cai, name: "Cai the Elder" }, bryn, cai]), [bryn, cai], "(once each: the last kept, the newest last)");
        assert.deepEqual(blocksOf([null, 3, { world: "", who: "x", name: "" }, { world: "w", who: 7, name: "" }, { world: "w", who: "x" }, { world: "w", who: "x".repeat(BLOCKS.length + 1), name: "" }]), [], "(anything else let go)");
        assert.deepEqual([blocksOf(null), blocksOf({ world: "w" })], [[], []]);
        assert.equal(blocksOf(Array.from({ length: BLOCKS.most + 5 }, (_, k) => ({ world: "w", who: `p${k}`, name: "" }))).length, BLOCKS.most);
        assert.equal(blocksOf([{ ...cai, name: "n".repeat(BLOCKS.length + 9) }])[0].name.length, BLOCKS.length);

        // (Kept with the settings; whatever's saved there read as blocksOf reads it)
        saveSettings({ blocked: [cai] });
        assert.deepEqual(loadSettings().blocked, [cai]);
        items.set("pellagos.settings", JSON.stringify({ blocked: "everyone" }));
        assert.deepEqual(loadSettings().blocked, []);
    });

    it("forgets volumes saved on the old, louder scale, for the new defaults, keeping the rest", () => {
        const items = useStorage();

        items.set("pellagos.settings", JSON.stringify({ minimap: false, effectsVolume: 0.1, environmentVolume: 0.1, musicVolume: 0.1 }));

        const settings = loadSettings();

        assert.equal(settings.minimap, false);
        assert.deepEqual([settings.effectsVolume, settings.environmentVolume, settings.musicVolume], [SETTINGS_DEFAULTS.effectsVolume, SETTINGS_DEFAULTS.environmentVolume, SETTINGS_DEFAULTS.musicVolume]);

        // Set again, they're remembered
        saveSettings({ effectsVolume: 0.3 });
        assert.equal(loadSettings().effectsVolume, 0.3);
    });

    it("forgets the thumb stick saved off when it was off till asked for, for today's default (there), keeping it once it's set again", () => {
        const items = useStorage();

        items.set("pellagos.settings", JSON.stringify({ minimap: false, stick: false, stickFloats: true, cameraDefaults: 2 }));

        const settings = loadSettings();

        assert.equal(settings.stick, true);
        assert.deepEqual([settings.minimap, settings.stickFloats], [false, true]);

        saveSettings({ stick: false });
        assert.equal(loadSettings().stick, false);
    });

    it("forgets following saved when the camera followed by default, for today's default (not following), keeping it once it's set again", () => {
        const items = useStorage();

        items.set("pellagos.settings", JSON.stringify({ minimap: false, cameraFollows: true, effectsVolume: 0.3, volumeScale: 2 }));

        const settings = loadSettings();

        assert.equal(settings.cameraFollows, false);
        assert.deepEqual([settings.minimap, settings.effectsVolume, settings.battleCam], [false, 0.3, true]);

        saveSettings({ cameraFollows: true });
        assert.equal(loadSettings().cameraFollows, true);
    });

    it("doesn't follow by default, touched or pointed at; following saved under any camera defaults before today's forgotten once, the rest kept", () => {
        const items = useStorage();

        assert.equal(loadSettings().cameraFollows, false, "new");

        // (Saved under each earlier camera defaults, on a phone or with a mouse: today's, off)
        for (const cameraDefaults of [undefined, 2, 3]) {
            items.set("pellagos.settings", JSON.stringify({ minimap: false, cameraFollows: true, cameraDefaults }));
            assert.deepEqual([loadSettings().cameraFollows, loadSettings().minimap], [false, false], `under ${cameraDefaults}`);
        }

        // (Once only: turned on again since, it stays on)
        saveSettings({ cameraFollows: true });
        assert.equal(JSON.parse(items.get("pellagos.settings")).cameraDefaults, 4);
        assert.equal(loadSettings().cameraFollows, true);
    });

    it("keeps what a saved character's grown into: its schools, the spells it's learnt and how far they've grown; a save from before the elements' tomes knows every element's first spell", () => {
        const items = useStorage();
        const save = { id: "abcd1234", seed: 12, created: "2026-10-02T10:00:00.000Z" };
        const progress = new Progress({ schools: { fire: 160, healing: 40 }, spells: ["burn", "dodge", "summon", "zombify"], spellXp: { dodge: 30, summon: 520, zombify: 70 }, gold: 75 });

        assert.equal(saveProgress(save, progress), true);

        const again = new Progress(loadProgress(save));

        assert.deepEqual([again.schools, again.spells, again.spellXp, again.gold], [progress.schools, progress.spells, progress.spellXp, 75]);
        assert.deepEqual(["dodge", "summon", "zombify"].map((spell) => again.levelOf(spell)), [1, 4, 2]);
        assert.ok(again.knows("fireball") && again.opened("fire") && !again.opened("earth"));

        // (Kept before: no format, every element open as it was)
        const before = JSON.parse(items.get("pellagos.abcd1234.progress"));

        delete before.format;
        items.set("pellagos.abcd1234.progress", JSON.stringify({ ...before, spells: ["dodge"] }));

        const old = new Progress(loadProgress(save));

        assert.ok(["burn", "rumble", "hurt", "blister", "fireball", "dodge"].every((spell) => old.knows(spell)));

        // (Another game's: nothing)
        assert.deepEqual(loadProgress({ ...save, seed: 13 }), {});
    });

    it("remembers what the folk remember of a saved character, and what it's learnt; not for another", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-09-26T10:00:00.000Z" };
        const talks = { memory: { barkeep: { talks: 2, flags: ["askedPlace"] } }, knowledge: new Set(["orc"]) };

        assert.deepEqual(loadTalks(save), { memory: {}, knowledge: [] });
        assert.equal(saveTalks(save, talks), true);
        assert.deepEqual(loadTalks(save), { memory: { barkeep: { talks: 2, flags: ["askedPlace"] } }, knowledge: ["orc"] });

        // Another character (or world) starts afresh; a game not saved (?play) keeps nothing
        assert.deepEqual(loadTalks({ ...save, created: "2026-09-27T10:00:00.000Z" }), { memory: {}, knowledge: [] });
        assert.deepEqual(loadTalks({ ...save, seed: 13 }), { memory: {}, knowledge: [] });
        assert.equal(saveTalks({ seed: 1 }, talks), false);
    });

    it("remembers what a saved character has found of its world: the buildings gone into, the chunks set foot in, the guild's branches open to them; not for another", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-09-26T10:00:00.000Z" };
        const explored = new Explored();

        explored.enter("home:tavern");
        explored.visit(5000, 6000);

        assert.deepEqual(new Explored(loadExplored(save)).entered, new Set());
        assert.equal(saveExplored(save, explored), true);

        const back = new Explored(loadExplored(save));

        assert.ok(back.hasEntered("home:tavern") && back.isVisited(Math.floor(5000 / 64), Math.floor(6000 / 64)));
        assert.equal(back.chunksVisited, 1);

        // The guild's branches open to step through to: none kept from before there were portals
        // (worked out as they join: core/portals.js), kept once they are
        assert.equal(back.portals, null);
        assert.equal("portals" in loadExplored(save), false);
        back.openPortal("human-town-2");
        assert.equal(saveExplored(save, back), true);
        assert.deepEqual([...new Explored(loadExplored(save)).portals], ["human-town-2"]);

        // Another character (or world) starts afresh; a game not saved (?play) keeps nothing
        assert.equal(new Explored(loadExplored({ ...save, created: "2026-09-27T10:00:00.000Z" })).chunksVisited, 0);
        assert.equal(new Explored(loadExplored({ ...save, seed: 13 })).entered.size, 0);
        assert.equal(saveExplored({ seed: 1 }, explored), false);
    });

    it("keeps the war in a saved game's world apart from its character, as it was (never yet and all); not for another", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-09-26T10:00:00.000Z" };
        const war = { version: 1, seed: 12, turn: 40, towns: [{ id: "human-town-1", raidedAt: -Infinity }] };

        assert.equal(loadWorld(save), null);
        assert.equal(saveWorld(save, war), true);
        assert.deepEqual(loadWorld(save), war);
        assert.equal(loadWorld(save).towns[0].raidedAt, -Infinity);

        // Another character (or world) starts afresh; a game not saved (?play) keeps nothing
        assert.equal(loadWorld({ ...save, created: "2026-09-27T10:00:00.000Z" }), null);
        assert.equal(loadWorld({ ...save, seed: 13 }), null);
        assert.equal(saveWorld({ seed: 1 }, war), false);
    });

    it("says so, once, the first time the browser refuses to keep something as the game's played: its storage full, or taken away", () => {
        const items = useStorage();
        const keep = globalThis.localStorage.setItem;
        const save = { id: "abcd1234", seed: 12, created: "2026-09-26T10:00:00.000Z" };
        const war = { version: 1, seed: 12, turn: 40, towns: [] };
        const told = [];

        hearRefusal((key) => told.push(key));
        assert.equal(saveWorld(save, war), true);
        assert.equal(savePlace(save, { x: 1, y: 2, facing: 0 }), true);
        assert.deepEqual(told, [], "nothing while it's kept");

        // (Full from here: every save refused, the first said, the rest not)
        globalThis.localStorage.setItem = () => {
            throw new Error("QuotaExceededError");
        };
        assert.equal(saveWorld(save, { ...war, turn: 41 }), false);
        assert.equal(savePlace(save, { x: 3, y: 4, facing: 0 }), false);
        assert.equal(saveVitals(save, { hp: 1 }), false);
        assert.deepEqual(told, ["pellagos.abcd1234.world"]);
        assert.equal(loadWorld(save).turn, 40, "what was kept before is still there");

        // (A game that isn't saved keeps nothing, and that's no refusal; nor is whoever's told
        // failing the game's fault; and the next game hears of it afresh)
        hearRefusal(() => {
            told.push("again");

            throw new Error("the HUD's gone");
        });
        assert.equal(saveWorld({ seed: 1 }, war), false);
        assert.deepEqual(told, ["pellagos.abcd1234.world"]);
        assert.equal(savePlace(save, { x: 5, y: 6, facing: 0 }), false);
        assert.deepEqual(told, ["pellagos.abcd1234.world", "again"]);

        globalThis.localStorage.setItem = keep;
        hearRefusal(null);
        assert.equal(items.size > 0, true);
    });

    it("keeps a saved game's world's legends with its war (core/rare.js Legends), as they were; none till they're kept, and not for another", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-09-26T10:00:00.000Z" };
        const war = { version: 1, seed: 12, turn: 40 };
        const legends = { played: 3600000, clocks: { host: { wilds: { since: 120000, misses: 2, due: false, had: true } } }, done: [{ n: 1, card: "sample", how: "done", by: ["Ada"] }], gone: ["sample"], next: 2 };

        assert.equal(saveWorld(save, war), true);
        assert.equal(loadLegends(save), null, "none kept yet");
        assert.equal(saveWorld(save, war, legends), true);
        assert.deepEqual(loadLegends(save), legends);
        assert.deepEqual(loadWorld(save), war, "the war beside them, as it was");
        assert.equal(loadLegends({ ...save, seed: 13 }), null);
        assert.equal(loadLegends({ ...save, created: "2026-09-27T10:00:00.000Z" }), null);
    });

    it("keeps where a saved game's character stands with their people, and what they've been asked; not for another", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-09-26T10:00:00.000Z" };
        const standing = new Standing({ points: 75, claimed: [], requests: [{ kind: "wild", key: "wild", target: { wild: true, need: 2 }, state: "open", count: 1 }], next: 2 });

        assert.deepEqual(loadStanding(save), {});
        assert.equal(saveStanding(save, standing), true);
        assert.deepEqual(new Standing(loadStanding(save)).toJSON(), standing.toJSON());
        assert.deepEqual(loadStanding({ ...save, seed: 13 }), {});
        assert.equal(saveStanding({ seed: 1 }, standing), false);
    });

    it("keeps what a saved game's character has put on their action wheels and both their Action Bar's bars; not for another", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-09-26T10:00:00.000Z" };
        const wheels = { self: [{ n: "vigor", ne: "item:potion" }, { e: "item:ale" }], enemy: [{ n: "stun" }, { w: "hold" }], unit: [{ n: "unit:ability", ne: "item:potion" }, { w: "vigor" }], quick: ["stun", null, "item:ale", "vigor", "hold", null], quickTwo: ["burn", null, null, null, "item:potion", null], version: 3 };

        assert.equal(loadWheels(save), null);
        assert.equal(saveWheels(save, wheels), true);
        assert.deepEqual(loadWheels(save), wheels);
        assert.deepEqual(readWheels(loadWheels(save)), { ...wheels, placed: [] });
        assert.equal(loadWheels({ ...save, created: "2026-09-27T10:00:00.000Z" }), null);
        assert.equal(saveWheels({ seed: 1 }, wheels), false);
    });

    it("keeps where a saved game's character was when it last stopped, to carry on there; not for another game", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-10-05T10:00:00.000Z" };

        assert.equal(loadPlace(save), null);
        assert.equal(savePlace(save, { x: 3190.25, y: 4892.75, facing: 1.5 }), true);
        assert.deepEqual(loadPlace(save), { x: 3190.25, y: 4892.75, facing: 1.5 });
        assert.equal(loadPlace({ ...save, seed: 13 }), null);
        assert.equal(loadPlace({ ...save, created: "2026-10-06T10:00:00.000Z" }), null);

        // (Nothing kept for a game that isn't saved, or for nowhere)
        assert.equal(savePlace({ seed: 1 }, { x: 1, y: 2, facing: 0 }), false);
        assert.equal(savePlace(save, null), false);
        assert.deepEqual(loadPlace(save), { x: 3190.25, y: 4892.75, facing: 1.5 });
    });

    it("keeps where a saved game's character has pinned on the world map, and that they've taken it away; not for another", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-10-03T10:00:00.000Z" };

        assert.equal(loadPin(save), null);
        assert.equal(savePin(save, [3190.5, 4892.5]), true);
        assert.deepEqual(loadPin(save), [3190.5, 4892.5]);
        assert.equal(loadPin({ ...save, seed: 13 }), null);
        assert.equal(savePin(save, null), true);
        assert.equal(loadPin(save), null);
        assert.equal(savePin({ seed: 1 }, [1, 2]), false);

        // (Anything else kept there isn't a pin)
        globalThis.localStorage.setItem("pellagos.abcd1234.pin", JSON.stringify({ ...save, pin: ["a", 2] }));
        assert.equal(loadPin(save), null);
    });

    it("keeps a saved game's character's markers on the world map, as markers; not for another", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-10-03T10:00:00.000Z" };
        const markers = [
            { id: "marker-1", x: 3190.5, z: 4892.5, icon: "danger", words: "Wolves' den", from: null },
            { id: "marker-2", x: 3000, z: 4000, icon: "loot", words: "", from: "Bram" },
        ];

        assert.deepEqual(loadMarkers(save), []);
        assert.equal(saveMarkers(save, markers), true);
        assert.deepEqual(loadMarkers(save), markers);
        assert.deepEqual(loadMarkers({ ...save, seed: 13 }), []);
        assert.equal(saveMarkers({ seed: 1 }, markers), false);

        // (What isn't one isn't kept as one)
        globalThis.localStorage.setItem("pellagos.abcd1234.markers", JSON.stringify({ ...save, markers: [{ id: "x", x: 1, z: 2, icon: "unicorn" }, ...markers] }));
        assert.deepEqual(loadMarkers(save), markers);
    });

    it("keeps the last messages a saved game's character was told, the last ten; not for another, nor what isn't one", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-10-03T10:00:00.000Z" };
        const told = Array.from({ length: 12 }, (_, k) => ({ text: `Message ${k}`, at: 1000 + k, times: 1 }));

        assert.deepEqual(loadMessages(save), []);
        assert.equal(saveMessages(save, told.slice(0, 3)), true);
        assert.deepEqual(loadMessages(save), told.slice(0, 3));
        assert.deepEqual(loadMessages({ ...save, seed: 13 }), []);
        assert.equal(saveMessages({ seed: 1 }, told), false);

        // (Kept more than ten, only the last ten; anything else kept there let go)
        globalThis.localStorage.setItem("pellagos.abcd1234.messages", JSON.stringify({ ...save, messages: [{ text: 3, at: 1, times: 1 }, ...told, { text: "Bad", at: "now", times: 1 }] }));
        assert.deepEqual(loadMessages(save), told.slice(-MESSAGES_KEPT));
    });

    it("keeps what a saved game's character's been told once (the first loot a fight left them), not for another, nor what isn't one", () => {
        useStorage();

        const save = { id: "abcd1234", seed: 12, created: "2026-10-03T10:00:00.000Z" };

        assert.deepEqual(loadTold(save), []);
        assert.equal(saveTold(save, ["spoils"]), true);
        assert.deepEqual(loadTold(save), ["spoils"]);
        assert.deepEqual(loadTold({ ...save, seed: 13 }), [], "another world's");
        assert.equal(saveTold({ seed: 1 }, ["spoils"]), false);

        // (Anything else kept there let go)
        globalThis.localStorage.setItem("pellagos.abcd1234.told", JSON.stringify({ ...save, told: ["spoils", 3, null] }));
        assert.deepEqual(loadTold(save), ["spoils"]);
    });

    it("keeps the last ten messages told the player across the screen, not refusals, the same again counted (journal.js)", () => {
        let log = [];

        for (let k = 0; k < 12; k++) {
            log = keepMessage(log, `News ${k}`, 3, k * 1000);
        }

        assert.equal(log.length, MESSAGES_KEPT);
        assert.deepEqual(log[0], { text: "News 2", at: 2000, times: 1 });
        assert.deepEqual(log.at(-1), { text: "News 11", at: 11000, times: 1 });

        // (Refusals and the like, shown less than KEPT_FROM; one shown till the next; and none at all: not kept)
        assert.equal(keepMessage(log, "Can't do that.", KEPT_FROM - 0.4, 12000), log);
        assert.equal(keepMessage(log, "The picture was lost. Waiting for it to come back…", 0, 12000), log);
        assert.equal(keepMessage(log, "", 3, 12000), log);

        // (The same again: counted, its time moved on)
        const again = keepMessage(log, "News 11", 4, 15000);

        assert.equal(again.length, MESSAGES_KEPT);
        assert.deepEqual(again.at(-1), { text: "News 11", at: 15000, times: 2 });
        assert.deepEqual(again.slice(0, -1), log.slice(0, -1));

        assert.equal(ago(0, 30_000), "just now");
        assert.equal(ago(0, 5 * 60_000), "5 min ago");
        assert.equal(ago(0, 2 * 3_600_000 + 1), "2 h ago");
        assert.equal(ago(0, 24 * 3_600_000), "1 day ago");
        assert.equal(ago(0, 3 * 24 * 3_600_000), "3 days ago");
    });

    it("still plays when the browser won't store anything", () => {
        useStorage({ refuse: true });

        assert.equal(writeSave({ hero: defaultHero(), seed: 1 }), false);
        assert.equal(loadSave(WEAPONS), null);
        assert.deepEqual(saveSettings({ debug: true }), { ...SETTINGS_DEFAULTS, debug: true });
    });

    it("makes seeds for new worlds", () => {
        const random = createRandom(5);
        const seeds = Array.from({ length: 50 }, () => newSeed(random.next));

        assert.ok(seeds.every((seed) => Number.isInteger(seed) && seed > 0));
        assert.ok(new Set(seeds).size > 45);
    });
});

describe("heroes (heroes.js)", () => {
    it("starts a new character from the human preset, unnamed, with a sword", () => {
        const hero = defaultHero();

        assert.equal(hero.name, "");
        assert.equal(hero.weapon, "sword");
        assert.deepEqual(Object.keys(hero.shape.macro).sort(), Object.keys(MACRO_DEFAULTS).sort());
    });

    it("makes random characters that are all playable, keeping name and weapon", () => {
        const random = createRandom(11);

        for (let k = 0; k < 40; k++) {
            const hero = randomHero({ ...defaultHero(), name: "Kept", weapon: "wand" }, random.next);
            const { macro, details } = hero.shape;

            assert.equal(hero.name, "Kept");
            assert.equal(hero.weapon, "wand");

            for (const key of ["gender", "muscle", "weight", "height", "bust"]) {
                assert.ok(macro[key] >= 0 && macro[key] <= 1, key);
            }

            assert.ok(Math.abs(macro.african + macro.asian + macro.caucasian - 1) < 1e-9);
            assert.ok(Object.values(details).every((value) => value >= -1 && value <= 1));
            assert.ok(Object.values(HUMAN_TONES).includes(hero.look.skin.tone));
            assert.ok(HAIRSTYLES[hero.look.hair.style] && BEARDS[hero.look.hair.beard]);

            // Beards only on male bodies
            if (macro.gender < 0.5) {
                assert.equal(hero.look.hair.beard, "none");
            }
        }
    });

    it("suggests names to suit the body, and keeps names tidy", () => {
        const random = createRandom(3);
        const woman = { ...defaultHero(), shape: { macro: { ...MACRO_DEFAULTS, gender: 0 }, details: {} } };

        assert.notEqual(suggestName(woman, "", random.next), suggestName(woman, "", random.next) + "x");
        assert.ok(suggestName(woman, "Wren", random.next) !== "Wren");
        assert.equal(cleanName("  Tamsin   Rowe "), "Tamsin Rowe");
        assert.equal(cleanName("<b>Æthel</b>red 3"), "bÆthelbred");
        assert.equal(cleanName("O'Brien-Smith"), "O'Brien-Smith");
        assert.equal(cleanName("x".repeat(40)).length, 20);
        assert.equal(cleanName("   "), "");
    });

    it("makes a hero one of any people (docs/WAR.md M11): looking as one of them, their parts on, their colours; random as one of them", () => {
        const random = createRandom(12);
        const woman = { ...defaultHero(), name: "Kept", weapon: "bow", shape: { ...defaultHero().shape, macro: { ...defaultHero().shape.macro, gender: 0 } } };

        assert.deepEqual(HERO_PEOPLES.map(({ id }) => id), ["human", "elf", "darkElf", "cat", "lizard", "orc"]);

        for (const { id } of HERO_PEOPLES.slice(1)) {
            const hero = heroOfPeople(woman, id, random.next);

            assert.equal(hero.race, id);
            assert.equal(hero.name, "Kept");
            assert.equal(hero.weapon, "bow");
            assert.equal(hero.shape.macro.gender, 0, `${id}: still a woman`);
            assert.deepEqual(hero.parts, { cat: ["catEars", "catTail"], lizard: ["lizardTail"], orc: ["tusks"] }[id] ?? [], id);
            assert.ok(Object.values(tonesOf(id)).map((tone) => tone.toLowerCase()).includes(hero.look.skin.tone.toLowerCase()), `${id}: ${hero.look.skin.tone}`);

            // (Random: another of the same people)
            const again = randomHero(hero, random.next);

            assert.equal(again.race, id);
            assert.deepEqual(again.parts, hero.parts);
        }

        // Back to a human: none of the others' parts
        const human = heroOfPeople(heroOfPeople(woman, "cat", random.next), "human", random.next);

        assert.equal(human.race, "human");
        assert.deepEqual(human.parts, []);
        assert.deepEqual(tonesOf("human"), HUMAN_TONES);
        assert.equal(Object.keys(tonesOf("lizard")).length, LOOKS.lizard.tones.length);
        assert.equal(Object.keys(tonesOf("cat")).length, LOOKS.cat.furs.length);
    });
});

describe("a hero's kit (game.js, creator.js)", () => {
    it("wears leather boots, or spiked boots with any weapon or on their own; a shield with a sword, a spellward with a wand", () => {
        // (Under their gear, a tunic and trousers; on it, what a new character starts with: leather
        // bracers, breeches and boots, spiked if they chose them; with a sword a round shield, with
        // a wand a spellward)
        assert.deepEqual(heroEquipment("sword"), ["tunic", "trousers", "sword", "bracers", "breeches", "boots", "roundShield"]);
        assert.deepEqual(heroEquipment("wand"), ["tunic", "trousers", "wand", "bracers", "breeches", "boots", "spellward"]);
        assert.ok(!heroEquipment("grimoire").includes("spellward"), "(a grimoire, held open in both hands: none)");
        assert.deepEqual(heroEquipment("bow", new Progress({}, { weapon: "bow", boots: true }).worn()), ["tunic", "trousers", "bow", "quiver", "bracers", "breeches", "spikedBoots"]);
        assert.deepEqual(heroEquipment("boots"), ["tunic", "trousers", "spikedBoots", "bracers", "breeches"]);
        assert.deepEqual(heroEquipment("sword", [{ id: "helm", people: "elf" }, { id: "hauberk", people: "elf" }, { id: "ring" }], ["catEars"]), ["tunic", "trousers", "sword", "helm.elf", "mail.elf", "surcoat.elf", "catEars"]);
        assert.equal(guardOf("boots"), "kick");
        assert.equal(guardOf("gauntlets"), "punch");
    });

    it("says what each thing that's used does, in its own words where it has them: never a stamina draught's but for one", () => {
        const used = Object.entries(ITEMS).filter(([, def]) => def.use && !def.tome);

        for (const [id, def] of used) {
            const about = aboutOf({ id });

            assert.ok(about.length > 0, id);
            assert.equal(about.includes("Fills your stamina."), Boolean(def.use.stamina && !def.use.heal && !def.about), `${id}: ${about}`);
            assert.ok(!about.startsWith("Armour:"), `${id}: ${about}`);
        }

        // A spell's scroll says the spell it casts and what it does; a ward's draught, a bomb, the
        // phoenix's, what they do; a plain draught, its hit points
        assert.equal(aboutOf({ id: "scrollFlamefill" }), `Read it to cast Flamefill once, though you've never learnt it. ${SPELLS.flamefill.about}`);
        assert.equal(aboutOf({ id: "elixirOfStormWarding" }), ITEMS.elixirOfStormWarding.about);
        assert.match(aboutOf({ id: "goblinBomb" }), /^A clay pot of black powder/);
        assert.equal(aboutOf({ id: "potion" }), "Heals 25 hit points.");
        assert.equal(aboutOf({ id: "greaterPotion" }), "Heals 60 hit points.");
        assert.equal(aboutOf({ id: "ale" }), "Fills your stamina.");
    });

    it("says what a charm does, and how much as well made as it is, with what was rolled on it: never what armour takes off a blow", () => {
        assert.equal(aboutOf({ id: "stormGlass", quality: "veryRare" }), "Wind and lightning hurt you a little less (−16% air's harm). Carried in the pack: the strongest of each kind counts.");
        assert.equal(aboutOf({ id: "stormGlass", quality: "veryRare", bonuses: { wardWater: 0.1, endurance: 0.15, stamina: 9 } }), "Wind and lightning hurt you a little less (−16% air's harm, −10% water's harm, −15% running's toll, +9 stamina). Carried in the pack: the strongest of each kind counts.");
        assert.equal(aboutOf({ id: "luckyCoin", quality: "fine" }), "More gold found on the fallen (+10% gold found). Carried in the pack: the strongest of each kind counts.");
        assert.equal(aboutOf({ id: "oakHeart" }), "A sliver of an old oak's heart: more hit points (+8 hit points). Carried in the pack: the strongest of each kind counts.");

        // (Nor anything worn that takes nothing off a blow: what kind of thing it is)
        assert.equal(aboutOf({ id: "ring", quality: "rare" }), "Ring.");
        assert.equal(aboutOf({ id: "amulet" }), "Amulet.");
        assert.equal(aboutOf({ id: "ring", quality: "rare", bonuses: { melee: 0.05 } }), "+5% melee damage.");
        assert.equal(aboutOf({ id: "wizardHat" }), "+5% spell power.");
        assert.equal(aboutOf({ id: "helm" }), `Armour: takes ${Math.round(ITEMS.helm.armor * 100)}% off each blow.`);
    });

    it("says what a weapon does, and with spiked boots too, how kicks mix in", () => {
        assert.equal(weaponNumbers("sword"), "4–8 damage up close · 0.9 a second");
        assert.equal(weaponNumbers("sword", true), "3.5–7.5 damage up close (kicks or the weapon)");
        assert.equal(weaponNumbers("bow", true), "3–7 damage up close (kicks) · 1.0 a second; 5–10 damage 13.5 m · 0.7 a second");
        assert.equal(weaponNumbers("boots"), "3–7 damage up close · 1.0 a second");
    });

    it("keeps the camera making a character a sphere's reach from every point of them, not only from those on its line to what it looks at (clearAlong)", () => {
        const look = { x: 0, y: 1.6, z: 0 };
        const reach = 0.1;
        // (Points about the face: the camera's line runs out along +z, level)
        const points = [];

        for (let k = 0; k < 400; k++) {
            const [u, v] = [(k % 20) / 19 - 0.5, Math.floor(k / 20) / 19 - 0.5];

            points.push(u * 0.3, 1.6 + v * 0.3, 0.1 - (u * u + v * v) * 0.4);
        }

        // A nose on the line; and a lock of hair 8.5 cm off it, standing out further than the nose
        // (a band of 8 cm about the line, the camera 10 cm past the last in it, came within 8.6 cm
        // of it: within the near plane, once the points' own cubes are counted)
        const nose = [0, 1.6, 0.14];
        const lock = [0.085, 1.6, 0.23];

        points.push(...nose);
        assert.ok(Math.abs(clearAlong(points, look, 0, 0, reach) - 0.24) < 1e-6, "the nose its reach past its tip");
        points.push(...lock);

        for (const [angle, pitch] of [[0, 0], [0.3, 0.2], [-0.2, -0.1]]) {
            const distance = clearAlong(points, look, angle, pitch, reach);
            const camera = [Math.sin(angle) * Math.cos(pitch) * distance, 1.6 + Math.sin(pitch) * distance, Math.cos(angle) * Math.cos(pitch) * distance];
            let gap = Infinity;

            for (let i = 0; i < points.length; i += 3) {
                gap = Math.min(gap, Math.hypot(points[i] - camera[0], points[i + 1] - camera[1], points[i + 2] - camera[2]));
            }

            // As near as it may come: a hair's breadth further from the nearest of them than its reach
            assert.ok(gap >= reach - 1e-9, `${angle}, ${pitch}: ${gap}`);
            assert.ok(gap < reach + 1e-6, `${angle}, ${pitch}: ${gap}`);
        }

        // Straight on, the lock holds it out past the nose's reach; and with nothing within its
        // reach of the line, it may come as near as what it looks at
        assert.ok(Math.abs(clearAlong(points, look, 0, 0, reach) - (0.23 + Math.sqrt(reach * reach - 0.085 * 0.085))) < 1e-6);
        assert.equal(clearAlong([0, 1.6, -0.5, 0.5, 1.6, 0.5], look, 0, 0, reach), 0);
    });
});

describe("the minimap (minimap.js)", () => {
    const world = generateWorld({ seed: 4 });
    const colours = mapColours(world);
    const colourAt = (x, y) => [...colours.subarray((y * world.width + x) * 4, (y * world.width + x) * 4 + 3)];
    const greenest = ([r, g, b]) => g > r && g > b;

    it("colours every square: the ground, roofs over buildings, trees in the fields", () => {
        assert.equal(colours.length, world.width * world.height * 4);
        assert.ok(colours.every((value, k) => k % 4 !== 3 || value === 255), "solid");

        // Grass is green, roads the colour of earth, the market square grey
        const find = (kind) => {
            for (let y = 0; y < world.height; y++) {
                for (let x = 0; x < world.width; x++) {
                    if (world.ground[y][x] === kind && !world.blocked[y][x]) {
                        return [x, y];
                    }
                }
            }

            return null;
        };
        const [road, cobbles, grass] = [find(GROUND.road), find(GROUND.cobbles), find(GROUND.grass)];

        assert.ok(greenest(colourAt(...grass)));
        assert.ok(colourAt(...road)[0] > colourAt(...road)[2] + 40, "roads are brown");
        assert.ok(Math.abs(colourAt(...cobbles)[0] - colourAt(...cobbles)[2]) < 30, "cobbles are grey");

        // Every building's squares have a roof: not the ground's colour, and not green
        const buildings = buildingsOf(world);

        assert.ok(buildings.length >= 10);

        for (const { corners, ridge } of buildings) {
            // (Its middle: halfway along its ridge)
            const [x, y] = [Math.floor((ridge[0][0] + ridge[1][0]) / 2), Math.floor((ridge[0][1] + ridge[1][1]) / 2)];

            assert.equal(corners.length, 4);
            assert.ok(!greenest(colourAt(x, y)));
            assert.ok(world.blocked[y][x], "buildings block their squares");
        }

        // Trees, where their trunks stand, are dark green
        const trees = treesOf(world);

        assert.equal(trees.length, world.trees.length + world.town.pieces.filter(({ key }) => key.startsWith("tree-")).length);

        for (const { x, y } of world.trees.slice(0, 20)) {
            const [r, g, b] = colourAt(x, y);

            assert.ok(greenest([r, g, b]) && r + g + b < 200, `a tree at ${x}, ${y}`);
        }
    });

    it("finds the buildings and trees of a town set in the world where it's set", () => {
        const placed = buildWorld({ seed: 4 });
        const [dx, dy] = placed.stamp.at;
        const shift = (things) => things.map((thing) => ({ ...thing, x: thing.x + dx, y: thing.y + dy }));
        const moved = ([x, y]) => [x + dx, y + dy];

        assert.deepEqual(
            buildingsOf(placed).map(({ corners }) => corners),
            buildingsOf(placed.home).map(({ corners }) => corners.map(moved)),
        );
        assert.deepEqual(treesOf(placed), shift(treesOf(placed.home)));
    });

    it("colours the floors inside the tavern: the floor, and walls, stairs and furniture on it", () => {
        for (const map of [world.maps.taproom, world.maps.upstairs]) {
            const inside = interiorColours(map);
            const at = ([x, y]) => [...inside.subarray((y * map.width + x) * 4, (y * map.width + x) * 4 + 3)];
            const floor = at(map.marks["."][0]);
            const differs = (a, b) => a.some((value, k) => Math.abs(value - b[k]) > 20);

            assert.equal(inside.length, map.width * map.height * 4);

            for (const piece of map.pieces.filter(({ x, y }) => map.blocked[y][x])) {
                assert.ok(differs(at([piece.x, piece.y]), floor), `${map.id}'s ${piece.kind} stands out from the floor`);
            }
        }
    });

    describe("out in the world", () => {
        // Canvases that keep what's drawn on them, in order: every call and setting (a canvas drawn
        // from, by what was drawn on it; an image's pixels as they are)
        function recording(width = 0, height = 0) {
            const calls = [];
            const what = (value) => (value?.calls ? { canvas: [value.width, value.height, value.calls] } : value instanceof ImageData ? { pixels: [...value.data] } : value);
            const canvas = { width, height, calls, style: {}, hidden: false, clientWidth: 160, clientHeight: 160, addEventListener: () => {}, removeEventListener: () => {} };
            const context = new Proxy(
                {},
                {
                    get: (target, key) => (...args) => calls.push([key, ...args.map(what)]),
                    set: (target, key, value) => calls.push([`${key}=`, value]) > 0,
                },
            );

            canvas.getContext = () => context;

            return canvas;
        }

        class ImageData {
            constructor(data, width, height) {
                Object.assign(this, { data, width, height });
            }
        }

        const world = buildWorld({ seed: 2 });
        const [x, z] = world.spawns.player;

        before(() => {
            globalThis.ImageData = ImageData;
            globalThis.OffscreenCanvas = class {
                constructor(width, height) {
                    return recording(width, height);
                }
            };
        });

        after(() => {
            delete globalThis.ImageData;
            delete globalThis.OffscreenCanvas;
        });

        it("paints a patch round the player the same a step at a time as at once", () => {
            const steps = paintingPatch(world, x - 96, z - 96, 192);
            let count = 0;
            let step = steps.next();

            while (!step.done) {
                count++;
                step = steps.next();
            }

            assert.ok(count > 10, `${count} steps`);
            assert.deepEqual(step.value.calls, paintPatch(world, x - 96, z - 96, 192, step.value.town).calls);
        });

        it("paints the next patch a step at a time while the player's still well inside this one, ahead of them, and shows it before its edge would show", () => {
            const minimap = new Minimap(recording(), world);
            const first = (minimap.draw({ player: { x, z, facing: 0 } }), minimap.patch);
            const patches = [first];
            let steps = 0;

            // (Walking east, a metre a drawing)
            for (let k = 1; k <= 120; k++) {
                const [x0, , across] = [x + k - 64, z - 64, 128];
                const shown = minimap.patch;

                minimap.draw({ player: { x: x + k, z, facing: 0 } });
                steps += minimap.painting ? 1 : 0;

                if (minimap.patch !== shown) {
                    // (Shown while what's shown was still inside the last one: not painted at once)
                    assert.ok(x0 + across <= shown.x + 192, `at ${k} m`);
                    patches.push(minimap.patch);
                }
            }

            assert.ok(patches.length >= 3, `${patches.length} patches`);
            assert.ok(patches.every((patch, k) => !k || patch.x > patches[k - 1].x + 16), "each ahead of the last");
            assert.ok(steps > patches.length, `${steps} drawings painting`);
        });

        it("paints the next patch so it holds what's shown, however far off the last one's middle the player stands, and paints it once (a player's crash: a patch begun again and again)", () => {
            const minimap = new Minimap(recording(), world);

            minimap.draw({ player: { x, z, facing: 0 } });

            // (Stood still 20 m east and 31 m south of the patch's middle: the next centred as far
            // ahead again, then put on whole chunks' quarters, would be 33 m south of them, more
            // than the 32 the view's half has to spare)
            const shown = minimap.patch;
            const at = { x: shown.x + 96 + 20, z: shown.z + 96 + 31, facing: 0 };
            const begun = new Set();

            for (let k = 0; k < 60; k++) {
                minimap.draw({ player: at });

                if (minimap.painting) {
                    begun.add(minimap.painting);
                }
            }

            assert.equal(begun.size, 1, `${begun.size} patches begun`);
            assert.notEqual(minimap.patch, shown, "(the next one shown)");

            const [x0, z0, across] = minimap.shown();

            assert.ok(x0 >= minimap.patch.x && z0 >= minimap.patch.z && x0 + across <= minimap.patch.x + 192 && z0 + across <= minimap.patch.z + 192, "(holding what's shown)");

            // (Walked on east till the next is shown, then stood still: none begun after, not one
            // put back the other way, and that one back again, over and over)
            const walked = new Minimap(recording(), world);
            let k = 0;

            walked.draw({ player: { x, z, facing: 0 } });

            for (const first = walked.patch; walked.patch === first; k++) {
                walked.draw({ player: { x: x + k, z, facing: 0 } });
            }

            const stood = new Set();

            for (let n = 0; n < 60; n++) {
                walked.draw({ player: { x: x + k - 1, z, facing: 0 } });

                if (walked.painting) {
                    stood.add(walked.painting);
                }
            }

            assert.equal(stood.size, 0, `${stood.size} patches begun standing still`);
        });

        it("isn't drawn again while nothing on it has moved by a pixel of the screen's: the same picture; but a few times a second whatever, and every time while anything on it pulses", () => {
            const canvas = recording();
            const minimap = new Minimap(canvas, world);
            const folk = [
                { x: x + 10, z: z + 4, hostile: false, targeted: false, ally: false },
                { x: x - 20, z: z + 9, hostile: true, targeted: false, ally: false },
            ];
            // (No wedge for the way they look: the canvas stood in for here makes no gradients)
            const scene = { player: { x, z, facing: 0.4 }, others: folk, icons: [{ kind: "tavern", x: x + 30, z: z - 12, rim: null }], criers: [{ x: x + 300, z }] };
            // (How many things the canvas was told to do by a drawing, at `now` ms)
            const drawn = (view, now) => {
                const before = canvas.calls.length;

                minimap.draw(view, now);

                return canvas.calls.length - before;
            };

            // (An icon's shape is a path of the browser's: stood in for)
            globalThis.Path2D = class {};
            after(() => delete globalThis.Path2D);

            // (160 pixels across 128 m, on a screen of one pixel to a pixel: 1.25 to a metre)
            assert.ok(drawn(scene, 1000) > 20, "drawn the first time");
            assert.equal(drawn(scene, 1033), 0, "the same again: not drawn");
            assert.equal(drawn({ ...scene, others: folk.map((one) => ({ ...one, x: one.x + 0.2 })) }, 1066), 0, "a quarter of a pixel's move: not drawn");
            assert.ok(drawn({ ...scene, others: folk.map((one) => ({ ...one, x: one.x + 1 })) }, 1100) > 20, "moved a pixel: drawn");
            assert.equal(drawn({ ...scene, others: folk.map((one) => ({ ...one, x: one.x + 1 })) }, 1133), 0);
            assert.ok(drawn({ ...scene, player: { x, z, facing: 0.45 }, others: folk.map((one) => ({ ...one, x: one.x + 1 })) }, 1166) > 20, "the player turned: drawn");
            assert.ok(drawn({ ...scene, player: { x: x + 1, z, facing: 0.4 } }, 1200) > 20, "the player a pixel on: drawn");
            assert.ok(drawn({ ...scene, player: { x: x + 1, z, facing: 0.4 }, icons: [{ ...scene.icons[0], rim: "#888" }] }, 1233) > 20, "an icon's rim changed where it stands: drawn");

            // (Still, it's drawn again a few times a second all the same)
            const still = { ...scene, player: { x: x + 1, z, facing: 0.4 } };
            const times = [];

            drawn(still, 2000);

            for (let now = 2033; now < 3000; now += 33) {
                if (drawn(still, now)) {
                    times.push(now);
                }
            }

            assert.ok(times.length >= 3 && times.length <= 4, `${times.length} times in a second`);

            // (Whoever the player's set on ringed and pulsing, an elite, a ping: every time)
            for (const lively of [{ others: [{ ...folk[1], targeted: true }] }, { elites: [{ x: x + 5, z, targeted: false }] }, { pings: [{ x: x + 5, z, age: 1 }] }]) {
                drawn({ ...still, ...lively }, 4000);
                assert.ok(drawn({ ...still, ...lively }, 4033) > 20, Object.keys(lively)[0]);
            }

            // (Shown again after being folded away, or another map: drawn whatever was drawn before)
            drawn(still, 5000);
            minimap.show(true);
            assert.ok(drawn(still, 5033) > 20);
        });
    });
});

describe("the action wheel (wheel.js, icons.js)", () => {
    it("tells which of eight slices a finger is in, like a compass: none near the middle, then N, NE, E, SE, S, SW, W or NW", () => {
        assert.deepEqual(DIRECTIONS, ["n", "ne", "e", "se", "s", "sw", "w", "nw"]);
        assert.equal(directionOf(0, 0), null);
        assert.equal(directionOf(10, -12, 30), null, "still in the middle");
        assert.equal(directionOf(0, -40), "n");
        assert.equal(directionOf(30, -30), "ne");
        assert.equal(directionOf(40, 5), "e");
        assert.equal(directionOf(28, 32), "se");
        assert.equal(directionOf(-3, 50), "s");
        assert.equal(directionOf(-30, 30), "sw");
        assert.equal(directionOf(-60, -10), "w");
        assert.equal(directionOf(-35, -30), "nw");

        // Slices are an eighth each, cut halfway between (22.5 degrees either side)
        assert.equal(directionOf(Math.sin(0.38) * 50, -Math.cos(0.38) * 50), "n");
        assert.equal(directionOf(Math.sin(0.41) * 50, -Math.cos(0.41) * 50), "ne");
    });

    it("opens right under the finger where it's wholly on the screen; at the screen's edge, slid onto it, clear of the finger, within the notch and the home bar", () => {
        // (Its middle; 264 pixels across, kept 6 from the edge; the finger, on its slices once
        // slid, 152 from its middle, clear of them; on its hub, left there)
        const half = 132;
        const onScreen = ({ x, y }, { width, height, insets = {} }) =>
            x - half >= (insets.left ?? 0) + 6 - 1e-9 && x + half <= width - (insets.right ?? 0) - 6 + 1e-9 && y - half >= (insets.top ?? 0) + 6 - 1e-9 && y + half <= height - (insets.bottom ?? 0) - 6 + 1e-9;
        const phone = { width: 390, height: 844 };

        assert.deepEqual(wheelPlace(195, 420, phone), { x: 195, y: 420, moved: false }, "in the middle");

        // One of the party's icons, its middle 34 pixels in from the left: the wheel to its right
        const icon = wheelPlace(34, 300, phone);

        assert.ok(icon.moved && onScreen(icon, phone), JSON.stringify(icon));
        assert.equal(icon.y, 300, "level with the finger");
        assert.ok(Math.hypot(icon.x - 34, icon.y - 300) >= 152 - 1e-9, "the finger off its slices");

        // Held sideways, past the notch (59 pixels) and above the home bar (21)
        const sideways = { width: 844, height: 390, insets: { left: 59, right: 59, bottom: 21 } };
        const notched = wheelPlace(93, 360, sideways);

        assert.ok(notched.moved && onScreen(notched, sideways), JSON.stringify(notched));
        assert.ok(Math.hypot(notched.x - 93, notched.y - 360) >= 152 - 1e-9, "the finger off its slices");

        // A little near the edge: slid on, the finger on its hub still, so no further
        const near = wheelPlace(120, 300, phone);

        assert.deepEqual(near, { x: 138, y: 300, moved: true });

        // A corner: slid on both ways, clear of the finger
        const corner = wheelPlace(985, 785, { width: 1000, height: 800 });

        assert.ok(corner.moved && onScreen(corner, { width: 1000, height: 800 }), JSON.stringify(corner));
        assert.ok(Math.hypot(corner.x - 985, corner.y - 785) >= 152 - 1e-9);

        // A screen too small for it: in its middle
        assert.deepEqual(wheelPlace(10, 10, { width: 200, height: 220 }), { x: 100, y: 110, moved: true });
    });

    it("flicks into a slice toward the screen's edge from as near it as there's room for: 30 pixels, or less, no less than 12", () => {
        const screen = { width: 390, height: 844, flick: 30 };

        assert.equal(flickReach(195, 420, -1, 0, screen), 30, "room enough");
        assert.equal(flickReach(195, 420, 0, 0, screen), 30, "not moved");
        assert.equal(flickReach(20, 420, -1, 0, screen), 14, "20 pixels in, left: as far as the edge, 6 to spare");
        assert.equal(flickReach(20, 420, 1, 0, screen), 30, "20 pixels in, right: room enough");
        assert.equal(flickReach(8, 420, -1, 0, screen), 12, "at the edge: no less than 12");
        assert.ok(Math.abs(flickReach(24, 24, -1, -1, screen) - (24 * Math.SQRT2 - 6)) < 1e-9, "into a corner: as far as there's room for along the way it went");
        assert.equal(flickReach(16, 24, -1, -1, screen), 16 * Math.SQRT2 - 6, "the nearer edge that way");

        // So a finger 20 pixels in flicks left (W) 15 pixels, as far as there's room for
        assert.equal(directionOf(-15, 0, flickReach(20, 420, -15, 0, screen)), "w");
        assert.equal(directionOf(-15, 0, flickReach(195, 420, -15, 0, screen)), null, "in the middle, not yet");
    });

    it("turns over at S: the other seven slices hold what the player puts there", () => {
        assert.equal(FLIP, "s");
        assert.deepEqual(PLACES, ["n", "ne", "e", "se", "sw", "w", "nw"]);
    });

    it("draws each slice as a ring's sector", () => {
        const path = sectorPath(30, 96, -Math.PI * 0.75, -Math.PI * 0.25);

        assert.match(path, /^M-?[\d.]+,-?[\d.]+A96,96 0 0 1 -?[\d.]+,-?[\d.]+L-?[\d.]+,-?[\d.]+A30,30 0 0 0 -?[\d.]+,-?[\d.]+Z$/);
        assert.ok(path.startsWith("M-67.88,-67.88"), path);
    });

    it("starts with Vigor at the top of the player's own wheel (Make camp on its other side, with a wave, a bow, a nod and a cheer), Attack at the top of an enemy's with the elements' first spells and Stun round it, their followers' with what to tell them (Vigor, Hold fire, Cover me and a draught on its other side), and Fight on a soldier's of a people not friendly to theirs, each with an icon", () => {
        const enemy = { n: "attack", ne: "hurt", nw: "rumble", e: "blister", w: "stun", se: "burn" };
        const self = [{ n: "vigor" }, { n: "camp", nw: "emote:wave", ne: "emote:bow", w: "emote:nod", e: "emote:cheer" }];
        const unit = [{ n: "unit:assist", ne: "unit:ability", e: "unit:follow", w: "unit:wait", nw: "unit:guard", se: "unit:fallback", sw: "unit:dismiss" }, { n: "vigor", ne: "unit:cover", e: "unit:stance", w: "item:potion" }];

        assert.deepEqual(WHEELS, { self, enemy: [enemy, {}], unit, provoke: [{ n: "fight" }] });
        assert.deepEqual(readWheels(null), { self, enemy: [enemy, {}], unit, quick: ["vigor", "stun", "burn", "item:potion", null, null], quickTwo: [null, null, null, null, null, null], version: 3, placed: [] });
        assert.deepEqual(actionOf("attack"), { label: "Attack", order: "engage", on: "enemy" }, "walking up to an enemy and fighting them");

        for (const [id, action] of Object.entries(ACTIONS)) {
            assert.ok(SPELLS[action.spell] || ABILITIES[action.ability] || ["engage", "camp"].includes(action.order) || EMOTES[action.emote] || UNIT_ORDERS.includes(action.unit) || action.unit === "stance" || ["cure", "buffAll"].includes(action.smart), id);
            assert.equal(typeof action.label, "string");
            assert.ok(["self", "any", "friend", "enemy", "provoke", "unit"].includes(action.on), id);
            assert.match(ICONS[id], /<(path|circle|ellipse)/, `${id} has an icon`);
        }

        // (Crossed swords, to pick a fight)
        assert.equal(ICONS.fight.match(/rotate\(/g).length, 2);

        // Green for healing; gold stars for a stun
        assert.match(ICONS.heal, /url\(#icon-heal-cross\)/);
        assert.match(ICONS.stun, /url\(#icon-stun-star\)/);
        assert.equal(SPELLS.vigor.target, "any", "healing: on anyone");
        assert.equal(SPELLS.burn.target, "enemy");
        assert.equal(SPELLS.stun.target, "enemy");

        // (What one of the player's own's told, on their followers' wheel: never on the Action Bar)
        assert.deepEqual(actionOf("unit:assist"), { label: "My target", listed: "Attack my target", unit: "assist", on: "unit" });
        assert.ok(!assignable("self", {}).some((key) => key.startsWith("unit:")) && !assignable("quick", {}).some((key) => key.startsWith("unit:")));
        assert.deepEqual(readWheels({ quick: ["unit:wait", null, null, null] }).quick, [null, null, null, null, null, null]);

        // (Every emote on the player's own wheel, by its name)
        for (const [name, { label }] of Object.entries(EMOTES)) {
            assert.deepEqual(actionOf(`emote:${name}`), { label, emote: name, on: "self" });
            assert.equal(iconOf(`emote:${name}`), ICONS[`emote:${name}`]);
        }
    });

    it("says how far the world map's pin is: in metres, and past a kilometre in kilometres to a tenth", () => {
        assert.equal(distanceLabel(0), "0 m");
        assert.equal(distanceLabel(640.4), "640 m");
        assert.equal(distanceLabel(1000), "1000 m");
        assert.equal(distanceLabel(1000.4), "1.0 km");
        assert.equal(distanceLabel(1260), "1.3 km");
        assert.equal(distanceLabel(12449), "12.4 km");
    });

    it("says what an icon on the world map is (the mouse over it, or tapped): what the game says of it, else its kind's name; who found it, and whether it was tracked home", () => {
        assert.ok(ICON_KINDS.every((kind) => typeof ICON_NAMES[kind] === "string" && ICON_NAMES[kind].length > 0), "a name for every icon");
        assert.equal(iconAbout({ kind: "guardTower" }), "Guard tower");
        assert.equal(iconAbout({ kind: "guardTower", about: "Guard tower: the Orcs', at war with yours" }), "Guard tower: the Orcs', at war with yours");
        assert.equal(iconAbout({ kind: "abbey", about: "Abbey: held by outlaws", finder: "Bryn" }), "Abbey: held by outlaws · found by Bryn");
        assert.equal(iconAbout({ kind: "lair", tracked: true }), "Beast's den · tracked home by its trails");
        assert.equal(iconAbout({ kind: "nothing" }), "");
    });

    it("has an icon for everything that does someone good, as their plate shows it: each spell that lasts, and each boon bought by talking", () => {
        for (const [id, spell] of Object.entries(SPELLS).filter(([, spell]) => spell.lasts)) {
            assert.match(ICONS[id], /<(path|circle|ellipse)/, `${spell.label} has an icon`);
        }

        for (const { boon } of Object.values(BOUGHT).filter(({ boon }) => boon)) {
            assert.match(ICONS[boon.id], /<(path|circle|ellipse)/, `${boon.label} has an icon`);
        }

        // (And a courtesan's afterglow: host.js COMPANY)
        assert.match(ICONS.afterglow, /<(path|circle|ellipse)/);
    });

    it("gives everything that can be carried an icon, and puts things to use on the player's own wheel by a short name", () => {
        for (const id of Object.keys(ITEMS)) {
            assert.match(ITEM_ICONS[id], /<(path|circle|ellipse|rect)/, `${id} has an icon`);
        }

        assert.deepEqual(actionOf("item:potion"), { label: "Draught", item: "potion", on: "self", give: true }, "(given to the player's own too)");
        assert.equal(actionOf("item:ale").give, undefined);
        assert.equal(actionOf("item:ale").label, "Ale");
        assert.equal(actionOf("item:sword"), null, "gear isn't used from a wheel");
        assert.equal(actionOf("item:nonsense"), null);
        assert.equal(iconOf("item:meal"), ITEM_ICONS.meal);
        assert.equal(iconOf("vigor"), ICONS.vigor);
        assert.equal(iconOf("heal"), ICONS.vigor, "a spell by the name it had before");
    });

    it("offers each wheel what goes on it: the spells known (healing on either), the blows learnt, and the things to use carried", () => {
        const starting = ["vigor", "burn", "rumble", "hurt", "blister", "stun"];

        const emotes = Object.keys(EMOTES).map((name) => `emote:${name}`);

        assert.deepEqual(assignable("self"), ["camp", ...emotes], "nothing not known, but making camp and the emotes");
        assert.deepEqual(assignable("self", { learnt: starting }), ["vigor", "camp", ...emotes]);
        assert.deepEqual(assignable("enemy", { learnt: starting }), ["vigor", "burn", "rumble", "hurt", "blister", "stun", "attack"]);
        assert.deepEqual(assignable("self", { learnt: [...starting, "mendWounds", "powerStrike"], carries: ["potion", "sword", "potion", "ale"] }), ["vigor", "mendWounds", "camp", ...emotes, "item:potion", "item:ale"]);
        assert.deepEqual(assignable("enemy", { learnt: ["mendWounds", "fireball", "hold", "powerStrike", "aimedShot"], carries: ["potion"] }), ["mendWounds", "fireball", "hold", "powerStrike", "aimedShot", "attack"]);

        // (Their followers': the healing to cast on them, what to tell them, and what heals or
        // cures to give them; not ale, a bomb, nor a blow of the player's)
        assert.deepEqual(assignable("unit", { learnt: [...starting, "mendWounds", "powerStrike"], carries: ["potion", "sword", "ale", "antidote", "goblinBomb"] }), ["vigor", "mendWounds", "unit:assist", "unit:follow", "unit:wait", "unit:guard", "unit:fallback", "unit:stance", "unit:cover", "unit:ability", "unit:dismiss", "item:potion", "item:antidote"]);
        assert.ok(!assignable("quick", { learnt: starting }).some((key) => key.startsWith("unit:")), "(nothing to tell them on the Action Bar)");
    });

    it("reads the wheels as kept, keeping only what goes on each wheel, in its seven slices, on two sides", () => {
        const kept = { self: [{ n: "heal", ne: "item:potion", s: "heal", e: "stun", w: "nonsense" }, { nw: "greaterHeal" }, { n: "heal" }], enemy: "nonsense" };

        // (Heal and Greater heal, as kept before they were renamed: Vigor and Mend Wounds now)
        assert.deepEqual(readWheels(kept), { self: [{ n: "vigor", ne: "item:potion" }, { nw: "mendWounds" }], enemy: [{ n: "attack", ne: "hurt", nw: "rumble", e: "blister", w: "stun", se: "burn" }, {}], unit: WHEELS.unit, quick: [...QUICK], quickTwo: [...QUICK_TWO], version: 3, placed: [] });
        assert.deepEqual(readWheels({ self: [], enemy: [{}, {}], unit: [{}, {}], quick: [], version: 3 }), { self: [{}, {}], enemy: [{}, {}], unit: [{}, {}], quick: [null, null, null, null, null, null], quickTwo: [...QUICK_TWO], version: 3, placed: [] });

        // (Bait put on an enemy's wheel of itself the first time it was carried: kept so, never again; nothing else kept there)
        assert.deepEqual(readWheels({ placed: ["meatBait", 3, null, "feedBag"] }).placed, ["meatBait", "feedBag"]);

        // (Their followers': only what goes on it, and Cover me, kept from before it was; kept from
        // before there was one, as it starts)
        assert.deepEqual(readWheels({ unit: [{ n: "unit:guard", e: "stun", w: "emote:wave", s: "unit:wait", nw: "item:ale", ne: "item:potion", se: "mendWounds" }, {}] }).unit, [{ n: "unit:guard", ne: "item:potion", se: "mendWounds" }, { ne: "unit:cover" }]);
        assert.deepEqual(readWheels({ self: [{}, {}], version: 2 }).unit, WHEELS.unit);
    });

    it("puts Attack at the top of an enemy's wheel kept from before it was, what was there moved to the first empty slice; once: taken off after, it stays off", () => {
        // (The enemy's wheel as it started then: Burn at the top, moved round to SE)
        const before = { self: [{ n: "vigor" }, {}], enemy: [{ n: "burn", ne: "hurt", nw: "rumble", e: "blister", w: "stun" }, {}], quick: [...QUICK] };

        assert.deepEqual(readWheels(before).enemy, [{ n: "attack", ne: "hurt", nw: "rumble", e: "blister", w: "stun", se: "burn" }, {}]);

        // (Its first side full: onto the other; on it already, left where it is; nothing at the top: just put there)
        const full = { n: "burn", ne: "hurt", e: "blister", se: "stun", sw: "vigor", w: "rumble", nw: "fireball" };

        assert.deepEqual(readWheels({ enemy: [full, { n: "hold" }] }).enemy, [{ ...full, n: "attack" }, { n: "hold", ne: "burn" }]);
        assert.deepEqual(readWheels({ enemy: [{ n: "stun" }, { e: "attack" }] }).enemy, [{ n: "stun" }, { e: "attack" }]);
        assert.deepEqual(readWheels({ enemy: [{}, {}] }).enemy, [{ n: "attack" }, {}]);

        // (Kept since, without it: as kept)
        assert.deepEqual(readWheels({ enemy: [{ n: "stun" }, {}], version: 2 }).enemy, [{ n: "stun" }, {}]);
    });

    it("puts Cover me on their followers' wheel kept from before it was, at NE on its other side, or the first empty slice; once: taken off after, it stays off", () => {
        assert.deepEqual(readWheels({ unit: [{ n: "unit:assist" }, { n: "vigor", e: "unit:stance", w: "item:potion" }], version: 2 }).unit, [{ n: "unit:assist" }, { n: "vigor", ne: "unit:cover", e: "unit:stance", w: "item:potion" }]);

        // (NE taken: the next empty of that side; the other side full: on the first; on it already, left where it is)
        assert.deepEqual(readWheels({ unit: [{}, { ne: "vigor" }], version: 2 }).unit, [{}, { ne: "vigor", n: "unit:cover" }]);

        const full = { n: "vigor", ne: "unit:assist", e: "unit:follow", se: "unit:wait", sw: "unit:guard", w: "unit:fallback", nw: "unit:dismiss" };

        assert.deepEqual(readWheels({ unit: [{ n: "unit:ability" }, full], version: 2 }).unit, [{ n: "unit:ability", ne: "unit:cover" }, full]);
        assert.deepEqual(readWheels({ unit: [{ w: "unit:cover" }, {}], version: 2 }).unit, [{ w: "unit:cover" }, {}]);

        // (Kept since, without it: as kept)
        assert.deepEqual(readWheels({ unit: [{}, {}], version: 3 }).unit, [{}, {}]);
    });

    it("starts the Action Bar with Vigor, Stun, Burn and a draught, and two empty for six across; reads them as kept, six, each something either wheel can hold", () => {
        assert.deepEqual(QUICK, ["vigor", "stun", "burn", "item:potion", null, null]);
        assert.deepEqual(QUICK_SHOWN, { four: 4, six: 6 });

        // (Heal as kept before it was renamed, Vigor now; a fight to pick, gear, nonsense; a
        // fifth and a sixth kept, a seventh left out)
        const kept = { self: [], enemy: [], quick: ["heal", "fight", "item:sword", "powerStrike", "item:ale", "hold", "burn"] };

        assert.deepEqual(readWheels(kept).quick, ["vigor", null, null, "powerStrike", "item:ale", "hold"]);
        assert.deepEqual(readWheels({ quick: "nonsense" }).quick, [...QUICK], "kept wrongly: as they start");
        assert.deepEqual(readWheels({ quick: [null, "item:potion"] }).quick, [null, "item:potion", null, null, null, null]);

        // (Four kept from before there were six: the two more empty)
        assert.deepEqual(readWheels({ quick: ["vigor", "stun", "burn", "item:potion"] }).quick, [...QUICK]);
    });

    it("keeps Action Bar 2 beside it, six slots of its own, empty to start with (and for a save from before there was one), read as Action Bar 1 is", () => {
        assert.deepEqual(QUICK_TWO, [null, null, null, null, null, null]);
        assert.deepEqual(readWheels(null).quickTwo, [...QUICK_TWO]);
        assert.deepEqual(readWheels({ quick: ["stun"] }).quickTwo, [...QUICK_TWO], "kept from before there was one: empty");

        // (As Action Bar 1's: Heal as kept before it was renamed, a fight to pick, gear and
        // nonsense left out, a seventh too; kept wrongly, as it starts)
        const kept = { quick: [...QUICK], quickTwo: ["heal", "fight", "item:sword", "powerStrike", "item:ale", "hold", "burn"] };

        assert.deepEqual(readWheels(kept).quickTwo, ["vigor", null, null, "powerStrike", "item:ale", "hold"]);
        assert.deepEqual(readWheels(kept).quick, [...QUICK], "(each bar its own)");
        assert.deepEqual(readWheels({ quickTwo: "nonsense" }).quickTwo, [...QUICK_TWO]);
        assert.deepEqual(readWheels({ quickTwo: ["unit:wait", "item:potion"] }).quickTwo, [null, "item:potion", null, null, null, null], "(nothing to tell their followers)");
    });

    it("flicks a school's spell up to the next of its school the player knows, and down to the one before; nothing further at either end, nor for anything else", () => {
        const known = ["vigor", "mendWounds", "detraumatize", "burn", "fireball", "stun"];

        assert.equal(flicked("mendWounds", "down", known), "vigor");
        assert.equal(flicked("mendWounds", "up", known), "detraumatize");
        assert.equal(flicked("vigor", "down", known), null, "the first of its school");
        assert.equal(flicked("detraumatize", "up", known), null, "the last the player knows (Renewal not yet)");
        assert.equal(flicked("burn", "up", known), "fireball");

        // (Tiers not known passed over: Fireball known, Burstflame not, Immolate known)
        assert.equal(flicked("fireball", "up", ["burn", "fireball", "immolate"]), "immolate");
        assert.equal(flicked("immolate", "down", ["burn", "fireball", "immolate"]), "fireball");

        // (In a slot though not known yet, Burn's tome unread: flicked among those that are)
        assert.equal(flicked("burn", "up", ["fireball"]), "fireball");

        // (Kept under an old name: Heal is Vigor)
        assert.equal(flicked("heal", "up", known), "mendWounds");

        for (const key of ["stun", "hold", "resistFire", "teleport", "powerStrike", "item:potion", null, "nonsense"]) {
            assert.equal(flicked(key, "up", [...known, "hold", "resistFire", "teleport"]), null, String(key));
            assert.equal(flicked(key, "down", [...known, "hold", "resistFire", "teleport"]), null, String(key));
        }
    });

    it("uses an Action Bar action on the foe if it's an attack, a hex or a blow, and anything else (healing, a ward, a thing to use) on the player", () => {
        for (const key of ["burn", "stun", "hurt", "fireball", "hold", "powerStrike", "aimedShot"]) {
            assert.equal(offensive(key), true, key);
        }

        for (const key of ["vigor", "mendWounds", "item:potion", "item:ale", null, "nonsense"]) {
            assert.equal(offensive(key), false, String(key));
        }

        for (const [id, action] of Object.entries(ACTIONS)) {
            assert.equal(offensive(id), action.on === "enemy", id);
        }
    });

    it("offers the Action Bar anything the player's own wheel or a foe's can hold, once each", () => {
        const learnt = ["vigor", "stun", "burn", "mendWounds", "powerStrike"];
        const emotes = Object.keys(EMOTES).map((name) => `emote:${name}`);

        assert.deepEqual(assignable("quick", { learnt, carries: ["potion", "sword", "potion"] }), ["vigor", "mendWounds", "camp", ...emotes, "item:potion", "burn", "stun", "powerStrike", "attack"]);
        assert.deepEqual(assignable("quick"), ["camp", ...emotes, "attack"]);
    });

    it("offers Cure once the player knows a cure spell, and Buff all once they know a buff it casts, on their own wheel, their followers' and the Action Bar", () => {
        assert.ok(!assignable("quick", { learnt: ["vigor", "light"] }).some((key) => ["cure", "buffAll"].includes(key)));

        const learnt = ["vigor", "quench", "resistFire"];

        for (const wheel of ["quick", "self", "unit"]) {
            assert.ok(assignable(wheel, { learnt }).includes("cure"), wheel);
        }

        assert.ok(assignable("quick", { learnt }).includes("buffAll"));
        assert.ok(assignable("self", { learnt }).includes("buffAll"));
        assert.ok(!assignable("enemy", { learnt }).some((key) => ["cure", "buffAll"].includes(key)));
        assert.equal(offensive("cure"), false);
        assert.deepEqual(readWheels({ quick: ["cure", "buffAll", null, null, null, null] }).quick.slice(0, 2), ["cure", "buffAll"], "kept on the Action Bar");
    });

    it("lists what can go in a slot by what kind it is, worked out from what it does; each saying whom it's used on", () => {
        assert.deepEqual(
            ROLES.map(([id]) => id),
            ["enemy", "heals", "buffs", "cures", "summons", "travel", "abilities", "orders", "emotes", "items"],
        );

        const kinds = {
            burn: ["enemy"],
            stun: ["enemy"],
            fear: ["enemy"],
            vigor: ["heals"],
            renewal: ["heals", "cures"],
            resistFire: ["buffs"],
            light: ["buffs"],
            evaluate: ["buffs"],
            quench: ["cures"],
            cure: ["cures"],
            buffAll: ["buffs"],
            summon: ["summons"],
            zombify: ["summons"],
            attraction: ["summons"],
            teleport: ["travel"],
            wizardsWalk: ["travel"],
            powerStrike: ["enemy", "abilities"],
            warCry: ["abilities"],
            attack: ["enemy", "orders"],
            camp: ["orders"],
            "unit:follow": ["orders"],
            "emote:wave": ["emotes"],
            "item:potion": ["items"],
            "item:antidote": ["cures", "items"],
        };

        for (const [key, roles] of Object.entries(kinds)) {
            assert.deepEqual(rolesOf(key), roles, key);
        }

        const whom = { burn: "On an enemy", vigor: "Anyone", resistFire: "You or a friend", swole: "On yourself", cure: "You or a friend", buffAll: "On yourself", zombify: "On a body", teleport: "To a place", camp: "Where you are", "emote:wave": "An emote", "unit:follow": "Your followers", "item:potion": "On yourself", powerStrike: "On an enemy" };

        for (const [key, said] of Object.entries(whom)) {
            assert.equal(whomFor(key), said, key);
        }

        assert.deepEqual(rolesOf("nothing at all"), []);
    });

    it("lists a school's spells as one, its highest tier there, the rest under it (highest first); scrolls and anything else as themselves", () => {
        const keys = ["vigor", "mendWounds", "detraumatize", "quench", "item:potion", "burn", "fireball", "stun", "item:scrollFireball"];

        assert.deepEqual(pickerEntries(keys), [
            { key: "detraumatize", tiers: ["mendWounds", "vigor"] },
            { key: "quench", tiers: [] },
            { key: "item:potion", tiers: [] },
            { key: "fireball", tiers: ["burn"] },
            { key: "stun", tiers: [] },
            { key: "item:scrollFireball", tiers: [] },
        ]);
        assert.deepEqual(pickerEntries([]), []);
    });

    it("draws a side: its slices, what's in each with a count for things to use, and S to turn it over", () => {
        const svg = drawWheel({ slots: { n: "heal", ne: "item:potion" }, side: 0, flip: true, counts: { potion: 3 } });

        assert.equal((svg.match(/class="slice/g) ?? []).length, 8);
        assert.match(svg, /class="slice flip" data-direction="s"/);
        assert.match(svg, />Wheel 2</);
        assert.match(svg, /class="count"[^>]*>3</);
        assert.equal((svg.match(/class="slice empty"/g) ?? []).length, 5);
        assert.match(drawWheel({ slots: {}, side: 1, flip: true }), />Wheel 1</);
        assert.doesNotMatch(drawWheel({ slots: { n: "fight" } }), /flip/);
    });
});

describe("the bars over the others (hud.js)", () => {
    it("puts a message where it goes as a rule if that's clear of those fighting, else the first place that is, staying where it is while that's clear; if none is, over the least of them", () => {
        // (A message 300 by 50 on a screen 1000 wide: its places 28% down, under the buttons, over
        // the Action Bar, and at the left and right a little up from half way)
        const places = [
            { x: 500, top: 170 },
            { x: 500, top: 70 },
            { x: 500, top: 420 },
            { x: 160, top: 245 },
            { x: 840, top: 245 },
        ];
        const size = { width: 300, height: 50 };
        const foe = { left: 470, top: 150, right: 530, bottom: 300 };
        const player = { left: 470, top: 300, right: 530, bottom: 480 };

        assert.equal(messagePlace(places, [], size), 0, "no one fighting: where it goes as a rule");
        assert.equal(messagePlace(places, [{ left: 100, top: 150, right: 160, bottom: 300 }], size), 0, "off to the side, clear of it");
        assert.equal(messagePlace(places, [foe], size), 1, "over the foe: up under the buttons");
        assert.equal(messagePlace(places, [foe, { left: 450, top: 40, right: 520, bottom: 140 }], size), 2, "and someone there too: down over the Action Bar");
        assert.equal(messagePlace(places, [{ left: 470, top: 40, right: 530, bottom: 300 }, player], size), 3, "the foe and the player one over the other down the middle: off to the left");
        assert.equal(messagePlace(places, [], size, 2), 2, "where it is while that's clear, not back and forth");
        assert.equal(messagePlace(places, [{ left: 450, top: 400, right: 520, bottom: 480 }], size, 2), 0, "and not once it isn't");

        // (Everywhere covered: over the least of them)
        const crowd = [
            { left: 300, top: 40, right: 700, bottom: 480 },
            { left: 0, top: 240, right: 320, bottom: 300 },
            { left: 820, top: 240, right: 1000, bottom: 300 },
        ];

        assert.equal(messagePlace(places, crowd, size), 4);
    });

    it("fits the party's icons down the left side: full size while they fit, shrunk to fit, then as many as fit at their least with a \"+N\" chip for the rest", () => {
        const { most, least, gap } = PARTY_ICON;

        assert.deepEqual({ ...PARTY_ICON }, { most: 44, least: 30, gap: 6, margin: 16 });
        assert.deepEqual(partyFit(0, 300), { size: most, shown: 0, more: 0 }, "no one");
        assert.deepEqual(partyFit(3, 300), { size: most, shown: 3, more: 0 }, "room to spare: full size");

        // (Five in 200 pixels: (200 - 4 gaps) / 5 = 35 each)
        assert.deepEqual(partyFit(5, 200), { size: 35, shown: 5, more: 0 }, "shrunk to fit");
        assert.ok(5 * 35 + 4 * gap <= 200);

        // (Eight in 200: too many even at 30; 5 fit at 30 with their gaps, so 4 and the chip)
        assert.deepEqual(partyFit(8, 200), { size: least, shown: 4, more: 4 }, "the rest on a chip");
        assert.ok(5 * least + 4 * gap <= 200 && 6 * least + 5 * gap > 200);
        assert.deepEqual(partyFit(3, 10), { size: least, shown: 0, more: 3 }, "no room: all on the chip");
    });

    it("says what each of the party is in the party menu: a hired adventurer by calling, a creature called or raised by name with its time left", () => {
        assert.equal(timeLeft(245000), "4:05");
        assert.equal(timeLeft(400), "0:01", "(rounded up: not 0:00 while it's there)");
        assert.equal(timeLeft(-5), "0:00");
        assert.equal(timeLeft(3600000), "60:00", "(an hour, the whole of Summon's or Zombify's, in minutes)");
        assert.equal(memberKind({ kind: "adventurer", calling: "warrior" }), "Hired warrior");
        assert.equal(memberKind({ kind: "summon", creature: "wolf", left: 61000 }), "Called wolf · 1:01 left");
        assert.equal(memberKind({ kind: "risen", creature: "orc", left: 5000 }), "Risen orc · 0:05 left");
        assert.equal(memberKind({ kind: "unit" }), "With you");
    });

    it("says how each player in the world stands on the party menu's Players tab: blocked; their party, or asked to one; away; fallen, or resting; their people at war with the player's", () => {
        const said = (player) => playerStatus(player).map(({ text, kind }) => `${kind}: ${text}`);

        assert.deepEqual(said({}), ["free: In no party"]);
        assert.deepEqual(said({ me: true, party: { yours: true, leads: true, leader: "Ada" } }), ["party: You lead your party"]);
        assert.deepEqual(said({ party: { yours: true, leads: true, leader: "Ada" } }), ["party: Leads your party"]);
        assert.deepEqual(said({ party: { yours: true, leads: false, leader: "Ada" } }), ["party: In your party"]);
        assert.deepEqual(said({ party: { yours: false, leads: true, leader: "Cai" } }), ["partied: Leads a party"]);
        assert.deepEqual(said({ party: { yours: false, leads: false, leader: "Cai" } }), ["partied: In Cai's party"]);
        assert.deepEqual(said({ asked: "you" }), ["asked: Asked to your party"]);
        assert.deepEqual(said({ asked: "Cai" }), ["asked: Asked to Cai's party"]);
        assert.deepEqual(said({ party: { yours: false, leads: false, leader: "Cai" }, asked: "you" }), ["partied: In Cai's party"], "(in a party: what they were asked to no longer matters)");
        assert.deepEqual(said({ away: true, resting: true, hostile: true }), ["free: In no party", "afk: Away (AFK)", "resting: Resting", "war: At war with your people"]);
        assert.deepEqual(said({ dead: true, resting: true }), ["free: In no party", "fallen: Fallen"], "(fallen, not resting)");
        assert.deepEqual(said({ me: true, hostile: true }), ["free: In no party"], "(never at war with themselves)");
        assert.deepEqual(said({ blocked: true, party: { yours: false, leads: true, leader: "Cai" } }), ["blocked: Blocked", "partied: Leads a party"], "(blocked, first)");
        assert.deepEqual(said({ me: true, blocked: true }), ["free: In no party"], "(never blocked by themselves)");
    });

    it("words Nanny Mode in the chat panel as the plan drafts it (6B-17): the chip and the icon's label, what a player in it is told and why, how it's lifted, and the sender's note", () => {
        assert.equal(NANNY_LABEL, "Nanny Mode: quick phrases only");
        assert.match(NANNY_WHAT, /It says nothing else about them\.$/);
        assert.deepEqual(playerStatus({ nanny: true, away: true }).map(({ text, kind }) => `${kind}: ${text}`), ["free: In no party", "afk: Away (AFK)", `nanny: ${NANNY_LABEL}`], "(the last chip)");
        assert.deepEqual(playerStatus({}).filter(({ kind }) => kind === "nanny"), []);

        const country = nannyWords({ why: "country", code: "GB", threshold: 16 });

        assert.match(country.notice, /^You can send and see quick phrases only\. Typed messages from other players don't reach you, and you can't type to them\./);
        assert.equal(country.why, "The rules where you seem to be connecting from (United Kingdom) limit typed chat with players you don't know until your age has been checked.");
        assert.equal(country.off, "Age checks aren't set up on this server yet, so Nanny Mode can't be turned off here for now.");
        assert.equal(nannyWords({ why: "held", code: "BR" }).why, country.why.replace("United Kingdom", "Brazil"));
        assert.equal(nannyWords({ why: "unknown" }).why, "We couldn't tell where you're connecting from.");
        assert.deepEqual([nannyWords({ why: "chosen" }).why, nannyWords({ why: "chosen" }).off], ["You switched it on.", "You switched Nanny Mode on in Game options, under Chat and players. Switch it off there, with the lock code if one was set."]);
        assert.equal(nannyWords({}).why, "", "(not said: no line for it)");

        assert.equal(nannyNote({ kept: 2, of: 5 }), "2 of 5 here are in Nanny Mode: they'll see quick phrases, not typed lines");
        assert.equal(nannyNote({ kept: 1, of: 1 }), "1 of 1 here is in Nanny Mode: they'll see quick phrases, not typed lines");
        assert.equal(nannyNote({ kept: 3, of: 9, all: true }), "3 in this world are in Nanny Mode: they'll see quick phrases, not typed lines");
        assert.equal(nannyNote({ kept: 0, of: 5 }), "", "(nobody in it: nothing drawn)");
    });

    it("sets the Players tab's players out under headings (the player and their party, those near, everyone else), those found by name alone, 25 to a page", () => {
        const me = { id: "player", name: "Ada", me: true, party: { yours: true } };
        const few = [me, { id: "a", name: "Bryn", party: { yours: true } }, { id: "b", name: "Cass", near: true }, { id: "c", name: "Bran", party: { yours: false } }, { id: "d", name: "Dov", near: true, party: { yours: true } }];
        const laid = (page) => page.sections.map(({ key, title, players }) => [key, title, players.map(({ name }) => name).join(" ")]);

        assert.deepEqual(PLAYERS_PAGE, { size: 25, near: 150 });
        assert.deepEqual(laid(playersPage(few)), [["party", "Your party (3)", "Ada Bryn Dov"], ["near", "Nearby (1)", "Cass"], ["world", "Everyone else (1)", "Bran"]], "(one of the party near is of the party; each heading with how many are under it)");
        assert.deepEqual({ ...playersPage(few), sections: null }, { found: 5, page: 0, pages: 1, sections: null });
        assert.deepEqual(laid(playersPage([{ ...me, party: null }, few[2]])), [["party", "You (1)", "Ada"], ["near", "Nearby (1)", "Cass"]], "(in no party: You; no heading with no one under it)");
        assert.deepEqual([musterWords({ kind: "invasion", name: "Stonewick" }), musterWords({ kind: "rift" })], ["for the defence of Stonewick", "at the hell rift"], "(where a muster gathers, as it's said: the plan's 2-30)");
        assert.deepEqual(laid(playersPage([...few, { id: "e", name: "Eda", near: true, ally: true, party: { yours: false } }])).slice(0, 3), [["party", "Your party (3)", "Ada Bryn Dov"], ["squad", "Your squad (1)", "Eda"], ["near", "Nearby (1)", "Cass"]], "(an ally, of a party allied with theirs, under Your squad, near or not: the plan's 2-29)");

        // Found by name: any part of it, any case
        assert.deepEqual(laid(playersPage(few, { search: " BR " })), [["party", "Your party (1)", "Bryn"], ["world", "Everyone else (1)", "Bran"]]);
        assert.deepEqual(playersPage(few, { search: "zz" }), { found: 0, page: 0, pages: 1, sections: [] });

        // 25 to a page, the headings counting everyone found, a page asked for past the last the last
        const many = [{ ...me, party: null }, ...Array.from({ length: 59 }, (_, k) => ({ id: `g${k}`, name: `Guest ${String(k).padStart(2, "0")}`, near: k < 30 }))];
        const first = playersPage(many);
        const second = playersPage(many, { page: 1 });
        const last = playersPage(many, { page: 9 });

        assert.deepEqual([first.found, first.pages, first.page], [60, 3, 0]);
        assert.deepEqual(first.sections.map(({ title, players }) => [title, players.length]), [["You (1)", 1], ["Nearby (30)", 24]]);
        assert.deepEqual(second.sections.map(({ title, players }) => [title, players.length]), [["Nearby (30)", 6], ["Everyone else (29)", 19]]);
        assert.deepEqual([last.page, last.sections.map(({ players }) => players.length)], [2, [10]]);
        assert.equal(new Set([first, second, last].flatMap(({ sections }) => sections.flatMap(({ players }) => players.map(({ id }) => id)))).size, 60, "(everyone on one page, and one alone)");
        assert.deepEqual(playersPage(many, { search: "guest 0", page: 3 }).sections.map(({ players }) => players.length), [10]);
    });

    it("turns the compass (the minimap folded away) for its N to point north as the camera sees it, clockwise from 0 to a full turn", () => {
        const near = (a, b) => Math.abs(a - b) < 1e-9;
        const facing = (x, z) => Math.atan2(x, z);

        assert.ok(near(compassTurn(facing(0, -1)), 0), "looking north: N up");
        assert.ok(near(compassTurn(facing(1, 0)), Math.PI * 1.5), "looking east: N on the left");
        assert.ok(near(compassTurn(facing(0, 1)), Math.PI), "looking south: N down");
        assert.ok(near(compassTurn(facing(-1, 0)), Math.PI / 2), "looking west: N on the right");

        for (let look = -7; look < 7; look += 0.37) {
            const turn = compassTurn(look);

            assert.ok(turn >= 0 && turn < Math.PI * 2, `${look} → ${turn}`);
        }
    });

    it("counts the party chat's unseen lines as a badge does (none, 1 to 9, then 9+), and has its quick phrases each short enough for a tap", () => {
        assert.deepEqual([0, 1, 9, 10, 250].map(unreadLabel), ["", "1", "9", "9+", "9+"]);
        assert.equal(QUICK_PHRASES.length, 8);
        assert.equal(new Set(QUICK_PHRASES).size, QUICK_PHRASES.length);
        assert.ok(QUICK_PHRASES.every((phrase) => phrase.length <= 14), "(a chip each, a few on a row)");
    });

    it("draws a bar full size near the player's character, then smaller and fainter evenly with the distance, gone at the edge of sight", () => {
        const near = (a, b) => Math.abs(a - b) < 1e-9;

        assert.deepEqual({ ...PLATE_SIZE }, { near: 12, far: 60 });

        // (By day: full size within 12 m, gone at 60 m, evenly between)
        assert.equal(plateScale(0), 1);
        assert.equal(plateScale(6), 1);
        assert.equal(plateScale(12), 1, "full size to `near`");
        assert.ok(near(plateScale(36), 0.5), "half way to the edge of sight: half the size");
        assert.ok(near(plateScale(24), 0.75));
        assert.ok(near(plateScale(48), 0.25));
        assert.ok(near(plateScale(13) - plateScale(14), plateScale(50) - plateScale(51)), "evenly with the distance");
        assert.ok([14, 20, 30, 40, 50, 59].every((d, k, all) => !k || plateScale(d) < plateScale(all[k - 1])), "each farther one smaller");
        assert.equal(plateScale(60), 0, "gone at the edge of sight");
        assert.equal(plateScale(200), 0);

        // (In the dark, seeing half as far: gone at 30 m, still full size within 12 m)
        assert.equal(plateScale(12, 0.5), 1);
        assert.ok(near(plateScale(21, 0.5), 0.5));
        assert.equal(plateScale(30, 0.5), 0);
        assert.ok(plateScale(30, 0.5) < plateScale(30), "smaller in the dark than by day as far off");

        // (So dark the edge of sight is nearer than `near`: full size up to it, then gone)
        assert.equal(plateScale(9, 0.15), 1);
        assert.equal(plateScale(9.5, 0.15), 0);
    });
});

describe("the loader (loader.js)", () => {
    // A network that sends each file in chunks (as a stream), whatever the query (as GitHub Pages
    // does), noting what was asked for
    const asked = [];

    function network(files) {
        return async (url) => {
            const bytes = files[new URL(url).pathname.slice(1)];

            asked.push(url);

            if (!bytes) {
                return new Response("missing", { status: 404 });
            }

            const stream = new ReadableStream({
                start(controller) {
                    for (let at = 0; at < bytes.length; at += 1000) {
                        controller.enqueue(bytes.subarray(at, at + 1000));
                    }

                    controller.close();
                },
            });

            return new Response(stream, { status: 200 });
        };
    }

    const manifest = [
        { id: "code", label: "Game code", detail: "", files: [["js/a.js", 2500], ["js/b.js", 1200]] },
        { id: "body", label: "Body", detail: "", files: [["characters/human.bin", 4000, "0123456789"]] },
    ];
    const files = { "js/a.js": new Uint8Array(2500), "js/b.js": new Uint8Array(1200), "characters/human.bin": new Uint8Array(4000).fill(7) };

    it("counts every byte as it arrives, group by group, to the manifest's total", async () => {
        const saved = globalThis.fetch;

        asked.length = 0;

        globalThis.fetch = network(files);

        try {
            const loader = new Loader(manifest, { base: "https://example.org/" });
            const seen = [];

            await loader.load(({ loaded }) => seen.push(loaded));

            assert.equal(loader.total, 7700);
            assert.equal(loader.loaded, 7700);
            assert.ok(seen.length > 7, "heard about each chunk");
            assert.ok(seen.every((loaded, k) => k === 0 || loaded >= seen[k - 1]), "never goes backwards");
            assert.deepEqual(loader.groups.map(({ loaded, done }) => [loaded, done]), [[3700, 2], [4000, 1]]);

            // Data is fetched by its hash; code by its name
            assert.deepEqual(asked.toSorted(), ["https://example.org/characters/human.bin?h=0123456789", "https://example.org/js/a.js", "https://example.org/js/b.js"]);

            // Data is kept to be handed out by its name; code isn't (the page imports it)
            const body = await (await loader.loadFile("https://example.org/characters/human.bin")).arrayBuffer();

            assert.equal(body.byteLength, 4000);
            assert.equal(new Uint8Array(body)[0], 7);
            assert.equal(loader.files.has("https://example.org/js/a.js"), false);
            assert.match(loader.urlOf("https://example.org/characters/human.bin"), /^blob:/);
            assert.equal(loader.urlOf("https://example.org/other.png"), "https://example.org/other.png");
        } finally {
            globalThis.fetch = saved;
        }
    });

    it("says which file it couldn't download", async () => {
        const saved = globalThis.fetch;

        globalThis.fetch = network({});

        try {
            await assert.rejects(new Loader(manifest, { base: "https://example.org/" }).load(), /js\/a\.js \(404\)/);
        } finally {
            globalThis.fetch = saved;
        }
    });

    it("writes sizes for people", () => {
        assert.equal(formatBytes(512), "512 B");
        assert.equal(formatBytes(840 * 1024), "840 KB");
        assert.equal(formatBytes(1.45 * 1024 * 1024), "1.4 MB");
    });
});

describe("the host's news, heard (game.js HOST_EVENTS, #hear)", () => {
    it("hears every kind of the host's news it has a word for (a dungeon's rite broken, a cache or a find let go...)", async () => {
        const { readFile } = await import("node:fs/promises");
        const source = await readFile(new URL("../client/js/app/game.js", import.meta.url), "utf8");
        const start = source.indexOf("    #hear(event) {");
        const body = source.slice(start, source.indexOf("\n    }\n", start));
        const words = [...body.matchAll(/^ {12}case "(\w+)":/gm)].map(([, type]) => type);

        assert.ok(start > 0 && words.length > 40, `${words.length} kinds`);
        assert.deepEqual(words.filter((type) => !HOST_EVENTS.has(type)), [], "(never heard)");
    });
});
