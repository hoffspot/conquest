// The server's players (generated/multiplayer_scaling_plan.md 6B-1): one record for each player
// who's come into any world here by their own identity (client/js/core/player.js: a key they
// hold, and the id worked out from it), whichever worlds they play in. A world's own players
// (access/world.js) say who may come into it; this says who someone is across all of them, for
// what's decided server-wide later: a ban that holds to a person (6B-10), a mute (6B-5), Nanny
// Mode's hold (6B-21), a passed age check (6B-22).
//
// A record holds: their public key and the name they last went by, when they were first and last
// seen, on how many days and for how many minutes they've played, an age band (null till they're
// asked: 6B-4), their standing and flags (empty till something sets them), and Nanny Mode's hold
// (6B-21: the listed country they were last seen from, and when, or null), a passed age check
// (6B-22, `agecheck`: that they passed, the age it was for, the date and the provider's name, and
// nothing else; or null), and how many times they've tried one lately (`attempts`). It holds no
// email, no birth date, no address, and nothing of how a check was done.
//
// Written as someone comes in and as they leave; read for Nanny Mode's hold alone, and only while
// Nanny Mode's on (play.js). One file in the data folder, players.json, till the server has a
// database (6D-2).

import { AGE_BANDS } from "../access/age.js";
import path from "node:path";

import { isPlayerId } from "../../client/js/core/player.js";
import { exists, readJSON, writeJSON } from "./files.js";
import { forward, SERVER_VERSION } from "./versions.js";

/** The file the players are kept in (in the data folder). */
export const PLAYERS_FILE = "players.json";

/** players.json's version: bump it, with a step in PLAYERS_STEPS, when what it holds changes. */
export const PLAYERS_VERSION = 4;

/** The steps that bring an older server's players.json forward: [n] takes it from version n to n + 1. */
export const PLAYERS_STEPS = Object.freeze({
    // (2: Nanny Mode's hold, `nanny`, none held of anyone known before it)
    1: (players) => Object.fromEntries(Object.entries(players).map(([id, one]) => [id, { ...one, nanny: null }])),
    // (3: a passed age check and the tries at one, `agecheck` and `attempts`, none of anyone known before them)
    2: (players) => Object.fromEntries(Object.entries(players).map(([id, one]) => [id, { ...one, agecheck: null, attempts: null }])),
    // (4: whom they've blocked, `blocks`, nobody by anyone known before it)
    3: (players) => Object.fromEntries(Object.entries(players).map(([id, one]) => [id, { ...one, blocks: [] }])),
});

/** What a record holds, in the order it's written (its id is its key in the file). */
export const PLAYER_FIELDS = Object.freeze(["key", "name", "firstSeen", "lastSeen", "days", "minutes", "ageBand", "standing", "flags", "nanny", "agecheck", "attempts", "blocks"]);

/** How many players one may have blocked: the oldest let go of past it. */
export const BLOCKS_MOST = 200;

const dayOf = (iso) => iso.slice(0, 10);

export class PlayerStore {
    constructor(file, players, { clock = Date.now, mirror = null } = {}) {
        Object.assign(this, { file, players, clock });
        /** Where they're kept in the server's database too, beside this file (records.js; the plan's 6D-5), or null for the file alone. */
        this.mirror = mirror;
        /** Its writes, one after another: what the last of them came to. */
        this.writing = Promise.resolve();
        /** Why the last write failed, or null. */
        this.error = null;
    }

    /**
     * The players kept in a data folder (`root`): none yet, with no file; an older server's
     * brought forward a step at a time (PLAYERS_STEPS) and written again; a newer server's
     * refused (storage/versions.js).
     */
    static async open(root, { clock = Date.now, steps = PLAYERS_STEPS, version = PLAYERS_VERSION, mirror = null } = {}) {
        const file = path.join(root, PLAYERS_FILE);
        // (What's used of them: the file's; or, kept in the database too, whichever the server's
        // `storage` says, the two compared: records.js)
        const used = (players) => (mirror ? Object.fromEntries(mirror.open(new Map(Object.entries(players)))) : players);

        if (!(await exists(file))) {
            return new PlayerStore(file, used({}), { clock, mirror });
        }

        const { playersVersion, writtenBy = null, players = {} } = await readJSON(file);
        const store = new PlayerStore(file, used(forward("The server's players", players, { found: playersVersion, current: version, steps, writtenBy })), { clock, mirror });

        if (playersVersion < version) {
            await store.#write(version);
        }

        return store;
    }

