// The game's words in another language (client/js/core/words.js; docs/LANGUAGES.md): how a
// sentence is said, how the page's own words are found, and every language held to every key
// the game has.

import { afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { filled, known, LANGUAGES, languageOf, listed, listOf, lower, lowerFirst, MARKED, MARKS, REMEMBERED, setWords, t, TIDIED, tr, w, worded } from "../client/js/core/words.js";
import { ATTRIBUTES, INLINE, numbered, pageKeys, pageUnits, plain, readSentence } from "../client/js/app/pagewords.js";
import { beyond, NUDGE, nudgeOf } from "../client/js/app/carousel.js";
import { addressWithout, languageFor, languageLink, WORDED_PAGES } from "../client/js/app/language.js";
import { FLAG_SIZE, flagOf, hasFlag } from "../client/js/app/flags.js";
import { MANIFEST } from "../client/js/app/manifest.js";
import { SETTINGS_DEFAULTS } from "../client/js/app/save.js";
import { bareWords, CODE, codeKeys, ENGLISH_ONLY, gameBareWords, gameKeys, heldTo, NOT_WORDED, PAGES, readPage, TAGS, wordsOf, wrongWith } from "../scripts/words.js";
import { languageFiles, languagesLine, policyLine, policyPages } from "../scripts/build-manifest.js";

const others = Object.keys(LANGUAGES).filter((code) => code !== "en");

afterEach(() => setWords());

describe("A sentence said (core/words.js)", () => {
    test("in English, with no language read: t and w give the sentence as it's written, tr what it's given, and nothing's kept", () => {
        const price = 12;

        assert.equal(languageOf(), "en");
        assert.equal(worded(), false);
        assert.equal(t`Sells for ${price} gold`, "Sells for 12 gold");
        assert.equal(w`Sells for ${price} gold`, "Sells for 12 gold");
        assert.equal(tr("Sells for 12 gold"), "Sells for 12 gold");
        assert.equal(known("Sells for 12 gold"), false);
        assert.equal(tr(undefined), undefined);
        assert.equal(tr(7), 7);
    });

    test("t says it in the language, its slots where the language wants them; a sentence it doesn't list is said in English", () => {
        setWords("ja", { "Sells for {0} gold": "{0}ゴールドで売れる", "{0} of {1}": "{1}の{0}" });

        assert.equal(languageOf(), "ja");
        assert.equal(worded(), true);
        assert.equal(t`Sells for ${12} gold`, "12ゴールドで売れる");
        assert.equal(t`${"A"} of ${"B"}`, "BのA");
        assert.equal(t`Not listed: ${3}`, "Not listed: 3");
    });

    test("w is English whatever the language, and tr says it later: its slots' own words too, to any depth", () => {
        setWords("es", { "The {0} have declared war on the {1}.": "Los {0} han declarado la guerra a los {1}.", Orcs: "orcos", Humans: "humanos", "{0}, it's said": "se dice que {0}", wolves: "lobos" });

        const news = w`The ${"Orcs"} have declared war on the ${"Humans"}.`;

        assert.equal(news, "The Orcs have declared war on the Humans.");
        assert.equal(known(news), true);
        assert.equal(tr(news), "Los orcos han declarado la guerra a los humanos.");

        // (A sentence in a sentence, and one the language doesn't list: its slots are still said)
        const inner = w`${"wolves"} near ${"Ashford"}`;

        assert.equal(tr(w`${inner}, it's said`), "se dice que lobos near Ashford");
        assert.equal(tr("Ashford"), "Ashford", "a name's left as it is");
        assert.equal(t`${news}`, "Los orcos han declarado la guerra a los humanos.", "and t says what's in its slots so too");
    });

    test("a number in a slot is written as it is; a slot the language names that the sentence hasn't is left", () => {
        setWords("es", { "{0} left": "quedan {0} y {1}" });

        assert.equal(t`${0} left`, "quedan 0 y {1}");
    });

    test("the marked language sets everything worded in marks, once, so what's bare is what isn't", () => {
        setWords(MARKED, {});

        const inner = w`a ${"wolf"}`;

        assert.equal(t`Seen: ${inner}`, `${MARKS[0]}Seen: a wolf${MARKS[1]}`);
        assert.equal(tr(inner), `${MARKS[0]}a wolf${MARKS[1]}`);
        assert.equal(tr("Bare words"), "Bare words");
        assert.equal(t``, "");
    });

    test("the same words meant otherwise are told apart by what follows ## at a template's end: no part of the English, all of the key", () => {
        const slot = 3;

        assert.equal(t`Key##of the keyboard`, "Key");
        assert.equal(w`Key##of the keyboard`, "Key");
        assert.equal(t`${slot} to ${slot + 1}##a range`, "3 to 4");

        setWords("es", { Key: "Leyenda", "Key##of the keyboard": "Tecla", "{0} to {1}##a range": "{0}–{1}" });
        assert.equal(t`Key`, "Leyenda");
        assert.equal(t`Key##of the keyboard`, "Tecla");
        assert.equal(t`${slot} to ${slot + 1}##a range`, "3–4");
        assert.equal(t`Back##the cloak's place`, "Back", "one the language doesn't list: the English, without what told it apart");
        assert.equal(tr(w`Key##of the keyboard`), "Tecla", "and tr of what w made says it as it was meant");
    });

    test("a slot's words set in small letters or begun with a capital by the code are still found, and said set the same way", () => {
        setWords("es", { "Giant rat": "Rata gigante", orcish: "orco", "The {0} is slain!": "¡Ha caído: {0}!", "{0} reinforcements": "Refuerzos del bando {0}", Read: "Leer" });

        assert.equal(t`The ${"giant rat"} is slain!`, "¡Ha caído: rata gigante!");
        assert.equal(t`${"Orcish"} reinforcements`, "Refuerzos del bando Orco");
        assert.equal(t`The ${"Giant rat"} is slain!`, "¡Ha caído: Rata gigante!");
        assert.equal(t`The ${"the giant rat is slain!"} is slain!`, "¡Ha caído: the giant rat is slain!!", "a sentence with slots is never found so");
        assert.equal(t`The ${"Ashford"} is slain!`, "¡Ha caído: Ashford!");
        assert.equal(tr("read"), "read", "only in a slot: a whole sentence is said as it's keyed");
    });

    test("a sentence the code began with a capital after it was made is found as it was made, and said begun with one: remembered, listed, in a slot, or fitted", () => {
        const capital = (text) => text[0].toUpperCase() + text.slice(1);

        assert.equal(capital(w`the ${"wolf"} flees.`), "The wolf flees.", "English is as it was");
        assert.equal(tr("The wolf flees."), "The wolf flees.");

        setWords("es", {
            "the {0} flees.": "el {0} huye.",
            wolf: "lobo",
            "{0} of the watch": "{0} de la guardia",
            "a hush falls": "se hace el silencio",
            "what a day!": "¡qué día!",
            "Told: {0}": "Dicho: {0}",
        });

        // (Remembered: w made it small, the code began it with a capital)
        assert.equal(tr(capital(w`the ${"wolf"} flees.`)), "El lobo huye.");
        assert.equal(tr(w`the ${"wolf"} flees.`), "el lobo huye.", "as it was made, it's said as the language has it");
        assert.equal(tr(capital(w`${"wolf"} of the watch`)), "Lobo de la guardia", "a slot first: its own words begun with one");
        assert.equal(tr(capital(filled("the {who} flees.", { who: "wolf" }))), "El lobo huye.");

        // (Listed by the language, with no slot)
        assert.equal(tr("A hush falls"), "Se hace el silencio");
        assert.equal(tr("What a day!"), "¡Qué día!", "past what the language opens a sentence with");

        // (In a slot)
        assert.equal(t`Told: ${capital(w`the ${"wolf"} flees.`)}`, "Dicho: El lobo huye.");
        assert.equal(t`Told: ${"A hush falls"}`, "Dicho: Se hace el silencio");

        // (Fitted: plain English from a save or another's game, no longer remembered)
        setWords("es", { "the gates of {0} are shut for the night.": "las puertas de {0} se cierran por la noche.", "Told: {0}": "Dicho: {0}" });
        assert.equal(tr("The gates of Ashford are shut for the night."), "Las puertas de Ashford se cierran por la noche.");
        assert.equal(t`Told: ${"The gates of Ashford are shut for the night."}`, "Dicho: Las puertas de Ashford se cierran por la noche.");

        // (A name, and a sentence that's found neither way, are left)
        assert.equal(tr("Ashford"), "Ashford");
        assert.equal(tr("The gates of nowhere."), "The gates of nowhere.");

        // (Japanese has no capitals: said as it is)
        setWords("ja", { "the {0} flees.": "{0}は逃げ出した。", wolf: "オオカミ" });
        assert.equal(tr(capital(w`the ${"wolf"} flees.`)), "オオカミは逃げ出した。");

        setWords(MARKED, {});
        assert.equal(tr(capital(w`the ${"wolf"} flees.`)), `${MARKS[0]}The wolf flees.${MARKS[1]}`);
    });

    test("what a language runs together once its slots are filled is run together: Spanish's \"de el\" and \"a el\"; never English's, nor what w makes, nor a name's own article", () => {
        assert.deepEqual(Object.keys(TIDIED), ["es", "ko", "de", "fr", "pt-BR", "it"], "a table by language: another adds its own");
        assert.equal(t`Head to ${"the north"} of ${"the Pit"}`, "Head to the north of the Pit");

        setWords("es", {
            "Head to {0} of {1}": "Ve a {0} de {1}",
            "the north": "el norte",
            "the Pit": "el Foso",
            "Of {0}": "De {0}",
            "To {0}": "A {0}",
            "{0} to {1}##a way": "{0} a {1}",
            "the west": "el oeste",
            "the east": "el este",
        });

        assert.equal(t`Head to ${"the north"} of ${"the Pit"}`, "Ve al norte del Foso");
        assert.equal(t`Of ${"the Pit"}`, "Del Foso", "a capital's kept");
        assert.equal(t`To ${"the north"}`, "Al norte");
        assert.equal(t`Of ${"El Salvador"}`, "De El Salvador", "a name's own article is left");
        assert.equal(t`Head to ${"El Paso"} of ${"elfos"}`, "Ve a El Paso de elfos", "and a word that only begins so");
        assert.equal(t`Head to ${"the north"} of ${"Ada el Viejo"}`, "Ve al norte de Ada el Viejo", "and one that only ends so");

        const way = w`Head to ${"the north"} of ${"the Pit"}`;

        assert.equal(way, "Head to the north of the Pit", "w is English");
        assert.equal(tr(way), "Ve al norte del Foso");
        setWords("es", { "Head to {0} of {1}": "Ve a {0} de {1}", "the north": "el norte", "{0} to {1}##a way": "{0} a {1}", "the west": "el oeste", "the east": "el este" });
        assert.equal(tr("Head to the north of Ashford"), "Ve al norte de Ashford", "fitted too");
        assert.equal(listed(["Ada", t`${"the west"} to ${"the east"}##a way`]), "Ada y el oeste al este");
        assert.equal(tr("Para el norte, banda el Foso"), "Para el norte, banda el Foso", "what isn't said by the language is left as it's given");

        setWords("ja", { "Of {0}": "de el {0}" });
        assert.equal(t`Of ${"x"}`, "de el x", "only Spanish's");
    });

    test("a capital letter by itself in a slot is a key of the keyboard, whatever the letter means by itself: \"W\" isn't the map's west, nor \"A\" the word \"a\"", () => {
        setWords("ja", { "{0}, {1}, {2} and {3} run": "{0}、{1}、{2}、{3}で走る", W: "西", S: "南", a: "1体の", "Calls {0} wolf": "{0}オオカミを呼ぶ" });

        assert.equal(t`${"W"}, ${"A"}, ${"S"} and ${"D"} run`, "W、A、S、Dで走る");
        assert.equal(tr("W"), "西", "said by itself, it's the map's");
        assert.equal(t`Calls ${"a"} wolf`, "1体のオオカミを呼ぶ");
    });

    test("French runs its little words into what fills a slot, and only there: \"du\", \"aux\", \"d’\", \"l’\"; its own \"de le trouver\" is left", () => {
        setWords("fr", {
            "The gates of {0}": "Les portes de {0}",
            "To {0}": "À {0}",
            "Go to {0} and find {1}": "Va à {0}, essaie de le trouver : {1}",
            "the Realm": "le Royaume",
            "the Packs": "les Meutes",
            "Seat of {0}": "Siège de {0}",
            "Than {0}": "Plus que {0}",
            "The {0}": "Le {0}",
            "Her {0}": "Sa {0}",
        });

        assert.equal(t`The gates of ${"the Realm"}`, "Les portes du Royaume");
        assert.equal(t`The gates of ${"the Packs"}`, "Les portes des Meutes");
        assert.equal(t`The gates of ${"Ashford"}`, "Les portes d’Ashford");
        assert.equal(t`The gates of ${"Élise"}`, "Les portes d’Élise");
        assert.equal(t`The gates of ${"Calbury"}`, "Les portes de Calbury");
        assert.equal(t`The gates of ${"Hector"}`, "Les portes de Hector", "an h is left");
        assert.equal(t`The gates of ${"onze"}`, "Les portes de onze");
        assert.equal(t`The gates of ${"Leto"}`, "Les portes de Leto", "a name that only begins so");
        assert.equal(t`To ${"the Realm"}`, "Au Royaume");
        assert.equal(t`To ${"the Packs"}`, "Aux Meutes");
        assert.equal(t`Go to ${"the Realm"} and find ${"Ada"}`, "Va au Royaume, essaie de le trouver : Ada");
        assert.equal(t`Than ${"Ada"}`, "Plus qu’Ada");
        assert.equal(t`The ${"orc"}`, "L’orc");
        assert.equal(t`Her ${"épée"}`, "Sa épée", "only what loses its vowel");
        assert.equal(tr(w`Seat of ${w`The gates of ${"the Realm"}`}`), "Siège de Les portes du Royaume", "a sentence in a sentence");
        assert.equal(listed(["the Realm", t`The gates of ${"Ashford"}`]), "le Royaume et Les portes d’Ashford");
        assert.ok(!/[\uE000-\uF8FF]/.test(t`The gates of ${"Calbury"}`), "no mark of the slot's is left");
    });

    test("Portuguese runs its little words into the article a slot's words begin with, and only there: \"do\", \"na\", \"aos\", \"à\", \"pelo\"", () => {
        setWords("pt-BR", {
            "The gates of {0}": "Os portões de {0}",
            "In {0}": "Em {0}",
            "in {0}": "fica em {0}",
            "To {0}": "A {0}",
            "go to {0}": "vá a {0}",
            "through {0}": "passe por {0}",
            "It has {0} and what's {1}": "Tem {0} e o que é de o {1}",
            "the Realm": "o Reino",
            "the Forge": "a Forja",
            "the Packs": "as Matilhas",
            "the Orcs": "os Orcs",
        });

        assert.equal(t`The gates of ${"the Realm"}`, "Os portões do Reino");
        assert.equal(t`The gates of ${"the Packs"}`, "Os portões das Matilhas");
        assert.equal(t`The gates of ${"Ashford"}`, "Os portões de Ashford", "a name has no article");
        assert.equal(t`The gates of ${"Oakham"}`, "Os portões de Oakham", "nor one that only begins so");
        assert.equal(t`In ${"the Forge"}`, "Na Forja");
        assert.equal(t`in ${"the Orcs"}`, "fica nos Orcs");
        assert.equal(t`To ${"the Realm"}`, "Ao Reino");
        assert.equal(t`To ${"the Forge"}`, "À Forja");
        assert.equal(t`go to ${"the Packs"}`, "vá às Matilhas");
        assert.equal(t`go to ${"the Orcs"}`, "vá aos Orcs");
        assert.equal(t`through ${"the Realm"}`, "passe pelo Reino");
        assert.equal(t`through ${"the Packs"}`, "passe pelas Matilhas");
        assert.equal(t`It has ${"Ada"} and what's ${"Bo"}`, "Tem Ada e o que é de o Bo", "its own is left as it's written");
        assert.ok(!/[\uE000-\uF8FF]/.test(t`The gates of ${"Calbury"}`), "no mark of the slot's is left");
    });

    test("Italian runs its little words into the article a slot's words begin with, and only there: \"del\", \"negli\", \"all’\"; and says \"ad\" and \"ed\" before their own vowel", () => {
        setWords("it", {
            "The gates of {0}": "Le porte di {0}",
            "To {0}": "A {0}",
            "go to {0}": "va’ a {0}",
            "In {0}": "In {0}",
            "from {0}": "viene da {0}",
            "on {0}": "è su {0}",
            "{0} and {1}##two": "{0} e {1}",
            "the Realm": "il Regno",
            "the Gnomes": "gli Gnomi",
            "the Packs": "le Mute",
            "the Orcs": "i Bruti",
            "the Forge": "la Forgia",
            "the Abyss": "l’Abisso",
            "the Rock": "lo Scoglio",
            "The {0} march": "Gli {0} marciano",
            "a band of {0}": "una banda degli {0}",
            "all the {0}##a people": "gli {0}",
            "{0}% of it": "il {0}% del totale",
            "up by {0}": "su del {0}",
        });

        assert.equal(t`${7}% of it`, "il 7% del totale");
        assert.equal(t`${8}% of it`, "l’8% del totale", "l’otto");
        assert.equal(t`up by ${"85%"}`, "su dell’85%");
        assert.equal(t`up by ${"11%"}`, "su dell’11%");
        assert.equal(t`up by ${"1%"}`, "su dell’1%");
        assert.equal(t`up by ${"1,5%"}`, "su dell’1,5%");
        assert.equal(t`up by ${"110%"}`, "su del 110%", "il centodieci");
        assert.equal(t`up by ${"1.000"}`, "su del 1.000", "il mille");

        assert.equal(t`The ${"felini"} march`, "I felini marciano");
        assert.equal(t`The ${"orchi"} march`, "Gli orchi marciano");
        assert.equal(t`a band of ${"briganti"}`, "una banda dei briganti");
        assert.equal(t`a band of ${"sauri"}`, "una banda dei sauri");
        assert.equal(t`a band of ${"scheletri"}`, "una banda degli scheletri");
        assert.equal(t`a band of ${"gnomi"}`, "una banda degli gnomi");
        assert.equal(tr(w`The gates of ${w`all the ${"felini"}##a people`}`), "Le porte dei felini", "one inside another");

        assert.equal(t`The gates of ${"the Realm"}`, "Le porte del Regno");
        assert.equal(t`The gates of ${"the Abyss"}`, "Le porte dell’Abisso");
        assert.equal(t`The gates of ${"the Orcs"}`, "Le porte dei Bruti");
        assert.equal(t`The gates of ${"Ashford"}`, "Le porte di Ashford", "a name has no article");
        assert.equal(t`The gates of ${"Ilford"}`, "Le porte di Ilford", "nor one that only begins so");
        assert.equal(t`To ${"the Realm"}`, "Al Regno");
        assert.equal(t`go to ${"the Rock"}`, "va’ allo Scoglio");
        assert.equal(t`In ${"the Gnomes"}`, "Negli Gnomi");
        assert.equal(t`In ${"the Abyss"}`, "Nell’Abisso");
        assert.equal(t`from ${"the Packs"}`, "viene dalle Mute");
        assert.equal(t`on ${"the Forge"}`, "è sulla Forgia");
        assert.equal(t`go to ${"Ashford"}`, "va’ ad Ashford");
        assert.equal(t`go to ${"Elmham"}`, "va’ a Elmham", "another vowel's left");
        assert.equal(t`${"Ada"} and ${"Edda"}##two`, "Ada ed Edda");
        assert.equal(t`${"Ada"} and ${"Olaf"}##two`, "Ada e Olaf");
        assert.ok(!/[\uE000-\uF8FF]/.test(t`The gates of ${"Calbury"}`), "no mark of the slot's is left");
    });

    test("German runs \"in dem\" together only where a slot begins, and its nouns keep their capitals wherever the code sets words small", () => {
        setWords("de", { "In {0}": "In {0}", "To {0}": "Zu {0}", "the Pit": "dem Schlund", "the forge": "der Schmiede", "Giant rat": "Riesenratte", "{0} flees": "{0} flieht", "Stay in {0}": "Bleib in dem Turm von {0}" });

        assert.equal(t`In ${"the Pit"}`, "Im Schlund");
        assert.equal(t`To ${"the Pit"}`, "Zum Schlund");
        assert.equal(t`To ${"the forge"}`, "Zur Schmiede");
        assert.equal(t`Stay in ${"the Pit"}`, "Bleib in dem Turm vom Schlund", "its own \"in dem\" is left");
        assert.equal(t`${"giant rat"} flees`, "Riesenratte flieht", "set small by the core, said as German has it");
        assert.equal(lower(tr("Giant rat")), "Riesenratte");
        assert.equal(lowerFirst("Die Rüstkammer steht dir offen"), "Die Rüstkammer steht dir offen");

        setWords("fr", { "Giant rat": "Rat géant", "{0} flees": "{0} s’enfuit" });
        assert.equal(t`${"giant rat"} flees`, "rat géant s’enfuit");
        assert.equal(lower(tr("Giant rat")), "rat géant");

        setWords();
        assert.equal(lower("Giant rat"), "giant rat");
        assert.equal(lowerFirst("The Armoury"), "the Armoury");
        assert.equal(lower(undefined), undefined);
    });

    test("Korean's particles are chosen by the word before them: by its last letter, a number as it's read, a name in Latin letters as it's most often written", () => {
        const KO = { "Take {0}": "{0}을(를) 챙겨요.", "{0} comes": "{0}이(가) 와요.", "It's {0}": "{0}(이)다", "To {0}": "{0}(으)로", "{0} and {1}": "{0}과(와) {1}", "As for {0}": "‘{0}’은(는)", "<0>{0}</0> it is": "<0>{0}</0>은(는)", sword: "검", axe: "도끼", water: "물" };

        setWords("ko", KO);

        const said = [
            [t`Take ${"sword"}`, "검을 챙겨요."], [t`Take ${"axe"}`, "도끼를 챙겨요."],
            [t`${"sword"} comes`, "검이 와요."], [t`${"axe"} comes`, "도끼가 와요."],
            [t`It's ${"sword"}`, "검이다"], [t`It's ${"axe"}`, "도끼다"],
            [t`To ${"sword"}`, "검으로"], [t`To ${"axe"}`, "도끼로"], [t`To ${"water"}`, "물로"],
            [t`${"water"} and ${"axe"}`, "물과 도끼"], [t`${"axe"} and ${"water"}`, "도끼와 물"],
            [t`As for ${"sword"}`, "‘검’은"], [t`As for ${"axe"}`, "‘도끼’는"], [t`<0>${"sword"}</0> it is`, "<0>검</0>은"],
            [t`Take ${"E"}`, "E를 챙겨요."], [t`Take ${"M"}`, "M을 챙겨요."], [t`To ${3}`, "3으로"], [t`To ${1}`, "1로"], [t`To ${2}`, "2로"], [t`To ${10}`, "10으로"], [t`To ${"120 m"}`, "120 m로"], [t`To ${"12%"}`, "12%로"],
            [t`Take ${"Calbury"}`, "Calbury를 챙겨요."], [t`Take ${"Tamsin"}`, "Tamsin을 챙겨요."], [t`To ${"Kendal"}`, "Kendal로"], [t`Take ${"Kendal"}`, "Kendal을 챙겨요."], [t`Take ${"Ashford"}`, "Ashford를 챙겨요."], [t`${"Deeping"} comes`, "Deeping이 와요."],
        ];

        for (const [is, asked] of said) {
            assert.equal(is, asked);
        }
    });

    test("a line with named places, filled: English always; tr says the line in the language and fills it with the same, each said so too", () => {
        assert.equal(filled("Well met, {player}. {name} keeps {place}; ask {other}.", { player: "Fen", name: "Ada", place: "the forge" }), "Well met, Fen. Ada keeps the forge; ask {other}.");

        setWords("es", { "Well met, {player}. {name} keeps {place}.": "Bienhallado, {player}. {place} es cosa de {name}.", "the forge": "la forja" });

        const line = filled("Well met, {player}. {name} keeps {place}.", { player: "Fen", name: "Ada", place: "the forge" });

        assert.equal(line, "Well met, Fen. Ada keeps the forge.");
        assert.equal(tr(line), "Bienhallado, Fen. la forja es cosa de Ada.");
        assert.equal(tr(filled("Not listed, {player}: {place}.", { player: "Fen", place: "the forge" })), "Not listed, Fen: la forja.");

        // (A line with nothing to fill is its own key; and one filled once can be filled again)
        setWords("es", { "Well met.": "Bienhallado.", "Go {way} to {place}, {player}.": "Ve hacia {way} hasta {place}, {player}.", north: "el norte", "the forge": "la forja", "On {title}: ask {name}.": "Sobre {title}: pregunta a {name}.", "The Lost Bell": "La campana perdida" });
        assert.equal(tr(filled("Well met.", { player: "Fen" })), "Bienhallado.");
        assert.equal(tr(filled("Not listed, {other}.", {})), "Not listed, {other}.");

        const once = filled("Go {way} to {place}, {player}.", { way: "north", place: "the forge" });

        assert.equal(once, "Go north to the forge, {player}.");
        assert.equal(tr(filled(once, { player: "Fen" })), "Ve hacia el norte hasta la forja, Fen.");

        const titled = filled("On {title}: ask {name}.", { title: "The Lost Bell" });

        assert.equal(tr(filled(filled(titled, { way: "north" }), { name: "Ada" })), "Sobre La campana perdida: pregunta a Ada.", "one filled with nothing of its own between is kept as it was");
    });

    test("words with no slot are their own key: w keeps nothing for them, so a table of a thousand names lets nothing else go", () => {
        setWords("es", { "Giant rat": "Rata gigante" });

        const first = w`first ${1}`;

        for (let at = 0; at < REMEMBERED * 3; at++) {
            w`Giant rat`;
        }

        assert.equal(known(first), true);
        assert.equal(tr(w`Giant rat`), "Rata gigante");
    });

    test("a sentence that reaches here as plain English (kept in a save, sent by another's game) is said by the sentence it fits, its slots read back out and said in their turn", () => {
        setWords("es", {
            "Carry this letter to {0}. It's sealed: see it stays that way.": "Lleva esta carta a {0}. Va sellada: que siga así.",
            "the reeve at {0}'s town hall": "el regidor del ayuntamiento de {0}",
            "The {0} have declared war on the {1}.": "Los {0} han declarado la guerra a los {1}.",
            Orcs: "orcos",
            "Well met, {player}. {name} keeps the forge.": "Bienhallado, {player}. La forja es cosa de {name}.",
            "{0} gold": "{0} de oro",
            "{0} {1}##sentence, sentence": "{0} {1}",
        });

        assert.equal(tr("Carry this letter to the reeve at Ashford's town hall. It's sealed: see it stays that way."), "Lleva esta carta al regidor del ayuntamiento de Ashford. Va sellada: que siga así.", "(and Spanish's \"a el\" run together)");
        assert.equal(tr("The Orcs have declared war on the Humans."), "Los orcos han declarado la guerra a los Humans.");
        assert.equal(tr("Well met, Fen. Ada keeps the forge."), "Bienhallado, Fen. La forja es cosa de Ada.");
        assert.equal(t`Told: ${"The Orcs have declared war on the Elves."}`, "Told: Los orcos han declarado la guerra a los Elves.");

        // (Too few words of its own to be told by, a word alone, a name: left)
        assert.equal(tr("20 gold"), "20 gold");
        assert.equal(tr("Mary Gold"), "Mary Gold");
        assert.equal(tr("Ashford"), "Ashford");
        assert.equal(tr("Nothing the language lists fits this one."), "Nothing the language lists fits this one.");
    });

    test("things listed: \"a, b and c\" in English; as the language lists them otherwise, each thing's own words said so; listOf English always, for tr", () => {
        assert.equal(listed([]), "");
        assert.equal(listed(["Ada"]), "Ada");
        assert.equal(listed(["Ada", "Bram"]), "Ada and Bram");
        assert.equal(listOf(new Set(["Ada", "Bram", "Cole"])), "Ada, Bram and Cole");

        setWords("es", { wolves: "lobos", "Seen: {0}": "Vistos: {0}" });
        assert.equal(listed(["wolves", "Bram", "Cole"]), "lobos, Bram y Cole");

        const list = listOf(["wolves", "Bram"]);

        assert.equal(list, "wolves and Bram");
        assert.equal(tr(list), "lobos y Bram");
        assert.equal(t`Seen: ${list}`, "Vistos: lobos y Bram");

        setWords("ja", {});
        assert.equal(listed(["A", "B", "C"]), "A、B、C");

        setWords(MARKED, {});
        assert.equal(listed(["A", "B", "C"]), `${MARKS[0]}A, B and C${MARKS[1]}`);
    });

    test("w's sentences are let go, oldest first, past twice what's remembered", () => {
        setWords("es", {});

        const first = w`first ${0}`;

        for (let at = 0; at < REMEMBERED * 2; at++) {
            w`one of many ${at}`;
        }

        assert.equal(known(first), false);
        assert.equal(known(`one of many ${REMEMBERED * 2 - 1}`), true);
        assert.equal(known(`one of many ${REMEMBERED + 5}`), true);
    });

    test("another language read forgets what the last was told", () => {
        setWords("es", { Yes: "Sí" });

        const kept = w`kept ${1}`;

        setWords("ja", { Yes: "はい" });
        assert.equal(tr("Yes"), "はい");
        assert.equal(known(kept), false);
        setWords();
        assert.equal(tr("Yes"), "Yes");
    });

    test("the core never says anything in the player's language: nothing in client/js/core uses t, so what a host makes is the same for every player", async () => {
        const core = new URL("../client/js/core/", import.meta.url);

        for (const name of await readdir(core, { recursive: true })) {
            if (name.endsWith(".js") && name !== "words.js") {
                const source = await readFile(new URL(name, core), "utf8");
                const imported = /import\s*\{([^}]*)\}\s*from\s*"[./]*\/words\.js"/.exec(source)?.[1] ?? "";

                assert.ok(!/(^|[\s,])(t|tr|setWords)([\s,]|$)/.test(imported), `client/js/core/${name} imports t, tr or setWords`);
            }
        }
    });
});

describe("The page's own words found (app/pagewords.js)", () => {
    const keysOf = (html) => pageKeys(readPage(html));

    test("a run of words is a key, its white space one space; nothing's a key twice", () => {
        assert.deepEqual(keysOf("<body><p>  New\n   character </p><button>Continue</button><p>New character</p></body>"), ["New character", "Continue"]);
        assert.equal(plain("  a \n b  "), "a b");
    });

    test("an element with words and only inline elements in it is one sentence, its elements numbered as they're come to", () => {
        assert.deepEqual(keysOf("<li><strong>Your saves are kept.</strong> In a tab, your <span id=\"d\">iPhone</span> deletes them<br>at once</li>"), ["<0>Your saves are kept.</0> In a tab, your <1>iPhone</1> deletes them<2/>at once"]);
        assert.deepEqual(keysOf("<p>Hold <kbd>Shift</kbd><span> (<b>or</b> the stick)</span></p>"), ["Hold <0>Shift</0><1> (<2>or</2> the stick)</1>"]);
    });

    test("with anything else in it, each run of its words is its own; and what has no words of its own is looked into", () => {
        assert.deepEqual(keysOf("<p>Choose one: <button>This</button> or <button>That</button></p>"), ["Choose one:", "This", "or", "That"]);
        assert.deepEqual(keysOf("<label><input type=\"checkbox\"><span class=\"track\"></span><span>Debug mode</span></label>"), ["Debug mode"]);
    });

    test("an element's own words are told apart from the same words meant otherwise by its data-meant", () => {
        assert.deepEqual(keysOf("<h3 data-meant=\"of the keyboard\">Keys</h3><h3 data-meant=\"to a world\"> Keys </h3><h3>Keys</h3>"), ["Keys##of the keyboard", "Keys##to a world", "Keys"]);
        assert.deepEqual(keysOf("<div data-meant=\"a\"><p>Keys</p><p title=\"Keys\">See <b>Keys</b></p></div>"), ["Keys", "See <0>Keys</0>"]);
    });

    test("what's said of an element is found too, a sentence's own elements' as well", () => {
        const units = pageUnits(readPage("<button title=\"Spellbook (B)\" aria-label=\"Spellbook\"><img alt=\"A book\"></button><input placeholder=\"Wolves' den\"><p>See <a title=\"The rules\">the rules</a></p>"));

        assert.deepEqual(units.map(({ kind, name, key }) => [kind, name ?? "", key]), [
            ["attribute", "title", "Spellbook (B)"],
            ["attribute", "aria-label", "Spellbook"],
            ["attribute", "alt", "A book"],
            ["attribute", "placeholder", "Wolves' den"],
            ["sentence", "", "See <0>the rules</0>"],
            ["attribute", "title", "The rules"],
        ]);
        assert.deepEqual([...ATTRIBUTES], ["title", "aria-label", "placeholder", "alt"]);
        assert.ok(INLINE.includes("strong") && !INLINE.includes("button"));
    });

    test("scripts, styles and what's marked translate=\"no\" are left; a template's words are found", () => {
        assert.deepEqual(keysOf("<h1 translate=\"no\">Pellagos</h1><script>const a = \"<p>No</p>\";</script><style>p { color: red }</style><template><h3>Which way?</h3></template><p>By <span translate=\"no\">Fen</span> and others</p>"), ["Which way?", "By", "and others"]);
    });

    test("the page's reading closes what a browser would: a list's items, a paragraph at a block, and what's never closed", () => {
        assert.deepEqual(keysOf("<ul><li>One<li>Two <b>bold</b><ul><li>Inner</ul><li>Three</ul><p>A<p>B<div>C</div>&amp; D &#8230; &hellip;"), ["One", "Two", "bold", "Inner", "Three", "A", "B", "C", "& D … …"]);
        assert.throws(() => readPage("<p>&bogus;</p>"), /entity/);
    });

    test("a sentence as a language says it is read back into words and numbered elements, or not at all if it's not written as one", () => {
        assert.deepEqual(readSentence("ブラウザでは<1>iPhone</1>が消します。<0>保存は残ります。</0><2/>"), ["ブラウザでは", { at: 1, children: ["iPhone"] }, "が消します。", { at: 0, children: ["保存は残ります。"] }, { at: 2, children: [] }]);
        assert.deepEqual(readSentence("<0>a <1>b</1></0>"), [{ at: 0, children: ["a ", { at: 1, children: ["b"] }] }]);
        assert.equal(readSentence("<0>never closed"), null);
        assert.equal(readSentence("closed </0> only"), null);
        assert.equal(readSentence("<0>crossed <1></0></1>"), null);
        assert.deepEqual(numbered("<1>b</1> then <0/>"), [0, 1]);
    });
});

describe("The code's words found (scripts/words.js)", () => {
    test("every t and w template is a key, its slots numbered; other templates and other tags aren't", () => {
        assert.deepEqual(codeKeys("const a = t`Sells for ${price} gold${count > 1 ? t` each` : \"\"}`; const b = w`The ${x}'s ${y}`; const c = `plain ${a}`; const d = html`<p>${b}</p>`; const e = hud.t`no`; const f = t`Line\\none`;"), ["Sells for {0} gold{1}", " each", "The {0}'s {1}", "Line\none"]);
        assert.deepEqual([...TAGS], ["t", "w"]);
    });

    test("English set where a player reads it without t is found: a property, an attribute, a message, either side of a choice; not what's worded, markup, a class or a measure", () => {
        const found = (source) => bareWords(source).map(({ text }) => text);

        assert.deepEqual(found("a.textContent = \"Sold out\";"), ["Sold out"]);
        assert.deepEqual(found("a.title = ready ? \"Go in\" : t`Wait`;"), ["Go in"]);
        assert.deepEqual(found("a.setAttribute(\"aria-label\", `Take ${name}`);"), ["Take {0}"]);
        assert.deepEqual(found("this.hud.message(name ?? \"Nobody\", 3);"), ["Nobody"]);
        assert.deepEqual(found("row.append(element(\"p\", \"note\", \"None left\"), \"More\");"), ["More", "None left"]);
        assert.deepEqual(found("panel.show({ label: \"Sold out\", kind: \"sold out\", about: t`None` });"), ["Sold out"]);
        assert.deepEqual(found("a.textContent = t`Sold out`; b.textContent = tr(name); c.setAttribute(\"class\", \"sold out\"); d.textContent = `${n} km`; e.innerHTML = `<svg class=\"shape round\">${x}</svg>`; f.kind = \"sold out\"; element(\"p\", \"note\", t`None`); g.textContent = \"×\";"), []);
    });

    test("the page's code shows no English that isn't worded, so whatever's new is said in every language (npm run words -- --bare); and what's let be English is still there", async () => {
        assert.deepEqual(await gameBareWords(), {}, "word it with t (docs/LANGUAGES.md), then say it in every language");

        for (const [file, words] of Object.entries(ENGLISH_ONLY.words)) {
            const there = bareWords(await readFile(new URL(`../client/${file}`, import.meta.url), "utf8")).map(({ text }) => text);

            for (const each of words) {
                assert.ok(there.includes(each), `${file} no longer says "${each}": take it out of ENGLISH_ONLY`);
            }
        }
    });

    test("how a language says a key is wrong if it says nothing, its slots aren't the key's, or its numbered elements aren't", () => {
        assert.equal(wrongWith("Sells for {0} gold", "{0}ゴールドで売れる"), null);
        assert.equal(wrongWith("<0>Hold</0> {0} and {1}", "{1}と{0}を<0>長押し</0>"), null);
        assert.match(wrongWith("Sells for {0} gold", "売れる"), /slots/);
        assert.match(wrongWith("{0} and {0}", "{0}"), /slots/);
        assert.match(wrongWith("<0>Hold</0> it", "長押し"), /elements/);
        assert.match(wrongWith("Yes", "  "), /nothing/);
        assert.equal(wrongWith("Lv ##before a level", "Nv "), null);
        assert.match(wrongWith("Lv ##before a level", "Nv"), /space/);
    });
});

describe("Every language (client/js/i18n)", () => {
    test("names itself, and has its files, which the page names where it reads them: by name, no part of what everyone downloads", async () => {
        const files = await languageFiles();
        const page = await readFile(new URL("../client/index.html", import.meta.url), "utf8");

        assert.deepEqual(Object.keys(LANGUAGES), ["en", "ja", "es", "zh-Hans", "ko", "de", "fr", "pt-BR", "it", "zh-Hant", "id"], "in the order they're offered, from the left");
        assert.deepEqual(Object.keys(files), [...others].sort(), "a folder of files for each but English");
        assert.ok(Object.values(files).every((each) => each.length > 0));
        assert.ok(page.includes(await languagesLine()), "npm run build:manifest");
        assert.ok(!(await languagesLine()).includes("?h="));
        assert.ok(MANIFEST.every(({ files: listed }) => listed.every(([file]) => !file.startsWith("js/i18n/"))), "not in the manifest");
        assert.ok(page.indexOf("const LANGUAGE_FILES") < page.indexOf("<script type=\"module\""), "read before any module");
        assert.equal(languageFor("ja"), "ja");
        assert.equal(languageFor(""), "en");
        assert.equal(languageFor("tlh"), "en");
        assert.equal(languageFor(MARKED), "en", "the marked language is never a setting's");
        assert.equal(SETTINGS_DEFAULTS.language, "");
        assert.equal(addressWithout("https://pellagos.example/play/?lang=ja&seed=4#x"), "https://pellagos.example/play/?seed=4#x");
    });

    test("has its flag for the title's choice (app/flags.js), drawn here from plain shapes within its box; a language with none is its code in a box", () => {
        // (A document that makes elements and nothing more: what flagOf asks of one)
        const element = (name, space = null) => ({ name, space, attributes: {}, children: [], className: "", textContent: "", setAttribute(key, value) { this.attributes[key] = value; }, append(child) { this.children.push(child); } });
        const doc = { createElement: (name) => element(name), createElementNS: (space, name) => element(name, space) };

        for (const code of Object.keys(LANGUAGES)) {
            assert.ok(hasFlag(code), `${code}: its flag, in app/flags.js`);

            const flag = flagOf(code, doc);

            assert.equal(flag.name, "svg", code);
            assert.equal(flag.space, "http://www.w3.org/2000/svg", code);
            assert.equal(flag.attributes.class, "flag", code);
            assert.equal(flag.attributes.viewBox, `0 0 ${FLAG_SIZE.width} ${FLAG_SIZE.height}`, code);
            assert.equal(flag.attributes["aria-hidden"], "true", "a picture: its button says what it is");
            assert.ok(flag.children.length > 0, code);

            // Its field first, filling the box; shapes only, nothing fetched, no words
            assert.deepEqual([flag.children[0].name, flag.children[0].attributes.width, flag.children[0].attributes.height], ["rect", String(FLAG_SIZE.width), String(FLAG_SIZE.height)], code);
            assert.ok(flag.children.every((shape) => ["rect", "path", "circle"].includes(shape.name) && !("href" in shape.attributes) && !("style" in shape.attributes)), code);
        }

        assert.ok(!hasFlag("tlh"));
        assert.ok(!hasFlag("constructor"));

        const none = flagOf("tlh", doc);

        assert.deepEqual([none.name, none.className, none.textContent, none.attributes["aria-hidden"]], ["span", "flag flag-code", "tlh", "true"]);
    });

    test("a row of more than fits (app/carousel.js) has more past the edges it does, a pixel's rounding aside", () => {
        assert.deepEqual(beyond({ scrollLeft: 0, scrollWidth: 320, clientWidth: 270 }), { before: false, after: true });
        assert.deepEqual(beyond({ scrollLeft: 20, scrollWidth: 320, clientWidth: 270 }), { before: true, after: true });
        assert.deepEqual(beyond({ scrollLeft: 49.4, scrollWidth: 320, clientWidth: 270 }), { before: true, after: false });
        assert.deepEqual(beyond({ scrollLeft: 0, scrollWidth: 320, clientWidth: 320 }), { before: false, after: false });

        // It slides towards what's after it to show there's more, or before it at its end; not at all with neither
        assert.equal(nudgeOf({ before: false, after: true }), -NUDGE.by);
        assert.equal(nudgeOf({ before: true, after: true }), -NUDGE.by);
        assert.equal(nudgeOf({ before: true, after: false }), NUDGE.by);
        assert.equal(nudgeOf({ before: false, after: false }), 0);
    });

    test("the game's keys are found in its page and its code, and not in what a player never reads", async () => {
        const keys = await gameKeys();

        assert.deepEqual(Object.keys(keys).filter((file) => file.endsWith(".html")), [...PAGES]);
        assert.deepEqual([...PAGES], ["index.html", "privacy.html", "rules.html"]);
        assert.ok(keys["privacy.html"].length > 40 && keys["rules.html"].length > 15);
        assert.ok(keys["index.html"].length > 400);
        assert.ok(CODE.includes("js/core") && CODE.includes("js/main.js"));
        assert.ok(NOT_WORDED.every((file) => !Object.hasOwn(keys, file)));
    });

    test("the privacy and rules pages read their language as the game's page does, before their module, and only its file of their words: which says all they and their module do", async () => {
        const files = await languageFiles();
        const keys = await gameKeys();
        const theirs = [...new Set(["privacy.html", "rules.html", "js/app/policy-page.js"].flatMap((file) => keys[file]))];
        const line = await policyLine();

        assert.equal(line, `const POLICY_FILES = ${JSON.stringify(Object.fromEntries([...others].sort().map((code) => [code, [`js/i18n/${code}/policy.js`]])))};`);
        assert.ok(others.every((code) => files[code].includes(`js/i18n/${code}/policy.js`)), "the game's page reads it too: the rules a player agrees to are said there (main.js PUBLIC_RULES)");
        assert.deepEqual((await policyPages()).map(([name]) => name), ["privacy.html", "rules.html"]);

        for (const [name, built] of await policyPages()) {
            const page = await readFile(new URL(`../client/${name}`, import.meta.url), "utf8");

            assert.equal(page, built, `${name}: npm run build:manifest`);
            assert.ok(page.includes(line), name);
            assert.ok(page.indexOf("const POLICY_FILES") < page.indexOf("<script type=\"module\" src=\"js/app/policy-page.js\">"), "read before the page's module");
            assert.match(page, /chosen \?\?= JSON\.parse\(localStorage\.getItem\("pellagos\.settings"\) \?\? "\{\}"\)\?\.language;/, "the setting the game keeps");
        }

        for (const code of others) {
            const before = [globalThis.PELLAGOS_WORDS, globalThis.PELLAGOS_LANGUAGE];

            try {
                globalThis.PELLAGOS_WORDS = {};
                await import(`${new URL(`../client/js/i18n/${code}/policy.js`, import.meta.url).href}?theirs=${code}`);
                assert.deepEqual(Object.keys(globalThis.PELLAGOS_WORDS).sort(), [...theirs].sort(), `${code}: policy.js says the pages' keys, and nothing else`);
            } finally {
                [globalThis.PELLAGOS_WORDS, globalThis.PELLAGOS_LANGUAGE] = before;
            }
        }

        const module = await readFile(new URL("../client/js/app/policy-page.js", import.meta.url), "utf8");

        assert.ok(module.indexOf("wordPage();") > 0 && module.indexOf("wordPage();") < module.indexOf("document.querySelector(\"#contact\")"), "said before the page is read");
    });

    test("a link from one of the game's pages to another keeps the language that came by the address; any other link, or none asked, is left", () => {
        assert.deepEqual([...WORDED_PAGES], ["./", "privacy.html", "rules.html"]);
        assert.equal(languageLink("rules.html", "https://pellagos.example/play/privacy.html?lang=ja"), "rules.html?lang=ja");
        assert.equal(languageLink("./", "https://pellagos.example/play/rules.html?lang=es"), "./?lang=es");
        assert.equal(languageLink("privacy.html", "https://pellagos.example/play/?seed=4&lang=xx"), "privacy.html?lang=xx");
        assert.equal(languageLink("privacy.html", "https://pellagos.example/play/"), "privacy.html", "the setting's language needs nothing said");
        assert.equal(languageLink("https://db-ip.com", "https://pellagos.example/play/?lang=ja"), "https://db-ip.com");
        assert.equal(languageLink("sound-studio.html", "https://pellagos.example/play/?lang=ja"), "sound-studio.html");
    });

    for (const code of others) {
        test(`${LANGUAGES[code]} says every key the game has, each with the key's slots and elements, and nothing the game no longer says (npm run words)`, async () => {
            const { missing, wrong, gone } = await heldTo(code);

            assert.deepEqual(missing, {}, `${Object.values(missing).flat().length} keys to say: npm run words -- --missing ${code}`);
            assert.deepEqual(wrong, []);
            assert.deepEqual(gone, []);
            assert.ok(Object.keys(await wordsOf(code)).length > 400);
        });
    }
});

test("words told apart with no slot are kept for good: a table made once is said rightly however much is made after it", () => {
    setWords("es", { "Oak##a tavern's sign": "Roble", "{0} gold": "{0} de oro" });

    try {
        const sign = w`Oak##a tavern's sign`;

        for (let at = 0; at < REMEMBERED * 3; at++) {
            w`${at} gold`;
        }

        assert.equal(sign, "Oak");
        assert.equal(tr(sign), "Roble");
    } finally {
        setWords("en", null);
    }
});

test("a short name told apart by what it means is still said when it comes back as plain English: a tavern's sign from a save", () => {
    setWords("es", { "The Red {0}##a tavern's name": "{0} Escarlata", "Lantern": "Farol", "{0} gold": "{0} de oro" });

    try {
        assert.equal(tr("The Red Lantern"), "Farol Escarlata");
        // (One with as few words of its own and nothing to say what it means isn't tried)
        assert.equal(tr("Seven gold"), "Seven gold");
    } finally {
        setWords("en", null);
    }
});

describe("What someone is, said of a woman (app/titles.js), and ids that have words of their own", () => {
    test("in English a title's the same whoever holds it; a language says a woman's by its own key, a man's and one it says the same of anyone as tr says them", async () => {
        const { saidOf, WOMANS } = await import("../client/js/app/titles.js");

        assert.equal(saidOf("Blacksmith", "f"), "Blacksmith");
        assert.equal(saidOf("Blacksmith", "m"), "Blacksmith");

        setWords("es", { "Blacksmith": "Herrero", "Blacksmith##a woman": "Herrera", "Sentry": "Centinela", "Lady of {0}": "Señora de {0}" });

        assert.equal(saidOf("Blacksmith", "f"), "Herrera");
        assert.equal(saidOf("Blacksmith", "m"), "Herrero");
        assert.equal(saidOf("Blacksmith"), "Herrero");
        // (One the language says the same of anyone has no key of a woman's)
        assert.equal(Object.hasOwn(WOMANS, "Sentry"), false);
        assert.equal(saidOf("Sentry", "f"), "Centinela");
        // (A title the core made with a name in it is said as tr says it: it was told apart there)
        assert.equal(saidOf(w`Lady of ${"Calbury"}`, "f"), "Señora de Calbury");
        assert.equal(saidOf("", "f"), "");
        assert.equal(saidOf(null, "f"), null);

        // (Marked, to find what isn't worded: a woman's is marked as any other)
        setWords(MARKED, {});
        assert.equal(saidOf("Blacksmith", "f"), `${MARKS[0]}Blacksmith${MARKS[1]}`);
    });

    test("every title said otherwise of a woman is one the game has, keyed as it with `##a woman`; some language says each otherwise than a man's, and Japanese, Chinese, Korean and Indonesian say it as they do of anyone", async () => {
        const { WOMANS } = await import("../client/js/app/titles.js");
        const keys = new Set(Object.values(await gameKeys()).flat());
        const said = Object.fromEntries(await Promise.all(others.map(async (code) => [code, await wordsOf(code)])));
        const apart = (code, title) => said[code][`${title}##a woman`] !== said[code][title];

        assert.ok(Object.keys(WOMANS).length >= 45);

        for (const [title, womans] of Object.entries(WOMANS)) {
            assert.ok(keys.has(title), `"${title}" isn't a title the game has`);
            assert.ok(keys.has(`${title}##a woman`), `"${title}" has no key of a woman's`);
            assert.equal(womans(), title);
            assert.ok(["es", "de", "fr", "pt-BR", "it"].some((code) => apart(code, title)), `every language says "${title}" the same of a woman: it needn't be in WOMANS`);

            for (const code of ["ja", "zh-Hans", "ko", "zh-Hant", "id"]) {
                assert.ok(!apart(code, title), `${code} says "${title}" otherwise of a woman`);
            }
        }

        // (Those each must tell apart; a merchant's, German, French and Portuguese: docs/LANGUAGES.md has why not Spanish, and Italian's "mercante" is either)
        for (const code of ["es", "de", "fr", "pt-BR", "it"]) {
            for (const title of ["Blacksmith", "Priest", "Villager", "warrior", ...(["es", "it"].includes(code) ? [] : ["Merchant"])]) {
                assert.ok(apart(code, title), `${code} says "${title}" the same of a woman`);
            }

            setWords(code, said[code]);

            for (const [title, womans] of Object.entries(WOMANS)) {
                assert.equal(womans(), said[code][`${title}##a woman`]);
            }
        }
    });

    test("a hired adventurer's calling is an id with words of its own: every calling there is has them, and a woman's", async () => {
        const { HIRES } = await import("../client/js/core/host.js");
        const { CALLING_WORDS } = await import("../client/js/core/followers.js");
        const { saidOf, WOMANS } = await import("../client/js/app/titles.js");

        assert.deepEqual(Object.keys(CALLING_WORDS).sort(), Object.keys(HIRES).sort());

        for (const [id, words] of Object.entries(CALLING_WORDS)) {
            assert.ok(Object.hasOwn(WOMANS, words), `${id} has no words of a woman's`);
        }

        for (const code of others) {
            const words = await wordsOf(code);

            setWords(code, words);

            for (const said of Object.values(CALLING_WORDS)) {
                // (French's word for a mage is English's: "mage", a man's or a woman's)
                if (code === "fr" && said === "mage") {
                    assert.equal(tr(said), "mage");
                    assert.equal(t`Hired ${saidOf(said, "f")}`.includes("Hired"), false);

                    continue;
                }

                assert.notEqual(tr(said), said, `${code} says a ${said} in English`);
                assert.notEqual(saidOf(said, "f"), said);
                // (In its sentence: the party's panel's, app/partypanel.js memberKind)
                assert.ok(!t`Hired ${saidOf(said, "f")}`.includes(said));
            }
        }

        setWords("es", await wordsOf("es"));
        assert.equal(saidOf(CALLING_WORDS.warrior, "f"), "guerrera");
        assert.equal(saidOf(CALLING_WORDS.warrior, "m"), "guerrero");
        assert.equal(t`Hired ${saidOf(CALLING_WORDS.mage, "f")}`, "Mercenario: maga");
    });

    test("every colour the character maker offers has its name, told apart by what it's the colour of; and every part a player can have in a world its words", async () => {
        const { HAIR_COLOURS } = await import("../client/js/characters/skin.js");
        const { HUMAN_TONES, IRIS_COLOURS } = await import("../client/js/app/heroes.js");
        const { ROLES } = await import("../server/access/world.js");
        const keys = (await gameKeys())["js/app/creator.js"];
        const named = (name) => name[0].toUpperCase() + name.slice(1).replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);

        for (const [colours, of] of [[HUMAN_TONES, "skin"], [IRIS_COLOURS, "eyes"], [HAIR_COLOURS, "hair"]]) {
            for (const name of Object.keys(colours)) {
                assert.ok(keys.includes(`${named(name)}##a colour of ${of}`), `the ${of}'s "${name}" has no name in app/creator.js`);
            }
        }

        assert.equal(named("darkBrown"), "Dark brown");
        assert.ok(keys.includes("Shade {0}"));

        // (A colour's name is never the same words meant otherwise: "Light" the spell, "Black" a dungeon's)
        for (const code of others) {
            const words = await wordsOf(code);

            assert.notEqual(words["Light##a colour of skin"], words.Light);
            assert.notEqual(words["Black##a colour of hair"], words.Black);
            assert.notEqual(words["Rose##a colour of hair"], undefined);
        }

        // (The loading screen's list: the manifest's groups, app/loadwords.js, English as it has them)
        const { MANIFEST } = await import("../client/js/app/manifest.js");
        const { GROUP_DETAILS, GROUP_LABELS } = await import("../client/js/app/loadwords.js");

        assert.deepEqual(GROUP_LABELS, Object.fromEntries(MANIFEST.map(({ id, label }) => [id, label])));

        for (const [id, detail] of Object.entries(GROUP_DETAILS)) {
            assert.equal(detail, MANIFEST.find((group) => group.id === id)?.detail, id);
        }

        // (Each creature's attacks in the bestiary, app/attacknames.js)
        const { CREATURES } = await import("../client/js/core/creatures.js");
        const { NATURAL, WEAPONS } = await import("../client/js/core/weapons.js");
        const { ATTACK_NAMES } = await import("../client/js/app/attacknames.js");
        const attacks = Object.values(CREATURES).flatMap(({ weapon }) => (NATURAL[weapon] ?? WEAPONS[weapon])?.attacks ?? []).flatMap((attack) => attack.either ?? [attack]);

        assert.deepEqual(Object.keys(ATTACK_NAMES).sort(), [...new Set(attacks.map(({ id, kind }) => id ?? kind))].sort());

        // (A force on the battle map, app/battlemap.js: every kind the war raises)
        const map = await readFile(new URL("../client/js/app/battlemap.js", import.meta.url), "utf8");
        const war = await readFile(new URL("../client/js/core/war/war.js", import.meta.url), "utf8");
        const forces = /const FORCES = Object\.freeze\(\{([^}]+)\}\);/.exec(map)?.[1] ?? "";
        const raised = [...new Set([...war.matchAll(/id: `force-\$\{this\.nextForce\+\+\}`,[^}]*?kind: "(\w+)"/g)].map(([, kind]) => kind))];

        assert.ok(raised.length >= 6 && raised.includes("army") && raised.includes("expedition"), raised.join());

        for (const kind of raised) {
            assert.match(forces, new RegExp(`\\b${kind}: t\`[^\`]+\``), `a force's kind "${kind}" has no words in app/battlemap.js FORCES`);
        }

        // (How many of a thing, in Japanese: a counter after the number, and never つ, which
        // counts only to nine)
        const japanese = await wordsOf("ja");

        for (const key of ["{0} town and {1} works held.", "{0} towns and {1} works held."]) {
            assert.match(japanese[key], /\{0\}か所.*\{1\}か所/);
        }

        for (const [key, said] of Object.entries(japanese)) {
            assert.doesNotMatch(said, /\{\d\}つ/, `Japanese counts "${key}" with つ`);
        }

        const main = await readFile(new URL("../client/js/main.js", import.meta.url), "utf8");
        const parts = /const PART_WORDS = Object\.freeze\(\{([^}]+)\}\);/.exec(main)?.[1] ?? "";

        for (const role of ROLES) {
            assert.match(parts, new RegExp(`\\b${role}: t\`[^\`]+##a player's part in a world\``), `the part "${role}" has no words in main.js PART_WORDS`);
        }
    });
});
