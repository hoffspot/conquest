// What a world's thread keeps of its heroes ahead of the world's own save, and how the two are
// made one again when the world's opened from a save (generated/multiplayer_scaling_plan.md 6D-3,
// 6D-4). Where the server's database is on (storage "both" or "sqlite": store.js), and nowhere
// else: a world on files alone keeps no ledger, and is as it's always been.
//
// A world is saved once a minute; a hero is kept the moment their player leaves, or trades. So a
// hero's record can be newer than the world's last save, and a world that stops dead and opens
// again from that save would have the hero ahead of it: with what they took from the ground
// before leaving, which the save still has lying there; or with their half of a trade whose other
// half the save puts back. Each of those is something made twice. So here:
//
//   - every hero kept ahead of a save is kept with a row of the world's ledger, in one
//     transaction, that also holds what the hero was before (a trade: both traders and what
//     changed hands; a player leaving: theirs);
//   - every save's taken with a mark in the ledger, by its text's own hash, at the moment the
//     world's state is read to be written;
//   - a world opened from a save finds that save's mark and undoes every row after it, newest
//     first: its heroes are as that save had them, to the row. Then those the save has in the
//     world are kept as it has them, as ever.
//
// What's lost by it is what a world that stops dead always lost: what happened since its last
// save, for everyone alike, those who'd left since among them. Nothing's made twice.
//
// It's a module of its own, apart from the thread (world-worker.js), so that the duplication
// suite (test/duplication.test.js) can stop it dead at each point (`fault`) and open it again.

import { randomUUID } from "node:crypto";
import { saveHash } from "./storage/files.js";

/**
 * How many saves' marks a world's ledger keeps (`marks`): more than it keeps saves of any kind
 * (its latest and its autosaves in files, storage/worlds.js AUTOSAVES; its saves in the database,
 * storage/sqlite.js SAVES_KEPT), so that whichever of them it's opened from is known. And the
 * points it can be stopped dead at by a test (`faults`: its `fault` is called with each as it's
 * come to; nothing's called for unless one's given).
 */
export const LEDGERING = Object.freeze({
    marks: 8,
    faults: Object.freeze(["trade:before", "trade:after", "leave:before", "leave:after", "save:before", "save:after", "open:before", "open:undone", "open:after"]),
});

/** What a world's thread keeps of its heroes and its saves in its ledger, and puts right as it opens. */
export class Ledgering {
    /**
     * @param {object} stored - The world (storage/worlds.js StoredWorld): its `store`, its journal.
     * @param {object} [options]
     * @param {function} [options.key] - A key for a row: a new one each time (a UUID's).
     * @param {function} [options.fault] - Called with each point come to (LEDGERING.faults): a test's, to stop it there.
     */
    constructor(stored, { key = randomUUID, fault = () => {} } = {}) {
        Object.assign(this, { stored, key, fault });
        /** Those who came in new and haven't been kept yet, as they came in (`player.slot` → character): what their first row's undone to. */
        this.fresh = new Map();
    }

    get store() {
        return this.stored.store;
    }

    /** Whether there's a ledger here at all (the server's database is on). */
    get kept() {
        return this.store.ledger.kept;
    }

    /** One who's come in new, never kept here: as they came in. Forgotten once they're kept. */
    cameIn(player, slot, character) {
        if (this.kept) {
            this.fresh.set(`${player}.${slot}`, character);
        }
    }

