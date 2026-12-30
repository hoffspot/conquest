// The world server's own settings (generated/world_server_plan.md §5.1, §10), kept in server.json
// in its data folder, written only by the server. Every setting has a schema (SETTINGS: its kind,
// its range, its default), and a change is checked against it before it's written: a bad value is
// refused with the reason. The file carries its version (configVersion) and the server that wrote
// it; one kept by an older server is brought forward a step at a time (SETTINGS_STEPS: renaming
// or changing what one means), after a copy's been made of it; one kept by a newer server is
// refused. A setting added needs no step: it's filled in with its default. Keys it doesn't know
// are kept, not dropped, so a newer server's settings come through an older one unharmed.

import { FRONTS } from "../guards.js";
import { countriesReason, NANNY, NANNY_COUNTRIES } from "../access/nanny.js";
import { CAP_RAISED, ceilingReason, LOCKSTEP_MOST, publicReady } from "../access/cap.js";
import { LIMITS } from "../access/limits.js";
import { exists, readJSON, writeJSON } from "./files.js";
import { checkVersion, forward, SERVER_VERSION } from "./versions.js";

/** The settings file's version: bump it, with a step in SETTINGS_STEPS, when one's renamed or comes to mean something else. */
export const CONFIG_VERSION = 2;

/**
 * The steps that bring an older server's settings forward: [n] takes them from version n to n + 1 (and returns them).
 *
 * A server's file has every setting in it, its default written in as the setting's added. So a
 * default changed later reaches no server that already has one, but by a step here that lets the
 * old one go (to be filled in with the new).
 */
export const SETTINGS_STEPS = Object.freeze({
    // (Two switches that shipped at one value and now ship at the other, by the owner's rulings:
    // the pace, 25 December 2026, and the views' own thread, 30 December 2026. What was kept
    // can't say whether it was chosen or only filled in, and it was as they shipped either way)
    1: (values) => Object.fromEntries(Object.entries(values).filter(([key, value]) => !(key === "feedPace" && value === "frame") && !(key === "feedThread" && value === "world"))),
});

/**
 * The most a server takes, which its settings may lower and can't raise (generated/
 * multiplayer_scaling_plan.md 1-13): players in all its worlds together (access/limits.js
 * LIMITS.players), and in any one world (the game's own: core/netplay.js MOST_PLAYERS, which a
 * world's own setting can't pass either, worlds.js WORLD_SETTINGS). A world's players each play a
 * copy of the whole world, step for step, and that's what 8 is the measure of. It goes above 8 a
 * tier at a time (access/cap.js CAP_TIERS), each changed here by hand once the server's ready for
 * public worlds (publicReady) and the tier's soak has passed; and even then only a replicated,
 * public, shared world passes 8 (the plan's 3-33): a world in lockstep never does.
 */
export const CAPS = Object.freeze({ players: LIMITS.players, mostPlayers: CAP_RAISED ?? LOCKSTEP_MOST });

/**
 * How often a world's saved while it's played (the `saveEvery` setting; the scaling plan's
 * 6D-7, server/keeper.js): each war turn, a minute of the world's time, as it ever was; or
 * twice a turn, the second half a turn after the first, so that a world which stops dead has
 * lost half a minute at the most. Each save is the whole world written out in one step of its
 * thread, so twice as often is twice that cost.
 */
export const SAVE_EVERY = Object.freeze(["turn", "half-turn"]);

/**
 * Where a world's view feed makes its frames (the `feedThread` setting; the scaling plan's
 * 4-12, server/feed-worker.js): on the world's own thread, beside its steps, as it ever did; or
 * on a thread of its own, from a copy of what it reads that the world's thread says each step,
 * as it ships since 30 December 2026 (the owner's ruling: the plan's change 188).
 */
export const FEED_THREADS = Object.freeze(["world", "own"]);

/**
 * How a world's view feed paces what it tells of the world at large and of who's come (the
 * `feedPace` setting; core/viewfeed.js PACE): a frame's worth whenever a frame may carry some,
 * as it ever did; or held to so many bytes a second for each player, as it ships since
 * 25 December 2026 (the owner's ruling on the Mac's paced soak: the plan's change 179).
 */
export const FEED_PACES = Object.freeze(["frame", "second"]);

/**
 * Every setting: its kind ("text", "boolean", "integer", "number", "choice": one of its `of`,
 * each with its words, `words`, as the management page lists them; or "list": a list its own
 * `reason` checks, shown on the management page and changed in the settings file), its range (a text's most
 * characters), its default, and what it's for (as the management page says it).
 */
