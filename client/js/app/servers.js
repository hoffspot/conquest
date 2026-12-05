// Worlds on world servers, as the game knows them (generated/world_server_plan.md §7.6, §8.1, §9.5,
// §12): the servers a player's added (by an address, or an invite link), remembered in
// localStorage with what they hold for each (a world's key, their return ticket), and how the game
// talks to one: its card (/api/v1/status, which anyone may ask for), into a world (/enter, or a
// short code's /codes/redeem), worlds made, and the play socket (app/together.js RelayLink).
//
// Nothing secret goes to an address until the server there has proved it's the one meant: its play
// socket's `hi` answered with its id, public key and the game's nonce signed (core/identity.js).
// The first time, the id's pinned (or taken from the invite link, which is better); after that a
// different one stops everything, and only a fresh invite link pins again.
//
// Home and away (§9.1): a server's card lists all its addresses, at home and on the internet, and
// says whether the one asking seems to be at the server's home. The game keeps them with the server
// and reaches it by whichever answers: the one that last did first, then (at home) its home
// addresses, else the one it was added by and its internet ones. An address typed bare is tried
// secure first, unless it's at home and the page isn't. **Test this server** tries each internet
// address (its card, and its play socket proving it's the server), and tells the server how it went.
//
//   const servers = new KnownServers();                      // localStorage pellagos.servers
//   const record = servers.remember(addressOf("studio-mac.local"));
//   const client = new ServerClient(record, { servers });
//   await client.status();                                   // the server's card and listed worlds
//   const entered = await client.enter({ world, key });      // proves the server first
//   const { joining } = await client.play({ world, session: entered.session, character, hero });

import { newNonce, verifyIdentity } from "../core/identity.js";
import { Joining, NET_VERSION, SPEAKS, versionWords } from "../core/netplay.js";
import { Viewing } from "../core/viewing.js";
import { known, t, tr, w, worded } from "../core/words.js";
import { addressOf, DEFAULT_PORT, inviteLink, inviteOf } from "./invites.js";
import { LINK_TIMING, RelayLink } from "./together.js";

export { addressOf, DEFAULT_PORT, inviteLink, inviteOf };

/** Where the game remembers the servers its player knows, and the shape that's in (bumped with a step forward). */
export const SERVERS_KEY = "pellagos.servers";
export const SERVERS_VERSION = 1;

/**
 * The servers every game knows from the first (KnownServers offerDefaults): each added once, and
 * not again once it's forgotten, unless it's asked back (Known Servers, Add the default server back).
 */
export const DEFAULT_SERVERS = Object.freeze(["https://pellagos.duckdns.org:8480"]);

/** Where a server's API and play socket are, and the play socket's subprotocol (server/api.js, server/play.js). */
export const API_PATH = "/api/v1";
export const PLAY_PATH = "/play";
export const PLAY_PROTOCOL = "pellagos.play.1";

/**
 * The play socket that speaks bytes as well (server/play.js PLAY_BINARY; the scaling plan's
 * 3-12): offered first, with PLAY_PROTOCOL for a server that hasn't it. The server answers
 * with the one it speaks (the link's `spoken`).
 */
export const PLAY_BINARY = "pellagos.play.2";
export const PLAY_OFFERED = Object.freeze([PLAY_BINARY, PLAY_PROTOCOL]);

/** How long a call to a server's API may take (ms); and asking one of a server's addresses when there's another to try. */
export const CALL_TIMEOUT = 10000;

/**
 * What the game sends to bring a world to a server (as server/manage.js BRING_FORMAT reads it),
 * and how long the server may take to make it (ms): its land's made from its seed first.
 */
export const BRING_FORMAT = "pellagos.bring.1";
export const BRING_TIMEOUT = 120000;

// A value as JSON, gzipped where the browser can (CompressionStream): bytes to send
async function packed(value) {
    const bytes = new TextEncoder().encode(JSON.stringify(value));

    if (typeof CompressionStream !== "function") {
        return bytes;
    }

    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
}
export const REACH_TIMEOUT = 4000;

/** What a code of servers and tickets starts with (KnownServers export). */
const EXPORTED = "pellagos-servers.1.";

