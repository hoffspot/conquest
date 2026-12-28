// What a world's step costs, pass by pass (generated/multiplayer_scaling_plan.md 0-1): named
// timers for each part of the host's step (core/host.js advance) and of what's sent after it
// (core/netplay.js Hosting flush), and counters of the work each does (how many of the world's
// things a pass measured against how many players), for whoever measures a world (scripts/
// load.js) or holds it to a budget (test/budget.test.js).
//
// Nothing's measured unless a Probes is installed: `lap` and `count` are then one comparison
// each, in a game as in a test. Nothing here is read by the rules, so a world steps the same with
// probes installed as without (test/probe.test.js plays one both ways and compares its sums);
// and it reads no clock of its own: whoever installs it gives it one, as core/runner.js is given
// its.
//
// The timers are laps, not pairs: `lap(name)` ends whatever pass was being timed and begins
// `name`'s, and `lap(null)` ends it with none begun, so all of a step's time falls to one name or
// another, and a pass that's left early (a return in its middle) is still ended by the next.
// Passes don't nest: a part of the step called from within another is counted to the one it was
// called from. Unless it's timed apart: `inner(name)` begins `name`'s within the pass being timed
// and hands back whose that was, and `outer` of that goes on with it (not begun again: its `calls`
// are as they were), so a search or a way found in the middle of a character's turn has its own
// name, and the turn's is what's left (the battle's step: BATTLE_PASSES). Only within a pass:
// with none being timed, between steps, nothing's begun. A Probes made with `inner` false times
// none apart, so each pass has all that was done within it.

/**
 * The passes of the host's step, in the order they're played (core/host.js advance): the light to
 * see by; the rare encounters' time; the battle's own step; what the players did learnt from; the
 * followers kept up and whoever's idle marked away; what's lapsed (invitations, things on the
 * ground, trades); the townsfolk's scrutiny; the players' boons, charms and scrolls; the fallen
 * (what each of the battle's events means to the world); the invasions; who's sheltering; the
 * war; the players' crossings; what they've explored; then, twice a second (RELEVANCE.every), the
 * passes that measure the world against the players, each by its own name; and `end`, what's
 * left of the step.
 */
export const HOST_PASSES = Object.freeze([
    "light",
    "legends",
    "battle",
    "learn",
    "keepUp",
    "idle",
    "lapsed",
    "scrutiny",
    "boons",
    "fallen",
    "invasions",
    "sheltering",
    "war",
    "crossings",
    "explore",
    "lookAround",
    "spotting",
    "muster",
    "townsfolk",
    "wilds",
    "sighting",
    "requests",
    "missions",
    "messengers",
    "end",
]);

/**
 * The battle's step by its parts (core/battle.js #step), which is all but a little of the host's
 * `battle` pass (what's left under that name: handing the step's events over). In the order
 * they're played: `battle.muster`, the formations marched and who's after whom noted; each
 * character's turn to decide what to do, by what it is (BATTLE_KINDS: `battle.think.routine` the
 * folk, `.patrol` soldiers and all who stand guard or walk a round, `.wild` the wild's creatures,
 * `.follow` followers, `.other` the players and whatever only stands); each one's walking, by
 * kind the same (`battle.move.routine` ...); `battle.fight`, the blows; and `battle.effects`,
 * what's in the air, on the ground and ailing them. And, timed apart within those (inner): the
 * index of where everyone stands made or brought up to date (`battle.index`); the nearest enemy
 * looked for, and whether one's in a fight at all (`battle.search`); a way found over the
 * navigation mesh (`battle.paths`); and the mesh asked whether a step aside is on it
 * (`battle.mesh`).
 */
export const BATTLE_KINDS = Object.freeze(["routine", "patrol", "wild", "follow", "other"]);

export const BATTLE_PASSES = Object.freeze([
    "battle.muster",
    ...BATTLE_KINDS.map((kind) => `battle.think.${kind}`),
    ...BATTLE_KINDS.map((kind) => `battle.move.${kind}`),
    "battle.fight",
    "battle.effects",
    "battle.index",
    "battle.search",
    "battle.paths",
    "battle.mesh",
]);

