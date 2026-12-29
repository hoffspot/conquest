// The world's summary (generated/multiplayer_scaling_plan.md 3-18): what a game sent views is
// told of the world beside those its hero can see: its own player's record, the war (the clock,
// the realms, who holds each town and works, the forces abroad), the parties and who's in the
// world, the invasions and what's burnt, the hell's rifts, the legends, the rules; and the
// director's props near its hero (what's on the ground, campfires, caches, finds, strangers,
// obstacles, treasures, ambushes); and where those of its party are, wherever that is, for its
// maps and its party's rows (`fellows`: the scaling plan's 3-24).
//
// It's in parts, each a table of small entries by key, so that what changes is told and nothing
// else: a town taken is that town's entry, not the war. A part's entries are the world's own
// kept forms (as a snapshot keeps them: core/host.js snapshot), each as JSON text. `Told` is what
// one player's been told so far, and says what's changed since (its patches); `Summary` is a
// game's side of it, the patches taken.
//
// The authority's side reads the world and writes nothing to it. Pure: no DOM, no network, no
// trigonometry.

import { decode, encode } from "./wire.js";

/**
 * How often a world's summary is looked at for what's changed (steps: once a second); how many
 * bytes of patches a frame takes at the most, beside its budget; and how near the hero a prop
 * must be to be told of (m, on the hero's map); and how many of the war's latest events are
 * told as its news (whole turns of them).
 */
export const SUMMARY = Object.freeze({ every: 20, own: 4, frame: 6000, near: 512, news: 60 });

/** The parts that are every player's alike (worldParts), and those that are one player's (ownParts). */
export const WORLD_PARTS = Object.freeze(["rules", "clock", "realms", "towns", "works", "forces", "forts", "relations", "parties", "roster", "invaded", "burnt", "rifts", "done", "dungeons", "camps", "depots", "places", "news", "fights", "squads"]);
export const OWN_PARTS = Object.freeze(["own", "invites", "props", "fellows", "trades", "lore", "duels"]);

/** The director's props a player's told of when near: each a table of the host's, by its name there. */
export const PROPS = Object.freeze(["ground", "campfires", "caches", "finds", "strangers", "obstacles", "treasures", "ambushes"]);

// (As the wire writes it, core/wire.js: a time that's never, -Infinity, is kept as it is, where
// plain JSON would make it nothing)
const text = (value) => (value === undefined ? "null" : encode(value));

// An entry put in a table, unless it's nothing: a patch's null means an entry's gone, so one
// that's null is as one that isn't there, on both sides
function put(entries, key, value) {
    const told = text(value);

    if (told !== "null") {
        entries.set(String(key), told);
    }
}

// A list's entries by their ids (or their places in it, for one that has none)
function byId(list) {
    const entries = new Map();

    (list ?? []).forEach((one, k) => put(entries, one?.id ?? k, one));

    return entries;
}

// A table's entries by their keys
function byKey(pairs) {
    const entries = new Map();

    for (const [key, value] of pairs ?? []) {
        put(entries, key, value);
    }

    return entries;
}

const one = (value) => byKey([["", value]]);

/**
 * The parts of a world's summary that are the same for every player: { part: Map(key -> JSON
 * text) }. Made once for all who're told of it in a step.
 */