    /** Every record, by its player's id (a Map): as the database beside the file keeps them. */
    records() {
        return new Map(Object.entries(this.players));
    }

    #write(version = PLAYERS_VERSION) {
        this.writing = this.writing
            .then(() => writeJSON(this.file, { playersVersion: version, writtenBy: SERVER_VERSION, players: this.players }))
            .then(() => this.mirror?.sync(this.records()))
            .then(
                () => {
                    this.error = null;
                },
                (error) => {
                    this.error = error.message;
                },
            );

        return this.writing;
    }

    /** How many players it knows. */
    get size() {
        return Object.keys(this.players).length;
    }

    /** A player's record ({ id, ...PLAYER_FIELDS }), a copy; null for one it doesn't know. */
    get(id) {
        return Object.hasOwn(this.players, id) ? { id, ...structuredClone(this.players[id]) } : null;
    }

    /**
     * Someone come into a world by their own identity ({ id, key, name }: proved already,
     * client/js/core/player.js playerOfProof): known from now if they weren't, and seen now, by
     * the name they give; a day more if it's a day they hadn't played on (UTC). Returns their
     * record, or null for what isn't an identity.
     */
    async seen({ id, key, name } = {}, when = new Date(this.clock())) {
        if (!isPlayerId(id) || typeof key !== "string" || typeof name !== "string") {
            return null;
        }

        const now = when.toISOString();
        const known = Object.hasOwn(this.players, id) ? this.players[id] : null;

        if (known) {
            Object.assign(known, { key, name, days: known.days + (dayOf(known.lastSeen) === dayOf(now) ? 0 : 1), lastSeen: now });
        } else {
            this.players[id] = { key, name, firstSeen: now, lastSeen: now, days: 1, minutes: 0, ageBand: null, standing: {}, flags: {}, nanny: null, agecheck: null, attempts: null, blocks: [] };
        }

        await this.#write();

        return this.get(id);
    }

    /**
     * The age band a player's answer came to (access/age.js AGE_BANDS; the plan's 6B-4), and the
     * day they agreed to the public worlds' rules (`flags.rules`, YYYY-MM-DD). Kept only if no
     * band's kept of them yet: an answer isn't changed by answering again. Returns the band
     * kept of them now, or null for a player it doesn't know or a band there isn't.
     */
    aged(id, band, when = new Date(this.clock())) {
        if (!Object.hasOwn(this.players, id) || !AGE_BANDS.includes(band)) {
            return null;
        }

        const player = this.players[id];

        if (player.ageBand === null) {
            player.ageBand = band;
            player.flags = { ...player.flags, rules: when.toISOString().slice(0, 10) };
            this.#write();
        }

        return player.ageBand;
    }

    /** So many minutes more played by a player it knows (as they leave a world), to a tenth of one. Written in its turn: `writing` says when. */
    played(id, minutes) {
        if (!Object.hasOwn(this.players, id) || !Number.isFinite(minutes) || minutes <= 0) {
            return;
        }

        this.players[id].minutes = Math.round((this.players[id].minutes + minutes) * 10) / 10;
        this.#write();
    }

    /**
     * Nanny Mode's hold (generated/multiplayer_scaling_plan.md 6B-21): a player it knows seen
     * coming in from a country whose rules put them in Nanny Mode (`code`, its two capitals), now
     * (`when`: ms). Kept as `nanny: { seen, at }`, renewed at each such sighting, so that
     * connecting from somewhere else the next day (a VPN turned on) doesn't lift it at once.
     * Written in its turn.
     */
    sighted(id, code, when = this.clock()) {
        if (!Object.hasOwn(this.players, id) || typeof code !== "string" || !/^[A-Z]{2}$/.test(code) || !Number.isFinite(when)) {
            return;
        }

        this.players[id].nanny = { seen: code, at: when };
        this.#write();
    }

    /**
     * A player's hold let go of once it's run out: more than `days` since they were last seen
     * from a listed country (the server's nannyHoldDays), as of `now` (ms). What's run out isn't
     * kept. Returns whether it was let go.
     */
    lapse(id, days, now = this.clock()) {
        const held = Object.hasOwn(this.players, id) ? this.players[id].nanny : null;

        if (!held || (Number.isFinite(held.at) && Number.isFinite(days) && now - held.at < days * 86400000)) {
            return false;
        }

        this.players[id].nanny = null;
        this.#write();

        return true;
    }

    /**
     * A player's record moved to a new identity of theirs ({ id, key }: a new key they've made,
     * their old code no longer theirs alone; the plan's 6B-2): everything kept of them goes with
     * it, and whoever had blocked them by the old one has by the new. Returns whether it moved:
     * not for one it doesn't know, nor onto an identity it knows already.
     */
    rekey(from, { id, key } = {}) {
        if (!Object.hasOwn(this.players, from) || !isPlayerId(id) || typeof key !== "string" || id === from || Object.hasOwn(this.players, id)) {
            return false;
        }

        this.players[id] = { ...this.players[from], key };
        delete this.players[from];

        for (const one of Object.values(this.players)) {
            if (one.blocks?.includes(from)) {
                one.blocks = one.blocks.map((whom) => (whom === from ? id : whom));
            }
        }

        this.#write();

        return true;
    }

    /**
     * A player's record let go of, as they've asked (the plan's 6B-11; access/personal.js).
     * One the server's banned or muted keeps what holds that to them, and nothing else: their
     * id, key and standing, till it's run out or lifted (`release` then lets the rest go).
     * Whoever had blocked them no longer has. Returns "gone", "held" (the standing kept), or
     * null for one it doesn't know.
     */
    forget(id, now = this.clock()) {
        if (!Object.hasOwn(this.players, id)) {
            return null;
        }

        const { key, firstSeen, standing } = this.players[id];
        const held = this.isBanned(id, now) || this.isMuted(id, now);

        if (held) {
            this.players[id] = { key, name: "", firstSeen, lastSeen: firstSeen, days: 0, minutes: 0, ageBand: null, standing, flags: { forgotten: new Date(now).toISOString().slice(0, 10) }, nanny: null, agecheck: null, attempts: null, blocks: [] };
        } else {
            delete this.players[id];
        }

        for (const one of Object.values(this.players)) {
            if (one.blocks?.includes(id)) {
                one.blocks = one.blocks.filter((whom) => whom !== id);
            }
        }

        this.#write();

        return held ? "held" : "gone";
    }

    /**
     * Whom a player's blocked (the plan's 6B-5), by who each is to the server (access/reports.js
     * keyOf: their own identity, else their player id in a world): none, for one it doesn't know.
     */
    blocksOf(id) {
        return Object.hasOwn(this.players, id) ? [...(this.players[id].blocks ?? [])] : [];
    }

    /** Someone blocked by a player it knows (`on`), or no longer: BLOCKS_MOST at most. Returns whether anything changed. */
    block(id, whom, on = true) {
        if (!Object.hasOwn(this.players, id) || typeof whom !== "string" || !whom || whom === id) {
            return false;
        }

        const had = this.players[id].blocks ?? [];

        if (had.includes(whom) === (on === true)) {
            return false;
        }

        this.players[id].blocks = on === true ? [...had, whom].slice(-BLOCKS_MOST) : had.filter((one) => one !== whom);
        this.#write();

        return true;
    }

    /**
     * A player muted by whoever runs the server (`standing.muted`: { until, by, why }; `until`
     * ms, or null for till it's lifted), or the mute lifted (`mute` null). Returns whether they're
     * known.
     */
    mute(id, mute) {
        if (!Object.hasOwn(this.players, id)) {
            return false;
        }

        const standing = { ...(this.players[id].standing ?? {}) };

        delete standing.muted;

        if (mute) {
            standing.muted = { until: Number.isFinite(mute.until) ? mute.until : null, by: String(mute.by ?? ""), why: String(mute.why ?? "") };
        }

        this.players[id].standing = standing;
        this.#write();

        return true;
    }

    /**
     * A player banned from the server by whoever runs it (`standing.banned`: { until, by, why };
     * `until` ms, or null for good), or the ban lifted (`ban` null): the plan's 6B-7. Returns
     * whether they're known.
     */
    ban(id, ban) {
        if (!Object.hasOwn(this.players, id)) {
            return false;
        }

        const standing = { ...(this.players[id].standing ?? {}) };

        delete standing.banned;

        if (ban) {
            standing.banned = { until: Number.isFinite(ban.until) ? ban.until : null, by: String(ban.by ?? ""), why: String(ban.why ?? "") };
        }

        this.players[id].standing = standing;
        this.#write();

        return true;
    }

    /** Whether a player's banned from the server as of `now` (ms): one whose ban has run out isn't. */
    isBanned(id, now = this.clock()) {
        const banned = Object.hasOwn(this.players, id) ? this.players[id].standing?.banned : null;

        return Boolean(banned) && (banned.until === null || now < banned.until);
    }

    /** Everyone with a mute or a ban that still holds as of `now`: [{ id, name, muted, banned }] (each { until, by, why }, or null). */
    standing(now = this.clock()) {
        return Object.entries(this.players)
            .map(([id, one]) => ({ id, name: one.name, muted: this.isMuted(id, now) ? { ...one.standing.muted } : null, banned: this.isBanned(id, now) ? { ...one.standing.banned } : null }))
            .filter((one) => one.muted || one.banned);
    }

    /** Whether a player's muted as of `now` (ms): one whose mute has run out isn't. */
    isMuted(id, now = this.clock()) {
        const muted = Object.hasOwn(this.players, id) ? this.players[id].standing?.muted : null;

        return Boolean(muted) && (muted.until === null || now < muted.until);
    }

    /** A player's hold let go of, whenever it was set: they've passed an age check (6B-22). Returns whether there was one. */
    release(id) {
        if (!Object.hasOwn(this.players, id) || !this.players[id].nanny) {
            return false;
        }

        this.players[id].nanny = null;
        this.#write();

        return true;
    }

    /**
     * An age check begun by a player it knows (access/agecheck.js; the plan's 6B-22): one try
     * more, counted from the first of those within `window` ms of `now` (a count and when it
     * began: nothing of how any went). Returns how many that makes.
     */
    tried(id, now = this.clock(), window = Infinity) {
        if (!Object.hasOwn(this.players, id)) {
            return 0;
        }

        const { attempts } = this.players[id];

        this.players[id].attempts = attempts && now - attempts.since < window ? { count: attempts.count + 1, since: attempts.since } : { count: 1, since: now };
        this.#write();

        return this.players[id].attempts.count;
    }

    /**
     * A player it knows has passed an age check: kept as `agecheck`, four things and no more (that
     * they passed, the age it was for, the date, the provider's name). Their tries are forgotten,
     * and their hold let go of.
     */
    passed(id, { threshold, date, provider }) {
        if (!Object.hasOwn(this.players, id)) {
            return;
        }

        Object.assign(this.players[id], { agecheck: { passed: true, threshold, date, provider }, attempts: null, nanny: null });
        this.#write();
    }

    /** A player's pass taken back (a moderator's "check again"), their tries with it. Returns whether there was a pass. */
    unpassed(id) {
        if (!Object.hasOwn(this.players, id) || !this.players[id].agecheck) {
            return false;
        }

        Object.assign(this.players[id], { agecheck: null, attempts: null });
        this.#write();

        return true;
    }

    /** Everything written that's to be: awaited as the server stops. */
    flush() {
        return this.writing;
    }
}
