// The war told in words (docs/WAR.md): what each of its events (war.js) says, as the news of it
// would go round. The war viewer lists them, and the taverns and folk will tell them (M8).
//
// Worded with w (core/words.js): each a whole sentence, a people ("the Orcs", "the Orcs'"), a
// town or a works named in its slots, so the page can say it in the player's language.

import { RACES } from "../worldplan/races.js";
import { describeLeader } from "./peoples.js";
import { KEEP_LOG, STAGES } from "./war.js";
import { hypot } from "../exact.js";
import { w } from "../words.js";

const MISSIONS = Object.freeze({ truce: w`a truce`, alliance: w`an alliance`, break: w`an end to their alliance` });

// What the wild camps' brigands who fall on a convoy are called (worldplan/races.js FACTIONS)
const FACTION_NAMES = Object.freeze({ bandits: w`outlaws`, raiders: w`raiders`, goblins: w`goblins` });

/** What each kind of fortification is called (core/war/forts.js FORTS). */
export const FORT_NAMES = Object.freeze({ tower: w`guard tower`, garrison: w`forward garrison` });

/** A people's name (the Humans...). */
export const peopleOf = (id) => RACES.find((race) => race.id === id)?.name ?? id;

/**
 * What an event (war.js) says, in words: "The Orcs have declared war on the Humans." `war` is the
 * war it happened in (for the names of its towns and realms).
 */
