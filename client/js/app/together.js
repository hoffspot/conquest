// Playing together in the browser (docs/WAR.md M11): a world opened to others, or another's
// joined, through a world server's broker (point to point, or relayed by it: app/peer.js), or
// the old relay (server/relay.js, kept for one release); or a world on a world server entered, by
// its play socket (server/play.js: app/servers.js). What's said over it, and what it means, is
// core/netplay.js's; this only carries it.
//
//   const world = await openWorld(game, { broker });          // { code, hosting, close() }
//   const joined = await joinWorld({ code, character, broker }); // { joining, close() }

import { characterFrom, Hosting, Joining, NETCODES } from "../core/netplay.js";
import { Viewing } from "../core/viewing.js";
import { t } from "../core/words.js";
import { BROKER_ERRORS, BrokerHost, BrokerJoin, frameOf, frameText, reachability, Unsent } from "./peer.js";

export { lockstepNotice, NET_KICKS, NET_REFUSALS, queuedWords, versionWords } from "../core/netplay.js";

/** How long to wait for the relay to answer (ms). */
const RELAY_TIMEOUT = 8000;

/**
 * How long one joining waits for the host to say how its world's played (ms), before asking again
 * (HOW_ASKS), and at last taking it for lockstep: a host from before worlds could be played another way says nothing.
 */
export const HOW_WAIT = 2500;

/**
 * How many times it's asked, HOW_WAIT apart, before a host that's said nothing is taken for one of
 * those. A host's device that's busy (making its own world, or drawing it slowly) can be longer
 * than one wait in answering: taken at once for lockstep, whoever was joining asked to come as a
 * world played by views doesn't allow, and was told to reload for a newer version.
 */
export const HOW_ASKS = 8;

/**
 * How the world at a link's other end is played (NETCODES), asked of its host before hello
 * (core/netplay.js `how`, `played`): what it says, or lockstep if it's asked `asks` times, `wait`
 * ms apart, and says nothing, or if it names a way this game doesn't know. Nothing else is heard
 * on the link meanwhile.
 */
export function playedHow(link, wait = HOW_WAIT, asks = HOW_ASKS) {
    return new Promise((resolve) => {
        const heard = link.onData;
        const done = (netcode) => {
            clearInterval(timer);
            link.onData = heard;
            resolve(NETCODES.includes(netcode) ? netcode : "lockstep");
        };
        const ask = () => link.data(JSON.stringify({ kind: "how" }));
        let asked = 1;
        const timer = setInterval(() => (asked++ < asks ? ask() : done("lockstep")), wait);

        link.onData = (text) => {
            let said = null;

            try {
                said = JSON.parse(text);
            } catch {
                // (Not a word of the game's)
            }

            if (said?.kind === "played") {
                done(said.netcode);
            }
        };
        ask();
    });
}

/**
 * Keeping the link: how often it asks the relay whether it's still there (ms, once it's been
 * answered: an older relay doesn't), and how long an ask can go unanswered before the link's
 * taken for dropped (a link can die without closing: a phone that's moved from Wi-Fi to its mobile
 * network). Dropped, it's made again on a new link (the relay keeps its place a while: RELAY_LIMITS
 * grace), after `first` ms, then twice as long each try up to `most`, each a little more or less
 * (`jitter`, a share, so that everyone dropped at once doesn't come back at once), given up on
 * after `within` ms or when the relay says its place is gone. A page shown again asks at once
 * (`woke`), and an ask then unanswered `woken` ms is taken for a link that died while it was
 * hidden, which a socket needn't have said (generated/multiplayer_scaling_plan.md 3-26).
 */
export const LINK_TIMING = Object.freeze({ ping: 4000, patience: 10000, woken: 2500, first: 500, most: 8000, jitter: 0.25, within: 45000 });

/** The close code of a link given up on to come back on another (server/relay.js RECONNECTING). */
const RECONNECTING = 4000;

/** Why the relay (or a broker) turned a game away: shown to its player. */
export const RELAY_ERRORS = Object.freeze({
    ...BROKER_ERRORS,
    "no-room": t`There's no world open with that code.`,
    full: t`That world's full.`,
    busy: t`Too many worlds are open just now. Try again soon.`,
    away: t`That world's host has lost their link for a moment. Try again soon.`,
    unreachable: t`Couldn't reach the relay that games play together through.`,
});