export const SETTINGS = Object.freeze({
    name: { kind: "text", most: 40, default: "", about: "The server's name, as players see it: in the game's lists and its invites, and on the Wi-Fi. Left empty, it's the computer's own" },
    port: { kind: "integer", min: 1, max: 65535, default: 8480, about: "The port players reach the server on (and the management page, from the Wi-Fi, at /admin)" },
    adminPort: { kind: "integer", min: 1, max: 65535, default: 8481, about: "The port the management page answers on, on this computer alone, needing no key" },
    worldsAtOnce: { kind: "integer", min: 1, max: 64, default: 2, about: "How many worlds may be running or loading at once" },
    playersAtOnce: { kind: "integer", min: 1, max: CAPS.players, default: CAPS.players, about: "The most players in all its worlds together at once" },
    mostPlayersCeiling: { kind: "integer", min: 1, max: CAPS.mostPlayers, default: CAPS.mostPlayers, about: "The most players any one world here may take at once: no world's own setting goes above it" },
    setAsideMinutes: { kind: "number", min: 0, max: 1440, default: 2, about: "How long a world with nobody in it waits before it's saved and set aside (minutes)" },
    keepAwake: { kind: "boolean", default: true, about: "Keep the computer awake while players are in" },
    keepAwakeWhen: {
        kind: "choice",
        of: ["players", "public", "always"],
        default: "players",
        words: { players: "Only while players are in", public: "All the time, while a public world here is open", always: "All the time the server runs" },
        about: "When the computer's kept awake (with the setting above on). A computer asleep answers nobody: a public world, which strangers come to at any hour, wants it awake all the time; so does a world friends come back to when its owner isn't about. It costs what the computer draws awake",
    },
    bonjour: { kind: "boolean", default: true, about: "Show this server to others on the Wi-Fi, and list the servers near it (Bonjour)" },
    internet: { kind: "boolean", default: false, about: "Answer the internet (over TLS alone, once the server has a certificate)" },
    router: { kind: "boolean", default: true, about: "Ask the router to let the internet in (PCP, NAT-PMP or UPnP), while the internet's answered" },
    funnel: { kind: "boolean", default: false, about: "Let the internet in through a tunnel (Tailscale Funnel, unless another front's chosen below: for a home whose provider shares its address), while the internet's answered" },
    tunnelPort: { kind: "integer", min: 1, max: 65535, default: 8482, about: "The port a tunnel brings the internet to, on this computer alone" },
    front: {
        kind: "choice",
        of: Object.keys(FRONTS),
        default: "funnel",
        words: { funnel: "Tailscale Funnel (the server asks for it itself)", cloudflared: "Cloudflare Tunnel (cloudflared, run by you, pointed at the tunnel's port)", proxy: "A reverse proxy of your own, pointed at the tunnel's port" },
        about: "What's in front of the tunnel's port: the server believes that front's own header, and no other, for where a visitor is from",
    },
    contact: { kind: "text", most: 120, default: "", about: "How players reach whoever runs this server (an email address, say): shown on its privacy and rules pages, and needed before any world here is public" },
    frontHost: { kind: "text", most: 253, default: "", about: "The name the internet reaches this server by through Cloudflare Tunnel or your own proxy (pellagos.example.com). Tailscale Funnel's is found by itself" },
    broker: { kind: "boolean", default: true, about: "List players' own worlds (hosted in their browsers) here, and help their games connect to them" },
    relaying: { kind: "boolean", default: true, about: "Relay a player's own world through this server when games can't connect to it directly (1 to 5 KB/s for each who's joined)" },
    compress: { kind: "boolean", default: true, about: "Compress what's sent to players' games that ask for it (a world as a player comes in: a sixth the size to download, for a millisecond or two of the server's time). It takes effect for those who connect after it's changed" },
    floodKicks: { kind: "boolean", default: false, about: "Send out a player whose game says far more than a game does for ten seconds or more, with a line in the audit log. Off, what's too much is only let go of, as it always was" },
    storage: {
        kind: "choice",
        of: ["files", "both", "sqlite"],
        default: "files",
        words: { files: "Files alone (as it's always been)", both: "Files, with the database beside them and every read compared", sqlite: "The database's answers, the files still written (to try it: not yet for a server players rely on)" },
        about: "How worlds' heroes and saves are kept. Files alone is the server as it's always been. With the database beside them (pellagos.db), everything's written to both and every read compared, and Health says if they ever disagree: a week of that with no mismatch is what's wanted before anything moves. Takes effect when the server next starts",
    },
    deviceTests: {
        kind: "choice",
        of: ["off", "staff", "everyone"],
        default: "staff",
        words: { off: "Nobody (results are refused)", staff: "Its admin, and worlds' owners and moderators", everyone: "Every player in a world here" },
        about: "Who may send this server the results of the device tests run from the game's debug overlay (how a phone or a computer kept up: frame times, memory, draw calls, a verdict against the targets), for Device tests on this page. Of whoever sends one it keeps their id and name in the world, as a measured run does; a device is told by its kind and screen alone",
    },
    clientBeacons: { kind: "boolean", default: false, about: "Take a beacon a minute from players' games of how the game runs for them (frame times, memory, round trip, errors, build, kind of device), counted together in Health's numbers with nothing kept of who sent it. A player's game sends none with Send crash reports turned off" },
    publicWorlds: { kind: "boolean", default: true, about: "Public worlds here are open. Turned off, everyone in a public world is sent out at once, nobody can go into one, and no world can be made public, till it's on again" },
    anyoneMakes: { kind: "boolean", default: false, about: "Let any player make worlds here from the game with no creator key (Multiplayer, Host on a Server): each their own, up to the most below" },
    madeEach: { kind: "integer", min: 1, max: 20, default: 1, about: "How many worlds each player may make here that way" },
    madeMost: { kind: "integer", min: 1, max: 500, default: 20, about: "How many worlds players may make here that way in all" },
    checkUpdates: { kind: "boolean", default: true, about: "Check once a day whether there's a new version" },
    autoUpdate: { kind: "boolean", default: true, about: "Install new versions by itself, at night when nobody's in (from the hour below, for two hours), or with notice to whoever is (the notice below)" },
    worldsPlayed: {
        kind: "choice",
        of: ["replicated", "each", "lockstep"],
        words: { replicated: "Replicated: every world here, each game sent what's near its hero", each: "Each world's own setting, with Replicated views and New worlds below as they're set", lockstep: "Lockstep, the backup: every world here, each game playing a copy of the whole world" },
        default: "replicated",
        about: "How worlds here are played with those who come in. Lockstep is how they were played before 29 December 2026, kept to go back to if anything's wrong: no world's save is different for it. Changed, each world that's going is saved and opened again, and those in it come back in by themselves",
    },
    replication: {
        kind: "choice",
        of: ["off", "dark", "on"],
        words: { off: "Off: every world's played in lockstep", dark: "Dark: each player's views built and counted, never sent", on: "On: worlds set to replicated may be played, each game sent views" },
        default: "off",
        about: "Replicated views, the netcode for worlds of more than 8 (generated/multiplayer_scaling_plan.md): the switch that turns them off for every world at once, with no update. Off, a world set to them lets nobody in, its save kept as it is. Only while worlds here are played by each one's own setting (above); with them all lockstep, Dark still makes and counts views",
    },
    newWorlds: {
        kind: "choice",
        of: ["lockstep", "replicated"],
        words: { lockstep: "Lockstep: a new world's played as worlds always were", replicated: "Replicated: a new world's played by views, while Replicated views is on" },
        default: "lockstep",
        about: "New worlds: how a world made here is played unless it's said as it's made (generated/multiplayer_scaling_plan.md 3-34). Replicated holds only while Replicated views above is on: otherwise a new world's lockstep, so nobody's kept out of it. Worlds already made don't change, and any world's own setting can still be changed. It counts only while worlds here are played by each one's own setting (above)",
    },
    nanny: {
        kind: "choice",
        of: NANNY.scopes,
        words: { off: "Off: nobody's kept to the quick phrases by the server", public: "Public worlds: those it applies to send and see quick phrases only there", all: "Every world: the same in every world of this server" },
        default: "off",
        about: "Nanny Mode (generated/multiplayer_scaling_plan.md 6B-16): players connecting from a listed country, or from one that can't be told, send and see the quick chat's phrases only. Leave it off until the server can tell a connection's country: till then every connection's is unknown",
    },
    nannyCountries: { kind: "list", reason: countriesReason, default: NANNY_COUNTRIES, about: "Nanny Mode's countries: each with the age its rules protect up to, why, the source and when it was last reviewed. Changed in the settings file; to be reviewed every 90 days" },
    nannyUnknown: { kind: "boolean", default: true, about: "Nanny Mode for a connection whose country can't be told (a missing answer isn't a way out of it)" },
    nannyHoldDays: { kind: "integer", min: 0, max: 365, default: 30, about: "How many days a player seen from a listed country stays in Nanny Mode after (so a VPN doesn't lift it at once)" },
    saveEvery: {
        kind: "choice",
        of: SAVE_EVERY,
        words: { turn: "Each war turn: a minute of the world's time", "half-turn": "Twice a turn: every 30 seconds" },
        default: "turn",
        about: "How often a world's saved while it's played (generated/multiplayer_scaling_plan.md 6D-7). Each save writes the whole world out in one step of its thread, so twice as often halves what a world that stops dead loses and doubles that cost: fine up to 50 players or so, a late step each time with many more. Its five autosaves then go back two and a half minutes, not five. A world takes it when it's next started",
    },
    feedThread: {
        kind: "choice",
        of: FEED_THREADS,
        words: { world: "The world's own thread, beside its steps", own: "A thread of its own, from a copy of the world" },
        default: "own",
        about: "Where a world's views are made (generated/multiplayer_scaling_plan.md 4-12). With many players in a replicated world, making their frames is a third to a half of what its thread does each step: on a thread of their own the world keeps that time for its steps, for some of one more of the computer's cores a world. Someone new to a player is then shown a twentieth of a second later. There's little in it either way with 8 players, and more the more there are. A world takes it when it's next started",
    },
    feedPace: {
        kind: "choice",
        of: FEED_PACES,
        words: { frame: "As fast as each player's link takes it", second: "No more than 8 KB a second for each player" },
        default: "second",
        about: "How fast a replicated world tells its players of the world at large and of who's come into view (generated/multiplayer_scaling_plan.md, gate (b)'s worst second). A war's turn and an invasion's coming are 40 KB told a player within a second, where their mean is 5. Held to 8 KB a second, the war map's news and a crowd's faces come over two or three seconds, and how anyone stands and what they do aren't slowed. A world takes it when it's next started",
    },
    updateHour: { kind: "integer", min: 0, max: 23, default: 3, about: "The hour it installs new versions by itself from, and takes the restart below, this computer's time (3 is 3 in the morning)" },
    updateNotice: { kind: "integer", min: 0, max: 60, default: 0, about: "With players in at that hour, install a new version anyway after this many minutes' notice to them: they're told, sent out as it restarts, and their games bring them back by themselves. 0: it waits for a night when nobody's in" },
    restartEvery: { kind: "integer", min: 0, max: 90, default: 0, about: "Restart by itself once it's been running this many days, at that hour (an update's restart starts the count again). 0: never. A server that's well needs none: turn it on if Health shows its memory climbing week on week" },
    restoreDrillDays: { kind: "integer", min: 0, max: 30, default: 7, about: "Prove the backups restore every this many days, at that hour: each world's newest backup restored into a scratch folder, opened, every hero in it read, and the world stepped. It reads the worlds and changes nothing; an alert says if it fails, or if none has passed in eight days. 0: never" },
    restartNotice: { kind: "integer", min: 1, max: 60, default: 15, about: "How many minutes' notice players in are given before that restart (with nobody in, none's needed)" },
});

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** Why `value` can't be setting `key` (a sentence), or null if it can. */
export function settingReason(key, value) {
    return schemaReason(SETTINGS, key, value);
}

