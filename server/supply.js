// How much gold and how many goods a world has in all (generated/multiplayer_scaling_plan.md
// 6D-4): what its players carry, wear and keep in their stashes, what their hired adventurers are
// owed and wear, what lies on its ground, and the same of every hero it keeps for a player who's
// out of it. Counted as each save of the world is taken, for two gauges (server-metrics.js
// `pellagos_world_gold`, `pellagos_world_items`) and one alert (alerts.js `supply-jump`): a
// world's supply that leaps in an hour is how a thing had twice, over and over, would show.
//
// It's a count, not a proof: gold is found and spent all the time, and the suite that proves
// nothing's had twice is test/duplication.test.js. What the count's for is a human looking.

/**
 * How often a world's supply is counted at most (`every`, ms: its heroes are all read for it);
 * how long each count's kept for the alert's look back (`kept`, ms); and what a jump is: the
 * supply now at least `times` what it was at its lowest in the last `within` ms, and more than it
 * by at least `least` (of gold, of goods: a small world doubling from little isn't one).
 */
export const SUPPLY = Object.freeze({ every: 60000, kept: 2 * 3600000, within: 3600000, times: 2, least: Object.freeze({ gold: 5000, items: 500 }) });

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const whole = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
// How many things a pack's places, or a stash's tab's, hold: each stack's count (a thing with none said is one)
const stacked = (places) => (Array.isArray(places) ? places.reduce((sum, stack) => sum + (isObject(stack) ? Math.max(1, whole(stack.count)) : 0), 0) : 0);
// How many pieces are worn: one for each place that has one
const worn = (gear) => (isObject(gear) ? Object.values(gear).filter(isObject).length : 0);

/**
 * What a character has, as it's kept or as the world has them (core/host.js characterOf):
 * { gold (their purse, and what their hired adventurers are owed), items (every thing in their
 * pack and their stash, by its count; every piece they wear, and their adventurers wear) }.
 * Whatever isn't there, or isn't what it should be, counts for nothing: never throws.
 */
export function heldBy(character) {
    const progress = isObject(character?.progress) ? character.progress : {};
    const followers = Array.isArray(character?.followers) ? character.followers.filter(isObject) : [];
    const stash = Array.isArray(progress.strongroom?.tabs) ? progress.strongroom.tabs : [];

    return {
        gold: whole(progress.gold) + followers.reduce((sum, one) => sum + whole(one.owed), 0),
        items: stacked(progress.pack) + worn(progress.gear) + stash.reduce((sum, tab) => sum + stacked(tab), 0) + followers.reduce((sum, one) => sum + worn(one.gear), 0),
    };
}

/** What lies on a world's ground (core/host.js `ground`: a thing dropped, or a bundle of gold and things): { gold, items }. */
export function lyingOn(ground) {
    let gold = 0;
    let items = 0;

    for (const pile of ground?.values?.() ?? []) {
        gold += whole(pile?.bundle?.gold);
        items += stacked(pile?.bundle?.items) + (isObject(pile?.item) ? Math.max(1, whole(pile.item.count)) : 0);
    }

    return { gold, items };
}

/**
 * What a running world has in it, by its host (core/host.js): its players (what each has, read
 * where it is: nothing's copied for it), their hired adventurers, with them or mending, and its
 * ground. { gold, items, heroes (how many players) }. The same as each would count for once
 * kept (heldBy). For the world's own thread, as it takes a save (world-worker.js).
 */
export function supplyIn(host) {
    const total = lyingOn(host.ground);
    let heroes = 0;

    for (const player of host.players.values()) {
        const held = heldBy({ progress: player.progress });

        total.gold += held.gold;
        total.items += held.items;
        heroes++;
    }

    for (const hired of [host.followers, host.mending]) {
        for (const one of hired?.values?.() ?? []) {
            total.gold += whole(one?.owed);
            total.items += worn(one?.gear);
        }
    }

    return { ...total, heroes };
}

/**
 * Each world's supply, counted as its saves are taken, and what's leapt (the server's own; the
 * world's thread tells what's in the world, world-worker.js `supply`, and the heroes it keeps
 * for those out of it are read here, off its thread).
 */
export class Supplies {
    /**
     * @param {object} options
     * @param {function} options.world - A world by its id (storage/worlds.js StoredWorld), or nothing.
     * @param {function} [options.now] - The time (ms).
     * @param {function} [options.onCount] - Told of each count: (id, { gold, items, heroes, at }).
     */
    constructor({ world, now = Date.now, onCount = () => {} }) {
        Object.assign(this, { world, now, onCount });
        /** Each world's counts, oldest first: id → [{ at, gold, items, heroes }] (SUPPLY.kept of them). */
        this.counts = new Map();
        // (The worlds being counted now, and what each was last told its thread had saved)
        this.counting = new Map();
        this.saved = new Map();
    }

    /** A world's latest count, or null. */
    latest(id) {
        return this.counts.get(id)?.at(-1) ?? null;
    }

    /**
     * What a world's thread says of itself (its `state`: world-worker.js report): counted again
     * if it's saved since the last count, and no sooner than SUPPLY.every after it. Returns the
     * count's promise (null: not counted this time).
     */
    heard(id, state) {
        if (!isObject(state?.supply) || this.counting.has(id)) {
            return null;
        }

        const last = this.latest(id);

        if (state.saved === this.saved.get(id) || (last && this.now() - last.at < SUPPLY.every)) {
            return null;
        }

        this.saved.set(id, state.saved);

        const counting = this.count(id, state).finally(() => this.counting.delete(id));

        this.counting.set(id, counting);

        return counting;
    }

    /** A world counted now: what its thread says is in it, and every hero it keeps for one who's out of it. */
    async count(id, state) {
        const stored = this.world(id);

        if (!stored) {
            return null;
        }

        // (Those in the world are in its thread's count: what's kept of them is an older copy)
        const here = new Set((state.players ?? []).filter((one) => one.player && one.slot).map((one) => `${one.player}.${one.slot}`));
        const kept = await stored.store.characters.holdings({ except: here }).catch(() => null);

        if (!kept) {
            return null;
        }

        const count = { at: this.now(), gold: whole(state.supply.gold) + kept.gold, items: whole(state.supply.items) + kept.items, heroes: whole(state.supply.heroes) + kept.heroes };
        const counts = [...(this.counts.get(id) ?? []), count].filter((one) => count.at - one.at <= SUPPLY.kept);

        this.counts.set(id, counts);
        this.onCount(id, count);

        return count;
    }

    /** A world gone (deleted): nothing kept of it. */
    forget(id) {
        this.counts.delete(id);
        this.saved.delete(id);
    }

    /**
     * What's leapt (SUPPLY): [{ id, what ("gold" or "items"), from (its lowest in the last
     * SUPPLY.within), to (now) }], for the alert. A world not counted in that long isn't looked at.
     */
    jumps(now = this.now()) {
        const leapt = [];

        for (const [id, counts] of this.counts) {
            const lately = counts.filter((one) => now - one.at <= SUPPLY.within);
            const latest = lately.at(-1);

            if (lately.length < 2) {
                continue;
            }

            for (const what of ["gold", "items"]) {
                const from = Math.min(...lately.map((one) => one[what]));

                if (latest[what] >= from * SUPPLY.times && latest[what] - from >= SUPPLY.least[what]) {
                    leapt.push({ id, what, from, to: latest[what] });
                }
            }
        }

        return leapt;
    }
}
