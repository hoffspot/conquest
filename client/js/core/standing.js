// A player's standing in their people (docs/WAR.md M4): a ladder of ranks, earned by carrying out
// what their rulers ask of them, each rank opening more of what they can ask and do:
// - work from the town halls' reeves, from the first;
// - scouting, once they're trusted;
// - an audience at the keep, work from the ruler and their steward, and the pick of its armoury;
// - then a say in what the rulers decide: where their army marches next, and war and peace.
//
// And the requests: what's asked (a letter carried, a tithe for the treasury, the enemy's numbers
// thinned, the wild cleared off the roads, an enemy scouted, a town held), by whom and where, how
// it's done, and what it's worth. Offered by `offerRequest`, from the war as it stands; carried
// out in the world, watched by the host (core/host.js); kept with the character (app/save.js).
//
// Pure data and a little bookkeeping, no DOM.

import { candidatesAt, CREATURES, tierAt } from "./creatures.js";
import { bandOf, holderOf, placesOf, placeThe } from "./places.js";
import { PARTS, SPOILS } from "./spoils.js";
import { rollTome, SPELLS } from "./spells.js";
import { ADJECTIVES, resourceWord, worksNamed } from "./war/peoples.js";
import { STAGES } from "./war/war.js";
import { hypot } from "./exact.js";
import { circleOf, rumoursNear, rumourWord, warningOf } from "./rumours.js";
import { compass, wayOf } from "./ways.js";
import { landAt } from "./worldplan/plan.js";
import { KEEP_MISSIONS, MISSIONS, MOST_MISSIONS } from "./missions.js";
import { dueAt, onTheRoad, untilOf } from "./hurry.js";
import { w } from "./words.js";

/** The ranks: each one's title, the standing it takes, and what it opens. */
export const STANDINGS = Object.freeze([
    { title: w`Commoner`, points: 0, opens: w`Work from the reeves at the town halls.` },
    { title: w`Freeholder`, points: 60, opens: w`Scouting for the reeves.` },
    { title: w`Retainer`, points: 180, opens: w`An audience at the keep, work from the ruler, and the pick of its armoury.` },
    { title: w`Knight`, points: 400, opens: w`The war table in the keep, a say in where the army marches next and where the council builds, and, serving another, when to rise.` },
    { title: w`Lord`, points: 800, opens: w`Orders for the army at the war table, and a say in war and peace.` },
    { title: w`Councillor`, points: 1500, opens: w`A seat on the council: your word weighs the most.` },
]);

/** The rank that opens each thing. */
export const OPENS = Object.freeze({ scout: 1, keep: 2, armoury: 2, defend: 2, rout: 2, convoy: 2, retake: 2, march: 3, build: 3, table: 3, escort: 3, waylay: 3, plunder: 3, seize: 3, take: 3, rise: 3, peace: 4, war: 4, orders: 4 });

/** How much a player's counsel weighs with their rulers, by rank (0 below a Knight). */
export const COUNSEL = Object.freeze([0, 0, 0, 0.4, 0.7, 1]);

/** The most requests a player carries at once (taking more). */
export const MOST_REQUESTS = 3;

/**
 * The most a player carries with those another of their party has shared with them (core/host.js
 * #shareRequest): shared, they may go past MOST_REQUESTS, but no further than this.
 */
export const MOST_CARRIED = 12;

/** How many done and failed requests are kept (the journal's last few). */
const KEEP_DONE = 12;

/**
 * What's asked, and what it's worth: each kind's title, the rank it's first offered at, how long
 * there is to do it (war turns: a minute's play each; and, as it's offered, time to finish what
 * the player was at and the way there besides: core/hurry.js untilOf), and its reward (standing
 * and gold; `each` for each foe, `perKm` for each km to go). A people's gold
 * is about what the same time fighting would bring in, a letter's mostly for the way there (a
 * reeve's go 0.3 to 2 km, most of them nearly 1: 16 to 37 gold, most of them about 23); the
 * guilds' a little more for the same work, as they pay in gold and merit, not standing.
 */
export const REQUESTS = Object.freeze({
    message: { title: w`A letter to carry`, rank: 0, turns: 12, reward: { standing: 10, gold: 12, perKm: { standing: 5, gold: 12 } } },
    tithe: { title: w`A tithe for the treasury`, rank: 0, turns: 30, reward: { standing: 0, gold: 0 } },
    bounty: { title: w`Thin their numbers`, rank: 0, turns: 60, reward: { standing: 4, gold: 8, each: { standing: 6, gold: 6 } } },
    wild: { title: w`Clear the roads`, rank: 0, turns: 45, reward: { standing: 6, gold: 8, each: { standing: 8, gold: 5 } } },
    scout: { title: w`Scouting`, rank: OPENS.scout, turns: 40, reward: { standing: 25, gold: 30 } },
    defend: { title: w`Hold the town`, rank: OPENS.defend, turns: null, reward: { standing: 50, gold: 60 } },
    rout: { title: w`Break the camp`, rank: OPENS.rout, turns: 40, reward: { standing: 60, gold: 80 } },
    escort: { title: w`See the envoy there`, rank: OPENS.escort, turns: null, reward: { standing: 70, gold: 80 } },
    waylay: { title: w`Stop their envoy`, rank: OPENS.waylay, turns: null, reward: { standing: 70, gold: 100 } },
    // (The works and their convoys: docs/WAR.md *Convoys*)
    convoy: { title: w`See the convoy in`, rank: OPENS.convoy, turns: null, reward: { standing: 45, gold: 60 } },
    plunder: { title: w`Fall on their convoy`, rank: OPENS.plunder, turns: null, reward: { standing: 55, gold: 80 } },
    retake: { title: w`Win back the works`, rank: OPENS.retake, turns: 40, reward: { standing: 50, gold: 70 } },
    seize: { title: w`Take their works`, rank: OPENS.seize, turns: 40, reward: { standing: 70, gold: 90 } },
    // (An enemy's town taken, its whole garrison put to the sword: docs/WAR.md *Standing armies*)
    take: { title: w`Take the town`, rank: OPENS.take, turns: 60, reward: { standing: 120, gold: 160 } },
    // The adventurers' guild's contracts (M8): open to any registered adventurer, of any people,
    // paid in gold and the guild's merit, never their people's standing; `rank` here is the guild
    // rank each is first offered at (GUILD_RANKS)
    beasts: { title: w`Beasts on the roads`, rank: 0, turns: 45, reward: { standing: 0, gold: 10, each: { standing: 0, gold: 7 }, merit: 3 } },
    hunt: { title: w`A bounty`, rank: 1, turns: 60, reward: { standing: 0, gold: 8, each: { standing: 0, gold: 6 }, merit: 4 } },
    camp: { title: w`The camp outside the walls`, rank: 2, turns: 40, reward: { standing: 0, gold: 70, merit: 6 } },
    parts: { title: w`Wanted at the guild`, rank: 0, turns: 60, reward: { standing: 0, gold: 4, share: 1.6, merit: 2 } },
    // (A place said to be out there, still to be found, gone near enough to see: what's said of it,
    // core/rumours.js; nothing lost for letting it run out)
    survey: { title: w`A look round`, rank: 0, turns: 45, reward: { standing: 0, gold: 12, merit: 2 } },
    // (A sealed package to another town's guild, on the way to strangers: offerCourier)
    courier: { title: w`A sealed package`, rank: 0, turns: 12, reward: { standing: 0, gold: 14, perKm: { standing: 0, gold: 14 }, merit: 3 } },
    // (A place held by outlaws or the dead put to the sword: more for a bigger place, and more for
    // each tier of its land's danger; its merit by its size)
    clear: { title: w`Put them to the sword`, rank: 0, turns: 90, reward: { standing: 0, gold: 30, size: { small: 0, medium: 25, large: 60 }, tier: 9, merit: { small: 4, medium: 7, large: 12 } } },
});

/**
 * The adventurers' guilds' ranks (docs/WAR.md M8): one card, good at every branch, earned by the
 * merit of the guilds' contracts done (and only by them: a people's requests give standing, the
 * guilds' merit). Each rank's title, the merit it takes, and what the guilds give at it: the work
 * it opens (REQUESTS' `rank`, and the biggest place to clear, GUILD_SIZES), how many more foes or
 * parts each contract asks for than a Copper's (`more`), the least level of beasts asked for
 * (`level`: as near as the land has them), what it pays, times the Copper's (`pay`), and what a
 * step through the guild's portals costs them, times the Copper's (`fare`: core/portals.js).
 */
