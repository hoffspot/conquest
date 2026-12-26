// The duplication suite (generated/multiplayer_scaling_plan.md 6D-4): nothing's ever had twice,
// whatever a world's doing when it stops dead. What a world's thread keeps of its heroes ahead of
// its own save (server/ledgering.js, with the server's database on) is driven here by a small
// world of gold: players with purses, piles on the ground, coins minted (found) and sunk (spent).
// It's saved, stopped dead at every point there is, and opened again, and each time the gold
// there is must be what was minted less what was sunk:
//
//   - stopped before a trade's kept, after it, and after its step's words have left;
//   - the five ways a thing could be had twice, each as a test of its own;
//   - a thousand seeded runs of everything at random, stopped dead at random;
//   - and the same runs with the putting back left out, to show they'd catch it.
//
// The world here is a model, so that a thousand runs take seconds; the ledgering, the store, the
// database and the heroes' files are the server's own. The same through a running server, a real
// world and real players is in test/world-server.test.js (*a trade kept whole*).
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { createRandom } from "../client/js/core/random.js";
import { encode } from "../client/js/core/wire.js";
import { publicReason } from "../server/access/cap.js";
import { Ledgering, LEDGERING } from "../server/ledgering.js";
import { closeDatabases, sqliteAvailable } from "../server/storage/sqlite.js";
import { StoredWorld, WorldStore } from "../server/storage/worlds.js";

const made = [];
/** What a hero's made with: gold from nowhere, each one's own (never minted in the world). */
const START = 100;

