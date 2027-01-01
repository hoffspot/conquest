// One running world, in a thread of its own (generated/world_server_plan.md §2, §4): made from its
// seed and carried on from its latest save (reopen.js), moved on in the battle's steps by the
// runner (core/runner.js) while anyone's playing in it, its players' games kept up with it
// (core/netplay.js Hosting), what's near them made ahead (ahead.js), and saved as it goes
// (keeper.js). The supervisor (world-thread.js) starts it when someone enters a world that's set
// aside, and ends it (which is the only way to give back Recast's memory) once it's been empty
// a while.
//
// The world's clock (§4) runs only while someone's present: their link open and their game
// finished loading (`ready`). It stops in the step the last present player goes (and the world's
// saved at once). Nothing else stops it while anyone else is in it: no one pauses a world for
// everyone, its owners neither (generated/multiplayer_scaling_plan.md 2-7); its server's keeper can
// stop it, with notice (the "stopping" message below; manage.js stopSoon).
// Alone in it, it stops for its one player while their menu's open, and while their page is hidden
// (if the world's pauseWhenHidden). Those in it while it's stopped are told so, and why
// (Hosting.pause, core/netplay.js PAUSES). A player whose link drops isn't present; their place is
// kept until the supervisor says they've gone.
//
// In a world that keeps its players' heroes (storage/heroes.js), a player's hero comes from the
// disk, not from their game: one of theirs by its slot, or a new one (from the character maker:
// its looks, nothing else), or on their first visit, if the world allows, the hero they bring.
// It plays under the id `<player>.<slot>`, so that if the server stops without its players
// leaving, each can still be put back in their slot when the world's next opened.
//
//   supervisor -> worker   { type: "enter", peer, player, role, nanny, why }   someone come in by a key (nanny: kept
//                                                                  to the quick chat's phrases, access/nanny.js)
//                          { type: "nanny", peer, on, why }        one of them kept to them from now, or not
//                          { type: "data", peer, text }            what their game said
//                          { type: "drop", peer } / "back"         their link dropped, or came back
//                          { type: "leave", peer }                 they've gone
//                          { type: "meta", changes }               its name, description or settings changed
//                          { type: "save", why, id } / "stop"      saved (and, stopping, ended)
//                          { type: "backup", why, id }             saved, then backed up
//   worker -> supervisor   { type: "opened", from, forwarded, ms } / { type: "failed", name, message }
//                          { type: "send", peer, text }            to a player's game
//                          { type: "send", peers, text }           the same to several of them (what's
//                                                                  been done, each step: one word for
//                                                                  them all, not one each)
//                          { type: "close", peer, reason }         sent out of the world (afk)
//                          { type: "state", ... }                  how it is (report), with what it's
//                                                                  counted of itself since it last said
//                                                                  (`metrics`: world-metrics.js; its
//                                                                  late steps since, each with its
//                                                                  parts, among it: `metrics.late`)
//                          { type: "journal", text }               a line this thread put in the world's
//                                                                  journal (a save, a backup, time let
//                                                                  go), for the server's structured log
//                          { type: "saved", id, ok } / "stopped"

import { performance } from "node:perf_hooks";
import { parentPort, Worker, workerData } from "node:worker_threads";
import { salvageKept } from "../client/js/app/character-file.js";
import { copyOf, freshOf, isGuid } from "../client/js/core/guid.js";
import { FeedTap } from "../client/js/core/feedtap.js";
import { count, install } from "../client/js/core/probe.js";
import { Navigation, navigatorOf } from "../client/js/core/navigation.js";
import { characterFrom, Hosting } from "../client/js/core/netplay.js";
import { VIEW_MODES } from "../client/js/core/viewfeed.js";
import { STEP_MS } from "../client/js/core/battle.js";
import { elapsedOf } from "../client/js/core/daytime.js";
import { RUNNER, WorldRunner } from "../client/js/core/runner.js";
import { decode } from "../client/js/core/wire.js";
import { Ahead } from "./ahead.js";
import { Keeper } from "./keeper.js";
import { Ledgering } from "./ledgering.js";
import { supplyIn } from "./supply.js";
import { areaChatFor, openWorld, runsCappedFor } from "./reopen.js";
import { ANOMALY, Tally } from "./access/anomalies.js";
import { WordFilter } from "./access/wordfilter.js";
import { MOST_HEROES } from "./storage/heroes.js";
import { StoredWorld, WORLD_SETTINGS } from "./storage/worlds.js";
import { WorldMetrics } from "./world-metrics.js";
import { installWorkers } from "./workers.js";

/**
 * How long the world's left between looks at most (ms: a look is timed for when its next step is
 * due, or this soon, to make ahead meanwhile: #tick), how often it says how it is, how long a
 * player may take loading before they're taken to be present anyway, and how often at most the
 * world's journal is told it fell behind its clock.
 */
export const WORKER = Object.freeze({ tick: 25, report: 1000, loading: 60000, behindEvery: 60000 });

/**
 * How many of its first frames a loading game played by views is owed, though no one's ready
 * (look): the first says who its hero is, and the next, if that didn't, where they are, which is
 * when the game's made (core/viewing.js #stands). One more to spare.
 */
export const FIRST_FRAMES = 3;

/**
 * At a world's start, the ground of the heroes who were last in it is made ahead as if they were
 * waiting to come in (generated/multiplayer_scaling_plan.md 1-26): for `forMs` after it's opened
 * (as long as a place in the line is held: by then whoever's coming back has said hello, and is
 * among those waiting, or isn't coming), those kept within `within` ms of the last one kept.
 */
