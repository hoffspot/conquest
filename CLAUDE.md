# Working on Pellagos with Claude Code

Read `contribution.md` before changing anything. It explains how to set up, which checks CI runs
and how to run them, the code's conventions, and how to open a pull request that's safe to merge.

## Standing rule: keep contribution.md current

`contribution.md` is part of the development pipeline. Whenever a change touches how the game is
set up, built, tested, checked or merged, update `contribution.md` in the same pull request. That
covers:

- `package.json`'s scripts or Node version;
- `.github/workflows/`;
- `playwright.config.js`, `eslint.config.js`, `e2e/fixtures.js` or the browser tests' split;
- `scripts/`;
- the tools in `utilities/` and their checks;
- the version numbers' rules;
- branch, review and merge conventions;
- what an environment needs to run the checks;
- the repository's settings on GitHub (contribution.md, section 6, *The repository's settings*).

`test/contribution.test.js` checks the parts a machine can check. The rest is yours.

## Repository settings: tell the owner

Only the owner (hoffspot) can change the repository's settings (the `main` ruleset, its required
checks, auto-merge, branch updates). This session can read them but not change them:
`gh api repos/hoffspot/conquest/rulesets` and `gh api repos/hoffspot/conquest`.

- When a change needs a setting changed, tell the owner in the session and in the pull request,
  with the exact steps. Examples: a new rule for `main`; a secret; a required check other than
  `ci`. (Not a CI job added, renamed or removed, nor a different number of `e2e` jobs: `ci` is
  the one required check, and it waits for every other job.)
- Update the settings table in contribution.md in the same pull request. Read the settings back
  before merging, to check the owner has made the change.
- Whenever a setting is changed or added, update the table to match.

## Before every merge

Others contribute too, so a green pull request can go stale (contribution.md, section 6):

- Merge `origin/main` into the branch; don't rebase.
- Regenerate rather than hand-merge `client/js/app/manifest.js`, `client/js/app/assets.js`, the
  import map in `client/index.html` (`npm run build:manifest`) and `package-lock.json`. If both
  sides bumped a version number, take the higher one and add one.
- Merge only once CI is green on that up-to-date head and `main` hasn't moved since.
- Use auto-merge where it's turned on.

## Multiplayer: two netcodes side by side

Every world is played replicated, and lockstep is kept as the backup (the owner's ruling, 29
December 2026): the server's `worldsPlayed` setting and a hosted world's Classic switch back to
it. Nothing of lockstep is deleted but on the owner's word, and it must go on working
(`generated/multiplayer_scaling_plan.md`; contribution.md, section 3, the version numbers):

- Never use a name again: a message's kind or field, a refusal's reason, a name in `speaks`, a
  world's or the server's setting.
- Everything else new is behind a switch that defaults to today's behaviour, and every switch has an
  expiry test that fails after its date.
- A new message kind or field needs no `NET_VERSION` bump only if it's additive and opted into,
  as contribution.md says; anything else bumps it. `VIEW_VERSION` moves only with a view
  frame's bytes.
- A change to what's replicated changes lockstep's op and the view's schema together.
- No pull request for replication bumps `SNAPSHOT_VERSION`.
- A change to the transport is tested in both netcodes.
- No world takes more than 8 players till the owner signs gate (b): no setting may raise that. The rule for passing 8, and the test that pins the cap, are
  `server/access/cap.js` and `test/cap.test.js` (the plan's 3-33): change them together.

## Capture Critical Testing Data: keep its list to what's outstanding

The server's admin page has one button, **Run Critical Tests** (*Server tests*, **Capture Critical
Testing Data**), that plays every run development is waiting on from the owner's real machine.
The list is `server/criticaltests.js` (`CRITICAL_TESTS`); contribution.md, section 2, *Capture
Critical Testing Data*, has the rules:

- When a change needs real-machine performance or test data, add an entry for it in the same pull
  request (what's wanted, why, since when), and tell the owner a capture is wanted.
- When the owner's sent the data back and it's been read and recorded, take its entry out in the
  next pull request. Check the list at the start of any work on the plan's gates: remove what's
  been processed, keep what's still owed.
- Never leave a run listed that nobody's waiting on, and never ask the owner to run a test by
  hand that could be an entry.
- A real phone's or other client's numbers have the same button in the game's debug overlay
  (**Capture Critical Testing Data**, **Run Critical Tests**). Its list is `DEVICE_CRITICAL`
  (`client/js/app/devicetests.js`), kept by the same rules; what devices send is read on the
  admin page's **Performance** tab, **Client test runs**.

## Words: every language, every time

The game's read in every language in `LANGUAGES` (`client/js/core/words.js`): English, Japanese,
Spanish, Simplified Chinese, Korean, German, French, Brazilian Portuguese, Italian, Traditional
Chinese and Indonesian (the owner's standing rule). Whenever a
change adds or rewords anything a player reads (a button, a message, talk, lore, an item, a
creature, a setting, a hint, a screen reader's label, the privacy and rules pages):

- Word it with `t` (the page's code) or `w` and `tr` (the core's), whole sentences, never English
  as it is (docs/LANGUAGES.md, *Wording something new*).
- Say it in **all** of them in the same pull request, keeping to each one's
  `client/js/i18n/<code>/GLOSSARY.md`; never leave one for later or copy the English in.
- `npm run words` must say nothing's missing, wrong or gone in any, and `npm run words -- --bare`
  must list nothing. `test/words.test.js` fails otherwise; never loosen it, and add to
  `ENGLISH_ONLY` (`scripts/words.js`) only what a player never meets in play.

## Sounds: keep the sound studio current

Whenever a sound is added, changed or taken out, or where the game plays it changes, update its
entry in `client/js/audio/catalog.js` in the same pull request (contribution.md, section 3). The
sound studio (`client/sound-studio.html`) shows every sound from there.

## Before every push

- Docs only (nothing changed but Markdown files): run none of the checks below that run code
  (`npm run check`, `npm run check:motion`, the browser tests, the pipeline's checks). CI still
  runs them all, `test/contribution.test.js` among them, which reads contribution.md.
- `npm run build:manifest` if anything under `client/` changed.
- `npm run check` (lint and unit tests).
- `npm run check:motion` if characters' motions, bodies or what they hold changed.
- The browser tests the change touches.
- If anything under `utilities/blenderpipeline/` changed, its own checks there (contribution.md,
  section 2, *The tools in `utilities/`*).
- `git add` files by name only.
- Never skip, disable or loosen a test to get CI green.
- Don't run Prettier or any other formatter. The code uses four-space indents and ESLint is the
  only style check.