/**
 * Why `value` can't be `key` in `schema` (settings as SETTINGS has them: a world's are another),
 * or null if it can.
 */
export function schemaReason(schema, key, value) {
    const setting = Object.hasOwn(schema, key) ? schema[key] : null;

    if (!setting) {
        return `There's no setting called "${key}".`;
    }

    switch (setting.kind) {
        case "text":
            return textReason(key, value, setting.most);
        case "boolean":
            return typeof value === "boolean" ? null : `${key} must be true or false, not ${JSON.stringify(value)}.`;
        case "list":
            return setting.reason(value);
        case "choice":
            return setting.of.includes(value) ? null : `${key} must be ${setting.of.length > 1 ? "one of " : ""}${setting.of.join(", ")}, not ${JSON.stringify(value)}.`;
        case "integer":
            return Number.isInteger(value) && value >= setting.min && value <= setting.max ? null : `${key} must be a whole number from ${setting.min} to ${setting.max}, not ${JSON.stringify(value)}.`;
        default:
            return Number.isFinite(value) && value >= setting.min && value <= setting.max ? null : `${key} must be a number from ${setting.min} to ${setting.max}, not ${JSON.stringify(value)}.`;
    }
}

/** The most bytes a text setting may take as UTF-8: a Bonjour name's, which the server's name is advertised as. */
export const TEXT_BYTES = 63;