after(async () => {
    closeDatabases();
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

async function folder() {
    const work = await mkdtemp(path.join(os.tmpdir(), "pellagos-duplication-"));

    made.push(work);

    return work;
}

/** A world stopped dead at a point (LEDGERING.faults), by a test. */
class Stopped extends Error {}

const playerOf = (n) => `PLAYER${String(n).padStart(4, "0")}`;
const characterOf = (name, gold) => ({ hero: { name, race: "human", weapon: "sword" }, talks: {}, explored: [], progress: { gold }, standing: {}, followers: [] });

/**
 * A world of gold, kept as the server keeps a world: its state a snapshot in the world's store
 * (the players in it and their purses, the piles on its ground, all that was ever minted and
 * sunk in it), its heroes kept by a Ledgering as their players leave and trade. `Putting`: the
 * ledgering it's kept by (the server's own, unless a test breaks one on purpose).
 */
class Rig {
    constructor(work, { storage = "both", Putting = Ledgering } = {}) {
        Object.assign(this, { work, storage, Putting });
        this.armed = null;
        this.stops = [];
        this.pending = [];
        this.opens = 0;
        this.worlds = new WorldStore(work, { storage: () => storage });
    }

    async make(name = "Goldwick") {
        const { id, folder: at, storage: how } = await this.worlds.create({ name, seed: 3, race: "human" });

        Object.assign(this, { id, at, how });
        await this.open();

        return this;
    }

    // Stopped dead at `point`, the next time it's come to
    arm(point) {
        this.armed = point;
    }

    /** The world opened, as the server opens one: its files settled, its save read, its heroes put right. */
    async open() {
        // (What was being written as it stopped is written: a stop between a row and its file is storage's own test)
        await Promise.allSettled(this.pending.splice(0));
        // (As its thread opens it, after the thread alone stopped; and, one time in four, as a
        // server that's started again opens it first: its files settled and copied in afresh)
        this.stored = this.opens++ % 4 === 3 ? await new WorldStore(this.work, { storage: () => this.storage }).open(this.id) : await StoredWorld.open(this.at, { storage: this.how });

        const loaded = await this.stored.store.world.load();

        this.state = loaded.snapshot?.model ?? { time: 0, minted: 0, sunk: 0, players: {}, ground: {}, next: 1 };
        this.ledgering = new this.Putting(this.stored, {
            fault: (point) => {
                if (this.armed === point) {
                    this.armed = null;
                    this.stops.push(point);

                    throw new Stopped(point);
                }
            },
        });

        // (What a row's kept, its heroes' files are written after, in turn (`mirrored`). A world
        // stopped dead after a row's kept writes nothing more; this one, stopped by a throw, would
        // go on writing behind the world opened after it, and now and then, on a busy machine, its
        // file landed last, over the one put back. So each is waited for before the next opening)
        const { store } = this.stored;
        const waited = (act) => (...given) => {
            const done = act(...given);

            if (done?.mirrored) {
                this.pending.push(done.mirrored);
            }

            return done;
        };

        Object.defineProperty(this.ledgering, "store", {
            value: Object.create(store, { ledger: { value: Object.create(store.ledger, { commit: { value: waited(store.ledger.commit) }, undo: { value: waited(store.ledger.undo) } }) } }),
        });

        // (Those the save has in it: out of it, and kept as it has them)
        const inWorld = Object.entries(this.state.players).map(([player, gold]) => ({ player, slot: 1, character: characterOf(player, gold) }));

        this.state.players = {};
        await this.ledgering.reopened({ hash: loaded.hash ?? null, inWorld });
    }

    /** Stopped dead: all it held in memory gone; opened again from what was kept (and again, if stopped as it opened). */
    async stop() {
        for (;;) {
            try {
                await this.open();

                return;
            } catch (error) {
                if (!(error instanceof Stopped)) {
                    throw error;
                }
            }
        }
    }

    /** One thing done in the world (`work`); stopped dead and opened again if it was stopped in it. Returns whether it was done. */
    async does(work) {
        try {
            await work();
            this.state.time += 50;

            return true;
        } catch (error) {
            if (!(error instanceof Stopped)) {
                throw error;
            }

            await this.stop();

            return false;
        }
    }

    get store() {
        return this.stored.store;
    }

    // (What's kept of a hero: the database's, where there's one; the world's own answer, on files alone)
    async kept(player) {
        if (!this.store.heroes) {
            return (await this.store.characters.slotsOf(player)).includes(1) ? (await this.store.characters.get(player, 1)).progress.gold : null;
        }

        return (await this.store.heroes.rows.read(player, 1).catch(() => null))?.character.progress.gold ?? null;
    }

    async filed(player) {
        return (await this.store.heroes.files.read(player, 1).catch(() => null))?.character.progress.gold ?? null;
    }

    // ---- What players do

    async join(player) {
        await Promise.allSettled(this.pending.splice(0));

        const had = await this.kept(player);

        if (had === null) {
            this.ledgering.cameIn(player, 1, characterOf(player, START));
        }

        this.state.players[player] = had ?? START;
    }

    leave(player) {
        const gold = this.state.players[player];

        delete this.state.players[player];
        this.pending.push(this.ledgering.left({ player, slot: 1, character: characterOf(player, gold), worldTime: this.state.time }));
    }

    // Gold found, lying on the ground: minted
    loot(gold) {
        this.state.minted += gold;
        this.state.ground[`ground-${this.state.next++}`] = gold;
    }

    pick(player, pile) {
        this.state.players[player] += this.state.ground[pile];
        delete this.state.ground[pile];
    }

    drop(player, gold) {
        this.state.players[player] -= gold;
        this.state.ground[`ground-${this.state.next++}`] = gold;
    }

    // Gold spent at a shop: sunk
    spend(player, gold) {
        this.state.players[player] -= gold;
        this.state.sunk += gold;
    }

    trade(from, to, gold) {
        this.state.players[from] -= gold;
        this.state.players[to] += gold;

        const done = this.ledgering.trade({ trade: `trade-${this.state.next++}`, from, to, given: { [from]: { gold, items: [] }, [to]: { gold: 0, items: [] } }, worldTime: this.state.time, heroes: [from, to].map((player) => ({ player, slot: 1, character: characterOf(player, this.state.players[player]) })) });

        this.pending.push(done.mirrored);
    }

    async save() {
        const snapshot = { version: 1, battle: { time: this.state.time }, model: structuredClone(this.state) };
        const text = encode(snapshot);

        this.ledgering.saving(text, this.state.time);
        await this.store.world.saveText(text, { worldTime: this.state.time, elapsed: 0, versions: { snapshot: 1, war: null } }, { why: "turn" });
    }

    // ---- What there is

    /** Every hero there is: in the world, or kept. */
    async heroes(players) {
        const all = {};

        for (const player of players) {
            const gold = this.state.players[player] ?? (await this.kept(player));

            if (gold !== null && gold !== undefined) {
                all[player] = gold;
            }
        }

        return all;
    }

    /** All the gold there is, and all there should be: what each hero was made with, and what was minted less what was sunk. */
    async supply(players) {
        await Promise.allSettled(this.pending.splice(0));

        const heroes = await this.heroes(players);
        const held = Object.values(heroes).reduce((sum, gold) => sum + gold, 0) + Object.values(this.state.ground).reduce((sum, gold) => sum + gold, 0);

        return { held, due: Object.keys(heroes).length * START + this.state.minted - this.state.sunk, heroes };
    }
}

const [ADA, BRYN, COLE] = [playerOf(1), playerOf(2), playerOf(3)];
const PLAYERS = [ADA, BRYN, COLE];

// Everything at random, `steps` things, stopped dead now and then: the gold there is against the
// gold there should be, after each. Returns the first step they differed at ({ step, did, held,
// due }), or null if they never did; and how often it was stopped, and where.
async function run(rig, seed, { steps = 32, players = 5 } = {}) {
    const random = createRandom(seed);
    const all = Array.from({ length: players }, (_, k) => playerOf(k + 1));
    const here = () => Object.keys(rig.state.players);
    const one = () => random.pick(here());

    for (let step = 0; step < steps; step++) {
        // (About one thing in six is done with a stop waiting at a point picked at random)
        if (random.chance(0.16)) {
            rig.arm(random.pick(LEDGERING.faults));
        }

        const roll = random.next();
        const away = all.filter((player) => !(player in rig.state.players));
        const piles = Object.keys(rig.state.ground);
        let did;

        if (roll < 0.14 && away.length) {
            const player = random.pick(away);

            did = `join ${player}`;
            await rig.does(() => rig.join(player));
        } else if (roll < 0.26 && here().length) {
            const player = one();

            did = `leave ${player}`;
            await rig.does(() => rig.leave(player));
        } else if (roll < 0.38) {
            did = "loot";
            await rig.does(() => rig.loot(random.int(1, 30)));
        } else if (roll < 0.52 && here().length && piles.length) {
            const [player, pile] = [one(), random.pick(piles)];

            did = `pick ${player} ${pile}`;
            await rig.does(() => rig.pick(player, pile));
        } else if (roll < 0.6 && here().length) {
            const player = one();
            const gold = random.int(0, rig.state.players[player]);

            did = `drop ${player} ${gold}`;
            await rig.does(() => rig.drop(player, gold));
        } else if (roll < 0.68 && here().length) {
            const player = one();
            const gold = random.int(0, rig.state.players[player]);

            did = `spend ${player} ${gold}`;
            await rig.does(() => rig.spend(player, gold));
        } else if (roll < 0.84 && here().length >= 2) {
            const from = one();
            const to = random.pick(here().filter((player) => player !== from));
            const gold = random.int(0, rig.state.players[from]);

            did = `trade ${from} ${to} ${gold}`;
            await rig.does(() => rig.trade(from, to, gold));
        } else if (roll < 0.94) {
            did = "save";
            await rig.does(() => rig.save());
        } else {
            // (Stopped dead with nothing waiting: as it stands, after whatever's just been told)
            did = "stop";
            await rig.stop();
        }

        const { held, due } = await rig.supply(all);

        if (held !== due) {
            return { step, did, held, due };
        }
    }

    return null;
}

describe("nothing's had twice: a world stopped dead at each point of a trade (the plan's 6D-4)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    // Ada and Bryn in the world, saved with both in it; then Ada gives Bryn 40
    const trading = async (storage) => {
        const rig = await new Rig(await folder(), { storage }).make();

        await rig.join(ADA);
        await rig.join(BRYN);
        await rig.save();

        return rig;
    };

    for (const storage of ["both", "sqlite"]) {
        it(`before it's kept: neither half, anywhere (${storage})`, async () => {
            const rig = await trading(storage);

            rig.arm("trade:before");
            assert.equal(await rig.does(() => rig.trade(ADA, BRYN, 40)), false);
            assert.deepEqual(rig.stops, ["trade:before"]);
            assert.deepEqual([await rig.kept(ADA), await rig.kept(BRYN), await rig.filed(ADA), await rig.filed(BRYN)], [100, 100, 100, 100]);
            assert.deepEqual((await rig.store.ledger.since(0)).filter(({ entry }) => entry.kind === "trade"), []);
        });

        it(`after it's kept, before a word of it's left: both halves were kept at once, and both go back with the world, whose save has neither (${storage})`, async () => {
            const rig = await trading(storage);

            rig.arm("trade:after");
            assert.equal(await rig.does(() => rig.trade(ADA, BRYN, 40)), false);

            const rows = await rig.store.ledger.since(0);

            assert.deepEqual(rows.map(({ entry }) => entry.kind), ["save", "trade", "undone"]);
            assert.deepEqual(rows[2].entry.heroes, [{ player: ADA, slot: 1 }, { player: BRYN, slot: 1 }]);
            assert.deepEqual([await rig.kept(ADA), await rig.kept(BRYN), await rig.filed(ADA), await rig.filed(BRYN)], [100, 100, 100, 100]);
            assert.deepEqual(await rig.supply(PLAYERS), { held: 200, due: 200, heroes: { [ADA]: 100, [BRYN]: 100 } });
        });

        it(`after its step's words have left: the same, till the world's next saved; then it stands (${storage})`, async () => {
            const rig = await trading(storage);

            await rig.does(() => rig.trade(ADA, BRYN, 40));
            assert.deepEqual([await rig.kept(ADA), await rig.kept(BRYN)], [60, 140], "kept as it was made, both still in the world");
            await rig.stop();
            assert.deepEqual([await rig.kept(ADA), await rig.kept(BRYN)], [100, 100]);

            // (Made again, and the world saved after it: stopped dead then, it's in the save)
            await rig.join(ADA);
            await rig.join(BRYN);
            await rig.does(() => rig.trade(ADA, BRYN, 40));
            await rig.save();
            await rig.stop();
            assert.deepEqual([await rig.kept(ADA), await rig.kept(BRYN), await rig.filed(ADA), await rig.filed(BRYN)], [60, 140, 60, 140]);
            // (And stopped as it's opened, at each point of that: opened again, the same)
            for (const point of ["open:before", "open:undone", "open:after"]) {
                rig.arm(point);
                await rig.stop();
                assert.deepEqual([await rig.kept(ADA), await rig.kept(BRYN), rig.stops.at(-1)], [60, 140, point]);
            }
        });
    }
});

describe("nothing's had twice: the five ways a thing could be (the plan's 6D-4, Stage 6's *What exists today*)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    it("1. a world that stops dead inside the minute after one trader's left", async () => {
        const rig = await new Rig(await folder()).make();

        // (Bryn's in the save; Ada comes after it, is given 70 by Bryn, and leaves with it)
        await rig.join(BRYN);
        await rig.save();
        await rig.join(ADA);
        await rig.does(() => rig.trade(BRYN, ADA, 70));
        await rig.does(() => rig.leave(ADA));
        assert.deepEqual([await rig.kept(ADA), await rig.kept(BRYN)], [170, 30]);
        await rig.stop();
        // (The save has Bryn with his 70: Ada's as she came, not with them too)
        assert.deepEqual(await rig.supply(PLAYERS), { held: 200, due: 200, heroes: { [ADA]: 100, [BRYN]: 100 } });
        assert.deepEqual([await rig.filed(ADA), await rig.filed(BRYN)], [100, 100]);
    });

    it("2. an older save of the world put back under today's heroes", async () => {
        const rig = await new Rig(await folder()).make();

        await rig.join(ADA);
        await rig.join(BRYN);
        await rig.save();

        const older = (await rig.store.world.load()).hash;

        await rig.does(() => rig.trade(ADA, BRYN, 40));
        await rig.does(() => rig.leave(BRYN));
        await rig.save();
        await rig.does(() => rig.leave(ADA));
        await rig.save();
        assert.deepEqual([await rig.kept(ADA), await rig.kept(BRYN)], [60, 140]);

        // (Put back as the management page does: server/manage.js `restore`, whose own test is
        // *puts a world back to an older save* in test/world-server.test.js. The heroes go with it)
        const back = await rig.ledgering.putBack(older, { unmarked: "none", why: "restored" });

        assert.deepEqual([back.rows, back.heroes.length], [3, 2]);
        assert.deepEqual([await rig.kept(ADA), await rig.kept(BRYN), await rig.filed(ADA), await rig.filed(BRYN)], [100, 100, 100, 100]);
        // (A save its ledger has no mark of, an older server's or one long gone: nothing's undone by it)
        assert.equal(await rig.ledgering.putBack("0".repeat(40), { unmarked: "none" }), null);
    });

    it("3. what lay on the ground, picked up by one who then leaves", async () => {
        const rig = await new Rig(await folder()).make();

        await rig.join(ADA);
        await rig.loot(25);
        await rig.save();
        await rig.does(() => rig.pick(ADA, "ground-1"));
        await rig.does(() => rig.leave(ADA));
        assert.equal(await rig.kept(ADA), 125);
        await rig.stop();
        // (The save has it on the ground still, and Ada in the world without it: so has she)
        assert.deepEqual([rig.state.ground, await rig.kept(ADA)], [{ "ground-1": 25 }, 100]);
        assert.deepEqual(await rig.supply(PLAYERS), { held: 125, due: 125, heroes: { [ADA]: 100 } });

        // And what one dropped for another, who leaves with it: the first has it back with the world
        await rig.join(ADA);
        await rig.join(BRYN);
        await rig.save();
        await rig.does(() => rig.drop(ADA, 60));
        await rig.does(() => rig.pick(BRYN, "ground-2"));
        await rig.does(() => rig.leave(BRYN));
        assert.equal(await rig.kept(BRYN), 160);
        await rig.stop();
        assert.deepEqual(await rig.supply(PLAYERS), { held: 225, due: 225, heroes: { [ADA]: 100, [BRYN]: 100 } });
    });

    it("4. a character held on a player's device, brought in again: never where strangers meet", () => {
        // (A world whose characters visit keeps nothing of what they carry: their device has it,
        // and an older copy of it can be brought in again. That's what such a world is, among
        // friends. A world for strangers can't be one, nor one that takes copies: it keeps its
        // players' own heroes, made in it. A copy's taken once into a world that takes them,
        // whoever brings it: *copies a character into a world that takes copies once* in
        // test/world-server.test.js)
        const ready = { ready: true, missing: [] };
        const asked = { public: true, preset: "shared" };

        assert.equal(publicReason(asked, ready, { publicWorlds: true, rule: "own" }), null);

        for (const rule of ["visiting", "copies"]) {
            assert.match(publicReason(asked, ready, { publicWorlds: true, rule }), /keeps its players' own heroes/);
        }
    });

    it("5. one who leaves and comes straight back, and one who leaves after a save's begun", async () => {
        const rig = await new Rig(await folder()).make();

        await rig.join(ADA);
        await rig.join(BRYN);
        await rig.does(() => rig.trade(ADA, BRYN, 40));
        // (Gone and back at once: it's the hero just kept she comes back as, not an older one)
        await rig.does(() => rig.leave(BRYN));
        await rig.join(BRYN);
        assert.equal(rig.state.players[BRYN], 140);

        // (A save's text taken, and marked; then she leaves, before it's on the disk; and the
        // world stops: the save has her in it, and she's as it has her)
        rig.arm("save:after");
        await rig.does(() => rig.save());
        assert.deepEqual(rig.stops, ["save:after"]);
        assert.deepEqual(await rig.supply(PLAYERS), { held: 200, due: 200, heroes: { [ADA]: 100, [BRYN]: 100 } }, "no save was written: as they came");
    });

    it("keeps a world that keeps no ledger exactly as it was: nothing's marked, and a hero kept as they leave stands", async () => {
        const rig = await new Rig(await folder(), { storage: "files" }).make();

        await rig.loot(25);
        await rig.save();
        await rig.join(ADA);
        await rig.does(() => rig.pick(ADA, "ground-1"));
        await rig.does(() => rig.leave(ADA));
        await rig.stop();
        assert.equal(rig.ledgering.kept, false);
        assert.deepEqual(rig.state.ground, { "ground-1": 25 });
        assert.equal(await rig.kept(ADA), 125, "as a world on files always has: this is the window the ledger closes, where it's on");
        assert.deepEqual(await rig.store.ledger.since(0), []);
    });
});