export const GUILD_RANKS = Object.freeze([
    { title: w`Copper`, merit: 0, more: 0, level: 1, pay: 1, fare: 1, opens: w`Beasts on the roads, parts wanted at the guild, sealed packages, and the small places to clear.` },
    { title: w`Iron`, merit: 10, more: 1, level: 1, pay: 1.1, fare: 0.8, opens: w`Bounties on the soldiers of a people at war, more of everything asked, and a fifth off the portals.` },
    { title: w`Bronze`, merit: 30, more: 1, level: 2, pay: 1.25, fare: 0.6, opens: w`The camps outside the walls, the middling places to clear, beasts of level 2 or more, and two fifths off the portals.` },
    { title: w`Silver`, merit: 70, more: 2, level: 3, pay: 1.4, fare: 0.4, opens: w`Beasts of level 3 or more, more of everything asked, and three fifths off the portals.` },
    { title: w`Gold`, merit: 140, more: 3, level: 4, pay: 1.6, fare: 0.2, opens: w`The great places to clear, beasts of level 4 or more, more of everything asked, and four fifths off the portals.` },
    { title: w`Mithril`, merit: 250, more: 4, level: 5, pay: 1.8, fare: 0, opens: w`The hardest work the guilds have, beasts of level 5 or more, the best pay, and the portals free.` },
]);

/**
 * A guild's beasts out towards a place round its town the player's still to find (offerContract):
 * their hunting ground `share` of the way there from the town, or nearer the place if that leaves
 * it more than `beyond` metres past it (m), and never further out than GUILD_REACH; those brought
 * down counted within `reach` of it (m). Towards places at least `least` metres from the town (any
 * nearer, the town's own beasts are hunted near enough), and no more than `above` tiers past the
 * beasts the player's guild rank sends them against (GUILD_RANKS' `level`): never the hells.
 */
export const HUNTING = Object.freeze({ share: 0.6, beyond: 350, reach: 500, least: 700, above: 1 });

/** The guild rank at which each size of place held is first given to clear (and from it, the biggest near). */
export const GUILD_SIZES = Object.freeze({ small: 0, medium: 2, large: 4 });

/** The guild rank from which the guilds want the dearer half of the parts they want (dearest). */
export const GUILD_DEARER = 2;

/** A guild's contract failed (let run out) or given up: merit lost (never a rank earned). */
export const GUILD_FAILED = 2;

/**
 * How far from its town (m) everything a guild's contract asks for is: the beasts and soldiers
 * brought down (counted only there), the creatures whose parts it wants (those living within it),
 * the camp broken up, and the place held by outlaws or the dead put to the sword.
 */
export const GUILD_REACH = 1500;

/**
 * How far from its middle a people's soldiers stand and walk (m): a town's guards and patrols (a
 * capital's edge, and its patrols' round past it: war/muster.js), and a camp's sentries. A
 * people's town or camp is within a guild's reach if its middle is this much nearer than that.
 */
export const SOLDIERS_OUT = Object.freeze({ town: 150, camp: 40 });

// How near an enemy army's camp is to a town for it to threaten it (metres: war.js REACH.threat)
const THREAT = 1000;

// The creatures whose parts the guilds want: those found anywhere, not too far out (the first
// three tiers)
const WANTED_FROM = Object.freeze(Object.keys(SPOILS).filter((id) => !CREATURES[id].people && !CREATURES[id].perilous && CREATURES[id].tiers[0] <= 3));

// A creature's parts (spoils.js), by their ids
const partsOf = (id) => SPOILS[id].items.map(({ id: item }) => item).filter((item) => PARTS[item]);

/**
 * What the guilds want brought in (docs/WILDS.md): the parts of the creatures found anywhere, not
 * too far out (the first three tiers), by their ids. Each guild wants those of the creatures that
 * live within its reach.
 */
export const WANTED_PARTS = Object.freeze([...new Set(WANTED_FROM.flatMap(partsOf))]);

// How far apart (m) the land within a guild's reach is looked at
const LAND_STEP = 100;

// A thing's name for more than one ("wolf fangs", "slime jelly", "frog legs")
const many = (label) => (/(s|y|dust|silk|meat|jelly|blood|skin)$/i.test(label) ? label.toLowerCase() : w`${label.toLowerCase()}s##more than one of a thing`);

/**
 * How near (m) a player goes to see what they're scouting, to be there to hold a town (from its
 * middle), to be with an envoy or a convoy, and at a works to win it.
 */
export const REQUEST_REACH = Object.freeze({ scout: 220, defend: 180, rout: 150, escort: 60, convoy: 60, works: 120, take: 150, survey: 150 });

/** What the keep's gift is worth more than a reeve's (its rewards, times this). */
export const KEEP_REWARD = 1.5;

/** What goes into the treasury (the war's gold) for each gold piece tithed. */
export const TITHE_RATE = 0.25;

/** A request that fails (let run out, or lost): standing lost. */
export const FAILED = 5;

/**
 * The armoury's gift for each rank from a Retainer up, once each: a piece of their people's
 * uniform (`people`), or something for the weapon the player carries (a hero's `weapon`, as
 * progress.js ITEMS knows it): a shield for one that leaves a hand free (`withShield`), else a
 * helm. (Its bonuses are rolled as it's given: core/gear.js rollGear)
 */
export function armouryGift(rank, weapon, withShield, people = "human") {
    switch (rank) {
        case 2:
            return { id: "hauberk", quality: "fine", people };
        case 3:
            return { id: weapon, quality: "masterwork" };
        case 4:
            return withShield ? { id: "shield", quality: "masterwork", people } : { id: "helm", quality: "masterwork", people };
        case 5:
            return { id: weapon, quality: "legendary" };
        default:
            return null;
    }
}

const apart = ([ax, ay], [bx, by]) => hypot(ax - bx, ay - by);

// The words for a people's soldiers ("orcish soldiers")
const soldiersOf = (realm) => w`${ADJECTIVES[realm] ?? realm} soldiers`;

// Which towns have someone to take a letter to: a reeve at a town hall, or the steward at a keep
const HALLED = Object.freeze(["town", "city", "capital"]);

/**
 * What a player could be asked to do now: one request (or null: nothing wanted), chosen by
 * `random` (random.js) from what their people need, as the war (war/war.js) stands.
 *
 * @param {object} options
 * @param {object} options.war - The war.
 * @param {string} options.realm - The player's people (a realm's id).
 * @param {string} options.town - Where the one asking sits (a war town's id).
 * @param {string} options.post - "hall" (a town's reeve) or "keep" (the ruler, or their steward).
 * @param {string} options.giver - Who's asking: { id, name, title }.
 * @param {number} options.rank - The player's rank.
 * @param {object[]} [options.held] - The requests they carry (not asked twice).
 * @param {object} options.random - Random numbers (random.js).
 */