/**
 * The passes of what's sent after a step (core/netplay.js Hosting flush): the quiet stopped; the
 * world's sum taken; what's been done written out and sent; where those near the players stand
 * packed and sent, where that's sent; each player's own hero told them; and the world again for
 * whoever's asked.
 */
export const FLUSH_PASSES = Object.freeze(["flush.quiet", "flush.checksum", "flush.ops", "flush.motion", "flush.selves", "flush.views", "flush.worlds"]);

/**
 * The work counted, by name: `steps` played; the battle's index of where everyone stands made
 * afresh (`battle.indexed`, and over how many: `battle.indexedActors`), or brought up to date in
 * place (`battle.reindexed`, and how many were moved to another cell: `battle.reindexedMoves`);
 * characters taken out of it (`battle.removed`), and how many times everyone still in was gone
 * through to forget them (`battle.forgets`: once for each as it was, once for all those let go
 * together now, core/battle.js forget);
 * who the battle stepped, a step at a time (`battle.actors`, everyone in it; `battle.fallen`, those
 * of them down; and by kind, BATTLE_KINDS: `battle.actors.routine` ...), how many of them walked
 * (`battle.walkers`), in how many strides (`battle.strides`; and how many of them were stopped at the
 * most strides one takes in a step, `battle.strideStops`: core/battle.js STRIDES_MOST), and how many stood where they were
 * with nowhere to go (`battle.idle`), and how many were held, taking no turn and walking nowhere,
 * on a map no player was on (`battle.held`: core/battle.js Battle.idling); the nearest enemy looked for (`battle.searches`, and
 * those looked at for it: `battle.searchLooks`), whether one's in a fight asked (`battle.fightAsks`),
 * a player near asked after between looks (`battle.playerAsks`), and the players measured for
 * whoever asks after those near it (`battle.playerPairs`: a soldier set on no one, the folk
 * resting and beckoning, a way to be found); who's near a point asked of
 * the index (`battle.nears`, and how many it gave: `battle.nearFound`); sight lines walked
 * (`battle.sights`); ways found (`battle.paths`, and by kind: `battle.paths.routine` ...); and the
 * mesh asked for its nearest point (`battle.meshAsks`), and how often what it last answered of
 * where a walker stands was given again unasked (`battle.meshKept`); the players grouped
 * (`groups.calls`, and the pairs of players measured: `groups.pairs`); those gone through for the
 * light at night (`light.actors`: the soldiers, and everyone only while a Light's lasting on someone, where it was everyone each step; and the lights measured against players' places: `light.pairs`); and for each pass that measures the world against the players,
 * how many of the world's things times how many players' places (`lookAround.pairs`, buildings;
 * `spotting.pairs`, what's to be found; `muster.pairs`, towns and works; `townsfolk.pairs`, the
 * settlements whose folk are out; `wilds.pairs`, the wild's creatures; `motion.pairs`, those
 * looked at in the squares round each player as where they stand is packed: core/interest.js); the wild's creatures gone through for the packs'
 * members (`packs.wild`: once a look for them all, where it was once for each pack) and those in
 * the battle gone through for the bodies about a place (`bodies.actors`, in `bodies.asks`
 * askings: those its index has near, while it's up to date, where it was everyone); those in the
 * battle gone through to say which players are in a fight, as the war's messengers are looked to
 * (`messengers.actors`: once a look for all the players, where it was once for each); the world's sums and snapshots taken (`checksums`,
 * `snapshots`); and what Hosting sent (`sends`, and their characters: `sent`).
 */
