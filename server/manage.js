// What a world's owners, and the server's admin, can do besides letting people in (generated/
// world_server_plan.md §10, §12.1): what the management page shows and the API it calls does.
//
// - A world: what it is and how it is, in words; its settings changed (its heroes mode too, while
//   nobody's in it); started, set aside, saved; its players sent out, banned, given another part or
//   a new ticket; its backups listed, made, restored; exported; deleted (its name typed); the crash
//   reports its players' games sent, kept, shown to the server's admin and cleared; and the
//   measured runs they sent (a link's ?measure=), the same.
// - The server: where it can be reached (the Wi-Fi, and the internet with its certificate: one of
//   the owner's own, or a free one it gets and renews itself, certify.js), its settings, how many worlds it may run, creator keys, what's happened (the server's journal, and
//   each world's), and how it's keeping up.
//
// - The whole server as one archive (storage/archive.js): made (every world going saved first);
//   read, to say what's in it; restored, in place of everything here (on a server with no worlds
//   of its own), or its worlds brought in one by one as new worlds.
//
// Everything that changes a world it can't change while it runs (its heroes mode, a restore) sets
// it aside first, or is refused; whatever can't be undone is backed up before it's done.

import { FRONTS } from "./guards.js";
import { randomBytes } from "node:crypto";
import { appendFile, cp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { gunzipSync, gzip } from "node:zlib";
import { exportOfKept, fileOf } from "../client/js/app/character-file.js";
import { addressOf, inviteLink } from "../client/js/app/invites.js";
import { dayOf, elapsedOf, HOUR, timeOfDay } from "../client/js/core/daytime.js";
import { decode } from "../client/js/core/wire.js";
import { isGuid } from "../client/js/core/guid.js";
import { SNAPSHOT_STEPS, SNAPSHOT_VERSION } from "../client/js/core/host.js";
import { NET_VERSION } from "../client/js/core/netplay.js";
import { RACE } from "../client/js/core/worldplan/plan.js";
import { isRole } from "./access/world.js";
import { ROUTES, routeWords } from "./certify.js";
import { CHART_POINTS } from "./history.js";
import { DNS_HOSTS } from "./net/dns-hosts.js";
import { recommendation, WORLD_MEMORY } from "./registry.js";
import { bringForward, freshStart, importSolo } from "./reopen.js";
import { ARCHIVE_LIMIT, archiveFolder, ArchiveError, readArchive, stageRestore, worldBundle, worldIds, worldsIn } from "./storage/archive.js";
import { reportOf } from "./storage/crashes.js";
import { runOf } from "./storage/measures.js";
import { ensureFolder, exists, FILE_MODE, readGzip, readJSON, saveHash, SERVER_JOURNAL, stampOf, writeGzip } from "./storage/files.js";
import { Ledgering } from "./ledgering.js";
import { LAYOUT_VERSION } from "./storage/folder.js";
import { conditionOf, GATE_A, gateA, gateB } from "./access/gate.js";
import { CriticalRunner, criticalText } from "./criticaltests.js";
import { PerformanceRunner } from "./performance.js";
import { reportText } from "./report.js";
import { SERVER_PACK, ServerTestRunner } from "./servertests.js";
import { schemaReason } from "./storage/settings.js";
import { NewerDataError, SERVER_VERSION } from "./storage/versions.js";
import { BACKUP_NAME, CHARACTER_RULES, FIRST_HEROES, HERO_MODES, HEROES, isOffline, JOURNAL, netcodeOf, NOW, presetOf, RULE_MODES, ruleOf, settingsOf, STATE, StoredWorld, VISITORS, WORLD_FILE, WORLD_SETTINGS } from "./storage/worlds.js";

/** The server's own journal (in its data folder): what's done to the server, not to one world. */
export { SERVER_JOURNAL };

/** An export's (and a downloaded backup's) format: a world, its latest snapshot and its kept heroes, as one gzipped JSON file. */
export const EXPORT_FORMAT = "pellagos.world.1";

/** How big a world's file may be to be brought in (bytes: as sent, gzipped; and once unpacked). */
export const IMPORT_LIMIT = 64 * 1024 * 1024;
export const IMPORT_UNPACKED = 512 * 1024 * 1024;

/**
 * A character and their world sent to be brought to the server ("Bring my world to the
 * server": bringSolo): its format, and how big it may be (bytes, as sent, gzipped or not).
 */
export const BRING_FORMAT = "pellagos.bring.1";
export const BRING_LIMIT = 16 * 1024 * 1024;

/** How long an archive read to be restored or brought in from is kept for it (ms), and how many at once. */
export const ARCHIVE_KEPT = 30 * 60000;
const ARCHIVES_AT_ONCE = 2;

export { ARCHIVE_LIMIT };

/** How much of the journals the Activity section's shown (lines). */
export const ACTIVITY_LINES = 300;

/** A step slower than this (ms, at the 99th percentile) makes a world "slow" (§10 Health). */
export const SLOW_STEP = 50;

/**
 * How much notice (seconds) those in a world are given before its server's keeper stops it
 * (stopSoon: generated/multiplayer_scaling_plan.md 2-7). No one in a world can stop it for
 * everyone; the keeper can, and says so first.
 */
export const STOP_NOTICE = 60;

/**
 * The server's restart with notice (drain: generated/multiplayer_scaling_plan.md 6C-3). How many
 * minutes' notice a restart it's set to take is given (`restart`), an urgent one (`urgent`), and
 * the most that can be asked; how long before the end (seconds) everyone in is told again
 * (`marks`: so they're told as it starts, at 5 minutes, at 1 minute and at 10 seconds); from how
 * long before it (seconds) nobody new is let in (`shut`), so no one comes in only to be sent out;
 * and how long its worlds stand stopped ("restarting") before the links are closed (`settle`,
 * ms), for each game to hear it.
 */
export const DRAIN = Object.freeze({ restart: 15, urgent: 5, most: 60, marks: Object.freeze([300, 60, 10]), shut: 60, settle: 400 });

/** Why the server's draining (core/netplay.js NOTICES), as its journal says it. */
const DRAIN_WORDS = Object.freeze({ restart: "to restart", update: "to install a new version" });

// "15 minutes' notice", "1 minute's notice", "30 seconds' notice", "no notice"
const noticeWords = (seconds) => {
    const [n, unit] = seconds >= 60 ? [Math.round(seconds / 60), "minute"] : [seconds, "second"];

    return n ? `${n} ${unit}${n === 1 ? "'s" : "s'"} notice` : "no notice";
};

const gzipped = promisify(gzip);
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** A refusal of something asked of the management API: its HTTP status, a code, and what to say. */
export class Refused extends Error {
    constructor(status, error, message) {
        super(message);
        Object.assign(this, { status, error });
    }
}

// Refused: not a world's file (why, if it can be said)
const notAWorld = (why) => new Refused(400, "not-a-world", `That isn't a world exported from a Pellagos server${why ? `: ${why}` : ""}.`);

// How much a folder holds (bytes), everything in it
async function sizeOf(folder) {
    let size = 0;

    for (const entry of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
        const file = path.join(folder, entry.name);

        size += entry.isDirectory() ? await sizeOf(file) : ((await stat(file).catch(() => null))?.size ?? 0);
    }

    return size;
}

/** The world's day (1 the first) and the time of day ("14:05"), when it's been going `elapsed` ms. */
export function clockOf(elapsed = 0) {
    const time = timeOfDay(elapsed);
    const hours = Math.floor(time / HOUR);
    const minutes = Math.floor(((time % HOUR) / HOUR) * 60);

    return { day: dayOf(elapsed) + 1, hour: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}` };
}

// "3 players", "1 player", "nobody"
const count = (n, one, many = `${one}s`) => (n ? `${n} ${n === 1 ? one : many}` : `no ${many}`);

/** Each character rule (storage/worlds.js CHARACTER_RULES), as the journals say it. */
export const RULE_WORDS = Object.freeze({ visiting: "visiting, each player's own synced as they play", copies: "a copy of each character, once, the world's own", own: "made in the world, its own" });

export class Management {
    /** @param {object} server - The world server (world-server.js WorldServer). */
    constructor(server) {
        this.server = server;

        /** When it started (ms), and the most memory any world's used here (bytes: for the recommendation). */
        this.started = Date.now();
        this.largest = 0;

        /** The worlds being stopped with notice (stopSoon), by id: { at (ms), timer }. */
        this.stops = new Map();

        /** The server's restart with notice, if one's counting down (drain): { why, by, began, at (ms), minutes, shut, ending, timers, done }. */
        this.draining = null;

        /** Archives read, to be restored or brought in from: id → { archive, at }. */
        this.archives = new Map();

        /** The server's own tests (servertests.js), played from the admin page's Server tests: each in a process of its own, its result kept (storage/servertests.js). */
        this.serverTests = new ServerTestRunner({ look: () => this.#look(), kept: this.server.root, store: { add: (result) => this.server.serverTestResults?.add(result) } });

        /** The performance tests (performance.js), played from the admin page's Performance: the soak as asked for there, in a process of its own, each run kept whole (storage/performance.js). */
        this.performance = new PerformanceRunner({ look: () => this.#look(), store: { add: (run) => this.server.performanceRuns?.add(run) } });

        /** Capture Critical Testing Data (criticaltests.js): the runs development's waiting on, each played by its own runner above, one after another; the last capture kept (storage/critical.js). */
        this.critical = new CriticalRunner({ serverTests: this.serverTests, performance: this.performance, store: { write: (capture) => this.server.criticalCaptures?.write(capture) } });
    }

    #world(id) {
        const stored = this.server.worlds.get(id);

        if (!stored) {
            throw new Refused(404, "no-world", "There's no world here by that name.");
        }

        return stored;
    }

    #going(id) {
        return Boolean(this.server.registry.entries.get(id)?.thread);
    }

    /** A line in the server's own journal. */
    async journal(text, when = new Date()) {
        await ensureFolder(this.server.root);
        await appendFile(path.join(this.server.root, SERVER_JOURNAL), `${when.toISOString()} ${text}\n`, { mode: FILE_MODE });
        // (And in the structured log, scrubbed of anything shaped like a key or a whole address: log.js)
        this.server.log?.event("journal", { text });
    }

    // ---- A world

    /** How a world is, in words (§10): "Running: 3 players, day 4, 14:00", "Set aside: saved, using nothing"... */
    wordsOf(id) {
        const { life, state, position } = this.server.registry.lifeOf(id);
        const meta = this.server.metaOf(id);
        const { day, hour } = clockOf(state?.elapsed ?? meta.elapsed ?? 0);
        const players = state?.players.filter((one) => one.id).length ?? 0;

        if (isOffline(meta) && !["running", "empty", "stopping", "loading"].includes(life)) {
            return "Offline: nobody may come in till it's brought back online.";
        }

        switch (life) {
            case "waiting":
                return `Waiting its turn to open (${position === 1 ? "next" : `number ${position}`}): as many worlds are running as the server's set to run.`;
            case "loading":
                return "Opening.";
            case "running":
                return state?.running ? `Running: ${count(players, "player")}, day ${day}, ${hour}.` : `Stopped while its ${count(players, "player")} ${players === 1 ? "is" : "are"} away or loading: day ${day}, ${hour}.`;
            case "empty":
                return `Empty: its clock stopped at day ${day}, ${hour}. It's set aside if nobody comes in within ${count(this.server.settings.get("setAsideMinutes"), "minute")}.`;
            case "stopping":
                return "Saving, then set aside.";
            default:
                return meta.savedAt ? `Set aside: saved at day ${day}, ${hour}, using nothing till someone comes in.` : "Never played: made from its seed when someone first comes in.";
        }
    }

    /** All a world's owner is shown of it (the Worlds section's card). */
    async details(id) {
        const stored = this.#world(id);
        const { meta } = stored;
        const { life, state, position } = this.server.registry.lifeOf(id);
        const elapsed = state?.elapsed ?? meta.elapsed ?? 0;

        return {
            id,
            name: meta.name,
            description: meta.description,
            race: meta.race,
            people: RACE[meta.race]?.name ?? meta.race,
            seed: meta.seed,
            created: meta.created,
            creator: meta.creator,
            heroes: meta.heroes,
            firstHero: meta.firstHero,
            characters: ruleOf(meta),
            offline: isOffline(meta),
            settings: settingsOf(meta),
            // (How it's played here, whatever its own setting says: world-server.js playedAs)
            playedAs: this.server.playedAs(meta),
            played: state?.played ?? meta.played ?? 0,
            elapsed,
            ...clockOf(elapsed),
            savedAt: meta.savedAt,
            life,
            position,
            words: this.wordsOf(id),
            players: (state?.players ?? []).filter((one) => one.id).map(({ player, name, away, linked, ready, hidden, nanny }) => ({ player, name, away, linked, ready, hidden, nanny: nanny === true })),
            size: await sizeOf(stored.folder),
        };
    }

    /** Every world, most recently played first. */
    async worlds() {
        const all = await Promise.all([...this.server.worlds.keys()].map((id) => this.details(id)));

        return all.sort((a, b) => String(b.savedAt ?? b.created).localeCompare(String(a.savedAt ?? a.created)));
    }

    /**
     * A world's name, description, character rule (`characters`: storage/worlds.js CHARACTER_RULES,
     * kept as the heroes mode and first-hero rule it stands for; or those, as they are), or
     * settings changed (`changes`: those to change). Each's checked first: refused, with the
     * reasons, and nothing changed if any can't be. Its character rule changes only while nobody's
     * in it (offline, or set aside: its thread isn't holding the old). A running world's thread is
     * told the rest at once.
     */
    async change(id, given, { by = null } = {}) {
        const stored = this.#world(id);
        const { characters, ...rest } = given;

        if (characters !== undefined && !CHARACTER_RULES.includes(characters)) {
            throw new Refused(400, "bad-request", `A world's characters are ${CHARACTER_RULES.join(", ")}, not ${JSON.stringify(characters)}.`);
        }

        const changes = characters === undefined ? rest : { ...rest, ...RULE_MODES[characters] };
        const { name, description, heroes, firstHero, settings } = changes;
        const reasons = [
            name === undefined || (typeof name === "string" && name.trim() && name.trim().length <= 60) ? null : "A world needs a name, of 60 characters at most.",
            description === undefined || (typeof description === "string" && description.length <= 500) ? null : "A world's description is 500 characters at most.",
            heroes === undefined || HERO_MODES.includes(heroes) ? null : `Heroes are kept or brought in, not ${JSON.stringify(heroes)}.`,
            firstHero === undefined || FIRST_HEROES.includes(firstHero) ? null : `A first hero is made new or brought in, not ${JSON.stringify(firstHero)}.`,
            ...(settings === undefined ? [] : settings !== null && typeof settings === "object" && !Array.isArray(settings) ? Object.entries(settings).map(([key, value]) => schemaReason(WORLD_SETTINGS, key, value)) : ["A world's settings are an object."]),
            // (No more players than the server lets a world take, unless that's what it has already)
            settings?.mostPlayers === stored.meta.settings.mostPlayers ? null : this.server.overCeiling(settings, stored.meta.settings),
            // (Public only by the shared preset, on a server ready for public worlds)
            // (and keeping its players' own heroes: so asked of a change to those as of one to its settings)
            settings === undefined && heroes === undefined && firstHero === undefined ? null : this.server.notPublic(settings ?? {}, stored.meta.settings, { heroes: heroes ?? stored.meta.heroes, firstHero: firstHero ?? stored.meta.firstHero }),
            ...Object.keys(changes)
                .filter((key) => !["name", "description", "heroes", "firstHero", "settings"].includes(key))
                .map((key) => `A world has nothing called "${key}" to change.`),
        ].filter(Boolean);

        if (reasons.length) {
            throw new Refused(400, "bad-request", reasons.join(" "));
        }

        const modes = (heroes !== undefined && heroes !== stored.meta.heroes) || (firstHero !== undefined && firstHero !== stored.meta.firstHero);

        if (modes && this.#going(id)) {
            throw new Refused(409, "running", "Take the world offline first (or set it aside): what it does with its players' characters changes only while nobody's in it.");
        }

        // (How it's played, as its characters: its players' games are each playing it the old way)
        if (settings?.netcode !== undefined && settings.netcode !== netcodeOf(stored.meta) && this.#going(id)) {
            throw new Refused(409, "running", "Take the world offline first (or set it aside): how it's played changes only while nobody's in it.");
        }

        // (Its preset, as how it's played: it sets rules that change only while a world's empty,
        // a dungeon for each party and whose a foe's spoils are, and a kept world takes its
        // preset's rules as it's opened)
        if (settings?.preset !== undefined && settings.preset !== presetOf(stored.meta) && this.#going(id)) {
            throw new Refused(409, "running", "Take the world offline first (or set it aside): its preset changes only while nobody's in it.");
        }

        const meta = {
            ...(name === undefined ? {} : { name: name.trim() }),
            ...(description === undefined ? {} : { description }),
            ...(heroes === undefined ? {} : { heroes }),
            ...(firstHero === undefined ? {} : { firstHero }),
            ...(settings === undefined ? {} : { settings: { ...stored.meta.settings, ...settings } }),
        };

        await stored.writeMeta(meta);
        this.server.registry.entries.get(id)?.thread?.meta(meta);

        // (Made public, or no longer: who's kept to the quick chat's phrases there may change, access/nanny.js)
        if (settings !== undefined && Object.hasOwn(settings ?? {}, "public")) {
            this.server.play?.renanny();
        }

        // (Opened to anyone: its door made now, so it's among its keys at once)
        if (settings?.open === true) {
            await this.server.access.openDoor(id, { by });
        }

        const what = [name !== undefined && `named "${meta.name}"`, description !== undefined && "described anew", modes && `its characters: ${RULE_WORDS[ruleOf(stored.meta)]}`, settings && `its settings (${Object.entries(settings).map(([key, value]) => `${key} ${value}`).join(", ")})`].filter(Boolean);

        await stored.journal(`Changed${by ? ` by ${by}` : ""}: ${what.join("; ")}.`);

        return this.details(id);
    }

    /**
     * A world's invite link (app/invites.js): its players' key (made if it hasn't one that works),
     * on the game's page at the server's own address: its internet address if it has one, so it
     * works anywhere; else its Wi-Fi's (WorldServer invitePage). Or `replace`d: a new players' key,
     * the old links letting nobody else in, those who came by them kept (access/index.js
     * replaceInvite). Returns { link, key, page, everywhere (whether it works beyond the Wi-Fi),
     * open (whether anyone may come in without it, too) }.
     */
    async invite(id, { replace = false, by = null } = {}) {
        const { meta } = this.#world(id);
        const { access } = this.server;
        const made = replace ? await access.replaceInvite(id, { by }) : await access.inviteKey(id, { by });

        if (made.reason) {
            throw new Refused(409, "keys", `${made.reason} (under its Keys)`);
        }

        const { page, everywhere } = this.server.invitePage();
        const link = inviteLink(page, { address: addressOf(page), id: this.server.identity.id, world: id, key: made.key });

        if (replace) {
            await this.#world(id).journal(`Its invite link replaced${by ? ` by ${by}` : ""}: the old one lets nobody else in.`);
        }

        return { link, key: made.key, page, everywhere, open: meta.settings.open === true };
    }

    /** A world started (opened, as if someone were coming in): it's set aside again if nobody comes. Returns its details once it's open, or waiting. */
    async start(id) {
        this.#world(id);

        const opening = this.server.registry.enter(id);

        if (this.server.registry.lifeOf(id).life !== "waiting") {
            await opening.catch((error) => {
                throw new Refused(409, "broken", `It couldn't be opened: ${error.message}`);
            });
        } else {
            opening.catch(() => {});
        }

        return this.details(id);
    }

    /** A world set aside now: everyone in it sent out ("set-aside"), saved, its thread ended. */
    async setAside(id, why = "set aside") {
        this.#world(id);
        this.server.closePlaces((place) => place.world === id, "set-aside");

        const { ok } = await this.server.registry.setAside(id, why);

        if (!ok) {
            throw new Refused(500, "unsaved", "It was set aside, but its last save didn't reach the disk: its journal says why.");
        }

        return this.details(id);
    }

    /**
     * A world stopped with notice (STOP_NOTICE; the plan's 2-7): everyone in it told now that it's
     * to be stopped (`seconds` from now: a "stopping", core/netplay.js), and then it's set aside,
     * saved, as setAside does. Refused if it isn't going. Asked again while it's counting down,
     * nothing more is done. Returns its details, with `stopping`: the seconds left.
     */
    async stopSoon(id, { by = null, seconds = STOP_NOTICE } = {}) {
        this.#world(id);

        const thread = this.server.registry.entries.get(id)?.thread;

        if (!thread) {
            throw new Refused(409, "not-going", "The world isn't going: there's no one in it to give notice to.");
        }

        if (!this.stops.has(id)) {
            const timer = setTimeout(() => {
                this.stops.delete(id);

                // (Set aside meanwhile, or gone: nothing left to stop)
                if (this.#going(id)) {
                    this.setAside(id, `stopped${by ? ` by ${by}` : ""} after ${seconds} seconds' notice`).catch((error) => this.journal(`World ${id} couldn't be stopped after its notice: ${error.message}`));
                }
            }, seconds * 1000);

            timer.unref?.();
            this.stops.set(id, { at: Date.now() + seconds * 1000, timer });
            thread.stopping(seconds);
        }

        return { ...(await this.details(id)), stopping: Math.max(0, Math.ceil((this.stops.get(id).at - Date.now()) / 1000)) };
    }

    /** Every notice of stopping let go of (the server's closing: world-server.js close). */
    forgetStops() {
        for (const { timer } of this.stops.values()) {
            clearTimeout(timer);
        }

        this.stops.clear();
    }

    // How the live server is now, for a test's result (servertests.js): who's in, its worlds' slowest steps, its memory, the machine's load
    #look() {
        const going = this.server.registry.going;

        return {
            players: this.playersIn(),
            worlds: going.length,
            p99: Math.max(0, ...going.map((entry) => entry.thread?.state?.steps?.p99 ?? 0)),
            rss: process.memoryUsage().rss,
            load: os.loadavg()[0],
        };
    }

    /**
     * The server's tests begun (`tests`: their ids; or, `pack`, the pack in series): refused if
     * one's going, if any isn't a test, or if players are in and it wasn't `confirmed` (the page
     * asks first: a test takes the processors their worlds are stepped with). Returns the
     * runner's status.
     */
    startServerTests({ tests = [], pack = false, confirmed = false, by = null } = {}) {
        const playing = this.playersIn();

        if (playing && !confirmed) {
            throw new Refused(409, "players-in", `${playing === 1 ? "A player is" : `${playing} players are`} in: a test takes the processors their worlds are stepped with. Confirm to run it anyway.`);
        }

        // (One test of either kind at a time: each wants the processors to itself)
        if (this.performance.state || this.critical.state) {
            throw new Refused(409, "servertests", `${this.critical.state ? "The critical tests are" : "A performance test is"} going: one at a time.`);
        }

        try {
            return this.serverTests.start(pack ? SERVER_PACK : tests, { by, pack: Boolean(pack) });
        } catch (error) {
            throw new Refused(409, "servertests", error.message);
        }
    }

    /**
     * A performance test begun (`options`: performance.js performanceOptions): refused if one's
     * going or a server test is, if what's asked isn't a run, or if players are in and it wasn't
     * `confirmed` (as the server's tests are). Returns the runner's status.
     */
    startPerformance({ options = {}, confirmed = false, by = null } = {}) {
        const playing = this.playersIn();

        if (playing && !confirmed) {
            throw new Refused(409, "players-in", `${playing === 1 ? "A player is" : `${playing} players are`} in: a test takes the processors their worlds are stepped with. Confirm to run it anyway.`);
        }

        if (this.serverTests.state || this.critical.state) {
            throw new Refused(409, "performance", `${this.critical.state ? "The critical tests are" : "A server test is"} going: one at a time.`);
        }

        try {
            return this.performance.start(options, { by });
        } catch (error) {
            throw new Refused(409, "performance", error.message);
        }
    }

    /**
     * The critical tests begun (criticaltests.js: every run development's waiting on, one after
     * another): refused if a test of any kind is going, if nothing's listed, or if players are in
     * and it wasn't `confirmed`. Journalled. Returns the runner's status.
     */
    async startCritical({ confirmed = false, by = null } = {}) {
        const playing = this.playersIn();

        if (playing && !confirmed) {
            throw new Refused(409, "players-in", `${playing === 1 ? "A player is" : `${playing} players are`} in: a test takes the processors their worlds are stepped with. Confirm to run it anyway.`);
        }

        let status;

        try {
            status = this.critical.start({ by });
        } catch (error) {
            throw new Refused(409, "critical", error.message);
        }

        await this.journal(`The critical tests begun${by ? ` by ${by}` : ""}: ${status.entries.map(({ id }) => id).join(", ")}.`);

        return status;
    }

    /** The critical tests as the page shows them: the list, what's going, who's in, and the last capture. */
    async criticalState() {
        return { ...this.critical.status(), playersIn: this.playersIn(), testing: Boolean(this.serverTests.state || this.performance.state) && !this.critical.state, last: (await this.server.criticalCaptures?.read()) ?? null };
    }

    /** The last capture as one text to paste (criticaltests.js criticalText): { text }. */
    async criticalReport() {
        const { server } = this;
        const capture = (await server.criticalCaptures?.read()) ?? null;
        const results = new Map();
        const runs = new Map();

        for (const one of capture?.entries ?? []) {
            if (one.result && one.kind === "test") {
                results.set(one.result, await server.serverTestResults.get(one.result));
            } else if (one.result) {
                runs.set(one.result, await server.performanceRuns.get(one.result));
            }
        }

        return { text: criticalText({ capture, entries: this.critical.entries, result: (id) => results.get(id) ?? null, run: (id) => runs.get(id) ?? null, version: SERVER_VERSION }) };
    }

    // ---- The server's restart with notice (the plan's 6C-3)

    /** Players in any world now. */
    playersIn() {
        return [...this.server.registry.entries.values()].reduce((sum, entry) => sum + (entry.thread?.state?.present ?? 0), 0);
    }

    /**
     * How the server's restart stands, for the page: { can (whether it can start itself again: run
     * by its launcher), playersIn, minutes ({ restart, urgent, most }: DRAIN's), draining (null, or
     * { why, by, began, at (ISO), minutes, seconds (left), shut (nobody new let in now), ending }) }.
     */
    drainState(now = Date.now()) {
        const draining = this.draining;

        return {
            can: Boolean(this.server.restarts && this.server.onRestart),
            playersIn: this.playersIn(),
            minutes: { restart: DRAIN.restart, urgent: DRAIN.urgent, most: DRAIN.most },
            draining: draining && {
                why: draining.why,
                by: draining.by,
                began: new Date(draining.began).toISOString(),
                at: new Date(draining.at).toISOString(),
                minutes: draining.minutes,
                seconds: Math.max(0, Math.ceil((draining.at - now) / 1000)),
                shut: draining.shut,
                ending: draining.ending,
            },
        };
    }

    // Everyone in every world going told the server's to restart so many seconds from now (or, null, that it won't)
    #notice(seconds, why) {
        for (const { thread } of this.server.registry.going) {
            thread?.notice?.(seconds, why);
        }
    }

    /**
     * The server drained, to restart (`why` "restart") or for a new version (`why` "update"),
     * with `minutes` of notice (DRAIN; none, 0, with nobody to tell): everyone in every world told
     * now, and again at DRAIN.marks; nobody new let in from DRAIN.shut before the end ("server-restarting");
     * then every world stopped as it stands (its pause "restarting"), each player's link closed
     * saying "server-restarting" (their games come back by themselves: client/js/app/rejoin.js
     * RESTART), and the server saves every world and stops to be started again by its launcher
     * (launch.js RESTART). `restart` false, it's left there, stopped and empty, for whoever asked
     * to carry on (the updater: its install, then the restart). Refused if one's counting down, or
     * (to restart) if this server can't start itself again. Returns drainState(); what's counting
     * down has `done`, a promise: true once it's drained, false if it was called off (cancelDrain).
     */
    async drain({ minutes = DRAIN.restart, why = "restart", by = null, restart = true } = {}) {
        if (this.draining) {
            throw new Refused(409, "draining", `The server's already giving notice ${DRAIN_WORDS[this.draining.why]}.`);
        }

        if (!Number.isFinite(minutes) || minutes < 0 || minutes > DRAIN.most) {
            throw new Refused(400, "bad-request", `The notice is from 0 to ${DRAIN.most} minutes.`);
        }

        if (!Object.hasOwn(DRAIN_WORDS, why)) {
            throw new Refused(400, "bad-request", "That isn't a reason this server gives notice for.");
        }

        if (restart && !(this.server.restarts && this.server.onRestart)) {
            throw new Refused(409, "no-launcher", "This server wasn't started by its launcher, so it can't start itself again: stop it and start it by hand.");
        }

        const seconds = Math.round(minutes * 60);
        const began = Date.now();
        const draining = { why, by, began, at: began + seconds * 1000, minutes, shut: seconds <= DRAIN.shut, ending: false, restart, timers: [], done: null, settle: null };
        const after = (ms, what) => {
            const timer = setTimeout(what, Math.max(0, ms));

            timer.unref?.();
            draining.timers.push(timer);
        };

        draining.done = new Promise((resolve) => (draining.settle = resolve));
        this.draining = draining;
        await this.journal(`The server gives ${noticeWords(seconds)} ${DRAIN_WORDS[why]}${by ? `, as ${by} asked` : ""}: ${count(this.playersIn(), "player")} in.`);

        // (Called off while that was written)
        if (this.draining !== draining) {
            return this.drainState();
        }

        if (seconds > 0) {
            this.#notice(seconds, why);
        }

        for (const mark of DRAIN.marks.filter((each) => each < seconds)) {
            after((seconds - mark) * 1000, () => this.#notice(mark, why));
        }

        if (!draining.shut) {
            after((seconds - DRAIN.shut) * 1000, () => (draining.shut = true));
        }

        after(seconds * 1000, () => this.#drained(draining).catch((error) => this.journal(`The server couldn't be drained: ${error.message}`).catch(() => {})));

        return this.drainState();
    }

    // The notice run out: nobody let in, every world stopped as it stands, every link closed; and (to restart) the server stopped to be started again
    async #drained(draining) {
        if (this.draining !== draining || draining.ending) {
            return;
        }

        draining.ending = true;
        draining.shut = true;
        this.server.restarting = true;

        for (const { thread } of this.server.registry.going) {
            thread?.restarting?.(true);
        }

        await new Promise((resolve) => setTimeout(resolve, DRAIN.settle));

        const sent = this.server.play?.closeWhere(() => true, "server-restarting") ?? 0;

        await this.journal(`The server's drained ${DRAIN_WORDS[draining.why]}: ${count(sent, "player")} sent out, to come back by themselves.`);
        draining.settle(true);

        if (draining.restart) {
            this.server.onRestart?.();
        }
    }

    /**
     * The notice taken back: everyone told the server won't restart after all. Refused if none's
     * counting down, or once it's run out (the worlds are stopped and the links closed by then).
     * Returns drainState().
     */
    async cancelDrain({ by = null } = {}) {
        const draining = this.draining;

        if (!draining) {
            throw new Refused(409, "not-draining", "The server isn't giving notice of anything.");
        }

        if (draining.ending) {
            throw new Refused(409, "drained", "The notice has run out: the server's restarting.");
        }

        this.#forgetDrain();
        this.#notice(null, draining.why);
        draining.settle(false);
        await this.journal(`The server's notice ${DRAIN_WORDS[draining.why]} was taken back${by ? ` by ${by}` : ""}: it carries on.`);

        return this.drainState();
    }

    #forgetDrain() {
        for (const timer of this.draining?.timers ?? []) {
            clearTimeout(timer);
        }

        this.draining = null;
    }

    /**
     * A drain that ended without the restart it was for (the update it was for couldn't be
     * installed: update/updater.js): the worlds let go on, and players let in again.
     */
    undrain() {
        this.#forgetDrain();
        this.server.restarting = false;

        for (const { thread } of this.server.registry.going) {
            thread?.restarting?.(false);
        }
    }

    /** The drain's timers let go of (the server's closing: world-server.js close). */
    forgetDrain() {
        const draining = this.draining;

        for (const timer of draining?.timers ?? []) {
            clearTimeout(timer);
        }

        if (draining && !draining.ending) {
            draining.settle(false);
        }
    }

    /**
     * A world taken offline (storage/worlds.js isOffline), for its upkeep: everyone in it sent out
     * ("offline"), saved and set aside, and nobody let in (its owners neither) till it's brought
     * back online. Its character rule can be changed then. Returns its details.
     */
    async takeOffline(id, { by = null } = {}) {
        const stored = this.#world(id);

        await stored.writeMeta({ state: "offline" });
        this.server.closePlaces((place) => place.world === id, "offline");

        if (this.#going(id)) {
            const { ok } = await this.server.registry.setAside(id, "taken offline");

            if (!ok) {
                throw new Refused(500, "unsaved", "It was taken offline, but its last save didn't reach the disk: its journal says why.");
            }
        }

        // (Again once it's set aside: its last save wrote world.json as its thread had it)
        await this.#world(id).writeMeta({ state: "offline" });
        await stored.journal(`Taken offline${by ? ` by ${by}` : ""}: nobody may come in till it's brought back online.`);

        return this.details(id);
    }

    /** A world brought back online: players let in again. Returns its details. */
    async bringOnline(id, { by = null } = {}) {
        const stored = this.#world(id);

        await stored.writeMeta({ state: null });
        await stored.journal(`Brought back online${by ? ` by ${by}` : ""}.`);

        return this.details(id);
    }

    /** A world saved now, if it's going. */
    async save(id) {
        this.#world(id);

        const thread = this.server.registry.entries.get(id)?.thread;
        const { ok } = thread ? await thread.save("saved by hand") : { ok: true };

        if (!ok) {
            throw new Refused(500, "unsaved", "Its save didn't reach the disk: its journal says why.");
        }

        return this.details(id);
    }

    /**
     * A world deleted, its name typed to say so (`confirm`): everyone in it sent out
     * ("world-deleted"), set aside, backed up once more (its backups are kept, in the data
     * folder's backups/<id>/), and gone.
     */
    async delete(id, confirm, { by = null } = {}) {
        const stored = this.#world(id);

        if (typeof confirm !== "string" || confirm.trim() !== stored.meta.name) {
            throw new Refused(400, "confirm", `Type the world's name, "${stored.meta.name}", to delete it.`);
        }

        this.server.closePlaces((place) => place.world === id, "world-deleted");
        await this.server.registry.forget(id);
        await stored.backUp("before-delete");
        this.server.access.removeWorld(id);
        this.server.worlds.delete(id);
        this.server.history.forget(id);
        this.server.supplies?.forget(id);
        // (And all the server's database has of it, where it's kept there too)
        await stored.store.drop().catch(() => {});
        await rm(stored.folder, { recursive: true, force: true });
        await this.journal(`The world "${stored.meta.name}" (${id}) was deleted${by ? ` by ${by}` : ""}: its backups are kept in backups/${id}/.`);

        return { deleted: id };
    }

    // ---- Its players

    /** A world's players (§10 Players): everyone who's been, with their heroes there, who's in now and who's away. */
    async players(id) {
        const stored = this.#world(id);
        const access = this.server.access.world(id);
        const { state } = this.server.registry.lifeOf(id);
        const here = new Map((state?.players ?? []).filter((one) => one.id).map((one) => [one.player, one]));
        const kept = stored.meta.heroes === "kept";
        const players = [];

        for (const player of access.players()) {
            const now = here.get(player.id);

            players.push({
                ...player,
                via: player.via === "admin" ? "the admin key" : (access.key(player.via)?.label ?? player.via),
                heroes: kept ? (await stored.store.characters.list(player.id)).map(({ slot, name, race }) => ({ slot, name, race })) : [],
                name: now?.name ?? null,
                here: Boolean(now),
                away: Boolean(now?.away),
                // (Kept to the quick chat's phrases while they're in: access/nanny.js)
                nanny: now?.nanny === true,
            });
        }

        return players.sort((a, b) => Number(b.here) - Number(a.here) || String(b.seen).localeCompare(String(a.seen)));
    }

    /**
     * A player's heroes kept in a world (all of them, or the one in `slot`) as a character file
     * (client/js/app/character-file.js), as the game keeps one of its own: each in the world's land,
     * with its war as it was last saved, to be played on a device, or brought into another world.
     * { name, text, count }; refused where the world doesn't keep heroes, or they have none there.
     */
    async heroesFile(id, player, { slot = null } = {}) {
        const stored = this.#world(id);

        if (stored.meta.heroes !== "kept") {
            throw new Refused(409, "not-kept", "That world doesn't keep its heroes: its players' are on their own devices.");
        }

        const kept = (await stored.store.characters.list(player)).filter((hero) => slot === null || hero.slot === slot);
        let war;

        try {
            war = decode(await readGzip(path.join(stored.folder, STATE, NOW))).war ?? null;
        } catch {
            war = null;
        }

        const characters = [];

        for (const { slot: each, savedAt } of kept) {
            const character = await stored.store.characters.get(player, each);

            if (character) {
                characters.push(exportOfKept(character, { seed: stored.meta.seed, created: savedAt ?? new Date().toISOString(), war, name: stored.meta.name }));
            }
        }

        if (!characters.length) {
            throw new Refused(404, "no-hero", slot === null ? "They have no heroes kept in that world." : "There's no hero of theirs kept there.");
        }

        return fileOf(characters);
    }

    /**
     * A player's hero taken home from a world whose characters are its own (storage/worlds.js
     * CHARACTER_RULES `own`): as a character file (heroesFile's), and out of the world for good,
     * forgotten there. Refused in a world that takes copies, and for any hero that's a copy (its
     * `origin`: a world brought to the server, or one whose rule's been changed since): a copy
     * never leaves the world it was copied into; in a world whose players visit with their own;
     * or while the player's in the world (on any device). Returns { name, text, count }.
     */
    async takeHome(id, player, slot, { inWorld = false } = {}) {
        const stored = this.#world(id);
        const rule = ruleOf(stored.meta);

        if (rule !== "own") {
            throw new Refused(409, rule === "copies" ? "copy-stays" : "not-kept", rule === "copies" ? "A copy stays in the world it was copied into: it can't be taken home." : "That world doesn't keep its characters: its players' are on their own devices.");
        }

        if (inWorld) {
            throw new Refused(409, "playing", "Leave the world first: a character's taken home only while you're not in it.");
        }

        // (Taken as the world's own save has them, where it keeps a ledger: the world saved first
        // if it's going, so their leaving's in it; or, stored, its heroes put back to how its
        // save has them, as opening it would. One taken home ahead of the world's save would be
        // had twice were the world then opened from that save. The plan's 6D-4)
        if (stored.store.ledger.kept) {
            if (this.#going(id)) {
                await this.save(id);
            } else {
                await new Ledgering(stored).putBack((await stored.store.world.load().catch(() => null))?.hash ?? null);
            }
        }

        const hero = (await stored.store.characters.get(player, slot))?.hero;

        if (hero?.origin) {
            throw new Refused(409, "copy-stays", "A copy stays in the world it was copied into: it can't be taken home.");
        }

        const file = await this.heroesFile(id, player, { slot });
        const name = hero?.name ?? "A hero";

        await stored.store.characters.forget(player, slot);
        await stored.journal(`${name} (${player}) taken home, out of the world for good.`);

        return file;
    }

    #player(id, player) {
        this.#world(id);

        if (typeof player !== "string" || !this.server.access.world(id).player(player)) {
            throw new Refused(404, "no-player", "There's no such player in that world.");
        }
    }

    /** A player sent out (they can come back). Returns how many of their links were closed. */
    async kick(id, player, { by = null } = {}) {
        this.#player(id, player);

        const sent = this.server.closePlaces((place) => place.world === id && place.player === player, "kicked");

        await this.#world(id).journal(`A player (${player}) was sent out${by ? ` by ${by}` : ""}.`);

        return { kicked: sent };
    }

    /** A player banned: their ticket for good, their address for a day; sent out. */
    async ban(id, player, { by = null } = {}) {
        this.#player(id, player);
        await this.server.access.ban(id, player, { by });
        this.server.closePlaces((place) => place.world === id && place.player === player, "banned");

        return { banned: player };
    }

    /** A player's ban lifted. */
    async unban(id, player, { by = null } = {}) {
        this.#player(id, player);

        return { unbanned: await this.server.access.unban(id, player, { by }) };
    }

    /** A player given another part (access/world.js ROLES). */
    async role(id, player, role, { by = null } = {}) {
        this.#player(id, player);

        if (!isRole(role)) {
            throw new Refused(400, "bad-request", `There's no part called ${JSON.stringify(role)}.`);
        }

        if (this.server.access.world(id).player(player).role === "banned") {
            throw new Refused(409, "banned", "Lift their ban first.");
        }

        await this.server.access.world(id).setRole(player, role);
        await this.#world(id).journal(`A player (${player}) was made ${role === "owner" ? "an owner" : `a ${role}`}${by ? ` by ${by}` : ""}.`);

        return { player, role };
    }

    /** A new return ticket for a player who's lost theirs (their old one no longer works). Returns it: shown this once. */
    async ticket(id, player, { by = null } = {}) {
        this.#player(id, player);

        const ticket = await this.server.access.world(id).reissueTicket(player);

        await this.#world(id).journal(`A player (${player}) was given a new ticket${by ? ` by ${by}` : ""}.`);

        return { player, ticket };
    }

    // ---- Its backups

    /**
     * A world's backups (§10 Backups), newest first: its autosaves (now and the five before it:
     * `kind` "autosave"), and the copies of it in the data folder's backups (kind "backup": hourly,
     * daily, by hand, before a restore...). Each { id, kind, why, when, size }.
     */
    async backups(id) {
        const stored = this.#world(id);
        const saves = [];

        for (const name of StoredWorld.saves) {
            const file = path.join(stored.folder, STATE, name);
            const found = await stat(file).catch(() => null);

            if (found) {
                saves.push({ id: name.replace(/\.json\.gz$/, ""), kind: "autosave", why: name === NOW ? "the latest save" : "an autosave", when: found.mtime.toISOString(), size: found.size });
            }
        }

        const copies = await Promise.all((await stored.backups()).map(async ({ id: name, when, why, folder }) => ({ id: name, kind: "backup", why, when: when.toISOString(), size: await sizeOf(folder) })));

        return [...saves, ...copies].sort((a, b) => b.when.localeCompare(a.when));
    }

    /** A world backed up now (saved first, if it's going). Returns its backups. */
    async backUp(id) {
        const stored = this.#world(id);
        const thread = this.server.registry.entries.get(id)?.thread;

        if (thread) {
            const { ok } = await thread.backUp("by-hand");

            // (A backup by hand that failed is told to the owner's alerts, till one works: alerts.js)
            this.server.alerts?.note("backup-failed", id, !ok, `A backup of ${stored.meta.name} by hand failed: its journal says why.`);

            if (!ok) {
                throw new Refused(500, "unsaved", "It couldn't be backed up: its journal says why.");
            }
        } else {
            await stored.backUp("by-hand");
        }

        return this.backups(id);
    }

    // A backup, by its id: an autosave's file, or a backup's folder
    async #backup(stored, backup) {
        const save = StoredWorld.saves.find((name) => name.replace(/\.json\.gz$/, "") === backup);

        if (save && (await exists(path.join(stored.folder, STATE, save)))) {
            return { save: path.join(stored.folder, STATE, save) };
        }

        const copy = BACKUP_NAME.test(backup ?? "") ? path.join(stored.backupsFolder, backup) : null;

        if (copy && (await exists(path.join(copy, WORLD_FILE)))) {
            return { folder: copy };
        }

        throw new Refused(404, "no-backup", "There's no such backup of that world.");
    }

    /**
     * A world restored from one of its backups (`backup`: an id backups() gave): set aside first
     * (everyone in it sent out), backed up as it is ("before-restore"), then its state, its
     * world.json and its kept heroes put back as the backup has them. Who may come in (its keys,
     * its players, their bans) and its journal stay as they are now.
     */
    async restore(id, backup, { by = null } = {}) {
        const stored = this.#world(id);
        const from = await this.#backup(stored, backup);

        if (this.#going(id)) {
            await this.setAside(id, "set aside for a restore");
        }

        await stored.backUp("before-restore");

        // (How many heroes went back with it: an older save of its own, where its ledger knows it)
        let wentBack = null;

        if (from.save) {
            const text = await readGzip(from.save);

            await writeGzip(path.join(stored.folder, STATE, NOW), text);
            // (Its heroes go back with it, where the server's database is on and its ledger still
            // knows that save: each as that save had them, so that nothing a hero took from the
            // world since is there twice, in the world put back and in their pack. A save older
            // than its ledger knows, or a world on files alone: the heroes stay as they are today,
            // as they always did. The scaling plan's 6D-3 and 6D-4; ledgering.js)
            wentBack = await new Ledgering(stored).putBack(saveHash(text), { unmarked: "none", why: "restored" });
        } else {
            for (const part of [STATE, HEROES, VISITORS]) {
                await rm(path.join(stored.folder, part), { recursive: true, force: true });

                if (await exists(path.join(from.folder, part))) {
                    await cp(path.join(from.folder, part), path.join(stored.folder, part), { recursive: true });
                }
            }

            // (Its world.json brought forward, if an older server wrote it)
            const { meta } = await StoredWorld.open(from.folder);

            await stored.writeMeta({ ...meta, id });
        }

        // (Whatever its ledger still held of before: nothing of it is undone under what's been put back)
        stored.store.ledger.close();
        await stored.reload();
        // (Whatever's kept beside its files, copied from them afresh: the files put back are what's right)
        await stored.store.resync();

        // (What the world's time was when it was saved, as world.json says it, from the save put back)
        const loaded = await stored.store.world.load().catch(() => null);

        if (loaded?.snapshot) {
            await stored.writeMeta({ worldTime: loaded.snapshot.battle?.time ?? 0, elapsed: elapsedOf(loaded.snapshot.war) });
        }

        await stored.journal(`Restored from ${backup}${by ? ` by ${by}` : ""}: what it was before is in the backup made just now (before-restore).${wentBack ? ` ${wentBack.heroes.length === 1 ? "A hero" : `${wentBack.heroes.length} heroes`} kept since that save went back with it.` : ""}`);

        return this.details(id);
    }

    // ---- Its crash reports (storage/crashes.js)

    /**
     * A crash report a player's game sent as it came back into the world after falling over in it
     * (`given`: the debug log as it stood then), kept with the world, the last CRASHES.kept of
     * them; refused if it isn't one. `player`: who sent it (their id in the world, and the name
     * they go by there); `from`: "home" or "internet". Returns { id, received }.
     */
    async addCrash(id, given, { player = null, name = null, from = null } = {}) {
        const stored = this.#world(id);
        const report = reportOf(given);

        if (!report) {
            throw new Refused(400, "bad-request", "A crash report is the game's debug log, a crash among its events.");
        }

        const kept = await stored.crashes.add(report, { player, name, from });

        await stored.journal(`A crash report came in from ${name ? `${name} (${player})` : player ? `a player (${player})` : "a player"}'s game.`);

        return { id: kept.id, received: kept.received };
    }

    /**
     * For the management page's Health (the plan's 6A-7): what players' games have said of how
     * the game runs for them (server-metrics.js clients; `on`: whether beacons are taken), and
     * the crash reports every world keeps, together: how many from each build, the most first,
     * and the latest twenty with their worlds.
     */
    async clients() {
        const reports = [];

        for (const [id, stored] of this.server.worlds) {
            for (const report of await stored.crashes.list()) {
                reports.push({ world: id, worldName: stored.meta?.name ?? id, id: report.id, received: report.received, build: report.build ?? null, code: report.code ?? null });
            }
        }

        reports.sort((a, b) => String(b.received).localeCompare(String(a.received)));

        const builds = new Map();

        for (const report of reports) {
            const build = report.build ?? "unknown";
            const found = builds.get(build) ?? { build, count: 0, latest: report.received, worlds: new Set() };

            found.count++;
            found.worlds.add(report.world);
            builds.set(build, found);
        }

        return {
            on: this.server.settings.get("clientBeacons") === true,
            ...this.server.metrics.clients(),
            crashes: { count: reports.length, builds: [...builds.values()].map((one) => ({ ...one, worlds: one.worlds.size })).sort((a, b) => b.count - a.count || String(b.latest).localeCompare(String(a.latest))), latest: reports.slice(0, 20) },
        };
    }

    /**
     * The plan's gate (a), the first replicated world, as this server can tell it
     * (access/gate.js): from its own tests' latest results, the shadows players' games have
     * reported differing in the last GATE_A.reportDays days, and what its keeper's said is done;
     * with how the server's set (`replication`, `newWorlds`) and how many worlds are replicated.
     */
    async gates() {
        const since = Date.now() - GATE_A.reportDays * 86400000;
        let shadows = 0;

        for (const stored of this.server.worlds.values()) {
            for (const report of await stored.crashes.list()) {
                const events = Array.isArray(report.events) ? report.events : [];

                if (Date.parse(report.received) >= since && events.some((event) => event?.kind === "shadow") && !events.some((event) => event?.kind === "crash")) {
                    shadows++;
                }
            }
        }

        const { server } = this;
        const results = await server.serverTestResults.all();
        const first = gateA({ results, shadowReports: shadows, said: await server.gatesSaid.of("a") });
        const { on, direct, tunneled } = this.internet();

        return {
            a: {
                ...first,
                worldsPlayed: server.settings.get("worldsPlayed"),
                replication: server.settings.get("replication"),
                newWorlds: server.settings.get("newWorlds"),
                replicated: [...server.worlds.keys()].filter((id) => server.playedAs(server.metaOf(id)) !== "lockstep").length,
            },
            // (Gate (b), the cap past 8 on a public replicated world: read from how the server's
            // set and kept, its tests and its performance runs. `cap` is what a world may take
            // now, which meeting this doesn't change: access/cap.js, the plan's 3-37)
            b: {
                ...gateB({
                    gateA: first.ready,
                    nanny: server.nannyReady(),
                    contact: server.settings.get("contact"),
                    internet: { on, direct, tunneled },
                    retention: server.retention?.state() ?? null,
                    offsite: await server.offsite.state(),
                    restore: await server.restoreDrills.state(),
                    results,
                    runs: await server.performanceRuns.all(),
                    canary: server.canary?.state() ?? null,
                    said: await server.gatesSaid.of("b"),
                }),
                cap: server.settings.get("mostPlayersCeiling"),
            },
        };
    }

    /**
     * The server's state as one text, for someone who isn't at it (report.js): the gates, the
     * canary's count, the latest result of each server test, the newest performance runs.
     */
    async wholeReport() {
        const { server } = this;

        return { text: reportText({ gates: await this.gates(), canary: server.canary?.state() ?? null, results: await server.serverTestResults.all(), runs: await server.performanceRuns.all(), version: SERVER_VERSION, net: NET_VERSION }) };
    }

    /**
     * One of a gate's conditions (`gate`: "a" or "b") that only the server's keeper can know
     * said done, or taken back (`done`), by `by`: journalled. Refused for a condition there
     * isn't, or one the server reads for itself.
     */
    async sayGate(gate, id, done, { by = "the server's admin" } = {}) {
        const condition = conditionOf(gate, id);

        if (condition?.kind !== "said") {
            throw new Refused(400, "bad-request", condition?.kind === "waived" ? "That one's been waived by the owner: it isn't for saying." : condition ? "That one's read by the server itself: it isn't for saying." : "There's no such condition of the gate.");
        }

        await this.server.gatesSaid.say(gate, id, done === true, { by });
        await this.journal(`Gate (${gate}), ${JSON.stringify(condition.what)}: ${done === true ? "said done" : "no longer said done"} by ${by}.`);

        return this.gates();
    }

    /** The crash reports a world keeps, newest first (storage/crashes.js), for the server's admin. */
    async crashes(id) {
        return this.#world(id).crashes.list();
    }

    /** Every crash report a world keeps let go of. Returns { cleared: how many there were }. */
    async clearCrashes(id, { by = null } = {}) {
        const stored = this.#world(id);
        const cleared = await stored.crashes.clear();

        if (cleared) {
            await stored.journal(`Its crash reports (${cleared}) were cleared${by ? ` by ${by}` : ""}.`);
        }

        return { cleared };
    }

    // ---- Its measured runs (storage/measures.js)

    /**
     * A measured run a player's game sent as it ended (`given`: its report, client/js/app/
     * measure.js Meter.report), kept with the world, the last MEASURES.kept of them; refused if it
     * isn't one. `player`: who sent it (their id in the world, and the name they go by there);
     * `from`: "home" or "internet". Returns { id, received }.
     */
    async addMeasure(id, given, { player = null, name = null, from = null } = {}) {
        const stored = this.#world(id);
        const run = runOf(given);

        if (!run) {
            throw new Refused(400, "bad-request", "A measured run is the game's report of one, a row for each minute.");
        }

        const kept = await stored.measures.add(run, { player, name, from });

        await stored.journal(`A measured run${run.run ? ` ("${run.run}")` : ""} came in from ${name ? `${name} (${player})` : player ? `a player (${player})` : "a player"}'s game.`);

        return { id: kept.id, received: kept.received };
    }

    /** The measured runs a world keeps, newest first (storage/measures.js), for the server's admin. */
    async measures(id) {
        return this.#world(id).measures.list();
    }

    /** Every measured run a world keeps let go of. Returns { cleared: how many there were }. */
    async clearMeasures(id, { by = null } = {}) {
        const stored = this.#world(id);
        const cleared = await stored.measures.clear();

        if (cleared) {
            await stored.journal(`Its measured runs (${cleared}) were cleared${by ? ` by ${by}` : ""}.`);
        }

        return { cleared };
    }

    // ---- Moving it

    /**
     * A world as one file (EXPORT_FORMAT, gzipped JSON): what it is (world.json), its latest
     * snapshot (as storage/worlds.js keeps it, encoded), the heroes it keeps, and what it remembers
     * of its visitors (by player, and their characters' ids: storage/visitors.js); from a backup
     * (`backup`: an id backups() gave) if one's named, else as it is now. Nothing of who may come in.
     * Returns { name (a file name for it), body (bytes) }.
     */
    async export(id, backup = null) {
        const stored = this.#world(id);
        const from = backup ? await this.#backup(stored, backup) : { folder: stored.folder };
        const folder = from.folder ?? stored.folder;
        const meta = from.folder ? await readJSON(path.join(folder, WORLD_FILE)) : { ...stored.meta };
        const snapshotFile = from.save ?? path.join(folder, STATE, NOW);
        const snapshot = (await exists(snapshotFile)) ? await readGzip(snapshotFile) : null;
        const heroes = {};
        const visitors = {};

        for (const player of await readdir(path.join(folder, HEROES)).catch(() => [])) {
            for (const file of await readdir(path.join(folder, HEROES, player)).catch(() => [])) {
                heroes[player] ??= {};
                heroes[player][file] = JSON.parse(await readFile(path.join(folder, HEROES, player, file), "utf8"));
            }
        }

        for (const player of await readdir(path.join(folder, VISITORS)).catch(() => [])) {
            for (const file of await readdir(path.join(folder, VISITORS, player)).catch(() => [])) {
                visitors[player] ??= {};
                visitors[player][file] = JSON.parse(await readFile(path.join(folder, VISITORS, player, file), "utf8"));
            }
        }

        const body = await gzipped(Buffer.from(JSON.stringify({ format: EXPORT_FORMAT, exportedBy: SERVER_VERSION, exported: new Date().toISOString(), world: { ...meta, id }, snapshot, heroes, visitors })));
        const safe = String(meta.name ?? id).replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "-") || id;

        return { name: `${safe}-${backup ?? stampOf(new Date())}.pellagos.json.gz`, body };
    }

    /**
     * A world brought in from a file another server (or this one) exported (EXPORT_FORMAT, as
     * export() makes it, gzipped or not): a new world here, with an id of its own, its name,
     * seed, home people, heroes mode and settings (those this server knows), its latest snapshot
     * (read, brought forward and checked before it's kept) and the heroes it kept (for the players
     * they were kept for where it came from). Nothing of who may come in comes with it: it gets an
     * owner's key and a player's key, as a world made here does. Refused, with the reason, if it
     * isn't such a file, or a newer server wrote it. `by` and `creator` as createWorld's. Returns
     * { world, name, ownerKey, playerKey }.
     */
    async importWorld(bytes, { by = null, creator = null } = {}) {
        let bundle;

        try {
            const packed = bytes[0] === 0x1f && bytes[1] === 0x8b;

            bundle = JSON.parse((packed ? gunzipSync(bytes, { maxOutputLength: IMPORT_UNPACKED }) : bytes).toString("utf8"));
        } catch {
            throw notAWorld(null);
        }

        return this.importBundle(bundle, { by, creator });
    }

    /**
     * A world brought in from what a world's file holds (importWorld's, or archive.js worldBundle's
     * from an archive), as importWorld says. One whose save was kept by a version of the game older
     * than any this one can bring forward isn't refused: its land is started afresh from its seed,
     * its war carried on as far as it reads, its kept heroes kept (reopen.js freshStart), and
     * `salvaged` says so. Returns { world, name, ownerKey, playerKey, salvaged (or null) }.
     */
    async importBundle(bundle, { by = null, creator = null, from = null } = {}) {
        if (bundle?.format !== EXPORT_FORMAT || !bundle.world || typeof bundle.world !== "object") {
            throw notAWorld(typeof bundle?.format === "string" && bundle.format.startsWith("pellagos.world.") ? `it's in a newer format (${bundle.format}): it needs the server that made it, or a newer one` : null);
        }

        const { world } = bundle;
        const settings = Object.fromEntries(Object.entries(world.settings ?? {}).filter(([key]) => key in WORLD_SETTINGS));
        let stored;
        let salvaged = null;

        try {
            stored = await this.server.store.create({ name: world.name, description: world.description ?? "", seed: world.seed, race: world.race, creator, heroes: world.heroes ?? "kept", firstHero: world.firstHero ?? "new", settings });
        } catch (error) {
            throw notAWorld(error.message);
        }

        try {
            if (bundle.snapshot !== null && bundle.snapshot !== undefined) {
                await ensureFolder(path.join(stored.folder, STATE));
                await writeGzip(path.join(stored.folder, STATE, NOW), typeof bundle.snapshot === "string" ? bundle.snapshot : JSON.stringify(bundle.snapshot));
            }

            let heroes = 0;

            for (const [player, slots] of Object.entries(bundle.heroes ?? {})) {
                for (const [file, kept] of Object.entries(slots ?? {})) {
                    if (/^[A-Za-z0-9_-]{1,64}$/.test(player) && /^[1-9]\d*\.json$/.test(file) && kept && typeof kept === "object") {
                        await ensureFolder(path.join(stored.folder, HEROES, player));
                        await writeFile(path.join(stored.folder, HEROES, player, file), JSON.stringify(kept), { mode: FILE_MODE });
                        heroes++;
                    }
                }
            }

            // (And what it remembers of its visitors, for the players they came with, each by their
            // character's id)
            for (const [player, remembered] of Object.entries(isObject(bundle.visitors) ? bundle.visitors : {})) {
                for (const [file, kept] of Object.entries(isObject(remembered) ? remembered : {})) {
                    if (/^[A-Za-z0-9_-]{1,64}$/.test(player) && file.endsWith(".json") && isGuid(file.slice(0, -5)) && isObject(kept)) {
                        await ensureFolder(path.join(stored.folder, VISITORS, player));
                        await writeFile(path.join(stored.folder, VISITORS, player, file), JSON.stringify(kept), { mode: FILE_MODE });
                    }
                }
            }

            // (Its snapshot read as the server will read it, and its version one this server can
            // carry on from: not newer; one older than any step goes back to, its land started
            // afresh from its seed, its war and heroes kept: reopen.js openWorld, freshStart)
            let { snapshot } = await stored.store.world.load();
            const oldest = Math.min(SNAPSHOT_VERSION, ...Object.keys(SNAPSHOT_STEPS).map(Number));

            if (snapshot && snapshot.version > SNAPSHOT_VERSION) {
                throw new NewerDataError("Its save", { found: snapshot.version, reads: SNAPSHOT_VERSION, needs: bundle.exportedBy ?? null });
            }

            if (snapshot && snapshot.version < oldest) {
                const kept = snapshot.version;
                const host = await freshStart(stored, { why: `it was brought in from a save kept by version ${kept} of the game, older than any this server can bring forward (${oldest})` });

                snapshot = host.snapshot();
                salvaged = `Its save was kept by version ${kept} of the game, older than this server can bring forward (${oldest}): its land was started afresh from its seed, ${host.war ? `its war carried on (turn ${host.war.turn ?? 0})` : "with a new war"}, and its kept heroes kept.`;
            }

            await stored.writeMeta({
                played: Number.isFinite(world.played) ? world.played : 0,
                worldTime: snapshot?.battle?.time ?? 0,
                elapsed: snapshot ? elapsedOf(snapshot.war) : 0,
                versions: snapshot ? { snapshot: snapshot.version, war: snapshot.war?.version ?? null } : null,
                savedAt: snapshot ? (world.savedAt ?? null) : null,
            });
            await stored.journal(`Brought in${by ? ` by ${by}` : ""} from ${from ?? "a file"} Pellagos server ${bundle.exportedBy ?? "(unknown)"} ${from ? "made" : "exported"}${bundle.exported ? ` on ${bundle.exported}` : ""} (world ${world.id ?? "(unknown)"} there)${heroes ? `, with ${heroes} kept hero${heroes === 1 ? "" : "es"} for the players they were kept for there` : ""}.`);
        } catch (error) {
            await rm(stored.folder, { recursive: true, force: true });

            if (error instanceof NewerDataError) {
                throw new Refused(409, "newer", `That world was saved by a newer Pellagos server. ${error.message}`);
            }

            throw notAWorld(`its save couldn't be read (${error.message})`);
        }

        const adopted = await this.server.adopt(stored, { creator });

        await this.journal(`The world "${stored.meta.name}" (${stored.id}) was brought in${by ? ` by ${by}` : ""}, from ${from ?? "a file exported by"} Pellagos server ${bundle.exportedBy ?? "(unknown)"}${from ? " made" : ""}${salvaged ? `: ${salvaged}` : "."}`);

        return { ...adopted, salvaged };
    }

    /**
     * What a game sent to bring a world to the server (BRING_FORMAT, gzipped or not, as the game's
     * ServerClient bringWorld sends it): { net (its NET_VERSION), name, firstHero, character (a
     * character and their world, as app/save.js exportCharacter gives them) }. Refused, saying
     * so, if it isn't that.
     */
    readBrought(bytes) {
        let brought;

        try {
            const packed = bytes[0] === 0x1f && bytes[1] === 0x8b;

            brought = JSON.parse((packed ? gunzipSync(bytes, { maxOutputLength: IMPORT_UNPACKED }) : bytes).toString("utf8"));
        } catch {
            brought = null;
        }

        if (brought?.format !== BRING_FORMAT || !brought.character || typeof brought.character !== "object") {
            throw new Refused(400, "not-a-world", "That isn't a character and their world, as the game sends them to be brought to a server.");
        }

        return brought;
    }

    /**
     * A player's solo world brought to the server (generated/world_server_plan.md §5, "Bring my
     * world to the server"; reopen.js importSolo), by whoever may make worlds here (`by` and
     * `creator` and `maker` as createWorld's), from what readBrought read: a new world with the solo world's
     * seed, its home people and its war, named `name` (or after its hero), its heroes kept by the
     * world and its first heroes as `firstHero` has them; an owner's key and a player's key, as
     * any world made here has; and whoever brought it its first player, by the owner's key, their
     * hero its first kept hero. Returns { world, name, ownerKey, playerKey, ticket (theirs, to come
     * back in by), player (their id in it), hero (its name), turn (its war's, or null for a new
     * war), left (what was left out of the hero or put right, as the game says it) }. Refused,
     * saying why, if it can't be brought; nothing's left of it then.
     */
    async bringSolo({ character, name = null, firstHero = "new" } = {}, { by = null, creator = null, maker = null } = {}) {
        let brought;

        try {
            brought = await importSolo(this.server.store, character, { name, creator, maker, firstHero: FIRST_HEROES.includes(firstHero) ? firstHero : "new" });
        } catch (error) {
            throw error.newer ? new Refused(409, "newer", `That character and world were kept by a newer version of the game than this server plays: ${error.message}`) : new Refused(400, "not-a-world", `That world can't be brought to the server: ${error.message}`);
        }

        const { stored, kept, left, turn } = brought;
        const who = creator ?? by;
        const adopted = await this.server.adopt(stored, { creator });
        const access = this.server.access.world(stored.id);
        const owners = access.keys().find((key) => key.role === "owner");
        const { id: player, ticket } = await access.newPlayer({ role: "owner", via: owners.id });

        await stored.store.characters.keep(player, kept, { slot: 1 });
        await stored.journal(`Brought from a solo game${who ? ` by ${who}` : ""}, its owner now, as player ${player}: ${kept.hero.name}, its first kept hero; ${turn === null ? "a new war" : `its war carried on, at turn ${turn}`}.${left.length ? ` Of ${kept.hero.name}, as this version of the game plays them: ${left.join(" ")}` : ""}`);
        await this.journal(`The world "${stored.meta.name}" (${stored.id}) was brought from a solo game${who ? ` by ${who}` : ""}, with ${kept.hero.name}.`);

        return { ...adopted, ticket, player, hero: kept.hero.name, turn, left };
    }

    // ---- The whole server, as an archive (storage/archive.js)

    /** Every world going saved now (`why`, for its journal). Refused, saying which, if one couldn't be. */
    async saveAll(why) {
        for (const [id, entry] of this.server.registry.entries) {
            if (entry.thread) {
                const { ok } = await entry.thread.save(why);

                if (!ok) {
                    throw new Refused(500, "unsaved", `The world ${id} couldn't be saved: its journal says why.`);
                }
            }
        }
    }

    /** The server as an archive, every world going saved first: { name, body, worlds }. */
    async archive({ by = null } = {}) {
        await this.saveAll("saved for an archive");

        const made = await archiveFolder(this.server.root, { name: this.server.name ?? "Pellagos server" });

        await this.journal(`An archive of the server was made${by ? ` by ${by}` : ""}: ${made.worlds} world${made.worlds === 1 ? "" : "s"}.`);

        return made;
    }

    /**
     * An archive read, and kept a while (ARCHIVE_KEPT) to be restored or brought in from: { id,
     * archivedBy, archived, worlds (archive.js worldsIn, each with whether this server can carry
     * it on: "yes", "afresh" or "newer"), restorable (whether it can be restored here: a server
     * with no worlds of its own, not laid out by a newer server), why (if it can't) }.
     */
    readArchive(bytes) {
        let archive;

        try {
            archive = readArchive(bytes);
        } catch (error) {
            if (error instanceof ArchiveError) {
                throw new Refused(error.newer ? 409 : 400, error.newer ? "newer" : "not-an-archive", error.message);
            }

            throw error;
        }

        const now = Date.now();

        for (const [id, kept] of this.archives) {
            if (now - kept.at > ARCHIVE_KEPT) {
                this.archives.delete(id);
            }
        }

        while (this.archives.size >= ARCHIVES_AT_ONCE) {
            this.archives.delete(this.archives.keys().next().value);
        }

        const id = randomBytes(9).toString("base64url");
        const oldest = Math.min(SNAPSHOT_VERSION, ...Object.keys(SNAPSHOT_STEPS).map(Number));
        const worlds = worldsIn(archive).map((world) => ({ ...world, carries: world.version === null ? "yes" : world.version > SNAPSHOT_VERSION ? "newer" : world.version < oldest ? "afresh" : "yes" }));
        const why = this.server.worlds.size ? "This server has worlds of its own: restoring puts the archive in place of everything here. Bring its worlds in as new ones instead, or delete those here first." : archive.layout !== null && archive.layout > LAYOUT_VERSION ? `A newer server made it (Pellagos server ${archive.archivedBy ?? "(unknown)"}): update this one first.` : null;

        this.archives.set(id, { archive, at: now });

        return { id, archivedBy: archive.archivedBy, archived: archive.archived, worlds, restorable: !why, why };
    }

    // An archive read (readArchive), by its id
    #archive(id) {
        const kept = this.archives.get(id);

        if (!kept || Date.now() - kept.at > ARCHIVE_KEPT) {
            this.archives.delete(id);
            throw new Refused(404, "no-archive", "That archive's no longer here: choose it again.");
        }

        return kept.archive;
    }

    /**
     * Worlds in an archive read (readArchive's `id`; `worlds`, their ids there) brought in as new
     * worlds here, each with keys of its own (importBundle): [{ from (its id there), world, name,
     * ownerKey, playerKey, salvaged } or { from, error }], one that can't be saying why.
     */
    async bringInFromArchive(id, worlds, { by = null, creator = null } = {}) {
        const archive = this.#archive(id);
        const there = new Set(worldIds(archive));
        const results = [];

        for (const from of Array.isArray(worlds) ? worlds : []) {
            const bundle = there.has(from) ? worldBundle(archive, from, EXPORT_FORMAT) : null;

            if (!bundle) {
                results.push({ from, error: "That world isn't in the archive, or it doesn't read." });
                continue;
            }

            try {
                results.push({ from, ...(await this.importBundle(bundle, { by, creator, from: "an archive" })) });
            } catch (error) {
                results.push({ from, error: error.message });
            }
        }

        return { results };
    }

    /**
     * An archive read (readArchive's `id`) restored: put in place of everything here when the
     * server starts again, which it does at once (onRestart), every world here saved first.
     * Refused unless it can be (readArchive's restorable).
     */
    async restoreArchive(id, { by = null } = {}) {
        const archive = this.#archive(id);

        if (this.server.worlds.size) {
            throw new Refused(409, "not-empty", "This server has worlds of its own: restoring puts the archive in place of everything here. Bring its worlds in as new ones instead, or delete those here first.");
        }

        if (archive.layout !== null && archive.layout > LAYOUT_VERSION) {
            throw new Refused(409, "newer", `A newer server made that archive (Pellagos server ${archive.archivedBy ?? "(unknown)"}): update this one first.`);
        }

        await stageRestore(this.server.root, archive, { by });
        this.archives.delete(id);
        await this.journal(`The server's being restored from an archive Pellagos server ${archive.archivedBy ?? "(unknown)"} made${archive.archived ? ` on ${archive.archived}` : ""}${by ? `, as ${by} asked` : ""}: it starts again to put it in place.`);
        setTimeout(() => this.server.onRestart?.(), 100);

        return { restoring: true, worlds: worldIds(archive).length };
    }

    /**
     * A world that can't be carried on (reopen.js CantCarryOn: none of its saves reads, or one's
     * older than any step goes back to) started afresh from its seed, its war and its heroes kept
     * (reopen.js freshStart), its owner having said so. Refused while it's going.
     */
    async startAfresh(id, { by = null } = {}) {
        const stored = this.#world(id);

        if (this.server.registry.entries.get(id)?.thread) {
            throw new Refused(409, "going", "It's going: it can be carried on. Set it aside first if it's to start afresh all the same.");
        }

        await freshStart(stored, { why: by ? `${by} asked` : "its owner asked" });

        return this.details(id);
    }

    /**
     * Every world's latest save brought forward to this version of the game (reopen.js
     * bringForward), as a new version of the server does when it's first started: [{ id, name,
     * from, forwarded, stuck }]. Throws, naming the world, if one can't be.
     */
    async bringForward() {
        const done = [];

        for (const [id, stored] of this.server.worlds) {
            try {
                done.push({ id, name: stored.meta.name, ...(await bringForward(stored)) });
            } catch (error) {
                throw new Error(`world ${id} ("${stored.meta.name}"): ${error.message}`, { cause: error });
            }
        }

        return done;
    }

    // ---- The server

    /** The server's overview (§10 Overview): who it is (its name, and the computer's own), where it's reached, how long it's been up, the machine and how many worlds it may run. */
    overview() {
        const { server } = this;
        const states = [...server.registry.entries.values()].map((entry) => entry.thread?.state).filter(Boolean);

        for (const state of states) {
            this.largest = Math.max(this.largest, (state.memory?.heap ?? 0) + (state.memory?.external ?? 0));
        }

        const advice = recommendation({ largest: this.largest });

        return {
            id: server.identity.id,
            name: server.name,
            ownName: server.ownName,
            version: SERVER_VERSION,
            started: new Date(this.started).toISOString(),
            uptime: Date.now() - this.started,
            addresses: [`http://localhost:${server.port}`, ...server.addresses()],
            admin: server.adminPort ? `http://localhost:${server.adminPort}` : null,
            adminKey: null,
            internet: this.internet(),
            // (Whether it's kept awake, when (keepAwakeWhen), why it is now (registry.js awakeFor), and whether a public world here is open: one asleep answers no stranger)
            power: { keepAwake: server.settings.get("keepAwake"), when: server.settings.get("keepAwakeWhen"), holding: Boolean(server.registry.holding), for: server.registry.awakeFor, publicOpen: server.registry.standing(), platform: process.platform },
            bonjour: this.bonjour(),
            nearby: server.nearby.list(),
            worlds: { kept: server.worlds.size, going: server.registry.going.length, waiting: server.registry.queue.length, atOnce: server.settings.get("worldsAtOnce") },
            recommended: { ...advice, words: `Recommended: up to ${advice.most} at once (memory allows ${advice.memory}, the processor ${advice.cpu}).`, worldMemory: Math.max(this.largest, WORLD_MEMORY) },
            machine: { memory: os.totalmem(), cores: os.availableParallelism?.() ?? os.cpus().length },
            // (The country file Nanny Mode reads: its month, when it was fetched, and whose it is, net/geoip.js)
            countries: server.countries.info(),
            // (Whether Nanny Mode's fit for public worlds, and what it lacks; and what public worlds lack altogether: access/nanny.js, access/cap.js)
            nanny: server.nannyReady(),
            // (`on`: the server's switch; `worlds` and `players`: how many are public, and how many are in them now)
            public: {
                ...server.publicState(),
                on: server.settings.get("publicWorlds") === true,
                worlds: [...server.worlds.keys()].filter((id) => server.metaOf(id)?.settings?.public === true).length,
                players: [...(server.play?.places.values() ?? [])].filter((place) => server.metaOf(place.world)?.settings?.public === true).length,
            },
            // (Reports of players from its public worlds: how many wait, how many they've muted. access/reports.js)
            reports: server.playerReports?.counts() ?? { waiting: 0, muted: 0 },
            // (Alerts to the owner: which URLs are set, never the URLs, and what's firing. alerts.js)
            alerts: server.alerts.status(),
            blocked: server.access.blocks.blocked().map(({ address, until, times }) => ({ address, until: new Date(until).toISOString(), times })),
        };
    }

    /**
     * Whether it answers the internet (§9.1, §9.4), in words: { on (the `internet` setting), open
     * (it answers there now: `direct`ly, with its certificate, or `tunneled`, through Tailscale
     * Funnel), certificate (what it says of itself: x509.js describe; or null), addresses (where
     * the internet reaches it), words, acme, router, funnel (each as it stands, in words), tests
     * (what games have said of reaching it from elsewhere, the latest first, in words) }.
     */
    internet() {
        const { server } = this;
        const on = server.settings.get("internet");
        const certificate = server.certificate;
        const day = (when) => when.slice(0, 10);
        const funnel = server.funnel?.state() ?? null;
        const direct = on && Boolean(certificate);
        // (Through its front: Tailscale Funnel once it's open, another front once it's named, guards.js FRONTS)
        const front = server.front;
        const tunneled = on && server.settings.get("funnel") && Boolean(server.frontUrl);
        const open = direct || tunneled;
        const acme = server.certifier?.state() ?? null;
        const through = tunneled ? (front === "funnel" ? `through Tailscale Funnel, at ${funnel.url} (Tailscale's certificate)` : `through ${FRONTS[front].name}, at ${server.frontUrl} (its own certificate)`) : "";
        const words = direct
            ? `Answers the internet, over TLS alone, at ${server.secureAddresses().join(" and ")}${tunneled ? `, and ${through}` : ""}. Its certificate, from ${certificate.issuer}, runs till ${day(certificate.notAfter)}. Plain http from the internet is refused; a page asked for that way is sent on to https.`
            : tunneled
              ? `Answers the internet ${through}. Plain http from the internet is refused.`
              : certificate
                ? `Doesn't answer the internet: it's closed to it (“Answer the internet” is off in Settings). It has a certificate for ${certificate.names.join(", ")}, till ${day(certificate.notAfter)}.`
                : on
                  ? `It's open to the internet, but has no certificate yet${server.settings.get("funnel") ? (front === "funnel" ? ", and Tailscale Funnel isn't open," : ", and its front has no name yet (“The name the internet reaches this server by” in Settings),") : ""} so it can't be reached securely and the internet isn't answered. Set up a way in below.`
                  : "Answers its own Wi-Fi alone: it's closed to the internet (“Answer the internet” is off in Settings), and has no certificate.";

        const router = server.router?.state() ?? null;

        return {
            on,
            open,
            direct,
            tunneled,
            certificate,
            addresses: server.internetAddresses(),
            words,
            acme: acme && { ...acme, words: this.#acmeWords(acme) },
            router: router && { ...router, asking: server.settings.get("router"), words: this.#routerWords(router) },
            funnel: funnel && { ...funnel, asking: server.settings.get("funnel"), words: this.#funnelWords(funnel) },
            tests: { words: this.#testWords(server.reports[0] ?? null), reports: server.reports },
        };
    }

    // How Tailscale Funnel stands, in words (funnel.js)
    #funnelWords({ working, url, port, error, retryAt }) {
        const { server } = this;

        if (!server.settings.get("funnel")) {
            return "Tailscale Funnel isn't asked for. It's the way in for a home whose provider shares its address (CGNAT), where no router setting helps: free, with a Tailscale account.";
        }

        if (!server.settings.get("internet")) {
            return "Tailscale Funnel isn't asked for while the server's closed to the internet.";
        }

        if (server.tunnelError) {
            return server.tunnelError;
        }

        if (working && !url) {
            return "Asking Tailscale for Funnel…";
        }

        if (error || !url) {
            return `Tailscale Funnel isn't open: ${error?.message ?? "it wasn't asked."}${retryAt ? ` It asks again at ${retryAt.slice(11, 16)} (UTC), or now if you ask.` : ""}`;
        }

        return `Tailscale Funnel brings the internet to the server at ${url}, with Tailscale's own certificate, through the tunnel on this computer alone (port ${port}). Players type ${url.replace(/^https:\/\//, "")} in the game.`;
    }

    /** Tailscale Funnel asked for again, now (after allowing it, or signing in to Tailscale). */
    async askFunnel() {
        const { server } = this;

        if (!server.funnel || !server.settings.get("internet") || !server.settings.get("funnel")) {
            throw new Refused(409, "no-funnel", "Tailscale Funnel is asked for only while the server's open to the internet and “Tailscale Funnel” is on in Settings.");
        }

        await server.followFunnel();
        await server.funnel.refresh();

        return { internet: this.internet() };
    }

    // What the latest test of reaching the server from elsewhere said, in words
    #testWords(report) {
        if (!report) {
            return `Not tested from outside yet. On a phone on its cellular data (not this Wi-Fi), ${this.server.internetAddresses().length ? "scan the code below, or " : ""}open the game, add the server by its internet address in Multiplayer, Known Servers, and use “Test from outside”: what it finds comes back here.`;
        }

        const at = `${report.at.slice(0, 10)} ${report.at.slice(11, 16)} (UTC)`;
        const reached = report.results.filter((one) => one.ok);
        const missed = report.results.filter((one) => !one.ok);
        const list = (ones, say) => ones.map(say).join("; ");
        const found = [
            reached.length ? `reached it at ${list(reached, (one) => `${one.address}${one.ms !== null ? ` (${one.ms} ms${one.socket ? ", and played there" : ""})` : ""}`)}` : null,
            missed.length ? `couldn't at ${list(missed, (one) => `${one.address}${one.error ? ` (${one.error})` : ""}`)}` : null,
        ]
            .filter(Boolean)
            .join(", and ");

        if (report.from === "home") {
            return `Last tested ${at} from this server's own Wi-Fi: ${found}. From here that doesn't show the internet can reach it: test from a phone on its cellular data.`;
        }

        // (Through Funnel, from wherever Tailscale says it came from; "tunnel" if it didn't say)
        const where = [report.tunnel ? "through Tailscale Funnel" : null, report.address !== "tunnel" ? `from ${report.address}` : null].filter(Boolean).join(", ");

        return `Last tested ${at} from the internet (${where}): ${found}.`;
    }

    /**
     * What a game found trying to reach the server ("Test this server", from anywhere: the game
     * says what it tried, `results` [{ address, ok, ms, socket, error }], and it's kept if they're
     * this server's own addresses), with where the report came from (`request`: the guards' say).
     * The last 5 are kept. Returns { report, words }.
     */
    async report(body, { address, from, tunnel = false }) {
        const { server } = this;
        const own = new Set([...server.addresses(), ...server.secureAddresses(), ...server.internetAddresses()].map((one) => one.toLowerCase()));
        const given = Array.isArray(body?.results) ? body.results.slice(0, 8) : [];
        const results = given
            .filter((one) => typeof one?.address === "string" && one.address.length <= 200)
            .map((one) => ({
                address: one.address.toLowerCase().replace(/\/+$/, ""),
                ok: one.ok === true,
                socket: one.socket === true,
                ms: Number.isFinite(one.ms) ? Math.round(Math.min(Math.max(one.ms, 0), 60000)) : null,
                error: typeof one.error === "string" ? one.error.replace(/[^\x20-\x7e]/g, "").slice(0, 120) || null : null,
            }))
            .filter((one) => own.has(one.address));

        if (!results.length) {
            throw new Refused(400, "bad-request", "A test's report says which of this server's addresses it tried.");
        }

        const report = { at: new Date().toISOString(), from, tunnel: Boolean(tunnel), address, results };
        const reached = results.filter((one) => one.ok).length;

        server.reports = [report, ...server.reports].slice(0, 5);
        await this.journal(`A game tested reaching the server from ${from === "home" ? "its own Wi-Fi" : `the internet (${address})`}: it reached ${reached} of the ${results.length} address${results.length === 1 ? "" : "es"} it tried.`);

        return { report, words: this.#testWords(report) };
    }

    // How the router stands, in words (router.js): what it forwards, how the internet sees this
    // home, whether the server reached itself; or why it won't, and how to forward it by hand
    #routerWords({ on, working, methodLabel, gateway, lan, mappings, pinhole, external, seen, sharing, hairpin, error, retryAt }) {
        const { server } = this;
        const port = server.port;
        const byHand = `Forward it by hand: in the router's settings${gateway ? ` (at http://${gateway}/)` : ""}, send TCP port ${port} to this computer${lan ? ` (${lan})` : ""}, port ${port}.`;
        const listed = (ports) => (ports.length > 1 ? `${ports.slice(0, -1).join(", ")} and ${ports.at(-1)}` : ports[0]);

        if (!server.settings.get("internet")) {
            return "The router isn't asked: the internet isn't answered.";
        }

        if (!server.settings.get("router")) {
            return `The router isn't asked (“Ask the router” is off in Settings). ${byHand}`;
        }

        if (working && !mappings.length) {
            return "Asking the router to let the internet in…";
        }

        if (!on || error) {
            return `The router wouldn't let the internet in: ${error?.message ?? "it wasn't asked."} ${byHand}${retryAt ? ` It asks again at ${retryAt.slice(11, 16)} (UTC).` : ""}`;
        }

        const lines = [`The router (${methodLabel}) sends the internet's port ${listed(mappings.map(({ external }) => external))} to this computer${mappings.some(({ lifetime }) => lifetime) ? ", asked again as it runs out" : ""}. Its public address is ${external ?? "unknown"}.`];

        if (sharing === "carrier") {
            lines.push(`But that's an address a provider shares between homes (CGNAT): the internet can't reach the server through the router. Ask the provider for a public address of your own, or use a tunnel.`);
        } else if (sharing === "double") {
            lines.push(`But that's a private address: another router stands between this one and the internet. Forward the port on that one too.`);
        } else if (sharing === "beyond") {
            lines.push(`But the internet sees this home as ${seen}: another NAT (a provider's) stands beyond the router, and the internet can't reach the server this way.`);
        } else if (hairpin === true) {
            lines.push("The server reached itself by its public address: the port is open.");
        } else if (hairpin === false) {
            lines.push("The server couldn't reach itself by its public address. Many routers can't do that, so it proves nothing: try from a phone on its cellular data.");
        }

        if (pinhole) {
            lines.push(`Over IPv6, the router's firewall lets the internet in to ${pinhole.address}.`);
        }

        return lines.join(" ");
    }

    /** The router asked again (what it forwards, and how far the internet gets), now. */
    async askRouter() {
        const { server } = this;

        if (!server.router || !server.settings.get("internet") || !server.settings.get("router")) {
            throw new Refused(409, "no-router", "The router's asked only while the internet's answered and “Ask the router” is on in Settings.");
        }

        await server.router.refresh();

        return { internet: this.internet() };
    }

    // How getting free certificates stands, in words
    #acmeWords({ names, label, working, renewAt, retryAt, last, issued, pointedAt }) {
        const day = (when) => when.slice(0, 10);
        const pointed = pointedAt ? ` The name points at ${pointedAt}.` : "";

        if (working) {
            return `Getting a certificate for ${names.join(", ")} from Let's Encrypt (${routeWords(label)})…`;
        }

        if (last && !last.ok) {
            return `Couldn't get a certificate for ${names.join(", ")}: ${last.message} It tries again ${retryAt ? `at ${retryAt.slice(11, 16)} on ${day(retryAt)} (UTC)` : "later"}, or now if you ask.${pointed}`;
        }

        return issued
            ? `Gets its certificate for ${names.join(", ")} from Let's Encrypt (${routeWords(label)}) and renews it itself: next about ${day(renewAt)}.${pointed}`
            : `Set to get a certificate for ${names.join(", ")} from Let's Encrypt (${routeWords(label)}).${pointed}`;
    }

    /** What getting a free certificate needs, for the page's form: the routes, the DNS hosts (and where each's token comes from), the CA's terms of service. */
    async acmeChoices() {
        const terms = await this.server.certifier.terms();

        return { routes: ROUTES, hosts: DNS_HOSTS, terms, tokens: this.server.certifier.tokens?.where ?? null };
    }

    /**
     * A free certificate's route set up (certify.js setUp): checked, kept, and a certificate asked
     * for at once. Refused, saying why, if it can't be (the token's never said back, nor journalled).
     */
    async setUpAcme(body, { by = null } = {}) {
        const { route, name = null, host = null, token = null, address = null, email = null, agree = false } = body ?? {};
        let state;

        try {
            state = await this.server.certifier.setUp({ route, name, host, token, address, email: email || null, agree });
        } catch (error) {
            throw new Refused(400, "acme", error.message);
        }

        await this.journal(`Free certificates from Let's Encrypt were set up (${routeWords(state.label)}) for ${state.names.join(", ")}${by ? ` by ${by}` : ""}.`);

        return { internet: this.internet() };
    }

    /** A free certificate asked for now, not waiting for its time (or its next try). */
    async renewAcme({ by = null } = {}) {
        if (!this.server.certifier.state()) {
            throw new Refused(409, "no-acme", "Free certificates aren't set up.");
        }

        this.server.certifier.renew({ force: true }).catch(() => {});
        await this.journal(`A new certificate was asked for now${by ? ` by ${by}` : ""}.`);

        return { internet: this.internet() };
    }

    /** Free certificates no longer got (the route and its token forgotten); the certificate there is stays till it runs out, or it's taken out. */
    async forgetAcme({ by = null } = {}) {
        await this.server.certifier.forget();
        await this.journal(`Free certificates were no longer to be got${by ? ` (${by})` : ""}: the certificate there is stays till it runs out.`);

        return { internet: this.internet() };
    }

    /** A certificate of the owner's own kept and taken up (PEM: its key, and its chain). Refused, saying why, if they can't be used together. */
    async useCertificate({ key, cert }, { by = null } = {}) {
        if (typeof key !== "string" || typeof cert !== "string") {
            throw new Refused(400, "bad-request", "A certificate comes as its key and its chain, each PEM.");
        }

        let info;

        try {
            info = await this.server.useCertificate({ key, cert });
        } catch (error) {
            throw new Refused(400, "certificate", error.message);
        }

        await this.journal(`A certificate for ${info.names.join(", ")} was put in${by ? ` by ${by}` : ""}, running till ${info.notAfter.slice(0, 10)}.`);

        return { internet: this.internet() };
    }

    /** Its certificate let go: the internet's no longer answered. */
    async dropCertificate({ by = null } = {}) {
        await this.server.dropCertificate();
        await this.journal(`The server's certificate was taken out${by ? ` by ${by}` : ""}: it no longer answers the internet.`);

        return { internet: this.internet() };
    }

    /**
     * Whether it's shown to others on the Wi-Fi (nearby.js), in words (§8.2): { on (the setting),
     * as (the name it's shown under), refused ({ code, message }), words }.
     */
    bonjour() {
        const setting = this.server.settings.get("bonjour");
        const { available, as, refused } = this.server.nearby.state();
        const words = !available
            ? "This server runs without Bonjour: players type its address."
            : !setting
              ? "Not shown to others on the Wi-Fi, nor looking for them: Bonjour is off in Settings. Players type the address."
              : refused
                ? refused.message
                : as
                  ? `Shown to others on the Wi-Fi as “${as}”, and looking for the servers near it.`
                  : "Showing it to others on the Wi-Fi…";

        return { on: setting && available, as, refused, words };
    }

    /** The server's settings, each with what it's for, its range and its default (storage/settings.js SETTINGS). */
    settings() {
        return this.server.settings.all();
    }

    /**
     * The server's settings changed: each checked first. Some wait for a restart (the ports). Its
     * name's at once: its status says it (so the game's lists and invites, as each asks again),
     * and Bonjour's advert's made again under it (nearby.js refresh, after SETTLE).
     */
    async changeSettings(changes, { by = null } = {}) {
        const { server } = this;
        const playedWas = new Map(server.registry.going.map(({ id }) => [id, server.playedAs(server.metaOf(id))]));
        const changed = await server.settings.change(changes);

        if (!changed.ok) {
            throw new Refused(400, "bad-request", changed.reasons.join(" "));
        }

        this.server.registry.refill();
        // (Kept awake, or let sleep, as the settings now have it: registry.js awakeFor)
        this.server.registry.refreshAwake();

        // (Played another way than it was, worldsPlayed changed: each world that's going saved and
        // set aside, to open the way it's now played. Those in it are told what a restart tells
        // them, so their games come back in by themselves)
        if (Object.hasOwn(changes, "worldsPlayed")) {
            await Promise.all(
                [...playedWas].map(async ([id, was]) => {
                    const now = server.playedAs(server.metaOf(id));

                    if (now === was) {
                        return;
                    }

                    server.closePlaces((place) => place.world === id, "server-restarting");
                    await server.registry.setAside(id, `now played ${now}${by ? ` (changed by ${by})` : ""}`);
                }),
            );
        }

        // (Replicated views turned dark or off: every running world told at once, with no restart)
        if (Object.hasOwn(changes, "replication") || Object.hasOwn(changes, "worldsPlayed")) {
            for (const { id, thread } of server.registry.entries.values()) {
                thread?.replicate(server.viewsFor(server.metaOf(id)));
            }
        }

        // (Public worlds turned off: everyone in one sent out at once, saying why, and nobody
        // let into one till it's on again: api.js enter, play.js. The plan's 6B-13)
        if (changes.publicWorlds === false) {
            const closed = this.server.closePlaces((place) => this.server.metaOf(place.world)?.settings?.public === true, "public-off");

            await this.journal(`Public worlds turned off${by ? ` by ${by}` : ""}: ${closed === 1 ? "1 player was" : `${closed} players were`} sent out, and nobody's let into one till they're on again.`);
        } else if (changes.publicWorlds === true) {
            await this.journal(`Public worlds turned on${by ? ` by ${by}` : ""}.`);
        }

        // (Nanny Mode changed: whoever's in a world now is told at once, access/nanny.js)
        if (Object.keys(changes).some((key) => key.startsWith("nanny"))) {
            // (Turned on: its country file fetched at once, if there's none or an old one)
            this.server.countries.look();
            this.server.play?.renanny();
            // (And whoever's on the broker told how they stand now: broker.js greeting)
            this.server.broker?.refresh();
        }

        this.server.nearby.follow(this.server.settings.get("bonjour"));
        this.server.nearby.refresh();
        // (The tunnel's port, or what's in front of it, changed: whoever's in through it let go, and it's opened again as it's set)
        if (Object.hasOwn(changes, "tunnelPort") || Object.hasOwn(changes, "front") || Object.hasOwn(changes, "frontHost")) {
            await this.server.closeTunnel();
        }

        this.server.closeToInternet();
        this.server.followRouter();
        this.server.followFunnel();

        // (The broker turned off, everyone on it let go; relaying turned on or off, its lists told again)
        if (changes.broker === false) {
            this.server.broker?.closeWhere(() => true);
        } else if (Object.hasOwn(changes, "relaying")) {
            this.server.broker?.refresh();
        }

        const words = ([key, value]) => (Array.isArray(value) ? `${key} (${value.length} listed)` : key !== "name" ? `${key} ${value}` : value ? `name “${value}”` : `name the computer's own (“${this.server.ownName}”)`);

        await this.journal(`The server's settings were changed${by ? ` by ${by}` : ""}: ${Object.entries(changes).map(words).join(", ")}.`);

        return { settings: this.settings(), restart: ["port", "adminPort"].some((key) => Object.hasOwn(changes, key)) };
    }

    /** The creator keys (they make worlds). */
    creators() {
        return this.server.access.secrets.creators();
    }

    /** A new creator key, labelled. Returns { key (shown this once), creator }. */
    async issueCreator(label, { by = null } = {}) {
        const made = await this.server.access.secrets.issueCreator(label);

        await this.journal(`A creator key, "${made.creator.label}", was made${by ? ` by ${by}` : ""}.`);

        return made;
    }

    /** A creator key revoked. */
    async revokeCreator(id, { by = null } = {}) {
        if (!(await this.server.access.secrets.revokeCreator(id))) {
            throw new Refused(404, "no-key", "There's no such creator key working.");
        }

        await this.journal(`A creator key (${id}) was revoked${by ? ` by ${by}` : ""}.`);

        return { revoked: id };
    }

    /** A new admin key (the old no longer works). Returns it: shown this once. */
    async newAdminKey() {
        const key = await this.server.access.secrets.newAdminKey();

        this.server.adminKey = key;
        await this.journal("A new admin key was made, on the server's own computer: the old one no longer works.");

        return { key };
    }

    /**
     * What's happened (§10 Activity): the server's journal and every world's, newest first, at
     * most `lines` of them; each { when, world (its id, or null for the server's), name, text }.
     */
    async activity(lines = ACTIVITY_LINES) {
        const read = async (file, world, name) =>
            (await readFile(file, "utf8").catch(() => ""))
                .split("\n")
                .slice(-lines - 1)
                .map((line) => /^(\S+) (.*)$/.exec(line))
                .filter(Boolean)
                .map(([, when, text]) => ({ when, world, name, text }));

        const all = [
            ...(await read(path.join(this.server.root, SERVER_JOURNAL), null, "The server")),
            ...(await Promise.all([...this.server.worlds.values()].map((stored) => read(path.join(stored.folder, JOURNAL), stored.id, stored.meta.name)))).flat(),
        ];

        return all.sort((a, b) => b.when.localeCompare(a.when)).slice(0, lines);
    }

    /**
     * How it's been keeping up (history.js): the last day (`span` "day": a point every two
     * minutes) or week ("week": every fifteen) of what Health charts, each world's with its name,
     * a deleted world's left out. { span, step, end, series: [{ id, world, name, title, unit,
     * limit, values }] }.
     */
    history(span = "day") {
        const read = this.server.history.read(span, Date.now(), { most: CHART_POINTS });
        const short = (value) => (value === null ? null : Number(value.toPrecision(4)));

        return {
            ...read,
            series: read.series.filter((one) => one.world === null || this.server.worlds.has(one.world)).map((one) => ({ ...one, name: one.world ? this.server.metaOf(one.world).name : null, values: one.values.map(short) })),
        };
    }

    /**
     * How the server's keeping up (§10 Health): for each world going, its steps (mean, 99th
     * percentile, worst), the whole of each look at it (ticks: its steps, what's sent, saved and
     * made ahead with them), how much of its clock's time it's played lately (pace: 1, unless it
     * fell behind and let time go; dropped: all it has, ms), its memory, how many are in its battle (actors), its thread's CPU time
     * (cpu: µs, user and system), what it's made ahead between steps (made: chunks, tiles of
     * buildings' insides), its players, its latest save's size, whether it's slow, and its last
     * late steps, the latest first, each with its parts (late: server-metrics.js lateOf);
     * and the server's own memory and the machine's load.
     */
    async health() {
        const worlds = [];

        for (const entry of this.server.registry.going) {
            const state = entry.thread.state;
            const save = await stat(path.join(entry.stored.folder, STATE, NOW)).catch(() => null);
            const steps = state?.steps ?? null;

            worlds.push({
                id: entry.id,
                name: entry.stored.meta.name,
                life: entry.life,
                steps,
                ticks: state?.ticks ?? null,
                pace: state?.pace ?? 1,
                dropped: state?.dropped ?? 0,
                slow: (steps?.p99 ?? 0) > SLOW_STEP,
                memory: state?.memory ?? null,
                actors: state?.actors ?? null,
                cpu: state?.cpu ?? null,
                made: state?.made ?? null,
                players: state?.players.filter((one) => one.id).length ?? 0,
                present: state?.present ?? 0,
                save: save?.size ?? null,
                late: this.server.metrics.lateOf(entry.id),
            });
        }

        const memory = process.memoryUsage();

        return {
            health: worlds.some((world) => world.slow) ? "slow" : "ok",
            worlds,
            server: { rss: memory.rss, heap: memory.heapUsed, uptime: Date.now() - this.started },
            // (How worlds are kept, and how the two stores compare where both are: world-server.js storing)
            storing: this.server.storing(),
            machine: { memory: os.totalmem(), free: os.freemem(), load: os.loadavg(), cores: os.availableParallelism?.() ?? os.cpus().length },
        };
    }
}
