// What a world keeps past its process, behind one interface (generated/multiplayer_scaling_plan.md
// 6D-1; server/storage/store.js): today's files, with nothing about how anything's kept changed.
// The seam is held here: nothing of the server outside server/storage reads or writes a world's
// heroes or its state but through its store, so that a second store can be set beside the first
// (6D-2) and compared with it.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { KeptHeroes } from "../server/storage/heroes.js";
import { checkStore, FileStore, STORE, STORE_KINDS, STORE_OWN } from "../server/storage/store.js";
import { WorldStore } from "../server/storage/worlds.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const made = [];

after(async () => {
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

async function world() {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-store-"));

    made.push(folder);

    return new WorldStore(folder).create({ name: "Storewick", seed: 9, race: "human" });
}

const HERO = { hero: { name: "Ada", race: "human", weapon: "sword" }, talks: {}, explored: [], progress: {}, standing: {}, followers: [] };

describe("a world's store (server/storage/store.js)", () => {
    it("is one interface: characters, the world and a ledger, each with its methods; and nothing that isn't whole passes for one", () => {
        assert.deepEqual([STORE_KINDS, STORE_OWN], [["files", "both", "sqlite"], ["resync", "drop", "settle"]]);
        assert.deepEqual(STORE, { characters: ["slotsOf", "list", "origins", "lastPlaces", "holdings", "get", "keep", "forget"], world: ["load", "save", "saveText", "newest"], ledger: ["append", "since", "commit", "mark", "saved", "undo", "close"] });

        const whole = () => ({
            kind: "files",
            characters: Object.fromEntries(STORE.characters.map((method) => [method, async () => null])),
            world: Object.fromEntries(STORE.world.map((method) => [method, async () => null])),
            ledger: { kept: false, append: async () => null, since: async () => [], commit: () => null, mark: () => null, saved: () => null, undo: () => null, close: () => {} },
            resync: async () => {},
            drop: async () => {},
            settle: async () => [],
        });

        assert.equal(checkStore(whole()).kind, "files");

        for (const [said, broken] of [
            [/A store is an object/, null],
            [/There's no store of the kind "postgres"/, { ...whole(), kind: "postgres" }],
            [/A store can resync: this one can't/, { ...whole(), resync: undefined }],
            [/A store can drop: this one can't/, { ...whole(), drop: null }],
            [/A store has world: this one hasn't/, { ...whole(), world: undefined }],
            [/A store's characters can forget: this one's can't/, { ...whole(), characters: { ...whole().characters, forget: undefined } }],
            [/A store's world can saveText: this one's can't/, { ...whole(), world: { ...whole().world, saveText: "later" } }],
            [/A store's ledger can since: this one's can't/, { ...whole(), ledger: { kept: true, append: async () => null } }],
            [/A store's ledger can commit: this one's can't/, { ...whole(), ledger: { kept: true, append: async () => null, since: async () => [] } }],
            [/A store can settle: this one can't/, { ...whole(), settle: undefined }],
            [/A store's ledger says whether it's kept/, { ...whole(), ledger: { append: async () => null, since: async () => [], commit: () => null, mark: () => null, saved: () => null, undo: () => null, close: () => {} } }],
        ]) {
            assert.throws(() => checkStore(broken), said);
        }

        // (Every method the hero store has that anything calls is one of the interface's)
        const own = Object.getOwnPropertyNames(KeptHeroes.prototype).filter((name) => name !== "constructor");

        assert.deepEqual(own.sort(), [...STORE.characters].sort());
    });

    it("is a stored world's own files today: its heroes and its state kept just as they were, by either name", async () => {
        const stored = await world();
        const { store } = stored;

        assert.ok(store instanceof FileStore);
        assert.equal(checkStore(store), store);
        assert.equal(store.kind, "files");
        assert.equal(store.characters, stored.heroes, "(the same hero store, by its older name)");
        assert.ok(store.characters instanceof KeptHeroes);

        // A hero kept through the store is the file it always was, read back either way
        const { slot } = await store.characters.keep("K7Q2MXD4RT", HERO);

        assert.deepEqual(await readdir(path.join(stored.folder, "heroes", "K7Q2MXD4RT")), [`${slot}.json`]);
        assert.deepEqual((await stored.heroes.list("K7Q2MXD4RT")).map((one) => [one.slot, one.name]), [[slot, "Ada"]]);
        assert.deepEqual(await store.characters.get("K7Q2MXD4RT", slot), await stored.heroes.get("K7Q2MXD4RT", slot));
        assert.deepEqual(await store.characters.slotsOf("K7Q2MXD4RT"), await stored.heroes.slotsOf("K7Q2MXD4RT"));
        await store.characters.forget("K7Q2MXD4RT", slot);
        assert.deepEqual(await stored.heroes.list("K7Q2MXD4RT"), []);

        // The world's state: never saved, then saved through the store, and read back the same by the world itself
        assert.deepEqual(await store.world.load(), await stored.load());
        assert.equal((await store.world.load()).snapshot, null);

        const snapshot = { version: 3, battle: { time: 12.5 }, war: { version: 2, turn: 4 } };

        await store.world.save(snapshot, { why: "a test's" });

        const [byStore, byWorld] = [await store.world.load(), await stored.load()];

        assert.deepEqual(byStore, byWorld);
        assert.deepEqual(byStore.snapshot, snapshot);
        assert.deepEqual((await store.world.newest((one) => one.war?.turn === 4)).snapshot, snapshot);
        assert.equal(await store.world.newest(() => false), null);
        assert.equal(stored.meta.worldTime, 12.5, "(and world.json told, as a save tells it)");
    });

    it("keeps no ledger in files, and says so", async () => {
        const { store } = await world();

        assert.equal(store.ledger.kept, false);
        assert.equal(await store.ledger.append({ from: "a", to: "b", gold: 5 }), null);
        assert.deepEqual(await store.ledger.since(0), []);
    });

    it("is the only way the rest of the server reaches a world's heroes or its state", () => {
        const files = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(path.join(folder, entry.name)) : entry.name.endsWith(".js") ? [path.join(folder, entry.name)] : []));
        const outside = files(path.join(root, "server")).filter((file) => !file.startsWith(path.join(root, "server/storage") + path.sep));
        const around = [];
        let through = 0;

        for (const file of outside) {
            const text = readFileSync(file, "utf8");

            through += (text.match(/\.store\??\.(characters|world)\./g) ?? []).length;

            for (const [line, at] of text.split("\n").map((one, k) => [one, k + 1])) {
                if (/\.heroes\??\.(slotsOf|list|origins|lastPlaces|get|keep|forget)\(/.test(line) || /\bstored\.(load|save|saveText|newest)\(/.test(line) || /new KeptHeroes\(/.test(line)) {
                    around.push(`${path.relative(root, file)}:${at}`);
                }
            }
        }

        assert.deepEqual(around, []);
        assert.ok(through >= 25, `${through} calls go through a store`);
    });
});