export const LAST_IN = Object.freeze({ forMs: 60000, within: 10000 });

const post = (message) => parentPort.postMessage(message);
const clock = () => performance.now();

// A hero's id in a kept world: its player's, and its slot ("K7Q2MXD4RT.2"); and back
const heroId = (player, slot) => `${player}.${slot}`;
const slotOf = (id) => /^([A-Za-z0-9_-]+)\.([1-9])$/.exec(id);

installWorkers();

const started = clock();
// (Kept as the server keeps it: its files, and the server's database beside them if its `storage` setting says so. The server itself copied the files in as it opened the world: store.js)
const stored = await StoredWorld.open(workerData.folder, { storage: workerData.storage ?? null });

// (Each line this thread puts in the world's journal told to the supervisor too, for the server's
// structured log, which scrubs it: log.js)
stored.onJournal = (text) => post({ type: "journal", text });

const kept = stored.meta.heroes === "kept";
let settings = { ...stored.meta.settings };
// The most players it takes at once: its world's setting, and no more than its server's ceiling
// (as it stood when this thread was started: the server's own count of who's in holds whoever
// comes to the ceiling as it stands now, api.js); unless its server was opened with another in
// place of both (world-thread.js: only a soak's is)
const mostPlayers = () => workerData.mostPlayers ?? Math.min(settings.mostPlayers, workerData.ceiling ?? Infinity);
// How many it lets come in at once (its world's setting: a world kept before there was one, the default)
const welcomes = () => settings.welcomes ?? WORLD_SETTINGS.welcomes.default;
let opened;

try {
    opened = await openWorld(stored);
} catch (error) {
    post({ type: "failed", name: error.name, message: error.message });
    await new Promise(() => {});
}

const { host } = opened;
const saving = [];
// Where those last in the world were ([[x, y]...]): whoever the save had in it still, and the
// heroes kept last (LAST_IN)
const lastIn = [];

// What's kept of its heroes ahead of its own save, and put right as it's opened from one, where
// the server's database is on (ledgering.js; the scaling plan's 6D-3 and 6D-4)
const ledgering = new Ledgering(stored);
// (Those the save had in the world, each as it's let them go: kept as it has them, below)
const inWorld = [];

// (Anyone the save had in the world, who never left it, as the server stopped: out of it, and
// their heroes kept where they were; or, visitors, what the world knows of them remembered)
for (const id of [...host.players.keys()]) {
    const place = host.placeOf(id);

    if (place) {
        lastIn.push([place.x, place.y]);
    }
    const vitals = host.vitalsOf(id);
    const character = host.leave(id);
    const [, player, slot] = slotOf(id) ?? [];

    if (kept && player && character) {
        inWorld.push({ player, slot: Number(slot), character: { ...character, place, vitals } });
    } else if (!kept && character) {
        saving.push(stored.visitors.keep(id, { ...character, place, vitals }));
    }
}

// (The heroes kept last, read before those just put out of the world are kept beside them: a
// world set aside with players in it kept them all as it stopped, one its last player left kept
// that one)
if (kept && !lastIn.length) {
    lastIn.push(...(await stored.store.characters.lastPlaces({ within: LAST_IN.within, most: mostPlayers() }).catch(() => [])));
}

await Promise.all(saving);
// (Its heroes put back to how the save it's opened from had them, whatever was kept of them
// since; then those it has in the world kept as it has them)
await ledgering.reopened({ hash: opened.hash, inWorld });

const openedAt = clock();
const runner = new WorldRunner(host, { clock });
// (How often it's saved: the server's saveEvery setting, as it was when this thread began)
const keeper = new Keeper(runner, stored, { every: workerData.saveEvery ?? "turn" });
// What the world had in it as its last save was taken ({ gold, items, heroes }: supply.js), or null before one
let supply = null;

// (Each save marked in the ledger as its text's taken: what's kept before the mark is in it)
keeper.onTake = (text, worldTime) => {
    ledgering.saving(text, worldTime);
    // (And what the world has in it counted, as each save's taken: told with its next report,
    // for the server's count of its supply, supply.js; the scaling plan's 6D-4)
    supply = supplyIn(host);
};
const ahead = new Ahead(host.world, { host, clock });
// The frames made while the world's being stepped (tick), each player's link and then its bytes,
// handed to the supervisor in one word as the steps end ("binaries")
let framing = false;
let framed = [];

function handFrames() {
    framing = false;

    if (framed.length) {
        const frames = framed;

        framed = [];
        parentPort.postMessage({ type: "binaries", frames }, frames.filter((each) => each instanceof ArrayBuffer));
    }
}

// The view feed's own thread, where the server's set for one (feed-worker.js; the scaling plan's
// 4-12): if it stops, so does this one, as for a fault of its own
const feeder = workerData.feedThread === "own" ? new Worker(new URL("./feed-worker.js", import.meta.url)) : null;
let tap = null;

feeder?.unref();
feeder?.on("error", (error) => {
    throw error;
});

// Whoever's been told their view from nothing and is still loading: sent its first frames, the world
// can stop again, if that's all it was going for (look)
function viewSent(peer) {
    const one = peers.get(peer);

    if (one?.owed) {
        one.owed--;
        came ||= !one.owed;
    }
}

