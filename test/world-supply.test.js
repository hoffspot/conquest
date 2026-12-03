// A world's supply (server/supply.js; not the armies', which is test/supply.test.js; generated/multiplayer_scaling_plan.md 6D-4): all the gold
// and all the things it has, counted as it's saved, for two gauges and the alert that says when
// either leaps. What a character has (heldBy), what lies on the ground (lyingOn), what a running
// world has in it (supplyIn), what its kept heroes have between them (storage/heroes.js
// holdings), and the server's count of the lot (Supplies).
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { HOST_PLAYER, Host } from "../client/js/core/host.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { heldBy, lyingOn, Supplies, SUPPLY, supplyIn } from "../server/supply.js";
import { closeDatabases, sqliteAvailable } from "../server/storage/sqlite.js";
import { WorldStore } from "../server/storage/worlds.js";

const made = [];
const [ADA, BRYN] = ["K7Q2MXD4RT", "M3P9WZD2HV"];
const sword = { id: "sword", quality: "common", count: 1 };
// A character as kept: 40 gold, five things in the pack, two worn, four in the stash; an adventurer owed 12, wearing one
const rich = (gold = 40) => ({
    hero: { name: "Ada", race: "human", weapon: "sword" },
    progress: { gold, pack: [{ id: "potion", quality: "common", count: 3 }, null, sword, { id: "ring" }], gear: { head: null, mainHand: sword, ring1: { id: "ring" } }, strongroom: { tabs: [[null, { id: "ore", count: 4 }], []] } },
    followers: [{ name: "Wat", owed: 12, gear: { mainHand: sword, body: null } }, { tamed: true, creature: "wolf" }],
});

