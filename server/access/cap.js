// The cap on a world's players, and what it takes to pass 8 (generated/multiplayer_scaling_plan.md
// 3-33, gate (b), decision 2). A world played in lockstep has each of its players playing a copy
// of the whole world, step for step, and 8 is the measure of that: it's never passed, whatever the
// server's ceiling comes to. More than 8 is for a world that's all of: replicated (its players
// sent views), public and shared (so it carries the rules strangers need), on a server whose
// public worlds are ready (publicReady). The ceiling above 8 goes up a tier at a time (CAP_TIERS),
// each after its soak at 1.25 times the tier.
//
// What a public world needs is built (the plan's 6B-1 to 6B-14, Nanny Mode, Stage 2's shared
// preset's rules); what it waits on is its owner's signature of gate (b), which is a release of
// the server: CAP_RAISED, below, null as shipped. While it's null publicReady() says no and names
// that, no world can be made public (publicReason, below), no world's settings are read as public
// or shared (capWorld), and every world's cap is 8. No setting of a server's or a world's can
// stand in for it (the owner's decision): raising it is the plan's 3-37, a change to this file,
// to test/cap.test.js's pin and to CLAUDE.md's line, together.

/** The most players a world played in lockstep takes, and any world that isn't all the rule asks (core/netplay.js MOST_PLAYERS). */
export const LOCKSTEP_MOST = 8;

/** The ceilings above 8, in the order they're raised: each after gate (b), and its soak at 1.25 times it. */
export const CAP_TIERS = Object.freeze([16, 25, 50]);

/**
 * The tier this release of the server has raised the cap to (one of CAP_TIERS), or null: none,
 * as it ships. The owner's signature of gate (b), and nothing else's: not a setting, and not
 * read from anywhere. The most a server's ceiling and a world's setting go to follow from it
 * (storage/settings.js CAPS.mostPlayers).
 */
export const CAP_RAISED = null;

/** What a server lacks for public worlds while no release has raised the cap (CAP_RAISED). */
export const PUBLIC_NEEDS = Object.freeze(["a release of the server that opens public worlds and raises the cap past 8, which its owner signs once gate (b) is met (the plan's 3-37)"]);

/**
 * Whether this server's public worlds are ready (gate (b)): { ready, missing }, `missing` what
 * it still needs, as the management page's Overview shows it (Public worlds: the plan's 6B-13).
 * Never ready while no release has raised the cap (`raised`: CAP_RAISED, but for the tests).
 * Given how the server's Nanny Mode stands (`nanny`: access/nanny.js nannyReady, the plan's
 * 6B-23), what that lacks is named too: the country source's and the country list's freshness
 * are part of being ready. Once raised, it's ready only told how the server stands and finding
 * nothing lacking: what it isn't told of counts as lacking.
 */
export function publicReady({ nanny = null, retention = null, contact = null, raised = CAP_RAISED } = {}) {
    // (And the retention job run in the last day: server/retention.js, the plan's 6B-11)
    const stale = retention && retention.fresh !== true ? ["the retention job run in the last day (it hasn't: restart the server, or look at its log)"] : [];

    // (And a way to reach whoever runs it, for its privacy page: the server's `contact`)
    if (contact !== null && !String(contact).trim()) {
        stale.push("how to reach whoever runs the server (its Contact setting is empty)");
    }

    // (Raised: what it wasn't told of isn't taken on trust)
    const unknown = raised === null ? [] : [nanny ? null : "how its Nanny Mode stands (not looked at)", retention ? null : "whether its retention job has run (not looked at)", contact === null ? "how to reach whoever runs it (not looked at)" : null].filter(Boolean);
    const missing = Object.freeze([...(raised === null ? PUBLIC_NEEDS : []), ...stale, ...unknown, ...(nanny && !nanny.ready ? nanny.missing : [])]);

    return Object.freeze({ ready: missing.length === 0, missing });
}

/**
 * Whether a world may take more than 8 (`world`: { netcode, public, shared }, as its settings
 * have them; `ready`: publicReady().ready): replicated, public, shared, and the server ready.
 */
export function mayPass(world, ready) {
    return ready === true && world?.netcode === "replicated" && world.public === true && world.shared === true;
}

/** The most players a world takes: what it asks, no more than the ceiling, and no more than 8 unless it may pass it. */
export function mostFor(asked, ceiling, passes) {
    return Math.min(asked, ceiling, passes ? Infinity : LOCKSTEP_MOST);
}

/** Why a world can't ask for `asked` players (above 8, and not one that may pass it), or null. */
export function capReason(asked, world, ready) {
    if (!Number.isInteger(asked) || asked <= LOCKSTEP_MOST || mayPass(world, ready)) {
        return null;
    }

    const lacks = [world?.netcode === "replicated" ? null : "replicated", world?.public === true ? null : "public", world?.shared === true ? null : "shared"].filter(Boolean);

    return `mostPlayers above ${LOCKSTEP_MOST} is for a world that's replicated, public and shared, on a server ready for public worlds${lacks.length ? `: this one isn't ${lacks.join(" or ")}` : ": this server isn't ready for them"}.`;
}

/**
 * Why the server's ceiling can't be `value` (`now`: what it is): above 8 it's a tier (CAP_TIERS),
 * the next one up at most, on a server ready for public worlds. Or null.
 */
export function ceilingReason(value, now, ready) {
    if (!Number.isInteger(value) || value <= LOCKSTEP_MOST || value <= now) {
        return null;
    }

    if (!ready) {
        return `mostPlayersCeiling above ${LOCKSTEP_MOST} waits on this server being ready for public worlds.`;
    }

    const next = CAP_TIERS.find((tier) => tier > Math.max(now, LOCKSTEP_MOST));

    return value === next ? null : `mostPlayersCeiling goes up a tier at a time (${CAP_TIERS.join(", ")}): ${next === undefined ? "there's none above this" : `the next is ${next}`}, not ${value}.`;
}

/**
 * A world as the rule reads it, from its settings: its netcode, and whether it's public
 * (`public`) and shared (its `preset`: the plan's 2-1), which none is taken to be while no
 * release has raised the cap (`raised`: CAP_RAISED, but for the tests).
 */
export function capWorld(settings, { raised = CAP_RAISED } = {}) {
    return { netcode: settings?.netcode, public: raised !== null && settings?.public === true, shared: raised !== null && settings?.preset === "shared" };
}

/**
 * Why a world can't be public (`world`: its settings, as they'd be; `ready`: publicReady()), or
 * null: a public world plays by the shared preset (the plan's 2-1), on a server ready for public
 * worlds (gate (b)) whose `publicWorlds` is on, and keeps its players' own heroes (`rule`:
 * storage/worlds.js ruleOf; the plan's 6B-2). One that isn't asked to be public can be whatever
 * else it likes.
 */
export function publicReason(world, ready = publicReady(), { publicWorlds = true, rule = "own" } = {}) {
    if (world?.public !== true) {
        return null;
    }

    // (The server's own switch for them, off as it ships: the plan's 6B-2)
    if (publicWorlds !== true) {
        return "Public worlds are turned off on this server: turn publicWorlds on in its Settings first.";
    }

    // (Its players' heroes its own, made there and kept there: none brought from a device, none copied in)
    if (rule !== "own") {
        return "A public world keeps its players' own heroes, made in it: set its characters to own with it.";
    }

    if (world.preset !== "shared") {
        return "A public world plays by the shared preset: set preset to shared with it.";
    }

    return ready.ready === true ? null : `public waits on this server being ready for public worlds. It still needs: ${ready.missing.join("; ")}.`;
}