const hosting = new Hosting(host, {
    send: (peer, text) => post({ type: "send", peer, text }),
    sendAll: (sent, text) => post({ type: "send", peers: sent, text }),
    // (A view's frame for one player's game: its bytes handed to the supervisor, not copied
    // (world-thread.js "binary"), which sends them on where that game's socket speaks bytes)
    sendBinary: (peer, bytes) => {
        viewSent(peer);

        const buffer = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer;

        // (A step's frames, one for each player, handed over together once it's done: a word
        // to the supervisor for each was a twentieth of this thread's work with a hundred in)
        if (framing) {
            framed.push(peer, buffer);
        } else {
            parentPort.postMessage({ type: "binary", peer, buffer }, [buffer]);
        }
    },
    clock,
    // (Its frames made on a thread of their own, the server's feedThread setting as this thread
    // took it: the feed's tap in the feed's place, saying each step what the feed reads)
    ...(feeder ? { views: (given) => (tap = new FeedTap(given, (message, transfer) => feeder.postMessage(message, transfer))) } : {}),
});

// (How what's told of the world at large and of who's come is paced: the server's feedPace
// setting as this thread took it, core/viewfeed.js PACE; said across to a feed on its own thread)
if (workerData.feedPace === "second") {
    hosting.views.pace = "second";
}

// What the feed's thread says after each step (feed-worker.js): its frames, sent on as the
// feed's own are, but for one made before its player was begun again from nothing and come
// after (their game's been told its view anew, and can't take it), or for one who's gone; what
// the world's side needs of the feed; and what it counted, counted here as the feed's would be
feeder?.on("message", ({ frames, back, counts, took }) => {
    const sent = [];

    for (let k = 0; k < frames.length; k += 3) {
        const id = hosting.session.players.get(frames[k]);

        if (id !== undefined && tap.current(id, frames[k + 1])) {
            sent.push(frames[k], frames[k + 2]);
            viewSent(frames[k]);
        }
    }

    if (sent.length) {
        parentPort.postMessage({ type: "binaries", frames: sent }, sent.filter((each) => each instanceof ArrayBuffer));
    }

    if (back) {
        tap.take(back);
    }

    for (const [name, n] of Object.entries(counts)) {
        count(name, n);
    }

    count("views.apart", Math.round(took * 1000));
});

// How far behind the world the feed's thread may fall (steps): past `say`, the journal's told,
// once till it's caught up; past `most`, a minute of steps waiting to be made frames of and
// more each second, this thread stops as for a fault, and the server opens the world again
const FEED_BEHIND = Object.freeze({ say: 100, most: 1200 });
let feedLate = false;

function feedKept() {
    const behind = tap.answered < 0 ? 0 : tap.flushed - tap.answered;

    if (behind > FEED_BEHIND.most) {
        throw new Error(`The view feed's thread fell ${behind} steps behind the world`);
    }

    if (behind > FEED_BEHIND.say !== feedLate) {
        feedLate = behind > FEED_BEHIND.say;
        post({ type: "journal", text: feedLate ? `The view feed's thread is ${behind} steps behind the world: its frames are late. Fewer players, or the server's feedThread setting back to the world's own thread, would spare it` : "The view feed's thread has caught up with the world" });
    }
}

runner.hosting = hosting;

// What the thread counts of itself (world-metrics.js): each look at the world and its parts, its
// saves, what it hears, its event loop's delay and its collections; and, by its probes, each pass
// of its steps and of what's sent after them (core/probe.js: installed for this thread alone, its
// one world's, and read by nothing in the rules)
const metrics = new WorldMetrics({ clock });

install(metrics.probes);

// The view feed (core/viewfeed.js; the scaling plan's 3-14, 3-21): as the server's `replication`
// setting is. Dark, each player's frames are made and counted beside lockstep, and sent only to
// a game that asks; on, a world set to replicated is played from them. Off, nothing's made: and
// whoever's playing from views is sent out, their world saved as it stands (the kill switch).
// Followed as the setting changes
const replicate = (mode) => {
    hosting.views.mode = VIEW_MODES.includes(mode) ? mode : "off";

    if (hosting.views.mode === "off") {
        for (const peer of [...hosting.session.viewing]) {
            hosting.session.kick(hosting.session.players.get(peer), "replication");
        }
    }
};

// A trade kept as it's made, where the world keeps a ledger (the scaling plan's 6D-3; ledgering.js
// `trade`): a row of what changed hands under a key of its own, and with it both traders' heroes
// as they now are, in one transaction of the server's database, done in the step the trade's
// made in and before anything of that step is told to anyone. Kept whole, or not at all. If it
// can't be kept, the world stops here, in the same step (the thread's ended at once, its journal
// told why first: the host would only refuse the command were this to throw, with the trade made
// and unkept; its server stores the world again and tells whoever was in it), so that what
// nobody's been told of is all that's lost: the world as it last saved has neither half of it.
if (ledgering.kept) {
    host.onSwap = ({ trade, from, to, given }) => {
        const heroes = [];

        for (const id of [from, to]) {
            const [, player, slot] = slotOf(id) ?? [];
            const character = kept && player ? host.keptNow(id) : null;

            if (character) {
                heroes.push({ player, slot: Number(slot), character });
            }
        }

        let done;

        try {
            done = ledgering.trade({ trade, from, to, given, worldTime: host.battle.time, heroes });
        } catch (error) {
            stored.journalNow(`A trade couldn't be kept (${error.message}): the world's stopped here, to be opened again as it last saved.`);
            process.exit(1);
        }

        // (Their files written after, in turn with whatever else is kept: a leaver's hero isn't written under it)
        keeping = keeping.then(() => done.mirrored);
    };
}

// (How the world's played with those who come in, core/netplay.js NETCODES: as its server says
// it's played, world-server.js playedAs, for as long as it's open; else by its own setting)
const played = workerData.netcode ?? settings.netcode ?? "lockstep";