    #heroes(heroes) {
        return heroes.map(({ player, slot, character }) => ({ player, slot, character, fresh: this.fresh.get(`${player}.${slot}`) ?? null }));
    }

    #keptNow(heroes) {
        for (const { player, slot } of heroes) {
            this.fresh.delete(`${player}.${slot}`);
        }
    }

    /**
     * A trade kept whole, as it's made: a row of what changed hands and both traders' heroes as
     * they now are (`heroes`: [{ player, slot, character }]; none, in a world that keeps no
     * heroes), at once. Throws if it couldn't be kept (nothing was): the world stops there
     * (world-worker.js). Returns { seq, mirrored (their files written) }, or null with no ledger.
     */
    trade({ trade, from, to, given, worldTime, heroes = [] }) {
        if (!this.kept) {
            return null;
        }

        this.fault("trade:before");

        const done = this.store.ledger.commit({ key: this.key(), entry: { kind: "trade", trade, from, to, given, worldTime }, heroes: this.#heroes(heroes) });

        this.#keptNow(heroes);
        this.fault("trade:after");

        return done;
    }

    /**
     * A player gone from the world, their hero kept as they left: with a row of the ledger, at
     * once, where there's one (so it can be undone, were the world opened from a save made
     * before they left); as it always was where there isn't. Returns a promise of its being
     * kept, files and all.
     */
    left({ player, slot, character, worldTime = null }) {
        if (!this.kept) {
            return this.store.characters.keep(player, character, { slot });
        }

        this.fault("leave:before");

        const done = this.store.ledger.commit({ key: this.key(), entry: { kind: "leave", worldTime }, heroes: this.#heroes([{ player, slot, character }]) });

        this.#keptNow([{ player, slot }]);
        this.fault("leave:after");

        return done.mirrored;
    }

    /**
     * The world's state taken to be saved (`text`: the snapshot's, as it'll be written): marked
     * in the ledger by its hash, at once, so that every row before the mark is known to be in
     * that save and every row after it not. Called as the text's taken, before anything else
     * can happen in the world (keeper.js). Never throws: a save's still made without its mark,
     * and a world opened from one that has none undoes all it still can.
     */
    saving(text, worldTime = null) {
        if (!this.kept) {
            return null;
        }

        this.fault("save:before");

        let mark = null;

        try {
            mark = this.store.ledger.mark({ kind: "save", hash: saveHash(text), worldTime }, { keep: LEDGERING.marks });
        } catch (error) {
            this.stored.journal(`A save couldn't be marked in the ledger (${error.message}).`).catch(() => {});
        }

        this.fault("save:after");

        return mark;
    }

    /**
     * The heroes put back to how a save had them (`hash`: that save's text's, storage/files.js
     * saveHash): every row of the ledger after its mark undone. A save with no mark (`unmarked`:
     * "all", every row that still can be is undone, which is right for a world that stopped
     * dead before its first save's mark, or with none of its marked saves readable; "none",
     * nothing is, which is right for a backup put back from before any mark kept). Returns
     * { rows, heroes: [{ player, slot, gone }] } once their files are written too, or null with
     * nothing to undo.
     */
    async putBack(hash, { unmarked = "all", why = "reopened" } = {}) {
        if (!this.kept) {
            return null;
        }

        const mark = hash ? this.store.ledger.saved(hash) : null;

        if (mark === null && unmarked !== "all") {
            return null;
        }

        const undone = this.store.ledger.undo(mark ?? 0, { why });

        if (!undone) {
            return null;
        }

        await undone.mirrored;

        return { rows: undone.rows, heroes: undone.heroes };
    }

    /**
     * A world opened from a save (`hash`: its text's; null, never saved): its heroes put back to
     * how that save had them (putBack), the journal told; then those the save has in the world
     * (`inWorld`: [{ player, slot, character }], each as the world's just let them go) kept as it
     * has them. Returns { undone (putBack's), kept (how many of those in the world) }.
     */
    async reopened({ hash = null, inWorld = [] } = {}) {
        this.fault("open:before");

        const undone = await this.putBack(hash);

        if (undone) {
            const count = undone.heroes.length;

            await this.stored.journal(`Opened from a save made before ${undone.rows === 1 ? "the last thing its ledger kept" : `the last ${undone.rows} things its ledger kept`}: ${count === 1 ? "a hero was" : `${count} heroes were`} put back to how that save had ${count === 1 ? "them" : "each"}, so nothing's had twice.`).catch(() => {});
        }

        this.fault("open:undone");
        await Promise.all(inWorld.map(({ player, slot, character }) => this.store.characters.keep(player, character, { slot })));
        this.fault("open:after");

        return { undone, kept: inWorld.length };
    }
}
