// The canary's count (server/storage/canary.js; the scaling plan's gate (b)): people's time in a
// server's replicated worlds and how often a view was sent again, counted from looks at the
// worlds going and kept across restarts
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { CANARY, CANARY_FILE, CanaryCount } from "../server/storage/canary.js";

const T0 = Date.parse("2026-12-15T02:00:00Z");

describe("the canary's count (server/storage/canary.js CanaryCount)", () => {
    it("counts each player's time between looks, and what each world's count of views sent again grew by", () => {
        const count = new CanaryCount("unused");

        // (The first look: no time's gone by yet; what was sent again before it is counted)
        count.sample([{ id: "w1", players: 3, again: 2 }], T0);
        assert.deepEqual(count.state(), { seconds: 0, hours: 0, again: 2, since: "2026-12-15T02:00:00.000Z" });

        count.sample([{ id: "w1", players: 3, again: 2 }, { id: "w2", players: 1, again: 0 }], T0 + 10000);
        assert.deepEqual([count.state().seconds, count.state().again], [40, 2]);

        count.sample([{ id: "w1", players: 2, again: 5 }], T0 + 20000);
        assert.deepEqual([count.state().seconds, count.state().again], [60, 5]);
        assert.equal(count.state().hours, 60 / 3600);

        // (No one in: nothing counted. A world gone and back keeps where its count stood)
        count.sample([], T0 + 30000);
        count.sample([{ id: "w1", players: 0, again: 5 }, { id: "w2", players: 0, again: 1 }], T0 + 40000);
        assert.deepEqual([count.state().seconds, count.state().again], [60, 6]);
    });

    it("counts no more than a look's gap for a machine that slept, and all of a count that began again", () => {
        const count = new CanaryCount("unused");

        count.sample([{ id: "w1", players: 2, again: 7 }], T0);
        count.sample([{ id: "w1", players: 2, again: 7 }], T0 + 8 * 3600000);
        assert.equal(count.state().seconds, (2 * CANARY.gap) / 1000);

        count.sample([{ id: "w1", players: 2, again: 3 }], T0 + 8 * 3600000 - 5000);
        assert.deepEqual([count.state().seconds, count.state().again], [60, 10], "a clock gone back counts no time");
    });

    it("is kept in the server's folder, and counted on from after a restart", async () => {
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-canary-"));
        const file = path.join(folder, CANARY_FILE);

        try {
            const first = await new CanaryCount(file).load();

            await first.save();
            await assert.rejects(readFile(file), "nothing written of nothing counted");

            first.sample([{ id: "w1", players: 4, again: 1 }], T0);
            first.sample([{ id: "w1", players: 4, again: 1 }], T0 + 10000);
            await first.save();
            assert.deepEqual(JSON.parse(await readFile(file, "utf8")), { seconds: 40, again: 1, since: "2026-12-15T02:00:00.000Z" });

            // (The server started again: its worlds' counts begin from nothing, the kept one goes on)
            const second = await new CanaryCount(file).load();

            second.sample([{ id: "w1", players: 1, again: 0 }], T0 + 60000);
            second.sample([{ id: "w1", players: 1, again: 2 }], T0 + 70000);
            assert.deepEqual(second.state(), { seconds: 50, hours: 50 / 3600, again: 3, since: "2026-12-15T02:00:00.000Z" });

            await writeFile(file, "not json");
            assert.deepEqual((await new CanaryCount(file).load()).state(), { seconds: 0, hours: 0, again: 0, since: null }, "unreadable: from nothing");
        } finally {
            await rm(folder, { recursive: true, force: true });
        }
    });
});