export const COUNTERS = Object.freeze([
    "steps",
    "battle.indexed",
    "battle.indexedActors",
    "battle.reindexed",
    "battle.reindexedMoves",
    "battle.removed",
    "battle.forgets",
    "battle.actors",
    "battle.fallen",
    ...BATTLE_KINDS.map((kind) => `battle.actors.${kind}`),
    "battle.walkers",
    "battle.strides",
    "battle.strideStops",
    "battle.idle",
    "battle.held",
    "battle.searches",
    "battle.searchLooks",
    "battle.fightAsks",
    "battle.playerAsks",
    "battle.playerPairs",
    "battle.nears",
    "battle.nearFound",
    "battle.sights",
    "battle.paths",
    ...BATTLE_KINDS.map((kind) => `battle.paths.${kind}`),
    "battle.meshAsks",
    "battle.meshKept",
    "groups.calls",
    "groups.pairs",
    "light.actors",
    "light.pairs",
    "lookAround.pairs",
    "spotting.pairs",
    "muster.pairs",
    "townsfolk.pairs",
    "wilds.pairs",
    "packs.wild",
    "bodies.asks",
    "bodies.actors",
    // (The hill trails found in the step that first wanted one, not ahead of it: core/trails.js
    // find. Up to 150 ms each; none, where they're all found ahead: world/terrains.js)
    "trails.found",
    "messengers.actors",
    "motion.pairs",
    // (The view feed, where it's run: frames made, their bytes and records, and how many were known of, each player each step: core/viewfeed.js)
    "views.frames",
    "views.bytes",
    "views.records",
    "views.known",
    // (And the events told in them, and those that might have been and weren't, for want of room: core/eventscope.js)
    "views.events",
    "views.dropped",
    "heard.unordered",
    "heard.misshapen",
    "views.enters",
    "views.sent",
    // (How long the feed's own thread took over a step's frames, in microseconds, where a
    // world's views are made on one: server/feed-worker.js)
    "views.apart",
    "views.summary",
    // (And what was left out of a frame for being more than a section holds, core/view.js SECTION_MOST: none, in a world that's well)
    "views.oversize",
    // (And a view told again from nothing, to a game played from views that asked: core/netplay.js)
    "views.again",
    "checksums",
    "snapshots",
    "sends",
    "sent",
]);

// The probes installed (a Probes), or null: nothing's measured
let installed = null;

/**
 * The pass being timed ended, and `name`'s begun (null: none). Nothing, with no probes installed.
 */
export function lap(name) {
    if (installed !== null) {
        installed.lap(name);
    }
}

/**
 * `name`'s pass begun within the one being timed, and timed apart from it. Returns the name of the
 * pass it was begun within, for `outer`; or undefined, nothing begun: with no probes installed, or
 * none that time a pass's parts apart, or no pass being timed (between steps: a way found for a
 * command as it's heard is no part of a step).
 */
export function inner(name) {
    return installed !== null && installed.inner && installed.name !== null ? installed.within(name) : undefined;
}

/** The pass `inner` was begun within gone on with (what `inner` returned): its part ended. */
export function outer(from) {
    if (from !== undefined && installed !== null) {
        installed.lap(from, true);
    }
}

/**
 * The name of the pass being timed, for `outer` to go on with once what's called has timed its
 * own parts by `lap` (the battle's step, BATTLE_PASSES); or undefined, with no probes installed or
 * no pass being timed.
 */
export function timing() {
    return installed === null || installed.name === null ? undefined : installed.name;
}

/**
 * Whose work what's timed from now is: a character's, by the map it's on (its `map`), or no one
 * character's (null). Nothing, unless the probes installed tell the maps apart (`maps`: the
 * load's, for generated/multiplayer_scaling_plan.md 4-13 and 4-1).
 */
export function placed(map) {
    if (installed !== null && installed.maps !== null) {
        installed.place(map);
    }
}

/**
 * The kinds of map the time's told apart by (MAP_KINDS), and which a map is: out of doors (the
 * world's own map); a level of a dungeon, a hell or a keep (core/insides.js dungeonLevel:
 * what a thread of its own would take, the plan's Stage 4); or a building's inside, which
 * stays with the world.
 */
export const MAP_KINDS = Object.freeze(["outside", "buildings", "levels"]);
export const mapKind = (map) => (map === "town" ? "outside" : map.includes("/level-") ? "levels" : "buildings");

/** `n` more of the work counted under `name`. Nothing, with no probes installed. */
export function count(name, n = 1) {
    if (installed !== null) {
        installed.count(name, n);
    }
}

