// Debug mode: an overlay of how the game is running, switched on from the title screen (it stays
// on, on every screen, until switched off):
//  - frame rate, a graph of recent frame times, and how long updating and drawing take
//  - what's drawn: draw calls, triangles, geometries, textures, shader programs
//  - memory: what the graphics card holds, the sounds, the heap (where the browser tells) and how
//    much of the world is kept (memoryLines); the screen, the drawing buffer, the GPU (and its
//    time for a frame, where the browser can say: world/gputimer.js) and device
//  - the battle: its time, characters, orders and projectiles; how strong the player's side is,
//    as the wild weighs it (core/strength.js: S, and the opposition F set against it)
//  - how long each group of files took to download, and each part of the world to build
//  - the downloader (app/fetcher.js): its rate, the queueing it sees, what it's fetching and what's
//    queued, and why it's quiet
// and controls to see what things cost: quality, render scale, shadows, the squares
// characters walk on (with their paths), and a field battle of so many a side mustered before the
// player (core/host.js FIELD_BATTLE).
//
// No Three.js here: the overlay reads what it's given.

import { BANDS, BEHEMOTH } from "../core/invasions.js";
import { RARE_CARDS } from "../core/rare.js";
import { DEVICE_CRITICAL, DEVICE_PACK, DEVICE_TESTS, deviceTest } from "./devicetests.js";
import { formatBytes } from "./loader.js";

// How often the numbers are updated (ms)
const EVERY = 500;

// The armies a field battle can muster before the player, so many a side (app/game.js fieldBattle):
// to see how many this device draws and plays smoothly
const FIELD_SIZES = [10, 25, 50, 75, 100, 150, 200];
// How many heroes the crowd harness can be asked for at once (app/gathering.js; game.gather has
// the most there can be in all)
const GATHER_SIZES = [10, 25, 50, 100];

// The stages of the houses the Behemoth burns (core/burnt.js BURNT.stages), as the overlay names them
const BURN_STAGES = [["burning", "Burning"], ["burnt", "Burnt out"], ["framed", "Framed"], ["roofed", "Roofed"]];

const element = (tag, attributes = {}, ...children) => {
    const node = document.createElement(tag);

    for (const [key, value] of Object.entries(attributes)) {
        if (key === "class") {
            node.className = value;
        } else if (key.startsWith("on")) {
            node.addEventListener(key.slice(2), value);
        } else if (value !== undefined && value !== false) {
            node.setAttribute(key, value === true ? "" : value);
        }
    }

    node.append(...children);

    return node;
};

const ms = (value) => `${value.toFixed(1)} ms`;
const thousands = (value) => (value >= 10000 ? `${Math.round(value / 1000)}k` : value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value));
const total = (counts) => Object.values(counts).reduce((sum, count) => sum + count, 0);
const rate = (bytes) => `${(bytes / 1000).toFixed(1)} KB/s`;

/**
 * Playing together, how it's going (core/netplay.js): joined, how long a word takes to the host and
 * back, the steps in hand (and how many it means to keep, by how late the host's come), how
 * often it's checked against the host's world and found it astray, and what it's hearing a
 * second; hosting, how many have joined, and what's sent them a second (and of that, what's been
 * done, the ops; and the motion stream, of a host that sends it). `per` is how much each kind's
 * come or gone a second (as Debug works it out).
 */
export function netLine({ remote, hosting }, per) {
    if (remote) {
        const rtt = remote.rtt === null ? "…" : `${Math.round(remote.rtt)} ms`;

        return `Net joined: RTT ${rtt}  in hand ${remote.behind}/${remote.delay} steps (late ${Math.round(remote.jitter)} ms)  checks ${remote.checks} sums${remote.motionChecks ? `, ${remote.motionChecks} motion` : ""}, astray ${remote.desyncs}  resyncs ${remote.resyncs} (${remote.skips} too far behind)  in ${rate(total(per))}`;
    }

    if (hosting) {
        return `Net hosting ${hosting.players.size} joined  out ${rate(total(per))} (ops ${rate(per.ops ?? 0)}${per.motion ? `, motion ${rate(per.motion)}` : ""})`;
    }

    return null;
}

/**
 * How strong the player's side is, as the wild weighs it (core/host.js strengthOf: strength.js):
 * its strength S (1 alone), the opposition F the wild sets against it, and who's counted; or
 * null, for none (fallen, or not playing).
 */
