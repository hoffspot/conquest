// The worlds the server keeps (generated/world_server_plan.md §5), each in a folder of its own,
// named by an id that never changes (so links and backups outlive a rename):
//
//   worlds/<id>/
//     world.json                 what it is: name, description, seed, home people, made when and
//                                by whom, heroes kept or brought in, its settings, time played,
//                                the world's time (its battle's, and its days': elapsed), the
//                                versions it was saved at (formatVersion)
//     state/now.json.gz          the latest snapshot of it (core/host.js snapshot, as core/wire.js
//                                writes it, gzipped)
//     state/auto-1..5.json.gz    the five before it, newest first
//     heroes/<player-id>/<n>.json   the heroes it keeps (heroes.js)
//     visitors/<character-id>.json  what it remembers of each who's visited it, a world whose
//                                players bring their own (visitors.js)
//     journal.log                what's happened to it, a line each
//     crashes.json               the last crash reports its players' games sent (crashes.js)
//     measures.json              the last measured runs its players' games sent (measures.js)
//
// Every save first moves the snapshots kept down the ring (the oldest gone), then writes the new
// one whole (files.js), so there are always five to go back to. If the latest won't read (cut
// short, or spoilt), the newest that does is carried on from, and the journal says so.

import { randomBytes } from "node:crypto";
import { appendFileSync, mkdirSync } from "node:fs";
import { appendFile, cp, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { elapsedOf } from "../../client/js/core/daytime.js";
import { decode, encode } from "../../client/js/core/wire.js";
import { RACE } from "../../client/js/core/worldplan/plan.js";
import { CRASHES_FILE, CrashReports } from "./crashes.js";
import { BACKUPS, ensureFolder, exists, FILE_MODE, readGzip, readJSON, saveHash, stampOf, writeGzip, writeJSON } from "./files.js";
import { DATABASE_FILE } from "./sqlite.js";
import { storeFor } from "./store.js";
import { MEASURES_FILE, MeasuredRuns } from "./measures.js";
import { Visitors } from "./visitors.js";
import { PRESETS } from "../../client/js/core/host.js";
import { NETCODES } from "../../client/js/core/netplay.js";
import { CAPS, schemaReason } from "./settings.js";
import { forward, SERVER_VERSION } from "./versions.js";

/** world.json's version: bump it, with a step in FORMAT_STEPS, when what it holds changes. */
export const FORMAT_VERSION = 1;

/** The steps that bring an older server's world.json forward: [n] takes it from version n to n + 1. */
export const FORMAT_STEPS = Object.freeze({});

/** How many snapshots are kept before the latest. */
export const AUTOSAVES = 5;

/** The folders and files of the worlds (in the data folder), and of each. */
export const WORLDS = "worlds";
export const WORLD_FILE = "world.json";
export const STATE = "state";
export const NOW = "now.json.gz";
export const HEROES = "heroes";
export const VISITORS = "visitors";
export const JOURNAL = "journal.log";

/** The autosave `n` (1, the newest, to AUTOSAVES)'s file. */
export const autosaveName = (n) => `auto-${n}.json.gz`;

/**
 * The backups made as it's saved, besides the autosaves (generated/world_server_plan.md §5): one an
 * hour, the last 12 kept, and one a day, the last 7. Those made before something that can't be
 * undone (a restore, a fresh start, a deletion), or by hand, are kept till they're deleted.
 */
export const LADDER = Object.freeze({ hourly: { every: 3600000, keep: 12 }, daily: { every: 86400000, keep: 7 } });

/** A backup's folder's name: when it was made (files.js stampOf), and why. */
export const BACKUP_NAME = /^(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z)-([a-z0-9-]+)$/;

/** When a backup was made, from its folder's name (or null if it isn't one's). */
export function backupWhen(name) {
    const stamp = BACKUP_NAME.exec(name)?.[1];

    return stamp ? new Date(stamp.replace(/T(\d{2})-(\d{2})-(\d{2})Z$/, "T$1:$2:$3Z")) : null;
}

/** Whose heroes a world keeps: the world's (kept), or the players' own, brought in each time. */
export const HERO_MODES = Object.freeze(["kept", "brought"]);

/** In a world that keeps them, a player's first hero there: made new, or one of theirs brought in. */
export const FIRST_HEROES = Object.freeze(["new", "bring"]);

/**
 * What a world does with its players' characters (docs/SERVER.md *Characters and worlds*), as its
 * players are told it, each as the heroes mode and the first-hero rule it's kept as (RULE_MODES):
 * - `visiting`: they bring a character of their own each time, the one on their device the
 *   master, synced as they play, and gone from the world when they leave;
 * - `copies`: each character of theirs copied in once, the copy the world's own from then on,
 *   never to leave it (nothing done in it goes back to the one on their device);
 * - `own`: characters made in the world, its own; one taken home is moved out of it for good.
 */
export const CHARACTER_RULES = Object.freeze(["visiting", "copies", "own"]);

/** Each character rule (CHARACTER_RULES) as the heroes mode and first-hero rule a world's kept with. */
export const RULE_MODES = Object.freeze({ visiting: Object.freeze({ heroes: "brought", firstHero: "new" }), copies: Object.freeze({ heroes: "kept", firstHero: "bring" }), own: Object.freeze({ heroes: "kept", firstHero: "new" }) });

/** A world's character rule (CHARACTER_RULES), from its heroes mode and first-hero rule. */
export const ruleOf = ({ heroes, firstHero }) => (heroes === "brought" ? "visiting" : firstHero === "bring" ? "copies" : "own");

/**
 * Whether a world's offline (its `state`): taken out of play by its owner or the admin for upkeep
 * (manage.js takeOffline), nobody let in till it's brought back. Its character rule's changed
 * only while nobody's in it: offline, or set aside.
 */
export const isOffline = (meta) => meta?.state === "offline";

/** Each netcode (core/netplay.js NETCODES) as the management page names it. */
export const NETCODE_WORDS = Object.freeze({
    lockstep: "Lockstep: each game holds a copy of the whole world (8 players at most)",
    replicated: "Replicated: each game is sent what's near its hero and holds no copy (8 players at most)",
});

/**
 * How a world's played with those who come into it (core/netplay.js NETCODES): lockstep, for a
 * world that doesn't say (every world, before any said).
 */
export const netcodeOf = (meta) => (typeof meta?.settings?.netcode === "string" ? meta.settings.netcode : "lockstep");

/** Each preset (core/host.js PRESETS) as the management page names it. */
export const PRESET_WORDS = Object.freeze({
    company: "Company: a company of friends' rules, as every world's have been",
    shared: "Shared: the rules of a world shared by strangers, each as it's built. So far: players fight each other only by a duel, whatever their peoples' war",
});

/** A world's preset (core/host.js PRESETS): company, for a world that doesn't say. */
export const presetOf = (meta) => (typeof meta?.settings?.preset === "string" ? meta.settings.preset : "company");

/** A world's rules, as its owner sets them (generated/world_server_plan.md §4, §10), as settings.js has a schema. */
export const WORLD_SETTINGS = Object.freeze({
    mostPlayers: { kind: "integer", min: 1, max: CAPS.mostPlayers, default: 8, about: "The most players in it at once" },
    welcomes: { kind: "integer", min: 0, max: 8, default: 2, about: "How many may be coming in at once, each sent the whole world: the rest wait their turn (0: any number)" },
    listed: { kind: "boolean", default: false, about: "Shown to anyone who asks the server what worlds it has" },
    open: { kind: "boolean", default: false, about: "Open to anyone: whoever opens the server may come in, no key or link needed (shown to them too)" },
    pauseWhenHidden: { kind: "boolean", default: true, about: "Stopped while its one player's page is hidden (never while anyone else is in it)" },
    awayAfter: { kind: "integer", min: 1, max: 120, default: 10, about: "Minutes without doing anything before a player's marked away: not counted in a fight's size, nor given a share of what falls by them (from when the world's next opened)" },
    outAfter: { kind: "integer", min: 1, max: 720, default: 30, about: "Minutes without doing anything before a player's sent out of the world, never sooner than they're marked away (from when the world's next opened)" },
    freeFollowers: { kind: "boolean", default: false, about: "Every follower, even in a crowd: with the Shared preset, don't hold players to one hired adventurer and one called creature while more than six are together, and let followers into the town's buildings (from when the world's next opened)" },
    sharedDungeons: { kind: "boolean", default: false, about: "One run of each dungeon for everyone: with the Shared preset, don't give each party a run of its own of a dungeon, a hell or the keep (from when the world's next opened)" },
    trustedMayInvite: { kind: "boolean", default: false, about: "Trusted players may give others keys" },
    debugCommands: { kind: "boolean", default: false, about: "Its owners may use the debug commands (a field battle, say)" },
    netcode: { kind: "choice", of: NETCODES, words: NETCODE_WORDS, default: "lockstep", about: "How it's played with those who come in, where the server plays each world by its own setting (its Settings, worldsPlayed; changed only while nobody's in it)" },
    preset: { kind: "choice", of: PRESETS, words: PRESET_WORDS, default: "company", about: "Its rules, set together (changed only while nobody's in it)" },
    public: { kind: "boolean", default: false, about: "Public: a world for strangers. Only with the Shared preset, on a server ready for public worlds (none is yet)" },
    trading: { kind: "boolean", default: true, about: "Players may trade with each other. Turned off, no new trade can be asked (one under way goes on to its end); shops aren't changed" },
    experimental: { kind: "boolean", default: false, about: "Experimental: said so on its card, to whoever sees it. For a world that tries what isn't finished" },
});

/** A world's settings, each it doesn't keep (one added since it was made) at its default. */
export const settingsOf = (meta) => ({ ...Object.fromEntries(Object.entries(WORLD_SETTINGS).map(([key, { default: value }]) => [key, value])), ...meta?.settings });

// A world's id: ten letters and digits (made at random); never "server", whose backups are the server's own
const ID = /^[a-z0-9]{10}$/;
const LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";

/** A new world's id, at random. */
export function newWorldId() {
    return [...randomBytes(10)].map((byte) => LETTERS[byte % LETTERS.length]).join("");
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

// A snapshot as it's kept, read back: gunzipped and decoded, and something like a world's (else
// it's taken to be spoilt)
async function readSnapshot(file) {
    return (await readSave(file)).snapshot;
}

// The same, with its text's own mark (files.js saveHash): { snapshot, hash }
async function readSave(file) {
    const text = await readGzip(file);
    const snapshot = decode(text);

    if (!isObject(snapshot) || !Number.isInteger(snapshot.version) || !isObject(snapshot.battle)) {
        throw new Error("it isn't a snapshot of a world");
    }

    return { snapshot, hash: saveHash(text) };
}

/** One world the server keeps. */
export class StoredWorld {
    #saving = Promise.resolve();

    constructor(folder, meta, writtenBy = SERVER_VERSION, storage = null) {
        /** Where it's kept, what it is (world.json, as it was last written), and the server that wrote that. */
        this.folder = folder;
        this.meta = meta;
        this.writtenBy = writtenBy;

        /**
         * What it keeps past its process, behind one interface (store.js; the scaling plan's 6D-1):
         * its players' heroes, its own state and its ledger. Everything outside this folder reads
         * and writes those through it.
         */
        this.store = storeFor(this, path.join(folder, HEROES), storage);

        /** How the server keeps it (its `storage` setting: { mode, file }), for the world's own thread to keep it the same way; null for files alone. */
        this.storage = storage;

        /** The heroes it keeps for its players: its store's characters, by their older name. */
        this.heroes = this.store.characters;

        /** What it remembers of those who've visited it, a world whose players bring their own. */
        this.visitors = new Visitors(path.join(folder, VISITORS));

        /** The last crash reports its players' games sent, for the server's admin. */
        this.crashes = new CrashReports(path.join(folder, CRASHES_FILE));

        /** The last measured runs its players' games sent (a link's ?measure=), for the server's admin. */
        this.measures = new MeasuredRuns(path.join(folder, MEASURES_FILE));

        /** Told each line its journal's given, once it's written (text): a running world's thread tells the server's log of its own (world-worker.js). */
        this.onJournal = null;
    }

    get id() {
        return this.meta.id;
    }

    #state(name) {
        return path.join(this.folder, STATE, name);
    }

    /**
     * A world's folder opened: its world.json brought forward if an older server wrote it, refused
     * if a newer one did, and any setting it hasn't (one added since: WORLD_SETTINGS) at its default.
     */
    static async open(folder, { storage = null } = {}) {
        const { formatVersion, writtenBy = null, ...meta } = await readJSON(path.join(folder, WORLD_FILE));
        const kept = forward(`The world kept in ${folder}`, meta, { found: formatVersion, current: FORMAT_VERSION, steps: FORMAT_STEPS, writtenBy });

        // (A setting added since it was last written: its default, as a server's own are filled in)
        kept.settings = { ...Object.fromEntries(Object.entries(WORLD_SETTINGS).map(([key, { default: value }]) => [key, value])), ...kept.settings };

        return new StoredWorld(folder, kept, writtenBy, storage);
    }

    /**
     * What it is, read again from its world.json: while a world runs, its thread (world-worker.js)
     * keeps it and writes it as it saves, so the supervisor reads it again once the thread's ended.
     */
    async reload() {
        const fresh = await StoredWorld.open(this.folder);

        this.meta = fresh.meta;
        this.writtenBy = fresh.writtenBy;
    }

    /**
     * Its saves as their files have them, the newest first: [{ name, text }] (each one's
     * snapshot, written out; one that can't be read left out). For a store that keeps them
     * elsewhere too, to copy them in (store.js PairedStore resync).
     */
    async savedTexts() {
        const texts = [];

        for (const name of StoredWorld.saves) {
            const text = (await exists(this.#state(name))) ? await readGzip(this.#state(name)).catch(() => null) : null;

            if (text !== null) {
                texts.push({ name, text });
            }
        }

        return texts;
    }

    /** Its saves' files' names, newest first (now, then the autosaves). */
    static get saves() {
        return [NOW, ...Array.from({ length: AUTOSAVES }, (_, k) => autosaveName(k + 1))];
    }

    /**
     * The newest of its saves that reads and passes `test` (a snapshot: true to take it), as
     * { snapshot, from }, or null if none does.
     */
    async newest(test = () => true) {
        for (const name of StoredWorld.saves) {
            const file = this.#state(name);

            if (!(await exists(file))) {
                continue;
            }

            try {
                const snapshot = await readSnapshot(file);

                if (test(snapshot)) {
                    return { snapshot, from: name };
                }
            } catch {
                // (Spoilt: the next)
            }
        }

        return null;
    }

    /** Where its backups are: the data folder's backups/<id>/. */
    get backupsFolder() {
        return path.join(path.dirname(path.dirname(this.folder)), BACKUPS, this.id);
    }

    /**
     * A copy of everything kept of it, made before something's done to it that can't be undone,
     * by hand, or on the hour and the day (LADDER): in the data folder's backups,
     * backups/<id>/<when>-<why>/ (its journal says so). It waits for the saves asked for before it,
     * so it's never copied while one's written. Returns where.
     */
    backUp(why, when = new Date()) {
        const backing = this.#saving.then(() => this.#copy(why, when));

        this.#saving = backing.catch(() => {});

        return backing;
    }

    async #copy(why, when) {
        const into = path.join(this.backupsFolder, `${stampOf(when)}-${why}`);

        await ensureFolder(this.backupsFolder);
        await cp(this.folder, into, { recursive: true });
        await this.journal(`Backed up (${why}).`, when);

        return into;
    }

    /** Its backups (besides the autosaves), newest first: [{ id (its folder's name), when, why, folder }]. */
    async backups() {
        if (!(await exists(this.backupsFolder))) {
            return [];
        }

        return (await readdir(this.backupsFolder))
            .map((name) => ({ id: name, when: backupWhen(name), why: BACKUP_NAME.exec(name)?.[2], folder: path.join(this.backupsFolder, name) }))
            .filter((backup) => backup.when)
            .sort((a, b) => b.when - a.when);
    }

    // The hourly and daily backups (LADDER): one made if the last is that long ago, the oldest past
    // those kept let go
    async #ladder(when) {
        const backups = await this.backups();

        for (const [why, { every, keep }] of Object.entries(LADDER)) {
            const rung = backups.filter((backup) => backup.why === why);

            if (!rung.length || when - rung[0].when >= every) {
                rung.unshift({ folder: await this.#copy(why, when) });
            }

            for (const old of rung.slice(keep)) {
                await rm(old.folder, { recursive: true, force: true });
            }
        }
    }

    /** world.json written again, as `meta` now is (and changes, if any). */
    async writeMeta(changes = {}) {
        Object.assign(this.meta, changes);
        await writeJSON(path.join(this.folder, WORLD_FILE), { formatVersion: FORMAT_VERSION, writtenBy: SERVER_VERSION, ...this.meta });
    }

    /**
     * The world as it now is kept (`snapshot`: core/host.js snapshot, taken between steps): the
     * latest moved down the ring and this written in its place, then world.json (its world time,
     * the versions it was saved at, when; `played`, the time it's been played in all, if it's
     * said). `why` goes in the journal (not for a war turn's: there's one a minute). Saves go one
     * at a time, in the order they're asked for; it's encoded as it's asked for, so the world
     * can go on at once. Returns when it's on the disk.
     */
    save(snapshot, options = {}) {
        return this.saveText(encode(snapshot), { worldTime: snapshot.battle?.time ?? 0, elapsed: elapsedOf(snapshot.war), versions: { snapshot: snapshot.version, war: snapshot.war?.version ?? null } }, options);
    }

    /**
     * The same, of a snapshot written out already (`text`: core/host.js snapshotText, which copies
     * nothing of the world to write it), with what world.json says of it (`about`: { worldTime,
     * elapsed, versions: { snapshot, war } }, as the world stood when it was written).
     */
    saveText(text, about, { why = "saved", played = null, when = () => new Date() } = {}) {
        const saving = this.#saving.then(() => this.#write(text, about, { why, played, when }));

        this.#saving = saving.catch(() => {});

        return saving;
    }

    async #write(text, { worldTime, elapsed, versions }, { why, played, when }) {
        await ensureFolder(path.join(this.folder, STATE));

        for (let n = AUTOSAVES - 1; n >= 1; n--) {
            if (await exists(this.#state(autosaveName(n)))) {
                await rename(this.#state(autosaveName(n)), this.#state(autosaveName(n + 1)));
            }
        }

        if (await exists(this.#state(NOW))) {
            await rename(this.#state(NOW), this.#state(autosaveName(1)));
        }

        await writeGzip(this.#state(NOW), text);

        const at = when();

        await this.writeMeta({
            worldTime,
            elapsed,
            versions,
            savedAt: at.toISOString(),
            ...(played === null ? {} : { played }),
        });

        if (why !== "turn") {
            await this.journal(`Saved (${why}).`, at);
        }

        await this.#ladder(at);
    }

    /**
     * The latest snapshot of it that reads: { snapshot, from (its file's name), passed (those
     * newer that didn't read: [{ name, reason }]), hash (its text's own mark: files.js saveHash) },
     * the journal told if it wasn't the latest;
     * or { snapshot: null } if it's never been saved (a new world, made from its seed). Throws if
     * it's been saved but none reads (generated/world_server_plan.md §5.1: its owner's offered a
     * fresh start from the seed).
     */
    async load({ when = () => new Date() } = {}) {
        const passed = [];

        for (const name of StoredWorld.saves) {
            const file = this.#state(name);

            if (!(await exists(file))) {
                continue;
            }

            try {
                const { snapshot, hash } = await readSave(file);

                if (passed.length) {
                    await this.journal(`${passed.map(({ name: each, reason }) => `${each} couldn't be read (${reason})`).join("; ")}: carried on from ${name}.`, when());
                }

                // (And which save it is, by its text's own mark: what its ledger knows it by, ledgering.js)
                return { snapshot, from: name, passed, hash };
            } catch (error) {
                passed.push({ name, reason: error.message });
            }
        }

        if (passed.length) {
            await this.journal(`None of its saves could be read: ${passed.map(({ name, reason }) => `${name} (${reason})`).join("; ")}.`, when());

            throw new Error(`None of world ${this.id}'s saves could be read: ${passed.map(({ name, reason }) => `${name} (${reason})`).join("; ")}.`);
        }

        return { snapshot: null, from: null, passed };
    }

    /**
     * A line in its journal written before this returns (and told to nobody else), for the one
     * time there's no after: a world's thread stopping itself (server/world-worker.js, a trade
     * that couldn't be kept). Never throws.
     */
    journalNow(text, when = new Date()) {
        try {
            mkdirSync(this.folder, { recursive: true });
            appendFileSync(path.join(this.folder, JOURNAL), `${when.toISOString()} ${text}\n`, { mode: FILE_MODE });
        } catch {
            // (Nowhere to say it: it stops all the same)
        }
    }

    /** A line in its journal (when it was, then what). */
    async journal(text, when = new Date()) {
        await ensureFolder(this.folder);
        await appendFile(path.join(this.folder, JOURNAL), `${when.toISOString()} ${text}\n`, { mode: FILE_MODE });

        try {
            this.onJournal?.(text);
        } catch {
            // (Whoever's told of it couldn't take it: the journal has it all the same)
        }
    }
}

/** The worlds the server keeps (in its data folder's worlds/). */
export class WorldStore {
    /**
     * @param {string} root - The data folder.
     * @param {{ storage?: () => (string | null) }} how - How its worlds are kept, asked as each
     *   is opened: the server's `storage` setting ("files", "both" or "sqlite": store.js).
     */
    constructor(root, { storage = () => null } = {}) {
        this.folder = path.join(root, WORLDS);
        this.root = root;
        this.storage = storage;
    }

    // How a world opened now is kept: { mode, file (the server's database) }, or null for files alone
    #storage() {
        const mode = this.storage();

        return mode && mode !== "files" ? { mode, file: path.join(this.root, DATABASE_FILE) } : null;
    }

    // A world opened by the server itself (never by its own thread): its files copied into the
    // database beside them, afresh in "both", where the files are what's right; in "sqlite", once
    async #opened(world) {
        // (First, its files made sure of what its ledger kept: a trade's two heroes are in the
        // database before they're in their files, and copying the files in afresh would lose them)
        try {
            const righted = await world.store.settle();

            if (righted.length) {
                await world.journal(`${righted.length === 1 ? "A hero's file was" : `${righted.length} heroes' files were`} brought up to what the ledger kept of ${righted.length === 1 ? "its" : "their"} last trade: the server stopped before ${righted.length === 1 ? "it was" : "they were"} written.`).catch(() => {});
            }
        } catch (error) {
            // (Not made sure of: the database is left as it is, with what only it may have, and the journal told)
            await world.journal(`Its files couldn't be made sure of what its ledger kept (${error.message}): the database was left as it is.`).catch(() => {});

            return world;
        }

        if (world.store.kind === "both" || (world.store.kind === "sqlite" && !world.store.seeded)) {
            await world.store.resync();
        }

        return world;
    }

    #folderOf(id) {
        if (typeof id !== "string" || !ID.test(id)) {
            throw new Error(`Not a world's id: ${JSON.stringify(id)}`);
        }

        return path.join(this.folder, id);
    }

    /**
     * A new world kept: its name, description, seed and home people (`race`), who made it (a
     * player's id, if one did), whose heroes it keeps (HERO_MODES), a kept world's first heroes
     * (FIRST_HEROES), and its settings (WORLD_SETTINGS: those not given, their defaults); `maker`,
     * the player id of whoever made it with no creator key (the server's anyoneMakes: counted
     * against its madeEach and madeMost). Refused, with the reason, if any of it can't be. Not yet
     * saved: it's made from its seed when it's first played.
     */
    async create({ name, description = "", seed, race, creator = null, maker = null, heroes = "kept", firstHero = "new", settings = {} }, { id = newWorldId(), when = new Date() } = {}) {
        const reasons = [
            typeof name === "string" && name.trim() && name.trim().length <= 60 ? null : "A world needs a name, of 60 characters at most.",
            typeof description === "string" && description.length <= 500 ? null : "A world's description is 500 characters at most.",
            Number.isSafeInteger(seed) && seed >= 0 ? null : `A world's seed is a whole number, not ${JSON.stringify(seed)}.`,
            RACE[race] ? null : `There's no people called ${JSON.stringify(race)}.`,
            HERO_MODES.includes(heroes) ? null : `Heroes are kept or brought in, not ${JSON.stringify(heroes)}.`,
            FIRST_HEROES.includes(firstHero) ? null : `A first hero is made new or brought in, not ${JSON.stringify(firstHero)}.`,
            ...(isObject(settings) ? Object.entries(settings).map(([key, value]) => schemaReason(WORLD_SETTINGS, key, value)) : ["A world's settings are an object."]),
        ].filter(Boolean);

        if (reasons.length) {
            throw new Error(reasons.join(" "));
        }

        const folder = this.#folderOf(id);

        if (await exists(folder)) {
            throw new Error(`There's a world ${id} already.`);
        }

        const defaults = Object.fromEntries(Object.entries(WORLD_SETTINGS).map(([key, { default: value }]) => [key, value]));
        const world = new StoredWorld(folder, {
            id,
            name: name.trim(),
            description,
            seed,
            race,
            created: when.toISOString(),
            creator,
            ...(maker ? { maker } : {}),
            heroes,
            firstHero,
            settings: { ...defaults, ...settings },
            played: 0,
            worldTime: 0,
            elapsed: 0,
            versions: null,
            savedAt: null,
        }, SERVER_VERSION, this.#storage());

        await ensureFolder(folder);
        await world.writeMeta();
        await this.#opened(world);
        await world.journal(`Made${creator ? ` by ${creator}` : ""}: "${world.meta.name}", seed ${seed}, home people ${RACE[race].name}.`, when);

        return world;
    }

    /** The ids of the worlds kept. */
    async ids() {
        if (!(await exists(this.folder))) {
            return [];
        }

        return (await readdir(this.folder)).filter((name) => ID.test(name)).sort();
    }

    /** A world kept (StoredWorld.open: refused if a newer server wrote it). */
    async open(id) {
        return this.#opened(await StoredWorld.open(this.#folderOf(id), { storage: this.#storage() }));
    }
}
