// What the world server knows of how it's running, as numbers (generated/
// multiplayer_scaling_plan.md 6A-2): the one registry (metrics.js) every series is in, with what
// each world's thread counts of itself added up as it tells of it (world-metrics.js, a second's
// worth at a time in its `state` message).
//
// A series is labelled by its world (`world`: the world's id), by which thread it's of where a
// thing is measured in both (`thread`: "world", or "supervisor" with no world), by a `kind`
// (which part of a look, which kind of collection) or a `reason`: never by a player, an address
// or a key, which the registry refuses (LABELS).
//
// The supervisor's own are here too (6A-3): the play socket's sockets, places, backlog and
// traffic by world, read from where the socket keeps them when the registry's asked (play.js);
// who was let in and what was refused, by why, as the access hooks tell of them; its worlds by
// how they are; its memory; and its own event loop and collections, sampled every SAMPLE_EVERY
// (`start`). All of it is written out at /metrics on the management page's own listener, on the
// computer alone (admin.js).
//
// Times are seconds and sizes bytes, as Prometheus has them. A counter or a histogram carries on
// from where it was when a world's set aside and started again; what's so now of a world (its
// heap, who's in it) is let go of while it's set aside, and all of it when the world's deleted.

import { performance } from "node:perf_hooks";
import { BATTLE_PASSES, COUNTERS, FLUSH_PASSES, HOST_PASSES } from "../client/js/core/probe.js";
import { BEACON, DEVICE_CLASSES, FRAME_BUCKETS, FRAME_QUANTILES, MEMORY_BUCKETS, RTT_BUCKETS } from "./beacons.js";
import { Metrics, quantile } from "./metrics.js";
import { LIFE } from "./registry.js";
import { Collections, LATE, LoopDelay } from "./world-metrics.js";

/** The labels a series may have. */
export const LABELS = Object.freeze(["world", "thread", "kind", "reason", "q", "device", "bucket", "build"]);

/** How often the supervisor's own event loop and collections are sampled (ms). */
export const SAMPLE_EVERY = 10000;

// The supervisor's own thread, as its series are labelled
const SUPERVISOR = Object.freeze({ thread: "supervisor", world: "" });

// A reason as a label carries it: one of the server's own short codes ("full", "bad-request"), or "other"
const reasonOf = (why) => (typeof why === "string" && /^[a-z][a-z0-9-]{0,39}$/.test(why) ? why : "other");

// The passes of a step and the work counted, by the names a series may be labelled with: no other is taken from a world's thread
const PASSES = new Set([...HOST_PASSES, ...FLUSH_PASSES]);
const WORK = new Set(COUNTERS);
// (A late step's longest pass may be one of the battle's own parts, timed apart: any other name is "other")
const LONGEST = new Set([...HOST_PASSES, ...FLUSH_PASSES, ...BATTLE_PASSES]);
const longestOf = (pass) => (LONGEST.has(pass) ? pass : "other");

// A late step as a world's thread tells of it (world-metrics.js LateSteps), taken as plain numbers
// by the names the probes have: nothing else of what a thread says is kept
const numbers = (given, names) => Object.fromEntries(Object.entries(given ?? {}).filter(([name, value]) => names.has(name) && Number.isFinite(value)));
const lateOf = (late) => ({
    when: Number(late.when) || 0,
    at: Number(late.at) || 0,
    ms: Number(late.ms) || 0,
    pass: longestOf(late.pass),
    passes: numbers(late.passes, LONGEST),
    counts: numbers(late.counts, WORK),
    made: { chunks: Number(late.made?.chunks) || 0, tiles: Number(late.made?.tiles) || 0, floors: Number(late.made?.floors) || 0 },
});

// A time as the series have them (seconds), from ms; and from µs
const seconds = (ms) => ms / 1000;
const micro = (us) => us / 1e6;

