// The world server's play socket (generated/world_server_plan.md §12.2): a WebSocket at PLAY_PATH,
// subprotocol PLAY_PROTOCOL, framed as the relay's are (relay.js Socket: a first line, then what's
// carried), so a game's link to it works as its link to the relay does (heartbeat, backoff, grace).
//
//   game -> server   "hi NONCE"                  prove who you are  -> "hi ID PUBLIC-KEY SIGNATURE"
//                    "enter WORLD SESSION"       into a world (a session from /api/v1/enter)
//                                                -> "waiting N" while it waits its turn (N: its place),
//                                                   then "entered PEER TOKEN"; or "closed REASON"
//                    "reenter WORLD PEER TOKEN"  back on a new link  -> "entered PEER TOKEN" (or "closed gone")
//                    "data\n..."                 to the world (core/netplay.js: hello, command...)
//                    "ping"                      still there?  -> "pong"
//                    "beacon\n{...}"             how the game runs for them, once a minute (beacons.js), only
//                                                to a server whose /enter said it takes them (`beacons`)
//   server -> game   "data\n..."                 from the world (welcome, ops, state, paused...)
//                    "closed REASON"             out, and why: kicked, afk, flood (saying too much for too long), elsewhere (their character
//                                                taken over on another device), banned, key-revoked,
//                                                world-deleted, server-stopping, server-restarting (it's
//                                                to start again: their game comes back by itself), or a refusal
//
// A socket that hasn't entered a world within PLAY_LIMITS.enterWithin is closed. One whose link
// drops (without saying it's leaving, or found dead: silent for PLAY_LIMITS.timeout) keeps its place
// for PLAY_LIMITS.grace, five minutes, its player not present meanwhile (world-worker.js), and can
// take it back with the token it was given; not back by then, it's let go of, its player out of the
// world. Their player coming in again meanwhile, on another device or after a crash, takes their
// character over (core/netplay.js Hosting #takeOver): the place kept for the old link let go.

import { listedCountry, nannyFor, nannySettings } from "./access/nanny.js";
import { keyOf, REPORTS } from "./access/reports.js";
import { channelOf } from "./storage/chatlog.js";
import { createHash } from "node:crypto";
import { connectionOf, guard, Refusal, urlOf } from "./guards.js";
import { prefixOf } from "./access/addresses.js";
import { ANOMALY_WORDS } from "./access/anomalies.js";
import { BEACON, readBeacon } from "./beacons.js";
import { tierOf } from "./access/trust.js";
import { gameRoleOf } from "./access/world.js";
import { Counts, LIMITS, Rate, Sustained } from "./access/limits.js";
import { hashOf, newToken, sameHash } from "./access/tokens.js";
import { DEFLATE_ACCEPTED, deflateOffered, RECONNECTING, Socket } from "./relay.js";

/** Where on the server the play socket is, and the subprotocol it speaks. */
export const PLAY_PATH = "/play";
export const PLAY_PROTOCOL = "pellagos.play.1";

/**
 * The play socket that speaks bytes as well (generated/multiplayer_scaling_plan.md 3-12): all of
 * PLAY_PROTOCOL's, and messages of bytes either way (relay.js sendBinary, onBinary), for the
 * frames a replicated world will send. A game that offers it is answered with it; one that
 * offers only PLAY_PROTOCOL plays as ever. Till there are frames, the one message of bytes
 * spoken is the tests' echo: one whose first byte is BINARY.echo comes back as it was sent.
 * A view's frame begins with its VIEW_VERSION (client/js/core/view.js), which is never 0.
 */
export const PLAY_BINARY = "pellagos.play.2";
export const BINARY = Object.freeze({ echo: 0 });

/**
 * Its limits: the longest message from a game (bytes: a world's snapshots only ever go the other
 * way; a character coming in is the longest, as a host takes it: core/netplay.js HEARD), how much may wait to go to one slow to take it, how long to enter a world, how long a
 * dropped link's place is kept, and how often each's asked whether it's still there (and let go
 * if it doesn't answer for `timeout`); `frames`: how much may wait unwritten for a game sent a
 * world's frames before it's let go (bytes: such a game is held back for long before, core/
 * viewfeed.js LAG); all ms but `message`, `backlog` and `frames`.
 */
