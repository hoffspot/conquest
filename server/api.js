// The world server's HTTP API (generated/world_server_plan.md §12.1), at API_PATH: JSON in and
// out, errors as { error, message }, keys and sessions in headers or bodies (never in a query
// string), and answers to the game's own calls given across origins to the pages allowed
// (guards.js), so the game works from GitHub Pages as well as from the server.
//
//   GET    /status                          the server's card: its id, versions, addresses (home and
//                                           internet), where the caller seems to be (you), listed worlds
//                                           (and those open to anyone, `open`), and whether players may
//                                           make worlds with no creator key (`server.makers`)
//   POST   /reachability {results}          what a game found reaching it from elsewhere ("Test this
//                                           server"): kept for the management page (manage.js report)
//   POST   /players/rekey {player, next}    a player's new code: both proved, what's kept of them moved to the new
//   POST   /players/export {player}         everything the server keeps of a player, for them to have (access/personal.js)
//   POST   /players/delete {player, confirm: "delete"}   and let go of: { deleted, record, worlds, said, reports, kept }
//   POST   /players/age {player, month,     the month and year a player says they were born, and that they'll keep to
//          year, rules}                     the public worlds' rules: only a band kept of it (access/age.js): { asked }
//   GET    /health                          "ok", or "slow" if any world's steps are
//   POST   /enter {world, key?, ticket?,    into a world: { session, ticket?, role, world, card (as
//          player?}                         /status lists it), player, identity, heroes, life,
//                                           position }; an open world's with no key at all (by its
//                                           door: access/world.js); `player`, their own identity's
//                                           proof (client/js/core/player.js), known by it from then on;
//                                           `net`, the game's NET_VERSION, and `speaks`, the netcodes it
//                                           can play (core/netplay.js SPEAKS: lockstep alone, unsaid):
//                                           refused "version" or "netcode" if the world's is another
//   POST   /codes/redeem {code}             a short code traded for { world, key }, then as /enter
//   GET    /worlds                          listed worlds, and the caller's own (a session or the admin key)
//   POST   /worlds {name, seed?, race...}   a world made (a creator key or the admin key; or, the server's
//                                           anyoneMakes on, a player with none, by their identity's proof,
//                                           `player`: makerOf): { world, ownerKey, playerKey }
//   POST   /worlds/import (a world's file)  a world brought in from an export (manage.js importWorld; a creator key or the admin key)
//   POST   /worlds/bring (a character's world)   a player's solo world brought to the server (manage.js bringSolo; a
//                                           creator key or the admin key, or a player as POST /worlds, their proof
//                                           in what's sent): { world, name, ownerKey, playerKey, ticket, player, hero, turn, left }
//   GET    /worlds/:id/keys                 its keys (owners)
//   POST   /worlds/:id/keys {label, role, expires?, uses?}            a key made: { key, record }
//   DELETE /worlds/:id/keys/:key            a key revoked (its players' sockets closed, "key-revoked")
//   POST   /worlds/:id/keys/:key/replace    a key replaced: { key, record }
//   POST   /worlds/:id/codes {key, minutes?, uses?}                   a short code made: { code, record }
//   POST   /worlds/:id/invite {replace?}    its invite link (players' key, to the server's own page: its
//                                           internet address if it has one): { link, key, page,
//                                           everywhere, open }; replaced, the old one letting nobody else in
//   POST   /worlds/:id/crashes {report}     a crash report: the game's debug log as it fell over in the
//                                           world, sent by a player in it (their session) as they come
//                                           back in (manage.js addCrash; up to CRASHES.bytes): { id, received }
//   POST   /worlds/:id/measures {report}    a measured run: the report of one a link's ?measure= asked for
//                                           (client/js/app/measure.js), sent by a player in the world (their
//                                           session) as it ends (manage.js addMeasure; up to MEASURES.bytes):
//                                           { id, received }
//
// A world's owner's (or the admin's) management of it (manage.js), the management page's:
//
//   GET    /worlds/:id                      all its owner's shown of it, and how it is in words
//   PATCH  /worlds/:id {name?, description?, characters?, settings?}   changed (its characters only while nobody's in it:
//                                           offline, or set aside; or its heroes mode and first-hero rule, as they're kept)
//   DELETE /worlds/:id {confirm}            deleted, its name typed (its backups kept)
//   POST   /worlds/:id/start, /aside, /save                          its life
//   POST   /worlds/:id/stop                                          stopped with a minute's notice to those in it
//   POST   /worlds/:id/offline, /online     taken offline for upkeep (everyone sent out, "offline",
//                                           nobody let in, its character rule changeable), back online
//   POST   /worlds/:id/keys/:key/show       a key that works, shown again: { key }
//   DELETE /worlds/:id/codes/:code          a short code revoked
//   GET    /worlds/:id/moderation           for its owners and moderators: the reports made in it, who's muted or banned in it, who's here
//   POST   /worlds/:id/moderation/:action {player, for?, reason?, report?}   mute, unmute, kick, ban or dismiss
//                                           ({report}), in that world alone (access/moderation.js inWorld)
//   GET    /worlds/:id/players              its players; POST …/players/:p/kick, /ban, /unban, /role {role}, /ticket
//   GET    /worlds/:id/players/:p/heroes    a player's heroes kept there, as a character file (the owner's export)
//   POST   /worlds/:id/heroes/:slot/home    one of the caller's own heroes taken home (a world whose characters
//                                           are its own): as a character file, and forgotten there for good
//   GET    /worlds/:id/backups              its backups; POST makes one; POST …/backups/:b/restore; GET …/backups/:b/download
//   GET    /worlds/:id/export               the world as one file (manage.js EXPORT_FORMAT)
//   POST   /worlds/:id/afresh               one that can't be carried on started afresh from its seed, its war and heroes kept
//
// The server's, its admin's alone, from the computer itself or its Wi-Fi (never the internet),
// answered to the server's own pages alone, each call carrying the management header (admin.js):
//
//   POST   /server/session                  the admin key traded for a session (the page, from the Wi-Fi)
//   GET    /server                          its overview, settings (and what each is), the worlds' rules and peoples
//   PATCH  /server {settings}               settings changed
//   GET    /server/alerts                   alerts: which URLs are set (never the URLs), what's firing, the last sent
//   POST   /server/alerts {webhook?, heartbeat?}  the URLs set ("" takes one away); POST …/alerts/test sends a test alert
//   GET    /server/offsite                  the off-site set: its bucket, whether its keys are kept (never the keys), the last sent
//   POST   /server/offsite {url, keyId?, secret?, region?, recovery?}  the bucket set (url "" takes it away); the recovery key
//                                           told once, as it's made (`recovery: "new"` makes another); POST …/offsite/run sends a set now
//   GET    /server/moderation               the Moderation tab: reports, who's muted or banned, who's here, the audit log
//   POST   /server/moderation/:action {identity? | world, player; for?, reason?, report?}   mute, unmute, kick, ban,
//                                           unban, rename ({slot, name}) or dismiss (access/moderation.js), each an audit line
//   GET    /server/reports                  reports of players from its public worlds, newest first, and who they've muted
//   POST   /server/reports/:id/review {lift} one looked at; `lift`: the mute on whoever it's about lifted
//   POST   /server/reports/:id/hold {on}    one held past its twelve months (reported as against the law), or let go of again
//   GET    /server/retention                when the retention job last ran, and what went (retention.js)
//   GET    /server/worlds                   every world, as GET /worlds/:id
//   GET, DELETE /server/tests               the device tests' results kept (storage/devicetests.js), their table by test
//                                           and device, what they come to by device (its topology) and in all, what's
//                                           come in for each critical run, and who may send them; all let go of
//   GET    /server/tests/file               all of them as a JSON file to keep
//   GET    /server/clients                  how the game runs for players, from their games' beacons (server/beacons.js), and
//                                           every world's crash reports together, counted by build
//   GET, DELETE /server/worlds/:id/crashes   the crash reports a world keeps (its last CRASHES.kept), and cleared
//   GET, DELETE /server/worlds/:id/measures  the measured runs a world keeps (its last MEASURES.kept), and cleared
//   GET    /server/journal, /server/health  what's happened; how it's keeping up
//   GET    /server/history/day, /week       how it's been keeping up: what Health charts
//   GET, POST /server/restore-drill         the restore drill (restoredrills.js): when the backups were last proved
//                                           to restore and how the last drill went; POST runs one now
//   GET    /server/servertests              the server's own tests (servertests.js): the tests there are, what's
//                                           going, who's in, and the results kept (each without its text)
//   POST   /server/servertests {test | tests | pack, confirmed?}   one begun, several in series, or the pack; with
//                                           players in, only `confirmed` (else 409 players-in, with how many)
//   DELETE /server/servertests/going        the one going stopped, and those still to come
//   GET    /server/servertests/:id          a result whole, with its text; DELETE /server/servertests clears them
//   GET    /server/gates                    the plan's gates (a), the first replicated world, and (b), the cap
//                                           past 8 on a public one, as this server can tell them
//                                           (access/gate.js): each condition met or not, and why; POST
//                                           /server/gates/a or /b {id, done} says one of its keeper's own done
//   GET    /server/report                   the gates, the canary's count, each server test's latest result and
//                                           the newest performance runs as one text to paste (report.js): { text }
//   GET    /server/performance              performance testing (performance.js): what can be asked for, the run
//                                           going (and the last lines it said), and the runs kept, in short
//   POST   /server/performance {options, confirmed?}   the soak begun as asked for; with players in, `confirmed`
//   DELETE /server/performance/going        the run going stopped
//   GET    /server/performance/:id          a run whole: its statistics, what it said, and it all as text;
//                                           DELETE /server/performance clears them
//   GET    /server/critical                 Capture Critical Testing Data (criticaltests.js): the runs development's
//                                           waiting on from this computer, what's going, and the last capture
//   POST   /server/critical {confirmed?}    them all begun, one after another; with players in, `confirmed`
//   DELETE /server/critical/going           the capture stopped: the one going, and none after it begun
//   GET    /server/critical/report          the last capture as one text to paste: { text }
//   GET, POST {label}, DELETE /server/creators[/:id]                  creator keys
//   PUT    /server/certificate {key, cert}  a certificate of the owner's own (PEM) put in; DELETE takes it out
//   GET    /server/certificate/acme         what a free certificate needs: routes, DNS hosts, the CA's terms
//   POST   /server/certificate/acme {route, name?, host?, token?, address?, email?, agree}   a free one's
//          route set up (certify.js), one asked for at once; POST …/acme/renew asks now; DELETE forgets it
//   POST   /server/router                   the router asked again to let the internet in (router.js)
//   POST   /server/funnel                   Tailscale Funnel asked for again (funnel.js)
//   GET    /server/update                   how updating stands: the version, a newer one, the last update (update/updater.js)
//   POST   /server/update {check} | {version, notice?}   asked again whether there's a newer one; or updated
//          to it (with players in, only with `notice`: so many minutes' notice to them first, manage.js drain)
//   GET    /server/drain                    how its restart stands: whether it can, who's in, a notice counting down
//   POST   /server/drain {minutes}          restarted, with so many minutes' notice to everyone in (manage.js drain)
//   DELETE /server/drain                    the notice taken back
//   POST   /server/admin-key, /server/stop  a new admin key; stopped (every world saved): on the computer itself alone
//   GET    /server/archive                  the whole server as one file (storage/archive.js), every world going saved first
//   POST   /server/archive/read (an archive's file)   read, and kept a while: { id, worlds, restorable, why }
//   POST   /server/archive/:id/worlds {worlds}        its worlds brought in as new ones: { results }
//   POST   /server/archive/:id/restore      put in place of everything here (a server with no worlds), the server started again
//
// Who's asking comes from `Authorization: Bearer <session>` (a session /enter gave), or
// `Authorization: Key <key>` (the admin key, or a creator key), or a key in the body; on the
// computer's own listener (admin.js), it's the server's admin.

