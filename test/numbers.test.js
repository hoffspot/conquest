// Numbers, measures, dates and counted things as the player's language writes them
// (client/js/app/numbers.js; docs/LANGUAGES.md): the game's language, never the browser's;
// English as it's always been. And the page's description, said from its own words.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, describe, it } from "node:test";
import { thingsSaid } from "../client/js/app/craftinfo.js";
import { bearing } from "../client/js/app/journal.js";
import { formatBytes } from "../client/js/app/loader.js";
import { dateSaid, dateTimeSaid, kilometresSaid, localeOf, metresSaid, number, percentSaid, secondsSaid } from "../client/js/app/numbers.js";
import { distanceLabel } from "../client/js/app/worldmap.js";
import { MARKED, setWords } from "../client/js/core/words.js";

const ES = Object.freeze({ "{0} km": "{0} km", "{0} m": "{0} m", "{0} s": "{0} s", "{0}%": "{0} %", "{0} MB": "{0} MB", "{0} {1}##so many of a thing": "{1} ×{0}", "Iron ingot": "Lingote de hierro", "Bolt of linen": "Rollo de lino", "an {0}": "1 {0}" });
const JA = Object.freeze({ "{0} s": "{0}秒", "{0} {1}##so many of a thing": "{1}×{0}", "Iron ingot": "鉄のインゴット", "Bolt of linen": "亜麻布の反物" });
const WHEN = Date.UTC(2026, 2, 5, 12, 0, 0);

afterEach(() => setWords());

describe("a number in the player's language", () => {
    it("is English's as JavaScript writes it", () => {
        assert.equal(localeOf(), undefined);
        assert.equal(number(1.25, 1), (1.25).toFixed(1));
        assert.equal(number(2, 1), "2.0");
        assert.equal(number(1234.5, 1), "1234.5");
        assert.equal(number(0.5), "0.5");
        assert.equal(number(3), "3");
        assert.equal(kilometresSaid(number(1.34, 1)), "1.3 km");
        assert.equal(metresSaid(640), "640 m");
        assert.equal(secondsSaid(number(2.5)), "2.5 s");
        assert.equal(percentSaid(12), "12%");
    });

    it("has Spanish's comma, and no grouping", () => {
        setWords("es", ES);

        assert.equal(localeOf(), "es");
        assert.equal(number(1.25, 1), (1.25).toFixed(1).replace(".", ","));
        assert.equal(number(2, 1), "2,0");
        assert.equal(number(1234.5, 1), "1234,5");
        assert.equal(number(0.5), "0,5");
        assert.equal(number(3), "3");
        assert.equal(kilometresSaid(number(1.34, 1)), "1,3 km");
        assert.equal(percentSaid(12), "12 %");
    });

    it("has Japanese's point, and its own word for a measure", () => {
        setWords("ja", JA);

        assert.equal(number(1.5, 1), "1.5");
        assert.equal(secondsSaid(number(2.5)), "2.5秒");
        assert.equal(kilometresSaid(number(1.34, 1)), "1.3 km");
    });

    it("is English's where everything's marked to find what isn't worded", () => {
        setWords(MARKED, {});

        assert.equal(localeOf(), undefined);
        assert.equal(number(1.5, 1), "1.5");
    });

    it("is how sizes and distances are said", () => {
        assert.equal(formatBytes(512), "512 B");
        assert.equal(formatBytes(860160), "840 KB");
        assert.equal(formatBytes(1.4 * 1024 * 1024), "1.4 MB");
        assert.equal(distanceLabel(640.2), "640 m");
        assert.equal(distanceLabel(1300), "1.3 km");
        assert.equal(bearing([0, 0], [0, -1500]), "1.5 km north");

        setWords("es", ES);

        assert.equal(formatBytes(1.4 * 1024 * 1024), "1,4 MB");
        assert.equal(distanceLabel(1300), "1,3 km");
        assert.match(bearing([0, 0], [0, -1500]), /^1,5 km /);
    });
});

describe("a date in the player's language", () => {
    it("is the browser's own in English, as it's always been", () => {
        assert.equal(dateSaid(WHEN), new Date(WHEN).toLocaleDateString());
        assert.equal(dateTimeSaid(WHEN), new Date(WHEN).toLocaleString());
        assert.equal(dateSaid(WHEN, { dateStyle: "medium" }), new Date(WHEN).toLocaleDateString(undefined, { dateStyle: "medium" }));
        assert.equal(dateTimeSaid(new Date(WHEN).toISOString(), { dateStyle: "medium", timeStyle: "short" }), new Date(WHEN).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }));
    });

    it("is the game's language's otherwise, whatever the browser's", () => {
        setWords("es", ES);
        assert.equal(dateSaid(WHEN, { dateStyle: "medium" }), new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(WHEN));
        assert.match(dateSaid(WHEN, { dateStyle: "long", timeZone: "UTC" }), /marzo/);

        setWords("ja", JA);
        assert.equal(dateTimeSaid(WHEN), new Date(WHEN).toLocaleString("ja"));
        assert.match(dateSaid(WHEN, { dateStyle: "long", timeZone: "UTC" }), /2026年3月5日/);
    });
});

describe("so many of a thing", () => {
    it("is English's own word for many of it", () => {
        assert.equal(thingsSaid({ id: "ironIngot", count: 3 }), "3 iron ingots");
        assert.equal(thingsSaid({ id: "linenBolt", count: 2 }), "2 bolts of linen");
        assert.equal(thingsSaid({ id: "oakWood", count: 2 }), "2 pieces of oak wood");
        assert.equal(thingsSaid({ id: "ironIngot" }), "an iron ingot");
    });

    it("is its name for one and how many, in another language: no English ending, nothing cut at \" of \"", () => {
        setWords("es", ES);

        assert.equal(thingsSaid({ id: "ironIngot", count: 3 }), "lingote de hierro ×3");
        assert.equal(thingsSaid({ id: "linenBolt", count: 2 }), "rollo de lino ×2");
        assert.equal(thingsSaid({ id: "ironIngot" }), "1 lingote de hierro");

        setWords("ja", JA);

        assert.equal(thingsSaid({ id: "ironIngot", count: 3 }), "鉄のインゴット×3");
        assert.equal(thingsSaid({ id: "linenBolt", count: 2 }), "亜麻布の反物×2");
    });
});

describe("the page's description", () => {
    it("is said from the page's own words (client/js/main.js; client/index.html)", async () => {
        const page = await readFile(new URL("../client/index.html", import.meta.url), "utf8");
        const main = await readFile(new URL("../client/js/main.js", import.meta.url), "utf8");
        const [, description] = page.match(/<meta name="description" content="([^"]+)">/);

        assert.ok(main.includes(`setAttribute("content", t\`${description}\`)`), "main.js says the page's description, word for word");
    });
});