hosting.session.netcode = played;
// (And whether its dungeon runs are capped: only where every game plays the whole world)
host.runsCapped = runsCappedFor({ netcode: played });
// (And its chat's area channel: off in a public world till its typed chat's filtered and can be
// reported, the scaling plan's 2-27, 6B-5 and 6B-6)
hosting.session.areaChat = areaChatFor(settings);

replicate(workerData.replication);

keeper.onSave = (ms, ok) => metrics.saved(ms, ok);
keeper.onTaken = (ms) => metrics.taken(ms);

// (What a step made for itself is told with a late one: the ground's chunks, the navigation's
// tiles baked and the floors' tiles baked, all there have been, read before each step and after)
const ground = host.world.maps.town;
const navigation = navigatorOf(ground);
const stepBegins = () => metrics.late.begin(host.battle.time, ground.chunksMade, navigation.baked, Navigation.floorTiles);

/** Those who've come in, by peer: { player, role, nanny, slot, linked, ready, hidden, held, since, character }. */
const peers = new Map();

// Heroes being kept, one after another
let keeping = Promise.resolve();

hosting.most = mostPlayers();
// (Taking the world for its players held to a share of the thread, and never in a turn's step:
// core/netplay.js WORLDS)
hosting.sparing = true;
// (Only so many coming in at once, each sent the whole world: the rest wait their turn)
hosting.welcomes = welcomes();
// (Each known by the player their ticket proves, theirs taken over only under the same id: never
// another player's by a copy of their character)
hosting.byCharacter = false;
hosting.roleOf = (peer) => peers.get(peer)?.role ?? "player";
// (Who's kept to the quick chat's phrases, as the supervisor says of each as they come in and
// whenever it changes: access/nanny.js, core/netplay.js Session `restricted`)
hosting.restricted = (id) => {
    for (const one of peers.values()) {
        if (one.nanny && hosting.players.get(one.peer) === id) {
            return true;
        }
    }

    return false;
};
// (Blocks and a moderator's mute, kept by the supervisor with each player and said of each as
// they come in and as either changes: the plan's 6B-5; storage/players.js. `blocks`: the players
// they've blocked, by their player ids here; `silenced`: they may say nothing)
const oneOf = (id) => [...peers.values()].find((one) => hosting.players.get(one.peer) === id);

hosting.blocks = (member, from) => {
    const [theirs, sayer] = [oneOf(member), oneOf(from)];

    return Boolean(theirs?.blocks && sayer && theirs.blocks.has(sayer.player));
};
hosting.mayChat = (id) => oneOf(id)?.silenced !== true;
// (Too new to the server to trade with another player yet, as the supervisor says: access/trust.js)
hosting.mayTrade = (id) => oneOf(id)?.fresh !== true;
// (And nobody, where the world's own `trading` setting is off: storage/worlds.js WORLD_SETTINGS)
hosting.tradesOff = settings.trading === false;
hosting.onBlock = (peer, { who, on }) => {
    const about = oneOf(who)?.peer;

    if (about !== undefined) {
        post({ type: "block", peer, about, on });
    }
};
// (Who's muted by reports of them, as the supervisor says: access/reports.js, Session `muted`)
hosting.muted = (id) => [...peers.values()].some((one) => one.muted && hosting.players.get(one.peer) === id);

// Reports of players and the chat log (the scaling plan's 6B-6): in a public world alone. What's
// said is told to the supervisor, which keeps it thirty days (storage/chatlog.js), and a report
// is the supervisor's to make and answer (server/play.js `report`); in any other world nothing
// said leaves this thread, and a report is refused
const peerOf = (id) => [...hosting.players].find(([, player]) => player === id)?.[0];
const whereOf = (id) => {
    const place = host.placeOf(id);

    return place ? { x: Math.round(place.x), y: Math.round(place.y), map: host.battle.actor(id)?.map ?? null } : null;
};
const takesReports = () => settings.public === true;
// (And what's shouted or said to the area there is read first, and a hero's name as they come
// in: access/wordfilter.js, the plan's 6B-8. The server's own words come with the thread)
const words = new WordFilter(workerData.words ?? []);

hosting.filter = (text) => (takesReports() ? words.line(text) : { ok: true, text });

hosting.reports = takesReports();
hosting.onSaid = (line, heard) => {
    const peer = takesReports() ? peerOf(line.from) : undefined;

    if (peer !== undefined) {
        post({ type: "said", peer, line: { name: line.name, text: line.text, ...(line.quick !== undefined ? { quick: line.quick } : {}), shout: line.shout === true, area: line.area === true, squad: line.squad === true, dm: line.dm ?? null }, to: heard.map(peerOf).filter((one) => one !== undefined && one !== peer) });
    }
};
hosting.onReport = (peer, { by, about, why }) => {
    const subject = peerOf(about);

    if (subject === undefined) {
        hosting.reported(peer, false, "reportWho");
    } else {
        post({ type: "report", peer, about: subject, why, names: { by: host.players.get(by)?.hero?.name ?? "", about: host.players.get(about)?.hero?.name ?? "" }, places: { by: whereOf(by), about: whereOf(about) } });
    }
};
// (And why, as each is told alone: the chat panel's notice, core/netplay.js Session tellNannied)
hosting.restrictedWhy = (id) => [...peers.values()].find((one) => one.nanny && hosting.players.get(one.peer) === id)?.why ?? null;
hosting.idOf = (peer) => {
    const one = peers.get(peer);

    return kept ? heroId(one.player, one.slot) : one.player;
};
hosting.characterOf = (peer) => peers.get(peer)?.character ?? null;
// (One waiting to come in let in once the ground they'll stand on is made, ahead.js grounded, the
// world being told each look where they'll stand, tick; but at once while the world's clock is
// stopped, when no step can be held up making it and it's made while they make their copy, as
// ever)
hosting.ground = ([x, y]) => !running || ahead.grounded(x, y);
// (One let in, in their turn: how long they take loading counted from now; and the world looked
// at once it's been sent, in tick or as their hello's heard)
let came = false;