export class ServerMetrics {
    /** A beacon (beacons.js beaconOf: checked) folded into the client's series. Nothing else of it is kept. */
    beacon(beacon) {
        if (beacon.build !== null && !this.builds.has(beacon.build) && this.builds.size < BEACON.builds) {
            this.builds.add(beacon.build);
        }

        const build = beacon.build === null ? "unknown" : this.builds.has(beacon.build) ? beacon.build : "other";
        const { device } = beacon;

        this.client.beacons.with({ device, build }).inc();
        this.client.memory.with({ bucket: beacon.memory, device }).inc();

        for (const q of FRAME_QUANTILES) {
            this.client.frame.with({ q, device }).observe(beacon.frame[q] / 1000);
        }

        if (beacon.rtt !== null) {
            this.client.rtt.with({ device }).observe(beacon.rtt / 1000);
        }

        if (beacon.errors > 0) {
            this.client.errors.with({ build }).inc(beacon.errors);
        }
    }

    /**
     * What players' games have said of how the game runs for them, since the server started, for
     * the management page's Health: how many beacons; for each kind of device that's sent any,
     * the frame time half of them did as well as or better at each percentile (ms), the share of
     * them whose 95th percentile was worse than 50 ms (under 20 frames a second), and the round
     * trip half did as well as (ms); how many said each memory bucket; and errors by build.
     */
    clients() {
        const seriesOf = (metric, wanted) => [...metric.all.values()].filter(({ values }) => Object.entries(wanted).every(([label, value]) => values[metric.labels.indexOf(label)] === value));
        const total = (metric, wanted = {}) => seriesOf(metric, wanted).reduce((sum, { series }) => sum + series.value, 0);
        const spread = (metric, wanted) => seriesOf(metric, wanted)[0]?.series ?? null;
        const ms = (value) => (value === null ? null : Math.round(value * 10000) / 10);
        const half = (found) => (found ? ms(quantile(found.bounds, found.counts, 0.5)) : null);
        const slowAt = FRAME_BUCKETS.indexOf(0.05);
        const devices = DEVICE_CLASSES.map((device) => {
            const p95 = spread(this.client.frame, { q: "p95", device });

            return {
                device,
                beacons: total(this.client.beacons, { device }),
                frame: Object.fromEntries(FRAME_QUANTILES.map((q) => [q, half(spread(this.client.frame, { q, device }))])),
                slow: p95?.count ? p95.counts.slice(slowAt + 1).reduce((sum, count) => sum + count, 0) / p95.count : null,
                rtt: half(spread(this.client.rtt, { device })),
            };
        }).filter((one) => one.beacons > 0);
        const builds = ["unknown", "other", ...this.builds];

        return {
            beacons: total(this.client.beacons),
            devices,
            memory: MEMORY_BUCKETS.map((bucket) => ({ bucket, beacons: total(this.client.memory, { bucket }) })).filter((one) => one.beacons > 0),
            errors: builds.map((build) => ({ build, errors: total(this.client.errors, { build }), beacons: total(this.client.beacons, { build }) })).filter((one) => one.beacons > 0 || one.errors > 0),
        };
    }

