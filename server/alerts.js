// Alerts (generated/multiplayer_scaling_plan.md 6A-6): the server telling its owner when something
// needs them, and a heartbeat that tells them when the server itself has gone quiet.
//
// Both are off until the owner sets a URL (the management page's Alerts, or POST /server/alerts):
//
//   - The **webhook**: a plain HTTPS POST for each alert as it begins ("firing") and as it ends
//     ("resolved"). The body is one sentence of plain text, with a `Title` and `Tags` header, which
//     is what ntfy takes as it is (docs/SERVER.md, *Alerts*); anything else that takes a POST
//     reads the same sentence.
//   - The **heartbeat**: a GET each minute while the server runs, to a dead-man's switch (such as
//     healthchecks.io) that tells the owner when the GETs stop: a power cut, the network gone, the
//     process hung or stopped. Nothing here can say so itself.
//
// The two URLs are kept in the server's token store (the Keychain, or a 0600 file), never in the
// settings, and never logged or shown again: a URL like these is a secret, since anyone who has it
// can post to it. They're kept without their "https://", which is the only scheme taken.
//
// The rules (ALERT_RULES) are worked out each minute from what the server already knows: each
// world's thread's reports (`heard`), the worlds' backups and crash reports, the disk, the
// certificate, Nanny Mode's country source (access/nanny.js), the restore drill (restoredrills.js),
// the two stores' disagreements (6D-2) and each world's supply as it's counted (supply.js; 6D-4).
//
// What's firing is kept in memory: a server started again tells of whatever's still wrong afresh.

import { OFFSITE } from "./offsite.js";
import { statfs } from "node:fs/promises";

const HOUR = 3600000;
const DAY = 86400000;

/**
 * How often the rules are worked out and the heartbeat sent (ms); a step's p99 (ms) and how long
 * over it (ms) is slow; how old a running world's newest backup may be (hours); how little of the
 * disk may be free; how many days before a certificate runs out; how long a crash report counts
 * (hours); how many days may pass with no restore drill passed (restoreDays); how long a
 * request may take (ms); how many alerts wait for a webhook that can't be reached.
 */
export const ALERTS = Object.freeze({ every: 60000, slowMs: 50, slowFor: 300000, backupHours: 26, diskFree: 0.1, certificateDays: 7, crashHours: 24, mismatchHours: 24, restoreDays: 8, request: 10000, queued: 50 });

/** The names the two URLs are kept under in the token store. */
export const ALERT_TOKENS = Object.freeze({ webhook: "alerts:webhook", heartbeat: "alerts:heartbeat" });

/** Each rule, by name: its title, as an alert's is. */
export const ALERT_RULES = Object.freeze({
    "slow-steps": "A world is running slow",
    "save-failed": "A world couldn't be saved",
    "backup-failed": "A backup failed",
    "backup-stale": "A world's backups have stopped",
    "disk-low": "The disk is nearly full",
    "certificate-expiring": "The certificate is running out",
    "crash-report": "A game sent a crash report",
    "country-file-stale": "Nanny Mode's country file is out of date",
    "country-list-review": "Nanny Mode's country list is due a review",
    "store-mismatch": "The database and the files disagree",
    "restore-unproved": "The backups haven't been proved to restore",
    "supply-jump": "A world's gold or goods have leapt",
    "offsite-stale": "The off-site backups have stopped",
});

/** The plan's rules that wait on what they'd read, and the slice that builds it: none now. */
export const ALERT_WAITING = Object.freeze({});

/**
 * A URL as it's kept: https only, without its scheme, and nothing a token store won't take (no
 * query, no fragment, no name and password). Returns { ok: true, kept } or { ok: false, reason }.
 */
export function hookOf(text) {
    const given = String(text ?? "").trim();
    let url;

    try {
        url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(given) ? given : `https://${given}`);
    } catch {
        return { ok: false, reason: "That isn't a web address." };
    }

    if (url.protocol !== "https:") {
        return { ok: false, reason: "Only an https address is taken: an alert says what's wrong with your server." };
    }

    if (url.username || url.password || url.search || url.hash) {
        return { ok: false, reason: "An address with a name and password, a question mark or a # in it isn't taken: use the plain address your alert service gives." };
    }

    const kept = `${url.host}${url.pathname}`;

    return /^[A-Za-z0-9._~+/=-]{8,256}$/.test(kept) ? { ok: true, kept } : { ok: false, reason: "That address has something in it that can't be kept (letters, digits and . _ ~ + / = - only, 256 at most)." };
}