describe("nothing's had twice: a thousand runs of everything at random, stopped dead at random (the plan's 6D-4)", { skip: !sqliteAvailable() && "this Node has no node:sqlite" }, () => {
    it("has, after every step of every run, exactly the gold that was minted less what was sunk", async () => {
        const work = await folder();
        const stops = new Map();
        let stopped = 0;
        let next = 1;

        // (Eight at a time, each a world of its own in the one server's folder and database)
        await Promise.all(
            Array.from({ length: 8 }, async () => {
                while (next <= 1000) {
                    const seed = next++;
                    const rig = await new Rig(work).make(`Run ${seed}`);
                    const wrong = await run(rig, seed);

                    assert.equal(wrong, null, `run ${seed}: ${JSON.stringify(wrong)}`);
                    stopped += rig.stops.length;

                    for (const point of rig.stops) {
                        stops.set(point, (stops.get(point) ?? 0) + 1);
                    }
                }
            }),
        );

        // (And it was stopped at every point there is, often)
        assert.deepEqual([...stops.keys()].sort(), [...LEDGERING.faults].sort());
        assert.ok(stopped > 1000, `stopped dead ${stopped} times`);
    });

    it("would catch it: the same runs with the heroes left as kept, not put back, soon have gold twice", async () => {
        // (As it was before the plan's 6D-4: a world opened from a save, its heroes left as they
        // were last kept)
        class Standing extends Ledgering {
            async putBack() {
                return null;
            }
        }

        const work = await folder();
        const caught = [];

        for (let seed = 1; seed <= 60; seed++) {
            const wrong = await run(await new Rig(work, { Putting: Standing }).make(`Run ${seed}`), seed);

            if (wrong) {
                caught.push(wrong.held - wrong.due);
            }
        }

        assert.ok(caught.length >= 10, `${caught.length} of 60 runs caught it`);
        assert.ok(caught.some((over) => over > 0), "gold had twice");
    });
});
