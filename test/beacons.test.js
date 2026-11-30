// What players' games tell a world server of how the game runs for them, once a minute
// (generated/multiplayer_scaling_plan.md 6A-7): the game's meter (client/js/app/beacon.js), the
// server's check of what's sent (server/beacons.js) and the series it's folded into
// (server/server-metrics.js). Nothing of a beacon is kept with who sent it.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { BEACON as SENT, BeaconMeter, deviceClass, memoryBucket } from "../client/js/app/beacon.js";
import { BEACON, beaconOf, DEVICE_CLASSES, FRAME_BUCKETS, FRAME_QUANTILES, MEMORY_BUCKETS, readBeacon, RTT_BUCKETS } from "../server/beacons.js";
import { parseText } from "../server/metrics.js";
import { ServerMetrics } from "../server/server-metrics.js";
import { SETTINGS } from "../server/storage/settings.js";

const MB = 1024 * 1024;
const GOOD = Object.freeze({ frame: { p50: 16.7, p95: 22, p99: 41.5 }, memory: "under512", rtt: 48, errors: 0, build: "b1f2c3", device: "phone" });

describe("the game's beacon meter (client/js/app/beacon.js)", () => {
    it("says how much memory the page holds as one of a few buckets, and the kind of device as one of three", () => {
        assert.deepEqual([null, undefined, 0, -5, NaN, "300"].map(memoryBucket), Array(6).fill("unknown"));
        assert.deepEqual([1, 255 * MB, 256 * MB, 511 * MB, 512 * MB, 1023 * MB, 1024 * MB, 4096 * MB].map(memoryBucket), ["under256", "under256", "under512", "under512", "under1024", "under1024", "over1024", "over1024"]);
        assert.ok([1, 300 * MB, 600 * MB, 2000 * MB, null].every((bytes) => MEMORY_BUCKETS.includes(memoryBucket(bytes))));

        assert.deepEqual([deviceClass(), deviceClass({ touch: false, width: 390, height: 844 }), deviceClass({ touch: true, width: 390, height: 844 }), deviceClass({ touch: true, width: 844, height: 390 }), deviceClass({ touch: true, width: 820, height: 1180 })], ["desktop", "desktop", "phone", "phone", "tablet"]);
        assert.ok(["desktop", "phone", "tablet"].every((device) => DEVICE_CLASSES.includes(device)));
    });

    it("takes a minute's frames, round trip and errors as a beacon the server takes, and starts again", () => {
        const meter = new BeaconMeter({ build: "b1f2c3", device: "tablet", memory: () => 300 * MB });

        assert.equal(SENT.everyMs, BEACON.everyMs, "(the game sends as often as the server expects)");
        assert.ok(BEACON.leastMs < BEACON.everyMs);

        // (Too few frames to say anything: none sent, and what was noted let go of)
        for (let k = 0; k < SENT.frames - 1; k++) {
            meter.frame(16);
        }

        meter.error();
        assert.equal(meter.take(), null);

        // 100 frames: 90 at 16 ms, 9 at 30, one at 200; frames that aren't times passed over
        for (let k = 0; k < 100; k++) {
            meter.frame(k < 90 ? 16 : k < 99 ? 30 : 200);
        }

        for (const never of [0, -3, 10000, NaN, Infinity]) {
            meter.frame(never);
        }

        meter.round(80);
        meter.round(52.4);
        meter.round(-1);
        meter.error();
        meter.error();

        const beacon = meter.take();

        assert.deepEqual(beacon, { frame: { p50: 16, p95: 30, p99: 200 }, memory: "under512", rtt: 52, errors: 2, build: "b1f2c3", device: "tablet" });
        assert.deepEqual(beaconOf(beacon), beacon, "(as the server takes it, nothing changed)");
        assert.ok(Buffer.byteLength(JSON.stringify(beacon)) < BEACON.bytes);
        assert.deepEqual(Object.keys(beacon).sort(), ["build", "device", "errors", "frame", "memory", "rtt"], "(and nothing of who sent it)");

        // A fresh minute: the errors and frames counted again from none, the round trip the latest known
        assert.equal(meter.take(), null);

        for (let k = 0; k < SENT.samples + 500; k++) {
            meter.frame(k < SENT.samples ? 8 : 33);
        }

        assert.deepEqual(meter.take(), { frame: { p50: 8, p95: 33, p99: 33 }, memory: "under512", rtt: 52, errors: 0, build: "b1f2c3", device: "tablet" });

        // (No build known, no round trip timed yet, a browser that tells no page its memory)
        const bare = new BeaconMeter();

        for (let k = 0; k < 60; k++) {
            bare.frame(20);
        }

        assert.deepEqual(bare.take(), { frame: { p50: 20, p95: 20, p99: 20 }, memory: "unknown", rtt: null, errors: 0, build: null, device: "desktop" });
    });
});

