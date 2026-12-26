// What's drawn outside the page, in the player's language (docs/LANGUAGES.md): the words on the
// world's signs (client/js/world/art/kits/signwords.js) and the faces they and the map's names
// are drawn in (client/js/world/faces.js).

import { afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setWords, tr } from "../client/js/core/words.js";
import { blackletterHas, drawnFaces, LANGUAGE_FACES, mapFaces, roadFont, SIGN_FONT, signFont } from "../client/js/world/faces.js";
import { signDistance, SIGNS, signSaid, templeSign } from "../client/js/world/art/kits/signwords.js";

afterEach(() => setWords());

describe("A sign's words (world/art/kits/signwords.js)", () => {
    test("in English each sign says what it's built and kept by, to the letter", () => {
        assert.equal(SIGNS.guild, "Adventurers' Guild");
        assert.equal(SIGNS.hall, "Town Hall");
        assert.equal(SIGNS.keep, "The Keep");
        assert.equal(Object.keys(SIGNS).length, 20);

        for (const name of Object.values(SIGNS)) {
            assert.equal(signSaid(name), name);
        }

        assert.equal(signSaid("Wenches and Ale"), "Wenches and Ale");
        assert.equal(signSaid(templeSign({ name: "Solara", title: "the Dawnmother" })), "Solara the Dawnmother");
    });

    test("every sign's key is its English and what tells it apart, as the code has it", async () => {
        const code = await readFile(new URL("../client/js/world/art/kits/signwords.js", import.meta.url), "utf8");

        for (const name of Object.values(SIGNS)) {
            assert.ok(code.includes(`["${name}", () => t\`${name}##on a sign\`]`), name);
        }
    });

    test("a sign's words are said in the player's language as it's painted, its name in English still; and what a sign says isn't said of anything else of the same name", () => {
        setWords("es", { "Blacksmith##on a sign": "Herrería", Blacksmith: "Herrero", "Wenches and Ale": "Mozas y Cerveza" });

        assert.equal(SIGNS.blacksmith, "Blacksmith");
        assert.equal(signSaid(SIGNS.blacksmith), "Herrería");
        assert.equal(tr("Blacksmith"), "Herrero");
        // (The start town's tavern's, out of the core: told by its English name, said as painted)
        assert.equal(signSaid("Wenches and Ale"), "Mozas y Cerveza");
        // (One the language doesn't say; a town's name)
        assert.equal(signSaid(SIGNS.hall), "Town Hall");
        assert.equal(signSaid("Bellhaven"), "Bellhaven");
    });

    test("a temple's sign: its god's name and what they're called, as the language orders them, however long ago it was named", () => {
        setWords("ja", { "{0} {1}##on a temple's sign: its god's name, what they're called": "{1}{0}", "the Dawnmother": "暁の母", Solara: "ソラーラ" });

        const name = templeSign({ name: "Solara", title: "the Dawnmother" });

        assert.equal(name, "Solara the Dawnmother");
        assert.equal(signSaid(name), "暁の母ソラーラ");
    });

    test("how far a fingerpost says: English's as it ever was, another language's number its own", () => {
        assert.equal(signDistance(3.46), "3.5 km");
        assert.equal(signDistance(12, "en"), "12.0 km");
        assert.equal(signDistance(3.46, "es"), "3,5 km");
        assert.equal(signDistance(1234.5, "es"), "1234,5 km");
        assert.equal(signDistance(3.46, "ja"), "3.5 km");
        assert.equal(signDistance(3.46, "de"), "3,5 km");
        assert.equal(signDistance(3.46, "fr"), "3,5 km");
        assert.equal(signDistance(3.46, "zh-Hans"), "3.5 km");
        assert.equal(signDistance(3.46, "pt-BR"), "3,5 km");
        assert.equal(signDistance(3.46, "it"), "3,5 km");
        assert.equal(signDistance(3.46, "id"), "3,5 km");
        assert.equal(signDistance(3.46, "zh-Hant"), "3.5 km");
        assert.equal(signDistance(3.46, "ko"), "3.5 km");
        assert.equal(signDistance(3.46, "xx"), "3.5 km");
    });
});

