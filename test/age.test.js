// The age a player says they are, for public worlds (generated/multiplayer_scaling_plan.md 6B-4;
// server/access/age.js): the band of a month and a year, and that the server's record of a player
// keeps the band alone, the first answer standing.

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { newPlayerSecret, playerIdOf, publicKeyOf } from "../client/js/core/player.js";
import { AGE_BANDS, AGE_MOST, bandOf, TOO_YOUNG } from "../server/access/age.js";
import { PLAYERS_FILE, PlayerStore } from "../server/storage/players.js";

const folders = [];

after(() => Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true }))));

describe("the band of a month and a year (server/access/age.js)", () => {
    const now = new Date("2026-11-29T12:00:00Z");

    it("has four bands, the youngest the one kept out", () => {
        assert.deepEqual(AGE_BANDS, ["under13", "13to15", "16to17", "adult"]);
        assert.equal(TOO_YOUNG, "under13");
    });

    it("counts whole years, taking the birthday's month as not yet had", () => {
        assert.equal(bandOf(6, 1990, now), "adult");
        // Thirteen: born in October 2013 or before; in November 2013, perhaps not till the 30th
        assert.equal(bandOf(10, 2013, now), "13to15");
        assert.equal(bandOf(11, 2013, now), "under13");
        assert.equal(bandOf(12, 2013, now), "under13");
        assert.equal(bandOf(1, 2020, now), "under13");
        assert.equal(bandOf(11, 2026, now), "under13", "(born this month)");
        // Sixteen and eighteen, the same way
        assert.equal(bandOf(10, 2010, now), "16to17");
        assert.equal(bandOf(11, 2010, now), "13to15");
        assert.equal(bandOf(10, 2008, now), "adult");
        assert.equal(bandOf(11, 2008, now), "16to17");
        assert.equal(bandOf(1, 2026 - AGE_MOST, now), "adult");
    });

    it("has no band for what isn't a month and a year someone alive was born in", () => {
        for (const [month, year] of [[0, 1990], [13, 1990], [6, 2027], [12, 2026], [6, 2026 - AGE_MOST - 1], ["6", 1990], [6, "1990"], [6.5, 1990], [null, null], [undefined, 1990]]) {
            assert.equal(bandOf(month, year, now), null, `${month} ${year}`);
        }
    });
});

describe("the band kept of a player (server/storage/players.js aged)", () => {
    it("keeps the band and the day they agreed to the rules, the first answer standing; nothing else of it", async () => {
        const root = await mkdtemp(path.join(os.tmpdir(), "pellagos-age-"));

        folders.push(root);

        const store = await PlayerStore.open(root, { clock: () => Date.parse("2026-11-29T12:00:00Z") });
        const key = publicKeyOf(newPlayerSecret());
        const id = playerIdOf(key);

        assert.equal(store.aged(id, "adult"), null, "nobody it knows");
        await store.seen({ id, key, name: "Wren" });
        assert.equal(store.get(id).ageBand, null);
        assert.equal(store.aged(id, "grown"), null, "no such band");
        assert.equal(store.aged(id, "under13"), "under13");
        assert.equal(store.aged(id, "adult"), "under13", "answering again changes nothing");
        assert.deepEqual([store.get(id).ageBand, store.get(id).flags], ["under13", { rules: "2026-11-29" }]);
        await store.flush();

        const written = JSON.parse(await readFile(path.join(root, PLAYERS_FILE), "utf8"));

        assert.equal(written.players[id].ageBand, "under13");
        assert.doesNotMatch(JSON.stringify(written), /month|year|born/, "no date, nor any part of one");
        assert.equal((await PlayerStore.open(root)).get(id).ageBand, "under13", "read back");
    });
});
