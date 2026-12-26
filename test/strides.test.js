import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { Battle, STEP_MS, STRIDES_MOST } from "../client/js/core/battle.js";
import { Host } from "../client/js/core/host.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { install, Probes, uninstall } from "../client/js/core/probe.js";

// No walker takes more than STRIDES_MOST strides in one step (core/battle.js; the scaling plan's
// change 182). A stride's as short as it is to the next corner of a walker's way, so a way of
// corners a hair's breadth apart is as many strides as it has corners, however little ground it
// is: here, 200 corners half a millimetre apart, a tenth of a metre in all, which was one step's
// walking and 200 strides. Now it's STRIDES_MOST a step, those stopped are counted, and the walker
// still gets there.
describe("the most strides in a step (battle.js STRIDES_MOST)", () => {
    let world;
    let start;
    const sparing = Battle.sparing;

    before(() => {
        world = buildWorld({ seed: 1 });
        start = (world.plan.places.find(({ kind }) => kind === "capital") ?? world.plan.places.find(({ kind }) => kind === "town" || kind === "city")).at.map(Math.floor);
    });

    after(() => {
        Battle.sparing = sparing;
        uninstall();
    });

    for (const spare of [true, false]) {
        it(`a way of 200 corners a hair apart is walked ${STRIDES_MOST} strides a step (${spare ? "sparing" : "as it was written first"})`, () => {
            Battle.sparing = spare;

            const host = new Host(world, { populate: false });

            host.join({ id: "p1", hero: { name: "Ada", race: "human", shape: {}, look: {}, weapon: "sword", boots: false }, square: start, map: "town" });

            const actor = host.battle.actor("p1");

            // (Walking already, up to its pace, on open ground)
            host.battle.command("p1", { type: "move", to: [start[0] + 6, start[1]] });

            for (let t = 0; t < 1000; t += STEP_MS) {
                host.advance(STEP_MS);
            }

            assert.ok(actor.path.length > 0 && actor.pace > 1, "walking");

            const [x, y] = [actor.x, actor.y];
            const [ux, uy] = [(actor.path[0][0] - x) / Math.hypot(actor.path[0][0] - x, actor.path[0][1] - y), (actor.path[0][1] - y) / Math.hypot(actor.path[0][0] - x, actor.path[0][1] - y)];

            actor.path = Array.from({ length: 200 }, (_, k) => [x + ux * 0.0005 * (k + 1), y + uy * 0.0005 * (k + 1)]);

            const probes = new Probes({ clock: () => 0, inner: false });
            const steps = [];

            install(probes);

            for (let step = 0; step < 12 && actor.path.length; step++) {
                const corners = actor.path.length;

                probes.counts.clear();
                host.advance(STEP_MS);
                // (Each stride here reaches a corner: the corners passed are its strides)
                steps.push([corners - actor.path.length, probes.counts.get("battle.strideStops") ?? 0]);
            }

            uninstall();

            assert.equal(actor.path.length, 0, "there");
            assert.ok(Math.hypot(actor.x - x, actor.y - y) > 0.0999, "all the way");
            assert.equal(Math.max(...steps.map(([strides]) => strides)), STRIDES_MOST, `strides by step: ${steps.map(([strides]) => strides).join(" ")}`);
            assert.deepEqual(steps.slice(0, 6).map(([, stops]) => stops), [1, 1, 1, 1, 1, 1], "stopped at the most, six steps running");
            assert.equal(steps.length, 7, "200 corners, 32 a step");
        });
    }
});
