// The page's own words (client/index.html, and the other pages a player reads), found so they
// can be said in the player's language (core/words.js; docs/LANGUAGES.md). Nothing in the page
// marks them: what's found is
//
//  - a sentence: an element with words of its own and nothing in it but words and inline
//    elements (INLINE). Its key is its words with each element in it numbered, in the order
//    they're come to: "<0>Your saves are kept.</0> In a browser tab, your <1>iPhone</1> deletes
//    everything". A language says it with the same numbered elements, wherever it wants them;
//  - any other words: each run of them (a text node), by itself;
//  - what's said of an element (ATTRIBUTES): its title, its label for a screen reader, the
//    hint in an empty box, a picture's words.
//
// The same words meant otherwise are told apart by the element they're in: data-meant="of the
// keyboard" on it makes its own run of words' key "Keys##of the keyboard" (core/words.js; a
// sentence and an attribute have words enough to be told by).
//
// White space is one space throughout, none at either end. What's inside an element with
// translate="no" is left as it is (the game's name; a name the page fills in), as are scripts and
// styles.
//
// It walks any tree shaped like the DOM's (nodeType, childNodes, localName, getAttribute,
// nodeValue; a template's `content`), so the same finds the same in a browser and in the tests'
// own reading of the page (scripts/words.js).

/** The elements a sentence may have in it. */
export const INLINE = Object.freeze(["a", "abbr", "b", "br", "cite", "code", "em", "i", "kbd", "mark", "q", "small", "span", "strong", "sub", "sup", "u"]);

/** What's said of an element, in its attributes. */
export const ATTRIBUTES = Object.freeze(["title", "aria-label", "placeholder", "alt"]);

/** The attribute that tells an element's own words from the same words meant otherwise. */
export const MEANT = "data-meant";

const ELEMENT = 1;
const TEXT = 3;
const SKIPPED = new Set(["script", "style", "noscript"]);
const inline = new Set(INLINE);

/** Words as they're keyed: white space as one space, none at either end. */
export const plain = (text) => String(text ?? "").replace(/\s+/g, " ").trim();

const nameOf = (node) => String(node.localName ?? "").toLowerCase();
// (A template's are in its `content`, in a browser)
const childrenOf = (node) => [...((nameOf(node) === "template" ? node.content : null) ?? node).childNodes];
const kept = (element) => element.getAttribute?.("translate") === "no";

// Whether there's nothing in it but words and inline elements (none of them kept as they are)
function allInline(element) {
    for (const child of childrenOf(element)) {
        if (child.nodeType === ELEMENT && (!inline.has(nameOf(child)) || kept(child) || !allInline(child))) {
            return false;
        }
    }

    return true;
}

function isSentence(element) {
    const children = childrenOf(element);

    return children.some((child) => child.nodeType === TEXT && plain(child.nodeValue) !== "") && children.some((child) => child.nodeType === ELEMENT) && allInline(element);
}

// A sentence's key, and the elements in it in the order they're numbered
function sentenceOf(element, elements = []) {
    let key = "";

    for (const child of childrenOf(element)) {
        if (child.nodeType === TEXT) {
            key += child.nodeValue.replace(/\s+/g, " ");
        } else if (child.nodeType === ELEMENT) {
            const at = elements.push(child) - 1;
            const inner = sentenceOf(child, elements).key;

            key += inner === "" && childrenOf(child).length === 0 ? `<${at}/>` : `<${at}>${inner}</${at}>`;
        }
    }

    return { key, elements };
}

/**
 * Everything worded under `root`, in the order it's come to:
 * { kind: "sentence", element, elements, key } | { kind: "text", node, key } |
 * { kind: "attribute", element, name, key }.
 */
export function pageUnits(root, found = []) {
    // (What its own words are meant as, where the same words are meant otherwise elsewhere)
    const meant = plain(root.getAttribute?.(MEANT));

    for (const child of childrenOf(root)) {
        if (child.nodeType === TEXT) {
            const key = plain(child.nodeValue);

            if (key !== "") {
                found.push({ kind: "text", node: child, key: meant === "" ? key : `${key}##${meant}` });
            }
        } else if (child.nodeType === ELEMENT && !SKIPPED.has(nameOf(child)) && !kept(child)) {
            unitsOf(child, found);
        }
    }

    return found;
}

function unitsOf(element, found, within = false) {
    for (const name of ATTRIBUTES) {
        const key = plain(element.getAttribute?.(name));

        if (key !== "") {
            found.push({ kind: "attribute", element, name, key });
        }
    }

    if (within) {
        for (const child of childrenOf(element)) {
            if (child.nodeType === ELEMENT) {
                unitsOf(child, found, true);
            }
        }
    } else if (isSentence(element)) {
        const { key, elements } = sentenceOf(element);

        found.push({ kind: "sentence", element, elements, key: plain(key) });

        // (What's said of the elements in it, each by itself)
        for (const child of elements) {
            unitsOf(child, found, true);
        }
    } else {
        pageUnits(element, found);
    }
}

/** A page's keys, each once, in the order they're come to. */
export const pageKeys = (root) => [...new Set(pageUnits(root).map(({ key }) => key))];

/**
 * A sentence as a language says it, read: a list of words (strings) and elements
 * ({ at, children }), or null if it isn't written as one (a tag not closed, or closed twice).
 */
export function readSentence(said) {
    const TAG = /<(\/?)(\d+)(\/?)>/g;
    const top = [];
    const open = [{ at: -1, children: top }];
    let from = 0;

    for (const match of said.matchAll(TAG)) {
        const [whole, closing, number, empty] = match;
        const here = open.at(-1);

        if (match.index > from) {
            here.children.push(said.slice(from, match.index));
        }

        from = match.index + whole.length;

        if (closing) {
            if (empty || open.length === 1 || here.at !== Number(number)) {
                return null;
            }

            open.pop();
        } else {
            const element = { at: Number(number), children: [] };

            here.children.push(element);

            if (!empty) {
                open.push(element);
            }
        }
    }

    if (open.length !== 1) {
        return null;
    }

    if (from < said.length) {
        top.push(said.slice(from));
    }

    return top;
}

/** The elements a sentence numbers, sorted: the same in a key and in what a language says for it. */
export function numbered(said) {
    return [...String(said).matchAll(/<(\d+)\/?>/g)].map(([, at]) => Number(at)).sort((a, b) => a - b);
}