export function tell(event, war) {
    const people = (id) => w`the ${peopleOf(id)}`;
    const People = (id) => w`The ${peopleOf(id)}`;
    const own = (id) => (peopleOf(id).endsWith("s") ? w`${peopleOf(id)}'` : w`${peopleOf(id)}'s`);
    const town = (id) => war.town(id)?.name ?? (war.workAt?.(id) ? works(id) : null) ?? war.plan.places.find((place) => place.id === id)?.name ?? w`a town`;
    const target = (id) => war.town(id)?.name ?? (war.workAt?.(id) ? works(id) : null) ?? w`their camp`;
    // (A people's works: "the Oakstead lumber mill")
    const works = (id) => {
        const found = war.workAt?.(id);

        return found ? w`the ${found.name} ${found.kind}##a works, by its name and its kind` : w`a works`;
    };
    // (And as a sentence begins with it)
    const Works = (id) => {
        const found = war.workAt?.(id);

        return found ? w`The ${found.name} ${found.kind}##a works, by its name and its kind` : w`a works`;
    };
    // (Where a fortification stands: before a town, or by a works)
    const where = ({ about }) => (war.workAt?.(about) ? w`by ${works(about)}` : war.town(about) ? w`before ${war.town(about).name}` : w`on the border`);
    // (What a fortification's called: FORT_NAMES', or its kind as it is)
    const fortName = (kind) => FORT_NAMES[kind] ?? kind;
    const cargo = (load) => {
        const each = Object.entries(load ?? {}).map(([resource, amount]) => w`${Math.round(amount)} ${resource}##how much, of what`);

        return each.length ? each.reduce((all, one) => w`${all} and ${one}##this and that`) : "";
    };
    const brigands = (faction) => FACTION_NAMES[faction] ?? w`brigands`;
    // (A people's camp, before the town it's pitched against if there's one)
    const campOf = (realm, toward) => (war.town(toward) ? w`the ${own(realm)} camp before ${war.town(toward).name}` : w`the ${own(realm)} camp`);
    // (Whatever an army goes against: a town, a works, a fortification, a camp or a supply depot)
    const thing = (id) => {
        const fort = war.fort?.(id);
        const camp = war.camp?.(id);
        const depot = war.depot?.(id);

        if (fort) {
            return w`the ${own(fort.realm)} ${fortName(fort.kind)} ${where(fort)}##a fortification: whose, what, where`;
        }

        if (depot) {
            return w`the ${own(depot.realm)} supply depot`;
        }

        return camp ? campOf(camp.realm, camp.toward) : town(id);
    };
    // (Whatever skirmishers fall on: a place, or forces out, by their kind)
    const fallenOn = ({ target: id, kind, against }) =>
        ({
            army: w`the ${own(against)} army`,
            reserve: w`the ${own(against)} reserve`,
            reinforcement: w`soldiers on their way to join the ${own(against)} army`,
            convoy: w`a ${own(against)} convoy`,
            supply: w`a ${own(against)} supply wagon`,
            depot: w`the ${own(against)} supply depot`,
        })[kind] ?? thing(id);

    switch (event.type) {
        case "stage":
            return w`The war enters a new age: ${STAGES[event.stage].name.toLowerCase()}.`;
        case "met":
            return w`${People(event.a)} and ${people(event.b)} have come upon each other.`;
        case "declared":
            return w`${People(event.by)} have declared war on ${people(event.on)}.`;
        case "joined":
            return w`${People(event.by)} take up arms against ${people(event.on)}, for their allies ${people(event.for)}.`;
        case "broke":
            return w`${People(event.by)} have broken off their alliance with ${people(event.with)}.`;
        case "envoy":
            return event.about ? w`${People(event.from)} send an envoy to ${people(event.to)}, asking ${MISSIONS[event.mission]} with ${people(event.about)}.` : w`${People(event.from)} send an envoy to ${people(event.to)}, seeking ${MISSIONS[event.mission]}.`;
        case "treaty":
            if (event.mission === "break") {
                return event.accepted ? w`${People(event.to)} have heeded ${people(event.from)}, and turned from their alliance with ${people(event.about)}.` : w`${People(event.to)} sent the ${own(event.from)} envoy away.`;
            }

            return event.accepted ? w`${People(event.from)} and ${people(event.to)} have made ${MISSIONS[event.mission]}.` : w`${People(event.to)} would not hear of ${MISSIONS[event.mission]} with ${people(event.from)}.`;
        case "waylaid":
            return event.by ? w`The ${own(event.realm)} envoy to ${people(event.to)} was waylaid on the road by ${people(event.by)}.` : w`The ${own(event.realm)} envoy to ${people(event.to)} was waylaid on the road.`;
        case "raised":
            return w`${People(event.realm)} have raised an army at their seat.`;
        case "disbanded":
            return w`${People(event.realm)} have stood their army down, and sent its soldiers home.`;
        case "marched":
            return event.mission === "retake" ? w`${People(event.realm)} march to win back ${works(event.target)} from the brigands holding it, ${event.size} strong.` : w`The ${own(event.realm)} army marches on ${thing(event.target)}, ${event.size} strong.`;
        case "camped":
            return event.target ? w`${People(event.realm)} have made camp within a march of ${thing(event.target)}.` : w`${People(event.realm)} have made camp in the field.`;
        case "skirmishers":
            return w`Skirmishers went out of the ${own(event.realm)} camp after ${fallenOn(event)}.`;
        case "skirmish":
            if (!event.killed) {
                return w`Skirmishers out of the ${own(event.realm)} camp fell on ${fallenOn(event)}.`;
            }

            return event.killed === 1 ? w`Skirmishers out of the ${own(event.realm)} camp fell on ${fallenOn(event)}, and brought one of ${people(event.against)} down.` : w`Skirmishers out of the ${own(event.realm)} camp fell on ${fallenOn(event)}, and brought ${event.killed} of ${people(event.against)} down.`;
        case "assault":
            return event.won ? w`The ${own(event.realm)} army put the last of ${town(event.town)}'s defenders to the sword.` : w`The ${own(event.realm)} army fell on ${town(event.town)}'s defenders, ${event.killed} of them killed, ${event.lost} of its own lost.`;
        case "taken":
            return event.sacked ? w`${town(event.town)} has fallen to ${people(event.to)}, its garrison put to the sword and its coffers sacked. Its folk live under their rule now.` : w`${town(event.town)} has fallen to ${people(event.to)}, its garrison put to the sword. Its folk live under their rule now.`;
        case "fellBack":
            return w`The ${own(event.realm)} army has fallen back from ${thing(event.from)}, to be made up again.`;
        case "destroyed":
            return w`The ${own(event.realm)} army has been put to the sword to the last.`;
        case "intercepted":
            return w`Soldiers on their way to join the ${own(event.realm)} army were cut down on the road by ${people(event.by)}.`;
        case "banded":
            return w`Two columns of soldiers on their way to join the ${own(event.realm)} army have met on the road and march on as one.`;
        case "crushed":
            return w`${People(event.realm)} rose in ${town(event.town)}, and ${people(event.from)} put the rising down.`;
        case "ordered":
            return event.depot ? w`${People(event.realm)} have ordered a supply depot built.` : event.supply ? w`The ${own(event.realm)} army has sent for supplies.` : w`The ${own(event.realm)} army has its orders.`;
        case "struck":
            return event.depot ? w`${People(event.realm)} have struck one of their supply depots.` : w`${People(event.realm)} have struck one of their camps.`;
        case "depot":
            return war.town(event.toward) ? w`${People(event.realm)} have set up a supply depot on the way to ${war.town(event.toward).name}.` : w`${People(event.realm)} have set up a supply depot.`;
        case "supplied":
            return w`Supplies have reached the ${own(event.realm)} army.`;
        case "provisioned":
            return w`Supplies have reached the ${own(event.realm)} supply depot.`;
        case "wagonLost": {
            const by = event.by ? people(event.by) : brigands(event.faction);

            return event.depot ? w`A supply wagon on its way to the ${own(event.realm)} supply depot was fallen on by ${by}, and taken.` : w`A supply wagon on its way to the ${own(event.realm)} army was fallen on by ${by}, and taken.`;
        }
        case "unsupplied":
            if (event.missed === 1) {
                return event.why === "unpaid" ? w`The ${own(event.realm)} army's supplies haven't got through: there's no gold to pay for them.` : event.why === "cut off" ? w`The ${own(event.realm)} army's supplies haven't got through: there's nowhere to send them from.` : w`The ${own(event.realm)} army's supplies haven't got through.`;
            }

            return w`Its supplies cut off again, ${event.deserted} of the ${own(event.realm)} army have deserted.`;
        case "starved":
            return w`Its supplies cut off too long, the ${own(event.realm)} army has broken up and gone home hungry.`;
        case "subjugated":
            return w`The ${own(event.realm)} seat has fallen. They bend the knee to ${people(event.by)}.`;
        case "fallen":
            return w`${People(event.realm)} hold no town any more.`;
        case "rebelled":
            return w`${People(event.realm)} have risen against ${people(event.against ?? event.from)}!`;
        case "restless":
            return w`${People(event.realm)} are restless under ${people(event.against)}. There's talk of rising.`;
        case "risen":
            return w`${People(event.realm)} have risen in ${town(event.town)}, and thrown out ${people(event.from)}!`;
        case "stormed": {
            const who = event.reserve ? w`The ${own(event.realm)} reserve` : w`The ${own(event.realm)} army`;
            const camp = campOf(event.against, event.toward);

            if (event.won) {
                return w`${who} stormed ${camp}, and sent their army home.`;
            }

            if (!event.breaches) {
                return w`${who} fell upon ${camp} and was beaten off.`;
            }

            return event.breaches === 1 ? w`${who} fell upon ${camp} and was beaten off, its palisade breached in one place.` : w`${who} fell upon ${camp} and was beaten off, its palisade breached in ${event.breaches} places.`;
        }
        case "breached": {
            const camp = war.camp?.(event.camp);

            return war.town(camp?.toward) ? w`${People(event.by)} have broken through the palisade of the ${own(event.realm)} camp before ${war.town(camp.toward).name}.` : w`${People(event.by)} have broken through the palisade of the ${own(event.realm)} camp.`;
        }
        case "mended":
            return w`${People(event.realm)} have mended their camp's palisade.`;
        case "scattered":
            return w`${People(event.realm)} have scattered the ${brigands(event.faction)} camped in their lands.`;
        case "battle":
            if (event.brigands) {
                return event.won ? w`The ${own(event.realm)} reserve fell upon the ${brigands(event.faction)} camped in their lands and scattered them.` : w`The ${own(event.realm)} reserve fell upon the ${brigands(event.faction)} camped in their lands, and were beaten off.`;
            }

            if (event.works) {
                return !event.against ? (event.won ? w`${People(event.realm)} fell upon the brigands at ${works(event.works)} and put them to the sword.` : w`${People(event.realm)} fell upon the brigands at ${works(event.works)}, and were beaten off.`) : event.won ? w`${People(event.realm)} fell upon ${works(event.works)} and took it from ${people(event.against)}.` : w`${People(event.realm)} fell upon ${works(event.works)}, and its guard beat them off.`;
            }

            if (event.camp) {
                return event.won ? w`The ${own(event.realm)} army fell upon the ${own(event.against)} camp and put its guard to the sword.` : w`The ${own(event.realm)} army fell upon the ${own(event.against)} camp, and were beaten off.`;
            }

            if (event.depot) {
                const who = event.reserve ? w`The ${own(event.realm)} reserve` : w`The ${own(event.realm)} army`;

                return event.won ? w`${who} fell upon the ${own(event.against)} supply depot and put its guard to the sword.` : w`${who} fell upon the ${own(event.against)} supply depot, and were beaten off.`;
            }

            // (Broken in a fight played out in the world: war.routed)
            if (event.routed) {
                return event.kind === "reserve" ? w`The ${own(event.against)} reserve broke and ran before ${people(event.realm)} in the field, ${event.killed} of it killed and ${event.lost} of theirs lost.` : w`The ${own(event.against)} army broke and ran before ${people(event.realm)} in the field, ${event.killed} of it killed and ${event.lost} of theirs lost.`;
            }

            if (event.kind === "reserve") {
                return event.won ? w`The ${own(event.realm)} army met the ${own(event.against)} reserve in the field, ${event.killed} of them killed and ${event.lost} of its own lost, and drove them off.` : w`The ${own(event.realm)} army met the ${own(event.against)} reserve in the field, ${event.killed} of them killed and ${event.lost} of its own lost, and was driven off.`;
            }

            return event.won ? w`The ${own(event.realm)} army met the ${own(event.against)} army in the field, ${event.killed} of them killed and ${event.lost} of its own lost, and drove them off.` : w`The ${own(event.realm)} army met the ${own(event.against)} army in the field, ${event.killed} of them killed and ${event.lost} of its own lost, and was driven off.`;
        case "withdrew":
            return w`${People(event.realm)} have turned back from ${target(event.target)}.`;
        case "unpaid":
            return w`${People(event.realm)} can't pay their soldiers, and some are leaving.`;
        case "victory":
            return w`Every people bows to ${people(event.realm)}. The continent is theirs.`;
        case "built":
            return w`${People(event.realm)} have raised a ${fortName(event.kind)} ${where(event)}.`;
        case "razed": {
            const by = event.by ? People(event.by) : w`Their enemies`;

            if (event.depot) {
                return war.town(event.about) ? w`${by} have razed the ${own(event.realm)} supply depot on the way to ${war.town(event.about).name}.` : w`${by} have razed the ${own(event.realm)} supply depot.`;
            }

            if (event.camp) {
                return war.town(event.toward) ? w`${by} have razed the ${own(event.realm)} camp before ${war.town(event.toward).name}.` : w`${by} have razed the ${own(event.realm)} camp.`;
            }

            return w`${by} have razed the ${own(event.realm)} ${fortName(event.kind)} ${where(event)}.`;
        }
        case "assailed":
            return w`An assault team of ${people(event.by)} has fallen on the ${own(event.realm)} ${fortName(event.kind)} ${where(event)}.`;
        case "abandoned":
            return event.depot ? w`The ${own(event.realm)} supply depot has been given up.` : event.camp ? w`The ${own(event.realm)} camp has been given up.` : w`The ${own(event.realm)} ${fortName(event.kind)} ${where(event)} has been given up, unkept.`;
        case "counsel":
            if (event.build) {
                return w`${People(event.realm)} are counselled where to build.`;
            }

            return event.march ? w`${People(event.realm)} are counselled to march on ${town(event.march)}.` : event.peace ? w`${People(event.realm)} are counselled to seek peace with ${people(event.peace)}.` : w`${People(event.realm)} are counselled to war with ${people(event.war)}.`;
        case "undone":
            return w`${People(event.realm)} no longer rule the whole continent.`;
        case "delivered":
            return w`A convoy of ${cargo(event.cargo)} from ${works(event.works)} has reached the ${own(event.realm)} seat.`;
        case "plundered":
            return event.by ? w`The ${own(event.realm)} convoy from ${works(event.works)} came to its seat to find it in ${people(event.by)}' hands, and lost its goods.` : w`The ${own(event.realm)} convoy from ${works(event.works)} came to its seat to find it in other hands, and lost its goods.`;
        case "ambushed":
            if (event.beaten) {
                return w`The ${own(event.realm)} convoy from ${works(event.works)} beat off ${event.by ? people(event.by) : brigands(event.faction)} on the road.`;
            }

            return w`The ${own(event.realm)} convoy from ${works(event.works)} was fallen on by ${event.by ? people(event.by) : brigands(event.faction)}, and its goods carried off.`;
        case "seized":
            return w`${People(event.to)} have seized ${works(event.works)} from ${people(event.from)}.`;
        case "overrun":
            return w`Brigands have overrun ${works(event.works)}. Nothing comes out of it for ${people(event.owner)} now.`;
        case "retaken":
            return w`${People(event.realm)} have won ${works(event.works)} back from the brigands.`;
        case "cleared":
            return event.owner !== event.by ? w`${Works(event.works)} has been cleared of the brigands holding it, and is ${own(event.owner)} again.` : w`${Works(event.works)} has been cleared of the brigands holding it, and ${people(event.by)} hold it now.`;
        default:
            return event.type;
    }
}

