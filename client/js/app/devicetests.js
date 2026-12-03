// The device tests (docs/GAME.md *Device tests*; docs/SERVER.md *Device tests*): every
// performance test and soak that has to be run on a device itself, each a preset of a measured
// run (app/measuring.js; docs/GAME.md *Measuring a device*) with what it's judged by, from the
// scaling plan's phone thresholds and Stage 5's gate (generated/multiplayer_scaling_plan.md). One
// tap in the debug overlay runs one (app/debug.js, Device tests), or all of them in turn, the
// performance and testing pack; each ends in a result: what was measured, in a few numbers, and
// a verdict. Results wait on the device and are sent to a world server the player's on, if its
// settings let them send (server/storage/devicetests.js), where its admin reads them by test and
// by device. A test to be run on a device belongs here: a preset and its checks, nothing else.
//
// Pure data: read by the game's page, by the server and by the management page alike.

/**
 * - `key`: where a device keeps its results and the pack under way (localStorage).
 * - `kept`: how many results a device keeps (the newest).
 * - `sent`: how many are sent at once.
 * - `pause`: how long after a test of the pack ends the next begins (ms).
 * - `format`: how a result's laid out (another's not read).
 */
export const DEVICE_TESTING = Object.freeze({ key: "pellagos.devicetests", kept: 40, sent: 20, pause: 4000, format: 1 });

/** What a check comes to, the worst last: a result's verdict is its worst check's. */
export const VERDICTS = Object.freeze(["pass", "noted", "amber", "fail"]);

// The phone frame threshold (the plan's table of decisions): the frames, and what every test asks
const FRAMES = Object.freeze([
    Object.freeze({ key: "ran", label: "Ran its whole length", of: (s) => (s.done ? 1 : 0), least: 1, unit: "" }),
    Object.freeze({ key: "hz", label: "The browser asking for 60 frames a second", of: (s) => s.hz, least: 50, soft: true, unit: "Hz" }),
    Object.freeze({ key: "p95", label: "Frame time, 95th percentile", of: (s) => s.p95, most: 25, amber: 33, unit: "ms" }),
    Object.freeze({ key: "over50", label: "Frames over 50 ms", of: (s) => s.over50, most: 1, unit: "%" }),
    Object.freeze({ key: "heat", label: "Heat: work late in the run over work early", of: (s) => s.heat, most: 1.25, unit: "x" }),
    Object.freeze({ key: "memory", label: "Memory counted", of: (s) => s.heldMB, most: 400, unit: "MB" }),
]);

// Stage 5's gate, beside the frames: a crowd of a hundred
const GATE = Object.freeze([
    Object.freeze({ key: "p50", label: "Frame time, median", of: (s) => s.p50, most: 16.7, unit: "ms" }),
    Object.freeze({ key: "calls", label: "Draw calls a frame, at the most", of: (s) => s.callsMost, most: 300, unit: "" }),
    Object.freeze({ key: "players", label: "Draw calls the players add (over this device's solo run on Low)", against: "solo-low", of: (s, base) => (base ? s.calls - base.calls : null), most: 60, unit: "" }),
    Object.freeze({ key: "bodies", label: "The bodies' phase, 95th percentile", of: (s) => s.bodiesP95, most: 3, unit: "ms" }),
    Object.freeze({ key: "bodiesWorst", label: "The bodies' phase, at the worst", of: (s) => s.bodiesWorst, most: 50, unit: "ms" }),
]);

/**
 * The tests, in the order the pack runs them. Each:
 * - `id`: its name, for good (a result's `test`, a measured run's name: never used again for another).
 * - `label`, `about`: what it's called and what it's for, as the menu and the management page say.
 * - `group`: Baseline, Crowd or Soak.
 * - `minutes`: how long it's measured.
 * - `link`: what its page's link says beside the quick start (`?play&seed=1`): the quality, how
 *   many heroes are gathered (`crowd`), how many are in full (`heroes`), whether they cast
 *   (`casting`); or null for one measured where the player is, in the world as it is (`here`).
 * - `checks`: what it's judged by: each { key, label, of (its number, from the result's numbers
 *   and, `against` another test, this device's last result of that), most or least (passed
 *   within it), amber (reported, not failed, up to it), soft (amber at the worst), unit }.
 */