// Why `value` can't be text setting `key` of `most` characters at most, or null if it can: one line,
// with no spaces at either end (empty, it's left to its default's meaning)
function textReason(key, value, most) {
    if (typeof value !== "string") {
        return `${key} must be text, not ${JSON.stringify(value)}.`;
    }

    if ([...value].length > most || new TextEncoder().encode(value).length > TEXT_BYTES) {
        return `${key} must be ${most} characters at most (fewer with accents or symbols).`;
    }

    if (/\p{Cc}/u.test(value) || value !== value.trim()) {
        return `${key} must be one line, with no spaces at either end.`;
    }

    return null;
}

/** Refused: a settings file holding a value its setting can't have (`reason`). */
export class SettingsError extends Error {
    constructor(file, reason) {
        super(`The server's settings (${file}) can't be used: ${reason} Correct it, restore it from a backup, or move it aside to start again from the defaults.`);
        this.name = "SettingsError";
        Object.assign(this, { file, reason });
    }
}

/** The server's settings, as kept in its settings file. */
export class Settings {
    #values;

    constructor(file, values, version = CONFIG_VERSION) {
        /** Where they're kept, and at which version. */
        this.file = file;
        this.version = version;

        this.#values = values;

        /**
         * Whether the server's ready for public worlds, for raising the ceiling on a world's
         * players past 8 (access/cap.js ceilingReason): the server says how it stands (world-
         * server.js publicState); by itself, as nothing's been told.
         */
        this.ready = () => publicReady().ready;
    }