/**
 * Where the relay is: `?relay=` (a ws:// or wss:// address), else on the server the game came
 * from (its /relay: `npm start` serves both).
 */
export function relayAddress(location = window.location) {
    const given = new URLSearchParams(location.search).get("relay");

    if (given && /^wss?:\/\//.test(given)) {
        return given;
    }

    return `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/relay`;
}

/** A room's code as it's typed: letters only, upper case, four of them. */
export function cleanCode(text) {
    return String(text ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
}

// A WebSocket to the relay (or a world server's play socket, speaking `protocol`) once it's open
// (rejects if it can't be reached in time)
function connect(address, protocol) {
    return new Promise((resolve, reject) => {
        let socket;

        try {
            socket = protocol ? new WebSocket(address, protocol) : new WebSocket(address);
            // (Bytes, where the server speaks them, as a buffer: not a Blob, read a turn later)
            socket.binaryType = "arraybuffer";
        } catch {
            reject(new Error("unreachable"));

            return;
        }

        const timer = setTimeout(() => {
            socket.close();
            reject(new Error("unreachable"));
        }, RELAY_TIMEOUT);

        socket.addEventListener("open", () => {
            clearTimeout(timer);
            resolve(socket);
        });
        socket.addEventListener("error", () => {
            clearTimeout(timer);
            reject(new Error("unreachable"));
        });
    });
}

/**
 * The link to the relay: a WebSocket, what's said over it in the relay's lines (server/relay.js).
 * Hears: onPeer(peer), onFrom(peer, text), onGone(peer), onHere(peers) (who's still in, back
 * after a drop) as a host; onData(text), onClosed(reason) (the host's gone, or the world server's
 * sent this game out, saying why), onAway() and onBack() (the host's link dropped, and back) as one
 * who's joined; onLost() when its own link's dropped, and it's coming back on another; onFound()
 * once it has; onDrop() when it's lost for good.
 *
 * It's a world server's play socket too (`protocol` PLAY_PROTOCOL: server/play.js), whose lines
 * differ only in its place's: prove() (`hi`), enter() (`entered`, after `waiting N`: onWaiting(n)),
 * and `closed REASON`.
 */
export class RelayLink {
    /** A link to the relay at `address` (or a world server's play socket, speaking `protocol`), once it's open (rejects if it can't be reached). */
    static async open(address = relayAddress(), timing = LINK_TIMING, protocol = undefined) {
        return new RelayLink(await connect(address, protocol), address, timing, protocol);
    }

    constructor(socket, address = null, timing = LINK_TIMING, protocol = undefined) {
        this.address = address;
        this.timing = timing;
        this.protocol = protocol;
        this.waiting = null;
        this.closing = false;
        this.lately = new Unsent();

        /** Its place in a room, to take back on a new link: { line (what's said to), code }. */
        this.place = null;

        /**
         * Whether the relay answers pings (an older one doesn't: its link's never judged by them). A
         * world server always has, and its link's judged from the first: one that died in its first
         * few seconds, before a ping had been answered, was never found to be dead, and its game
         * stood still for good.
         */
        this.answers = protocol !== undefined;
        this.pingedAt = null;

        /** When the ping being timed went (ms), to hear how long the relay took to answer it (onRtt). */
        this.timedAt = null;
        this.tickedAt = 0;
        this.heartbeat = null;
        this.reconnecting = false;
        this.retryTimer = null;

        this.onPeer = () => {};
        this.onFrom = () => {};
        this.onGone = () => {};
        this.onHere = () => {};
        this.onData = () => {};
        this.onClosed = () => {};
        this.onAway = () => {};
        this.onBack = () => {};
        this.onLost = () => {};
        this.onFound = () => {};
        this.onDrop = () => {};

        /** Told its place in the queue (1 first) while a world server's world waits its turn to run. */
        this.onWaiting = () => {};

        /** Told how long the relay took to answer a ping (ms): the round trip over this game's own link. */
        this.onRtt = () => {};

        /** Told a message of bytes (an ArrayBuffer), where the server speaks them (servers.js PLAY_BINARY). */
        this.onBinary = () => {};

        this.#attach(socket);
    }

    #attach(socket) {
        this.socket = socket;

        socket.addEventListener("message", ({ data }) => {
            if (this.socket !== socket) {
                return;
            }

            // (Bytes: as they are; anything else is a line, as ever)
            if (data instanceof ArrayBuffer) {
                this.onBinary(data);
            } else {
                this.#hear(String(data));
            }
        });
        socket.addEventListener("close", ({ code }) => {
            if (this.socket !== socket) {
                return;
            }

            this.waiting?.reject(new Error("unreachable"));
            this.waiting = null;

            // (Closed by the relay on purpose, or never given a place: gone; else, dropped)
            if (this.closing) {
                return;
            }

            if (this.place && code !== 1000 && !this.reconnecting) {
                this.#lost();
            } else if (!this.reconnecting) {
                this.#drop();
            }
        });
    }

    #hear(text) {
        const at = text.indexOf("\n");
        const [line, rest] = at < 0 ? [text, ""] : [text.slice(0, at), text.slice(at + 1)];
        const [what, about, token] = line.split(" ");

        // (Anything heard: the link's still there)
        this.pingedAt = null;

        switch (what) {
            case "hosting":
                this.place = token ? { line: `rehost ${about} ${token}`, code: about } : null;
                this.waiting?.resolve(about);
                this.waiting = null;
                break;
            case "joined":
                this.place = token ? { line: `rejoin ${this.code} ${about} ${token}`, code: this.code } : null;
                this.waiting?.resolve(about);
                this.waiting = null;
                break;
            case "entered":
                this.place = token ? { line: `reenter ${this.code} ${about} ${token}`, code: this.code } : null;
                this.waiting?.resolve(about);
                this.waiting = null;
                break;
            case "hi":
                this.waiting?.resolve(line.split(" ").slice(1));
                this.waiting = null;
                break;
            case "waiting":
                this.onWaiting(Number(about));
                break;
            case "error":
                this.waiting?.reject(new Error(about));
                this.waiting = null;
                break;
            case "pong":
                this.answers = true;

                if (this.timedAt !== null) {
                    this.onRtt(performance.now() - this.timedAt);
                    this.timedAt = null;
                }

                break;
            case "peer":
                this.onPeer(about);
                break;
            case "from":
                this.onFrom(about, rest);
                break;
            case "gone":
                this.onGone(about);
                break;
            case "here":
                this.onHere(line.split(" ").slice(1));
                break;
            case "data":
                this.onData(rest);
                break;
            case "away":
                this.onAway();
                break;
            case "back":
                this.onBack();
                break;
            case "closed":
                // (A world server's refusal of what it was asked is the ask's answer: coming back
                // on a new link, `gone` gives the place up, as the relay's `error gone` does)
                if (this.waiting) {
                    if (!this.reconnecting) {
                        this.closing = true;
                        this.#stopBeating();
                    }

                    this.waiting.reject(new Error(about ?? "closed"));
                    this.waiting = null;
                } else {
                    this.closing = true;
                    this.#stopBeating();
                    this.onClosed(about ?? null);
                }

                break;
            default:
                break;
        }
    }

    // Say something, and wait for the relay's answer
    #ask(line) {
        return new Promise((resolve, reject) => {
            this.waiting = { resolve, reject };
            this.socket.send(line);
        });
    }

    /** Open a room: resolves with its code. */
    async host() {
        const code = await this.#ask("host");

        this.#beat();

        return code;
    }

    /**
     * A world server's proof of who it is, for `nonce` (core/identity.js newNonce): resolves with
     * [id, publicKey, signature], for core/identity.js verifyIdentity to check.
     */
    prove(nonce) {
        return this.#ask(`hi ${nonce}`);
    }

    /**
     * Into a world on a world server, by a session its /api/v1/enter gave: resolves with this
     * game's name in it (onWaiting(n) meanwhile, while it waits its turn to run); rejects with the
     * reason it's refused (server/play.js: key-revoked, banned, full, too-many, newer, broken...).
     */
    async enter(world, session) {
        this.code = world;

        const peer = await this.#ask(`enter ${world} ${session}`);

        this.#beat();

        return peer;
    }

    /** Join the room with a code: resolves with this one's name in it (rejects: "no-room", "full", "away"). */
    async join(code) {
        this.code = code;

        const peer = await this.#ask(`join ${code}`);

        this.#beat();

        return peer;
    }

    // Asking every so often whether the link's still there (answered: pong, or anything at all);
    // an ask unanswered too long, dropped (a page that's been asleep given a fresh ask first)
    #beat() {
        this.#stopBeating();
        this.tickedAt = Date.now();
        this.heartbeat = setInterval(() => {
            const now = Date.now();
            const slept = now - this.tickedAt > this.timing.patience;

            this.tickedAt = now;

            if (this.pingedAt !== null && !slept && this.answers && now - this.pingedAt > this.timing.patience) {
                this.#lost();
            } else if (this.pingedAt === null || slept) {
                this.pingedAt = now;
                this.#ping();
            }
        }, this.timing.ping);
    }

    /**
     * The page is shown again: the link's asked whether it's still there at once, and taken for
     * dropped if that's not answered within `woken`: a socket can die while a page is hidden
     * and say nothing of it, and waiting out the usual patience was a quarter of a minute of a
     * world standing still. Nothing's done for a link being made again already, or one that's
     * never answered an ask (an older relay).
     */
    woke() {
        if (!this.socket || this.reconnecting || this.closing || !this.answers) {
            return;
        }

        const asked = Date.now();

        this.pingedAt = asked;
        this.tickedAt = asked;
        this.#ping();
        clearTimeout(this.wakeful);
        this.wakeful = setTimeout(() => {
            if (this.pingedAt === asked && this.socket && !this.reconnecting && !this.closing) {
                this.#lost();
            }
        }, this.timing.woken);
    }

    // A ping, timed if none is being (its answer heard by onRtt; one unanswered too long, given up on)
    #ping() {
        if (!this.#timing()) {
            this.timedAt = performance.now();
        }

        this.#send("ping");
    }

    #timing() {
        return this.timedAt !== null && performance.now() - this.timedAt < this.timing.patience;
    }

    /** Time a round trip to the relay now (heard by onRtt), unless one's being timed already. */
    measure() {
        if (this.socket && !this.reconnecting && !this.#timing()) {
            this.#ping();
        }
    }

    #stopBeating() {
        clearTimeout(this.wakeful);
        clearInterval(this.heartbeat);
        this.heartbeat = null;
        this.pingedAt = null;
        this.timedAt = null;
    }

    // The link's dropped: its place taken back on a new one, trying again and again, less often
    #lost() {
        if (this.reconnecting || this.closing) {
            return;
        }

        this.reconnecting = true;
        this.#stopBeating();

        const old = this.socket;

        this.socket = null;

        try {
            old?.close(RECONNECTING);
        } catch {
            // (Already closed)
        }

        this.onLost();
        this.#retry(0, Date.now() + this.timing.within);
    }

    #retry(tries, until) {
        const { first, most, jitter } = this.timing;
        const wait = Math.min(most, first * 2 ** tries) * (1 + jitter * (2 * Math.random() - 1));

        if (Date.now() + wait > until) {
            this.#drop();

            return;
        }

        this.retryTimer = setTimeout(async () => {
            try {
                const socket = await connect(this.address, this.protocol);

                if (this.closing) {
                    socket.close();

                    return;
                }

                this.#attach(socket);
                await this.#ask(this.place.line);
                this.reconnecting = false;
                this.#beat();
                this.onFound();
            } catch (error) {
                if (this.closing) {
                    return;
                }

                if (error.message === "gone") {
                    this.#drop();
                } else {
                    this.#retry(tries + 1, until);
                }
            }
        }, wait);
    }

    // Lost for good
    #drop() {
        if (this.closing) {
            return;
        }

        this.closing = true;
        this.reconnecting = false;
        this.#stopBeating();
        clearTimeout(this.retryTimer);

        try {
            this.socket?.close();
        } catch {
            // (Already closed)
        }

        this.onDrop();
    }

    /** As a host: say something to one who's joined. */
    to(peer, text) {
        this.#send(`to ${peer}\n${text}`);
    }

    /** As a host: how many bytes said a step ago or more still wait to go to the relay, whoever they're for (app/peer.js Unsent). */
    unsent() {
        return this.lately.left(this.socket?.bufferedAmount ?? 0);
    }

    /** As a host: put one who's joined out. */
    kick(peer) {
        this.#send(`kick ${peer}`);
    }

    /** As one who's joined: say something to the host. */
    data(text) {
        this.#send(`data\n${text}`);
    }

    /** To a world server that's said it takes them: how the game runs for this player (app/beacon.js), as text. */
    beacon(text) {
        this.#send(`beacon\n${text}`);
    }

    #send(text) {
        if (this.socket?.readyState === WebSocket.OPEN) {
            this.lately.said(text.length);
            this.socket.send(text);
        }
    }

    /** Which protocol the server answered with, of those offered ("" till it's open, or with none). */
    get spoken() {
        return this.socket?.protocol ?? "";
    }

    /** Send a message of bytes (an ArrayBuffer or a typed array), where the server speaks them: nothing's sent otherwise. */
    sendBinary(bytes) {
        if (this.socket?.readyState === WebSocket.OPEN && this.spoken === "pellagos.play.2") {
            this.socket.send(bytes);
        }
    }

    close() {
        this.closing = true;
        this.#stopBeating();
        clearTimeout(this.retryTimer);
        this.socket?.close();
    }
}