// What's heard of wherever it happened (the rest only near it): the war's turns, and what
// happens between rulers
const EVERYWHERE = new Set(["stage", "declared", "joined", "broke", "treaty", "subjugated", "fallen", "rebelled", "restless", "risen", "victory", "undone"]);

// What isn't talked of in the taverns
const UNTOLD = new Set(["met", "counsel", "unpaid", "envoy", "delivered", "assailed", "ordered", "struck", "skirmishers", "skirmish", "intercepted", "banded", "supplied", "provisioned", "mended", "scattered"]);

// Whether an event's talked of at `at` ([x, y] metres): what's happened within `reach` metres of
// it, and what's heard everywhere (not what's never talked of); and wherever it happened, what
// concerns `realm`, if there's one (a people's own: its army, its towns and works, its foes')
function heardAt(war, at, reach, realm = null) {
    const near = (id, there) => {
        const place = war.town(id) ?? war.workAt?.(id) ?? war.fort?.(id) ?? war.camp?.(id) ?? war.depot?.(id) ?? (there ? { at: there } : null);

        return Boolean(place) && hypot(place.at[0] - at[0], place.at[1] - at[1]) <= reach;
    };

    return (event) => !UNTOLD.has(event.type) && (EVERYWHERE.has(event.type) || concerns(event, realm) || near(event.town ?? event.works ?? event.target ?? event.about ?? event.from, event.at));
}