// A header's value, as HTTP takes it: plain ASCII
const plain = (text) => String(text).replace(/[^\x20-\x7e]/g, "?");

/**
 * What the rules read of a server (world-server.js), beyond what its worlds' threads say:
 * { worlds: [{ id, name, going, backupAt, backed (whether it has any backup), crashes }], disk, certificate, nanny: { fileStale,
 * reviewDue, last } }. `disk` is the share of the data folder's disk that's free (null, unknown);
 * `certificate`, when it runs out (ms; null, none); a world's `backupAt`, its newest backup's
 * time (ms; null, none) and `crashes`, when its kept crash reports came in (ms).
 */
export async function signalsOf(server, { now = Date.now(), disk = statfs } = {}) {
    const going = new Set(server.registry.going.map((entry) => entry.id));
    const worlds = [];

    for (const [id, stored] of server.worlds) {
        const every = await stored.backups().catch(() => []);
        const backups = going.has(id) ? every : [];
        const crashes = await stored.crashes.list().catch(() => []);

        worlds.push({ id, name: stored.meta?.name ?? id, going: going.has(id), backupAt: backups[0]?.when?.getTime() ?? null, backed: every.length > 0, crashes: crashes.map((report) => Date.parse(report.received)).filter(Number.isFinite) });
    }

    let free = null;

    try {
        const { bavail, blocks } = await disk(server.root);

        free = blocks > 0 ? Number(bavail) / Number(blocks) : null;
    } catch {
        // (A disk that can't be asked: nothing known of it, and no alert)
    }

    const nanny = server.settings.get("nanny") !== "off" ? server.nannySource(now) : null;

    return {
        worlds,
        disk: free,
        certificate: server.certificate?.notAfter ? Date.parse(server.certificate.notAfter) : null,
        nanny: nanny ? { fileStale: nanny.stale, reviewDue: nanny.review.due, last: nanny.review.last } : null,
        // (How many reads of the two stores disagreed lately, where both are kept: store.js, sqlite.js)
        store: server.storing?.({ since: new Date(now - ALERTS.mismatchHours * 3600000) }) ?? null,
        // (The restore drill: when the backups were last proved, and how the last went. restoredrills.js)
        restore: (await server.restoreDrills?.state().catch(() => null)) ?? null,
        // (Each world whose gold or goods have leapt in the last hour, as its saves were counted: supply.js)
        // (The off-site set, where a bucket's set: when one was last sent. offsite.js)
        offsite: (await server.offsite?.state().catch(() => null)) ?? null,
        supply: (server.supplies?.jumps(now) ?? []).map((jump) => ({ ...jump, name: server.worlds.get(jump.id)?.meta?.name ?? jump.id })),
    };
}

export class Alerts {
    /**
     * @param {object} options
     * @param {object} options.tokens - The token store the URLs are kept in (get, set, remove).
     * @param {function} options.read - What the rules read, asked each minute (signalsOf).
     * @param {function} [options.fetch]
     * @param {function} [options.clock] - The time (ms).
     * @param {function} [options.name] - The server's name, for an alert's title.
     * @param {object} [options.log] - The structured log (log.js): which rule fired or resolved, never a URL.
     */
    constructor({ tokens, read, fetch = globalThis.fetch, clock = Date.now, name = () => "", log = null }) {
        Object.assign(this, { tokens, read, fetch, clock, name, log });
        /** What each running world's thread has said lately, by id: { since, slowSince, failed, saved }. */
        this.worlds = new Map();
        /** What's been noted from outside the rules' own reading (a backup by hand that failed), by key. */
        this.noted = new Map();
        /** What's firing, by key (`rule` or `rule world`): { rule, world, text, since }. */
        this.firing = new Map();
        /** Alerts not yet sent: the webhook couldn't be reached. */
        this.queue = [];
        /** How the last alert sent and the last heartbeat went: { at, ok }; and which URLs are set. */
        this.last = null;
        this.beat = null;
        this.set = { webhook: false, heartbeat: false };
        this.timer = null;
        this.ticking = Promise.resolve();
    }

