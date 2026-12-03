// The heroes a world keeps for its players (generated/world_server_plan.md §6), in a world kept
// by the server whose heroes stay in it: up to MOST_HEROES for each player, as the game keeps on a
// device (app/save.js MOST_CHARACTERS). Each is a character as the world hands it back when its
// player leaves (core/host.js leave: { hero, talks, explored, progress, standing, followers }, and
// where and how they were), kept in a file of its own:
//
//   heroes/<player-id>/<slot>.json    { saveVersion, writtenBy, savedAt, character }
//
// Kept at the browser's save version (app/save.js SAVE_VERSION), and read through the same code
// the browser reads its own with when it's brought into the world (core/host.js join). One kept by
// a newer server is refused, as everything is (versions.js).

import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { SAVE_VERSION } from "../../client/js/app/save.js";
import { isGuid, withGuid } from "../../client/js/core/guid.js";
import { exists, readJSON, writeJSON } from "./files.js";
import { forward, SERVER_VERSION } from "./versions.js";
import { heldBy } from "../supply.js";

/** The most heroes a player has in a world (as on a device). */
export const MOST_HEROES = 6;

/** The steps that bring an older server's kept hero forward: [n] takes it from save version n to n + 1. */
export const HERO_STEPS = Object.freeze({});

// A player's id, as a folder can be named by it (the server's tickets give them)
const PLAYER = /^[A-Za-z0-9_-]{1,64}$/;

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * Where a world's kept heroes are, as files: a folder a player, a file a slot. What KeptHeroes
 * asks of whatever keeps them (store.js sets another beside this one, in the server's database):
 *
 *   players()                 the names there are (a player's id each, if it's one)
 *   slots(player)             the slots that player's heroes are in
 *   has(player, slot)         whether there's one there
 *   read(player, slot)        its record, as it was written: { saveVersion, writtenBy, savedAt, character }
 *   write(player, slot, record)
 *   remove(player, slot)      whether there was one
 *   writtenAt(player, slot)   when it was written (ms), or null
 *   where(player, slot)       how it's named when one can't be read
 */
export class HeroFiles {
    /** @param {string} folder - A world's heroes/. */
    constructor(folder) {
        this.folder = folder;
    }

    #fileOf(player, slot) {
        return path.join(this.folder, player, `${slot}.json`);
    }

    async players() {
        return (await exists(this.folder)) ? readdir(this.folder) : [];
    }

    async slots(player) {
        const folder = path.join(this.folder, player);

        if (!(await exists(folder))) {
            return [];
        }

        return (await readdir(folder))
            .map((name) => /^([1-9]\d*)\.json$/.exec(name)?.[1])
            .filter(Boolean)
            .map(Number);
    }

    has(player, slot) {
        return exists(this.#fileOf(player, slot));
    }

    read(player, slot) {
        return readJSON(this.#fileOf(player, slot));
    }

    write(player, slot, record) {
        return writeJSON(this.#fileOf(player, slot), record);
    }

    async remove(player, slot) {
        const file = this.#fileOf(player, slot);

        if (!(await exists(file))) {
            return false;
        }

        await rm(file);

        return true;
    }

    writtenAt(player, slot) {
        return stat(this.#fileOf(player, slot)).then(({ mtimeMs }) => mtimeMs, () => null);
    }

    where(player, slot) {
        return this.#fileOf(player, slot);
    }
}

export class KeptHeroes {
    /** @param {string | object} kept - Where they're kept: a world's heroes/ folder, or whatever keeps them as HeroFiles does. */
    constructor(kept) {
        this.kept = typeof kept === "string" ? new HeroFiles(kept) : kept;

        /** The folder, where they're kept in files (null where they aren't). */
        this.folder = this.kept.folder ?? null;
    }

    // A player's id and a slot, each refused if it couldn't be one
    #player(player) {
        if (typeof player !== "string" || !PLAYER.test(player)) {
            throw new Error(`Not a player's id: ${JSON.stringify(player)}`);
        }

        return player;
    }

    #slot(player, slot) {
        this.#player(player);

        if (!Number.isInteger(slot) || slot < 1 || slot > MOST_HEROES) {
            throw new Error(`Not a hero's slot: ${JSON.stringify(slot)} (1 to ${MOST_HEROES})`);
        }

        return slot;
    }

    /** The slots a player's heroes are in (1 to MOST_HEROES), in order. */
    async slotsOf(player) {
        return (await this.kept.slots(this.#player(player))).filter((slot) => slot <= MOST_HEROES).sort((a, b) => a - b);
    }

    /**
     * A player's heroes, as they're listed for them to choose from: [{ slot, name, race, savedAt,
     * origin (the id of the character it's a copy of: client/js/core/guid.js; or null, one made
     * here) }].
     */
    async list(player) {
        const heroes = [];

        for (const slot of await this.slotsOf(player)) {
            const { character, savedAt } = await this.#read(player, slot);

            heroes.push({ slot, name: character.hero?.name ?? "", race: character.hero?.race ?? "human", savedAt, origin: isGuid(character.hero?.origin) ? character.hero.origin : null });
        }

        return heroes;
    }

    /**
     * The characters copied into the world (a world that takes copies: server/storage/worlds.js
     * CHARACTER_RULES), by whoever: the ids of those its kept heroes are copies of.
     */
    async origins() {
        const found = new Set();

        for (const player of await this.kept.players()) {
            if (!PLAYER.test(player)) {
                continue;
            }

            for (const slot of await this.slotsOf(player)) {
                const origin = (await this.#read(player, slot)).character.hero?.origin;

                if (isGuid(origin)) {
                    found.add(origin);
                }
            }
        }

        return found;
    }

    /**
     * What every hero kept here has between them (server/supply.js heldBy: gold, and things by
     * their count), but for those in `except` (a Set of "player.slot": those in the world now,
     * whose kept record is an older copy of them): { gold, items, heroes }. One that can't be
     * read counts for nothing. For the world's supply (the scaling plan's 6D-4).
     */
    async holdings({ except = new Set() } = {}) {
        const total = { gold: 0, items: 0, heroes: 0 };

        for (const player of await this.kept.players()) {
            if (!PLAYER.test(player)) {
                continue;
            }

            for (const slot of await this.slotsOf(player).catch(() => [])) {
                if (except.has(`${player}.${slot}`)) {
                    continue;
                }

                const held = await this.#read(player, slot).then(({ character }) => heldBy(character), () => null);

                if (held) {
                    total.gold += held.gold;
                    total.items += held.items;
                    total.heroes++;
                }
            }
        }

        return total;
    }

    /**
     * Where the heroes last in the world were ([[x, y]...], metres: each one's `place`, as
     * core/host.js placeOf said it when they left): those kept within `within` ms of the one
     * kept latest of all, as a world set aside keeps everyone in it together, and a world its
     * last player left keeps that one; `most` at most, the latest first. By when each was
     * written, so only those few are read; one that can't be read, or has no place, is left out.
     * For whoever makes the world ahead of need as it's opened (server/world-worker.js;
     * generated/multiplayer_scaling_plan.md 1-26).
     */
    async lastPlaces({ within = 10000, most = 100 } = {}) {
        const kept = [];

        for (const player of await this.kept.players()) {
            if (!PLAYER.test(player)) {
                continue;
            }

            for (const slot of await this.slotsOf(player).catch(() => [])) {
                const at = await this.kept.writtenAt(player, slot);

                if (at !== null) {
                    kept.push({ player, slot, at });
                }
            }
        }

        kept.sort((a, b) => b.at - a.at);

        const places = [];

        for (const { player, slot, at } of kept) {
            if (places.length >= most || kept[0].at - at > within) {
                break;
            }

            const place = await this.#read(player, slot).then(({ character }) => character.place, () => null);

            if (place && [place.x, place.y].every(Number.isFinite)) {
                places.push([place.x, place.y]);
            }
        }

        return places;
    }

    /**
     * A player's hero in `slot` (the character, as kept), or null if there's none. One kept before
     * characters had ids of their own (client/js/core/guid.js) is given one, and kept with it.
     */
    async get(player, slot) {
        if (!(await this.kept.has(player, this.#slot(player, slot)))) {
            return null;
        }

        const { character, savedAt } = await this.#read(player, slot);

        if (!isGuid(character.hero?.guid)) {
            await this.keep(player, character, { slot, when: savedAt ? new Date(savedAt) : new Date() });

            return (await this.#read(player, slot)).character;
        }

        return character;
    }

    /**
     * A player's hero kept: in `slot` (replacing whoever was there), or the first free one; with its
     * own id (client/js/core/guid.js), given one if it hasn't. Returns { ok: true, slot }, or {
     * ok: false, reason: "full" } if they have MOST_HEROES already.
     */
    async keep(player, given, { slot = null, when = new Date() } = {}) {
        if (!isObject(given) || !isObject(given.hero)) {
            throw new Error("Not a character: it has no hero.");
        }

        const character = { ...given, hero: withGuid(given.hero) };

        const taken = await this.slotsOf(player);
        const into = slot ?? Array.from({ length: MOST_HEROES }, (_, k) => k + 1).find((each) => !taken.includes(each)) ?? null;

        if (into === null) {
            return { ok: false, reason: "full" };
        }

        await this.kept.write(player, this.#slot(player, into), KeptHeroes.recordOf(character, when));

        return { ok: true, slot: into };
    }

    /**
     * A hero's record as it's kept (what `keep` writes): the character, its hero with its own id
     * (given one if it hasn't), the version it's kept in and when. For whoever must write one
     * with something else, all at once (store.js: a trade's two heroes and its ledger row).
     */
    static recordOf(given, when = new Date()) {
        if (!isObject(given) || !isObject(given.hero)) {
            throw new Error("Not a character: it has no hero.");
        }

        return { saveVersion: SAVE_VERSION, writtenBy: SERVER_VERSION, savedAt: when.toISOString(), character: { ...given, hero: withGuid(given.hero) } };
    }

    /** A player's hero in `slot` forgotten. Returns whether there was one. */
    async forget(player, slot) {
        return this.kept.remove(player, this.#slot(player, slot));
    }

    // A kept hero as it's stored: brought forward if an older server kept it, refused if a newer one did
    async #read(player, slot) {
        const { saveVersion, writtenBy = null, savedAt = null, character } = await this.kept.read(player, this.#slot(player, slot));

        return { savedAt, character: forward(`The hero kept in ${this.kept.where(player, slot)}`, character, { found: saveVersion, current: SAVE_VERSION, steps: HERO_STEPS, writtenBy }) };
    }
}