describe("a beacon as the server takes it (server/beacons.js)", () => {
    it("takes the six things a beacon is and nothing else, and none that isn't one", () => {
        assert.deepEqual([BEACON, DEVICE_CLASSES, MEMORY_BUCKETS, FRAME_QUANTILES], [{ everyMs: 60000, leastMs: 30000, bytes: 512, builds: 8 }, ["phone", "tablet", "desktop"], ["under256", "under512", "under1024", "over1024", "unknown"], ["p50", "p95", "p99"]]);
        assert.ok([FRAME_BUCKETS, RTT_BUCKETS].every((bounds) => bounds.every((bound, k) => k === 0 || bound > bounds[k - 1])));
        assert.deepEqual(beaconOf(GOOD), GOOD);

        // Anything more a game says is dropped: who they are, where, what they're called
        const told = beaconOf({ ...GOOD, player: "0b1c2d3e-aaaa-8bbb-8ccc-0123456789ab", name: "Ada", address: "203.0.113.7", world: "abcdefghij", frame: { ...GOOD.frame, worst: 900 } });

        assert.deepEqual(told, GOOD);

        // What's left out or can't be a build's name is told as not known; errors past a thousand as a thousand
        assert.deepEqual(beaconOf({ ...GOOD, rtt: undefined, build: "<script>", errors: 5000 }), { ...GOOD, rtt: null, build: null, errors: 1000 });
        assert.equal(beaconOf({ ...GOOD, build: "x".repeat(25) }).build, null);

        for (const [why, bad] of Object.entries({
            nothing: null,
            text: "beacon",
            list: [GOOD],
            "no frames": { ...GOOD, frame: null },
            "a percentile missing": { ...GOOD, frame: { p50: 16, p95: 20 } },
            "percentiles out of order": { ...GOOD, frame: { p50: 30, p95: 20, p99: 40 } },
            "a frame of minutes": { ...GOOD, frame: { p50: 16, p95: 20, p99: 10001 } },
            "a frame that isn't a number": { ...GOOD, frame: { p50: "16", p95: 20, p99: 40 } },
            "a device unheard of": { ...GOOD, device: "fridge" },
            "a bucket unheard of": { ...GOOD, memory: "under9000" },
            "a round trip below nothing": { ...GOOD, rtt: -1 },
            "half an error": { ...GOOD, errors: 0.5 },
            "errors below none": { ...GOOD, errors: -1 },
        })) {
            assert.equal(beaconOf(bad), null, why);
        }

        // As text off the socket: too long, or not JSON, is none
        assert.deepEqual(readBeacon(JSON.stringify(GOOD)), GOOD);
        assert.deepEqual([readBeacon("{"), readBeacon(""), readBeacon(undefined), readBeacon(JSON.stringify({ ...GOOD, padding: "x".repeat(BEACON.bytes) }))], [null, null, null, null]);
    });

    it("is folded into the server's series by device and build alone, with only so many builds named", () => {
        const metrics = new ServerMetrics();
        const read = () => parseText(metrics.registry.text());
        const valueOf = (family, labels) => read()[family]?.samples.find((sample) => Object.entries(labels).every(([name, value]) => sample.labels[name] === value))?.value ?? 0;

        metrics.beacon(beaconOf(GOOD));
        metrics.beacon(beaconOf({ ...GOOD, device: "desktop", memory: "unknown", rtt: null, errors: 3, frame: { p50: 8, p95: 9, p99: 12 } }));

        assert.equal(valueOf("pellagos_client_beacons_total", { device: "phone", build: "b1f2c3" }), 1);
        assert.equal(valueOf("pellagos_client_beacons_total", { device: "desktop", build: "b1f2c3" }), 1);
        assert.equal(valueOf("pellagos_client_memory_total", { bucket: "under512", device: "phone" }), 1);
        assert.equal(valueOf("pellagos_client_memory_total", { bucket: "unknown", device: "desktop" }), 1);
        assert.equal(valueOf("pellagos_client_errors_total", { build: "b1f2c3" }), 3);

        // The phone's median of 16.7 ms is in the bucket up to 17 ms and none under it; its 99th, 41.5 ms, in the one up to 50
        const frames = read().pellagos_client_frame_seconds.samples;
        const upTo = (q, device, le) => frames.find((sample) => sample.name === "pellagos_client_frame_seconds_bucket" && sample.labels.q === q && sample.labels.device === device && sample.labels.le === le)?.value;

        assert.deepEqual([upTo("p50", "phone", "0.0115"), upTo("p50", "phone", "0.017"), upTo("p99", "phone", "0.034"), upTo("p99", "phone", "0.05")], [0, 1, 0, 1]);
        assert.deepEqual([upTo("p50", "desktop", "0.0085"), upTo("p99", "desktop", "0.017")], [1, 1]);

        // A round trip not timed isn't counted: one of the two was
        assert.equal(read().pellagos_client_rtt_seconds.samples.filter((sample) => sample.name === "pellagos_client_rtt_seconds_count").reduce((sum, sample) => sum + sample.value, 0), 1);

        // No series is labelled by anything of a player: only these
        for (const [name, family] of Object.entries(read()).filter(([family]) => family.startsWith("pellagos_client_"))) {
            for (const sample of family.samples) {
                assert.ok(Object.keys(sample.labels).every((label) => ["q", "device", "bucket", "build", "le"].includes(label)), `${name}: ${Object.keys(sample.labels)}`);
            }
        }

        // The first eight builds are named; any after is "other", and none known "unknown"
        for (let k = 0; k < 12; k++) {
            metrics.beacon(beaconOf({ ...GOOD, build: `build-${k}` }));
        }

        metrics.beacon(beaconOf({ ...GOOD, build: null }));

        const builds = new Set(read().pellagos_client_beacons_total.samples.map((sample) => sample.labels.build));

        assert.equal(builds.size, BEACON.builds + 2);
        assert.ok(builds.has("other") && builds.has("unknown") && builds.has("build-6") && !builds.has("build-7"));
        assert.equal(valueOf("pellagos_client_beacons_total", { device: "phone", build: "other" }), 5);
    });

    it("is summed up for the management page: by device, memory and build, with nothing of who", () => {
        const metrics = new ServerMetrics();

        assert.deepEqual(metrics.clients(), { beacons: 0, devices: [], memory: [], errors: [] });

        // Four phones (one of them slow: its 95th percentile over 50 ms) and a computer
        for (const frame of [{ p50: 16, p95: 20, p99: 30 }, { p50: 16, p95: 21, p99: 33 }, { p50: 17, p95: 22, p99: 40 }, { p50: 40, p95: 90, p99: 200 }]) {
            metrics.beacon(beaconOf({ ...GOOD, frame, errors: 1 }));
        }

        metrics.beacon(beaconOf({ ...GOOD, device: "desktop", memory: "over1024", rtt: null, build: "c4d5", frame: { p50: 7, p95: 8, p99: 10 } }));

        const told = metrics.clients();
        const [phone, desktop] = told.devices;

        assert.deepEqual([told.beacons, told.devices.map((one) => one.device)], [5, ["phone", "desktop"]]);
        assert.deepEqual([phone.beacons, phone.slow, desktop.beacons, desktop.slow, desktop.rtt], [4, 0.25, 1, 0, null]);
        // (Half the phones' medians were 17 ms or better, to the bucket's width; the computer's in the fastest bucket)
        assert.ok(phone.frame.p50 > 11.5 && phone.frame.p50 <= 17 && phone.frame.p95 > 17 && phone.frame.p95 <= 22.5 && phone.frame.p99 > 22.5, JSON.stringify(phone.frame));
        assert.ok(desktop.frame.p50 <= 8.5 && phone.rtt > 25 && phone.rtt <= 50);
        assert.deepEqual(told.memory, [{ bucket: "under512", beacons: 4 }, { bucket: "over1024", beacons: 1 }]);
        assert.deepEqual(told.errors, [{ build: "b1f2c3", errors: 4, beacons: 4 }, { build: "c4d5", errors: 0, beacons: 1 }]);
    });

    it("is off as shipped: a setting of the server's", () => {
        assert.deepEqual([SETTINGS.clientBeacons.kind, SETTINGS.clientBeacons.default], ["boolean", false]);
    });
});