export const PLAY_LIMITS = Object.freeze({ message: 256 * 1024, backlog: 8 * 1024 * 1024, frames: 256 * 1024, enterWithin: 10000, grace: 300000, ping: 20000, timeout: 60000 });

// The WebSocket handshake's magic (RFC 6455 section 1.3)
const MAGIC = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

// The first line of a message, and what's after it
function split(text) {
    const at = text.indexOf("\n");

    return at < 0 ? [text, ""] : [text.slice(0, at), text.slice(at + 1)];
}

/**
 * The play socket on HTTP servers (`httpServers`: one, or several, as the one port's plain and TLS
 * halves). `server` gives what it needs: { access, registry, identity, and what guards.js asks,
 * metaOf(world) (its world.json, or null) }. `others`: the paths other sockets on the same servers
 * answer (the broker's), left to them. Returns { places, close(), closeWhere(test, reason),
 * send(world, peer, text), kicked(world, peer, reason) }, and what it counts for the server's
 * metrics (server-metrics.js reads them when it's asked): `sockets` (those open), `closed` (how
 * many it's sent out or refused, by why) and `traffic` (by world: { messages, bytes, wire } sent
 * to its players' games, as each socket counts them, and `received`, bytes heard from them).
 */
export function attachPlay(httpServers, server, { limits = PLAY_LIMITS, clock = Date.now, others = [] } = {}) {
    const { registry, identity } = server;
    const { policy } = server.access;

    /** Those in a world, by `${world} ${peer}`: { world, peer, player, role, via, socket, token, address, from ("home" or "internet"), away }. */
    const places = new Map();
    const sockets = new Set();
    // (A server opened with limits of its own in place of these, world-server.js: only a soak's is)
    const perAddress = new Counts(server.limits?.socketsPerAddress ?? LIMITS.socketsPerAddress);
    const perTicket = new Counts(LIMITS.socketsPerTicket);
    const rate = new Rate(LIMITS.commands, { clock });
    // (The plan's 6B-3: connections by their network too, and those not yet in a world by
    // address and in all; never fewer than a server's own limit for one address, a soak's)
    const perPrefix = new Counts(server.limits?.socketsPerPrefix ?? Math.max(LIMITS.socketsPerPrefix, perAddress.most));
    const waiting = new Counts(server.limits?.waitingPerAddress ?? Math.max(LIMITS.waitingPerAddress, server.limits?.socketsPerAddress ?? 0));
    const mostWaiting = server.limits?.socketsWaiting ?? Math.max(LIMITS.socketsWaiting, server.limits?.socketsPerAddress ?? 0);
    const flooding = new Sustained(LIMITS.flood, LIMITS.floodWindow, { clock });
    /** How many times a player's said too much for too long (and been sent out for it, where `floodKicks` is on). */
    const floods = { seen: 0, kicked: 0 };
    let unentered = 0;

    // A socket closed: its address's and its network's count given back
    const gone = (address) => {
        perAddress.give(address);
        perPrefix.give(prefixOf(address));
    };
    const closed = new Map();
    const traffic = new Map();
    let next = 1;

    const placeKey = (world, peer) => `${world} ${peer}`;

    // A world's traffic so far (made at nothing, the first time)
    const trafficOf = (world) => {
        let counted = traffic.get(world);

        if (!counted) {
            counted = { messages: 0, bytes: 0, wire: 0, received: 0 };
            traffic.set(world, counted);
        }

        return counted;
    };

    // Out of the world for good: the world told, the place let go
    const leave = (place) => {
        clearTimeout(place.away);

        if (places.get(placeKey(place.world, place.peer)) !== place) {
            return;
        }

        places.delete(placeKey(place.world, place.peer));

        // (How long they played, on the server's own record of them: storage/players.js)
        if (place.identity) {
            server.access.players?.played(place.identity, (clock() - place.entered) / 60000);
        }
        perTicket.give(`${place.world} ${place.player}`);
        rate.forget(place);
        flooding.forget(place);
        registry.entries.get(place.world)?.thread?.leave(place.peer);
        policy.on("left", { world: place.world, player: place.player });
    };

    // Sent out (or refused), saying why
    const shut = (socket, reason) => {
        closed.set(reason, (closed.get(reason) ?? 0) + 1);
        socket.send(`closed ${reason}`);
        socket.close(1000);
    };

    // One who's said too much for too long (`kind`: what tipped it; "message", anything at all,
    // counted here; a world's own kinds, core/netplay.js FLOOD). Counted; and, where the
    // server's `floodKicks` is on, sent out with a line in the audit log. Returns whether they were
    const flooded = (place, kind) => {
        floods.seen++;

        if (server.settings?.get("floodKicks") !== true) {
            return false;
        }

        floods.kicked++;
        server.audit?.add({
            by: "the server",
            action: "flood",
            target: { identity: place.identity ?? null, world: place.world, player: place.player, name: (place.identity && server.access.players?.get(place.identity)?.name) || "" },
            reason: `Sent out for flooding: far more of what a game says (${String(kind).replace(/[^a-z]/g, "")}) than a game sends, for ten seconds`,
        });
        leave(place);
        shut(place.socket, "flood");

        return true;
    };

    // A place's socket: what it says goes to the world; dropped, its place kept a while
    const playing = (place) => {
        const { socket } = place;
        const thread = registry.entries.get(place.world)?.thread;
        const counted = trafficOf(place.world);

        socket.onMessage = (text) => {
            const [line, rest] = split(text);

            if (line === "data") {
                counted.received += Buffer.byteLength(text);

                if (rate.allow(place)) {
                    thread?.data(place.peer, rest);
                } else if (flooding.strike(place)) {
                    flooded(place, "message");
                }
            } else if (line === "ping") {
                socket.send("pong");
            } else if (line === "beacon") {
                // (How the game runs for them, the last minute: folded into the server's numbers
                // and nothing kept of who sent it. One too soon after the last, one that isn't a
                // beacon, or any with the setting off, is let go of unread: beacons.js)
                const now = clock();

                counted.received += Buffer.byteLength(text);

                if (server.settings?.get("clientBeacons") === true && now - (place.beaconAt ?? -Infinity) >= BEACON.leastMs) {
                    const beacon = readBeacon(rest);

                    if (beacon) {
                        place.beaconAt = now;
                        server.metrics?.beacon(beacon);
                    }
                }
            } else {
                policy.on("refused", { why: "bad-request", address: place.address });
                socket.close(1008);
            }
        };
        // (Bytes, where they're spoken: the tests' echo, and nothing else yet)
        socket.onBinary = (bytes) => {
            counted.received += bytes.length;

            if (bytes[0] !== BINARY.echo) {
                policy.on("refused", { why: "bad-request", address: place.address });
                socket.close(1008);
            } else if (rate.allow(place)) {
                socket.sendBinary(bytes);
            } else if (flooding.strike(place)) {
                flooded(place, "message");
            }
        };
        socket.onClose = () => {
            sockets.delete(socket);
            gone(place.address);

            if (places.get(placeKey(place.world, place.peer)) !== place || place.socket !== socket) {
                return;
            }

            if (socket.left) {
                leave(place);

                return;
            }

            thread?.drop(place.peer);
            place.away = setTimeout(() => leave(place), limits.grace);
            place.away.unref?.();
        };
    };

    // Into a world, by a session: let in (waiting its turn if it must), given a place
    const isPublic = (world) => server.metaOf(world)?.settings?.public === true;

    // What's kept with a player themselves (storage/players.js; the plan's 6B-5), for one come in
    // by their own identity: whether whoever runs the server has muted them, and whom they've
    // blocked, as the player ids of those in the same world now
    // (Or its owner or a moderator has, in this world alone: access/world.js mute, the plan's 6B-15)
    const silencedOf = (place) => (Boolean(place.identity) && server.access.players?.isMuted(place.identity, clock()) === true) || server.access.world(place.world)?.isMuted(place.player, new Date(clock())) === true;
    // Whether they're too new to the server to trade with another player yet: in a public world
    // alone, by its record of them and any report upheld of them (access/trust.js; the plan's 6B-9)
    const freshOf = (place) => isPublic(place.world) && Boolean(place.identity) && tierOf(server.access.players?.get(place.identity), { upheld: server.playerReports?.upheldAt(place.identity) ?? null, now: clock() }) === "new";
    const blocksOf = (place) => {
        const blocked = place.identity ? (server.access.players?.blocksOf(place.identity) ?? []) : [];

        return blocked.length ? [...places.values()].filter((other) => other.world === place.world && other !== place && blocked.includes(keyOf(other))).map((other) => other.player) : [];
    };
    // Each in a world (but `skip`) told again whom they've blocked there and whether they're
    // silenced, where either's changed
    const restand = (world = null, skip = null) => {
        for (const place of places.values()) {
            if ((world !== null && place.world !== world) || place === skip) {
                continue;
            }

            const [silenced, blocks, fresh] = [silencedOf(place), blocksOf(place), freshOf(place)];
            const changed = { ...(silenced !== place.silenced ? { silenced } : {}), ...(blocks.join(" ") !== (place.blocks ?? []).join(" ") ? { blocks } : {}), ...(fresh !== (place.fresh ?? false) ? { fresh } : {}) };

            if (Object.keys(changed).length) {
                Object.assign(place, changed);
                registry.entries.get(place.world)?.thread?.standing(place.peer, changed);
            }
        }
    };

    // Whether one coming into a world from a country's kept to the quick chat's phrases (access/nanny.js)
    // (and why, as they're told in the chat panel: { why, code, threshold })
    // The server's own record of them (`identity`: their player id, storage/players.js) is read
    // for its hold alone, and only while Nanny Mode's on (6B-21): seen from a listed country, the
    // hold's renewed; one that's run out is let go of
    const nannyOf = (world, country, identity = null) => {
        const settings = nannySettings(server.settings);
        const players = server.access.players;
        const now = clock();
        let record = null;

        if (settings.nanny !== "off" && identity && players) {
            if (listedCountry(settings, country)) {
                players.sighted(identity, country, now);
            } else {
                players.lapse(identity, settings.nannyHoldDays, now);
            }

            record = players.get(identity);
        }

        const { on, why, code, threshold } = nannyFor({ country, record, world: { public: server.metaOf(world)?.settings?.public === true }, settings, now });

        return { on, why: on ? { why, code, threshold } : null };
    };

    // Which country a connection's from. A front's own say of it comes first (6B-20: Cloudflare's
    // header), and stands where the front couldn't tell, which is unknown, not a question for the
    // file: Tor's exits have addresses in some country's range. With no front that says, the
    // server's country file (net/geoip.js). Null where it can't be told
    const countryOf = (socket, address) => (socket?.country !== undefined ? socket.country : (server.countries?.country(address) ?? null));

    const enter = async (socket, address, world, session) => {
        const { principal } = policy.identify({ world, session, address, from: socket.from });
        const allowed = policy.allows(principal, "world.enter", { world, meta: server.metaOf(world) });

        // (About to restart, every link just closed: nobody in till it's started again. 6C-3)
        if (server.restarting) {
            shut(socket, "server-restarting");

            return;
        }

        // (Public worlds turned off: nobody into one by a session they had from before, either. 6B-13)
        if (isPublic(world) && server.settings?.get("publicWorlds") !== true) {
            shut(socket, "public-off");

            return;
        }

        if (!allowed.yes) {
            policy.on("refused", { why: allowed.why, world, address });
            shut(socket, allowed.why);

            return;
        }

        if (!perTicket.take(`${world} ${principal.player.id}`)) {
            shut(socket, "too-many");

            return;
        }

        // (As many in all its worlds as its setting says, playersAtOnce: LIMITS.players at the most)
        if (places.size >= (server.playersAtOnce ?? server.limits?.players ?? LIMITS.players)) {
            perTicket.give(`${world} ${principal.player.id}`);
            shut(socket, "full");

            return;
        }

        let thread;

        try {
            thread = await registry.enter(world, { onWaiting: (at) => socket.send(`waiting ${at}`) });
        } catch (error) {
            perTicket.give(`${world} ${principal.player.id}`);
            shut(socket, error.name === "NewerDataError" ? "newer" : "broken");

            return;
        }

        if (!socket.open) {
            perTicket.give(`${world} ${principal.player.id}`);

            return;
        }

        const peer = `p${next++}`;
        const token = newToken();
        // (Kept to the quick chat's phrases, by where they connect from: access/nanny.js. Their
        // country by their front's say or the server's country file: countryOf; and by the
        // server's record of them, if they've been seen from a listed country lately: nannyOf)
        const country = countryOf(socket, address);
        const kept = nannyOf(world, country, principal.player.identity ?? null);
        const place = { world, peer, country, nanny: kept.on, nannyWhy: kept.why, player: principal.player.id, role: principal.role, via: principal.via, socket, token: hashOf(token), address, from: socket.from, tunnel: socket.tunnel, away: null, identity: principal.player.identity ?? null, entered: clock() };

        // (Muted by reports of them, till the owner's looked: access/reports.js)
        place.muted = server.playerReports?.isMuted(keyOf(place)) === true;
        // (And what's kept with the player themselves: a moderator's mute, and whom they've blocked: 6B-5)
        place.silenced = silencedOf(place);
        place.fresh = freshOf(place);
        places.set(placeKey(world, peer), place);
        place.blocks = blocksOf(place);
        thread.enter(peer, { player: place.player, role: gameRoleOf(place.role), nanny: place.nanny, why: place.nannyWhy, muted: place.muted, silenced: place.silenced, blocks: place.blocks, fresh: place.fresh });
        // (Whoever's there already may have blocked the one come in)
        restand(world, place);
        playing(place);
        socket.send(`entered ${peer} ${token}`);
    };

    // Back on a new link: the place theirs again
    const reenter = (socket, address, world, peer, token) => {
        const place = places.get(placeKey(world, peer));

        if (!place || !sameHash(hashOf(String(token)), place.token)) {
            policy.on("refused", { why: "gone", world, address });
            shut(socket, "gone");

            return;
        }

        const old = place.socket;

        clearTimeout(place.away);
        place.away = null;
        place.socket = socket;
        place.address = address;
        place.from = socket.from;
        place.tunnel = socket.tunnel;

        if (old !== socket && old.open) {
            old.onMessage = () => {};
            old.onClose = () => {
                sockets.delete(old);
                gone(old.address);
            };
            old.close(RECONNECTING);
        }

        playing(place);

        // (Held back for what waited on the old link: nothing does on this one)
        if (old.backed) {
            old.backed = false;
            old.onDrain = null;
            registry.entries.get(world)?.thread?.waiting?.(peer, 0);
        }

        registry.entries.get(world)?.thread?.back(peer);
        socket.send(`entered ${peer} ${token}`);
    };

    // Someone new: proving the server, then into a world (or back into one)
    const welcome = (socket, address) => {
        const late = setTimeout(() => socket.close(1008), limits.enterWithin);
        let unsettled = true;
        // (Into a world, or gone: no longer one of those waiting to)
        const settled = () => {
            if (unsettled) {
                unsettled = false;
                unentered--;
                waiting.give(address);
            }
        };

        late.unref?.();
        socket.onMessage = (text) => {
            const [line] = split(text);
            const [what, ...rest] = line.split(" ");

            if (what === "hi") {
                const proof = identity.answer(rest[0]);

                if (proof) {
                    socket.send(`hi ${proof.id} ${proof.publicKey} ${proof.signature}`);
                } else {
                    socket.close(1008);
                }
            } else if (what === "enter" && rest.length === 2) {
                clearTimeout(late);
                settled();
                socket.onMessage = () => {};
                enter(socket, address, rest[0], rest[1]);
            } else if (what === "reenter" && rest.length === 3) {
                clearTimeout(late);
                settled();
                reenter(socket, address, ...rest);
            } else if (what === "ping") {
                socket.send("pong");
            } else {
                policy.on("refused", { why: "bad-request", address });
                socket.close(1008);
            }
        };
        socket.onClose = () => {
            clearTimeout(late);
            settled();
            sockets.delete(socket);
            gone(address);
        };
    };

    const upgrade = (request, raw, head) => {
        const refuse = (status, why) => raw.end(`HTTP/1.1 ${status} ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);

        // (Nothing but the play socket and `others` take an upgrade: any other's refused, not left hanging)
        const path = urlOf(request.url)?.pathname;

        if (path !== PLAY_PATH) {
            if (!others.includes(path)) {
                refuse(404, "Not Found");
            }

            return;
        }

        const key = request.headers["sec-websocket-key"];
        const protocols = String(request.headers["sec-websocket-protocol"] ?? "").split(",").map((one) => one.trim());
        let address;
        let from;
        let country;
        let tunnel;

        try {
            ({ address, from, tunnel, country } = guard(connectionOf(request), server));
        } catch (error) {
            if (error instanceof Refusal) {
                policy.on("refused", { why: error.error, address: request.socket.remoteAddress });
                refuse(error.status, error.error);

                return;
            }

            throw error;
        }

        if (String(request.headers.upgrade).toLowerCase() !== "websocket" || !key || !(protocols.includes(PLAY_PROTOCOL) || protocols.includes(PLAY_BINARY))) {
            refuse(400, "Bad Request");

            return;
        }

        // (Too many from one address or one network, or too many that haven't entered a world yet)
        if (perAddress.count(address) >= perAddress.most || perPrefix.count(prefixOf(address)) >= perPrefix.most || waiting.count(address) >= waiting.most || unentered >= mostWaiting) {
            refuse(429, "Too Many");

            return;
        }

        perAddress.take(address);
        perPrefix.take(prefixOf(address));
        waiting.take(address);
        unentered++;

        const accept = createHash("sha1").update(key + MAGIC).digest("base64");
        // (Bytes too, for a game that offers them: PLAY_BINARY)
        const spoken = protocols.includes(PLAY_BINARY) ? PLAY_BINARY : PLAY_PROTOCOL;

        // (Compressed, for a browser that offers it, unless the server's set not to: the world as a
        // player comes in is a sixth the size: server/relay.js DEFLATE)
        const deflate = server.settings?.get("compress") !== false && deflateOffered(request.headers);

        raw.write(["HTTP/1.1 101 Switching Protocols", "Upgrade: websocket", "Connection: Upgrade", `Sec-WebSocket-Accept: ${accept}`, `Sec-WebSocket-Protocol: ${spoken}`, ...(deflate ? [DEFLATE_ACCEPTED] : []), "", ""].join("\r\n"));

        const socket = new Socket(raw, head, { limit: limits.message, backlog: limits.backlog, deflate, binary: spoken === PLAY_BINARY });

        socket.address = address;
        socket.from = from;
        socket.tunnel = tunnel;

        // (Their country as the front says it, where it's one that does: null where it couldn't
        // tell. Left unset anywhere else: guards.js guard)
        if (country !== undefined) {
            socket.country = country;
        }

        sockets.add(socket);
        welcome(socket, address);
    };

    const listeners = [httpServers].flat();

    for (const listener of listeners) {
        listener.on("upgrade", upgrade);
    }

    // Each still there? (Those that don't answer for a while are let go)
    const pinging = setInterval(() => {
        const now = Date.now();

        // (A moderator's mute that's run out: lifted where they stand)
        restand();

        for (const socket of sockets) {
            if (now - socket.heardAt > limits.timeout) {
                socket.close(1001);
            } else {
                socket.ping();
            }
        }
    }, limits.ping);

    pinging.unref?.();

    return {
        places,
        /** Who's kept to the quick chat's phrases worked out again (the server's settings changed, or a world's): each world told of whoever's changed. */
        renanny() {
            for (const place of places.values()) {
                // (Their country looked up again: the country file may have been read since)
                place.country = countryOf(place.socket, place.address);

                const { on, why } = nannyOf(place.world, place.country, place.identity);

                if (on !== place.nanny || JSON.stringify(why) !== JSON.stringify(place.nannyWhy)) {
                    place.nanny = on;
                    place.nannyWhy = why;
                    registry.entries.get(place.world)?.thread?.nanny(place.peer, on, why);
                }
            }
        },
        /** Who's muted by reports of them worked out again (one's just been muted, or a mute lifted): each world told of whoever's changed. */
        remute() {
            for (const place of places.values()) {
                const on = server.playerReports?.isMuted(keyOf(place)) === true;

                if (on !== place.muted) {
                    place.muted = on;
                    registry.entries.get(place.world)?.thread?.muted(place.peer, on);
                }
            }
        },

        /** Whom each has blocked and who's silenced worked out again (a mute given, lifted or run out): each world told of whoever's changed. */
        restand: () => restand(),

        /**
         * A player's game saying they've blocked someone in their world (`about`, their peer), or
         * no longer: kept with the player, if they came in by their own identity (else it's
         * their device's alone, as it always was), and their world told.
         */
        block(world, peer, { about, on } = {}) {
            const [by, subject] = [places.get(placeKey(world, peer)), places.get(placeKey(world, about))];

            if (by?.identity && subject && subject !== by && server.access.players?.block(by.identity, keyOf(subject), on === true)) {
                restand(world);
            }
        },

        /**
         * A line said in a public world (its sayer's peer, the line as core/netplay.js Session
         * tells it, the peers it went to), kept in the chat log: storage/chatlog.js. Nothing's
         * kept of any other world.
         */
        said(world, peer, line, to = []) {
            const from = places.get(placeKey(world, peer));

            if (!from || !isPublic(world) || typeof line?.text !== "string") {
                return;
            }

            server.chat?.add(world, { from: from.player, identity: from.identity, name: line.name, channel: channelOf(line), text: line.text, quick: line.quick ?? null, to: to.map((one) => places.get(placeKey(world, one))?.player).filter(Boolean) });
        },

        /**
         * A report made in a public world (the reporter's peer; `about`, the peer of whom; why,
         * their heroes' names and where each stood): kept with the lines between them (access/
         * reports.js), the reporter's game answered, and whoever it muted muted where they are.
         */
        report(world, peer, { about, why, names = {}, places: where = {} } = {}) {
            const thread = registry.entries.get(world)?.thread;
            const [by, subject] = [places.get(placeKey(world, peer)), places.get(placeKey(world, about))];

            if (!by || !server.playerReports || !isPublic(world)) {
                thread?.reported(peer, false, "reportsOff");

                return;
            }

            if (!subject) {
                thread?.reported(peer, false, "reportWho");

                return;
            }

            const made = server.playerReports.make({
                world,
                why,
                by: { player: by.player, identity: by.identity, name: names.by },
                about: { player: subject.player, identity: subject.identity, name: names.about },
                lines: server.chat?.between(world, by.player, subject.player, REPORTS.lines) ?? [],
                places: where,
            });

            thread?.reported(peer, made.ok, made.reason ?? null);

            if (made.ok) {
                server.log?.event("report", { world, player: subject.player, reason: why, by: by.player });
            }

            if (made.muted) {
                this.remute();
                server.log?.event("report.muted", { world, player: subject.player });
            }
        },
        sockets,
        closed,
        traffic,

        /** What a world sends a player's game (its place's socket, if it's linked), counted as its socket counts it. */
        send(world, peer, text) {
            const socket = places.get(placeKey(world, peer))?.socket;

            if (!socket) {
                return;
            }

            const { sent } = socket;
            const { messages, bytes, wire } = sent;

            socket.send(`data\n${text}`);

            const counted = trafficOf(world);

            counted.messages += sent.messages - messages;
            counted.bytes += sent.bytes - bytes;
            counted.wire += sent.wire - wire;
        },

        /** Bytes a world sends a player's game (a frame: PLAY_BINARY), if its socket's linked and speaks them; counted as send's are. */
        sendBinary(world, peer, bytes) {
            const socket = places.get(placeKey(world, peer))?.socket;

            if (!socket?.binary) {
                return;
            }

            // (What waits unwritten from before this, looked at before more's put with it: what
            // was sent a step ago should have gone. Some waiting, the world's told, to send
            // this game nothing till it's gone (core/viewfeed.js LAG; the scaling plan's 3-27),
            // and told again once it has; too much, and the game's let go: it would be shown
            // a world long past)
            const waiting = socket.waiting;

            if (waiting > limits.frames) {
                socket.close(1008);

                return;
            }

            if (waiting > 0 && !socket.backed) {
                const tell = (count) => registry.entries.get(world)?.thread?.waiting?.(peer, count);

                socket.backed = true;
                socket.onDrain = () => {
                    socket.backed = false;
                    socket.onDrain = null;
                    tell(0);
                };
                tell(waiting);
            }

            const { sent } = socket;
            const { messages, bytes: had, wire } = sent;

            socket.sendBinary(bytes);

            const counted = trafficOf(world);

            counted.messages += sent.messages - messages;
            counted.bytes += sent.bytes - had;
            counted.wire += sent.wire - wire;
        },

        /**
         * What a player in a public world's done lately, as its thread counts it (access/
         * anomalies.js; the plan's 6B-14): added to their hour, and a report of them opened the
         * first time a count passes its threshold in it. Only for one in by their own identity.
         * Returns what newly passed.
         */
        tallied(world, peer, counts) {
            const place = places.get(placeKey(world, peer));

            if (!place?.identity || !isPublic(world) || !server.anomalies) {
                return [];
            }

            const name = server.access.players?.get(place.identity)?.name ?? "";
            const passed = server.anomalies.add(place.identity, { world, name }, counts);

            if (passed.length) {
                server.playerReports?.make({
                    world,
                    by: { player: "server", identity: null, name: "The server" },
                    about: { player: place.player, identity: place.identity, name },
                    why: "cheating",
                    note: `Counted this hour: ${passed.map(({ kind, count, most }) => `${ANOMALY_WORDS[kind]} ${count} (more than ${most})`).join("; ")}.`,
                });
            }

            return passed;
        },

        /** A world saying a player's game says too much for too long (the plan's 6B-3): `flooded`, above. Returns whether they were sent out. */
        flooded(world, peer, kind) {
            const place = places.get(placeKey(world, peer));

            return place ? flooded(place, kind) : false;
        },

        /** How many times that's happened, and how many were sent out for it. */
        floods,

        /** A player a world's sent out (afk): their socket closed, saying why. */
        kicked(world, peer, reason) {
            const place = places.get(placeKey(world, peer));

            if (place) {
                leave(place);
                shut(place.socket, reason);
            }
        },

        /** Everyone whose place passes `test` sent out, saying why (`reason`: key-revoked, banned, world-deleted...). Returns how many. */
        closeWhere(test, reason) {
            let count = 0;

            for (const place of [...places.values()]) {
                if (test(place)) {
                    leave(place);
                    shut(place.socket, reason);
                    count++;
                }
            }

            return count;
        },

        close(reason = "server-stopping") {
            clearInterval(pinging);
            for (const listener of listeners) {
                listener.off("upgrade", upgrade);
            }

            for (const place of [...places.values()]) {
                clearTimeout(place.away);
                shut(place.socket, reason);
            }

            places.clear();

            for (const socket of sockets) {
                socket.close(1001);
            }
        },
    };
}
