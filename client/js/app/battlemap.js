// The battle map on the war table in each keep (docs/WAR.md *The war table*; core/wartable.js):
// the war as a people's council sees it, laid out on the world map for a player to read (main.js
// openWorldMap's `war`), drawn again as it goes on.
// - Their own and their friends' (war.js friendly: their liege, vassals and allies) towns,
//   armies, reserves, reinforcements, supply wagons, convoys, envoys, camps, depots and
//   fortifications, always, as they are now;
// - everyone else's only where they see now (war.js sight: round their camps' scouts, armies,
//   reserves, depots and towns), and their towns where the player's uncovered the map too, how
//   strong they're held only if they're seen;
// - what they see, to be shown lit.
//
// - What the player may do there, by their rank (core/standing.js OPENS): a Knight counsel where
//   their army marches next; a Lord, whose people serve no one, give orders to their people's army
//   or a vassal's (war.js order: core/host.js #atTable), each tapped thing offering its own
//   (actionsAt).
//
// Pure: worked out from the war, so it can be drawn again from the war as it goes on.

import { OPENS } from "../core/standing.js";
import { COSTS, HOLDINGS } from "../core/war/war.js";
import { FORTS } from "../core/war/forts.js";
import { DEPOT } from "../core/war/supply.js";
import { ADJECTIVES, COLOURS, resourceWord, worksNamed } from "../core/war/peoples.js";
import { FORT_NAMES, peopleOf } from "../core/war/news.js";
import { t, tr, worded } from "../core/words.js";

const capital = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

// A people's adjective, as English has it here, with a capital: "Orcish", "Dark elven". Another
// language has it wherever its sentence does, as it says it ("das Lager der Orks")
const Adjective = (id) => (worded() ? (ADJECTIVES[id] ?? id) : capital(ADJECTIVES[id] ?? id));

// What a town is, in words: "capital", "city", "town", "village"
const KINDS = Object.freeze({ capital: t`capital`, city: t`city`, town: t`town`, village: t`village` });

// A force's kind (core/war/war.js), in words: never the id as it's written
const FORCES = Object.freeze({ army: t`army`, reserve: t`reserve`, reinforcement: t`reinforcements`, supply: t`supply wagon`, convoy: t`convoy`, envoy: t`envoy`, expedition: t`expedition` });

// What something in the war is called, by its id: a town's name, "the Iron Hill mine", "the Orcish
// camp", "the Human army"; or null
function nameOf(war, id) {
    const town = war.town(id);

    if (town) {
        return town.name;
    }

    const works = war.workAt(id);

    if (works) {
        return tr(worksNamed(works));
    }

    const camp = war.camp(id);

    if (camp) {
        return t`the ${Adjective(camp.realm)} camp`;
    }

    const depot = war.depot(id);

    if (depot) {
        return t`the ${Adjective(depot.realm)} supply depot`;
    }

    const fort = war.fort(id);

    if (fort) {
        return t`the ${Adjective(fort.realm)} ${FORT_NAMES[fort.kind]}##a people's adjective, what's theirs`;
    }

    const force = war.force(id);

    return force ? t`the ${Adjective(force.realm)} ${FORCES[force.kind]}##a people's adjective, what's theirs` : null;
}

// What an army or a reserve is about, in words: "attacking Grimhold", "at Calbury"
function doing(war, force) {
    const target = nameOf(war, force.target) ?? t`the enemy`;
    const home = war.town(force.home)?.name ?? t`home`;
    const there = force.leg >= force.path.length - 1;

    if (force.kind === "reserve") {
        return { defend: t`going out against ${target}`, back: t`coming back to ${home}` }[force.mission] ?? t`at ${home}`;
    }

    return (
        {
            muster: t`mustering at ${home}`,
            camp: force.target ? t`going to camp within a march of ${target}` : there ? t`at its camp` : t`on its way to its camp`,
            attack: t`attacking ${target}`,
            regroup: t`falling back to its camp to be made up`,
            home: there ? t`at ${home}` : t`going home to ${home}`,
        }[force.mission] ?? t`in the field`
    );
}