export function offerRequest({ war, realm, town: townId, post, giver, rank, held = [], random }) {
    const town = war.town(townId);
    const liege = war.liege(realm);

    if (!town || !war.realm(realm)?.alive || war.liege(town.owner) !== liege || held.length >= MOST_REQUESTS) {
        return null;
    }

    const kinds = [];
    const has = (kind, key) => held.some((request) => request.kind === kind && (key === undefined || request.key === key));
    const enemies = war.enemiesOf(liege);

    // A letter, to another town of their own
    const others = war.towns
        .filter((each) => each.id !== town.id && each.owner === realm && HALLED.includes(each.kind))
        .sort((a, b) => apart(a.at, town.at) - apart(b.at, town.at))
        .slice(0, 3)
        .filter((each) => !has("message", each.id));

    if (others.length) {
        kinds.push("message");
    }

    // A tithe, while the treasury's thin; or, while they serve another, for the rising (M10)
    const rising = war.oppressor?.(realm) && town.owner === realm ? war.oppressor(realm) : null;

    if ((war.realm(realm).treasury < 40 || rising) && !has("tithe")) {
        kinds.push("tithe");
    }

    // Their enemies' soldiers thinned; or the wild off the roads, in peace
    if (enemies.length && !has("bounty")) {
        kinds.push("bounty");
    }

    if (!has("wild")) {
        kinds.push("wild");
    }

    // An enemy camp or army near, or the nearest enemy town, scouted
    const scouting = rank >= OPENS.scout ? scoutable(war, liege, town).filter(({ key }) => !has("scout", key)) : [];

    if (scouting.length) {
        kinds.push("scout");
    }

    // One of their towns under threat, held (a reeve's own; any of them, from the keep)
    const threatened = rank >= OPENS.defend ? threatenedTowns(war, realm).filter(({ town: each }) => (post === "keep" || each.id === town.id) && !has("defend", each.id)) : [];

    if (threatened.length) {
        kinds.push("defend", "defend");
    }

    // An enemy camp before one of their towns broken up (the reeve's own; any of them, from the keep)
    const camps = rank >= OPENS.rout ? threatenedTowns(war, realm).filter(({ town: each, camp }) => (post === "keep" || each.id === town.id) && !has("rout", camp.id)) : [];

    if (camps.length) {
        kinds.push("rout");
    }

    // The keep's envoys seen safe on the road, and an enemy's stopped (from a Knight up): those a
    // player setting out from here could meet on it before it ends (core/hurry.js onTheRoad)
    const met = (force) => onTheRoad(town.at, force, war.turn).met;
    const envoys = post === "keep" ? war.forces.filter((force) => force.kind === "envoy" && met(force)) : [];
    const ours = rank >= OPENS.escort ? envoys.filter((envoy) => war.liege(envoy.realm) === liege && !has("escort", envoy.id)) : [];
    const theirs = rank >= OPENS.waylay ? envoys.filter((envoy) => war.hostile(liege, war.liege(envoy.realm)) && !has("waylay", envoy.id)) : [];

    if (ours.length) {
        kinds.push("escort");
    }

    if (theirs.length) {
        kinds.push("waylay");
    }

    // The keep's convoys seen in with their goods, and an enemy's fallen on; the people's works
    // others hold won back, and an enemy's taken (the works and their goods are what the war's
    // towers and garrisons are built of)
    const convoys = post === "keep" ? war.forces.filter((force) => force.kind === "convoy" && force.cargo && !force.back && met(force)) : [];
    const ourConvoys = rank >= OPENS.convoy ? convoys.filter((convoy) => war.liege(convoy.realm) === liege && !has("convoy", convoy.id)) : [];
    const theirConvoys = rank >= OPENS.plunder ? convoys.filter((convoy) => war.hostile(liege, war.liege(convoy.realm)) && !has("plunder", convoy.id)) : [];
    const works = post === "keep" ? (war.works ?? []) : [];
    // (Won back from brigands, or from a people at war with them: there's no winning works from
    // one at peace)
    const lost = rank >= OPENS.retake ? works.filter((each) => war.liege(each.race) === liege && (each.held || war.hostile(liege, war.liege(each.owner))) && !has("retake", each.id)) : [];
    const theirWorks = rank >= OPENS.seize ? works.filter((each) => !each.held && war.hostile(liege, war.liege(each.owner)) && war.liege(each.race) !== liege && !has("seize", each.id)) : [];

    // An enemy's town taken, its whole garrison put to the sword, while the age lets towns of its
    // kind be taken (docs/WAR.md *Standing armies*)
    const takeable = post === "keep" && rank >= OPENS.take ? war.towns.filter((each) => war.hostile(liege, war.liege(each.owner)) && STAGES[war.stage].take.includes(each.kind) && !has("take", each.id)) : [];

    for (const [kind, found] of [["convoy", ourConvoys], ["plunder", theirConvoys], ["retake", lost], ["seize", theirWorks], ["take", takeable]]) {
        if (found.length) {
            kinds.push(kind);
        }
    }

    if (!kinds.length) {
        return null;
    }

    // (The keep asks the weightier things when it can)
    const weighty = kinds.filter((kind) => ["scout", "defend", "rout", "escort", "waylay", "convoy", "plunder", "retake", "seize", "take", "bounty"].includes(kind));
    const kind = random.pick(post === "keep" && weighty.length ? weighty : kinds);
    const times = post === "keep" ? KEEP_REWARD : 1;
    const worth = (standing, gold) => ({ standing: Math.round(standing * times), gold: Math.round(gold * times) });
    const { title, turns, reward } = REQUESTS[kind];
    const from = { id: giver.id, name: giver.name, title: giver.title, town: town.id, townName: town.name, post };
    const base = { kind, title, from, given: war.turn, state: "open", count: 0 };
    // (Its time, with time to finish what they were at and the way there besides; and the turn
    // they'd have had their chance by: core/hurry.js, docs/WAR.md *A fair chance*)
    const timeFor = (at) => untilOf(war.turn, turns, town.at, at);
    const dueBy = (at) => dueAt(town.at, at, war.turn);
    const meetBy = (force) => onTheRoad(town.at, force, war.turn).due;

    switch (kind) {
        case "message": {
            const to = random.pick(others);
            const km = apart(to.at, town.at) / 1000;
            const whom = to.kind === "capital" ? w`the steward at the keep in ${to.name}` : w`the reeve at ${to.name}'s town hall`;

            return {
                ...base,
                key: to.id,
                target: { town: to.id, name: to.name, at: [...to.at], post: to.kind === "capital" ? "keep" : "hall" },
                text: w`Carry this letter to ${whom}. It's sealed: see it stays that way.`,
                until: untilOf(war.turn, turns, town.at, to.at),
                reward: worth(reward.standing + reward.perKm.standing * km, reward.gold + reward.perKm.gold * km),
            };
        }
        case "tithe": {
            const amount = 20 + 10 * Math.min(4, rank + war.stage);

            const text = rising ? w`Quietly, now. We're putting by arms against ${war.realm(rising).name}, for when the day comes. Bring ${amount} gold for them.` : w`The treasury's thin. Bring ${amount} gold for it, and it won't be forgotten.`;

            return { ...base, key: "tithe", target: { gold: amount }, text, until: untilOf(war.turn, turns), reward: worth(amount / 2, 0) };
        }
        case "bounty": {
            const foe = random.pick(enemies);
            const need = 2 + Math.min(4, rank) + random.int(0, 1);

            return {
                ...base,
                key: foe,
                target: { realm: foe, need },
                text: w`We're at war with ${war.realm(foe).name}. Bring down ${need} of the ${soldiersOf(foe)}, wherever you find them.`,
                until: untilOf(war.turn, turns),
                reward: worth(reward.standing + reward.each.standing * need, reward.gold + reward.each.gold * need),
            };
        }
        case "wild": {
            const need = 1 + Math.min(2, rank);

            return {
                ...base,
                key: "wild",
                target: { wild: true, need },
                text: need === 1 ? w`Beasts and worse have been at travellers on the roads round ${town.name}. Put an end to one of them.` : w`Beasts and worse have been at travellers on the roads round ${town.name}. Put an end to ${need} of them.`,
                until: untilOf(war.turn, turns),
                reward: worth(reward.standing + reward.each.standing * need, reward.gold + reward.each.gold * need),
            };
        }
        case "scout": {
            const { key, target, what } = random.pick(scouting);

            const going = war.force(target.force)?.path?.at(-1) ?? target.at;

            return { ...base, key, target, text: w`Go and look at ${what}: how many, how armed, how dug in. Then come back and tell me.`, until: Math.max(timeFor(target.at), timeFor(going)), reward: worth(reward.standing, reward.gold) };
        }
        case "defend": {
            const { town: held, camp } = random.pick(threatened);

            return {
                ...base,
                key: held.id,
                target: { town: held.id, name: held.name, at: [...held.at], camp: camp.id, realm: camp.realm },
                text: w`${war.realm(camp.realm).name} have camped within a march of ${held.name}. Get there, and help hold it until they're gone.`,
                until: null,
                due: dueBy(held.at),
                reward: worth(reward.standing, reward.gold),
            };
        }
        case "rout": {
            const { town: held, camp } = random.pick(camps);

            return {
                ...base,
                key: camp.id,
                target: { force: camp.id, realm: camp.realm, at: [...camp.at], town: held.id, name: held.name },
                text: w`${war.realm(camp.realm).name} have a camp outside ${held.name}. Take what help you can find, and break it up: bring its soldiers down until it's too few to hold.`,
                until: timeFor(camp.at),
                due: dueBy(camp.at),
                reward: worth(reward.standing, reward.gold),
            };
        }
        case "escort": {
            const envoy = random.pick(ours);
            const to = war.realm(envoy.target);

            return {
                ...base,
                key: envoy.id,
                target: { force: envoy.id, realm: envoy.target, at: [...envoy.at], name: w`our envoy to ${to.name}` },
                text: w`Our envoy is on the road to ${to.name}, and not everyone wants them to get there. Find them, and see them safe to ${war.town(to.seat)?.name ?? w`their seat`}.`,
                until: null,
                due: meetBy(envoy),
                reward: worth(reward.standing, reward.gold),
            };
        }
        case "waylay": {
            const envoy = random.pick(theirs);
            const from = war.realm(envoy.realm);

            return {
                ...base,
                key: envoy.id,
                target: { force: envoy.id, realm: envoy.realm, at: [...envoy.at], name: w`the envoy of ${from.name}` },
                text: w`${from.name} have an envoy on the road, and whatever they carry, it's no good to us. See they don't get where they're going.`,
                until: null,
                due: meetBy(envoy),
                reward: worth(reward.standing, reward.gold),
            };
        }
        case "convoy": {
            const convoy = nearestTo(ourConvoys, town.at);
            const [load, amount] = Object.entries(convoy.cargo)[0];
            const to = war.town(convoy.target);

            return {
                ...base,
                key: convoy.id,
                target: { force: convoy.id, realm: convoy.realm, at: [...convoy.at], name: w`our convoy of ${resourceWord(load)}`, works: convoy.home },
                text: w`A convoy of ${Math.round(amount)} ${resourceWord(load)} is on the road from ${worksName(war, convoy.home)} to ${to?.name ?? w`the seat`}, and there are those who'd have it. Find it, and see it in.`,
                until: null,
                due: meetBy(convoy),
                reward: worth(reward.standing, reward.gold),
            };
        }
        case "plunder": {
            const convoy = nearestTo(theirConvoys, town.at);
            const [load] = Object.keys(convoy.cargo);
            const from = war.realm(convoy.realm);

            return {
                ...base,
                key: convoy.id,
                target: { force: convoy.id, realm: convoy.realm, at: [...convoy.at], name: w`the convoy of ${from.name}`, works: convoy.home },
                text: w`${from.name} have a convoy of ${resourceWord(load)} on the road from ${worksName(war, convoy.home)}: their towers and garrisons are built of it. Fall on it, bring its guard down, and its goods are ours.`,
                until: null,
                due: meetBy(convoy),
                reward: worth(reward.standing, reward.gold),
            };
        }
        case "retake": {
            const works = nearestTo(lost, town.at);
            const name = worksName(war, works.id);

            return {
                ...base,
                key: works.id,
                target: { works: works.id, at: [...works.at], name: worksBare(war, works.id), realm: works.held ? null : works.owner },
                text: works.held
                    ? w`Brigands hold ${name}, and nothing comes from it. Put them to the sword, and it's ours again.`
                    : w`${war.realm(works.owner).name} hold ${name}, and its goods go to them. Bring its guard down, and win it back for us.`,
                until: timeFor(works.at),
                reward: worth(reward.standing, reward.gold),
            };
        }
        case "seize": {
            const works = nearestTo(theirWorks, town.at);
            return {
                ...base,
                key: works.id,
                target: { works: works.id, at: [...works.at], name: worksBare(war, works.id), realm: works.owner },
                text: w`${worksFirst(war, works.id)} keeps ${war.realm(works.owner).name} in ${YIELDED[works.kind] ?? w`goods`}. Bring its guard down and it's ours, and its goods with it.`,
                until: timeFor(works.at),
                reward: worth(reward.standing, reward.gold),
            };
        }
        case "take": {
            const there = nearestTo(takeable, town.at);
            const quarters = there.kind === "village" ? "guardhouse" : "barracks";

            return {
                ...base,
                key: there.id,
                target: { town: there.id, at: [...there.at], name: there.name, realm: there.owner, quarters },
                // (Each quarters' sentence whole: a guardhouse isn't a barracks in any language)
                text:
                    quarters === "guardhouse"
                        ? w`${there.name} is held by ${war.realm(there.owner).name}. Put its whole garrison to the sword: its guards and patrols, and the guardsmen and their captain in its guardhouse, and it's ours: our soldiers in it, and its taxes ours.`
                        : w`${there.name} is held by ${war.realm(there.owner).name}. Put its whole garrison to the sword: its guards and patrols, and the guardsmen and their captain in its barracks, and it's ours: our soldiers in it, and its taxes ours.`,
                until: timeFor(there.at),
                reward: worth(reward.standing, reward.gold),
            };
        }
        default:
            return null;
    }
}

