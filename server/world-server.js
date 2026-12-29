// The world server (generated/world_server_plan.md §2): its supervisor, on the main thread. It
// owns everything durable (the data folder, the worlds and who may come into them, the server's
// identity) and the network edge (the one port: the game's own files, the management page at
// /admin, /api/v1 and the play socket; and the management page's own listener on the computer
// itself, admin.js), and runs each world in a thread of its own (registry.js). It never steps a
// world.
//
// The one port takes two kinds of connection (§9.1): it looks at each one's first byte, and a TLS
// handshake (0x16) goes to its https half, anything else to its plain http half; both answer the
// same. Home addresses may use either. The internet is answered only when the owner's turned on
// `internet` and the server has a certificate (storage/certificates.js), and over TLS alone
// (guards.js); without a certificate, TLS isn't answered at all, but for a certificate
// authority's TLS-ALPN-01 check while one's being got (certify.js).
//
// A tunnel (Tailscale Funnel: funnel.js) brings the internet another way, to the tunnel listener
// on this computer alone (127.0.0.1:8482, while the internet's answered and the `funnel` setting's
// on): its connections are the internet's, plain (the tunnel's TLS was Tailscale's), and need no
// certificate of the server's own.

import { DEVICE_TESTS_FILE, DeviceTests } from "./storage/devicetests.js";
import { CANARY_FILE, CanaryCount } from "./storage/canary.js";
import { GATES_FILE, GatesSaid } from "./storage/gates.js";
import { CRITICAL_FILE, CriticalCaptures } from "./storage/critical.js";
import { PERFORMANCE_FILE, PerformanceRuns } from "./storage/performance.js";
import { SERVER_TESTS_FILE, ServerTestResults } from "./storage/servertests.js";
import { randomBytes } from "node:crypto";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import tls from "node:tls";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { NETCODES, NET_VERSION } from "../client/js/core/netplay.js";
import { isHome } from "./access/addresses.js";
import { capReason, capWorld, mayPass, mostFor, publicReady, publicReason } from "./access/cap.js";
import { ADMIN_PAGE, listenAdmin } from "./admin.js";
import { AgeChecks } from "./access/agecheck.js";
import { Alerts, signalsOf } from "./alerts.js";
import { RestoreDrills } from "./restoredrills.js";
import { Offsite } from "./offsite.js";
import { nannyReady, nannySettings, sourceStale } from "./access/nanny.js";
import { Moderation } from "./access/moderation.js";
import { AnomalyLog } from "./access/anomalies.js";
import { Networks } from "./access/networks.js";
import { Retention } from "./retention.js";
import { Reports, REPORTS_VERSION } from "./access/reports.js";
import { BLOCKED_WORDS_FILE, WordFilter, wordsOf } from "./access/wordfilter.js";
import { ServerIdentity } from "./access/identity.js";
import { Access } from "./access/index.js";
import { API_PATH, apiHandler } from "./api.js";
import { Certifier, tokensFileOf } from "./certify.js";
import { Funnel } from "./funnel.js";
import { History, HISTORY_FILE, HISTORY_SAVE, samplerOf } from "./history.js";
import { attachBroker, BROKER_PATH } from "./broker.js";
import { answer, connectionOf, FRONTS, guard, hostsOf, INTERNET_CLOSED, LIMITS_HTTP, originsOf, Refusal, urlOf } from "./guards.js";
import { Log } from "./log.js";
import { Management } from "./manage.js";
import { Nearby } from "./nearby.js";
import { CountryFile } from "./net/geoip.js";
import { Updater } from "./update/updater.js";
import { ACME_TLS, reverseNameOf } from "./net/acme.js";
import { newKey, pem, pemOfKey, selfSigned } from "./net/x509.js";
import { computerName, tokenStore } from "./platform/index.js";
import { attachPlay } from "./play.js";
import { WorldThread } from "./world-thread.js";
import { Registry } from "./registry.js";
import { Router } from "./router.js";
import { createStaticHandler } from "./static.js";
import { CertificateStore } from "./storage/certificates.js";
import { AUDIT_VERSION, AuditLog } from "./storage/audit.js";
import { ChatLog } from "./storage/chatlog.js";
import { DataFolder } from "./storage/folder.js";
import { closeDatabase, DATABASE_FILE, databaseAt } from "./storage/sqlite.js";
import { PlayerStore, PLAYERS_VERSION } from "./storage/players.js";
import { mirrorFor } from "./storage/records.js";
import { CHARACTER_RULES, isOffline, netcodeOf, RULE_MODES, ruleOf, WORLD_SETTINGS } from "./storage/worlds.js";
import { SERVER_VERSION } from "./storage/versions.js";
import { ServerMetrics } from "./server-metrics.js";
import { Supplies } from "./supply.js";

const CLIENT_DIRECTORY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../client");

/** How often the certificate's looked at again (ms): one put in its folder by hand taken up, one run out let go. */
export /** How often it looks whether the machine's to be kept awake as its settings and worlds now stand (ms). */
const AWAKE_LOOK = 60000;

const CERTIFICATE_LOOK = 10 * 60 * 1000;

// A TLS handshake's first byte (a TLS record of type handshake: RFC 8446 §5.1)
const HANDSHAKE = 0x16;

// What the server's own hairpin check begins with (then its token): router.js check
const HAIRPIN = "PELLAGOS-HAIRPIN ";

// What's journalled of each event the access hooks are told of (keys by their labels, never as they are)
const JOURNAL = Object.freeze({
    entered: ({ player, role, label, new: first }) => `${first ? "A new player" : "A player"} (${player}) came in, as ${role === "owner" ? "an owner" : `a ${role}`}, by the key "${label}".`,
    left: ({ player }) => `A player (${player}) left.`,
    keyIssued: ({ label, role, by }) => `${role === "owner" ? "An" : "A"} ${role}'s key, "${label}", was made${by ? ` by ${by}` : ""}.`,
    keyRevoked: ({ label, by }) => `The key "${label}" was revoked${by ? ` by ${by}` : ""}.`,
    keyReplaced: ({ label, by }) => `The key "${label}" was replaced${by ? ` by ${by}` : ""}.`,
    codeMade: ({ by }) => `A short code was made${by ? ` by ${by}` : ""}.`,
    codeRedeemed: () => "A short code was used.",
    codesBurned: ({ count }) => `${count} short code${count === 1 ? " was" : "s were"} burned: too many wrong guesses at codes.`,
    banned: ({ player, by }) => `A player (${player}) was banned${by ? ` by ${by}` : ""}.`,
    unbanned: ({ player, by }) => `A player's (${player}) ban was lifted${by ? ` by ${by}` : ""}.`,
});