    constructor() {
        const metrics = new Metrics({ labels: LABELS });

        /** The registry (metrics.js): written out for whoever scrapes it. */
        this.registry = metrics;

        /** A world's own series, labelled by its world. */
        this.world = {
            step: metrics.histogram("pellagos_world_step_seconds", "How long each of a world's steps took (a step is 50 ms of its time: one over that is late).", ["world"]),
            tick: metrics.histogram("pellagos_world_tick_seconds", "How long each look at a world took, all of it: its steps, what's sent of them, a save begun, what's made ahead.", ["world"]),
            part: metrics.histogram("pellagos_world_tick_part_seconds", "How long each part of a look at a world took: its steps with what's sent of them (advance), and what's made ahead (ahead).", ["world", "kind"]),
            save: metrics.histogram("pellagos_world_save_seconds", "How long each of a world's saves took, from asked to on the disk.", ["world"]),
            saveStep: metrics.histogram("pellagos_world_save_step_seconds", "How long each of a world's saves held the world's own thread: the world written out, in the step it's taken in.", ["world"]),
            saveFailures: metrics.counter("pellagos_world_save_failures_total", "A world's saves that didn't reach the disk.", ["world"]),
            messages: metrics.counter("pellagos_world_messages_total", "What a world's players' games have said to it.", ["world"]),
            commands: metrics.counter("pellagos_world_commands_total", "The commands a world's players' games have given it.", ["world"]),
            dropped: metrics.counter("pellagos_world_dropped_seconds_total", "The time a world was given and let go, fallen too far behind its clock.", ["world"]),
            cpu: metrics.counter("pellagos_world_cpu_seconds_total", "The processor time a world's thread has had, user and system.", ["world", "kind"]),
            made: metrics.counter("pellagos_world_made_ahead_total", "What a world has made ahead between its steps: chunks of ground, and tiles of buildings' insides (rooms).", ["world", "kind"]),
            pass: metrics.counter("pellagos_world_pass_seconds_total", "The time a world's steps have spent in each of their passes, by its name (kind: light, battle, war, wilds...; and of what's sent after a step, flush.ops, flush.motion...).", ["world", "kind"]),
            passCalls: metrics.counter("pellagos_world_pass_calls_total", "How often each pass of a world's steps has been begun, by its name.", ["world", "kind"]),
            work: metrics.counter("pellagos_world_work_total", "The work a world's steps have counted, by its name (kind: steps, wilds.pairs, motion.pairs, checksums, sends...).", ["world", "kind"]),
            actors: metrics.gauge("pellagos_world_actors", "How many are in a world's battle.", ["world"]),
            players: metrics.gauge("pellagos_world_players", "How many players are in a world.", ["world"]),
            present: metrics.gauge("pellagos_world_present", "How many of a world's players are present: linked and loaded.", ["world"]),
            running: metrics.gauge("pellagos_world_running", "Whether a world's clock runs (1) or is stopped (0).", ["world"]),
            gold: metrics.gauge("pellagos_world_gold", "All the gold a world has: its players' and their hired adventurers', its ground's, and every hero's it keeps. Counted as it's saved.", ["world"]),
            items: metrics.gauge("pellagos_world_items", "All the things a world has: carried, worn, stashed, lying on its ground, and every hero's it keeps. Counted as it's saved.", ["world"]),
        };

        /**
         * The worlds' late steps, by the pass that took most of each (generated/
         * multiplayer_scaling_plan.md 0-13): one counter, the pass's name its only label. Which
         * world's, and each with its parts, is on Health (lateOf).
         */
        this.late = metrics.counter("pellagos_world_late_steps_total", "A world's steps whose passes, what's sent after them among them, took longer than a step of its time (50 ms), by the pass that took most of each (kind: battle.move.routine, muster, flush.ops...).", ["kind"]);

        // Each world's last LATE.kept late steps, with their parts, the oldest first
        this.lateSteps = new Map();

        /** What's measured of a thread, a world's or the supervisor's. */
        this.thread = {
            heap: metrics.gauge("pellagos_heap_bytes", "A thread's JavaScript heap in use.", ["thread", "world"]),
            external: metrics.gauge("pellagos_external_bytes", "A thread's memory outside its heap that JavaScript holds (buffers, WebAssembly's).", ["thread", "world"]),
            loopMean: metrics.gauge("pellagos_event_loop_delay_mean_seconds", "How late a thread's event loop ran, lately: the mean.", ["thread", "world"]),
            loopP99: metrics.gauge("pellagos_event_loop_delay_p99_seconds", "How late a thread's event loop ran, lately: the 99th percentile.", ["thread", "world"]),
            loopMax: metrics.gauge("pellagos_event_loop_delay_max_seconds", "How late a thread's event loop ran, lately: the worst.", ["thread", "world"]),
            gc: metrics.counter("pellagos_gc_total", "A thread's garbage collections, by kind (minor, major, incremental, weak).", ["thread", "world", "kind"]),
            gcTime: metrics.counter("pellagos_gc_seconds_total", "The time a thread's garbage collections took, by kind.", ["thread", "world", "kind"]),
        };

        /**
         * What players' games say of how the game runs for them (beacons.js; the plan's 6A-7):
         * folded in as each comes, by the kind of device and the build alone, never by who sent it.
         */
        this.client = {
            beacons: metrics.counter("pellagos_client_beacons_total", "Beacons taken from players' games: one a minute from each that sends them.", ["device", "build"]),
            frame: metrics.histogram("pellagos_client_frame_seconds", "How long players' games took to draw a frame, as each said of its last minute: the median (q: p50), 95th and 99th percentiles.", ["q", "device"], FRAME_BUCKETS),
            rtt: metrics.histogram("pellagos_client_rtt_seconds", "The round trip from players' games to the server and back, as each timed it.", ["device"], RTT_BUCKETS),
            memory: metrics.counter("pellagos_client_memory_total", "Beacons by how much memory the game's page held (bucket: under so many megabytes, or unknown where the browser doesn't say).", ["bucket", "device"]),
            errors: metrics.counter("pellagos_client_errors_total", "Errors players' games caught, by build.", ["build"]),
        };

        /**
         * The files and the database set side by side (the server's `storage` setting at "both"
         * or "sqlite": storage/store.js): reads compared and reads that disagreed, by what was
         * read (kind: characters, world). Nothing's counted with storage in files alone.
         */
        this.store = {
            compared: metrics.counter("pellagos_store_compared_total", "Reads of a world's heroes or saves made of both the files and the database and compared, by what was read.", ["kind"]),
            mismatches: metrics.counter("pellagos_store_mismatches_total", "Reads where the files and the database disagreed, by what was read: none is what's wanted.", ["kind"]),
        };

        // (The builds counted by name: the first few seen, any after as "other")
        this.builds = new Set();

        /** The supervisor's own: the play socket, who's let in and refused, its worlds, its memory and its event loop. */
        this.server = {
            sockets: metrics.gauge("pellagos_play_sockets", "Play sockets open: players' games linked, in a world or on their way into one."),
            places: metrics.gauge("pellagos_play_places", "Places held in worlds: players in them, linked or kept a while for a link that dropped."),
            backlog: metrics.gauge("pellagos_play_backlog_bytes", "What waits to go to players' games slow to take it: all of it."),
            backlogMax: metrics.gauge("pellagos_play_backlog_max_bytes", "What waits to go to players' games slow to take it: the most for one game."),
            joins: metrics.counter("pellagos_joins_total", "Players let into a world.", ["world"]),
            refusals: metrics.counter("pellagos_refusals_total", "What the server refused, by why (a wrong key, too many tries, a bad request).", ["reason"]),
            closed: metrics.counter("pellagos_play_closed_total", "Players' games sent out of a world or refused at the play socket, by why (afk, kicked, full, server-stopping).", ["reason"]),
            sent: metrics.counter("pellagos_play_sent_bytes_total", "What a world has sent its players' games, as said (before it's compressed).", ["world"]),
            wire: metrics.counter("pellagos_play_sent_wire_bytes_total", "What a world has sent its players' games, as it went on the wire (compressed, where it is).", ["world"]),
            sentMessages: metrics.counter("pellagos_play_sent_messages_total", "The messages a world has sent its players' games.", ["world"]),
            received: metrics.counter("pellagos_play_received_bytes_total", "What a world's players' games have sent it.", ["world"]),
            hosted: metrics.gauge("pellagos_hosted_worlds", "Players' own worlds open through the broker, by how each is played (kind: lockstep, which a host calls Classic, or replicated).", ["kind"]),
            worlds: metrics.gauge("pellagos_worlds", "The server's worlds, by how they are (stored, waiting, loading, running, empty, stopping).", ["kind"]),
            utilization: metrics.gauge("pellagos_event_loop_utilization", "The share of its time the supervisor's event loop was busy, lately (0 to 1)."),
            rss: metrics.gauge("pellagos_rss_bytes", "The whole server's memory resident, every world's thread with it."),
            started: metrics.gauge("pellagos_start_time_seconds", "When the server started (seconds since 1970)."),
        };

        this.server.started.set(Math.round(Date.now() / 1000));

        // The worlds it has series for; and the supervisor's own sampling, once it's started
        this.known = new Set();
        this.sampling = null;

        /** Told each time the supervisor's own has been sampled (the charts' history takes its points then: history.js). */
        this.onSample = null;
    }

