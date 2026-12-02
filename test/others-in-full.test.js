// Other players in full (Game options; client/js/app/save.js OTHERS_IN_FULL, app/game.js
// othersInFull and #heroesMost, app/throng.js; generated/multiplayer_scaling_plan.md 5-4;
// docs/GAME.md "Other players in their crowds"): the setting, what it is till it's chosen, and
// Automatic: the quality's number, four fewer at a time while the frames come too slowly and back
// again after six seconds with time to spare
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { OTHERS_IN_FULL, OTHERS_IN_FULL_NAMES, othersInFullOf, SETTINGS_DEFAULTS } from "../client/js/app/save.js";
import { Throng, THRONG } from "../client/js/app/throng.js";
import { QUALITY } from "../client/js/world/view.js";

const game = readFileSync(new URL("../client/js/app/game.js", import.meta.url), "utf8");
const main = readFileSync(new URL("../client/js/main.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
const between = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));

// The game's own rules for the heroes' throng, read from it (HERO_THRONG)
const HERO_THRONG = JSON.parse(game.match(/const HERO_THRONG = Object\.freeze\((\{[^}]+\})\);/)[1].replace(/(\w+):/g, '"$1":'));

const SLOW = 1000 / 30;
const FAST = 1000 / 60;
// (Each hero fewer in full a millisecond quicker, and too slow still with none: what a cut buys)
const crowded = (inFull) => 22 + inFull;

// Frames every `interval` ms (or a function of how many are in full) for `seconds` from `from`:
// `crowdable` heroes who are no one to the player, as many in full as the throng and the
// quality's `most` say; each change ([seconds, full])
function play(throng, { interval, seconds, from = 0, crowdable = 12, most = 12 }) {
    const changes = [];
    let now = from;

    while (now < from + seconds * 1000) {
        const inFull = Math.min(throng.full, most, crowdable);
        const gap = typeof interval === "function" ? interval(inFull) : interval;

        now += gap;

        const full = throng.observe(now, gap, { crowdable: Math.min(crowdable, most), inFull });

        if (full !== null) {
            changes.push([Math.round(now / 100) / 10, full]);
        }
    }

    return changes;
}

describe("the setting (save.js OTHERS_IN_FULL, othersInFullOf)", () => {
    it("is Automatic, 4, 8, 16 or All, in that order, each with its name; nothing's chosen to start with", () => {
        assert.deepEqual(OTHERS_IN_FULL, ["auto", 4, 8, 16, "all"]);
        assert.deepEqual(OTHERS_IN_FULL.map((value) => OTHERS_IN_FULL_NAMES[value]), ["Automatic", "4", "8", "16", "All"]);
        assert.equal(SETTINGS_DEFAULTS.othersInFull, null);
    });

    it("till it's chosen is left to the game on a touch screen, and every one of them elsewhere; chosen, it's that anywhere", () => {
        assert.equal(othersInFullOf(SETTINGS_DEFAULTS, { touch: true }), "auto");
        assert.equal(othersInFullOf(SETTINGS_DEFAULTS, { touch: false }), "all");
        assert.equal(othersInFullOf(SETTINGS_DEFAULTS), "all");

        for (const value of OTHERS_IN_FULL) {
            assert.equal(othersInFullOf({ othersInFull: value }, { touch: true }), value);
            assert.equal(othersInFullOf({ othersInFull: value }, { touch: false }), value);
        }

        // (Something it can't be, kept by some other build: as nothing chosen)
        assert.equal(othersInFullOf({ othersInFull: 5 }, { touch: true }), "auto");
        assert.equal(othersInFullOf({ othersInFull: "room" }), "all");
        assert.equal(othersInFullOf(null), "all");
    });

    it("is chosen on Game options' Other players page (Graphics has no room for another line on a phone's screen), shown as it is and kept as it's changed; a game's told, the link's &heroes= before it", () => {
        const choice = between(page, '<select id="othersinfull">', "</select>");

        assert.deepEqual([...choice.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)].map(([, value, name]) => [value, name]), OTHERS_IN_FULL.map((value) => [String(value), OTHERS_IN_FULL_NAMES[value]]));
        assert.equal(between(page, '<div class="menupage" id="menuothers" hidden>', '<div class="menupage" id="menusound" hidden>').includes('<select id="othersinfull">'), true);
        assert.doesNotMatch(between(page, '<div class="menupage" id="menugraphics" hidden>', '<div class="menupage" id="menuothers" hidden>'), /othersinfull/);
        assert.match(main, /others: \{ page: "#menuothers", title: "otherstitle", focus: "#othersinfull", up: "options", from: "#othersbutton" \},/);
        assert.match(main, /\$\("#othersinfull"\)\.addEventListener\("change", \(event\) => applySetting\("othersInFull", OTHERS_IN_FULL\.find\(\(value\) => String\(value\) === event\.target\.value\) \?\? "auto"\)\);/);
        assert.match(main, /\$\("#othersinfull"\)\.value = String\(othersInFull\(\)\);/);
        assert.match(main, /\} else if \(key === "othersInFull"\) \{\s+showOthersInFull\(\);\s+applyOthersInFull\(\);/);
        assert.match(main, /const othersInFull = \(\) => othersInFullOf\(settings, \{ touch: isTouchScreen\(\) \}\);/);
        assert.equal(main.split("    applyOthersInFull(game);\n").length - 1, 2);

        const apply = between(main, "function applyOthersInFull(game = state.game) {", "showOthersInFull();\n$(");

        assert.match(apply, /const asked = params\.get\("heroes"\);/);
        assert.match(apply, /asked === "room" \|\| asked === "all" \|\| asked === "auto" \? asked : .* \? Number\(asked\) : othersInFull\(\);/);
        assert.match(apply, /game\.heroThrong\?\.reset\(\);/);
    });
});