// A supply wagon, in words: whose it is ("Our", "An Orcish", "A Human"), and where its load's going
function wagonText(force, own) {
    const depot = force.mission === "depot";

    if (own) {
        return depot ? t`Our supply wagon, ${force.size} guarding it, taking a load to our depot.` : t`Our supply wagon, ${force.size} guarding it, taking a load to our army.`;
    }

    if (/^[aeiou]/i.test(ADJECTIVES[force.realm] ?? "")) {
        return depot ? t`An ${Adjective(force.realm)} supply wagon, ${force.size} guarding it, taking a load to their depot.` : t`An ${Adjective(force.realm)} supply wagon, ${force.size} guarding it, taking a load to their army.`;
    }

    return depot ? t`A ${Adjective(force.realm)} supply wagon, ${force.size} guarding it, taking a load to their depot.` : t`A ${Adjective(force.realm)} supply wagon, ${force.size} guarding it, taking a load to their army.`;
}

// What one of the forces is, in words, as the battle map tells it when it's tapped
function forceText(war, force, own, full) {
    const theirs = Adjective(force.realm);

    switch (force.kind) {
        case "army": {
            const missed = own ? (force.supply?.missed ?? 0) : 0;
            const army = own ? t`Our army, ${force.size} strong of ${full}: ${doing(war, force)}.` : t`The ${theirs} army, ${force.size} strong: ${doing(war, force)}.`;

            return missed ? t`${army} ${missed === 1 ? t`Its supplies haven't got through once.` : t`Its supplies haven't got through ${missed} times running.`}##sentence, sentence` : army;
        }

        case "reserve":
            return own ? t`Our reserve, ${force.size} strong of ${full}: ${doing(war, force)}.` : t`The ${theirs} reserve, ${force.size} strong: ${doing(war, force)}.`;
        case "reinforcement": {
            const joining = FORCES[war.force(force.target)?.kind ?? "army"];

            return own ? t`Reinforcements, ${force.size} strong, on their way to join our ${joining}.` : capital(t`${theirs} reinforcements, ${force.size} strong, on their way to join their ${joining}.`);
        }

        case "supply":
            return wagonText(force, own);
        case "convoy": {
            const carrying = Object.entries(force.cargo ?? {}).map(([resource, amount]) => t`${Math.floor(amount)} ${resourceWord(resource)}##amount, resource`);

            if (force.back || !carrying.length) {
                return own ? t`Our convoy, ${force.size} guarding it, going back for more.` : t`The ${theirs} convoy, ${force.size} guarding it, going back for more.`;
            }

            const cargo = carrying.reduce((all, one) => t`${all} and ${one}`);
            const target = nameOf(war, force.target) ?? t`their seat`;

            return own ? t`Our convoy, ${force.size} guarding it, carrying ${cargo} to ${target}.` : t`The ${theirs} convoy, ${force.size} guarding it, carrying ${cargo} to ${target}.`;
        }

        case "envoy":
            return own ? t`Our envoy, on their way to the ${peopleOf(force.target)}.` : t`The ${theirs} envoy, on their way to the ${peopleOf(force.target)}.`;
        default: {
            const target = nameOf(war, force.target) ?? t`their works`;

            return own ? t`Our ${force.size}, going to win back ${target}.` : t`The ${theirs} ${force.size}, going to win back ${target}.`;
        }
    }
}