hosting.onJoin = (id, peer) => {
    const one = peers.get(peer);

    if (one) {
        one.since = clock();
    }

    // (One who came in new, as the world's made them now they're in it, with all a hero's made
    // with: what their first keeping is undone to, ledgering.js)
    const [, player, slot] = slotOf(id) ?? [];
    const joined = kept && player && ledgering.fresh.has(`${player}.${slot}`) ? host.keptNow(id) : null;

    if (joined) {
        ledgering.cameIn(player, Number(slot), joined);
    }

    came = true;
};
hosting.onView = (peer) => {
    const one = peers.get(peer);

    if (one && !one.ready) {
        one.owed = FIRST_FRAMES;
        came = true;
    }
};
hosting.onReady = (peer) => {
    peers.get(peer).ready = true;
    look();
};
hosting.onAway = (peer, hidden) => {
    peers.get(peer).hidden = hidden;
    look();
};
// (Their menu open, or shut: the world stopped for them only while they're alone in it, look)
hosting.onHold = (peer, held) => {
    const one = peers.get(peer);

    one.held = held;
    look();
};
// (One sent out, told why: away too long, "afk"; or their character taken over on another device,
// "elsewhere", left in the world as it stands: core/netplay.js Hosting #takeOver)
// (One who's said too much for too long, core/netplay.js FLOOD: the supervisor's to act on)
hosting.onFlood = (peer, kind) => post({ type: "flood", peer, kind });
hosting.onKick = (peer, reason = "afk") => {
    peers.delete(peer);
    post({ type: "close", peer, reason });
    look();
};
// What each player's done since the supervisor was last told (access/anomalies.js; the scaling
// plan's 6B-14): counted only in a public world. Their commands as the world's asked them, what
// fell to them and what changed hands in their trades from each step's events, and their gold
// from how much they hold when it's told
const tally = new Tally();
let talliedAt = clock();
const asked = host.command.bind(host);

host.command = (id, order) => {
    if (takesReports()) {
        tally.count(id, "commands");
    }

    return asked(id, order);
};
runner.onStep = (events) => {
    if (!takesReports()) {
        return;
    }

    for (const event of events) {
        if (event.type === "death" && event.by && host.players.has(event.by)) {
            tally.count(event.by, "kills");
        } else if (event.type === "trade" && event.change === "done" && host.players.has(event.id)) {
            tally.count(event.id, "items", (event.got?.items?.length ?? 0) + (event.gave?.items?.length ?? 0));
        }
    }
};

// (`leaving`: one going now, { id, peer }, who's no longer among those in)
function tellTally(now = clock(), leaving = null) {
    talliedAt = now;

    if (!takesReports()) {
        tally.take();

        return;
    }

    for (const one of peers.values()) {
        const id = hosting.players.get(one.peer);

        if (id) {
            tally.gold(id, host.players.get(id)?.progress?.gold);
        }
    }

    const tallies = tally.take().map(([id, counts]) => ({ peer: leaving?.id === id ? leaving.peer : oneOf(id)?.peer, counts })).filter((one) => one.peer !== undefined);

    if (tallies.length) {
        post({ type: "tally", tallies });
    }
}

hosting.onLeave = (id, peer, character) => {
    // (What they did before they went, told while they can still be told of; then forgotten)
    tellTally(clock(), { id, peer });
    tally.gone(id);

    const [, player, slot] = slotOf(id) ?? [];

    if (kept && player && character) {
        // (Kept as they go: with a row of the ledger, at once, where there's one, so that a world
        // opened from a save made before they left has them as it had them, ledgering.js; a row
        // that can't be written is a hero kept as it always was, and the journal told)
        let done;

        try {
            done = ledgering.left({ player, slot: Number(slot), character, worldTime: host.battle.time });
        } catch (error) {
            stored.journal(`${character.hero?.name} couldn't be kept in the ledger (${error.message}): kept without it.`).catch(() => {});
            done = stored.store.characters.keep(player, character, { slot: Number(slot) });
        }

        keeping = keeping.then(() => done).catch((error) => stored.journal(`Couldn't keep ${character.hero?.name}: ${error.message}`).catch(() => {}));
    } else if (!kept && character) {
        // (A visitor gone: what the world knows of them remembered, for their player, by their
        // character's id, for the next time they come; what they carry went with them)
        keeping = keeping.then(() => stored.visitors.keep(id, character)).catch((error) => stored.journal(`Couldn't remember ${character.hero?.name}: ${error.message}`).catch(() => {}));
    }
};

// A hero kept here, or brought in, as this version of the game plays them (character-file.js
// salvageKept): what it hasn't got left out or put right, and the world's journal told what
async function forward(character, player) {
    try {
        const { character: salvaged, left } = salvageKept(character, { seed: stored.meta.seed });

        if (left.length) {
            await stored.journal(`${salvaged.hero.name} (${player}), brought to this version of the game: ${left.join(" ")}`).catch(() => {});
        }

        return salvaged;
    } catch {
        return character;
    }
}

// What the world takes of a character brought to it: who they are and what they carry (their
// look, their own id, what they've grown into, their gear and gold); what another world knew of
// them stays there, and this one's is its own (docs/SERVER.md, "Visitors")
const carried = (brought) => ({ hero: brought.hero, talks: { memory: {}, knowledge: [] }, explored: {}, progress: brought.progress, standing: {}, followers: [], roll: [] });