    /** How a world's thread says it is (world-worker.js report), as it says: its steps and its saves. */
    heard(id, state) {
        const now = this.clock();
        const world = this.worlds.get(id) ?? this.worlds.set(id, { since: now, slowSince: null, failed: false, saved: state?.saved ?? 0 }).get(id);
        const p99 = state?.steps?.p99;

        if (Number.isFinite(p99)) {
            world.slowSince = p99 > ALERTS.slowMs ? (world.slowSince ?? now) : null;
        }

        // (A save that didn't reach the disk; put right by the next one that does)
        if (state?.metrics?.failures > 0) {
            world.failed = true;
        } else if (Number.isFinite(state?.saved) && state.saved > world.saved) {
            world.failed = false;
        }

        if (Number.isFinite(state?.saved)) {
            world.saved = state.saved;
        }
    }

    /** A world set aside: nothing more known of how it runs, so what was firing of that resolves. */
    gone(id) {
        this.worlds.delete(id);
    }

    /** Something a rule can't read for itself, noted (`on`) or put right: a backup by hand that failed. */
    note(rule, world, on, text = "") {
        const key = `${rule} ${world}`;

        if (on) {
            this.noted.set(key, { rule, world, text });
        } else {
            this.noted.delete(key);
        }
    }

    /** What's wrong now, by key: { rule, world, text }. */
    conditions(signals, now = this.clock()) {
        const found = new Map();
        const add = (rule, world, text) => found.set(world ? `${rule} ${world}` : rule, { rule, world: world ?? null, text });
        const names = new Map(signals.worlds.map((world) => [world.id, world.name]));
        const called = (id) => names.get(id) ?? id;

        for (const [id, world] of this.worlds) {
            if (world.slowSince !== null && now - world.slowSince >= ALERTS.slowFor) {
                add("slow-steps", id, `${called(id)} has been running slow for ${Math.floor((now - world.slowSince) / 60000)} minutes: its slowest steps take more than ${ALERTS.slowMs} ms.`);
            }

            if (world.failed) {
                add("save-failed", id, `${called(id)} couldn't be saved: its journal says why. Nothing since its last save is kept till one works.`);
            }
        }

        for (const [, { rule, world, text }] of this.noted) {
            add(rule, world, text || `${called(world)}: ${ALERT_RULES[rule]}.`);
        }

        for (const world of signals.worlds) {
            const heard = this.worlds.get(world.id);

            // (A world that's been running longer than that with no backup newer: the ladder's stopped)
            if (world.going && heard && now - Math.max(world.backupAt ?? 0, heard.since) > ALERTS.backupHours * HOUR) {
                add("backup-stale", world.id, `${world.name} has had no backup for more than ${ALERTS.backupHours} hours, though it's running.`);
            }

            const crashes = world.crashes.filter((at) => now - at < ALERTS.crashHours * HOUR).length;

            if (crashes) {
                add("crash-report", world.id, `${crashes === 1 ? "A game" : `${crashes} games`} in ${world.name} sent a crash report in the last ${ALERTS.crashHours} hours: it's on the world's page.`);
            }
        }

        if (signals.store?.lately > 0) {
            add("store-mismatch", null, `${signals.store.lately === 1 ? "A read" : `${signals.store.lately} reads`} of the server's database disagreed with its files in the last ${ALERTS.mismatchHours} hours. The files are what players get; Health says which. See docs/OPERATIONS.md.`);
        }

        // (The restore drill, where it's kept up: its last one failed; or, with a backup there to
        // prove, none has passed in eight days, counted from when this server first looked)
        const restore = signals.restore;

        if (restore?.days > 0) {
            const proved = Date.parse(restore.verified ?? restore.since);
            const backed = signals.worlds.some((world) => world.backed) || restore.last?.worlds > 0;

            if (restore.last && !restore.last.ok) {
                add("restore-unproved", null, `The last restore drill failed: ${restore.last.failures?.[0] ?? "it says no more"}${restore.last.failures?.length > 1 ? ` (and ${restore.last.failures.length - 1} more)` : ""}. The backups may not restore. See docs/OPERATIONS.md.`);
            } else if (backed && now - proved > ALERTS.restoreDays * DAY) {
                add("restore-unproved", null, `No restore drill has passed in more than ${ALERTS.restoreDays} days${restore.verified ? "" : " (none ever has)"}: the backups aren't proved to restore. Run one from the management page's Server tests.`);
            }
        }

        // (The off-site set, where a bucket's set: none sent in six hours, counted from when the
        // bucket was set. One failed try isn't told of: the next look tries again)
        const offsite = signals.offsite;

        if (offsite?.set) {
            const sent = Date.parse(offsite.last?.at ?? offsite.since ?? "");

            if (Number.isFinite(sent) && now - sent > OFFSITE.stale) {
                add("offsite-stale", null, `No off-site set has been sent in more than ${OFFSITE.stale / 3600000} hours${offsite.last ? "" : " (none ever has)"}${offsite.failed?.why ? `: ${offsite.failed.why}` : "."} If this computer were lost now, so would be what's happened since. See docs/OPERATIONS.md.`);
            }
        }

        if (signals.disk !== null && signals.disk < ALERTS.diskFree) {
            add("disk-low", null, `The disk the server keeps its worlds on has ${Math.floor(signals.disk * 100)}% free: under ${ALERTS.diskFree * 100}%. Saves and backups fail when it's full.`);
        }

        if (signals.certificate !== null && signals.certificate - now < ALERTS.certificateDays * DAY) {
            const days = Math.floor((signals.certificate - now) / DAY);

            add("certificate-expiring", null, days < 0 ? "The server's certificate has run out: games can't reach it from the internet." : `The server's certificate runs out in ${days} ${days === 1 ? "day" : "days"} and hasn't been renewed.`);
        }

        for (const { id, name, what, from, to } of signals.supply ?? []) {
            add("supply-jump", id, `${name} has ${to.toLocaleString("en-US")} ${what === "gold" ? "gold" : "things"} in all, up from ${from.toLocaleString("en-US")} within the hour: more than double. If nothing explains it, turn its trading off and look. See docs/OPERATIONS.md.`);
        }

        if (signals.nanny?.fileStale) {
            add("country-file-stale", null, "Nanny Mode has no fresh country file, so every connection's country is unknown. See docs/MODERATION.md.");
        }

        if (signals.nanny?.reviewDue.length) {
            add("country-list-review", null, `Nanny Mode's country list is due a review (${signals.nanny.reviewDue.join(", ")}: last reviewed ${signals.nanny.last}). See docs/MODERATION.md.`);
        }

        return found;
    }