    /**
     * What's read only when the registry's asked, read from `server` then (world-server.js
     * WorldServer: its play socket, its registry, its worlds), and the series of worlds it no
     * longer has let go of.
     */
    watch(server) {
        this.registry.onCollect(() => this.#collect(server));
    }

    #collect(server) {
        const { play, registry, worlds } = server;
        const counted = this.server;
        // (The two stores compared, where both are kept: what the database says it's counted)
        const storing = server.storing?.() ?? null;

        for (const [part, { reads, mismatched }] of Object.entries(storing?.parts ?? {})) {
            this.store.compared.with({ kind: part }).rise(reads);
            this.store.mismatches.with({ kind: part }).rise(mismatched);
        }
        let backlog = 0;
        let most = 0;

        for (const socket of play?.sockets ?? []) {
            const waiting = socket.socket?.writableLength ?? 0;

            backlog += waiting;
            most = Math.max(most, waiting);
        }

        counted.sockets.set(play?.sockets.size ?? 0);
        counted.places.set(play?.places.size ?? 0);
        counted.backlog.set(backlog);
        counted.backlogMax.set(most);

        for (const [reason, count] of play?.closed ?? []) {
            counted.closed.with({ reason: reasonOf(reason) }).rise(count);
        }

        for (const [world, traffic] of play?.traffic ?? []) {
            if (worlds.has(world)) {
                this.known.add(world);
                counted.sent.with({ world }).rise(traffic.bytes);
                counted.wire.with({ world }).rise(traffic.wire);
                counted.sentMessages.with({ world }).rise(traffic.messages);
                counted.received.with({ world }).rise(traffic.received);
            }
        }

        const lives = Object.fromEntries(LIFE.map((life) => [life, 0]));

        for (const id of worlds.keys()) {
            const { life } = registry.lifeOf(id);

            lives[life] = (lives[life] ?? 0) + 1;
        }

        for (const [kind, count] of Object.entries(lives)) {
            counted.worlds.with({ kind }).set(count);
        }

        // (Players' own worlds open through its broker, by how each is played: the plan's gate (d))
        for (const [kind, count] of Object.entries(server.broker?.counts() ?? { lockstep: 0, replicated: 0 })) {
            counted.hosted.with({ kind }).set(count);
        }

        for (const id of [...this.known]) {
            if (!worlds.has(id)) {
                this.forget(id);
            }
        }

        const memory = process.memoryUsage();

        counted.rss.set(memory.rss);
        this.threadIs(SUPERVISOR, { memory: { heap: memory.heapUsed, external: memory.external } });
    }