// The character a player comes in with (as Hosting.characterOf hands it over), from what their
// hello asked for, by the world's character rule (storage/worlds.js CHARACTER_RULES): visiting,
// theirs as they bring it, with what the world remembers of them from before (by their own id:
// client/js/core/guid.js); else one of their heroes kept here (by its slot), a new one ("new":
// made with their look), or, where the world takes copies, a copy of theirs ("copy": once for each
// character in the whole world, by its own id). Null if it can't be, or { refused } saying why
// ("copied": that character's been copied in already)
async function characterFor(one, { character, hero = "new" }) {
    // (Whoever's just left is kept before anyone's hero is read: one gone and back at once isn't
    // given the hero as it was before they last came in, nor a slot that's about to be taken)
    await keeping;

    // (A public world keeps its players' own heroes, made in it: none brought, none copied in.
    // Its settings can't be otherwise, access/cap.js publicReason; this holds it here too)
    if (takesReports() && (!kept || hero === "copy")) {
        return null;
    }

    if (!kept) {
        const brought = characterFrom(character);

        return brought && { ...carried(brought), ...((await stored.visitors.get(one.player, brought.hero.guid).catch(() => null)) ?? {}) };
    }

    const slots = await stored.store.characters.slotsOf(one.player);

    if (Number.isInteger(hero) && slots.includes(hero)) {
        one.slot = hero;

        return forward(await stored.store.characters.get(one.player, hero), one.player);
    }

    // (One of theirs in the world now, on another device or a link gone dead, not yet kept: theirs
    // to take over as it stands, core/netplay.js Hosting #takeOver)
    const inWorld = Number.isInteger(hero) ? host.players.get(heroId(one.player, hero)) : null;

    if (inWorld) {
        one.slot = hero;

        return { hero: inWorld.hero, progress: {} };
    }

    // (A slot neither kept nor taken by one of theirs in the world now, from another device, not yet kept)
    const playing = [...peers.values()].filter((other) => other !== one && other.player === one.player && other.slot).map((other) => other.slot);
    const free = Array.from({ length: MOST_HEROES }, (_, k) => k + 1).find((slot) => !slots.includes(slot) && !playing.includes(slot));
    const brought = characterFrom(character);

    if (!free || !brought) {
        return null;
    }

    // (A copy of theirs, where the world takes them: as it is, the world's own from now on, with an
    // id of its own and the one it was copied from as its origin; never one copied in already, by
    // anyone, nor one being copied in now)
    if (hero === "copy") {
        const origin = brought.hero.guid;
        const copying = [...peers.values()].some((other) => other !== one && other.origin === origin);

        if (stored.meta.firstHero !== "bring" || !isGuid(origin)) {
            return null;
        }

        if (copying || (await stored.store.characters.origins()).has(origin)) {
            return { refused: "copied" };
        }

        one.slot = free;
        one.origin = origin;

        const copied = await forward({ ...carried(brought), hero: copyOf(brought.hero) }, one.player);

        // (As they came in: what they're put back to, were the first keeping of them undone)
        ledgering.cameIn(one.player, free, copied);

        return copied;
    }

    one.slot = free;

    // (Else new, as the character maker made it, with an id of its own)
    const made = { ...brought, hero: freshOf(brought.hero), talks: { memory: {}, knowledge: [] }, explored: {}, progress: {}, standing: {}, followers: [], roll: [] };

    ledgering.cameIn(one.player, free, made);

    return made;
}

// What a player's game said: its hello answered once their hero's found; the rest to the world
async function heard(peer, text) {
    const one = peers.get(peer);

    if (!one) {
        return;
    }

    let message;

    try {
        message = decode(text);
    } catch {
        return;
    }

    metrics.heard(message?.kind);

    if (message?.kind !== "hello") {
        hosting.hear(peer, text);

        return;
    }

    if (one.asked) {
        return;
    }

    one.asked = true;

    try {
        one.character = await characterFor(one, message);

        // (In a public world, a hero whose name the filter won't have: refused, saying so)
        if (takesReports() && one.character?.hero && !words.nameAllowed(one.character.hero.name)) {
            one.character = { refused: "name" };
        }
    } catch (error) {
        one.character = null;
        await stored.journal(`Couldn't bring a hero in for ${one.player}: ${error.message}`).catch(() => {});
    }

    // (Still here: in, if their hero's found, now or in their turn; else refused, "character")
    if (peers.get(peer) === one) {
        hosting.hear(peer, text);
        one.since = clock();
        came = false;
        look();
    }
}

// ---- The world's clock

let running = false;
let present = 0;
let last = clock();
let reported = 0;

// How long each look at the world took, all of it (ms: its steps, what's sent of them, a save
// begun on a turn of the war, what's made ahead): what a player waits on is the whole of it, not
// the step alone (kept with what else the thread counts of itself: world-metrics.js). And the time
// the world was given and let go of, as it was at the last report and at the last word of it in
// the journal
const { ticks } = metrics;
const behind = { reported: { time: 0, dropped: 0 }, told: -Infinity, untold: 0 };

// The server's about to restart (manage.js drain's end): the world stopped as it stands, whoever's in
let restarting = false;

