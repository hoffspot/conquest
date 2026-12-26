// The device tests (client/js/app/devicetests.js; docs/GAME.md *Device tests*): every test run on
// a device a preset of a measured run with its checks; a result's numbers and its verdict; what a
// device keeps and sends; the casting crowd; the server's keeping of results and who may send
// (server/storage/devicetests.js); and how the page and the debug overlay run them. The server's
// routes: test/admin.test.js
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { clientRuns, criticalFor, DEVICE_CRITICAL, DEVICE_PACK, DEVICE_TESTING, DEVICE_TESTS, DeviceResults, deviceName, IPHONE_SCREENS, deviceTest, netOver, numbersOf, packOf, resultChecked, resultOf, resultsTable, testLink, topologyOf, verdictOf, VERDICTS } from "../client/js/app/devicetests.js";
import { GATHERING, Gathering } from "../client/js/app/gathering.js";
import { MEASURE } from "../client/js/app/measure.js";
import { measureOf } from "../client/js/app/measuring.js";
import { SPELLS } from "../client/js/core/spells.js";
import { DEVICE_RESULTS, DEVICE_SENDERS, DEVICE_TESTS_FILE, DeviceTests, maySendTests } from "../server/storage/devicetests.js";
import { SETTINGS } from "../server/storage/settings.js";