    /**
     * The settings kept in `file` (made with every default, if there's no file): brought forward
     * if an older server kept them (`beforeMoving(file)` told first, to copy them), refused if a
     * newer one did (versions.js NewerDataError) or if one's value can't be (SettingsError).
     * `current` and `steps` are CONFIG_VERSION and SETTINGS_STEPS but for the tests.
     */
    static async open(file, { current = CONFIG_VERSION, steps = SETTINGS_STEPS, beforeMoving = async () => {} } = {}) {
        let stored = {};
        let older = false;

        if (await exists(file)) {
            let document;

            try {
                document = await readJSON(file);
            } catch (error) {
                throw new SettingsError(file, `it isn't JSON (${error.message}).`);
            }

            if (!isObject(document)) {
                throw new SettingsError(file, "it isn't a JSON object.");
            }

            const { configVersion, writtenBy, ...values } = document;
            const what = `The server's settings (${file})`;

            older = checkVersion(what, { found: configVersion, current, writtenBy });

            if (older) {
                await beforeMoving(file);
            }

            stored = older ? forward(what, values, { found: configVersion, current, steps, writtenBy }) : values;
        }

        for (const [key, value] of Object.entries(stored)) {
            const reason = Object.hasOwn(SETTINGS, key) ? settingReason(key, value) : null;

            if (reason) {
                throw new SettingsError(file, reason);
            }
        }

        // (Every setting it knows, those not kept filled in with their defaults; and whatever else
        // was kept, kept)
        const defaults = Object.fromEntries(Object.entries(SETTINGS).map(([key, { default: value }]) => [key, value]));
        const settings = new Settings(file, { ...defaults, ...stored }, current);

        if (older || Object.keys(defaults).some((key) => !Object.hasOwn(stored, key))) {
            await settings.#write(settings.#values);
        }

        return settings;
    }

    /** A setting's value. */
    get(key) {
        if (!Object.hasOwn(SETTINGS, key)) {
            throw new Error(`There's no setting called "${key}".`);
        }

        return this.#values[key];
    }

    /** Every setting it knows, and its value. */
    all() {
        return Object.fromEntries(Object.keys(SETTINGS).map((key) => [key, this.#values[key]]));
    }

    /**
     * Settings changed (`changes`: { key: value }), each checked first: { ok: true } once they're
     * written, or { ok: false, reasons } and nothing changed.
     */
    async change(changes) {
        if (!isObject(changes) || !Object.keys(changes).length) {
            return { ok: false, reasons: ["Nothing to change."] };
        }

        // (Each by its schema; and the ceiling on a world's players, where its schema lets it above 8, by the cap's own rule)
        const reasons = Object.entries(changes)
            .map(([key, value]) => settingReason(key, value) ?? (key === "mostPlayersCeiling" ? ceilingReason(value, this.#values.mostPlayersCeiling, this.ready() === true) : null))
            .filter(Boolean);

        if (reasons.length) {
            return { ok: false, reasons };
        }

        const values = { ...this.#values, ...changes };

        await this.#write(values);
        this.#values = values;

        return { ok: true };
    }

    // Written to its file (atomically), with its version and the server that wrote it
    async #write(values) {
        await writeJSON(this.file, { configVersion: this.version, writtenBy: SERVER_VERSION, ...values });
    }
}