export function worldParts(host) {
    const war = host.war?.snapshot() ?? null;

    return {
        rules: one(host.rules),
        clock: one(war ? { turn: war.turn, clock: war.clock, stage: war.stage, might: war.might, victor: war.victor } : null),
        realms: byId(war?.realms),
        towns: byId(war?.towns),
        works: byId(war?.works),
        forces: byId(war?.forces),
        forts: byId(war?.forts),
        relations: one(war ? { relations: war.relations, known: war.known } : null),
        parties: byId([...host.parties.values()]),
        // (Who's in the world, as anyone may know them: not what each has and has done)
        roster: byId([...host.players.values()].map((player) => ({ id: player.id, name: player.hero?.name ?? null, race: player.hero?.race ?? null, realm: player.realm ?? null, role: player.role ?? null, away: Boolean(player.away) }))),
        // (Each invasion as a game's told of one: invadedOf. Told as the world keeps it, under
        // `invasions`, a name not to be used again, each was told again to every player twice
        // a second while its lines fought, and whenever one of its soldiers fell: 6 KB a
        // second of the 12 each of a hundred players was sent with one on)
        invaded: byId((host.invasions ?? []).map(invadedOf)),
        burnt: byId(host.burnt),
        rifts: one(host.hellRifts),
        done: one(host.done),
        // (Each site's run in use, by the site: core/host.js delves)
        dungeons: byKey(host.delves()),
        // (The rest of the war a game shows, the plan's 3-25: the camps and depots on its maps,
        // the places cleared, its latest news, and the battles on that aren't an invasion's)
        camps: byId(war?.camps),
        depots: byId(war?.depots),
        places: one(war?.places ?? null),
        news: newsOf(war),
        // (Each by its id, so one that's changed is told again and the rest aren't; and of each
        // only what a game reads of it, foughtOf. They were one part's one entry, `battles`, then
        // each whole under `engagements`, neither a name to be used again: every battle on told
        // again whenever any changed, which with a hundred players fighting came to more than a
        // frame's section holds, core/view.js SECTION_MOST; and each whole, told again every
        // time its bodies' morale or numbers moved, twice a second, was a third of what a
        // player was sent)
        fights: byId([...(host.fields ?? []), ...(host.clashes?.values() ?? []), ...(host.leaders?.values() ?? [])].map(({ engagement }) => engagement).filter(Boolean).map(foughtOf)),
        // (The squads, parties allied: core/host.js SQUAD, the scaling plan's 2-29)
        // (each with the parties that have asked to come into it: `asks`, [{ party, until }])
        squads: byId([...(host.squads?.values() ?? [])].map((squad) => ({ ...squad, asks: [...(host.squadAsks ?? [])].filter(([, asked]) => asked.squad === squad.id).map(([party, { until }]) => ({ party, until })) }))),
    };
}

/**
 * What a game's told of a battle under way that isn't an invasion's (core/engagement.js: a
 * field's, the armies met, a seat's last stand): its id; and each side's key, its people, its
 * commander (an id, or null) and its bodies' formations. That's what a game reads of one (the
 * minimap's arrows and commanders, whose horn's blown: app/game.js battleView, #battleTurn),
 * and it changes only as bodies come and commanders fall. How its bodies stand, their morale
 * and their numbers are the world's alone, and move twice a second.
 */
export function foughtOf(engagement) {
    return {
        id: engagement.id,
        sides: (engagement.sides ?? []).map(({ key, people, commander, bodies }) => ({ key: key ?? null, people: people ?? null, commander: commander ?? null, bodies: (bodies ?? []).map(({ formation }) => ({ formation })) })),
    };
}

/** What of an invasion as the world keeps it (core/host.js #invade) a game's not told: its soldiers' ids, each side's, which only the world goes by, and which change as each falls. */
export const INVASION_UNTOLD = Object.freeze(["invaders", "defenders"]);

/**
 * An invasion as a game's told of it: as the world keeps it, but for its soldiers' ids
 * (INVASION_UNTOLD: `size` still says how many came), and its battle as a game reads one
 * (foughtOf). A game shows where it is, whose it is and how it stands (app/game.js), and its
 * battle's lines on the minimap; who its soldiers are it has from those it can see.
 */
export function invadedOf(invasion) {
    if (invasion === null || typeof invasion !== "object") {
        return invasion;
    }

    const told = Object.fromEntries(Object.entries(invasion).filter(([key]) => !INVASION_UNTOLD.includes(key)));

    return told.engagement ? { ...told, engagement: foughtOf(told.engagement) } : told;
}

// The war's latest events (SUMMARY.news of them, from the start of a turn), each by its turn
// and its place among that turn's: so what's new is told, and what's told stays as it was
function newsOf(war) {
    const log = war?.log ?? [];
    const counts = new Map();
    const keyed = log.map((event) => {
        const seen = (counts.get(event.turn) ?? 0) + 1;

        counts.set(event.turn, seen);

        return [`${event.turn}:${seen}`, event, seen];
    });
    let from = Math.max(0, keyed.length - SUMMARY.news);

    while (from < keyed.length && from > 0 && keyed[from][2] !== 1) {
        from++;
    }

    return byKey(keyed.slice(from));
}

