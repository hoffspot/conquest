// What the server keeps of the networks its visitors come from, for its public worlds
// (generated/multiplayer_scaling_plan.md 6B-10). Two things, each about players it hasn't known
// before, and each only of visitors from the internet (never the server's own Wi-Fi or machine,
// where one address is a whole household):
//
//   - A ban from the server (access/moderation.js) closes the banned player's network to
//     newcomers for NETWORKS.banHours: nobody new comes into a public world from it meanwhile
//     (`network`). For NETWORKS.recentDays after the ban, a new identity from it starts muted
//     for NETWORKS.muteHours (the moderator can lift it). Players the server knew before the ban
//     come and go as ever: a network is many homes, and a ban is one person's.
//   - No more than NETWORKS.newcomersADay new identities are met from one address in a day
//     (`manyNew`): the open door's three-an-hour rule (access/world.js OPEN), made the server's.
//
// A network is an address's prefix (addresses.js prefixOf: an IPv4 /24, an IPv6 /64). Kept in
// `networks.json` in the data folder: { bans: [{ prefix, at, identity }], newcomers: [{ address,
// at }] }, times in ms. A ban's line is kept NETWORKS.recentDays, a newcomer's a day: nothing
// older is ever written back.

import path from "node:path";

import { exists, readJSON, writeJSON } from "../storage/files.js";
import { SERVER_VERSION } from "../storage/versions.js";
import { prefixOf } from "./addresses.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;

export const NETWORKS_FILE = "networks.json";
export const NETWORKS_VERSION = 1;

/** How long a ban closes a network to newcomers; how long after it a new identity from there starts muted, and for how long; how many new identities one address may bring in a day. */
export const NETWORKS = Object.freeze({ banHours: 24, recentDays: 7, muteHours: 24, newcomersADay: 3 });

export class Networks {
    constructor(file, { bans = [], newcomers = [] } = {}, { clock = Date.now } = {}) {
        Object.assign(this, { file, bans, newcomers, clock });
        this.writing = Promise.resolve();
        this.error = null;
    }

    /** The networks of the server whose data folder is `root` (none yet, with no file). */
    static async open(root, { clock = Date.now } = {}) {
        const file = path.join(root, NETWORKS_FILE);

        if (!(await exists(file))) {
            return new Networks(file, {}, { clock });
        }

        const { networksVersion, bans = [], newcomers = [] } = await readJSON(file);

        if (networksVersion !== NETWORKS_VERSION) {
            throw new Error(`The server's networks (${NETWORKS_FILE}) are version ${networksVersion}, and this server reads version ${NETWORKS_VERSION}.`);
        }

        const networks = new Networks(file, { bans, newcomers }, { clock });

        networks.#age();

        return networks;
    }

    // What's too old to matter let go of
    #age(now = this.clock()) {
        this.bans = this.bans.filter((ban) => now - ban.at < NETWORKS.recentDays * DAY);
        this.newcomers = this.newcomers.filter((one) => now - one.at < DAY);
    }

    #write() {
        this.#age();
        this.writing = this.writing
            .then(() => writeJSON(this.file, { networksVersion: NETWORKS_VERSION, writtenBy: SERVER_VERSION, bans: this.bans, newcomers: this.newcomers }))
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

    /** What's too old to matter let go of now (server/retention.js). Returns how many lines went. */
    age() {
        const before = this.bans.length + this.newcomers.length;

        this.#age();

        const gone = before - this.bans.length - this.newcomers.length;

        if (gone > 0) {
            this.#write();
        }

        return gone;
    }

    /** A player banned from the server (`identity`), last seen at `address`: its network closed to newcomers from now. Returns the ban's line, or null with no address. */
    ban(address, identity, now = this.clock()) {
        if (typeof address !== "string" || !address) {
            return null;
        }

        const ban = { prefix: prefixOf(address), at: now, identity: String(identity) };

        this.bans = this.bans.filter((one) => one.identity !== ban.identity);
        this.bans.push(ban);
        this.#write();

        return { ...ban };
    }

    /** That player's ban lifted: their network as any other. Returns whether it was closed for them. */
    lift(identity) {
        const before = this.bans.length;

        this.bans = this.bans.filter((ban) => ban.identity !== identity);

        if (this.bans.length !== before) {
            this.#write();
        }

        return this.bans.length !== before;
    }

    // The latest ban of an address's network within `ms`, or null
    #banned(address, ms, now) {
        const prefix = typeof address === "string" && address ? prefixOf(address) : null;

        return this.bans.filter((ban) => ban.prefix === prefix && now - ban.at < ms).sort((a, b) => b.at - a.at)[0] ?? null;
    }

    /** The ban that closes an address's network to newcomers now ({ prefix, at, identity }), or null. */
    closed(address, now = this.clock()) {
        return this.#banned(address, NETWORKS.banHours * HOUR, now);
    }

    /** The latest ban of an address's network lately (NETWORKS.recentDays), or null: a new identity from it starts muted. */
    recent(address, now = this.clock()) {
        return this.#banned(address, NETWORKS.recentDays * DAY, now);
    }

    /** How many new identities were met from an address in the last day. */
    newcomersFrom(address, now = this.clock()) {
        return this.newcomers.filter((one) => one.address === address && now - one.at < DAY).length;
    }

    /** A new identity met from an address, now. */
    met(address, now = this.clock()) {
        if (typeof address === "string" && address) {
            this.newcomers.push({ address, at: now });
            this.#write();
        }
    }

    /** Once everything so far is written. */
    flush() {
        return this.writing;
    }
}
