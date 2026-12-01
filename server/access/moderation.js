// What whoever runs the server can do about a player (generated/multiplayer_scaling_plan.md 6B-7),
// from the management page's Moderation tab (POST /server/moderation/<action>): mute them, send
// them out, ban them from a world or from the server, lift either, and dismiss a report of them.
// Each is one line in the audit log (storage/audit.js) and one in the server's journal.
//
//   mute     { identity, for, reason, report }   nothing they say is sent, anywhere here, for an
//                                               hour, a day or seven (MUTE_FOR): their record's
//                                               standing.muted, storage/players.js
//   unmute   { identity, reason }                that lifted; and any mute reports put on them
//   kick     { identity } or { world, player }   sent out of every world, or of one (they can come back)
//   ban      { identity, for, reason, report }   from the server, by who they are: for a day, a
//                                               week, thirty days, or for good (BAN_FOR)
//            { world, player, for, reason, report }   from one world: its own ban (access/world.js)
//   unban    { identity } or { world, player }   either lifted
//   rename   { world, player, slot, name, reason, report }   one of their heroes kept in a world
//                                               given another name: they're sent out of it first,
//                                               and come back as that
//   dismiss  { report, reason }                  a report answered with nothing done: marked so,
//                                               and the mute it put on whoever it's about lifted
//
// A mute and a server ban hold to a person, so they need the player to have come in by their own
// identity; one who came by a key alone can be sent out of a world or banned from it. An action
// that names a report marks it looked at and "upheld" (access/reports.js).

import { isPlayerId } from "../../client/js/core/player.js";
import { keyOf } from "./reports.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;

/** How long a mute can be for, by name (ms). */
export const MUTE_FOR = Object.freeze({ hour: HOUR, day: DAY, week: 7 * DAY });

/** How long a ban can be for, by name (ms; `forever`: till it's lifted). */
export const BAN_FOR = Object.freeze({ day: DAY, week: 7 * DAY, month: 30 * DAY, forever: null });

/**
 * How long a world's own mute can be for, and a moderator's ban, by name (hours): a day at most
 * (policy.js MODERATOR.hours). The plan's 6B-15.
 */
export const WORLD_FOR = Object.freeze({ hour: 1, day: 24 });

/** What a world's owner or moderator can ask for of their own world (inWorld). */
export const WORLD_ACTIONS = Object.freeze(["mute", "unmute", "kick", "ban", "dismiss"]);

/** What the page can ask for. */
export const MODERATION_ACTIONS = Object.freeze(["mute", "unmute", "kick", "ban", "unban", "rename", "dismiss"]);

/**
 * A hero's name as the game keeps one (client/js/app/hero-basics.js cleanName: letters, spaces,
 * apostrophes and hyphens, single-spaced, 20 at most), or "" for none.
 */