// Whether an event concerns a people (`realm`): theirs, done by them, to them, or against them
const concerns = (event, realm) => Boolean(realm) && [event.realm, event.by, event.to, event.owner, event.against, event.from].includes(realm);

/**
 * The war's news as it's heard at `at` ([x, y] metres: a town's), newest first (docs/WAR.md M8):
 * what's happened within `reach` metres of it, and what's heard everywhere, told in words, no
 * two the same; `count` of them at most.
 */
export function rumoursAt(war, at, { count = 3, reach = 5000 } = {}) {
    const heard = [];
    const told = heardAt(war, at, reach);

    for (let k = war.log.length - 1; k >= 0 && heard.length < count; k--) {
        const event = war.log[k];

        if (!told(event)) {
            continue;
        }

        const words = tell(event, war);

        if (!heard.includes(words)) {
            heard.push(words);
        }
    }

    return heard;
}

/**
 * How a crier cries the news (newsSince): how many of its pieces at a time (`page`), and how many
 * of the latest to someone who's never listened (`first`).
 */
export const CRY = Object.freeze({ page: 3, first: 5 });

// (One is "a piece of news", a sentence of its own)
const COUNTED = [w`no##none of them`, null, w`two`, w`three`, w`four`, w`five`, w`six`, w`seven`, w`eight`, w`nine`, w`ten`, w`eleven`, w`twelve`];