describe("Automatic (QUALITY heroes; app/game.js #heroesMost)", () => {
    it("is 4, 6 and 12 of them by the quality, fewer than the bodies' budget has room for at each", () => {
        assert.deepEqual([QUALITY.low.heroes, QUALITY.medium.heroes, QUALITY.high.heroes], [4, 6, 12]);

        for (const level of Object.values(QUALITY)) {
            assert.ok(level.heroes < level.bodies);
        }
    });

    it("goes by the quality's number, and by the throng's only with Adaptive on; a number chosen bypasses both; room and all are any number", () => {
        const most = between(game, "    #heroesMost() {", "    // The crowd another player's hero is drawn in");

        assert.match(most, /if \(set === "auto"\) \{\s+const most = this\.view\.quality\.heroes \?\? Infinity;\s+return this\.view\.adaptive \? Math\.min\(most, this\.heroThrong\.full\) : most;\s+\}/);
        assert.match(most, /return Number\.isFinite\(set\) \? Math\.max\(0, set\) : Infinity;/);
        assert.match(between(game, "    #seats(me, viewer) {", "    #unqueue(id) {"), /const most = this\.#heroesMost\(\);/);
    });

    it("watches the frames only when it's left to the game, the heroes before anyone else's crowds, counting none who's someone to the player", () => {
        assert.match(game, /const fewer = this\.othersInFull === "auto" \? this\.heroThrong\.observe\(now, elapsed \* 1000, heroes\) : null;\s+const full = fewer === null \? this\.throng\.observe\(now, elapsed \* 1000, about\) : null;/);
        assert.match(game, /if \(fewer !== null\) \{\s+this\.heroClock = 0;\s+this\.governor\.hold\(now\);/);
        assert.match(game, /const others = heroes\.filter\(\(actor\) => !\(standingOf\(viewer, actor\) < STANDING\.rest\)\);\s+this\.heroCount\.crowdable = Math\.min\(others\.length, this\.view\.quality\.heroes \?\? others\.length\);\s+this\.heroCount\.inFull = others\.filter\(\(\{ id \}\) => this\.#drawnInFull\(id\)\)\.length;/);
        assert.match(game, /this\.heroThrong = new Throng\(HERO_THRONG\);/);
        assert.deepEqual(HERO_THRONG, { keep: 0, from: 0, step: 4, back: 4 });
    });
});

describe("the heroes' throng (app/throng.js Throng with the game's rules)", () => {
    it("leaves them as they are while the frames keep up", () => {
        const throng = new Throng(HERO_THRONG);

        assert.deepEqual(play(throng, { interval: FAST, seconds: 60 }), []);
        assert.equal(throng.full, Infinity);
        assert.deepEqual(new Throng().rules, { keep: THRONG.keep, from: THRONG.from, step: THRONG.step, back: THRONG.back });
    });

    it("too slow, puts four more of them in their crowds at a time, down to none; with only four about, those four", () => {
        const throng = new Throng(HERO_THRONG);
        const changes = play(throng, { interval: crowded, seconds: 30 });

        assert.deepEqual(changes.map(([, full]) => full), [8, 4, 0]);
        assert.ok(changes[0][0] <= 2);
        assert.ok(changes[1][0] - changes[0][0] >= (THRONG.settle + THRONG.window * 0.9) / 1000);
        assert.equal(throng.full, 0);

        const few = new Throng(HERO_THRONG);

        assert.deepEqual(play(few, { interval: crowded, seconds: 20, crowdable: 4, most: 4 }).map(([, full]) => full), [0]);

        // (No quicker for it, what's slow isn't them: they're put back, and left so a while)
        const futile = new Throng(HERO_THRONG);

        assert.deepEqual(play(futile, { interval: SLOW, seconds: 20, crowdable: 4, most: 4 }).map(([, full]) => full), [0, Infinity]);
        assert.equal(futile.full, Infinity);
    });

    it("brings four back after six seconds with time to spare, and four more after six again, till they're all in full", () => {
        const throng = new Throng(HERO_THRONG);

        play(throng, { interval: crowded, seconds: 30 });
        assert.equal(throng.full, 0);

        const back = play(throng, { interval: FAST, seconds: 40, from: 30000 });

        assert.deepEqual(back.map(([, full]) => full), [4, 8, Infinity]);
        assert.ok(back[0][0] - 30 >= THRONG.up / 1000 && back[0][0] - 30 <= THRONG.up / 1000 + 4, `the first four after ${back[0][0] - 30} s`);
        assert.ok(back[1][0] - back[0][0] >= THRONG.up / 1000);
    });

    it("cuts as many as bought something and no more: quick enough with eight, eight they stay", () => {
        const throng = new Throng(HERO_THRONG);
        const changes = play(throng, { interval: (inFull) => (inFull > 8 ? SLOW : FAST * 1.2), seconds: 20 });

        assert.deepEqual(changes.map(([, full]) => full), [8]);
    });
});