export class WorldServer {
    /**
     * The world server on its data folder (`root`), not yet listening: made the first time, with
     * its admin key (`adminKey`, shown then alone) and identity. `options.onStop` is what stops
     * it when the management page asks (server/world.js: every world saved, then the process
     * ended); `options.bonjour` the machine's Bonjour (platform/ bonjour(): server/world.js gives
     * it; without one it's never shown to others nor finds them). The rest are for the tests:
     * `cost` (short codes' hashing), `clock`, `awake` (keeping the machine awake), `interfaces`,
     * `hostname` and `name` (the machine's: its own name is the computer's, else its host name's;
     * the `name` setting, its owner's, goes before either),
     * `home` (which addresses are home: access/addresses.js isHome; the tests make loopback the
     * internet with it), `acme` (the certificate authority, and how it and DNS hosts are reached:
     * certify.js), `tokens` (where tokens are kept: platform/ tokenStore), `router` and `funnel`
     * (router.js, funnel.js: false for none), `tunnelPort` (the tunnel listener's, 0 for any free
     * one), `clientDirectory`, `ice` (the STUN servers the broker tells games to try: broker.js),
     * and `limits`, for a server opened to be loaded past what any real one takes (scripts/
     * server-soak.js; generated/multiplayer_scaling_plan.md 0-3): { mostPlayers (the most in each
     * of its worlds at once, whatever the world's own setting and the server's ceiling say, which
     * go no higher than 8), players (in all of them together: the server's playersAtOnce setting,
     * which goes no higher than access/limits.js LIMITS.players), socketsPerAddress
     * (LIMITS.socketsPerAddress) }, each as it always is unless given. They're options of this
     * call alone: no setting, file or request sets them (the settings only lower what a server
     * takes: storage/settings.js CAPS), so no server that's run as one can be given them.
     * `options.onRestart` is what stops it to be started again as a new version, once an update's
     * installed (server/serve.js); `options.update` where it looks for new versions and the key
     * they're checked with (update/updater.js). `options.log` is where its structured log's lines
     * go (log.js: serve.js gives its output; without one none are written).
     */
    static async open(root, options = {}) {
        const folder = await DataFolder.open(root);
        const { access, adminKey } = await Access.open(root, { ...(options.clock ? { clock: options.clock } : {}), ...(options.cost ? { cost: options.cost } : {}) });
        const { identity } = await ServerIdentity.open(root);
        const server = new WorldServer({ root, folder, access, identity, adminKey, ...options });

        server.history = await History.open(path.join(root, HISTORY_FILE));
        await server.countries.load();
        // (The server's players, across its worlds: written as each comes in by their own identity)
        // (Each of the server's own records kept in its database too, beside its file, where its
        // `storage` says: storage/records.js; the scaling plan's 6D-5)
        const mirrored = (part, version) => ({ mirror: mirrorFor(server.storage === "files" ? null : { mode: server.storage, file: path.join(root, DATABASE_FILE) }, part, version, { open: databaseAt }) });

        access.players = await PlayerStore.open(root, { ...(options.clock ? { clock: options.clock } : {}), ...mirrored("players", PLAYERS_VERSION) });
        // (Age checks, the way out of a country's Nanny Mode: access/agecheck.js. No provider
        // ships, so none's offered unless one's given, as the tests give theirs)
        server.ages = new AgeChecks({ players: access.players, provider: options.ageProvider ?? null, ...(options.clock ? { clock: options.clock } : {}), onPassed: () => server.play?.renanny() });

        // (The server's own blocked words, beside the shipped ones, for its public worlds: access/wordfilter.js)
        server.blockedWords = wordsOf(await readFile(path.join(root, BLOCKED_WORDS_FILE), "utf8").catch(() => ""));
        server.words = new WordFilter(server.blockedWords);
        // (Reports of players, and what's said in public worlds, for them: access/reports.js)
        server.chat = await ChatLog.open(root, options.clock ? { clock: options.clock } : {});
        server.playerReports = await Reports.open(root, { ...(options.clock ? { clock: options.clock } : {}), ...mirrored("reports", REPORTS_VERSION) });
        // (What whoever runs it does about a player, and the line each leaves: access/moderation.js, storage/audit.js)
        server.audit = await AuditLog.open(root, { ...(options.clock ? { clock: options.clock } : {}), ...mirrored("audit", AUDIT_VERSION) });
        server.moderation = new Moderation(server, options.clock ? { clock: options.clock } : {});
        // (The device tests' results players' games send, for the whole server: storage/devicetests.js)
        server.deviceTests = new DeviceTests(path.join(root, DEVICE_TESTS_FILE));
        // (The results of the server's own tests, run from the admin page: servertests.js, storage/servertests.js)
        server.serverTestResults = new ServerTestResults(path.join(root, SERVER_TESTS_FILE));
        // (And its performance tests' runs: performance.js, storage/performance.js)
        server.performanceRuns = new PerformanceRuns(path.join(root, PERFORMANCE_FILE));
        // (And the last capture of the critical tests: criticaltests.js, storage/critical.js)
        server.criticalCaptures = new CriticalCaptures(path.join(root, CRITICAL_FILE));
        // (And what its keeper's said is done of the plan's gates: access/gate.js, storage/gates.js)
        server.gatesSaid = new GatesSaid(path.join(root, GATES_FILE));
        // (And the canary's count, people's time in its replicated worlds and their views sent again: storage/canary.js)
        server.canary = await new CanaryCount(path.join(root, CANARY_FILE)).load();
        // (The networks a ban closes to newcomers, and how many newcomers an address brings: access/networks.js)
        server.networks = await Networks.open(root, options.clock ? { clock: options.clock } : {});
        // (How much each player does in an hour of a public world: access/anomalies.js)
        server.anomalies = await AnomalyLog.open(root, options.clock ? { clock: options.clock } : {});
        // (And what's past its time let go of: retention.js. Started by serve.js)
        server.retention = new Retention(server, options.clock ? { clock: options.clock } : {});

        for (const id of await folder.worlds.ids()) {
            await server.#add(await folder.worlds.open(id));
        }

        await server.certifier.open();

        return server;
    }