describe("The faces words are drawn in on a canvas (world/faces.js)", () => {
    const BLACK = `230px "${SIGN_FONT.family}", "Palatino Linotype", Georgia, serif`;

    test("English's signs are lettered as they ever were", () => {
        assert.equal(signFont(230, "Wenches and Ale"), BLACK);
        assert.equal(signFont(48, "Adventurers' Guild"), `48px "UnifrakturMaguntia", "Palatino Linotype", Georgia, serif`);
        assert.equal(roadFont(92), "bold 92px Georgia, \"Palatino Linotype\", \"Times New Roman\", serif");
        assert.equal(mapFaces(), "Georgia, \"Times New Roman\", serif");
    });

    test("the blackletter has Spanish's letters, so Spanish is lettered in it whole", () => {
        for (const name of ["Herrería", "Escribanía Ocultista", "¡Señor Ñandú, pingüino!", "El Dragón Borracho", "ÁÉÍÓÚÑÜ áéíóúñü ¿? ¡!", "L’Auberge “Œuf”…"]) {
            assert.equal(blackletterHas(name), true, name);
            assert.equal(signFont(230, name, "es"), BLACK, name);
        }
    });

    test("and German's, French's, Portuguese's, Italian's and Indonesian's, so they are too", () => {
        for (const [code, name] of [["de", "Zum weißen Bären"], ["de", "Rüstkammer der Königin"], ["de", "ÄÖÜ äöüß"], ["fr", "L’Épée et la Chope"], ["fr", "Forge du Maître Œuvrier"], ["fr", "ÀÂÇÉÈÊËÎÏÔŒÙÛÜŸ àâçéèêëîïôœùûüÿ"], ["pt-BR", "ÁÂÃÀÇÉÊÍÓÔÕÚ áâãàçéêíóôõú"], ["it", "L’Osteria di Città: ÀÈÉÌÒÙ àèéìòù"], ["id", "Pandai Besi"]]) {
            assert.equal(blackletterHas(name), true, name);
            assert.equal(signFont(230, name, code), BLACK, name);
        }
    });

    test("a name with any letter the blackletter hasn't is lettered whole in a serif that has, never the two in one name", () => {
        for (const name of ["鍛冶屋", "冒険者ギルド", "酒場娘とエール亭", "Bar 月", "Łódź", "Привет", "a ÷ b"]) {
            assert.equal(blackletterHas(name), false, name);

            const font = signFont(230, name, "ja");

            assert.ok(!font.includes(SIGN_FONT.family), name);
            assert.ok(font.startsWith(`bold 179px ${LANGUAGE_FACES.ja}, `), font);
            assert.ok(font.endsWith(", serif"));
        }

        // (In another language than Japanese: the Latin serif alone)
        assert.equal(signFont(100, "Łódź", "es"), "bold 78px \"Palatino Linotype\", Georgia, serif");
        // (A name Japanese leaves in Latin letters is still in blackletter)
        assert.equal(signFont(230, "Bellhaven", "ja"), BLACK);
    });

    test("Chinese's and Korean's names are lettered in their own faces, on a sign, a fingerpost and the map, the page's display faces (styles.css)", async () => {
        const styles = await readFile(new URL("../client/styles.css", import.meta.url), "utf8");

        for (const [code, tag, name] of [["zh-Hans", "zh", "铁匠铺"], ["zh-Hant", "zh-Hant", "鐵匠鋪"], ["ko", "ko", "대장간"]]) {
            const display = new RegExp(`html:lang\\(${tag}\\) \\{[^}]*--font-display: ([^;]+);`).exec(styles)[1];

            assert.ok(display.startsWith(`${LANGUAGE_FACES[code]}, `), `the style sheet's faces for ${code}, in its order`);
            assert.ok(signFont(230, name, code).startsWith(`bold 179px ${LANGUAGE_FACES[code]}, `), signFont(230, name, code));
            assert.ok(roadFont(58, code).startsWith(`bold 58px ${LANGUAGE_FACES[code]}, `));
            assert.ok(mapFaces(code).startsWith(`${LANGUAGE_FACES[code]}, `));
        }
    });

    test("Japanese's own faces come first on a fingerpost and on the map, the page's display faces (styles.css)", async () => {
        const styles = await readFile(new URL("../client/styles.css", import.meta.url), "utf8");
        const display = /html:lang\(ja\) \{[^}]*--font-display: ([^;]+);/.exec(styles)[1];

        assert.ok(display.startsWith(`${LANGUAGE_FACES.ja}, `), "the style sheet's faces for Japanese, in its order");
        assert.equal(mapFaces("ja"), `${LANGUAGE_FACES.ja}, Georgia, "Times New Roman", serif`);
        assert.equal(roadFont(58, "ja"), `bold 58px ${LANGUAGE_FACES.ja}, Georgia, "Palatino Linotype", "Times New Roman", serif`);
        assert.equal(drawnFaces("serif", "es"), "serif");
        assert.equal(drawnFaces("serif", "xx"), "serif");
    });

    test("with Japanese read, the faces follow the language without being told it", () => {
        setWords("ja", {});

        assert.equal(mapFaces(), mapFaces("ja"));
        assert.equal(signFont(64, "酒場"), signFont(64, "酒場", "ja"));
    });
});
