// Playing together (docs/WAR.md M11: client/js/core/netplay.js, with core/host.js): a world opened
// to others; one who joins sent it as it is, then everything done in it, which they do again on
// their own copy, step for step, and come out the same; their commands done by the host, and
// what came of them heard; players of another people brought in by their own people's town;
// those who leave gone from every copy; a copy gone astray set right, and every copy after a link
// drops; told when the host's stopped; those who can't join told why; the ways the host's
// characters find over the navigation meshes taken by every copy, never found again; where the
// host's characters stand compared every few steps (the motion stream), a copy gone astray found
// at once; the link timed; and steps kept in hand, as many as the host's sendings' unevenness asks;
// and what's said in a party heard by those in it, sent to no one else
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { STEP_MS } from "../client/js/core/battle.js";
import { freshRecord } from "../client/js/core/followers.js";
import { newGuid } from "../client/js/core/guid.js";
import { HOST_PLAYER, Host, OWN, REFUSALS } from "../client/js/core/host.js";
import { Navigation } from "../client/js/core/navigation.js";
import { MOTION } from "../client/js/core/motion.js";
import { AGAIN, AREA_CHAT, CHAT, CHAT_REFUSED, REPORT_REFUSED, REPORT_WHYS, chatLine, DMS_TAKEN, NANNIED_MOST, NANNY_WHYS, nannyWhy, SHOUT, characterFrom, CHECK_EVERY, HEARD, HEARD_KINDS, FLOOD, Hosting, Joining, LATELY, MOST_PLAYERS, NET_KICKS, NET_VERSION, NOTICES, PACE, PAUSES, PLAYOUT, QUIET, SELF, spawnFor, versionShort, versionWords } from "../client/js/core/netplay.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { selfOf } from "../client/js/core/selfstate.js";
import { QUICK_CHAT, QUICK_MOST, QUICK_SHOWN, quickShown, quickText } from "../client/js/core/quickchat.js";
import { Viewing } from "../client/js/core/viewing.js";
import { decode, encode } from "../client/js/core/wire.js";
import { startFor } from "../client/js/core/worldplan/plan.js";
import { areaChatFor } from "../server/reopen.js";

const HERO = Object.freeze({ name: "Ada", shape: {}, look: {}, weapon: "sword", boots: false });
const guest = (name, race = "human", weapon = "bow") => ({ hero: { name, shape: {}, look: {}, weapon, boots: false, race }, progress: { gold: 50 } });

// A host's world with its player in it, opened to others over a link that carries what's said
// (queued, both ways, as a relay would), and a way to deliver all of it
function opened({ seed = 2, clock = null } = {}) {
    const host = new Host(buildWorld({ seed }), { populate: false });

    host.join({ id: HOST_PLAYER, hero: HERO });
    host.populate();

    const post = [];
    const joiners = new Map();
    const hosting = new Hosting(host, { send: (peer, text) => post.push({ to: peer, text }), clock });
    let next = 1;

    // Someone joining (with a clock, if it's to time the link; on a link of their own, unless
    // it's one they had before), their game making its copy of the world when it's welcomed
    const join = (character, { clock, peer = `p${next++}` } = {}) => {
        const joining = new Joining({ send: (text) => post.push({ from: peer, text }), clock });

        joining.onWelcome = ({ seed: worldSeed, race, snapshot }) => {
            joining.attach(Host.restore(buildWorld({ seed: worldSeed, race }), snapshot));
        };
        joiners.set(peer, joining);
        joining.hello(character);
        deliver();

        return { peer, joining };
    };

    const deliver = () => {
        while (post.length) {
            const { to, from, text } = post.shift();

            if (from) {
                hosting.hear(from, text);
            } else {
                joiners.get(to)?.hear(text);
            }
        }
    };

    // The host's world moved on (its steps, as its game plays them), and what's done sent
    const play = (steps) => {
        for (let k = 0; k < steps; k++) {
            host.advance(STEP_MS);
        }

        hosting.flush();
        deliver();
    };

    // A joined game playing all it's been sent: the events it made
    const catchUp = (joining) => {
        const events = [];

        for (let events_ = joining.step(); events_; events_ = joining.step()) {
            events.push(...events_);
        }

        deliver();

        return events;
    };

    return { host, hosting, join, deliver, play, catchUp, post };
}

// Everyone in a world, where they are and how they are
const positions = (host) => host.battle.actors.map(({ id, x, y, hp, map, dead }) => ({ id, x, y, hp, map, dead })).sort((a, b) => a.id.localeCompare(b.id));