/** How much news there is, in words: "a piece of news", "three pieces of news", "a great deal of news" (past a dozen). */
export function newsCount(count) {
    return count > 12 ? w`a great deal of news` : count === 1 ? w`a piece of news` : w`${COUNTED[count]} pieces of news`;
}

/**
 * The war's news as a town's crier cries it at `at` ([x, y] metres: his town's, docs/WAR.md *The
 * crier*), since a listener last heard it, oldest first: what's talked of there (as rumoursAt,
 * within `reach` metres, or heard everywhere), and anything of the listener's own people
 * (`realm`), wherever it happened; told in words, no two the same (the later kept).
 * Where they last listened is their cursor (`since`: the turn of the last event they heard, and
 * how many of that turn's events they had: war events carry their turn alone); never having
 * listened (null), only the last `first` of it. { told: [{ words, after (their cursor, once
 * they've heard it) }], rolled (the war's log has gone on past where they last listened: it's
 * full, KEEP_LOG, the oldest let go, and its oldest kept is newer) }.
 */
export function newsSince(war, at, since = null, { reach = 5000, first = CRY.first, realm = null } = {}) {
    const heard = heardAt(war, at, reach, realm);
    const told = [];
    const counts = new Map();

    for (const event of war.log) {
        // (Its place among its turn's events, from 1)
        const seen = (counts.get(event.turn) ?? 0) + 1;

        counts.set(event.turn, seen);

        if ((since && (event.turn < since.turn || (event.turn === since.turn && seen <= since.seen))) || !heard(event)) {
            continue;
        }

        const words = tell(event, war);
        const again = told.findIndex((each) => each.words === words);

        if (again >= 0) {
            told.splice(again, 1);
        }

        told.push({ words, after: { turn: event.turn, seen } });
    }

    return { told: since ? told : told.slice(-first), rolled: Boolean(since) && war.log.length >= KEEP_LOG && war.log[0].turn > since.turn };
}

/**
 * What's said of a ruler (a realm's leader: their marked traits), as it's said in a tavern: "They
 * say the Warchief Gorgash of the Orcs is spoiling for a fight." Null if there's nothing marked.
 */
export function rumourOfRuler(war, realmId) {
    const realm = war.realm(realmId);
    const [first] = realm ? describeLeader(realm.leader, realm.id) : [];

    return first ? w`They say ${realm.leader.title} ${realm.leader.name} of the ${peopleOf(realm.id)} is ${first.saying}.` : null;
}

