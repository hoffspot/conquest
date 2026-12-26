import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NAV_LIMITS, navcheck } from "../scripts/navcheck.js";

// The check of the navigation mesh over the world's hills (scripts/navcheck.js; `npm run
// check:navigation` for more of the world and the places named): a few blocks of two worlds
// here, held to its limits
describe("the navigation mesh over the hills (scripts/navcheck.js)", () => {
    for (const seed of [1, 7]) {
        it(`is within the check's limits on the hills of seed ${seed}: open squares on the mesh, tiles walked between, ways found and no longer than they need be`, async () => {
            const report = await navcheck({ seed, blocks: 3, ways: 24 });
            const { totals } = report;
            const kinds = new Set(report.blocks.map(({ kind }) => kind));

            // (It looked at something: hillsides near the steepest walked, tiles' sides, ways)
            assert.deepEqual([...kinds], ["steep", "rolling", "flat"]);
            assert.ok(totals.squares["30-38"].open > 1000, `${totals.squares["30-38"].open} open squares from 30 to 38 degrees`);
            assert.ok(totals.seamsTried > 300 && totals.waysTried > 60, `${totals.seamsTried} crossings, ${totals.waysTried} ways`);

            assert.deepEqual(report.failed, []);

            // (And well within, where it was measured so: a hillside's open squares holed one in
            // thirty before the mesh took a square's slope whole)
            assert.ok(totals.holes < NAV_LIMITS.holes / 2, `${(totals.holes * 100).toFixed(2)}% of the steepest open squares off the mesh`);
            assert.equal(totals.seams, 0);
            assert.equal(totals.lostWays, 0);
        });
    }
});