    constructor({ root, folder, access, identity, adminKey = null, awake, interfaces = null, hostname = os.hostname(), name = null, bonjour = null, home = isHome, acme = {}, tokens = null, router = {}, funnel = {}, tunnelPort = null, clientDirectory = CLIENT_DIRECTORY, names = [], onStop = null, onRestart = null, ice = null, restarts = false, restoreDrill = {}, offsite = {}, update = {}, countries = {}, alerts = {}, log = null, limits = {} }) {
        Object.assign(this, { root, folder, access, identity, adminKey, interfaces, hostname, names, onStop, onRestart, ice });

        /** Whether it can start itself again (`options.restarts`: it's run by its launcher, launch.js), and whether it's about to (manage.js drain's end: nobody's let in). */
        this.restarts = Boolean(restarts);
        this.restarting = false;

        /** The limits it was opened with in place of its own (open's `limits`: none, on any server that's run as one). */
        this.limits = Object.freeze(Object.fromEntries(["mostPlayers", "players", "socketsPerAddress", "socketsPerPrefix", "waitingPerAddress", "socketsWaiting"].filter((key) => Number.isInteger(limits?.[key]) && limits[key] > 0).map((key) => [key, limits[key]])));

        /** Whether an address is at home (the guards ask it). */
        this.isHome = home;

        /** The computer's own name (once it's listening; its host name's till then), unless given. */
        this.ownName = name ?? hostname.replace(/\.local$/, "");
        this.named = Boolean(name);
        this.settings = folder.settings;
        // (Its ceiling on a world's players is raised past 8 only as the server stands: access/cap.js)
        this.settings.ready = () => this.publicState().ready;
        this.store = folder.worlds;

        /** The worlds kept (by id: storage/worlds.js StoredWorld). */
        this.worlds = new Map();

        /**
         * Its structured log (log.js): a line of JSON for each thing that happens, beside the
         * journals. Never a key, a code, a ticket, a session or a whole address. And how each
         * world was when a line last said so.
         */
        this.log = new Log({ write: log });
        this.lives = new Map();

        /**
         * How it's running, as numbers (server-metrics.js): what each world's thread counts of
         * itself, added up, and the supervisor's own. Written out at /metrics on the management
         * page's own listener, on this computer alone (admin.js): never on the play port.
         */
        this.metrics = new ServerMetrics();
        /** Each world's gold and goods, counted as it's saved (supply.js; the scaling plan's 6D-4): two gauges and an alert. */
        this.supplies = new Supplies({ world: (id) => this.worlds?.get(id), onCount: (id, count) => this.metrics.supply(id, count) });
        this.metrics.watch(this);

        /** How its worlds are kept, as its `storage` setting was when it started (storage/store.js): "files", as shipped, or with the database beside them. */
        this.storage = folder.settings.get("storage");

        /**
         * The last day and week of what the Health page charts (history.js), kept in the data
         * folder across restarts: a point of each taken whenever the supervisor's own is sampled
         * (every ten seconds, once it's listening), and written every HISTORY_SAVE and as it stops.
         */
        this.history = new History();
        this.keeping = null;

        const sampler = samplerOf(this.metrics, this);

        this.metrics.onSample = () => {
            const samples = sampler();

            if (samples) {
                this.history.record(Date.now(), samples);
            }

            this.canary?.sample(this.replicatedGoing());
        };

        this.registry = new Registry({
            store: { open: async (id) => this.worlds.get(id) ?? Promise.reject(new Error(`There's no world ${id}.`)) },
            settings: this.settings,
            ...(awake ? { awake } : {}),
            // (A public world here open, whoever's in: what the keepAwakeWhen setting's "public" keeps the machine awake for)
            standing: () => this.settings.get("publicWorlds") === true && [...this.worlds.values()].some((stored) => stored.meta?.settings?.public === true && !isOffline(stored.meta)),
            // (Its worlds' threads told the most players they take: no more than the server's ceiling
            // as it stands when they're started; or, opened with one in place of their own setting's, that)
            spawn: (stored, hooks) => new WorldThread(stored, hooks, { words: this.blockedWords, mostPlayers: this.limits.mostPlayers ?? null, ceiling: this.ceilingFor(stored.meta.settings), netcode: this.playedAs(stored.meta), replication: this.viewsFor(stored.meta), saveEvery: this.settings.get("saveEvery"), feedThread: this.settings.get("feedThread"), feedPace: this.settings.get("feedPace") }),
            onSend: (world, peer, text) => this.play?.send(world, peer, text),
            onBinary: (world, peer, bytes) => this.play?.sendBinary(world, peer, bytes),
            onClose: (world, peer, reason) => this.play?.kicked(world, peer, reason),
            // (A world stored again with players still in it: its thread ended unasked. They're told)
            onChange: (world) => {
                const life = this.registry?.lifeOf(world).life;

                if (life === "stored") {
                    this.play?.closeWhere((place) => place.world === world, "broken");
                    this.metrics.setAside(world);
                    this.alerts.gone(world);
                }

                if (life && life !== (this.lives.get(world) ?? "stored")) {
                    this.lives.set(world, life);
                    this.log.event("world.life", { world, life });
                }
            },
            onState: (world, state) => {
                this.metrics.heard(world, state);
                this.alerts.heard(world, state);
                // (Its supply counted again, if it's saved since: off its thread, supply.js)
                this.supplies.heard(world, state)?.catch(() => {});

                // (What its thread says went wrong since it last said: a save that didn't reach the disk, time let go)
                if (state?.metrics?.failures > 0) {
                    this.log.event("world.save-failed", { world, count: state.metrics.failures });
                }

                if (state?.metrics?.dropped > 0) {
                    this.log.event("world.fell-behind", { world, ms: Math.round(state.metrics.dropped) });
                }
            },
            // (What a world's own thread puts in its journal, saves and backups among it, in the log
            // too, scrubbed as every sentence is: log.js)
            onJournal: (world, text) => this.log.event("world.journal", { world, text }),
            // (What's said in a public world, for the chat log, and a report made in one: play.js)
            onSaid: (world, peer, line, to) => this.play?.said(world, peer, line, to),
            onReport: (world, peer, report) => this.play?.report(world, peer, report),
            // (A player's game saying they've blocked someone, kept with the player: play.js)
            onBlock: (world, peer, block) => this.play?.block(world, peer, block),
            onFlood: (world, peer, kind) => this.play?.flooded(world, peer, kind),
            onTally: (world, peer, counts) => this.play?.tallied(world, peer, counts),
        });

        this.static = createStaticHandler(clientDirectory);

        /** What its owners and admin can do (manage.js), and the API (both listeners' own). */
        this.manage = new Management(this);
        this.api = apiHandler(this);
        this.access.policy.listeners.push((event, detail) => this.#journal(event, detail));
        this.access.policy.listeners.push((event, detail) => this.metrics.event(event, detail));
        this.access.policy.listeners.push((event, detail) => this.log.access(event, detail));
        this.access.isOpen = (id) => this.metaOf(id)?.settings?.open === true;

        /**
         * The one port, once it's listening: its listener (`tcp`), which hands each connection to
         * its plain half (`http`) or its TLS half (`https`); the play socket on both; the port.
         */
        this.tcp = null;
        this.http = null;
        this.https = null;
        this.play = null;
        this.port = null;

        /** The broker (broker.js): players' own worlds listed, and their games helped to connect. */
        this.broker = null;

        /** Every connection on the port, sorted or not (each closed with it: TLS's halves don't close the socket under them). */
        this.connections = new Set();

        /** Its certificate (storage/certificates.js): what it says of itself (x509.js describe), once it's taken up; null if there's none. */
        this.certificates = new CertificateStore(root);
        this.certificate = null;
        this.looking = null;

        /** Free certificates got and renewed (certify.js), and the TLS-ALPN-01 checks it's answering meanwhile (by the reverse name asked for). */
        /** Where the server keeps tokens for others' services (the system's keychain, or a file: a DNS host's, an age-check provider's key). */
        this.tokens = tokens ?? tokenStore({ file: tokensFileOf(root) });
        this.certifier = new Certifier(this, { ...acme, tokens: this.tokens });

        /**
         * Alerts to the owner's webhook, and the heartbeat (alerts.js; the plan's 6A-6): off till
         * a URL's kept in the token store. Started by serve.js; `alerts` gives a test its fetch,
         * clock and disk.
         */
        this.alerts = new Alerts({
            tokens: this.tokens,
            read: (now) => signalsOf(this, { now, ...(alerts.disk ? { disk: alerts.disk } : {}) }),
            ...(alerts.fetch ? { fetch: alerts.fetch } : {}),
            ...(alerts.clock ? { clock: alerts.clock } : {}),
            name: () => this.settings.get("name"),
            log: this.log,
        });

        /**
         * The restore drill, kept up (restoredrills.js; the plan's 6C-7): its backups proved to
         * restore every so many days, in a process of its own. Started by serve.js;
         * `restoreDrill` gives a test its clock and what plays a drill.
         */
        this.restoreDrills = new RestoreDrills({
            root,
            days: () => this.settings.get("restoreDrillDays"),
            hour: () => this.settings.get("updateHour"),
            playersIn: () => this.manage.playersIn(),
            journal: (text) => this.manage.journal(text),
            ...restoreDrill,
        });

        /**
         * The off-site set, kept up (offsite.js; the plan's 6C-6): all it'd take to bring the
         * server back, sealed and put in the owner's bucket every hour. Off till a bucket's set.
         * Started by serve.js; `offsite` gives a test its fetch, clock and random bytes.
         */
        this.offsite = new Offsite({
            root,
            tokens: this.tokens,
            name: () => this.settings.get("name") ?? "Pellagos server",
            save: () => this.manage.saveAll("saved for the off-site set"),
            database: () => (this.storage === "files" ? null : path.join(root, DATABASE_FILE)),
            journal: (text) => this.manage.journal(text),
            ...offsite,
        });

        /** The home's router, asked to let the internet in while it's answered (router.js; none if `router` is false, as most tests have it). */
        this.router = router === false ? null : new Router(this, router);

        /** Tailscale Funnel, asked for while the internet's answered and the `funnel` setting's on (funnel.js; none if `funnel` is false); the tunnel listener it brings the internet to, on this computer alone, and its port. */
        this.funnel = funnel === false ? null : new Funnel(this, funnel);
        this.tunnel = null;
        this.tunnelPort = null;
        this.tunnelPortGiven = tunnelPort;
        this.tunnelHosts = new Set();
        this.tunnelError = null;

        /** What games have said of reaching the server from elsewhere ("Test this server"), the latest first. */
        this.reports = [];

        /** Hairpin checks waiting for their own connection to come back (router.js check). */
        this.hairpins = new Map();
        this.challenges = new Map();

        /** The management page's listener on the computer itself (admin.js), once it's listening; its port. */
        this.admin = null;
        this.adminPort = null;
        this.hosts = new Set();
        this.origins = { has: () => false };

        /** The other servers on the Wi-Fi, and its own advertising (nearby.js): on with the `bonjour` setting, once it's listening. */
        this.nearby = new Nearby({ bonjour, card: () => this.bonjourCard() });

        /** Its updates (update/updater.js): new versions looked for once a day, once it's started; installed when its owner asks, or by itself overnight. */
        this.updater = new Updater(this, update);

        /**
         * Which country a connection's from (net/geoip.js: DB-IP's country file, in the data
         * folder), for Nanny Mode: fetched once a month while Nanny Mode's on, once it's started
         * (serve.js); whoever's in a world is looked at again as a newer file's read.
         */
        this.countries = new CountryFile({ root, ...countries, wanted: () => this.settings.get("nanny") !== "off" });
        this.countries.onFetched = () => this.play?.renanny();
    }

    /**
     * Its name, as others see it (its status, so the game's lists and invites; Bonjour; the
     * management page; its archives): its owner's, the `name` setting, as it is now; else the
     * computer's own.
     */
    get name() {
        return this.settings.get("name") || this.ownName;
    }

    /** What it advertises on the Wi-Fi (nearby.js): { id, name, version, net, port, worlds (how many it lists) }. */
    bonjourCard() {
        return { id: this.identity.id, name: this.name, version: SERVER_VERSION, net: NET_VERSION, port: this.port, worlds: [...this.worlds.values()].filter((stored) => stored.meta.settings.listed).length };
    }

    async #add(stored) {
        this.worlds.set(stored.id, stored);
        await this.access.addWorld(stored.id, stored.folder);
    }