    /**
     * The rules worked out, each change told to the webhook (what's begun, "firing"; what's
     * ended, "resolved"), and the heartbeat sent. Returns { fired, resolved }, the rules' keys.
     */
    async tick() {
        const now = this.clock();
        let signals;

        try {
            signals = await this.read(now);
        } catch {
            signals = { worlds: [], disk: null, certificate: null, nanny: null };
        }

        const found = this.conditions(signals, now);
        const fired = [];
        const resolved = [];

        for (const [key, alert] of found) {
            if (!this.firing.has(key)) {
                this.firing.set(key, { ...alert, since: now });
                this.#queue({ ...alert, state: "firing" });
                this.log?.event("alert.firing", { reason: alert.rule, ...(alert.world ? { world: alert.world } : {}) });
                fired.push(key);
            } else {
                // (Its words kept up to date for the page: how long, how many)
                this.firing.get(key).text = alert.text;
            }
        }

        for (const [key, alert] of [...this.firing]) {
            if (!found.has(key)) {
                this.firing.delete(key);
                this.#queue({ rule: alert.rule, world: alert.world, text: `Resolved. It was: ${alert.text}`, state: "resolved" });
                this.log?.event("alert.resolved", { reason: alert.rule, ...(alert.world ? { world: alert.world } : {}) });
                resolved.push(key);
            }
        }

        await this.#deliver();
        await this.#heartbeat();

        return { fired, resolved };
    }