export const DEVICE_TESTS = Object.freeze([
    Object.freeze({ id: "solo-low", group: "Baseline", label: "Solo, Low", about: "The quick start alone on Low: what every other number on this device is set against.", minutes: 12, link: Object.freeze({ quality: "low" }), checks: FRAMES }),
    Object.freeze({ id: "solo-medium", group: "Baseline", label: "Solo, Medium", about: "The quick start alone on Medium.", minutes: 12, link: Object.freeze({ quality: "medium" }), checks: FRAMES }),
    Object.freeze({ id: "solo-high", group: "Baseline", label: "Solo, High", about: "The quick start alone on High.", minutes: 12, link: Object.freeze({ quality: "high" }), checks: FRAMES }),
    Object.freeze({ id: "crowd-25-full", group: "Crowd", label: "25 players, all in full", about: "Twenty-five scripted heroes round the player, every one a full character: what a crowd cost before players were drawn in crowds (the plan's Phone C0).", minutes: 12, link: Object.freeze({ quality: "low", crowd: 25, heroes: "all" }), checks: FRAMES }),
    Object.freeze({
        id: "crowd-100",
        group: "Crowd",
        label: "100 players in their crowds",
        about: "A hundred scripted heroes in a town, four in full and the rest in their crowds: Stage 5's gate run (the plan's 5-11; Phone C2, C7, C8).",
        minutes: 12,
        link: Object.freeze({ quality: "low", crowd: 100, heroes: 4 }),
        checks: Object.freeze([...FRAMES, ...GATE]),
    }),
    Object.freeze({
        id: "crowd-100-casting",
        group: "Crowd",
        label: "100 players casting",
        about: "The hundred, each casting a spell every few seconds: what their effects and sounds cost (the plan's Phone C9).",
        minutes: 6,
        link: Object.freeze({ quality: "low", crowd: 100, heroes: 4, casting: 1 }),
        checks: Object.freeze([...FRAMES, Object.freeze({ key: "effects", label: "Draw calls their spells add (over this device's hundred not casting)", against: "crowd-100", of: (s, base) => (base ? s.callsMost - base.callsMost : null), most: 40, unit: "" })]),
    }),
    Object.freeze({
        id: "soak-crowd",
        group: "Soak",
        label: "30 minutes in a crowd of 50",
        about: "Half an hour among fifty heroes, left to the game to draw: memory flat, the frames no worse as the device warms.",
        minutes: 30,
        link: Object.freeze({ crowd: 50, heroes: "auto" }),
        checks: Object.freeze([
            ...FRAMES,
            Object.freeze({ key: "flat", label: "Memory at the end over memory at the start", of: (s) => (s.heldFirst > 0 ? s.heldLast / s.heldFirst : null), most: 1.15, unit: "x" }),
            Object.freeze({ key: "guard", label: "The memory guard's level", of: (s) => s.guard, most: 0, unit: "" }),
        ]),
    }),
    Object.freeze({ id: "here", group: "Here", label: "This world, as it is", about: "Measured where the player stands, with whoever's about: a real crowd on a world server, a battle, a town. Not part of the pack.", minutes: 12, link: null, here: true, checks: FRAMES }),
]);

/** A test by its id, or null. */
export const deviceTest = (id) => DEVICE_TESTS.find((test) => test.id === id) ?? null;

/** The performance and testing pack: every test that starts from the quick start, in order. */
export const DEVICE_PACK = Object.freeze(DEVICE_TESTS.filter((test) => test.link).map((test) => test.id));

/**
 * The link a test's run from (`base`: the page's own address): the quick start with what the
 * test asks, measured under its id for its minutes; `pack`, the tests still to run after it.
 * Null for a test measured where the player is.
 */
export function testLink(test, base, { pack = [], minutes = test.minutes } = {}) {
    if (!test?.link) {
        return null;
    }

    const url = new URL(base);

    url.hash = "";
    url.search = "";
    url.searchParams.set("play", "");
    url.searchParams.set("seed", "1");

    for (const [key, value] of Object.entries(test.link)) {
        url.searchParams.set(key, String(value));
    }

    url.searchParams.set("measure", test.id);
    url.searchParams.set("minutes", String(minutes));
    url.searchParams.set("test", test.id);

    if (pack.length) {
        url.searchParams.set("pack", pack.join(","));
    }

    // ("?play=&seed=1" as the quick start's link is written: "?play&seed=1")
    return url.href.replace("?play=&", "?play&");
}

/** The tests of a pack still to run, as a link says them (`?pack=a,b`): those there are, in its order. */
export function packOf(params) {
    return String(params?.get?.("pack") ?? "")
        .split(",")
        .filter((id) => deviceTest(id)?.link);
}

const rounded = (value, places = 1) => (Number.isFinite(value) ? Math.round(value * 10 ** places) / 10 ** places : null);
const mean = (values) => (values.length ? values.reduce((sum, each) => sum + each, 0) / values.length : null);