/** Why a world server turned the game away, or sent it out: shown to its player (server/access/policy.js REFUSED, server/play.js). */
export const SERVER_REFUSALS = Object.freeze({
    "no-world": t`There's no such world on that server.`,
    key: t`That key doesn't open this world (or no longer does).`,
    banned: t`You've been banned from this world.`,
    banished: t`You've been banned from this server.`,
    name: t`The name you go by can't be used in that world: change it under You, on the title page.`,
    locked: t`That world's locked: only its owner can come in just now.`,
    offline: t`That world's offline for upkeep: try again later.`,
    home: t`That key only works at home, on the server's own Wi-Fi.`,
    role: t`Only the world's owner can do that.`,
    outranked: t`You can't do that to an owner or another moderator of this world.`,
    long: t`A moderator's ban or mute is for a day at most: ask the world's owner for longer.`,
    full: t`That world's full.`,
    version: tr(versionWords(undefined, { server: true })),
    code: t`That code doesn't open anything here (or no longer does).`,
    wait: t`Too many tries: wait a moment, then try again.`,
    busy: t`Too many newcomers have come into that world lately: try again in an hour or so.`,
    "too-many": t`You're already in that world on too many devices.`,
    newer: t`That world was kept by a newer version of the server.`,
    broken: t`That world couldn't be opened just now. Try again soon.`,
    gone: t`Your place in that world wasn't kept.`,
    kicked: t`You were sent out of the world.`,
    afk: t`You were away too long, so you were sent out of the world.`,
    flood: t`Your game was sending far more than it should, so the server let go of it. Come back in when you're ready.`,
    elsewhere: t`You went into this world on another device, so this one has let go.`,
    // (A replicated world's, when its server's replication's turned off while they're in it;
    // /enter's refusal of the same name, below, says as much to one coming in)
    "key-revoked": t`The key you came in by was revoked.`,
    "world-deleted": t`That world was deleted.`,
    "set-aside": t`The world's owner set it aside for now: it's saved, and you can come back in.`,
    "server-stopping": t`The server's stopping.`,
    // (It's to start again, after its notice: said of a link it closed, and of a world it won't
    // let anyone into meanwhile; a game sent out so goes back in by itself, app/rejoin.js RESTART)
    "server-restarting": t`The server's restarting: try again in a minute.`,
    internet: t`That server only answers its own Wi-Fi.`,
    secure: t`From the internet, that server takes secure connections alone: use its https:// address.`,
    "internet-closed": t`The server's owner closed it to the internet.`,
    "public-off": t`The server's owner has closed its public worlds for now. Your hero's kept: come back later.`,
    host: t`That address isn't one the server answers to.`,
    origin: t`That server won't take games opened from this page. Open the game from the server's own page.`,
    unreachable: t`Couldn't reach that server.`,
    walled: t`This page was opened over https, and browsers won't let it reach a server at home over plain http. Open the game from the server instead.`,
    identity: t`This isn't the server you played on before. Nothing was sent to it. If it should be, follow a fresh invite link from its owner.`,
    proof: t`That server couldn't prove who it is, so nothing was sent to it.`,
    maker: t`Making worlds on that server needs a creator key from its owner, or its admin key on its own Wi-Fi.`,
    unproved: t`That server needs your player identity for that, and the game couldn't show it: reload the game and try again.`,
    publicOff: t`Public worlds are closed on that server for now. Try again later.`,
    network: t`Nobody new can come into public worlds from your network just now. Try again tomorrow.`,
    manyNew: t`Too many new players have come from your network address today. Try again tomorrow.`,
    ageAsked: t`That's a public world: it asks when you were born before you first go in. Go in from Multiplayer, Join a World Hosted on a Server.`,
    tooYoung: t`You can't go into public worlds. You can still play on your own, or in a world someone you know invites you to.`,
    born: t`Choose the month and the year you were born.`,
    rules: t`A public world needs your word that you'll keep to its rules.`,
    "made-each": t`You've made as many worlds on that server as each player may. Ask its owner for a creator key to make more.`,
    netcode: t`That world's played in a way this version of the game can't join. Reload this page for the newest version, or open the game from the server itself (it always matches).`,
    replication: t`That world's way of playing is turned off on its server for now. It's saved: try again later, or ask the server's owner.`,
    "made-most": t`Players have made as many worlds on that server as its owner allows. Ask them for a creator key.`,
    // (What a server says one thing by, as it says it: server/api.js, server/manage.js)
    "not-found": t`There's nothing here by that name.`,
    known: t`That new code is someone the server knows already.`,
    playing: t`Leave the world first: a character's taken home only while you're not in it.`,
    "copy-stays": t`A copy stays in the world it was copied into: it can't be taken home.`,
});

/**
 * What a server says under a code it says more than one thing by, each as it says it
 * (server/guards.js, server/api.js, server/manage.js, server/access/moderation.js): English,
 * always, and listed here so that a language says them (tr finds each by its English).
 */
export const SERVER_SENTENCES = Object.freeze([
    w`That isn't a request this server understands.`,
    w`That's more than this server takes.`,
    w`There's no such key working in that world.`,
    w`There's no report by that id.`,
    w`There's no report by that id in this world.`,
    w`There's no such player in that world.`,
    w`The server knows no player by that identity.`,
    w`They have no heroes kept in that world.`,
    w`There's no hero of theirs kept there.`,
    w`They've no hero kept in that world by that number.`,
    w`That world doesn't keep its heroes: its players' are on their own devices.`,
    w`That world doesn't keep its characters: its players' are on their own devices.`,
    w`That isn't a character and their world, as the game sends them to be brought to a server.`,
    w`Say so plainly to have it deleted: confirm "delete".`,
    w`This server takes no device tests' results.`,
    w`Only this server's admin, and a world's owners and moderators, may send it device tests' results.`,
]);

/**
 * What each of those codes means, whatever the server said by it: said in another language
 * where the server's own sentence isn't one it lists (SERVER_SENTENCES; one with a name or a
 * number in it, or a newer server's). English is always the server's own sentence.
 */