describe("playing together (netplay.js)", () => {
    it("sends one who joins the world as it is, then all that's done in it: their copy comes out the same, step for step", () => {
        const { host, join, play, catchUp } = opened();

        play(40);

        const { joining } = join(guest("Bryn"));

        assert.equal(joining.me, "guest-1");
        assert.ok(host.players.has("guest-1"));
        assert.ok(joining.host.players.has("guest-1"));
        assert.deepEqual(positions(joining.host), positions(host));

        // The host's player walks off, the world goes on: the copy plays it all again
        host.command(HOST_PLAYER, { type: "move", to: [host.battle.actor(HOST_PLAYER).square[0] + 6, host.battle.actor(HOST_PLAYER).square[1]] });
        play(60);
        assert.ok(joining.behind > 0);
        catchUp(joining);
        assert.equal(joining.behind, 0);
        assert.equal(joining.host.battle.time, host.battle.time);
        assert.deepEqual(positions(joining.host), positions(host));
        assert.equal(joining.host.checksum(), host.checksum());

        // (Nothing to play: it waits)
        assert.equal(joining.step(), null);
    });

    it("has a joined copy work out the same light at night as the host (core/light.js), seeing as far: the same, step for step", () => {
        const { host, join, play, catchUp } = opened();

        Object.assign(host.war, { turn: 41, clock: 30000 });
        play(10);

        const { joining } = join(guest("Bryn", "human", "sword"));

        host.command(HOST_PLAYER, { type: "move", to: [host.battle.actor(HOST_PLAYER).square[0] + 8, host.battle.actor(HOST_PLAYER).square[1]] });
        play(80);
        catchUp(joining);

        assert.ok(host.battle.light.sky < 1 && host.battle.light.lit.length > 0);
        assert.deepEqual(joining.host.battle.light, host.battle.light);
        assert.deepEqual(positions(joining.host), positions(host));
        assert.equal(joining.host.checksum(), host.checksum());
    });

    it("has a joined copy take the ways the host's characters found, finding none of its own", () => {
        const { host, hosting, join, play, catchUp, deliver } = opened();
        const { joining } = join(guest("Bryn"));
        const ways = [];
        const record = host.recorder;

        host.recorder = (op) => {
            if (op[0] === "v") {
                ways.push(op);
            }

            record(op);
        };

        // (Each way told to whoever's listening as it's heard, with the copy's time then: before
        // it's played, so the game can have the navigation's tiles under it baked meanwhile)
        const heard = [];

        joining.onWay = (id, way) => heard.push([joining.host.battle.time, id, structuredClone(way)]);

        // The host's player and the guest walk off, and the world's people go about their business
        const [x, y] = host.battle.actor(HOST_PLAYER).square;

        host.command(HOST_PLAYER, { type: "move", to: [x + 9, y + 4] });
        joining.command({ type: "move", to: [x - 6, y + 3] });
        hosting.flush();

        // (Counting the ways the copy finds itself)
        const path = Navigation.prototype.path;
        let found = 0;

        try {
            play(CHECK_EVERY * 2);
            Navigation.prototype.path = function (...args) {
                found++;

                return path.apply(this, args);
            };
            catchUp(joining);

            // (The guest's own command reached the host only then, after the last of its sendings:
            // done there, its way found as it was done, and both sent with the next. No step of
            // the host's meanwhile: only the copy is finding, or not finding, ways here)
            assert.deepEqual(ways.at(-1).slice(2, 3), ["guest-1"]);
            assert.equal(heard.length, ways.length - 1, "(the guest's own way not sent yet)");
            hosting.flush();
            deliver();
            catchUp(joining);
        } finally {
            Navigation.prototype.path = path;
        }

        assert.ok(ways.length >= 3, `the host found ${ways.length} ways`);
        assert.ok(ways.every(([, time, id, way]) => Number.isFinite(time) && typeof id === "string" && way.every(([wx, wy]) => wx === Math.round(wx * 100) / 100 && wy === Math.round(wy * 100) / 100)), "each to the centimetre");
        assert.equal(found, 0, "the copy found none of its own");
        assert.deepEqual(joining.host.replay, [], "and took every one");
        assert.deepEqual(heard.map(([, id, way]) => [id, way]), ways.map(([, , id, way]) => [id, way]), "each told as it was heard, in order");
        // (A way's time is that of the step it was found in, as that step began: the copy not
        // there yet, or just there, that step still to play)
        assert.ok(heard.every(([at], k) => at <= ways[k][1]), "before the copy came to play it");
        assert.ok(heard.some(([at], k) => at < ways[k][1]));
        assert.deepEqual(positions(joining.host), positions(host));
        assert.equal(joining.host.checksum(), host.checksum());
    });

    it("does a joined player's commands in the host's world, and they hear what came of them", () => {
        const { host, join, play, catchUp, deliver } = opened();
        const { joining } = join(guest("Bryn"));
        const me = host.battle.actor("guest-1");
        const to = [me.square[0], me.square[1] + 5];
        const heard = [];

        const sent = joining.command({ type: "move", to }, (result) => heard.push(result));

        assert.deepEqual(sent, { ok: true, pending: true, seq: 1 });
        deliver();
        assert.deepEqual(heard, [], "(not till it's been done)");
        play(1);
        catchUp(joining);
        assert.deepEqual(heard, [{ ok: true }]);

        // Refused there, refused here
        joining.command({ type: "engage", target: "nobody" }, (result) => heard.push(result));
        deliver();
        play(1);
        catchUp(joining);
        assert.deepEqual(heard[1], { ok: false, reason: "target" });

        // Walked there, in both worlds
        play(80);
        catchUp(joining);
        assert.deepEqual(host.battle.actor("guest-1").square, to);
        assert.deepEqual(joining.host.battle.actor("guest-1").square, to);
        assert.equal(joining.host.checksum(), host.checksum());
    });

    it("tells each joined player alone where their own hero is as the host has them, and the last of their commands done: counted from the first again when they come back", () => {
        const { host, hosting, join, play, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const cai = join(guest("Cai"));

        play(1);

        for (const { joining } of [bryn, cai]) {
            assert.deepEqual(joining.self.hero, selfOf(host.battle.actor(joining.me)));
            assert.equal(joining.self.seq, 0);
        }

        // (Standing as they were, told again once a second all the same)
        play(SELF.again / STEP_MS);
        assert.equal(cai.joining.self.time, host.battle.time);

        const me = host.battle.actor(bryn.joining.me);

        bryn.joining.command({ type: "move", to: [me.square[0], me.square[1] + 5] });
        deliver();
        play(1);
        assert.equal(bryn.joining.self.seq, 1, "(done)");
        assert.equal(cai.joining.self.seq, 0, "(not theirs)");
        assert.ok(bryn.joining.self.hero.order, "(going there)");

        // Gone, and back on the same link: what they send counted from the first again
        hosting.gone(bryn.peer);
        deliver();

        const back = join(guest("Bryn"), { peer: bryn.peer });

        play(1);
        assert.equal(back.joining.self.seq, 0);
    });

    it("stops a joined player's hero where they stand once their game's gone quiet (their link dropped), in every copy; one still talking isn't; heard from again, they go as they ask", () => {
        const { host, join, play, deliver, catchUp } = opened();
        const bryn = join(guest("Bryn"));
        const cai = join(guest("Cai"));
        const far = (who) => {
            const me = host.battle.actor(who.joining.me);

            return [me.square[0] + 30, me.square[1]];
        };

        play(1);
        bryn.joining.command({ type: "move", to: far(bryn) });
        cai.joining.command({ type: "move", to: far(cai) });
        deliver();
        play(1);

        // (Cai's game asks how long a word takes now and then, as a game does; Bryn's has gone)
        for (let k = 0; k < QUIET.ms / STEP_MS + 2; k++) {
            if (k % 20 === 0) {
                cai.joining.ping();
            }

            play(1);
        }

        catchUp(cai.joining);

        for (const battle of [host.battle, cai.joining.host.battle]) {
            assert.equal(battle.actor(bryn.joining.me).order, null, "(Bryn stopped)");
            assert.deepEqual(battle.actor(bryn.joining.me).path, []);
            assert.ok(battle.actor(cai.joining.me).order, "(Cai going on)");
        }

        assert.equal(cai.joining.host.checksum(), host.checksum());

        // (Back: going where they're sent again, and not stopped again while they're heard from)
        bryn.joining.command({ type: "move", to: far(bryn) });
        deliver();
        play(1);
        assert.ok(host.battle.actor(bryn.joining.me).order);
    });

    it("drops a joined player's things on the ground in every copy, for another to pick up there", () => {
        const { host, join, play, catchUp, deliver } = opened();
        const { joining } = join({ ...guest("Bryn"), progress: { gold: 50, pack: [{ id: "potion", count: 4 }] } });
        const heard = [];

        // Two draughts dropped by the one who's joined, where they stand
        joining.command({ type: "drop", index: 0, count: 2 }, (result) => heard.push(result));
        deliver();
        play(1);
        catchUp(joining);
        assert.equal(heard[0].ok, true);
        assert.deepEqual([...host.ground.values()].map(({ item, by }) => ({ item, by })), [{ item: { id: "potion", quality: "common", count: 2 }, by: "guest-1" }]);
        assert.deepEqual([...joining.host.ground.values()], [...host.ground.values()]);
        assert.equal(joining.host.players.get("guest-1").progress.count("potion"), 2);

        // The host's player there picks them up: gone from every copy, in the host's pack
        const [dropped] = host.ground.values();

        assert.deepEqual(host.command(HOST_PLAYER, { type: "move", to: [...dropped.square] }), { ok: true });

        for (let k = 0; k < 40 && host.command(HOST_PLAYER, { type: "pickUp", ground: dropped.id }).ok !== true; k++) {
            play(10);
        }

        play(1);
        catchUp(joining);
        assert.equal(host.ground.size, 0);
        assert.equal(joining.host.ground.size, 0);
        assert.equal(host.players.get(HOST_PLAYER).progress.count("potion"), 2);
        assert.equal(joining.host.checksum(), host.checksum());
    });

    it("brings a player of another people in by their own people's town, of their people", () => {
        const { host, join } = opened();
        const { joining } = join(guest("Syl", "elf"));
        const elf = host.battle.actor("guest-1");
        const town = startFor(host.world.plan, "elf");

        assert.equal(host.players.get("guest-1").realm, "elf");
        assert.equal(elf.team, "elf");
        assert.ok(Math.hypot(elf.x - town.at[0], elf.y - town.at[1]) < 40, `${elf.x}, ${elf.y} by ${town.at}`);
        assert.deepEqual(spawnFor(host.world, "human"), {}, "(the host's people: by the world's start)");
        assert.deepEqual(joining.host.battle.actor("guest-1").square, elf.square);

        // At war with the host's people: enemies; at peace: not
        host.war.relations[["elf", "human"].sort().join("|")] = { state: "hostile", since: 0 };
        assert.ok(host.battle.hostile(elf, host.battle.actor(HOST_PLAYER)));
        host.war.relations[["elf", "human"].sort().join("|")] = { state: "neutral", since: 0 };
        assert.ok(!host.battle.hostile(elf, host.battle.actor(HOST_PLAYER)));
    });

    it("tells every copy of another's coming and going; one who's gone is out of every world, their character kept", () => {
        const { host, hosting, join, play, catchUp } = opened();
        const first = join(guest("Bryn"));
        const left = [];

        hosting.onLeave = (id, peer, character) => left.push({ id, peer, name: character.hero.name });
        play(5);

        const second = join(guest("Cai", "human", "staff"));

        catchUp(first.joining);
        assert.ok(first.joining.host.players.has("guest-2"), "(the first told of the second)");
        assert.ok(second.joining.host.players.has("guest-1"), "(the second sent the first, in the world)");

        hosting.gone(second.peer);
        play(2);
        catchUp(first.joining);
        assert.deepEqual(left, [{ id: "guest-2", peer: second.peer, name: "Cai" }]);
        assert.ok(!host.players.has("guest-2"));
        assert.ok(!first.joining.host.players.has("guest-2"));
        assert.equal(first.joining.host.checksum(), host.checksum());

        // Closed to others: everyone who'd joined out, nothing more recorded
        hosting.stop();
        assert.deepEqual([...host.players.keys()], [HOST_PLAYER]);
        assert.equal(host.recorder, null);
    });

    it("has the same character coming in on another link take theirs over as it stands: the old link told why and let go of, the new one sent the world and told; no one else's, nor the host's", () => {
        const { host, hosting, join, play, catchUp } = opened();
        const ada = { ...guest("Bryn"), hero: { ...guest("Bryn").hero, guid: newGuid() } };
        const kicks = [];
        const left = [];

        hosting.onKick = (peer, reason) => kicks.push({ peer, reason });
        hosting.onLeave = (id) => left.push(id);

        const first = join(ada);
        const told = [];

        first.joining.onKicked = (reason) => told.push(reason);
        play(5);

        // (Hurt, and somewhere of their own, on the first link)
        Object.assign(host.battle.actor("guest-1"), { hp: 7 });

        const where = (id) => ({ hp: host.battle.actor(id).hp, square: [...host.battle.actor(id).square] });
        const before = where("guest-1");
        const second = join(ada);

        catchUp(first.joining);

        // (Taken over: the second link plays them, as they stood; the first told why, its link closed)
        assert.deepEqual([...hosting.players], [[second.peer, "guest-1"]]);
        assert.deepEqual(told, ["elsewhere"]);
        assert.equal(NET_KICKS.elsewhere, "You went into this world on another device, so this one has let go.");
        assert.deepEqual(kicks, [{ peer: first.peer, reason: "elsewhere" }]);
        assert.deepEqual(left, [], "not gone and come again");
        assert.deepEqual(where("guest-1"), before);
        assert.equal(second.joining.me, "guest-1");
        assert.equal(second.joining.took, true, "told it took them over");
        assert.equal(second.joining.host.checksum(), host.checksum());

        // (Another character, or one with no id of its own, comes in as a new guest; nor is the
        // host's own player ever taken over)
        const bryn = join({ ...guest("Bryn"), hero: { ...guest("Bryn").hero, guid: newGuid() } });
        const plain = join(guest("Cai"));
        const host_ = join({ ...guest("Ada"), hero: { ...guest("Ada").hero, guid: host.players.get(HOST_PLAYER).hero.guid ?? newGuid() } });

        assert.deepEqual([bryn, plain, host_].map(({ peer }) => hosting.players.get(peer)), ["guest-2", "guest-3", "guest-4"]);
        assert.equal(kicks.length, 1);
    });

    it("has a player who plays one character at a time (a world server's, under their own id) take theirs over coming in again; coming in with another, the one in the world goes, kept as it goes; another player with a copy of theirs never takes it", () => {
        const { host, hosting, join, play } = opened();
        const kicks = [];
        const left = [];
        const as = (name) => ({ ...guest(name), hero: { ...guest(name).hero, guid: newGuid() } });
        const ada = as("Ada");

        hosting.idOf = () => "player-a";
        hosting.byCharacter = false;
        hosting.onKick = (peer, reason) => kicks.push({ peer, reason });
        hosting.onLeave = (id, peer, character) => left.push({ id, peer, name: character.hero.name });

        const first = join(ada);

        play(3);

        const second = join(ada);

        assert.deepEqual([...hosting.players], [[second.peer, "player-a"]]);
        assert.deepEqual(kicks, [{ peer: first.peer, reason: "elsewhere" }]);
        assert.deepEqual(left, []);

        // (Another of theirs: the one in the world sent off, kept as it goes; this one in)
        const third = join(as("Bryn"));

        assert.deepEqual([...hosting.players], [[third.peer, "player-a"]]);
        assert.deepEqual(kicks.at(-1), { peer: second.peer, reason: "elsewhere" });
        assert.deepEqual(left, [{ id: "player-a", peer: second.peer, name: "Ada" }]);
        assert.equal(host.players.get("player-a").hero.name, "Bryn");
        assert.equal(third.joining.took, false);

        // (Another player, with a copy of that character, their own id: in beside them, not taking theirs)
        const copied = { ...guest("Bryn"), hero: { ...guest("Bryn").hero, guid: host.players.get("player-a").hero.guid } };

        hosting.idOf = () => "player-b";

        const fourth = join(copied);

        assert.deepEqual([...hosting.players], [
            [third.peer, "player-a"],
            [fourth.peer, "player-b"],
        ]);
        assert.equal(fourth.joining.took, false);
    });

    it("says it's ready again as its link comes back, if it had: its word of it may have gone with the old one; never before it is", () => {
        for (const Link of [Joining, Viewing]) {
            const said = [];
            const joining = new Link({ send: (text) => said.push(decode(text).kind) });

            joining.resync();
            assert.ok(said.includes("again") && !said.includes("ready"), "still being made");
            joining.ready();
            said.length = 0;
            joining.resync();
            assert.deepEqual(said.filter((kind) => ["again", "ready"].includes(kind)), ["again", "ready"]);
        }
    });

    it("sets right a copy gone astray: at the next check it asks for the world again, and carries on from it", () => {
        const { host, join, play, catchUp } = opened();
        const { joining } = join(guest("Bryn"));
        const events = [];

        joining.onState = () => events.push("state");

        // (Something a hair different in the copy)
        joining.host.battle.actor("guest-1").hp -= 3;
        play(CHECK_EVERY);
        catchUp(joining);
        assert.deepEqual(events, ["state"]);
        assert.equal(joining.resyncs, 1);
        assert.equal(joining.astray, false);
        assert.deepEqual(positions(joining.host), positions(host));

        // (And it plays on the same)
        play(CHECK_EVERY);
        catchUp(joining);
        assert.deepEqual(events, ["state"]);
        assert.equal(joining.host.checksum(), host.checksum());
    });

    it("asks for the world as it now is when it's fallen too far behind to catch up step by step (PACE.tooFar), plays none of those steps, and carries on from it", () => {
        const { host, join, play, catchUp, deliver, post } = opened();
        const { joining, peer } = join(guest("Bryn"));
        const states = [];
        const asked = () => post.filter(({ from, text }) => from === peer && decode(text).kind === "again").length;

        joining.onState = () => states.push(joining.host.battle.time);

        // (A little behind: caught up a step at a time, as ever)
        play(PACE.tooFar);
        assert.equal(joining.behind, PACE.tooFar);
        catchUp(joining);
        assert.equal(joining.behind, 0);
        assert.deepEqual([joining.skips, joining.resyncs, states.length], [0, 0, 0]);

        // Too far behind (its page hidden a while, say): none of it played, and the world asked for, once
        play(PACE.tooFar + 1);

        const time = joining.host.battle.time;

        assert.equal(joining.step(), null);
        assert.equal(joining.step(), null);
        assert.equal(joining.farBehind, true);
        assert.equal(joining.skips, 1);
        assert.equal(joining.host.battle.time, time, "(none of the steps played)");
        assert.equal(asked(), 1);

        // (Sent it, at the host's step: what was waiting in it already, and on from there)
        deliver();
        assert.deepEqual(states, [host.battle.time]);
        assert.deepEqual([joining.farBehind, joining.behind, joining.resyncs], [false, 0, 1]);
        assert.equal(joining.host.checksum(), host.checksum());

        play(CHECK_EVERY);
        catchUp(joining);
        assert.equal(joining.desyncs, 0);
        assert.equal(joining.host.checksum(), host.checksum());
        assert.deepEqual(positions(joining.host), positions(host));
    });

    it("gives a copy set right the host's rare encounters too: one that skipped steps has the host's clock for them, not its own (core/rare.js Legends)", () => {
        const { host, join, play, deliver } = opened();
        const { joining } = join(guest("Bryn"));

        // (Too far behind to catch up: none of the steps played, the rare encounters' time with them)
        play(PACE.tooFar + 60);
        assert.equal(joining.step(), null);
        assert.equal(joining.farBehind, true);
        assert.ok(joining.host.legends.played < host.legends.played);

        deliver();
        assert.equal(joining.resyncs, 1);
        assert.deepEqual(joining.host.legends.toJSON(), host.legends.toJSON());
        assert.equal(joining.host.rareLooked, host.rareLooked);
        assert.equal(joining.host.messengersAt, host.messengersAt);
    });

    it("sends the world again for the asking at once, a few times running (AGAIN.burst), then no oftener than every AGAIN.every by the host's clock; one snapshot for all who ask together", () => {
        let now = 50000;
        const { host, hosting, join, post, deliver } = opened({ clock: () => now });
        const bryn = join(guest("Bryn"));
        const cai = join(guest("Cai"));
        const states = (peer) => post.filter(({ to, text }) => to === peer && text.startsWith('{"kind":"state"')).length;
        const snapshot = host.snapshot.bind(host);
        let taken = 0;

        host.snapshot = () => {
            taken++;

            return snapshot();
        };

        // The first askings: each answered at once, with their own of their hero (a game slow to
        // load that falls too far behind twice as it comes in isn't left standing)
        post.length = 0;

        // (The world moved on between them: as it stands, nothing done since it was last taken,
        // it's taken once however often it's sent: test/world-text.test.js)
        for (let k = 1; k <= AGAIN.burst; k++) {
            now += 1000;
            host.advance(STEP_MS);
            hosting.hear(bryn.peer, encode({ kind: "again" }));
            assert.equal(states(bryn.peer), k);
        }

        assert.equal(taken, AGAIN.burst);

        // Asked again and again after those: not answered, however often (100 askings took 650 ms
        // of the host's thread and 12 MB to send)
        const spent = now;

        for (let k = 0; k < 100; k++) {
            now += 10;
            hosting.hear(bryn.peer, encode({ kind: "again" }));
        }

        hosting.flush();
        assert.equal(states(bryn.peer), AGAIN.burst);
        assert.equal(taken, AGAIN.burst);

        // Its time come (AGAIN.every after the last it was sent, less what it had saved meanwhile:
        // 2 s of asking nothing before it), they're sent it once as they're next heard from (a
        // ping, each second: the world needn't be going), and Cai, asking in the same breath, from
        // the same snapshot
        now = spent + AGAIN.every - 2000 - 1;
        hosting.hear(bryn.peer, encode({ kind: "ping", t: 1 }));
        assert.equal(states(bryn.peer), AGAIN.burst);
        hosting.asked.add(cai.peer);
        now += 1;
        host.advance(STEP_MS);
        hosting.hear(bryn.peer, encode({ kind: "ping", t: 2 }));
        assert.deepEqual([states(bryn.peer), states(cai.peer), taken], [AGAIN.burst + 1, 1, AGAIN.burst + 1]);
        assert.equal(hosting.asked.size, 0);

        // (And over a long while, one every AGAIN.every and no more, however often it's asked)
        const before = states(bryn.peer);

        for (let k = 0; k < 600; k++) {
            now += 100;
            hosting.hear(bryn.peer, encode({ kind: "again" }));
        }

        assert.equal(states(bryn.peer) - before, 60000 / AGAIN.every);

        // (And both carry on from it)
        deliver();
        assert.equal(bryn.joining.host.checksum(), host.checksum());
        assert.equal(cai.joining.host.checksum(), host.checksum());

        // One gone and come back isn't held to what they asked before
        hosting.gone(bryn.peer);
        assert.equal(hosting.worlds.has(bryn.peer), false);
    });

    it("holds what's said, and reports and blocks, each apart from commands; too much let go of for too long is told once (6B-3)", () => {
        let now = 0;
        const { host, hosting, join } = opened({ clock: () => now });
        const bryn = join(guest("Bryn"));
        const cole = join(guest("Cole"));
        const done = [];
        const command = host.command.bind(host);
        const taken = [];
        const takeDms = hosting.session.takeDms.bind(hosting.session);
        const blocked = [];
        const floods = [];

        host.command = (id, order) => {
            done.push(id);

            return command(id, order);
        };
        hosting.session.takeDms = (id, message) => {
            taken.push(id);

            return takeDms(id, message);
        };
        hosting.onBlock = (peer, block) => blocked.push(block.on);
        hosting.onFlood = (peer, kind) => floods.push([peer, kind]);

        assert.deepEqual(HEARD_KINDS, { command: { rate: HEARD.commands, burst: HEARD.burst }, chat: { rate: 5, burst: 30 }, report: { rate: 1, burst: 20 } });
        assert.deepEqual(FLOOD, { most: 300, ms: 10000 });

        // Chat's own bucket: its burst taken, the rest let go of; commands none the fewer for it
        for (let k = 0; k < HEARD_KINDS.chat.burst + 10; k++) {
            hosting.hear(bryn.peer, encode({ kind: "dms", party: true, world: k % 2 === 0, shout: true }));
        }

        assert.equal(taken.length, HEARD_KINDS.chat.burst);
        assert.equal(hosting.dropped, 10);

        for (let seq = 1; seq <= HEARD.burst; seq++) {
            hosting.hear(bryn.peer, encode({ kind: "command", seq, command: { type: "stop" } }));
        }

        assert.equal(done.length, HEARD.burst, "every command still done");

        // Reports' and blocks' own: and what's said none the fewer for those, a second on
        for (let k = 0; k < HEARD_KINDS.report.burst + 5; k++) {
            hosting.hear(bryn.peer, encode({ kind: "block", who: hosting.players.get(cole.peer), on: k % 2 === 0 }));
        }

        assert.equal(blocked.length, HEARD_KINDS.report.burst);
        assert.equal(hosting.dropped, 15);
        now += 1000;
        taken.length = 0;

        for (let k = 0; k < 10; k++) {
            hosting.hear(bryn.peer, encode({ kind: "dms", party: true }));
        }

        assert.equal(taken.length, HEARD_KINDS.chat.rate, "a second's worth more");
        assert.equal(hosting.dropped, 20);
        // (Each player's their own)
        hosting.hear(cole.peer, encode({ kind: "dms", party: true }));
        assert.equal(taken.at(-1), hosting.players.get(cole.peer));
        assert.deepEqual(floods, [], "nothing like a flood yet");

        // A flood: FLOOD.most let go of within FLOOD.ms, told once, by what tipped it
        for (let k = 0; k < FLOOD.most; k++) {
            hosting.hear(bryn.peer, encode({ kind: "chat", text: "x" }));
        }

        assert.deepEqual(floods, [[bryn.peer, "chat"]]);

        for (let k = 0; k < FLOOD.most; k++) {
            hosting.hear(bryn.peer, encode({ kind: "chat", text: "x" }));
        }

        assert.equal(floods.length, 1, "once in a while");

        // The same again after it: told again. Never, for what's let go of slowly
        now += FLOOD.ms;

        for (let k = 0; k < FLOOD.most + HEARD_KINDS.chat.burst; k++) {
            hosting.hear(bryn.peer, encode({ kind: "chat", text: "x" }));
        }

        assert.equal(floods.length, 2);

        for (let k = 0; k < FLOOD.most * 2; k++) {
            now += FLOOD.ms / 100;
            hosting.hear(cole.peer, encode({ kind: "chat", text: "x" }));
            hosting.hear(cole.peer, encode({ kind: "chat", text: "y" }));
            hosting.hear(cole.peer, encode({ kind: "chat", text: "z" }));
        }

        assert.equal(floods.length, 2, "a hundred or so let go of in each while isn't one");

        // With no clock (a game with none to go by), nothing's held
        const free = opened();
        const dana = free.join(guest("Dana"));
        const freely = [];

        free.hosting.onBlock = () => freely.push(1);

        for (let k = 0; k < 100; k++) {
            free.hosting.hear(dana.peer, encode({ kind: "block", who: HOST_PLAYER, on: true }));
        }

        assert.equal(freely.length, 100);
    });

    it("holds a trade asked by, or of, one who may not trade yet, said with the command so every copy refuses it alike (6B-9)", () => {
        const { host, hosting, join, post } = opened();
        const bryn = join(guest("Bryn"));
        const cole = join(guest("Cole"));
        const [brynId, coleId] = [hosting.players.get(bryn.peer), hosting.players.get(cole.peer)];
        const given = [];
        const command = host.command.bind(host);
        let seq = 0;

        host.command = (id, order) => {
            const result = command(id, order);

            given.push([id, order, result]);

            return result;
        };

        const trade = (from, other, extra = {}) => {
            hosting.hear(from.peer, encode({ kind: "command", seq: ++seq, command: { type: "trade", with: other, ...extra } }));

            return given.at(-1);
        };

        // No one's said who may trade: a trade's given as it was asked, and what a game says of `held` is never taken
        assert.deepEqual(trade(bryn, coleId).slice(0, 2), [brynId, { type: "trade", with: coleId }]);
        assert.notEqual(given.at(-1)[2].reason, "tooNew");
        assert.deepEqual(trade(bryn, coleId, { held: "them" })[1], { type: "trade", with: coleId });
        host.command(brynId, { type: "cancel" });

        // Bryn may not: what she asks is held, and what's asked of her
        hosting.mayTrade = (id) => id !== brynId;
        assert.deepEqual(trade(bryn, coleId), [brynId, { type: "trade", with: coleId, held: "you" }, { ok: false, reason: "tooNew" }]);
        assert.deepEqual(trade(cole, brynId), [coleId, { type: "trade", with: brynId, held: "them" }, { ok: false, reason: "tooNewThem" }]);
        assert.deepEqual(trade(cole, brynId, { held: "nonsense" }).slice(1), [{ type: "trade", with: brynId, held: "them" }, { ok: false, reason: "tooNewThem" }]);
        assert.match(REFUSALS.tooNew, /once you've played a couple of hours over two days/);
        assert.match(REFUSALS.tooNewThem, /can't trade with other players yet/);
        // (And the world goes on: every game's told the command as it was held)
        post.length = 0;
        host.advance(100);
        hosting.flush();
        assert.ok(post.some(({ text }) => typeof text === "string" && text.includes('"held":"them"')), "the held command's among what's told");

        // (No one there: refused as it always was, nothing held)
        assert.deepEqual(trade(cole, "nobody").slice(1), [{ type: "trade", with: "nobody" }, { ok: false, reason: "target" }]);

        // Both may: as ever
        hosting.mayTrade = () => true;
        assert.deepEqual(trade(cole, brynId)[1], { type: "trade", with: brynId });
        assert.notEqual(given.at(-1)[2].reason, "tooNewThem");
        host.command(coleId, { type: "cancel" });

        // Trading off in the world (the plan's 6D-3): whoever asks, whoever of, held as "off"
        // before anything else is looked at, and never by a game's own word
        assert.equal(hosting.tradesOff, false);
        hosting.tradesOff = true;
        hosting.mayTrade = (id) => id !== brynId;
        assert.deepEqual(trade(cole, brynId), [coleId, { type: "trade", with: brynId, held: "off" }, { ok: false, reason: "tradingOff" }]);
        assert.deepEqual(trade(bryn, coleId, { held: "them" }).slice(1), [{ type: "trade", with: coleId, held: "off" }, { ok: false, reason: "tradingOff" }]);
        assert.match(REFUSALS.tradingOff, /Trading between players is off in this world/);
        assert.equal(host.trades.size, 0);
        hosting.tradesOff = false;
        hosting.mayTrade = () => true;
        assert.deepEqual(trade(cole, brynId)[1], { type: "trade", with: brynId });
        assert.notEqual(given.at(-1)[2].reason, "tradingOff");
    });

    it("takes commands from one who's joined no faster than HEARD allows, and nothing longer than a character: more is let go of, the world none the worse", () => {
        let now = 0;
        const { host, hosting, join, post } = opened({ clock: () => now });
        const bryn = join(guest("Bryn"));
        const done = [];
        const command = host.command.bind(host);

        host.command = (id, order) => {
            done.push(id);

            return command(id, order);
        };

        // A burst: HEARD.burst of them done, the rest let go of
        for (let seq = 1; seq <= HEARD.burst + 40; seq++) {
            hosting.hear(bryn.peer, encode({ kind: "command", seq, command: { type: "stop" } }));
        }

        assert.equal(done.length, HEARD.burst);
        assert.equal(hosting.dropped, 40);

        // A second on, HEARD.commands more, and no more
        now += 1000;

        for (let seq = 200; seq < 200 + HEARD.commands + 5; seq++) {
            hosting.hear(bryn.peer, encode({ kind: "command", seq, command: { type: "stop" } }));
        }

        assert.equal(done.length, HEARD.burst + HEARD.commands);

        // (A stick turning, 16 a second, is never held back)
        now += 5000;
        done.length = 0;

        for (let k = 0; k < 160; k++) {
            now += 1000 / 16;
            hosting.hear(bryn.peer, encode({ kind: "command", seq: 1000 + k, command: { type: "stop" } }));
        }

        assert.equal(done.length, 160);

        // Something longer than anything a game says: not read, from one who's in; one coming in
        // with it is told they can't
        const long = encode({ kind: "command", seq: 5000, command: { type: "stop", padding: "x".repeat(HEARD.most) } });

        done.length = 0;
        post.length = 0;
        hosting.hear(bryn.peer, long);
        assert.deepEqual([done.length, post.length], [0, 0]);

        const big = guest("Vast");

        big.hero.look = { padding: "x".repeat(HEARD.most) };
        hosting.hear("p9", encode({ kind: "hello", version: NET_VERSION, character: big }));
        assert.deepEqual(post.map(({ to, text }) => [to, decode(text).kind, decode(text).reason]), [["p9", "refused", "character"]]);
        assert.equal(host.players.size, 2);
    });

    it("keeps how many steps a joined game has in hand apart from whether its player's menu holds the world: a menu shut that wasn't open says nothing and slows nothing; back on its link, it says how its menu is", () => {
        const { join, play, post, deliver } = opened();
        const { joining } = join(guest("Bryn"));
        const said = () => post.filter(({ from }) => from).map(({ text }) => decode(text));

        // (Playing a while, as its game does each frame)
        for (let frame = 0; frame < 120; frame++) {
            if (frame % 3 === 0) {
                play(1);
            }

            joining.pace(1000 / 60);
            joining.step();
        }

        const [inHand, pace] = [joining.inHand, joining.pace(0)];

        assert.equal(joining.held, false);
        assert.ok(inHand > 0);

        // A menu shut that wasn't open (every time a map or a menu closes): nothing said, and
        // the steps in hand as they were, so its world plays no slower for it
        post.length = 0;
        joining.hold(false);
        assert.deepEqual(said(), []);
        assert.equal(joining.inHand, inHand);
        assert.equal(joining.pace(0), pace);

        // Its menu open, and its link back after a drop: it says its menu's open, as it is
        joining.hold(true);
        joining.pace(1000 / 60);
        post.length = 0;
        joining.resync();
        assert.deepEqual(said().find(({ kind }) => kind === "hold"), { kind: "hold", held: true });
        deliver();
    });

    it("sends everyone the world again when the host's link comes back after a drop, what was sent meanwhile lost; one whose own came back asks for it", () => {
        const { host, hosting, join, play, catchUp, post, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const cai = join(guest("Cai"));
        const states = [];

        bryn.joining.onState = () => states.push("bryn");
        cai.joining.onState = () => states.push("cai");
        catchUp(bryn.joining);
        catchUp(cai.joining);

        // The host's link drops: what it sends meanwhile never comes
        for (let k = 0; k < 30; k++) {
            host.advance(STEP_MS);
        }

        hosting.flush();
        post.length = 0;

        // Back: everyone sent the world as it now is, and on they play
        hosting.resync();
        deliver();
        assert.deepEqual(states.sort(), ["bryn", "cai"]);
        play(20);
        catchUp(bryn.joining);
        catchUp(cai.joining);
        assert.equal(bryn.joining.host.checksum(), host.checksum());
        assert.equal(cai.joining.host.checksum(), host.checksum());

        // Bryn's own link drops (and an ask for the world, already made, lost with it): asked again
        host.advance(STEP_MS);
        hosting.flush();
        post.length = 0;
        bryn.joining.astray = true;
        bryn.joining.resync();
        deliver();
        assert.deepEqual(states.sort(), ["bryn", "bryn", "cai"]);
        catchUp(bryn.joining);
        assert.equal(bryn.joining.host.checksum(), host.checksum());
    });

    it("tells everyone who's joined when the host's world is stopped, why, and going again; whoever joins meanwhile with their welcome, and whoever's sent the world again with it, so a lost word can't leave them thinking it's stopped", () => {
        const { hosting, join, post, deliver } = opened();
        const bryn = join(guest("Bryn"));

        hosting.pause("away");
        deliver();
        assert.deepEqual(bryn.joining.paused, { why: "away", by: null });

        // (Said once: saying it again sends nothing; another why, or another who, is said)
        hosting.pause("away");
        assert.equal(post.length, 0);
        hosting.pause("host", "Ada");
        deliver();
        assert.deepEqual(bryn.joining.paused, { why: "host", by: "Ada" });

        // (No more than a why it knows, and a name)
        hosting.pause("bored", 7);
        deliver();
        assert.equal(bryn.joining.paused, null);
        hosting.pause("host", "Ada");
        deliver();

        const cai = join(guest("Cai"));

        assert.deepEqual(cai.joining.paused, { why: "host", by: "Ada" }, "told with their welcome");

        // Going again: Cai's word of it lost (their link down a moment), and the world asked for
        // again as it comes back: going, it says
        hosting.pause(null);
        assert.ok(post.some(({ to }) => to === cai.peer));
        post.splice(0, post.length, ...post.filter(({ to }) => to !== cai.peer));
        deliver();
        assert.equal(bryn.joining.paused, null);
        assert.deepEqual(cai.joining.paused, { why: "host", by: "Ada" });
        cai.joining.resync();
        deliver();
        assert.equal(cai.joining.paused, null);

        // (And so the host's own link back: everyone sent the world, and whether it's stopped)
        hosting.pause("away");
        bryn.joining.paused = null;
        hosting.resync();
        deliver();
        assert.deepEqual(bryn.joining.paused, { why: "away", by: null });
    });

    it("hears a joined player's page hidden or shown, and their menu opened or shut, each said as it changes; and, back on their link, how they are said again. No one says, nor is heard to say, that it's for everyone", () => {
        const { hosting, join, post, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const heard = [];

        hosting.onAway = (peer, hidden) => heard.push(["away", peer, hidden]);
        hosting.onHold = (...told) => heard.push(["hold", ...told]);

        bryn.joining.away(true);
        bryn.joining.hold(true);
        bryn.joining.hold(true);
        // (Asked for everyone, as an older game's menu could: it's a hold and no more)
        bryn.joining.hold(true, { everyone: true });
        deliver();
        assert.deepEqual(heard, [
            ["away", bryn.peer, true],
            ["hold", bryn.peer, true],
        ]);

        // (Said for everyone by a game that still says so: heard as its menu, and no more; and
        // only from one who's joined)
        heard.length = 0;
        hosting.hear(bryn.peer, encode({ kind: "hold", held: false, everyone: true }));
        hosting.hear(bryn.peer, encode({ kind: "hold", held: true, everyone: true }));
        hosting.hear("nobody", encode({ kind: "hold", held: true, everyone: true }));
        assert.deepEqual(heard, [
            ["hold", bryn.peer, false],
            ["hold", bryn.peer, true],
        ]);

        // Back on its link (what it said meanwhile maybe lost): its page and its menu said again
        heard.length = 0;
        bryn.joining.hold(true);
        bryn.joining.away(false);
        deliver();
        heard.length = 0;
        post.length = 0;
        bryn.joining.resync();
        deliver();
        assert.deepEqual(heard, [
            ["away", bryn.peer, false],
            ["hold", bryn.peer, true],
        ]);
        assert.equal(Object.hasOwn(bryn.joining, "everyone"), false);
    });

    it("tells everyone in the world, whichever way they play it, that its server's keeper is stopping it and how long they have (a \"stopping\")", () => {
        const { hosting, join, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const cy = join(guest("Cy"));
        const told = [];

        bryn.joining.onStopping = (seconds) => told.push(["bryn", seconds]);
        cy.joining.onStopping = (seconds) => told.push(["cy", seconds]);
        hosting.session.stopping(60);
        deliver();
        assert.deepEqual(told.sort(), [
            ["bryn", 60],
            ["cy", 60],
        ]);

        // (Said amiss: no seconds to it)
        told.length = 0;
        bryn.joining.hear(encode({ kind: "stopping", seconds: "soon" }));
        assert.deepEqual(told, [["bryn", 0]]);
    });

    it("tells everyone in the world that its server's to restart, how soon and why (a \"notice\"), and that it won't after all; stops the world for it (\"restarting\"); a game that doesn't know the kind reads past it", () => {
        const { hosting, join, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const cy = join(guest("Cy"));
        const told = [];

        bryn.joining.onNotice = (seconds, why) => told.push(["bryn", seconds, why]);
        cy.joining.onNotice = (seconds, why) => told.push(["cy", seconds, why]);
        hosting.session.notice(900, "restart");
        hosting.session.notice(60, "update");
        hosting.session.notice(null, "update");
        deliver();
        assert.deepEqual(told.filter(([who]) => who === "bryn"), [
            ["bryn", 900, "restart"],
            ["bryn", 60, "update"],
            ["bryn", null, "update"],
        ]);
        assert.equal(told.filter(([who]) => who === "cy").length, 3);
        assert.deepEqual(NOTICES, ["restart", "update"]);

        // (Said amiss: no seconds to it, or a reason there isn't)
        told.length = 0;
        bryn.joining.hear(encode({ kind: "notice", seconds: "soon", why: "whim" }));
        bryn.joining.hear(encode({ kind: "notice", seconds: -5 }));
        hosting.session.notice(30, "whim");
        deliver();
        assert.deepEqual(told.filter(([who]) => who === "bryn"), [
            ["bryn", null, "restart"],
            ["bryn", null, "restart"],
            ["bryn", 30, "restart"],
        ]);

        // (The world stopped for the restart: said why; a reason a game doesn't know reads as stopped, none given)
        hosting.session.pause("restarting");
        deliver();
        assert.deepEqual(bryn.joining.paused, { why: "restarting", by: null });
        assert.ok(PAUSES.includes("restarting"));
        bryn.joining.hear(encode({ kind: "paused", paused: true, why: "a reason from a later version" }));
        assert.deepEqual(bryn.joining.paused, { why: null, by: null });

        // (And a kind it doesn't know at all is read past: nothing thrown, nothing changed)
        const before = bryn.joining.paused;

        bryn.joining.hear(encode({ kind: "a kind from a later version", seconds: 5 }));
        assert.equal(bryn.joining.paused, before);
    });

    it("keeps what a joined player's own game keeps of their hero (OWN: wheels and Action Bar, pin, markers, messages, what they've been told once, settings) with them as they say it's changed, as it's shaped; tells it them again with the world, and no one else", () => {
        const { host, hosting, join, post, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const id = hosting.players.get(bryn.peer);
        const own = {
            wheels: { self: [{ 0: "heal" }, {}], enemy: [{}, {}], quick: ["heal", null, null, null, null, null] },
            pin: [12, 30],
            markers: [{ id: "marker-1", x: 5, z: 6, icon: "camp", words: "home", from: null }],
            messages: [{ text: "You find 9 gold.", at: 1000, times: 1 }],
            told: ["spoils"],
            settings: { autoSnag: true, battleCam: false },
        };
        const kept = () => Object.fromEntries(OWN.keys.map((key) => [key, host.characterOf(host.players.get(id))[key]]));

        bryn.joining.own({ wheels: own.wheels, pin: own.pin, markers: own.markers });
        bryn.joining.own({ messages: own.messages, told: own.told, settings: own.settings });
        deliver();
        assert.deepEqual(kept(), own);

        // (Nothing not shaped as it should be, nor too much of it)
        bryn.joining.own({ pin: "here", told: [7], wheels: { huge: "x".repeat(OWN.most) }, messages: [{ text: 3 }], settings: ["autoSnag"] });
        deliver();
        assert.deepEqual(kept(), own);

        // Another joining isn't told Bryn's
        const cai = join(guest("Cai"));

        assert.deepEqual(cai.joining.host.players.get(id).own, {});

        // Bryn's link back: theirs said again (what was said meanwhile maybe lost), and the world
        // they're sent again has theirs in it
        bryn.joining.own({ pin: [13, 31] });
        post.length = 0;
        bryn.joining.resync();
        deliver();
        assert.deepEqual(host.players.get(id).own.pin, [13, 31]);
        assert.deepEqual(bryn.joining.host.players.get(id).own.wheels, own.wheels);
        assert.deepEqual(cai.joining.host.players.get(id).own, {});

        // Kept with them as they leave (where a world server keeps its heroes)
        const left = [];

        hosting.onLeave = (_, __, character) => left.push(character);
        hosting.gone(bryn.peer);
        assert.deepEqual(left[0].wheels, own.wheels);
        assert.deepEqual(left[0].pin, [13, 31]);
    });

    it("tells who's in the world now as they'd be kept were they to leave now: their character, with their company, where and how they are (app/together.js keepVisitors)", () => {
        const { host, hosting, join } = opened();
        const bryn = join(guest("Bryn"));
        const id = hosting.players.get(bryn.peer);
        const left = [];

        host.players.get(id).roll = [{ name: "Odd", calling: "mage", level: 2, byname: null, gone: "dismissed", kills: 1, day: 1, from: null }];

        const [present] = hosting.present();

        assert.equal(hosting.present().length, 1);
        assert.equal(present.hero.name, "Bryn");
        assert.deepEqual(present.roll.map(({ name }) => name), ["Odd"]);
        assert.ok(present.place && present.vitals);

        // (The same as they're kept when they go)
        hosting.onLeave = (_, __, character) => left.push(character);
        hosting.gone(bryn.peer);
        assert.deepEqual({ ...left[0], vitals: null }, { ...present, vitals: null });
        assert.deepEqual(hosting.present(), []);
    });

    it("takes out of the world anyone who left while the host's link was down (the relay's word of who's still here)", () => {
        const { host, hosting, join, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const left = [];

        join(guest("Cai"));
        hosting.onLeave = (id) => left.push(id);
        hosting.still([bryn.peer]);
        deliver();
        assert.deepEqual(left, ["guest-2"]);
        assert.ok(host.players.has("guest-1"));
        assert.ok(!host.players.has("guest-2"));
        assert.deepEqual([...hosting.players.keys()], [bryn.peer]);
    });

    it("tells a player turned away for another version which is the newer, and what to do about it", () => {
        const older = NET_VERSION - 1;
        const newer = NET_VERSION + 1;

        // (A player's own world: its host reloads theirs; this game reloads for the newest)
        assert.match(versionWords(older), /^That world plays an older version of the game than yours\. Ask whoever's hosting it to reload/);
        assert.match(versionWords(newer), /^That world plays a newer version of the game than yours\. Reload this page for the newest version\.$/);

        // (A world server: its own page always matches; its owner updates it)
        assert.match(versionWords(older, { server: true }), /^That server plays an older version .* Open the game from the server itself .* or ask its owner to update it\.$/);
        assert.match(versionWords(newer, { server: true }), /^That server plays a newer version .* Reload this page for the newest version, or open the game from the server itself/);

        // (One made before it said its version: which is newer can't be told)
        assert.match(versionWords(undefined, { server: true }), /^That server plays another version of the game than yours\. Open the game from the server itself/);
        assert.deepEqual([older, newer, undefined].map(versionShort), ["An older version of the game", "A newer version of the game: reload this page", "Another version of the game"]);
    });

    it("turns away a game of another version, a character that isn't one, and anyone when the world's full", () => {
        const { hosting, post, deliver } = opened();
        const refusals = [];
        const said = [];
        const hear = (peer) => {
            const joining = new Joining({ send: (text) => post.push({ from: peer, text }) });

            joining.onRefused = (reason, message) => {
                refusals.push(reason);
                said.push(message);
            };

            return joining;
        };

        // (Heard directly: another version, told the host's, for the joiner to say which is the newer)
        hosting.send = (peer, text) => hear(peer).hear(text);
        // (A game of the version before meeting this host is told this host's version, as one of
        // the version after is: its own words for it, versionWords above, say the host's the
        // newer and to reload; and this game, told an older host's, that the host's to reload)
        hosting.hear("p8", encode({ kind: "hello", version: NET_VERSION - 1, character: guest("Older") }));
        assert.deepEqual(refusals, ["version"]);
        assert.equal(said[0].net, NET_VERSION);
        assert.match(versionWords(said[0].net - 1), /older version of the game than yours\. Ask whoever's hosting it to reload/);
        assert.match(versionWords(said[0].net + 1), /newer version of the game than yours\. Reload this page/);
        refusals.length = 0;
        said.length = 0;
        hosting.hear("p9", encode({ kind: "hello", version: NET_VERSION + 1, character: guest("Old") }));
        hosting.hear("p9", encode({ kind: "hello", version: NET_VERSION, character: { hero: { name: "" } } }));
        assert.deepEqual(refusals, ["version", "character"]);
        assert.equal(said[0].net, NET_VERSION);
        assert.equal(said[1].net, undefined);

        // (As many as it takes, `most`: the game's own number, unless whoever runs it sets another,
        // as a world server does from its world's setting and its own ceiling: test/caps.test.js)
        assert.equal(hosting.most, MOST_PLAYERS);

        for (let k = 1; k < hosting.most; k++) {
            hosting.hear(`q${k}`, encode({ kind: "hello", version: NET_VERSION, character: guest(`G${k}`) }));
        }

        hosting.hear("p10", encode({ kind: "hello", version: NET_VERSION, character: guest("One too many") }));
        assert.deepEqual(refusals, ["version", "character", "full"]);
        deliver();

        // (Nonsense is ignored)
        hosting.hear("p11", "not what's said at all");
        hosting.hear("p11", encode({ kind: "command", seq: 1, command: { type: "stop" } }));
    });

    it("brings a character in safe: its people one there is, its name trimmed, only real followers, each made whole and no more than one can be; their roll", () => {
        const safe = characterFrom({ hero: { name: "  Ada the Bold of the Long Marches  ", shape: {}, look: {}, weapon: "sword", race: "goblin", parts: ["catEars", 3] }, followers: [{ name: "Tam", calling: "warrior" }, { name: "Bad", calling: "dragon" }], talks: { knowledge: ["x", 1] } });

        assert.equal(safe.hero.name, "Ada the Bold of the");
        assert.equal(safe.hero.race, "human");
        assert.deepEqual(safe.hero.parts, ["catEars"]);
        assert.deepEqual(safe.followers, [{ name: "Tam", calling: "warrior", sex: "m", seed: 1, people: "human", from: null, level: 1, xp: 0, wounds: 0, owed: 0, gear: { mainHand: null, body: null }, record: freshRecord(), called: null, picks: [], renowned: null }]);
        assert.deepEqual(safe.talks.knowledge, ["x"]);
        assert.deepEqual(safe.roll, []);

        // (A hired adventurer grown past what one can be, in what they can't wear, chosen ways that
        // aren't: brought in as one could be; their roll only those who were)
        const grown = characterFrom({
            hero: { name: "Ada", shape: {}, look: {}, weapon: "sword" },
            followers: [
                { name: "Tam", calling: "ranger", level: 99, xp: -5, wounds: 7, owed: 1e9, gear: { mainHand: { id: "sword" }, body: { id: "mail", level: 999, junk: "x".repeat(99) } }, picks: ["hardy", "flying", "hardy"], renowned: "immortal", called: "  Tammy  ", record: { kills: 3.5, slain: { Wolfsbane: 30, Dragonbane: 9 }, nemesis: "nobody" }, away: true },
                { name: "Pip", calling: "warrior", gear: { mainHand: { id: "sword", quality: "rare" }, body: { id: "mail", level: 50 } } },
            ],
            roll: [{ name: "Bryn", calling: "mage", level: 4, gone: "fallen", kills: 12, day: 3, byname: null, from: "home:guild-1/adventurer" }, { name: "Odd", calling: "mage", gone: "eaten" }, "x"],
        });
        const [tam, pip] = grown.followers;

        assert.equal(tam.level, 10);
        assert.equal(tam.xp, 0);
        assert.equal(tam.wounds, 2, "(no more wounds than one still standing can have)");
        assert.equal(tam.owed, 9999);
        assert.deepEqual(tam.gear, { mainHand: null, body: { id: "mail", quality: "common", level: 100 } }, "(a sword's no ranger's; mail as it can be, and nothing else of it)");
        assert.deepEqual(pip.gear, { mainHand: { id: "sword", quality: "rare" }, body: null }, "(mail made for the mighty: not for one of the first level)");
        assert.deepEqual(tam.picks, ["hardy"]);
        assert.equal(tam.renowned, null);
        assert.equal(tam.called, "Tammy");
        assert.deepEqual({ kills: tam.record.kills, slain: tam.record.slain, nemesis: tam.record.nemesis }, { kills: 0, slain: { Wolfsbane: 30 }, nemesis: null });
        assert.equal(tam.away, true, "(mending at the guild still)");
        assert.deepEqual(grown.roll, [{ name: "Bryn", calling: "mage", level: 4, byname: null, gone: "fallen", kills: 12, day: 3, from: "home:guild-1/adventurer" }]);
        assert.equal(characterFrom({ hero: { name: "Ada", shape: {}, look: {}, weapon: "cleaver" } }), null, "(not a weapon a player starts with)");
        assert.equal(characterFrom(null), null);
    });

    it("has every copy compare how the world stands every few steps, among what's done: none astray in a long play, one a hair off found at once; where the characters stand is sent only by a host asked to", () => {
        const { host, hosting, join, play, catchUp } = opened();
        const { joining } = join(guest("Bryn"));
        const me = () => host.battle.actor(HOST_PLAYER);
        const kinds = [];

        joining.onState = () => kinds.push("state");

        // (Both players walking about, their commands and the folk's going on)
        for (let round = 0; round < 60; round++) {
            if (round % 10 === 0) {
                host.command(HOST_PLAYER, { type: "move", to: [me().square[0] + (round % 20 ? -5 : 5), me().square[1] + 2], run: round % 30 === 0 });
                joining.command({ type: "move", to: [Math.floor(me().x) + 3, Math.floor(me().y) - 2] });
            }

            play(CHECK_EVERY);
            catchUp(joining);
        }

        // (A fifth of a second apart: the sum, among what's done. Nothing else is sent for it)
        assert.equal(CHECK_EVERY * STEP_MS, 200);
        assert.equal(joining.checks, 60);
        assert.equal(joining.motionChecks, 0);
        assert.equal(joining.desyncs, 0);
        assert.equal(joining.resyncs, 0);
        assert.deepEqual(kinds, []);
        assert.ok(hosting.sent.ops > 0);
        assert.equal(hosting.sent.motion, undefined, "no motion stream");
        assert.equal(joining.received.motion, undefined);

        const index = joining.host.battle.actors.findIndex(({ id }) => id === "guest-1");
        const theirs = joining.host.battle.actors[index];

        // (Their last walk done, however the town's market lies in their way)
        for (let more = 0; more < 20 && theirs.progress !== null; more++) {
            play(CHECK_EVERY);
            catchUp(joining);
        }

        assert.equal(theirs.progress, null, "(standing: the copy's guest stays put, nudged)");

        // (Four millimetres off: found the next time the sum comes, a fifth of a second on, and
        // set right. The motion stream let a centimetre by; the sum lets nothing)
        theirs.x += 0.004;
        play(CHECK_EVERY);
        catchUp(joining);
        assert.equal(joining.desyncs, 1);
        assert.deepEqual(kinds, ["state"]);
        assert.deepEqual(positions(joining.host), positions(host));

        play(CHECK_EVERY * 4);
        catchUp(joining);
        assert.equal(joining.desyncs, 1);
        assert.equal(joining.host.checksum(), host.checksum());

        // A host asked to send where its characters stand as well (the motion stream: Hosting
        // sendsPlaces) does, every MOTION.every steps, and a copy compares them as it did
        const checks = joining.checks;

        hosting.sendsPlaces = true;

        for (let round = 0; round < 10; round++) {
            play(MOTION.every);
            catchUp(joining);
        }

        assert.equal(joining.motionChecks, 10);
        assert.equal(joining.checks, checks + (10 * MOTION.every) / CHECK_EVERY);
        assert.ok(hosting.sent.motion > 0);
        assert.equal(joining.received.motion, hosting.sent.motion);
        assert.equal(joining.desyncs, 1);

        // (Two centimetres off, with the sums not looked at: the places alone find it)
        joining.host.battle.actor("guest-1").x += 0.02;
        play(MOTION.every);
        joining.queue = joining.queue.filter(([op]) => op !== "k");
        catchUp(joining);
        assert.equal(joining.desyncs, 2);
        assert.deepEqual(kinds, ["state", "state"]);
    });

    it("stamps each sending with the host's step; times a word to the host and back by the joiner's clock", () => {
        const { host, join, play, post, deliver } = opened();
        let now = 1000;
        const { joining } = join(guest("Bryn"), { clock: () => now });
        const heard = [];
        const hear = joining.hear.bind(joining);

        joining.hear = (text) => {
            heard.push(decode(text));
            hear(text);
        };

        play(CHECK_EVERY);
        assert.deepEqual(heard.map(({ kind }) => kind), ["ops", "self"]);
        assert.deepEqual(heard[0].ops.at(-1), ["k", host.checksum()], "how the world should stand, the last of what's done");
        assert.ok(heard.every(({ step }) => step === host.battle.time / STEP_MS));
        assert.equal(joining.hostStep, host.battle.time / STEP_MS);

        const pongs = [];

        joining.onPong = (ms) => pongs.push(ms);
        assert.equal(joining.rtt, null);
        joining.ping();
        now += 80;
        deliver();
        assert.equal(joining.rtt, 80);

        joining.ping();
        now += 40;
        deliver();
        assert.equal(joining.rtt, 75, "(smoothed)");
        assert.deepEqual(pongs, [80, 40], "each as it was heard (for the downloader)");
        assert.ok(post.length === 0);
    });

    it("has a joined game tell the host how long a word to it and back's been taking, with each ping: the slowest of them the host's to show", () => {
        const { hosting, join, deliver } = opened();
        let clock = 0;
        const first = join(guest("Bryn"), { clock: () => clock });
        const second = join(guest("Cai"), { clock: () => clock });

        assert.equal(hosting.slowest(), null, "none timed yet");

        // (Each times a round trip; told the next time it pings)
        first.joining.ping();
        clock += 120;
        deliver();
        second.joining.ping();
        clock += 300;
        deliver();
        assert.deepEqual([first.joining.lately, second.joining.lately], [120, 300]);
        first.joining.ping();
        second.joining.ping();
        deliver();

        assert.equal(hosting.slowest(), 300);

        // (Gone: theirs no longer counted)
        hosting.gone(second.peer);
        assert.equal(hosting.slowest(), 120);
    });

    it("says how long a word to the host and back's taken lately by the middle of the latest few round trips, the first held up as the world's built soon forgotten", () => {
        let now = 0;
        const sent = [];
        const joining = new Joining({ send: (text) => sent.push(decode(text)), clock: () => now });
        const trip = (ms) => {
            joining.ping();

            const { t } = sent.at(-1);

            now += ms;
            joining.hear(encode({ kind: "pong", t, step: 0 }));
        };

        assert.equal(joining.lately, null, "none timed yet");
        joining.ping();
        assert.equal(sent.at(-1).rtt, undefined, "nothing to tell the host yet");

        // (The first held up 15 s, the page busy building the world; then a quick link)
        trip(15000);
        assert.equal(joining.lately, 15000);
        trip(40);
        assert.equal(joining.lately, 40, "of two, the quicker");
        trip(60);
        assert.equal(joining.lately, 60);
        assert.ok(joining.rtt > 5000, "smoothed, still slow to forget it");

        // (Told the host with the next ping)
        joining.ping();
        assert.equal(sent.at(-1).rtt, 60);

        // (Only the latest LATELY count: a slow link's slow)
        for (let k = 0; k < LATELY; k++) {
            trip(500 + k);
        }

        assert.equal(joining.lately, 502);
        assert.equal(joining.trips.length, LATELY);
    });

    it("keeps steps in hand to cover how late the host's steps come, all but the latest few: the fewest when they come evenly; more while a link's held up often enough (a phone's), till it's been steady a while; none counted over a pause", () => {
        let now = 0;
        const joining = new Joining({ send: () => {}, clock: () => now });
        let step = 0;
        // (The host sends each step as it's done, each taking 60 ms to come and `late` more: in
        // order, those after one held up coming at once with it)
        const arrive = (late = 0) => {
            step++;
            now = Math.max(now, step * STEP_MS + 60 + late);
            joining.hear(encode({ kind: "ops", step, ops: [["a", STEP_MS, 1]] }));
        };

        for (let k = 0; k < 400; k++) {
            arrive();
        }

        assert.equal(joining.jitter, 0);
        assert.equal(joining.delay, PLAYOUT.least);

        // (Held up a moment once: too seldom to keep more in hand for)
        arrive(300);
        assert.equal(joining.delay, PLAYOUT.least);

        // (Held up 300 ms every second, as a weak mobile signal can be: the 300 ms not all
        // covered, the rest of the way run on, game.js RUN_ON)
        for (let k = 0; k < 400; k++) {
            arrive(k % 20 === 0 ? 300 : 0);
        }

        assert.ok(joining.jitter >= 100 && joining.jitter < 300, `${joining.jitter} ms`);
        assert.equal(joining.delay, Math.ceil(joining.jitter / STEP_MS));

        // (Steadily again: more kept in hand a while, then the fewest)
        for (let k = 0; k < 10; k++) {
            arrive();
        }

        assert.ok(joining.delay > PLAYOUT.least, "for a while after");

        for (let k = 0; k < PLAYOUT.remember / STEP_MS; k++) {
            arrive();
        }

        assert.equal(joining.delay, PLAYOUT.least);

        // (However late they come, no more than the most)
        for (let k = 0; k < 400; k++) {
            arrive(k % 20 === 0 ? 900 : 0);
        }

        assert.equal(joining.delay, PLAYOUT.most);

        // (Over a pause, the host's steps stopped: not late)
        for (let k = 0; k < PLAYOUT.remember / STEP_MS; k++) {
            arrive();
        }

        assert.equal(joining.delay, PLAYOUT.least);
        joining.hear(encode({ kind: "paused", paused: true, why: "away" }));
        now += 30000;
        joining.hear(encode({ kind: "paused", paused: false }));
        arrive(30000);
        arrive(30000);
        assert.equal(joining.delay, PLAYOUT.least);
    });

    it("plays the host's steps a little slower or faster to keep them in hand: seldom stopping when they come unevenly, never far behind", () => {
        // (A copy that does nothing, as a stand-in: only the timing's tried here)
        const stand = { advance: () => [], replay: [], replaying() {} };
        // The host steps every 50 ms, sends what it's done every 100 ms or so (as its frames
        // fall), each sending taking 60 ms and up to 150 more (in order: one never overtakes
        // another); a joined game draws a frame every 1/60 s, playing steps as they're due
        const simulate = (paced) => {
            let now = 0;
            let seed = 7;
            const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
            const joining = new Joining({ send: () => {}, clock: () => now });
            const coming = [];
            let [sentStep, sentAt, last, accumulator, stalls, frames, most] = [0, 0, 0, 0, 0, 0, 0];

            joining.attach(stand);

            for (now = 0; now < 120000; now += 1000 / 60) {
                // (The host's sendings, as they go and come)
                if (now - sentAt >= 100) {
                    const step = Math.floor(now / STEP_MS);

                    last = Math.max(last, now + 60 + random() * 150);
                    coming.push({ at: last, text: encode({ kind: "ops", step, ops: [["a", STEP_MS, step - sentStep]] }) });
                    [sentStep, sentAt] = [step, now];
                }

                while (coming.length && coming[0].at <= now) {
                    joining.hear(coming.shift().text);
                }

                // (The joined game's frame: as game.js #tick plays it)
                const dt = 1000 / 60;

                accumulator += dt * (paced ? joining.pace(dt) : 1);

                while (accumulator >= STEP_MS) {
                    if (!joining.step()) {
                        accumulator = Math.min(accumulator, STEP_MS);
                        stalls += now > 5000 ? 1 : 0;
                        break;
                    }

                    accumulator -= STEP_MS;
                }

                for (let extra = 0; joining.behind > (paced ? joining.delay : 0) + PACE.behind && extra < PACE.catchUp; extra++) {
                    joining.step();
                }

                frames++;
                most = Math.max(most, now > 5000 ? sentStep - (joining.hostStep - joining.behind) : 0);
            }

            return { stalls: stalls / frames, most, delay: joining.delay };
        };

        const asTheyCome = simulate(false);
        const paced = simulate(true);

        assert.ok(paced.stalls < asTheyCome.stalls / 3, `${(paced.stalls * 100).toFixed(1)}% of frames stopped, against ${(asTheyCome.stalls * 100).toFixed(1)}%`);
        assert.ok(paced.delay > PLAYOUT.least && paced.delay <= PLAYOUT.most, `${paced.delay} steps`);
        assert.ok(paced.most <= PLAYOUT.most + PACE.behind + 6, `${paced.most} steps behind at most`);
    });

    it("keeps what it's told of when a world's adopted in place", () => {
        const host = new Host(buildWorld({ seed: 2 }), { populate: false });
        const seen = [];

        host.join({ id: HOST_PLAYER, hero: HERO });

        const kept = host.snapshot();

        host.recorder = (op) => seen.push(op[0]);
        host.advance(STEP_MS);
        host.adopt(kept);
        assert.equal(host.battle.time, 0);
        host.advance(STEP_MS);
        assert.deepEqual(seen, ["a", "a"]);
        assert.throws(() => host.adopt({ version: -1 }), /another version/);
    });

    it("says a line to the sayer's party alone: heard by each in it (the sayer too), sent to no one else; tidied, held to its length, too many too quickly held back, and none said out of a party", () => {
        const { host, hosting, join, deliver, play, catchUp } = opened();
        const bryn = join(guest("Bryn"));
        const cass = join(guest("Cass"));
        const heard = { host: [], bryn: [], cass: [] };
        const unsaid = { bryn: [], cass: [] };

        hosting.onChat = (line) => heard.host.push(line);

        for (const [who, { joining }] of [["bryn", bryn], ["cass", cass]]) {
            joining.onChat = (line) => heard[who].push(line);
            joining.onUnsaid = (reason) => unsaid[who].push(reason);
        }

        // (The host and Bryn a party; Cass in none)
        assert.equal(host.command(HOST_PLAYER, { type: "party", do: "invite", who: "guest-1" }).ok, true);
        bryn.joining.command({ type: "party", do: "accept" });
        deliver();
        play(1);
        catchUp(bryn.joining);
        catchUp(cass.joining);
        assert.deepEqual(host.partyFor("guest-1")?.members, [HOST_PLAYER, "guest-1"]);

        const toCass = [];
        const watch = hosting.send;

        hosting.send = (peer, text) => {
            if (peer === cass.peer) {
                toCass.push(text);
            }

            watch(peer, text);
        };

        // The host says a line: the host and Bryn hear it, Cass is never sent it
        assert.deepEqual(hosting.chat("Over here!"), { ok: true });
        deliver();
        assert.deepEqual(heard.host, [{ from: HOST_PLAYER, name: "Ada", text: "Over here!" }]);
        assert.deepEqual(heard.bryn, [{ from: HOST_PLAYER, name: "Ada", text: "Over here!" }]);

        // Bryn says one, run together: tidied, heard by both (Bryn too, as everyone hears it)
        assert.deepEqual(bryn.joining.chat("  On  my\n\tway!  "), { ok: true, pending: true });
        deliver();
        assert.deepEqual(heard.host.at(-1), { from: "guest-1", name: "Bryn", text: "On my way!" });
        assert.deepEqual(heard.bryn.at(-1), { from: "guest-1", name: "Bryn", text: "On my way!" });

        // Cass, in no party: not said, and told why; and nothing to say isn't sent
        assert.deepEqual(cass.joining.chat("Wait for me"), { ok: true, pending: true });
        deliver();
        assert.deepEqual(unsaid.cass, ["unpartied"]);
        assert.deepEqual(cass.joining.chat("   "), { ok: false, reason: "empty" });
        assert.deepEqual(hosting.chat("\u0007"), { ok: false, reason: "empty" });
        assert.deepEqual(heard.cass, []);
        assert.ok(toCass.every((text) => decode(text).kind === "unsaid"), "(nothing said in the party ever sent to Cass)");

        // Held to its length (whole characters), and too many too quickly held back
        assert.equal(chatLine("x".repeat(CHAT.most + 50)).length, CHAT.most);
        assert.equal([...chatLine("🗡".repeat(CHAT.most + 1))].length, CHAT.most);

        for (let k = 1; k < CHAT.burst; k++) {
            assert.deepEqual(hosting.chat(`Line ${k}`), { ok: true });
        }

        assert.deepEqual(hosting.chat("One too many"), { ok: false, reason: "chatty" });
        play(CHAT.burstMs / STEP_MS + 1);
        assert.deepEqual(hosting.chat("Again"), { ok: true });
        deliver();
        assert.equal(heard.bryn.at(-1).text, "Again");

        // (Not done to the world: every copy the same as ever)
        catchUp(bryn.joining);
        catchUp(cass.joining);
        assert.equal(bryn.joining.host.checksum(), host.checksum());
        assert.equal(cass.joining.host.checksum(), host.checksum());
    });

    it("shouts a line to every player near on the sayer's map, in their party or not, and to no one further; one who's turned shouts off is sent none and can't shout; the same line again and too many at once refused", () => {
        const { host, hosting, join, deliver, play } = opened();
        const bryn = join(guest("Bryn"));
        const cass = join(guest("Cass"));
        const heard = { host: [], bryn: [], cass: [] };
        const unsaid = { bryn: [], cass: [] };

        hosting.onChat = (line) => heard.host.push(line);

        for (const [who, { joining }] of [["bryn", bryn], ["cass", cass]]) {
            joining.onChat = (line) => heard[who].push(line);
            joining.onUnsaid = (reason) => unsaid[who].push(reason);
        }

        assert.deepEqual(DMS_TAKEN, { party: true, world: true, shout: true });
        assert.deepEqual(SHOUT, { reach: 60, burst: 3, burstMs: 10000 });

        // Bryn, in no party, shouts: heard by all three, each where they came in
        assert.deepEqual(bryn.joining.chat("Anyone selling arrows?", { shout: true }), { ok: true, pending: true });
        deliver();

        const first = { from: "guest-1", name: "Bryn", text: "Anyone selling arrows?", shout: true };

        assert.deepEqual(heard, { host: [first], bryn: [first], cass: [first] });

        // Cass turns shouts off: sent none, and can't shout
        cass.joining.takeDms({ shout: false });
        deliver();
        assert.deepEqual(hosting.chat("By the well", { shout: true }), { ok: true });
        deliver();
        assert.deepEqual(heard.bryn.at(-1), { from: HOST_PLAYER, name: "Ada", text: "By the well", shout: true });
        assert.deepEqual(heard.host.at(-1), heard.bryn.at(-1));
        assert.equal(heard.cass.length, 1);
        cass.joining.chat("Hello?", { shout: true });
        deliver();
        assert.deepEqual(unsaid.cass, ["shoutsOff"]);
        assert.equal(heard.bryn.length, 2, "(what one who's turned shouts off shouts, heard by no one)");

        // The same line again, refused; and a fourth within ten seconds
        assert.deepEqual(hosting.chat("By the well", { shout: true }), { ok: false, reason: "repeated" });
        assert.deepEqual(hosting.chat("Two", { shout: true }), { ok: true });
        assert.deepEqual(hosting.chat("Three", { shout: true }), { ok: true });
        assert.deepEqual(hosting.chat("Four", { shout: true }), { ok: false, reason: "chatty" });
        assert.deepEqual(bryn.joining.chat("Mine aren't counted with yours", { shout: true }), { ok: true, pending: true });
        deliver();
        assert.equal(heard.host.at(-1).text, "Mine aren't counted with yours");
        assert.deepEqual(unsaid.bryn, []);

        const until = host.battle.time + SHOUT.burstMs;

        while (host.battle.time <= until) {
            play(1);
        }

        assert.deepEqual(hosting.chat("Four", { shout: true }), { ok: true });
        deliver();

        // Bryn further off than a shout carries: not heard there, nor Bryn's here
        const told = heard.bryn.length;

        host.battle.actor("guest-1").x += SHOUT.reach + 1;
        assert.deepEqual(hosting.chat("Still there?", { shout: true }), { ok: true });
        bryn.joining.chat("Over here", { shout: true });
        deliver();
        assert.equal(heard.host.at(-1).text, "Still there?");
        assert.equal(heard.bryn.length, told + 1);
        assert.equal(heard.bryn.at(-1).text, "Over here", "(their own, heard back)");

        // On another map, however near
        host.battle.actor("guest-1").x -= SHOUT.reach + 1;
        host.battle.actor("guest-1").map = "elsewhere";
        play(Math.ceil(SHOUT.burstMs / 50));
        hosting.chat("And now?", { shout: true });
        deliver();
        assert.notEqual(heard.bryn.at(-1).text, "And now?");
    });

    it("says a line to the area (the scaling plan's 2-27): to every player in the sayer's settlement, however far across it, in their party or not, and to no one out of it; out in the wilds, to those on the same 256 m of land; counted with their shouts, heard by those who take shouts, and refused where a world has it off", () => {
        const { host, hosting, join, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const cass = join(guest("Cass"));
        const heard = { host: [], bryn: [], cass: [] };
        const unsaid = { bryn: [], cass: [] };

        hosting.onChat = (line) => heard.host.push(line);

        for (const [who, { joining }] of [["bryn", bryn], ["cass", cass]]) {
            joining.onChat = (line) => heard[who].push(line);
            joining.onUnsaid = (reason) => unsaid[who].push(reason);
        }

        assert.deepEqual(AREA_CHAT, { burst: SHOUT.burst, burstMs: SHOUT.burstMs });
        assert.ok(CHAT_REFUSED.includes("areaOff"));
        assert.ok(REFUSALS.areaOff);

        const [ada, b, c] = [HOST_PLAYER, "guest-1", "guest-2"].map((id) => host.battle.actor(id));
        const home = host.chatArea(HOST_PLAYER);

        // (All three where they came in: the start town)
        assert.match(home, /^town:/);
        assert.deepEqual([host.chatArea("guest-1"), host.chatArea("guest-2")], [home, home]);

        // Bryn across the town, further than a shout carries: her line to the area heard by all
        // (the two a little either side of where they came in, by its middle)
        const [mx, my] = [ada.x, ada.y];
        const across = [[1, 0], [0, 1], [1, 1], [1, -1]].find(([dx, dy]) => {
            const far = (SHOUT.reach + 4) / 2 / Math.hypot(dx, dy);

            Object.assign(ada, { x: mx - dx * far, y: my - dy * far });
            Object.assign(b, { x: mx + dx * far, y: my + dy * far });

            return host.chatArea(HOST_PLAYER) === home && host.chatArea("guest-1") === home;
        });

        assert.ok(across, "(two places in the town further apart than a shout carries)");
        assert.ok(Math.hypot(b.x - ada.x, b.y - ada.y) > SHOUT.reach);
        Object.assign(c, { x: mx, y: my });
        assert.deepEqual(bryn.joining.chat("Is the smith open?", { area: true }), { ok: true, pending: true });
        deliver();

        const first = { from: "guest-1", name: "Bryn", text: "Is the smith open?", area: true };

        assert.deepEqual(heard, { host: [first], bryn: [first], cass: [first] });

        // Cass out in the wilds, a kilometre off: not in the town's area, nor it in hers
        Object.assign(c, { x: ada.x + 1000, y: ada.y + 1000 });

        const wilds = host.chatArea("guest-2");

        assert.match(wilds, /^cell:-?\d+,-?\d+$/);
        assert.deepEqual(hosting.chat("Aye, till dusk", { area: true }), { ok: true });
        cass.joining.chat("Anyone out here?", { area: true });
        deliver();
        assert.deepEqual(heard.bryn.at(-1), { from: HOST_PLAYER, name: "Ada", text: "Aye, till dusk", area: true });
        assert.deepEqual(heard.cass.map(({ text }) => text), ["Is the smith open?", "Anyone out here?"], "(her own, heard back; not the town's)");
        assert.equal(heard.host.at(-1).text, "Aye, till dusk");

        // Bryn out to the same stretch of land as Cass: heard there; a cell over, not
        Object.assign(b, { x: c.x + 5, y: c.y });
        assert.equal(host.chatArea("guest-1"), wilds);
        cass.joining.chat("There you are", { area: true });
        deliver();
        assert.equal(heard.bryn.at(-1).text, "There you are");
        b.x += 256;
        assert.notEqual(host.chatArea("guest-1"), wilds);
        cass.joining.chat("Gone again?", { area: true });
        deliver();
        assert.equal(heard.bryn.at(-1).text, "There you are");

        // Counted with shouts: the same line again, and a fourth of either in ten seconds
        assert.deepEqual(hosting.chat("Aye, till dusk", { area: true }), { ok: false, reason: "repeated" });
        assert.deepEqual(hosting.chat("Two", { shout: true }), { ok: true });
        assert.deepEqual(hosting.chat("Three", { area: true }), { ok: true });
        assert.deepEqual(hosting.chat("Four", { area: true }), { ok: false, reason: "chatty" });

        // One who's turned shouts off: sent none of the area's, and can't say to it
        Object.assign(b, { x: c.x + 5, y: c.y });
        bryn.joining.takeDms({ shout: false });
        deliver();

        const told = heard.bryn.length;

        // (Cass's fourth in a while would be refused: a new speaker's count is her own)
        bryn.joining.chat("Hello?", { area: true });
        deliver();
        assert.deepEqual(unsaid.bryn, ["shoutsOff"]);
        assert.equal(heard.bryn.length, told);

        // A world with the channel off (a public one, till its chat's filtered): refused
        hosting.session.areaChat = false;
        assert.deepEqual(hosting.chat("Anyone?", { area: true }), { ok: false, reason: "areaOff" });
        bryn.joining.takeDms({ shout: true });
        bryn.joining.chat("Anyone?", { area: true });
        deliver();
        assert.deepEqual(unsaid.bryn, ["shoutsOff", "areaOff"]);
        // (A public world's too, since its typed chat can be blocked, reported and filtered: 6B-5, 6B-6, 6B-8)
        assert.deepEqual([areaChatFor({}), areaChatFor({ public: false }), areaChatFor({ public: true })], [true, true, true]);
        assert.ok(readFileSync(new URL("../server/world-worker.js", import.meta.url), "utf8").includes("hosting.session.areaChat = areaChatFor(settings);"));
        // (And a shout's still a shout there)
        assert.equal(hosting.chat("Still here", { shout: true }).reason, "chatty");
    });

    it("says a phrase of the quick chat's by its id (the scaling plan's 2-36): the table's words said, whatever came with the id, and the line marked `quick` to all who hear it; an id that's no phrase's refused; and words typed to say the same not marked", () => {
        const { host, hosting, join, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const heard = { host: [], bryn: [] };
        const unsaid = [];

        hosting.onChat = (line) => heard.host.push(line);
        bryn.joining.onChat = (line) => heard.bryn.push(line);
        bryn.joining.onUnsaid = (reason) => unsaid.push(reason);
        host.command(HOST_PLAYER, { type: "party", do: "invite", who: "guest-1" });
        bryn.joining.command({ type: "party", do: "accept" });
        deliver();

        assert.ok(CHAT_REFUSED.includes("noPhrase") && REFUSALS.noPhrase);
        assert.deepEqual([quickText(1), quickText(QUICK_CHAT.length), quickText(0), quickText(QUICK_CHAT.length + 1), quickText(1.5), quickText("1"), quickText(undefined)], ["On my way!", QUICK_CHAT.at(-1).text, null, null, null, null, null]);

        // The host's own, and a guest's: the phrase's words, marked with its id
        assert.deepEqual(hosting.chat("", { quick: 4 }), { ok: true });
        assert.deepEqual(bryn.joining.chat("", { quick: 1 }), { ok: true, pending: true });
        deliver();

        const [help, coming] = [{ from: HOST_PLAYER, name: "Ada", text: "Help!", quick: 4 }, { from: "guest-1", name: "Bryn", text: "On my way!", quick: 1 }];

        assert.deepEqual(heard, { host: [help, coming], bryn: [help, coming] });

        // Words typed to say the same: said, and not marked
        assert.deepEqual(bryn.joining.chat("On my way!"), { ok: true, pending: true });
        deliver();
        assert.deepEqual(heard.host.at(-1), { from: "guest-1", name: "Bryn", text: "On my way!" });
        assert.equal("quick" in heard.bryn.at(-1), false);

        // An id with other words beside it (a game that's been tampered with): the table's said
        bryn.joining.send(encode({ kind: "chat", text: "Meet me at the docks at nine", quick: 6 }));
        deliver();
        assert.deepEqual(heard.host.at(-1), { from: "guest-1", name: "Bryn", text: "Thanks!", quick: 6 });

        // An id out of range, or no id at all: refused, nothing said; a game told at once of its own
        const said = heard.host.length;

        assert.deepEqual(hosting.chat("Hello", { quick: 0 }), { ok: false, reason: "noPhrase" });
        assert.deepEqual(bryn.joining.chat("Hello", { quick: QUICK_CHAT.length + 1 }), { ok: false, reason: "noPhrase" });

        for (const quick of [0, -1, QUICK_CHAT.length + 1, 2.5, "3", null, true]) {
            bryn.joining.send(encode({ kind: "chat", text: "Hello", quick }));
        }

        deliver();
        assert.deepEqual(unsaid, Array(7).fill("noPhrase"));
        assert.equal(heard.host.length, said);

        // On every channel: a shout's, the squad's and a direct message's marked the same
        assert.deepEqual(hosting.chat("", { quick: 9, shout: true }), { ok: true });
        assert.deepEqual(hosting.chat("", { quick: 6, to: "guest-1" }), { ok: true });
        deliver();
        assert.deepEqual(heard.bryn.slice(-2), [{ from: HOST_PLAYER, name: "Ada", text: "Over here!", shout: true, quick: 9 }, { from: HOST_PLAYER, name: "Ada", text: "Thanks!", to: "guest-1", toName: "Bryn", dm: "party", quick: 6 }]);
    });

    it("never sends a line to one who's blocked its sayer, and says nothing for one who may not chat, where whoever runs the world says so (the scaling plan's 6B-5): nobody by default; a game's block handed on", () => {
        const { host, hosting, join, deliver } = opened();
        const [bryn, cass] = ["Bryn", "Cass"].map((name) => join(guest(name)));
        const heard = { host: [], bryn: [], cass: [] };
        const unsaid = { bryn: [], cass: [] };
        const missed = [];
        // (Who heard what's been said since; and the world moved on, past its hold on how much one says at once)
        const told = () => {
            deliver();

            const lines = Object.fromEntries(Object.entries(heard).map(([who, lines]) => [who, lines.splice(0)]));

            host.advance(15000);
            deliver();

            return Object.entries(lines).filter(([, lines]) => lines.length).map(([who]) => who);
        };

        hosting.onChat = (line) => heard.host.push(line.text);

        for (const [who, { joining }] of [["bryn", bryn], ["cass", cass]]) {
            joining.onChat = (line) => heard[who].push(line.text);
            joining.onUnsaid = (reason) => unsaid[who].push(reason);
        }

        bryn.joining.onMissed = (count) => missed.push(count);
        host.command(HOST_PLAYER, { type: "party", do: "invite", who: "guest-1" });
        bryn.joining.command({ type: "party", do: "accept" });
        deliver();
        assert.ok(CHAT_REFUSED.includes("silenced") && REFUSALS.silenced);
        assert.deepEqual([hosting.blocks("guest-2", "guest-1"), hosting.mayChat("guest-1"), hosting.onBlock], [false, true, null]);

        // Nobody blocked: a shout to everyone near, a party line to the party, a message to one
        bryn.joining.chat("A shout", { shout: true });
        assert.deepEqual(told(), ["host", "bryn", "cass"]);

        // Cass and the host have blocked Bryn: his shout is his alone to hear, his party line
        // (the host's in his party) too, and a message to Cass goes nowhere. He's told nothing:
        // each looks said, none "missed"
        const blocked = new Set(["guest-2 guest-1", `${HOST_PLAYER} guest-1`]);
        const said = [];

        hosting.blocks = (member, from) => blocked.has(`${member} ${from}`);
        hosting.onSaid = (line, to) => said.push([line.text, [...to].sort()]);
        bryn.joining.chat("Shouted", { shout: true });
        assert.deepEqual(told(), ["bryn"]);
        bryn.joining.chat("To my party");
        assert.deepEqual(told(), ["bryn"]);
        bryn.joining.chat("To Cass", { to: "guest-2" });
        assert.deepEqual(told(), ["bryn"]);
        bryn.joining.chat("", { shout: true, quick: 13 });
        assert.deepEqual(told(), ["bryn"], "(a phrase neither)");
        assert.deepEqual([unsaid.bryn, missed], [[], []]);
        assert.deepEqual(said.map(([, to]) => to), Array(4).fill(["guest-1"]), "(and whoever keeps what's said is told who it went to)");

        // The other way it's as ever: a block is one way
        cass.joining.chat("Cass shouts", { shout: true });
        assert.deepEqual(told(), ["host", "bryn", "cass"]);
        hosting.chat("The host to the party");
        assert.deepEqual(told(), ["host", "bryn"]);
        blocked.clear();
        bryn.joining.chat("Heard again", { shout: true });
        assert.deepEqual(told(), ["host", "bryn", "cass"]);

        // One who may not chat: nothing said on any channel, typed or a phrase; they hear as ever
        hosting.mayChat = (id) => id !== "guest-1";
        bryn.joining.chat("Shouted", { shout: true });
        bryn.joining.chat("To the area", { area: true });
        bryn.joining.chat("To my party");
        bryn.joining.chat("To Cass", { to: "guest-2" });
        bryn.joining.chat("", { quick: 13 });
        assert.deepEqual(told(), []);
        assert.deepEqual(unsaid.bryn, Array(5).fill("silenced"));
        cass.joining.chat("Cass shouts again", { shout: true });
        assert.deepEqual(told(), ["host", "bryn", "cass"]);
        hosting.mayChat = () => true;

        // A game says it's blocked someone, or no longer: handed to whoever runs the world, if
        // it's someone else there; nothing kept here
        const blocks = [];

        bryn.joining.block("guest-2");
        deliver();
        assert.deepEqual(blocks, [], "(nobody's keeping them: let go of)");
        hosting.onBlock = (peer, block) => blocks.push(block);
        bryn.joining.block("guest-2");
        bryn.joining.block("guest-2", false);
        bryn.joining.block("guest-1");
        bryn.joining.block("guest-9");
        bryn.joining.block(7);
        deliver();
        assert.deepEqual(blocks, [{ by: "guest-1", who: "guest-2", on: true }, { by: "guest-1", who: "guest-2", on: false }]);
    });

    it("has a typed shout or area line read by whoever runs the world before it's said (the scaling plan's 6B-8): refused, or said as they'd have it; a phrase and the party's lines never read; nothing read by default", () => {
        const { host, hosting, join, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const heard = [];
        const unsaid = [];
        const read = [];

        bryn.joining.onChat = (line) => heard.push(line.text);
        bryn.joining.onUnsaid = (reason) => unsaid.push(reason);
        host.command(HOST_PLAYER, { type: "party", do: "invite", who: "guest-1" });
        bryn.joining.command({ type: "party", do: "accept" });
        deliver();
        assert.ok(CHAT_REFUSED.includes("filtered") && REFUSALS.filtered);
        assert.equal(hosting.filter, null);

        const said = (text, how) => {
            heard.length = 0;
            bryn.joining.chat(text, how);
            deliver();
            host.advance(15000);
            deliver();

            return [...heard];
        };

        assert.deepEqual(said("Buy gold at example.com", { shout: true }), ["Buy gold at example.com"], "(nothing read)");

        hosting.filter = (text, how) => {
            read.push([text, how]);

            return text.includes("grobnar") ? { ok: false } : { ok: true, text: text.replace("example.com", "[link]") };
        };
        assert.deepEqual(said("Buy gold at example.com", { shout: true }), ["Buy gold at [link]"]);
        assert.deepEqual(said("To the area, example.com", { area: true }), ["To the area, [link]"]);
        assert.deepEqual(said("you grobnar", { shout: true }), []);
        assert.deepEqual(said("you grobnar", { area: true }), []);
        assert.deepEqual(unsaid, ["filtered", "filtered"]);
        assert.deepEqual(read.map(([, how]) => how), [{ area: false }, { area: true }, { area: false }, { area: true }]);

        // (Their party's lines, a direct message and a phrase: never read)
        read.length = 0;
        assert.deepEqual(said("you grobnar, in the party"), ["you grobnar, in the party"]);
        assert.deepEqual(said("", { shout: true, quick: 13 }), ["Hello!"]);
        assert.deepEqual([read, unsaid.length], [[], 2]);

        // (A filter that answers nothing, or leaves nothing: refused, or said as it was)
        hosting.filter = () => null;
        assert.deepEqual(said("Anything", { shout: true }), []);
        hosting.filter = () => ({ ok: true, text: "   " });
        assert.deepEqual(said("Something else", { shout: true }), ["Something else"]);
    });

    it("takes reports of players and tells whoever runs the world what's said (the scaling plan's 6B-6): nothing till the world says it takes them, each game told as it does and as it stops; a report of someone else for a reason there is handed on and answered; one muted has nothing shouted or said to the area; a game that knows none of it plays as before", () => {
        const { host, hosting, join, deliver } = opened();
        const [bryn, cass] = ["Bryn", "Cass"].map((name) => join(guest(name)));
        const told = { bryn: [], cass: [] };
        const answered = { bryn: [], cass: [] };
        const unsaid = [];
        const heard = [];

        for (const [who, { joining }] of [["bryn", bryn], ["cass", cass]]) {
            joining.onReports = (on) => told[who].push(on);
            joining.onReported = (how) => answered[who].push(how);
            joining.onChat = (line) => heard.push([who, line.text]);
        }

        bryn.joining.onUnsaid = (reason) => unsaid.push(reason);
        deliver();

        assert.deepEqual(REPORT_WHYS, ["abuse", "spam", "cheating", "underage", "other"]);
        assert.ok(REPORT_REFUSED.every((reason) => REFUSALS[reason]) && CHAT_REFUSED.includes("muted") && REFUSALS.muted);

        // A world that takes none (every world, till whoever runs it says): nobody's told
        // anything, a game sends nothing, and one sent all the same is refused
        assert.deepEqual([hosting.reports, hosting.onReport, hosting.onSaid, hosting.muted("guest-1")], [false, null, null, false]);
        assert.deepEqual(told, { bryn: [], cass: [] });
        assert.deepEqual(bryn.joining.report("guest-2", "spam"), { ok: false, reason: "reportsOff" });
        bryn.joining.reports = true;
        assert.deepEqual(bryn.joining.report("guest-2", "spam"), { ok: true, pending: true });
        deliver();
        assert.deepEqual(answered.bryn, [{ ok: false, reason: "reportsOff" }]);
        bryn.joining.reports = false;
        hosting.tellReports();
        deliver();
        assert.deepEqual(told, { bryn: [], cass: [] }, "(nothing said of none to one never told)");

        // It takes them: each game told once, and whoever comes in later as they do
        const made = [];

        hosting.reports = true;
        hosting.onReport = (peer, report) => {
            made.push(report);
            hosting.reported(peer, made.length < 2, made.length < 3 ? "reportMany" : "nonsense");
        };
        hosting.tellReports();
        hosting.tellReports();
        deliver();
        assert.deepEqual(told, { bryn: [true], cass: [true] });

        const dee = join(guest("Dee"));

        deliver();
        assert.equal(dee.joining.reports, true);
        assert.deepEqual(told, { bryn: [true], cass: [true] });

        // A report: handed to whoever runs the world, and their answer the reporter's
        answered.bryn.length = 0;
        assert.deepEqual(bryn.joining.report("guest-2", "underage"), { ok: true, pending: true });
        deliver();
        assert.deepEqual(made, [{ by: "guest-1", about: "guest-2", why: "underage" }]);
        assert.deepEqual(answered.bryn, [{ ok: true }]);
        bryn.joining.report("guest-2", "abuse");
        bryn.joining.report("guest-3", "other");
        deliver();
        assert.deepEqual(answered.bryn.slice(1), [{ ok: false, reason: "reportMany" }, { ok: false, reason: "reportsOff" }], "(a reason that isn't one answered as the world taking none)");

        // Of themselves, of nobody there, for no reason there is: never handed on
        assert.deepEqual(bryn.joining.report("guest-2", "because"), { ok: false, reason: "reportWhy" });
        assert.deepEqual(bryn.joining.report(7, "spam"), { ok: false, reason: "reportWho" });
        answered.bryn.length = 0;
        bryn.joining.report("guest-1", "spam");
        bryn.joining.report("guest-9", "spam");
        bryn.joining.send(JSON.stringify({ kind: "report", about: "guest-2", why: "because" }));
        deliver();
        assert.deepEqual(answered.bryn.map((how) => how.reason), ["reportWho", "reportWho", "reportWhy"]);
        assert.equal(made.length, 3);
        assert.deepEqual(answered.cass, []);

        // What's said, told to whoever runs the world: the line and who it went to
        const said = [];

        host.command(HOST_PLAYER, { type: "party", do: "invite", who: "guest-1" });
        bryn.joining.command({ type: "party", do: "accept" });
        deliver();
        hosting.onSaid = (line, to) => said.push([line.from, line.text, line.shout === true, [...to].sort()]);
        bryn.joining.chat("To my party");
        bryn.joining.chat("To everyone near", { shout: true });
        deliver();
        assert.deepEqual(said, [
            ["guest-1", "To my party", false, ["guest-1", HOST_PLAYER].sort()],
            ["guest-1", "To everyone near", true, ["guest-1", "guest-2", "guest-3", HOST_PLAYER].sort()],
        ]);

        // Muted: nothing shouted, nothing to the area, a phrase neither; their party hears them still
        hosting.muted = (id) => id === "guest-1";
        heard.length = 0;
        said.length = 0;
        bryn.joining.chat("Shouted", { shout: true });
        bryn.joining.chat("To the area", { area: true });
        bryn.joining.chat("", { shout: true, quick: 13 });
        bryn.joining.chat("To my party still");
        cass.joining.chat("Cass shouts", { shout: true });
        deliver();
        assert.deepEqual(unsaid, ["muted", "muted", "muted"]);
        assert.deepEqual(said.map(([from, text]) => [from, text]), [["guest-1", "To my party still"], ["guest-2", "Cass shouts"]]);
        assert.ok(heard.some(([who, text]) => who === "bryn" && text === "Cass shouts"), "(one muted hears as ever)");

        // No longer taking them: each told so
        hosting.reports = false;
        hosting.tellReports();
        deliver();
        assert.deepEqual([told.bryn, told.cass, dee.joining.reports], [[true, false], [true, false], false]);
    });

    it("keeps one who's restricted to the quick chat's phrases (the scaling plan's 2-37): nothing typed said by them, nothing typed sent them, on every channel, the sayer told how many missed it; a phrase chosen both ways as ever; and no one restricted unless whoever runs the world says", () => {
        const { host, hosting, join, deliver } = opened();
        const [bryn, cass, dee] = ["Bryn", "Cass", "Dee"].map((name) => join(guest(name)));
        const names = { host: HOST_PLAYER, bryn: "guest-1", cass: "guest-2", dee: "guest-3" };
        const heard = { host: [], bryn: [], cass: [], dee: [] };
        const unsaid = { bryn: [], cass: [], dee: [] };
        const missed = { bryn: [], cass: [], dee: [] };
        const kept = new Set();

        hosting.onChat = (line) => heard.host.push(line.text);

        for (const [who, { joining }] of [["bryn", bryn], ["cass", cass], ["dee", dee]]) {
            joining.onChat = (line) => heard[who].push(line.text);
            joining.onUnsaid = (reason) => unsaid[who].push(reason);
            joining.onMissed = (count) => missed[who].push(count);
        }

        assert.ok(CHAT_REFUSED.includes("nanny") && REFUSALS.nanny);
        assert.equal(hosting.restricted("guest-1"), false, "(nobody, till it's said)");

        // Ada's party with Bryn, Cass's with Dee, the two allied; all four where they came in
        host.command(HOST_PLAYER, { type: "party", do: "invite", who: "guest-1" });
        bryn.joining.command({ type: "party", do: "accept" });
        cass.joining.command({ type: "party", do: "invite", who: "guest-3" });
        deliver();
        dee.joining.command({ type: "party", do: "accept" });
        deliver();
        host.command(HOST_PLAYER, { type: "squad", do: "form", entry: "open" });
        cass.joining.command({ type: "squad", do: "join", squad: host.squadFor(HOST_PLAYER).id });
        deliver();

        // Each line said by Ada on each channel, typed and chosen: who hears it, and what she's told
        const said = (how, expected, told) => {
            for (const list of Object.values(heard)) {
                list.length = 0;
            }

            const result = hosting.chat(how.quick ? "" : `typed ${JSON.stringify(how)}`, how);

            deliver();
            assert.deepEqual(Object.entries(heard).filter(([, lines]) => lines.length).map(([who]) => who), expected, JSON.stringify({ how, kept: [...kept] }));
            assert.deepEqual(result, told, JSON.stringify(how));
        };

        hosting.restricted = (id) => kept.has(id);
        // (The burst's a world's own: each line a minute on)
        const later = () => host.advance(15000);

        // No one restricted: as ever
        said({}, ["host", "bryn"], { ok: true });
        said({ squad: true }, ["host", "bryn", "cass", "dee"], { ok: true });

        // Bryn and Dee restricted: nothing typed reaches them, on any channel; a phrase does
        kept.add(names.bryn).add(names.dee);
        later();

        for (const [how, typed, chosen] of [
            [{}, [["host"], 1], ["host", "bryn"]],
            [{ to: names.bryn }, [["host"], 1], ["host", "bryn"]],
            [{ to: names.cass }, [["host", "cass"], 0], ["host", "cass"]],
            [{ shout: true }, [["host", "cass"], 2], ["host", "bryn", "cass", "dee"]],
            [{ area: true }, [["host", "cass"], 2], ["host", "bryn", "cass", "dee"]],
            [{ squad: true }, [["host", "cass"], 2], ["host", "bryn", "cass", "dee"]],
        ]) {
            said(how, typed[0], { ok: true, ...(typed[1] ? { missed: typed[1] } : {}) });
            later();
            said({ ...how, quick: 4 }, chosen, { ok: true });
            later();
        }

        // One restricted says nothing typed, on any channel: told why, and no one hears it
        for (const how of [{}, { to: names.host }, { shout: true }, { area: true }, { squad: true }]) {
            for (const list of Object.values(heard)) {
                list.length = 0;
            }

            assert.deepEqual(bryn.joining.chat("Meet me by the well", how), { ok: true, pending: true });
            deliver();
            assert.deepEqual(Object.values(heard).flat(), [], JSON.stringify(how));
        }

        assert.deepEqual(unsaid.bryn, Array(5).fill("nanny"));

        // Their phrase is said, to their party; and a guest's typed line kept from them is told to that guest
        later();
        assert.deepEqual(bryn.joining.chat("", { quick: 6 }), { ok: true, pending: true });
        assert.deepEqual(cass.joining.chat("Typed, to the squad", { squad: true }), { ok: true, pending: true });
        deliver();
        assert.deepEqual([heard.host, heard.bryn, heard.cass, heard.dee], [["Thanks!", "Typed, to the squad"], ["Thanks!"], ["Typed, to the squad"], []]);
        assert.deepEqual(missed, { bryn: [], cass: [2], dee: [] });

        // The host's own player restricted: the same
        kept.add(HOST_PLAYER);
        later();
        assert.deepEqual(hosting.chat("Typed"), { ok: false, reason: "nanny" });
        assert.deepEqual(hosting.chat("", { quick: 1 }), { ok: true });
    });

    it("tells every game who's kept to the quick chat's phrases, and each of those why (Nanny Mode, the scaling plan's 6B-17): nothing sent while nobody is; told as someone comes in, leaves, and when whoever runs the world says it's changed; one kept shows no typed line that reaches them all the same, and a phrase as the table has it", () => {
        const { hosting, join, deliver } = opened();
        const bryn = join(guest("Bryn"));
        const told = { host: [], bryn: [], cass: [] };
        const kept = new Map();

        hosting.onNannied = (one) => told.host.push(one);
        bryn.joining.onNannied = (one) => told.bryn.push(one);

        // Nobody kept: nothing said of it, however often it's asked
        hosting.tellNannied();
        deliver();
        assert.deepEqual(told, { host: [], bryn: [], cass: [] });
        assert.equal(hosting.nanniedTold, false);
        assert.deepEqual([bryn.joining.nanny, [...bryn.joining.nannied]], [null, []]);

        // Bryn kept, for the country they connect from: everyone's told who, Bryn alone why
        hosting.restricted = (id) => kept.has(id);
        hosting.restrictedWhy = (id) => kept.get(id);
        kept.set("guest-1", { why: "country", code: "GB", threshold: 16, address: "203.0.113.9" });
        hosting.tellNannied();
        deliver();
        assert.deepEqual(told.host, [{ ids: ["guest-1"], mine: null }]);
        assert.deepEqual(told.bryn, [{ ids: ["guest-1"], mine: { why: "country", code: "GB", threshold: 16 } }], "(and nothing else that was known of them)");
        assert.deepEqual([bryn.joining.nanny, [...bryn.joining.nannied]], [{ why: "country", code: "GB", threshold: 16 }, ["guest-1"]]);

        // One coming in is told, with no one asking
        const cass = join(guest("Cass"));

        cass.joining.onNannied = (one) => told.cass.push(one);
        deliver();
        assert.deepEqual([...cass.joining.nannied], ["guest-1"]);
        assert.equal(cass.joining.nanny, null);

        // Kept, a typed line that's sent them all the same isn't shown; a phrase is, in the table's words
        const heard = [];

        bryn.joining.onChat = (line) => heard.push(line.text);
        bryn.joining.hear(JSON.stringify({ kind: "chat", from: "guest-2", name: "Cass", text: "Meet me by the well" }));
        bryn.joining.hear(JSON.stringify({ kind: "chat", from: "guest-2", name: "Cass", text: "Call me on 555 0100", quick: 4 }));
        assert.deepEqual(heard, ["Help!"]);

        // No longer kept: told so, once, and then nothing more said of it
        kept.clear();
        hosting.tellNannied();
        deliver();
        assert.deepEqual(told.bryn.at(-1), { ids: [], mine: null });
        assert.equal(bryn.joining.nanny, null);
        assert.equal(hosting.nanniedTold, false);

        const before = told.bryn.length;

        hosting.tellNannied();
        deliver();
        assert.equal(told.bryn.length, before);

        // What's heard is taken for no more than it is
        assert.deepEqual(nannyWhy({ why: "because", code: "gb", threshold: 160 }), { why: null, code: null, threshold: null });
        assert.deepEqual(nannyWhy("country"), { why: null, code: null, threshold: null });
        assert.deepEqual(NANNY_WHYS, ["country", "held", "unknown", "chosen"]);
        bryn.joining.hear(JSON.stringify({ kind: "nannied", ids: ["guest-9", 7, ...Array(200).fill("x")], mine: "yes" }));
        assert.equal(bryn.joining.nannied.size <= NANNIED_MOST, true);
        assert.deepEqual(bryn.joining.nanny, { why: null, code: null, threshold: null });
    });

    it("keeps a player to the quick chat's phrases by their own choice (the scaling plan's 6B-18), told to the host with which messages they take: in any world, with nothing set by whoever runs it; told they chose it; lifted as they say; the host's own player the same; and the world's reason stands before their choice", () => {
        const { hosting, join, deliver, host } = opened();
        const [bryn, cass] = ["Bryn", "Cass"].map((name) => join(guest(name)));
        const told = [];
        const unsaid = [];
        const missed = [];
        const heard = [];

        bryn.joining.onNannied = (one) => told.push(one);
        bryn.joining.onUnsaid = (reason) => unsaid.push(reason);
        bryn.joining.onChat = (line) => heard.push(line.text);
        cass.joining.onMissed = (count) => missed.push(count);

        // Not chosen: nothing said of it, and the message is as it ever was
        bryn.joining.takeDms({ party: true, world: false });
        deliver();
        assert.deepEqual(bryn.joining.dms, { party: true, world: false, shout: true });
        assert.deepEqual([hosting.kept("guest-1"), told, hosting.nanniedTold], [false, [], false]);

        // Chosen: kept, told why, and everyone told who
        bryn.joining.takeDms({ nanny: true });
        deliver();
        assert.deepEqual(bryn.joining.dms, { party: true, world: true, shout: true, nanny: true });
        assert.equal(hosting.kept("guest-1"), true);
        assert.equal(hosting.restricted("guest-1"), false, "(nothing said by whoever runs the world)");
        assert.deepEqual(told.at(-1), { ids: ["guest-1"], mine: { why: "chosen", code: null, threshold: null } });
        assert.deepEqual([...cass.joining.nannied], ["guest-1"]);
        assert.equal(cass.joining.nanny, null);

        // Nothing typed by them, nothing typed to them; a phrase both ways
        bryn.joining.chat("Hello there", { shout: true });
        cass.joining.chat("Who's about?", { shout: true });
        deliver();
        assert.deepEqual([unsaid, missed, heard], [["nanny"], [1], []]);
        host.advance(15000);
        cass.joining.chat("", { shout: true, quick: 13 });
        deliver();
        assert.deepEqual(heard, ["Hello!"]);

        // Said again as their link comes back, their choice with it
        const before = told.length;

        bryn.joining.resync();
        deliver();
        assert.equal(hosting.kept("guest-1"), true);
        assert.equal(told.length, before, "(nothing changed: nothing told)");

        // The world's reason stands before their choice, and their choice still holds when the world lets go
        hosting.restricted = (id) => id === "guest-1";
        hosting.restrictedWhy = () => ({ why: "country", code: "GB", threshold: 16 });
        hosting.tellNannied();
        deliver();
        assert.deepEqual(told.at(-1).mine, { why: "country", code: "GB", threshold: 16 });
        hosting.restricted = () => false;
        hosting.tellNannied();
        deliver();
        assert.deepEqual(told.at(-1), { ids: ["guest-1"], mine: { why: "chosen", code: null, threshold: null } });

        // Lifted as they say
        bryn.joining.takeDms({});
        deliver();
        assert.deepEqual([hosting.kept("guest-1"), told.at(-1)], [false, { ids: [], mine: null }]);

        // The host's own player, the same
        const mine = [];

        hosting.onNannied = (one) => mine.push(one);
        hosting.takeDms(HOST_PLAYER, { nanny: true });
        assert.deepEqual(mine, [{ ids: [HOST_PLAYER], mine: { why: "chosen", code: null, threshold: null } }]);
        host.advance(15000);
        assert.deepEqual(hosting.chat("Typed"), { ok: false, reason: "nanny" });
        hosting.takeDms(HOST_PLAYER, {});
        assert.deepEqual(mine.at(-1), { ids: [], mine: null });
    });

    it("keeps the quick chat's phrases a closed table: ids from 1 with none skipped, each a few words with no number or name in it, and each place's buttons phrases of it", () => {
        assert.deepEqual(QUICK_CHAT.map(({ id }) => id), QUICK_CHAT.map((_, k) => k + 1));
        assert.equal(new Set(QUICK_CHAT.map(({ text }) => text)).size, QUICK_CHAT.length);
        assert.equal(QUICK_MOST, 16);

        for (const { id, text } of QUICK_CHAT) {
            assert.ok(text.length <= QUICK_MOST && /^[A-Z][A-Za-z' ]+[.!?]$/.test(text), `${id}: ${text}`);
            assert.equal(chatLine(text), text, `${id}: said as it's written`);
        }

        // (An id's a phrase's for good: these are as they were first sent)
        assert.deepEqual(QUICK_CHAT.slice(0, 10).map(({ text }) => text), ["On my way!", "Wait for me.", "Follow me!", "Help!", "Ready.", "Thanks!", "Well fought!", "Back to town.", "Over here!", "Let's go!"]);
        assert.deepEqual(QUICK_SHOWN, { panel: [1, 2, 3, 4, 5, 6, 7, 8], pad: [1, 2, 4, 9, 5, 6, 7, 10] });
        assert.deepEqual(quickShown("panel").map(({ text }) => text), ["On my way!", "Wait for me.", "Follow me!", "Help!", "Ready.", "Thanks!", "Well fought!", "Back to town."]);
        assert.deepEqual(quickShown("pad").map(({ id }) => id), QUICK_SHOWN.pad);
        assert.deepEqual(quickShown("nowhere"), []);
    });

    it("says a line to the squad (the scaling plan's 2-29): to the sayer's own party and to every player of the parties allied with it, wherever they are, and to no one else; refused of one in no squad", () => {
        const { host, hosting, join, deliver } = opened();
        const [bryn, cass, dee, eda] = ["Bryn", "Cass", "Dee", "Eda"].map((name) => join(guest(name)));
        const heard = { host: [], bryn: [], cass: [], dee: [], eda: [] };
        const unsaid = [];

        hosting.onChat = (line) => heard.host.push(line);

        for (const [who, { joining }] of [["bryn", bryn], ["cass", cass], ["dee", dee], ["eda", eda]]) {
            joining.onChat = (line) => heard[who].push(line);
        }

        cass.joining.onUnsaid = (reason) => unsaid.push(reason);
        assert.ok(CHAT_REFUSED.includes("squadless"));

        // Ada's party with Bryn, Cass's with Dee; Eda in neither. No squad yet: refused
        host.command(HOST_PLAYER, { type: "party", do: "invite", who: "guest-1" });
        bryn.joining.command({ type: "party", do: "accept" });
        cass.joining.command({ type: "party", do: "invite", who: "guest-3" });
        deliver();
        dee.joining.command({ type: "party", do: "accept" });
        deliver();
        assert.deepEqual(hosting.chat("Anyone?", { squad: true }), { ok: false, reason: "squadless" });
        cass.joining.chat("Anyone?", { squad: true });
        deliver();
        assert.deepEqual(unsaid, ["squadless"]);
        assert.deepEqual(heard, { host: [], bryn: [], cass: [], dee: [], eda: [] });

        // The two allied (an open squad, joined at once)
        assert.ok(host.command(HOST_PLAYER, { type: "squad", do: "form", entry: "open" }).ok);
        cass.joining.command({ type: "squad", do: "join", squad: host.squadFor(HOST_PLAYER).id });
        deliver();
        assert.deepEqual(host.allies(HOST_PLAYER).sort(), ["guest-2", "guest-3"]);

        // Dee a kilometre off, further than any shout: the squad's line reaches her all the same
        const far = host.battle.actor("guest-3");

        Object.assign(far, { x: far.x + 1000, y: far.y + 1000 });
        assert.deepEqual(hosting.chat("To the keep", { squad: true }), { ok: true });
        deliver();

        const first = { from: HOST_PLAYER, name: "Ada", text: "To the keep", squad: true };

        assert.deepEqual(heard, { host: [first], bryn: [first], cass: [first], dee: [first], eda: [] });
        assert.deepEqual(dee.joining.chat("On our way", { squad: true }), { ok: true, pending: true });
        deliver();

        const second = { from: "guest-3", name: "Dee", text: "On our way", squad: true };

        assert.deepEqual(heard, { host: [first, second], bryn: [first, second], cass: [first, second], dee: [first, second], eda: [] });

        // A line to the party stays the party's
        assert.deepEqual(hosting.chat("Just us", {}), { ok: true });
        deliver();
        assert.deepEqual([heard.bryn.at(-1).text, heard.bryn.at(-1).squad, heard.cass.length], ["Just us", undefined, 2]);
    });

    it("sends a direct message to one player and back to the sayer alone: a party one in their party, a world one to anyone else; one not taken never sent, the sayer told whose; to no one, refused; which are taken said again as the link comes back", () => {
        const { host, hosting, join, deliver, play, catchUp, post } = opened();
        const bryn = join(guest("Bryn"));
        const cass = join(guest("Cass"));
        const heard = { host: [], bryn: [], cass: [] };
        const unsaid = { bryn: [], cass: [] };

        hosting.onChat = (line) => heard.host.push(line);

        for (const [who, { joining }] of [["bryn", bryn], ["cass", cass]]) {
            joining.onChat = (line) => heard[who].push(line);
            joining.onUnsaid = (reason, said) => unsaid[who].push({ reason, ...said });
        }

        // (The host and Bryn a party; Cass in none)
        host.command(HOST_PLAYER, { type: "party", do: "invite", who: "guest-1" });
        bryn.joining.command({ type: "party", do: "accept" });
        deliver();
        play(1);
        catchUp(bryn.joining);
        catchUp(cass.joining);

        // Cass, in no party, messages Bryn: a world one, heard by Bryn and back by Cass, and by no
        // one else
        assert.deepEqual(cass.joining.chat("Spare a potion?", { to: "guest-1" }), { ok: true, pending: true });
        deliver();

        const toBryn = { from: "guest-2", name: "Cass", text: "Spare a potion?", to: "guest-1", toName: "Bryn", dm: "world" };

        assert.deepEqual(heard.bryn, [toBryn]);
        assert.deepEqual(heard.cass, [toBryn]);
        assert.deepEqual(heard.host, []);

        // The host messages Bryn, in their party: a party one; the host's own heard back here
        assert.deepEqual(hosting.chat("Wait by the well", { to: "guest-1" }), { ok: true });
        deliver();
        assert.deepEqual(heard.bryn.at(-1), { from: HOST_PLAYER, name: "Ada", text: "Wait by the well", to: "guest-1", toName: "Bryn", dm: "party" });
        assert.deepEqual(heard.host, [heard.bryn.at(-1)]);
        assert.equal(heard.cass.length, 1);

        // Bryn takes no world messages: Cass's next never sent, Cass told whose; the party's still taken
        bryn.joining.takeDms({ party: true, world: false });
        deliver();
        cass.joining.chat("Hello?", { to: "guest-1" });
        deliver();
        assert.equal(heard.bryn.length, 2);
        assert.deepEqual(unsaid.cass, [{ reason: "closed", name: "Bryn" }]);
        assert.deepEqual(hosting.chat("Still there?", { to: "guest-1" }), { ok: true });
        deliver();
        assert.equal(heard.bryn.at(-1).text, "Still there?");

        // The host takes no party messages: Bryn's refused, the host's own game told whose
        hosting.takeDms(HOST_PLAYER, { party: false, world: true });
        bryn.joining.chat("Coming", { to: HOST_PLAYER });
        deliver();
        assert.deepEqual(unsaid.bryn, [{ reason: "closed", name: "Ada" }]);
        assert.deepEqual(hosting.chat("Psst", { to: "guest-2" }), { ok: true });
        deliver();
        assert.equal(heard.cass.at(-1).dm, "world");

        // To no one in the world, or to themselves: refused
        assert.deepEqual(hosting.chat("Anyone?", { to: "guest-9" }), { ok: false, reason: "nobody" });
        cass.joining.chat("Me", { to: "guest-2" });
        deliver();
        assert.deepEqual(unsaid.cass.at(-1), { reason: "nobody", name: "" });

        // Which are taken, said again as the link comes back (what was said meanwhile may be lost)
        post.length = 0;
        bryn.joining.resync();
        assert.ok(post.some(({ text }) => decode(text).kind === "dms" && decode(text).world === false && decode(text).party === true));
        deliver();

        // (Not done to the world: every copy the same as ever)
        catchUp(bryn.joining);
        catchUp(cass.joining);
        assert.equal(bryn.joining.host.checksum(), host.checksum());
        assert.equal(cass.joining.host.checksum(), host.checksum());
    });
});
