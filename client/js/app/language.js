// The player's language (core/words.js; docs/LANGUAGES.md): the page's own words said in it as
// the page starts (wordPage), and the choosing of another (Game options, and the title's flags), which
// starts the page again in it: a language's words are read before any of the game's code, so
// what's already been worded isn't said twice over.

import { LANGUAGES, languageOf, MARKED, MARKS, tr, worded } from "../core/words.js";
import { carousel } from "./carousel.js";
import { flagOf } from "./flags.js";
import { pageUnits, readSentence } from "./pagewords.js";

export { LANGUAGES };

/**
 * Whether the languages are offered to choose from (on the title, and in Game options): they
 * are, every part of the game being said in each. (Off, a language is read only by its address,
 * ?lang=ja: how one's worded before it's offered.)
 */
export const LANGUAGES_OFFERED = true;

/** The language a setting names: one of LANGUAGES, or "en" for none or any other. */
export const languageFor = (setting) => (Object.hasOwn(LANGUAGES, setting ?? "") ? setting : "en");

const marked = () => languageOf() === MARKED;

// The page's words in the language: what it lists; marked, when everything's to be (so what's
// bare on the screen is what the game's code worded without t)
function said(key) {
    const told = tr(key);

    // (A key no language says is its English: without what tells it apart, pagewords.js MEANT)
    return told === key && marked() ? `${MARKS[0]}${key.includes("##") ? key.slice(0, key.lastIndexOf("##")) : key}${MARKS[1]}` : told;
}

// A text node's words changed, the white space round them kept
function sayText(node, key) {
    const told = said(key);

    if (told !== key) {
        const [, before, after] = /^(\s*)[\s\S]*?(\s*)$/.exec(node.nodeValue);

        node.nodeValue = `${before}${told}${after}`;
    }
}

// A sentence's children set as a language has them: its own elements, each where it's numbered
function saySentence(element, elements, key) {
    const told = said(key);

    if (told === key) {
        return;
    }

    const read = readSentence(marked() ? told.slice(MARKS[0].length, -MARKS[1].length) : told);

    if (!read) {
        return;
    }

    const place = (parent, children) => {
        const nodes = [];

        for (const child of children) {
            if (typeof child === "string") {
                nodes.push(document.createTextNode(child));
            } else if (elements[child.at]) {
                place(elements[child.at], child.children);
                nodes.push(elements[child.at]);
            }
        }

        // (A line break, or an empty element a script fills, has nothing to set)
        if (children.length || parent === element) {
            parent.replaceChildren(...nodes);
        }
    };

    if (marked()) {
        read.unshift(MARKS[0]);
        read.push(MARKS[1]);
    }

    place(element, read);
}

/**
 * Say the page's own words in the player's language: everything under `root` (the page's
 * body, its templates too). Once, before anything reads the page; English changes nothing.
 */
export function wordPage(root = document.body) {
    if (!worded()) {
        return 0;
    }

    const units = pageUnits(root);

    for (const unit of units) {
        if (unit.kind === "text") {
            sayText(unit.node, unit.key);
        } else if (unit.kind === "attribute") {
            const told = said(unit.key);

            if (told !== unit.key) {
                unit.element.setAttribute(unit.name, told);
            }
        } else {
            saySentence(unit.element, unit.elements, unit.key);
        }
    }

    return units.length;
}

/**
 * The address the page starts again at in another language: this one, without ?lang= (the
 * language is the setting's from then on).
 */
export function addressWithout(address = location.href) {
    const url = new URL(address);

    url.searchParams.delete("lang");

    return url.href;
}

/** The game's pages said in the player's language, as one links another (an <a>'s href). */
export const WORDED_PAGES = Object.freeze(["./", "privacy.html", "rules.html"]);

/**
 * A link to one of the game's pages (WORDED_PAGES), as this page must ask for it: with this
 * address's ?lang=, where the language came by the address (it's no setting, so the next page
 * wouldn't know it). Any other link, or with no ?lang=, as it is.
 */
export function languageLink(href, address = location.href) {
    const asked = new URL(address).searchParams.get("lang");

    return asked && WORDED_PAGES.includes(href) ? `${href}?lang=${encodeURIComponent(asked)}` : href;
}

/** Every link under `root` to one of the game's pages, set to keep the address's language (languageLink). */
export function keepLanguage(root = document) {
    for (const link of root.querySelectorAll("a[href]")) {
        const href = link.getAttribute("href");
        const kept = languageLink(href);

        if (kept !== href) {
            link.setAttribute("href", kept);
        }
    }
}

/**
 * A choice of language filled in (a <select>): each language named in itself, the one in use
 * chosen. `choose(code)` is told when another's picked.
 */
export function fillLanguages(select, chosen, choose) {
    select.replaceChildren(...Object.entries(LANGUAGES).map(([code, name]) => {
        const option = document.createElement("option");

        option.value = code;
        option.textContent = name;
        option.lang = code;
        option.setAttribute("translate", "no");

        return option;
    }));
    select.value = languageFor(chosen);
    select.addEventListener("change", () => choose(languageFor(select.value)));
}

/**
 * A choice of language filled in as flags (the title's: a group of buttons): a button for each
 * language, in LANGUAGES' order, its flag drawn in it (app/flags.js) and the language named in
 * itself as what it's called and what a mouse over it shows; the one in use pressed, and in view
 * where they're more than fit (the row's dragged along: app/carousel.js). `choose(code)` is told
 * when another's pressed. Returns `mark(code)`, which shows another as the one in use.
 */
export function flagLanguages(group, chosen, choose) {
    const buttons = Object.entries(LANGUAGES).map(([code, name]) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "language-flag";
        button.dataset.language = code;
        button.lang = code;
        button.title = name;
        button.setAttribute("aria-label", name);
        button.setAttribute("translate", "no");
        button.append(flagOf(code));
        button.addEventListener("click", () => {
            if (button.getAttribute("aria-pressed") !== "true") {
                choose(code);
            }
        });

        return button;
    });
    group.replaceChildren(...buttons);

    const reveal = carousel(group);
    const mark = (code) => {
        const language = languageFor(code);

        for (const button of buttons) {
            button.setAttribute("aria-pressed", String(button.dataset.language === language));
        }

        reveal(buttons.find((button) => button.dataset.language === language));
    };

    // (Shown, or its box another size: the title's hidden as this is first filled in)
    new ResizeObserver(() => reveal(buttons.find((button) => button.getAttribute("aria-pressed") === "true"))).observe(group);
    mark(chosen);

    return mark;
}
