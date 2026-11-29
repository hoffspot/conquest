// The age a player says they are, for public worlds (generated/multiplayer_scaling_plan.md 6B-4).
//
// A public world asks each player once, before they first go in, the month and the year they were
// born: a neutral question, with nothing on the screen saying which answers are let in. The
// server works out a band from it (AGE_BANDS) and keeps the band alone, on its record of the
// player (storage/players.js `ageBand`): the month and the year are never kept or logged.
//
// An answer under 13 is remembered: that player isn't let into a public world (`tooYoung`), and
// asking again doesn't change it. One who hasn't answered is asked first (`ageAsked`). A world
// that isn't public asks nothing.

/** The bands, youngest first. */
export const AGE_BANDS = Object.freeze(["under13", "13to15", "16to17", "adult"]);

/** The band kept of an answer that keeps a player out of public worlds. */
export const TOO_YOUNG = "under13";

/** The oldest anyone's taken to be (years): an earlier year isn't an answer. */
export const AGE_MOST = 120;

/**
 * The band of someone born in `month` (1 to 12) of `year`, as of `now` (a Date), or null for what
 * isn't a month and a year someone alive was born in. Only the month's known, so in the month of
 * their birthday they're taken not to have had it yet: the younger of the two it could be.
 */
export function bandOf(month, year, now = new Date()) {
    if (!Number.isInteger(month) || !Number.isInteger(year) || month < 1 || month > 12) {
        return null;
    }

    const [thisYear, thisMonth] = [now.getUTCFullYear(), now.getUTCMonth() + 1];

    if (year < thisYear - AGE_MOST || year > thisYear || (year === thisYear && month > thisMonth)) {
        return null;
    }

    const age = thisYear - year - (thisMonth > month ? 0 : 1);

    return age < 13 ? "under13" : age < 16 ? "13to15" : age < 18 ? "16to17" : "adult";
}