export const heroName = (name) => String(name ?? "").replace(/[^\p{L}\p{M}' -]/gu, "").replace(/\s+/g, " ").trim().slice(0, 20).trim();

/** Refused: `status` and `error` as the API says them. */
export class ModerationRefused extends Error {
    constructor(status, error, message) {
        super(message);
        Object.assign(this, { status, error });
    }
}

const bad = (message) => new ModerationRefused(400, "bad-request", message);

export class Moderation {
    /** @param {object} server - The world server (world-server.js): its players, reports, audit log, play and management. */
    constructor(server, { clock = Date.now } = {}) {
        Object.assign(this, { server, clock });
    }

    get #players() {
        return this.server.access.players;
    }

    // The address a player last came from, if it was the internet's: where they are now, else
    // the latest any world keeps of them. Null for one who only ever came from home
    #lastInternetAddress(identity) {
        const here = [...(this.server.play?.places.values() ?? [])].find((place) => place.identity === identity);

        if (here) {
            return here.from === "internet" ? here.address : null;
        }

        const kept = [...this.server.worlds.keys()].map((world) => this.server.access.world(world)?.playerByIdentity(identity)).filter((player) => player?.address).sort((a, b) => Date.parse(b.seen) - Date.parse(a.seen))[0];

        return kept && !this.server.isHome(kept.address) ? kept.address : null;
    }

    // Who an action's about: someone the server knows by their own identity, or a world's player
    #target({ identity = null, world = null, player = null, report = null } = {}, { person = false } = {}) {
        if (identity !== null) {
            const record = isPlayerId(identity) ? this.#players?.get(identity) : null;

            if (!record) {
                throw new ModerationRefused(404, "no-player", "The server knows no player by that identity.");
            }

            // (By the hero's name a report of them gave too, where it names one: what whoever reads this saw in the world)
            const hero = typeof report === "string" ? this.server.playerReports?.get(report)?.about : null;

            return { identity, world: null, player: null, name: hero?.identity === identity && hero.name && hero.name !== record.name ? `${hero.name} (${record.name})` : record.name };
        }

        if (person) {
            throw bad("That holds to a person, so it needs the player's own identity: one who came in by a key alone can be sent out of a world or banned from it instead.");
        }

        const one = typeof world === "string" && typeof player === "string" ? this.server.access.world(world)?.player(player) : null;

        if (!one) {
            throw new ModerationRefused(404, "no-player", "There's no such player in that world.");
        }

        return { identity: null, world, player, name: one.playerName ?? "" };
    }

    // The report an action answers, marked looked at and upheld
    async #upheld(report, by) {
        if (typeof report === "string" && this.server.playerReports?.get(report)) {
            await this.server.playerReports.review(report, { by, outcome: "upheld" });

            return report;
        }

        return null;
    }

    async #done(line, words) {
        const kept = this.server.audit.add(line);

        await this.server.manage.journal(words);

        return kept;
    }

    /**
     * One of MODERATION_ACTIONS done (`by`, who: as the journals say it). Returns { audit, ... }:
     * the audit line, and what came of it. Throws a ModerationRefused.
     */
    async act(action, asked = {}, { by = "the admin" } = {}) {
        if (!MODERATION_ACTIONS.includes(action)) {
            throw bad("There's no such action.");
        }

        const now = this.clock();
        const reason = typeof asked.reason === "string" ? asked.reason.trim() : "";

        if (action === "dismiss") {
            const reviewed = typeof asked.report === "string" ? await this.server.playerReports?.review(asked.report, { by, lift: true, outcome: "dismissed" }) : null;

            if (!reviewed) {
                throw new ModerationRefused(404, "no-report", "There's no report by that id.");
            }

            if (reviewed.lifted) {
                this.server.play?.remute();
            }

            const { about, world, id } = reviewed.report;

            return { audit: await this.#done({ by, action, target: { ...about, world }, reason, report: id }, `Report ${id} of ${about.name || about.player} dismissed by ${by}${reviewed.lifted ? ": their mute lifted" : ""}.`), lifted: reviewed.lifted };
        }

        if (action === "mute") {
            if (!Object.hasOwn(MUTE_FOR, asked.for)) {
                throw bad("A mute is for an hour, a day or a week.");
            }

            const target = this.#target(asked, { person: true });
            const until = now + MUTE_FOR[asked.for];

            this.#players.mute(target.identity, { until, by, why: reason });
            this.server.play?.restand();

            return { audit: await this.#done({ by, action, target, reason, report: await this.#upheld(asked.report, by), until }, `${target.name} muted by ${by} till ${new Date(until).toISOString()}.`), until: new Date(until).toISOString() };
        }

        if (action === "unmute") {
            const target = this.#target(asked, { person: true });
            const had = this.#players.isMuted(target.identity, now);

            this.#players.mute(target.identity, null);

            // (And what reports put on them, wherever: by who they are)
            const lifted = (await this.server.playerReports?.lift(keyOf({ identity: target.identity }))) === true;

            this.server.play?.restand();
            this.server.play?.remute();

            return { audit: await this.#done({ by, action, target, reason }, `${target.name}'s mute lifted by ${by}.`), unmuted: had || lifted };
        }

        if (action === "kick") {
            const target = this.#target(asked);
            const kicked = this.server.closePlaces((place) => (target.identity ? place.identity === target.identity : place.world === target.world && place.player === target.player), "kicked");

            return { audit: await this.#done({ by, action, target, reason, report: await this.#upheld(asked.report, by) }, `${target.name || target.player} sent out by ${by}.`), kicked };
        }

        if (action === "rename") {
            const target = this.#target({ world: asked.world, player: asked.player });
            const stored = this.server.worlds.get(target.world);
            const name = heroName(asked.name);
            const slot = Number(asked.slot);

            if (stored.meta.heroes !== "kept") {
                throw bad("This world's heroes are brought from their players' devices, so a new name wouldn't hold: mute or ban them instead.");
            }

            if (name.length < 2 || name !== String(asked.name ?? "").trim()) {
                throw bad("A hero's name is 2 to 20 letters, with spaces, apostrophes and hyphens.");
            }

            const thread = this.server.registry.entries.get(target.world)?.thread;
            const inPlay = (thread?.state?.players ?? []).find((one) => one.player === target.player && one.slot === slot)?.name ?? null;
            const was = (await stored.store.characters.list(target.player)).find((hero) => hero.slot === slot)?.name ?? inPlay;

            if (was === null) {
                throw new ModerationRefused(404, "no-hero", "They've no hero kept in that world by that number.");
            }

            // (Out of the world first: a hero in it is the world's, and its name every game's copy's)
            this.server.closePlaces((place) => place.world === target.world && place.player === target.player, "kicked");

            // (By the world's own thread while it runs, after whatever it's keeping; else where the file lies)
            const renameFile = async () => {
                const character = await stored.store.characters.get(target.player, slot);

                await stored.store.characters.keep(target.player, { ...character, hero: { ...character.hero, name } }, { slot });

                return true;
            };
            const ok = thread ? (await thread.rename(target.player, slot, name)).ok : await renameFile();

            if (!ok) {
                throw new ModerationRefused(404, "no-hero", "They've no hero kept in that world by that number.");
            }

            return { audit: await this.#done({ by, action, target: { ...target, name: target.name || was || "" }, reason: reason || `${was ?? "A hero"} renamed ${name}`, report: await this.#upheld(asked.report, by) }, `${was ?? "A hero"} of ${target.name || target.player} in world ${target.world} renamed ${name} by ${by}.`), renamed: { slot, was, name } };
        }

        if (action === "ban") {
            if (!Object.hasOwn(BAN_FOR, asked.for)) {
                throw bad("A ban is for a day, a week, a month, or for good.");
            }

            const target = this.#target(asked);
            const until = BAN_FOR[asked.for] === null ? null : now + BAN_FOR[asked.for];
            const till = until === null ? "for good" : `till ${new Date(until).toISOString()}`;

            if (target.identity) {
                this.#players.ban(target.identity, { until, by, why: reason });
                // (Their network closed to newcomers a while, if they last came from the internet: networks.js)
                this.server.networks?.ban(this.#lastInternetAddress(target.identity), target.identity);
                this.server.closePlaces((place) => place.identity === target.identity, "banished");
            } else {
                await this.server.access.ban(target.world, target.player, { by, until });
                this.server.closePlaces((place) => place.world === target.world && place.player === target.player, "banned");
            }

            return { audit: await this.#done({ by, action, target, reason, report: await this.#upheld(asked.report, by), until }, `${target.name || target.player} banned from ${target.identity ? "the server" : `world ${target.world}`} by ${by}, ${till}.`), until: until === null ? null : new Date(until).toISOString() };
        }

        // (unban)
        const target = this.#target(asked);

        if (target.identity) {
            this.server.networks?.lift(target.identity);
        }

        const unbanned = target.identity ? this.#players.isBanned(target.identity, now) && this.#players.ban(target.identity, null) : await this.server.access.unban(target.world, target.player, { by });

        return { audit: await this.#done({ by, action, target, reason }, `${target.name || target.player}'s ban from ${target.identity ? "the server" : `world ${target.world}`} lifted by ${by}.`), unbanned: Boolean(unbanned) };
    }

    /**
     * One of WORLD_ACTIONS done in a world by its owner or a moderator (`by`; policy.js has said
     * they may): to a player of it by their id there (`asked.player`), never by who they are, so
     * it holds in that world alone.
     *
     *   mute     { player, for, reason, report }   nothing they say in this world is sent, for an
     *                                             hour or a day (WORLD_FOR): access/world.js mute
     *   unmute   { player, reason }                that lifted
     *   kick     { player, reason, report }        sent out (they can come back)
     *   ban      { player, for, reason, report }   from this world: for an hour or a day, or, an
     *                                             owner's, as long as BAN_FOR says
     *   dismiss  { report, reason }                a report made in this world answered with nothing done
     *
     * A report named must be one made in this world. Each is a line in the audit log, as act's.
     */
    async inWorld(world, action, asked = {}, { by = "an owner" } = {}) {
        if (!WORLD_ACTIONS.includes(action)) {
            throw bad("There's no such action.");
        }

        if (asked.report !== undefined && asked.report !== null && this.server.playerReports?.get(asked.report)?.world !== world) {
            throw new ModerationRefused(404, "no-report", "There's no report by that id in this world.");
        }

        const { player = null, reason, report = null } = asked;

        if (action === "dismiss") {
            return this.act("dismiss", { report, reason }, { by });
        }

        if (action === "kick") {
            return this.act("kick", { world, player, reason, report }, { by });
        }

        if (action === "ban") {
            if (Object.hasOwn(WORLD_FOR, asked.for)) {
                const target = this.#target({ world, player });
                const until = this.clock() + WORLD_FOR[asked.for] * HOUR;

                await this.server.access.ban(world, player, { by, until });
                this.server.closePlaces((place) => place.world === world && place.player === player, "banned");

                return { audit: await this.#done({ by, action, target, reason: typeof reason === "string" ? reason.trim() : "", report: await this.#upheld(report, by), until }, `${target.name || player} banned from world ${world} by ${by}, till ${new Date(until).toISOString()}.`), until: new Date(until).toISOString() };
            }

            return this.act("ban", { world, player, for: asked.for, reason, report }, { by });
        }

        const target = this.#target({ world, player });
        const access = this.server.access.world(world);
        const why = typeof reason === "string" ? reason.trim() : "";

        if (action === "unmute") {
            const had = access.isMuted(player, new Date(this.clock()));

            await access.mute(player, null);
            this.server.play?.restand();

            return { audit: await this.#done({ by, action, target, reason: why }, `${target.name || player}'s mute in world ${world} lifted by ${by}.`), unmuted: had };
        }

        if (!Object.hasOwn(WORLD_FOR, asked.for)) {
            throw bad("A mute in a world is for an hour or a day.");
        }

        const until = this.clock() + WORLD_FOR[asked.for] * HOUR;

        await access.mute(player, { until, by, why });
        this.server.play?.restand();

        return { audit: await this.#done({ by, action, target, reason: why, report: await this.#upheld(report, by), until }, `${target.name || player} muted in world ${world} by ${by} till ${new Date(until).toISOString()}.`), until: new Date(until).toISOString() };
    }

    /**
     * For a world's owner or moderator: the reports made in it, newest first (who made each and
     * who it's of by their ids in the world and their names, never by who they are on the
     * server); who's muted or banned in it; who's in it now, by name; and how long a mute or ban can be.
     */
    overviewOf(world) {
        const access = this.server.access.world(world);
        const now = new Date(this.clock());
        const local = ({ player, name }) => ({ player, name });
        const reports = (this.server.playerReports?.list().reports ?? []).filter((report) => report.world === world).map(({ id, at, why, by, about, lines, note, reviewed, held }) => ({ id, at, why, by: local(by), about: local(about), lines, ...(note ? { note } : {}), reviewed, ...(held ? { held } : {}) }));
        const players = (access?.players() ?? []).map(({ id }) => access.player(id));
        const inPlay = this.server.registry.entries.get(world)?.thread?.state?.players ?? [];
        // (A player's name: their hero's in the world now, else the one they go by on the server, else what a report of them called them)
        const nameOf = (id) => inPlay.find((one) => one.player === id)?.name ?? access?.player(id)?.playerName ?? reports.find((report) => report.about.player === id && report.about.name)?.about.name ?? "";

        return {
            world,
            reports,
            muted: players.filter((one) => access.isMuted(one.id, now)).map((one) => ({ player: one.id, name: nameOf(one.id), ...one.muted })),
            banned: players.filter((one) => one.role === "banned" && !access.lapse(one.id, now)).map((one) => ({ player: one.id, name: nameOf(one.id), at: one.banned?.at ?? null, until: one.banned?.until ?? null })),
            here: [...(this.server.play?.places.values() ?? [])].filter((place) => place.world === world).map((place) => ({ player: place.player, role: place.role, name: nameOf(place.player) })),
            muteFor: Object.keys(WORLD_FOR),
            banFor: Object.keys(WORLD_FOR),
        };
    }

    /**
     * For the Moderation tab: the reports (newest first) and who they've muted; everyone muted or
     * banned by whoever runs the server; who's in a world now, by their identity; the worlds'
     * names; and the audit log's latest lines.
     */
    async overview() {
        const reports = this.server.playerReports?.list() ?? { reports: [], muted: [] };

        // (The heroes whoever each waiting report is about has kept in its world, to rename one)
        for (const report of reports.reports.filter((one) => !one.reviewed)) {
            const stored = this.server.worlds.get(report.world);

            const keptThere = stored?.meta.heroes === "kept" ? (await stored.store.characters.list(report.about.player).catch(() => [])).map(({ slot, name }) => ({ slot, name })) : [];
            // (And one in the world now that's never been kept yet: as its thread says)
            const inPlay = stored?.meta.heroes === "kept" ? (this.server.registry.entries.get(report.world)?.thread?.state?.players ?? []).filter((one) => one.player === report.about.player && Number.isInteger(one.slot) && !keptThere.some(({ slot }) => slot === one.slot)).map(({ slot, name }) => ({ slot, name })) : [];

            report.heroes = [...keptThere, ...inPlay];
        }

        const here = [...(this.server.play?.places.values() ?? [])].map((place) => ({ world: place.world, player: place.player, identity: place.identity ?? null }));

        return { ...reports, retention: this.server.retention?.state() ?? null, standing: this.#players?.standing(this.clock()).map((one) => ({ ...one, muted: untilOf(one.muted), banned: untilOf(one.banned) })) ?? [], here, worlds: Object.fromEntries([...this.server.worlds].map(([id, stored]) => [id, stored.meta?.name ?? id])), audit: this.server.audit.list(50), muteFor: Object.keys(MUTE_FOR), banFor: Object.keys(BAN_FOR) };
    }
}

// A mute or a ban as the page is told it: its end as a date
const untilOf = (held) => (held ? { ...held, until: held.until === null ? null : new Date(held.until).toISOString() } : null);
