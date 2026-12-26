import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { CLIMB, STEP_MS } from "../client/js/core/battle.js";
import { Host } from "../client/js/core/host.js";
import { buildWorld } from "../client/js/core/overworld.js";

// Going up steep ground is slow (core/battle.js CLIMB; docs/WORLD.md, How steep): a walker
// heading up a hillside of 30 degrees or more goes at CLIMB.pace of their speed; down it, or
// over gentler ground, as ever; and one who's levitating isn't slowed.
describe("going up steep ground (battle.js CLIMB)", () => {
    let world;
    let town;
    let hill;

    before(() => {
        world = buildWorld({ seed: 1 });
        town = world.maps.town;

        // A straight run up a steep hillside of seed 1: ten squares in a row, each steep and
        // open, rising a third of a metre or more with each (looked for round a hillside the
        // navigation check walks: scripts/navcheck.js)
        const steepRun = (x, y) => Array.from({ length: 10 }, (_, k) => k).every((k) => town.steepAt(x + k, y) && !town.squares.blocked(x + k, y) && town.heightAt(x + k + 1.5, y + 0.5) - town.heightAt(x + k + 0.5, y + 0.5) >= CLIMB.rise + 0.1);

        search: for (let y = 22 * 32; y < 24 * 32; y++) {
            for (let x = 158 * 32; x < 160 * 32 - 12; x++) {
                if (steepRun(x, y)) {
                    hill = { low: [x + 0.5, y + 0.5], high: [x + 9.5, y + 0.5] };
                    break search;
                }
            }
        }

        assert.ok(hill, "a steep run to walk");
    });

    // (A hero stood at one end and told to walk to the other: how far they've gone after three
    // seconds, once up to their pace)
    const walked = (from, to, { levitating = false } = {}) => {
        const host = new Host(world, { populate: false });

        host.join({ id: "p1", hero: { name: "Ada", race: "human", shape: {}, look: {}, weapon: "sword", boots: false }, square: from.map(Math.floor), map: "town" });

        const actor = host.battle.actor("p1");

        host.battle.place("p1", "town", from.map(Math.floor));

        if (levitating) {
            actor.buffs.push({ kind: "levitate", until: host.battle.time + 600000 });
        }

        const [x, y] = [actor.x, actor.y];

        host.battle.command("p1", { type: "move", to });

        for (let t = 0; t < 3000; t += STEP_MS) {
            host.advance(STEP_MS);
        }

        return { far: Math.hypot(actor.x - x, actor.y - y), pace: actor.walkPace, buffed: host.battle.buffOf(actor, "levitate") !== null };
    };

    it("slows a walker heading up it to CLIMB.pace of their speed, and not one heading down it", () => {
        const [up, down] = [walked(hill.low, hill.high), walked(hill.high, hill.low)];

        assert.ok(down.far > down.pace * 3 * 0.85, `down it as ever: ${down.far.toFixed(2)} m in 3 s at ${down.pace} m/s`);
        assert.ok(up.far < down.far * (CLIMB.pace + 0.08) && up.far > down.far * (CLIMB.pace - 0.12), `up it at ${CLIMB.pace} of that: ${up.far.toFixed(2)} m against ${down.far.toFixed(2)}`);
    });

    it("doesn't slow one who's levitating, while it lasts", () => {
        const [up, lifted, down] = [walked(hill.low, hill.high), walked(hill.low, hill.high, { levitating: true }), walked(hill.high, hill.low)];

        assert.ok(lifted.buffed);
        assert.ok(lifted.far > down.far * 0.95, `as fast as down it: ${lifted.far.toFixed(2)} m against ${down.far.toFixed(2)}`);
        assert.ok(lifted.far > up.far * 1.4, `${lifted.far.toFixed(2)} m against ${up.far.toFixed(2)} unlifted`);
    });

    it("says only steep ground that isn't a road, a bridge or built on is steep", () => {
        const start = world.plan.places.find(({ kind }) => kind === "town" || kind === "city" || kind === "capital");
        const [x, y] = start.at.map(Math.floor);

        assert.equal(town.steepAt(x, y), false, "a town's middle");
        assert.equal(town.steepAt(-5, 3), false, "off the world");
        assert.equal(town.steepAt(...hill.low.map(Math.floor)), true);
    });
});
