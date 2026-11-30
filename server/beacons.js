// What players' games tell the server of how the game runs for them (generated/
// multiplayer_scaling_plan.md 6A-7): once a minute over the play socket, a beacon of the last
// minute's frame times (three percentiles), how much memory the page holds (a bucket), the round
// trip to the server, how many errors it caught, its build and what kind of device it's on.
//
// Nothing of a beacon is kept with who sent it: each is checked here (beaconOf) and folded at once
// into the server's histograms and counters (server-metrics.js ServerMetrics.beacon), with no row
// for a player, a world or an address. A game sends none with Send crash reports turned off, and
// none to a server that hasn't said it takes them (its `clientBeacons` setting, off as shipped).

/**
 * Beacons: how often a game sends one (ms), the least between two the server takes from one game
 * (one sooner is let go of, unread), the most a beacon may be (bytes), and how many builds are
 * counted by name (those after are "other": a label's values are few).
 */
export const BEACON = Object.freeze({ everyMs: 60000, leastMs: 30000, bytes: 512, builds: 8 });

/** The kinds of device a beacon may say it's from. */
export const DEVICE_CLASSES = Object.freeze(["phone", "tablet", "desktop"]);

/** How much memory the page holds, as a beacon says it: under so many megabytes, or not known (Safari tells no page). */
export const MEMORY_BUCKETS = Object.freeze(["under256", "under512", "under1024", "over1024", "unknown"]);

/** The frame times a beacon carries: the last minute's median, 95th and 99th percentiles (ms). */
export const FRAME_QUANTILES = Object.freeze(["p50", "p95", "p99"]);

/** The bounds of the histogram of frame times (seconds): about 120, 90, 60, 45, 30, 20, 15 and 10 frames a second, and worse. */
export const FRAME_BUCKETS = Object.freeze([0.0085, 0.0115, 0.017, 0.0225, 0.034, 0.05, 0.067, 0.1, 0.15, 0.25, 0.5, 1]);

/** The bounds of the histogram of round trips (seconds). */
export const RTT_BUCKETS = Object.freeze([0.01, 0.025, 0.05, 0.075, 0.1, 0.15, 0.25, 0.4, 0.6, 1, 2]);

const BUILD = /^[0-9A-Za-z._-]{1,24}$/;
const within = (value, most) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= most;

/**
 * A beacon as a game sent it (`given`: parsed), checked: { frame: { p50, p95, p99 } (ms), memory
 * (MEMORY_BUCKETS), rtt (ms, or null: not timed yet), errors, build (or null), device
 * (DEVICE_CLASSES) }. Null for anything that isn't one: nothing is taken from it but these.
 */
export function beaconOf(given) {
    if (given === null || typeof given !== "object" || Array.isArray(given)) {
        return null;
    }

    const frame = given.frame;

    if (frame === null || typeof frame !== "object" || !FRAME_QUANTILES.every((q) => within(frame[q], 10000)) || frame.p50 > frame.p95 || frame.p95 > frame.p99) {
        return null;
    }

    if (!DEVICE_CLASSES.includes(given.device) || !MEMORY_BUCKETS.includes(given.memory)) {
        return null;
    }

    if (!(given.rtt === null || given.rtt === undefined || within(given.rtt, 60000)) || !(Number.isInteger(given.errors) && given.errors >= 0)) {
        return null;
    }

    return {
        frame: { p50: frame.p50, p95: frame.p95, p99: frame.p99 },
        memory: given.memory,
        rtt: given.rtt ?? null,
        errors: Math.min(given.errors, 1000),
        build: typeof given.build === "string" && BUILD.test(given.build) ? given.build : null,
        device: given.device,
    };
}

/** A beacon's text as it came over the play socket, checked (beaconOf): null if it's too long, isn't JSON, or isn't one. */
export function readBeacon(text) {
    if (typeof text !== "string" || Buffer.byteLength(text) > BEACON.bytes) {
        return null;
    }

    try {
        return beaconOf(JSON.parse(text));
    } catch {
        return null;
    }
}