// Where something is, as far as it says: { map, x, y }, or null
function placeOf(thing) {
    if (!thing || typeof thing !== "object") {
        return null;
    }

    // (A campfire's is its fire's, an ambush's its heart's)
    const at = Array.isArray(thing.at) ? thing.at : Array.isArray(thing.square) ? thing.square : Array.isArray(thing.fire) ? thing.fire : Array.isArray(thing.heart) ? thing.heart : typeof thing.x === "number" && typeof thing.y === "number" ? [thing.x, thing.y] : null;

    return at && typeof at[0] === "number" && typeof at[1] === "number" ? { map: typeof thing.map === "string" ? thing.map : null, x: at[0], y: at[1] } : null;
}

/**
 * The world's rare encounters (core/rare.js Legends, as kept: toJSON) as one player may know
 * them (the scaling plan's 3-29). The legends keep a good deal by player: each one's clocks
 * (how long they've been indoors and out), what each is owed, what each is marked with, who
 * the encounter out now was dealt to, who's seen it and where it is, and who's taken part in
 * each thread and vault. Told whole to everyone, as they were, each game had all of that of
 * every player. Here: their own clocks, dues and marks; the one out now only if it's theirs to
 * know of (dealt to them, seen by them or taken part in by them), and of the others in it none;
 * and of what's done, of the threads and of the vaults, no one's id but their own. What the
 * world's story is, where its threads stand and whose names are on them, is everyone's.
 */
export function loreOf(legends, me) {
    const mine = (ids) => (Array.isArray(ids) ? ids.filter((id) => id === me) : ids);
    const own = (byId) => (byId && Object.hasOwn(byId, me) ? { [me]: byId[me] } : {});
    const { active } = legends;
    const theirs = active && (active.to === me || active.told?.includes(me) || active.took?.includes(me));

    return {
        ...legends,
        clocks: own(legends.clocks),
        owed: own(legends.owed),
        marks: own(legends.marks),
        active: theirs ? { ...active, to: active.to === me ? me : null, told: mine(active.told), took: mine(active.took) } : null,
        done: (legends.done ?? []).map((one) => ({ ...one, by: mine(one.by) })),
        threads: Object.fromEntries(Object.entries(legends.threads ?? {}).map(([id, thread]) => [id, { ...thread, took: mine(thread.took), left: mine(thread.left), fell: mine(thread.fell) }])),
        vaults: Object.fromEntries(Object.entries(legends.vaults ?? {}).map(([n, vault]) => [n, { ...vault, took: mine(vault.took) }])),
    };
}

/** How an entry of a player's own record that's one field of their progress is keyed: `progress.gold`. */
export const PROGRESS_KEY = "progress.";

// A player's record as its entries: each field one, but their progress, whose every field is an
// entry of its own (PROGRESS_KEY). It was one, `progress`, a name not to be used again: all of
// it, their pack, what they wear and their stash with it, was told again whenever any of it
// changed, and one counter of it (their time in towns, for the invasions) changes every few
// seconds for everyone
function ownFields(kept) {
    return Object.entries(kept).flatMap(([key, value]) => (key === "progress" && value !== null && typeof value === "object" ? Object.entries(value).map(([field, each]) => [`${PROGRESS_KEY}${field}`, each]) : [[key, value]]));
}

/**
 * A player's record (Host.keptPlayer's) from its entries as a game's been told them (ownFields'):
 * their progress put together again from its fields. `fields` is Map(key -> value) or pairs.
 */
export function ownRecord(fields) {
    const kept = {};
    const progress = {};
    let any = false;

    for (const [key, value] of fields) {
        if (key.startsWith(PROGRESS_KEY)) {
            progress[key.slice(PROGRESS_KEY.length)] = value;
            any = true;
        } else if (key !== "progress") {
            kept[key] = value;
        }
    }

    return any ? { ...kept, progress } : kept;
}

/**
 * The parts that are one player's: their own record as the world keeps it (by its fields), the
 * invitations that are theirs, and the props near their hero (within SUMMARY.near, on its map;
 * one that doesn't say where it is is told of wherever the hero is: wide, never narrow). Null if
 * they're no player of the world's.
 */