export const SERVER_MEANT = Object.freeze({
    "bad-request": t`That server couldn't make sense of what the game asked of it.`,
    "too-big": t`That's more than that server takes.`,
    forbidden: t`That server doesn't allow that.`,
    confirm: t`That server wants that said plainly before it's done.`,
    "no-key": t`There's no such key working there.`,
    "no-report": t`There's no such report there.`,
    "no-player": t`There's no such player there.`,
    "no-hero": t`There's no such hero kept there.`,
    "not-kept": t`That world doesn't keep its players' characters: they're on their own devices.`,
    "not-a-world": t`That isn't a world that server can take.`,
});

/**
 * What a server said in refusing (`message`, under `code`), as its player's shown it: the
 * game's own words for the code (SERVER_REFUSALS); else the server's sentence, said in the
 * player's language where it's listed, and what the code means (SERVER_MEANT) where it isn't.
 */
export function refusalSaid(code, message) {
    if (Object.hasOwn(SERVER_REFUSALS, code ?? "")) {
        return SERVER_REFUSALS[code];
    }

    return worded() && !known(message) && Object.hasOwn(SERVER_MEANT, code ?? "") ? SERVER_MEANT[code] : tr(message);
}

/** A world server's refusal (or sending out): `error` its code (SERVER_REFUSALS), `message` what to show. */
export class ServerRefusal extends Error {
    constructor(error, message = SERVER_REFUSALS[error] ?? t`That server refused.`, extra = {}) {
        super(message);
        Object.assign(this, { error, ...extra });
    }
}

/** A server's own web address (its page, and its API under API_PATH). */
export function baseOf({ host, port, secure }) {
    return `${secure ? "https" : "http"}://${host}:${port}`;
}

/** Its play socket's address. */
export function playOf({ host, port, secure }) {
    return `${secure ? "wss" : "ws"}://${host}:${port}${PLAY_PATH}`;
}

// (Home: the Wi-Fi's private IPv4 ranges, link-local, the machine itself, IPv6 unique-local and
// link-local, and .local names: as the server counts them, server/access/addresses.js)
const HOME_V4 = Object.freeze([
    ["10.0.0.0", 8],
    ["172.16.0.0", 12],
    ["192.168.0.0", 16],
    ["169.254.0.0", 16],
    ["127.0.0.0", 8],
]);
const v4Value = (text) => text.split(".").reduce((all, part) => all * 256 + Number(part), 0);

/** Whether a host (a name or an address, IPv6 bracketed or not) is at home: a .local name, localhost, or a home address. */
export function homeHost(host) {
    const bare = String(host ?? "")
        .toLowerCase()
        .replace(/^\[|\]$/g, "");

    if (bare === "localhost" || bare.endsWith(".local") || bare === "::1") {
        return true;
    }

    const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(bare);

    if (v4) {
        const value = v4Value(bare);

        return HOME_V4.some(([base, bits]) => Math.floor(value / 2 ** (32 - bits)) === Math.floor(v4Value(base) / 2 ** (32 - bits)));
    }

    return /^f[cd][0-9a-f]{0,2}:/.test(bare) || /^fe[89ab][0-9a-f]?:/.test(bare);
}

/**
 * A server's addresses from its card (/status `addresses`: URLs), as the game knows them: [{ host,
 * port, secure, key, url (as the server says it), home }].
 */
export function addressesOf(card) {
    return (card?.addresses ?? [])
        .map((url) => ({ url: String(url).replace(/\/+$/, ""), address: addressOf(url) }))
        .filter(({ address }) => address)
        .map(({ url, address }) => ({ ...address, url, home: homeHost(address.host) }));
}

/**
 * The addresses a server's tried at, in turn (`record`, as KnownServers keeps it): the one that
 * last answered; then, if it was last seen at home, its home addresses, the one it was added by and
 * its internet ones; else the one it was added by (secure first, if it was typed bare and isn't at
 * home or this page is secure), its internet addresses and its home ones. Plain ones a secure page
 * can't reach go last. `secure`: whether this page is.
 */
export function candidatesOf(record, { secure = globalThis.location?.protocol === "https:" } = {}) {
    const as = (secured) => ({ host: record.host, port: record.port, secure: secured, key: record.key });
    const own = record.bare ? (homeHost(record.host) && !secure ? [as(false), as(true)] : [as(true), as(false)]) : [as(Boolean(record.secure))];
    const known = record.addresses ?? [];
    const home = known.filter((one) => one.home);
    const away = known.filter((one) => !one.home);
    const last = record.via ? [...own, ...known].filter((one) => `${one.secure ? "s" : ""}${one.key}` === record.via) : [];
    const ordered = [...last, ...(record.home ? [...home, ...own, ...away] : [...own, ...away, ...home])];
    const seen = new Set();
    const unique = ordered.filter((one) => {
        const id = `${one.secure ? "s" : ""}${one.key}`;

        return !seen.has(id) && seen.add(id);
    });

    return [...unique.filter((one) => one.secure || !secure), ...unique.filter((one) => !one.secure && secure)];
}

// base64url, of text (UTF-8)
const encode64 = (text) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(text)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
const decode64 = (text) => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0)));

/**
 * The servers a player knows, kept in `storage` (localStorage) under SERVERS_KEY: each by its
 * address's key, { key, host, port, secure, id (pinned), name, seen, maker (a creator or admin
 * key, if they've one), worlds: { [world]: { name, key, ticket, player, role } } }; and which of
 * `defaults` (DEFAULT_SERVERS) have been offered already (`offered`, by their keys).
 */