import { deleteOf, exportOf } from "./access/personal.js";
import { NETWORKS } from "./access/networks.js";
import { bandOf, TOO_YOUNG } from "./access/age.js";
import { randomInt } from "node:crypto";
import { NETCODES, NET_VERSION, speaksOf } from "../client/js/core/netplay.js";
import { playerOfProof, PROOF_MINUTES } from "../client/js/core/player.js";
import { RACE } from "../client/js/core/worldplan/plan.js";
import { AGECHECK, AgeRefusal } from "./access/agecheck.js";
import { ModerationRefused, WORLD_FOR } from "./access/moderation.js";
import { DEVICE_RESULTS, maySendTests } from "./storage/devicetests.js";
import { performanceText } from "./performance.js";
import { PERFORMANCE_RUNS } from "./storage/performance.js";
import { SERVER_RESULTS } from "./storage/servertests.js";
import { plainAddress } from "./access/addresses.js";
import { Rate } from "./access/limits.js";
import { REFUSED } from "./access/policy.js";
import { BROKER_PATH, BROKER_PROTOCOL } from "./broker.js";
import { answer, bodyOf, bytesOf, connectionOf, guard, Refusal, urlOf } from "./guards.js";
import { ARCHIVE_LIMIT, BRING_LIMIT, IMPORT_LIMIT, Refused } from "./manage.js";
import { PLAY_PATH, PLAY_PROTOCOL } from "./play.js";
import { CRASHES } from "./storage/crashes.js";
import { MEASURES } from "./storage/measures.js";
import { SETTINGS } from "./storage/settings.js";
import { SERVER_VERSION } from "./storage/versions.js";
import { isOffline, ruleOf, WORLD_SETTINGS } from "./storage/worlds.js";

/** Where on the server the API is. */
export const API_PATH = "/api/v1";

/** How many times a minute one address may ask for the server's card, report how reaching it went, and send crash reports and measured runs. */
export const STATUS_PER_MINUTE = 60;
export const REPORTS_PER_MINUTE = 6;
export const CRASHES_PER_MINUTE = 6;
export const MEASURES_PER_MINUTE = 6;

/** How many worlds one address may make an hour with no creator key (the server's anyoneMakes setting). */
export const MADE_PER_HOUR = 3;

/** The header every server-management call carries, and what it says (admin.js: a page on another site can't send it unasked). */
export const MANAGE_HEADER = "x-pellagos";
export const MANAGE_VALUE = "manage";

/** A file to download, as a route answers it (an export, a backup). */
export class Download {
    constructor(name, body, type = "application/gzip") {
        Object.assign(this, { name, body, type });
    }
}

// What each refusal is, as HTTP says it
const STATUS = Object.freeze({ "no-world": 404, key: 401, banned: 403, banished: 403, locked: 403, offline: 409, home: 403, role: 403, outranked: 403, long: 403, full: 409, version: 409, netcode: 409, replication: 409, code: 401, wait: 429, busy: 429, maker: 403, unproved: 401, ageAsked: 403, tooYoung: 403, publicOff: 403, network: 403, manyNew: 429, "made-each": 409, "made-most": 409, "server-restarting": 503 });

// The status each age check's refusal answers with (access/agecheck.js AGE_REFUSED)
const AGE_STATUS = Object.freeze({ "no-provider": 404, "no-identity": 403, "age-passed": 409, "age-tries": 429, "age-session": 409, "age-provider": 502 });

const refuse = (why, extra = {}) => new Refusal(STATUS[why] ?? 403, why, REFUSED[why] ?? extra.message ?? "That can't be done.", extra);

// Who's asking, from the request's headers (and a key in its body, if there's one; and their own
// identity's proof, if they've shown it: client/js/core/player.js proofOf)
function credentials(request, body = {}) {
    const [scheme, value] = String(request.headers.authorization ?? "").split(" ");

    return {
        session: scheme === "Bearer" ? value : null,
        key: scheme === "Key" ? value : typeof body.key === "string" ? body.key : null,
        ticket: typeof body.ticket === "string" ? body.ticket : null,
        proof: body.player !== null && typeof body.player === "object" && !Array.isArray(body.player) ? body.player : null,
    };
}

/**
 * The API's handler (for requests under API_PATH), over the world server (`server`: world-server.js
 * WorldServer). `mac`: on the computer's own listener (admin.js, which has guarded it), where
 * whoever asks is the server's admin, and only management is answered. Returns a function
 * (request, response) that answers.
 */