export function sideLine(side) {
    if (!side) {
        return null;
    }

    const { strength, opposition, players, allies } = side;

    return `Side S ${strength.toFixed(2)}  F ${opposition.toFixed(2)}  (${players} player${players === 1 ? "" : "s"}, ${allies} ${allies === 1 ? "ally" : "allies"})`;
}

/**
 * Those drawn this frame (Game.stats.bodies: characters and creatures, not the crowds), how many of
 * them were posed in it, how many cast a shadow; and how many in their crowds (world/crowd.js: the
 * soldiers', and any standing in for those drawn in full but for a crowded fight, app/throng.js);
 * or null, for nothing counted yet.
 */
export function bodiesLine(bodies) {
    if (!bodies) {
        return null;
    }

    const { drawn, posed, shadows, crowd, standing = 0 } = bodies;

    return `Bodies ${drawn} drawn  ${posed} posed  ${shadows} shadows  ${crowd} in crowds${standing ? ` (${standing} standing in)` : ""}`;
}

/**
 * What the game holds (app/game.js memoryNow; else, before a game, what the graphics card's been
 * given: world/gpumemory.js report): all of it, the graphics card's (buffers, pictures, render
 * targets), the sounds', the way-finding's WebAssembly, the bodies', the buildings' floors' and the
 * read models' own copies on the page, the page's heap where the browser tells, and how many of what's kept for the world (the beasts'
 * looks: their bodies kept, and how many of them none's drawn on, beasts/sculpt.js kept; the
 * models read, and how many none's drawn from, beasts/model.js keptModels).
 */
export function memoryLines(memory, gpu = memory?.gpu ?? null) {
    const card = gpu ? `graphics ${gpu.totalMB} MB (buffers ${gpu.buffersMB}, pictures ${gpu.texturesMB}, targets ${gpu.targetsMB})` : "graphics not told";

    if (!memory) {
        const heap = globalThis.performance?.memory;

        return [`Memory ${card}${heap ? `  JS heap ${formatBytes(heap.usedJSHeapSize)} of ${formatBytes(heap.jsHeapSizeLimit)}` : ""}`];
    }

    const { totalMB, heapMB, limitMB, soundMB, wasmMB, bodiesMB, interiorsMB, modelsMB, kitMB, held, guard = 0 } = memory;
    const page = [...(wasmMB === undefined ? [] : [`, way-finding ${wasmMB} MB`]), ...(bodiesMB === undefined ? [] : [`, bodies' own copies ${bodiesMB} MB`]), ...(interiorsMB === undefined ? [] : [`, floors' ${interiorsMB} MB`]), ...(modelsMB === undefined ? [] : [`, models' ${modelsMB} MB`]), ...(kitMB === undefined ? [] : [`, character kit's ${kitMB} MB`])].join("");
    const beasts = held.beasts ? `  ${held.beasts.looks} beast looks (${held.beasts.MB} MB, ${held.beasts.unheld} none drawn)` : "";
    const models = held.models ? `  ${held.models.models} models (${held.models.unheld} none drawn from)` : "";

    return [
        `Memory ${totalMB} MB held: ${card}, sound ${soundMB} MB${page}, JS heap ${heapMB === null ? "not told by this browser" : `${heapMB} of ${limitMB} MB`}`,
        `Held ${held.avatars} bodies  ${held.chunks} chunks  ${held.interiors} interiors  ${held.crowds} crowd kinds${beasts}${models}${guard ? `  holding less (memory guard ${guard})` : ""}`,
    ];
}

/**
 * The downloader, from its status (Fetcher.status): what it's fetching (and how far it's got) or
 * idle; its rate, and what the link's carried; the queueing delay it sees over the least round
 * trip; how many files are queued, fetched and given up on; and why it's quiet or thrifty.
 */
