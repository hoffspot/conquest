// An invasion about to come due has the navigation's tiles it will stand and walk on asked for
// ahead (client/js/core/host.js soon `ways`, #invasionSoon, SOON.invasion and SOON.way;
// server/ahead.js). Its two lines are stood up in the step it comes, each soldier's way to where
// they meet looked for as they are: over tiles out past the town's edge that no player need be
// within the baker's reach of (a city's raiders form up 150 m and more from its middle, and
// further from anyone at its far side). Unasked, that step baked them all: 130 ms of one step on
// the owner's Mac with 100 players spread, 300 ms on a server's container. Asking changes
// nothing in the world, and the invasion comes as it would have, the same way.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STEP_MS } from "../client/js/core/battle.js";
import { nearestFree, squaresOf } from "../client/js/core/grid.js";
import { Host, SOON } from "../client/js/core/host.js";
import { INVASION } from "../client/js/core/invasions.js";
import { navigatorOf } from "../client/js/core/navigation.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { SETTLEMENT_KINDS } from "../client/js/core/setpieces/town.js";
import { AHEAD, Ahead } from "../server/ahead.js";

const HERO = Object.freeze({ name: "Ada", race: "human", shape: {}, look: {}, weapon: "sword", boots: false });
const CITY = "human-city-1";

async function until(done, ms = 240000) {
    const from = Date.now();

    while (!done()) {
        if (Date.now() - from > ms) {
            return false;
        }

        await new Promise((resolve) => setTimeout(resolve, 5));
    }

    return true;
}

// A world (seed 2) with one player at the middle of a city, their time in towns `before` ms short
// of an invasion's coming due
function cityWith(before) {
    const world = buildWorld({ seed: 2 });
    const overworld = world.maps.town;
    const place = world.plan.places.find(({ id }) => id === CITY);
    const host = new Host(world, { populate: false });

    host.join({ id: "p1", hero: HERO, square: nearestFree(squaresOf(overworld), place.at.map(Math.round), { within: 40 }), map: "town" });
    host.populate();
    // (A second of the world's time, for their clock to be the city's)
    play(host, 1000);

    const clock = host.players.get("p1").progress.invasion;

    assert.equal(clock.place, CITY);
    Object.assign(clock, { here: INVASION.settle, clock: clock.due - before });

    return { world, overworld, place, host, clock, navigation: navigatorOf(overworld), edge: SETTLEMENT_KINDS[place.kind].radius };
}

// Played on `ms`: the invasion's coming, if it came ({ at: the battle's time, event, baked: the
// navigation tiles that step baked for itself, chunks: the ground it made })
function play(host, ms, { before = () => {} } = {}) {
    const overworld = host.world.maps.town;
    const navigation = navigatorOf(overworld);
    let came = null;

    for (let t = 0; t < ms && !came; t += STEP_MS) {
        before();

        const [baked, chunks] = [navigation.baked, overworld.chunksMade];
        const event = host.advance(STEP_MS).find(({ type, change }) => type === "invasion" && change === "coming");

        came = event ? { at: host.battle.time, event, baked: navigation.baked - baked, chunks: overworld.chunksMade - chunks } : null;
    }

    return came;
}