    /** The addresses-blocked-a-while list (the guards ask it). */
    get blocks() {
        return this.access.blocks;
    }

    /** Why the internet isn't answered (a sentence), or null when it is: the `internet` setting on, and a certificate (the guards ask it). */
    get internetClosed() {
        if (!this.settings.get("internet")) {
            return INTERNET_CLOSED;
        }

        if (!this.certificate) {
            return "This server isn't open to the internet yet: it has no certificate, so it can't be reached securely.";
        }

        return null;
    }

    /** Why the internet isn't answered through the tunnel (a sentence), or null when it is: the `internet` and `funnel` settings on. */
    get tunnelClosed() {
        if (!this.settings.get("internet")) {
            return INTERNET_CLOSED;
        }

        return this.settings.get("funnel") ? null : "This server isn't reached through a tunnel.";
    }

    /**
     * Whether its Nanny Mode is fit for public worlds, and what it lacks (access/nanny.js
     * nannyReady: on, a fresh country source, a country list reviewed lately). Read-only.
     */
    nannyReady(now = Date.now()) {
        return nannyReady({ settings: nannySettings(this.settings), source: this.#countrySource(), now });
    }

    // Where a visitor's country comes from: a front that says countries itself, and is what
    // brings the internet in; and the country file as it stands
    #countrySource() {
        return { front: Boolean(this.settings.get("funnel") && FRONTS[this.front].country && this.frontName), file: this.countries.info() };
    }

    /** For the alerts (alerts.js): whether Nanny Mode's country source is stale, and its list's review ({ stale, review: { due, last } }). */
    nannySource(now = Date.now()) {
        return { stale: sourceStale(this.#countrySource()), review: this.nannyReady(now).review };
    }

    /** What's in front of the tunnel listener (the `front` setting: guards.js FRONTS), by name. */
    get front() {
        const front = this.settings.get("front");

        return Object.hasOwn(FRONTS, front) ? front : "funnel";
    }

    /**
     * The name the internet reaches it by through its front: Tailscale Funnel's own, found by
     * asking Tailscale; another front's, the owner's `frontHost` setting, if it's a host's name.
     * Null with none.
     */
    get frontName() {
        if (this.front === "funnel") {
            return this.funnel?.name ?? null;
        }

        const host = String(this.settings.get("frontHost") ?? "").trim().toLowerCase();

        return /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ? host : null;
    }

    /** Its address through its front (https://, the front's own TLS), or null: Funnel's once it's open, another's once it's named. */
    get frontUrl() {
        return this.front === "funnel" ? (this.funnel?.url ?? null) : this.frontName ? `https://${this.frontName}` : null;
    }

    /**
     * The replicated worlds going, for the canary's count (storage/canary.js): each { id,
     * players (in it now), again (views told again in it since the server started) }.
     */
    replicatedGoing() {
        return this.registry.going
            .filter(({ id }) => this.metrics.known.has(id) && this.playedAs(this.metaOf(id)) !== "lockstep")
            .map(({ id }) => ({ id, players: this.metrics.world.players.with({ world: id }).value, again: this.metrics.passesOf(id).work["views.again"] ?? 0 }));
    }

    /** A world's world.json (as it was last written), or null. */
    metaOf(id) {
        return this.worlds.get(id)?.meta ?? null;
    }

    // An event the access hooks were told of, in its world's journal
    #journal(event, detail) {
        const line = JOURNAL[event]?.(detail);
        const world = detail.world ? this.worlds.get(detail.world) : null;

        if (line && world) {
            world.journal(line).catch(() => {});
        }
    }

    /** Where it can be reached securely: an https URL for each name its certificate carries (none without one). */
    secureAddresses() {
        return (this.certificate?.names ?? []).map((name) => `https://${name.includes(":") ? `[${name}]` : name}:${this.port}`);
    }

    /** Where the internet reaches it now: its secure addresses (with a certificate), and Funnel's (through the tunnel). */
    internetAddresses() {
        return [...(this.internetClosed ? [] : this.secureAddresses()), ...(!this.tunnelClosed && this.frontUrl ? [this.frontUrl] : [])];
    }

    /**
     * The game's page as invite links give it (manage.js invite): at the server's internet address,
     * so that it works anywhere (`everywhere`); or, closed to the internet, at its address on the
     * Wi-Fi (an IPv4 one first: every phone finds those). Returns { page, everywhere }.
     */
    invitePage() {
        const internet = this.internetAddresses()[0];

        if (internet) {
            return { page: `${internet}/`, everywhere: true };
        }

        const home = this.addresses();

        return { page: `${home.find((address) => /\/\/\d+\.\d+\.\d+\.\d+:/.test(address)) ?? home[0]}/`, everywhere: false };
    }

    /** Where it can be reached at home (each of its home addresses, and its .local name): http URLs. */
    addresses() {
        const found = Object.values(this.interfaces ?? os.networkInterfaces()).flat().filter((one) => one && !one.internal && isHome(one.address));
        const shown = (address) => (address.includes(":") ? `[${address.replace(/%.*$/, "")}]` : address);

        return [`http://${this.hostname.replace(/\.local$/, "")}.local:${this.port}`, ...found.filter((one) => one.family === "IPv4").map((one) => `http://${shown(one.address)}:${this.port}`)];
    }

    /** The most players any one world here may take at once (its setting, mostPlayersCeiling: storage/settings.js CAPS). */
    get mostPlayersCeiling() {
        return this.settings.get("mostPlayersCeiling");
    }

    /** The most players in all its worlds together at once (its setting, playersAtOnce; or what it was opened with in its place, a soak's). */
    get playersAtOnce() {
        return this.limits.players ?? this.settings.get("playersAtOnce");
    }

    /**
     * The most players a world here takes at once (`meta`: its world.json): its own setting, and
     * no more than the server's ceiling, whatever its setting says (one made before the ceiling
     * was lowered, or brought in from elsewhere).
     */
    mostPlayersOf(meta) {
        return mostFor(meta.settings.mostPlayers, this.mostPlayersCeiling, this.passesCap(meta.settings));
    }

    /**
     * How a world made here is played unless it's said (its setting, newWorlds; the plan's 3-34):
     * replicated only while that's asked and replicated views are on, so no new world is one
     * nobody can come into; lockstep otherwise.
     */
    get newNetcode() {
        return this.settings.get("newWorlds") === "replicated" && this.settings.get("replication") === "on" ? "replicated" : "lockstep";
    }

    /**
     * How a world here is played (core/netplay.js NETCODES), by its `meta`: as the server's
     * worldsPlayed says every world is, or, where that's "each", by its own setting. One set to a
     * way this server doesn't know (a newer server's) stays that, and lets nobody in.
     */
    playedAs(meta) {
        const own = netcodeOf(meta);
        const all = this.settings.get("worldsPlayed");

        return all === "each" || !NETCODES.includes(own) ? own : all;
    }

    /**
     * How a world's view feed runs (core/viewfeed.js VIEW_MODES): on where worldsPlayed has every
     * world replicated; as the replication setting says where each is played by its own; and where
     * all are lockstep, dark if that says so (views made and counted beside it), else off.
     */
    viewsFor(meta) {
        const all = this.settings.get("worldsPlayed");
        const mode = this.settings.get("replication");

        return all === "each" ? mode : all === "replicated" && this.playedAs(meta) === "replicated" ? "on" : mode === "dark" ? "dark" : "off";
    }

    /** Whether this server's ready for public worlds, and what it lacks (access/cap.js publicReady), told how it stands: its Nanny Mode, its retention job, its contact. */
    publicState() {
        return publicReady({ nanny: this.nannyReady(), retention: this.retention?.state() ?? null, contact: this.settings.get("contact") });
    }

    /** Whether a world of these settings may take more than 8 here (access/cap.js: replicated, public, shared, and the server ready for public worlds). */
    passesCap(settings) {
        return mayPass(capWorld({ ...settings, netcode: this.playedAs({ settings }) }), this.publicState().ready);
    }

    /** The ceiling a world of these settings is held to here: the server's, and 8 unless it may pass that. */
    ceilingFor(settings) {
        return mostFor(Infinity, this.mostPlayersCeiling, this.passesCap(settings));
    }

    /**
     * Why a world's settings (as they're to be made or changed; `kept`: the settings it has, which
     * these change) can't be, for asking more players than the server's ceiling lets a world
     * take, or more than 8 of a world that may not pass it (access/cap.js); or null.
     */
    overCeiling(settings, kept = {}) {
        const asked = settings?.mostPlayers;

        if (Number.isInteger(asked) && asked > this.mostPlayersCeiling && asked <= WORLD_SETTINGS.mostPlayers.max) {
            return `mostPlayers must be a whole number from ${WORLD_SETTINGS.mostPlayers.min} to ${this.mostPlayersCeiling} on this server, not ${asked}.`;
        }

        // (Above what a world's setting goes to at all, its schema says so itself)
        return asked <= WORLD_SETTINGS.mostPlayers.max ? capReason(asked, capWorld({ ...kept, ...settings, netcode: this.playedAs({ settings: { ...kept, ...settings } }) }), this.publicState().ready) : null;
    }

    /**
     * A world made (as the server's admin or a creator asks: `creator` names them, for its
     * journal), with an owner's key and a player's key. Returns { world, ownerKey, playerKey }.
     */
    /**
     * Why a world can't be public as `settings` would have it (`kept`: its settings as they are,
     * for one being changed), or null (access/cap.js publicReason): only by the shared preset, on
     * a server ready for public worlds.
     */
    notPublic(settings, kept = {}, modes = RULE_MODES.own) {
        return settings !== null && typeof settings === "object" && !Array.isArray(settings) ? publicReason({ ...kept, ...settings }, this.publicState(), { publicWorlds: this.settings.get("publicWorlds") === true, rule: ruleOf(modes) }) : null;
    }

    async createWorld({ name, description = "", seed, race, heroes = "kept", firstHero = "new", characters = null, settings = {} }, { creator = null, maker = null } = {}) {
        if (characters !== null && !CHARACTER_RULES.includes(characters)) {
            throw new Error(`A world's characters are ${CHARACTER_RULES.join(", ")}, not ${JSON.stringify(characters)}.`);
        }

        const over = this.overCeiling(settings) ?? this.notPublic(settings, {}, characters !== null ? RULE_MODES[characters] : { heroes, firstHero });

        if (over) {
            throw new Error(over);
        }

        // (Not said: as many as the server lets a world take, which is as many as a world can)
        if (settings !== null && typeof settings === "object" && !Array.isArray(settings) && settings.mostPlayers === undefined) {
            settings = { ...settings, mostPlayers: Math.min(WORLD_SETTINGS.mostPlayers.default, this.mostPlayersCeiling) };
        }

        // (How it's played, not said: as the server's worlds are made, newNetcode)
        if (settings !== null && typeof settings === "object" && !Array.isArray(settings) && settings.netcode === undefined) {
            settings = { ...settings, netcode: this.newNetcode };
        }

        // (Its character rule, if it's given one, as the heroes mode and first-hero rule it stands for)
        const modes = characters ? RULE_MODES[characters] : { heroes, firstHero };

        return this.adopt(await this.store.create({ name, description, seed, race, creator, maker, ...modes, settings }), { creator });
    }

    /**
     * The worlds players have made here with no creator key (the anyoneMakes setting), by whom:
     * { all (how many in all), by (player id => how many) }.
     */
    madeByPlayers() {
        const by = new Map();

        for (const id of this.worlds.keys()) {
            const maker = this.metaOf(id)?.maker;

            if (maker) {
                by.set(maker, (by.get(maker) ?? 0) + 1);
            }
        }

        return { all: [...by.values()].reduce((sum, count) => sum + count, 0), by };
    }

    /**
     * A world kept in the store (made, or brought in: manage.js importWorld) taken on: its access
     * opened, and an owner's key and a player's key made. Returns { world, ownerKey, playerKey }.
     */
    async adopt(stored, { creator = null } = {}) {
        await this.#add(stored);

        const owner = await this.access.issueKey(stored.id, { label: "The owner's key", role: "owner" }, { by: creator });
        const player = await this.access.issueKey(stored.id, { label: "Players' key", role: "player" }, { by: creator });

        return { world: stored.id, name: stored.meta.name, ownerKey: owner.key, playerKey: player.key };
    }

    /** Everyone whose place in a world passes `test` sent out, saying why. Returns how many. */
    closePlaces(test, reason) {
        return this.play?.closeWhere(test, reason) ?? 0;
    }

    /** Listening on `port` (the server's setting, unless given; 0 for any free one), on every address. */
    async listen(port = this.settings.get("port"), host = undefined) {
        const limits = { requestTimeout: LIMITS_HTTP.request, headersTimeout: LIMITS_HTTP.headers, keepAliveTimeout: LIMITS_HTTP.keepAlive, connectionsCheckingInterval: 1000 };
        const handle = (request, response) => this.#request(request, response);

        this.http = http.createServer(limits, handle);
        // (Its certificate's set on it when there's one: loadCertificate. A handshake gets as long as
        // headers do. A certificate authority's TLS-ALPN-01 check asks by the reverse name of the
        // address it's checking, for acme-tls/1 alone: it's answered with that check's own
        // certificate, and let go once the handshake's done)
        this.https = https.createServer(
            {
                ...limits,
                minVersion: "TLSv1.2",
                handshakeTimeout: LIMITS_HTTP.headers,
                SNICallback: (servername, done) => done(null, this.challenges.get(servername)),
                ALPNCallback: ({ servername, protocols }) => (protocols.includes(ACME_TLS) && this.challenges.has(servername) ? ACME_TLS : protocols.includes("http/1.1") ? "http/1.1" : undefined),
            },
            handle,
        );
        this.https.on("tlsClientError", (error, socket) => socket.destroy());
        this.https.on("secureConnection", (socket) => {
            if (socket.alpnProtocol === ACME_TLS) {
                socket.end();
            }
        });
        this.tcp = net.createServer((socket) => this.#sort(socket));
        await new Promise((resolve, reject) => {
            this.tcp.once("error", reject);
            this.tcp.listen(port, host, resolve);
        });
        this.port = this.tcp.address().port;
        this.host = host;

        // (The halves never listen themselves, the port does: told it's listening, each keeps its
        // request and header time limits, which an HTTP server starts checking only then)
        this.http.emit("listening");
        this.https.emit("listening");
        await this.loadCertificate();
        this.play = attachPlay([this.http, this.https], this, { others: [BROKER_PATH] });
        this.broker = attachBroker([this.http, this.https], this, this.ice ? { ice: this.ice } : {});
        this.looking = setInterval(() => this.loadCertificate(), CERTIFICATE_LOOK);
        this.looking.unref?.();
        // (Kept awake, or let sleep, as its settings and its worlds now stand: looked at each
        // minute, besides whenever a world says how it is. registry.js awakeFor; the plan's 6C-5)
        this.registry.refreshAwake();
        this.waking = setInterval(() => this.registry.refreshAwake(), AWAKE_LOOK);
        this.waking.unref?.();
        this.metrics.start();
        this.keeping = setInterval(() => {
            this.history.save();
            this.canary?.save().catch(() => {});
        }, HISTORY_SAVE);
        this.keeping.unref?.();
        this.certifier.start();
        this.certifier.renew().catch(() => {});
        this.followRouter();
        this.followFunnel();

        if (!this.named) {
            this.ownName = (await computerName().catch(() => null)) ?? this.ownName;
        }

        this.nearby.follow(this.settings.get("bonjour"));
        this.log.event("server.listening", { port: this.port, version: SERVER_VERSION, worlds: this.worlds.size });

        return this.port;
    }

    // A connection on the one port, handed on by its first byte: a TLS handshake to the https half
    // (refused if there's no certificate), anything else to the plain half. Its byte's put back
    // first, so the half it goes to reads it whole.
    #sort(socket) {
        const drop = () => socket.destroy();

        this.connections.add(socket);
        socket.on("error", drop);
        socket.setTimeout(LIMITS_HTTP.headers, drop);
        socket.once("close", () => this.connections.delete(socket));
        socket.once("data", (chunk) => {
            const secure = chunk[0] === HANDSHAKE;

            socket.setTimeout(0);

            // (The server reaching itself by its public address: router.js check)
            if (!socket.tunnel && chunk.subarray(0, HAIRPIN.length).toString("latin1") === HAIRPIN) {
                this.hairpins.get(chunk.subarray(HAIRPIN.length).toString("latin1").trim())?.();
                drop();

                return;
            }

            // (A tunnel's are plain: its TLS was the tunnel's own)
            if (secure && (socket.tunnel || (!this.certificate && !this.challenges.size))) {
                drop();

                return;
            }

            socket.pause();
            socket.unshift(chunk);
            socket.off("error", drop);
            (secure ? this.https : this.http).emit("connection", socket);
            process.nextTick(() => socket.resume());
        });
    }

    /**
     * Its certificate taken up (storage/certificates.js: at listening, every CERTIFICATE_LOOK, and
     * when one's kept): TLS answers with it, and the names it carries are the server's too. One
     * that's gone (or run out) is let go: TLS is no longer answered, nor the internet, and anyone
     * in from there is sent out. Returns what it says of itself (x509.js describe), or null.
     */
    async loadCertificate() {
        const found = await this.certificates.current().catch(() => null);

        if (found && this.https) {
            this.https.setSecureContext({ key: found.key, cert: found.cert });
        }

        this.certificate = found?.info ?? null;
        this.#reach();
        this.closeToInternet();

        return this.certificate;
    }

    /** A certificate (PEM key and chain) kept and taken up; refused, saying why, if they can't be used together. Returns what it says of itself. */
    async useCertificate({ key, cert }) {
        await this.certificates.save({ key, cert });

        return this.loadCertificate();
    }

    /** Its certificate let go (TLS no longer answered, nor the internet). */
    async dropCertificate() {
        await this.certificates.remove();

        return this.loadCertificate();
    }

    /**
     * A certificate authority's TLS-ALPN-01 check answered for `address` (RFC 8737, RFC 8738): a
     * certificate of its own naming the address and carrying the key authorization's SHA-256,
     * given to a TLS connection that asks by the address's reverse name for acme-tls/1. Returns
     * what stops answering it.
     */
    answerChallenge(address, keyAuthorization) {
        const { privateKey } = newKey();
        const name = reverseNameOf(address);
        const context = tls.createSecureContext({ key: pemOfKey(privateKey), cert: pem("CERTIFICATE", selfSigned({ key: privateKey, names: [address], hours: 1, acme: keyAuthorization })) });

        this.challenges.set(name, context);

        return () => this.challenges.delete(name);
    }

    /** The router asked to let the internet in, or not: while the internet's answered and the `router` setting's on. */
    followRouter() {
        return this.router?.follow(this.settings.get("internet") && this.settings.get("router") && this.port !== null).catch(() => {});
    }

    /**
     * A second listener for the same connections, on any free port: where the router sends the
     * internet's 443 while the certificate's for the IP address (PCP and NAT-PMP forward one outside
     * port to each inside one, and the play port has its own). Returns its port.
     */
    async secondPort() {
        if (!this.second) {
            const second = net.createServer((socket) => this.#sort(socket));

            await new Promise((resolve, reject) => {
                second.once("error", reject);
                second.listen(0, this.host, resolve);
            });
            this.second = second;
        }

        return this.second.address().port;
    }

    /** Tailscale Funnel asked for, or let go, and the tunnel listener with it: while the internet's answered and the `funnel` setting's on. */
    async followFunnel() {
        const on = Boolean(this.settings.get("internet") && this.settings.get("funnel") && this.port !== null);

        this.tunnelError = null;

        if (on) {
            await this.listenTunnel().catch((error) => {
                this.tunnelError = error.code === "EADDRINUSE" ? `The tunnel's port on this computer (${this.tunnelPortGiven ?? this.settings.get("tunnelPort")}) is taken by something else: choose another in Settings.` : `The tunnel's listener couldn't open: ${error.message}`;
            });
        }

        // (Tailscale's asked only where Funnel's the front: another front is the owner's to run)
        await this.funnel?.follow(on && this.front === "funnel" && this.tunnel !== null).catch(() => {});
        this.reachChanged?.();

        if (!on) {
            await this.closeTunnel();
        }
    }

    /**
     * The tunnel listener, on this computer alone (127.0.0.1, its `tunnelPort` setting unless given;
     * 0 for any free one): where a tunnel brings the internet. Everything that comes there is the
     * internet's. Returns its port.
     */
    async listenTunnel(port = this.tunnelPortGiven ?? this.settings.get("tunnelPort")) {
        if (!this.tunnel) {
            const tunnel = net.createServer((socket) => {
                socket.tunnel = true;
                // (By which front: the one header it's trusted for is that front's, guards.js FRONTS)
                socket.front = this.front;
                this.#sort(socket);
            });

            await new Promise((resolve, reject) => {
                tunnel.once("error", reject);
                tunnel.listen(port, "127.0.0.1", resolve);
            });
            this.tunnel = tunnel;
            this.tunnelPort = tunnel.address().port;
            this.#reach();
        }

        return this.tunnelPort;
    }

    /** The tunnel listener closed, and everyone in through it sent out. */
    async closeTunnel() {
        if (this.tunnel) {
            const tunnel = this.tunnel;

            this.tunnel = null;
            this.closePlaces((place) => place.tunnel, "internet-closed");
            this.broker?.closeWhere((socket) => socket.tunnel);
            await new Promise((resolve) => tunnel.close(() => resolve()));

            for (const socket of this.connections) {
                if (socket.tunnel) {
                    socket.destroy();
                }
            }
        }
    }

    /** What it answers to has changed (Funnel's name came or went): its names and pages worked out again. */
    reachChanged() {
        this.#reach();
    }

    /** Whether the server reaches itself at `address`:`port` (through the router, its public address) within `within` ms. */
    async hairpin(address, port, within = 3000) {
        const token = randomBytes(12).toString("base64url");
        const seen = new Promise((resolve) => this.hairpins.set(token, () => resolve(true)));
        const socket = net.connect({ host: address, port });
        let timer;

        socket.on("error", () => {});
        socket.write(`${HAIRPIN}${token}\n`);

        const reached = await Promise.race([seen, new Promise((resolve) => (timer = setTimeout(() => resolve(false), within)))]);

        clearTimeout(timer);
        this.hairpins.delete(token);
        socket.destroy();

        return reached;
    }

    /** If the internet isn't answered now (directly, or through the tunnel), everyone in from there that way sent out ("internet-closed"). Returns how many. */
    closeToInternet() {
        const direct = Boolean(this.internetClosed);
        const tunnel = Boolean(this.tunnelClosed);

        if (!direct && !tunnel) {
            return 0;
        }

        const closing = (one) => one.from === "internet" && (one.tunnel ? tunnel : direct);

        this.broker?.closeWhere(closing);

        return this.closePlaces(closing, "internet-closed");
    }

    // The names it answers to and the pages it answers (guards.js): its own, its certificate's, and
    // the game's; and the pages of the servers it's found near it on the Wi-Fi, each by its exact
    // address (the game from any of them plays here too)
    #reach() {
        if (this.port === null) {
            return;
        }

        this.hosts = hostsOf(this.port, { names: [...this.names, ...(this.certificate?.names ?? [])], ...(this.interfaces ? { interfaces: this.interfaces } : {}), hostname: this.hostname });

        // (Through the tunnel: its front's name (Funnel's, or the owner's for another front), as
        // browsers send it on 443, or the tunnel's own address, should the tunnel not pass the
        // name on)
        const funnel = this.frontName;

        this.tunnelHosts = new Set([...(funnel ? [funnel, `${funnel}:443`] : []), ...(this.tunnelPort ? [`127.0.0.1:${this.tunnelPort}`, `localhost:${this.tunnelPort}`] : [])]);

        const own = originsOf(this.hosts, funnel ? [`https://${funnel}`] : []);

        this.origins = { has: (origin) => own.has(origin) || this.nearby.allows(origin) };
    }

    /** The management page listening on the computer itself, on `port` (the server's adminPort setting, unless given; 0 for any free one). */
    async listenAdmin(port = this.settings.get("adminPort")) {
        this.admin = await listenAdmin(this, port);
        this.adminPort = this.admin.port;

        return this.adminPort;
    }

    // A request: the API's, the management page, or one of the game's own files (all behind the guards)
    #request(request, response) {
        const pathname = urlOf(request.url)?.pathname;

        if (pathname === API_PATH || pathname?.startsWith(`${API_PATH}/`)) {
            this.api(request, response);

            return;
        }

        try {
            const { from } = guard(connectionOf(request, { origin: undefined }), this);

            if (pathname === undefined) {
                throw new Refusal(400, "bad-request", "That isn't an address on this server.");
            }

            // (The management page, from the Wi-Fi: it asks for the admin key. Never from the internet)
            if (pathname === "/admin" || pathname === "/admin/") {
                if (from === "internet") {
                    throw new Refusal(403, "home", "The server's management page answers at home alone: on the server's computer, or its Wi-Fi.");
                }

                request.url = ADMIN_PAGE;
                response.setHeader("Cache-Control", "no-store");
            }
        } catch (error) {
            if (!(error instanceof Refusal)) {
                throw error;
            }

            // (A page asked for plainly from the internet: sent on to the same page over TLS. Its
            // Host is one of the server's own: the guards checked it before saying "secure")
            const target = urlOf(request.url);

            if (error.error === "secure" && target && (request.method === "GET" || request.method === "HEAD")) {
                response.writeHead(308, { Location: `https://${String(request.headers.host).toLowerCase()}${target.pathname}${target.search}`, "Content-Length": 0, "Cache-Control": "no-store" });
                response.end();

                return;
            }

            answer(response, error.status, { error: error.error, message: error.message });

            return;
        }

        this.static(request, response);
    }

    /** Stopped: everyone told, every world saved and set aside, the ports closed. */
    /**
     * How the two stores stand, where the database is kept beside the files: { mode, parts,
     * reads, mismatched, lately (mismatches since `since`), latest (the last few) }; with
     * `failed` (why) where the database couldn't be opened and the files are kept alone. Null
     * with storage in files alone, as shipped.
     */
    storing({ since = new Date(Date.now() - 24 * 3600000) } = {}) {
        if (this.storage === "files") {
            return null;
        }

        try {
            return { mode: this.storage, failed: null, ...databaseAt(path.join(this.root, DATABASE_FILE)).comparing({ since }) };
        } catch (error) {
            return { mode: this.storage, failed: error.message, parts: {}, reads: 0, mismatched: 0, lately: 0, latest: [] };
        }
    }

    async close() {
        this.manage.forgetStops();
        this.manage.forgetDrain();
        this.restoreDrills.close();
        this.offsite.close();
        this.manage.critical.stop();
        this.manage.serverTests.close();
        this.manage.performance.close();
        clearInterval(this.looking);
        clearInterval(this.waking);
        clearInterval(this.keeping);
        this.metrics.stop();
        await this.history.save();
        await this.canary?.save().catch(() => {});
        this.updater.close();
        this.countries.close();
        this.alerts.close();
        this.retention?.stop();
        await this.networks?.flush();
        this.anomalies?.close(Infinity);
        await this.anomalies?.flush();
        await this.access.players?.flush();
        await this.chat?.flush();
        await this.playerReports?.flush();
        await this.audit?.flush();
        this.nearby.stop();
        await this.certifier.close();
        await this.router?.close();
        await this.funnel?.close();
        await this.closeTunnel();
        this.second?.close();
        // (Stopping to start again, after its notice: said so, and their games come back by themselves)
        this.play?.close(this.restarting ? "server-restarting" : "server-stopping");
        this.broker?.close();
        await this.registry.shutdown();
        // (Its database, where it keeps one beside the files: every world's thread has ended)
        closeDatabase(path.join(this.root, DATABASE_FILE));
        await this.admin?.close();
        this.log.event("server.stopped", { version: SERVER_VERSION });

        if (this.tcp) {
            const closed = new Promise((resolve) => this.tcp.close(() => resolve()));

            for (const socket of this.connections) {
                socket.destroy();
            }

            // (Each half's time limits stopped checking)
            this.http.close(() => {});
            this.https.close(() => {});
            await closed;
        }
    }
}
