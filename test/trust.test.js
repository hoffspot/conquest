// Trust tiers (generated/multiplayer_scaling_plan.md 6B-9; server/access/trust.js): who's new and
// who's established, by the server's record of a player and any report upheld of them, by a clock
// the tests move.

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { Reports } from "../server/access/reports.js";
import { TRUST, TRUST_TIERS, tierOf } from "../server/access/trust.js";

const DAY = 86400000;
const folders = [];

after(() => Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true }))));

describe("trust tiers (server/access/trust.js)", () => {
    const now = Date.parse("2026-11-29T12:00:00Z");

    it("has two tiers, and what makes a player established", () => {
        assert.deepEqual(TRUST_TIERS, ["new", "established"]);
        assert.deepEqual(TRUST, { minutes: 120, days: 2, upheldDays: 30 });
    });

    it("is new till they've played two hours across two days", () => {
        assert.equal(tierOf(null, { now }), "new", "nobody the server knows");
        assert.equal(tierOf({ minutes: 0, days: 1 }, { now }), "new");
        assert.equal(tierOf({ minutes: 600, days: 1 }, { now }), "new", "ten hours in one day");
        assert.equal(tierOf({ minutes: 119.9, days: 5 }, { now }), "new", "five days, not two hours");
        assert.equal(tierOf({ minutes: 120, days: 2 }, { now }), "established");
        assert.equal(tierOf({ minutes: 5000, days: 40 }, { now }), "established");
        assert.equal(tierOf({ days: 3 }, { now }), "new", "(a record with no minutes)");
    });

    it("is held back for thirty days by a report upheld of them", () => {
        const played = { minutes: 500, days: 9 };

        assert.equal(tierOf(played, { upheld: now - DAY, now }), "new");
        assert.equal(tierOf(played, { upheld: now - TRUST.upheldDays * DAY + 1, now }), "new");
        assert.equal(tierOf(played, { upheld: now - TRUST.upheldDays * DAY, now }), "established");
        assert.equal(tierOf(played, { upheld: null, now }), "established");
    });

    it("reads when a report of someone was last upheld (access/reports.js upheldAt): not one dismissed, nor one only looked at", async () => {
        const time = { now };
        const root = await mkdtemp(path.join(os.tmpdir(), "pellagos-trust-"));

        folders.push(root);

        const reports = await Reports.open(root, { clock: () => time.now });
        const one = (name) => ({ player: name.toLowerCase(), identity: `id-${name.toLowerCase()}`, name });
        const make = (by, about) => reports.make({ world: "w1", by: one(by), about: one(about), why: "abuse" }).id;
        const [first, second, third] = [make("Ada", "Zed"), make("Bryn", "Zed"), make("Cole", "Yan")];

        assert.equal(reports.upheldAt("id-zed"), null);
        await reports.review(first, { by: "the admin", outcome: "dismissed" });
        await reports.review(third, { by: "the admin" });
        assert.deepEqual([reports.upheldAt("id-zed"), reports.upheldAt("id-yan")], [null, null]);
        time.now += 5000;
        await reports.review(second, { by: "the admin", outcome: "upheld" });
        assert.equal(reports.upheldAt("id-zed"), time.now);
        assert.equal(reports.upheldAt("id-ada"), null, "(of them, not by them)");
        assert.equal(tierOf({ minutes: 500, days: 9 }, { upheld: reports.upheldAt("id-zed"), now: time.now }), "new");
    });
});