/**
 * What the battle map shows a player of `realmId`'s people (`explored`: where they've uncovered,
 * core/explored.js), or null for a people that isn't. Everything's at x, z (metres), with its
 * people's `realm` and `colour`, whether it's `own` (theirs) or `ours` (theirs or a friend's),
 * whether it's `seen` now, what it is (`type`: "town", "force", "camp", "depot" or "fort"), and
 * what's `told` of it when it's tapped:
 * - `sight`: what they see ([{ kind ("scout", "army", "reserve", "depot", "town"), x, z, reach }]);
 * - `towns`: [{ id, name, kind, seat, garrison (null if it can't be seen) }];
 * - `forces`: [{ id, kind ("army", "reserve", "reinforcement", "supply", "convoy", "envoy",
 *   "expedition"), size, way (an army's, reserve's or reinforcements' of theirs: where they're
 *   going, [[x, z], ...]) }];
 * - `camps`, `depots`: [{ id, up (whether it's up), guard (null if it can't be seen) }];
 * - `forts`: [{ id, kind, hp, maxHp }];
 * - `army`, `reserve`: what's told of their own, or null (none raised); and `said`: both, to head
 *   the map;
 * - what a player of `rank` may do: `may` ({ counsel, orders }); the armies they may order,
 *   `commands` ([{ realm, own, army (its id, or null if none's raised), seat (its seat's id), name
 *   ("our army", "the Orcish army") }]), each army among the forces with its `command` (its realm);
 *   each of the enemy's towns, camps, depots and fortifications `hostile`, with the realms of those
 *   armies whose camps `reach` it; each of the depots, the realms of those armies it `supplies`.
 */