// The peer links' options a broker's given with (its RTC and timing, for the tests)
const peerOptions = ({ RTC, timing }) => ({ ...(RTC !== undefined ? { RTC } : {}), ...(timing ? { timing } : {}) });

/**
 * Open a game's world to others (its host being this game's): resolves with { code (for others
 * to join by), hosting (core/netplay.js), link (the RelayLink, or BrokerHost), close() (closed to
 * others again), reclaimed (whether it's under the code it had before), keepVisitors() (each in it
 * remembered as they are now, as `visitors` leave() hears them) }. Through `broker` ({
 * address (app/peer.js brokerOf), listing: { name, people, most, net, listed }, reclaim: { id,
 * token } (the listing it had, before its page was started again: taken back if the broker's kept
 * it, those in it before sent to come in again; else a new code), and for the tests RTC, timing })
 * if it's given, else the relay at `address`. Hears onChange() when
 * someone comes or goes; onLink("lost") when its link's dropped and it's coming back on another,
 * onLink(null) once it has (everyone sent the world again); and onDrop() if the link's lost for good.
 * `visitors` ({ arrive, leave }), if it's given: each who comes in taken as arrive(brought) gives
 * them (who they are and what they carry, as netplay.js characterFrom brings them, with what the
 * world remembers of them: save.js visitorOf), and leave(character) told as each goes, with where
 * and how they were (to remember them: save.js keepVisitor).
 */
