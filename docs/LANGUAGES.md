# The game in other languages

Pellagos is written in English, and can be read in Spanish and Japanese. This is how that
works, how to word new text so it can be said in every language, and how to add a language.

**Where it's got to.** The languages are being added a part of the game at a time. Until every
part's said in each, they aren't offered to choose from (`client/js/app/language.js`
`LANGUAGES_OFFERED`): a language is read only by the page's address, `?lang=es` or `?lang=ja`,
which also shows the choice of language on the title and in Game options. What's said in each so
far: the page's own words (`client/index.html`: the title, the menus, Game options, the guides and
About). What the game's code words as it runs is still English.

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
- **A language's files are part of the release**: named by hash in the page
  (`const LANGUAGE_FILES`, written by `npm run build:manifest`), kept by the service worker and
  brought by an update with the rest of the code.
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
  - `tr(text)` says a sentence made with `w`, or any whole sentence a language lists; a name, a
    number or words already said are left as they are.
- **The core is English, always.** What a host makes, keeps in a save and sends to others is
  the same whatever language its player reads: nothing in `client/js/core` may use `t`
  (`test/words.test.js` checks). The core words things with `w`, and the page says them with
  `tr` where it shows them. Players in one world can each read it in their own language.
- **Japanese** uses the device's own Japanese faces (`client/styles.css`, `html:lang(ja)`): the
  game's lettering faces have no Japanese letters.

## Wording something new

- In the page's code, word it with `t`. In the core, with `w`, and have the page show it
  through `tr`.
- **Whole sentences, never pieces.** Not `` `${count} file${count === 1 ? "" : "s"}` ``, but
  ``count === 1 ? t`1 file` : t`${count} files` ``: a language can't say half a word. Not a
  sentence put together from parts either: each part's order and endings are another language's
  to choose.
- Words in `client/index.html` need nothing: they're found. Keep a sentence's inline elements
  inline (`INLINE`, `pagewords.js`), so it's keyed whole.
- Then say it in every language: `npm run words` lists what each lacks, and
  `npm run words -- --missing ja` gives the keys. Each language's `GLOSSARY.md`
  (`client/js/i18n/<code>/`) has the words already settled on; keep to them.
- `test/words.test.js` fails while any language lacks a key the game has, says one with other
  slots or elements than the key's, or says one the game no longer has.
- **To find what isn't worded yet**, open the game with `?lang=xx`: everything said through
  `t`, `w` and `tr`, and the page's own words, is set in marks, ⟦so⟧. What's bare is still to do.

## Adding a language

1. Its code and its own name in `LANGUAGES` (`client/js/core/words.js`).
2. A folder of its files, `client/js/i18n/<code>/`, each
   `Object.assign(globalThis.PELLAGOS_WORDS, { "English": "said", ... });`, and its
   `GLOSSARY.md`.
3. `npm run build:manifest`, and `npm run words` until it lacks nothing.
4. If its letters aren't in the device's Latin faces, its faces in `client/styles.css`
   (`html:lang(...)`).