// Who's present (in, linked, loaded, or loading too long to wait on), whether the world's clock
// runs, and if it doesn't, why: the server's restarting; no one's ready yet; or alone in it, its
// one player's menu is open or their page hidden. With no one ready, it still plays the step or few
// that make the first frames of a game loading (`owed`): played by views, a game's made on those
// and says it's ready only once it's made, and a frame's made only of a step. Each waited on the
// other till WORKER.loading was up, a minute of "Building the world you've joined"
function look() {
    const now = clock();
    const here = [...peers.values()].filter((one) => one.linked && hosting.players.has(one.peer));
    const loaded = here.filter((one) => one.ready || now - one.since > WORKER.loading);
    const alone = here.length === 1 ? loaded[0] : null;
    const why = restarting ? "restarting" : !loaded.length ? (here.some((one) => one.owed) ? null : "waiting") : alone && (alone.held || (settings.pauseWhenHidden && alone.hidden)) ? "alone" : null;
    const runs = why === null;
    const was = present;

    present = loaded.length;
    hosting.pause(why, null);

    if (runs !== running) {
        running = runs;
        last = now;

        // (Stopped as the last who was present went: saved at once)
        if (!runs && was > 0 && present === 0) {
            keeper.save("empty");
        }
    }

    report();
}

// How the world is, for the supervisor (and its management page)
function report() {
    reported = clock();

    const players = [...peers.values()].map(({ peer, player, slot, linked, ready, hidden, nanny }) => {
        const id = hosting.players.get(peer) ?? null;
        const playing = id === null ? null : host.players.get(id);

        return { peer, player, slot, id, name: playing?.hero?.name ?? null, race: playing?.hero?.race ?? null, away: Boolean(playing?.away), linked, ready, hidden, nanny: nanny === true };
    });
    const memory = process.memoryUsage();
    const cpu = process.threadCpuUsage?.() ?? null;
    const made = { chunks: ahead.made, rooms: ahead.rooms };

    post({
        type: "state",
        running,
        present,
        players,
        worldTime: host.battle.time,
        turn: host.war?.turn ?? 0,
        elapsed: elapsedOf(host.war),
        played: keeper.played,
        saved: keeper.saved,
        // (How often it's saved: keeper.js, the server's saveEvery as this thread took it)
        saveEvery: keeper.every,
        // (Where its views are made: the server's feedThread as this thread took it)
        feedThread: feeder ? "own" : "world",
        // (How its summary and arrivals are paced: the server's feedPace as this thread took it)
        feedPace: workerData.feedPace === "second" ? "second" : "frame",
        supply,
        failed: keeper.failed ? { why: keeper.failed.why, message: keeper.failed.error.message } : null,
        steps: runner.times?.toJSON() ?? null,
        // (The whole of each look at the world, its steps among it; and how much of the time it
        // was given since it last said it played: 1, unless it fell behind its clock and let go)
        ticks: ticks.toJSON(),
        pace: runner.time > behind.reported.time ? 1 - (runner.dropped - behind.reported.dropped) / (runner.time - behind.reported.time) : 1,
        dropped: runner.dropped,
        memory: { heap: memory.heapUsed, external: memory.external },
        // (The CPU time this thread has had, µs, user and system: how busy it is, apart from the
        // rest of the machine)
        cpu,
        actors: host.battle.actors.length,
        // (What's been made ahead between steps: chunks, and tiles of buildings' insides)
        made,
        // (What it's counted of itself since it last said: the supervisor adds it up, server-metrics.js)
        metrics: metrics.take({ steps: runner.times, dropped: runner.dropped, cpu, made }),
    });
    behind.reported = { time: runner.time, dropped: runner.dropped };
}

// A look at the world: the steps due played (RUNNER.catchUp at most: then what's been said to it
// is heard before the next), what it's behind by beyond RUNNER.behind let go of and the journal
// told; what's to be made ahead pumped; and the next look timed for when the next step is due, no
// later than WORKER.tick. (It was every 25 ms whatever was due: a timer comes a little late, so now
// and then a step came a whole look early and the rest counted late against it, 15 to 22 ms of
// unevenness that every joined game covered with another step kept in hand.)
function tick() {
    const now = clock();

    // (Where those waiting to come in will stand, and for a while after the world's opened those
    // who were last in it: their ground made ahead, after what's round the players in)
    ahead.expect(now - openedAt < LAST_IN.forMs ? [...hosting.coming(), ...lastIn] : hosting.coming());

    if (running) {
        // (Each step's parts read off the probes before it and after it's sent, and a late one
        // kept with them: world-metrics.js LateSteps)
        framing = true;

        try {
            runner.advance(now - last, { most: RUNNER.catchUp, before: stepBegins });
        } finally {
            handFrames();
        }

        if (tap) {
            feedKept();
        }

        metrics.late.end(host.battle.time, ground.chunksMade, navigation.baked, Navigation.floorTiles);
        fellBehind(runner.letGo(), now);
    }

    last = now;

    if (now - talliedAt >= ANOMALY.tallyMs) {
        tellTally(now);
    }

    // (Whoever's waiting to come in let in, if there's room now: with its steps, if it's going;
    // and if anyone came, who's present looked at again)
    hosting.admit();

    if (came) {
        came = false;
        look();
    }

    const stepped = clock();

    runner.bakeAhead(ahead);

    if (running) {
        metrics.tick(stepped - now, clock() - stepped, host.battle.time);
    }

    if (now - reported > WORKER.report) {
        look();
    }

    setTimeout(tick, running ? Math.max(0, Math.min(WORKER.tick, Math.ceil(STEP_MS - runner.lag - (clock() - now)))) : WORKER.tick);
}

