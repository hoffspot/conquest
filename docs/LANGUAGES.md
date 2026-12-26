# The game in other languages

Pellagos is written in English, and can be read in Japanese, Spanish, Simplified Chinese, Korean,
German, French, Brazilian Portuguese, Italian, Traditional Chinese (as Taiwan says it) and
Indonesian. This is how that works, how to word new text so it can be said in every language, and how to add a language.

**The rule: nothing new is English alone.** Whatever a player will read, new or changed, is worded
as below and said in every one of `LANGUAGES` in the same pull request. `test/words.test.js`
holds the game to it both ways: a worded sentence some language lacks fails, and so does English
the page's code shows without wording it (`bareWords`, *Wording something new*).

**Where it's got to.** Every language is offered: a flag for each language at the top of the
title's card, and a choice of language in Game options (`client/js/app/language.js`
`LANGUAGES_OFFERED`), kept with the settings on the device;
`?lang=ja` (or `es`, `zh-Hans`, `ko`, `de`, `fr`, `pt-BR`, `it`, `zh-Hant`, `id`) reads one for this once. English stays what a new player's given: the
browser's language isn't followed. Everything a player reads is said in each: the page's own
words (`client/index.html`), the privacy and rules pages, what the page's code words as it runs
(`client/js/main.js`, `client/js/app`), what comes from the core (`client/js/core`: the names of
things and creatures, what's refused and why, the lore, talk, news and requests), the letters
drawn on signs and the map, and dates and numbers. Still English: names the world makes (places,
people, taverns' own proper names), what players type, the `<noscript>` line and the installed
app's description, the server's own page and the labs. The translations are the project's own and
haven't been read through by a native speaker of any of them: each language's `GLOSSARY.md`
is where its terms are settled.

## How it works

- **English is the key.** A language is a list of English sentences, each with how it's said:
  `client/js/i18n/<code>/*.js`. Nothing's named: the sentence as the game has it is what a
  language looks up. A sentence a language doesn't list is said in English.
- **The page reads its language before any of the game's code.** The page's first script
  (`client/index.html`) reads the setting (`language`, kept with the other settings on the
  device), or `?lang=` for this once, and reads that language's files there and then. So a
  language's words are there for anything worded as a module's read, and English reads nothing
  more than it did. Choosing another language starts the page again in it (from the title; a game
  under way plays on in the language it began in).
- **The title's flags** (`client/js/app/language.js` `flagLanguages`) are a button for each
  language in `LANGUAGES`, in its order from the left (English, what a new player's given, then
  Japanese, Spanish and the rest), at the top of the title's card, where they're seen without
  scrolling the card on a phone either way up. Where the card's too narrow for them all (a phone
  held upright), the row runs past its right edge, faded there, and is dragged
  along by a finger or a mouse (`client/js/app/carousel.js`, `.title-language`). To show there's
  more, it slides a little towards the rest and bounces back a moment after the title's seen, and
  once again if it's not been touched (`NUDGE`; never with less motion asked for). A drag presses
  nothing, and the one in use, and one the keyboard or a controller reaches, are brought into view. Each is named by the language's own name, never
  translated (its `aria-label`, and its `title`: what a mouse over it shows; a touch screen has no
  such thing, so the name's there for a screen reader), with its `lang`; the one in use is pressed
  (`aria-pressed`) and ringed. The flags are the game's own drawing, a few plain shapes each
  (`client/js/app/flags.js`): no flag emoji, which Windows doesn't draw, and nothing fetched.
  English's is the Union Flag: the game's English is British (colour, armour). A language with no
  flag there is shown by its code in a box. Game options keeps a plain list to choose from.
- **Only the language a player reads is downloaded.** A language's files are named in the page
  (`const LANGUAGE_FILES`, written by `npm run build:manifest`) and asked for by name each time
  the page starts in that language. They're no part of what everyone downloads before the game
  starts, nor of a release's kept files: the service worker keeps the copy it last had, for
  when there's no network (`client/sw.js`, `networkFirst`). A language's file a release behind
  only leaves the newest sentences in English till it's fetched again.
- **The page's own words** (`client/js/app/pagewords.js`, `client/js/app/language.js`
  `wordPage`) are found without marking anything: each run of words, each title, label, hint
  and picture's words, and each *sentence*, an element with words and only inline elements in
  it. A sentence's key numbers its elements, `<0>Your saves are kept.</0> In a browser tab, your
  <1>iPhone</1> deletes everything`, and a language says it with the same numbered elements
  wherever it wants them: the page's own elements are moved, never made again, so what a script
  holds of them still holds. `translate="no"` on an element leaves what's in it as it is (the
  game's name).
- **The code's words** (`client/js/core/words.js`):
  - ``t`Sells for ${price} gold` `` is said in the player's language, now. Its key is the
    sentence with its slots numbered, `Sells for {0} gold`; a language puts the slots where it
    wants them, `{0}ゴールドで売れる`. This is the page's way: `client/js/app` and `main.js`.
  - ``w`The ${people} have declared war` `` is English, always, and remembered: `tr()` of it,
    later, says it in the player's language, its slots' own words said so too. This is the
    core's way.
  - `listed(items)` lists things as the player's language does ("a, b and c"; "a, b y c";
    "a、b、c"), now; `listOf(items)` is the core's, English and remembered for `tr`.
  - **The same words, meant otherwise.** One English word can be two things in another
    language: "Key" is the map's key and a keyboard's. What follows `##` at a template's end
    tells them apart: ``t`Key##of the keyboard` `` is "Key" in English, and a key of its own,
    `Key##of the keyboard`, for a language. So too the joiners: `{0} {1}##distance, way` is
    "120 m north", and Japanese says it `{1}に{0}`. In the page, `data-meant="of the keyboard"`
    on an element does the same for its own run of words (`Keys##of the keyboard`). In the core,
    words with no slot can't be told apart (``w`Silver` `` is "Silver", whatever it's said of):
    where one's meant two ways, the less common is worded whole with what it's said of
    (``w`The Silver ${thing}##a tavern's name` ``; `core/lore/taverns.js`, `core/gear.js`
    `named`, `core/dungeons/themes.js` `whole`).
  - **A slot's words are found whatever their capitals.** Where the code sets a name in small
    letters to put it in a sentence ("the giant rat", from "Giant rat"), or begins one with a
    capital, the language's words for it as it was are found and set the same way.
  - **A sentence begun with a capital by the code is still found.** "The wolf flees.", from
    `` w`the ${name} flees.` `` begun with a capital afterwards, is found as it was made, and
    said begun with a capital (past a language's own opening marks: "¡Qué día!"). Where the page
    sets the case of something it's already said, it does so after `tr`, never before.
  - **What a language runs together once its slots are filled is run together** (`TIDIED`, by
    language): Spanish's "de el Foso" is "del Foso", "a el norte" is "al norte" (a name's own
    article, "de El Salvador", is left). French's "de le Royaume" is "du Royaume", "de Ashford"
    "d’Ashford"; German's "in dem Schlund" is "im Schlund"; Portuguese's "de o Reino" is "do Reino" and "a a
    Forja" "à Forja"; Italian's "di il Regno" is "del Regno", "a l’Abisso" "all’Abisso", and "a
    Ashford" "ad Ashford", and so many of anything, written "gli {0}", is "i felini" or "gli
    orchi" as its consonant asks, and "il {0}%" "l’8%" where the number's said with a vowel
    first. All but Spanish's only where a slot's own
    words begin (`SEAMED`), since "essaie de le trouver" is right as it is. **Korean's particles
    are chosen**: written both ways straight after a slot, `{0}을(를)`, `은(는)`, `이(가)`, `과(와)`,
    `(으)로`, `(이)`, they're said by what the slot's words end in ("검을", "도끼를"; a number as
    it's read; a name in Latin letters as it's most often written in Korean). Only what `t`, `tr` and `listed` say: never English,
    never what `w` makes.
  - `tr(text)` says a sentence made with `w`, or any whole sentence a language lists; a name, a
    number or words already said are left as they are.
