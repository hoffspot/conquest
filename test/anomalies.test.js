// The anomaly log (generated/multiplayer_scaling_plan.md 6B-14; server/access/anomalies.js): what
// a world's thread counts of each player, a player's hours added up and written once they're
// over, and the count that passes its threshold told once an hour; by a clock the tests move.

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { ANOMALIES_FILE, ANOMALY, ANOMALY_KINDS, ANOMALY_WORDS, AnomalyLog, Tally } from "../server/access/anomalies.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;
const folders = [];

after(() => Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true }))));

async function opened() {
    const time = { now: Date.parse("2026-11-30T12:10:00Z") };
    const root = await mkdtemp(path.join(os.tmpdir(), "pellagos-anomalies-"));

    folders.push(root);

    return { time, root, log: await AnomalyLog.open(root, { clock: () => time.now }) };
}

describe("what a world's thread counts (Tally)", () => {
    it("counts five things by player, gold by how much they hold each time it's looked at, and gives what it's counted once", () => {
        const tally = new Tally();

        assert.deepEqual(ANOMALY_KINDS, ["commands", "goldIn", "goldOut", "items", "kills"]);
        assert.deepEqual(Object.keys(ANOMALY_WORDS), [...ANOMALY_KINDS]);
        tally.count("ada", "commands");
        tally.count("ada", "commands", 4);
        tally.count("ada", "kills");
        tally.count("ada", "items", 3);
        tally.count("ada", "nonsense", 9);
        tally.count("ada", "kills", -2);
        tally.count("ada", "kills", NaN);
        tally.count("bryn", "kills", 2);

        // Gold: the first look only says what they hold; then more is in, less is out
        tally.gold("ada", 100);
        tally.gold("ada", 350);
        tally.gold("ada", 320);
        tally.gold("ada", 320);
        tally.gold("ada", undefined);
        assert.deepEqual(tally.take(), [
            ["ada", { commands: 5, goldIn: 250, goldOut: 30, items: 3, kills: 1 }],
            ["bryn", { commands: 0, goldIn: 0, goldOut: 0, items: 0, kills: 2 }],
        ]);
        assert.deepEqual(tally.take(), [], "taken once");

        // What they held is remembered between takings, till they're gone
        tally.gold("ada", 400);
        assert.deepEqual(tally.take(), [["ada", { commands: 0, goldIn: 80, goldOut: 0, items: 0, kills: 0 }]]);
        tally.gone("ada");
        tally.gold("ada", 5000);
        assert.deepEqual(tally.take(), [], "(come back: what they hold is where the counting starts)");
    });
});

describe("a player's hours (AnomalyLog)", () => {
    it("sets its thresholds far above play", () => {
        assert.deepEqual(ANOMALY, { commands: 90000, goldIn: 100000, goldOut: 100000, items: 300, kills: 2000, days: 30, tallyMs: 60000 });
        assert.ok(ANOMALY.commands > 16 * 3600, "a stick turning all hour, sixteen commands a second, is under it");
        assert.ok(ANOMALY.commands < 30 * 3600, "and it's within what a game may send at all");
    });

    it("adds a player's counts into their hour, tells each count once as it passes its threshold, and writes the hour when it's over", async () => {
        const { time, root, log } = await opened();
        const ada = { world: "w1", name: "Ada" };

        assert.deepEqual(log.add("ada", ada, { commands: 500, kills: 10 }), []);
        assert.deepEqual(log.add("ada", ada, { kills: ANOMALY.kills - 10 }), [], "at the threshold, not past it");
        assert.deepEqual(log.add("ada", ada, { kills: 1, goldIn: ANOMALY.goldIn + 5 }), [
            { kind: "goldIn", count: ANOMALY.goldIn + 5, most: ANOMALY.goldIn },
            { kind: "kills", count: ANOMALY.kills + 1, most: ANOMALY.kills },
        ]);
        assert.deepEqual(log.add("ada", ada, { kills: 50, goldIn: 9 }), [], "told once an hour");
        assert.deepEqual(log.add("bryn", { world: "w1", name: "Bryn" }, { kills: 3 }), [], "each their own");
        assert.deepEqual(log.add("ada", { world: "w2", name: "Ada" }, { kills: 3 }), [], "and each world its own");

        // Still open: theirs to see, not yet written
        assert.deepEqual((await log.of("ada")).map((line) => [line.world, line.kills, line.over]), [["w1", ANOMALY.kills + 51, ["goldIn", "kills"]], ["w2", 3, []]]);
        assert.equal(await readFile(path.join(root, ANOMALIES_FILE), "utf8").catch(() => null), null);

        // The next hour: the old one's written, and the counting starts again
        time.now += HOUR;
        assert.deepEqual(log.add("ada", ada, { kills: ANOMALY.kills + 1 }), [{ kind: "kills", count: ANOMALY.kills + 1, most: ANOMALY.kills }], "a new hour, told again");
        await log.flush();

        const written = (await readFile(path.join(root, ANOMALIES_FILE), "utf8")).trim().split("\n").map((line) => JSON.parse(line));

        assert.deepEqual(written.map((line) => [line.hour, line.identity, line.world, line.name, line.commands, line.goldIn, line.kills, line.over]), [
            ["2026-11-30T12:00:00.000Z", "ada", "w1", "Ada", 500, ANOMALY.goldIn + 14, ANOMALY.kills + 51, ["goldIn", "kills"]],
            ["2026-11-30T12:00:00.000Z", "bryn", "w1", "Bryn", 0, 0, 3, []],
            ["2026-11-30T12:00:00.000Z", "ada", "w2", "Ada", 0, 0, 3, []],
        ]);
    });

    it("gives a player their hours, lets go of them as they ask, and drops hours past thirty days", async () => {
        const { time, log } = await opened();

        log.add("ada", { world: "w1", name: "Ada" }, { kills: 4 });
        log.add("bryn", { world: "w1", name: "Bryn" }, { kills: 6 });
        time.now += HOUR;
        log.add("ada", { world: "w1", name: "Ada" }, { kills: 1 });
        assert.deepEqual((await log.of("ada")).map((line) => line.kills), [4, 1], "written and open, oldest first");
        assert.equal(await log.forget("ada"), 2);
        assert.deepEqual(await log.of("ada"), []);
        assert.deepEqual((await log.of("bryn")).map((line) => line.kills), [6], "nobody else's");

        // Thirty days on: Bryn's hour goes; one from today stays
        time.now = Date.parse("2026-11-30T12:00:00Z") + ANOMALY.days * DAY;
        log.add("bryn", { world: "w1", name: "Bryn" }, { kills: 2 });
        assert.equal(await log.prune(), 0, "thirty days old to the moment: kept");
        time.now += 1;
        assert.equal(await log.prune(), 1);
        assert.deepEqual((await log.of("bryn")).map((line) => line.kills), [2]);
    });
});