export function ownParts(host, me, shared = {}) {
    const player = host.players.get(me);

    if (!player) {
        return null;
    }

    const hero = host.battle.actor(me);
    const props = new Map();
    const near = SUMMARY.near * SUMMARY.near;

    for (const name of PROPS) {
        const table = host[name];
        const each = table instanceof Map ? table.entries() : (table ?? []).entries();

        for (const [key, thing] of each) {
            const place = placeOf(thing);

            if (place && hero) {
                const [dx, dy] = [place.x - hero.x, place.y - hero.y];

                if ((place.map !== null && place.map !== hero.map) || dx * dx + dy * dy > near) {
                    continue;
                }
            }

            put(props, `${name}:${thing?.id ?? key}`, thing);
        }
    }

    // (Those of their party, wherever in the world they are: where, and how they fare, to the
    // metre and the point; one in sight is told of far finer by the frames)
    const fellows = new Map();

    // (And of the parties allied with theirs, their squad's: core/host.js allies)
    for (const id of [...(host.fellows?.(me) ?? []), ...(host.allies?.(me) ?? [])]) {
        const actor = host.battle.actor(id);

        if (actor) {
            // (One inside: where that is out in the world, and its name, which a game that hasn't
            // the building can't tell)
            const building = actor.map === "town" ? null : host.world.interiors?.of(actor.map);
            const out = building ? (building.at ?? building.door?.ends[0].arrive ?? null) : null;

            put(fellows, id, { map: actor.map, x: Math.round(actor.x), y: Math.round(actor.y), ...(actor.map === "town" ? {} : { out: out ? [Math.round(out[0]), Math.round(out[1])] : null, inside: building?.name ?? host.world.maps?.[actor.map]?.name ?? null }), hp: Math.max(0, Math.round(actor.hp)), maxHp: actor.maxHp, dead: Boolean(actor.dead) });
        }
    }

    return {
        own: byKey(ownFields(host.keptPlayer(player, (value) => value))),
        invites: byKey([...host.invites.entries()].filter(([to, invite]) => to === me || invite?.from === me || invite?.to === me)),
        props,
        fellows,
        // (The trades they're in, asked or open, as they stand: a view told again has them,
        // which the events that told of them wouldn't be heard again to say; the plan's 3-26)
        trades: byKey([...(host.trades?.entries() ?? [])].filter(([, trade]) => trade?.from === me || trade?.to === me)),
        // (The world's rare encounters, as much of them as is this player's to know: loreOf. A
        // field an entry, so a second's telling is of their clocks and no more)
        lore: byKey(Object.entries(loreOf((shared.legends ??= host.legends.toJSON()), me))),
        // (The duel they're in, both its sides, core/host.js DUEL: whom they're an enemy of by
        // it, which a game that holds no copy of the world can't work out)
        duels: byKey([...(host.duels?.entries() ?? [])].filter(([id, duel]) => id === me || duel?.with === me)),
    };
}

/** A player's whole summary: the world's parts and their own. Null if they're no player of the world's. */
export function summaryOf(host, me, world = worldParts(host)) {
    const own = ownParts(host, me);

    return own ? { ...world, ...own } : null;
}

/**
 * What one player's been told of the summary so far. `diff(parts)` gives what's changed since
 * as patches, [[part, key, text or null (gone)]], and takes them as told.
 */
export class Told {
    #parts = new Map();

    diff(parts) {
        const patches = [];

        for (const [part, entries] of Object.entries(parts)) {
            let told = this.#parts.get(part);

            if (!told) {
                this.#parts.set(part, (told = new Map()));
            }

            for (const [key, value] of entries) {
                if (told.get(key) !== value) {
                    told.set(key, value);
                    patches.push([part, key, value]);
                }
            }

            if (told.size > entries.size) {
                for (const key of told.keys()) {
                    if (!entries.has(key)) {
                        told.delete(key);
                        patches.push([part, key, null]);
                    }
                }
            }
        }

        return patches;
    }
}

/** Whose party something's just happened in, by a step's events (core/host.js #tellParty): their ids. */
export const partiedOf = (events) => new Set(events.filter(({ type }) => type === "party").map(({ id }) => id));

/**
 * Who's told what of the summary, and when: each player's Told, and whether a look's due them
 * this step. It reads the host, so it's kept on the world's own thread wherever frames are made
 * (core/viewfeed.js here; core/feedtap.js for a feed on a thread of its own). `host` gives the
 * host when asked.
 */
export class SummaryTeller {
    #host;
    #told = new Map();
    #step = null;
    #shared = null;
    #alike = {};