// The world fell further behind its clock than it may be, and let `ms` of it go: the journal told,
// no oftener than WORKER.behindEvery, how much since it was last told
function fellBehind(ms, now) {
    behind.untold += ms;

    if (behind.untold > 0 && now - behind.told >= WORKER.behindEvery) {
        const seconds = (behind.untold / 1000).toFixed(1);

        behind.told = now;
        behind.untold = 0;
        stored.journal(`Fell behind its clock, and let ${seconds} s go: its time ran that much slow (its steps, saves or what it makes ahead taking longer than a step).`).catch(() => {});
    }
}

setTimeout(tick, WORKER.tick);

// ---- What the supervisor says

parentPort.on("message", async (message) => {
    switch (message.type) {
        case "enter":
            peers.set(message.peer, { peer: message.peer, player: message.player, role: message.role, nanny: message.nanny === true, why: message.nanny === true ? (message.why ?? null) : null, muted: message.muted === true, silenced: message.silenced === true, fresh: message.fresh === true, blocks: new Set(Array.isArray(message.blocks) ? message.blocks : []), slot: null, linked: true, ready: false, hidden: false, held: false, since: clock(), character: null, asked: false, owed: false });
            look();
            break;
        case "muted":
            if (peers.has(message.peer)) {
                peers.get(message.peer).muted = message.on === true;
            }

            break;
        case "tally":
            // (What's been counted of its players, told now: access/anomalies.js)
            tellTally();
            break;
        case "standing":
            // (Their blocks, or whether they're silenced, changed: whichever's said)
            if (peers.has(message.peer)) {
                const one = peers.get(message.peer);

                if (Array.isArray(message.blocks)) {
                    one.blocks = new Set(message.blocks);
                }

                if (typeof message.silenced === "boolean") {
                    one.silenced = message.silenced;
                }

                if (typeof message.fresh === "boolean") {
                    one.fresh = message.fresh;
                }
            }

            break;
        case "reported":
            hosting.reported(message.peer, message.ok === true, message.reason ?? null);

            break;
        case "nanny":
            if (peers.has(message.peer)) {
                Object.assign(peers.get(message.peer), { nanny: message.on === true, why: message.on === true ? (message.why ?? null) : null });
                hosting.tellNannied();
            }

            break;
        case "data":
            await heard(message.peer, message.text);
            break;
        case "drop":
        case "back":
            if (peers.has(message.peer)) {
                const one = peers.get(message.peer);

                one.linked = message.type === "back";


                look();
            }

            break;
        case "leave":
            hosting.gone(message.peer);
            peers.delete(message.peer);
            look();
            break;
        case "meta": {
            const { settings: changed = {}, ...rest } = message.changes;

            Object.assign(stored.meta, rest);
            stored.meta.settings = { ...stored.meta.settings, ...changed };
            settings = { ...settings, ...changed };
            hosting.most = mostPlayers();
            hosting.welcomes = welcomes();
            hosting.tradesOff = settings.trading === false;
            // (Made public, or no longer: reports taken or not from now, every game told)
            hosting.reports = takesReports();
            hosting.tellReports();
            look();
            break;
        }
        case "replication":
            replicate(message.mode);

            break;
        case "waiting":
            hosting.views.waiting(message.peer, message.bytes);

            break;
        case "save":
            await keeper.save(message.why);
            post({ type: "saved", id: message.id, ok: !keeper.failed });
            break;
        case "rename": {
            // (A hero kept here given another name by whoever runs the server: access/moderation.js.
            // Their player's been sent out first, so the hero's in its file, not the world: after
            // whatever's being kept is, read, renamed and kept again)
            // (Out of the world here too, if word of their leaving hasn't come yet: kept as they go)
            for (const one of [...peers.values()].filter((other) => other.player === message.player && (other.slot === null || other.slot === message.slot))) {
                hosting.gone(one.peer);
            }

            const renamed = kept
                ? (keeping = keeping.then(async () => {
                      const character = await stored.store.characters.get(message.player, message.slot);

                      if (!character?.hero) {
                          return false;
                      }

                      await stored.store.characters.keep(message.player, { ...character, hero: { ...character.hero, name: message.name } }, { slot: message.slot });

                      return true;
                  })).catch(() => false)
                : Promise.resolve(false);
            const ok = (await renamed) === true;

            // (The chain goes on, whatever came of this)
            keeping = keeping.catch(() => {});
            post({ type: "saved", id: message.id, ok });
            break;
        }
        case "backup": {
            // (Saved first, then copied: the copy waits for the save, so it's never taken mid-write)
            await keeper.save(message.why);

            const ok = await stored.backUp(message.why).then(() => !keeper.failed, () => false);

            post({ type: "saved", id: message.id, ok });
            break;
        }
        // (To be stopped by the server's keeper, so long from now: everyone in it told)
        case "stopping":
            hosting.session.stopping(message.seconds);
            break;
        // (The server's to restart, so long from now, or won't after all: everyone in it told)
        case "notice":
            hosting.session.notice(message.seconds, message.why);
            break;
        // (And about to: the world stopped as it stands, to be saved so)
        case "restarting":
            restarting = message.on !== false;
            look();
            break;
        case "stop":
            for (const peer of [...peers.keys()]) {
                hosting.gone(peer);
            }

            peers.clear();
            running = false;
            await keeping;
            await keeper.save(message.why ?? "set aside");
            ahead.dispose();
            // (What it's counted since it last said, its last saves among it, told before it ends)
            report();
            metrics.stop();
            post({ type: "stopped", id: message.id, ok: !keeper.failed });
            break;
        default:
            break;
    }
});

post({ type: "opened", from: opened.from, forwarded: opened.forwarded, ms: Math.round(clock() - started), worldTime: host.battle.time, step: STEP_MS });
report();