export class KnownServers {
    constructor(storage = globalThis.localStorage, { defaults = DEFAULT_SERVERS } = {}) {
        this.storage = storage;
        this.servers = new Map();
        this.defaults = defaults.map((address) => addressOf(address)).filter(Boolean);
        this.offered = new Set();

        try {
            const kept = JSON.parse(storage?.getItem(SERVERS_KEY) ?? "null");

            if (kept?.version === SERVERS_VERSION) {
                for (const one of kept.servers ?? []) {
                    if (addressOf(one?.key)) {
                        this.servers.set(one.key, { worlds: {}, ...one });
                    }
                }

                for (const key of Array.isArray(kept.offered) ? kept.offered : []) {
                    this.offered.add(String(key));
                }
            }
        } catch {
            // (Not readable: none known)
        }
    }

    #save() {
        try {
            this.storage?.setItem(SERVERS_KEY, JSON.stringify({ version: SERVERS_VERSION, servers: [...this.servers.values()], offered: [...this.offered] }));
        } catch {
            // (Storage full or refused: known for now, not kept)
        }
    }

    /**
     * The default servers not offered before added (each once: a game that's forgotten one isn't
     * given it again). Returns those added.
     */
    offerDefaults() {
        const added = this.defaults.filter((address) => !this.offered.has(address.key) && !this.servers.has(address.key));
        const before = this.offered.size;

        for (const address of this.defaults) {
            this.offered.add(address.key);
        }

        for (const address of added) {
            this.servers.set(address.key, { worlds: {}, id: null, name: null, seen: null, ...address });
        }

        if (added.length || this.offered.size !== before) {
            this.#save();
        }

        return added.map(({ key }) => key);
    }

    /** Whether the server known by `key` is one of the defaults. */
    isDefault(key) {
        return this.defaults.some((address) => address.key === key);
    }

    /** The default servers not known now (forgotten): to offer back. */
    missingDefaults() {
        return this.defaults.filter((address) => !this.servers.has(address.key));
    }

    /** The default servers forgotten, known again. Returns their records. */
    restoreDefaults() {
        return this.missingDefaults().map((address) => this.remember(address));
    }

    /** Every server known, the one played on last first. */
    list() {
        return [...this.servers.values()].sort((a, b) => (b.seen ?? 0) - (a.seen ?? 0));
    }

    /** A server by its address's key, or null. */
    get(key) {
        return this.servers.get(key) ?? null;
    }

    /** A server remembered (its address, as addressOf gives it, and anything else known of it): its record. */
    remember(address, fields = {}) {
        const record = { worlds: {}, id: null, name: null, seen: null, ...this.servers.get(address.key), key: address.key, host: address.host, port: address.port, secure: address.secure, ...fields };

        this.servers.set(address.key, record);
        this.#save();

        return record;
    }

    /** What's known of a world on a server, updated with `fields` ({ name, key, ticket, player, role }). */
    keepWorld(key, world, fields) {
        const record = this.servers.get(key);

        if (!record) {
            return null;
        }

        record.worlds[world] = { ...record.worlds[world], ...fields };
        this.#save();

        return record.worlds[world];
    }

    /** A world forgotten (its key and ticket with it). */
    forgetWorld(key, world) {
        const record = this.servers.get(key);

        if (record) {
            delete record.worlds[world];
            this.#save();
        }
    }

    /** A server forgotten, and all it held. */
    forget(key) {
        this.servers.delete(key);
        this.#save();
    }

    /** Everything known, as a code to carry to another page or device (it holds keys and tickets: keep it to yourself). */
    export() {
        return `${EXPORTED}${encode64(JSON.stringify({ version: SERVERS_VERSION, servers: this.list() }))}`;
    }

    /**
     * A code from export() taken in: servers not known added; worlds' keys and tickets added to
     * those known; a server known by another id kept as it is (its pin isn't moved by a code).
     * Returns { added, merged, conflicts } (each a list of servers' keys), or null if it isn't a code.
     */
    import(code) {
        let given;

        try {
            given = JSON.parse(decode64(String(code ?? "").trim().replace(EXPORTED, "")));
        } catch {
            return null;
        }

        if (!String(code ?? "").trim().startsWith(EXPORTED) || given?.version !== SERVERS_VERSION || !Array.isArray(given.servers)) {
            return null;
        }

        const result = { added: [], merged: [], conflicts: [] };

        for (const one of given.servers) {
            const address = addressOf(`${one?.secure ? "https" : "http"}://${one?.key}`);

            if (!address) {
                continue;
            }

            const known = this.servers.get(address.key);

            if (!known) {
                this.servers.set(address.key, { worlds: {}, ...one, ...address });
                result.added.push(address.key);
            } else if (known.id && one.id && known.id !== one.id) {
                result.conflicts.push(address.key);
            } else {
                known.id ??= one.id ?? null;
                known.name ??= one.name ?? null;
                known.maker ??= one.maker;

                for (const [world, held] of Object.entries(one.worlds ?? {})) {
                    known.worlds[world] = { ...held, ...known.worlds[world] };
                }

                result.merged.push(address.key);
            }
        }

        this.#save();

        return result;
    }
}

