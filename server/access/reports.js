// Reports of players (generated/multiplayer_scaling_plan.md 6B-6): what a player in a public
// world tells the server's owner of another, from the chat panel's Players tab. The world's host
// hears it (client/js/core/netplay.js Session, "report"), the server makes the report of it
// (server/play.js `report`) and keeps it here, in `reports.json` in its data folder.
//
// A report: { id, at, world, why, by, about, lines, places, reviewed }. `by` and `about` are
// { player, identity, name }: each one's player id in that world, their own identity (storage/
// players.js) or null, and their hero's name. `lines` are the latest lines between the two from
// the chat log (storage/chatlog.js), `places` where each stood ({ by, about }). `reviewed` is
// null till the owner's looked at it ({ at, by, lift }). `note`, on a report the server opened
// itself (anomalies.js: play no person could manage): what it counted.
//
// Two rules, by the clock:
//   - One player makes REPORTS.hour reports an hour at most ("reportMany").
//   - REPORTS.reporters different players reporting the same one within REPORTS.withinMs mutes
//     them: their shouts and what they say to the area channel are refused (Session `muted`) in
//     every world of the server, till the owner has reviewed a report of them and lifted it
//     (`review`). Nobody's banned or sent out by a report: that's a person's to decide.
//
// Who's who: by their own identity where they came in by one, else by their player id in that
// world (`keyOf`).
//
// Kept twelve months (REPORTS.months), and REPORTS.most at most, the oldest let go of first.

import path from "node:path";

import { REPORT_WHYS } from "../../client/js/core/netplay.js";
import { exists, readJSON, writeJSON } from "../storage/files.js";
import { SERVER_VERSION } from "../storage/versions.js";

const DAY = 86400000;

export const REPORTS_FILE = "reports.json";
export const REPORTS_VERSION = 1;

/**
 * How many reports a player may make in an hour; how many lines between the two a report
 * carries; how many different reporters within how long mute whoever they report; how long a
 * report's kept (months of thirty days), and how many are.
 */
export const REPORTS = Object.freeze({ hour: 5, hourMs: 3600000, lines: 20, reporters: 3, withinMs: 600000, months: 12, most: 2000 });

/** How a report can be answered by whoever runs the server. */
export const REPORT_OUTCOMES = Object.freeze(["upheld", "dismissed"]);

/** Who someone is to the reports: their own identity, else their player id in that world. */
export const keyOf = ({ world, player, identity = null } = {}) => identity ?? `${world}/${player}`;

const who = (one) => ({ player: String(one.player), identity: one.identity ?? null, name: String(one.name ?? "") });

export class Reports {
    constructor(file, { reports = [], muted = {}, next = 1 } = {}, { clock = Date.now, mirror = null } = {}) {
        Object.assign(this, { file, reports, muted, next, clock });
        /** Where they're kept in the server's database too, beside this file (storage/records.js; the plan's 6D-5), or null for the file alone. */
        this.mirror = mirror;
        this.writing = Promise.resolve();
        this.error = null;
    }

    /** The reports of the server whose data folder is `root` (none yet, with no file). */
    static async open(root, { clock = Date.now, mirror = null } = {}) {
        const file = path.join(root, REPORTS_FILE);
        // (What's used of them: the file's; or, kept in the database too, whichever the server's
        // `storage` says, the two compared: storage/records.js)
        const used = (kept) => (mirror ? Reports.#kept(mirror.open(Reports.#records(kept))) : kept);

        if (!(await exists(file))) {
            return new Reports(file, used({ reports: [], muted: {}, next: 1 }), { clock, mirror });
        }

        const { reportsVersion, reports = [], muted = {}, next = 1 } = await readJSON(file);

        if (reportsVersion !== REPORTS_VERSION) {
            throw new Error(`The server's reports (${REPORTS_FILE}) are version ${reportsVersion}, and this server reads version ${REPORTS_VERSION}.`);
        }

        const store = new Reports(file, used({ reports, muted, next }), { clock, mirror });

        if (store.#age()) {
            await store.#write();
        }

        return store;
    }

    // What's kept, as the database beside the file keeps it (a Map): each report by its id, and
    // what's of them all ("#next", the next one's number; "#muted", those muted by reports)
    static #records({ reports, muted, next }) {
        return new Map([["#muted", muted], ["#next", next], ...reports.map((report) => [report.id, report])]);
    }

