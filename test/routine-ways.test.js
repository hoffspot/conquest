import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ROUTINE_WAYS, STEP_MS } from "../client/js/core/battle.js";
import { Host } from "../client/js/core/host.js";
import { buildWorld } from "../client/js/core/overworld.js";
import { install, Probes, uninstall } from "../client/js/core/probe.js";

// The folk going about their day are found their ways a few a step (core/battle.js
// ROUTINE_WAYS), not all in the step a world wakes in: 38 ways in one step were 38 to 66 ms of
// a 50 ms step, 250 ms into every soak on the container and twice in each of the Mac's two-hour
// soaks (generated/multiplayer_scaling_plan.md, change 181). Counts are asked, never times.
describe("the folk's ways, a few a step (battle.js ROUTINE_WAYS)", () => {
    // A town waking with a hero stood in it: the ways found for the folk in each of its first steps
    const waking = (steps) => {
        const world = buildWorld({ seed: 1 });
        const host = new Host(world, { populate: false });
        const start = world.plan.places.find(({ kind }) => kind === "capital") ?? world.plan.places.find(({ kind }) => kind === "town" || kind === "city");

        host.join({ id: "p1", hero: { name: "Ada", race: "human", shape: {}, look: {}, weapon: "sword", boots: false }, square: start.at.map(Math.floor), map: "town" });
        host.populate();

        const found = [];
        const probes = new Probes({ clock: () => 0, inner: false });

        install(probes);

        try {
            for (let step = 0; step < steps; step++) {
                const before = probes.counts.get("battle.paths.routine") ?? 0;

                host.advance(STEP_MS);
                found.push((probes.counts.get("battle.paths.routine") ?? 0) - before);
            }
        } finally {
            uninstall();
        }

        return { found, folk: [...host.battle.actors.values()].filter((actor) => actor.ai === "routine") };
    };

    it("finds no more than ROUTINE_WAYS of them in any step, and all of them soon after", () => {
        const { found, folk } = waking(60);
        const all = found.reduce((sum, count) => sum + count, 0);

        const first = found.findIndex((count) => count > 0);

        assert.ok(folk.length > ROUTINE_WAYS * 3, `folk enough to tell: ${folk.length}`);
        // (More ask in the step the town wakes than a step finds: the rest the steps after)
        assert.ok(all > ROUTINE_WAYS * 2, `ways found in three seconds: ${all}`);
        assert.equal(Math.max(...found), ROUTINE_WAYS, "the most in a step");
        assert.deepEqual(found.slice(first, first + 2), [ROUTINE_WAYS, ROUTINE_WAYS], "a step's fill, and the next's");
        assert.ok(found.slice(first, first + 10).reduce((sum, count) => sum + count, 0) >= ROUTINE_WAYS * 2 + 1, "all who asked on their way within half a second");
    });
});