export function downloadLine({ rate, throughput, base, queueing, together, current, queued, quiet, thrifty, done, failed, fetched }) {
    const kb = (bytes) => `${Math.round(bytes / 1024)} KB/s`;
    const doing = current ? `${current.path.split("/").pop()} ${Math.floor((100 * current.received) / current.bytes)}%` : "idle";
    const link = throughput === null ? "" : ` of ${kb(throughput)}`;
    const delay = base === null ? "" : `  queueing ${Math.round(queueing)} ms over ${Math.round(base)}`;
    const why = [...(quiet.length ? [`quiet: ${quiet.join(", ")}`] : []), ...(thrifty ? ["saving data"] : [])];

    return `Downloads ${doing}  ${kb(rate)}${link} ${together ? "together" : "alone"}${delay}  ${queued} queued, ${done} done${failed ? `, ${failed} failed` : ""} (${formatBytes(fetched)})${why.length ? `  ${why.join("; ")}` : ""}`;
}

export class Debug {
    /**
     * @param {HTMLElement} root - The #debug overlay.
     * @param {object} options
     * @param {object} options.settings - The settings (save.js), which the controls change.
     * @param {Function} options.onChange - Hears a changed setting: (key, value).
     */
    constructor(root, { settings, onChange }) {
        this.root = root;
        this.text = root.querySelector("#debugstats");
        this.settings = settings;
        this.onChange = onChange;
        this.loader = null;
        this.fetcher = null;
        this.view = null;
        this.game = null;
        /** What runs the device tests (main.js: { run, pack, send, copy, told }). */
        this.tests = null;
        this.builds = {};
        this.counted = null;
        this.graph = element("canvas", { class: "graph", width: 240, height: 40, "aria-hidden": "true" });
        this.text.after(this.graph);
        this.summary = root.querySelector("#debugsummary");
        this.#controls();

        // Folded away, only the frame rate shows
        const collapse = root.querySelector("#debugcollapse");
        const fold = (folded) => {
            root.classList.toggle("collapsed", folded);
            root.querySelector("#debugbody").hidden = folded;
            collapse.setAttribute("aria-expanded", String(!folded));
            collapse.title = folded ? "Show the numbers" : "Fold away";
        };

        fold(Boolean(settings.debugFolded));
        collapse.addEventListener("click", () => {
            const folded = !root.classList.contains("collapsed");

            fold(folded);
            this.onChange("debugFolded", folded);
        });
    }

    /** Show or hide the overlay. */
    show(on) {
        this.root.hidden = !on;
        this.view?.timeGpu(on);
        clearInterval(this.timer);

        if (on) {
            this.update();
            this.timer = setInterval(() => this.update(), EVERY);
        }
    }

    /** What to report on (any can be null): the loader, the downloader, the view, the game, build timings. */
    watch({ loader, fetcher, view, game, builds } = {}) {
        if (loader !== undefined) {
            this.loader = loader;
        }

        if (fetcher !== undefined) {
            this.fetcher = fetcher;
        }

        if (view !== undefined) {
            this.view = view;
            this.gpu = null;
            view?.timeGpu(!this.root.hidden);
        }

        if (game !== undefined) {
            this.game = game;
        }

        if (builds) {
            Object.assign(this.builds, builds);
        }

        if (!this.root.hidden) {
            this.update();
        }
    }

