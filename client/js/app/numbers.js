// Numbers, measures, dates and times as the player's language writes them (core/words.js;
// docs/LANGUAGES.md): the game's language, not the browser's. English is as it's always been:
// a number as JavaScript writes it, a date as the browser's own language does.
//
// The page's (client/js/app, main.js): nothing in client/js/core may use these (the core's
// English, always, and has no Intl).

import { languageOf, MARKED, t, worded } from "../core/words.js";

/**
 * The language dates and numbers are written in, as Intl takes it: the game's, where it's read
 * in another than English; else none, which is the browser's own (as it's always been).
 */
export const localeOf = () => (worded() && languageOf() !== MARKED ? languageOf() : undefined);

// What a language sets between a number's whole and its parts: "," in Spanish
const points = new Map();

function pointOf(locale) {
    if (!points.has(locale)) {
        points.set(locale, new Intl.NumberFormat(locale, { useGrouping: false }).formatToParts(1.5).find(({ type }) => type === "decimal")?.value ?? ".");
    }

    return points.get(locale);
}

/**
 * A number as the player's language writes it: "1.5"; Spanish "1,5". To `digits` places past
 * the point, where given (as toFixed: "2.0"); else as many as it has. Never grouped by
 * thousands.
 */
export function number(value, digits) {
    const said = digits === undefined ? String(value) : Number(value).toFixed(digits);
    const locale = localeOf();

    return locale === undefined ? said : said.replace(".", pointOf(locale));
}

/** So many metres, kilometres, seconds; so much in a hundred: "640 m", "1.3 km", "2.5 s", "12%" (each a number, or one already said). */
export const metresSaid = (count) => t`${count} m`;
export const kilometresSaid = (count) => t`${count} km`;
export const secondsSaid = (count) => t`${count} s`;
export const percentSaid = (count) => t`${count}%`;

/** A day (a time in ms, an ISO date, a Date) as the player's language writes it; `options` as Intl.DateTimeFormat's. */
export const dateSaid = (when, options) => new Date(when).toLocaleDateString(localeOf(), options);

/** A day and its time of day, the same way. */
export const dateTimeSaid = (when, options) => new Date(when).toLocaleString(localeOf(), options);
