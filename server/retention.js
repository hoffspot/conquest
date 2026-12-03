// The retention job (generated/multiplayer_scaling_plan.md 6B-11): what the server keeps of
// people, let go of once it's as old as it's kept. Each store keeps to its own time as it's
// opened and written; this makes sure of every one of them on a running server, a few times a
// day, and says when it last did (public worlds need it to have run in the last day: access/
// cap.js publicReady).
//
//   addresses        30 days after a player was last seen in a world (access.json), and an
//                    address ban once it's run out
//   the chat log     30 days (storage/chatlog.js)
//   crash reports    30 days (storage/crashes.js)
//   reports          12 months (access/reports.js), but one held (`hold`: reported as against
//                    the law) is kept till it's let go of
//   the audit log    12 months (storage/audit.js)
//   the anomaly log  30 days (access/anomalies.js)
//   networks         a ban's prefix 7 days, a newcomer's address a day (access/networks.js)
//
// It only ever lets go of what's past its time: nothing newer is read or touched.
//
// And, since it comes round a few times a day: the server's own records set against the
// database beside them, where there's one (storage/records.js), and backed up once a day
// (storage/recordbackups.js).

import { backUpRecords } from "./storage/recordbackups.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;

/** How long an address and a crash report are kept (days); how often the job runs, and how lately it must have for public worlds (hours). */
export const RETENTION = Object.freeze({ addressDays: 30, crashDays: 30, everyHours: 6, freshHours: 24 });

export class Retention {
    /** @param {object} server - The world server (world-server.js): its worlds, access and stores. */
    constructor(server, { clock = Date.now } = {}) {
        Object.assign(this, { server, clock });
        /** When it last ran through (ms), what went then, and what went wrong, if anything did. */
        this.ranAt = null;
        this.last = null;
        this.error = null;
        /** The latest backup it made of the server's own records (its name), or null. */
        this.backed = null;
        this.timer = null;
    }

    /** Everything past its time let go of, now. Returns how many of each went. */
    async run() {
        const now = this.clock();
        const { server } = this;
        const gone = { addresses: 0, chat: 0, crashes: 0, reports: 0, audit: 0, networks: 0, anomalies: 0 };

        try {
            for (const [id, stored] of server.worlds) {
                gone.addresses += (await server.access.world(id)?.forgetAddresses(new Date(now - RETENTION.addressDays * DAY), new Date(now))) ?? 0;
                gone.crashes += (await stored.crashes?.age(new Date(now - RETENTION.crashDays * DAY))) ?? 0;
            }

            gone.chat = (await server.chat?.prune(now)) ?? 0;
            gone.reports = (await server.playerReports?.age()) ?? 0;
            gone.audit = server.audit?.prune() ?? 0;
            gone.networks = server.networks?.age() ?? 0;
            gone.anomalies = (await server.anomalies?.prune(now)) ?? 0;

            // (And the server's own records, where they're kept in its database too: what it holds
            // of each set against what's kept there, once everything's written. The comparing's
            // counts say what came of it, and the alert: storage/records.js; the plan's 6D-5)
            for (const kept of [server.access?.players, server.playerReports, server.audit]) {
                await kept?.flush();
                kept?.mirror?.verify(kept.records());
            }

            // (And a backup of them, once a day, for the restore drill to restore: storage/recordbackups.js)
            this.backed = (await backUpRecords(server.root, { when: new Date(now) })) ?? this.backed;

            this.error = null;
        } catch (error) {
            this.error = error.message;

            return gone;
        }

        this.ranAt = now;
        this.last = gone;

        return gone;
    }

    /** Run now, and every RETENTION.everyHours from now on, till it's stopped. */
    start() {
        this.run().catch(() => {});
        this.timer = setInterval(() => this.run().catch(() => {}), RETENTION.everyHours * HOUR);
        this.timer.unref?.();
    }

    stop() {
        clearInterval(this.timer);
        this.timer = null;
    }

    /** Whether it's run through lately enough for public worlds (RETENTION.freshHours). */
    fresh(now = this.clock()) {
        return this.ranAt !== null && now - this.ranAt < RETENTION.freshHours * HOUR;
    }

    /** How it stands: { ranAt (ISO, or null), fresh, last, error }. */
    state(now = this.clock()) {
        return { ranAt: this.ranAt === null ? null : new Date(this.ranAt).toISOString(), fresh: this.fresh(now), last: this.last, error: this.error };
    }
}