after(async () => {
    closeDatabases();
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

async function folder() {
    const work = await mkdtemp(path.join(os.tmpdir(), "pellagos-supply-"));

    made.push(work);

    return work;
}

describe("what there is to count (supply.js heldBy, lyingOn, supplyIn)", () => {
    it("counts a character's gold with what their adventurers are owed, and every thing carried, worn and stashed, theirs and their adventurers'; nothing for what isn't there", () => {
        assert.deepEqual(heldBy(rich()), { gold: 52, items: 5 + 2 + 4 + 1 });
        assert.deepEqual(heldBy({ hero: { name: "New" }, progress: {} }), { gold: 0, items: 0 });

        for (const odd of [null, undefined, 7, {}, { progress: null }, { progress: { gold: "lots", pack: "full", gear: [1], strongroom: { tabs: 3 } }, followers: "many" }, { progress: { gold: -5, pack: [{ count: -2 }, 4, "x"] }, followers: [null, { owed: NaN }] }]) {
            const held = heldBy(odd);

            assert.ok(Number.isInteger(held.gold) && held.gold >= 0 && Number.isInteger(held.items) && held.items >= 0, JSON.stringify(odd));
        }

        assert.deepEqual(heldBy({ progress: { gold: -5, pack: [{ count: -2 }, 4, "x"] } }), { gold: 0, items: 1 }, "(a stack with no count that makes sense is one thing)");
    });

    it("counts what lies on the ground: a thing dropped, a bundle's gold and things; a chest not yet opened holds nothing", () => {
        const ground = new Map([
            ["ground-1", { id: "ground-1", item: { id: "potion", quality: "common", count: 2 } }],
            ["ground-2", { id: "ground-2", bundle: { gold: 30, items: [sword, { id: "ore", count: 6 }] }, for: "a" }],
            ["chest-9", { id: "chest-9", chest: true, locked: false }],
        ]);

        assert.deepEqual(lyingOn(ground), { gold: 30, items: 9 });
        assert.deepEqual([lyingOn(new Map()), lyingOn(null)], [{ gold: 0, items: 0 }, { gold: 0, items: 0 }]);
    });

    it("counts a running world as its players would be kept, and its ground, without changing a thing of it", () => {
        const host = new Host(buildWorld({ seed: 2 }), { populate: false });
        const HERO = { name: "Ada", shape: {}, look: {}, weapon: "sword", boots: false };

        host.join({ id: HOST_PLAYER, hero: HERO, progress: { gold: 40, pack: [{ id: "potion", count: 3 }] } });
        host.join({ id: "bryn", hero: { ...HERO, name: "Bryn" }, progress: { gold: 10, pack: [] }, square: host.battle.actor(HOST_PLAYER).square });

        const before = host.snapshotText();
        const counted = supplyIn(host);
        const kept = [HOST_PLAYER, "bryn"].map((id) => heldBy(host.keptNow(id)));

        assert.equal(host.snapshotText(), before);
        assert.deepEqual(counted, { gold: kept[0].gold + kept[1].gold, items: kept[0].items + kept[1].items, heroes: 2 }, "the same as each would count for once kept");
        assert.equal(counted.gold, 50);

        // (A thing dropped is on the ground, not gone; gold given is neither made nor lost)
        assert.equal(host.command(HOST_PLAYER, { type: "drop", index: 0, count: 2 }).ok, true);
        assert.deepEqual(supplyIn(host), counted);
    });
});

describe("a world's kept heroes, and the server's count of the lot (heroes.js holdings; supply.js Supplies)", () => {
    for (const storage of ["files", ...(sqliteAvailable() ? ["both", "sqlite"] : [])]) {
        it(`adds up every hero kept, but for those in the world now (${storage})`, async () => {
            const world = await new WorldStore(await folder(), { storage: () => storage }).create({ name: "Countwick", seed: 3, race: "human" });

            assert.deepEqual(await world.store.characters.holdings(), { gold: 0, items: 0, heroes: 0 });
            await world.store.characters.keep(ADA, rich(), { slot: 1 });
            await world.store.characters.keep(ADA, rich(8), { slot: 2 });
            await world.store.characters.keep(BRYN, { hero: { name: "Bryn", race: "human", weapon: "sword" }, progress: { gold: 5 } }, { slot: 1 });
            assert.deepEqual(await world.store.characters.holdings(), { gold: 52 + 20 + 5, items: 24, heroes: 3 });
            assert.deepEqual(await world.store.characters.holdings({ except: new Set([`${ADA}.1`]) }), { gold: 25, items: 12, heroes: 2 });
        });
    }

    it("counts a world as it's saved, no more than once a minute: what its thread says is in it and what's kept of those out of it; and says what's leapt", async () => {
        const world = await new WorldStore(await folder()).create({ name: "Leapwick", seed: 3, race: "human" });
        const time = { now: Date.parse("2026-12-03T12:00:00Z") };
        const told = [];
        const supplies = new Supplies({ world: (id) => (id === world.id ? world : null), now: () => time.now, onCount: (id, count) => told.push([id, count.gold, count.items]) });
        // (As its thread says, world-worker.js report: Ada's in it, with what she has now; Bryn's out, kept)
        const state = (saved, supply) => ({ saved, supply, players: [{ player: ADA, slot: 1 }] });

        assert.deepEqual([SUPPLY.every, SUPPLY.within, SUPPLY.times, SUPPLY.least], [60000, 3600000, 2, { gold: 5000, items: 500 }]);
        await world.store.characters.keep(ADA, rich(), { slot: 1 });
        await world.store.characters.keep(BRYN, rich(1000), { slot: 1 });

        // Nothing till it says what it has; then its first save's counted, hers by the thread and never twice
        assert.equal(supplies.heard(world.id, { saved: 1, supply: null }), null);
        assert.deepEqual(await supplies.heard(world.id, state(1, { gold: 60, items: 12, heroes: 1 })), { at: time.now, gold: 60 + 1012, items: 24, heroes: 2 });
        assert.deepEqual(told, [[world.id, 1072, 24]]);
        // (Not again till it's saved again, nor within the minute, nor a world there isn't)
        time.now += 5000;
        assert.equal(supplies.heard(world.id, state(1, { gold: 60, items: 12, heroes: 1 })), null);
        assert.equal(supplies.heard(world.id, state(2, { gold: 60, items: 12, heroes: 1 })), null);
        assert.equal(await supplies.heard("nowhere", state(1, { gold: 1, items: 1, heroes: 1 })), null);
        assert.deepEqual(supplies.jumps(), [], "one count's no leap");

        // A minute on, saved again with a little more: no leap. Doubled, but by little: none
        time.now += SUPPLY.every;
        await supplies.heard(world.id, state(2, { gold: 400, items: 30, heroes: 1 }));
        assert.deepEqual([supplies.latest(world.id).gold, supplies.jumps()], [1412, []]);
        time.now += SUPPLY.every;
        await supplies.heard(world.id, state(3, { gold: 1500, items: 40, heroes: 1 }));
        assert.deepEqual([supplies.latest(world.id).gold, supplies.jumps()], [2512, []], "more than double, but not by 5,000");

        // Doubled and more, by a lot: its gold's leapt, from its lowest of the hour; its things haven't
        time.now += SUPPLY.every;
        await supplies.heard(world.id, state(4, { gold: 9000, items: 300, heroes: 1 }));
        assert.deepEqual(supplies.jumps(), [{ id: world.id, what: "gold", from: 1072, to: 10012 }]);
        time.now += SUPPLY.every;
        await supplies.heard(world.id, state(5, { gold: 9000, items: 900, heroes: 1 }));
        assert.deepEqual(supplies.jumps().map(({ what, from, to }) => [what, from, to]), [["gold", 1072, 10012], ["items", 24, 912]]);

        // An hour on at the same: what it was an hour ago is no longer looked back to
        time.now += SUPPLY.within;
        await supplies.heard(world.id, state(6, { gold: 9000, items: 900, heroes: 1 }));
        assert.deepEqual(supplies.jumps(), [], "only the one count within the hour");
        time.now += SUPPLY.every;
        await supplies.heard(world.id, state(7, { gold: 9100, items: 900, heroes: 1 }));
        assert.deepEqual(supplies.jumps(), []);
        assert.ok(supplies.counts.get(world.id).every((one) => time.now - one.at <= SUPPLY.kept));

        // A world gone: nothing kept of it
        supplies.forget(world.id);
        assert.deepEqual([supplies.latest(world.id), supplies.jumps()], [null, []]);
    });
});