/** Whether probes are installed: for a count that would itself take working out. */
export function probing() {
    return installed !== null;
}

/** Measure by `probes` (a Probes) from now on, in place of any installed before. Returns them. */
export function install(probes) {
    installed = probes;

    return probes;
}

/** Measure nothing from now on: the pass being timed ended first. Returns what was installed. */
export function uninstall() {
    const probes = installed;

    probes?.lap(null);
    installed = null;

    return probes;
}

/** What's measured: each pass's time and how often it was begun, and each counter's sum. */
export class Probes {
    /**
     * @param {object} options
     * @param {function} options.clock - The time (ms: performance.now, say; a thread's processor
     *   time is too coarse to time a pass by).
     * @param {boolean} [options.inner] - Whether a pass's parts are timed apart from it (`inner`:
     *   they are, unless this is false).
     * @param {boolean} [options.maps] - Whether the time's told apart by whose work it is as
     *   well (`placed`): a character's out of doors, in a building, or on a dungeon's level.
     */
    constructor({ clock, inner: apart = true, maps = false }) {
        this.clock = clock;
        this.inner = apart;
        /** The time by whose work it was (ms, by MAP_KINDS: `placed`), where that's told apart; else null. And whose it is now (one of MAP_KINDS, or null: no one character's), and the map last asked of. */
        this.maps = maps ? { outside: 0, buildings: 0, levels: 0 } : null;
        this.where = null;
        this.map = null;

        /** Each pass's time (by name: { ms, calls }), and each counter's sum (by name). */
        this.passes = new Map();
        this.counts = new Map();

        // The pass being timed (its entry in `passes`, and its name), and since when
        this.current = null;
        this.name = null;
        this.since = 0;
    }

    /** `name`'s pass begun (or, `again`, gone on with: no more `calls`), whatever was being timed ended. */
    lap(name, again = false) {
        const now = this.clock();

        if (this.current !== null) {
            this.current.ms += now - this.since;

            if (this.where !== null) {
                this.maps[this.where] += now - this.since;
            }
        }

        this.name = name;

        if (name === null) {
            this.current = null;

            return;
        }

        let pass = this.passes.get(name);

        if (pass === undefined) {
            pass = { ms: 0, calls: 0 };
            this.passes.set(name, pass);
        }

        pass.calls += again ? 0 : 1;
        this.current = pass;
        this.since = now;
    }

    /** Whose work it is from now (`placed`): what's been timed since the last lap goes to whose it was. */
    place(map) {
        // (Most are on the map the one before was: nothing to work out)
        if (map === this.map) {
            return;
        }

        this.map = map;

        const where = map === null ? null : mapKind(map);

        if (where === this.where) {
            return;
        }

        if (this.current !== null) {
            const now = this.clock();

            this.current.ms += now - this.since;

            if (this.where !== null) {
                this.maps[this.where] += now - this.since;
            }

            this.since = now;
        }

        this.where = where;
    }

    /** `name`'s pass begun within the one being timed: returns that one's name. */
    within(name) {
        const from = this.name;

        this.lap(name);

        return from;
    }

    count(name, n = 1) {
        this.counts.set(name, (this.counts.get(name) ?? 0) + n);
    }

    /** Everything measured so far forgotten (a pass being timed is timed from now). */
    reset() {
        const timing = this.name;

        this.passes.clear();
        this.counts.clear();

        if (this.maps !== null) {
            this.maps.outside = 0;
            this.maps.buildings = 0;
            this.maps.levels = 0;
        }
        this.current = null;
        this.name = null;

        if (timing !== null) {
            this.lap(timing);
            this.current.calls = 0;
        }
    }

    /** All the passes' time together (ms). */
    get total() {
        let total = 0;

        for (const { ms } of this.passes.values()) {
            total += ms;
        }

        return total;
    }

    /** As plain data: { passes: { name: { ms, calls } }, counts: { name: n } }, each by name in order. */
    toJSON() {
        const byName = (entries) => Object.fromEntries([...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

        return { passes: byName([...this.passes].map(([name, { ms, calls }]) => [name, { ms, calls }])), counts: byName(this.counts) };
    }
}