    /** What the access hooks tell of (access/policy.js on): a player let into a world counted, and what's refused, by why. Nothing else of it's kept: no player, key or address. */
    event(event, detail = {}) {
        if (event === "entered" && detail.world) {
            this.known.add(detail.world);
            this.server.joins.with({ world: detail.world }).inc();
        } else if (event === "refused") {
            this.server.refusals.with({ reason: reasonOf(detail.why) }).inc();
        }
    }

    /** The supervisor's own event loop (how late it ran, how busy it was) and collections sampled from now on, every `every` ms. */
    start(every = SAMPLE_EVERY) {
        if (this.sampling) {
            return;
        }

        const sampling = { loop: new LoopDelay(), collections: new Collections(), busy: performance.eventLoopUtilization(), timer: null };

        sampling.timer = setInterval(() => this.sample(), every);
        sampling.timer.unref?.();
        this.sampling = sampling;
    }

    /** The supervisor's own, as it's been since it was last sampled, set (start's timer does it; a test may). */
    sample() {
        const { sampling } = this;

        if (!sampling) {
            return;
        }

        const busy = performance.eventLoopUtilization();

        this.server.utilization.set(performance.eventLoopUtilization(busy, sampling.busy).utilization);
        sampling.busy = busy;
        this.threadIs(SUPERVISOR, { loop: sampling.loop.take(), gc: sampling.collections.take() });
        this.onSample?.();
    }