    #queue(alert) {
        this.queue.push(alert);
        this.queue.splice(0, Math.max(0, this.queue.length - ALERTS.queued));
    }

    async #url(which) {
        const kept = await this.tokens.get(ALERT_TOKENS[which]).catch(() => null);

        this.set[which] = Boolean(kept);

        return kept ? `https://${kept}` : null;
    }

    async #post(url, { rule, text, state }) {
        try {
            const response = await this.fetch(url, {
                method: "POST",
                headers: { "Content-Type": "text/plain; charset=utf-8", "User-Agent": "pellagos-server", Title: plain(`${this.name() || "Pellagos server"}: ${ALERT_RULES[rule] ?? "a test"}${state === "resolved" ? " (resolved)" : ""}`), Tags: state === "resolved" ? "white_check_mark" : "warning", "X-Pellagos-Alert": rule, "X-Pellagos-State": state },
                body: text,
                signal: AbortSignal.timeout(ALERTS.request),
            });

            return response.ok === true;
        } catch {
            return false;
        }
    }

    // What's waiting, sent: in order, stopping at the first that can't be (tried again next minute).
    // With no webhook set, nothing waits: alerts are off
    async #deliver() {
        const url = await this.#url("webhook");

        if (!url) {
            this.queue.length = 0;

            return;
        }

        while (this.queue.length) {
            const ok = await this.#post(url, this.queue[0]);

            this.last = { at: new Date(this.clock()).toISOString(), ok };

            if (!ok) {
                this.log?.event("alert.undelivered", { count: this.queue.length });

                return;
            }

            this.queue.shift();
        }
    }

    async #heartbeat() {
        const url = await this.#url("heartbeat");

        if (!url) {
            this.beat = null;

            return;
        }

        let ok = false;

        try {
            ok = (await this.fetch(url, { method: "GET", headers: { "User-Agent": "pellagos-server" }, signal: AbortSignal.timeout(ALERTS.request) })).ok === true;
        } catch {
            // (Not reached: said on the page; the switch at the far end tells the owner)
        }

        this.beat = { at: new Date(this.clock()).toISOString(), ok };
    }

    /**
     * The URLs set, changed or taken away ({ webhook, heartbeat }: a URL, or "" for none; one
     * left out stays as it is). Throws an Error with why, for one that can't be kept.
     */
    async use({ webhook, heartbeat } = {}) {
        const changes = [];

        for (const [which, given] of [["webhook", webhook], ["heartbeat", heartbeat]]) {
            if (given === undefined || given === null) {
                continue;
            }

            if (String(given).trim() === "") {
                changes.push([which, null]);

                continue;
            }

            const hook = hookOf(given);

            if (!hook.ok) {
                throw new Error(hook.reason);
            }

            changes.push([which, hook.kept]);
        }

        for (const [which, kept] of changes) {
            if (kept === null) {
                await this.tokens.remove(ALERT_TOKENS[which]);
            } else {
                await this.tokens.set(ALERT_TOKENS[which], kept);
            }

            this.set[which] = kept !== null;
        }

        return this.status();
    }

    /** A test alert sent to the webhook now, by hand. Returns { ok }, or { ok: false, off: true } with none set. */
    async test() {
        const url = await this.#url("webhook");

        if (!url) {
            return { ok: false, off: true };
        }

        const ok = await this.#post(url, { rule: "test", text: "This is a test from your Pellagos server: alerts reach you.", state: "firing" });

        this.last = { at: new Date(this.clock()).toISOString(), ok };

        return { ok };
    }

    /** For the management page: which URLs are set (never the URLs), what's firing, and how the last alert and heartbeat went. */
    status() {
        return {
            webhook: this.set.webhook,
            heartbeat: this.set.heartbeat,
            firing: [...this.firing.values()].map(({ rule, world, text, since }) => ({ rule, title: ALERT_RULES[rule], world, text, since: new Date(since).toISOString() })),
            waiting: this.queue.length,
            last: this.last,
            beat: this.beat,
        };
    }

    /** Worked out each minute from now, and once at once. */
    start() {
        this.close();

        const turn = () => {
            this.ticking = this.ticking.then(() => this.tick()).catch(() => {});
        };

        this.timer = setInterval(turn, ALERTS.every);
        this.timer.unref?.();
        turn();
    }

    /** No more worked out or sent: the heartbeat stops, as it does when the process does. */
    close() {
        clearInterval(this.timer);
        this.timer = null;
    }
}