    update() {
        const lines = [];
        const { game, view, loader } = this;

        if (game) {
            const { stats } = game;

            // (How often the screen refreshes, and the most the quality level draws: app/pacing.js)
            const refresh = game.pacing.refresh;
            const most = game.view.quality.frameRate;

            lines.push(`FPS ${stats.fps.toFixed(0)}  frame ${ms(stats.frame)}  screen ${Number.isFinite(refresh) ? `${Math.round(1000 / refresh)} Hz` : "?"}${most ? `, drawn at most ${most}` : ""}`, `CPU update ${ms(stats.update)}  draw ${ms(stats.render)}`);
        }

        if (view) {
            const { render, memory, programs } = view.renderer.info;
            const canvas = view.renderer.domElement;

            lines.push(
                `Draws ${render.calls}  triangles ${thousands(render.triangles)}  points ${thousands(render.points)}`,
                `Geometries ${memory.geometries}  textures ${memory.textures}  programs ${programs?.length ?? 0}`,
                `Quality ${view.qualityName}${view.qualityName !== view.chosenQuality ? ` (${view.chosenQuality} chosen: keeping up)` : ""}  pixels ×${view.renderer.getPixelRatio().toFixed(2)}${view.adaptiveScale < 1 ? ` (${Math.round(view.adaptiveScale * 100)}%: keeping up)` : ""}  ${canvas.width}×${canvas.height}`,
            );

            // (The GPU's name asked for only once it's shown: asking waits for everything the
            // GPU's been given to do, over a second at the start, with the environment baking)
            this.gpu ??= gpuName(view.renderer);

            if (this.gpu) {
                lines.push(`GPU ${this.gpu}`);
            }

            // (How long the GPU takes to draw a frame, where the browser can say)
            const timer = view.gpuTimer;

            lines.push(`GPU draw ${!timer.available ? "not told by this browser" : timer.ms === null ? "…" : ms(timer.ms)}`);
        }

        lines.push(...memoryLines(game?.memoryNow() ?? null, view?.gpuMemory?.report() ?? null));

        lines.push(`Screen ${innerWidth}×${innerHeight} @${(devicePixelRatio || 1).toFixed(2)}  ${navigator.hardwareConcurrency ?? "?"} cores${navigator.deviceMemory ? `, ${navigator.deviceMemory} GB` : ""}${matchMedia("(pointer: coarse)").matches ? ", touch" : ""}`);

        if (game) {
            const { battle } = game;
            const describe = (actor) => {
                const doing = actor.dead ? "dead" : actor.attack ? `attacking ${actor.attack.target}` : actor.order ? actor.order.type : actor.target ? `chasing ${actor.target}` : actor.path.length ? "walking" : "standing";
                const moving = actor.running ? `, running ${actor.pace.toFixed(1)} m/s` : "";

                return `${actor.id} (${actor.x.toFixed(1)}, ${actor.y.toFixed(1)}) hp ${actor.hp}/${actor.maxHp} stamina ${Math.floor(actor.stamina)}/${actor.maxStamina} ${doing}${moving}`;
            };

            const net = netLine(game, this.#perSecond(game.remote?.received ?? game.hosting?.sent));
            const side = sideLine(game.host?.strengthOf?.(game.me) ?? null);
            const bodies = bodiesLine(game.stats.bodies);

            lines.push(`Battle ${(battle.time / 1000).toFixed(1)} s  steps/frame ${game.stats.steps}  projectiles ${battle.projectiles.length}`, ...(net ? [net] : []), ...(side ? [side] : []), ...(bodies ? [bodies] : []), ...battle.actors.map(describe));
        }

        if (loader) {
            lines.push(`Downloaded ${formatBytes(loader.loaded)} of ${formatBytes(loader.total)}${loader.time ? ` in ${(loader.time / 1000).toFixed(1)} s` : ""}`);

            for (const group of loader.groups) {
                lines.push(`  ${group.label}: ${formatBytes(group.total)}${group.time ? `, ${Math.round(group.time)} ms` : ""}`);
            }
        }

        if (this.fetcher) {
            lines.push(downloadLine(this.fetcher.status));
        }

        const builds = Object.entries({ ...this.builds, ...(game?.timings ?? {}) });

        if (builds.length) {
            lines.push(`Built ${builds.map(([name, time]) => `${name} ${Math.round(time)}`).join(", ")} ms`);
        }

        this.text.textContent = lines.join("\n");
        this.summary.textContent = game ? `Debug · ${game.stats.fps.toFixed(0)} fps` : "Debug";
        this.#drawGraph();
    }

    // How much of each kind's come or gone a second, since it was last asked (of counts that only go up)
    #perSecond(counts) {
        if (!counts) {
            this.counted = null;

            return {};
        }

        const now = performance.now();
        const last = this.counted?.counts === counts ? this.counted : null;
        const seconds = last ? (now - last.at) / 1000 : 0;
        const per = Object.fromEntries(Object.entries(counts).map(([kind, count]) => [kind, seconds > 0 ? (count - (last.was[kind] ?? 0)) / seconds : 0]));

        this.counted = { counts, was: { ...counts }, at: now };

        return per;
    }

    // Recent frame times, a bar each (green under 1/60 s, amber under 1/30 s, red over)
    #drawGraph() {
        const times = this.game?.frameTimes;
        const context = this.graph.getContext("2d");
        const { width, height } = this.graph;

        this.graph.hidden = !times;
        context.clearRect(0, 0, width, height);

        if (!times) {
            return;
        }

        const count = times.length;
        const bar = width / count;

        for (let i = 0; i < count; i++) {
            const time = times[(this.game.frameIndex + i) % count];

            context.fillStyle = time <= 17.5 ? "#6fcf97" : time <= 34 ? "#f2c94c" : "#eb5757";
            context.fillRect(i * bar, height - Math.min(height, (time / 50) * height), Math.max(1, bar - 0.5), height);
        }