    /** No longer sampling the supervisor's own. */
    stop() {
        clearInterval(this.sampling?.timer);
        this.sampling?.loop.stop();
        this.sampling?.collections.stop();
        this.sampling = null;
    }

    // What's measured of a thread now, set: its memory ({ heap, external }, bytes) and how late its loop ran ({ mean, p99, max }, ms), where there's either
    threadIs(labels, { memory = null, loop = null, gc = {} } = {}) {
        const { thread } = this;

        if (memory) {
            thread.heap.with(labels).set(memory.heap);
            thread.external.with(labels).set(memory.external);
        }

        if (loop) {
            thread.loopMean.with(labels).set(seconds(loop.mean));
            thread.loopP99.with(labels).set(seconds(loop.p99));
            thread.loopMax.with(labels).set(seconds(loop.max));
        }

        for (const [kind, { count, ms }] of Object.entries(gc)) {
            thread.gc.with({ ...labels, kind }).inc(count);
            thread.gcTime.with({ ...labels, kind }).inc(seconds(ms));
        }
    }

    /** How a world says it is (world-worker.js report): what's so now set, and what it's counted since it last said added up. */
    heard(id, state) {
        const { world } = this;
        const labels = { world: id };
        const counted = state?.metrics;

        if (!state) {
            return;
        }

        this.known.add(id);
        world.actors.with(labels).set(state.actors ?? 0);
        world.players.with(labels).set(state.players?.filter((one) => one.id).length ?? 0);
        world.present.with(labels).set(state.present ?? 0);
        world.running.with(labels).set(state.running ? 1 : 0);
        this.threadIs({ thread: "world", world: id }, { memory: state.memory, loop: counted?.loop, gc: counted?.gc });

        if (!counted) {
            return;
        }

        const times = (histogram, more, taken) => (taken ? histogram.with({ ...labels, ...more }).merge({ counts: taken.counts, sum: seconds(taken.sum) }) : null);

        times(world.step, {}, counted.steps);
        times(world.tick, {}, counted.ticks);
        times(world.part, { kind: "advance" }, counted.advance);
        times(world.part, { kind: "ahead" }, counted.ahead);
        times(world.save, {}, counted.saves);
        times(world.saveStep, {}, counted.takes);
        world.saveFailures.with(labels).inc(counted.failures);
        world.messages.with(labels).inc(counted.messages);
        world.commands.with(labels).inc(counted.commands);
        world.dropped.with(labels).inc(seconds(Math.max(0, counted.dropped)));
        world.made.with({ ...labels, kind: "chunks" }).inc(Math.max(0, counted.made.chunks));
        world.made.with({ ...labels, kind: "rooms" }).inc(Math.max(0, counted.made.rooms));

        if (counted.cpu) {
            world.cpu.with({ ...labels, kind: "user" }).inc(micro(Math.max(0, counted.cpu.user)));
            world.cpu.with({ ...labels, kind: "system" }).inc(micro(Math.max(0, counted.cpu.system)));
        }

        // (The step's own parts: only by the names the probes have, so the series are as many as those and no more)
        for (const [kind, [ms, calls]] of Object.entries(counted.passes ?? {})) {
            if (PASSES.has(kind)) {
                world.pass.with({ ...labels, kind }).inc(seconds(Math.max(0, ms)));
                world.passCalls.with({ ...labels, kind }).inc(Math.max(0, calls));
            }
        }

        for (const [kind, count] of Object.entries(counted.work ?? {})) {
            if (WORK.has(kind)) {
                world.work.with({ ...labels, kind }).inc(Math.max(0, count));
            }
        }

        // (Its late steps since it last said: counted by the longest pass of each, and the last few kept with their parts)
        for (const told of Array.isArray(counted.late) ? counted.late.slice(-LATE.kept) : []) {
            if (told === null || typeof told !== "object") {
                continue;
            }

            const late = lateOf(told);
            const kept = this.lateSteps.get(id) ?? this.lateSteps.set(id, []).get(id);

            this.late.with({ kind: late.pass }).inc();
            kept.push(late);

            if (kept.length > LATE.kept) {
                kept.shift();
            }
        }
    }