/**
 * A measured run's report (app/measure.js Meter.report) in the few numbers a result keeps: how
 * long it ran and whether to its end; the frames' times (ms: median, 95th and 99th percentiles,
 * the worst) and the share over 50 ms (%); draw calls (mean, most); what was held (MB: the most,
 * and the mean of its first and last quarters); heat; whether the graphics card was the limit;
 * the bodies' phase; and how it was drawn and where.
 */
export function numbersOf(report) {
    const frames = report?.total?.interval ?? {};
    const held = Array.isArray(report?.held?.mb) ? report.held.mb.filter(Number.isFinite) : [];
    const quarter = Math.max(1, Math.floor(held.length / 4));
    const count = report?.frames > 0 ? report.frames : 0;

    return {
        minutes: rounded(report?.minutes),
        seconds: rounded(report?.seconds),
        done: report?.done === true,
        frames: count,
        p50: rounded(frames.p50),
        p95: rounded(frames.p95),
        p99: rounded(frames.p99),
        worst: rounded(frames.worst),
        over50: count ? rounded(((report.over?.[50] ?? 0) / count) * 100, 2) : null,
        calls: rounded(report?.calls?.mean, 0),
        callsMost: rounded(report?.calls?.most, 0),
        heldMB: rounded(report?.heldMB, 0),
        heldFirst: rounded(mean(held.slice(0, quarter)), 0),
        heldLast: rounded(mean(held.slice(-quarter)), 0),
        heat: rounded(report?.heat, 2),
        gpuBound: report?.gpuBound ?? null,
        bodiesP95: rounded(report?.total?.bodies?.p95),
        bodiesWorst: rounded(report?.total?.bodies?.worst),
        quality: typeof report?.quality === "string" ? report.quality : null,
        pixels: rounded(report?.pixels, 2),
        hz: rounded(report?.hz),
        guard: Number.isFinite(report?.guard) ? report.guard : null,
        players: report?.world?.players ?? null,
        gathered: report?.world?.gathered ?? null,
        together: report?.world?.together ?? null,
    };
}

// What a check comes to for a number: within it, passed; within its amber, amber; a soft one,
// amber at the worst; with no number, noted (nothing to judge: no probe, no run to set it against)
function judged(check, value) {
    if (!Number.isFinite(value)) {
        return "noted";
    }

    const within = check.least !== undefined ? value >= check.least : value <= check.most;

    return within ? "pass" : check.soft || (check.amber !== undefined && value <= check.amber) ? "amber" : "fail";
}

/**
 * A test's verdict on a run's numbers (numbersOf's): { verdict (the worst of its checks:
 * VERDICTS), checks: [{ key, label, value, limit ("≤ 25 ms"), verdict }] }. `against`: this
 * device's last numbers for the tests others are set against ({ id: numbers }), where it has them.
 */
export function verdictOf(test, numbers, against = {}) {
    const checks = (test?.checks ?? []).map((check) => {
        const value = rounded(check.of(numbers, check.against ? (against[check.against] ?? null) : null), 2);

        return { key: check.key, label: check.label, value, limit: `${check.least !== undefined ? "≥" : "≤"} ${check.least ?? check.most}${check.unit ? ` ${check.unit}` : ""}`, verdict: judged(check, value) };
    });

    return { verdict: VERDICTS[Math.max(0, ...checks.map(({ verdict }) => VERDICTS.indexOf(verdict)))], checks };
}

/**
 * The iPhones a screen could be, by its size in points (the shorter side first) and its pixel
 * ratio: Safari says no more of the model than that, and several models share each screen. (A
 * phone set to its zoomed display has a screen none of them has, and gets no guess.)
 */
export const IPHONE_SCREENS = Object.freeze({
    "320x568@2": "5s or SE (1st)",
    "375x667@2": "6, 7, 8 or SE (2nd, 3rd)",
    "414x736@3": "6 to 8 Plus",
    "375x812@3": "X, XS, 11 Pro or a mini",
    "414x896@2": "XR or 11",
    "414x896@3": "XS Max or 11 Pro Max",
    "390x844@3": "12, 13, 14 or 16e",
    "428x926@3": "12, 13 Pro Max or 14 Plus",
    "393x852@3": "14 Pro, 15 or 16",
    "430x932@3": "14 Pro Max, 15 or 16 Plus",
    "402x874@3": "16 Pro, 17 or 17 Pro",
    "440x956@3": "16 or 17 Pro Max",
    "420x912@3": "Air",
});