- **Small letters are the language's to give.** German's nouns keep their capitals inside a
  sentence (`CAPITALS`), so the page's code never sets what it's said in small letters itself:
  `lower(tr(name))`, and `lowerFirst(text)` for a sentence that follows a colon, not
  `toLowerCase()`. (The core's own English may be: a slot's words are found whatever their
  capitals, above, and German's left as they are.)
- **Said of a woman** (`client/js/app/titles.js`). English has one word for a smith, whoever
  they are; Spanish, French, German, Portuguese and Italian have two. What someone is (a title, a part, a hired adventurer's calling) has
  no slot, so the core can't tell a woman's from a man's (above), and doesn't say it anyway: the
  page does, and where it shows it of one person it knows who (`sex`, "f" or "m": the folk's,
  `core/insides.js` and `core/townsfolk.js`; a wayfarer's and a hired adventurer's,
  `core/host.js`). There it says it with `saidOf(title, sex)`: a woman's by a key of its own,
  `Blacksmith##a woman`, for each title in `WOMANS`; anything else as `tr` says it. Only a title
  some language says otherwise of a woman need be in `WOMANS` (not "Sentry", "Centinela" of
  anyone; not one only a man or only a woman holds, "Barkeep", "Alewife"); a language that
  doesn't, as Japanese, Chinese, Korean and Indonesian don't, says each as it says it of anyone.
  `test/words.test.js` holds those to that, and each title in `WOMANS` to being said
  otherwise by one of the rest. Where the core words a title with a slot it tells it apart itself
  (``w`Governor of ${town}##a woman` ``; "Lady of", "Queen", "Moon-priestess" are words of their
  own). It's used where one person's title stands alone: who's being talked to, the party's and
  the journal's hired adventurers. A title inside a sentence the core made ("the blacksmith
  says…"), a soldier's name ("Orcish sentry") and what the folk say of themselves are as they
  were. **A hero has no gender**: the character maker gives a body, a woman's to a man's with all
  between, so what's said to a player or of their hero is worded for anyone ("Te doy la
  bienvenida", "¿todo listo?", "Te han expulsado"), never by the body; a rank a hero holds
  ("Caballero", "Maestro") is still Spanish's word for a man or anyone (*Still to do*).
- **The core is English, always.** What a host makes, keeps in a save and sends to others is
  the same whatever language its player reads: nothing in `client/js/core` may use `t`
  (`test/words.test.js` checks). The core words things with `w`, and the page says them with
  `tr` where it shows them. Players in one world can each read it in their own language.
- **Japanese, Chinese and Korean** use the device's own faces (`client/styles.css`,
  `html:lang(ja)`, `html:lang(zh)`, `html:lang(zh-Hant)`, `html:lang(ko)`; the privacy and rules pages',
  `client/pages.css`): the game's lettering faces have none of their letters. Korean is broken
  between words (`word-break: keep-all`). What's painted on a canvas has no style sheet:
  the world's signs and the map's names take the same faces from `client/js/world/faces.js`. A
  sign's name is lettered whole in one face: blackletter if it has every letter of the name
  (every other language's are all there), else a serif that has.
- **A sign's words** are English where the sign's built and kept (`world/art/kits/signwords.js`
  `SIGNS`), and said only as they're painted (`signSaid`), each a key of its own,
  `Blacksmith##on a sign`. A player's name is never said otherwise: only a creature's or one of
  the world's people's goes through `tr` on its plate (`client/js/app/hud.js` `track`).

## The privacy and rules pages

`client/privacy.html` and `client/rules.html` are said in the player's language the same way,
with less to read:

- Each has the game's page's first script, and reads one file, the language's `policy.js`
  (`const POLICY_FILES`, written by `npm run build:manifest` too). Everything those pages say is
  in that file and no other: their own words (they're in `PAGES`, `scripts/words.js`), and their
  module's (`client/js/app/policy-page.js`: the title, the description, and how to reach whoever
  runs the server). `test/words.test.js` holds `policy.js` to exactly those keys, so a word of
  theirs said in another file fails.
- The game's page reads `policy.js` with the rest: the rules a player agrees to before a public
  world (`PUBLIC_RULES`, `client/js/main.js`) are the rules page's own, word for word
  (`test/policy-pages.test.js`), kept plain in the code and said with `tr`.
- A language that came by the address goes with the links between the three pages
  (`keepLanguage`, `client/js/app/language.js`): `rules.html?lang=ja` links
  `privacy.html?lang=ja`. A language that's the setting needs nothing: each page reads it.
- They're a privacy notice and a code of conduct: say them plainly and exactly, nothing added or
  softened, with the words the game uses for the same things (the buttons under You, Report,
  Block, the Players tab). The numbers stay in their elements (`<0>30</0> days`): the page's
  times are held to the server's there.

## Wording something new

- In the page's code, word it with `t`. In the core, with `w`, and have the page show it
  through `tr`.
- **Whole sentences, never pieces.** Not `` `${count} file${count === 1 ? "" : "s"}` ``, but
  ``count === 1 ? t`1 file` : t`${count} files` ``: a language can't say half a word. Not a
  sentence put together from parts either: each part's order and endings are another language's
  to choose.
- **Never test what's been worded.** A sentence said in the player's language can't be
  compared with English, cut by a pattern, or used as a key or a class: carry what's meant
  beside it (a flag, an id) and test that. `bearing()`'s "here" is `HERE`; a pack's "Read" is
  its `read`.
- **A kind is an id, not a word.** A works' `kind` is "lumber mill", a place's "ruins", and it
  reads as English only by chance: put in a sentence as it is, it's said in no other language.
  Each has a table of its words in the core (`WORKS_WORDS`, `RESOURCE_WORDS` and `worksNamed`,
  `core/war/peoples.js`; `PLACE_WORDS`, `placeWord` and `placeThe`, `core/places.js`;
  `FORT_NAMES`, `core/war/news.js`; a hired adventurer's calling, `CALLING_WORDS`,
  `core/followers.js`; a player's part in a world, `PART_WORDS`, `client/js/main.js`; a colour
  to choose in the character maker, `TONE_WORDS`, `IRIS_WORDS` and `HAIR_WORDS`,
  `client/js/app/creator.js`, each told apart by what it's the colour of, as "Light" is a spell
  too): take the word from there, and never make one from the id's letters. `test/words.test.js`
  holds each of those tables to every id there is. Where there are few kinds and the
  words round them would change with each (a language's "the mine of Calbury" isn't its "the
  mill of Calbury"), give each kind its whole sentence, as `worksNamed` and
  `core/missions.js` `rewardWords` do.
- **A capital goes on last.** Word a name with its parts as their tables have them, then begin
  the whole with a capital (`core/gear.js` `gearName`, a soldier's name in `core/host.js`):
  another language may put another word first.
- **A list is the language's to join**: `listed(items)` for "a, b and c"; a joiner template
  for any other (``t`${all}, ${each}##a list, by commas` ``), never `join(", ")`.
- **What's kept or sent stays English**, and is said where it's shown: a world's default name, a
  request's words. What a player's told (the banner, the journal's Messages) is kept as it was
  said, in the language it was said in.
- **Numbers, measures and dates are the game's language's, not the browser's**
  (`client/js/app/numbers.js`): `number(value, digits)` for anything with a point in it ("1,5" in
  Spanish; English as `toFixed` writes it), a measure through its template (`kilometresSaid`,
  `metresSaid`, `secondsSaid`, `percentSaid`: a language sets the unit where and as it writes
  it), `dateSaid` and `dateTimeSaid` for a day and a time. The page's alone: the core has no
  `Intl`, and its distances are English's.
- **So many of a thing** is English's own word for many ("3 iron ingots") in English alone:
  another language says the thing's name for one and how many
  (`{0} {1}##so many of a thing`, "lingote de hierro ×3"; `thingsSaid`, `app/craftinfo.js`).
- **What a server refuses** is said by its code, in the game's own words
  (`client/js/app/servers.js` `SERVER_REFUSALS`). A code the server says many things by
  (`bad-request`) is the server's own sentence in English; another language says that sentence
  where it's listed (`SERVER_SENTENCES`), and what the code means where it isn't
  (`SERVER_MEANT`). `test/refusals.test.js` holds every code a player's game can meet to one or
  the other. What the server sends never changes for a language.
- **An error the game throws** and shows later is made with `w` where it's thrown and said with
  `tr` where it's shown (`app/loader.js`, `app/fetcher.js`): what's logged and reported stays
  English.
- Words in `client/index.html`, `client/privacy.html` and `client/rules.html` need nothing:
  they're found. Keep a sentence's inline elements
  inline (`INLINE`, `pagewords.js`), so it's keyed whole. What a script can't reach stays
  English: `<noscript>`, and the description in `client/manifest.webmanifest`. The page's own
  description (`<meta name="description">`) is said by `client/js/main.js`, from the same words
  (`test/numbers.test.js`).
- **Say it in every language, in the same pull request**: `npm run words` lists what each lacks, and
  `npm run words -- --missing ja` gives the keys. Each language's `GLOSSARY.md`
  (`client/js/i18n/<code>/`) has the words already settled on; keep to them.
- `test/words.test.js` fails while any language lacks a key the game has, says one with other
  slots or elements than the key's, or says one the game no longer has.
- **English shown without being worded fails too.** `npm run words -- --bare` lists each string
  the page's code puts before a player without `t`: a `textContent`, a `title`, an `aria-label`, a
  message, a field a panel's handed (`label`, `hint`, `about`...: `SHOWN`, `scripts/words.js`).
  What's English in every language is listed there with its reason (`ENGLISH_ONLY`: the debug
  overlay and what its commands answer, a credit): add to it only what a player never meets in
  play. A word put in a variable first isn't followed, nor the core's: `?lang=xx`, next, shows
  those.
- **What neither sees, playing it does.** A word the page shows out of a file that's made (the
  manifest's: `client/js/app/loadwords.js`) or out of an id (a creature's attacks:
  `client/js/app/attacknames.js`) has a table of its own words, held to the file or the ids by
  `test/words.test.js`; and `e2e/language.spec.js` plays in Korean, whose letters aren't
  English's, opens the pack, the spellbook, the journal and the options, and fails on anything
  there left in English.
- **Look at it on a phone in German, French and Indonesian**: their words are the longest. A label with
  little room can have a key of its own, said short (`{0} gold##a purse's or a price's, where
  there's little room`: "20 po"), or its style can allow for it (`html:is(:lang(es), :lang(de),
  :lang(fr), :lang(pt), :lang(it), :lang(id))`, `client/styles.css`).
- **To find what isn't worded yet**, open the game with `?lang=xx`: everything said through
  `t`, `w` and `tr`, and the page's own words, is set in marks, ⟦so⟧. What's bare is still to do.
  Two things the marks can't show, so look for them otherwise. A table's words with no slot said
  through `tr` (`tr(weapon.label)`) are bare there though every language says them: the marked
  language lists no words, so `tr` can't tell them from a name. And an id shown as it's written,
  or English put in a slot (`` t`Hired ${calling}` ``), is marked with its sentence. Both show
  in Japanese: open the game with `?lang=ja` and look for Latin letters (the text, and each
  `title`, `aria-label` and `placeholder`); what's left should be names, keys of the keyboard,
  addresses and codes.

## Adding a language

1. Its code (as the web names languages: `zh-Hans`, not `cn`) and its own name in `LANGUAGES`
   (`client/js/core/words.js`), where it's to stand among the flags.
2. A folder of its files, `client/js/i18n/<code>/`, each
   `Object.assign(globalThis.PELLAGOS_WORDS, { "English": "said", ... });`, and its
   `GLOSSARY.md`.
3. `npm run build:manifest`, and `npm run words` until it lacks nothing.
4. Its flag in `client/js/app/flags.js` (`FLAGS`): a few shapes in a box 24 by 16, drawn here
   (`test/words.test.js` asks for one for every language). Nothing else: the title's flags are
   made from `LANGUAGES`.
5. If its letters aren't in the device's Latin faces, its faces in `client/styles.css` and
   `client/pages.css` (`html:lang(...)`), and for the signs and the map in
   `client/js/world/faces.js` (`LANGUAGE_FACES`).
6. What it runs together or chooses round a slot (`TIDIED`, `SEAMED`), and whether its nouns
   keep their capitals (`CAPITALS`), in `client/js/core/words.js`, with a test of each.

## Still to do

Found by the passes over the running game, and left: each wants a decision or a native reader.

- **For a native reader.** The translations are the project's own. Most worth a reader's eye:
  the character maker's colours (Japanese says them as cosmetics and hair dye are sold,
  ポーセリン, アンバー, オーバーン; Spanish agrees each with "tono" or "color": "Moreno",
  "Caoba", "Pelirrojo"); 僧侶 for a hired cleric; the women's titles Spanish was given
  ("Mayordoma", "Hojalatera", "Moza de carga"), and those left as they were because the
  woman's word is another thing or rare ("Caballerizo", whose "caballeriza" is the stable;
  "Heraldo", "Mercader", "Chamán", "Intendente", "Sastre"); a wisp's weapon, "Light", which is
  the spell's 灯り and "Luz"; and so many of a thing counted 個 whatever it is (a pelt is 枚, a
  fang 本: `{1}{0}個`). In Simplified Chinese: the invented names (圣钟堡, 未闻钟者, 窥界镜, 饕鬼),
  and 威力, 战力 and 法术强度 for power, Might and spell power. In Korean: 묘인족, 공격대, 귓속말,
  전투력, and 숙련 against 기술; which speech each speaker's given. In German: Feldwarte,
  Feldgarnison, Grabwicht, Kindersicherung, a people said as whose it is ("die Armee der Orks").
  In French: Mode Nounou, "les sans-cloche", "po" for gold where there's little room.
  In Brazilian Portuguese: "o Oco" and "o Lar" for the Hollow One and the Hearth, "Remediar" for
  Cure against "Curar" for healing, "alcaide" for a reeve. In Italian: "felini" and "sauri" for the
  cat and lizard folk, "Tempra", "Sganciamento", "Modalità tata". In Traditional Chinese (made from
  the Simplified, each line read again against the English for Taiwan): 牠 for living beasts and 它
  for the dead and golems, 停權, 封鎖 and 檢舉 for ban, block and report, 看護模式. In Indonesian:
  "Gerombolan" for the orcs' Horde, which may belittle, "Keperkasaan" for Might, "Teluh" for a hex,
  and who's said "Anda" rather than "kamu". In all
  of them, the privacy and rules pages, and the handhelds' own menus in the controls' help, which
  weren't checked against those makers' software.
- **A hero's ranks in Spanish, French and German** ("Caballero", "Señor", "Maestro", "Veterano", "Plebeyo") are
  said of every hero. The game has a body for a hero, not a gender (above). To say "Señora" the
  character maker would have to ask how a hero's spoken of; `saidOf` and a `##a woman` key for
  each rank would do the rest.
- **What the folk say of themselves** ("solo soy buhonero") is the line's own Spanish, a man's
  whoever says it: a line that names its speaker's calling wants a woman's line of its own
  (``w`...##a woman` `` in `core/dialogue.js`, chosen by the speaker's `sex`).
- **A soldier's name** ("Orcish sentry", `core/host.js` `#enlist`) is a people's adjective and a
  part, and one in four soldiers is a woman: Spanish says "centinela orco" of each.
- **Soldiers counted in Japanese** (`core/missions.js`: `{1}の兵{0}`) have no counter, as the
  count may be "a good many" (多数): 兵40 reads as a report's would.
- **The debug log's entries** (Game options, Debug log) are English: what's logged and reported
  is (above). So are the debug overlay's own commands' words (`client/js/app/game.js` `gather`
  and its like), which a player sees only with Debug mode on.