    /**
     * A world's last late steps (LATE.kept at most), the latest first: each { when (ms since
     * 1970), at (the battle's time it ended at, ms), ms (its passes' together), pass (the
     * longest's name), passes ({ name: ms }, the longest first), counts ({ name: how many more }),
     * made ({ chunks, tiles, floors }) }. Kept while the world's set aside; let go of when it's deleted.
     */
    lateOf(id) {
        return [...(this.lateSteps.get(id) ?? [])].reverse();
    }

    /**
     * What a world's steps have spent in each of their passes, as it stands: { name: { seconds,
     * calls } } for each pass begun, and `work`, { name: how many }. For a report of a run
     * (scripts/server-soak.js), beside its histograms.
     */
    passesOf(id) {
        const { pass, passCalls, work } = this.world;
        // (Read from the series there are: asking for one would make it)
        const ofWorld = (metric) => Object.fromEntries([...metric.all.values()].filter(({ values }) => values[0] === id).map(({ values, series }) => [values[1], series.value]));
        const calls = ofWorld(passCalls);

        return { passes: Object.fromEntries(Object.entries(ofWorld(pass)).map(([kind, time]) => [kind, { seconds: time, calls: calls[kind] ?? 0 }])), work: ofWorld(work) };
    }

    /**
     * A world's histograms as they stand: { step, tick, advance, ahead, save }, each { bounds
     * (seconds), counts (a bucket each, the last over every bound), count, sum (seconds) }. For a
     * report of a run (scripts/server-soak.js), which reads what /metrics would say.
     */
    histogramsOf(id) {
        const { step, tick, part, save } = this.world;
        const plain = (metric, labels) => {
            const { bounds, counts, count, sum } = metric.with(labels);

            return { bounds: [...bounds], counts: [...counts], count, sum };
        };

        return { step: plain(step, { world: id }), tick: plain(tick, { world: id }), advance: plain(part, { world: id, kind: "advance" }), ahead: plain(part, { world: id, kind: "ahead" }), save: plain(save, { world: id }) };
    }

    /** A world set aside (its thread ended): what was so of it while it ran let go of; what it counted kept. */
    /** A world's supply as just counted (supply.js Supplies): { gold, items }. */
    supply(id, { gold, items }) {
        this.world.gold.with({ world: id }).set(gold);
        this.world.items.with({ world: id }).set(items);
    }

    setAside(id) {
        for (const gauge of [this.world.actors, this.world.players, this.world.present, this.world.running, this.world.gold, this.world.items]) {
            gauge.forget({ world: id });
        }

        for (const gauge of [this.thread.heap, this.thread.external, this.thread.loopMean, this.thread.loopP99, this.thread.loopMax]) {
            gauge.forget({ thread: "world", world: id });
        }
    }

    /** A world deleted: every series of it let go of. */
    forget(id) {
        this.known.delete(id);
        this.lateSteps.delete(id);
        this.registry.forget({ world: id });
    }
}