    // And back: the reports in the order they were made (their ids' numbers)
    static #kept(records) {
        const reports = [...records].filter(([id]) => !id.startsWith("#")).map(([, report]) => report);
        const number = (report) => Number(String(report?.id).slice(1)) || 0;

        return { reports: reports.sort((a, b) => number(a) - number(b)), muted: records.get("#muted") ?? {}, next: records.get("#next") ?? 1 };
    }

    /** Everything kept, by id (a Map): as the database beside the file keeps it. */
    records() {
        return Reports.#records(this);
    }

    #write() {
        this.writing = this.writing
            .then(() => writeJSON(this.file, { reportsVersion: REPORTS_VERSION, writtenBy: SERVER_VERSION, next: this.next, reports: this.reports, muted: this.muted }))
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

    // Reports too old, or too many, let go of. Returns whether any were
    #age() {
        const before = this.reports.length;
        const oldest = this.clock() - REPORTS.months * 30 * DAY;

        // (One held is kept whatever its age, and beside the most that are: `hold`)
        const held = this.reports.filter((report) => report.held === true);
        const aged = this.reports.filter((report) => report.held !== true && Date.parse(report.at) >= oldest).slice(-REPORTS.most);

        this.reports = this.reports.filter((report) => held.includes(report) || aged.includes(report));

        return this.reports.length !== before;
    }

    /**
     * A report made: of `about` by `by` (each { player, identity, name }) in a world, for a
     * reason (REPORT_WHYS), with the lines between them and where each stood. Returns { ok:
     * true, id, muted } (`muted`: this one muted who it's about), or { ok: false, reason }:
     * "reportWhy", "reportWho" (of themselves), "reportMany". Written in its turn.
     */
    make({ world, by, about, why, lines = [], places = {}, note = null } = {}) {
        if (!REPORT_WHYS.includes(why)) {
            return { ok: false, reason: "reportWhy" };
        }

        const now = this.clock();
        const [reporter, subject] = [keyOf({ world, ...by }), keyOf({ world, ...about })];

        if (reporter === subject) {
            return { ok: false, reason: "reportWho" };
        }

        const mine = (report) => keyOf({ world: report.world, ...report.by }) === reporter;
        const theirs = (report) => keyOf({ world: report.world, ...report.about }) === subject;

        if (this.reports.filter((report) => mine(report) && now - Date.parse(report.at) < REPORTS.hourMs).length >= REPORTS.hour) {
            return { ok: false, reason: "reportMany" };
        }

        const report = { id: `r${this.next++}`, at: new Date(now).toISOString(), world, why, by: who(by), about: who(about), lines: lines.slice(-REPORTS.lines), places: { by: places.by ?? null, about: places.about ?? null }, ...(typeof note === "string" && note ? { note: note.slice(0, 300) } : {}), reviewed: null };

        this.reports.push(report);
        this.#age();

        // (Different players, lately, of the same one: muted till someone's looked)
        const lately = this.reports.filter((one) => theirs(one) && now - Date.parse(one.at) < REPORTS.withinMs);
        const muted = !Object.hasOwn(this.muted, subject) && new Set(lately.map((one) => keyOf({ world: one.world, ...one.by }))).size >= REPORTS.reporters;

        if (muted) {
            this.muted[subject] = { since: report.at, name: report.about.name, reports: lately.map((one) => one.id) };
        }

        this.#write();

        return { ok: true, id: report.id, muted };
    }

    /** Whether someone (keyOf) is muted by reports of them. */
    isMuted(key) {
        return Object.hasOwn(this.muted, key);
    }

    /** The mute reports put on someone (keyOf) lifted, whichever report it was. Returns whether there was one. */
    async lift(key) {
        if (!this.isMuted(key)) {
            return false;
        }

        delete this.muted[key];
        await this.#write();

        return true;
    }

    /** A mute reports put on someone (keyOf) carried to who they are now (a new identity of theirs). Returns whether there was one. */
    async rekeyed(from, to) {
        if (!this.isMuted(from)) {
            return false;
        }

        this.muted[to] = this.muted[from];
        delete this.muted[from];
        await this.#write();

        return true;
    }

    /** When a report of someone (keyOf) was last upheld (ms), or null: what holds back their trust (trust.js). */
    upheldAt(key) {
        const times = this.reports.filter((report) => report.reviewed?.outcome === "upheld" && keyOf({ world: report.world, ...report.about }) === key).map((report) => Date.parse(report.reviewed.at));

        return times.length ? Math.max(...times) : null;
    }

    /**
     * A report held (`on`), or let go of again: one held is kept past its twelve months, with
     * the lines it carries, till it's let go of. For what's reported as against the law, kept
     * for whoever must see it (the plan's 6B-11). Returns the report (a copy), or null.
     */
    async hold(id, on = true) {
        const report = this.reports.find((one) => one.id === id);

        if (!report) {
            return null;
        }

        if (on === true) {
            report.held = true;
        } else {
            delete report.held;
        }

        await this.#write();

        return structuredClone(report);
    }

    /** Reports past their time let go of now (server/retention.js). Returns how many went. */
    async age() {
        const before = this.reports.length;

        if (this.#age()) {
            await this.#write();
        }

        return before - this.reports.length;
    }

    /** The reports someone made (keyOf), as kept (copies), and how many there are of them: for them to have, as they ask. */
    of(key) {
        return {
            made: structuredClone(this.reports.filter((report) => keyOf({ world: report.world, ...report.by }) === key)).map(({ id, at, world, why, lines, places }) => ({ id, at, world, why, lines, place: places?.by ?? null })),
            about: this.reports.filter((report) => keyOf({ world: report.world, ...report.about }) === key).length,
        };
    }

    /**
     * Who made a player's reports let go of, as they've asked: each report they made stays, to
     * be looked into, and no longer says who made it. Reports of them are kept as they are, for
     * as long as any report is. Returns how many they'd made.
     */
    async forget(identity) {
        const made = this.reports.filter((report) => report.by.identity === identity);

        for (const report of made) {
            report.by = { player: report.by.player, identity: null, name: "" };
        }

        if (made.length) {
            await this.#write();
        }

        return made.length;
    }

    /** A report by its id (a copy), or null. */
    get(id) {
        const report = this.reports.find((one) => one.id === id);

        return report ? structuredClone(report) : null;
    }

    /** How many reports wait to be looked at, and how many players are muted by them. */
    counts() {
        return { waiting: this.reports.filter((report) => report.reviewed === null).length, muted: Object.keys(this.muted).length };
    }

    /** The reports, newest first (copies; `waiting`: only those not looked at yet), and who's muted by them ({ key, since, name, reports }). */
    list({ waiting = false } = {}) {
        return {
            reports: structuredClone(this.reports.filter((report) => !waiting || report.reviewed === null)).reverse(),
            muted: Object.entries(this.muted).map(([key, mute]) => ({ key, ...structuredClone(mute) })),
        };
    }

    /**
     * A report looked at by the owner (`by`, who): marked so, and, with `lift`, the mute on who
     * it's about lifted. Can be done again, to lift a mute kept the first time. Returns the
     * report (a copy) and whether a mute was lifted ({ report, lifted }), or null for none by
     * that id.
     */
    async review(id, { by = "", lift = false, outcome = null } = {}) {
        const report = this.reports.find((one) => one.id === id);

        if (!report) {
            return null;
        }

        const key = keyOf({ world: report.world, ...report.about });
        const lifted = lift === true && this.isMuted(key);

        // (`outcome`: "upheld", something was done about who it's about; "dismissed", nothing was: the plan's 6B-7)
        report.reviewed = { at: new Date(this.clock()).toISOString(), by: String(by), lift: lift === true, ...(REPORT_OUTCOMES.includes(outcome) ? { outcome } : {}) };

        if (lifted) {
            delete this.muted[key];
        }

        await this.#write();

        return { report: structuredClone(report), lifted };
    }

    /** Once everything so far is written. */
    flush() {
        return this.writing;
    }
}