export async function openWorld(game, { address = null, broker = null, netcode = "lockstep", onChange = () => {}, onLink = () => {}, onDrop = () => {}, timing = LINK_TIMING, visitors = null } = {}) {
    let link;
    let code;
    let reclaimed = false;

    if (broker) {
        const { listed = false, ...listing } = broker.listing;

        link = await BrokerHost.open(broker.address, peerOptions(broker));
        link.playersNow = () => 1 + (game.others?.().length ?? 0);

        try {
            // (Whether it can be reached, from here and from its own network: the listing rule's)
            const reach = await reachability({ ice: link.ice, ...peerOptions(broker) });

            const announcement = { ...listing, netcode, players: link.playersNow(), visibility: listed ? "listed" : "code", ...reach, temporary: /iPhone|iPad/.test(globalThis.navigator?.userAgent ?? "") };

            code = broker.reclaim ? await link.reclaim(broker.reclaim.id, broker.reclaim.token, announcement).catch(() => null) : null;
            reclaimed = code !== null;
            code ??= await link.host(announcement);
        } catch (error) {
            link.close();
            throw error;
        }
    } else {
        link = await RelayLink.open(address ?? relayAddress(), timing);
        code = await link.host();
    }

    // (With a clock: what one who's joined may ask of this game's thread is bounded, core/netplay.js HEARD)
    // (A world played by views, `netcode` replicated: each who joins sent frames of what's near
    // their hero and no copy of the world, core/viewfeed.js. As bytes where the link carries
    // them, a channel's; as text where it doesn't, a relay's. The host plays its own copy as ever)
    const replicated = netcode === "replicated";
    const hosting = new Hosting(game.host, {
        send: (peer, text) => link.to(peer, text),
        clock: () => performance.now(),
        ...(replicated ? { sendBinary: (peer, bytes) => (link.toBytes ? link.toBytes(peer, bytes) : link.to(peer, frameText(bytes))), unsent: (peer) => link.unsent(peer) } : {}),
    });

    if (replicated) {
        hosting.session.netcode = "replicated";
        hosting.views.mode = "on";
    }

    hosting.onJoin = () => onChange();
    hosting.onLeave = (id, peer, character) => {
        if (character) {
            visitors?.leave(character);
        }

        onChange();
    };

    if (visitors) {
        hosting.characterOf = (peer, character) => {
            const brought = characterFrom(character);

            return brought && visitors.arrive(brought);
        };
    }
    // (One sent out, told why: their place at the relay closed after it)
    hosting.onKick = (peer) => link.kick(peer);
    hosting.onChat = (line) => game.chatHeard(line);
    hosting.onNannied = (told) => game.nanniedHeard(told);
    link.onFrom = (peer, text) => hosting.hear(peer, text);
    link.onGone = (peer) => hosting.gone(peer);
    link.onHere = (peers) => hosting.still(peers);
    link.onLost = () => onLink("lost");
    link.onFound = () => {
        hosting.resync();
        onLink(null);
    };
    link.onDrop = () => {
        game.hosting = null;
        hosting.stop();
        onDrop();
    };
    game.hosting = hosting;

    return {
        code,
        hosting,
        link,
        netcode: replicated ? "replicated" : "lockstep",
        reclaimed,
        close() {
            game.hosting = null;
            hosting.stop();
            link.close();
        },
        // (Everyone in it now remembered as they are, as if they'd gone: whenever the host's own
        // place is kept, so what they've done here, their company with it, isn't lost should its
        // page close without their leaving: save.js keepVisitor)
        keepVisitors() {
            for (const character of visitors ? hosting.present() : []) {
                visitors.leave(character);
            }
        },
    };
}