// What each kind of works yields, in words
const YIELDED = Object.freeze({ "lumber mill": w`timber`, mine: w`iron`, quarry: w`stone` });

// A works, by name: "the Calbury lumber mill"
const worksName = (war, id) => {
    const works = war.workAt?.(id);

    return works ? worksNamed(works) : w`their works`;
};

// The same beginning a sentence, "The Calbury lumber mill", and as a request's target has it,
// "Calbury lumber mill": each whole, for another language to say its own way
const worksFirst = (war, id) => {
    const works = war.workAt?.(id);

    return works ? worksNamed(works, "first") : w`Their works`;
};

const worksBare = (war, id) => {
    const works = war.workAt?.(id);

    return works ? worksNamed(works, "bare") : w`their works`;
};

// The one of `things` (each with its `at`) nearest a point
const nearestTo = (things, at) => things.reduce((best, each) => (apart(each.at, at) < apart(best.at, at) ? each : best));

/**
 * How likely a guild's contract of each kind is to pay a spell's tome besides its gold (from the
 * guild's library: spells.js TOMES, as rare as each is): breaking a camp always, a bounty now and
 * then.
 */
export const GUILD_TOMES = Object.freeze({ camp: 1, hunt: 0.35, clear: 0.5 });

// A tome offered with a contract, in words
const fromTheLibrary = (tome) => w`The guild will add the Tome of ${SPELLS[tome].label} from its library.`;

/**
 * A contract from an adventurers' guild's board in a town (docs/WAR.md M8), for anyone of any
 * people (no standing needed, and none given: gold), everything it asks for within GUILD_REACH of
 * the town: beasts off the roads round it (or, with a place out there the player's still to find,
 * on a hunting ground most of the way to it: HUNTING, the clerk warning of what's past it:
 * core/rumours.js warningOf); a
 * look round where a place they're still to find is said to be (`survey`); a bounty on the soldiers of a people at war with those
 * who hold it, who have a town or a camp near; creatures' parts, of those found near (as strong as
 * they are there for whoever's asking: as far from their `home`); the camp outside it broken up; a place near held by outlaws or the dead put to the sword, its leader with
 * them (core/places.js). Null if there's nothing on the board they haven't got already.
 * Nothing's offered that's against the asker's own people or their friends, whose soldiers they
 * can't fight (`realm`: a bounty, a camp); and each has time to finish what they were at and the
 * way there in its time (core/hurry.js untilOf).
 * @param {object} options
 * @param {object} options.war - The war (war.js).
 * @param {string} options.town - The town the guild's in (an id).
 * @param {object} options.giver - Who's at the counter: { id, name, title }.
 * @param {string} [options.realm] - Whoever's asking's people (a realm's id): none, any.
 * @param {number[]} [options.home] - Where whoever's asking starts ([x, y] metres: their people's
 *   start town's middle, the wild tamest near it: creatures.js tierAt); the town's own if not given.
 * @param {object[]} [options.held] - The requests they carry.
 * @param {object[]} [options.also] - What's on the board already (none of it offered twice).
 * @param {number} [options.guildRank] - Their rank in the guilds (GUILD_RANKS): the work it opens,
 *   and how hard it is.
 * @param {object} [options.explored] - What they've found of the world (core/explored.js): the
 *   places round the town still to find (core/rumours.js rumoursNear). None without it.
 * @param {object} options.random - Random numbers (random.js).
 */
