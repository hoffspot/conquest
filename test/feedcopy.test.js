// The view feed on a thread of its own (core/feedtap.js, core/feedcopy.js; the scaling plan's
// 4-12): the copy of a world the feed makes frames from is the world, step for step, and the
// frames made from it keep a game as the frames made beside the world would
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Battle, STEP_MS } from "../client/js/core/battle.js";
import { COPY } from "../client/js/core/feedcopy.js";
import { Host } from "../client/js/core/host.js";
import { Mirror } from "../client/js/core/mirror.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { decodeFrame, quantised, whoOf } from "../client/js/core/view.js";
import { ENTERS, KNOWN, ViewFeed } from "../client/js/core/viewfeed.js";
import { startFor } from "../client/js/core/worldplan/plan.js";
import { apart } from "./apart.js";
import { mismatches } from "./replicated.js";

const hero = (name, race) => ({ name, race, shape: {}, look: {}, weapon: "sword", boots: false });

// A peopled world (seed 2) with a player in the humans' start town and another in the elves'
function playing() {
    const world = buildWorld({ seed: 2 });
    const host = new Host(world, { populate: false });
    const homes = ["human", "elf"].map((race, k) => {
        const { at } = startFor(world.plan, race);

        host.join({ id: `p${k + 1}`, hero: hero(`P${k + 1}`, race), square: [Math.round(at[0]), Math.round(at[1])], map: "town" });

        return at;
    });

    host.populate();

    return { host, homes };
}

// The world played `steps`, its players sent about; after each, the tap told and `each` called
function play({ host, homes }, tap, steps, each = () => {}) {
    let random = 5;
    const roll = () => (random = (Math.imul(random, 1103515245) + 12345) >>> 0) / 2 ** 32 - 0.5;

    for (let k = 0; k < steps; k++) {
        if (k % 20 === 0) {
            homes.forEach(([x, y], n) => host.command(`p${n + 1}`, { type: "move", to: [Math.round(x + roll() * 60), Math.round(y + roll() * 60)], run: k % 40 === 0 }));
        }

        tap.heard(host.advance(STEP_MS));
        tap.flush(Math.floor(host.battle.time / STEP_MS));
        each(k);
    }
}