/**
 * Join the world open with `code`, as a character (as Host.join takes it): resolves once the
 * relay's let it in (or, through `broker`, { address, RTC, timing }, once it's linked to the host, point
 * to point or relayed), with { joining (core/netplay.js: its onWelcome, onState and onRefused to be
 * heard), link (the RelayLink, or BrokerJoin), close() }. Hears onClosed() if the host closes the
 * world; onLink("lost") when its link's dropped and it's coming back on another, onLink("away")
 * when the host's has, onLink(null) once all's well again (the world asked for again); and
 * onDrop() if the link's lost for good. Tells onStage("find") once the server's reached, the world
 * still to be found by its code (app/rejoin.js REJOIN_STAGES). `make`, if it's given, makes what
 * plays the world in a game's place, from { netcode, send }.
 */
export async function joinWorld({ code, character, address = null, broker = null, make = null, onStage = () => {}, onClosed = () => {}, onLink = () => {}, onDrop = () => {}, timing = LINK_TIMING }) {
    const link = broker ? await BrokerJoin.open(broker.address, peerOptions(broker)) : await RelayLink.open(address ?? relayAddress(), timing);

    // (The server reached: the world to be found by its code, and linked to)
    onStage("find");

    try {
        await link.join(cleanCode(code));
    } catch (error) {
        link.close();
        throw error;
    }

    // (How it's played, asked of its host: by views, a link that holds no copy of the world)
    const netcode = await playedHow(link, timing.how ?? HOW_WAIT);
    // (Or whatever's to play it in a game's place, `make`'s: a soak's bot, given how it's played
    // and how to say things to the host; it hears as a link does: hello, hear, frame)
    const joining = make ? make({ netcode, send: (text) => link.data(text) }) : new (netcode === "replicated" ? Viewing : Joining)({ send: (text) => link.data(text), clock: () => performance.now() });

    // (A view's frame: bytes on a channel, text through a relay)
    link.onData = (text) => {
        const bytes = frameOf(text);

        if (bytes) {
            joining.frame(bytes);
        } else {
            joining.hear(text);
        }
    };
    link.onBinary = (bytes) => joining.frame(new Uint8Array(bytes));
    link.onClosed = onClosed;
    link.onAway = () => onLink("away");
    link.onBack = () => onLink(null);
    link.onLost = () => onLink("lost");
    link.onFound = () => {
        joining.resync?.();
        onLink(null);
    };
    link.onDrop = onDrop;
    joining.hello(character);

    return { joining, link, netcode, close: () => link.close() };
}
