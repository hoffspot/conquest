// The languages' flags (app/language.js: the title's choice of language): each drawn here, small
// (24 by 16), from a few plain shapes, the game's own drawing and nothing fetched. A language
// with no flag here is shown by its code in a box, so a new language needs only its flag.

const SVG = "http://www.w3.org/2000/svg";

/** A flag's size as it's drawn: its viewBox (the style sheet sets how large it's shown). */
export const FLAG_SIZE = Object.freeze({ width: 24, height: 16 });

// Each flag's shapes, back to front: an element's name and its attributes
const FLAGS = Object.freeze({
    // English, spelt as the game spells it (colour, armour): the Union Flag. Its blue field, the
    // white saltire, the red one set to one side of it in each quarter (towards the arm it turns
    // to, as the flag has it), then the white cross and the red one on it
    en: [
        ["rect", { width: 24, height: 16, fill: "#012169" }],
        ["path", { d: "M0 0L24 16M24 0L0 16", stroke: "#fff", "stroke-width": 3.2 }],
        ["path", { d: "M12 8L0 0L-0.59 0.89L11.41 8.89ZM12 8L24 0L23.41 -0.89L11.41 7.11ZM12 8L24 16L24.59 15.11L12.59 7.11ZM12 8L0 16L0.59 16.89L12.59 8.89Z", fill: "#c8102e" }],
        ["path", { d: "M12 0V16M0 8H24", stroke: "#fff", "stroke-width": 5.33 }],
        ["path", { d: "M12 0V16M0 8H24", stroke: "#c8102e", "stroke-width": 3.2 }],
    ],
    // Spanish: Spain's bands, red, yellow and red, the yellow twice as deep (no arms, this small)
    es: [
        ["rect", { width: 24, height: 16, fill: "#aa151b" }],
        ["rect", { y: 4, width: 24, height: 8, fill: "#f1bf00" }],
    ],
    // Japanese: Japan's red disc on white
    ja: [
        ["rect", { width: 24, height: 16, fill: "#fff" }],
        ["circle", { cx: 12, cy: 8, r: 4.8, fill: "#bc002d" }],
    ],
});

/** Whether a language has a flag drawn here. */
export const hasFlag = (code) => Object.hasOwn(FLAGS, code);

/**
 * A language's flag: an <svg> (class "flag"), or, for a language with none, its code in a box (a
 * <span>, classes "flag" and "flag-code"). A picture only: hidden from a screen reader, whatever
 * it's put in saying what it's for.
 */
export function flagOf(code, doc = document) {
    if (!hasFlag(code)) {
        const box = doc.createElement("span");

        box.className = "flag flag-code";
        box.textContent = code;
        box.setAttribute("aria-hidden", "true");

        return box;
    }

    const svg = doc.createElementNS(SVG, "svg");

    svg.setAttribute("class", "flag");
    svg.setAttribute("viewBox", `0 0 ${FLAG_SIZE.width} ${FLAG_SIZE.height}`);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    for (const [name, attributes] of FLAGS[code]) {
        const shape = doc.createElementNS(SVG, name);

        for (const [attribute, value] of Object.entries(attributes)) {
            shape.setAttribute(attribute, String(value));
        }

        svg.append(shape);
    }

    return svg;
}