const source = (file) => readFileSync(new URL(`../client/js/${file}`, import.meta.url), "utf8");
const IPHONE = { agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", screen: "393x852", ratio: 3 };
const MAC = { agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15", screen: "1728x1117", ratio: 2 };

// A measured run's report (app/measure.js Meter.report), as much of it as a result reads
const report = (given = {}) => ({
    measure: 1,
    name: "crowd-100",
    code: "abc1234567",
    build: "b1",
    quality: "low",
    pixels: 1,
    hz: 60,
    guard: 0,
    minutes: 12,
    seconds: 720,
    done: true,
    frames: 43200,
    over: { 33: 400, 50: 100, 100: 4, 200: 0 },
    calls: { mean: 130, most: 180 },
    heldMB: 310,
    heat: 1.08,
    gpuBound: false,
    total: { interval: { p50: 16.6, p95: 21.4, p99: 30, worst: 120 }, bodies: { p95: 1.2, worst: 22 } },
    held: { every: 10, mb: [280, 282, 290, 300, 300, 304, 308, 310] },
    world: { players: 101, gathered: 100, together: null },
    device: IPHONE,
    rows: [{ minute: 1 }],
    ...given,
});

describe("the tests there are (devicetests.js DEVICE_TESTS)", () => {
    it("are the baselines, the plan's crowd checkpoints, a soak, and the world as it is: each a preset with its checks", () => {
        assert.deepEqual(DEVICE_TESTS.map(({ id }) => id), ["solo-low", "solo-medium", "solo-high", "crowd-25-full", "crowd-100", "crowd-100-casting", "soak-crowd", "here", "p2-shadow", "p3-mirror", "p4-forecast", "p5-session"]);
        assert.deepEqual([...new Set(DEVICE_TESTS.map(({ group }) => group))], ["Baseline", "Crowd", "Soak", "Here", "Checkpoint"]);

        for (const test of DEVICE_TESTS) {
            assert.match(test.id, /^[a-z0-9-]{3,40}$/, "a measured run's name too");
            assert.equal(measureOf(new URLSearchParams({ measure: test.id })).name, test.id);
            assert.ok(test.label.length > 3 && test.about.length > 20, test.id);
            assert.ok(test.minutes > 0 && test.minutes <= MEASURE.most, `${test.id}: ${test.minutes} minutes`);
            assert.ok(test.checks.length >= 6, test.id);
            assert.equal(new Set(test.checks.map(({ key }) => key)).size, test.checks.length, `${test.id}: a check once`);
            assert.equal(deviceTest(test.id), test);

            for (const check of test.checks) {
                assert.ok(Number.isFinite(check.most ?? check.least), `${test.id} ${check.key}`);
                // (Set against a test that can be run: one of the pack's, or one measured where the player is)
                assert.ok(!check.against || deviceTest(check.against)?.link || deviceTest(check.against)?.here, `${test.id} ${check.key}`);
            }
        }

        assert.equal(deviceTest("nothing"), null);
    });

    it("hold every test to the plan's phone frame threshold, and the crowd of a hundred to Stage 5's gate", () => {
        const limits = (id) => Object.fromEntries(deviceTest(id).checks.map(({ key, most, least, amber }) => [key, amber ? [most, amber] : (most ?? least)]));

        for (const { id } of DEVICE_TESTS) {
            assert.deepEqual([limits(id).p95, limits(id).over50, limits(id).heat, limits(id).memory], [[25, 33], 1, 1.25, 400], id);
        }

        assert.deepEqual([limits("crowd-100").p50, limits("crowd-100").calls, limits("crowd-100").players, limits("crowd-100").bodies, limits("crowd-100").bodiesWorst], [16.7, 300, 60, 3, 50]);
        assert.equal(limits("crowd-100-casting").effects, 40);
        assert.deepEqual([limits("soak-crowd").flat, limits("soak-crowd").guard], [1.15, 0]);
        assert.equal(deviceTest("soak-crowd").minutes, 30);
    });

    it("the pack is every test from the quick start, in order; the world as it is isn't in it", () => {
        assert.deepEqual(DEVICE_PACK, ["solo-low", "solo-medium", "solo-high", "crowd-25-full", "crowd-100", "crowd-100-casting", "soak-crowd"]);
        assert.ok(deviceTest("here").here && deviceTest("here").link === null);
    });
});

describe("a test's link (devicetests.js testLink, packOf)", () => {
    it("is the quick start with what the test asks, measured under its id, the rest of the pack after it", () => {
        const link = testLink(deviceTest("crowd-100"), "https://pellagos.test/game/?debug=1&x=y#here", { pack: ["crowd-100-casting", "soak-crowd"] });

        assert.equal(link, "https://pellagos.test/game/?play&seed=1&quality=low&crowd=100&heroes=4&measure=crowd-100&minutes=12&test=crowd-100&pack=crowd-100-casting%2Csoak-crowd");

        const params = new URL(link).searchParams;

        assert.deepEqual(measureOf(params), { name: "crowd-100", minutes: 12 });
        assert.deepEqual(packOf(params), ["crowd-100-casting", "soak-crowd"]);
        assert.equal(testLink(deviceTest("crowd-100-casting"), "https://pellagos.test/").includes("casting=1"), true);
        assert.equal(testLink(deviceTest("solo-high"), "https://pellagos.test/"), "https://pellagos.test/?play&seed=1&quality=high&measure=solo-high&minutes=12&test=solo-high");
        assert.equal(new URL(testLink(deviceTest("solo-low"), "https://pellagos.test/", { minutes: 0.1 })).searchParams.get("minutes"), "0.1");
        assert.equal(testLink(deviceTest("here"), "https://pellagos.test/"), null);
    });

    it("a pack in a link is only tests there are that start from the quick start", () => {
        assert.deepEqual(packOf(new URLSearchParams("pack=solo-low,here,nothing,soak-crowd")), ["solo-low", "soak-crowd"]);
        assert.deepEqual(packOf(new URLSearchParams("")), []);
        assert.deepEqual(packOf(null), []);
    });
});

describe("a result's numbers and its verdict (devicetests.js numbersOf, verdictOf, resultOf)", () => {
    it("keeps a report in a few numbers", () => {
        const numbers = numbersOf(report());

        assert.deepEqual(
            { ...numbers },
            { minutes: 12, seconds: 720, done: true, frames: 43200, p50: 16.6, p95: 21.4, p99: 30, worst: 120, over50: 0.23, calls: 130, callsMost: 180, heldMB: 310, heldFirst: 281, heldLast: 309, heat: 1.08, gpuBound: false, bodiesP95: 1.2, bodiesWorst: 22, quality: "low", pixels: 1, hz: 60, guard: 0, players: 101, gathered: 100, together: null },
        );
        // (Of nothing: nothing, and no error)
        assert.equal(numbersOf(null).p95, null);
        assert.equal(numbersOf({}).done, false);
        assert.ok(JSON.stringify(numbers).length < 500);
    });

    it("passes a run within every limit; amber between the threshold and 33 ms; failed past it", () => {
        const test = deviceTest("solo-low");
        const of = (given) => verdictOf(test, numbersOf(report(given)));

        assert.equal(of().verdict, "pass");
        assert.ok(of().checks.every(({ verdict }) => verdict === "pass"));
        assert.equal(of({ total: { interval: { p50: 16.6, p95: 28 } } }).verdict, "amber");
        assert.equal(of({ total: { interval: { p50: 16.6, p95: 40 } } }).verdict, "fail");
        assert.equal(of({ over: { 50: 900 } }).verdict, "fail");
        assert.equal(of({ heat: 1.4 }).verdict, "fail");
        assert.equal(of({ heldMB: 450 }).verdict, "fail");
        assert.equal(of({ done: false }).verdict, "fail", "ended early");
        // (A phone saving its battery asks for fewer frames: reported, not failed)
        assert.equal(of({ hz: 30 }).verdict, "amber");
        // (Nothing to judge heat by, a short run: noted, the rest passed)
        assert.equal(of({ heat: null }).verdict, "noted");
        assert.deepEqual(of().checks.find(({ key }) => key === "p95"), { key: "p95", label: "Frame time, 95th percentile", value: 21.4, limit: "≤ 25 ms", verdict: "pass" });
        assert.deepEqual(VERDICTS, ["pass", "noted", "amber", "fail"]);
    });

    it("sets the crowd's draw calls against this device's solo run, and the casting crowd's against the crowd's: noted with none", () => {
        const crowd = deviceTest("crowd-100");
        const numbers = numbersOf(report());
        const players = (against) => verdictOf(crowd, numbers, against).checks.find(({ key }) => key === "players");

        assert.deepEqual([players({}).value, players({}).verdict], [null, "noted"]);
        assert.deepEqual([players({ "solo-low": { calls: 85 } }).value, players({ "solo-low": { calls: 85 } }).verdict], [45, "pass"]);
        assert.equal(players({ "solo-low": { calls: 60 } }).verdict, "fail");

        const casting = deviceTest("crowd-100-casting");
        const effects = (most) => verdictOf(casting, numbers, { "crowd-100": { callsMost: most } }).checks.find(({ key }) => key === "effects");

        assert.deepEqual([effects(158).value, effects(158).verdict], [22, "pass"]);
        assert.equal(effects(120).verdict, "fail");
    });

    it("holds the soak to memory flat and the guard at rest", () => {
        const soak = deviceTest("soak-crowd");
        const of = (given) => verdictOf(soak, numbersOf(report({ minutes: 30, ...given })));

        assert.equal(of().checks.find(({ key }) => key === "flat").value, 1.1);
        assert.equal(of().verdict, "pass");
        assert.equal(of({ held: { mb: [200, 200, 260, 290] } }).verdict, "fail");
        assert.equal(of({ guard: 1 }).verdict, "fail");
    });

    it("makes a result of a run: the test, when, the device's kind, the numbers and the verdict; small", () => {
        const result = resultOf(deviceTest("crowd-100"), report(), { against: { "solo-low": { calls: 90 } }, at: new Date("2026-12-03T10:00:00Z"), id: "abcd-1234" });

        assert.deepEqual({ ...result, numbers: null, checks: null }, { format: 1, id: "abcd-1234", test: "crowd-100", at: "2026-12-03T10:00:00.000Z", device: "iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)", topology: topologyOf(IPHONE), quality: "low", code: "abc1234567", build: "b1", numbers: null, verdict: "pass", checks: null });
        assert.deepEqual([result.topology.system, result.topology.browser, result.topology.screen, result.topology.ratio, result.topology.gpu], ["iOS", "Safari 18", "393x852", 3, null]);
        assert.equal(result.checks.length, deviceTest("crowd-100").checks.length);
        assert.ok(JSON.stringify(result).length < 2500, `${JSON.stringify(result).length} bytes`);
        assert.match(resultOf(deviceTest("solo-low"), report()).id, /^[\w-]{4,40}$/);
    });

    it("tells a device by its kind and screen alone", () => {
        assert.equal(deviceName(IPHONE), "iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)");
        // (Safari's own version where it's the later: since iOS 26 the agent's "OS 18_6" stands still)
        assert.equal(deviceName({ agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/26.1 Mobile/15E148 Safari/604.1", screen: "402x874", ratio: 3 }), "iPhone 16 Pro, 17 or 17 Pro, iOS 26.1 (402x874 @3)");
        // (Chrome there says no Version: the agent's OS; and the screen read either way up)
        assert.equal(deviceName({ agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 CriOS/126.0 Mobile/15E148 Safari/604.1", screen: "844x390", ratio: 3 }), "iPhone 12, 13, 14 or 16e, iOS 17.5 (844x390 @3)");
        // (A screen no iPhone has, a zoomed display's: no guess)
        assert.equal(deviceName({ agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Safari/604.1", screen: "320x693", ratio: 3 }), "iPhone, iOS 18.1 (320x693 @3)");
        assert.equal(deviceName({ agent: "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) Version/17.5 Safari/604.1", screen: "820x1180", ratio: 2 }), "iPad, iPadOS 17.5 (820x1180 @2)");
        assert.equal(deviceName({ agent: "iPhone" }), "iPhone");
        assert.ok(Object.values(IPHONE_SCREENS).every((models) => `iPhone ${models}, iOS 26.10 (440x956 @3)`.length <= 60));
        assert.equal(deviceName(MAC), "Mac, Safari");
        assert.equal(deviceName({ agent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36", screen: "412x915", ratio: 2.625 }), "Android phone 412x915 @2.6");
        assert.equal(deviceName({ agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0" }), "Windows, Edge");
        assert.equal(deviceName({ agent: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0" }), "Linux, Firefox");
        assert.equal(deviceName(null), "A computer, a browser");
        // (Nothing of the agent's own goes through: a made-up one can't write the table's rows)
        assert.ok(!deviceName({ agent: "<b>iPhone</b>", screen: "<i>" }).includes("<"));
    });

    it("checks a result sent or kept, and works its verdict out afresh: it can't say it passed what it didn't", () => {
        const result = resultOf(deviceTest("solo-low"), report({ total: { interval: { p50: 16, p95: 60 } } }));
        const checked = resultChecked({ ...JSON.parse(JSON.stringify(result)), verdict: "pass", checks: [], extra: "x" });

        assert.equal(checked.verdict, "fail");
        assert.equal(checked.extra, undefined);
        assert.deepEqual(checked.numbers, result.numbers);
        assert.equal(resultChecked({ ...result, test: "nothing" }), null);
        assert.equal(resultChecked({ ...result, format: 2 }), null);
        assert.equal(resultChecked({ ...result, id: "no good id!" }), null);
        assert.equal(resultChecked({ ...result, at: "yesterday" }), null);
        assert.equal(resultChecked({ ...result, numbers: null }), null);
        assert.equal(resultChecked("a result"), null);
        // (Numbers that aren't: none)
        assert.equal(resultChecked({ ...result, numbers: { ...result.numbers, p95: "fast", extra: 5 } }).numbers.p95, null);
        assert.equal(resultChecked({ ...result, numbers: { ...result.numbers, extra: 5 } }).numbers.extra, undefined);
    });
});

// A device's storage, as much of it as is asked of
function storage() {
    const kept = new Map();

    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, String(value)), removeItem: (key) => void kept.delete(key) };
}

describe("what a device keeps of its tests (devicetests.js DeviceResults)", () => {
    it("keeps its results, the newest first and no more than it keeps, and which servers each has gone to", () => {
        const results = new DeviceResults(storage());
        const made = (test, k) => resultOf(deviceTest(test), report(), { id: `r-${test}-${k}`, at: new Date(Date.UTC(2026, 11, 3, 10, k)) });

        assert.deepEqual(results.results(), []);
        results.add(made("solo-low", 1));
        results.add(made("crowd-100", 2));
        results.add(made("solo-low", 3));
        assert.deepEqual(results.results().map(({ id }) => id), ["r-solo-low-3", "r-crowd-100-2", "r-solo-low-1"]);
        assert.equal(results.last("solo-low").id, "r-solo-low-3");
        assert.equal(results.last("soak-crowd"), null);
        assert.deepEqual(Object.keys(results.against()).sort(), ["crowd-100", "solo-low"]);
        assert.equal(results.against()["solo-low"].calls, 130);

        // (Sent to one server: still to go to another)
        assert.equal(results.unsent("server-a").length, 3);
        results.sent("server-a", ["r-solo-low-3", "r-crowd-100-2"]);
        assert.deepEqual(results.unsent("server-a").map(({ id }) => id), ["r-solo-low-1"]);
        assert.equal(results.unsent("server-b").length, 3);

        for (let k = 10; k < 10 + DEVICE_TESTING.kept + 5; k++) {
            results.add(made("solo-high", k));
        }

        assert.equal(results.results().length, DEVICE_TESTING.kept);
        results.clear();
        assert.deepEqual(results.results(), []);
    });

    it("keeps the pack under way, and where to go back to; and never fails where storage does", () => {
        const results = new DeviceResults(storage());

        assert.equal(results.pack(), null);
        results.setPack({ ids: DEVICE_PACK, back: "https://pellagos.test/?world=1" });
        assert.equal(results.pack().back, "https://pellagos.test/?world=1");
        results.add(resultOf(deviceTest("solo-low"), report()));
        assert.equal(results.pack().ids.length, DEVICE_PACK.length, "kept beside the results");
        results.setPack(null);
        assert.equal(results.pack(), null);

        const refusing = new DeviceResults({ getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } });

        refusing.add(resultOf(deviceTest("solo-low"), report()));
        assert.deepEqual(refusing.results(), []);
        assert.deepEqual(new DeviceResults(null).results(), []);
        assert.deepEqual(new DeviceResults({ getItem: () => "not json", setItem: () => {} }).results(), []);
    });
});

describe("results in a table, by test and device (devicetests.js resultsTable)", () => {
    it("groups a test's results by device, counts their verdicts, and gives the median and the worst", () => {
        const result = (test, device, p95, k) => resultOf(deviceTest(test), report({ device, total: { interval: { p50: 16, p95 } } }), { id: `t-${k}`, at: new Date(Date.UTC(2026, 11, 3, 10, k)) });
        const table = resultsTable([result("crowd-100", IPHONE, 20, 1), result("crowd-100", IPHONE, 30, 2), result("crowd-100", IPHONE, 45, 3), result("crowd-100", MAC, 12, 4), result("solo-low", MAC, 9, 5)]);

        assert.deepEqual(table.map(({ test }) => test), ["solo-low", "crowd-100"], "in the tests' order, those with results");

        const [phone, mac] = [table[1].devices.find(({ device }) => device.startsWith("iPhone")), table[1].devices.find(({ device }) => device.startsWith("Mac"))];

        assert.deepEqual([phone.runs, phone.pass + phone.noted, phone.amber, phone.fail], [3, 1, 1, 1]);
        assert.deepEqual(phone.p95, { median: 30, worst: 45 });
        assert.equal(phone.last.id, "t-3", "its newest");
        assert.equal(mac.runs, 1);
        assert.equal(table[1].label, "100 players in their crowds");
        assert.deepEqual(resultsTable([]), []);
    });
});

describe("the casting crowd (app/gathering.js Gathering cast; the tests' crowd-100-casting)", () => {
    it("has each of them, taught and wounded for it, cast a heal on themselves every few seconds", () => {
        const told = [];
        const actors = new Map();
        const players = new Map();
        const host = {
            battle: { time: 0, actor: (id) => actors.get(id) },
            players,
            join: ({ id }) => {
                actors.set(id, { id, hp: 50, maxHp: 50, dead: false, map: "town" });
                players.set(id, { progress: { spells: ["burn"] } });
            },
            command: (id, command) => {
                told.push([id, command]);

                return { ok: true };
            },
            leave: () => {},
        };
        const gathering = new Gathering(host, { seed: 3 });

        assert.ok(SPELLS[GATHERING.casts.spell], "a spell there is");
        assert.equal(gathering.casting, false);
        gathering.add(10, { square: [50, 50] });
        gathering.step({ square: [50, 50] });
        assert.equal(told.filter(([, { type }]) => type === "cast").length, 0, "not unless they're told to");

        gathering.casting = true;

        // (Over a while of the world's time, each casts, more than once, never every step)
        for (let time = 0; time <= 30000; time += 500) {
            host.battle.time = time;
            gathering.step({ square: [50, 50] });
        }

        const casts = told.filter(([, { type }]) => type === "cast");

        assert.equal(new Set(casts.map(([id]) => id)).size, 10);
        assert.ok(casts.length >= 20 && casts.length <= 60, `${casts.length} casts in 30 s`);
        assert.ok(casts.every(([id, command]) => command.spell === GATHERING.casts.spell && command.target === id));
        assert.ok([...players.values()].every(({ progress }) => progress.spells.includes(GATHERING.casts.spell) && progress.spells.includes("burn")));
        assert.ok([...actors.values()].every(({ hp, maxHp }) => hp <= maxHp / 2 && hp >= 1));

        gathering.dismiss();
        assert.equal(gathering.castDue.size, 0);
    });
});

describe("the results a server keeps (server/storage/devicetests.js)", () => {
    const result = (test, k, given = {}) => JSON.parse(JSON.stringify(resultOf(deviceTest(test), report(given), { id: `s-${test}-${k}`, at: new Date(Date.UTC(2026, 11, 3, 9, k)) })));

    it("keeps what's sent, checked, with who sent it; one sent twice kept once; set against that device's own", async () => {
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-tests-"));

        try {
            const tests = new DeviceTests(path.join(folder, DEVICE_TESTS_FILE));

            assert.deepEqual(await tests.list(), []);

            const first = await tests.add([result("solo-low", 1, { calls: { mean: 90, most: 100 } }), result("crowd-100", 2), { not: "one" }], { world: "w1", player: "p1", name: "Ada", role: "moderator", from: "home", when: new Date("2026-12-03T12:00:00Z") });

            assert.deepEqual(first, { taken: ["s-solo-low-1", "s-crowd-100-2"], refused: 1, kept: 2 });

            const kept = await tests.list();

            assert.deepEqual(kept.map(({ id }) => id), ["s-crowd-100-2", "s-solo-low-1"], "newest first");
            assert.deepEqual([kept[0].world, kept[0].player, kept[0].name, kept[0].role, kept[0].from, kept[0].received], ["w1", "p1", "Ada", "moderator", "home", "2026-12-03T12:00:00.000Z"]);
            // (The crowd's draw calls set against the solo run sent with it: 130 over 90)
            assert.deepEqual(kept[0].checks.find(({ key }) => key === "players").value, 40);
            assert.equal(kept[0].checks.find(({ key }) => key === "players").verdict, "pass");

            // (Sent again, with one more: the one more kept)
            assert.deepEqual(await tests.add([result("crowd-100", 2), result("solo-high", 3)]), { taken: ["s-crowd-100-2", "s-solo-high-3"], refused: 0, kept: 1 });
            assert.equal((await tests.list()).length, 3);
            assert.deepEqual(await tests.add("nothing"), { taken: [], refused: 0, kept: 0 });

            const read = await tests.read();

            assert.equal(read.results.length, 3);
            assert.deepEqual(read.table.map(({ test }) => test), ["solo-low", "solo-high", "crowd-100"]);
            assert.equal(JSON.parse(await readFile(path.join(folder, DEVICE_TESTS_FILE), "utf8")).results.length, 3);
            assert.equal(await tests.clear(), 3);
            assert.deepEqual(await tests.list(), []);
        } finally {
            await rm(folder, { recursive: true, force: true });
        }
    });

    it("keeps the newest only, and takes no more at once than a device sends", async () => {
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-tests-"));

        try {
            const tests = new DeviceTests(path.join(folder, DEVICE_TESTS_FILE));
            const many = Array.from({ length: DEVICE_TESTING.sent + 5 }, (_, k) => result("solo-low", k));

            assert.equal((await tests.add(many)).kept, DEVICE_TESTING.sent);
            assert.ok(DEVICE_RESULTS.kept >= 200);
            assert.ok(JSON.stringify(many.slice(0, DEVICE_TESTING.sent)).length < DEVICE_RESULTS.bytes, "a full sending fits");

            // (And of the longest there are: a checkpoint's, with the link's numbers and all a device tells of itself, every word as long as it may be)
            const long = "x".repeat(80);
            const full = resultOf(deviceTest("p2-shadow"), report({ net: LINK, device: { ...PHONE, gpu: long, connection: long, link: long, view: long, buffer: long } }));

            assert.ok(JSON.stringify(Array.from({ length: DEVICE_TESTING.sent }, () => full)).length < DEVICE_RESULTS.bytes, "and a full sending of the longest");
        } finally {
            await rm(folder, { recursive: true, force: true });
        }
    });

    it("lets send whoever the server's setting says: its admin, owners and moderators as it ships; everyone; or nobody", () => {
        const admin = { kind: "admin" };
        const player = (role) => ({ kind: "player", world: "w1", player: { id: "p1" }, role });

        assert.deepEqual(DEVICE_SENDERS, ["off", "staff", "everyone"]);
        assert.deepEqual(SETTINGS.deviceTests.of, DEVICE_SENDERS);
        assert.equal(SETTINGS.deviceTests.default, "staff", "on as it ships, for admins and moderators");
        assert.deepEqual(Object.keys(SETTINGS.deviceTests.words), DEVICE_SENDERS);

        assert.deepEqual([admin, player("owner"), player("moderator"), player("trusted"), player("player")].map((who) => maySendTests("staff", who)), [true, true, true, false, false]);
        assert.deepEqual([admin, player("owner"), player("moderator"), player("trusted"), player("player")].map((who) => maySendTests("everyone", who)), [true, true, true, true, true]);
        assert.deepEqual([admin, player("owner"), player("player")].map((who) => maySendTests("off", who)), [false, false, false]);
        assert.equal(maySendTests("everyone", { kind: "anyone" }), false);
        assert.equal(maySendTests("everyone", { kind: "player", world: "w1", player: null, role: "player" }), false);
        assert.equal(maySendTests("staff", null), false);
    });
});

// A phone as the game tells of it (game.deviceAbout), and a link over a run (netOver's)
const PHONE = { ...IPHONE, gpu: "Apple GPU", view: "393x659", buffer: "1179x1977", cores: 6, memoryGB: null, touch: 5, texture: 16384, connection: "cellular", link: "4g", downlink: 9.5, linkRtt: 50, saveData: false, installed: true };
const LINK = { netcode: "lockstep", rtt: 48.12, rttWorst: 90, late: 12.4, kbIn: 9.766, resyncs: 0, astray: 0, dropped: 0, hidden: 1, forecast: { looks: 120, mirrored: 0, small: 3, big: 1, snaps: 0, timed: 5, most: 1.234 }, shadow: { compared: 5900, differences: 0 } };

describe("the phone checkpoints as runs a device plays itself (devicetests.js DEVICE_CRITICAL, criticalFor, netOver, topologyOf, clientRuns)", () => {
    it("lists the runs waited on from real devices, each one of the tests measured where the player is, with what's wanted, why and since when", () => {
        assert.deepEqual(DEVICE_CRITICAL.map(({ id, test }) => [id, test]), [["phone-p2", "p2-shadow"], ["phone-p3", "p3-mirror"], ["phone-p4", "p4-forecast"], ["phone-p5", "p5-session"]]);
        assert.equal(new Set(DEVICE_CRITICAL.map(({ id }) => id)).size, DEVICE_CRITICAL.length);

        for (const entry of DEVICE_CRITICAL) {
            const test = deviceTest(entry.test);

            assert.ok(test?.here && test.link === null, `${entry.id}: measured where the player is`);
            assert.ok(entry.wanted.length > 20 && entry.why.length > 10, entry.id);
            assert.match(entry.since, /^\d{4}-\d{2}-\d{2}$/);
            assert.ok(!Number.isNaN(Date.parse(entry.since)), entry.id);
            assert.ok(Object.isFrozen(entry));
        }

        // (None of them is of the pack: the pack's are from the quick start, alone)
        assert.ok(DEVICE_PACK.every((id) => !DEVICE_CRITICAL.some(({ test }) => test === id)));
        assert.equal(DEVICE_PACK.length, 7);
    });

    it("a checkpoint says how its world must be played, what it asks switched on, and what the player's to do", () => {
        const told = (id) => [deviceTest(id).needs, deviceTest(id).asks, deviceTest(id).minutes];

        assert.deepEqual(["p2-shadow", "p3-mirror", "p4-forecast", "p5-session"].map(told), [["lockstep", "shadow", 5], ["lockstep", "mirror", 4], ["replicated", null, 5], ["replicated", null, 10]]);

        for (const test of DEVICE_TESTS.filter(({ group }) => group === "Checkpoint")) {
            assert.ok(test.doing.length > 20, test.id);
        }

        // (The world as it is asks nothing of it)
        assert.deepEqual([deviceTest("here").needs, deviceTest("here").asks], [undefined, undefined]);
    });

    it("plays in a world those it can, and says why of the rest: nothing where the game isn't on a world server", () => {
        const ids = (of) => of.map((each) => (each.test ?? each).id);

        assert.deepEqual([ids(criticalFor("lockstep").run), ids(criticalFor("lockstep").left)], [["p2-shadow", "p3-mirror"], ["p4-forecast", "p5-session"]]);
        assert.deepEqual([ids(criticalFor("replicated").run), ids(criticalFor("replicated").left)], [["p4-forecast", "p5-session"], ["p2-shadow", "p3-mirror"]]);
        assert.match(criticalFor("lockstep").left[0].why, /needs a replicated world, and this one's lockstep/);
        assert.deepEqual([criticalFor(null).run, criticalFor(null).left.length], [[], 4]);
        assert.match(criticalFor(null).left[0].why, /only in a world on a world server/);
        // (One whose test isn't measured where the player is, or isn't a test, is no run)
        assert.deepEqual(criticalFor("lockstep", [{ id: "x", test: "solo-low" }, { id: "y", test: "nothing" }]), { run: [], left: [] });
        assert.deepEqual(criticalFor("lockstep", []), { run: [], left: [] });
    });

    it("reckons a link over a run from the game's word of it as it began and as it ended", () => {
        const began = { netcode: "replicated", rtt: 60, trips: [60], late: 4, heard: 100000, resyncs: 1, astray: 0, dropped: 2, hidden: 3, forecast: { looks: 10, mirrored: 0, small: 1, big: 0, snaps: 0, timed: 2, most: 0.8 }, shadow: null };
        const ended = { netcode: "replicated", rtt: 48, trips: [40, 90, 45], late: 12, heard: 100000 + 300 * 2048, resyncs: 3, astray: 0, dropped: 7, hidden: 4, forecast: { looks: 130, mirrored: 0, small: 4, big: 1, snaps: 0, timed: 9, most: 1.5 }, shadow: null };

        assert.deepEqual(netOver(began, ended, 300), { netcode: "replicated", rtt: 48, rttWorst: 90, late: 12, kbIn: 2, resyncs: 2, astray: 0, dropped: 5, hidden: 1, forecast: { looks: 120, mirrored: 0, small: 3, big: 1, snaps: 0, timed: 7, most: 1.5 }, shadow: null });
        // (A shadow's count is its own, begun with the run)
        assert.deepEqual(netOver(null, { ...ended, shadow: { compared: 5900, differences: 2 } }, 300).shadow, { compared: 5900, differences: 2 });
        // (In a world of its own there's no link; with nothing told as it began, all of it counts; no time, no rate)
        assert.equal(netOver(began, null, 300), null);
        assert.equal(netOver(null, ended, 300).resyncs, 3);
        assert.equal(netOver(began, ended, 0).kbIn, null);
        assert.equal(netOver(began, { netcode: 7, heard: "x" }, 300).netcode, null);
    });

    it("keeps the link's numbers in a result of a run in a world joined, and judges a checkpoint by them", () => {
        const numbers = numbersOf(report({ net: LINK }));

        assert.deepEqual(
            Object.fromEntries(Object.entries(numbers).filter(([key]) => !Object.hasOwn(numbersOf(report()), key))),
            { netcode: "lockstep", rtt: 48.1, rttWorst: 90, late: 12.4, kbIn: 9.77, shadowCompared: 5900, shadowDiffers: 0, forecastLooks: 120, forecastMirrored: 0, forecastSmall: 3, forecastBig: 1, forecastSnaps: 0, forecastMost: 1.23, resyncs: 0, astray: 0, dropped: 0, hidden: 1 },
        );

        const of = (id, net) => Object.fromEntries(verdictOf(deviceTest(id), numbersOf(report({ minutes: deviceTest(id).minutes, net: { ...LINK, ...net } })), { "p2-shadow": { p95: 20 } }).checks.map(({ key, verdict }) => [key, verdict]));

        assert.deepEqual([of("p2-shadow").held, of("p2-shadow").differs, of("p2-shadow").heard], ["pass", "pass", "pass"]);
        assert.equal(of("p2-shadow", { shadow: { compared: 5900, differences: 1 } }).differs, "fail");
        assert.equal(of("p2-shadow", { shadow: { compared: 0, differences: 0 } }).held, "fail");
        // (No shadow kept, the server sending none: not judged, and so not passed)
        assert.equal(of("p2-shadow", { shadow: null }).held, "noted");
        // (Over the line a client's held to at gate (a): told, amber at the worst)
        assert.equal(of("p2-shadow", { kbIn: 26 }).heard, "amber");
        assert.deepEqual([of("p3-mirror").mirrored, of("p3-mirror", { forecast: { ...LINK.forecast, mirrored: 40 } }).mirrored], ["fail", "pass"]);
        assert.deepEqual([of("p3-mirror").copy, verdictOf(deviceTest("p3-mirror"), numbersOf(report({ net: LINK })), {}).checks.find(({ key }) => key === "copy").verdict], ["pass", "noted"]);
        assert.deepEqual([of("p4-forecast").moved, of("p4-forecast", { forecast: { ...LINK.forecast, looks: 0 } }).moved], ["pass", "fail"]);
        assert.deepEqual([of("p5-session").away, of("p5-session").again, of("p5-session", { resyncs: 2 }).again], ["pass", "amber", "pass"]);
    });

    it("keeps of a device what kind it is, never which one: its system, browser, graphics card, screen and connection", () => {
        const kept = topologyOf(PHONE);

        assert.deepEqual(kept, { system: "iOS", browser: "Safari 18", gpu: "Apple GPU", screen: "393x852", view: "393x659", buffer: "1179x1977", connection: "cellular", link: "4g", ratio: 3, cores: 6, memoryGB: null, touch: 5, texture: 16384, downlink: 9.5, linkRtt: 50, saveData: false, installed: true });
        // (The agent itself isn't kept, nor anything else it's given)
        assert.ok(!JSON.stringify(topologyOf({ ...PHONE, name: "Tess's phone", address: "10.0.0.7" })).match(/Mozilla|Tess|10\.0/));
        assert.deepEqual([topologyOf(MAC).system, topologyOf(MAC).browser], ["macOS", "Safari 18"]);
        assert.equal(topologyOf({ agent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36" }).browser, "Chrome 131");
        // (Checked as it's kept: a word no longer than 80, a number, so or not; and what's kept is kept the same again)
        assert.deepEqual(topologyOf({ gpu: "x".repeat(200), cores: "many", saveData: "yes", touch: 5 }), { ...Object.fromEntries(Object.keys(kept).map((key) => [key, null])), gpu: "x".repeat(80), touch: 5 });
        assert.deepEqual(topologyOf(kept), kept);
        assert.equal(topologyOf(null), null);
        assert.equal(topologyOf({}), null);

        // (A result has it, and a result checked keeps it and the link's numbers; one of a run alone has no link's numbers)
        const result = resultOf(deviceTest("p2-shadow"), report({ net: LINK, device: PHONE }));
        const checked = resultChecked(JSON.parse(JSON.stringify(result)));

        assert.deepEqual(result.topology, kept);
        assert.deepEqual(checked, JSON.parse(JSON.stringify(result)));
        assert.equal(resultChecked({ ...JSON.parse(JSON.stringify(result)), topology: { gpu: 7, agent: "x" } }).topology, null);
        assert.ok(!Object.hasOwn(resultChecked(JSON.parse(JSON.stringify(resultOf(deviceTest("solo-low"), report())))).numbers, "rtt"));
    });

    it("tells what's come in by device and in all, and for each run waited on", () => {
        const at = (minute) => new Date(Date.UTC(2026, 11, 26, 10, minute));
        const one = (id, minute, given = {}, device = PHONE) => resultOf(deviceTest(id), report({ minutes: deviceTest(id).minutes, net: { ...LINK, ...given }, device }), { at: at(minute), id: `r${minute}-${id}` });
        const told = clientRuns([one("p2-shadow", 1), one("p2-shadow", 9, { rtt: 80, kbIn: 14, shadow: { compared: 100, differences: 2 } }), one("p4-forecast", 5, { netcode: "replicated" }, { ...MAC, gpu: "Apple M2", connection: "wifi" })]);

        assert.deepEqual(told.devices.map(({ device, runs }) => [device, runs]), [["iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)", 2], ["Mac, Safari", 1]]);
        assert.deepEqual([told.devices[0].topology.gpu, told.devices[0].connections, told.devices[0].netcodes, told.devices[0].differences], ["Apple GPU", ["cellular"], ["lockstep"], 2]);
        assert.deepEqual([told.devices[0].rtt, told.devices[0].kbIn], [{ median: 48.1, worst: 80 }, { median: 9.77, worst: 14 }]);
        assert.deepEqual([told.devices[0].last, told.devices[0].fail], [at(9).toISOString(), 1]);
        assert.deepEqual([told.devices[1].netcodes, told.devices[1].connections], [["replicated"], ["wifi"]]);
        assert.deepEqual([told.statistics.results, told.statistics.devices, told.statistics.differences, told.statistics.compared, told.statistics.rtt.worst], [3, 2, 2, 11900, 80]);
        assert.deepEqual(told.critical.map(({ id, runs, devices, last }) => [id, runs, devices, last]), [["phone-p2", 2, 1, "fail"], ["phone-p3", 0, 0, null], ["phone-p4", 1, 1, told.critical[2].last], ["phone-p5", 0, 0, null]]);
        assert.ok(told.critical.every(({ label, wanted, since }) => label && wanted && since));
        // (Of nothing: nothing, and every run still waited on)
        assert.deepEqual([clientRuns([]).devices, clientRuns([]).statistics.results, clientRuns([]).critical.length], [[], 0, 4]);
    });

    it("the overlay has Capture Critical Testing Data with Run Critical Tests, and the page plays them in turn where the player is", () => {
        const main = source("main.js");
        const debug = source("app/debug.js");

        assert.match(debug, /id: "debugcritical", disabled: DEVICE_CRITICAL\.length === 0,[^\n]*onclick: \(\) => this\.tests\?\.critical\(\) \},\n\s+"Run Critical Tests",/);
        assert.match(debug, /element\("label", \{ class: "field" \}, "Capture Critical Testing Data", critical\)/);
        assert.match(main, /const \{ run, left \} = criticalFor\(worldNetcode\(\)\);/);
        assert.match(main, /const worldNetcode = \(\) => \(state\.onServer && state\.game\?\.remote \? state\.game\.remote\.counts\.netcode : null\);/);
        // (What a test asks is switched on as it begins and off as it ends, unless the page's own link asked for it)
        assert.match(main, /if \(test\.asks && !params\.has\(test\.asks\)[^\n]*\{\n[^\n]*\n\s+if \(test\.asks === "mirror"\) \{\n\s+state\.game\.remote\.drawing\(true\);\n\s+\} else \{\n\s+state\.game\.remote\.shadowing\(true\);/);
        assert.match(main, /results\.add\(result\);\n\s+measureAsked = null;\n\s+window\.pellagos\.tested = result;\n\s+testAsksEnd\(\);/);
        assert.match(main, /state\.game\?\.remote\?\.shadowing\(false\);/);
        // (The next begun a moment after one ends)
        assert.match(main, /setTimeout\(\(\) => testHere\(following\)\.then\(\(began\) => \(criticalLeft = began \? criticalLeft : null\)\), DEVICE_TESTING\.pause\);/);
        // (A measured run says its link over the run, and the game its device's topology)
        assert.match(source("app/measuring.js"), /net = netOver\(this\.#net, this\.game\?\.netAbout\?\.\(\) \?\? null,/);
        // (The link's own numbers through the seam, core/remote.js `counts`: each link says how it's played)
        assert.match(source("app/game.js"), /\.\.\.remote\.counts,/);
        assert.match(source("core/netplay.js"), /get counts\(\) \{\s+return \{\s+netcode: "lockstep",/);
        assert.match(source("core/viewing.js"), /return \{ \.\.\.super\.counts, netcode: "replicated" \};/);
        assert.match(main, /state\.game\.aways \+= 1;/);
    });
});

describe("how the page and the debug overlay run them (main.js, app/debug.js)", () => {
    const main = source("main.js");
    const debug = source("app/debug.js");

    it("the overlay has the tests to choose and run, the pack, and the results to send or copy", () => {
        assert.match(debug, /element\("select", \{ id: "debugtest" \}, \.\.\.DEVICE_TESTS\.map\(/);
        assert.match(debug, /id: "debugtestrun", onclick: \(\) => this\.tests\?\.run\(tests\.value\)/);
        assert.match(debug, /id: "debugtestpack",[^\n]*onclick: \(\) => this\.tests\?\.pack\(\)/);
        assert.match(debug, /id: "debugtestsend", onclick: \(\) => this\.tests\?\.send\(\)/);
        // (The results as text, shown to select and copied at the tap)
        assert.match(debug, /element\("textarea", \{ id: "debugtestout", readOnly: true/);
        assert.match(debug, /shown\.value = \(await this\.tests\?\.text\(\)\) \?\? "";/);
        assert.match(debug, /await navigator\.clipboard\.writeText\(shown\.value\);/);
        assert.match(main, /JSON\.stringify\(\{ results: results\.results\(\)\.map\(\(\{ sent: _, \.\.\.result \}\) => result\), lastRun: keptMeasure\(localStorage\) \}, null, 2\)/);
        assert.match(debug, /element\("label", \{ class: "field" \}, "Device tests", tests, run, pack\)/);
    });

    it("a test's end keeps its result, says its verdict, sends it from a server, and begins the pack's next", () => {
        const done = main.slice(main.indexOf("async function testDone(report) {"), main.indexOf("// What the device's results come to"));

        assert.match(main, /await testDone\(report\);/);
        assert.match(done, /const result = resultOf\(test, report, \{ against: results\.against\(\) \}\);/);
        assert.match(done, /results\.add\(result\);/);
        assert.match(done, /state\.onServer \? await sendTests\(state\.onServer\.client, state\.onServer\.entered, \{ asked: true \}\) : null/);
        assert.match(done, /testLink\(next, location\.href, \{ pack: rest\.slice\(1\)/);
        assert.match(done, /setTimeout\(\(\) => \(location\.href = [^\n]*DEVICE_TESTING\.pause\)/);
        assert.match(done, /const back = results\.pack\(\)\?\.back \?\? null;/);
    });

    it("results waiting are sent on coming into a world on a server that's said it takes this player's; one measured here starts at once", () => {
        assert.match(main, /if \(entered\.deviceTests === true\) \{\n\s+sendTests\(client, entered\);/);
        assert.match(main, /client\.reportTests\(\{ world: entered\.world, session: entered\.session, results: unsent\.map\(/);
        assert.match(main, /measureAsked = \{ name: test\.id, minutes, test: test\.id \};/);
        assert.match(main, /const minutes = Number\(params\.get\("quick"\)\) > 0 \? Number\(params\.get\("quick"\)\) : test\.minutes;/);
        assert.match(main, /if \(!params\.has\("measure"\) && !measureAsked\) \{\n\s+return;/);
        assert.match(main, /game\.gather\(asked, \{ casting: params\.has\("casting"\) \}\);/);
        assert.match(source("app/servers.js"), /this\.#call\("POST", `\/worlds\/\$\{world\}\/tests`, \{ session, body: \{ results \} \}\)/);
    });
});