// An iPhone's or iPad's system version, from its browser's agent: Safari's own version where it's
// the later (it's the system's, and since iOS 26 the agent's "OS 18_6" no longer moves), else the
// "OS 17_5" the agent gives (Chrome and the others there have no Version)
function appleVersion(agent) {
    const os = /OS (\d{1,2})_(\d{1,2})/.exec(agent);
    const safari = /Version\/(\d{1,2})\.(\d{1,2})/.exec(agent);
    const best = safari && (!os || Number(safari[1]) >= Number(os[1])) ? safari : os;

    return best ? `${Number(best[1])}.${Number(best[2])}` : null;
}

/**
 * The device a run was measured on, in a few words, from what its report says of it
 * (game.deviceAbout: { agent, ratio, screen }): what the server's table groups results by. An
 * iPhone by the models its screen could be (IPHONE_SCREENS), its system's version and its screen
 * ("iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)"); another phone or tablet by its kind and
 * screen ("Android phone 412x915 @2.6"); a computer by its system and browser ("Mac, Safari").
 * Nothing that tells one person's device from another's of its kind.
 */
export function deviceName(device) {
    const agent = String(device?.agent ?? "");
    const screen = /^\d+x\d+$/.test(String(device?.screen ?? "")) ? device.screen : null;
    const ratio = Number.isFinite(device?.ratio) ? ` @${Math.round(device.ratio * 10) / 10}` : "";
    const browser = /Edg\//.test(agent) ? "Edge" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\/|CriOS\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "a browser";
    const apple = /iPhone/.test(agent) ? "iPhone" : /iPad/.test(agent) ? "iPad" : null;

    if (apple) {
        const version = appleVersion(agent);
        const [short, long] = (screen ?? "").split("x").map(Number).sort((a, b) => a - b);
        const model = apple === "iPhone" && screen && Object.hasOwn(IPHONE_SCREENS, `${short}x${long}@${Math.round(device?.ratio)}`) ? IPHONE_SCREENS[`${short}x${long}@${Math.round(device.ratio)}`] : null;

        return `${apple}${model ? ` ${model}` : ""}${version ? `, ${apple === "iPad" ? "iPadOS" : "iOS"} ${version}` : ""}${screen ? ` (${screen}${ratio})` : ""}`.slice(0, 60);
    }

    const handheld = /Android/.test(agent) ? `Android${/Mobile/.test(agent) ? " phone" : " tablet"}` : null;

    if (handheld) {
        return `${handheld}${screen ? ` ${screen}` : ""}${ratio}`.slice(0, 60);
    }

    const system = /Macintosh|Mac OS X/.test(agent) ? "Mac" : /Windows/.test(agent) ? "Windows" : /CrOS/.test(agent) ? "Chromebook" : /Linux/.test(agent) ? "Linux" : "A computer";

    return `${system}, ${browser}`.slice(0, 60);
}

/**
 * A test's result, to keep and to send: { format, id (its own), test, at (when it ended, ISO),
 * device (deviceName), quality, code, build, numbers, verdict, checks }, from the run's report.
 */