    constructor(host) {
        this.#host = host;
    }

    #one(id) {
        let one = this.#told.get(id);

        if (!one) {
            this.#told.set(id, (one = { told: new Told(), due: false }));
        }

        return one;
    }

    /** A player gone, or begun again from nothing: what they've been told let go of. */
    forget(id) {
        this.#told.delete(id);
    }

    /**
     * What's changed of a player's summary since they were last told, if it's looked at this
     * step: { patches, at (the step it's whole as of; null for their own record alone) }, or
     * null. A game sent its frames (`shadowing`) has the whole looked at once a second, half as
     * often and half again for a link that isn't keeping up (`level`), and at once when
     * something's happened in their party (`partied`), so that whoever's told "You join
     * Ann's party" has whose it is, not a second on; one played from views
     * alone (`viewing`) its player's own record at once when a command of theirs has been done
     * (`acted`), and within SUMMARY.own steps of anything's happening in the world (`happened`),
     * each player in their own step of those (`phase`).
     */
    look(id, { step, phase, level, shadowing, viewing, acted, happened, partied = false }) {
        // (What every player's are made from alike, made once a step)
        if (step !== this.#step) {
            [this.#step, this.#shared, this.#alike] = [step, null, {}];
        }

        const host = this.#host();

        if (shadowing && (step % (SUMMARY.every << level) === 0 || (viewing && partied))) {
            const one = this.#one(id);

            this.#shared ??= worldParts(host);
            one.due = false;

            return { patches: one.told.diff({ ...this.#shared, ...ownParts(host, id, this.#alike) }), at: step };
        }

        if (viewing) {
            const one = this.#one(id);

            one.due ||= happened;

            if (acted || (one.due && (step + phase) % SUMMARY.own === 0)) {
                one.due = false;

                return { patches: one.told.diff(ownParts(host, id, this.#alike)), at: null };
            }
        }

        return null;
    }

    /** The whole of a player's summary as it stands (summaryOf), or null if they're no player. */
    parts(id) {
        return summaryOf(this.#host(), id);
    }

    /** A player told the whole of it (a welcome): what they're told from here is what changes of it. */
    welcomed(id, parts) {
        this.forget(id);
        this.#one(id).told.diff(parts);
    }
}

/** Patches as the JSON text a frame's section carries: [[part, key, value], ...], each value as it is. */
export const patchesText = (patches) => `[${patches.map(([part, key, value]) => `[${JSON.stringify(part)},${JSON.stringify(key)},${value ?? "null"}]`).join(",")}]`;

/**
 * A game's side of the summary: the patches it's been sent, taken. `parts` is Map(part ->
 * Map(key -> value)); `at` the last step the world said it had told everything as of.
 */
export class Summary {
    constructor() {
        this.parts = new Map();
        this.at = null;
    }

    /** Patches taken ([[part, key, value or null]]). */
    take(patches) {
        for (const [part, key, value] of patches) {
            let entries = this.parts.get(part);

            if (!entries) {
                this.parts.set(part, (entries = new Map()));
            }

            if (value === null) {
                entries.delete(key);
            } else {
                entries.set(key, value);
            }
        }
    }

    /** A part's one value (rules, clock, rifts...), or an entry of a part by its key; undefined if it's not been told. */
    get(part, key = "") {
        return this.parts.get(part)?.get(key);
    }

    /** As { part: { key: JSON text } }, the parts and keys in order: to hold to another's (textsOf). */
    texts() {
        return Object.fromEntries([...this.parts].filter(([, entries]) => entries.size).sort(([a], [b]) => (a < b ? -1 : 1)).map(([part, entries]) => [part, Object.fromEntries([...entries].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, value]) => [key, encode(value)]))]));
    }
}

/** A frame's patches (a section's text: core/wire.js), read: [[part, key, value or null]] or [[key, value or null]]. */
export const readPatches = (text) => decode(text);

/** A summary's parts (summaryOf) as { part: { key: JSON text } }, in order: what a game told all of it holds (Summary.texts). */
export function textsOf(parts) {
    return Object.fromEntries(Object.entries(parts).filter(([, entries]) => entries.size).sort(([a], [b]) => (a < b ? -1 : 1)).map(([part, entries]) => [part, Object.fromEntries([...entries].sort(([a], [b]) => (a < b ? -1 : 1)))]));
}
