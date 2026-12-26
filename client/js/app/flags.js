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
    // Chinese, in simplified letters: China's five stars on red, each small one with a point to the great one
    "zh-Hans": [
        ["rect", { width: 24, height: 16, fill: "#ee1c25" }],
        ["path", { d: "M4.00 1.60L4.54 3.26L6.28 3.26L4.87 4.28L5.41 5.94L4.00 4.92L2.59 5.94L3.13 4.28L1.72 3.26L3.46 3.26Z", fill: "#ffff00" }],
        ["path", { d: "M7.25 2.05L7.67 1.57L7.34 1.02L7.92 1.27L8.34 0.79L8.29 1.43L8.88 1.68L8.25 1.82L8.20 2.46L7.87 1.91ZM8.73 3.32L9.30 3.04L9.21 2.41L9.66 2.87L10.23 2.59L9.93 3.15L10.38 3.61L9.75 3.50L9.45 4.07L9.36 3.43ZM8.75 5.36L9.39 5.34L9.57 4.72L9.79 5.32L10.43 5.30L9.92 5.69L10.14 6.29L9.61 5.94L9.11 6.33L9.28 5.72ZM7.31 6.65L7.91 6.88L8.31 6.38L8.28 7.02L8.88 7.24L8.26 7.41L8.23 8.05L7.88 7.51L7.26 7.68L7.66 7.18Z", fill: "#ffff00" }],
    ],
    // Korean: South Korea's circle, red over blue, and the bars at its corners
    ko: [
        ["rect", { width: 24, height: 16, fill: "#fff" }],
        ["circle", { cx: 12, cy: 8, r: 4, fill: "#0047a0" }],
        ["path", { d: "M8.67 5.78A4 4 0 0 1 15.33 10.22A2 2 0 0 0 12 8A2 2 0 0 1 8.67 5.78Z", fill: "#cd2e3a" }],
        ["path", { d: "M6.54 1.95L4.32 5.28M7.37 2.51L5.15 5.84M8.20 3.06L5.98 6.39M15.80 3.06L16.80 4.56M17.02 4.89L18.02 6.39M16.63 2.51L18.85 5.84M17.46 1.95L18.46 3.45M18.68 3.78L19.68 5.28M4.32 10.72L6.54 14.05M5.15 10.16L6.15 11.66M6.37 11.99L7.37 13.49M5.98 9.61L8.20 12.94M18.02 9.61L17.02 11.11M16.80 11.44L15.80 12.94M18.85 10.16L17.85 11.66M17.63 11.99L16.63 13.49M19.68 10.72L18.68 12.22M18.46 12.55L17.46 14.05", stroke: "#000", "stroke-width": 0.68 }],
    ],
    // German: Germany's black, red and gold
    de: [
        ["rect", { width: 24, height: 16, fill: "#000" }],
        ["rect", { y: 5.33, width: 24, height: 10.67, fill: "#d00" }],
        ["rect", { y: 10.67, width: 24, height: 5.33, fill: "#ffce00" }],
    ],
    // French: France's blue, white and red
    fr: [
        ["rect", { width: 24, height: 16, fill: "#fff" }],
        ["rect", { width: 8, height: 16, fill: "#000091" }],
        ["rect", { x: 16, width: 8, height: 16, fill: "#e1000f" }],
    ],
    // Brazil's Portuguese: Brazil's gold lozenge on green, and its blue globe with the white band across it
    "pt-BR": [
        ["rect", { width: 24, height: 16, fill: "#009739" }],
        ["path", { d: "M12 1.4L22.2 8L12 14.6L1.8 8Z", fill: "#fedd00" }],
        ["circle", { cx: 12, cy: 8, r: 3.9, fill: "#012169" }],
        ["path", { d: "M8.27 6.86A11.5 11.5 0 0 1 15.64 9.4", stroke: "#fff", "stroke-width": 0.9, fill: "none" }],
    ],
    // Italian: Italy's green, white and red
    it: [
        ["rect", { width: 24, height: 16, fill: "#f4f5f0" }],
        ["rect", { width: 8, height: 16, fill: "#008c45" }],
        ["rect", { x: 16, width: 8, height: 16, fill: "#cd212a" }],
    ],
    // Chinese, in traditional letters and as Taiwan says it: Taiwan's white sun of twelve rays on
    // blue, in the corner of red
    "zh-Hant": [
        ["rect", { width: 24, height: 16, fill: "#fe0000" }],
        ["rect", { width: 12, height: 8, fill: "#000095" }],
        ["path", { d: "M6.00 1.00L6.45 2.31L7.50 1.40L7.24 2.76L8.60 2.50L7.69 3.55L9.00 4.00L7.69 4.45L8.60 5.50L7.24 5.24L7.50 6.60L6.45 5.69L6.00 7.00L5.55 5.69L4.50 6.60L4.76 5.24L3.40 5.50L4.31 4.45L3.00 4.00L4.31 3.55L3.40 2.50L4.76 2.76L4.50 1.40L5.55 2.31Z", fill: "#fff" }],
        ["circle", { cx: 6, cy: 4, r: 1.7, fill: "#fff", stroke: "#000095", "stroke-width": 0.3 }],
    ],
    // Indonesian: Indonesia's red over white
    id: [
        ["rect", { width: 24, height: 16, fill: "#fff" }],
        ["rect", { width: 24, height: 8, fill: "#ce1126" }],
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