export function offerContract({ war, town: townId, giver, realm = null, home = null, held = [], also = [], guildRank = 0, explored = null, random }) {
    const town = war.town(townId);

    if (!town || held.length >= MOST_REQUESTS) {
        return null;
    }

    const grade = gradeOf(guildRank);
    const opened = (kind) => REQUESTS[kind].rank <= grade.rank;
    const has = (kind, key) => [...held, ...also].some((request) => request.kind === kind && request.key === key);
    const holders = war.liege(town.owner);
    const soldiers = opened("hunt") ? soldiersNear(war, town) : new Map();
    // (None of the asker's own people, nor their friends': there's no fighting them, core/host.js canFight)
    const fightable = (other) => !realm || !war.friendly(realm, other);
    const foes = war.enemiesOf(holders).filter((foe) => soldiers.has(foe) && fightable(foe) && !has("hunt", foe));
    const camps = opened("camp") ? war.camps.filter((camp) => war.hostile(camp.realm, town.owner) && fightable(camp.realm) && apart(camp.at, town.at) <= THREAT && apart(camp.at, town.at) + SOLDIERS_OUT.camp <= GUILD_REACH && !has("camp", camp.id)) : [];
    const wanted = dearest(wantedNear(war, town, home ?? town.at), grade.rank >= GUILD_DEARER).filter((part) => !has("parts", part));
    const occupied = biggest(heldNear(war, town).filter(({ place }) => GUILD_SIZES[place.size] <= grade.rank)).filter(({ place }) => !has("clear", place.id));
    // (The places round the town they're still to find, none too far past what their rank sends
    // them against, the nearest first; and those not yet asked to be looked at)
    const unfound = explored && war.plan ? rumoursNear(war.plan, town.at, explored).filter((place) => tierAt(place.at, [home ?? town.at], landAt(war.plan, ...place.at).biome) <= grade.level + HUNTING.above) : [];
    const unseen = unfound.filter(({ id }) => !has("survey", id));
    const kinds = [...(has("beasts", town.id) ? [] : ["beasts", "beasts"]), ...(foes.length ? ["hunt"] : []), ...(camps.length ? ["camp", "camp"] : []), ...(wanted.length ? ["parts", "parts"] : []), ...(occupied.length ? ["clear", "clear"] : []), ...(unseen.length ? ["survey"] : [])];

    if (!kinds.length) {
        return null;
    }

    const kind = random.pick(kinds);
    const { title, turns, reward } = REQUESTS[kind];
    const base = { kind, title, from: guildOf(town, giver), given: war.turn, state: "open", count: 0 };
    // (Paid as the rank has it, and the contract's merit to the guild)
    const pay = (gold, merit = reward.merit) => ({ standing: 0, gold: Math.round(gold * grade.pay), merit });
    // (How many of the foes or parts asked for: a few, and more for a higher rank)
    const asked = (least) => least + grade.more + random.int(0, 2);
    // (Where the foes brought down count: within the guild's reach of its town)
    const near = { town: town.id, name: town.name, at: [...town.at], reach: GUILD_REACH };
    const within = w`within ${GUILD_REACH / 1000} km of ${town.name}`;

    switch (kind) {
        case "beasts": {
            // (Out towards the nearest place they're still to find, if there's one: on a hunting
            // ground most of the way there, the clerk warning of what's past it)
            const towards = unfound.find((place) => place.far >= HUNTING.least);
            const ground = towards ? groundTowards(town.at, towards.at) : null;
            // (Of the level the rank asks for, as near as the land where they count has it: round
            // the town, or on the hunting ground)
            const level = grade.level > 1 ? Math.min(grade.level, levelNear(war.plan, ground ?? town.at, home ?? town.at, ground ? HUNTING.reach : GUILD_REACH)) : 1;
            const need = asked(2);
            const paid = pay(reward.gold + reward.each.gold * need);

            if (ground) {
                const hunting = { town: null, name: w`the hunting ground`, at: ground, reach: HUNTING.reach };

                return {
                    ...base,
                    key: town.id,
                    target: { wild: true, need, level, near: hunting, at: [...ground], name: hunting.name, towards: towards.id },
                    text:
                        level > 1
                            ? w`Wanted: someone to see off the beasts troubling the farms out ${wayOf(town, ground)}. ${need} of them, level ${level} or more, within ${HUNTING.reach} m of there, and the farmers will breathe again. Don't go much further out, mind. ${warningOf(towards)}`
                            : w`Wanted: someone to see off the beasts troubling the farms out ${wayOf(town, ground)}. ${need} of them, within ${HUNTING.reach} m of there, and the farmers will breathe again. Don't go much further out, mind. ${warningOf(towards)}`,
                    until: untilOf(war.turn, turns, town.at, ground),
                    reward: paid,
                };
            }

            return {
                ...base,
                key: town.id,
                target: { wild: true, need, level, near },
                text:
                    level > 1
                        ? w`Wanted: someone to see off the beasts on the roads round ${town.name}. ${need} of them, level ${level} or more, ${within}, and the carters will breathe again.`
                        : w`Wanted: someone to see off the beasts on the roads round ${town.name}. ${need} of them, ${within}, and the carters will breathe again.`,
                until: untilOf(war.turn, turns),
                reward: paid,
            };
        }
        case "survey": {
            // (The nearest place they're still to find, round about where it's said to be: its
            // circle on the world map, core/rumours.js circleOf)
            const [place] = unseen;
            const { at, radius } = circleOf(place.id, place.at);

            return {
                ...base,
                key: place.id,
                target: { place: place.id, at, radius, name: w`somewhere ${compass(town.at, at)} of ${town.name}` },
                text: w`Folk in ${town.name} are saying: "${rumourWord(war.plan, place, town)}" The guild wants to know what's out there. Go near enough to see it, then come back and tell us. No need to fight it.`,
                until: untilOf(war.turn, turns, town.at, at),
                reward: pay(reward.gold),
            };
        }
        case "hunt": {
            const foe = random.pick(foes);
            const need = asked(2);
            const tome = random.chance(GUILD_TOMES.hunt) ? rollTome(random) : null;
            const [nearest] = soldiers.get(foe);
            const where = nearest.camp ? w`They have a camp ${wayOf(town, nearest.at)}.` : w`They hold ${nearest.name}, ${wayOf(town, nearest.at)}.`;

            return {
                ...base,
                key: foe,
                target: { realm: foe, need, near },
                text: tome
                    ? w`Bounty, posted for ${war.realm(holders).name}: ${need} of the ${soldiersOf(foe)}, brought down ${within}. ${where} ${fromTheLibrary(tome)}`
                    : w`Bounty, posted for ${war.realm(holders).name}: ${need} of the ${soldiersOf(foe)}, brought down ${within}. ${where}`,
                until: untilOf(war.turn, turns),
                reward: { ...pay(reward.gold + reward.each.gold * need), ...(tome ? { tome } : {}) },
            };
        }
        case "parts": {
            // (Creatures' parts brought in: a few of the cheapest, fewer of the dearer; paid more
            // than the guild would give for them over the counter)
            const part = random.pick(wanted);
            const { label, worth } = PARTS[part];
            const need = asked(worth <= 4 ? 3 : 2);
            const paid = pay(reward.gold + worth * need * reward.share);

            return { ...base, key: part, target: { part, name: label, need }, text: w`Wanted at the guild in ${town.name}: ${need} ${many(label)}, for the makers who use them. What they come off lives round here. ${paid.gold} gold for the lot, brought in.`, until: untilOf(war.turn, turns), reward: paid };
        }
        case "camp": {
            const camp = random.pick(camps);
            const tome = random.chance(GUILD_TOMES.camp) ? rollTome(random) : null;

            return { ...base, key: camp.id, target: { force: camp.id, realm: camp.realm, at: [...camp.at], town: town.id, name: town.name }, text: tome ? w`${war.realm(camp.realm).name} have a camp outside ${town.name}, ${wayOf(town, camp.at)}, and the merchants want it gone. Break it up. ${fromTheLibrary(tome)}` : w`${war.realm(camp.realm).name} have a camp outside ${town.name}, ${wayOf(town, camp.at)}, and the merchants want it gone. Break it up.`, until: untilOf(war.turn, turns, town.at, camp.at), due: dueAt(town.at, camp.at, war.turn), reward: { ...pay(reward.gold), ...(tome ? { tome } : {}) } };
        }
        case "clear": {
            const { place, holder, tier } = random.pick(occupied);
            const name = place.name ?? placeThe(place.kind);
            const way = wayOf(town, place.at);
            const tome = random.chance(GUILD_TOMES.clear) ? rollTome(random) : null;
            const text =
                holder === "dead"
                    ? w`The dead walk at ${name}, ${way}, and no one will go near it. Lay them to rest, the ${CREATURES[bandOf(place, holder).leader].name.toLowerCase()} that leads them with them.`
                    : w`Outlaws hold ${name}, ${way}, and rob all who pass. Put them to the sword, their chief with them.`;

            return {
                ...base,
                key: place.id,
                target: { place: place.id, holder, at: [...place.at], name, kind: place.kind },
                text: tome ? w`${text} ${fromTheLibrary(tome)}##sentence, sentence` : text,
                until: untilOf(war.turn, turns, town.at, place.at),
                reward: { ...pay(reward.gold + reward.size[place.size] + reward.tier * tier, reward.merit[place.size]), ...(tome ? { tome } : {}) },
            };
        }
        default:
            return null;
    }
}