export function apiHandler(server, { mac = false } = {}) {
    const { access, registry } = server;
    const { policy } = access;
    const status = new Rate(STATUS_PER_MINUTE);
    const reports = new Rate(REPORTS_PER_MINUTE);
    const crashes = new Rate(CRASHES_PER_MINUTE);
    const measures = new Rate(MEASURES_PER_MINUTE);
    const tests = new Rate(DEVICE_RESULTS.minute);
    const made = new Rate(MADE_PER_HOUR, { per: 3600000 });

    // A player's own identity, from the proof they showed coming into a world ({ id, name }:
    // client/js/core/player.js playerOfProof), if it proves it: signed for this server, fresh, and
    // never shown before (each signature's remembered while it's fresh, so it's good once); else
    // null, and they come in by their key and ticket alone, as before identities
    const shownProofs = new Map();
    const identityOf = (proof) => {
        const now = access.clock();
        const who = proof ? playerOfProof(proof, { server: server.identity.id, now }) : null;

        for (const [signature, until] of shownProofs) {
            if (until < now) {
                shownProofs.delete(signature);
            }
        }

        if (!who || shownProofs.has(proof.signature)) {
            return null;
        }

        shownProofs.set(proof.signature, now + 2 * PROOF_MINUTES * 60000);

        // (Their public key with it, for the server's own record of them: storage/players.js)
        return { id: who.id, key: who.key, name: who.name };
    };

    // Who's asking (a principal: access/policy.js), from what they showed, or the admin on the computer itself
    const principalOf = (request, { world = null, body = {} } = {}) => {
        if (request.from === "mac") {
            return { kind: "admin", from: "mac", address: request.address };
        }

        const { session, key, ticket } = credentials(request, body);

        return policy.identify({ world, session, key, ticket, address: request.address, from: request.from }).principal;
    };

    // Whoever may make a world: the admin or a creator, by their key; or, with no key and the
    // server's anyoneMakes setting on, a player, by their own identity's proof (`proof`: { id, name }
    // given back, the world theirs, counted against them), so long as they've made fewer than its
    // madeEach here, players fewer than its madeMost, and their address fewer than MADE_PER_HOUR
    // this hour. Else refused, saying why
    const makerOf = (request, principal, proof) => {
        if (policy.allows(principal, "world.create").yes) {
            return null;
        }

        if (principal.kind !== "anyone" || !server.settings.get("anyoneMakes")) {
            const why = principal.kind === "anyone" ? "maker" : policy.allows(principal, "world.create").why;

            policy.on("refused", { why, address: request.address });
            throw refuse(why);
        }

        const who = identityOf(proof);

        if (!who) {
            throw refuse("unproved");
        }

        const { all, by } = server.madeByPlayers();

        if ((by.get(who.id) ?? 0) >= server.settings.get("madeEach")) {
            throw refuse("made-each");
        }

        if (all >= server.settings.get("madeMost")) {
            throw refuse("made-most");
        }

        if (!made.allow(request.address)) {
            throw refuse("wait", { message: "Too many worlds have been made from here lately: try again in an hour or so." });
        }

        return who;
    };

    // How a world's maker is named in its journal and on the management page: a player by the name they go by, and their id
    const makerWords = (maker) => `${maker.name ?? "a player"} (a player, ${maker.id})`;

    // Who did it, as the journals say it
    const byOf = (principal) => (principal.kind === "admin" ? (principal.from === "mac" ? "the admin, on the server's computer" : "the admin") : principal.admin ? "the admin" : (principal.player?.id ?? "an owner"));

    // A world's card, as a listing shows it: its name, home people, what it does with its players'
    // characters (`characters`: storage/worlds.js CHARACTER_RULES; and, as the game once read them,
    // its heroes mode and first-hero rule), players in it now, whether it's open to anyone or needs
    // a key, whether it's offline, how it's played (`netcode`: world-server.js playedAs) and
    // whether it's marked experimental
    const cardOf = (id) => {
        const meta = server.metaOf(id);
        const { life, state } = registry.lifeOf(id);

        return {
            id,
            name: meta.name,
            description: meta.description,
            race: meta.race,
            heroes: meta.heroes,
            firstHero: meta.firstHero,
            characters: ruleOf(meta),
            // (Its own setting, and no more than the server lets a world take)
            most: server.mostPlayersOf(meta),
            players: state?.players.filter((one) => one.id).length ?? 0,
            life,
            open: meta.settings.open === true,
            offline: isOffline(meta),
            netcode: server.playedAs(meta),
            experimental: meta.settings.experimental === true,
            // (A world for strangers: the game asks a newcomer to save their player code first, 6B-2)
            public: meta.settings.public === true,
        };
    };

    // Into a world, for a principal the policy's identified: refused, or { session, ticket, role, world, card, player, heroes, life, position }
    const enter = async (principal, world, body) => {
        // (About to restart, its notice all but run out: nobody new comes in only to be sent out.
        // Their game tries again by itself: manage.js drain, the plan's 6C-3)
        if (server.restarting || manage.draining?.shut) {
            throw refuse("server-restarting");
        }

        const meta = server.metaOf(world);
        const allowed = policy.allows(principal, "world.enter", { world, meta });

        // (Public worlds turned off, the server's switch: nobody into one, its owner neither,
        // till it's on again. The plan's 6B-13; not a try that failed, so no address is struck)
        if (meta?.settings?.public === true && server.settings.get("publicWorlds") !== true) {
            throw refuse("publicOff");
        }

        if (!allowed.yes) {
            // (A public world's question isn't a try that failed: every newcomer meets it once,
            // and a household's or a carrier's one address isn't to be blocked for it. 6B-4)
            if (allowed.why !== "ageAsked") {
                policy.on("refused", { why: allowed.why, world, address: principal.address });
            }

            throw refuse(allowed.why);
        }

        // (A public world: the name they go by read by the filter, access/wordfilter.js; the plan's 6B-8)
        if (meta?.settings?.public === true && principal.identity?.name && server.words && !server.words.nameAllowed(principal.identity.name)) {
            throw new Refusal(400, "name", "The name you go by can't be used in this world: change it under You, on the title page.");
        }

        // (A public world, from the internet: a network a ban's closed lets in nobody the server
        // didn't know before that ban. The plan's 6B-10, access/networks.js)
        if (meta?.settings?.public === true && principal.from === "internet") {
            const closed = server.networks?.closed(principal.address);
            const known = access.players?.get(principal.identity?.id ?? principal.player?.identity ?? "");

            if (closed && !(known && Date.parse(known.firstSeen) < closed.at)) {
                throw refuse("network");
            }
        }

        if (body.net !== undefined && body.net !== NET_VERSION) {
            // (With its version, for the game to say which is the newer: netplay.js versionWords)
            throw refuse("version", { message: "That server plays another version of the game than yours: open the game from the server itself.", net: NET_VERSION, version: SERVER_VERSION });
        }

        // (A game that can't play the world the way it's played: one that doesn't say what it speaks
        // speaks lockstep alone. The words are for a game older than the reason)
        if (!speaksOf(body.speaks).includes(server.playedAs(meta))) {
            throw refuse("netcode", { message: "That world's played in a way your version of the game can't join: reload the game for the newest version, or open it from the server itself.", netcode: server.playedAs(meta) });
        }

        // (The kill switch: a world not played in lockstep lets nobody in while the server's
        // replication is off, its save kept as it is; nor one played a way this server doesn't
        // know, a newer server's)
        if (server.playedAs(meta) !== "lockstep" && (server.viewsFor(meta) === "off" || !NETCODES.includes(server.playedAs(meta)))) {
            throw refuse("replication", { message: "That world's way of playing is turned off on its server for now. It's saved: try again later, or ask the server's owner.", netcode: server.playedAs(meta) });
        }

        const { state } = registry.lifeOf(world);
        // (Their own in it now, on another device or a link gone dead, theirs to take over: not counted)
        const others = state?.players.filter((one) => one.id && one.player !== principal.player?.id) ?? [];

        if (others.length >= (server.limits?.mostPlayers ?? server.mostPlayersOf(meta))) {
            throw refuse("full", { message: "That world's full." });
        }

        const entered = await access.enter(principal);
        // (Theirs kept there: each, whether it's a copy, and of which of theirs, by its own id; and any
        // in the world now, not yet kept, on another device or a link gone dead, to take over)
        // (A world not going, whose thread stopped dead between keeping a trade's heroes in the
        // database and writing their files: the files made sure of first, store.js settle, or
        // one of theirs would be missing from the list till the world's next opened. A going
        // world's thread writes its own)
        if (meta.heroes === "kept" && !registry.entries.get(world)?.thread) {
            await server.worlds.get(world).store.settle().catch(() => []);
        }

        const keptHeroes = meta.heroes === "kept" ? (await server.worlds.get(world).store.characters.list(entered.player)).map(({ slot, name, race, origin }) => ({ slot, name, race, origin })) : [];
        const inPlay = meta.heroes === "kept" ? (state?.players ?? []).filter((one) => one.id && one.player === entered.player && Number.isInteger(one.slot) && !keptHeroes.some(({ slot }) => slot === one.slot)) : [];
        const heroes = [...keptHeroes, ...inPlay.map(({ slot, name, race }) => ({ slot, name, race, origin: null }))].sort((a, b) => a.slot - b.slot);
        const { life, position } = registry.lifeOf(world);

        // (`deviceTests`: this server takes the device tests' results from this player, storage/devicetests.js: said only where it does)
        // (`beacons`: this server takes a beacon a minute on the play socket, beacons.js; said only where it does, so no game sends one to a server that would close its link for it)
        return { ...entered, world, card: cardOf(world), heroes, life, position, play: { path: PLAY_PATH, protocol: PLAY_PROTOCOL }, ...(server.settings.get("clientBeacons") === true ? { beacons: true } : {}), ...(maySendTests(server.settings.get("deviceTests"), { ...principal, player: principal.player ?? { id: entered.player } }) ? { deviceTests: true } : {}) };
    };

    // The owner's (or a trusted player's, or the admin's) principal for a world's management
    // The part a world's player has (the one they had, if they're banned), or null for nobody
    const partOf = (world, player) => {
        const one = typeof player === "string" ? access.world(world)?.player(player) : null;

        return one ? (one.banned?.role ?? one.role) : null;
    };

    const managing = (request, world, action, target = {}) => {
        if (!server.metaOf(world)) {
            throw refuse("no-world");
        }

        const principal = principalOf(request, { world });
        const allowed = policy.allows(principal, action, { world, meta: server.metaOf(world), ...target });

        if (!allowed.yes) {
            policy.on("refused", { why: allowed.why, world, address: request.address });
            throw refuse(allowed.why);
        }

        return principal;
    };

    // The server's admin's principal, for the server's management (from the computer or its Wi-Fi alone)
    const admin = (request) => {
        const principal = principalOf(request);
        const allowed = policy.allows(principal, "server.manage");

        if (!allowed.yes) {
            const { why } = allowed;

            policy.on("refused", { why, address: request.address });
            throw new Refusal(STATUS[why] ?? 403, why, why === "home" ? REFUSED.home : why === "key" ? "That isn't this server's admin key (or no longer is)." : "Only the server's admin can do that.");
        }

        return principal;
    };

    // A world's management, as manage.js does it: its refusals as the API's
    const doing = async (work) => {
        try {
            return await work();
        } catch (error) {
            if (error instanceof Refused) {
                throw new Refusal(error.status, error.error, error.message);
            }

            throw error;
        }
    };

    const { manage } = server;
    const WORLD = "([a-z0-9]{10})";
    const PLAYER = "([0-9A-Z]{10})";

    const routes = [
        ["GET", /^\/status$/, { game: true }, async (request) => {
            if (!status.allow(request.address)) {
                throw refuse("wait", { message: "Asked too often: wait a moment." });
            }

            // (Those listed, and those open to anyone: they're shown to anyone)
            // (Listed: those it's set to list, those open to anyone, and every public world: the plan's 6B-12)
            const listed = [...server.worlds.keys()].filter((id) => (server.metaOf(id).settings.public === true ? server.settings.get("publicWorlds") === true : server.metaOf(id).settings.listed || server.metaOf(id).settings.open));

            // (Where the caller seems to be: at the server's home if it came from there, or from the
            // home's own public address the long way round; the game tries home addresses first then)
            const router = server.router?.state();
            const atHome = request.from === "home" || (!request.tunnel && Boolean(request.address) && [router?.external, router?.seen].includes(request.address));

            return {
                server: {
                    id: server.identity.id,
                    name: server.name,
                    publicKey: server.identity.publicKey,
                    version: SERVER_VERSION,
                    net: NET_VERSION,
                    // (How to reach whoever runs it, if they've said: its privacy and rules pages show it)
                    ...(server.settings.get("contact") ? { contact: server.settings.get("contact") } : {}),
                    // (The most players a world here may take at once: what a game offers one making a world)
                    mostPlayers: server.mostPlayersCeiling,
                    play: { path: PLAY_PATH, protocol: PLAY_PROTOCOL },
                    broker: server.broker && server.settings.get("broker") !== false ? { path: BROKER_PATH, protocol: BROKER_PROTOCOL, relaying: server.settings.get("relaying") !== false } : null,
                    // (Players may make worlds here with no creator key: each this many, and how many more in all)
                    makers: server.settings.get("anyoneMakes") ? { each: server.settings.get("madeEach"), left: Math.max(0, server.settings.get("madeMost") - server.madeByPlayers().all) } : null,
                },
                addresses: [...server.addresses(), ...server.internetAddresses()],
                you: { address: request.address, from: request.from, home: atHome },
                worlds: listed.map(cardOf),
                nearby: server.nearby.list(),
                // (Players' own worlds listed on its broker, as this caller would see them)
                players: server.broker && server.settings.get("broker") !== false ? server.broker.seen({ address: request.address, from: request.from }) : [],
            };
        }],
        ["POST", /^\/reachability$/, { game: true }, async (request, body) => {
            if (!reports.allow(request.address)) {
                throw refuse("wait", { message: "Reported too often: wait a moment." });
            }

            return doing(() => manage.report(body, { address: request.address, from: request.from, tunnel: request.tunnel }));
        }],
        // Age checks (access/agecheck.js; the plan's 6B-22): whether they're offered here; one
        // begun by a player in a world, for the age their Nanny Mode needs; and how it went, asked
        // of the provider by the server (nothing the game says is taken for a result)
        ["GET", /^\/agecheck$/, { game: true }, async () => server.ages.offered()],
        ["POST", /^\/agecheck\/(begin|status)$/, { game: true }, async (request, body, [, what]) => {
            const principal = principalOf(request);

            if (principal.kind !== "player") {
                throw refuse(principal.why ?? "key");
            }

            const identity = principal.player?.identity ?? null;

            try {
                if (!identity) {
                    throw new AgeRefusal(server.ages.offered().offered ? "no-identity" : "no-provider");
                }

                if (what === "status") {
                    return await server.ages.status(identity);
                }

                // (For the age the rules that hold them name, where they are now. Held by none:
                // the age they've passed for already, if they have, so that another isn't begun
                // for nothing; else the oldest any listed country's rules protect)
                const held = [...(server.play?.places.values() ?? [])].find((place) => place.identity === identity && place.nannyWhy?.threshold)?.nannyWhy.threshold;
                const passed = access.players?.get(identity)?.agecheck?.threshold;
                const listed = server.settings.get("nannyCountries").map((entry) => entry.threshold);

                return await server.ages.begin(identity, held ?? passed ?? Math.max(...listed, AGECHECK.least));
            } catch (error) {
                if (error instanceof AgeRefusal) {
                    throw new Refusal(AGE_STATUS[error.error] ?? 409, error.error, error.message, error.left === undefined ? {} : { left: error.left });
                }

                throw error;
            }
        }],
        // (A player's pass taken back by the server's admin, to be checked again: their key can
        // be carried to another device)
        ["POST", /^\/server\/players\/([0-9a-f-]{36})\/agecheck\/again$/, { server: true }, async (request, body, [, identity]) => {
            admin(request);

            return { again: server.ages.again(identity) };
        }],
        // Alerts to the owner's webhook and the heartbeat (alerts.js; the plan's 6A-6): what's set
        // and firing (never a URL), the URLs set or taken away, and a test alert sent by hand
        ["GET", /^\/server\/alerts$/, { server: true }, async (request) => {
            admin(request);

            return server.alerts.status();
        }],
        ["POST", /^\/server\/alerts$/, { server: true }, async (request, body) => {
            const principal = admin(request);
            let status;

            try {
                status = await server.alerts.use({ webhook: body?.webhook, heartbeat: body?.heartbeat });
            } catch (error) {
                throw new Refusal(400, "bad-request", error.message);
            }

            await manage.journal(`Alerts changed by ${byOf(principal)}: the webhook ${status.webhook ? "set" : "not set"}, the heartbeat ${status.heartbeat ? "set" : "not set"}.`);

            return status;
        }],
        ["POST", /^\/server\/alerts\/test$/, { server: true }, async (request) => {
            admin(request);

            return server.alerts.test();
        }],
        // The off-site set (offsite.js; the plan's 6C-6): how it stands (never a secret), the
        // bucket set, changed or taken away (the recovery key told once, as it's made), and a
        // set made and sent now
        ["GET", /^\/server\/offsite$/, { server: true }, async (request) => {
            admin(request);

            return server.offsite.state();
        }],
        ["POST", /^\/server\/offsite$/, { server: true }, async (request, body) => {
            const principal = admin(request);
            let state;

            try {
                state = await server.offsite.use({ url: body?.url, keyId: body?.keyId, secret: body?.secret, region: body?.region, recovery: body?.recovery });
            } catch (error) {
                throw new Refusal(400, "bad-request", error.message);
            }

            // (Never the recovery key, nor the bucket's secret: whether they're kept)
            await manage.journal(`The off-site set was changed by ${byOf(principal)}: ${state.url ? `its bucket ${state.url}${state.recoveryKey ? ", a new recovery key made" : ""}` : "no bucket"}.`);

            return state;
        }],
        ["POST", /^\/server\/offsite\/run$/, { server: true }, async (request) => {
            const principal = admin(request);

            try {
                return await server.offsite.run({ by: byOf(principal) });
            } catch (error) {
                throw new Refusal(409, "not-now", error.message);
            }
        }],
        // Reports of players from the public worlds (access/reports.js; the plan's 6B-6): read by
        // the server's admin, and one marked looked at, the mute on whoever it's about lifted
        // with `lift`
        ["GET", /^\/server\/reports$/, { server: true }, async (request) => {
            admin(request);

            return server.playerReports.list();
        }],
        ["POST", /^\/server\/reports\/(r\d{1,12})\/review$/, { server: true }, async (request, body, [, id]) => {
            const principal = admin(request);
            const reviewed = await server.playerReports.review(id, { by: byOf(principal), lift: body?.lift === true });

            if (!reviewed) {
                throw new Refusal(404, "no-report", "There's no report by that id.");
            }

            if (reviewed.lifted) {
                server.play?.remute();
            }

            await manage.journal(`Report ${id} of ${reviewed.report.about.name || reviewed.report.about.player} looked at by ${byOf(principal)}${reviewed.lifted ? ": their mute lifted" : ""}.`);

            return reviewed;
        }],
        // A player's new code (the plan's 6B-2): they've made themselves a new key, and prove both
        // the old (`player`) and the new (`next`). Everything the server keeps of them moves to
        // the new one, in every world; the old code is nobody in particular's from then on
        ["POST", /^\/players\/rekey$/, { game: true }, async (request, body) => {
            const [old, next] = [identityOf(body?.player), identityOf(body?.next)];

            if (!old || !next || old.id === next.id) {
                throw refuse("unproved");
            }

            if (access.players?.get(next.id)) {
                throw new Refusal(409, "known", "That new code is someone the server knows already.");
            }

            const rekeyed = access.players?.rekey(old.id, next) === true;

            if (rekeyed) {
                for (const world of server.worlds.keys()) {
                    await access.world(world)?.rekeyed(old.id, next.id);
                }

                await server.playerReports?.rekeyed(old.id, next.id);
                // (Whoever's in a world now under the old one: out, to come back by the new)
                server.closePlaces((place) => place.identity === old.id, "kicked");
                await manage.journal(`${old.name} made themselves a new player code: what's kept of them goes by it now.`);
            }

            return { rekeyed };
        }],
        // What the server keeps of a player, theirs to have and to have let go of (access/
        // personal.js; the plan's 6B-11): asked by their own identity's proof, as coming in is
        ["POST", /^\/players\/export$/, { game: true }, async (request, body) => {
            const who = identityOf(body?.player);

            if (!who) {
                throw refuse("unproved");
            }

            return { kept: await exportOf(server, who.id) };
        }],
        ["POST", /^\/players\/delete$/, { game: true }, async (request, body) => {
            const who = identityOf(body?.player);

            if (!who) {
                throw refuse("unproved");
            }

            if (body?.confirm !== "delete") {
                throw new Refusal(400, "confirm", "Say so plainly to have it deleted: confirm \"delete\".");
            }

            const done = await deleteOf(server, who.id);

            if (done.deleted) {
                await manage.journal("A player had what the server kept of them deleted, by their own asking.");
            }

            return done;
        }],
        ["POST", /^\/server\/reports\/(r\d{1,12})\/hold$/, { server: true }, async (request, body, [, id]) => {
            const principal = admin(request);
            const report = await server.playerReports.hold(id, body?.on !== false);

            if (!report) {
                throw new Refusal(404, "no-report", "There's no report by that id.");
            }

            await manage.journal(`Report ${id} ${report.held ? "held (kept till it's let go of)" : "no longer held"} by ${byOf(principal)}.`);

            return { report };
        }],
        ["GET", /^\/server\/retention$/, { server: true }, async (request) => {
            admin(request);

            return server.retention.state();
        }],
        // What a public world asks before a player first goes in (access/age.js; the plan's
        // 6B-4): the month and the year they were born, and their word to keep to its rules.
        // A band alone is kept of it; one already kept isn't changed. Under 13: refused, as
        // every public world's door then refuses them
        ["POST", /^\/players\/age$/, { game: true }, async (request, body) => {
            const who = identityOf(body?.player);

            if (!who || !access.players) {
                throw refuse("unproved");
            }

            const band = bandOf(body?.month, body?.year, new Date(access.clock()));

            if (band === null) {
                throw new Refusal(400, "born", "Choose the month and the year you were born.");
            }

            if (body?.rules !== true) {
                throw new Refusal(400, "rules", "A public world needs your word that you'll keep to its rules.");
            }

            // (Known from here on by a name a public world would have: its filter's, 6B-8)
            if (server.words && !server.words.nameAllowed(who.name)) {
                throw new Refusal(400, "name", "The name you go by can't be used in a public world: change it under You, on the title page.");
            }

            // (Someone the server's never known, from the internet: none from a network a ban's
            // closed, no more than a few from one address in a day, and one from a network
            // lately banned from starts muted. The plan's 6B-10, access/networks.js)
            const fresh = !access.players.get(who.id) && request.from === "internet" && server.networks ? server.networks : null;

            if (fresh?.closed(request.address)) {
                throw refuse("network");
            }

            if (fresh && fresh.newcomersFrom(request.address) >= NETWORKS.newcomersADay) {
                throw refuse("manyNew");
            }

            await access.players.seen(who);

            if (fresh) {
                fresh.met(request.address);

                if (fresh.recent(request.address)) {
                    const until = access.clock() + NETWORKS.muteHours * 3600000;
                    const why = "New, from a network someone was lately banned from";

                    access.players.mute(who.id, { until, by: "the server", why });
                    server.audit?.add({ by: "the server", action: "mute", target: { identity: who.id, name: who.name }, reason: why, until });
                    server.play?.restand?.();
                }
            }

            if (access.players.aged(who.id, band) === TOO_YOUNG) {
                throw refuse("tooYoung");
            }

            return { asked: true };
        }],
        // Moderation (access/moderation.js; the plan's 6B-7): what the Moderation tab shows, and
        // each thing it can do about a player, an audit line apiece (storage/audit.js)
        ["GET", /^\/server\/moderation$/, { server: true }, async (request) => {
            admin(request);

            return server.moderation.overview();
        }],
        ["POST", /^\/server\/moderation\/([a-z]+)$/, { server: true }, async (request, body, [, action]) => {
            const principal = admin(request);

            try {
                return await server.moderation.act(action, body ?? {}, { by: byOf(principal) });
            } catch (error) {
                if (error instanceof ModerationRefused) {
                    throw new Refusal(error.status, error.error, error.message);
                }

                throw error;
            }
        }],
        ["GET", /^\/health$/, { game: true }, async () => {
            const slow = registry.going.some((entry) => (entry.thread?.state?.steps?.p99 ?? 0) > 50);

            return { health: slow ? "slow" : "ok" };
        }],
        ["POST", /^\/enter$/, { game: true }, async (request, body) => {
            const { world } = body;

            if (typeof world !== "string" || !server.metaOf(world)) {
                throw refuse("no-world");
            }

            const { key, ticket, session, proof } = credentials(request, body);

            // (Into an open world without a key: by its door, made the first time)
            if (!key && !session && server.metaOf(world).settings.open) {
                await access.openDoor(world, { by: "the world's being open" });
            }

            const { principal } = policy.identify({ world, key, ticket, session, address: request.address, from: request.from, identity: identityOf(proof) });

            return enter(principal, world, body);
        }],
        ["POST", /^\/codes\/redeem$/, { game: true }, async (request, body) => {
            const redeemed = await access.redeem(body.code, { address: request.address });

            if (!redeemed.ok) {
                throw redeemed.reason === "wait" ? refuse("wait", { wait: Math.ceil(redeemed.wait / 1000) }) : refuse("code", { message: "That code doesn't open anything here (or no longer does)." });
            }

            const { principal } = policy.identify({ world: redeemed.world, key: redeemed.key, ticket: typeof body.ticket === "string" ? body.ticket : null, address: request.address, from: request.from, identity: identityOf(credentials(request, body).proof) });

            return { key: redeemed.key, ...(await enter(principal, redeemed.world, body)) };
        }],
        ["GET", /^\/worlds$/, async (request) => {
            const principal = principalOf(request);

            if (principal.kind === "refused" || principal.kind === "anyone") {
                throw refuse(principal.why ?? "key");
            }

            const own = principal.kind === "admin" ? [...server.worlds.keys()] : principal.world ? [principal.world] : [];
            const ids = new Set([...[...server.worlds.keys()].filter((id) => (server.metaOf(id).settings.public === true ? server.settings.get("publicWorlds") === true : server.metaOf(id).settings.listed)), ...own]);

            return { worlds: [...ids].map(cardOf) };
        }],
        ["POST", /^\/worlds$/, async (request, body) => {
            const principal = principalOf(request, { body });

            if (!RACE[body.race]) {
                throw new Refusal(400, "bad-request", `There's no people called ${JSON.stringify(body.race)}.`);
            }

            const maker = makerOf(request, principal, credentials(request, body).proof);

            try {
                return await server.createWorld({ ...body, seed: Number.isSafeInteger(body.seed) ? body.seed : randomInt(2 ** 31) }, maker ? { creator: makerWords(maker), maker: maker.id } : { creator: principal.kind === "creator" ? principal.creator.label : byOf(principal) });
            } catch (error) {
                throw new Refusal(400, "bad-request", error.message);
            }
        }],
        // (A character and their world, as the game sends them, not JSON: up to BRING_LIMIT)
        // (Whoever brings it with no creator key shows their own identity's proof in it: `player`)
        ["POST", /^\/worlds\/bring$/, { raw: BRING_LIMIT }, async (request, bytes) => {
            const principal = principalOf(request, { body: {} });
            const allowed = policy.allows(principal, "world.create");

            if (!allowed.yes && !(principal.kind === "anyone" && server.settings.get("anyoneMakes"))) {
                makerOf(request, principal, null);
            }

            const brought = await doing(async () => manage.readBrought(bytes));

            // (A game of another version: as /enter says it, the game saying which is the newer)
            if (brought.net !== undefined && brought.net !== NET_VERSION) {
                throw refuse("version", { message: "That server plays another version of the game than yours: open the game from the server itself.", net: NET_VERSION, version: SERVER_VERSION });
            }

            const maker = allowed.yes ? null : makerOf(request, principal, credentials(request, brought).proof);

            return doing(() => manage.bringSolo(brought, maker ? { by: makerWords(maker), creator: makerWords(maker), maker: maker.id } : { by: byOf(principal), creator: principal.kind === "creator" ? principal.creator.label : byOf(principal) }));
        }],
        // (The file as it's sent, not JSON: a world's export, up to IMPORT_LIMIT)
        ["POST", /^\/worlds\/import$/, { raw: IMPORT_LIMIT }, async (request, bytes) => {
            const principal = principalOf(request, { body: {} });
            const allowed = policy.allows(principal, "world.create");

            if (!allowed.yes) {
                policy.on("refused", { why: allowed.why, address: request.address });
                throw refuse(allowed.why);
            }

            return doing(() => manage.importWorld(bytes, { by: byOf(principal), creator: principal.kind === "creator" ? principal.creator.label : byOf(principal) }));
        }],
        ["GET", /^\/worlds\/([a-z0-9]{10})\/keys$/, async (request, body, [, world]) => {
            managing(request, world, "key.issue");

            return { keys: access.world(world).keys(), codes: access.world(world).codes() };
        }],
        ["POST", /^\/worlds\/([a-z0-9]{10})\/keys$/, async (request, body, [, world]) => {
            const role = body.role ?? "player";
            const principal = managing(request, world, "key.issue", { role });
            const made = await access.issueKey(world, { label: body.label ?? null, role, uses: body.uses ?? null, expires: body.expires ? new Date(body.expires) : null }, { by: principal.player?.id ?? "the admin" });

            if (made.reason) {
                throw new Refusal(400, "bad-request", made.reason);
            }

            return made;
        }],
        ["DELETE", /^\/worlds\/([a-z0-9]{10})\/keys\/([0-9A-Z]{4})$/, async (request, body, [, world, id]) => {
            const principal = managing(request, world, "key.revoke");
            const { revoked } = await access.revokeKey(world, id, { by: principal.player?.id ?? "the admin" });

            if (!revoked) {
                throw new Refusal(404, "no-key", "There's no such key working in that world.");
            }

            server.closePlaces((place) => place.world === world && place.via === id, "key-revoked");

            return { revoked };
        }],
        ["POST", /^\/worlds\/([a-z0-9]{10})\/keys\/([0-9A-Z]{4})\/replace$/, async (request, body, [, world, id]) => {
            const principal = managing(request, world, "key.revoke");
            const { key, record } = await access.replaceKey(world, id, { by: principal.player?.id ?? "the admin" });

            if (!record) {
                throw new Refusal(404, "no-key", "There's no such key working in that world.");
            }

            server.closePlaces((place) => place.world === world && place.via === id, "key-revoked");

            return { key, record };
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/invite$`), async (request, body, [, world]) => {
            const principal = managing(request, world, body.replace === true ? "key.revoke" : "key.issue", { role: "player" });

            return doing(() => manage.invite(world, { replace: body.replace === true, by: byOf(principal) }));
        }],
        // (A crash report, from a player's game come back into the world it fell over in: up to CRASHES.bytes)
        ["POST", new RegExp(`^/worlds/${WORLD}/crashes$`), { game: true, body: CRASHES.bytes }, async (request, body, [, world]) => {
            if (!server.metaOf(world)) {
                throw refuse("no-world");
            }

            if (!crashes.allow(request.address)) {
                throw refuse("wait", { message: "Reported too often: wait a moment." });
            }

            const principal = principalOf(request, { world });

            if (principal.kind !== "player" || principal.world !== world || !principal.player) {
                throw refuse(principal.why ?? "key");
            }

            return doing(() => manage.addCrash(world, body.report, { player: principal.player.id, name: principal.player.playerName ?? null, from: request.from }));
        }],
        // (The device tests' results, from a player's game in the world: kept for the whole server,
        // storage/devicetests.js, from whoever its `deviceTests` setting lets send them)
        ["POST", new RegExp(`^/worlds/${WORLD}/tests$`), { game: true, body: DEVICE_RESULTS.bytes }, async (request, body, [, world]) => {
            if (!server.metaOf(world)) {
                throw refuse("no-world");
            }

            if (!tests.allow(request.address)) {
                throw refuse("wait", { message: "Sent too often: wait a moment." });
            }

            const principal = principalOf(request, { world });

            if (principal.kind !== "admin" && (principal.kind !== "player" || principal.world !== world || !principal.player)) {
                throw refuse(principal.why ?? "key");
            }

            if (!maySendTests(server.settings.get("deviceTests"), principal)) {
                throw refuse("forbidden", { message: server.settings.get("deviceTests") === "off" ? "This server takes no device tests' results." : "Only this server's admin, and a world's owners and moderators, may send it device tests' results." });
            }

            if (!Array.isArray(body?.results) || !body.results.length) {
                throw new Refusal(400, "bad-request", "Device tests' results are a list of them.");
            }

            return server.deviceTests.add(body.results, { world, player: principal.player?.id ?? null, name: principal.player?.playerName ?? null, role: principal.kind === "admin" ? "admin" : (principal.role ?? "player"), from: request.from });
        }],
        // (A measured run, from a player's game in the world as the run its link asked for ends: up to MEASURES.bytes)
        ["POST", new RegExp(`^/worlds/${WORLD}/measures$`), { game: true, body: MEASURES.bytes }, async (request, body, [, world]) => {
            if (!server.metaOf(world)) {
                throw refuse("no-world");
            }

            if (!measures.allow(request.address)) {
                throw refuse("wait", { message: "Sent too often: wait a moment." });
            }

            const principal = principalOf(request, { world });

            if (principal.kind !== "player" || principal.world !== world || !principal.player) {
                throw refuse(principal.why ?? "key");
            }

            return doing(() => manage.addMeasure(world, body.report, { player: principal.player.id, name: principal.player.playerName ?? null, from: request.from }));
        }],
        ["POST", /^\/worlds\/([a-z0-9]{10})\/codes$/, async (request, body, [, world]) => {
            const principal = managing(request, world, "key.issue", { role: access.world(world)?.key(body.key)?.role });
            const made = await access.makeCode(world, { key: body.key, minutes: body.minutes, uses: body.uses }, { by: principal.player?.id ?? "the admin" });

            if (made.reason) {
                throw new Refusal(400, "bad-request", made.reason);
            }

            return made;
        }],

        // ---- A world's management (manage.js)

        ["GET", new RegExp(`^/worlds/${WORLD}$`), async (request, body, [, world]) => {
            managing(request, world, "world.manage");

            return doing(() => manage.details(world));
        }],
        ["PATCH", new RegExp(`^/worlds/${WORLD}$`), async (request, body, [, world]) => {
            const principal = managing(request, world, "world.manage");

            return doing(() => manage.change(world, body, { by: byOf(principal) }));
        }],
        ["DELETE", new RegExp(`^/worlds/${WORLD}$`), async (request, body, [, world]) => {
            const principal = managing(request, world, "world.delete");

            return doing(() => manage.delete(world, body.confirm, { by: byOf(principal) }));
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/(start|aside|save)$`), async (request, body, [, world, what]) => {
            const principal = managing(request, world, "world.manage");

            return doing(() => (what === "start" ? manage.start(world) : what === "aside" ? manage.setAside(world, `set aside by ${byOf(principal)}`) : manage.save(world)));
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/stop$`), async (request, body, [, world]) => {
            const principal = managing(request, world, "world.manage");

            return doing(() => manage.stopSoon(world, { by: byOf(principal) }));
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/(offline|online)$`), async (request, body, [, world, what]) => {
            const principal = managing(request, world, "world.manage");

            return doing(() => (what === "offline" ? manage.takeOffline(world, { by: byOf(principal) }) : manage.bringOnline(world, { by: byOf(principal) })));
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/afresh$`), async (request, body, [, world]) => {
            const principal = managing(request, world, "world.manage");

            return doing(() => manage.startAfresh(world, { by: byOf(principal) }));
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/keys/([0-9A-Z]{4})/show$`), async (request, body, [, world, id]) => {
            managing(request, world, "world.manage");

            const key = access.world(world).showKey(id, new Date(access.clock()));

            if (!key) {
                throw new Refusal(404, "no-key", "There's no such key working in that world.");
            }

            return { key };
        }],
        ["DELETE", new RegExp(`^/worlds/${WORLD}/codes/([0-9A-Z]{6})$`), async (request, body, [, world, id]) => {
            managing(request, world, "key.revoke");

            return { revoked: await access.revokeCodes(world, [id]) };
        }],
        ["GET", new RegExp(`^/worlds/${WORLD}/players$`), async (request, body, [, world]) => {
            managing(request, world, "world.manage");

            return { players: await doing(() => manage.players(world)) };
        }],
        // (A player's heroes kept in a world, as a character file: one of theirs taken home, by them,
        // out of the world for good; all of a player's, exported by the world's owner)
        ["POST", new RegExp(`^/worlds/${WORLD}/heroes/([1-9])/home$`), async (request, body, [, world, slot]) => {
            if (!server.metaOf(world)) {
                throw refuse("no-world");
            }

            const principal = principalOf(request, { world });

            if (principal.kind !== "player" || principal.world !== world || !principal.player) {
                throw refuse(principal.why ?? "key");
            }

            const inWorld = registry.lifeOf(world).state?.players.some((one) => one.player === principal.player.id) ?? false;

            return doing(() => manage.takeHome(world, principal.player.id, Number(slot), { inWorld }));
        }],
        ["GET", new RegExp(`^/worlds/${WORLD}/players/${PLAYER}/heroes$`), async (request, body, [, world, player]) => {
            managing(request, world, "world.manage");

            const { name, text } = await doing(() => manage.heroesFile(world, player));
            // (Its name as a header carries it: a hero's accents let go of, "Élodie" as "Elodie")
            const plain = name.normalize("NFKD").replace(/[^\x20-\x7e]/g, "");

            // (Sent as bytes, not JSON: a file to keep, not an answer to read)
            return new Download(plain.startsWith(".") ? `heroes${plain}` : plain, Buffer.from(text), "application/octet-stream");
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/players/${PLAYER}/(kick|ban|unban|role|ticket)$`), async (request, body, [, world, player, what]) => {
            // (A moderator may send a player under them out from here; their bans have an end, and are given by /moderation below)
            const principal = managing(request, world, { kick: "player.kick", ban: "player.ban", unban: "player.unban" }[what] ?? "world.manage", { about: partOf(world, player), hours: null });
            const by = byOf(principal);

            return doing(() => (what === "role" ? manage.role(world, player, body.role, { by }) : manage[what](world, player, { by })));
        }],
        // A world's own moderation (access/moderation.js Moderation.inWorld; the plan's 6B-15), for
        // its owners and moderators: the reports made in it and who's muted in it; and a player of
        // it muted, sent out or banned, a mute lifted, a report dismissed
        ["GET", new RegExp(`^/worlds/${WORLD}/moderation$`), async (request, body, [, world]) => {
            managing(request, world, "world.reports");

            return server.moderation.overviewOf(world);
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/moderation/(mute|unmute|kick|ban|dismiss)$`), async (request, body, [, world, action]) => {
            const asked = body ?? {};
            const hours = WORLD_FOR[asked.for] ?? null;
            const principal = managing(request, world, { mute: "player.mute", unmute: "player.mute", kick: "player.kick", ban: "player.ban", dismiss: "world.reports" }[action], { about: partOf(world, asked.player), hours, lift: action === "unmute" });

            try {
                // (Said in the audit log by their part and their id in the world)
                return await server.moderation.inWorld(world, action, asked, { by: principal.kind === "player" && !principal.admin ? `${principal.role === "owner" ? "an owner" : "a moderator"} (${principal.player?.id})` : byOf(principal) });
            } catch (error) {
                if (error instanceof ModerationRefused) {
                    throw new Refusal(error.status, error.error, error.message);
                }

                throw error;
            }
        }],
        ["GET", new RegExp(`^/worlds/${WORLD}/backups$`), async (request, body, [, world]) => {
            managing(request, world, "world.manage");

            return { backups: await doing(() => manage.backups(world)) };
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/backups$`), async (request, body, [, world]) => {
            managing(request, world, "world.manage");

            return { backups: await doing(() => manage.backUp(world)) };
        }],
        ["POST", new RegExp(`^/worlds/${WORLD}/backups/([A-Za-z0-9-]{1,64})/restore$`), async (request, body, [, world, backup]) => {
            const principal = managing(request, world, "world.manage");

            return doing(() => manage.restore(world, backup, { by: byOf(principal) }));
        }],
        ["GET", new RegExp(`^/worlds/${WORLD}/backups/([A-Za-z0-9-]{1,64})/download$`), async (request, body, [, world, backup]) => {
            managing(request, world, "world.manage");

            const { name, body: file } = await doing(() => manage.export(world, backup));

            return new Download(name, file);
        }],
        ["GET", new RegExp(`^/worlds/${WORLD}/export$`), async (request, body, [, world]) => {
            managing(request, world, "world.manage");

            const { name, body: file } = await doing(() => manage.export(world));

            return new Download(name, file);
        }],

        // ---- The server's management (its admin's)

        ["POST", /^\/server\/session$/, { server: true }, async (request) => {
            const principal = admin(request);

            return { session: access.sessionFor(principal) };
        }],
        ["GET", /^\/server$/, { server: true }, async (request) => {
            admin(request);

            return {
                overview: { ...manage.overview(), adminKey: request.from === "mac" ? (server.adminKey ?? null) : null, mac: request.from === "mac" },
                settings: manage.settings(),
                schema: SETTINGS,
                // (A world's settings as this server takes them: no more players than its ceiling)
                worldSchema: { ...WORLD_SETTINGS, mostPlayers: { ...WORLD_SETTINGS.mostPlayers, max: server.mostPlayersCeiling, default: Math.min(WORLD_SETTINGS.mostPlayers.default, server.mostPlayersCeiling) } },
                peoples: Object.entries(RACE).map(([id, { name }]) => ({ id, name })),
            };
        }],
        ["PATCH", /^\/server$/, { server: true }, async (request, body) => {
            const principal = admin(request);

            return doing(() => manage.changeSettings(body.settings ?? {}, { by: byOf(principal) }));
        }],
        ["GET", /^\/server\/worlds$/, { server: true }, async (request) => {
            admin(request);

            return { worlds: await manage.worlds() };
        }],
        ["GET", new RegExp(`^/server/worlds/${WORLD}/crashes$`), { server: true }, async (request, body, [, world]) => {
            admin(request);

            return { crashes: await doing(() => manage.crashes(world)) };
        }],
        ["DELETE", new RegExp(`^/server/worlds/${WORLD}/crashes$`), { server: true }, async (request, body, [, world]) => {
            const principal = admin(request);

            return doing(() => manage.clearCrashes(world, { by: byOf(principal) }));
        }],
        ["GET", new RegExp(`^/server/worlds/${WORLD}/measures$`), { server: true }, async (request, body, [, world]) => {
            admin(request);

            return { measures: await doing(() => manage.measures(world)) };
        }],
        ["DELETE", new RegExp(`^/server/worlds/${WORLD}/measures$`), { server: true }, async (request, body, [, world]) => {
            const principal = admin(request);

            return doing(() => manage.clearMeasures(world, { by: byOf(principal) }));
        }],
        // (The device tests' results the server keeps, and their table by test and device; and all let go of)
        ["GET", /^\/server\/tests$/, { server: true }, async (request) => {
            admin(request);

            return { ...(await server.deviceTests.read()), senders: server.settings.get("deviceTests") };
        }],
        // (Everything devices have sent, as a file to keep: the Performance tab's Download)
        ["GET", /^\/server\/tests\/file$/, { server: true }, async (request) => {
            admin(request);

            return new Download("pellagos-client-test-runs.json", Buffer.from(await server.deviceTests.asFile()), "application/json");
        }],
        ["DELETE", /^\/server\/tests$/, { server: true }, async (request) => {
            admin(request);

            return { cleared: await server.deviceTests.clear() };
        }],
        ["GET", /^\/server\/journal$/, { server: true }, async (request) => {
            admin(request);

            return { activity: await manage.activity() };
        }],
        // (What players' games say of how the game runs for them, and every world's crash reports by build: the plan's 6A-7)
        ["GET", /^\/server\/clients$/, { server: true }, async (request) => {
            admin(request);

            return manage.clients();
        }],
        ["GET", /^\/server\/health$/, { server: true }, async (request) => {
            admin(request);

            return manage.health();
        }],
        ["GET", /^\/server\/restore-drill$/, { server: true }, async (request) => {
            admin(request);

            return server.restoreDrills.state();
        }],
        ["POST", /^\/server\/restore-drill$/, { server: true }, async (request) => {
            const principal = admin(request);

            try {
                return await server.restoreDrills.run({ by: byOf(principal) });
            } catch (error) {
                throw new Refusal(409, "restore-drill", error.message);
            }
        }],
        ["GET", /^\/server\/servertests$/, { server: true }, async (request) => {
            admin(request);

            return { ...manage.serverTests.status(), playersIn: manage.playersIn(), results: await server.serverTestResults.list(), kept: SERVER_RESULTS.kept };
        }],
        ["POST", /^\/server\/servertests$/, { server: true }, async (request, body) => {
            const principal = admin(request);

            return doing(async () => manage.startServerTests({ tests: Array.isArray(body?.tests) ? body.tests : [body?.test], pack: body?.pack === true, confirmed: body?.confirmed === true, by: byOf(principal) }));
        }],
        ["DELETE", /^\/server\/servertests\/going$/, { server: true }, async (request) => {
            admin(request);

            return manage.serverTests.stop();
        }],
        ["GET", /^\/server\/servertests\/([0-9a-z-]{1,60})$/, { server: true }, async (request, body, [, id]) => {
            admin(request);

            const result = await server.serverTestResults.get(id);

            if (!result) {
                throw new Refusal(404, "no-result", "That result isn't kept any more.");
            }

            return result;
        }],
        ["DELETE", /^\/server\/servertests$/, { server: true }, async (request) => {
            admin(request);

            return { cleared: await server.serverTestResults.clear() };
        }],
        ["GET", /^\/server\/gates$/, { server: true }, async (request) => {
            admin(request);

            return manage.gates();
        }],
        ["GET", /^\/server\/report$/, { server: true }, async (request) => {
            admin(request);

            return manage.wholeReport();
        }],
        ["POST", /^\/server\/gates\/(a|b)$/, { server: true }, async (request, body, [, gate]) => {
            const principal = admin(request);

            return doing(async () => manage.sayGate(gate, String(body?.id ?? ""), body?.done === true, { by: byOf(principal) }));
        }],
        ["GET", /^\/server\/performance$/, { server: true }, async (request) => {
            admin(request);

            return { ...manage.performance.status(), playersIn: manage.playersIn(), testing: Boolean(manage.serverTests.state), runs: await server.performanceRuns.list(), kept: PERFORMANCE_RUNS.kept };
        }],
        ["POST", /^\/server\/performance$/, { server: true }, async (request, body) => {
            const principal = admin(request);

            return doing(async () => manage.startPerformance({ options: body?.options ?? {}, confirmed: body?.confirmed === true, by: byOf(principal) }));
        }],
        ["DELETE", /^\/server\/performance\/going$/, { server: true }, async (request) => {
            admin(request);

            return manage.performance.stop();
        }],
        ["GET", /^\/server\/performance\/([0-9a-z-]{1,60})$/, { server: true }, async (request, body, [, id]) => {
            admin(request);

            const run = await server.performanceRuns.get(id);

            if (!run) {
                throw new Refusal(404, "no-run", "That run isn't kept any more.");
            }

            return { ...run, text: performanceText(run) };
        }],
        ["DELETE", /^\/server\/performance$/, { server: true }, async (request) => {
            admin(request);

            return { cleared: await server.performanceRuns.clear() };
        }],
        ["GET", /^\/server\/critical$/, { server: true }, async (request) => {
            admin(request);

            return manage.criticalState();
        }],
        ["POST", /^\/server\/critical$/, { server: true }, async (request, body) => {
            const principal = admin(request);

            return doing(async () => manage.startCritical({ confirmed: body?.confirmed === true, by: byOf(principal) }));
        }],
        ["DELETE", /^\/server\/critical\/going$/, { server: true }, async (request) => {
            admin(request);

            return manage.critical.stop();
        }],
        ["GET", /^\/server\/critical\/report$/, { server: true }, async (request) => {
            admin(request);

            return manage.criticalReport();
        }],
        ["GET", /^\/server\/history\/(day|week)$/, { server: true }, async (request, body, [, span]) => {
            admin(request);

            return manage.history(span);
        }],
        ["GET", /^\/server\/creators$/, { server: true }, async (request) => {
            admin(request);

            return { creators: manage.creators() };
        }],
        ["POST", /^\/server\/creators$/, { server: true }, async (request, body) => {
            const principal = admin(request);

            return manage.issueCreator(body.label ?? null, { by: byOf(principal) });
        }],
        ["DELETE", /^\/server\/creators\/([0-9A-Z]{4})$/, { server: true }, async (request, body, [, id]) => {
            const principal = admin(request);

            return doing(() => manage.revokeCreator(id, { by: byOf(principal) }));
        }],
        ["PUT", /^\/server\/certificate$/, { server: true }, async (request, body) => {
            const principal = admin(request);

            return doing(() => manage.useCertificate(body, { by: byOf(principal) }));
        }],
        ["DELETE", /^\/server\/certificate$/, { server: true }, async (request) => {
            const principal = admin(request);

            return doing(() => manage.dropCertificate({ by: byOf(principal) }));
        }],
        ["GET", /^\/server\/certificate\/acme$/, { server: true }, async (request) => {
            admin(request);

            return manage.acmeChoices();
        }],
        ["POST", /^\/server\/certificate\/acme$/, { server: true }, async (request, body) => {
            const principal = admin(request);

            return doing(() => manage.setUpAcme(body, { by: byOf(principal) }));
        }],
        ["POST", /^\/server\/certificate\/acme\/renew$/, { server: true }, async (request) => {
            const principal = admin(request);

            return doing(() => manage.renewAcme({ by: byOf(principal) }));
        }],
        ["DELETE", /^\/server\/certificate\/acme$/, { server: true }, async (request) => {
            const principal = admin(request);

            return doing(() => manage.forgetAcme({ by: byOf(principal) }));
        }],
        ["POST", /^\/server\/router$/, { server: true }, async (request) => {
            admin(request);

            return doing(() => manage.askRouter());
        }],
        ["POST", /^\/server\/funnel$/, { server: true }, async (request) => {
            admin(request);

            return doing(() => manage.askFunnel());
        }],
        ["GET", /^\/server\/update$/, { server: true }, async (request) => {
            admin(request);

            return server.updater.state();
        }],
        ["POST", /^\/server\/update$/, { server: true }, async (request, body) => {
            const principal = admin(request);

            if (body?.check) {
                return server.updater.check();
            }

            return doing(() => server.updater.update({ version: String(body?.version ?? ""), by: byOf(principal), notice: Number.isFinite(body?.notice) ? body.notice : null }));
        }],
        ["GET", /^\/server\/drain$/, { server: true }, async (request) => {
            admin(request);

            return manage.drainState();
        }],
        ["POST", /^\/server\/drain$/, { server: true }, async (request, body) => {
            const principal = admin(request);

            return doing(() => manage.drain({ minutes: Number.isFinite(body?.minutes) ? body.minutes : NaN, why: "restart", by: byOf(principal) }));
        }],
        ["DELETE", /^\/server\/drain$/, { server: true }, async (request) => {
            const principal = admin(request);

            return doing(() => manage.cancelDrain({ by: byOf(principal) }));
        }],
        ["GET", /^\/server\/archive$/, { server: true }, async (request) => {
            const principal = admin(request);
            const { name, body: file } = await doing(() => manage.archive({ by: byOf(principal) }));

            return new Download(name, file);
        }],
        // (The file as it's sent, not JSON: an archive, up to ARCHIVE_LIMIT)
        ["POST", /^\/server\/archive\/read$/, { server: true, raw: ARCHIVE_LIMIT }, async (request, bytes) => {
            admin(request);

            return doing(() => manage.readArchive(bytes));
        }],
        ["POST", /^\/server\/archive\/([A-Za-z0-9_-]{12})\/(worlds|restore)$/, { server: true }, async (request, body, [, id, what]) => {
            const principal = admin(request);

            return doing(() => (what === "worlds" ? manage.bringInFromArchive(id, body?.worlds, { by: byOf(principal), creator: byOf(principal) }) : manage.restoreArchive(id, { by: byOf(principal) })));
        }],
        ["POST", /^\/server\/(admin-key|stop)$/, { server: true, mac: true }, async (request, body, [, what]) => {
            admin(request);

            if (what === "admin-key") {
                return manage.newAdminKey();
            }

            setTimeout(() => server.onStop?.(), 100);

            return { stopping: true };
        }],
    ];

    // Whether a page's origin is the server's own (one of its names, over http or https): not the game's on GitHub Pages
    const own = (origin) => mac || [...server.hosts].some((host) => origin === `http://${host}` || origin === `https://${host}`);

    return async (request, response) => {
        const origin = request.headers.origin;
        let allowedOrigin = null;

        try {
            if (mac) {
                request.address = plainAddress(request.socket.remoteAddress);
                request.from = "mac";
            } else {
                ({ address: request.address, from: request.from, tunnel: request.tunnel } = guard(connectionOf(request, { origin }), server));
                allowedOrigin = origin ?? null;
            }

            const url = urlOf(request.url);

            if (!url) {
                throw new Refusal(400, "bad-request", "That isn't an address on this server.");
            }

            if (url.search) {
                throw new Refusal(400, "bad-request", "Nothing goes in an address's query here.");
            }

            const route = url.pathname.slice(API_PATH.length) || "/";

            // (The server's management answers pages from the server alone: never the game's on GitHub Pages)
            const managed = route.startsWith("/server");

            if (managed && origin !== undefined && !own(origin)) {
                allowedOrigin = null;
            }

            if (request.method === "OPTIONS") {
                response.writeHead(204, {
                    ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin, Vary: "Origin" } : {}),
                    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE",
                    // (Never the management header: the server's own pages needn't ask, and no other's may send it)
                    "Access-Control-Allow-Headers": "Content-Type, Authorization",
                    "Access-Control-Max-Age": "600",
                });
                response.end();

                return;
            }

            for (const [method, pattern, ...rest] of routes) {
                const handle = rest.at(-1);
                const flags = rest.length > 1 ? rest[0] : {};
                const matched = pattern.exec(route);

                if (!matched || method !== request.method) {
                    continue;
                }

                // (The game's own calls aren't the management page's; the computer's own are on its listener alone)
                if ((flags.game && mac) || (flags.mac && !mac)) {
                    break;
                }

                if (flags.server) {
                    if (origin !== undefined && !own(origin)) {
                        throw new Refusal(403, "origin", "The server's management answers its own pages alone.");
                    }

                    if (request.headers[MANAGE_HEADER] !== MANAGE_VALUE) {
                        throw new Refusal(403, "csrf", "Management calls come from the management page itself.");
                    }
                }

                const body = method === "GET" ? {} : flags.raw ? await bytesOf(request, flags.raw) : await bodyOf(request, flags.body);
                const answered = await handle(request, body, matched);

                if (answered instanceof Download) {
                    response.writeHead(200, {
                        "Content-Type": answered.type,
                        "Content-Length": answered.body.length,
                        "Content-Disposition": `attachment; filename="${answered.name.replace(/"/g, "")}"`,
                        "Cache-Control": "no-store",
                        ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin, Vary: "Origin" } : {}),
                    });
                    response.end(answered.body);

                    return;
                }

                answer(response, 200, answered, { origin: allowedOrigin });

                return;
            }

            throw new Refusal(404, "not-found", "There's nothing here by that name.");
        } catch (error) {
            if (!(error instanceof Refusal)) {
                console.error(error);
                answer(response, 500, { error: "broken", message: "Something went wrong on the server." }, { origin: allowedOrigin });

                return;
            }

            if (error.status === 400 || error.status === 404) {
                policy.on("refused", { why: error.error, address: request.address ?? request.socket.remoteAddress });
            }

            answer(response, error.status, { error: error.error, message: error.message, ...error.extra }, { origin: allowedOrigin });
        }
    };
}
