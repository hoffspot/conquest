// The battle: characters moving and fighting in the world.
//
// It advances in fixed steps of STEP_MS, so it runs the same on every device (and one player's
// game can later be the authority for others'). Each character is a circle BODY across the middle
// on the ground, anywhere (x, y: metres), and walks straight from corner to corner of a way found
// over its map's navigation mesh (navigation.js navigatorOf): round walls and furniture, over
// bridges, keeping out of deep water and off cliffs. It never walks into another character: it
// steps aside round them where there's room, and waits where there isn't. The world's 1-metre
// squares are still what it stands on for everything else (the square under its middle: what it
// can see, reach and talk to; where it's put; where it's going).
//
// The ways found are the battle's one dealing with the navigation meshes, and they're kept to the
// centimetre: a host's battle tells whoever's listening each one it finds (onPath), and a battle
// replaying a host's game (core/netplay.js) takes the host's (replay) rather than finding its
// own, so the two never differ, whatever of the meshes each has made.
//
// Fighting is automatic:
//  - The player goes where they're told (a "move" order) and, whenever they're standing still,
//    attacks any enemy within reach of their weapon. Told to "engage" an enemy, they walk until
//    it's within reach, then attack it. Locked on one (engaged with lock: true), it stays their
//    target wherever they go, struck before any other in reach, till it falls or is LOCK_REACH
//    off (#keepLock).
//  - An enemy patrols between its patrol points (or keeps its post). When it sees an enemy of
//    its (within SIGHT squares, with nothing in the way, and within its leash of its post or its
//    round), or one of its own it can see is fighting one, it chases them and attacks whenever
//    they're within reach, giving up and going back to its patrol if it loses sight of them for
//    GIVE_UP_MS. Struck, it (and a creature's whole pack) goes after whoever did it, beyond its
//    leash and unseen, till DEFEND_MS after the last blow (#provoke). Set on no one, it looks
//    round for an enemy four times a second, in a step of its own (RETHINK_MS, turnOf), not
//    every step; a player it notices in the step they come into sight all the same.
//
// Told to run (an order with run: true), a character sprints: SPRINT times as fast as it walks,
// speeding up and slowing down as runners do (ACCELERATION, BRAKING), and slowing to a walk in
// time to arrive. Running uses stamina, STAMINA_DRAIN points a second; anything else gets it
// back, STAMINA_RECOVERY a second (faster for a player after a courtesan's company: its
// `recovery`, host.js COMPANY). A character has as much stamina as it has hit points, and it
// never goes below none or above that. With none left, a runner walks the rest of the way.
//
// A character can cast spells (spells.js) too: healing itself, or stunning an enemy it can see
// within reach, which then can't move, attack or do anything else for a while. Casting takes a
// moment, standing still; every spell then shares one cooldown.
//
// The world can have several maps (the town, and the floors of buildings: world.js, interiors.js)
// joined by links (doors, stairs). Each character is on one map, and only sees, meets and fights
// those on the same one. Told to "enter" a link, a character walks to its end and comes out at
// its other end, on the other map. An enemy chasing someone who goes through a link just after
// it saw them follows them through; one that gives up the chase on another map finds its way
// back to its patrol.
//
// An attack (weapons.js) lands its blow hitAt into it: melee attacks hit if the target is still
// within reach, ranged attacks let go of a projectile that flies to the target, after it as it
// moves, and gives up once it's flown half as far again as the attack reaches (SHOT_FLIES). Each
// hit rolls its damage and takes it off the target's hit points; at none, the target dies, and
// comes back to life at its starting point a while later (KINDS: respawn).
//
// Told to "approach" someone, the player walks up to them (next to them, or across a bar, a table
// or a counter: TALK_REACH) and stops there, facing them ("arrived"): to talk. Someone talking (talk()) stops what they're doing and faces
// whoever they're talking to until it's over.
//
// Weapons are put away (sheathed, slung on the back...) out of a fight, and drawn for one: when an
// enemy comes into sight, or anyone's after them, or the player is told to fight someone. Drawing
// takes a moment (DRAW_MS) before the weapon can be used; once no enemy has been in sight or
// after them for SHEATHE_AFTER_MS, they put it away again, which takes a while too (SHEATHE_MS).
// (A "draw" event: { id, on }.) Set on no one and with no one after them, they ask whether an
// enemy's in sight four times a second (#arm, RETHINK_MS).
//
// The folk (roles.js) rest now and then while the player can see them: every several seconds
// (REST_EVERY) one of their role's five rests, never the same twice running, staying put until
// it's done (a "rest" event: { id, role, rest }). A courtesan, when the player comes into her
// sight, turns to them and beckons them into her room first (an "act" event, act "beckon").
//
// Nothing here draws anything: every step returns events ("attack", "hit", "death"...) for the
// interface to show. Pure JavaScript with seeded random numbers, no DOM.

import { AFFLICTIONS, shareOf } from "./afflictions.js";
import { RESEARCH } from "./bestiary.js";
import { FALL_BACK, GUARD_REACH } from "./followers.js";
import { placeAt, placesOf } from "./formation.js";
import { bonusOf, chainAfter, isWhole, lapsed, mighty, PRISMATIC, sigilSpell } from "./prismatic.js";
import { crosses, nearestFree, squareKey, squaresOf } from "./grid.js";
import { routeBetween } from "./interiors.js";
import { playerSight, sightAt } from "./light.js";
import { navigatorOf, standing } from "./navigation.js";
import { count, inner, lap as timed, outer, placed, timing } from "./probe.js";
import { createRandom } from "./random.js";
import { BECKON, REST_EVERY, ROLES } from "./roles.js";
import { rollHeal, rollSpell, SCHOOLS, SPELL_COOLDOWN, SPELLS, WARD } from "./spells.js";
import { Variety } from "./variety.js";
import { armsOf, blowEvery, chooseAttack, distanceBetween, KNIFE, longestReach, MELEE_REACH, ringsApart, rollDamage, WEAPONS } from "./weapons.js";
import { CHARGE, effectAt, EFFECTS } from "./legendary.js";
import { ON_BLOW, UNHOLY } from "./materials.js";
import { BAIT, eats, MOODS, MORALE, moodFor, NERVE, twoDice, WARY } from "./wary.js";
import { atan2, cos, hypot, pow, sin } from "./exact.js";
import { carried, carries, holds, MOUNT, nextPhase, out, phaseLength } from "./mounts.js";

/**
 * How near (squares) two people have to be to talk, seeing each other: next to each other, or
 * with something between them (a bar, a table: in the way, not hiding them), across it.
 */
export const TALK_REACH = Object.freeze({ near: 1.5, across: 3.2 });

/** The length of one step, in ms. */
export const STEP_MS = 50;

/**
 * Drawing a weapon: how long until it can be used (ms). Putting it away: how long it takes, and
 * how long after a fight it's done (ms: no enemy in sight or after them for this long).
 */
export const DRAW_MS = 700;
export const SHEATHE_MS = 1000;
export const SHEATHE_AFTER_MS = 10000;

/** How far characters can see, in squares. */
export const SIGHT = 12;

/**
 * How long (ms) a creature holding a place gone into (`wild.wary`) waits, turned to them, before it
 * does anything on first seeing someone come in, unless they strike it first: so no one's set on
 * as they step through the door. Again once it's let them go.
 */
export const WARY_MS = 2000;

/**
 * Each kind of character: hit points, walking speed (m/s), chasing speed, and how long (ms) until
 * it comes back after dying (a soldier never does: its town's garrison is one the fewer).
 */
export const KINDS = Object.freeze({
    player: { hp: 50, speed: 1.7, respawn: 5000 },
    orc: { hp: 50, speed: 1.1, chase: 1.8, respawn: 30000 },
    folk: { hp: 50, speed: 1.2, respawn: 5000 },
    soldier: { hp: 40, speed: 1.3, chase: 2.3, respawn: Infinity },
    // (A player's follower: a hired sword, keeping up with them; one who falls is knocked down,
    // up again where it fell a while after (`rises`: DOWNED), or gone: M9, host.js)
    follower: { hp: 50, speed: 1.7, chase: 2.3, respawn: Infinity },
    // (One of the wild's creatures: core/creatures.js has how strong and fast each is)
    beast: { hp: 30, speed: 1.2, chase: 2.4, respawn: Infinity },
    // (A convoy's wagon and the ox drawing it: no one's foe, going where it's driven; host.js
    // CONVOY_NEAR)
    wagon: { hp: 200, speed: 1.1, respawn: Infinity },
    // (A guard tower or a forward garrison (core/war/forts.js): standing over its `footprint`, never
    // moving, shooting at whatever comes within reach of its loops; razed, it's gone)
    fort: { hp: 1200, speed: 0, chase: 0, respawn: Infinity },
    // (A section of a camp's palisade under assault (host.js #storms): standing over its
    // `footprint` of wall, doing nothing; no one's set on it but those sent to hack it down (a
    // `siege`, or a player told to), and felled it's broken open)
    stakes: { hp: 300, speed: 0, chase: 0, respawn: Infinity },
    // (A hell rift's tear, one of the lesser rifts about it, and the altar at its heart (core/
    // hellrift.js, host.js #hellRifts): standing where they're torn open and raised, doing nothing;
    // sealed or smashed, they're gone)
    tear: { hp: 150, speed: 0, chase: 0, respawn: Infinity },
    altar: { hp: 500, speed: 0, chase: 0, respawn: Infinity },
});

/**
 * The kinds that only stand (KINDS: a camp's stakes, a hell rift's tears and altar): never moving
 * nor striking, and no one set on one of their own accord, only those sent or told to.
 */
export const STANDS = Object.freeze(new Set(["stakes", "tear", "altar"]));

/**
 * One that's only knocked down when it falls (`rises`: a hired adventurer, docs/WAR.md
 * *Mercenaries that grow*): down `ms` (as many times as long as its `rises`), or only `near` more
 * once its leader's standing within FOLLOW.near of it; up again where it fell with `hp` of its
 * health. A heal cast on it, or a draught given it (host.js), has it up at once.
 */
export const DOWNED = Object.freeze({ ms: 20000, near: 5000, hp: 0.3 });

/** How long one felled in a duel is down (ms), before it's up where it fell (as DOWNED: `hp` of its health). */
export const DUEL_DOWN_MS = 3000;

/**
 * How a follower (or a companion by magic) keeps with its leader (docs/WAR.md M9): how near
 * (squares) it keeps while they stand (`near`), and while they're on the move (`close`); how far
 * from its leader (squares) it goes after an enemy of theirs it can see (`guard`). It goes at its
 * leader's pace (theirs as they go, a sprint as they sprint; or its own, if that's faster), never
 * tiring, and the further behind it is, the faster than them: a little (`keeping` times their pace)
 * as far out as `keep` metres, and from there up to `catching` times by `lost` metres. Further
 * behind than that (stuck, or left on another floor), and not in a fight its leader's in too, it's
 * brought to them, a few squares behind them (host.js #keepUp).
 */
export const FOLLOW = Object.freeze({ near: 3, close: 2, guard: 12, keep: 10, lost: 20, keeping: 1.1, catching: 1.5 });

/**
 * How much faster than its leader's pace a follower goes, `metres` behind them (FOLLOW): none
 * as near as it keeps, a little more out to `keep`, and up to `catching` times by `lost`.
 */
export function keepingUp(metres) {
    const { near, keep, lost, keeping, catching } = FOLLOW;

    if (metres <= near) {
        return 1;
    }

    if (metres <= keep) {
        return 1 + ((keeping - 1) * (metres - near)) / (keep - near);
    }

    return Math.min(catching, keeping + ((catching - keeping) * (metres - keep)) / (lost - keep));
}

/**
 * Are two characters' teams enemies: on different teams, and neither one of the folk no one
 * fights? (A battle asks more: Battle's hostile.)
 */
export const hostile = (a, b) => a.team !== b.team && !a.neutral && !b.neutral;

/**
 * Whether one of the folk who sits (at a table, a pew) is sitting just now: not up and away in a
 * fright (#afraid), nor on its way back to its seat after.
 */
export const sitting = (actor) => Boolean(actor.routine?.seated) && (actor.afraid ?? null) === null && !actor.reseat;

/** How long (ms) someone struck, and those of its own who saw, hold it against the striker. */
export const FOE_MS = 60000;

/**
 * The tag ledger (generated/multiplayer_scaling_plan.md 2-11): what each player's done to one of
 * the wild or a raider, kept on it as `tags`, { [player's id]: [harm done it (their own and their
 * followers'), harm taken from it (their own), hit points mended in those it was on (theirs and
 * their followers', shared among those on the one mended), when they were last near] }. A tag
 * lapses once its player's been `far` metres off, or on another map, for `lapse` ms (looked at
 * every `every` ms). What mending counts for beside harm is `healing` (tagsOf's `weight`).
 * Recorded, and read by no rule yet.
 */
export const TAGS = Object.freeze({ lapse: 60000, far: 60, healing: 0.5, every: 1000 });

/** How long someone who passed for one of a people's is known for what they are, seen through (ms). */
export const UNMASKED_MS = 120000;

/**
 * What lies on the ground a while, hurting whoever of the other side stands in it (not one who's
 * levitating): fire (Flamefill, Hellfire), acid (Acidify), rot (Putrify), a magma slime's lava and
 * a spitter's venom. How often it hurts (ms), how much (`share` of the spell's hurt that left it;
 * or `damage`, times the creature's power), what may take hold, and its element (for wards).
 */
export const HAZARDS = Object.freeze({
    fire: { every: 700, share: 0.12, afflict: { kind: "burn", chance: 0.3 }, element: "fire", reaction: "fire" },
    acid: { every: 800, share: 0.1, afflict: { kind: "poison", chance: 0.3, look: "acid" }, element: "earth", reaction: "arcane" },
    rot: { every: 1000, share: 0.1, afflict: { kind: "disease", chance: 0.25 }, element: "water", reaction: "arcane" },
    lava: { every: 700, damage: 2, afflict: { kind: "burn", chance: 0.4 }, element: "fire", reaction: "fire" },
    venom: { every: 800, damage: 1, afflict: { kind: "poison", chance: 0.35 }, element: null, reaction: "arcane" },
});

/**
 * Bombs (docs/WILDS.md *Goblins*): lobbed at a spot on the ground (where whoever they're thrown
 * at stands then), landing after a flight as long as it's far (`speed` m/s, `soonest` ms at the
 * least), then fizzing there `fuse` ms before bursting: a blast (#blast) `radius` metres round,
 * hurting the thrower's enemies in it (its thrower's attack's `damage` at its heart, half that at
 * its edge, times a creature's blows from afar: its tier; a player's Goblin Bomb's, the item's:
 * progress.js ITEMS) and throwing them (`toss`, times TOSS.far). A goblin bomber's, and the
 * Goblin King's bigger one (creatures.js `bomb`); each people's own, its bomb throwers' (weapons.js
 * NATURAL bombardier and its kin: the humans' black-powder grenado, thrown furthest; the elves'
 * starfire seed pod, bursting widest; the dark elves' shadowfire orb in spider silk, withering
 * whoever it catches; the cat folk's clay sun jar of desert naphtha, setting them alight; the
 * lizard folk's swamp-gas bladder, poisoning them; the orcs', goblin bombs); a town's catapult's
 * pot of burning pitch, flung far, bursting the moment it lands and setting what it catches
 * alight (weapons.js NATURAL catapult); a boulder the Stone Golem tears out of the ground and
 * hurls, a great shadow on the ground under it where it'll come down, bursting as it lands; and what a hell's
 * creatures leave where they fall dead (creatures.js `burst`), swelling a moment before it bursts,
 * drawn as it is, not as a bomb (`look`): a cinder husk's embers, and a bloat gorger's bile,
 * poisoning whoever it catches (its blast's `element`, fire's but for it, and what it leaves on
 * them, `afflict`).
 */
export const BOMBS = Object.freeze({
    goblinBomb: { radius: 2.5, toss: 1, fuse: 1500, speed: 9, soonest: 500 },
    bigBomb: { radius: 3.5, toss: 1.4, fuse: 1800, speed: 8, soonest: 600 },
    grenado: { radius: 2.5, toss: 1.3, fuse: 1400, speed: 9, soonest: 500 },
    starfirePod: { radius: 3, toss: 0.7, fuse: 1200, speed: 9, soonest: 500 },
    shadowfireOrb: { radius: 2.5, toss: 0.8, fuse: 1500, speed: 9, soonest: 500, afflict: { kind: "wither", chance: 0.5 } },
    sunJar: { radius: 2.3, toss: 0.7, fuse: 1100, speed: 9, soonest: 500, afflict: { kind: "burn", chance: 0.7 } },
    gasBladder: { radius: 2.8, toss: 0.4, fuse: 1300, speed: 8, soonest: 500, element: "earth", afflict: { kind: "poison", chance: 0.7 } },
    cinders: { radius: 2.2, toss: 0.6, fuse: 1200, speed: 9, soonest: 0, look: "embers" },
    bile: { radius: 2.4, toss: 0.4, fuse: 1000, speed: 9, soonest: 0, look: "bile", element: "earth", afflict: { kind: "poison", chance: 0.8 } },
    firePot: { radius: 3.5, toss: 1.1, fuse: 100, speed: 16, soonest: 900, afflict: { kind: "burn", chance: 0.8 } },
    boulder: { radius: 2.6, toss: 1.3, fuse: 0, speed: 13, soonest: 1200, element: "earth" },
});

// Food thrown to beasts (core/wary.js BAIT, toss): how fast it flies (metres a second) and how
// soon it lands at the soonest (ms); how far short of whoever it's thrown to it lands, and how
// near it a beast eats it (metres)
const BAIT_FLIGHT = Object.freeze({ speed: 9, soonest: 400 });
const BAIT_SHORT = 0.8;
const BAIT_EAT_FROM = 1.3;

/**
 * How far up one that's taken to the air is (battle.js #hover: its `aloft`, { from, down,
 * landed }) at `time` (ms): 0 on the ground, 1 all the way up; eased going up and coming down.
 */
export function aloftShare(aloft, time) {
    if (!aloft) {
        return 0;
    }

    const rise = aloft.landed - aloft.down;
    const eased = (u) => {
        const v = Math.min(1, Math.max(0, u));

        return v * v * (3 - 2 * v);
    };

    return time < aloft.down ? eased((time - aloft.from) / rise) : 1 - eased((time - aloft.down) / rise);
}

/**
 * Thrown by a blast (docs/CHARACTERS.md *Thrown*): flung away from its heart, `far` metres from
 * the heart of it (times the blast's `toss`), half that from its edge, as far as there's clear
 * ground that way (the nearest free square, else where they stood); in the air `flight` ms and
 * `per` ms more a metre, `up` metres high and `upPer` more a metre; down, and getting up, `down`
 * ms in all (they can't move, fight, cast or use anything till then); and not thrown again for
 * `spared` ms after. Never one too heavy to throw or not solid enough to (creatures.js `steady`),
 * the perilous places' own, an elite, a dungeon's boss, a fortification, a palisade or a wagon.
 */
export const TOSS = Object.freeze({ far: 3, flight: 550, per: 90, up: 1.1, upPer: 0.25, down: 2600, spared: 4000 });

/**
 * One that keeps its distance (a goblin bomber: creatures.js `keep`): come nearer than its `keep`
 * metres, it backs off that far again (KEEP.off metres more), at most once every KEEP.every ms;
 * between, cornered, it fights where it stands.
 */
export const KEEP = Object.freeze({ off: 2, every: 4000 });

/**
 * One calling its flock to it (creatures.js `call`: the Ant Monster, #calls): a motion of its own
 * that strikes no one, its call heard as it would land (`hitAt`), taking it `duration` ms, nothing
 * else started meanwhile.
 */
export const CALL = Object.freeze({ id: "call", kind: "call", reach: 0, damage: [0, 0], hitAt: 1500, duration: 2500, interval: 2500, reaction: "punch", animation: "call" });

/**
 * One of a creature's own moves (creatures.js `moves`, #moves) that's a leap (`leap`): it lands
 * `short` metres short of whoever it's after, as far that way as the ground's clear, onto the
 * nearest free square there; in the air from `lift` ms into the move till its blow lands.
 */
export const LEAP = Object.freeze({ short: 1.3 });

/**
 * How much likelier one of the wild's mightier creatures is to shrug off a spell that would bend
 * its will (Fear, Pacify, Polymorph) for each tier past the middle ones (from none at tier 4 to
 * RESIST.most); the unique (the perilous places' own) and players never bend.
 */
export const RESIST = Object.freeze({ from: 4, perTier: 0.15, most: 0.9 });

/** How long after first being frightened a creature's fear wears thin (Fear: half as long, then not at all), ms. */
export const FEAR_MEMORY = 60000;

/**
 * Seeing through Invisibility: only the mightiest (a creature of this tier or more, or one of the
 * unique) near (within `near` m, and in sight) of someone invisible, a chance each second that
 * grows the longer they're near (`perSecond`, times the seconds so far) of seeing them.
 */
export const SEE_THROUGH = Object.freeze({ tier: 7, near: 8, perSecond: 0.02 });

// The element of a blow that isn't a spell (for wards: spells.js `ward`), by what it throws
const THROWN = Object.freeze({ bolt: "magic", wisp: "magic", curse: "magic", fireball: "fire", flame: "fire", riftFire: "fire", lava: "fire", roots: "earth" });
// How much of a blow or a spell's harm gets through the charms someone carries against its school
// or element (actor.wards: host.js, core/goods.js CHARMS), every spell's too (`magic`): never less
// than half of it
const charmed = (target, school, element) => {
    const wards = target.wards;

    if (!wards || (!school && !element)) {
        return 1;
    }

    return 1 - Math.min(0.5, (wards[school ?? element] ?? 0) + (school && school !== "magic" ? (wards.magic ?? 0) : 0));
};

const elementOf = (attack) => attack.element ?? THROWN[attack.projectile?.kind] ?? (attack.reaction === "fire" ? "fire" : attack.afflict?.look === "frost" ? "water" : null);

// A chain as its "prism" events tell it (core/prismatic.js): the element being cast up through,
// its tier reached, the pieces of the sigil held, and when it came whole
const chainOf = (prism) => ({ element: prism?.element ?? null, step: prism?.step ?? 0, pieces: [...(prism?.pieces ?? [])], readyAt: prism?.readyAt ?? null });

// Is a blow magic (a spell, or a wand's or grimoire's bolt, a curse, a wisp's)? (Not a blow of the body: Surge and Inertial Barrier have nothing to do with it)
// How each legendary weapon's effect strikes (its reaction: what's seen and heard of the blow), and
// how much of its harm those near the foe it was let loose on take (core/legendary.js)
const UNLEASHED = Object.freeze({ frostbind: "arcane", cinderburst: "fire", earthsunder: "crush", stormlash: "arcane", ruinblast: "crush", toll: "crush", near: 0.6 });

// How each of the new blows a crafted weapon strikes is seen and heard landing (core/materials.js
// ON_BLOW: its reaction, by its element, as that element's others land: fire's flames; the rest,
// water's frost and rot, air's lightning, earth's acid and magic's bolts, arcane light)
const BLOW_REACTIONS = Object.freeze({ fire: "fire", water: "arcane", air: "arcane", earth: "arcane", magic: "arcane" });
// Those holy fire harms and shadow doesn't (core/materials.js UNHOLY: creatures.js ids)
const UNHOLY_KINDS = new Set(UNHOLY);

const magicOf = (attack, spell) => Boolean(spell) || attack.kind === "effect" || THROWN[attack.projectile?.kind] === "magic" || attack.projectile?.kind === "fireball";

/**
 * How many times as fast as it walks a character sprints: as people do, walking at about 1.4
 * metres a second (5 km/h) and sprinting at about 6.5 (23 km/h).
 */
export const SPRINT = 6.5 / 1.4;

/** Stamina used running, and got back doing anything else, in points a second. */
export const STAMINA_DRAIN = 1.5;
export const STAMINA_RECOVERY = 1;

// How many taken out together are still asked after one by one of what each of the others
// keeps by id (#forgottenAll): past it, what's kept is gone through once for them all
const FORGET_FEW = 8;

// How quickly a runner speeds up and slows down (metres a second, each second): about a second
// from a walk to a sprint, and a few strides to slow from one
export const ACCELERATION = 6;
const BRAKING = 7;

/**
 * Going up steep ground (a square of 30 degrees or more: the map's steepAt): a walker heading
 * up it, gaining `rise` metres or more in the next metre of their way, goes at `pace` of their
 * speed, walking or running, on foot or ridden. Down it or along it, as ever. Not one who's
 * levitating (the spell Levitate, while it lasts): they're off the ground.
 */
export const CLIMB = Object.freeze({ pace: 0.6, rise: 0.3 });

// An enemy that hasn't seen its target for this long goes back to its patrol (ms)
const GIVE_UP_MS = 3000;

// A shot follows whoever it was let go at, and gives up once it's flown this many times as far as
// its attack reaches without coming up with them (#fly: it fizzles, and hits no one): one let go
// at a rider galloping off followed them a third of a kilometre, and landed when they stopped
const SHOT_FLIES = 1.5;

// One in a formation looks again for whom to fight only this often (ms), meanwhile set on whoever
// it's set on: a field battle's hundreds each looking every step was most of what it cost. And
// anyone set on no one looks round for an enemy only as often (#patrol, #wild), and asks whether
// it's in a fight (#arm): a camp at peace, each asking every step with no one to find, cost three
// times what the same hundred cost fighting. A player's noticed in the step they come into sight
// all the same (#playerSeen), and whoever a blow or a chase is already on is in its fight at once
const RETHINK_MS = 250;

// Which step of so many is a character's own, for what each does only every so often (looking
// round, RETHINK_MS; the folk looking about them, FLEE.look; a new way after someone, REPATH_MS):
// by its id, so it's the same in every copy of the world with nothing kept of it, and those who'd
// all do it in the same step (a camp, a line of battle, a pack setting out together) each do it
// in a step of their own
// What the step's parts are timed and counted under for a character, by what it is (its `ai`:
// core/probe.js BATTLE_KINDS; anything else is "other"): its turn to think, its walking, how many
// there are of it, and the ways found for it
const kindsOf = (prefix) => Object.freeze(Object.fromEntries(["routine", "patrol", "wild", "follow", "other"].map((kind) => [kind, `${prefix}.${kind}`])));
const THINKS = kindsOf("battle.think");
const MOVES = kindsOf("battle.move");
const ACTORS = kindsOf("battle.actors");
const PATHS = kindsOf("battle.paths");

// The world's own map, out of doors, where no one's ever held for want of a player (Battle.idling)
const OUTSIDE = "town";

const turnOf = (id, steps) => {
    let sum = 0;

    for (let k = 0; k < id.length; k++) {
        sum += id.charCodeAt(k);
    }

    return sum % steps;
};

// How often the colossal (#colossus) looks again for whom it'd fight (ms), how many of their
// fellows within how far (metres) of one make them worth its breath, and how near it comes to
// where it means to stand (metres) before it stands there, turning to them
const COLOSSAL_THINK_MS = 1000;
const COLOSSAL_FELLOWS = 6;
const COLOSSAL_NEAR = 4;
// (Whom it's most set on, counting as so many more of their fellows near them: #colossalTarget)
const COLOSSAL_ENMITY = 2;

// Enemies near a player go for them before anyone else: those within `reach` squares, at most
// `melee` of them up close and `ranged` shooting or casting at once (the rest fight whoever else
// is near). The cap holds back only those the player hasn't struck: one they strike (or stun, or
// cast at, or taunt) may come for them however many are on them already (#turnOn, #roomOn)
export const AGGRO = Object.freeze({ reach: 15, melee: 6, ranged: 4 });

// One struck (or cast at) goes after whoever did it, however far that is beyond the leash that
// keeps it near its post or its round otherwise, until this long after they last did (ms): a guard
// shot at from beyond its leash defends itself, rather than standing there to be shot down
const DEFEND_MS = 10000;

/**
 * Enmity (docs/WILDS.md *Whom they go for*; the user: "how threat is dealt with in the MMO Final
 * Fantasy XIV"): what the wild's creatures and the soldiers keep of those set on them, and how
 * much: the harm done them (a blow that missed, `seed`; a lingering ill, `lingering` of its harm),
 * times the doer's own `enmityWeight` (1 to begin with), till FOE_MS after the last of it. Each goes
 * for the one with the most, but keeps to the one it's on till another's is past theirs by `near`
 * (one within `hand` squares of it) or `far` (one further off): WoW's margin, so none's pulled back
 * and forth. With none to go for, the nearest (as ever: first come), on it with `seed`.
 */
export const ENMITY = Object.freeze({ seed: 1, lingering: 0.5, healing: 0.5, near: 1.1, far: 1.3, hand: 3 });

/**
 * A taunt (FFXIV's Provoke): a foe made to go for the taunter, its enmity for them set to `over`
 * times the most it has for anyone (at the least), for `ms`; from within `reach` squares, a foe
 * that can see them, every `cooldown` ms. While one's taunt holds, another's doesn't take (the
 * first's, as in Path of Exile). A war cry (`cry`): every foe within its `reach` that can see the
 * crier, taunted at once; a Shield master's (followers.js MASTERY), once `many` or more near it
 * are on its leader or one of theirs it guards. A hired warrior leaves a foe its leader's taunted
 * to them for `leave` ms, unless they're under `rescue` of their health or it's told to cover them
 * (`cover` ms). Healing: ENMITY `healing` of the hit points mended, the healer's, shared among
 * those set on the one healed (docs/WILDS.md *Whom they go for*). A boss (a dungeon's, a hell's
 * level's, one of a kind, an elite, the Behemoth) resists (`resist`): made to for `share` as long,
 * and taunted `many` times within `within` ms, it shrugs off taunts for `proof` ms (as in Elder
 * Scrolls Online), so it can be held, not chain-locked
 */
export const TAUNT = Object.freeze({
    over: 1.5,
    ms: 4000,
    reach: 16,
    cooldown: 15000,
    leave: 15000,
    rescue: 0.5,
    cover: 8000,
    cry: Object.freeze({ over: 1.2, ms: 3000, reach: 6, cooldown: 30000, many: 3 }),
    resist: Object.freeze({ share: 0.5, many: 3, within: 20000, proof: 10000 }),
});

/**
 * Stuns on a boss (whatever resists taunts: a dungeon's boss, a hell level's own, one of a kind, an
 * elite, the Behemoth, #resists): a stun of any kind (a spell's, a shield bash's, a legendary
 * weapon's) lasts `share` as long on one, and each one within `within` ms of the last `share` as
 * long again (kept on it, `stunned`: { count, at }), till it's shorter than a step and shrugged
 * off; none for `within`, the next lasts its half again. As Fear wears thin (FEAR_MEMORY), and
 * with the taunts' own numbers (TAUNT resist): the owner, "For hold, halve stuns on bosses and
 * shorten each repeat, as Fear already wears thin". Hold alone, cast again as it came ready, kept
 * a dungeon's boss stunned 99.5% of a fight; so it's a breathing space now, not a lock.
 */
export const STUNS = Object.freeze({ share: 0.5, within: 20000 });

/**
 * Slipping away (FFXIV's old Diversion, WoW's Fade): one's enmity with every foe within `reach`
 * squares cut to `share` of it, and any taunt of theirs given up, every `cooldown` ms; a player's
 * (Evasion), and a seasoned rogue's whenever a foe near it's on it (followers.js MERCENARY slip)
 */
export const SLIP = Object.freeze({ share: 0.5, reach: 12, cooldown: 30000 });

/**
 * The folk in danger (#afraid): afraid of whoever they can see within `sight` squares that's
 * fighting (set on someone still standing), a creature of the wild that's a menace to all, or an
 * enemy of the people whose town they're in (their `side`). They run from the nearest, at `pace`
 * m/s, `hop` squares at a time, looking about them every `look` ms; once they've seen no one to
 * fear for `calm` ms, they go back about their business. Those whose part is to fight (roles.js
 * `fights`: a keep's sentries, the guild's adventurers) stand their ground instead, facing it.
 */
export const FLEE = Object.freeze({ sight: SIGHT, pace: 3.2, hop: 8, look: 400, calm: 6000 });

// A healer heals whoever of its own in reach is the most hurt, under `below` of their health;
// under `mend`, with the strongest of its spells that's ready
export const HEALING = Object.freeze({ below: 0.8, mend: 0.5 });

// A formation stops marching while any of it's fighting, and for this long after (ms)
const HOLD_MS = 1500;

// How near (squares) an enemy has to come to one hacking at a palisade for it to turn on them
const SIEGE_GUARD = 2.5;

// A formation closes its ranks over its fallen (and opens them for any joining it) this often (ms);
// one of it further than this from its place in it runs back to it (squares)
const CLOSE_MS = 1000;
const RANKS_RUN = 3;

// A formation that advances closes with the nearest enemy within `sight` metres of any of it, its
// front stopping `to` metres from them
export const ADVANCE = Object.freeze({ sight: 60, to: 2 });

// One's attacks: its weapon's, and its kicks; an archer's or a caster's in a line of battle (its
// `formation`), its knife first, for one come at it that it can't get away from (weapons.js KNIFE)
export const armsIn = (weapon, boots, formation) => (formation?.role === "archer" || formation?.role === "caster" ? [KNIFE, ...armsOf(weapon, boots)] : armsOf(weapon, boots));

// How long an enemy waits at each end of its patrol (ms)
const PATROL_PAUSE_MS = 1500;

// How long one of the wild's creatures rests between wanderings (ms), and how near (squares) one
// of a pack keeps to its leader
const WILD_REST = [4000, 12000];
const WILD_PACK = 3;

// How long one walking a round (an adventurers' cache's guards: core/caches.js) stands at each
// stop on it before going on to the next (ms)
const ROUND_REST = [1500, 3500];

// How often a chase finds a new path to a target that has moved (ms)
const REPATH_MS = 500;

/**
 * How long (ms) a player's way waits for ground and navigation tiles not made yet (Battle.farWaits)
 * before it's made in the step that asks, as it always was: so a hero always sets off.
 */
export const WAY_WAIT_MS = 10000;

/**
 * How near a player someone and where they're going must both be for their way to be found at
 * once, any navigation tiles it wants made there and then (metres): a fight beside a player
 * never waits. Further off, the way waits for its tiles (#pathTo). So near, they're the tiles
 * the game bakes ahead round a player (app/game.js BAKE_AHEAD) and mostly in already, but for
 * one just come there.
 */
export const WAIT_BEYOND = 48;

// A move order's goal: the nearest free square this many squares or less from where it's asked
// for; or, none there (open water), the first free one back towards the walker, no further back
// than this (so a tap far out to sea makes no more of the world than that)
const MOVE_NEAR = 24;
const MOVE_BACK = 96;

// How long a character waits for someone in its way before finding a way round them (ms)
const BLOCKED_WAIT_MS = 400;

// Whoever is in the way at a link's end, a character this near it goes through anyway (squares)
const LINK_REACH = 1;

// One of the folk that can't get to where it's going for this long (ms) goes somewhere else
const ROUTINE_GIVE_UP_MS = 8000;

/**
 * How many of the folk going about their day are found a way in one step; the rest ask again the
 * next. A world waking, or a town with its first player near, had every one of them ask in the
 * same step: 38 ways and 38 to 66 ms of a 50 ms step, 250 ms into every soak (the scaling plan's
 * change 181). At four a step they've all set off within half a second.
 */
export const ROUTINE_WAYS = 4;

// The folk don't rest until this long (ms) after doing something at a stop (pouring, serving),
// nor straight away when the player first sees them (a while between these, ms)
const REST_AFTER_ACT_MS = 3500;
const REST_WHEN_SEEN_MS = [800, 3000];

const same = (a, b) => a !== null && b !== null && a[0] === b[0] && a[1] === b[1];

// An angle (radians) turned the shortest way round: between -π and π
const wrapAngle = (angle) => angle - Math.PI * 2 * Math.floor((angle + Math.PI) / (Math.PI * 2));

// How far a square is from a patrol's round (metres): from the nearest point of the way between
// its points, each to the next and the last back to the first (a post's: from the post)
function offRound(patrol, square) {
    const x = square[0];
    const y = square[1];
    let nearest = distanceBetween(patrol[0], square);

    for (let k = 0; patrol.length > 1 && k < patrol.length; k++) {
        const ax = patrol[k][0];
        const ay = patrol[k][1];
        const dx = patrol[(k + 1) % patrol.length][0] - ax;
        const dy = patrol[(k + 1) % patrol.length][1] - ay;
        const length = dx * dx + dy * dy;
        const along = length ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
        const px = ax + dx * along;
        const py = ay + dy * along;

        nearest = Math.min(nearest, Math.sqrt((px - x) * (px - x) + (py - y) * (py - y)));
    }

    return nearest;
}

// How far before and past a town's gatehouse (metres) a wagon goes along the middle of its way
// through. A wagon behind its ox (art/kits/wagon.js) is 1.7 m across, its tail 4 m behind the
// ox's middle, and a gate's way is narrower than the street through it (a cat folk's arch 3 m
// across, a lizard folk's 2.6), so it goes through in line, the ox turning off once it's through
const GATE_RUN = 5;

/**
 * A wagon's way from one point to another over a map's mesh: anyone's way, but through a town's
 * gate (a gatehouse whose middle the way crosses: the map's gatesNear) along the middle of its way
 * through, from GATE_RUN metres before the gatehouse to as far past it, rather than wherever
 * there's room for someone on foot. As anyone's where there's no straight way along it, and
 * (`wait`) waiting as anyone's does for the tiles it wants (#pathTo).
 */
function wagonWay(map, from, to, { wait = true } = {}) {
    const navigation = navigatorOf(map);
    const way = navigation.path(from, to, { wait });
    const corners = [from, ...way];
    const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];

    for (const gate of map.gatesNear?.(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)) ?? []) {
        const [ax, ay] = gate.along;
        // (How far a point is along the gate's way from its middle, and how far to its side)
        const along = ([x, y]) => (x - gate.x) * ax + (y - gate.y) * ay;
        const aside = ([x, y]) => (x - gate.x) * ay - (y - gate.y) * ax;
        const through = corners.some((b, k) => {
            const a = corners[k - 1];
            const [va, vb] = k ? [along(a), along(b)] : [0, 0];
            const t = va / (va - vb);

            return k > 0 && va > 0 !== vb > 0 && Math.abs(aside([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) <= gate.half;
        });
        const reach = gate.deep + GATE_RUN;
        const [starting, ending] = [from, to].map((point) => Math.abs(along(point)) < reach && Math.abs(aside(point)) <= gate.half);

        if (!through && !starting && !ending) {
            continue;
        }

        // (Out to past it, and on from there; or, going no further, as far along it as where it's
        // going: beside it, in line. In from before it; or, in it already, straight on from where
        // it is, or from beside it)
        const on = (v) => [gate.x + ax * v, gate.y + ay * v];
        const exit = on(ending ? along(to) : (along(to) > 0 ? 1 : -1) * reach);
        const before = on(Math.sign(along(from)) * reach);
        const entry = (starting ? [from, on(along(from)), before] : [before]).find((point) => navigation.walkable(...point) && navigation.raycast(point, exit)?.hit === false);

        if (!entry || !navigation.walkable(...exit)) {
            continue;
        }

        return [...(entry === from ? [] : roomy(navigation, from, navigation.path(from, entry))), ...(ending ? [exit] : roomy(navigation, exit, navigation.path(exit, to)))];
    }

    return roomy(navigation, from, way);
}

// How much further than someone on foot a wagon keeps from what its way bends round (metres): its
// wheels' half-width (art/kits/wagon.js: 0.83 m) past the room the mesh keeps (AGENT.radius, 0.25)
const WAGON_ROOM = 0.6;

// A way found from `from` with each corner it bends round between its ends moved out from the
// turn by WAGON_ROOM (or half that), where that's on the mesh and the way to and from it is clear
function roomy(navigation, from, way) {
    const corners = [from, ...way];

    for (let k = 1; k < corners.length - 1; k++) {
        const [a, b, c] = [corners[k - 1], corners[k], corners[k + 1]];
        const [into, out] = [hypot(b[0] - a[0], b[1] - a[1]), hypot(c[0] - b[0], c[1] - b[1])];

        if (into < 1e-6 || out < 1e-6) {
            continue;
        }

        const [nx, ny] = [(b[0] - a[0]) / into - (c[0] - b[0]) / out, (b[1] - a[1]) / into - (c[1] - b[1]) / out];
        const n = hypot(nx, ny);

        for (const push of n > 1e-6 ? [WAGON_ROOM, WAGON_ROOM / 2] : []) {
            const moved = [b[0] + (nx / n) * push, b[1] + (ny / n) * push];

            if (navigation.walkable(...moved) && navigation.raycast(a, moved)?.hit === false && navigation.raycast(moved, c)?.hit === false) {
                corners[k] = moved;
                break;
            }
        }
    }

    return corners.slice(1);
}

// Walking a path, a character heads straight for the furthest square of it that it can see (at
// most this many squares on), with this much room either side of it (metres: its body, so it
// doesn't graze a corner), rather than from square to square; and moves at most this far at a
// time (metres), so it notes every square it walks into
/** A character's radius (metres): two are never nearer than twice it. */
export const BODY = 0.3;

// How far a character walks at a time, at most (metres), checking it's clear
const STRIDE = 0.2;

/**
 * How many strides a character takes in one step, at most: what's left of its step's walking is
 * let go. A step's walking is a stride or two (a gallop's, six), but a stride's as short as it is
 * to the next corner of its way, and stepping aside from a corner it couldn't stand on, a hair's
 * breadth off, one of the folk took 23,358 strides in a step and asked the mesh after each (99 ms
 * of a 50 ms step; the scaling plan's change 182). Those stopped so are counted
 * (`battle.strideStops`, core/probe.js).
 */
export const STRIDES_MOST = 32;

// How near (metres, middle to middle) a character closes on whoever it's after with a blow up
// close before it stops to strike
const MELEE_SPACING = 1.2;

// How far one character can stand above another (metres) and still strike them up close, or step
// aside to where they'd stand: a step up (navigation/settings.js AGENT's climb), not from an army's
// camp's walkway to the lane under it (overworld.js RAISED)
const REACH_RISE = 0.75;

// What isn't seen through from a deck raised over the ground, or up at one (overworld.js RAISED),
// by a map's squares: what isn't from the ground, but what's low (LOW: a camp's stakes)
const OVER_LOW = new WeakMap();

// How often a shot or a spell from below at someone on a raised deck, over what's low (an army's
// camp's walkway, over its stakes), strikes the stakes instead: they're breast high to whoever's
// on it
const COVER = 0.5;

// How sharply it turns aside round someone in its way (radians: 30°, 60°, 90° and 120°, the last
// two to slip past someone it's run up against face to face), first away from them, then the
// other way; and how long it waits, blocked, before finding its way again
const ASIDE = [Math.PI / 6, Math.PI / 3, Math.PI / 2, (2 * Math.PI) / 3].map((angle) => [cos(angle), sin(angle)]);
const BLOCKED_REPATH_MS = 2000;

// How near a corner of its way a character that's stepped aside needs to come to it (metres)
const CORNER_SLACK = 0.6;

// Where everyone stands, kept by cell (INDEX_CELL metres a side), so that the nearest enemy, who's
// in the way and who's on a square are looked for among those near, not everyone: a field battle's
// hundreds (#indexed). Brought up to date at the start of each step, and as soon as anyone's put
// somewhere new or has gone further than INDEX_SLACK metres from where it was made (a step's walk
// is far less): only those in another cell than they were are moved (#reindexed), and it's as it
// would be made afresh; made afresh whenever anyone's added, taken out or on another map
const INDEX_CELL = 8;
const INDEX_SLACK = 1;
// Two no more than so many squares apart are no more than that many metres apart and this much
// (each's middle anywhere on its own square: a square's diagonal, and a little): what's added to
// a reach in squares to look for those within it by where they stand (#standingNear)
const SQUARE_SLACK = 1.5;

// Getting no nearer where it's going (by PROGRESS metres) for STUCK_MS, jostling with others in
// a narrow way, a character squeezes past them for SQUEEZE_MS, through anyone (not walls)
const PROGRESS = 0.3;
const STUCK_MS = 1500;
const SQUEEZE_MS = 2000;

// How near where it's going (metres, from their middle) someone standing still is among those
// gathered there, whom a character squeezing past (#bumps) doesn't go through: as near as a
// character blocked by them stops (#blocked)
const THRONG = 2 * BODY + 1;

// How long the straight way ahead (an "ahead" order) is looked along (metres; or as far as the
// order's `reach`, if that's shorter), and how near where it was told to go a character's way can
// end before it's found again from there (a way too long to find at once), at most how many times.
// (AHEAD's line is across 110 navigation tiles at the most, within what the mesh is asked
// across: navigation.js MOST_ASKED, test/farway.test.js)
export const AHEAD = 400;

/**
 * How far of an "ahead" order's way is looked along at once, where the tiles of the rest of it
 * aren't all made yet (metres: as near a player as a way's found at once, WAIT_BEYOND, whose
 * tiles the game makes ahead round them). The rest is looked along a leg at a time as they come
 * to the end of each (the order's `ahead`: which way, and how far's left), by when the ground
 * round them's made. So one asking, which looked across 110 tiles and made each there and then
 * (a second of the world's time, where none were made), makes no more than those beside the
 * walker (the scaling plan's 3-29).
 */
export const AHEAD_LEG = 48;
const MOVE_ON = 1.5;
const MOVE_LEGS = 8;

// How far off (metres) an enemy a player's locked on (their `lock`) gets before it's let go
export const LOCK_REACH = 40;

/**
 * Sliding past what's in the way of an "ahead" order (a lamppost, a tree, a wall gone along at a
 * slant): when the straight way's clear for less than `clear` metres, the ways `turns` (radians)
 * to either side of it are looked along too, each for no more than `leg` metres, and the one that
 * gets the furthest on the way it was sent is gone along, if that's `least` metres on or more (so
 * that sent straight into a wall, it doesn't go along it).
 */
export const SLIDE = Object.freeze({ clear: 1.5, turns: Object.freeze([0.35, 0.7, 1.05]), leg: 3, least: 0.5 });

// To the centimetre (the ways found, as a host sends them)
const cm = (value) => Math.round(value * 100) / 100;

// A cell of the index of where everyone stands (INDEX_CELL), as a number: under 2^30 (`small`:
// 32,768 cells each way, 262 km of them, and a world is 8), so the engine keeps it as a small
// whole number and none is made to ask the index's Map with; or as it was, up to 2^32, each made
// a number on the heap for every asking (Battle.sparing false)
const cellOf = (cx, cy, small) => (small ? (cx + 16384) * 32768 + (cy + 16384) : (cx + 32768) * 65536 + (cy + 32768));

// The players among those the index keeps are kept by cell too, of their own and wider (HERO_CELL
// metres a side: whoever asks after the players near it looks as far as AGGRO.reach or SIGHT, and
// finds them in two cells each way or three), numbered under 2^30 as the index's own are
const HERO_CELL = 32;
const heroCellOf = (x, y) => (Math.floor(x / HERO_CELL) + 16384) * 32768 + (Math.floor(y / HERO_CELL) + 16384);

// The ways one of the folk tries to run, from straight away from what it fears (radians: #afraid)
const FLEE_TURNS = Object.freeze([0, 0.9, -0.9, 1.8, -1.8]);

// The eight squares round one, and how many squares at most are looked through for a place to
// talk to someone from
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const TALK_SEARCH = 800;

/**
 * What only some characters come to have, given them by the battle as they fight or by the host
 * (a player's gear, a follower's orders, a boss's fight, a wary beast's mood...): every character
 * is made with every one of them, undefined till it's given, after what add's own literal gives
 * it and in this order (#made). So every character in a battle is of one shape, which is what
 * lets the engine read `actor.x` the same quick way wherever it's asked: with eight or nine
 * shapes among a field battle's hundred, as there were, every read was a slower one. Undefined
 * is left out of what a snapshot's text holds (core/wire.js), as these were when they weren't
 * there. Never `delete` one off a character (that alone made every read of it a lookup for good):
 * make it undefined. A new one of the kind goes here too (test/field-battle.test.js checks the
 * field battle's characters are all one shape, test/battle-rules.test.js a battle of every sort).
 */
const OPTIONAL = Object.freeze([
    "abilityReadyAt", "abilityTimes", "backOffAt", "backing", "bleed", "blows", "bombAt", "burntAt", "callAt",
    "charge", "coverUntil", "cries", "cryReadyAt", "darkSight", "distracted", "eating", "endurance",
    "enmityWeight", "enrageAt", "enraged", "facingTo", "fallBackUntil", "fallsAt", "faster",
    "fightSince", "fought", "guardAt", "guarding", "guise", "haste", "hatchAt", "hidden", "holdFire",
    "holds", "leech", "legendary", "lingering", "lying", "mastered", "mood", "moveAt", "movesAt", "oil",
    "onGuard", "phase", "rallied", "rank", "recovery", "regrowAt", "ruler", "siege", "slipReadyAt",
    "slips", "snaredUntil", "steeled", "steeledAt", "still", "stoneUntil", "stunned", "tags", "tauntProofUntil",
    "tauntReadyAt", "tauntsTaken", "thrownAt", "treadAt", "unmasked", "ward", "warnedAt",
]);

export class Battle {
    /**
     * Whether the nearest enemy, who's in the way and who's on a square are looked for among those
     * near (#indexed), as they always are, or among everyone: only for the tests that check it
     * makes no difference. And whether whoever asks after the players near it (#drawnTo,
     * #playerSeen, #rest, #beckon, #pathTo) asks the index for them and goes through those in
     * the roster's order (#heroesNear), or goes through every player in the battle, as it did
     * (generated/multiplayer_scaling_plan.md 1-19).
     */
    static indexing = true;

    /**
     * Whether the index of where everyone stands is brought up to date by moving those who've
     * changed cell (#reindexed), as it always is, or made afresh every time, as it was: only for
     * the tests that check it's the same index either way.
     */
    static reindexing = true;

    /**
     * Whether a step makes nothing to throw away where it needn't, as it always does, or plays
     * the forms that did, as it was: only for the tests that check it's the same battle either
     * way (generated/multiplayer_scaling_plan.md 1-16). The same sums in the same order: the
     * players gone through by their places in their list for whoever's drawn to one or looks
     * for one (#drawnTo, #playerSeen), not with `for...of`; a stride's numbers each by itself,
     * not in arrays of two (#walked for #travel, and #bumpsAt, #clearAt, #roomAt, #apartAt and
     * #asideAt for what it asks); a spell lasting on someone and what ails them looked for by
     * place, no function made to find it (buffOf, #share, #think's fear), and a walker's note of
     * how near it's got written over, not made again (#move); the folk's waits rolled and their
     * dangers looked for with functions the battle keeps (#waitOf, #afraid); no list made of
     * the spells on someone with none (#ail); and the index's cells numbered under 2^30
     * (cellOf).
     */
    static sparing = true;

    /**
     * Whether the mesh's answer for where a walker stands is remembered while it stands there
     * and the mesh has had no tile put in or taken out (#onMesh, navigation.js stands), as it
     * always is, or the mesh asked again for every step it tries, as it was: only for the tests
     * that check it's the same walk either way (generated/multiplayer_scaling_plan.md 1-17).
     */
    static remembering = true;

    /**
     * Whether a step goes through everyone as few times as it does now, or as often as it did:
     * only for the tests that check it's the same battle either way (generated/
     * multiplayer_scaling_plan.md 1-18). As it is: the players kept as a list brought up to
     * date as anyone's added or taken out (#cast), not looked for among everyone each step;
     * who's after whom noted in one going through, nothing made for one after no one
     * (#mustered); the index brought up to date in one going through, not two (#reindexed);
     * what ails anyone gone through only when something ails someone (#ail); and each
     * character's turn begun by reading what it has, where five things were called to find it
     * has none (#step). Whatever is done to anyone is done in the order it was.
     */
    static mustering = true;

    /**
     * Whether one taken out (remove) is forgotten at the cost of the one taken out, as it always
     * is: everyone by id (actor) brought up to date in place as anyone's added or taken out, not
     * made again of everyone at the next asking, and many taken out together forgotten by
     * everyone else in one going through them (removeAll, forget), not one for each. Or as it
     * was: only for the tests and scripts that check the battle's the same either way, and what
     * it saves (generated/multiplayer_scaling_plan.md 1-27).
     */
    static forgetting = true;

    /**
     * Whether one of the folk looks about for danger only on a map that holds someone who isn't
     * neutral (#afraid), as it always does, or on every map, as it did: only for the tests that
     * check it's the same battle either way (generated/multiplayer_scaling_plan.md 1-20). No one
     * neutral frightens anyone (#frightens), so on a map of folk alone the look finds no one,
     * whoever it goes through. How many on each map aren't neutral is kept with the index
     * (`bold`, `unafraid`), and counted again of everyone whenever the index is made or brought
     * up to date, which every step's first asking of it does: read off each as they are then,
     * `map` and `neutral`, so nothing that writes either has anything to remember.
     */
    static counting = true;

    /**
     * Whether a player's way over navigation tiles not made yet waits for them (and the ground
     * under them: core/host.js soon) to be made between steps, the hero setting off once they're
     * in, as anyone else's way does; or is made whole in the step that asks, as it always was. A
     * way 500 m over ground no one was near took 0.7 to 2.8 s of one step on a world server
     * (generated/multiplayer_scaling_plan.md 1-32). It waits WAY_WAIT_MS at the most. Only where
     * the tiles are made off the step's thread (navigation.js later): elsewhere nothing waits.
     * The host says which ways wait (["v", time, id, way, 1]), so every copy's hero waits alike.
     */
    static farWaits = true;

    /**
     * Whether a building's folk and the soldiers quartered in a barracks stand as they are while
     * no player is on their map (#stirred, #idles), as they do, or go about their rounds unseen,
     * as they did: for the tests that set the two side by side, till its date (test/idling.test.js:
     * the two are not the same battle, so it has one). The owner's ruling of 14 November 2026
     * (generated/multiplayer_scaling_plan.md 1-22): they stand till someone comes in, go on from
     * where they stood with their waits as they were, and start in the step after the one the
     * door is gone through in. Held, one takes no turn, walks nowhere, looks for no danger, finds
     * no way and strikes no blow; it's in the battle as ever, and the passes over everyone
     * (what ails them, what lasts on them, the index) still come to it. Of its own, only the
     * times of its next look and its next rest are kept up (#lull). Who is held is worked out as
     * each step begins from what every copy of the world has, nothing kept for it: a snapshot
     * holds nothing of it.
     */
    static idling = true;

    // Everyone by id (actor), and where everyone stands (#indexed): made again whenever they might
    // be out of date (`version`, bumped as anyone's added, taken out or put somewhere new)
    #ids = null;
    #roster = 0;
    #index = null;
    #version = 0;

    // The players in the battle still standing as the step began, and how many of their enemies
    // are set on each (melee, ranged), as they are this step (#drawnTo); every player in it,
    // fallen or not (`#heroes`: #beckon, #rest); and who's after whom as the step began
    // (#inFight: id -> the ids of those set on, attacking or told to fight them)
    #players = [];
    #heroes = [];
    #onPlayers = new Map();
    #chasers = new Map();

    // Every player in the battle, in the roster's order, kept as anyone's added or taken out
    // (#castKnown, #castOf: made again of everyone whenever it might be out of date, as #ids is),
    // and the ids of those standing as the step began (#mustered); and every soldier in it, kept
    // the same way beside them (`soldiers`: who might carry a torch at night, core/host.js #light)
    #cast = { actors: null, length: 0, roster: -1, list: [], soldiers: [] };

    // Until when the last of the Lights lasting on anyone does, at the latest (lightUntil): of the
    // battle's list it was made of, and put later by each Light put on anyone since (buff)
    #lit = { actors: null, until: -Infinity };
    #standing = new Set();

    // The maps where someone's held or might be (Battle.idling), as the step began (#stirred):
    // false, one astir, where no one is; true, one found quiet when the first of its own asked
    // (#idles); till then, the side of the soldiers posted on it, if it has any. Who was held in
    // this step's turns, by place in `actors`, for its walking and its blows to leave out too;
    // and the map #idles last asked about this step, with what it was told
    #quiet = new Map();
    #lulled = new Uint8Array(0);
    #asked = null;
    #askedQuiet = false;

    // The players near a point as the index gave them (#heroesNear: their places in `actors`, in
    // order), in a list of their own that only the askings after players fill, so no other
    // search fills it under them; `#heroAsking` while one of those is going through it, when
    // another such asking (none is made now) would go through every player as it did, and fill
    // nothing. Those of `#players` (standing as the step began), to tell them among the players
    // the index gives; and the roster as it was when the step's lists were made (#mustered): the
    // index is asked only while it's still that one, when the players it holds are the lists'
    #nearHeroes = new Int32Array(16);
    #heroAsking = false;
    #upright = new Set();
    #musterOf = { actors: null, length: 0, roster: -1 };

    // Those found near a point by the search just made (#foundNear: their places in `actors`), in
    // the one list every such search fills, so none makes a list of its own: read at once by whoever
    // asked, before anything else can search (nothing a loop over it calls may, or it would be
    // filled again under it: the colossal's searches, which nest, ask #within for lists of their
    // own). And #provoke's marks of whom it's looked at already, by place in `actors`
    #found = new Int32Array(64);
    #marks = [];
    #marking = 0;

    // Where a step aside goes (#asideAt: metres), for whoever asked, read at once; and one of the
    // folk looking about for what frightens it (#afraid), with what it asks of each it looks at:
    // made once, where a pair of functions was made for every look
    #asideX = 0;
    #asideY = 0;
    #seer = null;
    #seesOne = (other) => this.canSee(this.#seer, other);
    #frightensOne = (other) => this.#frightens(other, this.#seer);

    // What the mesh last answered each walker that asked (#onMesh): of where it stood (`at`), and
    // of where it would step (`to`), each a navigation.js standing(). Kept by the walker, here
    // and not on it: nothing of it is the battle's to keep, send or sum
    #stood = new WeakMap();

    // The step's work as it's done, tallied for whoever measures it (core/probe.js COUNTERS;
    // #counted): read by nothing else, and begun again from nothing each step
    #work = { routine: 0, patrol: 0, wild: 0, follow: 0, other: 0, fallen: 0, idle: 0, held: 0, walkers: 0, strides: 0, strideStops: 0, searches: 0, looks: 0, fightAsks: 0, playerAsks: 0, nears: 0, nearFound: 0, sights: 0, meshAsks: 0, meshKept: 0, playerPairs: 0 };

    /**
     * @param {object} world - From generateWorld (world.js): its blocked squares and spawns.
     * @param {object} [options]
     * @param {number} [options.seed] - Seeds the damage rolls.
     * @param {Function} [options.relations] - Whether two characters on different teams are
     *     enemies (the host's: how their peoples stand in the war); else they always are.
     * @param {Function} [options.allied] - Whether two characters are never enemies, whatever
     *     their peoples or what's passed between them (the host's: in one party).
     * @param {Function} [options.haven] - Whether someone's in a sanctuary (the host's: a shrine's,
     *     core/shrines.js), the wild's creatures never going after them there.
     * @param {Function} [options.sworn] - Whether one of the wild's creatures is sworn against
     *     someone, set on them wherever it sees them, whatever its temper (the host's: the Order of
     *     the Bell, against whoever brought its Prior down).
     */
    constructor(world, { seed = 1, relations = null, allied = null, haven = null, nerve = null, sworn = null, dueling = null, truce = null } = {}) {
        this.world = world;
        // (Two in a duel, or one's and the other's: enemies whatever else they are; and two the
        // world's rules keep from each other, players and theirs where they fight only by a
        // duel: never enemies. The host's, core/host.js DUEL)
        this.dueling = dueling;
        this.truce = truce;
        this.relations = relations;
        this.allied = allied;
        this.haven = haven;
        // (What sways a wary beast meeting a player, beyond its temper: the host's, core/wary.js nerveOf)
        this.nerve = nerve;
        this.sworn = sworn;

        // The maps (the world itself if it has only the one) and the links between them
        this.maps = world.maps ?? { town: world };
        this.links = world.links ?? [];
        this.random = createRandom(seed);

        // (The folk's comings and goings are each their own: actor.chance)
        this.seed = seed;
        this.time = 0;
        this.actors = [];
        this.projectiles = [];
        this.events = [];
        this.lag = 0;
        this.nextProjectile = 1;

        // What lies on the ground hurting those who stand in it (HAZARDS): { id, kind, map, x, y,
        // radius, until, next, damage, by, team, spell }
        this.hazards = [];
        this.nextHazard = 1;

        // The bombs lobbed and not burst yet (BOMBS): { id, kind, map, x, y, lands, bursts,
        // damage, power, by, team, caster }
        this.bombs = [];
        this.nextBomb = 1;

        // What's falling on a boss's arena, shown on the ground first (a boss's fight's `falls`:
        // #boss, #falling): { id, map, x, y, radius, lands, damage, power, kind, element, afflict,
        // toss, pool, by, team, caster }
        this.falls = [];
        this.nextFall = 1;

        // Food thrown to the wild's beasts (core/wary.js BAIT, toss): { id, kind ("meat" or
        // "feed"), map, x, y, from (where it was thrown from: [x, y]), thrown, lands, until, by,
        // taken (the pack eating it, or null) }
        this.baits = [];
        this.nextBait = 1;

        // The colossal's breaths being raked over the ground (#colossal, #rake): { by, map, x, y
        // (where it stood), way ([x, y]: the way it faced), start, end (ms), next (its next blast,
        // ms), damage, power, struck (the ids it's caught) }
        this.breaths = [];

        // The formations in it, by id (formation): { anchor: [x, y] (the middle of its front rank),
        // facing, to: where it's marching ([x, y], or null standing), speed (m/s), advance (whether,
        // standing, it closes with the nearest enemy), charge (whether it's charging), engagedAt
        // (when any of it last fought), one
        // of it (`member`: its id, the last to keep its place), and the enemy it's closing with
        // (`sighted`: an id, or null) and when it looks again (`lookAt`); how many of it there were
        // when it last closed its ranks (`strength`), and when it next does (`closeAt`) }
        this.formations = {};

        // The light to see by out in the world (light.js lighting: the host's, worked out each
        // step; none, as by day), and the map it's for
        this.light = null;
        this.lightMap = "town";

        // Told each way found, (id, way), if anyone's listening (a host's netplay); and, replaying
        // a host's game, the ways it found to take instead ([time, id, way], in order), or null
        this.onPath = null;
        // (Which way in an actor going through one is sent through instead, or none: its host's,
        // #cross)
        this.doorFor = null;
        this.replay = null;

        // (A forecast's battle, fork: its ways found over the navigation tiles made already, none
        // made for them)
        this.bakedOnly = false;
    }

    /**
     * Add a character: { id, kind (a KINDS key), name, weapon (a WEAPONS key), boots (wearing
     * spiked boots, kicking too: weapons.js armsOf), team, square
     * ([x, y]), map (a map's id: "town" to start with), ai ("patrol" for enemies, "routine" for
     * the folk), patrol ([[x, y], [x, y]], on its map), neutral (one of the folk: no one fights
     * them, and they fight no one), routine (the folk's: see #routine), facing, armed (its
     * weapon drawn to start with; else it's put away), leash (a guard's: how far from its post,
     * its patrol's first point, it goes after an enemy, metres) }. It comes back to life where
     * it's added. The folk have a `role` (roles.js ROLES: how they rest), and a `side` (the people
     * whose town they're in, whose enemies they run from: #afraid). A patrol goes round its
     * points in turn (a guard's one point: its post, facing out the way it's added facing). One
     * carrying a shield has `shield` (#hit: { chance, share, spells }). One that's `lone` picks its
     * own fights: its own don't take up its grudges, nor do those it leaves be take up grudges
     * against it for others of their own it strikes (#provoke: an invasion's raiders). One with a
     * `sight` (squares) looks for enemies as far as that, not SIGHT (#nearestSeen: an invasion's
     * close fighters once its lines have charged). A follower fights its calling's way
     * (core/followers.js wayOf): `casts`, `heals`, `tactic` and `keep` (#follow); and one that
     * `rises` (a share of DOWNED ms: a hired adventurer's) is only knocked down when it falls,
     * up again where it fell (#rise), dodging `dodge` of blows.
     */
    add(given) {
        const actor = this.#made(given);

        const ids = this.#known();
        const cast = this.#castKnown();

        this.actors.push(actor);
        this.#roster++;
        this.#version++;
        this.#regroup(actor);
        this.#recast(cast, actor, true);

        // (Everyone by id, brought up to date: one of an id that's in already is the one found
        // by it from now on, as the last of them is when it's made of everyone; and then it's
        // never brought up to date by one taken out, which may leave another of that id in)
        if (ids) {
            ids.twice ||= ids.of.has(actor.id);
            ids.of.set(actor.id, actor);
            ids.length = this.actors.length;
            ids.roster = this.#roster;
        }

        return actor;
    }

    // Everyone by id as it's kept (actor), if it's up to date and may be brought up to date in
    // place (Battle.forgetting); else null: to be made again of everyone when it's next asked for
    #known() {
        const ids = this.#ids;

        return Battle.forgetting && ids && ids.actors === this.actors && ids.length === this.actors.length && ids.roster === this.#roster ? ids : null;
    }

    // The players in the battle as they're kept (#cast), if that's up to date and to be brought
    // up to date in place (Battle.mustering); else null: made again of everyone when next wanted
    #castKnown() {
        const cast = this.#cast;

        return Battle.mustering && cast.actors === this.actors && cast.length === this.actors.length && cast.roster === this.#roster ? cast : null;
    }

    // The players kept (`cast`: #castKnown's, as it was before) brought up to date, one just
    // added to the battle or taken out of it: a player put last, as it is in the roster, or
    // taken from its place
    #recast(cast, actor, added) {
        if (!cast) {
            return;
        }

        // (A soldier likewise, among the soldiers)
        const list = actor.kind === "player" ? cast.list : actor.kind === "soldier" ? cast.soldiers : null;

        if (list) {
            const at = added ? -1 : list.indexOf(actor);

            if (added) {
                list.push(actor);
            } else if (at >= 0) {
                list.splice(at, 1);
            }
        }

        cast.length = this.actors.length;
        cast.roster = this.#roster;
    }

    // Every player in the battle, in the roster's order: as kept, or looked for among everyone
    // (and every soldier with them, in the one going through: `soldiers`)
    #castOf() {
        const cast = this.#cast;

        if (cast.actors !== this.actors || cast.length !== this.actors.length || cast.roster !== this.#roster) {
            const { actors } = this;

            cast.list = [];
            cast.soldiers = [];

            for (let k = 0; k < actors.length; k++) {
                if (actors[k].kind === "player") {
                    cast.list.push(actors[k]);
                } else if (actors[k].kind === "soldier") {
                    cast.soldiers.push(actors[k]);
                }
            }

            cast.actors = this.actors;
            cast.length = this.actors.length;
            cast.roster = this.#roster;
        }

        return cast.list;
    }

    /**
     * Every soldier in the battle, fallen or not, wherever they are, in `actors`' order: for
     * whoever would go through everyone for the soldiers among them (core/host.js #light, for
     * who carries a torch at night). The battle's own list, not to be changed. It's kept as the
     * players are (#cast): brought up to date in place as anyone's added or taken out, and made
     * again of everyone whenever the battle's list, its length or its count of comings and
     * goings isn't the one it was made of, so it's never behind the battle. Only who is a
     * soldier is kept, which is what one is made as and never changes; where each is, whether
     * it stands and what's in its hand are read off it by whoever asks, as they always were.
     */
    soldiers() {
        this.#castOf();

        return this.#cast.soldiers;
    }

    // A character as add makes one, in no battle yet. Every one's made here, add's and those
    // carried on from a snapshot (restore): by the one literal, every property of it there
    // whatever was given, and then every property only some come to have (OPTIONAL), so that all
    // are one shape
    #made({ id, kind, name = kind, weapon = null, boots = false, team, square, map = "town", ai = null, patrol = null, neutral = false, routine = null, role = null, side = null, facing = 0, armed = false, leash = null, leader = null, hp = null, speed = null, chase = null, power = null, armor = 0, wards = null, shield = null, wild = null, footprint = null, formation = null, casts = null, heals = null, tactic = null, keep = null, lone = false, engine = null, sight = null, rises = null, dodge = 0 }) {
        const kindOf = KINDS[kind];
        const type = { ...kindOf, hp: hp ?? kindOf.hp, speed: speed ?? kindOf.speed, chase: chase ?? speed ?? kindOf.chase };
        const chance = createRandom(this.seed + 7919 + [...id].reduce((hash, character) => (Math.imul(hash, 31) + character.charCodeAt(0)) | 0, 0));
        const actor = {
            id,
            kind,
            name,
            weapon,
            boots: boots || weapon === "boots",
            // Its attacks (its weapon's, and kicks: an archer's or a caster's in a line, its knife
            // first, armsIn); whether its weapon is drawn, and drawing it or putting it away ({ on,
            // until }); when it was last in a fight
            arms: armsIn(weapon, boots, formation),
            armed,
            drawing: null,
            foughtAt: -Infinity,
            team,
            ai,
            patrol,
            leash,
            // (A follower's: whom it follows, by id; and whom it was told to fight, the one its
            // leader was set on, till they're down: host.js #orderUnit "assist")
            leader,
            assist: null,
            post: facing,
            // Whom it holds a grudge against (by id), and until when (FOE_MS); and who's struck it,
            // until when it goes after them beyond its leash (DEFEND_MS); and its enmity, each set on
            // it by id: [how much, until when] (ENMITY)
            foes: {},
            struckBy: {},
            enmity: {},
            // Who's taunted it, when, and till when it's made to go for them (TAUNT): { by, at, until }
            taunted: null,
            // How much stronger its blows (up close, from afar), heals and stuns are than their
            // own (a player's skills and gear: core/progress.js), the share of each blow its
            // armour takes off, and how much stronger its next blow is (a power strike: null
            // for none)
            power: { melee: 1, ranged: 1, heal: 1, stun: 1, ...power },
            armor,
            // (How little some kinds of harm hurt it: a player's charms, set by the host; a
            // creature's own, creatures.js `wards`. `charmed`)
            wards: wards ? { ...wards } : undefined,
            empowered: null,
            // The shield it carries, if any: how often it catches a blow or a shot from in front
            // on it (`chance`), how much of it the shield takes (`share`), and whether it turns
            // spells too (`spells`: a spellward)
            shield,
            // The map it's on, where it comes back to life, and the last link it went through
            // ({ link, from, to, time })
            map,
            spawnMap: map,
            crossed: null,
            hp: type.hp,
            maxHp: type.hp,
            stamina: type.hp,
            maxStamina: type.hp,
            speed: type.speed,
            chaseSpeed: type.chase ?? type.speed,
            respawnMs: type.respawn,
            spawn: [...square],
            // Where it is (square middles are at + 0.5), the square it's on (under its middle), the
            // corners of the way it's walking ([[x, y], ...], metres; none standing still), and
            // whether it's stepped aside off that way (round someone)
            x: square[0] + 0.5,
            y: square[1] + 0.5,
            square: [...square],
            path: [],
            offPath: false,
            // Stepping aside round someone in its way, which way ({ id: theirs, side }: null on its
            // way)
            aside: null,
            // How near it's got to where it's going, and when ({ left, at }: null standing
            // still), and until when it's squeezing past others
            progress: null,
            squeezeUntil: 0,
            // How fast it's going (m/s), how fast it goes walking just now (an enemy chasing
            // walks faster), and whether it's running
            pace: type.speed,
            walkPace: type.speed,
            running: false,
            // Which way it faces: radians from south (+y), turning towards east (+x)
            facing,
            neutral,
            routine,
            role,
            // The folk's: whose town they're in; whom they're afraid of (an id, or null), until
            // when (they're calm again then), and when they next look about them (FLEE); and
            // whether one that sits has to go back to its seat
            side,
            afraid: null,
            calmAt: 0,
            lookAt: 0,
            reseat: false,
            // The folk's routine: the stop it's making for, whether it's there, and since when
            stop: 0,
            arrived: false,
            stopSince: 0,
            // Resting (the folk): when it may next, until when it's at it, and which it did last
            restAt: 0,
            restingUntil: 0,
            restVariety: new Variety(() => chance.next()),
            // Its own chances for its comings and goings (apart from the fighting's, and from
            // everyone else's, so folk elsewhere, made or let go, change nothing here)
            chance,
            // Beckoning (a role that beckons): whether it's beckoned the player since they came
            // into sight, when it last saw them, and until when it's beckoning
            beckoned: false,
            sawPlayerAt: -Infinity,
            beckoningUntil: 0,
            // Who it's talking to (an id), if anyone
            talkingTo: null,
            order: null,
            // The enemy a player's locked on (an id: kept their target as they go, #keepLock), or
            // null
            lock: null,
            // An Action Bar blow to be struck at someone, as soon as they're in reach and it can
            // be, wherever the striker's going ({ target, until (waited on till: ms, or null), tag
            // (what it is: an ability's id) }: strike, #obey), or null
            striking: null,
            attack: null,
            readyAt: 0,
            staggeredUntil: 0,
            // Stunned until (ms), the spell it's casting ({ spell, target, start, landsAt }), and
            // when it can cast another; knocked down until (ms: stunned till then too)
            stunnedUntil: 0,
            downUntil: 0,
            casting: null,
            spellReadyAt: 0,
            // When each spell it's cast is ready again (by spell: ms)
            spellsReadyAt: {},
            // A player's chain of the elements' spells (core/prismatic.js), or null
            prism: null,
            dead: false,
            respawnAt: 0,
            // Only knocked down when it falls (a share of DOWNED ms, or null: gone, or back where it
            // came from: `respawnMs`), and whether it's down now; and how often it dodges a blow
            rises,
            downed: false,
            dodge,
            // What lingers on it after some blows (afflictions.js): poison, a web...
            afflictions: [],
            // The squares it stands over, if more than its own (a fortification): [x0, y0, x1, y1],
            // what's after it aimed at the nearest of them (#aimAt)
            footprint: footprint ? [...footprint] : null,
            // A siege engine's kind, if it's one (a town's catapult or ballista, its soldier: core/
            // invasions.js ENGINES): never staggered, knocked down or thrown, and only fire takes to
            // its timbers (#hit, #throwable, afflict)
            engine,
            // The spells that last on it (Resist Fire, Reflect, Invisibility...): { kind (the
            // spell), until, by, level }
            buffs: [],
            // Who it's been calmed towards (Pacify: by id), how often lately it's been frightened
            // ({ count, since }), and who it's seen through the Invisibility of (by id: seconds
            // near them so far, or true once it has)
            spared: {},
            feared: null,
            seeing: {},
            target: null,
            lastSeen: -Infinity,
            lastPathAt: -Infinity,
            pathGoal: null,
            blockedSince: null,
            patrolIndex: patrol && patrol.length > 1 ? 1 : 0,
            waitUntil: 0,
            // (One of the wild's creatures: { creature, tier, temper, guard, roam, leash, leader,
            // wary, round (the stops of a round it walks, [[x, y], ...], and `stop`: the one it's
            // at) }: #wild; and, wary, till when it waits on first seeing someone)
            wild,
            waryUntil: 0,
            // (One that takes to the air, badly hurt: off the ground, { from, down, landed } (ms:
            // going up from `from`, coming down from `down`, down again at `landed`), or null; and
            // when it may go up again: #hover)
            aloft: null,
            hoverAt: 0,
            // (A player's horse, called with its whistle, or null: { horse (core/mounts.js horseFrom),
            // phase (PHASES), at (when it began, ms), quick (getting down to fight), hp, maxHp, side
            // (which side of it they get up and down: "left" or "right"), spot (where it stands,
            // [x, y], while it isn't carrying them), map (that spot's), facing (its way there), then
            // (what they do once they're down: { call, args }, a spell cast or a throw) }: mount)
            mount: null,
            // (One that lurks, a black widow (its wild's `lurk`): hanging unseen under the roof, no
            // one's enemy nor anyone its, till it drops on whoever comes beneath it, when it
            // dropped (ms): #lurk)
            lurking: Boolean(wild?.lurk),
            droppedAt: null,
            // (In a formation: its place in it, { id, slot: [right, back], role }: core/formation.js;
            // and when it next looks for whom to fight, RETHINK_MS)
            formation: formation ? { id: formation.id, slot: [...formation.slot], role: formation.role ?? null } : null,
            rethinkAt: 0,
            // (The spells it casts on its enemies, the first ready of them; and those it heals its
            // own with, weakest first: SPELLS ids)
            casts: casts ? [...casts] : null,
            heals: heals ? [...heals] : null,
            // (A follower's way of fighting, by its calling (core/followers.js wayOf): whom it goes
            // for first, and how near it lets a foe come before backing off, metres)
            tactic: tactic || undefined,
            keep: keep || undefined,
            lone: lone ? true : undefined,
            sight: sight || undefined,
        };

        for (const key of OPTIONAL) {
            actor[key] = undefined;
        }

        return actor;
    }

    /**
     * A formation (core/formation.js) set up, or changed: { anchor: [x, y], facing (radians from
     * south, towards east), to: where it marches ([x, y]; null, it stands), speed (m/s), advance
     * (whether, standing, it closes with the nearest enemy any of it sees), broken (whether it's
     * broken and running: none of it takes on anyone, each runs for its place, and it marches
     * whoever's fighting), charge (whether it's charging: it runs on to where it's going whoever
     * of it's fighting, each of it running with it, and stops charging once it's there), layout
     * (how its ranks are laid out as they close: core/formation.js placesOf's, or null as a
     * line's), hold (holding a line of battle, metres: none of it goes after one who's struck it
     * from beyond its leash, an archer's shot, as it would otherwise: #leashed; one of it with no
     * foe within its leash goes to the help of one of its own fighting a foe within so far of its
     * place, #patrol. 0, it's not), seek
     * (roles: none of it goes after anyone but those in a formation in one of them, or anyone
     * who's struck it lately: sent through a break at the archers, core/engagement.js; null,
     * anyone) }, each left as it is if not given. Those in it (add's `formation`) keep
     * to their places in it as it goes (or the `post`s they're given: [x, y] metres, facing its
     * `facing`, if they have one), and go after enemies as far from them as their role's leash;
     * it stops marching while any of them are fighting, and closes its ranks as they fall
     * (CLOSE_MS). Null takes it away: they stand where they are.
     */
    formation(id, settings) {
        if (settings === null) {
            delete this.formations[id];

            return null;
        }

        const formation = (this.formations[id] ??= { anchor: [0, 0], facing: 0, to: null, speed: 1, advance: false, broken: false, charge: false, layout: null, hold: 0, seek: null, engagedAt: -Infinity, member: null, sighted: null, lookAt: 0, strength: null, closeAt: 0 });

        for (const key of ["anchor", "facing", "to", "speed", "advance", "broken", "charge", "layout", "hold", "seek"]) {
            if (settings[key] !== undefined) {
                formation[key] = Array.isArray(settings[key]) ? [...settings[key]] : settings[key] && typeof settings[key] === "object" ? { ...settings[key] } : settings[key];
            }
        }

        return formation;
    }

    actor(id) {
        const ids = this.#ids;

        if (!ids || ids.actors !== this.actors || ids.length !== this.actors.length || ids.roster !== this.#roster) {
            const of = new Map(this.actors.map((actor) => [actor.id, actor]));

            this.#ids = { actors: this.actors, length: this.actors.length, roster: this.#roster, of, twice: of.size !== this.actors.length };
        }

        return this.#ids.of.get(id) ?? null;
    }

    /**
     * Make a character's next blow of a kind ("melee" or "ranged") `factor` times as strong (a
     * power strike, an aimed shot: core/progress.js ABILITIES), and stun whoever it lands on for
     * `stun` ms if it's given (a shield bash: longer for a stronger stunner, `power.stun`).
     */
    /** Whether one character can strike another from where they stand (in reach, and seen for a shot). */
    reachable(id, targetId) {
        const [actor, target] = [this.actor(id), this.actor(targetId)];

        return Boolean(actor && target && !actor.dead && !target.dead && this.#reachable(actor, target));
    }

    /**
     * A blow at someone (an Action Bar blow, host.js #ability): struck as soon as they're in reach and
     * it can be, wherever the striker's going kept, the swing holding them a moment; out of reach,
     * waited on till `until` (ms, the battle's time; null: not at all); never struck, an
     * "unstruck" event, with `tag` (#obey).
     */
    strike(id, targetId, { until = null, tag = null } = {}) {
        const actor = this.actor(id);

        if (actor && !actor.dead) {
            actor.striking = { target: targetId, until, tag };
        }
    }

    /**
     * One made to go for whoever taunts them (`id`: TAUNT): their enmity for them `over` times the
     * most they have for anyone, at the least, and on them, made to, for `ms`; struck at as far as
     * grudges and a pack go (a wolf taunted: its pack after them too). Whether it took: not on one
     * that's no enemy of theirs, nor one that keeps no enmity (a player, a follower), nor one
     * another's taunt holds still, nor a boss shrugging taunts off (TAUNT resist: one taken, made
     * to for half as long). Told as "taunted" ({ id, by, until; `from`, whom it was on;
     * `cried`, by a war cry })
     */
    taunt(id, targetId, { over = TAUNT.over, ms = TAUNT.ms, cried = false } = {}) {
        const [actor, foe] = [this.actor(id), this.actor(targetId)];

        if (!actor || !foe || actor.dead || foe.dead || foe.map !== actor.map || !this.hostile(foe, actor) || (foe.ai !== "wild" && foe.ai !== "patrol" && foe.ai !== "colossus")) {
            return false;
        }

        const holder = this.#taunter(foe);

        if ((holder && holder !== actor) || this.tauntProof(targetId)) {
            return false;
        }

        // (A boss: made to for half as long; taunted too often, shrugging them off a while)
        if (this.#resists(foe)) {
            const { share, many, within, proof } = TAUNT.resist;

            foe.tauntsTaken = [...(foe.tauntsTaken ?? []).filter((at) => this.time - at < within), this.time];
            ms = Math.round(ms * share);

            if (foe.tauntsTaken.length >= many) {
                Object.assign(foe, { tauntsTaken: [], tauntProofUntil: this.time + proof });
            }
        }

        this.#provoke(actor, foe, { turn: false, enmity: 0 });
        foe.enmity ??= {};

        const top = Object.values(foe.enmity).reduce((most, [amount]) => Math.max(most, amount), 0);
        const [had = 0] = foe.enmity[id] ?? [];

        foe.enmity[id] = [Math.max(had, top * over, ENMITY.seed), this.time + FOE_MS];

        if (actor.kind === "player" && foe.target !== id) {
            this.#onPlayer(actor)[this.#shoots(foe) ? "ranged" : "melee"]++;
        }

        const from = foe.target;

        Object.assign(foe, { taunted: { by: id, at: this.time, until: this.time + ms }, target: id, lastSeen: this.time, waryUntil: 0 });
        this.#emit("taunted", { id: foe.id, by: id, until: foe.taunted.until, ...(from !== null && from !== id ? { from } : {}), ...(cried ? { cried } : {}) });

        return true;
    }

    /**
     * A war cry (TAUNT cry): every foe within its `reach` that can see the crier taunted at once
     * (`over`, `ms`). How many it took. Told as "cried" ({ id, took })
     */
    warCry(id, { over = TAUNT.cry.over, ms = TAUNT.cry.ms, reach = TAUNT.cry.reach } = {}) {
        const actor = this.actor(id);

        if (!actor || actor.dead) {
            return 0;
        }

        let took = 0;

        // (Squares apart, each's middle anywhere on its own: no further than that in metres)
        for (const other of this.#standingNear(actor.map, actor.x, actor.y, reach + SQUARE_SLACK)) {
            if (!other.dead && other.map === actor.map && distanceBetween(actor.square, other.square) <= reach && this.hostile(other, actor) && this.canSee(other, actor) && this.taunt(id, other.id, { over, ms, cried: true })) {
                took++;
            }
        }

        this.#emit("cried", { id, took });

        return took;
    }

    /** Whether a boss shrugs off taunts just now (TAUNT resist). */
    tauntProof(id) {
        return (this.actor(id)?.tauntProofUntil ?? 0) > this.time;
    }

    /**
     * Slipping away (SLIP): one's enmity with every foe within `reach` squares cut to `share` of it,
     * and any taunt of theirs on them given up. How many it was cut with. Told as "slipped"
     * ({ id, from })
     */
    slipAway(id, { share = SLIP.share, reach = SLIP.reach } = {}) {
        const actor = this.actor(id);

        if (!actor || actor.dead) {
            return 0;
        }

        let from = 0;

        for (const other of this.#standingNear(actor.map, actor.x, actor.y, reach + SQUARE_SLACK)) {
            if (other.dead || other.map !== actor.map || distanceBetween(actor.square, other.square) > reach) {
                continue;
            }

            if (other.taunted?.by === id && other.taunted.until > this.time) {
                other.taunted.until = this.time;
            }

            const entry = other.enmity?.[id];

            if (entry) {
                entry[0] *= share;
                from++;
            }
        }

        this.#emit("slipped", { id, from });

        return from;
    }

    /**
     * How one (`id`) stands in a foe's enmity, as the enemies list's ring shows it (app/hud.js
     * attackers; docs/GAME.md *The foes about the player*): "held", it's on them, no one else near
     * them; "near", it's on them, but another's within ENMITY `near` of them; "pull", it's on
     * someone else, but theirs is past that one's (a little more, and it turns on them); "none",
     * else (not on its table, or behind). Taunted by them, held; by another, none. It only reads.
     */
    enmityStanding(foeId, id) {
        const foe = this.actor(foeId);

        if (!foe || foe.dead || foe.target === null) {
            return "none";
        }

        if (foe.taunted && foe.taunted.until > this.time) {
            return foe.taunted.by === id ? "held" : "none";
        }

        const table = foe.enmity ?? {};
        const amount = (who) => {
            const entry = table[who];

            return entry && entry[1] > this.time ? entry[0] : 0;
        };

        if (foe.target === id) {
            const own = Math.max(amount(id), ENMITY.seed);
            let other = 0;

            for (const who in table) {
                if (who !== id) {
                    other = Math.max(other, amount(who));
                }
            }

            return other * ENMITY.near >= own ? "near" : "held";
        }

        const own = amount(id);

        return own > 0 && own > Math.max(amount(foe.target), ENMITY.seed) ? "pull" : "none";
    }

    empower(id, blow, factor, { stun = 0 } = {}) {
        const actor = this.actor(id);

        if (actor && !actor.dead) {
            actor.empowered = { blow, factor, ...(stun ? { stun } : {}) };
        }
    }

    /** Arm a character with another weapon (a WEAPONS key; spiked boots or not): put away to start with. */
    rearm(id, weapon, boots = false) {
        const actor = this.actor(id);

        if (!actor) {
            return;
        }

        Object.assign(actor, { weapon, boots: boots || weapon === "boots", arms: armsIn(weapon, boots, actor.formation), attack: null, drawing: null, armed: false, empowered: null });
    }

    /**
     * Someone carried off by magic (Teleport, Word of Recall, Wizard's Walk, a summons: host.js):
     * to a square on a map (the nearest free to it), facing a way, whatever they were doing left
     * off. Told as a "cross" (of the kind "magic", through no link: no one follows them). Where
     * they came to, or null if there's no room there.
     */
    place(id, map, square, { facing = null } = {}) {
        const actor = this.actor(id);

        if (!actor || !this.maps[map]) {
            return null;
        }

        let there;

        try {
            there = nearestFree(this.#squares(map), square, { taken: this.#others(map, actor), within: 12 });
        } catch {
            return null;
        }

        const from = actor.map;

        // (Carried off on horseback: the horse gone, back into the ground where it stood)
        this.#unhorse(actor);
        Object.assign(actor, { map, square: there, x: there[0] + 0.5, y: there[1] + 0.5, path: [], offPath: false, pathGoal: null, facing: facing ?? actor.facing, pace: actor.walkPace, attack: null, casting: null, order: null, target: null, crossed: null });
        this.#version++;

        // (No one's after them where they were)
        for (const other of this.actors) {
            if (other.target === id) {
                Object.assign(other, { target: null, path: [], pathGoal: null });
            }

            if (other.order?.target === id) {
                other.order = null;
            }
        }

        this.#emit("cross", { id, link: null, kind: "magic", from, to: map, square: there, facing: actor.facing });

        return there;
    }

    // --- Horses (core/mounts.js) ---

    /**
     * A player's horse called with its whistle (`horse`: core/mounts.js horseFrom; `hp`, `maxHp`
     * its health): rising out of the ground at their side (MOUNT `beside`: the horse's left, or its
     * right where that's blocked), then they get up into the saddle (`mounting`) and ride. Held
     * where they are till they're up. Told as "mount". The mount, or null (none for the dead, or
     * one with a horse out or going already).
     */
    mount(id, horse, { hp, maxHp }) {
        const actor = this.actor(id);

        if (!actor || actor.dead || actor.mount) {
            return null;
        }

        // (At their side as they face: the horse's left's to their right, standing at its left)
        const [lx, ly] = [cos(actor.facing), -sin(actor.facing)];
        const sides = [
            ["left", [actor.x - lx * MOUNT.beside, actor.y - ly * MOUNT.beside]],
            ["right", [actor.x + lx * MOUNT.beside, actor.y + ly * MOUNT.beside]],
        ];
        const [side, spot] = sides.find(([, at]) => this.#clear(actor.map, at, actor)) ?? ["left", [actor.x, actor.y]];

        actor.mount = { horse: { ...horse }, phase: "rising", at: this.time, quick: false, hp: Math.max(1, Math.min(hp, maxHp)), maxHp, side, spot, map: actor.map, facing: actor.facing, then: null };
        Object.assign(actor, { path: [], offPath: false, progress: null, pace: actor.walkPace });

        if (actor.attack && !actor.attack.struck) {
            actor.attack = null;
        }

        this.#version++;
        this.#emitMount(actor);

        return actor.mount;
    }

    /**
     * Off a player's horse (`quick`: to fight, twice as fast), the horse then sinking back into the
     * ground; or, not up on it yet, the horse called back as it rises. Told as "mount". Whether it
     * was (not with no horse out, or one going already).
     */
    dismount(id, { quick = false } = {}) {
        const actor = this.actor(id);
        const mount = actor?.mount;

        if (!mount || !out(mount) || mount.phase === "dismounting") {
            return false;
        }

        if (mount.phase === "riding") {
            // (Down at the side they got up on, if there's room)
            const [lx, ly] = [cos(actor.facing), -sin(actor.facing)];
            const way = mount.side === "right" ? -1 : 1;
            const down = [actor.x + way * lx * MOUNT.beside, actor.y + way * ly * MOUNT.beside];

            Object.assign(mount, { phase: "dismounting", at: this.time, quick, spot: [actor.x, actor.y], map: actor.map, facing: actor.facing });
            Object.assign(actor, { path: [], offPath: false, progress: null, pace: actor.walkPace });

            if (this.#clear(actor.map, down, actor)) {
                [actor.x, actor.y] = down;
                actor.square = [Math.floor(down[0]), Math.floor(down[1])];
                this.#moved(actor);
            }
        } else {
            Object.assign(mount, { phase: "sinking", at: this.time, then: null });
        }

        this.#version++;
        this.#emitMount(actor);

        return true;
    }

    // What's told of a mount as it changes ("mount": its phase, null once it's gone)
    #emitMount(actor) {
        const mount = actor.mount;

        this.#emit("mount", mount ? { id: actor.id, phase: mount.phase, horse: mount.horse.id, hp: mount.hp, maxHp: mount.maxHp, side: mount.side, spot: [...mount.spot], map: mount.map, facing: mount.facing, quick: mount.quick } : { id: actor.id, phase: null });
    }

    // Its horse gone at once (carried off, through a door): ridden or coming, it sinks where it
    // stood; going already, it goes on
    #unhorse(actor) {
        const mount = actor.mount;

        if (!mount || !out(mount)) {
            return;
        }

        Object.assign(mount, { phase: "sinking", at: this.time, then: null, ...(mount.phase === "riding" ? { spot: [actor.x, actor.y], map: actor.map, facing: actor.facing } : {}) });
        this.#emitMount(actor);
    }

    // A horse's phase over: on to its next (up in the saddle, its rider where it stands; down,
    // what they were to do done), or gone
    #ride(actor) {
        const mount = actor.mount;

        if (!mount || this.time < mount.at + phaseLength(mount)) {
            return;
        }

        const next = mount.phase === "fallen" ? null : nextPhase(mount.phase);

        this.#version++;

        if (next === null) {
            actor.mount = null;
            this.#emitMount(actor);

            return;
        }

        const then = next === "sinking" ? mount.then : null;

        Object.assign(mount, { phase: next, at: this.time, then: null });

        // (Up: where the horse stands, as it faces)
        if (next === "riding" && !actor.dead && actor.map === mount.map) {
            [actor.x, actor.y] = mount.spot;
            actor.square = [Math.floor(actor.x), Math.floor(actor.y)];
            actor.facing = mount.facing;
            this.#moved(actor);
        }

        this.#emitMount(actor);

        if (then && !actor.dead) {
            this[then.call](actor.id, ...then.args);
        }
    }

    // Struck on horseback: the horse takes it (core/mounts.js carries). Fallen, it throws its rider
    // (TOSS's throw times MOUNT `thrown`, away from whoever struck), and lies a while before it
    // sinks away; the rider down till they're up again
    #horseStruck(attacker, target, attack, damage, { projectile, spell, ground }) {
        const mount = target.mount;

        mount.hp = Math.max(0, mount.hp - damage);
        this.#emit("hit", { id: target.id, by: attacker?.id ?? null, weapon: attacker?.weapon ?? null, attack: attack.id, reaction: attack.reaction, damage, hp: target.hp, maxHp: target.maxHp, projectile, spell, mount: { hp: mount.hp, maxHp: mount.maxHp }, ...(ground ? { ground: true } : {}) });

        if (attacker) {
            this.#provoke(attacker, target, { enmity: Math.max(ENMITY.seed, damage) });
        }

        if (mount.hp > 0) {
            return;
        }

        const from = attacker && attacker !== target ? [attacker.x, attacker.y] : null;

        Object.assign(mount, { phase: "fallen", at: this.time, then: null, spot: [target.x, target.y], map: target.map, facing: target.facing });
        this.#version++;
        this.#emitMount(target);

        const thrown = this.#toss(target, from ?? [target.x, target.y], 0, MOUNT.thrown, from);

        if (thrown) {
            this.#emit("blast", { kind: "shove", map: target.map, x: target.x, y: target.y, radius: 0, by: attacker?.id ?? null, spell: null, bomb: null, throws: [thrown] });
        } else {
            // (Not thrown, thrown lately: down where they are, as thrown)
            target.stunnedUntil = Math.max(target.stunnedUntil, this.time + TOSS.down);
            target.downUntil = Math.max(target.downUntil ?? 0, this.time + TOSS.down);
            target.casting = null;
            target.path = [];

            if (target.attack && !target.attack.struck) {
                target.attack = null;
            }

            this.#emit("knockdown", { id: target.id, by: attacker?.id ?? null, until: target.downUntil });
        }

        this.#emit("thrown", { id: target.id, by: attacker?.id ?? null, horse: mount.horse.id });
    }

    // On horseback, about to fight (a blow, a spell, a throw): down first, quickly, and nothing
    // done till they are (core/mounts.js). Whether they're to wait (`then`: what to do once down)
    #horseback(actor, then = null) {
        const mount = actor.mount;

        if (!mount || !out(mount)) {
            return false;
        }

        if (mount.phase === "riding") {
            this.dismount(actor.id, { quick: true });
        } else if (mount.phase !== "dismounting") {
            // (Their horse rising, or them getting up: it called back, and they're free at once)
            this.dismount(actor.id);

            return false;
        }

        if (then) {
            mount.then = then;
        }

        return true;
    }

    /**
     * A creature made into another (Polymorph: host.js), as hurt as it was for its size, or whole
     * (`whole`): its name, weapon, hit points, pace, armour, how strong its blows are (`power`, if
     * given), its wards (`wards`, if given: null for none) and what it is (`wild`).
     */
    reshape(id, { name, weapon, hp, speed, chase, armor = 0, power = null, wards, whole = false, wild }) {
        const actor = this.actor(id);

        if (!actor) {
            return;
        }

        const share = whole ? 1 : actor.hp / actor.maxHp;

        this.rearm(id, weapon);
        Object.assign(actor, { name, maxHp: hp, hp: Math.max(1, Math.round(hp * share)), maxStamina: hp, stamina: hp, speed, chaseSpeed: chase ?? speed, walkPace: speed, pace: speed, armor, wild: { ...actor.wild, ...wild }, target: null, path: [], pathGoal: null });

        // (Its blows as strong as its new tier has them, and its new kind's wards, or none)
        if (power !== null) {
            actor.power = { ...actor.power, melee: power, ranged: power };
        }

        if (wards !== undefined) {
            // (None: undefined, not deleted, which would make every read of it a lookup: OPTIONAL)
            actor.wards = wards ? { ...wards } : undefined;
        }

        this.#emit("reshaped", { id, name, weapon, hp: actor.hp, maxHp: actor.maxHp });
    }

    /** Mend a character's hurts (`hp`) and fill its stamina (`stamina`), as far as they go ("healed" if it's hurts). */
    mend(id, { hp = 0, stamina = 0 } = {}) {
        const actor = this.actor(id);

        if (!actor || actor.dead) {
            return;
        }

        if (hp > 0) {
            const before = actor.hp;

            // (Withered, it takes less well)
            actor.hp = Math.min(actor.maxHp, actor.hp + Math.round(hp * shareOf(actor, "healing")));
            this.#emit("healed", { id: actor.id, by: null, spell: null, amount: actor.hp - before, hp: actor.hp, maxHp: actor.maxHp });
        }

        actor.stamina = Math.min(actor.maxStamina, actor.stamina + stamina);
    }

    /**
     * Are two characters enemies? Never one of the folk (no one fights them), or itself, or one in
     * the same party (`allied`); always
     * if either's lately struck the other or one of its own (FOE_MS); never on the same team;
     * otherwise as their teams stand (`relations`: the peoples' war), or always, without that.
     */
    hostile(a, b) {
        // (Nor one lurking unseen overhead, till it drops: #lurk; nor one hidden in cover, waiting
        // to spring an ambush, till it's glimpsed or springs: core/ambush.js)
        return !a.lurking && !b.lurking && a.hidden !== true && b.hidden !== true && this.#hostile(a, b);
    }

    #hostile(a, b) {
        if (a === b || a.neutral || b.neutral) {
            return false;
        }

        // (In a duel with each other, the host says: enemies, in one party or of one people though
        // they be)
        if (this.dueling?.(a, b)) {
            return true;
        }

        // (In one party, the host says: never, whatever their peoples; nor players and theirs
        // where the world's rules have them fight only by a duel)
        if (this.allied?.(a, b) || this.truce?.(a, b)) {
            return false;
        }

        if ((a.foes?.[b.id] ?? -Infinity) > this.time || (b.foes?.[a.id] ?? -Infinity) > this.time) {
            return true;
        }

        // (Calmed towards them: Pacify, till they strike it)
        if (a.team === b.team || a.spared?.[b.id] || b.spared?.[a.id]) {
            return false;
        }

        // (Passing for one of them in their uniform: core/gear.js, till seen through)
        if (this.passes(a, b) || this.passes(b, a)) {
            return false;
        }

        return this.relations ? this.relations(a, b) : true;
    }

    /**
     * Whether one passes for one of another's people (`guise`: wearing their uniform, the host
     * says), not seen through (`unmasked`: till when they're known for what they are).
     */
    passes(one, other) {
        return Boolean(one.guise) && one.guise === other.team && !((one.unmasked ?? -Infinity) > this.time);
    }

    /** Someone known for what they are by the people they passed for, for a while (`ms`). */
    unmask(actor, ms = UNMASKED_MS) {
        actor.unmasked = Math.max(actor.unmasked ?? -Infinity, this.time + ms);
    }

    /**
     * Everything the battle is just now, as plain data (numbers, strings, arrays and plain
     * objects: ±Infinity among them, which core/wire.js carries): to keep, or to send to a player
     * joining (docs/WAR.md), and carry on from with Battle.restore exactly as this one would. The
     * world it's on isn't in it: that's made again from its seed (and its buildings' insides
     * made again in the same order: core/host.js). Each character is kept whole, all it's been
     * given (#given); or, with `keep`, as that makes of it, straight from the battle's own (the
     * host's snapshot: core/keptactor.js keptOf, which leaves out what a character has as one
     * just made has it and copies only the rest). restore reads either. `shared`: what's in the
     * air, on the ground and lined up is the battle's own, not a copy (with a `keep` that copies
     * nothing, keptactor.js sharedOf): for a snapshot written out at once, never kept or changed.
     */
    snapshot({ keep = null, shared = false } = {}) {
        const copy = shared ? (value) => value : structuredClone;

        return {
            seed: this.seed,
            time: this.time,
            lag: this.lag,
            random: this.random.state,
            nextProjectile: this.nextProjectile,
            actors: this.actors.map(
                keep ??
                    ((actor) => {
                        const kept = structuredClone(Battle.#given(actor));

                        kept.chance = actor.chance.state;
                        kept.restVariety = actor.restVariety.toJSON();

                        return kept;
                    }),
            ),
            projectiles: copy(this.projectiles),
            hazards: copy(this.hazards),
            nextHazard: this.nextHazard,
            bombs: copy(this.bombs),
            nextBomb: this.nextBomb,
            falls: copy(this.falls),
            nextFall: this.nextFall,
            baits: copy(this.baits),
            nextBait: this.nextBait,
            breaths: copy(this.breaths),
            formations: copy(this.formations),
        };
    }

    // What a character's been given, for what's kept of it (snapshot, fork): all it has but its
    // own chances (kept as their states), and nothing of what it's only made with and never was
    // given, OPTIONAL's undefined: a snapshot's text leaves those out anyway, and copying the
    // sixty of them for every character made a snapshot half as slow again
    static #given(actor) {
        const given = {};

        for (const key in actor) {
            if (actor[key] !== undefined && key !== "chance" && key !== "restVariety") {
                given[key] = actor[key];
            }
        }

        return given;
    }

    /**
     * A battle of some of this one's characters only (`ids`), as they are now, on the same world,
     * its teams standing as they stand here: to look ahead at what they'd do, nothing of it
     * touching this one (a joined game's forecast of its own hero: app/forecast.js). Its ways are
     * found over the navigation tiles made already only (bakedOnly).
     */
    fork(ids) {
        const wanted = new Set(ids);
        const part = {
            seed: this.seed,
            time: this.time,
            lag: 0,
            random: this.random.state,
            nextProjectile: this.nextProjectile,
            actors: this.actors.filter(({ id }) => wanted.has(id)).map((actor) => Object.assign(Battle.#given(actor), { chance: actor.chance.state, restVariety: actor.restVariety.toJSON() })),
            // (Nothing in the air, on the ground or lined up of its own)
            projectiles: [],
            hazards: [],
            bombs: [],
            falls: [],
            baits: [],
            breaths: [],
            formations: {},
        };
        const forked = Battle.restore(this.world, part, { relations: this.relations, allied: this.allied, haven: this.haven, nerve: this.nerve, sworn: this.sworn, dueling: this.dueling, truce: this.truce });

        forked.bakedOnly = true;
        forked.doorFor = this.doorFor;

        return forked;
    }

    /** A battle on `world` carrying on from a snapshot (snapshot()), its teams standing as `relations` has them. */
    static restore(world, snapshot, { relations = null, allied = null, haven = null, nerve = null, sworn = null, dueling = null, truce = null } = {}) {
        const battle = new Battle(world, { seed: snapshot.seed, relations, allied, haven, nerve, sworn, dueling, truce });

        Object.assign(battle, { time: snapshot.time, lag: snapshot.lag, nextProjectile: snapshot.nextProjectile, projectiles: structuredClone(snapshot.projectiles), hazards: structuredClone(snapshot.hazards ?? []), nextHazard: snapshot.nextHazard ?? 1, bombs: structuredClone(snapshot.bombs ?? []), nextBomb: snapshot.nextBomb ?? 1, falls: structuredClone(snapshot.falls ?? []), nextFall: snapshot.nextFall ?? 1, baits: structuredClone(snapshot.baits ?? []), nextBait: snapshot.nextBait ?? 1, breaths: structuredClone(snapshot.breaths ?? []), formations: structuredClone(snapshot.formations ?? {}) });
        battle.random.state = snapshot.random;
        battle.actors = snapshot.actors.map(({ chance: state, restVariety, to, steering, ...kept }) => {
            // (Made as add makes one, then all that was kept of it put on it: so it's of the one
            // shape every character is, whatever of it the snapshot left out: what it was only
            // made with, OPTIONAL; and, in a snapshot the host took, what it had as one just made
            // has it, core/keptactor.js ACTOR_DEFAULTS. Its attacks, left out there while they're
            // its weapon's own, are its weapon's)
            const actor = Object.assign(battle.#made({ id: kept.id, kind: KINDS[kept.kind] ? kept.kind : "folk", team: kept.team, square: kept.square ?? [0, 0] }), structuredClone(kept));
            const chance = createRandom(0);

            if (kept.arms === undefined) {
                actor.arms = armsIn(actor.weapon, actor.boots, actor.formation);
            }

            chance.state = state;

            // (Kept before characters walked the navigation meshes, a way of squares: stood still,
            // they find their way again)
            if (to !== undefined || steering !== undefined) {
                Object.assign(actor, { path: [], pathGoal: null, offPath: false, progress: null, squeezeUntil: 0 });
            }

            return Object.assign(actor, { chance, restVariety: new Variety(() => chance.next(), restVariety) });
        });

        return battle;
    }

    // Where to walk to be as near a square as can be (for a move order): the nearest free square
    // within MOVE_NEAR of it; or, out on open water, the first free one on the way back from it
    // towards the walker (looked for no further than MOVE_BACK); or null
    #goalNear(actor, [x, y]) {
        const squares = this.#squares(actor.map);

        try {
            return nearestFree(squares, [x, y], { within: MOVE_NEAR });
        } catch {
            const [dx, dy] = [actor.x - x, actor.y - y];
            const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));

            for (let k = 1; k <= Math.min(steps, MOVE_BACK); k++) {
                const [sx, sy] = [Math.floor(x + (dx * k) / steps), Math.floor(y + (dy * k) / steps)];

                if (!squares.blocked(sx, sy)) {
                    return [sx, sy];
                }
            }

            return null;
        }
    }

    /**
     * One of the folk sent about other business (`routine`, as add's: the townsfolk running for a
     * door, and back about their own after: core/host.js #sheltering), from where they stand, its
     * first stop next. Whether they're there to send.
     */
    reroute(id, routine) {
        const actor = this.actor(id);

        if (!actor?.routine || !routine) {
            return false;
        }

        Object.assign(actor, { routine, stop: 0, arrived: false, path: [], pathGoal: null, stopSince: this.time, waitUntil: 0, restingUntil: 0 });

        return true;
    }

    /**
     * Take a character out (one of the folk, gone with their building when the player's far
     * away): no one's after them, talking to them or shooting at them any more. Whether they were
     * there.
     *
     * Given `later` (an array), its id is put in it and everyone else is left as they are, still
     * after it or remembering it: whoever asked has them forget all it holds together (forget),
     * before anyone's added, a step's played, or anything's read of whom anyone's after. Many
     * taken out one after another are then forgotten in one going through everyone, where each
     * went through them all: with those the same as they'd be, however many were taken out
     * between.
     */
    remove(id, later = null) {
        const actor = this.actor(id);

        if (!actor) {
            return false;
        }

        if (!Battle.forgetting) {
            return this.#removed(actor);
        }

        const ids = this.#known();
        const cast = this.#castKnown();

        this.actors.splice(this.actors.indexOf(actor), 1);
        this.#roster++;
        this.#version++;
        this.#regroup(actor);
        this.#recast(cast, actor, false);

        if (ids && !ids.twice) {
            ids.of.delete(id);
            ids.length = this.actors.length;
            ids.roster = this.#roster;
        }

        count("battle.removed");

        if (later) {
            later.push(id);
        } else {
            count("battle.forgets");
            this.#forgotten(id);
        }

        return true;
    }

    /**
     * Take several characters out (`ids`, in that order), as taking each out in turn would
     * (remove), everyone else forgetting them all in one going through. How many were there.
     */
    removeAll(ids) {
        const later = [];
        let there = 0;

        for (const id of ids) {
            there += this.remove(id, later) ? 1 : 0;
        }

        this.forget(later);

        return there;
    }

    /**
     * Those taken out to be forgotten later (remove's `later`) forgotten by everyone still in:
     * no one's after any of them, talking to them or shooting at them any more.
     */
    forget(ids) {
        count("battle.forgets", ids.length ? 1 : 0);

        if (ids.length === 1) {
            this.#forgotten(ids[0]);
        } else if (ids.length) {
            this.#forgottenAll(ids);
        }

        ids.length = 0;
    }

    // One taken out, as it was (Battle.forgetting false)
    #removed(actor) {
        const { id } = actor;

        const cast = this.#castKnown();

        count("battle.removed");
        count("battle.forgets");
        this.actors.splice(this.actors.indexOf(actor), 1);
        this.#roster++;
        this.#version++;
        this.#regroup(actor);
        this.#recast(cast, actor, false);
        this.projectiles = this.projectiles.filter(({ from, target }) => from !== id && target !== id);

        for (const other of this.actors) {
            if (other.target === id) {
                other.target = null;
            }

            if (other.attack?.target === id) {
                other.attack = null;
            }

            if (other.order?.target === id) {
                other.order = null;
            }

            if (other.talkingTo === id) {
                other.talkingTo = null;
            }

            // (And no one holds a grudge against it, or remembers seeing or sparing it, being
            // struck by it, or any enmity for it)
            for (const kept of [other.foes, other.seeing, other.spared, other.struckBy, other.enmity, other.tags]) {
                if (kept && id in kept) {
                    delete kept[id];
                }
            }
        }

        return true;
    }

    // One taken out forgotten by everyone still in: what #removed does for it, nothing made for
    // each of them to do it by
    #forgotten(id) {
        const { actors } = this;
        const has = Object.hasOwn;

        this.projectiles = this.projectiles.filter(({ from, target }) => from !== id && target !== id);

        for (let k = 0; k < actors.length; k++) {
            const other = actors[k];

            if (other.target === id) {
                other.target = null;
            }

            if (other.attack?.target === id) {
                other.attack = null;
            }

            if (other.order?.target === id) {
                other.order = null;
            }

            if (other.talkingTo === id) {
                other.talkingTo = null;
            }

            // (And no one holds a grudge against it, or remembers seeing or sparing it, being
            // struck by it, or any enmity for it: what each keeps by its id, its own, let go.
            // Asked of each's own only, which is all that's ever let go: `in` looks through
            // what every object has besides, and was twice as long over everyone)
            if (other.foes && has(other.foes, id)) {
                delete other.foes[id];
            }

            if (other.seeing && has(other.seeing, id)) {
                delete other.seeing[id];
            }

            if (other.spared && has(other.spared, id)) {
                delete other.spared[id];
            }

            if (other.struckBy && has(other.struckBy, id)) {
                delete other.struckBy[id];
            }

            if (other.enmity && has(other.enmity, id)) {
                delete other.enmity[id];
            }

            if (other.tags && has(other.tags, id)) {
                delete other.tags[id];
            }
        }
    }

    // Several taken out forgotten by everyone still in, in one going through them: as #forgotten
    // for each in turn leaves them (what's after one of them is after none; a grudge, a sight, a
    // sparing, a blow or an enmity kept by its id is let go, whichever of them it was)
    #forgottenAll(ids) {
        const { actors } = this;
        const gone = new Set(ids);
        // (What's kept by id is kept by its key, a string)
        const keys = new Set(ids.map(String));
        const has = Object.hasOwn;
        // (A few gone: each asked after, as #forgotten asks; many: what's kept gone through once)
        const few = ids.length <= FORGET_FEW;
        const unkept = (kept) => {
            if (few) {
                for (let n = 0; n < ids.length; n++) {
                    if (has(kept, ids[n])) {
                        delete kept[ids[n]];
                    }
                }

                return;
            }

            for (const key in kept) {
                if (keys.has(key)) {
                    delete kept[key];
                }
            }
        };

        this.projectiles = this.projectiles.filter(({ from, target }) => !gone.has(from) && !gone.has(target));

        for (let k = 0; k < actors.length; k++) {
            const other = actors[k];

            if (gone.has(other.target)) {
                other.target = null;
            }

            if (other.attack && gone.has(other.attack.target)) {
                other.attack = null;
            }

            if (other.order && gone.has(other.order.target)) {
                other.order = null;
            }

            if (gone.has(other.talkingTo)) {
                other.talkingTo = null;
            }

            if (other.foes) {
                unkept(other.foes);
            }

            if (other.seeing) {
                unkept(other.seeing);
            }

            if (other.spared) {
                unkept(other.spared);
            }

            if (other.struckBy) {
                unkept(other.struckBy);
            }

            if (other.enmity) {
                unkept(other.enmity);
            }

            if (other.tags) {
                unkept(other.tags);
            }
        }
    }

    /**
     * Tell a character what to do: { type: "move", to: [x, y] } (walk there, on its map, or as
     * near as can be), { type: "ahead", facing } (turned the way `facing` points, radians, and
     * straight ahead that way as far as the way is clear; with reach: metres, at most that far),
     * { type: "engage", target: id } (go and
     * fight it; with stand: true, set on it where they stand, striking only while it's in reach),
     * { type: "enter", link: id } (walk to the link's end on its map and go through),
     * { type: "approach", target: id } (walk up to someone, to talk: "arrived" when there), or
     * { type: "stop" }. Moving, engaging, entering and approaching, run: true runs there (while
     * its stamina lasts).
     */
    command(id, order) {
        const actor = this.actor(id);

        if (!actor || actor.dead) {
            return;
        }

        switch (order.type) {
            case "move": {
                const goal = this.#goalNear(actor, order.to);

                // (Nowhere to walk to near there at all: stays where it is)
                if (!goal) {
                    break;
                }

                actor.order = { type: "move", to: goal, run: Boolean(order.run) };
                this.#pathTo(actor, goal);
                break;
            }
            case "ahead": {
                // Turned that way, and from wherever it is, straight on as far as the mesh goes
                // (or as far as it was asked to go: held input, given again as it's held, asks
                // only for the way near by, whose tiles are baked already); something just ahead,
                // round it a little to one side or the other, if that gets it on (SLIDE)
                actor.facing = order.facing;

                const reach = order.reach > 0 ? Math.min(order.reach, AHEAD) : AHEAD;
                const way = this.#route(actor, () => {
                    const [x, y] = [actor.x, actor.y];
                    const navigator = navigatorOf(this.maps[actor.map]);
                    // (All of it at once only if its tiles are made: else a leg, AHEAD_LEG)
                    const [ex, ey] = [x + sin(order.facing) * reach, y + cos(order.facing) * reach];
                    const far = reach <= AHEAD_LEG || this.bakedOnly || navigator.made(Math.min(x, ex) - 1, Math.min(y, ey) - 1, Math.max(x, ex) + 1, Math.max(y, ey) + 1) ? reach : AHEAD_LEG;

                    // (A forecast's, the tiles round it not made yet: straight on that way, as far
                    // as it was asked, for now)
                    if (this.bakedOnly && !navigator.made(x - reach - 1, y - reach - 1, x + reach + 1, y + reach + 1)) {
                        return [[x + sin(order.facing) * reach, y + cos(order.facing) * reach]];
                    }

                    const along = (turn, far) => {
                        const look = () => navigator.raycast([x, y], [x + sin(order.facing + turn) * far, y + cos(order.facing + turn) * far]);
                        const ray = this.bakedOnly ? navigator.madeOnly(look) : look();

                        return ray ? { point: ray.point, on: hypot(ray.point[0] - x, ray.point[1] - y) * cos(turn) } : null;
                    };
                    const straight = along(0, far);

                    if (straight && straight.on >= SLIDE.clear) {
                        return [straight.point];
                    }

                    let best = straight;

                    for (const turn of SLIDE.turns) {
                        for (const side of [turn, -turn]) {
                            const each = along(side, Math.min(far, SLIDE.leg));

                            if (each && each.on >= SLIDE.least && each.on > (best?.on ?? 0) + 0.01) {
                                best = each;
                            }
                        }
                    }

                    return best ? [best.point] : [];
                });
                const end = way.at(-1);

                if (!end || hypot(end[0] - actor.x, end[1] - actor.y) < STRIDE) {
                    actor.order = null;
                    actor.path = [];
                    break;
                }

                const goal = [Math.floor(end[0]), Math.floor(end[1])];

                // (A leg of it, by how far it goes: as far as a leg's looked along and short of
                // what was asked. The rest is looked along from its end: #step. Told by the way
                // alone, which every copy has, and not by what was made here)
                const went = hypot(end[0] - actor.x, end[1] - actor.y);
                const ahead = went >= AHEAD_LEG - 1 && reach - went > 1 ? { ahead: { facing: order.facing, left: reach - went } } : {};

                // (Held input's: the player's steering, `held`, which an Action Bar blow out of
                // reach doesn't take over: host.js #ability)
                actor.order = { type: "move", to: goal, run: Boolean(order.run), held: true, ...ahead };
                Object.assign(actor, { path: way, pathGoal: goal, lastPathAt: this.time, blockedSince: null, offPath: false });
                break;
            }
            case "engage": {
                // (Not at someone who isn't an enemy: refused at once)
                const target = this.actor(order.target);

                if (!target || target.dead || !this.hostile(actor, target)) {
                    if (!order.onward) {
                        actor.order = null;
                    }

                    break;
                }

                // (Onward: their next target, chosen for them as the last fell (Game options: Auto
                // Target). Whoever they've set on themselves since is kept; and so is wherever
                // they're going, or their being unseen: only locked on it, not stopped to strike)
                if (order.onward) {
                    const set = this.actor(actor.order?.type === "engage" ? actor.order.target : actor.lock);

                    if (set && !set.dead && set.map === actor.map && this.hostile(actor, set)) {
                        break;
                    }

                    if ((actor.order && actor.order.type !== "engage") || this.buffOf(actor, "invisibility")) {
                        actor.lock = order.lock ? order.target : null;
                        break;
                    }
                }

                actor.order = { type: "engage", target: order.target, run: Boolean(order.run), ...(order.stand ? { stand: true } : {}) };
                actor.pathGoal = null;

                // (Locked on it, or on it already: kept; set on another without, the lock let go)
                actor.lock = order.lock || actor.lock === order.target ? order.target : null;

                // (Set on it where they stand: wherever they were going, they stop)
                if (order.stand) {
                    actor.path = [];
                }

                break;
            }
            case "approach":
                actor.order = { type: "approach", target: order.target, run: Boolean(order.run) };
                actor.pathGoal = null;
                break;
            case "unlock":
                // (Let go of whoever they were locked on, and set on no one till they choose
                // again; anywhere else they were going, still going)
                if (actor.order?.type === "engage") {
                    actor.order = null;
                    actor.path = [];
                }

                actor.lock = null;
                break;
            case "enter": {
                const link = this.links.find(({ id: linkId }) => linkId === order.link);

                if (!link?.ends.some((end) => end.map === actor.map)) {
                    actor.order = null;
                    actor.path = [];
                    break;
                }

                actor.order = { type: "enter", link: link.id, run: Boolean(order.run) };
                actor.pathGoal = null;
                this.#goThrough(actor, link);
                break;
            }
            default:
                actor.order = null;
                actor.path = [];
        }
    }

    /**
     * Two characters talk (`id` to `withId`; null: they stop): it stops what it's doing and
     * faces them until they stop.
     */
    talk(id, withId) {
        const actor = this.actor(id);

        if (actor) {
            actor.talkingTo = withId;

            if (withId !== null) {
                actor.restingUntil = 0;
            }
        }
    }

    /**
     * Have a character cast a spell (a SPELLS key) on whoever its `target` kind has it
     * (spells.js): an enemy (`targetId`); anyone, or a friend (themselves if there's no
     * `targetId`); themselves; one fallen (a corpse's id: Zombify); or another player anywhere
     * (Summon, or themselves: a creature). `level`: how far a spell that grows with use has
     * (spells.js `grows`); `at`: where it takes them ([x, y] m: Wizard's Walk). Returns
     * { ok: true }, or { ok: false, reason } if it can't be cast now: "cooldown", "busy"
     * (staggered, stunned or already casting), "wand" or "grimoire" (it needs one in hand),
     * "healthy" (healing at full health), "uncursed" (a cure with nothing to cure), "lifeless" (no
     * one living there), "corpse" (no one fallen there), "friendly" (not an enemy), "hostile" (an
     * enemy), "range", "sight" or "dark" (whyUnseen; CAST_FAILURES says them: none of them the host's own refusals,
     * host.js REFUSALS, but for the cooldown, which is the same).
     */
    cast(id, spellId, targetId = null, { level = 1, at = null } = {}) {
        const actor = this.actor(id);
        const spell = SPELLS[spellId];

        if (!actor || !spell || actor.dead) {
            return { ok: false, reason: "busy" };
        }

        // (Prismatic Destruction: only with the sigil whole, its four elements' chains cast through;
        // an element's Prismatic spell, only with its piece just earned: core/prismatic.js sigilSpell)
        if (spell.prismatic && sigilSpell(actor.prism) !== spellId) {
            return { ok: false, reason: "sigil" };
        }

        if (this.time < actor.spellReadyAt || this.time < (actor.spellsReadyAt?.[spellId] ?? 0)) {
            return { ok: false, reason: "cooldown" };
        }

        if (this.time < actor.staggeredUntil || this.time < actor.stunnedUntil || actor.casting) {
            return { ok: false, reason: "busy" };
        }

        // (A wand's or a grimoire's spell: only with one in hand)
        if (spell.needs && actor.weapon !== spell.needs) {
            return { ok: false, reason: spell.needs };
        }

        const target = this.#castOn(actor, spell, targetId);

        if (target.reason) {
            return { ok: false, reason: target.reason };
        }

        if (target !== actor) {
            actor.facing = atan2(target.x - actor.x, target.y - actor.y);
        }

        // (Healing someone at full health, with nothing for it to cure: nothing to do; a cure with
        // nothing to cure, the same)
        if ((spell.heal || spell.full) && target.hp >= target.maxHp && !this.#cures(spell, target).length) {
            return { ok: false, reason: "healthy" };
        }

        if (spell.cures && !spell.heal && !spell.full && !this.#cures(spell, target).length) {
            return { ok: false, reason: "uncursed" };
        }

        // (On horseback: down first, quickly, and cast then)
        if (this.#horseback(actor, { call: "cast", args: [spellId, targetId, { level, at }] })) {
            return { ok: true, mounted: true };
        }

        // Casting calls off an attack
        actor.attack = null;
        actor.casting = { spell: spellId, target: target.id, start: this.time, landsAt: this.time + spell.castTime, level, at: at ? [...at] : null };
        actor.spellReadyAt = this.time + SPELL_COOLDOWN;
        actor.spellsReadyAt = { ...actor.spellsReadyAt, [spellId]: this.time + (spell.cooldown ?? SPELL_COOLDOWN) };
        this.#emit("cast", { id: actor.id, spell: spellId, target: target.id, castTime: spell.castTime });

        // (Casting anything else, they're seen)
        if (spellId !== "invisibility") {
            this.unbuff(actor.id, "invisibility");
        }

        return { ok: true };
    }

    /**
     * Throw a bomb (a player's Goblin Bomb: BOMBS `kind`) at an enemy (`targetId`) within `reach`
     * metres that they can see, doing `damage` ([least, most] at its heart): an attack, let go as
     * its blow would land. { ok } or why not ({ ok: false, reason }: "midst", in the middle of
     * a blow or a spell, staggered or stunned; "target", "range", "sight", "dark": whyUnseen).
     */
    lob(id, targetId, { kind, damage, reach }) {
        const actor = this.actor(id);
        const target = targetId === null ? null : this.actor(targetId);

        if (!actor || actor.dead || this.time < actor.staggeredUntil || this.time < actor.stunnedUntil || actor.casting || (actor.attack && !actor.attack.struck)) {
            return { ok: false, reason: "midst" };
        }

        if (!target || target.dead || target.map !== actor.map || !this.hostile(actor, target)) {
            return { ok: false, reason: "target" };
        }

        if (hypot(target.x - actor.x, target.y - actor.y) > reach) {
            return { ok: false, reason: "range" };
        }

        const unseen = this.whyUnseen(actor, target, Math.max(SIGHT, reach));

        if (unseen) {
            return { ok: false, reason: unseen };
        }

        // (On horseback: down first, quickly, and thrown then)
        if (this.#horseback(actor, { call: "lob", args: [targetId, { kind, damage, reach }] })) {
            return { ok: true, mounted: true };
        }

        actor.path = [];
        this.#throwAt(actor, target, { id: kind, kind: "ranged", reach, damage, given: damage, hitAt: 450, duration: 900, interval: 900, stagger: 300, reaction: "crush", animation: "throw", bomb: kind });

        return { ok: true };
    }

    // Whom a spell's cast on, by its kind of target (the caster, if that's who), or why it can't be: { reason }
    #castOn(actor, spell, targetId) {
        const kind = spell.target;

        // (On themselves, or somewhere, or on no one: the caster)
        if (kind === "self" || kind === "place" || ((kind === "any" || kind === "friend" || kind === "summon") && targetId === null)) {
            return actor;
        }

        const target = this.actor(targetId);

        if (kind === "corpse") {
            return !target || !target.dead || target.map !== actor.map || distanceBetween(actor.square, target.square) > spell.reach ? { reason: "corpse" } : target;
        }

        // (Healing on one knocked down has it up again: #land)
        if (!target || (target.dead && !(target.downed && (spell.heal || spell.full) && !this.hostile(actor, target)))) {
            return { reason: "lifeless" };
        }

        if (target === actor) {
            return kind === "enemy" ? { reason: "friendly" } : actor;
        }

        // (Harm only to enemies; wards only to friends; healing to anyone, friend, neutral or foe)
        if (kind === "enemy" && !this.hostile(actor, target)) {
            return { reason: "friendly" };
        }

        if ((kind === "friend" || kind === "summon") && this.hostile(actor, target)) {
            return { reason: "hostile" };
        }

        // (Another player called, wherever they are)
        if (kind === "summon") {
            return target.kind === "player" ? target : { reason: "lifeless" };
        }

        if (target.map !== actor.map || distanceBetween(actor.square, target.square) > spell.reach) {
            return { reason: "range" };
        }

        const unseen = this.whyUnseen(actor, target, Math.max(SIGHT, spell.reach));

        if (unseen) {
            return { reason: unseen };
        }

        return target;
    }

    #cures(spell, target) {
        const on = (target.afflictions ?? []).map(({ kind }) => kind);

        return spell.cures === "all" ? on : on.filter((kind) => spell.cures?.includes(kind));
    }

    /**
     * Something lingering on someone (afflictions.js: a kind), from now: by whom (an id), as
     * strong as their power has it (the hurt each time; or `damage`, as given), for as long as it
     * lasts (or `ms`), and how it shows (`look`). Warded against it (spells.js `ward`), 30% less
     * each time and for less long. Again while it's on them, it lasts from now, as strong as the
     * stronger. Whether it took.
     */
    afflict(id, kind, { by = null, power = 1, look = null, ms = null, damage: given = null } = {}) {
        const actor = this.actor(id);
        const affliction = AFFLICTIONS[kind];

        // (Nothing holds the colossal back or frightens it: only what hurts takes hold; and nothing
        // but fire takes to a siege engine's timbers)
        if (!actor || actor.dead || !affliction || (actor.wild?.colossus && (affliction.flee || affliction.speed)) || (actor.engine && kind !== "burn")) {
            return false;
        }

        const warded = this.#warded(actor, { affliction: kind, look });
        const hurts = given ?? (affliction.damage ? affliction.damage * power : 0);
        const damage = hurts ? Math.max(1, Math.round(hurts * (warded ? WARD : 1))) : 0;
        const until = this.time + Math.round((ms ?? affliction.ms) * (warded ? WARD : 1));
        const had = actor.afflictions.find((each) => each.kind === kind);

        if (had) {
            Object.assign(had, { until: Math.max(had.until, until), damage: Math.max(had.damage, damage), by: by ?? had.by, look: look ?? had.look });
        } else {
            actor.afflictions.push({ kind, until, next: affliction.every ? this.time + affliction.every : Infinity, damage, by, look });
        }

        this.#emit("afflicted", { id, kind, change: "on", until: Math.max(had?.until ?? 0, until), by, look: look ?? had?.look ?? null });

        return true;
    }

    /** What's lingering on someone ended at once (a cure): whether it was on them. */
    cure(id, kind) {
        const actor = this.actor(id);
        const had = actor?.afflictions.find((each) => each.kind === kind);

        if (!had) {
            return false;
        }

        actor.afflictions.splice(actor.afflictions.indexOf(had), 1);
        this.#emit("afflicted", { id, kind, change: "cured", look: had.look });

        return true;
    }

    /**
     * A spell that lasts put on someone (spells.js `lasts`: a ward, Reflect, Invisibility...),
     * from now for `ms`: by whom, and how far it's grown (`level`: Dodge's). Again while it's on
     * them, it lasts from now. Whether it took.
     */
    buff(id, kind, { ms, by = null, level = 1 } = {}) {
        const actor = this.actor(id);

        if (!actor || actor.dead || !SPELLS[kind]) {
            return false;
        }

        const until = this.time + ms;
        const had = actor.buffs.find((each) => each.kind === kind);

        if (had) {
            Object.assign(had, { until, by, level: Math.max(had.level, level) });
        } else {
            actor.buffs.push({ kind, until, by, level });
        }

        // (A Light: none lasts later than the latest known, lightUntil, which this may now be)
        if (kind === "light" && this.#lit.actors === this.actors && until > this.#lit.until) {
            this.#lit.until = until;
        }

        // (Unseen: whoever was after them loses them, but those who've seen through it before)
        if (kind === "invisibility") {
            for (const other of this.actors) {
                if (other.target === id && other.seeing?.[id] !== true) {
                    Object.assign(other, { target: null, path: [], pathGoal: null });
                }

                if (other.attack?.target === id && !other.attack.struck && other.seeing?.[id] !== true) {
                    other.attack = null;
                }
            }
        }

        this.#emit("buffed", { id, kind, until, by, level: had?.level ?? level });

        return true;
    }

    /**
     * A time no Light lasting on anyone in the battle lasts beyond (-Infinity: none ever has):
     * while it's not after `time`, no one has a globe of light over them, and whoever would go
     * through everyone for those who have needn't (core/host.js #light). It only ever errs late:
     * a Light ended early, or one whose bearer's gone, leaves it where it was, and everyone's
     * gone through to find none. Never early, because a spell comes to last on someone in two
     * ways only. By `buff`, which puts this later if the Light it puts on lasts later; or
     * already on them in a battle carried on from a snapshot (restore), whose list of
     * characters is a new one, and this is made again of everyone whenever the list isn't the
     * one it was made of. One added (add) has no spell on it, and one up again has none.
     */
    lightUntil() {
        const lit = this.#lit;

        if (lit.actors !== this.actors) {
            let until = -Infinity;

            for (const { buffs = [] } of this.actors) {
                for (let i = 0; i < buffs.length; i++) {
                    if (buffs[i].kind === "light" && buffs[i].until > until) {
                        until = buffs[i].until;
                    }
                }
            }

            lit.actors = this.actors;
            lit.until = until;
        }

        return lit.until;
    }

    /** A spell that lasts ended on someone (Invisibility, when they do something: host.js): whether it was on them. */
    unbuff(id, kind) {
        const actor = this.actor(id);
        const had = actor?.buffs?.find((each) => each.kind === kind);

        if (!had) {
            return false;
        }

        actor.buffs.splice(actor.buffs.indexOf(had), 1);
        this.#emit("unbuffed", { id, kind });

        return true;
    }

    /** A spell lasting on someone just now ({ kind, until, by, level }), or null. */
    buffOf(actor, kind) {
        if (!Battle.sparing) {
            return actor?.buffs?.find((each) => each.kind === kind && each.until > this.time) ?? null;
        }

        // (The first of them, as `find` gives it, with no function made to ask each: #noticed asks
        // this of everyone a search looks at)
        const buffs = actor?.buffs;

        for (let i = 0; buffs && i < buffs.length; i++) {
            const each = buffs[i];

            if (each.kind === kind && each.until > this.time) {
                return each;
            }
        }

        return null;
    }

    // How much a thing about someone is as it is now, as afflictions.js shareOf has it: the same
    // product in the same order, gone through by place
    #share(actor, share) {
        if (!Battle.sparing) {
            return shareOf(actor, share);
        }

        const afflictions = actor.afflictions;
        let kept = 1;

        for (let i = 0; afflictions && i < afflictions.length; i++) {
            kept *= AFFLICTIONS[afflictions[i].kind]?.[share] ?? 1;
        }

        return kept;
    }

    // Is someone warded against something (a school's spell, an element's blow, an affliction or
    // how it shows): a ward lasting on them that's against it?
    #warded(actor, { school = null, element = null, affliction = null, look = null }) {
        return (actor?.buffs ?? []).some(({ kind, until }) => {
            const ward = until > this.time && SPELLS[kind]?.ward;

            return ward && ((school && ward.schools.includes(school)) || (element && ward.elements.includes(element)) || (affliction && ward.afflictions.includes(affliction)) || (look && ward.looks.includes(look)));
        });
    }

    /**
     * How long until a character can cast a spell again (any spell: the shared cooldown; or one,
     * by its id: the longer of that and its own), as a share of the cooldown (0: ready).
     */
    cooldown(id, spellId = null) {
        const actor = this.actor(id);

        if (!actor) {
            return 0;
        }

        const shared = Math.max(0, Math.min(1, (actor.spellReadyAt - this.time) / SPELL_COOLDOWN));
        const own = spellId && SPELLS[spellId] ? Math.max(0, Math.min(1, ((actor.spellsReadyAt?.[spellId] ?? 0) - this.time) / (SPELLS[spellId].cooldown ?? SPELL_COOLDOWN))) : 0;

        return Math.max(shared, own);
    }

    /**
     * Advance by `ms` (whole steps; the rest carries over). Returns the events that happened
     * (and any from casting since last time).
     */
    advance(ms) {
        this.lag += ms;

        while (this.lag >= STEP_MS) {
            this.lag -= STEP_MS;
            this.#step();
        }

        const events = this.events;

        this.events = [];

        return events;
    }

    /**
     * Can `a` see `b`: on the same map, within SIGHT squares (out in the world at night, only as
     * far as the light where `b` is lets them: light.js sightAt, `this.light`, a player further,
     * light.js playerSight; as far as ever for
     * a creature that sees in the dark, creatures.js `darkSight`, or one given to, `darkSight`
     * (Lunara's gift: core/shrines.js), or of the colossal, towering and aglow), with nothing that blocks sight between their middles (the map's opaque squares:
     * houses and trees, not barrels or a well, outdoors; walls, not tables, indoors)? (`range`: as
     * far as they look, if further than SIGHT: a spell's caster, as far as it reaches. To the
     * colossal: to the nearest of the squares its body stands over, #aimAt)
     */
    canSee(a, b, range = SIGHT) {
        const colossal = Boolean(b.wild?.colossus && b.footprint);
        const to = colossal ? this.#aimAt(b, a.square) : b.square;

        return a.map === b.map && this.#sees(a.map, a.square, to, a.map === this.lightMap && !a.wild?.darkSight && !a.darkSight && !colossal ? range * this.#lightFor(a, to) : range);
    }

    // How far, a share of how far they'd see by day, `a` sees someone at a square by the light
    // there (light.js sightAt): a player further than the rest at night (light.js playerSight)
    #lightFor(a, square) {
        const share = sightAt(this.light, square);

        return a.kind === "player" ? playerSight(share) : share;
    }

    /**
     * Why `a` can't see `b` within `range` (as canSee looks), or null if they can: "range" (on
     * another map, or further off than that by day), "sight" (something that blocks sight between
     * them: a wall, a house, a rock, a tree), or "dark" (within it, nothing between, but further
     * than the light lets them see: light.js sightAt). What a player's told, casting, shooting or
     * throwing at someone (spells.js CAST_FAILURES), rather than "can't see it" for all three.
     */
    whyUnseen(a, b, range = SIGHT) {
        if (this.canSee(a, b, range)) {
            return null;
        }

        const colossal = Boolean(b.wild?.colossus && b.footprint);
        const to = colossal ? this.#aimAt(b, a.square) : b.square;

        if (a.map !== b.map || distanceBetween(a.square, to) > range) {
            return "range";
        }

        return this.#sees(a.map, a.square, to, range) ? "dark" : "sight";
    }

    // Can someone on a map at one square see another square: within `range` (SIGHT), nothing opaque
    // between (along the line between their middles; over what's low, from a raised deck or up at
    // one: an army's camp's walkway over its stakes, overworld.js RAISED)?
    #sees(mapId, from, to, range = SIGHT) {
        this.#work.sights++;

        const distance = distanceBetween(from, to);

        if (distance > range) {
            return false;
        }

        const squares = this.#squares(mapId);

        if (squares.raised && (squares.raised(from[0], from[1]) || squares.raised(to[0], to[1]))) {
            if (!OVER_LOW.has(squares)) {
                OVER_LOW.set(squares, (x, y) => squares.opaque(x, y) && !squares.low(x, y));
            }

            return !this.#between(OVER_LOW.get(squares), from, to, distance);
        }

        return !this.#between(squares.opaque, from, to, distance);
    }

    // Whether `target` is behind what's low from `attacker`: up on a raised deck (overworld.js
    // RAISED: an army's camp's walkway), `attacker` not, something low (LOW: its stakes) between;
    // or the other way about, `target` one hacking at the stakes (its `siege`) hard against them
    // (one of the squares round it low), to be shot at from up there only leaning out over them
    #covered(attacker, target) {
        const squares = this.#squares(target.map);

        if (!squares.raised) {
            return false;
        }

        const up = squares.raised(...target.square);

        if (up === squares.raised(...attacker.square) || !this.#between(squares.low, attacker.square, target.square)) {
            return false;
        }

        const [x, y] = target.square;

        return up || (Boolean(target.siege) && [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => squares.low(x + dx, y + dy))));
    }

    // Whether two points on a map (metres) are too far one over the other for a blow up close
    // between them, or a step (REACH_RISE): only where either's on a raised deck (overworld.js
    // RAISED: an army's camp's walkway, or a stair up to it)
    #apart(mapId, [ax, ay], [bx, by]) {
        const squares = this.#squares(mapId);

        if (!squares.raised || !(squares.raised(Math.floor(ax), Math.floor(ay)) || squares.raised(Math.floor(bx), Math.floor(by)))) {
            return false;
        }

        const map = this.maps[mapId];

        return Math.abs(map.heightAt(ax, ay) - map.heightAt(bx, by)) > REACH_RISE;
    }

    // Is any square `marked` (x, y) on the way between two squares (not counting them)? (Four
    // points a metre along the line: most squares get more than one, asked about once: grid.js
    // crosses)
    #between(marked, from, to, distance = distanceBetween(from, to)) {
        return crosses(marked, from, to, distance);
    }

    /**
     * Can `a` and `b` talk: seeing each other, next to each other or across something in the way
     * (TALK_REACH)?
     */
    canTalk(a, b) {
        return a.map === b.map && this.#talksFrom(a.map, a.square, b.square);
    }

    // Could someone at one square on a map talk to someone at another?
    #talksFrom(mapId, from, to) {
        const distance = distanceBetween(from, to);

        if (distance > TALK_REACH.across || !this.#sees(mapId, from, to)) {
            return false;
        }

        // Next to them, or across something (a blocked square on the way between)
        return distance <= TALK_REACH.near || this.#between(this.#squares(mapId).blocked, from, to, distance);
    }

    // The nearest square (walking) that `actor` could talk to `target` from, free and not taken,
    // or null (none it can get to)
    #talkSpot(actor, target) {
        const squares = this.#squares(actor.map);
        const start = actor.square;
        const seen = new Set([start.join()]);
        const queue = [start];

        for (let k = 0; k < queue.length && k < TALK_SEARCH; k++) {
            const square = queue[k];

            if (this.#talksFrom(actor.map, square, target.square) && (same(square, start) || !this.#occupied(actor.map, square, actor))) {
                return square;
            }

            for (const [dx, dy] of AROUND) {
                const next = [square[0] + dx, square[1] + dy];

                if (!squares.blocked(next[0], next[1]) && !seen.has(next.join())) {
                    seen.add(next.join());
                    queue.push(next);
                }
            }
        }

        return null;
    }

    // A map's squares (grid.js): which can be walked on and seen through
    #squares(mapId) {
        return squaresOf(this.maps[mapId]);
    }

    // The squares other characters on a map stand on (but `actor`'s): any their bodies are over
    // the middle of, or are on. A Set of grid.js squareKey
    #others(mapId, actor) {
        const taken = new Set();

        for (const other of this.actors) {
            if (other !== actor && !other.dead && other.map === mapId) {
                taken.add(squareKey(...other.square));

                for (let sy = Math.floor(other.y - BODY); sy <= Math.floor(other.y + BODY); sy++) {
                    for (let sx = Math.floor(other.x - BODY); sx <= Math.floor(other.x + BODY); sx++) {
                        if (hypot(sx + 0.5 - other.x, sy + 0.5 - other.y) < 2 * BODY) {
                            taken.add(squareKey(sx, sy));
                        }
                    }
                }
            }
        }

        return taken;
    }

    #emit(type, details) {
        this.events.push({ type, time: this.time, ...details });
    }

    #step() {
        // (Timed by its parts, core/probe.js BATTLE_PASSES, where it's stepped within a pass that's
        // being timed, the host's: `from`, gone on with at its end; each character's turn and
        // walking under its kind's name, begun again only when the kind changes from the one
        // before's)
        const from = timing();
        const probed = from !== undefined;
        let part = null;

        for (const name of Object.keys(this.#work)) {
            this.#work[name] = 0;
        }

        this.time += STEP_MS;
        this.#version++;
        probed && timed("battle.muster");
        this.#march();
        this.#mustered();

        if (this.time % TAGS.every < STEP_MS) {
            this.#untag();
        }

        // (Who's held this step, Battle.idling: decided for each as its turn comes, by how the
        // maps stood as the step began, and kept for its walking and its blows)
        const actors = this.actors;
        const idling = Battle.idling;
        const lulled = idling ? this.#stirred() : null;

        if (Battle.mustering) {
            // (Each one's turn begun by what it has, read here: a horse, arms, a creature's way
            // of hovering, a guard up, a boss's fight. The five things called for each, in this
            // order, each began by finding most have none of what it's for)
            for (let a = 0; a < actors.length; a++) {
                const actor = actors[a];

                if (probed) {
                    if (part !== (THINKS[actor.ai] ?? THINKS.other)) {
                        timed((part = THINKS[actor.ai] ?? THINKS.other));
                    }

                    // (And by where it is, for probes that tell the maps apart: the plan's 4-13)
                    placed(actor.map);
                }

                // (One held: no turn, but its next look's time kept; timed with its kind's turns)
                if (idling && this.#idles(actor)) {
                    lulled[a] = 1;
                    this.#lull(actor);

                    continue;
                }

                const wild = actor.wild;

                if (actor.mount) {
                    this.#ride(actor);
                }

                if (actor.arms.length && !actor.dead) {
                    this.#arm(actor);
                }

                if (wild?.hover && !actor.dead) {
                    this.#hover(actor);
                }

                if (actor.onGuard) {
                    this.#offGuard(actor);
                }

                if (wild && (wild.hatch || wild.fight)) {
                    this.#boss(actor);
                }

                this.#think(actor);
            }
        } else {
            for (let a = 0; a < actors.length; a++) {
                const actor = actors[a];

                if (probed) {
                    if (part !== (THINKS[actor.ai] ?? THINKS.other)) {
                        timed((part = THINKS[actor.ai] ?? THINKS.other));
                    }

                    // (And by where it is, for probes that tell the maps apart: the plan's 4-13)
                    placed(actor.map);
                }

                // (One held: no turn, but its next look's time kept; timed with its kind's turns)
                if (idling && this.#idles(actor)) {
                    lulled[a] = 1;
                    this.#lull(actor);

                    continue;
                }

                this.#ride(actor);
                this.#arm(actor);
                this.#hover(actor);
                this.#offGuard(actor);
                this.#boss(actor);
                this.#think(actor);
            }
        }

        for (let a = 0; a < actors.length; a++) {
            const actor = actors[a];
            const held = idling && lulled[a] === 1;

            if (probed) {
                if (part !== (MOVES[actor.ai] ?? MOVES.other)) {
                    timed((part = MOVES[actor.ai] ?? MOVES.other));
                }

                placed(actor.map);

                // (Who's in it, counted as each is come to: no going through everyone again for
                // it. One held is in it, and counted as the rest are, and among the held)
                this.#work[Object.hasOwn(MOVES, actor.ai) ? actor.ai : "other"]++;
                this.#work.fallen += actor.dead ? 1 : 0;
                this.#work.idle += !actor.dead && !actor.path.length && actor.target === null ? 1 : 0;
                this.#work.held += held ? 1 : 0;
            }

            if (!held) {
                this.#move(actor);
            }
        }

        probed && timed("battle.fight");

        for (let a = 0; a < actors.length; a++) {
            probed && placed(actors[a].map);

            if (!idling || lulled[a] === 0) {
                this.#fight(actors[a]);
            }
        }

        // (What follows is no one character's)
        probed && placed(null);
        probed && timed("battle.effects");
        this.#fly();
        this.#burst();
        this.#falling();
        this.#spoil();
        this.#rake();
        this.#ground();
        this.#ail();
        this.#lapse();

        if (probed) {
            this.#counted();
        }

        outer(from);
    }

    // The step's work counted (core/probe.js COUNTERS), as it was tallied while it went (#work):
    // who was in it, by kind, how many of them down and how many standing with nowhere to go as
    // their walking began; and what they did
    #counted() {
        const work = this.#work;

        for (const kind of Object.keys(ACTORS)) {
            count(ACTORS[kind], work[kind]);
        }

        count("battle.actors", this.actors.length);
        count("battle.fallen", work.fallen);
        count("battle.idle", work.idle);
        count("battle.held", work.held);
        count("battle.walkers", work.walkers);
        count("battle.strides", work.strides);
        count("battle.strideStops", work.strideStops);
        count("battle.searches", work.searches);
        count("battle.searchLooks", work.looks);
        count("battle.fightAsks", work.fightAsks);
        count("battle.playerAsks", work.playerAsks);
        count("battle.playerPairs", work.playerPairs);
        count("battle.nears", work.nears);
        count("battle.nearFound", work.nearFound);
        count("battle.sights", work.sights);
        count("battle.meshAsks", work.meshAsks);
        count("battle.meshKept", work.meshKept);
    }

    // --- Standing as they are where no player is (Battle.idling) ---

    /**
     * The maps as the step begins, for who's held in it (#idles), and the step's marks of the
     * held, all unmade. A map is astir, and no one on it held, if it holds a player, standing or
     * fallen, or anyone alive who isn't about its own quiet business there (#homely): a creature
     * of the wild, a follower, a soldier who came in after someone, one of its own soldiers set
     * on someone; or soldiers of two sides posted on it. So no one's held where anyone could
     * fight them, frighten them or be seen by them, and every copy of the world, which has the
     * same characters on the same maps as the step begins, holds the same ones.
     */
    #stirred() {
        const quiet = this.#quiet;
        const actors = this.actors;

        quiet.clear();

        for (let a = 0; a < actors.length; a++) {
            const actor = actors[a];
            const map = actor.map;

            // (Out in the world, or one of the folk about their business, as most indoors are:
            // nothing to note)
            if (map === OUTSIDE || (actor.ai === "routine" && actor.neutral && actor.kind !== "player")) {
                continue;
            }

            if (actor.kind === "player" || (!actor.dead && !this.#homely(actor))) {
                quiet.set(map, false);
            } else if (actor.kind === "soldier" && !actor.dead) {
                // (Soldiers of two sides posted on the one map, which no barracks has: astir.
                // Till #idles asks, a map with soldiers at home on it is noted by their side)
                const side = quiet.get(map);

                if (side === undefined) {
                    quiet.set(map, actor.team);
                } else if (side !== actor.team) {
                    quiet.set(map, false);
                }
            }
        }

        this.#asked = null;

        if (this.#lulled.length < actors.length) {
            this.#lulled = new Uint8Array(actors.length + 64);
        } else {
            this.#lulled.fill(0, 0, actors.length);
        }

        return this.#lulled;
    }

    // Whether someone's where it belongs and about its own business there, in no fight: one of
    // the folk on their rounds or in their seat, or a soldier on the map it was posted on (a
    // barracks' garrison: one that followed someone in is somewhere else than its post, and a
    // follower has a leader), set on no one
    #homely(actor) {
        if (actor.ai === "routine") {
            return Boolean(actor.neutral);
        }

        return actor.kind === "soldier" && actor.ai === "patrol" && actor.map === actor.spawnMap && !actor.leader && actor.target === null && !actor.attack && !actor.order;
    }

    /**
     * Whether a character is held this step (Battle.idling): at home on a map that was quiet as
     * the step began (#stirred) and is no dungeon's, with nothing of its own to see to. One with
     * something to see to takes its turn as ever, though its map is quiet: fallen (it's up again
     * in its turn), afraid (calm again in its turn), ailing, set on by someone, in the middle of
     * a blow or a spell, its weapon out or on its way in or out, a healer or a caster, one in a
     * line of battle.
     */
    #idles(actor) {
        const map = actor.map;

        if (map === OUTSIDE || actor.dead || !this.#homely(actor)) {
            return false;
        }

        // (A building's folk come one after another in the roster: the last map asked about is
        // most often this one's)
        if (map !== this.#asked) {
            let quiet = this.#quiet.get(map);

            if (quiet !== true && quiet !== false) {
                quiet = !this.maps[map]?.dungeon;
                this.#quiet.set(map, quiet);
            }

            this.#asked = map;
            this.#askedQuiet = quiet;
        }

        return this.#askedQuiet && (actor.afraid ?? null) === null && actor.afflictions.length === 0 && !actor.casting && !actor.attack && !actor.armed && !actor.drawing && !actor.mount && !actor.onGuard && !actor.formation && !actor.heals && !actor.casts && !this.#chasers.has(actor.id);
    }

    // One held, in the turn it doesn't take: all that's kept up of it is when it next looks about
    // (the folk's look for danger, a soldier's for an enemy), put on to its own step of the next
    // few as a look that found no one puts it, and none made. So a room's folk and a barracks'
    // garrison don't all look in the step someone comes in, their looks' times all long past: each
    // looks in the step it would have, and a garrison at its posts is in every way as it was
    // when it was stepped unseen. And when one of the folk next rests, put off a moment of its
    // own as a rest come due with no one to see it is (#rest), so a room's folk don't all begin
    // one in the step someone comes in, but one after another as they did (the owner's ruling
    // of 14 November 2026)
    #lull(actor) {
        if (actor.ai === "routine") {
            if (this.time >= (actor.lookAt ?? 0)) {
                actor.lookAt = this.#nextStep(actor, FLEE.look);
            }

            if (this.time >= actor.restAt && ROLES[actor.role]?.rests) {
                actor.restAt = this.time + REST_WHEN_SEEN_MS[0] + actor.chance.next() * (REST_WHEN_SEEN_MS[1] - REST_WHEN_SEEN_MS[0]);
            }
        } else if (this.time >= actor.rethinkAt) {
            actor.rethinkAt = this.#nextStep(actor);
        }
    }

    // --- Drawing weapons and putting them away ---

    /**
     * Draw its weapon for a fight (an enemy in sight or after it, or told to fight one), or put it
     * away a while after one (SHEATHE_AFTER_MS), not in the middle of an attack.
     */
    #arm(actor) {
        if (!actor.arms.length || actor.dead) {
            return;
        }

        if (actor.drawing && this.time >= actor.drawing.until) {
            actor.armed = actor.drawing.on;
            actor.drawing = null;
        }

        // (Set on no one, no one after it as the step began, and in no fight when it last asked:
        // asked again only in its own step, four times a second, RETHINK_MS; between, its weapon
        // neither drawn nor put away)
        if (actor.target === null && !actor.attack && actor.order?.type !== "engage" && actor.foughtAt < this.time - STEP_MS && !this.#chasers.has(actor.id) && !this.#ownStep(actor)) {
            return;
        }

        if (this.#inFight(actor)) {
            actor.foughtAt = this.time;

            if (!actor.armed && !actor.drawing?.on) {
                this.#draw(actor, true);
            }
        } else if (actor.armed && !actor.drawing && !actor.attack && this.time - actor.foughtAt >= SHEATHE_AFTER_MS) {
            this.#draw(actor, false);
        }
    }

    // Whether this step is a character's own of every `every` ms's (turnOf)
    #ownStep(actor, every = RETHINK_MS) {
        const steps = every / STEP_MS;

        return Math.floor(this.time / STEP_MS) % steps === turnOf(actor.id, steps);
    }

    // When a character's own step of every `every` ms's next comes round (ms): after this one
    #nextStep(actor, every = RETHINK_MS) {
        const steps = every / STEP_MS;
        const step = Math.floor(this.time / STEP_MS);
        const wait = (turnOf(actor.id, steps) - (step % steps) + steps) % steps;

        return (step + (wait || steps)) * STEP_MS;
    }

    // When a character's own step of every `every` ms's last came round (ms): this one, or the
    // last before it
    #lastStep(actor, every = RETHINK_MS) {
        const steps = every / STEP_MS;
        const step = Math.floor(this.time / STEP_MS);

        return (step - (((step % steps) - turnOf(actor.id, steps) + steps) % steps)) * STEP_MS;
    }

    // Start drawing its weapon (`on`), or putting it away (it can't be used meanwhile)
    #draw(actor, on) {
        actor.armed = false;
        actor.drawing = { on, until: this.time + (on ? DRAW_MS : SHEATHE_MS) };
        this.#emit("draw", { id: actor.id, on });
    }

    /**
     * Is a character in a fight: attacking or told to fight, or an enemy on its map that it can
     * see, or that's after it (chasing it, attacking it, or told to fight it)?
     */
    #inFight(actor) {
        const from = inner("battle.search");
        const fighting = this.#fighting(actor);

        outer(from);

        return fighting;
    }

    // (#inFight's answer)
    #fighting(actor) {
        this.#work.fightAsks++;

        if (actor.attack || actor.order?.type === "engage") {
            return true;
        }

        // (After the colossal, its body in sight as far as it reaches: however far off where it
        // stands. A siege engine the same, whoever it's after: its crew watch for them)
        const sought = actor.target === null ? null : this.actor(actor.target);

        if (sought && (sought.wild?.colossus || actor.engine) && !sought.dead && this.hostile(sought, actor) && this.canSee(actor, sought, Math.max(SIGHT, longestReach(actor.arms)))) {
            return true;
        }

        // (One that sees further than most, its own `sight` (the Stone Golem), whoever it's after in
        // sight as far as it sees: its boulders reach them)
        if (sought && actor.wild?.sight > SIGHT && !sought.dead && this.hostile(sought, actor) && this.canSee(actor, sought, actor.wild.sight)) {
            return true;
        }

        // (Whoever it's set on, near and in sight: one of those the look round below would come
        // to, and say the same of, asked first. Most who are in a fight are set on someone)
        if (sought && !sought.dead && sought.map === actor.map && this.#near(actor, sought, SIGHT) && this.hostile(sought, actor) && this.canSee(actor, sought)) {
            return true;
        }

        const id = actor.id;
        const chasers = this.#chasers.get(id);

        // (Whoever was after it as the step began, and is still, #chasers: no looking round for
        // them, and nothing in the way asked about)
        if (chasers) {
            for (let i = 0; i < chasers.length; i++) {
                const other = this.actor(chasers[i]);

                if (other && !other.dead && other.map === actor.map && (other.target === id || other.attack?.target === id || (other.order?.type === "engage" && other.order.target === id)) && this.hostile(other, actor)) {
                    return true;
                }
            }
        }

        // (Then those near. The cheap checks first: whether it's after it, or near enough to be
        // seen, before how their peoples stand, and only then whether anything's in the way)
        const count = this.#nearSquare(actor, SIGHT);
        const near = this.#found;

        for (let i = 0; i < count; i++) {
            const other = this.actors[near[i]];

            if (other.dead || other.map !== actor.map) {
                continue;
            }

            const chasing = other.target === id || other.attack?.target === id || (other.order?.type === "engage" && other.order.target === id);

            if ((chasing || this.#near(actor, other, SIGHT)) && this.hostile(other, actor) && (chasing || this.canSee(actor, other))) {
                return true;
            }
        }

        return false;
    }

    // --- Deciding what to do ---

    #think(actor) {
        // (Only standing there, a mind of its own none: one in a forecast's battle, fork; something
        // set out in a boss's arena to be broken, creatures.js `object`)
        if (actor.still || actor.wild?.object) {
            return;
        }

        if (actor.lock) {
            this.#keepLock(actor);
        }

        if (actor.dead) {
            // (Knocked down: up sooner with its leader standing by it, and up where it fell)
            if (actor.downed) {
                const leader = actor.leader ? this.actor(actor.leader) : null;

                if (leader && !leader.dead && leader.map === actor.map && distanceBetween(leader.square, actor.square) <= FOLLOW.near) {
                    actor.respawnAt = Math.min(actor.respawnAt, this.time + Math.round(DOWNED.near * (actor.rises || 1)));
                }

                if (this.time >= actor.respawnAt) {
                    this.#rise(actor);
                }
            } else if (this.time >= actor.respawnAt) {
                this.#respawn(actor);
            }

            return;
        }

        // (Lurking overhead: only watching for whoever comes beneath it)
        if (actor.lurking) {
            this.#lurk(actor);

            return;
        }

        // (Hidden in cover, or glimpsed there, or lying in wait in plain sight (an ambush's bait,
        // its lure), waiting to spring an ambush: only keeping still till it does, the one in
        // sight watching whoever's coming, core/ambush.js, the host's #ambushesAbout)
        if (actor.hidden || actor.lying) {
            actor.path = [];

            const coming = actor.lying ? this.#nearestEnemy(actor, () => true, SIGHT * 2) : null;

            if (coming) {
                actor.facing = atan2(coming.x - actor.x, coming.y - actor.y);
            }

            return;
        }

        // (The colossal: never staggered or stunned, too vast)
        if ((!actor.wild?.colossus && (this.time < actor.staggeredUntil || this.time < actor.stunnedUntil)) || actor.attack || actor.casting) {
            return;
        }

        // (The colossal: its own way: #colossus)
        if (actor.ai === "colossus") {
            this.#colossus(actor);

            return;
        }

        // (A section of a palisade, or a hell rift's tear or altar: it only stands)
        if (STANDS.has(actor.kind)) {
            return;
        }

        // (A fortification: it only shoots)
        if (actor.ai === "fort") {
            this.#hold(actor);

            return;
        }

        // Talking: facing whoever it's talking to (sitting, just the way it sits), nothing else
        // (once it's stopped where it was going)
        const partner = actor.talkingTo === null ? null : this.actor(actor.talkingTo);

        if (partner && !partner.dead && partner.map === actor.map && (actor.kind === "soldier" || (actor.neutral && actor.ai === "wild")) && !this.#nearestSeen(actor)) {
            // (A soldier on its rounds stops to talk, while there's no enemy about; and one of the
            // wild's that's no one's enemy yet: hungry bandits, core/director.js STRANGERS)
            actor.path = [];
            actor.facing = atan2(partner.x - actor.x, partner.y - actor.y);

            return;
        }

        if (partner && !partner.dead && partner.map === actor.map && actor.ai !== "patrol") {
            const face = () => (actor.facing = atan2(partner.x - actor.x, partner.y - actor.y));

            // The folk stop going about their business; the player just turns to them, standing
            if (actor.ai === "routine") {
                actor.path = [];

                if (!actor.routine.seated) {
                    face();
                }

                return;
            }

            if (!actor.path.length && !actor.order) {
                face();
            }
        }

        // (Whoever it was after gone unseen: lost)
        const chased = actor.target === null ? null : this.actor(actor.target);

        if (chased && !this.#noticed(actor, chased)) {
            Object.assign(actor, { target: null, path: [], pathGoal: null });
        }

        // (Frightened: running, and nothing else)
        const fear = actor.kind === "player" ? null : Battle.sparing ? this.#feared(actor) : actor.afflictions.find(({ kind }) => AFFLICTIONS[kind]?.flee);

        if (fear) {
            this.#flee(actor, fear);

            return;
        }

        if (actor.ai === "patrol") {
            if (actor.formation) {
                this.#keepRank(actor);
            }

            this.#patrol(actor);
        } else if (actor.ai === "wild") {
            this.#wild(actor);
        } else if (actor.ai === "follow") {
            this.#follow(actor);
        } else if (actor.ai === "routine") {
            this.#routine(actor);
        } else {
            this.#obey(actor);
        }
    }

    // The first of what ails someone that has them run (afflictions.js `flee`), as `find` gives
    // it, or null: gone through by place, no function made to ask each (everyone's asked every step)
    #feared(actor) {
        const afflictions = actor.afflictions;

        for (let i = 0; i < afflictions.length; i++) {
            if (AFFLICTIONS[afflictions[i].kind]?.flee) {
                return afflictions[i];
            }
        }

        return null;
    }

    // #routine's own function for a wait, as it made one for every call (Battle.sparing false):
    // made here, so that #routine itself keeps nothing for it when it makes none
    #betweenOf(actor) {
        return ([least, most]) => least + actor.chance.next() * (most - least);
    }

    // The danger one of the folk sees, looked for as it was (Battle.sparing false): the two
    // functions made for the look, here and not in #afraid, which then keeps nothing for them
    #dangerTo(actor) {
        return this.#nearestEnemy(actor, (other) => this.canSee(actor, other), FLEE.sight, (other) => this.#frightens(other, actor));
    }

    // Whether any player sees one of the folk (#rest), and the first player one sees (#beckon),
    // every player gone through as they were: apart from those two, which keep nothing for
    // these functions when the players near are asked of the index
    #seenByAny(actor) {
        return this.#heroes.some((other) => {
            this.#work.playerPairs++;

            return !other.dead && this.canSee(other, actor);
        });
    }

    #firstSeen(actor) {
        return this.#heroes.find((other) => {
            this.#work.playerPairs++;

            return !other.dead && this.canSee(actor, other);
        });
    }

    // A wait of the folk's, rolled between the least and the most of it (ms) with their own dice
    #waitOf(actor, range) {
        return range[0] + actor.chance.next() * (range[1] - range[0]);
    }

    /**
     * The folk going about their business (actor.routine): seated ({ seated: true, act, every:
     * [ms, ms] }), doing its act (a toast) every so often; or going from stop to stop ({ stops:
     * [{ square, facing, act, group }], wait: [ms, ms], order: "cycle" or "alternate", pace }),
     * each in turn or (alternating) one of another group at random, waiting at each, facing its
     * way, and doing its act there (an "act" event: { id, act }); at their own speed, or `pace`
     * (m/s: running for a door, core/townsfolk.js SHELTER).
     */
    #routine(actor) {
        const routine = actor.routine;
        // (As it was, a function made for every one of the folk every step; #waitOf, none)
        const between = Battle.sparing ? null : this.#betweenOf(actor);

        // (Danger near: running from it, or standing their ground)
        if (this.#afraid(actor)) {
            return;
        }

        actor.walkPace = routine.pace ?? actor.speed;

        // (One that sits, up and away from its seat: back to it, as near as there's a way (its seat
        // in a booth, or at a table), and sitting down in it the way it sat)
        if (routine.seated && actor.reseat) {
            if (!actor.path.length && ringsApart(actor.square, actor.spawn) <= 1) {
                Object.assign(actor, { reseat: false, facing: actor.post, x: actor.spawn[0] + 0.5, y: actor.spawn[1] + 0.5, square: [...actor.spawn], pathGoal: null });
                this.#moved(actor);
            } else if (!actor.path.length && this.time - (actor.lastPathAt ?? -Infinity) >= REPATH_MS) {
                this.#pathTo(actor, actor.spawn);
            }

            return;
        }

        if (routine.seated) {
            if (routine.act && this.time >= actor.waitUntil) {
                // (Not straight away: a while after sitting down)
                if (actor.waitUntil > 0) {
                    this.#emit("act", { id: actor.id, act: routine.act });
                }

                actor.waitUntil = this.time + (between ? between(routine.every) : this.#waitOf(actor, routine.every));
            }

            this.#rest(actor);

            return;
        }

        const stop = routine.stops[actor.stop];
        const idle = !actor.path.length;

        if (this.#beckon(actor, idle) || !idle) {
            return;
        }

        // There: on its square, or next to it with someone standing on it
        const there = this.#at(actor, stop.square) || (distanceBetween(actor.square, stop.square) <= 1 && this.#occupied(actor.map, stop.square, actor));

        if (there && !actor.arrived) {
            actor.arrived = true;
            actor.facing = stop.facing;
            actor.waitUntil = this.time + (between ? between(stop.wait ?? routine.wait) : this.#waitOf(actor, stop.wait ?? routine.wait));

            if (stop.act) {
                this.#emit("act", { id: actor.id, act: stop.act });
                actor.restAt = Math.max(actor.restAt, this.time + REST_AFTER_ACT_MS);
            }

            return;
        }

        // Waiting here, resting now and then while seen (and not going on until it's done)
        if (there && (this.#rest(actor) || this.time < actor.restingUntil)) {
            return;
        }

        // Done here (or can't get there for a long while): on to the next (its way asked for
        // below, the next step, if this step's found all it finds: ROUTINE_WAYS)
        if ((there && this.time >= actor.waitUntil) || (!actor.arrived && this.time - actor.stopSince > ROUTINE_GIVE_UP_MS)) {
            actor.stop = this.#nextStop(actor);
            actor.arrived = false;
            actor.stopSince = this.time;

            if (this.#routineWay()) {
                this.#pathTo(actor, routine.stops[actor.stop].square);
            }

            return;
        }

        if (!there && (!same(actor.pathGoal, stop.square) || this.time - actor.lastPathAt >= REPATH_MS) && this.#routineWay()) {
            this.#pathTo(actor, stop.square);
        }
    }

    // Whether another of the folk's ways is found this step (ROUTINE_WAYS a step): counted if so
    #routineWay() {
        if (this.#routineWays.at !== this.time) {
            this.#routineWays = { at: this.time, found: 0 };
        }

        if (this.#routineWays.found >= ROUTINE_WAYS) {
            return false;
        }

        this.#routineWays.found += 1;

        return true;
    }

    /**
     * One of the folk in danger (FLEE): the nearest they can see who frightens them (#frightens),
     * looked for every so often. They run from them (`hop` squares at a time, away from them, or
     * as near that way as there's room), or, those whose part is to fight (roles.js `fights`),
     * stand their ground, facing them; until they've seen no one to fear for a while, and then go
     * back to what they were doing (one that sits, back to its seat). Whether they're afraid.
     */
    #afraid(actor) {
        if (this.time >= (actor.lookAt ?? 0)) {
            // (Again in its own step of the next FLEE.look: not all the folk in the same one)
            actor.lookAt = this.#nextStep(actor, FLEE.look);

            let danger = null;

            // (With no one on its map but the neutral, none of whom frightens, there's no one
            // to find and no one's looked for: Battle.counting)
            if (!Battle.counting || !this.#folkOnly(actor.map)) {
                if (Battle.sparing) {
                    this.#seer = actor;
                    danger = this.#nearestEnemy(actor, this.#seesOne, FLEE.sight, this.#frightensOne);
                    this.#seer = null;
                } else {
                    danger = this.#dangerTo(actor);
                }
            }

            if (danger) {
                Object.assign(actor, { afraid: danger.id, calmAt: this.time + FLEE.calm });
            }
        }

        if (actor.afraid === null || actor.afraid === undefined) {
            return false;
        }

        // Calm again: back to what they were doing, where they were going (or sat)
        if (this.time >= (actor.calmAt ?? 0)) {
            Object.assign(actor, { afraid: null, path: [], pathGoal: null, arrived: false, stopSince: this.time, waitUntil: 0, reseat: Boolean(actor.routine.seated) });

            return false;
        }

        const from = this.actor(actor.afraid);
        const there = from && !from.dead && from.map === actor.map;

        if (Battle.sparing) {
            actor.restingUntil = 0;
            actor.beckoningUntil = 0;
        } else {
            Object.assign(actor, { restingUntil: 0, beckoningUntil: 0 });
        }

        // (One whose part is to fight: where it is, facing it)
        if (ROLES[actor.role]?.fights) {
            actor.path = [];

            if (there) {
                actor.facing = atan2(from.x - actor.x, from.y - actor.y);
            }

            return true;
        }

        actor.walkPace = FLEE.pace;
        actor.reseat = Boolean(actor.routine.seated);

        if (actor.path.length) {
            return true;
        }

        // (Away from them, or as near that way as there's room to run: else cowering where they are)
        const away = there ? atan2(actor.y - from.y, actor.x - from.x) : actor.chance.next() * Math.PI * 2;
        const jitter = (actor.chance.next() - 0.5) * 0.8;

        for (const turn of Battle.sparing ? FLEE_TURNS : [0, 0.9, -0.9, 1.8, -1.8]) {
            const angle = away + turn + jitter;
            const goal = [Math.floor(actor.x + cos(angle) * FLEE.hop), Math.floor(actor.y + sin(angle) * FLEE.hop)];

            try {
                this.#pathTo(actor, nearestFree(this.#squares(actor.map), goal, { within: 3 }));
            } catch {
                continue;
            }

            if (actor.path.length) {
                break;
            }
        }

        return true;
    }

    // Whether one of the folk is afraid of someone (FLEE): anyone fighting (set on someone still
    // standing); a creature of the wild that's out for blood (aggressive, or a menace to all), not
    // one following anyone; or whoever the folk's people (`side`) would fight, as the war has it:
    // a soldier of an enemy's, a player at war with them (unless they pass for one of them). Not
    // one of the folk, a wagon or a fortification standing there
    #frightens(other, folk) {
        if (other === folk || other.neutral || other.dead) {
            return false;
        }

        const set = other.target === null || other.target === undefined ? null : this.actor(other.target);

        if (set && !set.dead) {
            return true;
        }

        if (other.kind === "fort") {
            return false;
        }

        if (other.wild) {
            return !other.leader && Boolean(other.wild.menace || other.wild.temper === "aggressive");
        }

        if (!folk.side || other.team === folk.side) {
            return false;
        }

        // (As one of their own people's soldiers would see them)
        const as = { id: folk.id, kind: "soldier", team: folk.side, map: folk.map, foes: {}, spared: {} };

        return !this.passes(other, as) && (this.relations ? this.relations(as, other) : true);
    }

    /**
     * One of the folk whose role beckons (a courtesan) turns to the player and beckons them over
     * (an "act" event: { id, act: "beckon", target }) when they come into its sight, once it's
     * standing still (`idle`), and hasn't since they were last out of it for a while
     * (BECKON.again): returns whether it's beckoning.
     */
    #beckon(actor, idle) {
        if (!ROLES[actor.role]?.beckons) {
            return false;
        }

        // (Among the players only, #heroes: not everyone asked whether they're one; and of those
        // only the ones the index has near enough to see, in the same order, #heroesNear)
        let player = null;

        if (this.#heroesIndexed()) {
            const count = this.#heroesNearSquare(actor, SIGHT);
            const near = this.#nearHeroes;

            this.#heroAsking = true;

            for (let i = 0; i < count && !player; i++) {
                const other = this.actors[near[i]];

                this.#work.playerPairs++;

                if (!other.dead && this.canSee(actor, other)) {
                    player = other;
                }
            }

            this.#heroAsking = false;
        } else {
            player = this.#firstSeen(actor);
        }

        if (player) {
            // Back in sight after a while out of it
            if (this.time - actor.sawPlayerAt > BECKON.again) {
                actor.beckoned = false;
            }

            actor.sawPlayerAt = this.time;

            if (idle && !actor.beckoned && this.time >= actor.restingUntil) {
                actor.beckoned = true;
                actor.facing = atan2(player.x - actor.x, player.y - actor.y);
                actor.restingUntil = actor.beckoningUntil = this.time + BECKON.duration * 1000;
                actor.restAt = actor.restingUntil + REST_EVERY[0] + actor.chance.next() * (REST_EVERY[1] - REST_EVERY[0]);
                this.#emit("act", { id: actor.id, act: "beckon", target: player.id });
            }
        }

        return this.time < actor.beckoningUntil;
    }

    /**
     * One of the folk rests (one of its role's rests, never the same twice running) if it's time
     * to and the player can see it: returns whether it started one. Unseen, it waits a moment
     * after it's first seen again.
     */
    #rest(actor) {
        const rests = ROLES[actor.role]?.rests;

        if (!rests || this.time < actor.restAt) {
            return false;
        }

        let seen = false;

        if (this.#heroesIndexed()) {
            const count = this.#heroesNearSquare(actor, SIGHT);
            const near = this.#nearHeroes;

            this.#heroAsking = true;

            for (let i = 0; i < count && !seen; i++) {
                const other = this.actors[near[i]];

                this.#work.playerPairs++;
                seen = !other.dead && this.canSee(other, actor);
            }

            this.#heroAsking = false;
        } else {
            seen = this.#seenByAny(actor);
        }

        if (!seen) {
            actor.restAt = this.time + REST_WHEN_SEEN_MS[0] + actor.chance.next() * (REST_WHEN_SEEN_MS[1] - REST_WHEN_SEEN_MS[0]);

            return false;
        }

        const rest = actor.restVariety.next("rest", rests.length);

        actor.restingUntil = this.time + rests[rest].duration * 1000;
        actor.restAt = actor.restingUntil + REST_EVERY[0] + actor.chance.next() * (REST_EVERY[1] - REST_EVERY[0]);
        this.#emit("rest", { id: actor.id, role: actor.role, rest });

        return true;
    }

    // The stop after this one: the next in turn, or one of another group at random
    #nextStop(actor) {
        const { stops, order = "cycle" } = actor.routine;

        if (order === "alternate") {
            const others = stops.map((stop, k) => k).filter((k) => stops[k].group !== stops[actor.stop].group);

            return others[Math.floor(actor.chance.next() * others.length)] ?? actor.stop;
        }

        return (actor.stop + 1) % stops.length;
    }

    // The player: follow orders, and attack whatever is within reach when standing still
    #obey(actor) {
        const order = actor.order;

        actor.walkPace = actor.speed;

        // (An Action Bar blow: struck as soon as its target's in reach and it can be, its weapon
        // drawn and ready, wherever they're going kept, the swing holding them a moment; out of
        // reach, waited on till `until`, if it's to be; given up once that's past, or they're out
        // of reach of one not waited on, or it's fallen or no enemy of theirs, and told (unstruck):
        // strike)
        if (actor.striking) {
            const { target: id, until, tag } = actor.striking;
            const target = this.actor(id);
            const gone = !target || target.dead || !this.hostile(actor, target);

            if (!gone && this.#reachable(actor, target)) {
                this.#attack(actor, target);

                if (actor.attack) {
                    actor.striking = null;

                    return;
                }
            } else if (gone || until === null || this.time >= until) {
                actor.striking = null;
                this.#emit("unstruck", { id: actor.id, target: id, tag });
            }
        }

        if (order?.type === "enter") {
            const link = this.links.find(({ id }) => id === order.link);

            if (link && this.#goThrough(actor, link)) {
                return;
            }

            actor.order = null;
        }

        if (order?.type === "move") {
            if (actor.path.length) {
                return;
            }

            // (Its way waiting for ground and tiles to be made: looked for again every REPATH_MS,
            // none of its legs spent: farWaits)
            if (actor.awaits !== undefined) {
                if (this.time - actor.lastPathAt >= REPATH_MS) {
                    this.#pathTo(actor, order.to);
                }

                if (actor.path.length || actor.awaits !== undefined) {
                    return;
                }
            }

            // (A way found only part of the way, as far as could be looked at once: on from where
            // it got to, a few times, as long as there's further to go from there)
            const left = hypot(order.to[0] + 0.5 - actor.x, order.to[1] + 0.5 - actor.y);

            if (left > MOVE_ON && (order.legs ?? 0) < MOVE_LEGS) {
                order.legs = (order.legs ?? 0) + 1;
                this.#pathTo(actor, order.to);

                if (actor.path.length) {
                    return;
                }
            }

            // (A leg of an "ahead" order's way walked: on along the rest of it, AHEAD_LEG)
            if (order.ahead) {
                this.command(actor.id, { type: "ahead", facing: order.ahead.facing, reach: order.ahead.left, run: order.run });

                if (actor.path.length) {
                    return;
                }
            }

            actor.order = null;
        }

        if (order?.type === "approach") {
            const target = this.actor(order.target);

            if (!target || target.dead || target.map !== actor.map) {
                actor.order = null;
            } else if (this.canTalk(actor, target)) {
                // There: stop, facing them
                actor.order = null;
                actor.path = [];
                actor.facing = atan2(target.x - actor.x, target.y - actor.y);
                this.#emit("arrived", { id: actor.id, target: target.id });

                return;
            } else {
                // To the nearest place to talk to them from (again when they've moved, or now and
                // then if stuck)
                const idle = !actor.path.length;

                if (!same(order.from ?? null, target.square) || (idle && this.time - actor.lastPathAt >= REPATH_MS)) {
                    const spot = this.#talkSpot(actor, target);

                    order.from = [...target.square];

                    if (!spot) {
                        actor.order = null;
                    } else if (!same(spot, actor.square)) {
                        this.#pathTo(actor, spot);
                    }
                }

                return;
            }
        }

        if (order?.type === "engage") {
            const target = this.actor(order.target);

            if (!target || target.dead || !this.hostile(actor, target)) {
                actor.order = null;
            } else if (target.map !== actor.map) {
                // Gone through a door or up the stairs from here: after them, the same way
                const trail = target.crossed;
                const link = trail?.from === actor.map ? this.links.find(({ id }) => id === trail.link) : null;

                if (link && this.#goThrough(actor, link)) {
                    return;
                }

                actor.order = null;
            } else if (order.stand) {
                // (Set on it where they stand: struck at while it's in reach, not gone after; out
                // of reach, whoever is in reach struck at, as standing)
                actor.path = [];

                if (this.#reachable(actor, target)) {
                    this.#attack(actor, target);

                    return;
                }
            } else {
                this.#pursue(actor, target);

                return;
            }
        }

        // (Unseen, they strike only on purpose: told to engage it)
        if (!actor.path.length && !this.buffOf(actor, "invisibility")) {
            // (Locked on one in reach: it, not whoever's nearest. Not a creature that's leaving
            // everyone be: only on purpose, told to engage it or locked on it)
            const locked = actor.lock ? this.actor(actor.lock) : null;
            // (Whoever's nearest: looked for no further off than their weapon reaches)
            const target = locked && locked.map === actor.map && this.#reachable(actor, locked) ? locked : this.#nearestEnemy(actor, (enemy) => this.#reachable(actor, enemy) && !(enemy.wild?.temper === "defensive" && enemy.target === null), longestReach(actor.arms) + 1, null, true);

            if (target) {
                this.#attack(actor, target);
            }
        }
    }

    // A player locked on an enemy (their `lock`), let go of it once it's fallen, or no enemy of
    // theirs now, or LOCK_REACH off; or somewhere else (through a door, up the stairs), unless
    // they're going after it; or once they've fallen themselves
    #keepLock(actor) {
        const target = this.actor(actor.lock);
        const after = actor.order?.type === "engage" && actor.order.target === actor.lock;

        if (actor.dead || !target || target.dead || !this.hostile(actor, target) || (target.map === actor.map ? hypot(target.x - actor.x, target.y - actor.y) >= LOCK_REACH : !after)) {
            actor.lock = null;
        }
    }

    // An enemy: patrol, chase what it sees, or what one of its own it can see is fighting (the
    // alarm raised: #alarmed), through doors and up stairs if they went through just after it saw
    // them; attack what it catches
    #patrol(actor) {
        // (A healer: whoever of its own's the most hurt in reach healed first; a follower waiting
        // where it was told, its leader before anyone)
        if (actor.heals && this.#mend(actor, actor.leader ? this.actor(actor.leader) : null)) {
            return;
        }

        // (One of a broken line: running for its place, set on no one)
        const broken = Boolean(actor.formation && this.formations[actor.formation.id]?.broken);

        if (broken && actor.target !== null) {
            Object.assign(actor, { target: null, path: [], pathGoal: null });
        }

        // (One in a formation: set on whoever it's set on, or no one, a while before looking again,
        // unless whoever it's set on is gone; one in none: looking every step while it's set on
        // someone, and set on no one only as often, RETHINK_MS, in its own step (and at once when
        // whoever it was on is lost: `rethinkAt` is only put off by a look that found no one);
        // anyone: a player near before anyone else, as many as can be on them)
        const thinking = this.time >= actor.rethinkAt || (!actor.formation && actor.target !== null);
        let seen = null;

        // (Sent to hack down a section of a palisade, its `siege`: at it, unless an enemy's on it up
        // close (SIEGE_GUARD) where it can be struck: not one up on the walkway over it, shooting
        // down at it, out of its reach)
        const siege = broken || !actor.siege ? null : this.actor(actor.siege);

        if (siege && !siege.dead && siege.map === actor.map) {
            seen = this.#nearestSeen(actor, (enemy) => distanceBetween(actor.square, enemy.square) <= SIEGE_GUARD && !this.#apart(actor.map, [actor.x, actor.y], [enemy.x, enemy.y]) && this.#roomOn(actor, enemy)) ?? siege;
        }

        if (!broken && !seen && !thinking && actor.target !== null) {
            const kept = this.actor(actor.target);

            seen = kept && !kept.dead && kept.map === actor.map ? kept : null;
        }

        // (A follower waiting, holding fire: only those after it: core/host.js #orderUnit "hold")
        if (!broken && !seen && actor.holdFire) {
            seen = this.#nearestSeen(actor, (enemy) => enemy.target === actor.id || enemy.attack?.target === actor.id);
        } else if (!broken && !seen && (thinking || actor.target !== null)) {
            // (Whom its enmity has it go for, room or no on the one it's on already; else a player
            // near before anyone, as ever: ENMITY. One in a line of battle: the one it's on, or
            // another it's set on harder, else the nearest, `hold`; with none within its leash,
            // one fighting one of its own within its formation's `hold` of its place, helping its
            // neighbour. One sent at those of certain roles, its formation's `seek`: only at them,
            // or at one who's struck it)
            const { seek = null, hold: lap = 0 } = actor.formation ? (this.formations[actor.formation.id] ?? {}) : {};
            const sought = (enemy) => !seek || seek.includes(enemy.formation?.role) || (actor.struckBy?.[enemy.id] ?? -Infinity) > this.time;
            const room = (enemy) => this.#leashed(actor, enemy) && this.#roomOn(actor, enemy) && sought(enemy);
            const helps = (enemy) => offRound(actor.patrol, enemy.square) <= lap && this.#roomOn(actor, enemy) && this.actor(enemy.target)?.team === actor.team;

            seen =
                this.#chosen(actor, (enemy) => this.#leashed(actor, enemy) && (enemy.id === actor.target || this.#roomOn(actor, enemy)) && sought(enemy), { hold: Boolean(actor.formation) }) ??
                this.#seeded(actor, (seek ? null : this.#drawnTo(actor)) ?? this.#nearestSeen(actor, room) ?? (seek ? null : (this.#alarmed(actor) ?? (lap > 0 ? this.#nearestSeen(actor, helps) : null))));

            // (Again in its own step of the next RETHINK_MS: #nextStep)
            if (actor.formation || (!seen && actor.target === null)) {
                actor.rethinkAt = this.#nextStep(actor);
            }
        } else if (!broken && !seen && !actor.formation) {
            // (Between its looks round: a player come into sight all the same, in the step they
            // do, as far off as it sees)
            seen = this.#seeded(actor, this.#drawnTo(actor) ?? (this.#sightOf(actor) > SIGHT ? this.#playerSeen(actor, (enemy) => this.#leashed(actor, enemy) && this.#roomOn(actor, enemy)) : null));
        }

        const chased = actor.target === null ? null : this.actor(actor.target);
        const trail = chased?.crossed;
        const following = chased && !chased.dead && chased.map !== actor.map && trail && trail.from === actor.map && trail.time - actor.lastSeen <= GIVE_UP_MS;

        if (following) {
            const link = this.links.find(({ id }) => id === trail.link);

            // After them, keeping the chase alive until it's through
            actor.lastSeen = this.time;
            actor.walkPace = actor.chaseSpeed;

            if (this.#goThrough(actor, link)) {
                return;
            }
        }

        if (seen) {
            // (Newly set on a player: one more of their enemies on them)
            if (seen.kind === "player" && actor.target !== seen.id) {
                this.#onPlayer(seen)[this.#shoots(actor) ? "ranged" : "melee"]++;
            }

            actor.target = seen.id;
            actor.lastSeen = this.time;
        } else if (actor.target !== null && (this.time - actor.lastSeen > GIVE_UP_MS || !this.#leashed(actor, this.actor(actor.target)))) {
            actor.target = null;
            actor.path = [];
            actor.pathGoal = null;
        }

        const target = actor.target === null ? null : this.actor(actor.target);

        if (target && !target.dead && target.map === actor.map) {
            // (A caster: a spell at them, if one's ready and they're in its reach)
            if (actor.casts && this.#castAt(actor, target)) {
                return;
            }

            actor.walkPace = actor.chaseSpeed;
            this.#pursue(actor, target);

            return;
        }

        if (target && !target.dead) {
            // Gone where it can't follow: wait a while in case they come back
            return;
        }

        actor.target = null;

        // (One in a formation, well away from its place in it, its line broken or charging:
        // hurrying back to it, or running with it)
        const charging = Boolean(actor.formation && this.formations[actor.formation.id]?.charge);

        actor.walkPace = broken || charging || (actor.formation && actor.map === actor.spawnMap && distanceBetween(actor.square, actor.patrol[0]) > RANKS_RUN) ? actor.chaseSpeed : actor.speed;

        // Somewhere else than its patrol (it followed someone in): back the way it came
        if (actor.map !== actor.spawnMap) {
            const route = routeBetween(this.links, actor.map, actor.spawnMap);

            if (route?.length) {
                this.#goThrough(actor, route[0]);
            }

            return;
        }

        const goal = actor.patrol[actor.patrolIndex];

        if (this.#at(actor, goal) && !actor.path.length) {
            // (A guard at its post: facing out, as it was posted)
            if (actor.patrol.length === 1) {
                actor.facing = actor.post;

                return;
            }

            if (!actor.waitUntil) {
                actor.waitUntil = this.time + PATROL_PAUSE_MS;
            } else if (this.time >= actor.waitUntil) {
                actor.waitUntil = 0;
                actor.patrolIndex = (actor.patrolIndex + 1) % actor.patrol.length;
            }
        } else if (!actor.path.length && !same(actor.pathGoal, goal)) {
            this.#pathTo(actor, goal);
        } else if (!actor.path.length) {
            // Couldn't get there last time (someone in the way): try again in a while
            actor.pathGoal = this.time - actor.lastPathAt > REPATH_MS ? null : actor.pathGoal;
        }
    }

    /**
     * One of the wild's creatures (core/creatures.js): wandering near where it was found (a pack
     * keeping with its leader; a guard walking its round, `round`), resting between; fighting as its temper has it (whoever it sees,
     * if it's aggressive; whoever comes within its guard, if it's territorial; only whoever's
     * struck it or its pack, if it's defensive; whatever its temper, whoever it's sworn against,
     * wherever it sees them: `sworn`); never going further than its leash from where it was found
     * after anyone, and making its way back there if it's further.
     */
    #wild(actor) {
        const wild = actor.wild;
        const home = actor.spawn;
        const provoked = (enemy) => (actor.foes[enemy.id] ?? -Infinity) > this.time;
        // (Struck by them lately, it or its pack: after them however far, unseen or not, till
        // DEFEND_MS after the last blow. Else not beyond its leash of home, nor into a sanctuary:
        // those chasing give up at its edge, `haven`)
        const struck = (other) => (actor.struckBy?.[other.id] ?? -Infinity) > this.time;
        const leashed = (other) => struck(other) || (distanceBetween(home, other.square) <= wild.leash && !this.haven?.(other));

        // (A wary beast, minded as it is: #wary; set on someone only once struck, or minded to
        // come for them)
        if (wild.reacts && this.#wary(actor, leashed)) {
            return;
        }

        const rouses = wild.reacts
            ? (enemy) => provoked(enemy) || (actor.mood?.kind === "attack" && actor.mood.by === enemy.id)
            : (enemy) => provoked(enemy) || wild.temper === "aggressive" || (wild.temper === "territorial" && distanceBetween(actor.square, enemy.square) <= wild.guard) || Boolean(this.sworn?.(actor, enemy));
        // (Whom its enmity has it go for, else the nearest it's roused by: ENMITY. Set on no one, it
        // looks round for them only every RETHINK_MS, in its own step, and at once when whoever
        // it was on is lost; between its looks, for a player come into sight all the same)
        const rousing = (enemy) => leashed(enemy) && rouses(enemy);
        const looking = actor.target !== null || this.time >= actor.rethinkAt;
        const seen = this.#chosen(actor, rousing) ?? this.#seeded(actor, looking ? this.#nearestSeen(actor, rousing) : this.#playerSeen(actor, rousing));

        if (looking && !seen && actor.target === null) {
            actor.rethinkAt = this.#nextStep(actor);
        }

        if (seen) {
            // (Holding a place gone into, set on no one: a moment's pause on first seeing them,
            // unless they've struck it)
            if (wild.wary && actor.target === null && !provoked(seen)) {
                actor.waryUntil = this.time + WARY_MS;
            }

            actor.target = seen.id;
            actor.lastSeen = this.time;
        } else if (actor.target !== null) {
            const chased = this.actor(actor.target);

            if (!chased || chased.dead || chased.map !== actor.map || (this.time - actor.lastSeen > GIVE_UP_MS && !struck(chased)) || !leashed(chased)) {
                actor.target = null;
                actor.path = [];
                actor.pathGoal = null;
                actor.waitUntil = 0;
                actor.waryUntil = 0;
                // (Given up, none left it can go for: its enmity let go)
                actor.enmity = {};
            }
        }

        const target = actor.target === null ? null : this.actor(actor.target);

        // (Waiting: turned to them, standing where it is, nothing done)
        if (target && this.time < actor.waryUntil) {
            actor.path = [];
            actor.pathGoal = null;
            actor.facing = atan2(target.x - actor.x, target.y - actor.y);

            return;
        }

        if (target) {
            actor.walkPace = actor.chaseSpeed;
            this.#pursue(actor, target);

            return;
        }

        actor.walkPace = actor.speed;

        if (actor.path.length || this.time < actor.waitUntil) {
            return;
        }

        // Keeping with its pack's leader, walking its round (on to the next stop on it, standing
        // a moment once there), or wandering from place to place near home (back there, first,
        // if it's strayed), resting a while at each
        const leader = wild.leader === null ? null : this.actor(wild.leader);
        const away = distanceBetween(actor.square, home) > wild.leash;
        let goal = null;

        if (leader && !leader.dead && leader.map === actor.map && !away) {
            if (distanceBetween(actor.square, leader.square) > WILD_PACK) {
                goal = leader.square;
            }

            actor.waitUntil = this.time + REPATH_MS;
        } else if (wild.round && !away) {
            wild.stop = (wild.stop + 1) % wild.round.length;

            const [x, y] = wild.round[wild.stop];

            goal = [Math.floor(x), Math.floor(y)];
            actor.waitUntil = this.time + (distanceBetween(actor.square, goal) / actor.speed) * 1000 + ROUND_REST[0] + actor.chance.next() * (ROUND_REST[1] - ROUND_REST[0]);
        } else {
            const angle = actor.chance.next() * Math.PI * 2;
            const reach = away ? 0 : actor.chance.next() * wild.roam;

            goal = [Math.floor(home[0] + cos(angle) * reach), Math.floor(home[1] + sin(angle) * reach)];
            actor.waitUntil = this.time + WILD_REST[0] + actor.chance.next() * (WILD_REST[1] - WILD_REST[0]);
        }

        if (goal) {
            try {
                this.#pathTo(actor, nearestFree(this.#squares(actor.map), goal, { within: 4 }));
            } catch {
                // (Nowhere to stand there: another time)
            }
        }
    }

    // --- Wary beasts (core/wary.js) ---

    // A wary beast's own mind (true: it's done what it does this moment; false: on as any of the
    // wild, after whoever it's set on, or wandering): its nerve gone, limping off (#limpOff); food
    // thrown it, going to it and eating (#forage); minded on first seeing a player by a reaction
    // roll (twoDice, and what sways it: the host's `nerve`, or its temper alone), and as minded,
    // coming for them, warning them off (#warnOff), watching or stalking them (#watch, #stalk),
    // keeping away (#keepAway), coming up curious (#nose), or, fed, leaving them be
    #wary(actor, leashed) {
        const wild = actor.wild;

        if (actor.mood?.kind === "flee") {
            return this.#limpOff(actor);
        }

        // (Badly hurt: its nerve gone; not one standing its ground at its den)
        if (actor.hp <= actor.maxHp * MORALE.below && !wild.stands) {
            this.#unnerve([actor]);

            return this.#limpOff(actor);
        }

        if (this.#forage(actor)) {
            return true;
        }

        // (Set on someone, struck or minded to: as any of the wild, after them)
        if (actor.target !== null) {
            if (actor.mood?.kind !== "attack") {
                this.#mind(actor, "attack", actor.target);
            }

            return false;
        }

        // (Fed and the while over, or minded about someone gone, or far from its home: minded
        // afresh, the next it sees)
        let mood = actor.mood ?? null;
        const by = mood ? this.actor(mood.by) : null;

        if (mood && ((mood.until !== null && this.time >= mood.until) || !by || by.dead || by.map !== actor.map || distanceBetween(actor.spawn, by.square) > wild.leash + MOODS.watch.follow)) {
            actor.mood = mood = null;
        }

        if (!mood) {
            const seen = this.#nearestSeen(actor, (other) => other.kind === "player" && leashed(other));

            if (!seen) {
                return false;
            }

            mood = this.#mind(actor, moodFor(wild.creature, twoDice(actor.chance) + (this.nerve?.(actor, seen) ?? NERVE.tempers[wild.temper] ?? 0)), seen.id);
        }

        const player = this.actor(mood.by);
        const far = hypot(player.x - actor.x, player.y - actor.y);

        // (Left behind unfought: spared, and the player the wiser for it, core/bestiary.js)
        if (mood.kind !== "attack" && !mood.spared && far > MOODS.spared) {
            for (const other of this.#packOf(actor)) {
                other.mood.spared = true;
            }

            this.#emit("spared", { id: actor.id, by: mood.by, creature: wild.creature });
        }

        switch (mood.kind) {
            case "warn":
                return this.#warnOff(actor, player, far);
            case "watch":
                return WARY[wild.creature]?.predator ? this.#stalk(actor, player, far) : this.#watch(actor, player, far);
            case "avoid":
                return this.#keepAway(actor, player, far);
            case "curious":
                return this.#nose(actor, player, far);
            default:
                // (Minded to come for them: after them as any of the wild; fed: leaving them be,
                // wandering as it would)
                return false;
        }
    }

    // A wary beast minded (`kind`: core/wary.js moodFor) about a player (`by`), and the rest of its
    // pack with it, as one (`until`: when it's to be minded afresh, or null); told ("mood"). How
    // often it's been fed by them, curious, kept
    #mind(actor, kind, by, { until = null } = {}) {
        for (const other of this.#packOf(actor)) {
            other.mood = { kind, by, at: this.time, until, spared: other.mood?.spared ?? false, feedings: other.mood?.feedings ?? 0 };
            other.lingering = null;
            other.warnedAt = 0;
        }

        this.#emit("mood", { id: actor.id, pack: actor.wild.pack, kind, by });

        return actor.mood;
    }

    // A wary beast's pack, alive and on its map: itself among them (itself alone, none)
    #packOf(actor) {
        const pack = actor.wild?.pack;

        return pack ? this.actors.filter((other) => other.wild?.pack === pack && other.wild.reacts && !other.dead && other.map === actor.map) : [actor];
    }

    // Warning them off (MOODS.warn): standing its ground turned to them, its display (WARY
    // `display`) made every so often while they're within `within` ("warning"); charging one who
    // comes on (within `near`, or its guard) or stays (past `linger`); settled once they're off
    // past `settle`
    #warnOff(actor, player, far) {
        const warn = MOODS.warn;

        if (far > warn.settle) {
            actor.lingering = null;

            return false;
        }

        actor.path = [];
        actor.pathGoal = null;
        actor.facing = atan2(player.x - actor.x, player.y - actor.y);
        actor.lingering = far <= warn.within ? (actor.lingering ?? this.time) : null;

        const near = Math.max(warn.near, actor.wild.temper === "territorial" ? (actor.wild.guard ?? 0) : 0);

        if (far <= near || (actor.lingering !== null && this.time - actor.lingering >= warn.linger)) {
            this.#comeOn(actor, player);

            return false;
        }

        if (far <= warn.within && this.time >= (actor.warnedAt ?? 0)) {
            actor.warnedAt = this.time + warn.every;
            this.#emit("warning", { id: actor.id, target: player.id, display: WARY[actor.wild.creature].display });
        }

        return true;
    }

    // Coming for them at last, its pack with it, all at once ("charge")
    #comeOn(actor, player) {
        this.#mind(actor, "attack", player.id);

        for (const other of this.#packOf(actor)) {
            Object.assign(other, { target: player.id, lastSeen: this.time, waryUntil: 0, eating: null });
        }

        this.#emit("charge", { id: actor.id, target: player.id });
    }

    /**
     * One lying in wait sprung (core/ambush.js: the host's #spring): out of its cover, after
     * `targetId` at once, set on them as if struck by them (FOE_MS), and held `ms` first (rising
     * from the earth, or caught out).
     */
    spring(id, targetId, { ms = 0 } = {}) {
        const actor = this.actor(id);

        if (!actor || actor.dead) {
            return;
        }

        Object.assign(actor, { hidden: null, lying: false, waryUntil: 0 });

        if (ms > 0) {
            actor.stunnedUntil = Math.max(actor.stunnedUntil, this.time + ms);
        }

        const target = targetId === null ? null : this.actor(targetId);

        if (target && !target.dead) {
            actor.foes[target.id] = this.time + FOE_MS;
            this.#struckBy(actor, target);
            Object.assign(actor, { target: target.id, lastSeen: this.time });
        }
    }

    /**
     * A wary beast (`id`) coming for a player (`targetId`) at last, its pack with it: one stalking
     * them when they make camp near it (core/host.js #camp).
     */
    rouseWary(id, targetId) {
        const actor = this.actor(id);
        const target = this.actor(targetId);

        if (actor?.wild?.reacts && !actor.dead && target && !target.dead && actor.mood?.kind !== "flee") {
            this.#comeOn(actor, target);
        }
    }

    // Stalking them (a predator unsure of them: MOODS.watch): keeping between `stalk` metres off,
    // after them as far as `follow` past its leash; striking once they're under `strikeBelow` of
    // their health, or fighting something else
    #stalk(actor, player, far) {
        const watch = MOODS.watch;

        if (distanceBetween(actor.spawn, player.square) > actor.wild.leash + watch.follow) {
            return false;
        }

        if (player.hp < player.maxHp * watch.strikeBelow || this.#fightingElse(player, actor)) {
            this.#comeOn(actor, player);

            return false;
        }

        // (Closing in again at a run, fallen behind; else at a walk. Its way found again as they
        // move, REPATH_MS)
        actor.walkPace = far > watch.stalk[1] ? (actor.chaseSpeed ?? actor.speed) : actor.speed;

        if (actor.path.length && this.time - (actor.lastPathAt ?? 0) < REPATH_MS * 3) {
            return true;
        }

        if (far < watch.stalk[0]) {
            this.#off(actor, player, watch.stalk[0] + 3);
        } else if (far > watch.stalk[1]) {
            this.#off(actor, player, (watch.stalk[0] + watch.stalk[1]) / 2);
        } else {
            Object.assign(actor, { path: [], pathGoal: null, facing: atan2(player.x - actor.x, player.y - actor.y) });
        }

        return true;
    }

    // Is a player fighting something else than a beast's pack (set on one, or one set on them)?
    #fightingElse(player, beast) {
        const pack = beast.wild.pack;
        const other = (one) => one && !one.dead && one.wild?.pack !== pack;

        return (player.target !== null && other(this.actor(player.target))) || this.actors.some((one) => one.target === player.id && other(one) && this.hostile(one, player));
    }

    // Watching them (one unsure of them that doesn't hunt: MOODS.watch): turned to them, keeping
    // `keep` off; left be once they're off past MOODS.spared
    #watch(actor, player, far) {
        if (far > MOODS.spared) {
            return false;
        }

        if (!actor.path.length) {
            if (far < MOODS.watch.keep) {
                this.#off(actor, player, MOODS.watch.keep + 3);
            } else {
                actor.facing = atan2(player.x - actor.x, player.y - actor.y);
            }
        }

        return true;
    }

    // Keeping away from them (MOODS.avoid): off to `away` from them, and again if they come within `again`
    #keepAway(actor, player, far) {
        if (far >= MOODS.avoid.away) {
            return false;
        }

        if (!actor.path.length && (far <= MOODS.avoid.again || !actor.mood.moved)) {
            actor.mood.moved = true;
            this.#off(actor, player, MOODS.avoid.away + 2);
        }

        return true;
    }

    // Curious (MOODS.curious): coming up to `near` of them, keeping within `follow`, sniffing at
    // them ("curious", now and then), for `lasts`; only watching them after that
    #nose(actor, player, far) {
        const curious = MOODS.curious;

        if (this.time - actor.mood.at > curious.lasts) {
            this.#mind(actor, "watch", player.id);

            return true;
        }

        if (far > curious.follow) {
            if (!actor.path.length || this.time - (actor.lastPathAt ?? 0) >= REPATH_MS * 3) {
                this.#off(actor, player, curious.near);
            }

            return true;
        }

        actor.path = [];
        actor.pathGoal = null;
        actor.facing = atan2(player.x - actor.x, player.y - actor.y);

        if (this.time >= (actor.warnedAt ?? 0)) {
            actor.warnedAt = this.time + MOODS.warn.every * 2;
            this.#emit("curious", { id: actor.id, target: player.id });
        }

        return true;
    }

    // Going to stand `distance` metres off someone, on its own side of them (further off, or
    // nearer), where there's ground to stand on (nowhere: staying put)
    #off(actor, from, distance) {
        const angle = atan2(actor.y - from.y, actor.x - from.x);
        const goal = [Math.floor(from.x + cos(angle) * distance), Math.floor(from.y + sin(angle) * distance)];

        try {
            this.#pathTo(actor, nearestFree(this.#squares(actor.map), goal, { within: 3 }));

            return true;
        } catch {
            return false;
        }
    }

    // Its nerve gone (MORALE): limping off from the nearest of its enemies, set on no one; cornered
    // (nowhere to go and one within `cornered`), turning on them
    #limpOff(actor) {
        actor.target = null;
        actor.walkPace = actor.speed * MORALE.pace;

        if (actor.path.length) {
            return true;
        }

        const from = this.#nearestEnemy(actor, () => true, SIGHT * 2);

        if (!from) {
            return true;
        }

        const angle = atan2(actor.y - from.y, actor.x - from.x) + (actor.chance.next() - 0.5) * 1.2;
        const goal = [Math.floor(actor.x + cos(angle) * 6), Math.floor(actor.y + sin(angle) * 6)];

        try {
            this.#pathTo(actor, nearestFree(this.#squares(actor.map), goal, { within: 3 }));
        } catch {
            if (hypot(from.x - actor.x, from.y - actor.y) <= MORALE.cornered) {
                actor.target = from.id;
                actor.lastSeen = this.time;

                return false;
            }
        }

        return true;
    }

    // Their nerve gone (MORALE): each limping off, set on no one, what it was eating left ("fled")
    #unnerve(actors) {
        for (const actor of actors) {
            if (actor.dead || actor.mood?.kind === "flee") {
                continue;
            }

            actor.mood = { kind: "flee", by: actor.mood?.by ?? null, at: this.time, until: null, spared: true, feedings: 0 };
            Object.assign(actor, { target: null, path: [], pathGoal: null, eating: null, enmity: {} });
            this.#emit("fled", { id: actor.id });
        }
    }

    // One of a wary pack fallen: the rest's nerve gone, once its leader's down or half of it
    // (MORALE `half`, of as many as it was put out: `packSize`); but for those standing their
    // ground at their den (`stands`)
    #falter(dead) {
        const pack = dead.wild.pack;

        if (!pack) {
            return;
        }

        const all = this.actors.filter((other) => other.wild?.pack === pack && other.map === dead.map);
        const alive = all.filter((other) => !other.dead && other.wild.reacts && !other.wild.stands);

        if (alive.length && (dead.wild.leader === null || alive.length <= (dead.wild.packSize ?? all.length) * MORALE.half)) {
            this.#unnerve(alive);
        }
    }

    // Food thrown it (BAIT): going to the nearest it eats lying within `smell` (none's at it, or
    // its own pack's), and eating it; one set on someone drawn off them only a moment (`distract`),
    // once for each bait (`distracted`)
    #forage(actor) {
        const eating = actor.eating ?? null;

        if (eating) {
            const bait = this.baits.find(({ id }) => id === eating.bait) ?? null;

            // (Gone: eaten by another of its pack, or spoilt)
            if (!bait) {
                return this.#fed(actor, eating, null);
            }

            if (eating.until !== null) {
                if (this.time >= eating.until) {
                    return this.#fed(actor, eating, bait);
                }

                actor.path = [];
                actor.facing = atan2(bait.x - actor.x, bait.y - actor.y);

                return true;
            }

            if (hypot(bait.x - actor.x, bait.y - actor.y) <= BAIT_EAT_FROM) {
                eating.until = this.time + (eating.distracted ? BAIT.distract : BAIT.eat);
                actor.path = [];
                actor.pathGoal = null;
                actor.facing = atan2(bait.x - actor.x, bait.y - actor.y);
                this.#emit("eat", { id: actor.id, bait: bait.id });
            } else if (!actor.path.length) {
                try {
                    this.#pathTo(actor, nearestFree(this.#squares(actor.map), [Math.floor(bait.x), Math.floor(bait.y)], { within: 2 }));
                } catch {
                    actor.eating = null;

                    return false;
                }
            }

            return true;
        }

        const bait = this.baits.find((one) => one.map === actor.map && this.time >= one.lands && (one.taken === null || one.taken === actor.wild.pack) && eats(actor.wild.creature, one.kind) && !(actor.distracted ?? []).includes(one.id) && hypot(one.x - actor.x, one.y - actor.y) <= BAIT.smell);

        if (!bait) {
            return false;
        }

        const distracted = actor.target !== null;

        bait.taken = actor.wild.pack;
        actor.eating = { bait: bait.id, until: null, distracted, after: actor.target };

        if (distracted) {
            actor.distracted = [...(actor.distracted ?? []), bait.id];
        }

        Object.assign(actor, { target: null, path: [], pathGoal: null, walkPace: actor.speed });

        return true;
    }

    // Done eating ("ate"): drawn off only, back after whoever it was after; else fed (MOODS.fed),
    // or, curious of whoever threw it, the more taken with them, and following them once fed by
    // them `tame` times ("tamed": the host's to make it theirs, core/host.js)
    #fed(actor, eating, bait) {
        actor.eating = null;

        if (bait) {
            this.baits.splice(this.baits.indexOf(bait), 1);
            this.#emit("ate", { id: actor.id, bait: bait.id, by: bait.by });
        }

        if (eating.distracted) {
            const after = eating.after === null ? null : this.actor(eating.after);

            if (after && !after.dead && after.map === actor.map) {
                actor.target = after.id;
                actor.lastSeen = this.time;
            }

            return false;
        }

        if (!bait) {
            return false;
        }

        const thrower = this.actor(bait.by);

        if (actor.mood?.kind === "curious" && thrower?.kind === "player" && actor.mood.by === thrower.id) {
            const feedings = (actor.mood.feedings ?? 0) + 1;

            if (feedings >= BAIT.tame && WARY[actor.wild.creature]?.tames) {
                this.#emit("tamed", { id: actor.id, by: thrower.id });

                return true;
            }

            this.#mind(actor, "curious", thrower.id);

            for (const other of this.#packOf(actor)) {
                other.mood.feedings = feedings;
            }

            return true;
        }

        this.#mind(actor, "fed", bait.by, { until: this.time + MOODS.fed.lasts });

        return false;
    }

    /**
     * Throw food (`kind`: "meat" or "feed", core/wary.js BAIT) to whoever `targetId` is, landing at
     * their feet, or, none, `ahead` metres before the thrower: an attack's throw, let go as its
     * blow would land (#layBait). { ok } or why not ({ ok: false, reason }: "midst", in the middle of
     * a blow or a spell, staggered or stunned; "target", gone or elsewhere; "range", past `reach`).
     */
    toss(id, targetId, { kind, reach = BAIT.reach }) {
        const actor = this.actor(id);
        const target = targetId === null ? null : this.actor(targetId);

        if (!actor || actor.dead || this.time < actor.staggeredUntil || this.time < actor.stunnedUntil || actor.casting || (actor.attack && !actor.attack.struck)) {
            return { ok: false, reason: "midst" };
        }

        if (target && (target.dead || target.map !== actor.map)) {
            return { ok: false, reason: "target" };
        }

        if (target && hypot(target.x - actor.x, target.y - actor.y) > reach) {
            return { ok: false, reason: "range" };
        }

        // (On horseback: down first, quickly, and thrown then)
        if (this.#horseback(actor, { call: "toss", args: [targetId, { kind, reach }] })) {
            return { ok: true, mounted: true };
        }

        const at = target ? [target.x, target.y] : [actor.x + sin(actor.facing) * BAIT.ahead, actor.y + cos(actor.facing) * BAIT.ahead];
        const attack = { id: "bait", kind: "ranged", reach, hitAt: 400, duration: 800, interval: 800, animation: "throw", bait: kind };

        actor.path = [];
        actor.facing = atan2(at[0] - actor.x, at[1] - actor.y);
        actor.attack = { attack, target: target?.id ?? null, at, start: this.time, struck: false };
        actor.readyAt = Math.max(actor.readyAt, this.time + attack.interval);
        this.#emit("attack", { id: actor.id, target: target?.id ?? null, weapon: actor.weapon, attack: attack.id, animation: attack.animation, duration: attack.duration, hitAt: attack.hitAt });

        return { ok: true };
    }

    // Food let go (an attack's `bait`): landing a stride short of whoever it's thrown to (where
    // they stand now), or where it was aimed; told ("bait": where it's from and to, and when it lands)
    #layBait(actor, target, current) {
        const [tx, ty] = target && !target.dead && target.map === actor.map ? [target.x, target.y] : current.at;
        const off = hypot(tx - actor.x, ty - actor.y);
        const short = off > 1 ? Math.min(BAIT_SHORT, off / 2) / off : 0;
        const [x, y] = [tx - (tx - actor.x) * short, ty - (ty - actor.y) * short];
        const lands = this.time + Math.max(BAIT_FLIGHT.soonest, Math.round((hypot(x - actor.x, y - actor.y) / BAIT_FLIGHT.speed) * 1000));
        const bait = { id: this.nextBait++, kind: current.attack.bait, map: actor.map, x, y, from: [actor.x, actor.y], thrown: this.time, lands, until: lands + BAIT.lasts, by: actor.id, taken: null };

        this.baits.push(bait);
        this.#emit("bait", { bait: bait.id, kind: bait.kind, id: actor.id, map: actor.map, from: [actor.x, actor.y], x, y, lands });
    }

    // Food lying uneaten past its while (BAIT `lasts`), or long past it however it's been taken: gone
    #spoil() {
        if (this.baits.length) {
            this.baits = this.baits.filter((bait) => this.time < bait.until || (bait.taken !== null && this.time < bait.until + BAIT.eat * 2));
        }
    }

    // --- The colossal (creatures.js COLOSSUS: the Behemoth of the Rift) ---

    // The colossal's own way of fighting. Whom it'd fight looked for again now and then
    // (#colossalTarget); then, ready, the first of its moves that would catch anyone (#colossalMove);
    // else going to stand where its breath would land on them, turning as it goes (#stride), or
    // standing there turned to them. With no one to fight, going where it's sent, if anywhere
    // (its wild's `goal`: an invasion's, host.js); leaving (`leaving`: going back the way it
    // came, beaten off), going there and fighting no one
    #colossus(actor) {
        const { goal = null, leaving = false } = actor.wild;
        const target = leaving ? null : this.#colossalTarget(actor);

        if (!target) {
            actor.target = null;
            actor.facingTo = null;
            actor.walkPace = leaving ? actor.chaseSpeed : actor.speed;

            if (!goal || hypot(goal[0] - actor.x, goal[1] - actor.y) <= COLOSSAL_NEAR) {
                actor.path = [];
                actor.pathGoal = null;
            } else {
                this.#colossalGo(actor, [Math.floor(goal[0]), Math.floor(goal[1])]);
            }

            return;
        }

        actor.target = target.id;
        actor.lastSeen = this.time;
        actor.armed = true;
        actor.walkPace = actor.chaseSpeed;

        if (this.time >= actor.readyAt && this.#colossalMove(actor, target)) {
            return;
        }

        // Coming on till they're under its jaws, breathing on any it passes where its breath
        // lands; then standing its ground, turned to them, fighting whoever's about with its
        // jaws, its roar and its tread (it never backs off)
        const { slam } = actor.wild.colossus;
        const far = hypot(target.x - actor.x, target.y - actor.y);
        const [ux, uy] = far > 1e-6 ? [(target.x - actor.x) / far, (target.y - actor.y) / far] : [sin(actor.facing), cos(actor.facing)];

        actor.facingTo = atan2(target.x - actor.x, target.y - actor.y);

        if (far <= slam.ahead + COLOSSAL_NEAR) {
            actor.path = [];
            actor.pathGoal = null;

            return;
        }

        this.#colossalGo(actor, [Math.floor(target.x - ux * slam.ahead), Math.floor(target.y - uy * slam.ahead)]);
    }

    // The colossal on its way to a square (or the nearest free one to it): its way found again
    // when it's going somewhere else, at most every REPATH_MS; nowhere to stand there, it stands
    #colossalGo(actor, goal) {
        if ((!actor.path.length || !same(actor.pathGoal, goal)) && this.time - actor.lastPathAt >= REPATH_MS) {
            try {
                this.#pathTo(actor, nearestFree(this.#squares(actor.map), goal, { within: 6 }));
            } catch {
                actor.path = [];
                actor.pathGoal = null;
            }
        }
    }

    // Whom the colossal would fight, looked for again every COLOSSAL_THINK_MS (else whom it's
    // after, while they're about): of the enemies it can see as far as its `sight` (none within
    // `within` of `middle` of its wild's `keepOut`: a town it's come against), standing, those
    // within reach of its jaws (as far from its body's middle as they'd land on) before any others
    // (on its way, it walks over them); of them, the one with most of their fellows near them
    // (within COLOSSAL_FELLOWS metres), those its breath would land on where it stands counting
    // more, and those it's most set on (its enmity, against the most it has: COLOSSAL_ENMITY); the
    // nearest of as many. Taunted, the taunter (TAUNT, a boss's: made to for half as long). Null if
    // it sees none
    #colossalTarget(actor) {
        const { colossus } = actor.wild;
        const was = actor.target === null ? null : this.actor(actor.target);
        const still = was && !was.dead && was.map === actor.map && this.hostile(actor, was);

        // (Taunted: on the taunter, made to, while it holds and it can see them)
        const taunter = this.#taunter(actor);

        if (taunter && this.canSee(actor, taunter, colossus.sight)) {
            return taunter;
        }

        if (still && this.time < (actor.rethinkAt ?? 0)) {
            return was;
        }

        actor.rethinkAt = this.time + COLOSSAL_THINK_MS;

        const { breath, slam, body } = colossus;
        const lands = breath.mouth + (breath.reach[0] + breath.reach[1]) / 2;
        const [bx, by] = this.#before(actor, body.ahead);
        const jaws = slam.ahead + slam.radius - body.ahead;
        const standing = !actor.path.length;
        let best = null;
        let bestNear = false;
        let bestScore = -Infinity;

        // (Not one in where it's kept out of: a town it's come against, host.js `keepOut`)
        const { keepOut = null } = actor.wild;
        // (Its enmity, each one's against the most it has for anyone: COLOSSAL_ENMITY)
        const table = actor.enmity ?? {};
        const amount = (id) => (table[id] && table[id][1] > this.time ? table[id][0] : 0);
        const top = Object.keys(table).reduce((most, id) => Math.max(most, amount(id)), 0);
        const kept = (other) => Boolean(keepOut) && hypot(other.x - keepOut.middle[0], other.y - keepOut.middle[1]) < keepOut.within;

        for (const k of this.#within(actor.map, actor.x, actor.y, colossus.sight)) {
            const other = this.actors[k];

            if (other === actor || other.dead || other.map !== actor.map || kept(other) || !this.hostile(actor, other) || !this.canSee(actor, other, colossus.sight)) {
                continue;
            }

            const far = hypot(other.x - actor.x, other.y - actor.y);
            const fellows = this.#within(actor.map, other.x, other.y, COLOSSAL_FELLOWS).filter((j) => {
                const fellow = this.actors[j];

                return !fellow.dead && fellow.map === actor.map && this.hostile(actor, fellow) && hypot(fellow.x - other.x, fellow.y - other.y) <= COLOSSAL_FELLOWS;
            }).length;
            const near = standing && hypot(other.x - bx, other.y - by) <= jaws;
            const score = fellows + (Math.abs(far - lands) <= COLOSSAL_NEAR * 2 ? 3 : 0) + (top > 0 ? (COLOSSAL_ENMITY * amount(other.id)) / top : 0) - far / colossus.sight;

            if ((near && !bestNear) || (near === bestNear && score > bestScore)) {
                best = other;
                bestNear = near;
                bestScore = score;
            }
        }

        return best;
    }

    // The enemies of the colossal within `radius` metres of (x, y) on its map, but those in `spare`
    #caughtBy(actor, x, y, radius, spare = null) {
        return this.#within(actor.map, x, y, radius)
            .map((k) => this.actors[k])
            .filter((other) => other !== actor && !other.dead && other.map === actor.map && !spare?.has(other.id) && hypot(other.x - x, other.y - y) <= radius && this.hostile(actor, other));
    }

    // Where on the ground (x, y) the colossal's body's middle is, or a point `ahead` metres before
    // where it stands, the way it faces
    #before(actor, ahead) {
        return [actor.x + sin(actor.facing) * ahead, actor.y + cos(actor.facing) * ahead];
    }

    // The first of the colossal's moves (its weapon's attacks: COLOSSUS) it's ready to make that
    // would catch anyone: its breath, raked over where enough of them stand (`crowd`, or all of
    // them about, with fewer left); its jaws slammed down on any just before it (`ahead`, or
    // `near`: wherever catches more); its roar, with enough of them round it. Made, it's started
    // as a blow is (#attack: told as "attack"), turned the way it faces, standing still: whether
    // it's made one
    #colossalMove(actor, target) {
        const { breath, slam, roar, body, sight } = actor.wild.colossus;
        const ready = (move) => this.time >= (actor.moveAt?.[move] ?? 0);
        const [mx, my] = this.#before(actor, breath.mouth + (breath.reach[0] + breath.reach[1]) / 2);
        const along = (breath.reach[1] - breath.reach[0]) / 2 + breath.radius;
        const [bx, by] = this.#before(actor, body.ahead);
        let about = null;
        const enough = (caught, crowd) => caught > 0 && (caught >= crowd || caught >= (about ??= this.#caughtBy(actor, actor.x, actor.y, sight).length));
        let move = null;
        let ahead = null;

        if (ready("breath") && enough(this.#caughtBy(actor, mx, my, along).length, breath.crowd)) {
            move = "breath";
        } else if (ready("slam")) {
            const caught = (at) => this.#caughtBy(actor, ...this.#before(actor, at), slam.radius).length;
            const [far, near] = [caught(slam.ahead), caught(slam.near)];

            if (far || near) {
                move = "slam";
                ahead = near > far ? slam.near : slam.ahead;
            }
        }

        if (!move && ready("roar") && this.#caughtBy(actor, bx, by, roar.radius).length >= roar.crowd) {
            move = "roar";
        }

        if (!move) {
            return false;
        }

        const attack = actor.arms.find(({ id }) => id === (move === "breath" ? "atomicBreath" : move));

        actor.moveAt = { ...actor.moveAt, [move]: this.time + actor.wild.colossus[move].every };
        actor.path = [];
        actor.pathGoal = null;
        actor.attack = { attack, target: target.id, start: this.time, struck: false, ...(ahead === null ? {} : { ahead }) };
        actor.readyAt = this.time + attack.interval;
        this.#emit("attack", { id: actor.id, target: target.id, weapon: actor.weapon, attack: attack.id, animation: attack.animation, duration: attack.duration, hitAt: attack.hitAt });

        return true;
    }

    // One of the colossal's moves come to its moment (#fight): its jaws slammed down `ahead` metres
    // before it, a blast where they land; its roar, a blast all round it from its body's middle; or
    // its breath begun, raked over the ground ahead of it from there on (#rake). Whoever any of
    // them catches is thrown from it (#blast, its heart where it stands)
    #colossal(actor, attack, ahead = actor.wild.colossus.slam.ahead) {
        const { colossus } = actor.wild;
        const power = actor.power?.melee ?? 1;
        const heart = [actor.x, actor.y];

        if (attack.id === "atomicBreath") {
            const { reach, mouth } = colossus.breath;

            this.breaths.push({ by: actor.id, map: actor.map, x: actor.x, y: actor.y, way: [sin(actor.facing), cos(actor.facing)], start: this.time, end: this.time + attack.lasts, next: this.time, damage: [...attack.damage], power, struck: [] });
            this.#emit("breath", { id: actor.id, map: actor.map, from: [cm(actor.x), cm(actor.y)], facing: actor.facing, reach: [mouth + reach[0], mouth + reach[1]], until: this.time + attack.lasts });

            return;
        }

        const [x, y] = this.#before(actor, attack.id === "slam" ? ahead : colossus.body.ahead);
        const { radius, toss } = colossus[attack.id];

        this.#blast(actor, actor, actor.map, x, y, { radius, damage: attack.damage, power, toss, kind: attack.id === "slam" ? "colossalSlam" : "colossalRoar", heart, element: attack.id === "slam" ? null : "air", reaction: attack.reaction, stagger: attack.stagger });
    }

    // The colossal's breaths raked on over the ground (this.breaths: #colossal), from where each
    // first lands (`reach[0]` metres before its mouth) to where it stops (`reach[1]`), as long as
    // it lasts: a blast every `tick` ms where it lands then, whoever it catches hurt and thrown
    // (once a breath: `struck`), burning. Its breather fallen, it's over
    #rake() {
        for (const breath of [...this.breaths]) {
            const by = this.actor(breath.by);

            if (!by || by.dead) {
                this.breaths.splice(this.breaths.indexOf(breath), 1);

                continue;
            }

            const { mouth, reach, radius, tick, toss } = by.wild.colossus.breath;
            const attack = by.arms.find(({ id }) => id === "atomicBreath");

            while (breath.next <= this.time && breath.next <= breath.end) {
                const u = (breath.next - breath.start) / Math.max(1, breath.end - breath.start);
                const ahead = mouth + reach[0] + u * (reach[1] - reach[0]);
                const [x, y] = [breath.x + breath.way[0] * ahead, breath.y + breath.way[1] * ahead];
                const spare = new Set(breath.struck);

                breath.struck.push(...this.#caughtBy(by, x, y, radius, spare).map(({ id }) => id));
                this.#blast(by, by, breath.map, x, y, { radius, damage: breath.damage, power: breath.power, toss, kind: "atomicBreath", away: [breath.x, breath.y], spare, reaction: attack?.reaction, stagger: attack?.stagger, afflict: attack?.afflict });
                breath.next += tick;
            }

            if (breath.next > breath.end) {
                this.breaths.splice(this.breaths.indexOf(breath), 1);
            }
        }
    }

    // The colossal's own walk (in place of #move: it goes through whoever's in its way, trampling
    // them, #tread): along its way as it goes, its body turned no faster than it turns (`turn`)
    // toward the next corner of it, or to whom it's after standing (`facingTo`), slower the further
    // it's turned from where it's going, as far as the ground's clear (else finding its way again).
    // The squares its body stands over kept with it (`footprint`: those after it close to the
    // nearest of them)
    #stride(actor) {
        const { colossus } = actor.wild;
        const seconds = STEP_MS / 1000;
        const corner = actor.path[0] ?? null;
        let moved = 0;

        if (!actor.attack) {
            const was = actor.facing;
            const heading = corner ? atan2(corner[0] - actor.x, corner[1] - actor.y) : (actor.facingTo ?? actor.facing);
            const most = colossus.turn * seconds;

            // (Along its way as anyone walks it (#travel: through whoever's in the way, #bumps),
            // slower the further it's turned from where it's going; its body turned after it)
            moved = corner ? this.#travel(actor, actor.walkPace * seconds * Math.max(0.25, cos(wrapAngle(heading - was)))) : 0;
            actor.facing = wrapAngle(was + Math.max(-most, Math.min(most, wrapAngle(heading - was))));
        }

        actor.pace = moved / seconds;
        actor.running = false;

        const [bx, by] = this.#before(actor, colossus.body.ahead);
        const half = colossus.body.half;

        actor.footprint = [Math.floor(bx - half), Math.floor(by - half), Math.floor(bx + half), Math.floor(by + half)];

        // (Treading on whoever's in its way as it goes; standing, its feet shifted now and then
        // (`still` ms), on whoever's under it or hard against it)
        const { every, still, reach, round, damage, toss } = colossus.tread;
        const under = moved === 0 && !actor.attack && this.#caughtBy(actor, bx, by, round).length > 0;

        if ((moved > 0 || under) && this.time >= (actor.treadAt ?? 0)) {
            actor.treadAt = this.time + (moved > 0 ? every : still);
            this.#blast(actor, actor, actor.map, bx, by, { radius: moved > 0 ? reach : round, damage, power: actor.power?.melee ?? 1, toss, kind: "colossalTread", heart: [bx, by], element: null, reaction: "crush", stagger: 300 });
        }
    }

    // A follower (M9): after an enemy of its leader's it can see near them (or one that's after
    // it), else keeping within a few steps of them, at their pace. Each its calling's way
    // (core/followers.js wayOf): a healer heals its leader first, then the most hurt of its own; a
    // caster casts at whom it's after; one that protects goes for those after its leader first,
    // one that flanks for whom its leader's fighting. As it's told (core/host.js #orderUnit):
    // falling back (`fallBackUntil`), it runs back to its leader, after no one; guarding them
    // (`guarding`), it takes on only those after it, or after them near them (GUARD_REACH);
    // holding fire (`holdFire`), only those after it. Its leader down, or on another floor, it
    // holds where it is and only defends itself
    #follow(actor) {
        const leader = this.actor(actor.leader);

        // (A siege engine's crew, their engine wrecked: on as the soldiers they are, from where
        // they stand, going after an enemy as far as it would have)
        if (leader?.engine && leader.dead) {
            Object.assign(actor, { ai: "patrol", leader: null, leash: leader.leash, patrol: [actor.square], patrolIndex: 0 });

            return;
        }

        // (Its leader down, or on another floor: it defends itself where it stands, striking back
        // at whoever's on it or has struck it lately, or struck its leader down beside it
        // (DEFEND_MS: their `struckBy`); after no one else, and going nowhere. The owner: "a
        // follower whose leader is down or on another floor defends itself")
        if (!leader || leader.dead || leader.map !== actor.map) {
            const struck = (one, enemy) => (one?.struckBy?.[enemy.id] ?? -Infinity) > this.time;
            const fallen = leader && leader.dead && leader.map === actor.map ? leader : null;
            const foe = this.#nearestSeen(actor, (enemy) => enemy.target === actor.id || enemy.attack?.target === actor.id || struck(actor, enemy) || struck(fallen, enemy));

            if (foe) {
                this.#fightFor(actor, foe);

                return;
            }

            Object.assign(actor, { target: null, path: [], pathGoal: null });

            return;
        }

        // (A seasoned rogue: slipping away from a foe that's on it, as it can: #slip)
        if (actor.slips) {
            this.#slip(actor);
        }

        // (Falling back: after no one, running back to its leader till it's by them)
        if (actor.fallBackUntil > this.time) {
            if (distanceBetween(actor.square, leader.square) > FOLLOW.near) {
                Object.assign(actor, { target: null, assist: null });
                actor.walkPace = Math.max(actor.chaseSpeed, leader.pace) * FALL_BACK.pace;

                if (!actor.path.length || (!same(actor.pathGoal, leader.square) && this.time - actor.lastPathAt >= REPATH_MS)) {
                    this.#pathTo(actor, leader.square, [leader.x, leader.y]);
                }

                return;
            }

            actor.fallBackUntil = 0;
        }

        // (A healer: its leader first, if they're hurt; else whoever of its own's the most hurt)
        if (actor.heals && this.#mend(actor, leader)) {
            return;
        }

        // (Told to fight whoever its leader was set on: after them till they're down or gone)
        const assisted = actor.assist ? this.actor(actor.assist) : null;

        if (assisted && !assisted.dead && assisted.map === actor.map && this.hostile(actor, assisted)) {
            this.#fightFor(actor, assisted);

            return;
        }

        actor.assist = null;

        // (Anyone after it, too, wherever they are; guarding, those after its leader near them;
        // holding fire, only those after it)
        const after = (enemy, one) => enemy.target === one.id || enemy.attack?.target === one.id;
        const test = actor.holdFire
            ? (enemy) => after(enemy, actor)
            : actor.guarding
              ? (enemy) => after(enemy, actor) || (after(enemy, leader) && distanceBetween(leader.square, enemy.square) <= GUARD_REACH)
              : (enemy) => distanceBetween(leader.square, enemy.square) <= FOLLOW.guard || after(enemy, actor);
        const seen = (actor.holdFire || actor.guarding ? null : this.#firstFor(actor, leader, test)) ?? this.#nearestSeen(actor, test);

        if (seen) {
            // (One that protects: a war cry, a Shield master's, as foes crowd its leader; the foe
            // taunted off them first, as it can be: #cryOut, #takeOff)
            if (actor.tactic === "protect") {
                if (actor.cries) {
                    this.#cryOut(actor, leader);
                }

                this.#takeOff(actor, leader, seen);
            }

            this.#fightFor(actor, seen);

            return;
        }

        actor.target = null;

        // (At its leader's pace as they go, a sprint as they sprint, or its own if that's faster;
        // the faster the further behind: FOLLOW. Closer while they're on the move, not to stop
        // and start again behind them)
        const moving = leader.path.length > 0;

        actor.walkPace = Math.max(actor.speed, moving ? leader.pace : 0) * keepingUp(hypot(actor.x - leader.x, actor.y - leader.y));

        if (distanceBetween(actor.square, leader.square) > (moving ? FOLLOW.close : FOLLOW.near)) {
            if (!actor.path.length || (!same(actor.pathGoal, leader.square) && this.time - actor.lastPathAt >= REPATH_MS)) {
                this.#pathTo(actor, leader.square, [leader.x, leader.y]);
            }
        } else {
            actor.path = [];
        }
    }

    // Whom a follower goes for first, by its way of fighting (`tactic`), of those it would
    // (`test`): one that protects, the nearest after its leader; one that flanks, whom its leader's
    // fighting, if it can see them. Null for none
    #firstFor(actor, leader, test) {
        if (actor.tactic === "protect") {
            // (Its leader's, or on one of theirs that heals or casts: #guards)
            const ward = (id) => this.#guards(actor, leader, id);

            return this.#nearestSeen(actor, (enemy) => test(enemy) && (ward(enemy.target) || ward(enemy.attack?.target)));
        }

        if (actor.tactic === "flank") {
            const engaged = leader.order?.type === "engage" ? leader.order.target : leader.target;
            const foe = engaged === null || engaged === undefined ? null : this.actor(engaged);

            return foe && !foe.dead && foe.map === actor.map && this.hostile(actor, foe) && test(foe) && this.canSee(actor, foe) ? foe : null;
        }

        return null;
    }

    // A follower after someone: a spell at them, if it casts and one's ready and they're in its
    // reach; else after them
    #fightFor(actor, target) {
        actor.target = target.id;
        actor.lastSeen = this.time;
        actor.walkPace = actor.chaseSpeed;

        if (actor.casts && this.#castAt(actor, target)) {
            return;
        }

        this.#pursue(actor, target);
    }

    // Go after a target: attack it if it's within reach, otherwise walk towards it (a creature
    // with a ranged attack not ready yet closing in to strike up close, if it can)
    #pursue(actor, target) {
        // (One that keeps its distance, backing off from one come too near: a goblin bomber, a
        // ranger following a player; one with bombs besides, lobbing one now and then at whoever keeps off: the Goblin King; one
        // that calls its flock to it now and then: the Ant Monster)
        if (((actor.wild?.keep ?? actor.keep) && this.#backOff(actor, target)) || (actor.wild?.bomb && this.#lobs(actor, target)) || (actor.wild?.call && this.#calls(actor, target))) {
            return;
        }

        // (One with moves of its own: standing on guard a while, calling others to it as it's
        // worn down, or one of its own moves now and then: a leap, a blow all round it)
        if ((actor.wild?.stance && this.#onGuard(actor, target)) || (actor.wild?.rally && this.#rallies(actor, target)) || (actor.wild?.moves && this.#moves(actor, target))) {
            return;
        }

        const closing = actor.wild && !actor.wild.keep && this.time < actor.readyAt && ringsApart(actor.square, this.#aimAt(target, actor.square)) > MELEE_REACH && this.#armsAgainst(actor, target).some((attack) => attack.kind === "melee");

        if (!closing && this.#reachable(actor, target) && (!actor.path.length || this.#stopsHere(actor, target))) {
            actor.path = [];
            this.#attack(actor, target);

            return;
        }

        // A new path when the target has moved, or when there's none (at most every REPATH_MS,
        // in case there's no way to it)
        const goal = this.#goalOf(target, actor.square);
        const moved = !same(actor.pathGoal, goal);
        const idle = !actor.path.length;
        const due = this.time - actor.lastPathAt >= REPATH_MS;

        if ((idle && moved) || ((idle || moved) && due)) {
            this.#pathTo(actor, goal, target.footprint ? [goal[0] + 0.5, goal[1] + 0.5] : [target.x, target.y]);
            // (Counted as found in its own step of the REPATH_MS's, this one or the last before
            // it: so its next way after them is found in its own step, turnOf. All who set out
            // after someone in the same step found their way again in the same step, every
            // tenth: a melee's worst steps, 88 ways in one of a hundred's)
            actor.lastPathAt = this.#lastStep(actor, REPATH_MS);
        }
    }

    // Come nearer than it keeps (`wild.keep` metres, or a follower's `keep`: a ranger's), backing
    // off that far again, away from them (KEEP), if it hasn't lately and there's somewhere to go:
    // whether it is. Backing off, it keeps on till it's there
    #backOff(actor, target) {
        const keep = actor.wild?.keep ?? actor.keep;

        if (actor.backing && actor.path.length) {
            return true;
        }

        actor.backing = false;

        if (hypot(target.x - actor.x, target.y - actor.y) >= keep || this.time < (actor.backOffAt ?? 0)) {
            return false;
        }

        actor.backOffAt = this.time + KEEP.every;

        const away = atan2(actor.y - target.y, actor.x - target.x);
        const goal = [Math.floor(actor.x + cos(away) * (keep + KEEP.off)), Math.floor(actor.y + sin(away) * (keep + KEEP.off))];

        try {
            this.#pathTo(actor, nearestFree(this.#squares(actor.map), goal, { within: 2 }));
        } catch {
            // (Nowhere to go that way: cornered)
        }

        actor.backing = actor.path.length > 0;

        return actor.backing;
    }

    // A bomb lobbed (`wild.bomb`: { kind, damage, every, beyond, reach, volley, spread }) at
    // whoever it's after, now and then (every `every` ms), while they keep `beyond` metres off and
    // within its `reach`, in sight (and `volley` at a time, the others about them, `spread` metres
    // off at most: the caves' Goblin King, at whoever's second in its enmity, if they're where it
    // can lob one: FFXIV's tankbuster on the off-tank). A boss's fight's (core/fights.js): from
    // its `phase` on, at whoever of its enemies is furthest off within its reach (`far`: the Troll
    // King's boulder), and leaving what lies where it bursts (`pool`: the Outlaw King's oil,
    // burning). Whether it's thrown
    #lobs(actor, target) {
        const { kind, damage, every, beyond, reach, volley = 1, spread = 0, phase = 0, far: furthest = false } = actor.wild.bomb;

        if (this.time < (actor.bombAt ?? 0) || this.time < actor.readyAt || !actor.armed || phase > (actor.phase ?? 0)) {
            return false;
        }

        const lobbable = (other) => {
            const far = hypot(other.x - actor.x, other.y - actor.y);

            return other.map === actor.map && far >= beyond && far <= reach && this.canSee(actor, other, Math.max(SIGHT, reach));
        };
        const at = (furthest ? this.#farthest(actor, beyond, reach) : null) ?? (volley > 1 ? this.#second(actor, target, lobbable) : null) ?? target;

        if (!lobbable(at)) {
            return false;
        }

        actor.bombAt = this.time + every;
        actor.path = [];
        this.#throwAt(actor, at, { id: kind, kind: "ranged", reach, damage, hitAt: 700, duration: 1300, interval: 1300, stagger: 300, reaction: "crush", animation: "throw", bomb: kind, volley, spread, ...(actor.wild.bomb.pool ? { pool: actor.wild.bomb.pool } : {}) });

        return true;
    }

    // Who's second in one's enmity (ENMITY), after `top`: of those on its table still standing,
    // its enemies, that pass `test`, the one it has the most for (the first of two with as much);
    // null for none
    #second(actor, top, test) {
        let [best, most] = [null, 0];

        for (const id in actor.enmity ?? {}) {
            const [amount, until] = actor.enmity[id];
            const other = id === top.id || until <= this.time ? null : this.actor(id);

            if (other && !other.dead && amount > most && this.hostile(actor, other) && test(other)) {
                [best, most] = [other, amount];
            }
        }

        return best;
    }

    // Its flock called to it (`wild.call`: creatures.js `call`) now and then while it's after
    // someone: the first time `first` ms after it first sets on anyone, then every `every` ms,
    // between blows and on the ground. Calling is a motion of its own that strikes no one (CALL),
    // told as "call" as it would land (#fight), for the host to bring them (host.js #flock):
    // whether it calls
    #calls(actor, target) {
        const { every, first } = actor.wild.call;

        actor.callAt ??= this.time + first;

        if (this.time < actor.callAt || this.time < actor.readyAt || !actor.armed || actor.aloft || target.map !== actor.map) {
            return false;
        }

        actor.callAt = this.time + every;
        actor.path = [];
        this.#throwAt(actor, target, { ...CALL, call: actor.wild.call });

        return true;
    }

    // One of its own moves (`wild.moves`: creatures.js `moves`), each now and then while it's
    // after someone: the first time `first` ms after it first sets on anyone, then every `every`
    // ms, between blows and on the ground, while they're `least` to `most` metres off (and, for a
    // leap, in sight). Each an attack of its own (#fight): a leap (`leap`: LEAP, #leapFor) to
    // land on them, a blow all round it (`quake`, `ahead` 0) or before it, or in a wedge before it
    // (`arc`), several blows (`blows`)...: whether it starts one. A boss's fight's moves each from
    // its `phase` on (#boss), and coming the sooner as it's quicker (`faster`); one at whoever of
    // its enemies is furthest off within its reach (`far`: a charge), not whoever it's after
    #moves(actor, target) {
        if (this.time < actor.readyAt || !actor.armed || actor.aloft || target.aloft || target.map !== actor.map || actor.attack) {
            return false;
        }

        actor.movesAt ??= {};

        for (const move of actor.wild.moves) {
            if ((move.phase ?? 0) > (actor.phase ?? 0)) {
                continue;
            }

            actor.movesAt[move.id] ??= this.time + (move.first ?? 0);

            const at = move.far ? this.#farthest(actor, move.least ?? 0, move.most) : target;
            const far = at ? hypot(at.x - actor.x, at.y - actor.y) : Infinity;

            if (this.time < actor.movesAt[move.id] || !at || at.aloft || far < (move.least ?? 0) || far > (move.most ?? MELEE_REACH + 0.5) || (move.leap && !this.canSee(actor, at, Math.max(SIGHT, move.most)))) {
                continue;
            }

            const landing = move.leap ? this.#leapFor(actor, at) : null;

            if (move.leap && !landing) {
                continue;
            }

            actor.movesAt[move.id] = this.time + Math.round(move.every / (actor.faster ?? 1));
            actor.path = [];
            this.#throwAt(actor, at, move, landing ? { leap: landing } : {});

            if (landing) {
                this.#emit("leap", { id: actor.id, target: at.id, map: actor.map, from: [actor.x, actor.y], to: [landing.x, landing.y], lift: move.leap.lift, land: move.hitAt, up: move.leap.up });
            }

            return true;
        }

        return false;
    }

    // Where a leap at someone lands (LEAP): `short` of them, as far that way as the ground's clear,
    // a quarter of a metre at a time; on the nearest free square there. Null if it can't go
    // anywhere (cornered, or there's nowhere free)
    #leapFor(actor, target) {
        const far = hypot(target.x - actor.x, target.y - actor.y);
        const [dx, dy] = [(target.x - actor.x) / far, (target.y - actor.y) / far];
        let [tx, ty] = [actor.x, actor.y];

        for (let step = 0.25; step <= far - LEAP.short + 1e-9; step += 0.25) {
            const at = [actor.x + dx * step, actor.y + dy * step];

            if (!this.#clear(actor.map, at, actor)) {
                break;
            }

            [tx, ty] = at;
        }

        if (hypot(tx - actor.x, ty - actor.y) < 1) {
            return null;
        }

        let square = [Math.floor(tx), Math.floor(ty)];

        if (this.#occupied(actor.map, square, actor)) {
            try {
                square = nearestFree(this.#squares(actor.map), square, { taken: this.#others(actor.map, actor), within: 2 });
                [tx, ty] = [square[0] + 0.5, square[1] + 0.5];
            } catch {
                return null;
            }
        }

        return { x: tx, y: ty, square };
    }

    // Standing on guard (`wild.stance`: creatures.js `stance`): now and then (the first time `first`
    // ms after it first sets on anyone, then every `every` ms), between blows, with whoever it's
    // after within `within` metres, it stops and holds its guard up `ms` ms, turning after them no
    // faster than `turn` degrees a second: blows and shots from in front of it (no more than
    // `front` degrees off the way it faces) caught as a shield catches them (`chance`, `share`:
    // #blocks), not from behind it or its sides; so it's got round. Told as "guard": { id, target,
    // until }.
    // Whether it's on guard
    #onGuard(actor, target) {
        const { every, first, ms, chance, share, within, turn, front } = actor.wild.stance;

        if (actor.onGuard) {
            if (this.time < actor.onGuard.until && !actor.dead) {
                // (Not turning while it's staggered: no more than a step's turn since it last did)
                const most = ((turn * Math.PI) / 180) * (Math.min(STEP_MS, this.time - actor.onGuard.at) / 1000);
                const off = wrapAngle(atan2(target.x - actor.x, target.y - actor.y) - actor.facing);

                actor.path = [];
                actor.facing = wrapAngle(actor.facing + Math.max(-most, Math.min(most, off)));
                actor.onGuard.at = this.time;

                return true;
            }

            actor.shield = actor.onGuard.shield;
            actor.onGuard = null;

            return false;
        }

        actor.guardAt ??= this.time + first;

        if (this.time < actor.guardAt || this.time < actor.readyAt || actor.attack || !actor.armed || actor.aloft || target.map !== actor.map || hypot(target.x - actor.x, target.y - actor.y) > within) {
            return false;
        }

        actor.guardAt = this.time + every + ms;
        actor.onGuard = { until: this.time + ms, at: this.time, shield: actor.shield ?? null };
        actor.shield = { chance, share, spells: false, front: cos((front * Math.PI) / 180) };
        actor.path = [];
        actor.facing = atan2(target.x - actor.x, target.y - actor.y);
        this.#emit("guard", { id: actor.id, target: target.id, until: actor.onGuard.until });

        return true;
    }

    // Off guard once its time's up, or it's fallen (#onGuard), whatever it's doing then (stunned,
    // after no one): the shield it had before, if any, back
    #offGuard(actor) {
        if (actor.onGuard && (actor.dead || this.time >= actor.onGuard.until)) {
            actor.shield = actor.onGuard.shield;
            actor.onGuard = null;
        }
    }

    // --- A boss's own fight (core/fights.js FIGHTS) ---

    /**
     * A boss's hand-made fight (its `wild.fight`: core/fights.js), from when it's begun (struck,
     * or set on anyone: `fightSince`, `phase` 0). Each of its `phases` in turn at its mark
     * (`below`: its hit points that share or fewer of its most), told as "phase" ({ id, map,
     * phase, told, objects }: the host sets out what's to be broken, host.js #fightPhase); what
     * each has holding till a later one says otherwise (#stage): its blows and moves the quicker
     * (`faster`), what falls across its arena (`falls`: #drop), its hurts regrown so much a second
     * unless it's burnt lately (`regrow`: { share, stop }), healed by what it deals (`drain`),
     * shielded (`shield`: #shieldOf). Fought too long (`enrage`: { after, every, radius, damage,
     * kind, told } ms it's been after anyone), a blast across all of its arena every so often till
     * it's down or they are. And what's set out in an arena to be broken that hatches (its
     * `wild.hatch`: { kind, count, most, every, first, down, reach }): calling them out of it
     * (told as "call", as #calls), at whoever's nearest
     */
    #boss(actor) {
        if (actor.wild?.hatch && !actor.dead) {
            this.#hatch(actor);
        }

        const fight = actor.wild?.fight;

        if (!fight || actor.dead) {
            return;
        }

        const phases = fight.phases ?? [];

        if (!Number.isFinite(actor.fightSince)) {
            if (actor.target === null && actor.hp >= actor.maxHp) {
                return;
            }

            Object.assign(actor, { fightSince: this.time, phase: 0, fought: 0, faster: phases[0]?.faster ?? 1, fallsAt: null });

            if (phases[0]?.told || phases[0]?.objects) {
                this.#emit("phase", { id: actor.id, map: actor.map, phase: 0, ...(phases[0].told ? { told: phases[0].told } : {}), ...(phases[0].objects ? { objects: structuredClone(phases[0].objects) } : {}) });
            }
        }

        while (actor.phase + 1 < phases.length && actor.hp <= actor.maxHp * phases[actor.phase + 1].below) {
            actor.phase++;

            const { told = null, objects = null, faster = null } = phases[actor.phase];

            actor.faster = faster ?? actor.faster;
            actor.fallsAt = null;
            this.#emit("phase", { id: actor.id, map: actor.map, phase: actor.phase, ...(told ? { told } : {}), ...(objects ? { objects: structuredClone(objects) } : {}) });
        }

        if (actor.target !== null) {
            actor.fought += STEP_MS;
        }

        const falls = this.#stage(actor, "falls");

        if (falls && actor.target !== null) {
            actor.fallsAt ??= this.time + (falls.first ?? falls.every);

            if (this.time >= actor.fallsAt) {
                actor.fallsAt = this.time + falls.every;
                this.#drop(actor, falls);
            }
        }

        const regrow = this.#stage(actor, "regrow");

        if (regrow && actor.hp < actor.maxHp && this.time >= (actor.regrowAt ?? 0)) {
            actor.regrowAt = this.time + 1000;

            if (this.time - (actor.burntAt ?? -Infinity) >= regrow.stop) {
                const before = actor.hp;

                actor.hp = Math.min(actor.maxHp, actor.hp + Math.max(1, Math.round(actor.maxHp * regrow.share)));
                this.#emit("healed", { id: actor.id, by: actor.id, spell: null, amount: actor.hp - before, hp: actor.hp, maxHp: actor.maxHp, cured: [], regrown: true });
            }
        }

        const enrage = fight.enrage;

        if (enrage && actor.fought >= enrage.after) {
            if (!actor.enraged) {
                Object.assign(actor, { enraged: true, enrageAt: this.time + (enrage.first ?? 0) });
                this.#emit("phase", { id: actor.id, map: actor.map, phase: actor.phase, enraged: true, ...(enrage.told ? { told: enrage.told } : {}) });
            }

            if (this.time >= actor.enrageAt) {
                actor.enrageAt = this.time + enrage.every;
                this.#blast(actor, actor, actor.map, actor.x, actor.y, { radius: enrage.radius, damage: enrage.damage, power: actor.power?.melee ?? 1, toss: enrage.toss ?? 0.4, kind: enrage.kind, heart: [actor.x, actor.y], element: enrage.element ?? null, stagger: 400 });
            }
        }
    }

    // What a boss's fight has (#boss) as it is now: as its latest phase so far that says (`key`),
    // else null
    #stage(actor, key) {
        const phases = actor.wild?.fight?.phases ?? [];

        for (let k = Math.min(actor.phase ?? 0, phases.length - 1); k >= 0; k--) {
            if (phases[k][key] !== undefined) {
                return phases[k][key];
            }
        }

        return null;
    }

    // How much of a blow a boss takes, shielded by what's about its arena (its fight's `shield`:
    // { kind, least, share }, #boss): `share` of it while `least` or more of that kind still
    // stand on its map (the Ant Monster's egg clutches); all of it otherwise, and anyone else
    #shieldOf(target) {
        const shield = target.wild?.fight ? this.#stage(target, "shield") : null;

        if (!shield) {
            return 1;
        }

        let standing = 0;

        for (const other of this.actors) {
            if (!other.dead && other.map === target.map && other.wild?.creature === shield.kind) {
                standing++;
            }
        }

        return standing >= shield.least ? shield.share : 1;
    }

    // What falls across a boss's arena (its fight's `falls`, #boss): `under` of those it's against
    // (its enemies on its map within `reach` of it, chosen by chance), a circle under each, and
    // `count` more on clear ground within `reach` of it; each `radius` metres round, shown on the
    // ground (told as "telegraph", as a blow's warning is, `fall` its kind) and coming down
    // `delay` ms later (#falling)
    #drop(actor, { under = 0, count = 0, reach = 12, radius, delay, damage, kind, element = "earth", afflict = null, toss = 0, pool = null }) {
        const foes = this.#standingNear(actor.map, actor.x, actor.y, reach, actor).filter((other) => !other.wild?.object);
        const spots = [];

        for (let k = 0; k < under && foes.length; k++) {
            const [one] = foes.splice(Math.floor(this.random.next() * foes.length), 1);

            spots.push([one.x, one.y]);
        }

        for (let k = 0, tries = 0; k < count && tries < count * 4; tries++) {
            const angle = this.random.next() * Math.PI * 2;
            const off = reach * Math.sqrt(this.random.next());
            const at = [actor.x + cos(angle) * off, actor.y + sin(angle) * off];

            if (this.#clear(actor.map, at)) {
                spots.push(at);
                k++;
            }
        }

        for (const [x, y] of spots) {
            const fall = { id: this.nextFall++, map: actor.map, x, y, radius, lands: this.time + delay, damage: [...damage], power: actor.power?.melee ?? 1, kind, element, afflict: afflict ? { ...afflict } : null, toss, pool: pool ? structuredClone(pool) : null, by: actor.id, team: actor.team, caster: actor.kind };

            this.falls.push(fall);
            this.#emit("telegraph", { id: actor.id, map: actor.map, x, y, radius, lands: fall.lands, fall: kind });
        }
    }

    // What's falling on a boss's arena come down (#drop): a blast where it lands (#blast: its
    // boss's enemies in it hurt, thrown as it has it), and what it leaves there (`pool`: #lay)
    #falling() {
        for (const fall of [...this.falls]) {
            if (this.time < fall.lands) {
                continue;
            }

            this.falls.splice(this.falls.indexOf(fall), 1);

            const by = this.actor(fall.by);
            const side = by ?? { id: fall.by, team: fall.team, kind: fall.caster };

            this.#blast(by && !by.dead ? by : null, side, fall.map, fall.x, fall.y, { radius: fall.radius, damage: fall.damage, power: fall.power, toss: fall.toss, kind: fall.kind, element: fall.element, afflict: fall.afflict, stagger: 300 });

            if (fall.pool) {
                this.#lay(side, fall.map, fall.x, fall.y, fall.pool, rollDamage(fall.pool, this.random) * fall.power);
            }
        }
    }

    // Something in a boss's arena that hatches (`wild.hatch`, #boss): the first time `first` ms
    // after it's set out, then every `every` ms, while any it's against are within `reach` of it,
    // calling `count` of `kind` out of it (as many at most about it as `most`: host.js #flock),
    // after whoever's nearest
    #hatch(actor) {
        const { kind, count, most, every, first = every, down = null, reach = 30, title = null } = actor.wild.hatch;

        actor.hatchAt ??= this.time + first;

        if (this.time < actor.hatchAt) {
            return;
        }

        actor.hatchAt = this.time + every;

        const near = this.#nearestEnemy(actor, () => true, reach);

        if (near) {
            this.#emit("call", { id: actor.id, target: near.id, kind, count: [...count], most, ...(down === null ? {} : { down }), ...(title ? { title } : {}), map: actor.map, x: actor.x, y: actor.y, hatched: true });
        }
    }

    // Whoever of `actor`'s enemies on its map is furthest off it, `least` to `most` metres, that
    // it can see (a boss's charge or boulder, `far`); null for none
    #farthest(actor, least, most) {
        let [best, far] = [null, -1];

        for (const other of this.#standingNear(actor.map, actor.x, actor.y, most)) {
            const off = other.map === actor.map && !other.dead && !other.wild?.object ? hypot(other.x - actor.x, other.y - actor.y) : -1;

            if (off >= least && off <= most && off > far && this.hostile(actor, other) && this.canSee(actor, other, Math.max(SIGHT, most))) {
                [best, far] = [other, off];
            }
        }

        return best;
    }

    // Calling others to it as it's worn down (`wild.rally`: creatures.js `rally`): once at each of
    // its marks (`below`: its hit points that share or fewer of its most, in turn), between blows
    // and on the ground, a motion of its own (CALL, as `animation`, `hitAt`, `duration` have it)
    // that brings its `call` (as #calls': `kind`, `count`, `down` tiers under its own, `title`):
    // whether it rallies
    #rallies(actor, target) {
        const mark = actor.wild.rally.findIndex((one, k) => !actor.rallied?.includes(k) && actor.hp <= actor.maxHp * one.below);

        if (mark < 0 || this.time < actor.readyAt || actor.attack || !actor.armed || actor.aloft || target.map !== actor.map) {
            return false;
        }

        const { call, animation = "call", hitAt = CALL.hitAt, duration = CALL.duration } = actor.wild.rally[mark];

        actor.rallied = [...(actor.rallied ?? []), mark];
        actor.path = [];
        this.#throwAt(actor, target, { ...CALL, id: "rally", animation, hitAt, duration, interval: duration, call });

        return true;
    }

    // Start throwing a bomb at someone (an attack whose `bomb` says which: BOMBS), calling (`call`:
    // #calls, #rallies) or one of its own moves (#moves: a leap's, where it lands, `leap`), facing
    // them; let go, called or landing as the attack's blow would land (#fight)
    #throwAt(actor, target, attack, more = {}) {
        actor.facing = atan2(target.x - actor.x, target.y - actor.y);
        // (A blow in a wedge before it: struck the way it was shown, whichever way it's turned by then)
        actor.attack = { attack, target: target.id, start: this.time, struck: false, ...(attack.quake?.arc ? { aim: actor.facing } : {}), ...more };
        actor.readyAt = Math.max(actor.readyAt, this.time + attack.interval);
        this.unbuff(actor.id, "invisibility");
        this.#emit("attack", { id: actor.id, target: target.id, weapon: actor.weapon, attack: attack.id, animation: attack.animation, duration: attack.duration, hitAt: attack.hitAt });
        this.#telegraphs(actor, attack);
    }

    // A blow that shakes the ground (`quake`) and gives warning of it (`telegraph`): told as
    // "telegraph", where it'll land and how far it'll reach, and when (`lands`, the battle's time),
    // so it can be shown on the ground before it does (a leap's, where it lands; a wedge's, from
    // where it stands, which way and how wide: `facing`, `arc` degrees)
    #telegraphs(actor, attack) {
        if (!attack.quake || !attack.telegraph) {
            return;
        }

        const { ahead, radius, arc = null } = attack.quake;
        const leap = actor.attack?.leap ?? null;
        const [x, y] = leap ? [leap.x, leap.y] : [actor.x + sin(actor.facing ?? 0) * ahead, actor.y + cos(actor.facing ?? 0) * ahead];

        this.#emit("telegraph", { id: actor.id, map: actor.map, x, y, radius, lands: this.time + attack.hitAt, ...(arc ? { arc, facing: actor.facing ?? 0 } : {}) });
    }

    /**
     * Can `actor` attack `target` from where they stand (on the same map, within reach, and seen
     * for ranged: looked for as far as the shot reaches, a bow's past where anyone looks round; up
     * close, not one on an army's camp's walkway from the lane under it, nor down: #apart; nor
     * either of them up in the air: #armsAgainst)?
     */
    #reachable(actor, target) {
        if (actor.map !== target.map) {
            return false;
        }

        const attack = chooseAttack(this.#armsAgainst(actor, target), actor.square, this.#aimAt(target, actor.square));

        if (attack?.kind === "melee") {
            return !this.#apart(actor.map, [actor.x, actor.y], [target.x, target.y]);
        }

        return attack !== null && this.canSee(actor, target, Math.max(SIGHT, attack.reach));
    }

    // What `actor` can strike `target` with: any of its attacks, but none up close with either of
    // them up in the air (#hover)
    #armsAgainst(actor, target) {
        return actor.aloft || target.aloft ? actor.arms.filter(({ kind }) => kind !== "melee") : actor.arms;
    }

    /**
     * One of the wild's creatures that lurks (its `wild.lurk`: creatures.js `lurk`, a black
     * widow), hanging unseen under the roof over where it is: no one's enemy, nor anyone its
     * (hostile), till an enemy it can see (and has noticed: not Invisible) comes within `within`
     * squares of beneath it. Then it drops on its thread, landing `drop` ms later where it is,
     * stunned till then, and sets on them. Told as "drop": { id, target, until (ms) }.
     */
    #lurk(actor) {
        const { within, drop } = actor.wild.lurk;
        const prey = this.#nearestEnemy(actor, (other) => this.canSee(actor, other), within, (other) => this.#hostile(other, actor));

        if (!prey) {
            return;
        }

        actor.lurking = false;
        actor.droppedAt = this.time;
        actor.stunnedUntil = Math.max(actor.stunnedUntil, this.time + drop);
        actor.target = prey.id;
        actor.path = [];
        this.#emit("drop", { id: actor.id, target: prey.id, until: this.time + drop });
    }

    /**
     * One of the wild's creatures that takes to the air once it's badly hurt (its `wild.hover`:
     * creatures.js `hover`): at `below` its hit points or fewer, fighting someone, between blows
     * and free to, it goes up (`rise` ms), stays up there (`ms`), and comes down again (`rise`),
     * not to go up again for `every` ms. While it's off the ground (`aloft`), no blow up close
     * reaches it nor any of its own reaches down (#armsAgainst), it starts nothing it wouldn't be
     * done with before it comes down (#attack), and going up or down it stays where it is
     * (#rising). Told as "aloft": { id, from, down, landed } (ms), going up; dead, it falls (#die).
     */
    #hover(actor) {
        const hover = actor.wild?.hover;

        if (!hover || actor.dead) {
            return;
        }

        if (actor.aloft) {
            if (this.time >= actor.aloft.landed) {
                actor.aloft = null;
                actor.hoverAt = this.time + hover.every;
            }

            return;
        }

        const ready = this.time >= (actor.hoverAt ?? 0) && this.time >= actor.staggeredUntil && this.time >= actor.stunnedUntil && !actor.attack && !actor.casting;

        if (!ready || actor.target === null || actor.hp > actor.maxHp * hover.below) {
            return;
        }

        actor.aloft = { from: this.time, down: this.time + hover.rise + hover.ms, landed: this.time + hover.rise * 2 + hover.ms };
        actor.path = [];
        actor.readyAt = Math.max(actor.readyAt, this.time + hover.rise);
        this.#emit("aloft", { id: actor.id, ...actor.aloft });
    }

    // Going up into the air, or coming down out of it (#hover): staying where it is meanwhile
    #rising(actor) {
        const aloft = actor.aloft;

        return Boolean(aloft) && (this.time < aloft.from + (aloft.landed - aloft.down) || this.time >= aloft.down);
    }

    // Where `actor` aims at `target` from `from` (squares): its own square; or, standing over more
    // (a fortification's `footprint`), the one of them nearest; or, under it (the colossal's body
    // over them), the one of them next to theirs
    #aimAt(target, from) {
        const box = target.footprint;

        if (!box) {
            return target.square;
        }

        const at = [Math.min(box[2], Math.max(box[0], from[0])), Math.min(box[3], Math.max(box[1], from[1]))];

        return same(at, from) ? [from[0] + (from[0] < box[2] ? 1 : -1), from[1]] : at;
    }

    // Where `actor` goes to get at `target` from `from`: its square; or, standing over more, the
    // square just outside them nearest
    #goalOf(target, from) {
        const box = target.footprint;

        return box ? [Math.min(box[2] + 1, Math.max(box[0] - 1, from[0])), Math.min(box[3] + 1, Math.max(box[1] - 1, from[1]))] : target.square;
    }

    // A fortification (KINDS fort): the nearest enemy within reach of its loops shot at, whatever
    // else; never moving
    #hold(actor) {
        // (Looked for no further off than its loops reach: all it could shoot at)
        const target = this.#nearestEnemy(actor, (enemy) => this.#reachable(actor, enemy), longestReach(actor.arms) + 1, null, true);

        actor.target = target?.id ?? null;

        if (target) {
            this.#attack(actor, target);
        }
    }

    /**
     * Why `actorId` couldn't shoot `targetId` from where they stand, with what they hold ("range":
     * further than it reaches, or elsewhere; "sight": something in the way; "dark": too far to see
     * in the light there is: whyUnseen), or null if they could: for a
     * shot made stronger (an aimed shot), refused before it's ready again.
     */
    shotAt(actorId, targetId) {
        const [actor, target] = [this.actor(actorId), this.actor(targetId)];
        const reach = Math.max(0, ...actor.arms.filter(({ kind }) => kind === "ranged").map(({ reach }) => reach));

        if (!target || target.map !== actor.map || distanceBetween(actor.square, this.#aimAt(target, actor.square)) > reach) {
            return "range";
        }

        return this.whyUnseen(actor, target, Math.max(SIGHT, reach));
    }

    // Is someone within a guard's leash of its post, or of the round it walks (always, for those
    // with none), or within what it holds (`holds`: a box of squares, [x0, y0, x1, y1]: a camp's
    // stockade, host.js #holdStockade), or one who's struck it lately (DEFEND_MS: it defends
    // itself), however far (but not by one holding a line of battle, its formation's `hold`: it
    // keeps its place under the enemy's arrows)?
    #leashed(actor, other) {
        const [x, y] = other?.square ?? [];
        const held = actor.holds && x >= actor.holds[0] && y >= actor.holds[1] && x <= actor.holds[2] && y <= actor.holds[3];
        const struck = (actor.struckBy?.[other?.id] ?? -Infinity) > this.time && !this.formations[actor.formation?.id]?.hold;

        return !actor.leash || !other || (other.map === actor.spawnMap && (held || offRound(actor.patrol, other.square) <= actor.leash || struck));
    }

    // The nearest enemy on its map that it's noticed (not unseen: Invisibility), within `within`
    // squares each way, that passes `test` (an enemy: one `enemy` of it, as hostile has it). With
    // `wide`, those standing over more than their own square too, however far off their middles
    // are (a `footprint`: what's within reach of one is its nearest square, #aimAt)
    #nearestEnemy(actor, test, within = Infinity, enemy = null, wide = false) {
        const from = inner("battle.search");
        const nearest = this.#nearestOf(actor, test, within, enemy, wide);

        outer(from);

        return nearest;
    }

    // (#nearestEnemy's answer)
    #nearestOf(actor, test, within, enemy, wide) {
        const actors = this.actors;
        const square = actor.square;
        const work = this.#work;
        let best = null;
        let bestDistance = Infinity;
        let bestK = Infinity;

        work.searches++;

        // (One looked at: the cheap checks first, and `test` for none no nearer than the nearest yet)
        const look = (k, far = false) => {
            const other = actors[k];

            work.looks++;

            if (other.dead || other.map !== actor.map || STANDS.has(other.kind) || (!far && !this.#near(actor, other, within))) {
                return;
            }

            if (Math.abs(square[0] - other.square[0]) > bestDistance || Math.abs(square[1] - other.square[1]) > bestDistance) {
                return;
            }

            const distance = distanceBetween(square, other.square);

            if ((distance < bestDistance || (distance === bestDistance && k < bestK)) && (enemy ? enemy(other) : this.hostile(other, actor)) && this.#noticed(actor, other) && test(other)) {
                best = other;
                bestDistance = distance;
                bestK = k;
            }
        };

        if (within === Infinity || !Battle.indexing) {
            for (let k = 0; k < actors.length; k++) {
                look(k, wide && Boolean(actors[k].footprint));
            }

            return best;
        }

        // (Among those near only: the rings of cells round its own cell walked in place, the
        // nearest first, and none gone on to that's too far off to hold anyone nearer than the
        // nearest yet. Anyone in a cell r rings out is at least r - 1 cells' width off, less how far
        // they may have gone since the index was made, and a square's rounding)
        const index = this.#indexed();
        const cells = index.cells.get(actor.map);
        const small = index.small;

        // (Those over more than their square, wherever they stand: looked at twice, if they're
        // near too, which changes nothing)
        for (let i = 0; wide && i < index.wide.length; i++) {
            look(index.wide[i], true);
        }

        if (!cells) {
            return best;
        }

        const x = square[0] + 0.5;
        const y = square[1] + 0.5;
        const out = within + 1 + INDEX_SLACK;
        const cx = Math.floor(x / INDEX_CELL);
        const cy = Math.floor(y / INDEX_CELL);
        const left = Math.floor((x - out) / INDEX_CELL);
        const right = Math.floor((x + out) / INDEX_CELL);
        const top = Math.floor((y - out) / INDEX_CELL);
        const bottom = Math.floor((y + out) / INDEX_CELL);
        const rings = Math.max(cx - left, right - cx, cy - top, bottom - cy);

        for (let r = 0; r <= rings; r++) {
            if ((r - 1) * INDEX_CELL - INDEX_SLACK - 2 > bestDistance) {
                break;
            }

            for (let ny = Math.max(top, cy - r); ny <= Math.min(bottom, cy + r); ny++) {
                for (let nx = Math.max(left, cx - r); nx <= Math.min(right, cx + r); nx++) {
                    if (Math.max(Math.abs(nx - cx), Math.abs(ny - cy)) === r) {
                        const list = cells.get(cellOf(nx, ny, small));

                        for (let i = 0; list && i < list.length; i++) {
                            look(list[i]);
                        }
                    }
                }
            }
        }

        return best;
    }

    // The nearest enemy it can see that passes `test` (none further than it can see: SIGHT, or
    // further for one of the wild's that sees further, its `sight`: an elite, creatures.js ELITES;
    // or for one that looks further, its own `sight`: an invasion's close fighters, charging)
    #nearestSeen(actor, test = () => true) {
        const sight = this.#sightOf(actor);

        return this.#nearestEnemy(actor, (enemy) => this.canSee(actor, enemy, sight) && test(enemy), sight);
    }

    // How far a character looks for enemies (squares: #nearestSeen). A siege engine as far as it
    // reaches: its crew watch for it
    #sightOf(actor) {
        return actor.wild?.sight ?? actor.sight ?? (actor.engine ? Math.max(SIGHT, longestReach(actor.arms)) : SIGHT);
    }

    // The nearest player it can see that passes `test`, as #nearestSeen finds them, looked for
    // among the players only: what one set on no one asks between its looks round (RETHINK_MS), so
    // a player's noticed in the step they come into sight. Of two as near, the first
    #playerSeen(actor, test) {
        this.#work.playerAsks++;

        const sight = this.#sightOf(actor);
        let best = null;
        let bestDistance = Infinity;

        // (Those the index has near enough to be seen, of the players standing as the step began,
        // in their order: the nearest of them, and of two as near the first, as of them all)
        if (this.#heroesIndexed()) {
            const count = this.#heroesNearSquare(actor, sight);
            const near = this.#nearHeroes;
            const upright = this.#upright;

            this.#heroAsking = true;

            for (let i = 0; i < count; i++) {
                const player = this.actors[near[i]];

                this.#work.playerPairs++;

                if (!upright.has(player) || player.dead || player.map !== actor.map || !this.#near(actor, player, sight)) {
                    continue;
                }

                const distance = distanceBetween(actor.square, player.square);

                if (distance < bestDistance && this.hostile(player, actor) && this.#noticed(actor, player) && this.canSee(actor, player, sight) && test(player)) {
                    best = player;
                    bestDistance = distance;
                }
            }

            this.#heroAsking = false;

            return best;
        }

        this.#work.playerPairs += this.#players.length;

        if (!Battle.sparing) {
            for (const player of this.#players) {
                if (player.dead || player.map !== actor.map || !this.#near(actor, player, sight)) {
                    continue;
                }

                const distance = distanceBetween(actor.square, player.square);

                if (distance < bestDistance && this.hostile(player, actor) && this.#noticed(actor, player) && this.canSee(actor, player, sight) && test(player)) {
                    best = player;
                    bestDistance = distance;
                }
            }

            return best;
        }

        // (By their places in the list, as #drawnTo goes through them: nothing made for it)
        const players = this.#players;

        for (let i = 0; i < players.length; i++) {
            const player = players[i];

            if (player.dead || player.map !== actor.map || !this.#near(actor, player, sight)) {
                continue;
            }

            const distance = distanceBetween(actor.square, player.square);

            if (distance < bestDistance && this.hostile(player, actor) && this.#noticed(actor, player) && this.canSee(actor, player, sight) && test(player)) {
                best = player;
                bestDistance = distance;
            }
        }

        return best;
    }

    // The enemy the nearest of its own it can see (on its rounds or at its post, too) is fighting,
    // if it's an enemy of its as well, noticed, and within its leash: the alarm raised, it comes to
    // their help though the enemy's further off than it can see (or hidden from it)
    #alarmed(actor) {
        let best = null;
        let bestDistance = Infinity;
        let bestK = Infinity;

        // (The cheap checks first, and sight last. Of two as near, the first)
        const count = this.#nearSquare(actor, SIGHT);
        const near = this.#found;

        for (let i = 0; i < count; i++) {
            const k = near[i];
            const other = this.actors[k];

            if (other === actor || other.dead || other.target === null || other.ai !== "patrol" || other.team !== actor.team || other.map !== actor.map || !this.#near(actor, other, SIGHT)) {
                continue;
            }

            const foe = this.actor(other.target);
            const distance = distanceBetween(actor.square, other.square);

            // (Not those hacking at a palisade: no help wanted there but their own: core/host.js #hack)
            if ((distance < bestDistance || (distance === bestDistance && k < bestK)) && foe && !foe.dead && !STANDS.has(foe.kind) && foe.map === actor.map && this.hostile(foe, actor) && this.#noticed(actor, foe) && this.#leashed(actor, foe) && this.#roomOn(actor, foe) && this.canSee(actor, other)) {
                best = foe;
                bestDistance = distance;
                bestK = k;
            }
        }

        return best;
    }

    // Could two characters be within `reach` of each other: no more than that many squares apart
    // either way? (Cheap, before anything dearer: how their peoples stand, what's between them)
    #near(a, b, reach) {
        return Math.abs(a.square[0] - b.square[0]) <= reach && Math.abs(a.square[1] - b.square[1]) <= reach;
    }

    // --- Formations, casters and healers, and the player first ---

    // Each formation on the march: walked on towards where it's going at its speed, facing that
    // way, and there, standing; or, standing, one that advances (ADVANCE) towards the enemy
    // nearest it, till its front's on them. Not while any of it's fighting (HOLD_MS), unless it's
    // charging: then on till it's there, where it stops charging
    #march() {
        for (const [id, formation] of Object.entries(this.formations)) {
            if (this.time >= formation.closeAt) {
                formation.closeAt = this.time + CLOSE_MS;
                this.#closeRanks(id, formation);
            }

            if (this.time - formation.engagedAt < HOLD_MS && !formation.broken && !formation.charge) {
                continue;
            }

            const sighted = !formation.to && formation.advance ? this.#closingWith(formation) : null;
            const goal = formation.to ?? (sighted ? [sighted.x, sighted.y] : null);

            if (!goal) {
                continue;
            }

            const [dx, dy] = [goal[0] - formation.anchor[0], goal[1] - formation.anchor[1]];
            const distance = hypot(dx, dy);
            const step = (formation.speed * STEP_MS) / 1000;

            if (!formation.to && distance <= ADVANCE.to) {
                continue;
            }

            if (distance <= step) {
                formation.anchor = [...formation.to];
                formation.to = null;
                formation.charge = false;
            } else {
                formation.anchor = [formation.anchor[0] + (dx / distance) * step, formation.anchor[1] + (dy / distance) * step];
                formation.facing = atan2(dx, dy);
            }
        }
    }

    // A formation's ranks closed over its fallen (or opened for any who've joined it), as a line's
    // are: its line laid out again for those of it there are now (core/formation.js placesOf),
    // and each place, the front ranks first and the middle of a rank before its ends, taken by
    // whoever of its role was nearest it (of two as near, the first), so the ranks behind step up
    // into the gaps in front and the line narrows as it thins; with none of its shield line left,
    // its two-handers its front
    #closeRanks(id, formation) {
        const members = this.actors.filter((actor) => !actor.dead && actor.formation?.id === id);

        // (As many as when they were last closed, and none fallen or joined since: #regroup)
        if (members.length === formation.strength) {
            return;
        }

        formation.strength = members.length;

        const roles = members.map((member) => member.formation.role ?? "front");
        const places = placesOf(roles, formation.layout ?? undefined);
        const byRole = new Map();

        roles.forEach((role, k) => {
            const each = byRole.get(role) ?? byRole.set(role, { places: [], members: [] }).get(role);

            each.places.push(places[k]);
            each.members.push(members[k]);
        });

        for (const each of byRole.values()) {
            const left = [...each.members];

            each.places.sort(([ra, ba], [rb, bb]) => ba - bb || Math.abs(ra) - Math.abs(rb) || ra - rb);

            for (const [right, back] of each.places) {
                let best = 0;
                let bestDistance = Infinity;

                left.forEach(({ formation: { slot } }, k) => {
                    const [dx, dy] = [slot[0] - right, slot[1] - back];

                    if (dx * dx + dy * dy < bestDistance) {
                        [best, bestDistance] = [k, dx * dx + dy * dy];
                    }
                });

                left.splice(best, 1)[0].formation.slot = [right, back];
            }
        }
    }

    // One of a formation fallen, joined or taken out: its ranks to be closed again at its next
    // look (#closeRanks), however many it then has. (By its count alone, one fallen and another
    // joined in the same second left the gap open and the newcomer where it was put)
    #regroup(actor) {
        const formation = actor.formation ? this.formations[actor.formation.id] : null;

        if (formation) {
            formation.strength = null;
        }
    }

    // The enemy a formation that advances is closing with: the nearest to one of it within
    // ADVANCE.sight (looked for again every RETHINK_MS, meanwhile the same while it lives), or none
    #closingWith(formation) {
        if (this.time >= formation.lookAt) {
            const member = formation.member === null ? null : this.actor(formation.member);

            formation.lookAt = this.time + RETHINK_MS;
            formation.sighted = member && !member.dead ? (this.#nearestEnemy(member, () => true, ADVANCE.sight)?.id ?? null) : null;
        }

        const sighted = formation.sighted === null ? null : this.actor(formation.sighted);

        return sighted && !sighted.dead ? sighted : null;
    }

    // One in a formation: its post where its place in it is now (and facing the way it faces); its
    // formation told it's fighting, if it is
    #keepRank(actor) {
        const formation = this.formations[actor.formation.id];

        if (!formation) {
            return;
        }

        const [x, y] = actor.formation.post ?? placeAt(formation, actor.formation.slot);
        const post = [Math.floor(x), Math.floor(y)];

        if (actor.patrol?.length !== 1 || !same(actor.patrol[0], post)) {
            actor.patrol = [post];
            actor.patrolIndex = 0;
        }

        actor.post = actor.formation.facing ?? formation.facing;
        formation.member = actor.id;

        if (actor.target !== null) {
            formation.engagedAt = this.time;
        }
    }

    // Who's after whom as the step begins (#inFight); the players in the battle, and how many of
    // their enemies are set on each, up close and from afar (#drawnTo)
    #mustered() {
        this.#noted();
        this.#listed();
    }

    // The step's lists of the players (#noted) kept for whoever asks the index after the players
    // near it (#heroesNear): which of them stand as the step begins, and the roster they're of
    #listed() {
        const upright = this.#upright;
        const players = this.#players;
        const muster = this.#musterOf;

        let same = upright.size === players.length;

        this.#heroAsking = false;

        for (let i = 0; same && i < players.length; i++) {
            same = upright.has(players[i]);
        }

        // (Made again only when who stands has changed: most steps no one's fallen or risen)
        if (!same) {
            upright.clear();

            for (let i = 0; i < players.length; i++) {
                upright.add(players[i]);
            }
        }

        muster.actors = this.actors;
        muster.length = this.actors.length;
        muster.roster = this.#roster;
    }

    // (#mustered's lists)
    #noted() {
        const chasers = this.#chasers;
        const chasing = (id, by) => id !== null && id !== undefined && (chasers.get(id) ?? chasers.set(id, []).get(id)).push(by);

        chasers.clear();

        if (Battle.mustering) {
            // (The players from the list kept of them, #cast, not looked for among everyone twice
            // over; into the lists the step keeps, which are its own: who's a player, and who of
            // them stands, as the step begins)
            const cast = this.#castOf();
            const heroes = this.#heroes;
            const players = this.#players;
            const standing = this.#standing;
            const actors = this.actors;

            heroes.length = 0;
            players.length = 0;
            standing.clear();
            this.#onPlayers.clear();

            for (let i = 0; i < cast.length; i++) {
                heroes.push(cast[i]);

                if (!cast[i].dead) {
                    players.push(cast[i]);
                    standing.add(cast[i].id);
                }
            }

            for (let a = 0; a < actors.length; a++) {
                const actor = actors[a];

                if (actor.dead) {
                    continue;
                }

                const target = actor.target;
                const attacking = actor.attack?.target ?? null;
                const told = actor.order?.type === "engage" ? actor.order.target : null;

                // (After no one, as most are: nothing to note)
                if (target === null && attacking === null && told === null) {
                    continue;
                }

                chasing(target, actor.id);
                attacking !== target && chasing(attacking, actor.id);
                told !== target && told !== attacking && chasing(told, actor.id);

                if (actor.target !== null && standing.has(actor.target)) {
                    this.#onPlayer(this.actor(actor.target))[this.#shoots(actor) ? "ranged" : "melee"]++;
                }
            }

            return;
        }

        this.#heroes = this.actors.filter((actor) => actor.kind === "player");
        this.#players = this.#heroes.filter((actor) => !actor.dead);
        this.#onPlayers.clear();

        const players = new Set(this.#players.map(({ id }) => id));

        for (const actor of this.actors) {
            if (actor.dead) {
                continue;
            }

            // (Set on, attacking or told to fight: each once)
            const [target, attacking, told] = [actor.target, actor.attack?.target ?? null, actor.order?.type === "engage" ? actor.order.target : null];

            chasing(target, actor.id);
            attacking !== target && chasing(attacking, actor.id);
            told !== target && told !== attacking && chasing(told, actor.id);

            if (actor.target !== null && players.has(actor.target)) {
                this.#onPlayer(this.actor(actor.target))[this.#shoots(actor) ? "ranged" : "melee"]++;
            }
        }
    }

    // Whether one fights from afar (a bow, a wand or grimoire, spells it casts)
    #shoots(actor) {
        return Boolean(actor.casts) || longestReach(actor.arms) > MELEE_REACH;
    }

    // How many of a player's enemies are on them this step, up close and from afar
    #onPlayer(player) {
        return this.#onPlayers.get(player.id) ?? this.#onPlayers.set(player.id, { melee: 0, ranged: 0 }).get(player.id);
    }

    // Whether there's room for one more on someone: anyone but a player; a player it's on already;
    // a player who's struck it lately (DEFEND_MS: its `struckBy`), whoever it's on and however
    // many are on them (the owner: "If a player strikes an enemy, it can be hostile beyond the
    // cap". Set on no one, it turned on them at the blow already, #turnOn; on someone else, its
    // enmity has it leave them for the player only with room, and this is that room); or one
    // fewer than so many are on, up close or from afar as it fights (AGGRO). So the cap holds
    // back only those the player hasn't struck
    #roomOn(actor, other) {
        return other.kind !== "player" || actor.target === other.id || (actor.struckBy?.[other.id] ?? -Infinity) > this.time || this.#onPlayer(other)[this.#shoots(actor) ? "ranged" : "melee"] < AGGRO[this.#shoots(actor) ? "ranged" : "melee"];
    }

    // A player near (AGGRO), its enemy, seen and within its leash, it goes for before anyone else,
    // if there's room on them (#roomOn); or none
    #drawnTo(actor) {
        this.#work.playerAsks++;

        const players = this.#players;

        // (Those the index has near enough to draw it, of the players standing as the step began,
        // in their order: the first of them that draws it, as of them all. A soldier set on no
        // one asked this of every player in the battle every step, 62,000 askings a step with
        // 100 spread: generated/multiplayer_scaling_plan.md 1-19)
        if (this.#heroesIndexed()) {
            const count = this.#heroesNearSquare(actor, AGGRO.reach);
            const near = this.#nearHeroes;
            const upright = this.#upright;
            let drawn = null;

            this.#heroAsking = true;

            for (let i = 0; i < count && !drawn; i++) {
                const player = this.actors[near[i]];

                this.#work.playerPairs++;

                if (upright.has(player) && this.#draws(actor, player)) {
                    drawn = player;
                }
            }

            this.#heroAsking = false;

            return drawn;
        }

        if (!Battle.sparing) {
            for (const player of players) {
                this.#work.playerPairs++;

                if (this.#draws(actor, player)) {
                    return player;
                }
            }

            return null;
        }

        // (By their places in the list: everyone set on no one asks this of every player every
        // step, and `for...of` made something to throw away for each player gone through, 62,000
        // a step with 100 players spread and 600 soldiers out: a third of all the battle's step
        // made, generated/multiplayer_scaling_plan.md 1-16)
        for (let i = 0; i < players.length; i++) {
            this.#work.playerPairs++;

            if (this.#draws(actor, players[i])) {
                return players[i];
            }
        }

        return null;
    }

    // Whether the players near a point are to be asked of the index (#heroesNear): looking among
    // those near at all (Battle.indexing), no such asking going through its list just now, and
    // the roster the one the step's lists of the players were made of (#mustered: no one added or
    // taken out since, so the players the index holds are those lists', in their order). Else
    // whoever asks goes through every player in the lists, as it always did
    #heroesIndexed() {
        const muster = this.#musterOf;

        return Battle.indexing && !this.#heroAsking && muster.actors === this.actors && muster.length === this.actors.length && muster.roster === this.#roster;
    }

    // The players on a map who might be within `reach` metres either way of a point, fallen or
    // not: how many, their places in `actors` in `#nearHeroes`, in the roster's order (so whoever
    // asked comes on them as going through every player would); none further, though some may be
    #heroesNear(mapId, x, y, reach) {
        const index = this.#indexed();
        const cells = index.heroCells.get(mapId);
        let near = this.#nearHeroes;
        let count = 0;

        if (!cells) {
            return 0;
        }

        if (near.length < index.heroes.length) {
            near = this.#nearHeroes = new Int32Array(index.heroes.length * 2);
        }

        const out = reach + INDEX_SLACK;
        const x1 = Math.floor((x + out) / HERO_CELL);
        const y1 = Math.floor((y + out) / HERO_CELL);

        for (let cy = Math.floor((y - out) / HERO_CELL); cy <= y1; cy++) {
            for (let cx = Math.floor((x - out) / HERO_CELL); cx <= x1; cx++) {
                const list = cells.get((cx + 16384) * 32768 + (cy + 16384));

                // (Each put in its place among those found already: a handful at the most)
                for (let i = 0; list && i < list.length; i++) {
                    let at = count++;

                    while (at > 0 && near[at - 1] > list[i]) {
                        near[at] = near[at - 1];
                        at--;
                    }

                    near[at] = list[i];
                }
            }
        }

        return count;
    }

    // The players who might be within `reach` squares either way of a character's square (#near)
    #heroesNearSquare(actor, reach) {
        return this.#heroesNear(actor.map, actor.square[0] + 0.5, actor.square[1] + 0.5, reach + 1);
    }

    // Whether any player standing as the step began is on a map within `reach` metres of a point
    // (#pathTo): asked of the index, or of every one of them
    #playerWithin(mapId, x, y, reach) {
        if (!this.#heroesIndexed()) {
            return this.#players.some((player) => {
                this.#work.playerPairs++;

                return player.map === mapId && hypot(player.x - x, player.y - y) <= reach;
            });
        }

        const count = this.#heroesNear(mapId, x, y, reach);
        const near = this.#nearHeroes;

        for (let i = 0; i < count; i++) {
            const player = this.actors[near[i]];

            this.#work.playerPairs++;

            if (this.#upright.has(player) && player.map === mapId && hypot(player.x - x, player.y - y) <= reach) {
                return true;
            }
        }

        return false;
    }

    // Whether a player draws a character to them (#drawnTo): near, its enemy, noticed, within its
    // leash, with room on them, and seen
    #draws(actor, player) {
        if (player.dead || player.map !== actor.map || !this.#near(actor, player, AGGRO.reach) || distanceBetween(actor.square, player.square) > AGGRO.reach || !this.hostile(player, actor) || !this.#noticed(actor, player) || !this.#leashed(actor, player)) {
            return false;
        }

        return this.#roomOn(actor, player) && this.canSee(actor, player);
    }

    // A caster's spell at whom it's set on: the first of its spells that's ready, if they're in its
    // reach and seen. Whether it's casting
    #castAt(actor, target) {
        if (this.time < actor.spellReadyAt) {
            return false;
        }

        for (const id of actor.casts) {
            const spell = SPELLS[id];

            if (spell && this.time >= (actor.spellsReadyAt?.[id] ?? 0) && distanceBetween(actor.square, target.square) <= spell.reach && this.canSee(actor, target, spell.reach) && this.cast(actor.id, id, target.id).ok) {
                return true;
            }
        }

        return false;
    }

    // A healer's spell on whoever of its own in its reach (one of the folk aside), seen, is the most
    // hurt, under HEALING.below of their health (of two as hurt, the first): its weakest that's
    // ready, or, under HEALING.mend, its strongest. One it heals first (`first`: a follower's
    // leader), if they're that hurt, before anyone. Whether it's casting
    #mend(actor, first = null) {
        if (this.time < actor.spellReadyAt) {
            return false;
        }

        const reach = SPELLS[actor.heals[0]]?.reach ?? 0;
        const seen = (other) => distanceBetween(actor.square, other.square) <= reach && (other === actor || this.canSee(actor, other, reach));
        const firstShare = first && !first.dead && first.map === actor.map && first.maxHp > 0 ? first.hp / first.maxHp : 1;
        let best = firstShare < HEALING.below && seen(first) ? first : null;
        let worst = best ? firstShare : HEALING.below;
        let bestK = Infinity;

        const count = best ? 0 : this.#nearSquare(actor, reach);
        const near = this.#found;

        for (let i = 0; i < count; i++) {
            const k = near[i];
            const other = this.actors[k];

            // (One knocked down the most hurt of all: healing has it up again)
            if ((other.dead && !other.downed) || other.neutral || other.map !== actor.map || other.maxHp <= 0 || (other !== actor && this.hostile(other, actor))) {
                continue;
            }

            const share = other.dead ? 0 : other.hp / other.maxHp;

            if ((share < worst || (share === worst && k < bestK)) && seen(other)) {
                [best, worst, bestK] = [other, share, k];
            }
        }

        if (!best) {
            return false;
        }

        for (const id of worst < HEALING.mend ? [...actor.heals].reverse() : actor.heals) {
            if (this.time >= (actor.spellsReadyAt?.[id] ?? 0) && this.cast(actor.id, id, best.id).ok) {
                return true;
            }
        }

        return false;
    }

    // Where everyone stands, kept by cell (INDEX_CELL): brought up to date if it might be out of
    // date (#reindexed), or made again. { cells: map id -> cell -> indices into `actors` (in their
    // order), at: where each was (x, y), order: each one's index, wide: the indices of those
    // standing over more than their own square (a `footprint`: struck at its nearest square,
    // however far off its middle is); and, to bring it up to date by, who: the actor at each
    // index, maps: the map each was on, cell: the cell each is in }
    #indexed() {
        const index = this.#index;

        // (Its cells numbered as they are now, cellOf: else made again)
        if (index && index.actors === this.actors && index.length === this.actors.length && index.small === Battle.sparing) {
            if (index.version === this.#version) {
                return index;
            }

            const from = inner("battle.index");
            const current = Battle.reindexing && this.#reindexed(index);

            outer(from);

            if (current) {
                return index;
            }
        }

        return this.#indexedAfresh();
    }

    // The index made again of everyone (#indexed). Apart from it, so that asking for an index
    // that's up to date, which every search does, makes nothing: what this keeps for the function
    // that goes through everyone was made at every asking while the two were one
    #indexedAfresh() {
        const from = inner("battle.index");

        count("battle.indexed");
        count("battle.indexedActors", this.actors.length);

        const length = this.actors.length;
        const cells = new Map();
        const small = Battle.sparing;
        const at = new Float64Array(length * 2);
        const cell = small ? new Int32Array(length) : new Float64Array(length);
        const who = new Array(length);
        const maps = new Array(length);
        const order = new Map();
        const wide = [];
        const heroes = [];
        const heroCells = new Map();
        const unafraid = new Uint8Array(length);
        const bold = new Map();

        this.actors.forEach((actor, k) => {
            const mine = cells.get(actor.map) ?? cells.set(actor.map, new Map()).get(actor.map);
            const here = cellOf(Math.floor(actor.x / INDEX_CELL), Math.floor(actor.y / INDEX_CELL), small);
            const list = mine.get(here);

            if (list) {
                list.push(k);
            } else {
                mine.set(here, [k]);
            }

            at[2 * k] = actor.x;
            at[2 * k + 1] = actor.y;
            cell[k] = here;
            who[k] = actor;
            maps[k] = actor.map;
            order.set(actor, k);

            if (actor.footprint) {
                wide.push(k);
            }

            if (actor.kind === "player") {
                heroes.push(k);
            }

            // (Those who aren't neutral, counted by map: #afraid)
            if (!actor.neutral) {
                unafraid[k] = 1;
                bold.set(actor.map, (bold.get(actor.map) ?? 0) + 1);
            }
        });

        // (The players among them, by cells of their own, HERO_CELL: #heroesNear)
        const heroCell = new Int32Array(heroes.length);

        for (let i = 0; i < heroes.length; i++) {
            const actor = this.actors[heroes[i]];
            const mine = heroCells.get(actor.map) ?? heroCells.set(actor.map, new Map()).get(actor.map);

            heroCell[i] = heroCellOf(actor.x, actor.y);
            (mine.get(heroCell[i]) ?? mine.set(heroCell[i], []).get(heroCell[i])).push(heroes[i]);
        }

        this.#index = { actors: this.actors, length, version: this.#version, cells, at, order, wide, who, maps, cell, small, heroes, heroCell, heroCells, unafraid, bold };
        outer(from);

        return this.#index;
    }

    // An index that might be out of date brought up to date, with the same actors in the same
    // order on the same maps as it was made of: each one's place noted, and whoever's in another
    // cell than they were taken out of that cell's list and put in the new one's, at their place
    // in `actors`' order. It's then, list for list, the index made afresh (a cell no one's left
    // in has no list, as none was made for it), at the cost of looking at everyone and moving a
    // few, where making it went through everyone building every list: the battle's steps each
    // begin with it. False (to be made afresh) if anyone's been added, taken out, put elsewhere
    // in `actors` or on another map
    #reindexed(index) {
        const { actors } = this;
        const { who, maps, cell, at, wide, small, unafraid } = index;
        const length = actors.length;

        if (Battle.mustering) {
            // (In one going through everyone: each checked as it's come to and then brought up
            // to date, where all were checked first and then gone through again. One found
            // added, taken out or on another map, the index is left half brought up to date,
            // and made afresh at once by whoever asked, #indexed: no one else has it)
            let moves = 0;

            wide.length = 0;

            for (let k = 0; k < length; k++) {
                const actor = actors[k];

                if (who[k] !== actor || maps[k] !== actor.map) {
                    return false;
                }

                const here = cellOf(Math.floor(actor.x / INDEX_CELL), Math.floor(actor.y / INDEX_CELL), small);

                at[2 * k] = actor.x;
                at[2 * k + 1] = actor.y;

                if (actor.footprint) {
                    wide.push(k);
                }

                if ((actor.neutral ? 0 : 1) !== unafraid[k]) {
                    this.#turned(index, k, actor);
                }

                if (here !== cell[k]) {
                    const mine = index.cells.get(actor.map);
                    const from = mine.get(cell[k]);

                    if (from.length === 1) {
                        mine.delete(cell[k]);
                    } else {
                        from.splice(from.indexOf(k), 1);
                    }

                    const to = mine.get(here);

                    if (!to) {
                        mine.set(here, [k]);
                    } else {
                        let i = to.length;

                        while (i > 0 && to[i - 1] > k) {
                            i--;
                        }

                        to.splice(i, 0, k);
                    }

                    cell[k] = here;
                    moves++;
                }
            }

            count("battle.reindexed");
            count("battle.reindexedMoves", moves);
            this.#reheroed(index);
            index.version = this.#version;

            return true;
        }

        for (let k = 0; k < length; k++) {
            if (who[k] !== actors[k] || maps[k] !== actors[k].map) {
                return false;
            }
        }

        count("battle.reindexed");
        wide.length = 0;

        for (let k = 0; k < length; k++) {
            const actor = actors[k];
            const here = cellOf(Math.floor(actor.x / INDEX_CELL), Math.floor(actor.y / INDEX_CELL), small);

            at[2 * k] = actor.x;
            at[2 * k + 1] = actor.y;

            if (actor.footprint) {
                wide.push(k);
            }

            if ((actor.neutral ? 0 : 1) !== unafraid[k]) {
                this.#turned(index, k, actor);
            }

            if (here !== cell[k]) {
                const mine = index.cells.get(actor.map);
                const from = mine.get(cell[k]);

                if (from.length === 1) {
                    mine.delete(cell[k]);
                } else {
                    from.splice(from.indexOf(k), 1);
                }

                const to = mine.get(here);

                if (!to) {
                    mine.set(here, [k]);
                } else {
                    // (Kept in `actors`' order: after the last one before it)
                    let i = to.length;

                    while (i > 0 && to[i - 1] > k) {
                        i--;
                    }

                    to.splice(i, 0, k);
                }

                cell[k] = here;
                count("battle.reindexedMoves");
            }
        }

        this.#reheroed(index);
        index.version = this.#version;

        return true;
    }

    // One found neutral who wasn't when the index last looked, or no longer neutral who was
    // (#reindexed, on the map the index has them on): its map's count of those who aren't
    // (`bold`) put right, and what's noted of them (`unafraid`)
    #turned(index, k, actor) {
        const now = actor.neutral ? 0 : 1;

        index.unafraid[k] = now;
        index.bold.set(actor.map, (index.bold.get(actor.map) ?? 0) + (now ? 1 : -1));
    }

    // Whether no one on a map could frighten any of the folk (#afraid, #frightens): no one on it
    // who isn't neutral, as the index counted them, brought up to date first if it might be out
    // of date (#indexed), as the look itself would have brought it
    #folkOnly(mapId) {
        return !this.#indexed().bold.get(mapId);
    }

    // The players' own cells of an index (`heroCells`) brought up to date as its cells are
    // (#reindexed: the same actors on the same maps): whoever's in another than they were moved
    // to it, at their place in `actors`' order
    #reheroed(index) {
        const { heroes, heroCell, heroCells, who } = index;

        for (let i = 0; i < heroes.length; i++) {
            const k = heroes[i];
            const actor = who[k];
            const here = heroCellOf(actor.x, actor.y);

            if (here !== heroCell[i]) {
                const mine = heroCells.get(actor.map);
                const from = mine.get(heroCell[i]);

                if (from.length === 1) {
                    mine.delete(heroCell[i]);
                } else {
                    from.splice(from.indexOf(k), 1);
                }

                const to = mine.get(here);

                if (!to) {
                    mine.set(here, [k]);
                } else {
                    let at = to.length;

                    while (at > 0 && to[at - 1] > k) {
                        at--;
                    }

                    to.splice(at, 0, k);
                }

                heroCell[i] = here;
            }
        }
    }

    // Everyone on a map who might be within `reach` metres either way of a point (x, y): their
    // places in `actors`, in no order (whoever asks breaks ties between them by it, as though
    // they'd gone through `actors` in order); none further, though some may be (cells are coarse)
    #within(mapId, x, y, reach) {
        if (!Battle.indexing) {
            return [...this.actors.keys()];
        }

        const index = this.#indexed();
        const cells = index.cells.get(mapId);
        const out = reach + INDEX_SLACK;
        const found = [];

        if (!cells) {
            return found;
        }

        for (let cy = Math.floor((y - out) / INDEX_CELL); cy <= Math.floor((y + out) / INDEX_CELL); cy++) {
            for (let cx = Math.floor((x - out) / INDEX_CELL); cx <= Math.floor((x + out) / INDEX_CELL); cx++) {
                for (const k of cells.get(cellOf(cx, cy, index.small)) ?? []) {
                    found.push(k);
                }
            }
        }

        this.#work.nears++;
        this.#work.nearFound += found.length;

        return found;
    }

    /**
     * Everyone on a map who might be within `reach` metres either way of a point (x, y), fallen
     * or not, for whoever asks from outside the battle (core/host.js #bodiesNear): their places
     * in `actors`, in no order; none further, though some may be, so whoever asks makes the test
     * it always made of each, and counts or goes through them in `actors`' order itself. Or
     * null, and whoever asks goes through everyone as it always did: the index answers from
     * outside only while it's the battle's as it stands (no one added, taken out, put somewhere
     * or walked a metre since it was last brought up to date, as every search inside the battle
     * has it: #indexed), so asking never makes the battle bring it up to date or make it again,
     * and changes nothing in it; and only where there are fewer cells to look in than there are
     * in the battle.
     */
    within(mapId, x, y, reach) {
        const index = this.#index;

        if (!Battle.indexing || !(reach < Infinity) || !index || index.version !== this.#version || index.actors !== this.actors || index.length !== this.actors.length || index.small !== Battle.sparing) {
            return null;
        }

        const out = reach + INDEX_SLACK;
        const wide = Math.floor((x + out) / INDEX_CELL) - Math.floor((x - out) / INDEX_CELL) + 1;
        const deep = Math.floor((y + out) / INDEX_CELL) - Math.floor((y - out) / INDEX_CELL) + 1;

        return wide * deep > this.actors.length ? null : this.#within(mapId, x, y, reach);
    }

    /**
     * Everyone still standing on a map within `radius` metres of a point (x, y), and with `of`
     * given only its enemies (hostile(of, other)): in their order in `actors`, as going through
     * everyone comes on them, so whatever's done to each in turn (a blow, a roll of the dice) is
     * done in the order it always was. Looked for among those near (#indexed), not through
     * everyone, which changes nothing (Battle.indexing off, it goes through everyone: the tests'
     * check). A list of its own, so whoever asked may search again while going through it.
     */
    #standingNear(mapId, x, y, radius, of = null) {
        const actors = this.actors;
        const near = [];
        const found = Battle.indexing && radius < Infinity ? this.#within(mapId, x, y, radius).sort((a, b) => a - b) : null;

        for (let i = 0; i < (found ?? actors).length; i++) {
            const other = found ? actors[found[i]] : actors[i];

            if (!other.dead && other.map === mapId && hypot(other.x - x, other.y - y) <= radius && (!of || this.hostile(of, other))) {
                near.push(other);
            }
        }

        return near;
    }

    // The same as #within, into the one list `#found` and none made: how many it found there
    #foundNear(mapId, x, y, reach) {
        let found = this.#found;
        let count = 0;

        if (found.length < this.actors.length) {
            found = this.#found = new Int32Array(Math.max(64, this.actors.length * 2));
        }

        if (!Battle.indexing) {
            for (let k = 0; k < this.actors.length; k++) {
                found[count++] = k;
            }

            return count;
        }

        const index = this.#indexed();
        const cells = index.cells.get(mapId);
        const out = reach + INDEX_SLACK;

        if (!cells) {
            return 0;
        }

        const x1 = Math.floor((x + out) / INDEX_CELL);
        const y1 = Math.floor((y + out) / INDEX_CELL);
        const small = index.small;

        for (let cy = Math.floor((y - out) / INDEX_CELL); cy <= y1; cy++) {
            for (let cx = Math.floor((x - out) / INDEX_CELL); cx <= x1; cx++) {
                const list = cells.get(cellOf(cx, cy, small));

                for (let i = 0; list && i < list.length; i++) {
                    found[count++] = list[i];
                }
            }
        }

        this.#work.nears++;
        this.#work.nearFound += count;

        return count;
    }

    // Everyone who might be within `reach` squares either way of a character's square (#near): how
    // many, their places in `actors` in `#found` (#foundNear)
    #nearSquare(actor, reach) {
        return this.#foundNear(actor.map, actor.square[0] + 0.5, actor.square[1] + 0.5, reach + 1);
    }

    // A character's walked on: the index made again before it's next asked, if it's gone further
    // than INDEX_SLACK from where the index has it
    #moved(actor) {
        const index = this.#index;

        if (index?.version === this.#version) {
            const k = index.order.get(actor);

            if (k === undefined || Math.abs(actor.x - index.at[2 * k]) > INDEX_SLACK || Math.abs(actor.y - index.at[2 * k + 1]) > INDEX_SLACK) {
                this.#version++;
            }
        }
    }

    // --- Walking ---

    /**
     * Is a character at a square it's been walking to: on it, or (there being no more of its way)
     * next to it, as near as the mesh goes (a square by a wall can have its middle in the mesh's
     * margin, and the way then ends at its edge)?
     */
    #at(actor, square) {
        return same(actor.square, square) || (!actor.path.length && same(actor.pathGoal, square) && ringsApart(actor.square, square) <= 1);
    }

    /**
     * Is a square on a map taken by someone else than `except`: someone standing on it, or with
     * their body over its middle?
     */
    #occupied(mapId, [x, y], except) {
        return this.#within(mapId, x + 0.5, y + 0.5, 2 * BODY + 1).some((k) => {
            const other = this.actors[k];

            return other !== except && !other.dead && other.map === mapId && ((other.square[0] === x && other.square[1] === y) || hypot(other.x - (x + 0.5), other.y - (y + 0.5)) < 2 * BODY);
        });
    }

    /**
     * A way for a character, found by `find` (from where it is: [[x, y], ...], the corners to
     * walk to), to the centimetre; or, replaying a host's game, the way the host found for it
     * just now (#replayed). Whoever's listening is told it (onPath: a host's netplay, recording).
     */
    // (Whether the way just found, #route, waits for its tiles: farWaits)
    #routeWaits = false;
    // (How many of the folk's ways this step's found: #routineWay)
    #routineWays = { at: -1, found: 0 };

    #route(actor, find, navigation = null) {
        let way = this.replay ? this.#replayed(actor) : null;

        if (!way) {
            way = find().map(([x, y]) => [cm(x), cm(y)]);
            this.#routeWaits = Boolean(navigation?.awaited) && !way.length;

            // (The first corner is where it is, or as near to it as the mesh comes)
            if (way.length && hypot(way[0][0] - actor.x, way[0][1] - actor.y) < 0.05) {
                way.shift();
            }
        }

        // (A copy: the way's walked off as it's walked)
        this.onPath?.(actor.id, way.map(([x, y]) => [x, y]), this.#routeWaits);

        return way;
    }

    // The way the host found for a character just now (replay: [time, id, way], in the order it
    // found them), if it's the next: else null (and this battle has strayed from the host's, which
    // its checks will find)
    #replayed(actor) {
        while (this.replay.length && this.replay[0][0] < this.time) {
            this.replay.shift();
        }

        const [time, id, way, waits] = this.replay[0] ?? [];

        this.#routeWaits = false;

        if (time === this.time && id === actor.id) {
            this.replay.shift();
            this.#routeWaits = Boolean(waits);

            return structuredClone(way);
        }

        return null;
    }

    // A forecast's way (fork): over the navigation tiles made already only, or, they not all being
    // made, straight there, for now
    #madeWay(actor, point) {
        const way = navigatorOf(this.maps[actor.map]).wayIn([actor.x, actor.y], point);

        return way.length ? way : [point];
    }

    /**
     * The ground the players' ways waiting for their tiles run over (farWaits), on a map: [[x0,
     * y0, x1, y1]...] (metres), each from where its hero stands to where it's going, for whoever
     * makes ground ahead of need (core/host.js soon). Nothing changes for the asking.
     */
    awaited(map) {
        const boxes = [];

        for (const actor of this.actors) {
            if (actor.awaits !== undefined && actor.kind === "player" && !actor.dead && actor.map === map && actor.pathGoal) {
                const [gx, gy] = actor.pathGoal;

                boxes.push([Math.min(actor.x, gx), Math.min(actor.y, gy), Math.max(actor.x, gx + 1), Math.max(actor.y, gy + 1)]);
            }
        }

        return boxes;
    }

    // Find the way to a square (to `point` on it: its middle, unless said), over the map's
    // navigation mesh; a wagon's through a town's gate along its middle (wagonWay). Anyone but a
    // player, or someone with a player near them and where they're going (WAIT_BEYOND), waits for
    // the mesh's tiles not in yet, where the game has them made off the page's thread
    // (navigation.js later), rather than hold the step up making them
    #pathTo(actor, goal, point = [goal[0] + 0.5, goal[1] + 0.5]) {
        // (Somewhere else: how near it's got starts again)
        if (!same(actor.pathGoal, goal)) {
            actor.progress = null;
        }

        // (A player's waits too, for tiles not made yet, till it's waited WAY_WAIT_MS: farWaits)
        const hero = actor.kind === "player";
        const wait = hero ? Battle.farWaits && this.time - (actor.awaits ?? this.time) < WAY_WAIT_MS : !(this.#playerWithin(actor.map, actor.x, actor.y, WAIT_BEYOND) && this.#playerWithin(actor.map, point[0], point[1], WAIT_BEYOND));
        const from = inner("battle.paths");

        count("battle.paths");
        count(PATHS[actor.ai] ?? PATHS.other);

        try {
            const navigation = hero && wait && !this.bakedOnly ? navigatorOf(this.maps[actor.map]) : null;

            actor.path = this.#route(actor, () => (actor.kind === "wagon" ? wagonWay(this.maps[actor.map], [actor.x, actor.y], point, { wait }) : this.bakedOnly ? this.#madeWay(actor, point) : navigatorOf(this.maps[actor.map]).path([actor.x, actor.y], point, hero ? { wait, widenWait: false } : { wait })), navigation);
        } finally {
            outer(from);
        }

        // (A player's, waiting for its tiles: since when, for whoever makes the ground to be told
        // of: awaited. A forecast's is its own: it waits for nothing)
        if (hero && !this.bakedOnly) {
            if (this.#routeWaits) {
                actor.awaits ??= this.time;
            } else {
                delete actor.awaits;
            }
        }

        actor.pathGoal = [...goal];
        actor.lastPathAt = this.time;
        actor.blockedSince = null;
        actor.offPath = false;
    }

    /**
     * Head for a link's end on the character's map and, standing on it (or next to it, when
     * someone's in the way), go through. Returns false if the link has no end on its map.
     */
    #goThrough(actor, link) {
        const here = link?.ends.find((end) => end.map === actor.map);

        // (None at this end to go in by: a way only out, a hell's portal out)
        if (!here?.squares.length) {
            return false;
        }

        const on = here.squares.some((square) => this.#at(actor, square));
        const near = here.squares.some((square) => distanceBetween(square, actor.square) <= LINK_REACH && this.#occupied(actor.map, square, actor));

        if (on || (near && !actor.path.length)) {
            this.#cross(actor, link, here);

            return true;
        }

        // On the way: a path to it if it's heading anywhere else, or has none (at most every
        // REPATH_MS, in case there's no way there)
        const goal = here.squares.find((square) => !this.#occupied(actor.map, square, actor)) ?? here.squares[0];
        const heading = actor.pathGoal !== null && here.squares.some((square) => same(square, actor.pathGoal));
        const idle = !actor.path.length;

        if (!heading || (idle && this.time - actor.lastPathAt >= REPATH_MS)) {
            this.#pathTo(actor, goal);
        }

        return true;
    }

    // Come out at a link's other end: on its map, on the square it arrives at (or the nearest
    // free one), facing into the room
    #cross(actor, link, here) {
        // (A way in that leads each who takes it to a place of their own: a dungeon's front door,
        // to their party's run of it, core/host.js `doorFor`; they come out as if by that one's
        // door, which leads back out to where this one stands)
        const own = here === link.ends[0] ? (this.doorFor?.(actor, link) ?? null) : null;

        // (No way in for them just now, its host says: where they are, their order let go)
        if (own === false) {
            if (actor.order?.type === "enter") {
                actor.order = null;
            }

            return;
        }

        const there = own ? own.ends[1] : link.ends.find((end) => end !== here);

        if (own) {
            link = own;
        }

        // (A building's floors are made the first time anyone goes in: world.interiors)
        if (there.pending && !this.world.interiors?.ensure(there.map)) {
            return;
        }

        const square = nearestFree(this.#squares(there.map), there.arrive, { taken: this.#others(there.map, actor) });
        const from = actor.map;

        // (Through a door on horseback: the horse gone, back into the ground where it stood)
        this.#unhorse(actor);
        Object.assign(actor, {
            map: there.map,
            square,
            x: square[0] + 0.5,
            y: square[1] + 0.5,
            path: [],
            offPath: false,
            pathGoal: null,
            facing: there.facing,
            pace: actor.walkPace,
            attack: null,
            crossed: { link: link.id, from, to: there.map, time: this.time },
        });
        this.#version++;

        if (actor.order?.type === "enter") {
            actor.order = null;
        }

        this.#emit("cross", { id: actor.id, link: link.id, kind: link.kind, from, to: there.map, square, facing: there.facing });
    }

    // How much of their speed a walker keeps for the ground they're going up (CLIMB): all of it,
    // but heading up steep ground
    #climbing(actor) {
        const corner = actor.path[0];
        const map = this.maps[actor.map];

        if (!corner || !map?.steepAt?.(Math.floor(actor.x), Math.floor(actor.y))) {
            return 1;
        }

        const [dx, dy] = [corner[0] - actor.x, corner[1] - actor.y];
        const distance = hypot(dx, dy);

        if (distance < 1e-6 || map.heightAt(actor.x + dx / distance, actor.y + dy / distance) - map.heightAt(actor.x, actor.y) < CLIMB.rise) {
            return 1;
        }

        return this.buffOf(actor, "levitate") ? 1 : CLIMB.pace;
    }

    #move(actor) {
        if (actor.dead) {
            return;
        }

        // (The colossal, its own way: #stride)
        if (actor.ai === "colossus") {
            this.#stride(actor);

            return;
        }

        const seconds = STEP_MS / 1000;
        const riding = actor.mount?.phase === "riding";

        // A runner with no stamina left walks (not one on horseback: the horse runs)
        if (actor.order?.run && actor.stamina <= 0 && !riding) {
            actor.order.run = false;
            this.#emit("exhausted", { id: actor.id });
        }

        // How fast to go: walking pace, or up to a sprint (speeding up, and slowing down in time
        // to arrive walking)
        const run = Boolean(actor.order?.run);
        const walk = actor.walkPace;
        const want = run ? Math.min(actor.speed * SPRINT, Math.sqrt(walk * walk + 2 * BRAKING * this.#distanceLeft(actor))) : walk;

        actor.pace = want > actor.pace ? Math.min(want, actor.pace + ACCELERATION * seconds) : Math.max(want, actor.pace - BRAKING * seconds);

        // (Nor while caught in a snare: an ambush's, core/ambush.js)
        // (Nor getting up on a horse or down from it, or waiting on it to rise; ridden, it carries
        // them the faster, at a trot walking and a gallop running: core/mounts.js carried)
        const held = this.time < actor.staggeredUntil || this.time < actor.stunnedUntil || actor.attack || actor.casting || this.#rising(actor) || actor.lurking || actor.hidden || actor.lying || this.time < (actor.snaredUntil ?? 0) || holds(actor.mount);
        const sparing = Battle.sparing;
        const budget = held ? 0 : actor.pace * seconds * this.#share(actor, "speed") * (riding ? carried(actor.pace, walk, actor.speed * SPRINT) : 1) * this.#climbing(actor);
        const travelled = held ? 0 : sparing ? this.#walked(actor, budget) : this.#travel(actor, budget);

        // (Stopped, having gone through another player or one of theirs: not inside them)
        if (actor.mingled === true && !actor.path.length && !held) {
            this.#standApart(actor);
        }

        // Getting nowhere, jostling: squeezing past (#bumps)
        if (!actor.path.length || held) {
            actor.progress = null;
        } else {
            const left = this.#distanceLeft(actor, false);

            // (Its note of how near it's got written over where it has one, the same two numbers
            // in the same order: a walker getting on made a new one every few steps)
            if (!actor.progress || left < actor.progress.left - PROGRESS) {
                if (sparing && actor.progress) {
                    actor.progress.left = left;
                    actor.progress.at = this.time;
                } else {
                    actor.progress = { left, at: this.time };
                }
            } else if (this.time - actor.progress.at > STUCK_MS) {
                actor.squeezeUntil = this.time + SQUEEZE_MS;

                if (sparing) {
                    actor.progress.left = left;
                    actor.progress.at = this.time;
                } else {
                    actor.progress = { left, at: this.time };
                }
            }
        }

        // Standing still, it starts again from a walk
        if (travelled === 0) {
            actor.pace = walk;
        } else {
            this.#work.walkers++;
        }

        // Running uses stamina, anything else gets it back (in thousandths, so it adds up exactly),
        // the faster for what does them good (`recovery`) and the slower for what ails them; on
        // horseback the horse does the running, and they get it back at a gallop as at a walk
        actor.running = run && travelled > 0;

        const drain = STAMINA_DRAIN * (this.buffOf(actor, "swole") ? SPELLS.swole.stamina : 1) * (1 - Math.min(0.5, actor.endurance ?? 0));
        const stamina = actor.stamina + (actor.running && !riding ? -drain : STAMINA_RECOVERY * (actor.recovery ?? 1) * this.#share(actor, "recovery")) * seconds;

        actor.stamina = Math.min(actor.maxStamina, Math.max(0, Math.round(stamina * 1000) / 1000));
    }

    // How far a character has to go along its path (to where the one it's after is within
    // reach, unless `reach` is false), in metres
    #distanceLeft(actor, reach = true) {
        const path = actor.path;
        let left = 0;
        let x = actor.x;
        let y = actor.y;

        for (let k = 0; k < path.length; k++) {
            left += hypot(path[k][0] - x, path[k][1] - y);
            x = path[k][0];
            y = path[k][1];
        }

        if (reach && (actor.order?.type === "engage" || (actor.target !== null && actor.order?.type !== "enter"))) {
            left -= longestReach(actor.arms);
        }

        return Math.max(0, left);
    }

    /**
     * Walk `budget` metres along the path, STRIDE at most at a time: straight for its next corner,
     * stepping aside round anyone in the way (#aside) and waiting where it can't. Returns how far
     * it went. It stops as soon as whoever it's after is within reach from where it's got to (up
     * close, near enough to strike: #stopsHere).
     */
    #travel(actor, budget) {
        const start = budget;
        // (Backing off from whoever it's after, a goblin bomber's: on till it's there; the
        // colossal's, on till it's there, #colossus saying when to stop)
        const target = actor.backing || actor.wild?.colossus ? null : this.#aim(actor);

        let strides = 0;

        while (budget > 1e-9 && actor.path.length) {
            // (No more than so many in a step: STRIDES_MOST)
            if (strides === STRIDES_MOST) {
                this.#work.strideStops++;
                break;
            }

            strides++;
            this.#work.strides++;

            const [tx, ty] = actor.path[0];
            const [dx, dy] = [tx - actor.x, ty - actor.y];
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance <= 1e-9) {
                actor.path.shift();
                actor.offPath = false;
                continue;
            }

            // (Stepped aside near a corner of its way, someone else likely making for the same
            // corner: on for the next, from here)
            if (actor.offPath && actor.path.length > 1 && distance < CORNER_SLACK) {
                actor.path.shift();
                continue;
            }

            const step = Math.min(budget, distance, STRIDE);
            const [ux, uy] = [dx / distance, dy / distance];
            let next = step === distance ? [tx, ty] : [actor.x + ux * step, actor.y + uy * step];
            let heading = [ux, uy];
            let along = true;
            const blocker = this.#bumps(actor, next);

            // Someone standing where it's going: it's there, as near as it gets (not round them,
            // or squeezing past, onto where they stand). Not one after someone: it stops once
            // they're within reach, from another square than theirs (an orc and a guard closing
            // on each other both stopped, on one square, and neither could strike)
            if (blocker && !target && this.#standsAt(blocker, actor.path.at(-1))) {
                actor.path = [];

                return start - budget;
            }

            // Someone in the way (or, off its way, a wall): round them, if there's room (a wagon
            // keeps to its way, the wagon behind its ox in line: waiting, then squeezing past);
            // off its way round someone, a wall in the way, its way found again (#blocked) or, just
            // found, on round them (else, in a corner with the player in its way out, it turned
            // back and forth between them and the wall)
            if (blocker || (actor.offPath && !this.#clear(actor.map, next, actor, { walking: true }))) {
                const round = blocker ?? (actor.aside && this.time - actor.lastPathAt < REPATH_MS ? this.actor(actor.aside.id) : null);
                const aside = round && actor.kind !== "wagon" ? this.#aside(actor, [ux, uy], step, round) : null;

                if (!aside) {
                    this.#blocked(actor, blocker);

                    return start - budget;
                }

                [next, heading, along] = [aside, [(aside[0] - actor.x) / step, (aside[1] - actor.y) / step], false];
            }

            [actor.x, actor.y] = next;
            this.#moved(actor);
            actor.facing = atan2(heading[0], heading[1]);
            actor.blockedSince = null;
            budget -= step;

            if (!along) {
                actor.offPath = true;
            } else {
                actor.aside = null;

                if (step === distance) {
                    actor.path.shift();
                    actor.offPath = false;
                }
            }

            const [sx, sy] = [Math.floor(actor.x), Math.floor(actor.y)];

            if (sx !== actor.square[0] || sy !== actor.square[1]) {
                actor.square = [sx, sy];
            }

            // Within reach of whoever it's after: stop
            if (target && this.#stopsHere(actor, target)) {
                actor.path = [];

                return start - budget;
            }
        }

        return start - budget;
    }

    // #travel with nothing made for a stride (Battle.sparing): the same sums in the same order,
    // a stride's numbers each by itself where each pair of them was an array made and thrown
    // away, a dozen a stride for every walker
    #walked(actor, budget) {
        const start = budget;
        const target = actor.backing || actor.wild?.colossus ? null : this.#aim(actor);

        let strides = 0;

        while (budget > 1e-9 && actor.path.length) {
            // (No more than so many in a step: STRIDES_MOST)
            if (strides === STRIDES_MOST) {
                this.#work.strideStops++;
                break;
            }

            strides++;
            this.#work.strides++;

            const corner = actor.path[0];
            const tx = corner[0];
            const ty = corner[1];
            const dx = tx - actor.x;
            const dy = ty - actor.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance <= 1e-9) {
                actor.path.shift();
                actor.offPath = false;
                continue;
            }

            if (actor.offPath && actor.path.length > 1 && distance < CORNER_SLACK) {
                actor.path.shift();
                continue;
            }

            const step = Math.min(budget, distance, STRIDE);
            const ux = dx / distance;
            const uy = dy / distance;
            let nx = step === distance ? tx : actor.x + ux * step;
            let ny = step === distance ? ty : actor.y + uy * step;
            let hx = ux;
            let hy = uy;
            let along = true;
            const blocker = this.#bumpsAt(actor, nx, ny);

            if (blocker && !target && this.#standsAt(blocker, actor.path.at(-1))) {
                actor.path = [];

                return start - budget;
            }

            if (blocker || (actor.offPath && !this.#clearAt(actor.map, nx, ny, actor, true))) {
                const round = blocker ?? (actor.aside && this.time - actor.lastPathAt < REPATH_MS ? this.actor(actor.aside.id) : null);

                if (!round || actor.kind === "wagon" || !this.#asideAt(actor, ux, uy, step, round)) {
                    this.#blocked(actor, blocker);

                    return start - budget;
                }

                nx = this.#asideX;
                ny = this.#asideY;
                hx = (nx - actor.x) / step;
                hy = (ny - actor.y) / step;
                along = false;
            }

            actor.x = nx;
            actor.y = ny;
            this.#moved(actor);
            actor.facing = atan2(hx, hy);
            actor.blockedSince = null;
            budget -= step;

            if (!along) {
                actor.offPath = true;
            } else {
                actor.aside = null;

                if (step === distance) {
                    actor.path.shift();
                    actor.offPath = false;
                }
            }

            const sx = Math.floor(actor.x);
            const sy = Math.floor(actor.y);

            if (sx !== actor.square[0] || sy !== actor.square[1]) {
                actor.square = [sx, sy];
            }

            if (target && this.#stopsHere(actor, target)) {
                actor.path = [];

                return start - budget;
            }
        }

        return start - budget;
    }

    // Whoever a character is walking to fight (told to engage, or after): null if no one
    #aim(actor) {
        const id = actor.order?.type === "engage" ? actor.order.target : actor.target;
        const target = id === null || id === undefined ? null : this.actor(id);

        return target && !target.dead ? target : null;
    }

    // Is whoever it's after within reach from where it is, and (with a blow up close) is it as
    // near them as it closes before striking? (Up in the air out of reach of all it has: as near
    // as it'd strike from, waiting under them, not walking in under them: #hover)
    #stopsHere(actor, target) {
        const arms = this.#armsAgainst(actor, target);

        if (!arms.length) {
            return Boolean(target.aloft) && hypot(target.x - actor.x, target.y - actor.y) <= MELEE_SPACING;
        }

        // (Cheap first: no further than its longest reach, before what it can see)
        if (distanceBetween(actor.square, this.#aimAt(target, actor.square)) > longestReach(arms) + 1.5 || !this.#reachable(actor, target)) {
            return false;
        }

        const attack = chooseAttack(arms, actor.square, this.#aimAt(target, actor.square));

        // (Up against a fortification's walls: as near as it gets)
        return attack.kind !== "melee" || Boolean(target.footprint) || hypot(target.x - actor.x, target.y - actor.y) <= MELEE_SPACING;
    }

    // Who's in the way of a character stepping to a point: anyone else on its map whose body
    // that would overlap, coming nearer them (the nearest; null if no one). Squeezing past (#move),
    // it goes through anyone but a player (unless it's one itself) and, unless it's after someone,
    // whoever's standing still where it's going, or by it (THRONG): it squeezed in among the folk
    // at a stall, or onto where the player stood, and stood there inside them
    #bumps(actor, [x, y]) {
        // (The colossal: through anyone, treading on them, #stride)
        if (actor.wild?.colossus) {
            return null;
        }

        const squeezing = this.time < actor.squeezeUntil;
        const end = squeezing && !this.#aim(actor) ? actor.path.at(-1) : null;
        const mine = this.#playerOf(actor);
        let nearest = null;
        let best = Infinity;

        let nearestK = Infinity;

        // (Of two as near, the first)
        const count = this.#foundNear(actor.map, x, y, 2 * BODY);
        const near = this.#found;

        for (let i = 0; i < count; i++) {
            const k = near[i];
            const other = this.actors[k];

            // (Nor one lurking overhead: #lurk)
            if (other === actor || other.dead || other.lurking || other.map !== actor.map || Math.abs(other.x - x) >= 2 * BODY || Math.abs(other.y - y) >= 2 * BODY) {
                continue;
            }

            if (squeezing && (other.kind !== "player" || actor.kind === "player") && !this.#standsAt(other, end, THRONG)) {
                continue;
            }

            // (Another player, or one of another's company: gone through, #mingles)
            if (mine !== null && this.#mingles(actor, mine, other)) {
                actor.mingled = true;

                continue;
            }

            const after = hypot(other.x - x, other.y - y);

            if (after < 2 * BODY && after < hypot(other.x - actor.x, other.y - actor.y) && (after < best || (after === best && k < nearestK))) {
                nearest = other;
                best = after;
                nearestK = k;
            }
        }

        return nearest;
    }

    // #bumps of a point given as its two numbers (#walked, #asideAt): the same asking
    #bumpsAt(actor, x, y) {
        if (actor.wild?.colossus) {
            return null;
        }

        const squeezing = this.time < actor.squeezeUntil;
        const end = squeezing && !this.#aim(actor) ? actor.path.at(-1) : null;
        const mine = this.#playerOf(actor);
        let nearest = null;
        let best = Infinity;
        let nearestK = Infinity;

        const count = this.#foundNear(actor.map, x, y, 2 * BODY);
        const near = this.#found;

        for (let i = 0; i < count; i++) {
            const k = near[i];
            const other = this.actors[k];

            if (other === actor || other.dead || other.lurking || other.map !== actor.map || Math.abs(other.x - x) >= 2 * BODY || Math.abs(other.y - y) >= 2 * BODY) {
                continue;
            }

            if (squeezing && (other.kind !== "player" || actor.kind === "player") && !this.#standsAt(other, end, THRONG)) {
                continue;
            }

            // (Another player, or one of another's company: gone through, #mingles)
            if (mine !== null && this.#mingles(actor, mine, other)) {
                actor.mingled = true;

                continue;
            }

            const after = hypot(other.x - x, other.y - y);

            if (after < 2 * BODY && after < hypot(other.x - actor.x, other.y - actor.y) && (after < best || (after === best && k < nearestK))) {
                nearest = other;
                best = after;
                nearestK = k;
            }
        }

        return nearest;
    }

    // The player a character is, or follows (a hired adventurer, a creature called or raised: not
    // one of a pack keeping to its own), or null
    #playerOf(actor) {
        if (actor.kind === "player") {
            return actor.id;
        }

        return actor.leader && this.actor(actor.leader)?.kind === "player" ? actor.leader : null;
    }

    // Whether a character goes through another, not held up by them (the scaling plan's 2-32):
    // players and their companies never block each other. `mine` is the player it is or follows
    // (playerOf); the other is another player, or one of another's company, and no enemy of it
    // (two in a duel, or of peoples at war where players fight, block as ever). But no one comes
    // to rest inside another: one standing where it's going to stop (THRONG) is in its way
    #mingles(actor, mine, other) {
        const theirs = this.#playerOf(other);

        return theirs !== null && theirs !== mine && !this.hostile(actor, other) && !this.#standsAt(other, actor.path.at(-1), THRONG);
    }

    // One who's gone through another (#mingles) and stopped: if it stands inside one it went
    // through (stopped short, or they came to stand where it was going), it steps out to the
    // nearest square no one's on. The later of two (by the roster) is the one that moves
    #standApart(actor) {
        const mine = this.#playerOf(actor);
        const count = this.#foundNear(actor.map, actor.x, actor.y, 2 * BODY);
        const near = this.#found;
        let inside = false;

        for (let i = 0; i < count && !inside; i++) {
            const other = this.actors[near[i]];
            const theirs = other === actor || other.dead || other.lurking || other.map !== actor.map ? null : this.#playerOf(other);

            inside = theirs !== null && theirs !== mine && !other.path.length && hypot(other.x - actor.x, other.y - actor.y) < 2 * BODY && (other.mingled !== true || this.actors.indexOf(other) < this.actors.indexOf(actor));
        }

        if (!inside) {
            delete actor.mingled;

            return;
        }

        if (this.time - actor.lastPathAt >= REPATH_MS) {
            this.#pathTo(actor, nearestFree(this.#squares(actor.map), actor.square, { taken: this.#others(actor.map, actor), within: 3 }));
        }
    }

    // Whether someone is standing still (going nowhere, or held up) with their body over a point
    // (or with their middle within `near` metres of it)
    #standsAt(other, point, near = 2 * BODY) {
        return Boolean(point) && (!other.path.length || other.blockedSince !== null) && hypot(other.x - point[0], other.y - point[1]) < near;
    }

    // Whether a character's body would be clear of every blocked square at a point (or, `walking`
    // there from where `from` stands, no nearer them than it is: the ways over the mesh run nearer
    // a wall than its body's breadth, and from there no step aside was clear, so it squeezed through
    // whoever was in its way); and, for one standing on its map's navigation mesh (`from`), still on
    // it there: the mesh keeps walkers off what's drawn, a building's walls, a prop, a fence, where
    // its squares don't reach, so a step aside, or back towards its way, never takes them into
    // them; nor up onto an army's camp's walkway from the lane beside it, or down off it (#apart:
    // the mesh is under them both)
    #clear(mapId, [x, y], from = null, { walking = false } = {}) {
        if (this.#room(mapId, [x, y]) < (walking ? Math.min(BODY, this.#room(mapId, [from.x, from.y])) : BODY)) {
            return false;
        }

        if (from) {
            const navigation = navigatorOf(this.maps[mapId]);

            if (this.#apart(mapId, [from.x, from.y], [x, y])) {
                return false;
            }

            // (The mesh asked where it stands, and then where it's stepping only if it's on it)
            const asking = inner("battle.mesh");
            let on = true;

            if (Battle.remembering) {
                on = this.#onMesh(navigation, from, x, y);
            } else {
                this.#work.meshAsks++;

                if (navigation.walkable(from.x, from.y)) {
                    this.#work.meshAsks++;
                    on = navigation.walkable(x, y);
                }
            }

            outer(asking);

            return on;
        }

        return true;
    }

    // #clear of a point given as its two numbers, walking there or not, from where `from` stands
    // (#walked, #asideAt): the same askings in the same order, no array or bag of options made
    #clearAt(mapId, x, y, from, walking) {
        if (this.#roomAt(mapId, x, y) < (walking ? Math.min(BODY, this.#roomAt(mapId, from.x, from.y)) : BODY)) {
            return false;
        }

        if (from) {
            const navigation = navigatorOf(this.maps[mapId]);

            if (this.#apartAt(mapId, from.x, from.y, x, y)) {
                return false;
            }

            const asking = inner("battle.mesh");
            let on = true;

            if (Battle.remembering) {
                on = this.#onMesh(navigation, from, x, y);
            } else {
                this.#work.meshAsks++;

                if (navigation.walkable(from.x, from.y)) {
                    this.#work.meshAsks++;
                    on = navigation.walkable(x, y);
                }
            }

            outer(asking);

            return on;
        }

        return true;
    }

    // #room of a point given as its two numbers
    #roomAt(mapId, x, y) {
        const squares = this.#squares(mapId);
        let room = BODY;

        for (let sy = Math.floor(y - BODY); sy <= Math.floor(y + BODY); sy++) {
            for (let sx = Math.floor(x - BODY); sx <= Math.floor(x + BODY); sx++) {
                if (squares.blocked(sx, sy)) {
                    const nx = Math.min(Math.max(x, sx), sx + 1);
                    const ny = Math.min(Math.max(y, sy), sy + 1);

                    room = Math.min(room, hypot(nx - x, ny - y));
                }
            }
        }

        return room;
    }

    // #apart of two points given as their numbers
    #apartAt(mapId, ax, ay, bx, by) {
        const squares = this.#squares(mapId);

        if (!squares.raised || !(squares.raised(Math.floor(ax), Math.floor(ay)) || squares.raised(Math.floor(bx), Math.floor(by)))) {
            return false;
        }

        const map = this.maps[mapId];

        return Math.abs(map.heightAt(ax, ay) - map.heightAt(bx, by)) > REACH_RISE;
    }

    // #aside with its way given as its two numbers: whether there's somewhere to step, and where
    // (#asideX, #asideY), the same steps tried in the same order
    #asideAt(actor, ux, uy, step, blocker) {
        const away = actor.aside?.id === blocker.id ? actor.aside.side : ux * (blocker.y - actor.y) - uy * (blocker.x - actor.x) > 0 ? -1 : 1;

        for (let pass = 0; pass < 2; pass++) {
            const side = pass === 0 ? away : -away;

            for (let turn = 0; turn < ASIDE.length; turn++) {
                const c = ASIDE[turn][0];
                const s = ASIDE[turn][1];
                const vx = ux * c - uy * s * side;
                const vy = uy * c + ux * s * side;
                const nx = actor.x + vx * step;
                const ny = actor.y + vy * step;

                if (!this.#bumpsAt(actor, nx, ny) && this.#clearAt(actor.map, nx, ny, actor, true)) {
                    actor.aside = { id: blocker.id, side };
                    this.#asideX = nx;
                    this.#asideY = ny;

                    return true;
                }
            }
        }

        return false;
    }

    // Whether a walker standing on the mesh could stand at a point too (#clear's asking, with
    // Battle.remembering): the mesh asked where it stands, and then of the point only if it's on
    // it, as ever; but what it answered of where it stands is remembered while it stands there
    // (navigation.js stands: till a tile's put in or taken out), so the eight steps aside tried
    // from one place ask it once, not eight times, and a stride begun where the last one's step
    // was asked about doesn't ask at all. Each asking made of the mesh is counted, and each
    // answer it was spared
    #onMesh(navigation, from, x, y) {
        let stood = this.#stood.get(from);

        if (!stood) {
            stood = { at: standing(), to: standing() };
            this.#stood.set(from, stood);
        }

        // (Standing where it last asked about stepping: that answer is this one's)
        if (stood.to.x === from.x && stood.to.y === from.y && stood.to.mesh === navigation) {
            const was = stood.at;

            stood.at = stood.to;
            stood.to = was;
        }

        const work = this.#work;
        let on = navigation.stands(from.x, from.y, stood.at);

        work.meshAsks += stood.at.asked ? 1 : 0;
        work.meshKept += stood.at.asked ? 0 : 1;

        if (on) {
            on = navigation.stands(x, y, stood.to);
            work.meshAsks += stood.to.asked ? 1 : 0;
            work.meshKept += stood.to.asked ? 0 : 1;
        }

        return on;
    }

    // How far a point is from the nearest blocked square, up to BODY (metres)
    #room(mapId, [x, y]) {
        const squares = this.#squares(mapId);
        let room = BODY;

        for (let sy = Math.floor(y - BODY); sy <= Math.floor(y + BODY); sy++) {
            for (let sx = Math.floor(x - BODY); sx <= Math.floor(x + BODY); sx++) {
                if (squares.blocked(sx, sy)) {
                    const [nx, ny] = [Math.min(Math.max(x, sx), sx + 1), Math.min(Math.max(y, sy), sy + 1)];

                    room = Math.min(room, hypot(nx - x, ny - y));
                }
            }
        }

        return room;
    }

    // Where a character steps, turned aside (ASIDE) round someone in its way: away from them
    // first, then the other way; somewhere no one else is and its body's clear of walls, still
    // going on its way. Null if there's nowhere. Round the one it stepped round last, the way it
    // went then: with them all but straight ahead, it turned one way and then back the other,
    // rocking where it stood (a patrol behind a guard posted by a wall, till it squeezed through)
    #aside(actor, [ux, uy], step, blocker) {
        const away = actor.aside?.id === blocker.id ? actor.aside.side : ux * (blocker.y - actor.y) - uy * (blocker.x - actor.x) > 0 ? -1 : 1;

        for (const side of [away, -away]) {
            for (const [c, s] of ASIDE) {
                const [vx, vy] = [ux * c - uy * s * side, uy * c + ux * s * side];
                const next = [actor.x + vx * step, actor.y + vy * step];

                if (!this.#bumps(actor, next) && this.#clear(actor.map, next, actor, { walking: true })) {
                    actor.aside = { id: blocker.id, side };

                    return next;
                }
            }
        }

        return null;
    }

    // Blocked: waiting a moment; then, if whoever it's after is within reach, stopping to fight,
    // and if it's all but there (someone standing where it was going), stopping there; else
    // finding its way again (now and then), in case there's another
    #blocked(actor, blocker) {
        actor.blockedSince ??= this.time;

        const waited = this.time - actor.blockedSince;
        const target = this.#aim(actor);

        if (target && this.#reachable(actor, target)) {
            actor.path = [];

            return;
        }

        const end = actor.path.at(-1);

        if (waited > BLOCKED_WAIT_MS && blocker && this.#standsAt(blocker, end, THRONG)) {
            actor.path = [];
        } else if ((waited > BLOCKED_WAIT_MS || !blocker) && actor.pathGoal && this.time - actor.lastPathAt >= (blocker ? BLOCKED_REPATH_MS : REPATH_MS)) {
            const since = actor.blockedSince;

            this.#pathTo(actor, actor.pathGoal, end);
            actor.blockedSince = since;
        }
    }

    // --- Fighting ---

    #attack(actor, target) {
        // (On horseback: down first, quickly, then on at them)
        if (this.#horseback(actor)) {
            return;
        }

        actor.facing = atan2(target.x - actor.x, target.y - actor.y);

        // (Its weapon drawn first)
        if (!actor.armed) {
            if (!actor.drawing?.on) {
                this.#draw(actor, true);
            }

            return;
        }

        if (this.time < actor.readyAt) {
            return;
        }

        // (Kicking or using the weapon, at random, wearing spiked boots)
        const attack = chooseAttack(this.#armsAgainst(actor, target), actor.square, this.#aimAt(target, actor.square), this.random);

        // (Nothing that reaches them; up in the air, nothing it wouldn't be done with before it
        // starts coming down)
        if (!attack || (actor.aloft && this.time + attack.duration > actor.aloft.down)) {
            return;
        }

        actor.attack = { attack, target: target.id, start: this.time, struck: false };
        // (Sooner for a player's Swift gear: core/gear.js; and a boss's, the quicker as its fight
        // has it: #boss `faster`)
        actor.readyAt = this.time + Math.round(blowEvery(attack, actor.haste) / (actor.faster ?? 1));

        // (Striking, they're seen)
        this.unbuff(actor.id, "invisibility");
        this.#emit("attack", { id: actor.id, target: target.id, weapon: actor.weapon, attack: attack.id, animation: attack.animation, duration: attack.duration, hitAt: attack.hitAt });
    }

    #fight(actor) {
        if (actor.casting && !actor.dead && this.time >= actor.casting.landsAt) {
            this.#land(actor);
        }

        const current = actor.attack;

        if (!current || actor.dead) {
            return;
        }

        const { attack } = current;
        const target = this.actor(current.target);
        const elapsed = this.time - current.start;

        // (A blow struck several times over: each as it's due, #combo)
        if (attack.blows) {
            this.#combo(actor, target, current, elapsed);
        } else if (!current.struck && elapsed >= attack.hitAt) {
            current.struck = true;

            // (A blow with a legendary weapon: its charge the fuller, core/legendary.js)
            if (actor.legendary && (attack.kind === "melee" || attack.kind === "ranged") && !attack.bomb && !attack.call && !attack.bait) {
                this.#charge(actor);
            }

            // (Turned to them as it strikes: but the colossal, turning slowly, strikes the way it faces)
            if (target && !target.dead && !actor.wild?.colossus) {
                actor.facing = atan2(target.x - actor.x, target.y - actor.y);
            }

            // (A leap coming down where it was to land, #lands: its blow, landing)
            if (current.leap) {
                this.#lands(actor, current.leap);
            }

            if (attack.kind === "colossal") {
                this.#colossal(actor, attack, current.ahead);
            } else if (attack.call) {
                const { kind, count, most, down = null, title = null, told = null, arms = null } = attack.call;

                this.#emit("call", { id: actor.id, target: current.target, kind, count: [...count], most, ...(down === null ? {} : { down }), ...(title ? { title } : {}), ...(told ? { told } : {}), ...(arms ? { arms } : {}), map: actor.map, x: actor.x, y: actor.y });
            } else if (attack.bomb) {
                this.#lob(actor, target, attack);
            } else if (attack.quake) {
                this.#quake(actor, attack);
            } else if (attack.bait) {
                this.#layBait(actor, target, current);
            } else if (attack.kind === "ranged") {
                this.#launch(actor, target, attack);
            } else if (target && !target.dead && this.#reachable(actor, target) && !(attack.kind === "melee" && (actor.aloft || target.aloft))) {
                this.#hit(actor, target, attack);
            } else {
                this.#emit("miss", { id: actor.id, target: current.target, attack: attack.id });
            }
        }

        if (elapsed >= attack.duration) {
            actor.attack = null;
        }
    }

    // A blow struck several times over (an attack's `blows`: a combo), each `at` ms into it with
    // its `share` of the attack's damage, and any of them throwing whoever it lands on (its own
    // `toss`, #hit): each as it's due, as a blow up close is (#hit), or missing (out of reach);
    // `struck` once the last has
    #combo(actor, target, current, elapsed) {
        const { attack } = current;

        current.blow ??= 0;

        while (current.blow < attack.blows.length && elapsed >= attack.blows[current.blow].at) {
            const { share, toss = null } = attack.blows[current.blow];

            current.blow += 1;
            current.struck = current.blow === attack.blows.length;

            if (actor.legendary) {
                this.#charge(actor);
            }

            if (target && !target.dead && this.#reachable(actor, target) && !actor.aloft && !target.aloft) {
                actor.facing = atan2(target.x - actor.x, target.y - actor.y);
                this.#hit(actor, target, { ...attack, damage: attack.damage.map((most) => Math.max(1, Math.round(most * share))), toss });
            } else {
                this.#emit("miss", { id: actor.id, target: current.target, attack: attack.id });
            }
        }
    }

    // Coming down from a leap (#moves, LEAP) where it was to land; someone there by now, on the
    // nearest free square; none, where it was
    #lands(actor, leap) {
        let { x, y, square } = leap;

        if (this.#occupied(actor.map, square, actor)) {
            try {
                square = nearestFree(this.#squares(actor.map), square, { taken: this.#others(actor.map, actor), within: 2 });
                [x, y] = [square[0] + 0.5, square[1] + 0.5];
            } catch {
                return;
            }
        }

        Object.assign(actor, { x, y, square, path: [], offPath: false, pathGoal: null, progress: null });
        this.#version++;
    }

    // A spell lands: healing (and curing), harming (its target, and those round them or it leaps
    // to), stunning its target (who then turns on the caster), lasting on whoever it's cast on (a
    // ward, Reflect...), curing, frightening, calming, drawing life, poisoning. What the host does
    // (Zombify, Summon, Teleport...: host.js) it does when it's told of it. Told as "spell": how
    // many it landed on (for the caster's school, or the spell, to grow by it: host.js), and
    // anything the host needs (`level`, `at`)
    #land(actor) {
        const { spell: id, target: targetId, level = 1, at = null } = actor.casting;
        const spell = SPELLS[id];
        const target = this.actor(targetId);

        actor.casting = null;

        // (Healing on one knocked down: up again, then healed)
        if (target?.dead && target.downed && (spell.heal || spell.full)) {
            this.#rise(target, actor.id);
        }

        if (!target || (target.dead && spell.target !== "corpse")) {
            return;
        }

        // (A player's spell of an element's: what it makes of their chain, first, so the spell's
        // own share of it goes with it)
        if (actor.kind === "player" && !spell.prismatic) {
            this.#chain(actor, id, spell);
        }

        let landed = 0;

        if (spell.heal || spell.full) {
            const before = target.hp;
            const cured = this.#cures(spell, target);

            for (const kind of cured) {
                this.cure(target.id, kind);
            }

            target.hp = spell.full ? target.maxHp : Math.min(target.maxHp, target.hp + Math.round(rollHeal(spell, this.random) * (actor.power?.heal ?? 1) * shareOf(target, "healing")));
            this.#emit("healed", { id: target.id, by: actor.id, spell: id, amount: target.hp - before, hp: target.hp, maxHp: target.maxHp, cured });
            this.#mended(actor, target, target.hp - before);
            landed += target.hp > before || cured.length ? 1 : 0;
        } else if (spell.cures) {
            // (A cure: what it's for ended, told as healing that restores nothing)
            const cured = this.#cures(spell, target);

            for (const kind of cured) {
                this.cure(target.id, kind);
            }

            this.#emit("healed", { id: target.id, by: actor.id, spell: id, amount: 0, hp: target.hp, maxHp: target.maxHp, cured });
            landed += cured.length ? 1 : 0;
        }

        if (spell.prismatic === true) {
            landed += this.#prismatic(actor, target, id, spell);
        } else if (spell.prismatic) {
            landed += this.#prismaticElement(actor, target, id, spell);
        } else if (spell.damage) {
            landed += this.#smite(actor, target, id, spell);
        } else if (spell.stun) {
            this.#stun(actor, target, id, Math.round(spell.stun * (actor.power?.stun ?? 1)));
            landed += 1;
        } else if (id === "light" && this.buffOf(target, "light")) {
            // (Light, cast again while it shines: put out)
            landed += this.unbuff(target.id, "light") ? 1 : 0;
        } else if (spell.lasts && (spell.target === "self" || spell.target === "friend")) {
            landed += this.buff(target.id, id, { ms: spell.lasts, by: actor.id, level }) ? 1 : 0;
        } else if (spell.flee) {
            landed += this.#frighten(actor, target, id, spell);
        } else if (id === "pacify") {
            landed += this.#pacify(actor, target, id);
        } else if (id === "polymorph") {
            // (The host changes it, if it doesn't shrug it off: only one of the wild's creatures,
            // and never a champion, a dungeon's boss or mini-boss, an elite or Lunara's guardian)
            landed += this.#resisted(actor, target, id, { always: !target.wild || Boolean(target.wild.champion || target.wild.elite) }) ? 0 : 1;
        } else if (spell.drain) {
            landed += this.#drain(actor, target, id, spell, level);
        } else if (spell.venom) {
            this.#provoke(actor, target);
            landed += this.afflict(target.id, "poison", { by: actor.id, damage: spell.venom[Math.min(level, spell.venom.length) - 1] * this.#spellPower(actor) }) ? 1 : 0;
        } else if (!spell.cures && !spell.heal && !spell.full) {
            // (A wonder the host works: Zombify, Summon, Teleport, Word of Recall, Wizard's Walk, Attraction)
            landed += 1;
        }

        this.#emit("spell", { id: actor.id, spell: id, target: target.id, landed, level, at });
    }

    // Would one of the wild's mightier creatures shrug off a spell bending its will (RESIST)? A
    // player, or one of the unique, always (or anyone, `always`). Told as "resisted"
    #resisted(caster, target, id, { always: anyway = false } = {}) {
        const tier = target.wild?.tier ?? 0;
        const always = anyway || target.kind === "player" || Boolean(target.wild?.unique);
        const resists = always || this.random.chance(Math.min(RESIST.most, Math.max(0, (tier - RESIST.from) * RESIST.perTier)));

        if (resists) {
            this.#emit("resisted", { id: target.id, by: caster.id, spell: id, always });
            this.#provoke(caster, target);
        }

        return resists;
    }

    // Fear: the target runs blindly away from the caster (its `flee` ms: half that if it's been
    // frightened in the last FEAR_MEMORY, and not at all the time after). Whether it took
    #frighten(caster, target, id, spell) {
        if (this.#resisted(caster, target, id)) {
            return 0;
        }

        const lately = target.feared && this.time - target.feared.since < FEAR_MEMORY ? target.feared : { count: 0, since: this.time };
        const ms = lately.count === 0 ? spell.flee : lately.count === 1 ? spell.flee / 2 : 0;

        target.feared = { count: lately.count + 1, since: lately.since };

        if (!ms) {
            this.#emit("resisted", { id: target.id, by: caster.id, spell: id, always: false, used: true });

            return 0;
        }

        Object.assign(target, { attack: target.attack?.struck ? target.attack : null, casting: null, target: null, path: [], pathGoal: null });
        this.afflict(target.id, "fear", { by: caster.id, ms });
        this.#provoke(caster, target, { turn: false });

        return 1;
    }

    // Pacify: the target's no longer hostile to the caster (till the caster strikes it). Whether it took
    #pacify(caster, target, id) {
        if (this.#resisted(caster, target, id)) {
            return 0;
        }

        target.spared = { ...target.spared, [caster.id]: true };
        delete target.foes[caster.id];
        delete caster.foes?.[target.id];
        delete target.enmity?.[caster.id];

        if (target.target === caster.id) {
            Object.assign(target, { target: null, path: [], pathGoal: null });
        }

        if (target.attack?.target === caster.id && !target.attack.struck) {
            target.attack = null;
        }

        this.#emit("pacified", { id: target.id, by: caster.id });

        return 1;
    }

    // Vampirism: life drawn out of the target into the caster (as much as it grows to: `level`). Whether it drew any
    #drain(caster, target, id, spell, level) {
        const [least, most] = spell.drain[Math.min(level, spell.drain.length) - 1];
        const dealt = this.#hit(caster, target, { id, kind: "spell", reaction: "arcane", stagger: 200 }, null, { damage: Math.max(1, Math.round(this.random.int(least, most) * this.#spellPower(caster))), spell: id });

        if (dealt > 0 && !caster.dead) {
            const before = caster.hp;

            caster.hp = Math.min(caster.maxHp, caster.hp + Math.round(dealt * shareOf(caster, "healing")));
            this.#emit("healed", { id: caster.id, by: caster.id, spell: id, amount: caster.hp - before, hp: caster.hp, maxHp: caster.maxHp, cured: [], from: target.id });
        }

        return dealt > 0 ? 1 : 0;
    }

    // Something left on the ground a while (HAZARDS), round [x, y] on a map, by whom (their side
    // hurt by it, not their own: what they are kept too, for once they're gone), hurting so much
    // each time; told as "hazard"
    #lay(by, map, x, y, { kind, ms, radius }, damage, spell = null) {
        const hazard = { id: this.nextHazard++, kind, map, x, y, radius, until: this.time + ms, next: this.time + HAZARDS[kind].every, damage: Math.max(1, Math.round(damage)), by: by?.id ?? null, team: by?.team ?? null, caster: by?.kind ?? null, spell };

        this.hazards.push(hazard);
        this.#emit("hazard", { hazard: hazard.id, kind, map, x, y, radius, until: hazard.until, by: hazard.by, change: "on" });
    }

    /**
     * Whatever lies on a map's ground hurting whoever stands in it gone, and whatever's falling
     * on it or lobbed onto it with it (a boss's arena made afresh: host.js #arenaLost).
     */
    clearHazards(map) {
        for (const hazard of this.hazards.filter((one) => one.map === map)) {
            this.hazards.splice(this.hazards.indexOf(hazard), 1);
            this.#emit("hazard", { hazard: hazard.id, kind: hazard.kind, map, change: "over" });
        }

        this.falls = this.falls.filter((fall) => fall.map !== map);
        this.bombs = this.bombs.filter((bomb) => bomb.map !== map);
    }

    // What lies on the ground hurting whoever of the other side stands in it (never one who's
    // levitating), till it's gone
    #ground() {
        for (const hazard of [...this.hazards]) {
            const { every, afflict, element, reaction } = HAZARDS[hazard.kind];
            const by = hazard.by === null ? null : this.actor(hazard.by);
            // (Whose enemies it hurts: its caster's, or, gone (a player who's left), the enemies of
            // the side they were on, so never their friends or allies)
            const side = by ?? (hazard.by === null ? null : { id: hazard.by, team: hazard.team, kind: hazard.caster });

            if (this.time >= hazard.next) {
                hazard.next += every;

                for (const actor of this.#standingNear(hazard.map, hazard.x, hazard.y, hazard.radius)) {
                    const theirs = side ? this.hostile(side, actor) : actor.team !== hazard.team && !actor.neutral;

                    if (!actor.dead && actor.map === hazard.map && theirs && hypot(actor.x - hazard.x, actor.y - hazard.y) <= hazard.radius && !this.buffOf(actor, "levitate")) {
                        // (No one's blow once its caster's fallen, as a bomb's or what falls on a
                        // boss's arena is no one's: nothing's turned on the fallen for it, nor
                        // counted theirs)
                        this.#hit(by && !by.dead ? by : null, actor, { id: hazard.kind, kind: "hazard", reaction, stagger: 0, afflict, element }, null, { damage: hazard.damage, spell: hazard.spell, ground: true });
                    }
                }
            }

            if (this.time >= hazard.until) {
                this.hazards.splice(this.hazards.indexOf(hazard), 1);
                this.#emit("hazard", { hazard: hazard.id, kind: hazard.kind, map: hazard.map, change: "over" });
            }
        }
    }

    // How strong a caster's attack spells are: their spell power (the Magic skill's, a wand's or
    // grimoire's, their gear's), and more for a chain of the elements' spells they're casting
    // (core/prismatic.js bonusOf: CHAIN.step a spell past its first, CHAIN.piece a sigil piece)
    #spellPower(caster) {
        return (caster.power?.spell ?? 1) * (1 + bonusOf(caster.prism));
    }

    // A player's spell landing: what it makes of their chain of the elements' spells (core/
    // prismatic.js chainAfter), told when it changes it
    #chain(actor, id, spell) {
        const { prism, change } = chainAfter(actor.prism, spell, this.time);

        actor.prism = prism;

        if (change) {
            this.#emit("prism", { id: actor.id, change, spell: id, ...chainOf(prism) });
        }
    }

    // Chains let lapse (core/prismatic.js lapsed): the next spell not landed in time ("broken"), or
    // the whole sigil not cast in time ("faded"). Every stack and piece of the sigil lost. (Not
    // while the sigil's being spent: a spell of it begun in time lands with it)
    #lapse() {
        for (const actor of this.actors) {
            if (actor.prism && lapsed(actor.prism, this.time) && !SPELLS[actor.casting?.spell]?.prismatic) {
                const change = isWhole(actor.prism) ? "faded" : "broken";

                actor.prism = null;
                this.#emit("prism", { id: actor.id, change, spell: null, ...chainOf(null) });
            }
        }
    }

    // Prismatic Destruction landing (core/prismatic.js): on its target and every enemy of the
    // caster's within its `area` round them, past wards, charms, shields and dodging: killing
    // them, but for the mightiest, who lose PRISMATIC.mighty of their whole health. The sigil spent,
    // every stack and piece with it. How many it struck
    #prismatic(caster, target, id, spell) {
        const struck = [target, ...this.#standingNear(target.map, target.x, target.y, spell.area, caster).filter((other) => other !== target)];

        for (const one of struck) {
            const damage = mighty(one) ? Math.max(1, Math.ceil(PRISMATIC.mighty * one.maxHp)) : Math.max(1, one.hp);

            this.#hit(caster, one, { id, kind: "spell", reaction: spell.reaction, stagger: 600, knockdown: spell.knockdown }, null, { damage, spell: id, sure: true });
        }

        caster.prism = null;
        this.#emit("prism", { id: caster.id, change: "spent", spell: id, ...chainOf(null) });

        return struck.length;
    }

    // An element's Prismatic spell landing (core/prismatic.js; spells.js prismaticFire and the
    // rest): on its target and every enemy of the caster's within its `area` round them (Prismatic
    // Air leaping on from them, each leap less), past wards, charms, shields and dodging, each
    // losing PRISMATIC.share of their whole health (the mightiest, that share of what Prismatic
    // Destruction takes from them), or as much as the element's last spell would deal them with the
    // chain's strength, whichever's more; thrown down, with whatever else it does as its element's
    // (set burning, frozen, stunned; fire left on the ground). The sigil spent, every stack and
    // piece with it. How many it struck
    #prismaticElement(caster, target, id, spell) {
        const last = SPELLS[SCHOOLS[spell.prismatic].tiers.at(-1)];
        const power = this.#spellPower(caster);
        const struck = this.#spellStruck(caster, target, spell, { beyond: true });

        for (const { one, leap } of struck) {
            const falls = pow(spell.falls ?? 0.7, leap);
            const share = PRISMATIC.share * (mighty(one) ? PRISMATIC.mighty : 1);
            const damage = Math.max(1, Math.ceil(share * one.maxHp * falls), Math.round(rollSpell(last, this.random) * power * falls));

            this.#hit(caster, one, { id, kind: "spell", reaction: spell.reaction, stagger: spell.stagger ?? 600, knockdown: spell.knockdown, afflict: spell.effect ?? null }, null, { damage, spell: id, sure: true });

            if (!one.dead && spell.stun) {
                this.#stun(caster, one, id, spell.stun);
            }
        }

        if (spell.hazard) {
            this.#lay(caster, target.map, target.x, target.y, spell.hazard, ((last.damage[0] + last.damage[1]) / 2) * power * HAZARDS[spell.hazard.kind].share, id);
        }

        caster.prism = null;
        this.#emit("prism", { id: caster.id, change: "spent", spell: id, ...chainOf(null) });

        return struck.length;
    }

    // An attack spell landing on its target: and on every enemy of the caster's round them (its
    // `area`), and leaping on to others near (its `chain`), each less; with whatever else it does.
    // How many it struck.
    #smite(caster, target, id, spell) {
        // (A blast: Explosion, round its target, throwing them all, the target away from the caster)
        if (spell.blast) {
            return this.#blast(caster, caster, target.map, target.x, target.y, { radius: spell.area, damage: spell.damage, power: this.#spellPower(caster), toss: spell.blast.toss, kind: id, spell: id, heart: [caster.x, caster.y] });
        }

        const struck = this.#spellStruck(caster, target, spell);

        for (const { one, leap } of struck) {
            const damage = Math.max(1, Math.round(rollSpell(spell, this.random) * this.#spellPower(caster) * pow(spell.falls ?? 0.7, leap)));

            this.#hit(caster, one, { id, kind: "spell", reaction: spell.reaction ?? "arcane", stagger: spell.stagger ?? 200, knockdown: spell.knockdown ?? 0, afflict: spell.effect ?? null }, null, { damage, spell: id });

            if (!one.dead && spell.stun && this.random.chance(spell.stunChance ?? 1)) {
                this.#stun(caster, one, id, spell.stun);
            }
        }

        // (What it leaves on the ground round them: fire, acid, rot)
        if (spell.hazard) {
            this.#lay(caster, target.map, target.x, target.y, spell.hazard, ((spell.damage[0] + spell.damage[1]) / 2) * this.#spellPower(caster) * HAZARDS[spell.hazard.kind].share, id);
        }

        return struck.length;
    }

    // Whom an attack spell strikes: its target, every enemy of the caster's round them (its
    // `area`), and others it leaps on to (its `chain`: from the last struck to the nearest enemy
    // not struck yet, within 3 m; the first leap, `beyond` its area, from whichever of those round
    // the target is nearest one). Each, and how many leaps it is from the target (0 for those
    // round it)
    #spellStruck(caster, target, spell, { beyond = false } = {}) {
        const struck = [{ one: target, leap: 0 }];
        const near = (from, reach) => this.#standingNear(from.map, from.x, from.y, reach, caster).filter((other) => !struck.some(({ one }) => one === other));

        if (spell.area) {
            struck.push(...near(target, spell.area).map((one) => ({ one, leap: 0 })));
        }

        let from = target;

        for (let leap = 1; leap <= (spell.chain ?? 0); leap++) {
            let next = null;
            let nearest = Infinity;

            for (const start of beyond && leap === 1 ? struck.map(({ one }) => one) : [from]) {
                for (const other of near(start, 3)) {
                    const apart = hypot(other.x - start.x, other.y - start.y);

                    if (apart < nearest) {
                        next = other;
                        nearest = apart;
                    }
                }
            }

            if (!next) {
                break;
            }

            struck.push({ one: next, leap });
            from = next;
        }

        return struck;
    }

    // Does a blow (a shot, a spell: `magic`) catch on its target's shield? One carried, from in
    // front of them (within a right angle of the way they face; a guard's, `front`: the cosine of
    // the most it's off it), a spell only on a spellward; not on the ground's (a pool, a fire),
    // nor while they're stunned or down; as often as their knack with it has it
    #blocks(target, attacker, { magic, ground }) {
        const shield = target.shield;

        if (!shield || ground || !attacker || attacker === target || (magic && !shield.spells) || target.stunnedUntil > this.time || (target.downUntil ?? 0) > this.time) {
            return false;
        }

        const facing = target.facing ?? 0;
        const off = hypot(attacker.x - target.x, attacker.y - target.y);

        return sin(facing) * (attacker.x - target.x) + cos(facing) * (attacker.y - target.y) >= (shield.front ?? 0) * off && this.random.chance(shield.chance);
    }

    // Stunned by a shield bash, for `ms`: whatever it was doing stops; a creature or a guard turns
    // on whoever did it
    // A blow struck with a legendary weapon (core/legendary.js): its charge the fuller, up to full
    // (CHARGE: as many blows as it strikes in eight seconds); begun again after CHARGE.idle out of a
    // fight (`foughtAt`: when it was last in one, #arm). Told as "charged" once it's full
    #charge(actor) {
        // (An effect on every blow has no charge to fill: a unique's cleave, core/legendary.js)
        if (EFFECTS[actor.legendary?.effect]?.always) {
            return;
        }

        if (this.time - (actor.foughtAt ?? -Infinity) > CHARGE.idle) {
            actor.charge = 0;
        }

        const was = actor.charge ?? 0;

        actor.charge = Math.min(actor.legendary.charge, was + 1);
        actor.foughtAt = this.time;

        if (was < actor.legendary.charge && actor.charge === actor.legendary.charge) {
            this.#emit("charged", { id: actor.id, effect: actor.legendary.effect });
        }
    }

    // How much of a blow a ward worn lets through (core/legendary.js EFFECTS `ward`: Stoneheart's,
    // as strong as the piece's level: effectAt): all but its `guard`, and, while their skin's stone
    // (#steel), all but its `harden` of that; all of it, none worn
    #wardThrough(target) {
        const numbers = target.ward ? effectAt(target.ward.effect, target.ward.level) : null;

        if (!numbers?.guard) {
            return 1;
        }

        return (1 - numbers.guard) * (this.#stone(target) ? 1 - (numbers.harden ?? 0) : 1);
    }

    // Whether someone's skin is stone now (a ward let loose on them: #steel)
    #stone(actor) {
        return (actor.stoneUntil ?? -Infinity) > this.time;
    }

    // A blow that did harm taken by one who wears a ward (core/legendary.js EFFECTS `ward`), from
    // `by`: its charge (`steeled`) the fuller, up to full (WARD_CHARGE), begun again after
    // CHARGE.idle without being struck; not while their skin's stone already. Full, let loose on
    // them: their skin stone for its `skin` ms (Stoneheart), every blow on them the lighter and none
    // throwing them down; or their shield ringing out (the Bulwark's knell: #knell). Told as
    // "unleashed" ({ id, target (theirs), effect, level, map, x, y, until })
    #steel(actor, by = null) {
        if (this.time - (actor.steeledAt ?? -Infinity) > CHARGE.idle) {
            actor.steeled = 0;
        }

        actor.steeledAt = this.time;

        if (this.#stone(actor)) {
            return;
        }

        actor.steeled = Math.min(actor.ward.charge, (actor.steeled ?? 0) + 1);

        if (actor.steeled < actor.ward.charge) {
            return;
        }

        const { effect, level, grade = null } = actor.ward;
        const numbers = effectAt(effect, level, grade);

        actor.steeled = 0;

        if (effect === "knell") {
            this.#knell(actor, by, numbers);

            return;
        }

        actor.stoneUntil = this.time + (numbers.skin ?? 0);
        this.#emit("unleashed", { id: actor.id, target: actor.id, effect, level, map: actor.map, x: actor.x, y: actor.y, radius: null, struck: [], until: actor.stoneUntil });
    }

    // A shield's knell (core/legendary.js knell: the Bulwark's, as strong as its level and grade,
    // `numbers`): whoever struck the blow that filled its charge (`by`), and every foe of its bearer
    // within its `radius` of them, stunned its `stun` ms. Told as "unleashed", where they stood,
    // with whoever it caught
    #knell(actor, by, numbers) {
        const at = by && !by.dead && by.map === actor.map ? by : actor;
        const caught = this.#foesNear(actor, at.map, at.x, at.y, numbers.radius, at === actor ? null : at);

        for (const one of caught) {
            this.#freeze(actor, one, numbers.stun, "toll");
        }

        this.#emit("unleashed", { id: actor.id, target: at.id, effect: "knell", level: actor.ward.level, map: at.map, x: at.x, y: at.y, radius: numbers.radius, struck: caught.map(({ id }) => id) });
    }

    // A legendary weapon's effect let loose on whoever its blow landed on (`blow`: "melee" or
    // "ranged", the wielder's power for it), its charge spent (core/legendary.js EFFECTS, as strong
    // as the weapon's level: effectAt): the foe frozen solid, fire bursting from it, stone spears
    // from the ground under and round it, lightning leaping on from it, or a blast throwing them all
    // back. Told as "unleashed" ({ id, target, effect, level, map, x, y, radius, struck })
    #unleash(actor, target, blow) {
        const { effect, level, grade = null } = actor.legendary;
        const numbers = effectAt(effect, level, grade);
        const { element } = EFFECTS[effect];
        const power = actor.power?.[blow] ?? 1;
        const [map, x, y] = [target.map, target.x, target.y];
        const roll = (share) => Math.max(1, Math.round((numbers.damage[0] + this.random.next() * (numbers.damage[1] - numbers.damage[0])) * power * share));
        const struck = [];
        const strike = (one, share, more = {}) => {
            if (!one.dead) {
                struck.push(one.id);
                this.#hit(actor, one, { id: effect, kind: "effect", element, reaction: UNLEASHED[effect], stagger: 300, ...more }, null, { damage: roll(share) });
            }
        };

        actor.charge = 0;

        if (effect === "frostbind") {
            strike(target, 1, { afflict: { kind: "slow", chance: 1, look: "frost" } });

            if (!target.dead) {
                this.#freeze(actor, target, numbers.freeze, "frost");
            }
        } else if (effect === "cinderburst" || effect === "earthsunder") {
            for (const one of this.#foesNear(actor, map, x, y, numbers.radius, target)) {
                const first = one === target;

                strike(one, first ? 1 : UNLEASHED.near, effect === "cinderburst" ? { afflict: { kind: "burn", chance: first ? 1 : numbers.near } } : { knockdown: numbers.knockdown });
            }
        } else if (effect === "stormlash") {
            const chain = [target];

            for (let k = 0; k < numbers.leaps; k++) {
                const last = chain.at(-1);
                const next = this.#foesNear(actor, last.map, last.x, last.y, numbers.reach).find((one) => !chain.includes(one));

                if (!next) {
                    break;
                }

                chain.push(next);
            }

            chain.forEach((one, k) => {
                strike(one, pow(numbers.falls, k));

                if (!one.dead) {
                    this.#freeze(actor, one, numbers.stun, "shock");
                }
            });
        } else if (effect === "ruinblast") {
            // (Those it throws told as the blast's: "blast", its `throws`)
            this.#blast(actor, actor, map, x, y, { radius: numbers.radius, damage: numbers.damage.map((value) => value * power), toss: numbers.toss, kind: "ruinblast", heart: [actor.x, actor.y], element: null, reaction: "crush", stagger: 400 });
        } else if (effect === "toll") {
            // (Rung out like the Great Bell: everyone round the foe struck, it first, hurt, thrown
            // back from the one who rang it, and stunned)
            const near = this.#foesNear(actor, map, x, y, numbers.radius, target);
            const throws = [];

            for (const one of near) {
                strike(one, one === target ? 1 : UNLEASHED.near);

                if (!one.dead) {
                    const thrown = this.#toss(one, [x, y], hypot(one.x - x, one.y - y) / numbers.radius, numbers.toss, [actor.x, actor.y], one === target ? [actor.x, actor.y] : null);

                    if (thrown) {
                        throws.push(thrown);
                    }

                    this.#freeze(actor, one, numbers.stun, "toll");
                }
            }

            this.#emit("unleashed", { id: actor.id, target: target.id, effect, level, map, x, y, radius: numbers.radius, struck, throws });

            return;
        }

        this.#emit("unleashed", { id: actor.id, target: target.id, effect, level, map, x, y, radius: numbers.radius ?? null, struck });
    }

    // A blow up close cleaving on (core/legendary.js cleave, as strong as the piece's level:
    // effectAt): every other foe within its `reach` of whoever struck it, no more than its `arc`
    // either side of the way to whoever it was struck at, struck its `share` as hard as the blow
    // would strike them (their armour's), staggered half as long. Told as "unleashed", with whoever
    // it caught
    #cleave(actor, target, attack) {
        const { share, reach, arc } = effectAt(actor.legendary.effect, actor.legendary.level);
        const way = atan2(target.x - actor.x, target.y - actor.y);
        const most = (arc * Math.PI) / 180;
        const power = actor.power?.melee ?? 1;
        const struck = [];

        for (const one of this.#foesNear(actor, actor.map, actor.x, actor.y, reach)) {
            if (one === target || one.dead || Math.abs(wrapAngle(atan2(one.x - actor.x, one.y - actor.y) - way)) > most) {
                continue;
            }

            struck.push(one.id);
            this.#hit(actor, one, { id: "cleave", kind: "cleave", element: null, reaction: attack.reaction ?? "slash", stagger: Math.round((attack.stagger ?? 150) / 2) }, null, { damage: Math.max(1, Math.round(rollDamage(attack, this.random) * power * share * (1 - (one.armor ?? 0)))) });
        }

        if (struck.length) {
            this.#emit("unleashed", { id: actor.id, target: target.id, effect: "cleave", level: actor.legendary.level, map: actor.map, x: actor.x, y: actor.y, radius: reach, struck });
        }
    }

    // A blow up close setting the foe struck alight with green fire (core/legendary.js witchfire:
    // Greenbrand's, as strong as the piece's level: effectAt), the fire leaping on from them to as
    // many more as its `leaps`, each the nearest not yet caught within its `reach` of the last, each
    // struck its `share` as hard as the blow would strike them (their armour's), fire's, and set
    // alight too (warded against fire, the less). Told as "unleashed", with whoever it leapt to
    #witchfire(actor, target, attack) {
        const { share, leaps, reach } = effectAt(actor.legendary.effect, actor.legendary.level);
        const power = actor.power?.melee ?? 1;
        const chain = [target];

        for (let k = 0; k < leaps; k++) {
            const last = chain.at(-1);
            const next = this.#foesNear(actor, last.map, last.x, last.y, reach).find((one) => !chain.includes(one) && !one.dead);

            if (!next) {
                break;
            }

            chain.push(next);
        }

        if (!target.dead) {
            this.afflict(target.id, "burn", { by: actor.id, power });
        }

        for (const one of chain.slice(1)) {
            this.#hit(actor, one, { id: "witchfire", kind: "witchfire", element: "fire", reaction: "fire", stagger: Math.round((attack.stagger ?? 150) / 2), afflict: { kind: "burn", chance: 1 } }, null, { damage: Math.max(1, Math.round(rollDamage(attack, this.random) * power * share * (1 - (one.armor ?? 0)))) });
        }

        this.#emit("unleashed", { id: actor.id, target: target.id, effect: "witchfire", level: actor.legendary.level, map: actor.map, x: target.x, y: target.y, radius: reach, struck: chain.slice(1).map(({ id }) => id) });
    }

    // Held fast by a legendary weapon's effect `ms` (frozen solid, shocked, or rung through by a
    // bell's toll or knell: `look`): stunned as a spell stuns, less long warded against its element
    // (a bell's ring is none's); never the colossal
    #freeze(by, target, ms, look) {
        if (target.wild?.colossus || target.engine || !(ms > 0)) {
            return;
        }

        // (A bell's ring is no element's: warded against by none)
        const element = { frost: "water", shock: "air" }[look] ?? null;
        const warded = element ? this.#warded(target, { element }) : false;
        // (A boss: half as long, and less each time: STUNS)
        const held = this.#stunFor(target, Math.round(ms * (warded ? WARD : 1)));

        this.#turnOn(target, by, this.time + held);

        if (!held) {
            this.#emit("resisted", { id: target.id, by: by.id, spell: null, effect: look, always: false, worn: true });

            return;
        }

        target.stunnedUntil = Math.max(target.stunnedUntil, this.time + held);
        target.casting = null;

        if (target.attack && !target.attack.struck) {
            target.attack = null;
        }

        this.#emit("stunned", { id: target.id, by: by.id, effect: look, until: target.stunnedUntil });
    }

    // How long a stun of `ms` lasts on someone (ms): as long as it is; on a boss (#resists),
    // STUNS.share as long, and as much shorter again for each stun before it that came within
    // STUNS.within of the one before (its `stunned`: { count, at }); none at all (0) once that's
    // less than a step: shrugged off, though it still counts as one
    #stunFor(target, ms) {
        if (!this.#resists(target)) {
            return ms;
        }

        const before = target.stunned && this.time - target.stunned.at < STUNS.within ? target.stunned.count : 0;
        let lasts = ms;

        for (let k = 0; k <= before; k++) {
            lasts *= STUNS.share;
        }

        target.stunned = { count: before + 1, at: this.time };

        return lasts < STEP_MS ? 0 : Math.round(lasts);
    }

    // The foes of `actor` within `radius` metres of (x, y) on `map`, the nearest first (`first`, if
    // given, before them all)
    #foesNear(actor, map, x, y, radius, first = null) {
        const near = this.#standingNear(map, x, y, radius, actor).filter((one) => one !== actor);

        near.sort((a, b) => (a === first ? -1 : b === first ? 1 : hypot(a.x - x, a.y - y) - hypot(b.x - x, b.y - y)));

        return first && !near.includes(first) && !first.dead ? [first, ...near] : near;
    }

    #bashed(attacker, target, ms) {
        // (Nothing stuns the colossal)
        if (target.wild?.colossus) {
            return;
        }

        // (A boss: half as long, and less each time: STUNS)
        ms = this.#stunFor(target, ms);
        this.#turnOn(target, attacker, this.time + ms);

        if (!ms) {
            this.#emit("resisted", { id: target.id, by: attacker.id, spell: null, ability: "shieldBash", always: false, worn: true });

            return;
        }

        target.stunnedUntil = Math.max(target.stunnedUntil, this.time + ms);
        target.casting = null;

        if (target.attack && !target.attack.struck) {
            target.attack = null;
        }

        this.#emit("stunned", { id: target.id, by: attacker.id, ability: "shieldBash", until: target.stunnedUntil });
    }

    // Stunned by a spell, for `ms`: whatever it was doing stops; a creature or a guard turns on
    // whoever did it
    #stun(caster, target, id, ms) {
        // (Nothing stuns the colossal)
        if (target.wild?.colossus) {
            this.#emit("resisted", { id: target.id, by: caster.id, spell: id, always: true });

            return;
        }

        // (Warded against the spell's school, or magic: less long)
        if (this.#warded(target, { school: SPELLS[id]?.school ?? "magic" })) {
            ms = Math.round(ms * WARD);
        }

        // (A boss: half as long, and less each time, till it shrugs them off: STUNS)
        ms = this.#stunFor(target, ms);
        this.#turnOn(target, caster, this.time + ms);

        if (!ms) {
            this.#emit("resisted", { id: target.id, by: caster.id, spell: id, always: false, worn: true });

            return;
        }

        target.stunnedUntil = Math.max(target.stunnedUntil, this.time + ms);
        target.casting = null;

        if (target.attack && !target.attack.struck) {
            target.attack = null;
        }

        this.#emit("stunned", { id: target.id, by: caster.id, spell: id, until: target.stunnedUntil });
    }

    #launch(actor, target, attack) {
        if (!target || target.dead) {
            this.#emit("miss", { id: actor.id, target: target?.id ?? null, attack: attack.id });

            return;
        }

        const projectile = {
            id: this.nextProjectile++,
            kind: attack.projectile.kind,
            speed: attack.projectile.speed,
            from: actor.id,
            target: target.id,
            attack,
            map: actor.map,
            x: actor.x,
            y: actor.y,
            // (How far it's flown, metres: #fly, SHOT_FLIES)
            flown: 0,
        };

        this.projectiles.push(projectile);
        this.#emit("projectile", { projectile: projectile.id, kind: projectile.kind, id: actor.id, target: target.id, x: projectile.x, y: projectile.y, speed: projectile.speed });
    }

    // Projectiles fly straight at their target, following it; they hit when they get there
    #fly() {
        for (const projectile of [...this.projectiles]) {
            const target = this.actor(projectile.target);
            const attacker = this.actor(projectile.from);

            // (Gone, or through a door: it misses)
            if (!target || target.dead || target.map !== projectile.map) {
                this.projectiles.splice(this.projectiles.indexOf(projectile), 1);
                this.#emit("fizzle", { projectile: projectile.id });
                continue;
            }

            const dx = target.x - projectile.x;
            const dy = target.y - projectile.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const travel = (projectile.speed * STEP_MS) / 1000;

            if (distance <= travel) {
                this.projectiles.splice(this.projectiles.indexOf(projectile), 1);
                this.#hit(attacker, target, projectile.attack, projectile.id);

                // (Some spat leaves a pool where it lands: lava, venom)
                if (projectile.attack.pool) {
                    this.#lay(attacker, target.map, target.x, target.y, projectile.attack.pool, HAZARDS[projectile.attack.pool.kind].damage * (attacker?.power?.ranged ?? 1));
                }
            } else {
                projectile.x += (dx / distance) * travel;
                projectile.y += (dy / distance) * travel;
                // (One kept before shots gave up has flown no way yet)
                projectile.flown = (projectile.flown ?? 0) + travel;

                // (Flown far past its reach after someone it can't catch: spent, SHOT_FLIES)
                if (projectile.attack.reach > 0 && projectile.flown > projectile.attack.reach * SHOT_FLIES) {
                    this.projectiles.splice(this.projectiles.indexOf(projectile), 1);
                    this.#emit("fizzle", { projectile: projectile.id, spent: true });
                }
            }
        }
    }

    // A bomb let go (an attack's `bomb`) at where whoever it's thrown at stands: missing if they're
    // gone. A player's Goblin Bomb does the item's damage (`given`, lob); a creature's, its own
    // times its blows from afar
    #lob(actor, target, attack) {
        if (!target || target.dead || target.map !== actor.map) {
            this.#emit("miss", { id: actor.id, target: target?.id ?? null, attack: attack.id });

            return;
        }

        const damage = attack.given ?? attack.damage;
        const power = attack.given ? 1 : (actor.power?.ranged ?? 1);

        this.#throwBomb(actor, [target.x, target.y], attack.bomb, damage, power, attack.pool ?? null);

        // (A volley: the others about them, half to all of `spread` metres off, each where there's
        // ground clear enough to stand on)
        for (let k = 1; k < (attack.volley ?? 1); k++) {
            const angle = this.random.next() * Math.PI * 2;
            const off = attack.spread * (0.5 + 0.5 * this.random.next());
            const at = [target.x + cos(angle) * off, target.y + sin(angle) * off];

            if (this.#clear(target.map, at)) {
                this.#throwBomb(actor, at, attack.bomb, damage, power, attack.pool ?? null);
            }
        }
    }

    // A blow that lands on the ground (an attack's `quake`: the Stone Golem's pound, the Orc
    // King's leap), or sweeps all round (`ahead` 0: his spin), `ahead` metres before whoever struck
    // it, the way it faces: the ground heaving `radius` round there, everyone of the other side in
    // it hurt (its damage, times their power for blows up close) and thrown away from them
    // (#blast), its element earth's (but as given, `element`: null, none), leaving on them what it
    // says (`afflict`: Vharzul's ring of green fire, setting them burning)
    // A boss's in a wedge before it (`arc`, degrees across, `radius` metres long: the Ant Monster's
    // acid, the Frost Troll's breath), the way it faced as it was shown (`aim`, #throwAt); and what
    // it leaves where it lands (`pool`: HAZARDS `kind`, `ms`, `radius` and its `damage`, times its
    // power: #lay), in the wedge's middle
    #quake(actor, attack) {
        const { ahead, radius, toss, kind, element = "earth", afflict = null, arc = null, pool = null } = attack.quake;
        const facing = arc ? (actor.attack?.aim ?? actor.facing ?? 0) : (actor.facing ?? 0);
        const [x, y] = [actor.x + sin(facing) * ahead, actor.y + cos(facing) * ahead];
        const power = actor.power?.melee ?? 1;

        this.#blast(actor, actor, actor.map, x, y, { radius, damage: attack.damage, power, toss, kind, heart: [actor.x, actor.y], element, reaction: attack.reaction ?? "crush", stagger: attack.stagger ?? 300, afflict, ...(arc ? { cone: { facing, arc } } : {}) });

        if (pool) {
            const off = arc ? radius * 0.55 : 0;

            this.#lay(actor, actor.map, x + sin(facing) * off, y + cos(facing) * off, pool, rollDamage(pool, this.random) * power);
        }
    }

    // A bomb in the air (BOMBS), from where `by` stands to (x, y): landing a moment later, and
    // bursting once its fuse burns down. Told as "bomb": where it's from and to, when it lands and
    // when it bursts, and how far its blast reaches
    // (What it leaves where it bursts, if anything: `pool`, #lay)
    #throwBomb(by, [x, y], kind, damage, power, pool = null) {
        const spec = BOMBS[kind];
        const flight = Math.max(spec.soonest, Math.round((hypot(x - by.x, y - by.y) / spec.speed) * 1000));
        const bomb = { id: this.nextBomb++, kind, map: by.map, x, y, lands: this.time + flight, bursts: this.time + flight + spec.fuse, damage: [...damage], power, by: by.id, team: by.team, caster: by.kind, ...(pool ? { pool: structuredClone(pool) } : {}) };

        this.bombs.push(bomb);
        this.#emit("bomb", { bomb: bomb.id, kind, id: by.id, map: by.map, from: [by.x, by.y], x, y, lands: bomb.lands, bursts: bomb.bursts, radius: spec.radius });
    }

    // Bombs whose fuses have burnt down, bursting (#blast): whoever threw them, or, gone (a player
    // who's left), the side they were on, whose enemies they hurt
    #burst() {
        for (const bomb of [...this.bombs]) {
            if (this.time < bomb.bursts) {
                continue;
            }

            this.bombs.splice(this.bombs.indexOf(bomb), 1);

            const by = this.actor(bomb.by);
            const side = by ?? { id: bomb.by, team: bomb.team, kind: bomb.caster };
            const { radius, toss } = BOMBS[bomb.kind];

            this.#blast(by && !by.dead ? by : null, side, bomb.map, bomb.x, bomb.y, { radius, damage: bomb.damage, power: bomb.power, toss, kind: bomb.kind, bomb: bomb.id });

            if (bomb.pool) {
                this.#lay(side, bomb.map, bomb.x, bomb.y, bomb.pool, rollDamage(bomb.pool, this.random) * bomb.power);
            }
        }
    }

    /**
     * A blast at (x, y) on a map (a bomb bursting, the Explosion spell, the colossal's moves): every
     * enemy of `side`'s within `radius` metres (but those in `spare`) hurt (`damage` rolled, times
     * `power`, at its heart; half that at its edge), whatever's in their way (a shield, cover), and
     * thrown (#toss: `toss` times as far as TOSS has it; away from `heart` at the very heart of it,
     * or away from `away` wherever they are: the colossal's breath, away from it).
     * Its element a bomb's own (BOMBS), else fire's but as given (`element`: null, none), and how
     * they react to it (`reaction`, `stagger`) and what it leaves on them (`afflict`) a bomb's, but
     * as given. Only those in a wedge from (x, y) the way it faces (`cone`: { facing, arc }
     * degrees across; told with it), not all round. Told as "blast", before what it does: where,
     * how far it reached, and who's thrown where ({ id, from, to, flight, up, until }). How many
     * it caught.
     */
    #blast(by, side, map, x, y, { radius, damage, power = 1, toss, kind, spell = null, heart = null, away = null, bomb = null, spare = null, element: given, reaction = "crush", stagger = 300, afflict: leaves = null, cone = null }) {
        const half = cone ? (cone.arc * Math.PI) / 360 : null;
        const inCone = (actor) => !cone || hypot(actor.x - x, actor.y - y) < 0.8 || Math.abs(wrapAngle(atan2(actor.x - x, actor.y - y) - cone.facing)) <= half;
        const caught = this.#standingNear(map, x, y, radius, side).filter((actor) => !spare?.has(actor.id) && inCone(actor));
        // (How near the heart each was, before any's thrown)
        const near = caught.map((actor) => hypot(actor.x - x, actor.y - y));
        const throws = caught.map((actor, k) => this.#toss(actor, [x, y], near[k] / radius, toss, heart, away)).filter(Boolean);

        this.#emit("blast", { kind, map, x, y, radius, by: side.id, spell, bomb, throws, ...(cone ? { arc: cone.arc, facing: cone.facing } : {}) });

        // (A bomb's own element and what it leaves on whoever it catches, BOMBS; fire's otherwise,
        // but as given)
        const { element = given === undefined ? "fire" : given, afflict = leaves } = BOMBS[kind] ?? {};

        caught.forEach((actor, k) => {
            const share = 1 - 0.5 * Math.min(1, near[k] / radius);
            const hurt = Math.max(1, Math.round(rollDamage({ damage }, this.random) * power * share));

            if (!actor.dead) {
                this.#hit(by, actor, { id: kind, kind: "blast", reaction, stagger, element, ...(afflict ? { afflict } : {}) }, null, { damage: hurt, spell, ground: true });
            }
        });

        return caught.length;
    }

    // Can someone be thrown by a blast (TOSS)? Not too heavy or not solid (`steady`), one of the
    // perilous places' own, an elite or a dungeon's boss (or a hell's level's own), what stands over
    // more than its square, a wagon or a siege engine; nor one whose skin's stone (#steel), nor one
    // thrown lately
    #throwable(actor) {
        // (Nor one on horseback: the horse is struck, and throws them only as it falls, #horseStruck)
        return !carries(actor.mount) && !actor.footprint && !this.#stone(actor) && actor.kind !== "fort" && !STANDS.has(actor.kind) && actor.kind !== "wagon" && !actor.engine && !actor.wild?.steady && !actor.wild?.unique && !actor.wild?.elite && actor.wild?.champion !== "boss" && actor.wild?.champion !== "floor" && this.time >= (actor.thrownAt ?? -Infinity) + TOSS.spared;
    }

    // Thrown by a blast at `at` (TOSS), `out` of the way from its heart to its edge (0 to 1): away
    // from it (at its very heart, away from `heart`, whoever set it off, or any way; or away from
    // `away`, wherever they are), as far as the ground's clear that way, onto the nearest free
    // square there; down till it's up again, whatever it was doing stopped. What's told of it, or
    // null if it isn't thrown
    #toss(actor, [x, y], out, toss, heart, away = null) {
        if (!this.#throwable(actor)) {
            return null;
        }

        let [dx, dy] = away ? [actor.x - away[0], actor.y - away[1]] : [actor.x - x, actor.y - y];
        const off = hypot(dx, dy);

        if (off < 0.2) {
            const away = heart && hypot(actor.x - heart[0], actor.y - heart[1]) > 0.2 ? atan2(actor.y - heart[1], actor.x - heart[0]) : this.random.next() * Math.PI * 2;

            [dx, dy] = [cos(away), sin(away)];
        } else {
            [dx, dy] = [dx / off, dy / off];
        }

        // (As far as the ground's clear that way, a quarter of a metre at a time)
        const far = TOSS.far * toss * (1 - 0.5 * Math.min(1, out));
        let [tx, ty] = [actor.x, actor.y];

        for (let step = 0.25; step <= far + 1e-9; step += 0.25) {
            const at = [actor.x + dx * step, actor.y + dy * step];

            if (!this.#clear(actor.map, at, actor)) {
                break;
            }

            [tx, ty] = at;
        }

        let square = [Math.floor(tx), Math.floor(ty)];

        // (Someone there already: the nearest free square; none, where they stood)
        if (this.#occupied(actor.map, square, actor)) {
            try {
                square = nearestFree(this.#squares(actor.map), square, { taken: this.#others(actor.map, actor), within: 3 });
                [tx, ty] = [square[0] + 0.5, square[1] + 0.5];
            } catch {
                [tx, ty] = [actor.x, actor.y];
                square = [...actor.square];
            }
        }

        const from = [actor.x, actor.y];
        const flown = hypot(tx - from[0], ty - from[1]);
        const down = this.time + TOSS.down;

        Object.assign(actor, { x: tx, y: ty, square, path: [], offPath: false, pathGoal: null, progress: null, pace: actor.walkPace, casting: null, backing: false, thrownAt: this.time, facing: atan2(x - tx, y - ty) });
        actor.stunnedUntil = Math.max(actor.stunnedUntil, down);
        actor.downUntil = Math.max(actor.downUntil ?? 0, down);

        if (actor.attack && !actor.attack.struck) {
            actor.attack = null;
        }

        this.#version++;

        return { id: actor.id, from, to: [tx, ty], flight: TOSS.flight + Math.round(TOSS.per * flown), up: TOSS.up + TOSS.upPer * flown, until: actor.downUntil };
    }

    // What lingers on those afflicted: hurting them now and then (and bringing down any it's the
    // last of), till it wears off; and the spells lasting on anyone, till they do
    #ail() {
        if (!Battle.sparing) {
            this.#ailed();

            return;
        }

        // (As #ailed, in the same order, nothing made for one with no spell lasting on it, which
        // is nearly everyone: a list was, for each, every step)
        const actors = this.actors;

        // (Whether anything ails anyone, noted as everyone's gone through for the spells on them:
        // nothing here lays an affliction on anyone, so with none found there's no one to go
        // through again for theirs, and most steps no one is, Battle.mustering)
        let ailing = !Battle.mustering;

        for (let a = 0; a < actors.length; a++) {
            const actor = actors[a];

            if (!ailing && actor.afflictions.length) {
                ailing = true;
            }

            if (!actor.buffs?.length) {
                continue;
            }

            for (const buff of [...actor.buffs]) {
                if (this.time >= buff.until) {
                    actor.buffs.splice(actor.buffs.indexOf(buff), 1);
                    this.#emit("unbuffed", { id: actor.id, kind: buff.kind, over: true });
                }
            }

            if (actor.buffs?.length && this.buffOf(actor, "invisibility")) {
                this.#seeThrough(actor);
            }
        }

        for (let a = 0; ailing && a < actors.length; a++) {
            const actor = actors[a];

            if (actor.dead || !actor.afflictions.length) {
                continue;
            }

            this.#ails(actor);
        }
    }

    // #ail as it was (Battle.sparing false)
    #ailed() {
        for (const actor of this.actors) {
            for (const buff of actor.buffs?.length ? [...actor.buffs] : []) {
                if (this.time >= buff.until) {
                    actor.buffs.splice(actor.buffs.indexOf(buff), 1);
                    this.#emit("unbuffed", { id: actor.id, kind: buff.kind, over: true });
                }
            }

            if (actor.buffs?.length && this.buffOf(actor, "invisibility")) {
                this.#seeThrough(actor);
            }
        }

        for (const actor of this.actors) {
            if (actor.dead || !actor.afflictions.length) {
                continue;
            }

            this.#ails(actor);
        }
    }

    // What ails one still standing, each in turn: its hurt when it's due, and over when it's worn off
    #ails(actor) {
        for (const ailing of [...actor.afflictions]) {
            if (this.time >= ailing.next) {
                ailing.next += AFFLICTIONS[ailing.kind].every;
                this.#tagged(this.actor(ailing.by), actor, Math.min(ailing.damage, actor.hp));
                actor.hp = Math.max(0, actor.hp - ailing.damage);
                this.#emit("ail", { id: actor.id, kind: ailing.kind, damage: ailing.damage, hp: actor.hp, maxHp: actor.maxHp, by: ailing.by });
                // (Its enmity for whoever laid it on, a little: ENMITY lingering; never turned by it)
                this.#enmity(actor, this.actor(ailing.by), ailing.damage * ENMITY.lingering);

                if (actor.hp === 0) {
                    this.#die(actor, this.actor(ailing.by));
                    break;
                }
            }

            if (this.time >= ailing.until) {
                actor.afflictions.splice(actor.afflictions.indexOf(ailing), 1);
                this.#emit("afflicted", { id: actor.id, kind: ailing.kind, change: "over", look: ailing.look });
            }
        }
    }

    /**
     * A blow, a spell or the ground striking someone: as strong as the attacker's power for its
     * kind (and its next blow made stronger, if it is), less what the target's armour takes off
     * (never less than 1); a spell's hurt as it's given (armour's no help against it). Then what's
     * lasting on either: slipped (Dodge), stronger (Surge, the attacker's, for blows of the body),
     * less (Inertial Barrier, against blows of the body; a ward against its school or element),
     * more (Surge, the target's), and some of it turned back (Reflect). How much it hurt.
     */
    // The mightiest near someone invisible (SEE_THROUGH), in sight of them, a little likelier each
    // moment the longer they're near to see through it (told as "seen"); the rest never do
    #seeThrough(actor) {
        const seconds = STEP_MS / 1000;

        for (const other of this.#standingNear(actor.map, actor.x, actor.y, SEE_THROUGH.near)) {
            const mighty = (other.wild?.tier ?? 0) >= SEE_THROUGH.tier || Boolean(other.wild?.unique);
            const near = mighty && !other.dead && other.map === actor.map && this.hostile(other, actor) && hypot(other.x - actor.x, other.y - actor.y) <= SEE_THROUGH.near && this.canSee(other, actor);

            const seeing = near ? (other.seeing ??= {}) : null;

            if (!near || seeing[actor.id] === true) {
                continue;
            }

            const so = (seeing[actor.id] ?? 0) + seconds;

            seeing[actor.id] = this.random.chance(SEE_THROUGH.perSecond * so * seconds) ? true : so;

            if (seeing[actor.id] === true) {
                this.#emit("seen", { id: other.id, target: actor.id });
            }
        }
    }

    // Can `looker` make out `actor`: not if it's invisible, unless the looker's seen through it
    #noticed(looker, actor) {
        return !this.buffOf(actor, "invisibility") || looker.seeing?.[actor.id] === true;
    }

    // Running blindly away from whoever frightened it (Fear), somewhere off that way, then
    // further; fighting no one meanwhile
    #flee(actor, fear) {
        const from = this.actor(fear.by);

        actor.target = null;
        actor.walkPace = actor.chaseSpeed ?? actor.speed;

        if (actor.path.length) {
            return;
        }

        const away = from && from.map === actor.map ? atan2(actor.y - from.y, actor.x - from.x) : this.random.next() * Math.PI * 2;
        const angle = away + (this.random.next() - 0.5) * 1.6;
        const goal = [Math.floor(actor.x + cos(angle) * 6), Math.floor(actor.y + sin(angle) * 6)];

        try {
            this.#pathTo(actor, nearestFree(this.#squares(actor.map), goal, { within: 3 }));
        } catch {
            // (Nowhere to run that way: cowering, till another moment)
        }
    }

    #hit(attacker, target, attack, projectile = null, { damage: given = null, spell = null, ground = false, sure = false } = {}) {
        const magic = magicOf(attack, spell);

        // Behind the stakes: a shot or a spell from below at someone up on an army's camp's
        // walkway, over its stakes, as often as not taken by them (COVER: not fire left burning
        // on the ground); they know they were set on
        if (!ground && !sure && attacker && (attack.kind === "ranged" || spell) && this.#covered(attacker, target) && this.random.chance(COVER)) {
            this.#emit("covered", { id: target.id, by: attacker.id, attack: attack.id, spell, projectile });
            this.#provoke(attacker, target);

            return 0;
        }

        // Slipped: by a player's own knack for it (Evasion: blows and shots, not magic) and the
        // Dodge spell's (anything) on top of it, added; nothing, but they know they were set on
        const spelled = this.buffOf(target, "dodge");
        const dodge = (magic ? 0 : (target.dodge ?? 0)) + (spelled ? SPELLS.dodge.dodge[Math.min(spelled.level, SPELLS.dodge.dodge.length) - 1] : 0);

        if (!ground && !sure && attacker && attacker !== target && dodge > 0 && this.random.chance(dodge)) {
            this.#emit("dodged", { id: target.id, by: attacker.id, attack: attack.id, spell, projectile });
            this.#provoke(attacker, target);

            return 0;
        }

        const blow = attack.kind === "ranged" ? "ranged" : "melee";
        const boosted = given === null && attacker?.empowered?.blow === blow ? attacker.empowered : null;
        const empowered = boosted?.factor ?? 1;
        // (A crushing blow, a mace's, going partly through armour: weapons.js `crushing`. What it
        // came to before armour, for acid on it: #onBlow)
        const rolled = given ?? rollDamage(attack, this.random) * (attacker?.power?.[blow] ?? 1) * empowered;
        const base = given ?? Math.max(1, Math.round(rolled * (1 - (target.armor ?? 0) * (1 - (attack.crushing ?? 0)))));
        const school = spell ? (SPELLS[spell]?.school ?? "magic") : null;
        const element = spell ? null : elementOf(attack);
        const warded = this.#warded(target, { school, element });
        // (A kind of creature Mastered in a player's bestiary, `mastered`: struck the harder, they
        // know where to: core/bestiary.js RESEARCH `edge`)
        const known = target.wild && attacker?.mastered?.includes(target.wild.creature) ? RESEARCH.edge : 1;
        // (A boss shielded by what stands about its arena: #shieldOf)
        const shielded = this.#shieldOf(target);
        const factor = (!magic && this.buffOf(attacker, "surge") ? SPELLS.surge.might : 1) * (!magic && this.buffOf(target, "inertialBarrier") ? SPELLS.inertialBarrier.physical : 1) * (warded ? WARD : 1) * (this.buffOf(target, "surge") ? SPELLS.surge.exposed : 1) * charmed(target, school, element) * known * this.#wardThrough(target) * shielded;
        // (What can't be warded, charmed or shielded against: Prismatic Destruction's, `sure`)
        const whole = sure || factor === 1 ? base : Math.max(1, Math.round(base * factor));

        if (boosted) {
            attacker.empowered = null;
        }

        // Caught on a shield (one carried: `shield`): a blow or a shot from in front of them, and
        // a spell on a spellward, as often as their knack with it has it, the shield taking its
        // share of it; all of it, nothing gets through. Neither what lingers after it nor a
        // knockdown, and a shorter stagger
        const blocked = !sure && this.#blocks(target, attacker, { magic, ground }) ? target.shield.share : 0;
        const damage = blocked ? Math.round(whole * (1 - blocked)) : whole;

        if (blocked) {
            this.#emit("blocked", { id: target.id, by: attacker.id, attack: attack.id, share: blocked, damage, of: whole, projectile, spell });

            if (!damage) {
                if (!target.engine) {
                    target.staggeredUntil = Math.max(target.staggeredUntil, this.time + Math.round(attack.stagger / 2));
                }

                this.#provoke(attacker, target);

                return 0;
            }
        }

        // (On horseback: the horse takes it, and nothing else of it touches the rider)
        if (carries(target.mount)) {
            this.#horseStruck(attacker, target, attack, damage, { projectile, spell, ground });

            return damage;
        }

        this.#tagged(attacker, target, Math.min(damage, target.hp));
        target.hp = Math.max(0, target.hp - damage);

        // (A boss that regrows its hurts, burnt: none regrown a while, #boss `regrow`)
        if (target.wild?.fight && (school === "fire" || element === "fire")) {
            target.burntAt = this.time;
        }

        // (A boss's bloodlust: healed by a share of what it deals, #boss `drain`)
        const drain = attacker?.wild?.fight && attacker !== target && !attacker.dead && damage > 0 ? this.#stage(attacker, "drain") : null;

        if (drain && attacker.hp < attacker.maxHp) {
            const before = attacker.hp;

            attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.max(1, Math.round(damage * drain)));
            this.#emit("healed", { id: attacker.id, by: attacker.id, spell: null, amount: attacker.hp - before, hp: attacker.hp, maxHp: attacker.maxHp, cured: [], from: target.id });
        }

        // (A ward worn, its charge the fuller for a blow that did them harm: #steel)
        if (target.ward && damage > 0 && target.hp > 0 && attacker && attacker !== target) {
            this.#steel(target, attacker);
        }

        // (A siege engine isn't staggered: what's struck is its timbers)
        if (!target.engine) {
            target.staggeredUntil = Math.max(target.staggeredUntil, this.time + (blocked ? Math.round(attack.stagger / 2) : attack.stagger));
        }

        this.#emit("hit", {
            id: target.id,
            by: attacker?.id ?? null,
            weapon: attacker?.weapon ?? null,
            attack: attack.id,
            reaction: attack.reaction,
            damage,
            hp: target.hp,
            maxHp: target.maxHp,
            projectile,
            spell,
            ...(ground ? { ground: true } : {}),
            ...(attack.reflected ? { reflected: true } : {}),
            ...(shielded < 1 ? { shielded: true } : {}),
        });

        // A blow that knocks its target off its feet: it can't move, fight or cast till it's up
        // (warded against its school, less long)
        if (attack.knockdown && !blocked && target.hp > 0 && !target.wild?.colossus && !target.engine && !this.#stone(target)) {
            const down = Math.round(attack.knockdown * (warded ? WARD : 1));

            target.stunnedUntil = Math.max(target.stunnedUntil, this.time + down);
            target.downUntil = Math.max(target.downUntil ?? 0, this.time + down);
            target.casting = null;

            if (target.attack && !target.attack.struck) {
                target.attack = null;
            }

            this.#emit("knockdown", { id: target.id, by: attacker?.id ?? null, until: target.downUntil });
        }

        // A blow that throws whoever it lands on back (`toss`: a kick, a shove; TOSS's throw times
        // that), away from whoever struck it, if they can be (#toss): not one caught on a shield.
        // Told as a blast of its own (`shove`), reaching no further than them
        if (attack.toss && attack.kind === "melee" && !blocked && target.hp > 0 && attacker && attacker !== target) {
            const thrown = this.#toss(target, [attacker.x, attacker.y], 0, attack.toss, [attacker.x, attacker.y]);

            if (thrown) {
                this.#emit("blast", { kind: "shove", map: target.map, x: target.x, y: target.y, radius: 0, by: attacker.id, spell: null, bomb: null, throws: [thrown] });
            }
        }

        // A blow that leaves something lingering (venom, a web, fire...), sometimes
        if (attack.afflict && !blocked && target.hp > 0 && this.random.chance(attack.afflict.chance)) {
            this.afflict(target.id, attack.afflict.kind, { by: attacker?.id ?? null, power: attacker?.power?.[spell ? "spell" : blow] ?? 1, look: attack.afflict.look ?? null });
        }

        // (A blow or a shot from a weapon with an oil on it, a player's: core/goods.js BREWS. What
        // it leaves on them, sometimes)
        const oil = !spell && !ground ? attacker?.oil : null;

        if (oil && !blocked && target.hp > 0 && this.random.chance(oil.chance)) {
            this.afflict(target.id, oil.kind, { by: attacker.id, power: attacker.power?.[blow] ?? 1, look: oil.look ?? null });
        }

        // A shield bash: stunned as well (a stronger stunner's, longer)
        if (boosted?.stun && target.hp > 0) {
            this.#bashed(attacker, target, Math.round(boosted.stun * (attacker.power?.stun ?? 1)));
        }

        // A blow that feeds whoever dealt it (`drain`: a share of the harm it did, healing them)
        if (attack.drain && attacker && attacker !== target && !attacker.dead && attacker.hp < attacker.maxHp) {
            const before = attacker.hp;

            attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.max(1, Math.round(damage * attack.drain)));
            this.#emit("healed", { id: attacker.id, by: attacker.id, spell: null, attack: attack.id, amount: attacker.hp - before, hp: attacker.hp, maxHp: attacker.maxHp, cured: [], from: target.id });
        }

        // A player's weapon (core/gear.js): health drawn back from the harm it did (Leeching), and
        // its foe left bleeding now and then (Vicious)
        const weaponBlow = !spell && !ground && !attack.reflected && (attack.kind === "melee" || attack.kind === "ranged") && attacker && attacker !== target;

        if (weaponBlow && attacker.leech > 0 && !attacker.dead && attacker.hp < attacker.maxHp) {
            const drawn = Math.round(damage * attacker.leech);

            if (drawn > 0) {
                const before = attacker.hp;

                attacker.hp = Math.min(attacker.maxHp, attacker.hp + drawn);
                this.#emit("healed", { id: attacker.id, by: attacker.id, spell: null, attack: "leech", amount: attacker.hp - before, hp: attacker.hp, maxHp: attacker.maxHp, cured: [], from: target.id });
            }
        }

        if (weaponBlow && attacker.bleed > 0 && target.hp > 0 && this.random.chance(attacker.bleed)) {
            this.afflict(target.id, "bleed", { by: attacker.id, power: attacker.power?.[blow] ?? 1 });
        }

        if (attacker) {
            this.#provoke(attacker, target, { enmity: Math.max(ENMITY.seed, damage) });
        }

        if (target.hp === 0) {
            this.#die(target, attacker);
        }

        // A crafted weapon's fire, frost and the rest on a blow that did harm (core/materials.js
        // ON_BLOW: #onBlow), each a hit of its own after it; acid's of the blow's harm before
        // armour, as wards, a boss's shield and a shield's block had it
        if (weaponBlow && attacker.blows && damage > 0) {
            this.#onBlow(attacker, target, { damage, bare: (sure ? rolled : rolled * factor) * (1 - blocked), blow });
        }

        // A unique's own on every blow up close (core/legendary.js `always`): its cleave, carried on
        // through every other foe before whoever struck it (Kingsplitter's: #cleave); or its
        // witchfire, the foe struck set alight and the fire leaping on (Greenbrand's: #witchfire)
        if (weaponBlow && blow === "melee" && EFFECTS[attacker.legendary?.effect]?.always && !attacker.dead) {
            if (attacker.legendary.effect === "witchfire") {
                this.#witchfire(attacker, target, attack);
            } else {
                this.#cleave(attacker, target, attack);
            }
        }

        // A legendary weapon's blow landing with its charge full: its effect let loose on whoever
        // it struck (#unleash)
        if (weaponBlow && attacker.legendary && (attacker.charge ?? 0) >= attacker.legendary.charge && !attacker.dead) {
            this.#unleash(attacker, target, blow);
        }

        // (Some of it turned back on whoever dealt it: Reflect. Never what's itself turned back)
        const reflect = !ground && !sure && !attack.reflected && attacker && attacker !== target && !attacker.dead && this.buffOf(target, "reflect");

        if (reflect) {
            this.#hit(target, attacker, { id: "reflect", kind: "spell", reaction: "arcane", stagger: 0, reflected: true }, null, { damage: Math.max(1, Math.round(damage * SPELLS.reflect.reflect)), spell: "reflect" });
        }

        return damage;
    }

    // The new blows a crafted weapon strikes (core/materials.js ON_BLOW: the striker's `blows`, {
    // fireBlow: share, ... }, host.js #outfit), on a weapon's blow that did `damage` (its harm
    // before armour, `bare`, for acid's), struck with its `blow` ("melee", "ranged"): each, in
    // turn, on a foe still standing, holy fire only on the unholy (UNHOLY) and shadow on all but
    // them, so much of that harm again, through the foe's wards against its element (its kind's,
    // a player's charms and gear: charmed; a Ward spell: WARD), at least 1. A hit of its own, after
    // the blow's: told (its `attack` the bonus), its harm taken and its enmity counted, the foe
    // falling of it if it's the last, a boss that regrows burnt by fire's; never dodged, covered,
    // caught on a shield or leeched, and staggering no one. Then what it leaves, the foe still
    // standing, as often as its `chance` times its share, as strong as the striker's power for
    // the blow
    #onBlow(attacker, target, { damage, bare, blow }) {
        const unholy = UNHOLY_KINDS.has(target.wild?.creature);

        for (const stat in attacker.blows) {
            const share = attacker.blows[stat];
            const def = Object.hasOwn(ON_BLOW, stat) ? ON_BLOW[stat] : null;

            if (!def || !(share > 0) || target.dead || (def.only && !unholy) || (def.not && unholy)) {
                continue;
            }

            const { element } = def;
            const harm = Math.max(1, Math.round(share * (def.bare ? bare : damage) * charmed(target, null, element) * (this.#warded(target, { element }) ? WARD : 1)));

            this.#tagged(attacker, target, Math.min(harm, target.hp));
            target.hp = Math.max(0, target.hp - harm);

            // (A boss that regrows its hurts, burnt by fire's: #boss `regrow`)
            if (target.wild?.fight && element === "fire") {
                target.burntAt = this.time;
            }

            this.#emit("hit", { id: target.id, by: attacker.id, weapon: attacker.weapon ?? null, attack: stat, reaction: BLOW_REACTIONS[element], damage: harm, hp: target.hp, maxHp: target.maxHp, projectile: null, spell: null });
            this.#enmity(target, attacker, harm);

            if (target.hp === 0) {
                this.#die(target, attacker);
                continue;
            }

            if (def.afflict && this.random.chance(def.chance * share)) {
                this.afflict(target.id, def.afflict, { by: attacker.id, power: attacker.power?.[blow] ?? 1, look: def.look ?? null });
            }
        }
    }

    // One of the wild's or a soldier's enmity for someone set on it (ENMITY) the more by `amount`
    // (times their `enmityWeight`), kept till FOE_MS after: none kept by those who choose their
    // foes otherwise (players, followers), nor for one of their own, nor themselves
    #enmity(holder, by, amount) {
        if (!by || by === holder || holder.dead || (holder.ai !== "wild" && holder.ai !== "patrol" && holder.ai !== "colossus") || !(amount > 0)) {
            return;
        }

        holder.enmity ??= {};

        const [had = 0] = holder.enmity[by.id] ?? [];

        holder.enmity[by.id] = [had + amount * (by.enmityWeight ?? 1), this.time + FOE_MS];
    }

    // Whom one keeping enmity (ENMITY) goes for, of those it has some for that pass `test` (an
    // enemy it's noticed): the one it's on, kept till another's enmity is past theirs by `near`
    // (one within `hand` of it) or `far` (one it was set on otherwise, sprung at or charging, as
    // if with a seed); or, on no one it can go for, the one it has the most for (but not one in a
    // line of battle, `hold`: its own fallen, it takes the nearest, as a soldier in a line does,
    // its enmity only for switching while it's on one, and for taunts). Only one it can see (as
    // #nearestSeen: its sight); null for none (the nearest, then: #seeded). The first of two with
    // as much (as each was first set on it: the same in every copy)
    #chosen(actor, test, { hold = false } = {}) {
        // (Taunted: on the taunter, made to, while it holds)
        const taunter = this.#taunter(actor);

        if (taunter) {
            return taunter;
        }

        const table = actor.enmity ?? {};
        const on = actor.target === null || table[actor.target] ? null : this.actor(actor.target);
        let [top, most, held, holding] = on && !on.dead && on.map === actor.map && this.hostile(on, actor) && this.#noticed(actor, on) && test(on) ? [on, ENMITY.seed, on, ENMITY.seed] : [null, 0, null, 0];

        for (const id in table) {
            const [amount, until] = table[id];

            if (until <= this.time) {
                delete table[id];
                continue;
            }

            const other = this.actor(id);

            if (!other || other.dead || other.map !== actor.map || !this.hostile(other, actor) || !this.#noticed(actor, other) || !test(other)) {
                continue;
            }

            if (id === actor.target) {
                [held, holding] = [other, amount];
            }

            if (amount > most) {
                [top, most] = [other, amount];
            }
        }

        const sight = this.#sightOf(actor);
        const sees = (other) => this.canSee(actor, other, sight);

        if (held && top !== held && sees(top) && most > holding * (distanceBetween(actor.square, top.square) <= ENMITY.hand ? ENMITY.near : ENMITY.far)) {
            return top;
        }

        if (held && sees(held)) {
            return held;
        }

        return !hold && top && sees(top) ? top : null;
    }

    // One newly gone for by the nearest rule (#chosen had none): on its enmity with a seed, so it's
    // kept to as others come nearer, till another's set on it harder. `other` back
    #seeded(actor, other) {
        if (other && !actor.enmity?.[other.id]) {
            this.#enmity(actor, other, ENMITY.seed);
        }

        return other;
    }

    // Whom a taunt has one go for still (TAUNT): the taunter, while it holds and they're there to go
    // for; null, else (one gone, the taunt's over)
    #taunter(actor) {
        const taunted = actor.taunted;

        if (!taunted || taunted.until <= this.time) {
            return null;
        }

        const by = this.actor(taunted.by);

        if (!by || by.dead || by.map !== actor.map || !this.hostile(by, actor)) {
            taunted.until = this.time;

            return null;
        }

        return by;
    }

    // Hit points mended (`amount`, by `healer`): their enmity with those set on the one mended, ENMITY
    // healing of it shared among them; never with one that wasn't, so healing starts no fight
    #mended(healer, target, amount) {
        if (!(amount > 0)) {
            return;
        }

        const on = this.actors.filter((other) => !other.dead && other.target === target.id && other.map === target.map && this.hostile(other, healer));

        for (const other of on) {
            this.#enmity(other, healer, (amount * ENMITY.healing) / on.length);
            this.#tag(other, this.#tagger(healer), 2, amount / on.length);
        }
    }

    // The player a deed's put down to in the tag ledger (TAGS): themselves, or the one a follower
    // follows (theirs in turn, a follower's own called to it); null for anyone else's
    #tagger(actor) {
        for (let one = actor, hops = 0; one && hops < 3; one = one.ai === "follow" && one.leader ? this.actor(one.leader) : null, hops++) {
            if (one.kind === "player") {
                return one;
            }
        }

        return null;
    }

    // Whether tags are kept on one (TAGS): the wild's, a colossus, or one that picks its own
    // fights (an invasion's raider)
    #tagging(actor) {
        return actor.ai === "wild" || actor.ai === "colossus" || actor.lone === true;
    }

    // Hit points taken off `target` by `attacker` put in the ledger (TAGS): done to one that
    // keeps tags by a player or one of theirs; or taken by a player from one that keeps them
    #tagged(attacker, target, amount) {
        if (!attacker || !(amount > 0)) {
            return;
        }

        if (this.#tagging(target)) {
            this.#tag(target, this.#tagger(attacker), 0, amount);
        } else if (target.kind === "player" && this.#tagging(attacker)) {
            this.#tag(attacker, target, 1, amount);
        }
    }

    // `amount` more of one of a player's three counts on one that keeps tags (TAGS: 0 harm done
    // it, 1 harm taken from it, 2 mending), the player near as of now
    #tag(holder, player, slot, amount) {
        if (!player || !(amount > 0) || !this.#tagging(holder)) {
            return;
        }

        holder.tags ??= {};

        const tag = (holder.tags[player.id] ??= [0, 0, 0, this.time]);

        tag[slot] += amount;
        tag[3] = this.time;
    }

    // The tags whose players have been far off long enough let go (TAGS lapse), and those near
    // noted as near; one with none left has none (undefined, not an empty ledger: OPTIONAL)
    #untag() {
        const actors = this.actors;

        for (let a = 0; a < actors.length; a++) {
            const holder = actors[a];
            const tags = holder.tags;

            if (tags === undefined) {
                continue;
            }

            let left = 0;

            for (const id in tags) {
                const player = this.actor(id);
                const dx = player ? player.x - holder.x : 0;
                const dy = player ? player.y - holder.y : 0;

                if (player && player.map === holder.map && dx * dx + dy * dy <= TAGS.far * TAGS.far) {
                    tags[id][3] = this.time;
                } else if (this.time - tags[id][3] >= TAGS.lapse) {
                    delete tags[id];

                    continue;
                }

                left++;
            }

            if (!left) {
                holder.tags = undefined;
            }
        }
    }

    /**
     * The tag ledger of one of the wild or a raider (TAGS), as its players stand in it, in the
     * order each first tagged it: [{ player (their id), done, taken, healed, weight (done and
     * taken, and healed at TAGS.healing) }]; none, for one no one's tagged or that keeps none.
     */
    tagsOf(id) {
        const tags = this.actor(id)?.tags;

        return tags ? Object.entries(tags).map(([player, [done, taken, healed]]) => ({ player, done, taken, healed, weight: done + taken + healed * TAGS.healing })) : [];
    }

    // One that protects (a hired warrior, its `tactic`): a foe it's going for that's on its leader
    // (or on one of theirs that heals or casts), taunted off them as its taunt's ready (TAUNT); not
    // one its leader's taunted lately, unless they're badly hurt or it's told to cover them
    #takeOff(actor, leader, foe) {
        if ((actor.tauntReadyAt ?? 0) > this.time || distanceBetween(actor.square, foe.square) > TAUNT.reach) {
            return;
        }

        if (!this.#guards(actor, leader, foe.target)) {
            return;
        }

        const on = this.actor(foe.target);
        const theirs = on === leader && foe.taunted?.by === leader.id && this.time - foe.taunted.at < TAUNT.leave;

        if (theirs && leader.hp >= leader.maxHp * TAUNT.rescue && !((actor.coverUntil ?? 0) > this.time)) {
            return;
        }

        if (this.canSee(foe, actor) && this.taunt(actor.id, foe.id)) {
            actor.tauntReadyAt = this.time + Math.round(TAUNT.cooldown * (actor.abilityTimes ?? 1));
        }
    }

    // Whether a foe resists taunts (TAUNT resist): a dungeon's boss or a hell level's own, one of a
    // kind, an elite, or what stands over more than its square (the Behemoth)
    #resists(actor) {
        return Boolean(actor.footprint || actor.wild?.unique || actor.wild?.elite || actor.wild?.champion === "boss" || actor.wild?.champion === "floor");
    }

    // Whether one that protects (`actor`) guards whoever `id` is: its leader, or one of theirs
    // (not itself) that heals or casts
    #guards(actor, leader, id) {
        const one = id === null || id === undefined ? null : this.actor(id);

        return Boolean(one) && (one === leader || (one !== actor && one.leader === leader.id && one.ai === "follow" && Boolean(one.heals || one.casts)));
    }

    // A Shield master's war cry (TAUNT cry), as it's ready, once `many` or more foes within its
    // reach that can see it are on its leader or one of theirs it guards
    #cryOut(actor, leader) {
        if ((actor.cryReadyAt ?? 0) > this.time) {
            return;
        }

        const { reach, many, cooldown } = TAUNT.cry;
        let crowding = 0;

        for (const other of this.#standingNear(actor.map, actor.x, actor.y, reach + SQUARE_SLACK)) {
            if (!other.dead && other.map === actor.map && this.#guards(actor, leader, other.target) && distanceBetween(actor.square, other.square) <= reach && this.hostile(other, actor) && this.canSee(other, actor)) {
                crowding++;
            }
        }

        if (crowding >= many && this.warCry(actor.id)) {
            actor.cryReadyAt = this.time + Math.round(cooldown * (actor.abilityTimes ?? 1));
        }
    }

    // A seasoned rogue's slipping away (SLIP), as it's ready, once a foe within its reach is on it
    #slip(actor) {
        if ((actor.slipReadyAt ?? 0) > this.time) {
            return;
        }

        const on = this.#standingNear(actor.map, actor.x, actor.y, SLIP.reach + SQUARE_SLACK).some((other) => !other.dead && other.map === actor.map && other.target === actor.id && distanceBetween(actor.square, other.square) <= SLIP.reach && this.hostile(other, actor));

        if (on) {
            this.slipAway(actor.id);
            actor.slipReadyAt = this.time + Math.round(SLIP.cooldown * (actor.abilityTimes ?? 1));
        }
    }

    // A creature or a guard turned on whoever set on it (`lastSeen`: as if seen till then): set on,
    // it defends itself, however many are on a player already (AGGRO keeps back only those who
    // haven't been: the user, "make sure any unit that is attacked attempts to defend itself")
    #turnOn(actor, attacker, lastSeen) {
        if (actor.ai !== "patrol" && actor.ai !== "wild") {
            return;
        }

        // (One hacking at a palisade, its `siege`, keeps at it, struck from up on the walkway over
        // it, out of its reach)
        if (actor.siege && this.#apart(actor.map, [actor.x, actor.y], [attacker.x, attacker.y])) {
            return;
        }

        // (On someone else already, still there to go for: whom it goes for is its enmity's to say,
        // #chosen; on no one, it turns on whoever set on it)
        const held = actor.target === null ? null : this.actor(actor.target);

        if (held && held !== attacker && !held.dead && held.map === actor.map) {
            return;
        }

        if (attacker.kind === "player" && actor.target !== attacker.id) {
            this.#onPlayer(attacker)[this.#shoots(actor) ? "ranged" : "melee"]++;
        }

        actor.target = attacker.id;
        actor.lastSeen = lastSeen;
    }

    // Someone set on (struck, or a spell cast at them): they fight back (`turn`: a creature or a
    // guard turns on whoever did it), calm towards them no longer (Pacify), and hold it against
    // them a while, as do those of their own who saw (not one that's `lone`'s: it's its own); their
    // enmity for whoever did it the more by `enmity` (the harm done: ENMITY), their pack's by a seed
    #provoke(attacker, target, { turn = true, enmity = ENMITY.seed } = {}) {
        // (Struck while it waited, holding a place: it fights back at once)
        target.waryUntil = 0;

        // (Struck glimpsed in cover, before its ambush springs: the ambush caught out; or the one
        // lying in wait in sight, its bait: sprung. The host's to spring it so, core/ambush.js)
        if (target.hidden || target.lying) {
            this.#emit("caught", { id: target.id, by: attacker.id, shown: Boolean(target.lying) });
        }

        // (After whoever did it, beyond its leash if need be, a while)
        if (attacker !== target) {
            this.#struckBy(target, attacker);
            this.#enmity(target, attacker, enmity);
        }

        if (turn) {
            this.#turnOn(target, attacker, this.time);
        }

        // (One of a pack of the wild's: the rest of its pack after whoever did it too, wherever
        // they are and whether they saw or not, as if it howled; those fighting someone already
        // fighting on)
        const pack = target.wild?.pack;

        if (pack && attacker !== target && attacker.team !== target.team) {
            for (const other of this.actors) {
                if (other !== target && other.wild?.pack === pack && !other.dead && other.map === target.map) {
                    this.#struckBy(other, attacker);
                    this.#enmity(other, attacker, ENMITY.seed);
                    other.foes[attacker.id] = this.time + FOE_MS;

                    if (turn && other.target === null) {
                        this.#turnOn(other, attacker, this.time);
                    }
                }
            }
        }

        if (target.spared?.[attacker.id]) {
            delete target.spared[attacker.id];
        }

        // (Striking one of those they pass for: seen through by them all, a while)
        if (attacker.guise && attacker.guise === target.team) {
            this.unmask(attacker);
        }

        // (A blow in a duel makes no enemy of the other's people: it's between the two, and theirs)
        if (attacker.team !== target.team && !this.dueling?.(attacker, target)) {
            const until = this.time + FOE_MS;
            // (One that picks its own fights, `lone` (an invasion's raider), makes no enemy of one
            // it leaves be by striking another of their own: a player in their first invasion, and
            // theirs, watching it strike the town's soldiers)
            const spares = (other) => attacker.lone && this.relations && !this.relations(attacker, other);

            const wide = !Battle.indexing || Boolean(target.footprint) || Boolean(attacker.footprint);
            const saw = (other) => {
                // (A creature: only its own pack)
                const own = other.team === target.team && (!target.wild || other.wild?.pack === target.wild.pack);

                if (other === target || (own && !target.lone && !other.neutral && !other.dead && other.map === target.map && !spares(other) && (this.canSee(other, target) || this.canSee(other, attacker)))) {
                    other.foes[attacker.id] = until;
                }
            };

            if (wide) {
                for (const other of this.actors) {
                    saw(other);
                }
            } else {
                const marks = this.#marks;
                const marking = ++this.#marking;

                target.foes[attacker.id] = until;

                for (const one of attacker.map === target.map ? [target, attacker] : [target]) {
                    const count = this.#nearSquare(one, SIGHT);
                    const near = this.#found;

                    for (let i = 0; i < count; i++) {
                        const k = near[i];

                        if (marks[k] !== marking) {
                            marks[k] = marking;
                            saw(this.actors[k]);
                        }
                    }
                }
            }
        }
    }

    // Struck by `attacker` (or one of its pack was): after them, beyond its leash if need be, till
    // DEFEND_MS after (the rest it was struck by forgotten, once that's past)
    #struckBy(actor, attacker) {
        actor.struckBy ??= {};

        for (const id in actor.struckBy) {
            if (actor.struckBy[id] <= this.time) {
                delete actor.struckBy[id];
            }
        }

        actor.struckBy[attacker.id] = this.time + DEFEND_MS;
    }

    #die(actor, killer) {
        actor.dead = true;
        this.#regroup(actor);
        // (On horseback, or with one coming: it goes back into the ground)
        this.#unhorse(actor);
        // (Only knocked down, up again where it fell a while after: #rise)
        // (Felled in a duel by the one it's with, or theirs: no death, only down a moment)
        const duel = Boolean(killer && this.dueling?.(actor, killer));

        actor.downed = duel || Boolean(actor.rises);
        actor.respawnAt = this.time + (duel ? DUEL_DOWN_MS : actor.downed ? Math.round(DOWNED.ms * actor.rises) : actor.respawnMs);
        // (Up in the air: falling)
        actor.aloft = null;
        actor.afflictions = [];
        actor.buffs = [];
        actor.drawing = null;
        actor.attack = null;
        actor.casting = null;
        actor.order = null;
        actor.path = [];
        actor.target = null;
        // (Its enmity gone with it, and it from everyone's, knocked down or not: as FFXIV wipes
        // it at a fall)
        actor.enmity = {};

        for (const other of this.actors) {
            if (other.target === actor.id) {
                other.target = null;
            }

            if (other.enmity?.[actor.id]) {
                delete other.enmity[actor.id];
            }

            if (other.order?.target === actor.id) {
                other.order = null;
            }

            if (other.attack?.target === actor.id && !other.attack.struck) {
                other.attack = null;
            }
        }

        this.#emit("death", { id: actor.id, by: killer?.id ?? null, respawnAt: actor.respawnAt, ...(actor.downed ? { downed: true } : {}), ...(duel ? { duel: true } : {}) });

        // (One of a wary pack: the rest's nerve gone, once its leader's down or half of it)
        if (actor.wild?.reacts) {
            this.#falter(actor);
        }

        // (One that bursts as it dies: what it leaves where it fell, BOMBS, as strong as its blows)
        if (actor.wild?.burst) {
            this.#throwBomb(actor, [actor.x, actor.y], actor.wild.burst.kind, actor.wild.burst.damage, actor.power?.melee ?? 1);
        }
    }

    /**
     * Two sides at peace again (ids of each: a duel's over, core/host.js): what each held against
     * the other let go, their grudges, their enmity, their aim and their orders at each other.
     */
    reconcile(one, other) {
        for (const [mine, theirs] of [
            [one, other],
            [other, one],
        ]) {
            const against = new Set(theirs);

            for (const id of mine) {
                const actor = this.actor(id);

                if (!actor) {
                    continue;
                }

                for (const foe of theirs) {
                    if (actor.foes) {
                        delete actor.foes[foe];
                    }

                    if (actor.enmity) {
                        delete actor.enmity[foe];
                    }
                }

                if (against.has(actor.target)) {
                    actor.target = null;
                }

                if (against.has(actor.order?.target)) {
                    actor.order = null;
                }

                if (against.has(actor.attack?.target) && !actor.attack.struck) {
                    actor.attack = null;
                }
            }
        }
    }

    /**
     * One knocked down (`rises`: DOWNED) up again now, where it fell (or by it, if someone's
     * standing there), with DOWNED hp of its health: a heal cast on it, or a draught given it
     * (host.js). Told as "respawn" (`rose`: by whom, or true). Whether it was.
     */
    rise(id, by = null) {
        const actor = this.actor(id);

        if (!actor?.dead || !actor.downed) {
            return false;
        }

        this.#rise(actor, by);

        return true;
    }

    #rise(actor, by = null) {
        const square = nearestFree(this.#squares(actor.map), actor.square, { taken: this.#others(actor.map, actor) });

        this.#upAgain(actor, { map: actor.map, square, facing: actor.facing, hp: Math.max(1, Math.round(actor.maxHp * DOWNED.hp)) });
        this.#emit("respawn", { id: actor.id, square, map: actor.map, from: actor.map, rose: by ?? true });
    }

    #respawn(actor) {
        const square = nearestFree(this.#squares(actor.spawnMap), actor.spawn, { taken: this.#others(actor.spawnMap, actor) });
        const from = actor.map;

        this.#upAgain(actor, { map: actor.spawnMap, square, facing: 0, hp: actor.maxHp, crossed: null });
        this.#emit("respawn", { id: actor.id, square, map: actor.map, from });
    }

    // One dead (or knocked down) alive again, on a map's square, facing a way, with so much health
    #upAgain(actor, { map, square, facing, hp, ...more }) {
        Object.assign(actor, {
            ...more,
            map,
            dead: false,
            downed: false,
            hp,
            stamina: actor.maxStamina,
            pace: actor.speed,
            walkPace: actor.speed,
            running: false,
            square,
            x: square[0] + 0.5,
            y: square[1] + 0.5,
            path: [],
            offPath: false,
            facing,
            attack: null,
            readyAt: this.time,
            staggeredUntil: 0,
            stunnedUntil: 0,
            downUntil: 0,
            afflictions: [],
            buffs: [],
            feared: null,
            casting: null,
            spellReadyAt: this.time,
            spellsReadyAt: {},
            target: null,
            patrolIndex: actor.patrol?.length > 1 ? 1 : 0,
            waitUntil: 0,
            pathGoal: null,
            armed: false,
            drawing: null,
            foughtAt: -Infinity,
        });
        this.#version++;
    }
}

/** The weapons table, for the interface (so it needn't import weapons.js separately). */
export { WEAPONS };