        context.fillStyle = "rgba(255, 255, 255, 0.25)";
        context.fillRect(0, height - (16.7 / 50) * height, width, 1);
    }

    #controls() {
        const settings = this.settings;
        const change = (key, value) => {
            settings[key] = value;
            this.onChange(key, value);
        };
        const quality = element("select", { onchange: () => change("quality", quality.value) },
            ...[["auto", "Auto"], ["low", "Low"], ["medium", "Medium"], ["high", "High"]].map(([value, label]) => element("option", { value }, label)));
        const scale = element("input", { type: "range", min: 0.5, max: 1, step: 0.05, oninput: () => change("renderScale", Number(scale.value)) });
        const shadows = element("input", { type: "checkbox", onchange: () => change("shadows", shadows.checked) });
        const squares = element("input", { type: "checkbox", onchange: () => change("squares", squares.checked) });
        const navigation = element("input", { type: "checkbox", onchange: () => change("navigation", navigation.checked) });
        const armies = element("select", {}, ...FIELD_SIZES.map((size) => element("option", { value: size }, `${size} a side`)));
        const muster = element("button", { type: "button", onclick: () => this.game?.fieldBattle(Number(armies.value)) }, "Muster");
        const bands = element("select", {}, element("option", { value: "" }, "As it would come"), ...Object.entries(BANDS).map(([id, { label }]) => element("option", { value: id }, label)), element("option", { value: BEHEMOTH.id }, BEHEMOTH.label));
        const invade = element("button", { type: "button", onclick: () => this.game?.invade(bands.value || null) }, "Invade");
        const rift = element("button", { type: "button", onclick: () => this.game?.rift() }, "Call up");
        // (Houses near the player burnt by the Behemoth, as they'd be so long after: core/burnt.js)
        const stages = element("select", {}, ...BURN_STAGES.map(([stage, label]) => element("option", { value: stage }, label)));
        const burn = element("button", { type: "button", onclick: () => this.game?.burn(stages.value) }, "Burn");
        // (Debug mode's sample rare encounter dealt ahead of the player, or, Inside, on the dungeon
        // floor they're on: core/rare.js SAMPLE, SAMPLE_DEEP)
        const rare = element("button", { type: "button", onclick: () => this.game?.rare() }, "Deal");
        const inside = element("button", { type: "button", onclick: () => this.game?.rare({ inside: true }) }, "Inside");
        // (A card in play that follows a thread before the player, its thread brought to it: core/rare.js
        // RARE_CARDS, the Stone Golem's, the Orc King's)
        const cards = element("select", {}, ...Object.values(RARE_CARDS).filter(({ requires }) => requires).map(({ id, title }) => element("option", { value: id }, title)));
        const card = element("button", { type: "button", onclick: () => this.game?.dealCard(cards.value) }, "Deal card");

        // (The crowd harness: scripted heroes joined round the player in a world played alone, to
        // see what a town full of other players costs this device: app/gathering.js)
        const heroes = element("select", { id: "debuggathersize" }, ...GATHER_SIZES.map((size) => element("option", { value: size }, `${size} heroes`)));
        const gather = element("button", { type: "button", id: "debuggather", onclick: () => this.game?.gather(Number(heroes.value)) }, "Gather");
        const ungather = element("button", { type: "button", id: "debugungather", onclick: () => this.game?.ungather() }, "Send away");

        // (The device tests, app/devicetests.js: each a measured run with a verdict, from the quick
        // start (the page loads again as its link says) or where the player is; the pack, all
        // of them in turn; their results sent to a world server the player's on, or copied)
        const tests = element("select", { id: "debugtest" }, ...DEVICE_TESTS.map((test) => element("option", { value: test.id, title: test.about }, `${test.group}: ${test.label} (${test.minutes} min)`)));
        const packMinutes = DEVICE_PACK.reduce((sum, id) => sum + deviceTest(id).minutes, 0);
        const run = element("button", { type: "button", id: "debugtestrun", onclick: () => this.tests?.run(tests.value) }, "Run");
        const pack = element("button", { type: "button", id: "debugtestpack", title: `Every test from the quick start in turn, unattended: ${DEVICE_PACK.length} tests, ${packMinutes} minutes`, onclick: () => this.tests?.pack() }, `Run the pack (${packMinutes} min)`);
        const send = element("button", { type: "button", id: "debugtestsend", onclick: () => this.tests?.send() }, "Send results");
        // (Capture Critical Testing Data, a device's side: every run development's waiting on from
        // real devices (DEVICE_CRITICAL), played in turn in the world the player's in and sent
        // to its server; the server's own is its admin page's Run Critical Tests)
        const criticalMinutes = DEVICE_CRITICAL.reduce((sum, entry) => sum + (deviceTest(entry.test)?.minutes ?? 0), 0);
        const critical = element(
            "button",
            { type: "button", id: "debugcritical", disabled: DEVICE_CRITICAL.length === 0, title: DEVICE_CRITICAL.length ? `${DEVICE_CRITICAL.length} runs waited on, ${criticalMinutes} minutes if this world can play them all: ${DEVICE_CRITICAL.map((entry) => deviceTest(entry.test)?.label ?? entry.test).join("; ")}` : "Nothing's waited on from this device just now.", onclick: () => this.tests?.critical() },
            "Run Critical Tests",
        );
        // (This device's results as text, to take off it by hand: shown here, selectable, with
        // Copy beside them. Read first and copied at the tap itself: a browser lets a page copy
        // only as it's tapped, not a moment after)
        const shown = element("textarea", { id: "debugtestout", readOnly: true, rows: 8, hidden: true, "aria-label": "This device's test results" });
        const copy = element(
            "button",
            {
                type: "button",
                id: "debugtestcopy",
                hidden: true,
                onclick: async () => {
                    shown.focus();
                    shown.select();

                    try {
                        await navigator.clipboard.writeText(shown.value);
                        this.testsTold("Copied. Paste them wherever you're sending them.");
                    } catch {
                        this.testsTold(document.execCommand?.("copy") ? "Copied. Paste them wherever you're sending them." : "Copying wasn't allowed: they're selected here to copy yourself.");
                    }
                },
            },
            "Copy",
        );
        const show = element(
            "button",
            {
                type: "button",
                id: "debugtestshow",
                onclick: async () => {
                    if (!shown.hidden) {
                        shown.hidden = copy.hidden = true;
                        show.textContent = "Results";

                        return;
                    }

                    shown.value = (await this.tests?.text()) ?? "";
                    shown.hidden = copy.hidden = false;
                    show.textContent = "Hide";
                    shown.focus();
                    shown.select();
                },
            },
            "Results",
        );

        this.testsSaid = element("output", { id: "debugtestsaid" });

        quality.value = settings.quality;
        scale.value = settings.renderScale;
        shadows.checked = settings.shadows;
        squares.checked = settings.squares;
        navigation.checked = settings.navigation;

        this.root.querySelector("#debugcontrols").replaceChildren(
            element("label", {}, "Quality", quality),
            element("label", {}, "Render scale", scale),
            element("label", { class: "check" }, shadows, "Shadows"),
            element("label", { class: "check" }, squares, "Squares and paths"),
            element("label", { class: "check" }, navigation, "Navigation mesh"),
            element("label", { class: "field" }, "Field battle", armies, muster),
            element("label", { class: "field" }, "Crowd of heroes", heroes, gather, ungather),
            element("label", { class: "field" }, "Capture Critical Testing Data", critical),
            element("label", { class: "field" }, "Device tests", tests, run, pack),
            element("label", { class: "field" }, "Their results", show, copy, send, this.testsSaid),
            shown,
            element("label", { class: "field" }, "Invasion", bands, invade),
            element("label", { class: "field" }, "Behemoth of the Rift", rift),
            element("label", { class: "field" }, "Burnt houses", stages, burn),
            element("label", { class: "field" }, "Rare encounter", rare, inside),
            element("label", { class: "field" }, "Card and its thread", cards, card),
        );
    }

    /** What's said of the device tests in the overlay (app/devicetests.js: their results, what was sent). */
    testsTold(words) {
        if (this.testsSaid) {
            this.testsSaid.textContent = words;
        }
    }
}

/** The GPU's name, where the browser tells. */
function gpuName(renderer) {
    try {
        const gl = renderer.getContext();
        const info = gl.getExtension("WEBGL_debug_renderer_info");

        return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 60);
    } catch {
        return "";
    }
}