/**
 * A guild's courier work (docs/WAR.md M8), offered on its board beside its contract: a sealed
 * package to the guild in another town, on the way to a people the player's aren't friends with
 * (neutral, at war, or not met: war.js relation), so the player sees where they are. The nearest
 * town of such a people is found (a town, city or capital), then the town of the player's own
 * people or their friends (war.js friendly) nearest it, and nearer it than the guild's town is:
 * the package goes there, never into the strangers' own town. Failing one for the nearest, the next
 * nearest such town is tried. Null if there's none, or they carry a package already.
 * @param {object} options
 * @param {object} options.war - The war (war.js).
 * @param {string} options.realm - The player's people (a realm's id).
 * @param {string} options.town - The town the guild's in (an id).
 * @param {object} options.giver - Who's at the counter: { id, name, title }.
 * @param {object[]} [options.held] - The requests they carry.
 * @param {number} [options.guildRank] - Their rank in the guilds (GUILD_RANKS): what it pays.
 */
export function offerCourier({ war, realm, town: townId, giver, held = [], guildRank = 0 }) {
    const town = war.town(townId);
    const to = town && war.realm(realm) && held.length < MOST_REQUESTS && !held.some(({ kind }) => kind === "courier") ? courierTo(war, realm, town) : null;

    if (!to) {
        return null;
    }

    const { title, turns, reward } = REQUESTS.courier;
    const km = apart(to.town.at, town.at) / 1000;

    return {
        kind: "courier",
        title,
        from: guildOf(town, giver),
        given: war.turn,
        state: "open",
        count: 0,
        key: to.town.id,
        target: { town: to.town.id, name: to.town.name, at: [...to.town.at], post: "guild", towards: to.towards.id },
        text: w`The guild in ${to.town.name} wants this package, sealed, by someone who'll get it there: ${wayOf(town, to.town.at)}, on the way to ${war.realm(to.towards.owner).name} at ${to.towards.name}.`,
        until: untilOf(war.turn, turns, town.at, to.town.at),
        reward: { standing: 0, gold: Math.round((reward.gold + reward.perKm.gold * km) * gradeOf(guildRank).pay), merit: reward.merit },
    };
}

/** How many notices a guild's board has up at once: its contracts, and its courier work. */
export const BOARD_SIZE = 4;

/**
 * What's on a guild's board (docs/WAR.md M8): its contracts (offerContract), and its courier work
 * last (offerCourier), BOARD_SIZE at most, no two asking the same thing (objectiveOf), nor what
 * the player carries already. Empty if there's nothing.
 * @param {object} options - As offerContract's and offerCourier's.
 */
export function offerBoard({ war, realm, town, giver, home = null, held = [], guildRank = 0, explored = null, random }) {
    const courier = offerCourier({ war, realm, town, giver, held, guildRank });
    const board = [];

    while (board.length < BOARD_SIZE - (courier ? 1 : 0)) {
        const contract = offerContract({ war, town, giver, realm, home, held, also: board, guildRank, explored, random });

        if (!contract) {
            break;
        }

        board.push(contract);
    }

    return courier ? [...board, courier] : board;
}

/** What a request asks, as one string (its kind, and what it's for): no two on a board the same. */
export const objectiveOf = ({ kind, key }) => `${kind}:${key}`;

/**
 * A request in a few words, for the notices on a guild's board: "Beasts round Oakford", "A bounty
 * on orcish soldiers", "3 wolf fangs wanted", "A package for Ashby".
 */
export function briefOf(request) {
    const { kind, target } = request;

    switch (kind) {
        case "beasts":
            if (target.level > 1) {
                return target.towards ? w`Beasts of level ${target.level}+ out from ${request.from.townName}` : w`Beasts of level ${target.level}+ round ${target.near?.name ?? request.from.townName}`;
            }

            return target.towards ? w`Beasts out from ${request.from.townName}` : w`Beasts round ${target.near?.name ?? request.from.townName}`;
        case "survey":
            return w`A look round out past ${request.from.townName}`;
        case "hunt":
            return w`A bounty on ${soldiersOf(target.realm)}`;
        case "parts":
            return w`${target.need} ${many(target.name)} wanted`;
        case "camp":
            return w`The camp outside ${target.name}`;
        case "clear":
            return target.holder === "dead" ? w`The dead at ${target.name}` : w`Outlaws at ${target.name}`;
        case "courier":
            return w`A package for ${target.name}`;
        default:
            return request.title;
    }
}

// Where a guild's courier work goes (offerCourier): { town (the player's people's or their
// friends'), towards (the strangers' town it's the way to) }, or null
function courierTo(war, realm, town) {
    const halled = war.towns.filter((each) => HALLED.includes(each.kind));
    const strangers = halled.filter((each) => each.id !== town.id && !war.friendly(realm, each.owner)).sort((a, b) => apart(a.at, town.at) - apart(b.at, town.at));

    for (const towards of strangers) {
        const short = apart(towards.at, town.at);
        const [nearest] = halled
            .filter((each) => each.id !== town.id && war.friendly(realm, each.owner) && apart(each.at, towards.at) < short)
            .sort((a, b) => apart(a.at, towards.at) - apart(b.at, towards.at));

        if (nearest) {
            return { town: nearest, towards };
        }
    }

    return null;
}

// Who a guild's work is from: its receptionist, at its counter in a town
const guildOf = (town, giver) => ({ id: giver.id, name: giver.name, title: giver.title || w`Guild receptionist`, town: town.id, townName: town.name, post: "guild" });

// A guild rank's row (GUILD_RANKS), and its index (`rank`): Copper's for none or no such rank
const gradeOf = (rank) => {
    const at = Number.isInteger(rank) ? Math.max(0, Math.min(GUILD_RANKS.length - 1, rank)) : 0;

    return { ...GUILD_RANKS[at], rank: at };
};

// The parts a guild wants: from GUILD_DEARER up (`dearer`), only the dearer half of them (those of
// the fiercer creatures, mostly), the dearest first; else all of them
function dearest(parts, dearer) {
    if (!dearer || parts.length < 2) {
        return parts;
    }

    return [...parts].sort((a, b) => PARTS[b].worth - PARTS[a].worth).slice(0, Math.ceil(parts.length / 2));
}

// The places held near a town that a guild gives to clear: the biggest of them (by GUILD_SIZES)
function biggest(occupied) {
    const most = Math.max(...occupied.map(({ place }) => GUILD_SIZES[place.size]));

    return occupied.filter(({ place }) => GUILD_SIZES[place.size] === most);
}

// The level of beasts a guild can ask for near its town (GUILD_RANKS' `level`), for whoever's
// asking: the highest that a quarter of the land within `reach` of where they count has, or more
// (creatures.js tierAt: as far as it is from their `home`), so there are beasts of it about to be
// found there
function levelNear(plan, [x, y], home, reach = GUILD_REACH) {
    if (!plan) {
        return 1;
    }

    const tiers = [];
    const steps = Math.max(1, Math.floor(reach / LAND_STEP));

    for (let j = -steps; j <= steps; j++) {
        for (let i = -steps; i <= steps; i++) {
            if (i * i + j * j <= steps * steps) {
                const at = [x + i * LAND_STEP, y + j * LAND_STEP];

                tiers.push(tierAt(at, [home], landAt(plan, ...at).biome));
            }
        }
    }

    return tiers.sort((a, b) => b - a)[Math.floor(tiers.length / 4)];
}

// A guild's hunting ground out towards a place (HUNTING): `share` of the way from the town (`from`)
// to it (`to`), or nearer it if that leaves it more than `beyond` past it; within GUILD_REACH
function groundTowards(from, to) {
    const far = apart(from, to);
    const out = Math.min(GUILD_REACH, Math.max(far * HUNTING.share, far - HUNTING.beyond));

    return [from[0] + ((to[0] - from[0]) * out) / far, from[1] + ((to[1] - from[1]) * out) / far];
}

