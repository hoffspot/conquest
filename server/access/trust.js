// Trust tiers (generated/multiplayer_scaling_plan.md 6B-9): how far the server's public worlds
// trust a player, from its own record of them (storage/players.js) and the reports upheld of
// them (reports.js). Two tiers:
//
//   - `new`: as everyone starts. A new player can't trade with another player in a public
//     world, either way (core/netplay.js Session `mayTrade`): what a thrown-away identity is
//     made for is moving gold and goods.
//   - `established`: once they've played TRUST.minutes across TRUST.days days (UTC, as the
//     record counts them), with no report of them upheld in the last TRUST.upheldDays.
//
// Chat isn't gated by a tier (the plan's decision 4): Nanny Mode, mutes and the filter are what
// hold chat. Nothing reads a tier anywhere but a public world.

const DAY = 86400000;

/** The tiers, least trusted first. */
export const TRUST_TIERS = Object.freeze(["new", "established"]);

/** How long a player's played, on how many days, before they're established; and how long a report upheld of them holds them back. */
export const TRUST = Object.freeze({ minutes: 120, days: 2, upheldDays: 30 });

/**
 * The tier of a player by the server's record of them (`record`: { minutes, days }, or null for
 * one it doesn't know), `upheld` (ms) when a report of them was last upheld, or null, as of
 * `now` (ms).
 */
export function tierOf(record, { upheld = null, now = Date.now() } = {}) {
    const played = Number.isFinite(record?.minutes) && record.minutes >= TRUST.minutes && Number.isFinite(record?.days) && record.days >= TRUST.days;
    const clean = !Number.isFinite(upheld) || now - upheld >= TRUST.upheldDays * DAY;

    return played && clean ? "established" : "new";
}