export function battleMapView(war, realmId, { explored = null, rank = 0 } = {}) {
    if (!war.realm(realmId)) {
        return null;
    }

    const serving = Boolean(war.oppressor(realmId));
    const may = { counsel: rank >= OPENS.march && !serving, orders: rank >= OPENS.orders && !serving };
    const commands = may.orders
        ? [war.realm(realmId), ...war.vassalsOf(realmId)]
              .filter((realm) => realm.alive)
              .map((realm) => ({ realm: realm.id, own: realm.id === realmId, army: war.armyOf(realm.id)?.id ?? null, seat: realm.seat, name: realm.id === realmId ? t`our army` : t`the ${Adjective(realm.id)} army` }))
        : [];
    const armies = commands.map(({ army }) => war.force(army)).filter(Boolean);
    const sight = war.sight(realmId);
    const ours = (id) => war.friendly(realmId, id);
    // (What's the enemy's: whether it's theirs, and which of the armies they may order reach it)
    const against = (id, realm) => {
        const hostile = war.hostile(realmId, realm);

        return { hostile, reach: hostile ? commands.filter((command) => war.inReach(command.realm, id)).map(({ realm: each }) => each) : [] };
    };
    const seen = (at) => war.sees(realmId, at, 0, sight);
    const uncovered = ([x, y]) => Boolean(explored?.visitedAt(x, y));
    const full = war.fullOf(realmId);
    const base = (type, id, realm, [x, z]) => ({ type, id, realm, colour: COLOURS[realm] ?? "#d8d0c0", x, z, own: realm === realmId, ours: ours(realm), seen: ours(realm) || seen([x, z]) });

    const towns = war.towns
        .filter((town) => ours(town.owner) || seen(town.at) || uncovered(town.at))
        .map((town) => {
            const shown = base("town", town.id, town.owner, town.at);
            const seat = war.realm(town.owner)?.seat === town.id;
            const theirs = Adjective(town.owner);
            const what = shown.own ? (seat ? t`our seat` : t`our ${KINDS[town.kind]}`) : seat ? t`the ${theirs} seat` : t`the ${theirs} ${KINDS[town.kind]}##a people's adjective, what's theirs`;
            const told = shown.seen ? t`${town.name}, ${what}: ${town.garrison} of ${HOLDINGS[town.kind].garrison} on guard.` : t`${town.name}, ${what}. How strongly it's held, we can't see from here.`;

            return { ...shown, name: town.name, kind: town.kind, seat, garrison: shown.seen ? town.garrison : null, told, ...against(town.id, town.owner) };
        });

    const forces = war.forces
        .filter((force) => force.size > 0 || force.kind === "envoy" || (force.kind === "army" && ours(force.realm)))
        .map((force) => ({ force, shown: base("force", force.id, force.realm, force.at) }))
        .filter(({ shown }) => shown.seen)
        .map(({ force, shown }) => ({
            ...shown,
            kind: force.kind,
            size: force.size,
            way: shown.own && ["army", "reserve", "reinforcement"].includes(force.kind) ? [force.at, ...force.path.slice(force.leg + 1)].map(([x, z]) => [x, z]) : null,
            told: forceText(war, force, shown.own, full),
            command: force.kind === "army" && commands.some(({ army }) => army === force.id) ? force.realm : null,
        }));

    const held = (list, type, name) =>
        list
            .map((each) => ({ each, shown: base(type, each.id, each.realm, each.at) }))
            .filter(({ shown }) => shown.seen)
            .map(({ each, shown }) => {
                const up = each.built !== null;
                const depot = name === "supply depot";
                const theirs = Adjective(each.realm);
                const what = shown.own ? (depot ? t`Our supply depot` : t`Our camp`) : depot ? t`The ${theirs} supply depot` : t`The ${theirs} camp`;
                const told =
                    depot && shown.own
                        ? up
                            ? t`${what}: ${each.guard} holding it, ${each.level} of ${DEPOT.most} loads in it.`
                            : t`${what}, going up: ${each.guard} holding it, ${each.level} of ${DEPOT.most} loads in it.`
                        : up
                          ? t`${what}: ${each.guard} holding it.`
                          : t`${what}, going up: ${each.guard} holding it.`;

                // (A depot: the armies it can send a wagon now, as war.js #supplies has it)
                const supplies = name === "supply depot" && up && each.level >= 1 ? armies.filter((army) => war.liege(army.realm) === war.liege(each.realm) && Math.hypot(army.at[0] - each.at[0], army.at[1] - each.at[1]) <= DEPOT.reach).map(({ realm }) => realm) : [];

                return { ...shown, up, guard: each.guard, told, supplies, ...against(each.id, each.realm) };
            });

    const forts = war.forts
        .map((fort) => ({ fort, shown: base("fort", fort.id, fort.realm, fort.at) }))
        .filter(({ shown }) => shown.seen)
        .map(({ fort, shown }) => {
            const maxHp = FORTS[fort.kind].hp;
            const by = nameOf(war, fort.about);
            const name = FORT_NAMES[fort.kind];
            const theirs = Adjective(fort.realm);
            const hp = Math.round(fort.hp);
            const told = shown.own ? (by ? t`Our ${name} by ${by}: ${hp} of ${maxHp} standing.` : t`Our ${name}: ${hp} of ${maxHp} standing.`) : by ? t`The ${theirs} ${name} by ${by}: ${hp} of ${maxHp} standing.` : t`The ${theirs} ${name}: ${hp} of ${maxHp} standing.`;

            return { ...shown, kind: fort.kind, hp: fort.hp, maxHp, told, ...against(fort.id, fort.realm) };
        });

    const army = war.armyOf(realmId);
    const reserve = war.reserveOf(realmId);
    const armyText = army ? forceText(war, army, true, full) : null;
    const reserveText = reserve ? (reserve.size > 0 ? forceText(war, reserve, true, full) : t`Our reserve is being made up at ${war.town(reserve.home)?.name ?? t`home`}.`) : null;
    const armySaid = armyText ?? t`We have no army raised.`;

    return {
        realm: realmId,
        colour: COLOURS[realmId],
        sight: sight.map(({ kind, at: [x, z], reach }) => ({ kind, x, z, reach })),
        towns,
        forces,
        camps: held(war.camps, "camp", "camp"),
        depots: held(war.depots, "depot", "supply depot"),
        forts,
        army: armyText,
        reserve: reserveText,
        said: reserveText ? t`${armySaid} ${reserveText}##sentence, sentence` : armySaid,
        may,
        commands,
    };
}