// Where each people's soldiers are within a guild's reach of its town (SOLDIERS_OUT): their towns
// and camps there, by the people they fight for (a liege's id), the nearest first: [{ at, name,
// camp (a camp: true) }]
function soldiersNear(war, town) {
    const found = new Map();
    const add = (realm, at, name, out, camp) => {
        if (apart(at, town.at) + out <= GUILD_REACH) {
            const liege = war.liege(realm);

            found.set(liege, [...(found.get(liege) ?? []), { at, name, camp }].sort((a, b) => apart(a.at, town.at) - apart(b.at, town.at)));
        }
    };

    for (const each of war.towns) {
        if (each.id !== town.id) {
            add(each.owner, each.at, each.name, SOLDIERS_OUT.town, false);
        }
    }

    for (const camp of war.camps) {
        add(camp.realm, camp.at, null, SOLDIERS_OUT.camp, true);
    }

    return found;
}

/**
 * Whether a people's soldiers (`realm`, or any under its banner) are still about a town for a
 * guild's bounty on them (docs/WAR.md M8): a town or a camp of theirs within its reach.
 */
export function soldiersAbout(war, townId, realm) {
    const town = war.town(townId);

    return Boolean(town) && soldiersNear(war, town).has(war.liege(realm));
}

// The parts a guild wants (WANTED_PARTS) of the creatures found within its reach of its town, as
// the wild has them there for whoever's asking (candidatesAt, at the tier the land has that far
// from their `home`: tierAt), by day or by night: none that only the ruins' dead or a perilous
// place's masters are, none that need lands or tiers there aren't near
function wantedNear(war, town, home) {
    if (!war.plan) {
        return [];
    }

    const found = new Set(landsNear(war.plan, town.at, home).flatMap((land) => candidatesAt(land, land.tier, true).map(({ id }) => id)));

    return [...new Set(WANTED_FROM.filter((id) => found.has(id)).flatMap(partsOf))];
}

// The lands within a guild's reach of its town, looked at every LAND_STEP metres: [{ biome, race,
// tier (as far as it is from `home`) }], each once
function landsNear(plan, [x, y], home) {
    const lands = new Map();
    const steps = Math.floor(GUILD_REACH / LAND_STEP);

    for (let j = -steps; j <= steps; j++) {
        for (let i = -steps; i <= steps; i++) {
            if (i * i + j * j <= steps * steps) {
                const at = [x + i * LAND_STEP, y + j * LAND_STEP];
                const { biome, race } = landAt(plan, ...at);
                const tier = tierAt(at, [home], biome);

                lands.set(`${biome}|${race}|${tier}`, { biome, race, tier });
            }
        }
    }

    return [...lands.values()];
}

// The places near a town held by outlaws or the dead (core/places.js), not cleared: { place,
// holder, tier (its land's danger, as from the town: creatures.js tierAt) }
function heldNear(war, town) {
    if (!war.plan?.sites) {
        return [];
    }

    return placesOf(war.plan)
        .filter((place) => apart(place.at, town.at) <= GUILD_REACH)
        .map((place) => ({ place, holder: holderOf(war.plan, place, war.places?.[place.id], war.turn) }))
        .filter(({ place, holder }) => bandOf(place, holder))
        .map(({ place, holder }) => ({ place, holder, tier: tierAt(place.at, [town.at], landAt(war.plan, ...place.at).biome) }));
}

// What there is to scout near a town, for a people: enemy camps and armies within a few km, or
// failing those the nearest enemy town
function scoutable(war, liege, town) {
    const forces = [...war.camps, ...war.forces.filter((force) => force.kind === "army" && force.mission !== "muster" && force.size > 0)]
        .filter((each) => war.hostile(liege, war.liege(each.realm)) && apart(each.at, town.at) < 4000)
        .map((each) => ({ key: each.id, target: { force: each.id, realm: each.realm, at: [...each.at] }, what: each.kind === "army" ? w`the army on the march ${war.realm(each.realm).name} have sent out near ${town.name}` : w`the camp ${war.realm(each.realm).name} have set up near ${town.name}` }));

    if (forces.length) {
        return forces;
    }

    const enemy = war.towns.filter((each) => war.hostile(liege, war.liege(each.owner))).sort((a, b) => apart(a.at, town.at) - apart(b.at, town.at))[0];

    return enemy ? [{ key: enemy.id, target: { town: enemy.id, name: enemy.name, realm: enemy.owner, at: [...enemy.at] }, what: w`${enemy.name}, held by ${war.realm(enemy.owner).name}` }] : [];
}

// A people's towns with an enemy army's camp near them (THREAT)
function threatenedTowns(war, realm) {
    const towns = [];

    for (const town of war.towns.filter(({ owner }) => owner === realm)) {
        const camp = war.camps.find((each) => war.hostile(each.realm, realm) && apart(each.at, town.at) <= THREAT);

        if (camp) {
            towns.push({ town, camp });
        }
    }

    return towns;
}

/**
 * Where a request's to be told of once it's done (or a tithe paid): to whoever gave it (`from`:
 * { town, townName, post, name }); or, their town lost to the player's people since, to the
 * nearest of their people's towns with someone to tell (`back`: core/host.js #sendBack).
 */
export const handInAt = (request) => request.back ?? request.from;

/**
 * Where a request's taking the player (for the journal and the maps): [x, y] metres, or null;
 * and its name.
 */
export function whereTo(request, war) {
    const { target, state } = request;

    if (state === "done") {
        const back = handInAt(request);

        return request.kind === "message" || request.kind === "courier" ? { at: target.at, name: target.name } : { at: war?.town(back.town)?.at ?? null, name: back.townName };
    }

    if (target.force) {
        const force = war?.force(target.force) ?? war?.camp?.(target.force);

        return { at: force ? force.at : target.at, name: target.name ?? w`the enemy` };
    }

    if (target.at) {
        return { at: target.at, name: target.name };
    }

    return { at: null, name: null };
}

/**
 * How far a request's come, in words: "2 of 4 brought down", "Seen: go back and tell them".
 */
export function progressOf(request) {
    const { kind, target, state, count } = request;
    const back = handInAt(request);

    if (state === "done") {
        return kind === "message" || kind === "courier" ? deliver(target) : w`Done: go back to ${back.name} in ${back.townName}.`;
    }

    switch (kind) {
        case "message":
        case "courier":
            return deliver(target);
        case "tithe":
            return w`Bring ${target.gold} gold to ${back.name} in ${back.townName}.`;
        case "bounty":
        case "wild":
        case "beasts":
        case "hunt":
            return target.near ? w`${count} of ${target.need} brought down within ${target.near.reach / 1000} km of ${target.near.name}.` : w`${count} of ${target.need} brought down.`;
        case "parts":
            return w`Bring ${target.need} ${many(target.name)} to ${request.from.name} in ${request.from.townName}.`;
        case "scout":
            return w`Go near enough to see them.`;
        case "survey":
            return w`Go near enough to see what's there.`;
        case "defend":
            return request.there ? w`Hold on until they're gone.` : w`Get to ${target.name}.`;
        case "rout":
        case "camp":
            return request.there ? w`Bring its soldiers down.` : w`Find the camp outside ${target.name}.`;
        case "clear":
            return target.holder === "dead" ? w`Lay the dead of ${target.name} to rest, and the one that leads them.` : w`Put the outlaws at ${target.name} to the sword, and their chief.`;
        case "escort":
            return request.there ? w`Stay with them to the end of the road.` : w`Find them on the road.`;
        case "waylay":
            return w`Find them on the road, and stop them.`;
        case "convoy":
            return request.there ? w`Stay with it to the end of the road.` : w`Find it on the road.`;
        case "plunder":
            return w`Find it on the road, and bring its guard down.`;
        case "retake":
        case "seize":
            return request.there ? w`Bring down whoever holds it.` : w`Get to the ${target.name}.`;
        case "take":
            return request.there ? (target.quarters === "guardhouse" ? w`Put down its guards and patrols, and the guardsmen and their captain in its guardhouse.` : w`Put down its guards and patrols, and the guardsmen and their captain in its barracks.`) : w`Get to ${target.name}.`;
        default:
            return "";
    }
}

// Where a letter or a package is to be taken, in words
const deliver = ({ post, name }) => (post === "keep" ? w`Take it to the steward in ${name}.` : post === "guild" ? w`Take it to the guild in ${name}.` : w`Take it to the reeve in ${name}.`);

/** A request as kept: one kept when the money was coppers has what it pays and asks read as gold. */
function inGold(request) {
    const kept = { ...request };

    for (const key of ["reward", "target"]) {
        if (request[key] && "coppers" in request[key]) {
            const { coppers, ...rest } = request[key];

            kept[key] = { ...rest, gold: coppers };
        }
    }

    return kept;
}

