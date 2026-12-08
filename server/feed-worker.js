// A world's view feed on a thread of its own (generated/multiplayer_scaling_plan.md 4-12; the
// server's `feedThread` setting, "own"). The world's thread says each step what the feed reads
// of the world (client/js/core/feedtap.js); this one keeps the copy and makes every player's
// frames from it (client/js/core/feedcopy.js), and says back, in one word a step:
//
//     { frames: [peer, epoch, buffer, ...],   the step's frames, their bytes handed over
//       back,                                 what the world's side needs of the feed (FeedTap.take)
//       counts: { name: n },                  what the feed counted (core/probe.js: views.*)
//       took }                                how long the step's frames took here (ms)
//
// It reads nothing of the world but what it's told, writes nothing, and holds no file: if it
// stops, the world's thread stops with it (world-worker.js) and the server opens the world again.

import { performance } from "node:perf_hooks";
import { parentPort } from "node:worker_threads";
import { FeedCopy } from "../client/js/core/feedcopy.js";
import { install } from "../client/js/core/probe.js";

let frames = [];
let handed = [];
let back = null;
let counts = {};

// (The feed's counts alone: nothing's timed here by pass, the whole step is)
install({
    inner: false,
    name: null,
    lap() {},
    count(name, n = 1) {
        counts[name] = (counts[name] ?? 0) + n;
    },
});

const copy = new FeedCopy({
    send: (peer, bytes, epoch) => {
        // (Its bytes handed over, not copied: a frame that's all of its buffer goes as it is)
        const buffer = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer;

        frames.push(peer, epoch, buffer);
        handed.push(buffer);
    },
    back: (message) => {
        back = message;
    },
});

parentPort.on("message", (message) => {
    const before = performance.now();

    copy.take(message);

    const said = { frames, back, counts, took: performance.now() - before };
    const transfer = handed;

    [frames, handed, back, counts] = [[], [], null, {}];
    parentPort.postMessage(said, transfer);
});
