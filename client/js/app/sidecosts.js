// What a crowd of other players costs besides their bodies (generated/multiplayer_scaling_plan.md
// 5-9; docs/GAME.md *A crowd's side-costs*): the effects of their spells and the sounds they
// make, thinned for those drawn in their crowds who are no one to the player (not of their party,
// not who they're fighting or who's fighting them: app/precedence.js), the further off the
// fewer, and no more of their effects at once than the quality has. Whoever's someone to the
// player, and whatever's cast on the player or on someone who is, is always shown and heard in
// full. (The ground darkened under them is world/contacts.js: the nearest, past its room.) Pure
// data, no DOM.

/**
 * - `near`: within this far of the player (metres), every effect's shown and every sound heard,
 *   while there's room.
 * - `far`: past this, none; between the two, a share of them, fewer the further (sideShare).
 * - `most`: how many of their effects are shown at once, where the quality doesn't say (world/
 *   view.js QUALITY crowdEffects: 6 on Low, 8 on Medium, 12 on High).
 * - `voices`: how many of the voices that can sound at once (audio/sound.js VOICES) are kept
 *   from their sounds: for the player's own, their party's and whoever they're fighting.
 * - `lingers`: how long past its cast an effect is counted as showing (ms: its landing).
 */
export const SIDE = Object.freeze({ near: 10, far: 36, most: 8, voices: 8, lingers: 1500 });

/** The share of effects and sounds kept at `away` metres from the player: 1 near, 0 far. */
export function sideShare(away) {
    return away <= SIDE.near ? 1 : away >= SIDE.far ? 0 : 1 - (away - SIDE.near) / (SIDE.far - SIDE.near);
}

// The golden ratio's fraction: a turn's place in a sequence spread evenly over 0 to 1
const SPREAD = 0.6180339887498949;

/**
 * Whether the `turn`th of them (0, 1, 2...) is kept at `away` metres: all near, none far, and
 * between them the share for that distance (sideShare), spread evenly over the turns (not by
 * chance: of ten at half the share, five, never two or eight).
 */
export function sideKept(away, turn) {
    const share = sideShare(away);

    return share >= 1 || (share > 0 && (turn * SPREAD) % 1 < share);
}

/**
 * The effects and sounds of the players in crowds who are no one to the player, counted and
 * thinned: `shown` and `heard` say whether one more is, each counting its own turns.
 */
export class SideCosts {
    constructor() {
        /** When each effect showing is done (ms), and how many effects and sounds have been asked about. */
        this.until = [];
        this.effects = 0;
        this.sounds = 0;

        /** How many effects were shown, and left out; sounds heard, and left out (measured: app/game.js). */
        this.told = { shown: 0, thinned: 0, heard: 0, hushed: 0 };
    }

    /** How many of their effects are showing at `now` (ms). */
    live(now) {
        this.until = this.until.filter((end) => end > now);

        return this.until.length;
    }

    /**
     * Whether an effect of one of them, `away` metres off, is shown now (`now`: ms), lasting
     * `lasts` ms: not with `most` showing already, nor past the share kept at that distance
     * (sideKept). Counted as showing if it is.
     */
    shown(now, away, most = SIDE.most, lasts = 0) {
        const kept = sideKept(away, this.effects++) && this.live(now) < most;

        if (kept) {
            this.until.push(now + lasts + SIDE.lingers);
        }

        this.told[kept ? "shown" : "thinned"] += 1;

        return kept;
    }

    /** Whether a sound of one of them, `away` metres off, is heard: the share kept at that distance. */
    heard(away) {
        const kept = sideKept(away, this.sounds++);

        this.told[kept ? "heard" : "hushed"] += 1;

        return kept;
    }
}