/**
 * The guilds' merit a request earns done: a guild's contract's (its reward's `merit`; one given
 * before they had any, its kind's, the smallest place's for a place cleared), none for a people's.
 */
export function meritIn(request) {
    if (request?.from?.post !== "guild") {
        return 0;
    }

    if (Number.isFinite(request.reward?.merit)) {
        return request.reward.merit;
    }

    const merit = REQUESTS[request.kind]?.reward.merit;

    return Number.isFinite(merit) ? merit : (merit?.small ?? 0);
}

/**
 * The merit of the guilds' contracts among those done (`done`: requests as kept), for a card the
 * guilds gave before they kept merit (Standing's `guild`: host.js join).
 */
export function meritOf(done) {
    return done.filter(({ state }) => state === "done").reduce((sum, request) => sum + meritIn(request), 0);
}

/**
 * A player's standing: their points, their rank from them, the requests they carry, and those
 * done; and their card from the adventurers' guilds, its merit and rank (one card, good at every
 * branch: GUILD_RANKS).
 */
export class Standing {
    /**
     * @param {object} [kept] - As kept (toJSON): { points, claimed, requests, done, next, guild
     *   (null till they register at a guild: { merit }), missions, missionsDone, nextMission,
     *   messengerAt }.
     */
    constructor({ points = 0, claimed = [], requests = [], done = [], next = 1, guild = null, missions = [], missionsDone = [], nextMission = 1, messengerAt = null } = {}) {
        this.points = Math.max(0, Number.isFinite(points) ? points : 0);

        /** Their guild card: null till they register; { merit } after. */
        this.guild = guild && typeof guild === "object" ? { merit: Math.max(0, Number.isFinite(guild.merit) ? Math.round(guild.merit) : 0) } : null;

        /** The ranks whose armoury gift has been had. */
        this.claimed = claimed.filter((rank) => Number.isInteger(rank));

        /**
         * The requests carried (MOST_REQUESTS of their own taking, more shared with them: at most
         * MOST_CARRIED), and the last done or failed (newest first).
         */
        this.requests = requests.filter((request) => REQUESTS[request?.kind]).slice(0, MOST_CARRIED).map(inGold);
        this.done = done.filter((request) => REQUESTS[request?.kind]).slice(0, KEEP_DONE).map(inGold);
        this.next = Number.isInteger(next) && next > 0 ? next : 1;

        /**
         * The war missions a messenger brought them (core/missions.js): those carried (taken, or
         * done and their pick of the armoury still to make: `state` "won"), at most MOST_MISSIONS
         * of their own taking, and the last few done, failed or come to nothing (newest first); and
         * when the last messenger came (a war turn), for the next to wait on.
         */
        const kept = (list) => (Array.isArray(list) ? list.filter((mission) => MISSIONS[mission?.kind] && typeof mission.id === "string") : []);

        this.missions = kept(missions).slice(0, MOST_MISSIONS + 6);
        this.missionsDone = kept(missionsDone).slice(0, KEEP_MISSIONS);
        this.nextMission = Number.isInteger(nextMission) && nextMission > 0 ? nextMission : 1;
        this.messengerAt = Number.isFinite(messengerAt) ? messengerAt : null;
    }

    /** A war mission taken on (core/missions.js missionOf), given an id; or null (carrying as many as they can). */
    takeMission(mission) {
        if (this.missions.filter((each) => each.state !== "won").length >= MOST_MISSIONS || this.missions.some((each) => each.kind === mission.kind && each.key === mission.key)) {
            return null;
        }

        const taken = { ...structuredClone(mission), id: `mission-${this.nextMission++}`, state: "open" };

        this.missions.push(taken);

        return taken;
    }

    findMission(id) {
        return this.missions.find((mission) => mission.id === id) ?? null;
    }

    /** A war mission set down as done, failed or come to nothing, kept among the last few. */
    closeMission(id, state) {
        const mission = this.findMission(id);

        if (!mission) {
            return null;
        }

        this.missions = this.missions.filter((each) => each !== mission);
        mission.state = state;
        delete mission.gear;
        this.missionsDone.unshift(mission);
        this.missionsDone.length = Math.min(this.missionsDone.length, KEEP_MISSIONS);

        return mission;
    }

    /** Their rank (an index into STANDINGS). */
    rank() {
        return STANDINGS.findLastIndex(({ points }) => this.points >= points);
    }

    title() {
        return STANDINGS[this.rank()].title;
    }

    /** How far to the next rank: { points, from, to } (to: null at the top). */
    toNext() {
        const rank = this.rank();

        return { points: this.points, from: STANDINGS[rank].points, to: STANDINGS[rank + 1]?.points ?? null };
    }

    /** Gain (or lose) standing. Returns the ranks newly reached: [{ rank, title }]. */
    gain(amount) {
        const before = this.rank();

        this.points = Math.max(0, Math.round(this.points + amount));

        const after = this.rank();
        const reached = [];

        for (let rank = before + 1; rank <= after; rank++) {
            reached.push({ rank, title: STANDINGS[rank].title });
        }

        return reached;
    }

    /** Sign up at a guild (once: the card's good at every branch). Returns whether it's new. */
    register() {
        if (this.guild) {
            return false;
        }

        this.guild = { merit: 0 };

        return true;
    }

    /** Their rank in the guilds (an index into GUILD_RANKS), or null if they've not registered. */
    guildRank() {
        return this.guild ? GUILD_RANKS.findLastIndex(({ merit }) => this.guild.merit >= merit) : null;
    }

    /** Their guild rank's title ("Copper"...), or null if they've not registered. */
    guildTitle() {
        const rank = this.guildRank();

        return rank === null ? null : GUILD_RANKS[rank].title;
    }

    /** How far to the next guild rank: { merit, from, to } (to: null at the top); null if they've not registered. */
    guildNext() {
        const rank = this.guildRank();

        return rank === null ? null : { merit: this.guild.merit, from: GUILD_RANKS[rank].merit, to: GUILD_RANKS[rank + 1]?.merit ?? null };
    }

    /**
     * Gain (or lose) the guilds' merit: lost, never below the rank they have (a rank earned is
     * kept). Returns the guild ranks newly reached: [{ rank, title }] (none if they've not
     * registered).
     */
    earn(amount) {
        const before = this.guildRank();

        if (before === null || !Number.isFinite(amount)) {
            return [];
        }

        this.guild.merit = Math.max(GUILD_RANKS[before].merit, Math.round(this.guild.merit + amount));

        const reached = [];

        for (let rank = before + 1; rank <= this.guildRank(); rank++) {
            reached.push({ rank, title: GUILD_RANKS[rank].title });
        }

        return reached;
    }

    /** Take a request on (given an id). Returns it, or null (carrying too many). */
    take(request) {
        if (this.requests.length >= MOST_REQUESTS) {
            return null;
        }

        const taken = { ...request, id: `request-${this.next++}` };

        this.requests.push(taken);

        return taken;
    }

    /**
     * A request another of their party carries shared with them (core/host.js #shareRequest), as it
     * stands: its progress so far and its time, theirs from now as any other they carry, by an id
     * of their own, and who shared it (`shared`: their name). Past MOST_REQUESTS, but no further
     * than MOST_CARRIED. Returns it, or null (carrying that many, or asked the same: objectiveOf).
     */
    share(request, by) {
        if (this.requests.length >= MOST_CARRIED || this.requests.some((each) => objectiveOf(each) === objectiveOf(request))) {
            return null;
        }

        const given = { ...structuredClone(request), id: `request-${this.next++}`, shared: by };

        this.requests.push(given);

        return given;
    }

    find(id) {
        return this.requests.find((request) => request.id === id) ?? null;
    }

    /** Set a request down as done or failed (or given up), kept among the last few. */
    close(id, state) {
        const request = this.find(id);

        if (!request) {
            return null;
        }

        this.requests = this.requests.filter((each) => each !== request);
        request.state = state;
        this.done.unshift(request);
        this.done.length = Math.min(this.done.length, KEEP_DONE);

        return request;
    }

    toJSON() {
        return { points: this.points, claimed: [...this.claimed], requests: structuredClone(this.requests), done: structuredClone(this.done), next: this.next, guild: this.guild ? { ...this.guild } : null, missions: structuredClone(this.missions), missionsDone: structuredClone(this.missionsDone), nextMission: this.nextMission, messengerAt: this.messengerAt };
    }
}