/** What a supply depot ordered built costs (war.js #buildDepot): its gold, and its guard raised. */
export const DEPOT_COST = DEPOT.cost + DEPOT.guard * COSTS.troop;

/**
 * What can be done with what's tapped on the battle map (`what`: one of the view's towns, forces,
 * camps, depots or fortifications; or null, for the ground at `point`, [x, z] metres), the army
 * of `selected`'s (a realm's id, of the view's commands) to be ordered: [{ label, orders, realm }]
 * (core/host.js #atTable's), or [{ label, counsel }]. Tapped:
 * - an army they may order: home, supplies sent for, or disbanded (and it's the one ordered next);
 * - a seat of theirs, or a vassal's, with no army raised: an army raised there;
 * - the enemy's town, camp, depot or fortification: attacked (from a camp in reach of it, or one
 *   made before it first); and an enemy's town, from a Knight, counsel to march on it;
 * - a depot that can supply the army: supplies sent from it;
 * - the ground: camp made there, or a supply depot built there.
 */
export function actionsAt(view, what, point, selected = view.commands[0]?.realm ?? null) {
    const command = view.commands.find(({ realm }) => realm === (what?.command ?? selected)) ?? null;
    const at = point && [Math.round(point[0]), Math.round(point[1])];
    const actions = [];

    if (!what) {
        if (command?.army) {
            actions.push({ label: t`Make camp here: ${command.name} to march here and dig in`, orders: { camp: at }, realm: command.realm });
        }

        if (command) {
            actions.push({ label: t`Build a supply depot here (${DEPOT_COST} gold)`, orders: { depot: at }, realm: command.realm });
        }

        return actions;
    }

    if (what.command && command) {
        return [
            { label: t`Send it home`, orders: { home: true }, realm: command.realm },
            { label: t`Send for supplies`, orders: { supply: true }, realm: command.realm },
            { label: t`Disband it, each of them home to their towns`, orders: { disband: true }, realm: command.realm },
        ];
    }

    const seatOf = view.commands.find(({ seat, army }) => seat === what.id && !army);

    if (seatOf) {
        actions.push({ label: t`Raise ${seatOf.name} here`, orders: { raise: true }, realm: seatOf.realm });
    }

    if (what.hostile && command?.army) {
        actions.push({ label: what.reach.includes(command.realm) ? t`Attack it` : t`March on it: make camp before it, then attack`, orders: { attack: what.id }, realm: command.realm });
    }

    if (what.hostile && view.may.counsel && what.type === "town") {
        actions.push({ label: t`Counsel marching on it next`, counsel: { march: what.id } });
    }

    if (command && what.supplies?.includes(command.realm)) {
        actions.push({ label: t`Send supplies to ${command.name} from it`, orders: { supply: what.id }, realm: command.realm });
    }

    return actions;
}

/**
 * What's said of orders given or counsel heard at the war table (an action of actionsAt's), once
 * the host's taken them: "So be it: our army marches on Grimhold."
 */
export function heededText({ orders = null, counsel = null }, war) {
    if (counsel) {
        return t`Your counsel's heard: ${war.town(counsel.march)?.name ?? t`there`}, next, as the council sees fit.`;
    }

    const [kind, about] = Object.entries(orders ?? {})[0] ?? [];
    const target = typeof about === "string" ? nameOf(war, about) : null;

    return {
        raise: t`So be it: an army's raised. Our towns send it what they can, as they can, and it marches once it's made up.`,
        disband: t`So be it: the army's disbanded, each of them home to their towns.`,
        home: t`So be it: the army's coming home.`,
        supply: typeof about === "string" ? t`So be it: a supply wagon's on its way to the army from the depot.` : t`So be it: a supply wagon's on its way to the army.`,
        camp: t`So be it: the army marches to make camp there.`,
        attack: t`So be it: the army marches on ${target ?? t`them##the enemy`}.`,
        depot: t`So be it: a supply depot's going up there.`,
    }[kind] ?? t`So be it.`;
}