describe("the view feed's copy of a world (core/feedtap.js, core/feedcopy.js)", () => {
    it("has everyone in the battle, in its order, each as a frame's record would say them and who they are: step for step what the world has", () => {
        const game = playing();
        const { host } = game;
        const { tap, copy } = apart({ host });
        let held = 0;

        tap.mode = "dark";
        play(game, tap, 120, () => {
            const [real, copied] = [host.battle.actors, copy.hosting.host.battle.actors];

            assert.equal(copied.length, real.length);

            for (let k = 0; k < real.length; k++) {
                const [is, said] = [quantised(host.battle, real[k]), quantised(copy.hosting.host.battle, copied[k])];

                assert.deepEqual({ ...said, target: said.target?.id ?? null }, { ...is, target: is.target?.id ?? null }, `${real[k].id} at ${host.battle.time} ms`);
                assert.deepEqual(whoOf(copied[k]), whoOf(real[k]));
                assert.equal(copy.hosting.host.battle.actor(real[k].id).id, real[k].id);
                held++;
            }
        });

        assert.ok(held > 120 * 40, `${held} held to the world`);
        assert.deepEqual([...copy.hosting.host.players.keys()], [...host.players.keys()]);
    });

    it("keeps a mirror for each player to the world by frames made from the copy, and tells each of the same people as frames made beside the world do", () => {
        const game = playing();
        const { host } = game;
        const { tap, copy } = apart({ host });
        const beside = new ViewFeed({ host });
        const mirrors = new Map();
        let frames = 0;

        tap.mode = beside.mode = "dark";
        copy.feed.onFrame = (id, bytes) => {
            if (!mirrors.has(id)) {
                mirrors.set(id, new Mirror(new Battle(host.battle.world, { seed: host.battle.seed }), { strict: true, stepMs: STEP_MS }));
            }

            assert.ok(mirrors.get(id).apply(bytes), `${id}'s mirror couldn't read a frame`);
            frames++;
        };

        play(game, tap, 240, () => {
            beside.flush(Math.floor(host.battle.time / STEP_MS));
            assert.deepEqual(mismatches(host, copy.feed, mirrors).slice(0, 8), [], `a mirror and the world disagree at ${host.battle.time} ms`);
        });

        assert.equal(mirrors.size, 2);
        assert.ok(frames > 200);

        for (const [id, mirror] of mirrors) {
            const [far, near] = [copy.feed.viewers.get(id), beside.viewers.get(id)];
            const told = (viewer) => viewer.list.filter(({ who }) => who).map(({ who, index }) => `${index} ${who.id}`).sort();

            assert.deepEqual(mirror.faults, []);
            assert.ok(mirror.size >= 2 && mirror.size === far.list.filter(({ who }) => who).length);
            // (The same people, at the same indexes: a step later, no more)
            assert.deepEqual(told(far), told(near));
            // (And whom the world's side knows they've been told of, as it's said back)
            assert.deepEqual([...tap.viewers.get(id).ids].sort(), [...far.ids].sort());
            assert.deepEqual([...far.ids].sort(), [...near.ids].sort());
        }

        assert.ok(COPY.fresh >= 1);
    });

    // Someone standing somewhere, with what the feed and its frames read
    const someone = (id, x, y, more = {}) => ({ id, map: "town", x, y, facing: 0, progress: null, dead: false, running: false, pace: 1.4, attack: null, target: null, order: null, hp: 20, maxHp: 20, ...more });

    // A world of them, as far as the feed asks: its players (their heroes among `actors`), and
    // who's hostile to whom (those marked `foe`, to anyone)
    function worldOf(actors, players) {
        const battle = { actors, actor: (id) => actors.find((actor) => actor.id === id) ?? null, hostile: (a, b) => Boolean(a.foe) !== Boolean(b.foe) };

        return { host: { battle, players: new Map(players.map((actor) => [actor.id, {}])) } };
    }

    it("ranks a crowd about a hero as the feed beside the world does, those hostile before the rest, by what the world answers a look later", () => {
        const me = someone("me", 500, 500);
        // (Friends near, enemies further: more than a game may know of, together)
        const friends = Array.from({ length: 200 }, (_, k) => someone(`f${k}`, 500 + 1 + (k % 20), 500 + 1 + Math.floor(k / 20)));
        const foes = Array.from({ length: 150 }, (_, k) => someone(`e${k}`, 500 + 40 + (k % 15), 500 + 40 + Math.floor(k / 15), { foe: true }));
        const hosting = worldOf([me, ...friends, ...foes], [me]);
        const { tap, copy } = apart(hosting);
        const beside = new ViewFeed(hosting);
        const known = (feed) => feed.viewers.get("me").list.map(({ actor }) => actor.id).sort();

        tap.mode = beside.mode = "dark";

        // (Its first look, with no answer yet: the nearest, whoever they are)
        tap.flush(0);
        beside.flush(0);
        assert.equal(known(copy.feed).length, KNOWN.most);
        assert.ok(known(copy.feed).filter((id) => id.startsWith("e")).length < 150, "not all its enemies yet");
        assert.equal(known(beside).filter((id) => id.startsWith("e")).length, 150);

        for (let step = 1; step <= 2 * KNOWN.every; step++) {
            tap.flush(step);
            beside.flush(step);
        }

        assert.deepEqual(known(copy.feed), known(beside), "the same 256 a look later");
        assert.equal(known(copy.feed).filter((id) => id.startsWith("e")).length, 150, "every enemy among them");
    });

    it("tells of someone a step after the feed beside the world would, once the world's said what they're drawn as; and of no one whose slot's another's by then", () => {
        const me = someone("me", 500, 500);
        const other = someone("o1", 510, 500, { kind: "soldier" });
        const hosting = worldOf([me, other], [me]);

        hosting.host.soldiers = new Map([["o1", { id: "o1", town: "t1" }]]);

        const { tap, copy } = apart(hosting);
        const frames = [];

        tap.mode = "dark";
        copy.feed.onFrame = (id, bytes, step) => frames.push([step, decodeFrame(bytes)]);

        tap.flush(0);
        assert.equal(frames.length, 0, "no one told of in its first step: what each is drawn as asked across");
        tap.flush(1);
        assert.deepEqual(
            JSON.parse(frames[0][1].sections.enters).map(([index, who, as]) => [index, who.id, as ?? null]),
            [
                [0, "me", null],
                [1, "o1", { soldier: { id: "o1", town: "t1" } }],
            ],
        );
        assert.deepEqual([...tap.viewers.get("me").ids].sort(), ["me", "o1"], "and the world's side told whom they know of");

        // (Gone from the battle, and another come: told as leaving, the newcomer by their own dress)
        hosting.host.battle.actors.splice(1, 1, someone("o2", 505, 500));
        frames.length = 0;

        for (let step = 2; step <= 2 + KNOWN.every + 1; step++) {
            tap.flush(step);
        }

        assert.deepEqual(frames[0][1].leaves, [1]);
        assert.deepEqual(frames.flatMap(([, frame]) => (frame.sections.enters ? JSON.parse(frame.sections.enters) : [])).map(([, who, as]) => [who.id, as ?? null]), [["o2", null]]);
        assert.deepEqual([...tap.viewers.get("me").ids].sort(), ["me", "o2"]);
    });

    it("tells a player nothing till their own hero can be told, what they're drawn as come from the world: the summary looked at in their first step is told with who they are, not before", () => {
        const me = someone("me", 500, 500);
        const hosting = worldOf([me, someone("o1", 510, 500)], [me]);
        const { tap, copy } = apart(hosting, { send: () => {} });
        const frames = [];

        // (Their game sent its frames, and the world's summary looked at in the very step they begin)
        hosting.session = { players: new Map([["a", "me"]]), viewing: new Set(), done: new Map(), toldSelf: new Map() };
        tap.summaries = { look: (id, { step }) => (step === 0 ? { patches: [["rules", "", '{"pvp":"optin"}']], at: 0 } : null), forget: () => {}, parts: () => null, welcomed: () => {} };
        tap.mode = "dark";
        tap.shadow("me", true);
        copy.feed.onFrame = (id, bytes, step) => frames.push([step, decodeFrame(bytes)]);

        // (And something happens in that step that they'd have to hear of)
        tap.heard([{ type: "join", time: 0, id: "o1", name: "Other", realm: "human" }]);
        tap.flush(0);
        assert.deepEqual(frames, [], "nothing in the step their hero's dress is asked across");
        // (A lockstep copy's shadow is owed nothing of it: it's held to its copy from the word
        // it begins at, and told of that step's a step late it was told of what its copy had
        // had already, which the shadow soak met as a difference)
        assert.deepEqual(copy.feed.viewers.get("me").owed, []);
        tap.flush(1);
        assert.equal(frames.length, 1);
        assert.equal(frames[0][0], 1);
        assert.deepEqual(JSON.parse(frames[0][1].sections.enters).map(([index, who]) => [index, who.id]), [[0, "me"], [1, "o1"]], "their own hero first");
        assert.deepEqual(JSON.parse(frames[0][1].sections.world), { p: [["rules", "", { pvp: "optin" }]], at: 0 }, "and the summary with it, none of it let go");
    });

    it("tells the first frame of everyone about, as the feed beside the world does, once the world's said what they're all drawn as: a game come into the thick of a fight, and one told its view again", () => {
        const me = someone("me", 500, 500);
        const crowd = Array.from({ length: 60 }, (_, k) => someone(`s${k}`, 505 + (k % 20), 505 + Math.floor(k / 20), { kind: "soldier" }));
        const hosting = worldOf([me, ...crowd], [me]);

        // (Each drawn as more than the battle knows of them, so asked of the world)
        hosting.host.soldiers = new Map(crowd.map(({ id }) => [id, { id, town: "t1" }]));

        const { tap, copy } = apart(hosting);
        const beside = new ViewFeed(hosting);
        const told = [];
        const near = [];
        const enters = (bytes) => JSON.parse(decodeFrame(bytes).sections.enters ?? "[]").map(([index, who, as]) => [index, who.id, as?.soldier?.town ?? null]);

        tap.mode = beside.mode = "dark";
        tap.pace = beside.pace = "second";
        copy.feed.onFrame = (id, bytes) => told.push(enters(bytes));
        beside.onFrame = (id, bytes) => near.push(enters(bytes));

        for (let step = 0; step < 3; step++) {
            tap.flush(step);
            beside.flush(step);
        }

        assert.equal(near[0].length, 61);
        assert.deepEqual(told[0], near[0], "the same people in it, at the same indexes, drawn as the same");

        // (Told again when what only some are drawn as is still known: a few come since)
        const late = Array.from({ length: 5 }, (_, k) => someone(`n${k}`, 501, 501 + k, { kind: "soldier" }));

        hosting.host.battle.actors.push(...late);
        late.forEach(({ id }) => hosting.host.soldiers.set(id, { id, town: "t1" }));
        tap.shadow("me", true);
        told.length = 0;

        for (let step = 3; step < 6; step++) {
            tap.flush(step);
        }

        assert.equal(told[0].length, 66, "everyone about in the first again");
    });

    it("waits so long and no longer for what everyone's drawn as: one never answered for holds no one's first frame for good", () => {
        const me = someone("me", 500, 500);
        const hosting = worldOf([me, ...Array.from({ length: 6 }, (_, k) => someone(`o${k}`, 505, 505 + k))], [me]);
        const { tap, copy } = apart(hosting);
        const { dress } = copy.feed;
        const told = [];
        let step = 0;

        tap.mode = "dark";
        copy.feed.dress = (actor) => (actor.id === "o3" ? undefined : dress(actor));
        copy.feed.onFrame = (id, bytes) => told.push([step, JSON.parse(decodeFrame(bytes).sections.enters ?? "[]").map(([, who]) => who.id)]);

        for (; step < ENTERS.wait + 10; step++) {
            tap.flush(step);
        }

        assert.ok(told[0][0] >= ENTERS.wait && told[0][0] <= ENTERS.wait + 2, `the first at step ${told[0][0]}`);
        assert.deepEqual([told[0][1][0], told[0][1].length, told[0][1].includes("o3")], ["me", 4, false], "those whose turn's before the one it can't draw yet: the rest wait with them, in their order");
    });

    it("lets go of everything on both sides when it's turned off or stopped, and begins a player again from nothing when their game asks", () => {
        const me = someone("me", 500, 500);
        const hosting = worldOf([me, someone("o1", 510, 500)], [me]);
        const { tap, copy } = apart(hosting);

        tap.mode = "dark";
        tap.flush(0);
        tap.flush(1);
        assert.equal(copy.feed.viewers.get("me").ids.size, 2);
        assert.equal(copy.feed.mode, "dark");

        // (Asked for its frames: from nothing, on both sides)
        tap.shadow("me", true);
        assert.equal(tap.viewers.has("me"), false);
        tap.flush(2);
        assert.equal(copy.feed.shadowing.has("me"), true);
        assert.equal(copy.feed.viewers.get("me").frames, 1, "begun again: its first frame");
        assert.equal(copy.feed.viewers.get("me").enters, 2, "told who everyone is again, what they're drawn as still known");
        tap.flush(3);
        assert.deepEqual([...tap.viewers.get("me").ids].sort(), ["me", "o1"]);

        tap.mode = "off";
        tap.flush(4);
        assert.equal(tap.viewers.size, 0);
        assert.equal(copy.feed.viewers.size, 0);
        assert.equal(copy.feed.mode, "off");
        assert.equal(copy.feed.state.size, 0);

        // (And on again: as from the first)
        tap.mode = "dark";
        tap.flush(5);
        tap.flush(6);
        assert.deepEqual([...copy.feed.viewers.get("me").ids].sort(), ["me", "o1"]);
    });
});