/**
 * The game talking to one world server (its `record`, as KnownServers keeps it; pinned ids saved
 * back to `servers`). `expect` is the id an invite link carries: the server must prove it, and it's
 * pinned (a fresh invite link is the only way a pin's moved). `fetch`, `timing` are for the tests.
 */
export class ServerClient {
    /**
     * `player`, if given: the player's own identity's proof for a server, by its id (server id =>
     * core/player.js proofOf's), shown each time it comes into one of its worlds.
     */
    constructor(record, { servers = null, expect = null, fetch = globalThis.fetch?.bind(globalThis), timing = LINK_TIMING, secure = globalThis.location?.protocol === "https:", player = null } = {}) {
        Object.assign(this, { record, servers, expect, fetch, timing, secure, player });

        /** The id it's proved this time (null until it has). */
        this.proven = null;

        /** Where it's reached this time (one of candidatesOf: null until it's been), and its card from there. */
        this.via = null;
        this.card = null;
    }

    // A call to its API (`at` one of its addresses: where it's reached, unless given): the answer,
    // or throws a ServerRefusal
    async #call(method, path, { body = null, raw = null, session = null, key = null, at = null, timeout = CALL_TIMEOUT } = {}) {
        const target = at ?? this.via ?? (await this.reach());
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeout);
        let response;

        try {
            // (A body as JSON; or `raw`, bytes sent as they are: a file's)
            response = await this.fetch(`${baseOf(target)}${API_PATH}${path}`, {
                method,
                headers: { ...(raw ? { "Content-Type": "application/octet-stream" } : body ? { "Content-Type": "application/json" } : {}), ...(session ? { Authorization: `Bearer ${session}` } : key ? { Authorization: `Key ${key}` } : {}) },
                ...(raw ? { body: raw } : body ? { body: JSON.stringify(body) } : {}),
                signal: controller.signal,
            });
        } catch {
            throw new ServerRefusal("unreachable");
        } finally {
            clearTimeout(timer);
        }

        let answer = null;

        try {
            answer = await response.json();
        } catch {
            // (Not JSON: whatever answered isn't a world server)
        }

        if (!response.ok || !answer) {
            // (Another version: which is the newer, by the server's version where it says it)
            const message = answer?.error === "version" ? tr(versionWords(answer.net, { server: true })) : refusalSaid(answer?.error, answer?.message);

            // (And its version, where it said: the game may have the update to match it already)
            throw new ServerRefusal(answer?.error ?? "unreachable", message, { ...(answer?.wait ? { wait: answer.wait } : {}), ...(Number.isInteger(answer?.net) ? { net: answer.net } : {}) });
        }

        return answer;
    }

    /**
     * Where it's reached (candidatesOf: the first of its addresses whose card answers, a card that's
     * another server's passed over unless it's at the address it was added by, where proving it
     * says so). Throws ServerRefusal ("unreachable" if none answers).
     */
    async reach() {
        if (this.via) {
            return this.via;
        }

        const tried = candidatesOf(this.record, { secure: this.secure });
        const pinned = this.expect ?? this.record.id;
        let failed = null;

        for (const [index, address] of tried.entries()) {
            const started = performance.now();

            try {
                const answer = await this.#call("GET", "/status", { at: address, timeout: index < tried.length - 1 ? REACH_TIMEOUT : CALL_TIMEOUT });

                if (pinned && answer.server?.id !== pinned && address.key !== this.record.key) {
                    continue;
                }

                answer.rtt = performance.now() - started;
                Object.assign(this, { via: address, card: answer });

                return address;
            } catch (error) {
                failed = error;

                // (A refusal is an answer: it's there)
                if (error instanceof ServerRefusal && error.error !== "unreachable") {
                    this.via = address;
                    throw error;
                }
            }
        }

        throw failed ?? new ServerRefusal("unreachable");
    }

    /**
     * Its card (anyone may ask): { server: { id, version, net... }, addresses, you, worlds (listed),
     * ... }, from wherever it's reached. Its name, when it was seen, its addresses (at home and on the
     * internet), whether this device seemed to be at its home, and where it answered, remembered.
     */
    async status() {
        let answer;

        if (this.via && !this.card) {
            const started = performance.now();

            answer = await this.#call("GET", "/status");
            answer.rtt = performance.now() - started;
        } else {
            await this.reach();
            answer = this.card;
        }

        // (Where it answered kept among its addresses, though its card may not name it)
        const id = (one) => `${one.secure ? "s" : ""}${one.key}`;
        const listed = addressesOf(answer);
        const reached = this.via.key === this.record.key || listed.some((one) => id(one) === id(this.via)) ? [] : [{ ...this.via, url: baseOf(this.via), home: homeHost(this.via.host) }];

        this.card = null;
        this.record =
            this.servers?.remember(this.record, {
                seen: Date.now(),
                name: answer.server?.name ?? this.record.name,
                addresses: [...listed, ...reached],
                home: Boolean(answer.you?.home),
                via: `${this.via.secure ? "s" : ""}${this.via.key}`,
            }) ?? this.record;

        return answer;
    }

    /**
     * Test this server (§9.3): each of its internet addresses tried from here (its card, and its play
     * socket, the server proving it's the one meant), and how it went sent to the server's page.
     * Returns { results: [{ address (as the server says it), ok, ms, socket, error }], reported,
     * home (this device seemed to be at the server's home, which proves nothing of the internet) }.
     */
    async test({ timeout = CALL_TIMEOUT } = {}) {
        const card = await this.status();
        const internet = addressesOf(card)
            .filter((one) => !one.home)
            .slice(0, 8);
        const pinned = this.expect ?? this.record.id ?? card.server?.id ?? null;
        const results = [];

        for (const address of internet) {
            const started = performance.now();

            try {
                const answer = await this.#call("GET", "/status", { at: address, timeout });

                if (pinned && answer.server?.id !== pinned) {
                    throw new ServerRefusal("identity");
                }

                const ms = Math.round(performance.now() - started);

                results.push({ address: address.url, ok: true, ms, socket: await this.#proves(address, pinned) });
            } catch (error) {
                results.push({ address: address.url, ok: false, error: error.error ?? "unreachable" });
            }
        }

        let reported = false;

        if (results.length) {
            const to = internet.find((one, index) => results[index].ok) ?? this.via;

            reported = await this.#call("POST", "/reachability", { at: to, body: { results } }).then(
                () => true,
                () => false,
            );
        }

        return { results, reported, home: Boolean(card.you?.home) };
    }

    // Whether the server at `address` proves on its play socket that it's the one meant
    async #proves(address, pinned) {
        let link = null;

        try {
            link = await RelayLink.open(playOf(address), this.timing, PLAY_OFFERED);

            const nonce = newNonce();
            const [id, publicKey, signature] = await link.prove(nonce);

            return verifyIdentity({ id, publicKey, nonce, signature }) && (!pinned || id === pinned);
        } catch {
            return false;
        } finally {
            link?.close();
        }
    }

    /**
     * It's proved it's the server meant (its play socket's `hi`), before anything secret goes to
     * it: its id, pinned if it wasn't. Throws ServerRefusal "identity" if it's another's, "proof" if
     * it can't prove anything.
     */
    async prove() {
        if (this.proven) {
            return this.proven;
        }

        let link;

        await this.reach();

        try {
            link = await RelayLink.open(playOf(this.via), this.timing, PLAY_OFFERED);
        } catch {
            throw new ServerRefusal("unreachable");
        }

        try {
            this.proven = await this.#proof(link);

            return this.proven;
        } finally {
            link.close();
        }
    }

    // The server's proof, on a link: its id (pinned if it wasn't), or throws
    async #proof(link) {
        const nonce = newNonce();
        let id;
        let publicKey;
        let signature;

        try {
            [id, publicKey, signature] = await link.prove(nonce);
        } catch {
            throw new ServerRefusal("proof");
        }

        if (!verifyIdentity({ id, publicKey, nonce, signature })) {
            throw new ServerRefusal("proof");
        }

        const pinned = this.expect ?? this.record.id;

        if (pinned && pinned !== id) {
            throw new ServerRefusal("identity");
        }

        if (this.record.id !== id) {
            this.record = this.servers?.remember(this.record, { id }) ?? { ...this.record, id };
        }

        return id;
    }

    // What it says of entering: the world's key, ticket and who the player is there remembered
    #entered(world, answer, key, ticket = null) {
        this.servers?.keepWorld(this.record.key, world, {
            name: answer.card?.name,
            ...(key ? { key } : {}),
            ...(answer.ticket || ticket ? { ticket: answer.ticket ?? ticket } : {}),
            player: answer.player,
            role: answer.role,
        });
        this.record = this.servers?.remember(this.record, { seen: Date.now() }) ?? this.record;

        return answer;
    }

    /**
     * Into a world, by its key or the player's ticket there (what's remembered, unless given):
     * { session, ticket?, role, world, card, player, heroes, life, position }. Proves the server
     * first. Throws ServerRefusal.
     */
    async enter({ world, key = this.record.worlds?.[world]?.key ?? null, ticket = this.record.worlds?.[world]?.ticket ?? null }) {
        await this.prove();

        return this.#entered(world, await this.#call("POST", "/enter", { body: { world, ...(key ? { key } : {}), ...(ticket ? { ticket } : {}), ...this.#shown(), net: NET_VERSION, speaks: SPEAKS } }), key, ticket);
    }

    /**
     * A hero of the player's kept in a world whose characters are its own (by its slot) taken home:
     * as a character file (app/character-file.js: { name, text, count }), and forgotten in the
     * world for good. Throws ServerRefusal.
     */
    async takeHome({ world, session, slot }) {
        return this.#call("POST", `/worlds/${world}/heroes/${slot}/home`, { session });
    }

    /**
     * A crash report sent to a world, by the player's session in it (app/crash-reports.js: the
     * debug log as it stood when the game fell over there): { id, received }. Throws ServerRefusal.
     */
    async reportCrash({ world, session, report }) {
        return this.#call("POST", `/worlds/${world}/crashes`, { session, body: { report } });
    }

    /**
     * A measured run's report sent to a world, by the player's session in it (app/measuring.js: a
     * run the page's link asked for, as it ends): { id, received }. Throws ServerRefusal.
     */
    async reportMeasure({ world, session, report }) {
        return this.#call("POST", `/worlds/${world}/measures`, { session, body: { report } });
    }

    /**
     * The device tests' results sent to the server, by the player's session in a world on it
     * (app/devicetests.js: tests run from the debug overlay): { taken: the ids it has now,
     * refused, kept }. Throws ServerRefusal (`forbidden`: its settings don't let this player send).
     */
    async reportTests({ world, session, results }) {
        return this.#call("POST", `/worlds/${world}/tests`, { session, body: { results } });
    }

    /** A short code traded for its world and key, then into it, as enter(). Proves the server first. */
    // The player's own identity's proof, for the server it's proved (made fresh each time: a server takes each once)
    #shown() {
        return this.player && this.proven ? { player: this.player(this.proven) } : {};
    }

    async redeem(code) {
        await this.prove();

        const answer = await this.#call("POST", "/codes/redeem", { body: { code: String(code).toUpperCase().replace(/[^0-9A-Z]/g, ""), ...this.#shown(), net: NET_VERSION, speaks: SPEAKS } });

        return this.#entered(answer.world, answer, answer.key);
    }

    /**
     * What the server keeps of the player moved to their new code (server/api.js POST
     * /players/rekey): `was(id)`, the old key's proof for the server by its id (app/you.js
     * newPlayerCode); the new one's is `player`'s. Proves the server first. Returns { rekeyed }:
     * false, the server didn't know them.
     */
    /**
     * What a public world asks before they first go in (the scaling plan's 6B-4): the month (1
     * to 12) and the year they were born, and their word to keep to its rules. The server keeps
     * an age band of it alone. Throws ServerRefusal "tooYoung" for an answer under 13.
     */
    async age({ month, year }) {
        await this.prove();

        return this.#call("POST", "/players/age", { body: { ...(this.player ? { player: this.player(this.proven) } : {}), month, year, rules: true } });
    }

    /** Everything the server keeps of them, by their own identity's proof (the scaling plan's 6B-11): `{ kept }`, null for one it knows nothing of. */
    async kept() {
        await this.prove();

        return this.#call("POST", "/players/export", { body: this.player ? { player: this.player(this.proven) } : {} });
    }

    /** And let go of, as they ask: { deleted, record, worlds, said, reports, kept (what's still held, in words) }. */
    async forget() {
        await this.prove();

        return this.#call("POST", "/players/delete", { body: { ...(this.player ? { player: this.player(this.proven) } : {}), confirm: "delete" } });
    }

    async rekey(was) {
        await this.prove();

        return this.#call("POST", "/players/rekey", { body: { player: was(this.proven), ...(this.player ? { next: this.player(this.proven) } : {}) } });
    }

    /** The worlds it lists, and those the caller holds a key for (a session, or a creator or admin key). */
    async worlds({ session = null, key = null } = {}) {
        await this.prove();

        return (await this.#call("GET", "/worlds", { session, key })).worlds;
    }

    /**
     * A world made, with a creator or admin key (`maker`); or, with none, on a server that lets
     * players make worlds (its card's `server.makers`), by the player's own identity's proof:
     * { world, name, ownerKey, playerKey }. Its `description` and `settings` (server/storage/
     * worlds.js WORLD_SETTINGS: mostPlayers, listed, open...) as given. The owner's key kept for
     * it, so the one who made it comes in as its owner.
     */
    async makeWorld(maker, { name, race, characters = "own", seed, description = "", settings = {} } = {}) {
        await this.prove();

        const made = await this.#call("POST", "/worlds", { key: maker || null, body: { name, race, characters, ...(Number.isSafeInteger(seed) ? { seed } : {}), ...(description ? { description } : {}), ...(Object.keys(settings).length ? { settings } : {}), ...(maker ? {} : this.#shown()) } });

        this.servers?.keepWorld(this.record.key, made.world, { name: made.name, key: made.ownerKey, playerKey: made.playerKey, role: "owner" });

        return made;
    }

    /**
     * A character's own world brought to the server ("Bring my world to the server": server/
     * manage.js bringSolo), with a creator or admin key (`maker`), or none where players may make
     * worlds (as makeWorld): `character` as app/save.js
     * exportCharacter gives one, the world named `name` (or after them), its first heroes as
     * `firstHero` has them. A world of the server's, with the land and the war of theirs, their
     * hero its first kept hero, and they its owner: { world, name, ownerKey, playerKey, ticket,
     * player, hero, turn, left }. The owner's key and their ticket kept for it, so they come in as
     * its owner, to their hero. Proves the server first. Throws ServerRefusal.
     */
    async bringWorld(maker, { character, name = null, firstHero = "new" }) {
        await this.prove();

        // (With no key, on a server that lets players make worlds, their identity's proof goes with it)
        const brought = await this.#call("POST", "/worlds/bring", { key: maker || null, raw: await packed({ format: BRING_FORMAT, net: NET_VERSION, name, firstHero, character, ...(maker ? {} : this.#shown()) }), timeout: BRING_TIMEOUT });

        this.servers?.keepWorld(this.record.key, brought.world, { name: brought.name, key: brought.ownerKey, playerKey: brought.playerKey, ticket: brought.ticket, player: brought.player, role: "owner" });

        return brought;
    }

    /** A world's keys and short codes (its owner's session): { keys, codes }. */
    async keys(world, session) {
        return this.#call("GET", `/worlds/${world}/keys`, { session });
    }

    /** A key made for a world (its owner's session): { key, record }. */
    async issueKey(world, session, { label, role = "player", expires = null, uses = null }) {
        return this.#call("POST", `/worlds/${world}/keys`, { session, body: { label, role, ...(expires ? { expires } : {}), ...(uses ? { uses } : {}) } });
    }

    /** A key revoked (by its id, the first four characters): those who came in by it sent out. */
    async revokeKey(world, session, id) {
        return this.#call("DELETE", `/worlds/${world}/keys/${id}`, { session });
    }

    /**
     * A world's invite link (its owner's session, or a trusted player's that may invite: server/
     * manage.js invite): one for anyone, to the game's page on the server itself at its internet
     * address (or, closed to the internet, its Wi-Fi's), with the world's players' key: { link,
     * key, page, everywhere, open }. Or `replace`d: the old link letting nobody else in. The
     * players' key kept for the world.
     */
    async invite(world, session, { replace = false } = {}) {
        const made = await this.#call("POST", `/worlds/${world}/invite`, { session, body: replace ? { replace: true } : {} });

        this.servers?.keepWorld(this.record.key, world, { playerKey: made.key });

        return made;
    }

    /**
     * A world deleted, by its owner (their session), its name typed to confirm it (`confirm`):
     * everyone in it sent out ("world-deleted"), the server keeping a backup of it. What's held for
     * it here forgotten. Returns { deleted }. Throws ServerRefusal ("confirm": the name's not its).
     */
    async deleteWorld(world, session, confirm) {
        const deleted = await this.#call("DELETE", `/worlds/${world}`, { session, body: { confirm } });

        this.servers?.forgetWorld(this.record.key, world);

        return deleted;
    }

    /**
     * A world's own moderation, for its owners and moderators (their session; server/access/
     * moderation.js overviewOf): { reports, muted, banned, here, muteFor, banFor }.
     */
    async moderation(world, session) {
        return this.#call("GET", `/worlds/${world}/moderation`, { session });
    }

    /**
     * Something done about a player of a world by its owner or a moderator (`action`: mute,
     * unmute, kick, ban or dismiss; `asked`: { player, for: "hour" | "day", reason, report }).
     */
    async moderate(world, session, action, asked = {}) {
        return this.#call("POST", `/worlds/${world}/moderation/${action}`, { session, body: asked });
    }

    /** A player's ban from a world lifted, by its owner (their session). */
    async unban(world, session, player) {
        return this.#call("POST", `/worlds/${world}/players/${player}/unban`, { session, body: {} });
    }

    /** A world's settings changed (its owner's session: `settings`, as server/storage/worlds.js WORLD_SETTINGS has them): its details. */
    async changeWorld(world, session, settings) {
        return this.#call("PATCH", `/worlds/${world}`, { session, body: { settings } });
    }

    /** A short code made for one of a world's keys (its owner's session): { code, record }. */
    async makeCode(world, session, { key, minutes, uses }) {
        return this.#call("POST", `/worlds/${world}/codes`, { session, body: { key, ...(minutes ? { minutes } : {}), ...(uses ? { uses } : {}) } });
    }

    /**
     * Into the world on its play socket, by the session enter() gave: resolves, once the world's
     * let it in (onWaiting(n) meanwhile, while it waits its turn), with { joining (core/netplay.js:
     * its onWelcome, onState and onRefused to be heard), link, close() }. Asks to join as
     * `character` (as Host.join takes it), as `hero` (a kept hero's slot, or "new") in a world that
     * keeps them. Hears onClosed(reason) if it's sent out (SERVER_REFUSALS), onLink("lost"/null)
     * as its link drops and comes back, onDrop() if it's lost for good. The server proves itself
     * first, on the same socket.
     */
    async play({ world, session, character, hero, netcode = "lockstep", onWaiting = () => {}, onClosed = () => {}, onLink = () => {}, onDrop = () => {} }) {
        let link;

        await this.reach();

        try {
            link = await RelayLink.open(playOf(this.via), this.timing, PLAY_OFFERED);
        } catch {
            throw new ServerRefusal("unreachable");
        }

        try {
            await this.#proof(link);
            link.onWaiting = onWaiting;
            await link.enter(world, session);
        } catch (error) {
            link.close();
            throw error instanceof ServerRefusal ? error : new ServerRefusal(error.message);
        }

        // (A replicated world's link holds no copy of it, and is sent views: core/viewing.js)
        const joining = new (netcode === "replicated" ? Viewing : Joining)({ send: (text) => link.data(text), clock: () => performance.now() });

        link.onData = (text) => joining.hear(text);
        // (A view's frame, where the server sends them: for the game's shadow, if it's asked for one)
        link.onBinary = (data) => joining.frame(new Uint8Array(data));
        link.onClosed = (reason) => onClosed(reason);
        link.onLost = () => onLink("lost");
        link.onFound = () => {
            joining.resync();
            onLink(null);
        };
        link.onDrop = onDrop;
        joining.hello(character, { hero });

        return { joining, link, close: () => link.close() };
    }
}