describe("an invasion about to come due (core/host.js soon `ways`)", () => {
    it("is said from SOON.invasion before, never sooner nor with one on: points down the way it then comes, its ground among the boxes, and nothing changed by the asking", () => {
        const { host, place, edge, clock } = cityWith(SOON.invasion + 3000);

        assert.deepEqual(host.soon().ways, [], "not yet");
        play(host, 2000);
        assert.deepEqual(host.soon().ways, [], "nor a second before it's in sight");
        play(host, 1500);

        const told = JSON.stringify(host.snapshot());
        const { ways, boxes } = host.soon();

        assert.equal(JSON.stringify(host.snapshot()), told, "asking changes nothing");
        assert.ok(ways.length >= 2, `${ways.length} points`);
        assert.ok(ways.every(([, , reach]) => reach === SOON.way));

        // (From where the town's line forms up inside its edge out to where the raiders do,
        // no further apart than their reach, in a line)
        const out = ways.map(([x, y]) => Math.hypot(x - place.at[0], y - place.at[1]));

        assert.ok(Math.abs(out[0] - (edge - INVASION.inside)) < 1e-6 && Math.abs(out.at(-1) - (edge + INVASION.out)) < 1e-6, `${out.map(Math.round)}`);
        assert.ok(out.every((metres, k) => k === 0 || (metres > out[k - 1] && metres - out[k - 1] <= SOON.way + 1e-6)));

        for (const [x, y, reach] of ways) {
            assert.ok(boxes.some(([x0, y0, x1, y1]) => x0 <= x - reach && y0 <= y - reach && x1 >= x + reach && y1 >= y + reach), "its ground wanted too");
        }

        // (And it comes when it was due, down that way: its raiders where the last point is)
        const came = play(host, SOON.invasion + 2000);

        assert.ok(came, "it came");
        assert.ok(Math.hypot(came.event.at[0] - ways.at(-1)[0], came.event.at[1] - ways.at(-1)[1]) < 1e-6, "the way that was said");
        assert.ok(clock.seen >= 1);
        assert.deepEqual(host.soon().ways, [], "none with one on");
    });

    it("is looked for past the players whose time in towns isn't known (in a copy of someone else's world, another's isn't told: core/viewing.js)", () => {
        const { host } = cityWith(SOON.invasion - 1000);
        const mine = host.players.get("p1");
        const known = host.soon().ways;

        assert.ok(known.length >= 2);
        // (Another in the same town, met first, of whom only what they wear and wield is known)
        host.players.clear();
        host.players.set("p0", { ...mine, progress: { worn: () => [], wielded: () => null } });
        host.players.set("p1", mine);
        assert.deepEqual(host.soon().ways, known);
        host.players.delete("p1");
        assert.deepEqual(host.soon().ways, []);
    });

    it("has its tiles baked ahead by whoever makes the world, further off than anyone's reach: the step it comes in bakes none and makes no ground", async () => {
        const { world, host, navigation, overworld } = cityWith(SOON.invasion - 1000);
        const ahead = new Ahead(world, { host });
        const me = host.battle.actor("p1");
        const { ways } = host.soon();
        const { tile } = navigation.measures;

        const wanted = new Map();

        for (const [x, y, reach] of ways) {
            for (let ty = Math.floor((y - reach) / tile); ty <= Math.floor((y + reach) / tile); ty++) {
                for (let tx = Math.floor((x - reach) / tile); tx <= Math.floor((x + reach) / tile); tx++) {
                    wanted.set(`${tx} ${ty}`, [tx, ty]);
                }
            }
        }

        // (Some of them out past what's baked round the player, or this proves nothing)
        const mine = ([tx, ty]) => tx >= Math.floor((me.x - AHEAD.reach) / tile) && tx <= Math.floor((me.x + AHEAD.reach) / tile) && ty >= Math.floor((me.y - AHEAD.reach) / tile) && ty <= Math.floor((me.y + AHEAD.reach) / tile);

        assert.ok(ways.length >= 2);
        assert.ok([...wanted.values()].some((one) => !mine(one)), "some of it beyond the player's own reach");

        // (Made between steps, as a world server does: all of it in well before it's due)
        ahead.pump();
        assert.ok(await until(() => (ahead.pump(), ahead.settled && [...wanted.values()].every(([tx, ty]) => navigation.has(tx, ty)))), "every tile down its way baked");

        const came = play(host, SOON.invasion + 2000, { before: () => ahead.pump() });

        assert.ok(came, "it came");
        assert.equal(came.baked, 0, `${came.baked} tiles baked in the step it came`);
        assert.equal(came.chunks, 0, `${came.chunks} chunks of ground made in it`);
        assert.ok(overworld.chunksMade > 0);
        ahead.dispose();
    });

    it("unasked, bakes them in the step it comes (what this saves)", () => {
        const { host } = cityWith(1000);
        const came = play(host, 3000);

        assert.ok(came, "it came");
        assert.ok(came.baked >= 3, `${came.baked} tiles baked in the step`);
    });
});