export function resultOf(test, report, { against = {}, id = null, at = new Date() } = {}) {
    const numbers = numbersOf(report);
    const { verdict, checks } = verdictOf(test, numbers, against);

    return {
        format: DEVICE_TESTING.format,
        id: id ?? `${at.getTime().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`,
        test: test.id,
        at: at.toISOString(),
        device: deviceName(report?.device),
        quality: numbers.quality,
        code: typeof report?.code === "string" ? report.code.slice(0, 64) : null,
        build: typeof report?.build === "string" ? report.build.slice(0, 64) : null,
        numbers,
        verdict,
        checks,
    };
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

// A result's numbers that are words
const WORDS = new Set(["quality", "together"]);

/**
 * A result as it was sent or kept (`given`), checked: itself with only what a result has, its
 * verdict worked out afresh from its numbers (so a result can't say it passed what it didn't),
 * or null if it isn't one (another format, no such test, no numbers).
 */
export function resultChecked(given, { against = {} } = {}) {
    const test = isObject(given) ? deviceTest(given.test) : null;
    const at = test && typeof given.at === "string" ? new Date(given.at) : null;

    if (!test || given.format !== DEVICE_TESTING.format || !at || Number.isNaN(at.getTime()) || !isObject(given.numbers) || typeof given.id !== "string" || !/^[\w-]{4,40}$/.test(given.id)) {
        return null;
    }

    const word = (value) => (typeof value === "string" && value ? value.slice(0, 64) : null);
    const numbers = {};

    for (const [key, value] of Object.entries(numbersOf({}))) {
        const told = given.numbers[key];

        // (`done` is so or not; how it was drawn and with whom are words; whether the graphics
        // card was the limit, so or not or unknown; the rest are numbers)
        numbers[key] = typeof value === "boolean" ? told === true : WORDS.has(key) ? (typeof told === "string" ? told.slice(0, 16) : null) : key === "gpuBound" ? (typeof told === "boolean" ? told : null) : typeof told === "number" && Number.isFinite(told) ? told : null;
    }

    return { format: DEVICE_TESTING.format, id: given.id, test: test.id, at: at.toISOString(), device: word(given.device)?.slice(0, 60) ?? "A device", quality: word(given.quality), code: word(given.code), build: word(given.build), numbers, ...verdictOf(test, numbers, against) };
}

/**
 * What a device keeps of its tests (`storage`: localStorage): its results, the newest first, and
 * the pack under way. `results()`; `add(result)`; `last(test)`, the newest of a test; `against()`,
 * the numbers the checks are set against; `unsent(server)`, those not yet sent to a server (its
 * key), and `sent(server, ids)`; `pack()` / `setPack({ ids, back })`; `clear()`. Never fails:
 * where storage refuses, nothing's kept.
 */
export class DeviceResults {
    #storage;

    constructor(storage = null) {
        this.#storage = storage;
    }

    #read() {
        try {
            const kept = JSON.parse(this.#storage?.getItem(DEVICE_TESTING.key) ?? "null");

            return isObject(kept) ? { results: Array.isArray(kept.results) ? kept.results.filter(isObject) : [], pack: isObject(kept.pack) ? kept.pack : null } : { results: [], pack: null };
        } catch {
            return { results: [], pack: null };
        }
    }

    #write(kept) {
        try {
            this.#storage?.setItem(DEVICE_TESTING.key, JSON.stringify(kept));
        } catch {
            // (Storage refused or full: not kept)
        }
    }

    results() {
        return this.#read().results;
    }

    add(result) {
        const kept = this.#read();

        this.#write({ ...kept, results: [{ ...result, sent: [] }, ...kept.results].slice(0, DEVICE_TESTING.kept) });
    }

    last(test) {
        return this.results().find((each) => each.test === test) ?? null;
    }

    against() {
        return Object.fromEntries(DEVICE_TESTS.map(({ id }) => [id, this.last(id)?.numbers]).filter(([, numbers]) => numbers));
    }

    unsent(server) {
        return this.results().filter((each) => !(each.sent ?? []).includes(server));
    }

    sent(server, ids) {
        const kept = this.#read();

        this.#write({ ...kept, results: kept.results.map((each) => (ids.includes(each.id) ? { ...each, sent: [...new Set([...(each.sent ?? []), server])] } : each)) });
    }

    pack() {
        return this.#read().pack;
    }

    setPack(pack) {
        this.#write({ ...this.#read(), pack });
    }

    clear() {
        this.#write({ results: [], pack: null });
    }
}

/**
 * Results in a table for reading (the management page's Device tests; server/storage/
 * devicetests.js): by test, in the tests' order, and within each by device: { test, label, group,
 * devices: [{ device, runs, pass, amber, fail, noted, last (its newest result), p95 (the median
 * of the runs' and the worst), calls, heldMB, heat }] }, a device's newest results counting.
 */
export function resultsTable(results) {
    const median = (values) => {
        const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);

        return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : null;
    };
    const worst = (values) => (values.filter(Number.isFinite).length ? Math.max(...values.filter(Number.isFinite)) : null);

    return DEVICE_TESTS.map((test) => {
        const of = results.filter((each) => each.test === test.id);
        const devices = [...new Set(of.map((each) => each.device))].sort().map((device) => {
            const runs = of.filter((each) => each.device === device).sort((a, b) => String(b.at).localeCompare(String(a.at)));
            const each = (key) => runs.map((run) => run.numbers?.[key]);

            return {
                device,
                runs: runs.length,
                ...Object.fromEntries(VERDICTS.map((verdict) => [verdict, runs.filter((run) => run.verdict === verdict).length])),
                last: runs[0],
                p95: { median: median(each("p95")), worst: worst(each("p95")) },
                calls: { median: median(each("calls")), worst: worst(each("callsMost")) },
                heldMB: { median: median(each("heldMB")), worst: worst(each("heldMB")) },
                heat: { median: median(each("heat")), worst: worst(each("heat")) },
            };
        });

        return { test: test.id, label: test.label, group: test.group, about: test.about, devices };
    }).filter(({ devices }) => devices.length);
}
