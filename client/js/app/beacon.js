// How the game runs for this player, told to a world server once a minute (generated/
// multiplayer_scaling_plan.md 6A-7; server/beacons.js): the last minute's frame times as three
// percentiles, how much memory the page holds as a bucket, the round trip to the server, how many
// errors were caught, the build, and the kind of device. Nothing in it says who the player is, and
// the server keeps none of it with them: it's counted with everyone's.
//
// Sent only in a world on a server that's said it takes beacons (its /enter's `beacons`), and
// never with Send crash reports turned off (Game options, Debug log): main.js.

/** How often a beacon's sent (ms), and the fewest frames a minute must have had for one to be worth sending. */
export const BEACON = Object.freeze({ everyMs: 60000, frames: 30, samples: 4096 });

const MB = 1024 * 1024;

/** How much memory the page holds, as a beacon says it (server/beacons.js MEMORY_BUCKETS): from the bytes of its heap, where the browser tells. */
export function memoryBucket(bytes) {
    if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) {
        return "unknown";
    }

    return bytes < 256 * MB ? "under256" : bytes < 512 * MB ? "under512" : bytes < 1024 * MB ? "under1024" : "over1024";
}

/** The kind of device (server/beacons.js DEVICE_CLASSES): a touch screen's shorter side under 600 CSS pixels is a phone, any other touch screen a tablet. */
export function deviceClass({ touch = false, width = 0, height = 0 } = {}) {
    if (!touch) {
        return "desktop";
    }

    return Math.min(width, height) < 600 ? "phone" : "tablet";
}

// The value a share `q` of the way through sorted numbers
const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

/** What a minute's beacon is made from: each frame's time, each round trip and each error noted as it comes, and taken together. */
export class BeaconMeter {
    /** @param {{ build?: string | null, device?: string, memory?: () => number | null }} about - The build, the kind of device, and how the page's heap is read. */
    constructor({ build = null, device = "desktop", memory = () => null } = {}) {
        Object.assign(this, { build, device, memory });
        this.times = new Float32Array(BEACON.samples);
        this.count = 0;
        this.errors = 0;
        this.rtt = null;
    }

    /** A frame drawn, and how long it took (ms). Past BEACON.samples in a minute, the later ones take the earlier's places. */
    frame(ms) {
        if (ms > 0 && ms < 10000) {
            this.times[this.count % this.times.length] = ms;
            this.count++;
        }
    }

    /** An error caught. */
    error() {
        this.errors++;
    }

    /** A round trip to the server timed (ms): the latest is the one told. */
    round(ms) {
        if (ms >= 0 && ms < 60000) {
            this.rtt = ms;
        }
    }

    /**
     * The beacon of what's been noted since the last, and a fresh start: { frame: { p50, p95,
     * p99 }, memory, rtt, errors, build, device }. Null if too few frames were drawn to say
     * anything (the game paused, or its tab hidden): what was noted is let go of all the same.
     */
    take() {
        const drawn = Math.min(this.count, this.times.length);
        const sorted = Array.from(this.times.subarray(0, drawn)).sort((a, b) => a - b);
        const round = (ms) => Math.round(ms * 10) / 10;
        const beacon =
            drawn < BEACON.frames
                ? null
                : {
                      frame: { p50: round(quantile(sorted, 0.5)), p95: round(quantile(sorted, 0.95)), p99: round(quantile(sorted, 0.99)) },
                      memory: memoryBucket(this.memory()),
                      rtt: this.rtt === null ? null : Math.round(this.rtt),
                      errors: this.errors,
                      build: this.build,
                      device: this.device,
                  };

        this.count = 0;
        this.errors = 0;

        return beacon;
    }
}
