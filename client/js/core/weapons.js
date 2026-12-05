// Weapons and how they attack.
//
// A weapon has one or more attacks, and a character uses whichever of them can reach its target:
// a melee attack reaches the eight squares round the attacker (every square that touches its
// own: N, NE, E, SE, S, SW, W and NW), a ranged attack any square within its range that the
// attacker can see. A weapon can have both (a staff that strikes up close and casts from afar),
// listed in the order they're preferred.
//
// Spiked boots (the "boots" weapon) are worn, with a weapon or on their own, and add kicks to
// how a character fights (armsOf):
//  - With a melee weapon (or spiked gauntlets), a character kicks or uses the weapon, one or the
//    other at random for each blow up close. Both do the same damage: the range halfway between
//    the boots' and the weapon's.
//  - With a bow, wand or grimoire, it kicks whoever is next to it, doing the boots' own damage,
//    and shoots or casts at anyone further off as before.
//
// Each attack says:
//  - damage: [least, most] hit points, a whole number rolled evenly between them for every hit
//    (between the two halves of an averaged range, it's rounded: halfway on average)
//  - hitAt: how long into the attack the blow lands (or the arrow or spell is let go), in ms
//  - duration: how long the attack takes; interval: the shortest time from one to the next
//  - reaction: how whoever it hits reacts (a slash turns them, a hammer staggers them back, an
//    arrow jolts them...), which the characters' animations pick out (characters/actions.js)
//  - stagger: how long a hit stops its target moving or starting an attack, in ms
//  - knockdown (some): a hit knocks its target off its feet for this long, in ms: it can't move,
//    fight, cast or use anything till it's up again (a rock tusker's charge)
//  - projectile: for ranged attacks, what flies (an arrow, a bolt, a fireball) and how fast (m/s)
//  - afflict (some of the wild's creatures'): what a hit leaves lingering (afflictions.js: a kind),
//    how likely it is to (`chance`), and how it shows (`look`: a web, roots, frost)
//  - pool (some spat): what it leaves on the ground where it lands a while (battle.js HAZARDS: its
//    `kind`, `ms`, `radius` in metres), hurting whoever stands in it
//  - bomb (a goblin bomber's): instead of a projectile, a bomb lobbed where the target stands,
//    bursting there a moment later (battle.js BOMBS: which), its damage at the blast's heart
//  - drain (some): a share of the harm a hit does drawn back into whoever dealt it, healing it
//    (battle.js #hit: a hell's Flayed Hierarch's curse)
//  - least (some ranged): never at one nearer than this (squares): closing in to strike up close
//    instead (the Stone Golem's boulders, none hurled at one at its feet)
//  - quake (the Stone Golem's pound): instead of striking one, the blow lands `ahead` metres before
//    whoever strikes it and the ground heaves `radius` metres round there, everyone of the other
//    side in it hurt and thrown (`toss`, as a blast throws: battle.js #quake); its blast's `kind`,
//    and its element (`element`: earth's, else; null, none). `ahead` 0, all round whoever strikes it
//    (the Orc King's spin). Shown on the ground before it lands (`telegraph`: battle.js #telegraphs)
//  - blows (the Orc King's combos): instead of one blow, several, each `at` ms into the attack, its
//    `share` of the attack's damage, any of them throwing (`toss`); `hitAt` the first's
//  - toss (a kick): a blow up close that throws whoever it lands on back, away from whoever struck
//    it (as a blast throws, `toss` times as far: battle.js #hit), unless it's caught on a shield
//
// Pure data and arithmetic, no DOM: the battle (battle.js) and the interface both use it.

import { w } from "./words.js";

/** How far melee attacks reach, in squares (the squares touching the attacker's). */
export const MELEE_REACH = 1;

const melee = (settings) => ({ kind: "melee", reach: MELEE_REACH, stagger: 150, ...settings });
const ranged = (settings) => ({ kind: "ranged", stagger: 150, ...settings });

/**
 * The knife an archer or a caster in a line of battle draws once an enemy's on them and they
 * can't get away (battle.js: theirs first of their attacks, so it's the one in reach up close):
 * a quick, weak stab, fought with badly.
 */
export const KNIFE = Object.freeze(melee({ id: "knife", damage: [2, 4], hitAt: 260, duration: 620, interval: 1200, stagger: 60, reaction: "pierce", animation: "punch" }));

// A bomb thrower's (NATURAL bombardier and its kin): a sword up close, and `bomb`s (battle.js
// BOMBS) lobbed at whoever's further off, its shield hand free for them
const bomber = (label, bomb) => ({
    label,
    equipment: ["sword"],
    attacks: [
        melee({ id: "slash", damage: [4, 8], hitAt: 380, duration: 760, interval: 1100, reaction: "slash", animation: "sword" }),
        ranged({ id: "bomb", reach: 11, damage: [6, 12], hitAt: 650, duration: 1200, interval: 4000, stagger: 300, reaction: "crush", animation: "throw", bomb }),
    ],
});

/**
 * Every weapon: its name, its school (melee, ranged or magic), what it's made of (EQUIPMENT ids,
 * characters/equipment.js), a line about it, and its attacks. The starting weapons a player
 * chooses from are STARTING_WEAPONS; the rest belong to enemies.
 *
 * Those held in both hands (core/gear.js `hands`) do about half as much again as a sword in a
 * fight (their blows over time), for the shield they can't carry: the war hammer twice a sword's
 * blow, slower; the battle axe heavier still, slower again; the greatsword two thirds as much
 * again as a sword's, between them; the staff a little more than a sword's, quicker; the
 * gauntlets' punches, quicker still; the bow's arrows half as much again. The greatsword and the
 * battle axe are swung two-handed as the war hammer is (its `animation`: characters/actions.js). The wand and the grimoire are for spells (a
 * grimoire's a quarter stronger, for the spellward a wand leaves a hand for: progress.js). The
 * mace, in one hand with a shield as the sword is, a little slower and a little harder, about a
 * sword's in a fight: its blows staggering whoever they land on twice as long, and going a quarter
 * of the way through their armour (`crushing`: battle.js #hit); swung as an orc's cleaver is, hung
 * at the hip. No one has one to start with (STARTING_WEAPONS): found, bought, or taken off the
 * Order of the Bell's brothers.
 */
export const WEAPONS = Object.freeze({
    sword: {
        label: w`Sword`,
        school: w`Melee`,
        about: w`A steel arming sword in one hand, and a round shield in the other to block with. Quick, sure slashes up close.`,
        equipment: ["sword"],
        attacks: [melee({ id: "slash", damage: [4, 8], hitAt: 380, duration: 760, interval: 1100, reaction: "slash", animation: "sword" })],
    },
    staff: {
        label: w`Staff`,
        school: w`Melee`,
        about: w`A long oak staff, held in both hands. Quick, reaching strikes up close, one after another.`,
        equipment: ["staff"],
        attacks: [melee({ id: "strike", damage: [5, 9], hitAt: 330, duration: 700, interval: 850, reaction: "strike", animation: "staff" })],
    },
    wand: {
        label: w`Wand`,
        school: w`Magic`,
        about: w`A crystal-tipped wand in one hand, and a spellward, a mage's shield, in the other to block blows and spells with. The wand makes spells stronger; its own bolts of light, from 7 metres, are weak.`,
        equipment: ["wand"],
        attacks: [ranged({ id: "bolt", reach: 7, damage: [1, 3], hitAt: 300, duration: 620, interval: 1000, reaction: "arcane", animation: "wand", projectile: { kind: "bolt", speed: 14 } })],
    },
    grimoire: {
        label: w`Grimoire`,
        school: w`Magic`,
        about: w`A book of spells, held open in both hands. Spells cast from it are a quarter stronger than from an equally good wand, but there's no hand free for a spellward. Its own little fireballs reach 7 metres and are weak.`,
        equipment: ["grimoire"],
        attacks: [ranged({ id: "fireball", reach: 7, damage: [2, 4], hitAt: 720, duration: 1100, interval: 1800, stagger: 250, reaction: "fire", animation: "grimoire", projectile: { kind: "fireball", speed: 9 } })],
    },
    hammer: {
        label: w`War hammer`,
        school: w`Melee`,
        about: w`A heavy two-handed hammer. Slow, crushing blows, twice a sword's, that knock back.`,
        equipment: ["warHammer"],
        attacks: [melee({ id: "smash", damage: [8, 16], hitAt: 640, duration: 1100, interval: 1500, stagger: 450, reaction: "crush", animation: "hammer" })],
    },
    greatsword: {
        label: w`Greatsword`,
        school: w`Melee`,
        about: w`A long two-handed sword, its grip long enough for both hands. Sweeping cuts, two thirds as much again as a sword's, that check whoever they land on.`,
        equipment: ["greatsword"],
        attacks: [melee({ id: "cleave", damage: [7, 13], hitAt: 520, duration: 950, interval: 1250, stagger: 300, reaction: "cleave", animation: "hammer" })],
    },
    mace: {
        label: w`Mace`,
        school: w`Melee`,
        about: w`A flanged steel mace in one hand, and a shield in the other. A little slower than a sword and a little harder, its blows staggering whoever they land on and going partly through their armour.`,
        equipment: ["mace"],
        attacks: [melee({ id: "bludgeon", damage: [5, 10], hitAt: 460, duration: 880, interval: 1300, stagger: 300, crushing: 0.25, reaction: "bludgeon", animation: "cleaver" })],
    },
    axe: {
        label: w`Battle axe`,
        school: w`Melee`,
        about: w`A broad-bladed axe on a long haft, in both hands. Slow, heavy chops, more than twice a sword's, that stagger.`,
        equipment: ["battleAxe"],
        attacks: [melee({ id: "chop", damage: [9, 17], hitAt: 700, duration: 1200, interval: 1600, stagger: 400, reaction: "chop", animation: "hammer" })],
    },
    bow: {
        label: w`Bow`,
        school: w`Ranged`,
        about: w`A yew longbow and a quiver of arrows. Shoots from 13.5 metres.`,
        equipment: ["bow", "quiver"],
        attacks: [ranged({ id: "arrow", reach: 13.5, damage: [5, 10], hitAt: 660, duration: 1000, interval: 1400, reaction: "pierce", animation: "bow", projectile: { kind: "arrow", speed: 22 } })],
    },
    gauntlets: {
        label: w`Spiked gauntlets`,
        school: w`Melee`,
        about: w`Iron gauntlets with spiked knuckles. A flurry of punches, left and right.`,
        equipment: ["spikedGauntlets", "spikedGauntletLeft"],
        attacks: [melee({ id: "punch", damage: [3, 7], hitAt: 170, duration: 420, interval: 600, stagger: 80, reaction: "punch", animation: "punch" })],
    },
    boots: {
        label: w`Spiked boots`,
        school: w`Melee`,
        about: w`Iron-shod boots, spiked at the toes and heels. Front, round and side kicks, a stamp and a spinning back kick. Wear them with any weapon, or on their own.`,
        equipment: ["spikedBoots"],
        attacks: [melee({ id: "kick", damage: [3, 7], hitAt: 360, duration: 760, interval: 1050, stagger: 220, reaction: "kick", animation: "kick" })],
    },
    cleaver: {
        label: w`Orc cleaver`,
        school: w`Melee`,
        about: w`A notched, heavy blade.`,
        equipment: ["cleaver"],
        attacks: [melee({ id: "hack", damage: [3, 8], hitAt: 520, duration: 900, interval: 1400, stagger: 200, reaction: "hack", animation: "cleaver" })],
    },
});

// A creature's melee attack that's one of two, at random each time (a scorpion's pincers or its sting)
const eitherOf = (a, b) => ({ kind: "melee", reach: MELEE_REACH, either: [a, b] });

/**
 * The wild's creatures' own weapons (core/creatures.js), by creature: their teeth, tusks, claws
 * and stings up close (animation "melee": a creature strikes each of its own ways in turn), and
 * what some of them do from further off (venom spat, a web, roots called up, a curse, a bolt of
 * light, lava, fire breathed: named as the creature does it). Their damage is at the first tier's:
 * a creature further out is stronger (its power: creatures.js).
 */
export const NATURAL = Object.freeze({
    // (The fortifications' archers, shooting from a guard tower's loops, or a forward garrison's
    // walls: core/war/forts.js; farther than a bow in hand, from up high)
    tower: { label: w`Arrow loops`, attacks: [ranged({ id: "loose", reach: 20, damage: [5, 9], hitAt: 300, duration: 700, interval: 1600, reaction: "pierce", animation: "bow", projectile: { kind: "arrow", speed: 24 } })] },
    garrison: { label: w`Archers on the walls`, attacks: [ranged({ id: "volley", reach: 20, damage: [4, 8], hitAt: 300, duration: 700, interval: 1100, reaction: "pierce", animation: "bow", projectile: { kind: "arrow", speed: 24 } })] },
    rat: { label: w`Teeth`, attacks: [melee({ id: "bite", damage: [2, 4], hitAt: 300, duration: 650, interval: 1000, reaction: "hack", animation: "melee", afflict: { kind: "disease", chance: 0.1 } })] },
    porcupine: { label: w`Quills`, attacks: [melee({ id: "quills", damage: [3, 5], hitAt: 450, duration: 900, interval: 1300, reaction: "pierce", animation: "melee", afflict: { kind: "bleed", chance: 0.2 } })] },
    slime: { label: w`Slime`, attacks: [melee({ id: "slam", damage: [2, 5], hitAt: 500, duration: 900, interval: 1200, stagger: 200, reaction: "crush", animation: "melee" })] },
    bats: { label: w`Teeth`, attacks: [melee({ id: "bite", damage: [2, 4], hitAt: 250, duration: 600, interval: 900, stagger: 80, reaction: "hack", animation: "melee", afflict: { kind: "disease", chance: 0.1 } })] },
    wolf: { label: w`Fangs`, attacks: [melee({ id: "bite", damage: [2, 4], hitAt: 350, duration: 700, interval: 1100, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.15 } })] },
    boar: { label: w`Tusks`, attacks: [melee({ id: "gore", damage: [4, 7], hitAt: 450, duration: 900, interval: 1500, stagger: 300, reaction: "pierce", animation: "melee", afflict: { kind: "bleed", chance: 0.25 } })] },
    snake: {
        label: w`Fangs`,
        attacks: [
            melee({ id: "bite", damage: [3, 6], hitAt: 300, duration: 700, interval: 1200, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.5 } }),
            ranged({ id: "spit", reach: 5, damage: [2, 4], hitAt: 450, duration: 900, interval: 1800, reaction: "arcane", animation: "spit", projectile: { kind: "venom", speed: 10 }, afflict: { kind: "poison", chance: 0.6 }, pool: { kind: "venom", ms: 4000, radius: 0.8 } }),
        ],
    },
    bear: { label: w`Claws`, attacks: [melee({ id: "maul", damage: [5, 10], hitAt: 600, duration: 1100, interval: 1600, stagger: 400, reaction: "crush", animation: "melee", afflict: { kind: "bleed", chance: 0.3 } })] },
    direWolf: { label: w`Fangs`, attacks: [melee({ id: "bite", damage: [3, 6], hitAt: 350, duration: 700, interval: 1100, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.25 } })] },
    // (A werewolf's: its claws raking, laying a wound open; or a spring on whoever it's after, a
    // heavier blow that staggers, its whole weight behind it)
    werewolf: {
        label: w`Claws and fangs`,
        attacks: [
            eitherOf(
                melee({ id: "claw", damage: [6, 11], hitAt: 450, duration: 900, interval: 1200, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.35 } }),
                melee({ id: "pounce", damage: [9, 16], hitAt: 650, duration: 1300, interval: 2200, stagger: 400, reaction: "hack", animation: "pounce", afflict: { kind: "bleed", chance: 0.4 } }),
            ),
        ],
    },
    skeleton: { label: w`Rusty sword`, attacks: [melee({ id: "slash", damage: [4, 8], hitAt: 380, duration: 760, interval: 1100, reaction: "slash", animation: "melee", afflict: { kind: "disease", chance: 0.15 } })] },
    // (A hodmedod reaps with its sickle; a draugr hacks with its barrow blade, and lays a curse as
    // the wight lord does, weaker; a mare's weight on whoever it's on staggers and slows them, and
    // it sends them nightmares that wither)
    hodmedod: { label: w`Sickle`, attacks: [melee({ id: "reap", damage: [4, 8], hitAt: 420, duration: 850, interval: 1250, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.3 } })] },
    draugr: {
        label: w`Barrow blade and grave-curse`,
        attacks: [
            melee({ id: "slash", damage: [6, 11], hitAt: 420, duration: 850, interval: 1300, stagger: 300, reaction: "slash", animation: "melee", afflict: { kind: "disease", chance: 0.25 } }),
            ranged({ id: "curse", reach: 6, damage: [3, 6], hitAt: 700, duration: 1300, interval: 3600, reaction: "arcane", animation: "curse", projectile: { kind: "curse", speed: 8 }, afflict: { kind: "wither", chance: 0.6 } }),
        ],
    },
    mare: {
        label: w`Weight and nightmares`,
        attacks: [
            melee({ id: "press", damage: [3, 6], hitAt: 450, duration: 900, interval: 1300, stagger: 350, reaction: "arcane", animation: "melee", afflict: { kind: "slow", chance: 0.45 } }),
            ranged({ id: "nightmare", reach: 6, damage: [2, 5], hitAt: 650, duration: 1300, interval: 3400, reaction: "arcane", animation: "drain", projectile: { kind: "curse", speed: 8 }, afflict: { kind: "wither", chance: 0.6 } }),
        ],
    },
    wyvern: {
        label: w`Fangs and sting`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [5, 9], hitAt: 400, duration: 800, interval: 1300, reaction: "hack", animation: "melee" }),
                melee({ id: "sting", damage: [4, 8], hitAt: 500, duration: 950, interval: 1500, reaction: "pierce", animation: "sting", afflict: { kind: "poison", chance: 0.7 } }),
            ),
        ],
    },
    blackShuck: { label: w`Fangs`, attacks: [melee({ id: "bite", damage: [4, 8], hitAt: 350, duration: 750, interval: 1200, reaction: "hack", animation: "melee", afflict: { kind: "wither", chance: 0.3 } })] },
    // (A goblin bomber's: lit bombs lobbed at whoever's further off than its claws reach, bursting
    // round where they stood: battle.js BOMBS)
    goblinBomber: {
        label: w`Claws and bombs`,
        attacks: [
            melee({ id: "claw", damage: [2, 4], hitAt: 170, duration: 420, interval: 900, stagger: 80, reaction: "slash", animation: "punch" }),
            ranged({ id: "bomb", reach: 10, damage: [5, 10], hitAt: 650, duration: 1200, interval: 3800, stagger: 300, reaction: "crush", animation: "throw", bomb: "goblinBomb" }),
        ],
    },
    // (A town's bomb throwers, among those who march out against an invasion: core/invasions.js
    // BOMBERS, each people's. A sword up close, its shield hand free to lob its people's bombs at
    // whoever's further off: battle.js BOMBS. The orcs' goblin bombs; the humans' black-powder
    // grenadoes; the elves' starfire seed pods; the dark elves' shadowfire orbs in spider silk; the
    // cat folk's clay sun jars of desert naphtha; the lizard folk's swamp-gas bladders)
    bombardier: bomber(w`Sword and goblin bombs`, "goblinBomb"),
    grenadier: bomber(w`Sword and grenadoes`, "grenado"),
    starfireSower: bomber(w`Sword and starfire seed pods`, "starfirePod"),
    shadowfireSlinger: bomber(w`Sword and shadowfire orbs`, "shadowfireOrb"),
    naphthaThrower: bomber(w`Sword and sun jars`, "sunJar"),
    bladderThrower: bomber(w`Sword and swamp-gas bladders`, "gasBladder"),
    // (A town's siege engines, rolled out against the Behemoth of the Rift: core/invasions.js
    // ENGINES. A catapult hurling a pot of burning pitch far over the line, bursting in fire where
    // it lands (battle.js BOMBS firePot); a ballista loosing a bolt as long as a man, hard. Nothing
    // up close: their crews fight for them there)
    catapult: {
        label: w`Catapult`,
        equipment: [],
        attacks: [ranged({ id: "firePot", reach: 30, damage: [48, 72], hitAt: 1400, duration: 2600, interval: 9000, stagger: 400, reaction: "fire", animation: "launch", bomb: "firePot" })],
    },
    ballista: {
        label: w`Ballista`,
        equipment: [],
        attacks: [ranged({ id: "bolt", reach: 28, damage: [36, 54], hitAt: 700, duration: 1400, interval: 6500, stagger: 500, reaction: "pierce", animation: "loose", projectile: { kind: "ballistaBolt", speed: 34 } })],
    },
    // (An invasion's northmen's axe-throwers: core/invasions.js BANDS. A hand axe up close, and
    // one thrown, end over end, at whoever's further off; and the Ashen Cult's high priests, as
    // the cult's leader in its ruins: a staff, and hellfire hurled)
    throwingAxes: {
        label: w`Throwing axes`,
        equipment: ["cleaver"],
        attacks: [
            melee({ id: "hack", damage: [3, 8], hitAt: 520, duration: 900, interval: 1400, stagger: 200, reaction: "hack", animation: "cleaver" }),
            ranged({ id: "axe", reach: 9, damage: [5, 10], hitAt: 600, duration: 1000, interval: 1800, stagger: 250, reaction: "hack", animation: "throw", projectile: { kind: "axe", speed: 15 } }),
        ],
    },
    ashenPriest: {
        label: w`Staff and hellfire`,
        equipment: ["staff"],
        attacks: [
            melee({ id: "strike", damage: [6, 11], hitAt: 330, duration: 700, interval: 1100, reaction: "strike", animation: "staff" }),
            ranged({ id: "hellfire", reach: 9, damage: [6, 10], hitAt: 600, duration: 1100, interval: 2600, stagger: 200, reaction: "fire", animation: "wand", projectile: { kind: "fireball", speed: 12 }, afflict: { kind: "burn", chance: 0.6 } }),
        ],
    },
    boggart: { label: w`Claws`, attacks: [melee({ id: "claw", damage: [3, 6], hitAt: 170, duration: 420, interval: 900, stagger: 80, reaction: "slash", animation: "punch", afflict: { kind: "disease", chance: 0.15 } })] },
    badger: { label: w`Teeth and claws`, attacks: [melee({ id: "bite", damage: [3, 5], hitAt: 350, duration: 750, interval: 1150, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.2 } })] },
    wildBull: { label: w`Horns`, attacks: [melee({ id: "gore", damage: [5, 9], hitAt: 500, duration: 1000, interval: 1600, stagger: 400, reaction: "pierce", animation: "melee", afflict: { kind: "bleed", chance: 0.2 } })] },
    // (A hart's antlers gore; a kelpie bites and drags whoever it has towards the water, slowing
    // them, or rears and strikes down with its hooves, knocking them off their feet)
    hart: { label: w`Antlers`, attacks: [melee({ id: "gore", damage: [4, 8], hitAt: 450, duration: 900, interval: 1400, stagger: 350, reaction: "pierce", animation: "melee", afflict: { kind: "bleed", chance: 0.2 } })] },
    kelpie: {
        label: w`Teeth and hooves`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [5, 9], hitAt: 400, duration: 850, interval: 1400, reaction: "hack", animation: "melee", afflict: { kind: "slow", chance: 0.4 } }),
                melee({ id: "stamp", damage: [6, 10], hitAt: 550, duration: 1100, interval: 1700, stagger: 400, knockdown: 1000, reaction: "crush", animation: "melee" }),
            ),
        ],
    },
    rookFlock: { label: w`Beaks`, attacks: [melee({ id: "peck", damage: [2, 4], hitAt: 250, duration: 600, interval: 900, stagger: 80, reaction: "pierce", animation: "melee", afflict: { kind: "bleed", chance: 0.1 } })] },
    wisp: {
        label: w`Light`,
        attacks: [
            melee({ id: "flare", damage: [2, 4], hitAt: 400, duration: 800, interval: 1200, reaction: "arcane", animation: "melee" }),
            ranged({ id: "bolt", reach: 7, damage: [3, 6], hitAt: 500, duration: 1000, interval: 1600, reaction: "arcane", animation: "bolt", projectile: { kind: "wisp", speed: 9 } }),
        ],
    },
    treant: {
        label: w`Limbs`,
        attacks: [
            melee({ id: "slam", damage: [6, 12], hitAt: 700, duration: 1200, interval: 1800, stagger: 450, reaction: "crush", animation: "melee" }),
            ranged({ id: "roots", reach: 6, damage: [2, 5], hitAt: 600, duration: 1100, interval: 2600, stagger: 600, reaction: "crush", animation: "roots", projectile: { kind: "roots", speed: 7 }, afflict: { kind: "slow", chance: 1, look: "roots" } }),
        ],
    },
    // (A mandrake scratches, and shrieks now and then at whoever's near, staggering them, its arms
    // flung up as a treant's are calling up roots)
    mandrake: {
        label: w`Twigs and shriek`,
        attacks: [
            melee({ id: "scratch", damage: [2, 4], hitAt: 400, duration: 800, interval: 1200, reaction: "slash", animation: "melee" }),
            ranged({ id: "shriek", reach: 4, damage: [1, 3], hitAt: 600, duration: 1200, interval: 3600, stagger: 450, reaction: "arcane", animation: "roots", projectile: { kind: "wail", speed: 9 } }),
        ],
    },
    cwnAnnwn: { label: w`Fangs`, attacks: [melee({ id: "bite", damage: [3, 6], hitAt: 350, duration: 700, interval: 1100, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.2 } })] },
    // (Pixies prick, and now and then dazzle whoever's near with their light, staggering and
    // slowing them: led astray)
    pixies: {
        label: w`Pricks and dazzle`,
        attacks: [
            melee({ id: "prick", damage: [1, 3], hitAt: 250, duration: 600, interval: 900, reaction: "pierce", animation: "melee" }),
            ranged({ id: "dazzle", reach: 5, damage: [1, 2], hitAt: 500, duration: 1000, interval: 3200, stagger: 400, reaction: "arcane", animation: "swirl", projectile: { kind: "wisp", speed: 9 }, afflict: { kind: "slow", chance: 0.6 } }),
        ],
    },
    caveSpider: {
        label: w`Fangs`,
        attacks: [
            melee({ id: "bite", damage: [3, 5], hitAt: 300, duration: 700, interval: 1100, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.35 } }),
            ranged({ id: "web", reach: 6, damage: [1, 2], hitAt: 450, duration: 900, interval: 2400, stagger: 500, reaction: "punch", animation: "web", projectile: { kind: "web", speed: 11 }, afflict: { kind: "slow", chance: 1, look: "web" } }),
        ],
    },
    puma: { label: w`Claws`, attacks: [melee({ id: "rake", damage: [3, 7], hitAt: 350, duration: 750, interval: 1150, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.25 } })] },
    shadowStalker: { label: w`Claws`, attacks: [melee({ id: "rake", damage: [5, 9], hitAt: 350, duration: 750, interval: 1100, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.3 } })] },
    olm: { label: w`Jaws`, attacks: [melee({ id: "bite", damage: [2, 5], hitAt: 400, duration: 800, interval: 1200, reaction: "hack", animation: "melee", afflict: { kind: "disease", chance: 0.1 } })] },
    // (A giant centipede's fangs are venomous)
    centipede: { label: w`Venomous fangs`, attacks: [melee({ id: "bite", damage: [3, 5], hitAt: 300, duration: 650, interval: 1100, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.4 } })] },
    // (The ants' nests' own: a giant ant's mandibles, their bite burning with its acid; a great
    // centipede's fangs, or it rears and strikes down the harder, staggering whoever it strikes;
    // the Ant Monster's mandibles, or rearing to slam its weight down, and its acid spat at whoever
    // keeps off, a pool of it left burning where it lands)
    ant: { label: w`Mandibles`, attacks: [melee({ id: "bite", damage: [3, 6], hitAt: 900, duration: 1500, interval: 1700, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.25 } })] },
    greatCentipede: {
        label: w`Venomous fangs`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [6, 11], hitAt: 500, duration: 1000, interval: 1300, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.45 } }),
                melee({ id: "rear", reach: 1.6, damage: [9, 15], hitAt: 900, duration: 1500, interval: 2200, stagger: 400, reaction: "hack", animation: "rear", afflict: { kind: "poison", chance: 0.5 } }),
            ),
        ],
    },
    // (The nests' spiders: a dungeon spider's venomous fangs, or a spring on whoever it's after,
    // and its web spat to slow them; an elite dungeon spider's fangs the heavier, or its sting
    // brought over, staggering, and its web sprayed from its spinnerets)
    dungeonSpider: {
        label: w`Fangs and web`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [4, 8], hitAt: 650, duration: 1400, interval: 1500, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.35 } }),
                melee({ id: "leap", reach: 2, damage: [6, 11], hitAt: 900, duration: 1600, interval: 2400, stagger: 300, reaction: "hack", animation: "leap", afflict: { kind: "poison", chance: 0.4 } }),
            ),
            ranged({ id: "web", reach: 6, damage: [1, 3], hitAt: 600, duration: 1300, interval: 3000, stagger: 400, reaction: "punch", animation: "web", projectile: { kind: "web", speed: 11 }, afflict: { kind: "slow", chance: 1, look: "web" } }),
        ],
    },
    eliteDungeonSpider: {
        label: w`Fangs, sting and web`,
        attacks: [
            eitherOf(
                melee({ id: "bite", reach: 1.6, damage: [8, 14], hitAt: 700, duration: 1300, interval: 1600, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.4 } }),
                melee({ id: "sting", reach: 1.8, damage: [12, 20], hitAt: 900, duration: 1600, interval: 2400, stagger: 400, reaction: "pierce", animation: "sting", afflict: { kind: "poison", chance: 0.8 } }),
            ),
            ranged({ id: "web", reach: 7, damage: [3, 6], hitAt: 1000, duration: 2000, interval: 3600, stagger: 500, reaction: "punch", animation: "web", projectile: { kind: "web", speed: 11 }, afflict: { kind: "slow", chance: 1, look: "web" } }),
        ],
    },
    // (A dungeon scorpion's pincers, or its sting brought over its back, staggering, venomous; a
    // giant cockroach's bite, carrying sickness, or rearing up to strike down; a dungeon wasp's
    // sting, or diving in to drive it home)
    dungeonScorpion: {
        label: w`Pincers and sting`,
        attacks: [
            eitherOf(
                melee({ id: "pinch", reach: 1.6, damage: [7, 12], hitAt: 800, duration: 1500, interval: 1700, reaction: "slash", animation: "melee" }),
                melee({ id: "sting", reach: 1.9, damage: [10, 16], hitAt: 1000, duration: 1800, interval: 2400, stagger: 400, reaction: "pierce", animation: "sting", afflict: { kind: "poison", chance: 0.8 } }),
            ),
        ],
    },
    giantCockroach: {
        label: w`Mandibles`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [3, 6], hitAt: 550, duration: 1100, interval: 1300, reaction: "pierce", animation: "melee", afflict: { kind: "disease", chance: 0.2 } }),
                melee({ id: "rear", damage: [5, 9], hitAt: 900, duration: 1500, interval: 2000, stagger: 300, reaction: "punch", animation: "rear" }),
            ),
        ],
    },
    dungeonWasp: {
        label: w`Sting`,
        attacks: [
            eitherOf(
                melee({ id: "sting", damage: [4, 8], hitAt: 700, duration: 1300, interval: 1400, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.5 } }),
                melee({ id: "dive", reach: 2.2, damage: [7, 12], hitAt: 1000, duration: 1700, interval: 2400, stagger: 300, reaction: "pierce", animation: "dive", afflict: { kind: "poison", chance: 0.7 } }),
            ),
        ],
    },
    // (A black widow's fangs, rearing up to bite, or pouncing on whoever it's after (its Attack 3,
    // a leap of two metres and back), each with its venom, a venom of its own)
    blackWidow: {
        label: w`Fangs and venom`,
        attacks: [
            eitherOf(
                melee({ id: "bite", reach: 1.5, damage: [7, 12], hitAt: 450, duration: 1500, interval: 1500, reaction: "pierce", animation: "melee", afflict: { kind: "venom", chance: 0.6 } }),
                melee({ id: "pounce", reach: 2.4, damage: [10, 17], hitAt: 600, duration: 2000, interval: 2600, stagger: 400, reaction: "hack", animation: "leap", afflict: { kind: "venom", chance: 0.9 } }),
            ),
        ],
    },
    antMonster: {
        label: w`Mandibles and acid`,
        attacks: [
            eitherOf(
                melee({ id: "bite", reach: 1.8, damage: [10, 18], hitAt: 700, duration: 1300, interval: 1700, stagger: 300, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.35 } }),
                melee({ id: "slam", reach: 2.2, damage: [14, 24], hitAt: 1000, duration: 1800, interval: 2600, stagger: 500, reaction: "crush", animation: "slam" }),
            ),
            ranged({ id: "spit", reach: 7, damage: [6, 11], hitAt: 1100, duration: 2000, interval: 3600, reaction: "arcane", animation: "spit", projectile: { kind: "venom", speed: 10 }, afflict: { kind: "poison", chance: 0.7 }, pool: { kind: "venom", ms: 5000, radius: 1.2 } }),
        ],
    },
    // (A basilisk bites; and its glare, the stare said to turn to stone, staggers whoever meets
    // it and slows them)
    basilisk: {
        label: w`Fangs and glare`,
        attacks: [
            melee({ id: "bite", damage: [4, 7], hitAt: 350, duration: 750, interval: 1300, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.5 } }),
            ranged({ id: "glare", reach: 6, damage: [2, 4], hitAt: 600, duration: 1200, interval: 3400, stagger: 500, reaction: "arcane", animation: "spit", projectile: { kind: "curse", speed: 9 }, afflict: { kind: "slow", chance: 0.8 } }),
        ],
    },
    hyena: { label: w`Jaws`, attacks: [melee({ id: "bite", damage: [2, 5], hitAt: 300, duration: 700, interval: 1000, reaction: "hack", animation: "melee", afflict: { kind: "disease", chance: 0.2 } })] },
    jackal: { label: w`Teeth`, attacks: [melee({ id: "bite", damage: [2, 4], hitAt: 300, duration: 650, interval: 950, reaction: "hack", animation: "melee", afflict: { kind: "disease", chance: 0.1 } })] },
    locustSwarm: { label: w`Mandibles`, attacks: [melee({ id: "bite", damage: [1, 3], hitAt: 200, duration: 500, interval: 700, reaction: "slash", animation: "melee" })] },
    // (A spitting cobra spits its venom at the eyes, staggering whoever it catches; no pool of it
    // left lying, as an adder's is)
    spittingCobra: {
        label: w`Fangs and venom`,
        attacks: [
            melee({ id: "bite", damage: [3, 6], hitAt: 300, duration: 700, interval: 1200, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.5 } }),
            ranged({ id: "spit", reach: 6, damage: [1, 3], hitAt: 450, duration: 900, interval: 2200, stagger: 300, reaction: "arcane", animation: "spit", projectile: { kind: "venom", speed: 11 }, afflict: { kind: "poison", chance: 0.5 } }),
        ],
    },
    // (A buffalo's charge, as a rock tusker's, knocks whoever it catches off their feet)
    capeBuffalo: { label: w`Horns`, attacks: [melee({ id: "gore", damage: [6, 11], hitAt: 500, duration: 1000, interval: 1600, stagger: 450, knockdown: 1200, reaction: "pierce", animation: "melee" })] },
    nandiBear: { label: w`Claws`, attacks: [melee({ id: "maul", damage: [6, 11], hitAt: 600, duration: 1100, interval: 1600, stagger: 400, reaction: "crush", animation: "melee", afflict: { kind: "bleed", chance: 0.35 } })] },
    scorpion: {
        label: w`Pincers and sting`,
        attacks: [
            eitherOf(
                melee({ id: "pinch", damage: [3, 5], hitAt: 350, duration: 750, interval: 1200, reaction: "slash", animation: "melee" }),
                melee({ id: "sting", damage: [3, 6], hitAt: 450, duration: 900, interval: 1400, reaction: "pierce", animation: "sting", afflict: { kind: "poison", chance: 0.6 } }),
            ),
        ],
    },
    bogFrog: {
        label: w`Tongue`,
        attacks: [
            // (Its tongue shot out at whoever's up to two squares off)
            melee({ id: "tongue", reach: 2, damage: [2, 5], hitAt: 350, duration: 750, interval: 1100, reaction: "punch", animation: "melee" }),
            ranged({ id: "spit", reach: 5, damage: [2, 4], hitAt: 450, duration: 900, interval: 2000, reaction: "arcane", animation: "spit", projectile: { kind: "venom", speed: 10 }, afflict: { kind: "poison", chance: 0.5 }, pool: { kind: "venom", ms: 4000, radius: 0.8 } }),
        ],
    },
    crocodile: { label: w`Jaws`, attacks: [melee({ id: "bite", damage: [5, 9], hitAt: 500, duration: 1000, interval: 1600, stagger: 350, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.35 } })] },
    giantLeech: { label: w`Sucker`, attacks: [melee({ id: "bite", damage: [2, 4], hitAt: 400, duration: 800, interval: 1100, reaction: "pierce", animation: "melee", afflict: { kind: "bleed", chance: 0.35 } })] },
    bloodflies: { label: w`Stingers`, attacks: [melee({ id: "bite", damage: [1, 3], hitAt: 200, duration: 500, interval: 750, reaction: "pierce", animation: "melee", afflict: { kind: "disease", chance: 0.25 } })] },
    jaguar: { label: w`Fangs and claws`, attacks: [melee({ id: "bite", damage: [4, 8], hitAt: 350, duration: 750, interval: 1200, stagger: 200, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.3 } })] },
    // (A boa bites, or throws its coils round whoever it's after, crushing and holding them)
    boa: {
        label: w`Jaws and coils`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [4, 8], hitAt: 350, duration: 750, interval: 1300, reaction: "pierce", animation: "melee" }),
                melee({ id: "crush", damage: [5, 9], hitAt: 600, duration: 1200, interval: 1800, stagger: 500, reaction: "crush", animation: "melee", afflict: { kind: "slow", chance: 0.6 } }),
            ),
        ],
    },
    // (An ahuizotl bites, or takes hold with the hand at its tail's tip and drags whoever it has
    // under, slowing them)
    ahuizotl: {
        label: w`Jaws and tail-hand`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [4, 7], hitAt: 350, duration: 750, interval: 1200, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.3 } }),
                melee({ id: "grab", damage: [3, 6], hitAt: 450, duration: 950, interval: 1500, stagger: 300, reaction: "punch", animation: "melee", afflict: { kind: "slow", chance: 0.6 } }),
            ),
        ],
    },
    // (A knucker, the water dragon of the Sussex pools, bites or throws its coils round whoever
    // it's after, as a boa does, and spits venom that lies a while)
    knucker: {
        label: w`Jaws, coils and venom`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [5, 9], hitAt: 450, duration: 900, interval: 1400, stagger: 300, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.3 } }),
                melee({ id: "crush", damage: [6, 10], hitAt: 600, duration: 1200, interval: 1800, stagger: 500, reaction: "crush", animation: "melee", afflict: { kind: "slow", chance: 0.6 } }),
            ),
            ranged({ id: "spit", reach: 5, damage: [3, 6], hitAt: 500, duration: 1000, interval: 2600, reaction: "arcane", animation: "spit", projectile: { kind: "venom", speed: 10 }, afflict: { kind: "poison", chance: 0.6 }, pool: { kind: "venom", ms: 4000, radius: 1 } }),
        ],
    },
    magmaSlime: {
        label: w`Molten rock`,
        attacks: [
            melee({ id: "slam", damage: [4, 8], hitAt: 500, duration: 900, interval: 1400, stagger: 250, reaction: "fire", animation: "melee", afflict: { kind: "burn", chance: 0.4 } }),
            ranged({ id: "lava", reach: 5, damage: [3, 6], hitAt: 500, duration: 1000, interval: 2200, reaction: "fire", animation: "spit", projectile: { kind: "lava", speed: 8 }, afflict: { kind: "burn", chance: 0.8 }, pool: { kind: "lava", ms: 4000, radius: 0.9 } }),
        ],
    },
    // (Its charge knocks whoever it catches off their feet)
    rockTusker: { label: w`Tusks`, attacks: [melee({ id: "gore", damage: [6, 11], hitAt: 500, duration: 1000, interval: 1600, stagger: 450, knockdown: 1500, reaction: "pierce", animation: "melee" })] },
    gilaMonster: { label: w`Venomous bite`, attacks: [melee({ id: "bite", damage: [3, 5], hitAt: 400, duration: 850, interval: 1300, reaction: "hack", animation: "melee", afflict: { kind: "poison", chance: 0.5 } })] },
    vultureFlock: { label: w`Beaks and talons`, attacks: [melee({ id: "rip", damage: [3, 5], hitAt: 350, duration: 800, interval: 1100, stagger: 100, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.25 } })] },
    // (A chimera mauls with a lion's claws, or its serpent tail strikes, venomous; and it breathes
    // fire, as a dragon does)
    chimera: {
        label: w`Claws, serpent and fire`,
        attacks: [
            eitherOf(
                melee({ id: "maul", damage: [7, 12], hitAt: 550, duration: 1050, interval: 1600, stagger: 400, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.35 } }),
                melee({ id: "bite", damage: [5, 9], hitAt: 400, duration: 800, interval: 1400, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.5 } }),
            ),
            ranged({ id: "breath", reach: 5, damage: [5, 10], hitAt: 650, duration: 1300, interval: 3400, stagger: 200, reaction: "fire", animation: "breath", projectile: { kind: "flame", speed: 13 }, afflict: { kind: "burn", chance: 0.8 } }),
        ],
    },
    // (A salamander's bite burns, and it spits fire that lies burning a while, as a magma slime's
    // lava does)
    salamander: {
        label: w`Jaws and fire`,
        attacks: [
            melee({ id: "bite", damage: [3, 6], hitAt: 350, duration: 750, interval: 1200, reaction: "fire", animation: "melee", afflict: { kind: "burn", chance: 0.3 } }),
            ranged({ id: "flame", reach: 5, damage: [2, 5], hitAt: 500, duration: 1000, interval: 2400, reaction: "fire", animation: "spit", projectile: { kind: "lava", speed: 8 }, afflict: { kind: "burn", chance: 0.6 }, pool: { kind: "lava", ms: 3000, radius: 0.7 } }),
        ],
    },
    deathWorm: {
        label: w`Maw and acid`,
        attacks: [
            melee({ id: "bite", damage: [4, 7], hitAt: 400, duration: 800, interval: 1300, reaction: "pierce", animation: "melee", afflict: { kind: "poison", chance: 0.4 } }),
            ranged({ id: "spit", reach: 5, damage: [3, 5], hitAt: 450, duration: 900, interval: 2200, reaction: "arcane", animation: "spit", projectile: { kind: "venom", speed: 10 }, afflict: { kind: "poison", chance: 0.6 }, pool: { kind: "venom", ms: 4000, radius: 0.9 } }),
        ],
    },
    dragon: {
        label: w`Fangs and fire`,
        attacks: [
            melee({ id: "bite", damage: [8, 14], hitAt: 500, duration: 1000, interval: 1600, stagger: 400, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.4 } }),
            ranged({ id: "breath", reach: 6, damage: [6, 12], hitAt: 700, duration: 1400, interval: 3000, stagger: 300, reaction: "fire", animation: "breath", projectile: { kind: "flame", speed: 14 }, afflict: { kind: "burn", chance: 1 } }),
        ],
    },
    // (The Moonfang's: a werewolf's, the heavier, its spring reaching further and knocking down)
    moonfang: {
        label: w`Great claws and fangs`,
        attacks: [
            eitherOf(
                melee({ id: "claw", reach: 1.6, damage: [10, 17], hitAt: 450, duration: 900, interval: 1200, stagger: 200, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.45 } }),
                melee({ id: "pounce", reach: 2.2, damage: [14, 24], hitAt: 650, duration: 1300, interval: 2400, stagger: 500, reaction: "hack", animation: "pounce", afflict: { kind: "bleed", chance: 0.5 } }),
            ),
        ],
    },
    // (The Dreadthorn's: greater than a drake's, its bite reaching further and laying a wound open,
    // its fire a long breath that sets whatever it reaches burning)
    dreadthorn: {
        label: w`Jaws and dragonfire`,
        attacks: [
            melee({ id: "bite", reach: 2, damage: [12, 20], hitAt: 720, duration: 1600, interval: 2000, stagger: 500, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.5 } }),
            ranged({ id: "breath", reach: 9, damage: [10, 18], hitAt: 1100, duration: 3400, interval: 6000, stagger: 400, reaction: "fire", animation: "breath", projectile: { kind: "flame", speed: 14 }, afflict: { kind: "burn", chance: 1 } }),
        ],
    },
    // (A ghost's touch is the grave's cold, slowing; its wail staggers whoever hears it. A wraith
    // rakes with its claws, and draws the life out of whoever it holds its hand out to)
    ghost: {
        label: w`Grave-cold touch and wail`,
        attacks: [
            melee({ id: "touch", damage: [3, 6], hitAt: 450, duration: 900, interval: 1300, reaction: "arcane", animation: "melee", afflict: { kind: "slow", chance: 0.35, look: "frost" } }),
            ranged({ id: "wail", reach: 5, damage: [2, 4], hitAt: 600, duration: 1200, interval: 3600, stagger: 450, reaction: "arcane", animation: "wail", projectile: { kind: "wail", speed: 9 } }),
        ],
    },
    wraith: {
        label: w`Claws and draining`,
        attacks: [
            melee({ id: "rake", damage: [5, 9], hitAt: 400, duration: 850, interval: 1250, reaction: "slash", animation: "melee", afflict: { kind: "wither", chance: 0.3 } }),
            ranged({ id: "drain", reach: 6, damage: [4, 7], hitAt: 650, duration: 1300, interval: 3000, reaction: "arcane", animation: "drain", projectile: { kind: "drain", speed: 8 }, afflict: { kind: "wither", chance: 0.6 } }),
        ],
    },
    wightLord: {
        label: w`Greatsword and curse`,
        attacks: [
            melee({ id: "cleave", damage: [6, 11], hitAt: 600, duration: 1100, interval: 1500, stagger: 350, reaction: "slash", animation: "melee" }),
            ranged({ id: "curse", reach: 7, damage: [4, 8], hitAt: 700, duration: 1300, interval: 3200, reaction: "arcane", animation: "curse", projectile: { kind: "curse", speed: 8 }, afflict: { kind: "wither", chance: 1 } }),
        ],
    },
    frostTroll: { label: w`Frozen club`, attacks: [melee({ id: "smash", damage: [6, 12], hitAt: 640, duration: 1100, interval: 1700, stagger: 450, reaction: "crush", animation: "hammer", afflict: { kind: "slow", chance: 0.4, look: "frost" } })] },
    // (A cult's high priest's: its staff swung, and hellfire called down out of the dark)
    cultLeader: {
        label: w`Staff and hellfire`,
        attacks: [
            melee({ id: "strike", damage: [6, 11], hitAt: 330, duration: 700, interval: 1100, reaction: "strike", animation: "staff" }),
            ranged({ id: "hellfire", reach: 9, damage: [6, 10], hitAt: 600, duration: 1100, interval: 2600, stagger: 200, reaction: "fire", animation: "wand", projectile: { kind: "fireball", speed: 12 }, afflict: { kind: "burn", chance: 0.6 } }),
        ],
    },
    // (A fiend's: its claws raked, or a spring on whoever it's after, its wings spread, that
    // staggers them and sears)
    fiend: {
        label: w`Claws and spring`,
        attacks: [
            eitherOf(
                melee({ id: "claw", damage: [7, 12], hitAt: 450, duration: 950, interval: 1300, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.3 } }),
                melee({ id: "pounce", damage: [10, 17], hitAt: 900, duration: 1700, interval: 2600, stagger: 450, reaction: "hack", animation: "pounce", afflict: { kind: "burn", chance: 0.35 } }),
            ),
        ],
    },
    // (The Behemoth of the Rift's (creatures.js COLOSSUS, battle.js #colossus): its jaws slammed
    // down on whoever's just before it; its roar, throwing all round it off their feet; and its
    // atomic breath raked over the ground far ahead of it, blasting whoever it lands on back,
    // burning. Each timed to its clip (beasts/model.js MODELS kaiju), its breath fired from 1.3
    // seconds in for `lasts` ms; none of them a blow at one alone, but at the ground)
    kaiju: {
        label: w`Atomic breath, jaws and roar`,
        attacks: [
            { id: "slam", kind: "colossal", reach: 0, damage: [26, 38], hitAt: 1100, duration: 1600, interval: 1600, stagger: 400, reaction: "crush", animation: "slam" },
            { id: "roar", kind: "colossal", reach: 0, damage: [4, 7], hitAt: 3600, duration: 7600, interval: 7600, stagger: 400, reaction: "crush", animation: "roar" },
            { id: "atomicBreath", kind: "colossal", reach: 0, damage: [18, 28], hitAt: 1300, duration: 6000, interval: 6000, lasts: 3300, stagger: 500, reaction: "fire", animation: "breath", afflict: { kind: "burn", chance: 0.5 } },
        ],
    },
    // (The rift's own, the Behemoth's kind made small, in the Tower of Sar Mordal: a riftling's
    // jaws, laying a wound open; a rift stalker's, and the rift's green fire breathed on whoever
    // stands before it, a roaring stream as a drake's: app/game.js BREATHED)
    riftling: {
        label: w`Jaws`,
        attacks: [melee({ id: "bite", damage: [6, 11], hitAt: 450, duration: 900, interval: 1300, stagger: 200, reaction: "pierce", animation: "melee", afflict: { kind: "bleed", chance: 0.3 } })],
    },
    riftStalker: {
        label: w`Jaws and the rift's fire`,
        attacks: [
            melee({ id: "bite", damage: [10, 17], hitAt: 500, duration: 1000, interval: 1500, stagger: 300, reaction: "pierce", animation: "melee", afflict: { kind: "bleed", chance: 0.4 } }),
            ranged({ id: "riftFire", reach: 7, damage: [12, 20], hitAt: 1300, duration: 3000, interval: 6000, stagger: 400, reaction: "fire", animation: "breath", projectile: { kind: "riftFire", speed: 14 }, afflict: { kind: "burn", chance: 0.6 } }),
        ],
    },
    // (A demon lord's: its burning fists, and hellfire hurled from its hand)
    // (A hell's flayed: creatures.js)
    flayling: {
        label: w`Raw claws`,
        attacks: [eitherOf(
            melee({ id: "rake", damage: [3, 6], hitAt: 400, duration: 850, interval: 1150, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.35 } }),
            melee({ id: "lunge", reach: 2, damage: [5, 9], hitAt: 700, duration: 1200, interval: 2400, stagger: 300, reaction: "pierce", animation: "lunge", afflict: { kind: "bleed", chance: 0.6 } }))],
    },
    cinderHusk: {
        label: w`Smouldering grasp`,
        attacks: [melee({ id: "grasp", damage: [5, 9], hitAt: 550, duration: 1050, interval: 1600, stagger: 250, reaction: "fire", animation: "melee", afflict: { kind: "burn", chance: 0.5 } })],
    },
    pyreAcolyte: {
        label: w`Staff and pyre`,
        attacks: [
            melee({ id: "sweep", damage: [3, 6], hitAt: 700, duration: 1300, interval: 1600, reaction: "crush", animation: "melee" }),
            ranged({ id: "pyre", reach: 8, damage: [4, 8], hitAt: 800, duration: 1600, interval: 2600, reaction: "fire", animation: "cast", projectile: { kind: "fireball", speed: 9 }, afflict: { kind: "burn", chance: 0.5 }, pool: { kind: "lava", ms: 3000, radius: 0.8 } }),
        ],
    },
    ossuaryPriest: {
        label: w`Staff and grave-rot`,
        attacks: [
            melee({ id: "sweep", damage: [4, 7], hitAt: 700, duration: 1300, interval: 1700, reaction: "crush", animation: "melee", afflict: { kind: "disease", chance: 0.25 } }),
            ranged({ id: "rot", reach: 7, damage: [3, 6], hitAt: 800, duration: 1600, interval: 2800, reaction: "arcane", animation: "curse", projectile: { kind: "curse", speed: 7 }, afflict: { kind: "disease", chance: 0.6 } }),
        ],
    },
    dirgeWarden: {
        label: w`Halberd and dirge`,
        attacks: [
            eitherOf(
                melee({ id: "sweep", reach: 2, damage: [8, 13], hitAt: 900, duration: 1700, interval: 2300, stagger: 400, knockdown: 900, reaction: "cleave", animation: "melee" }),
                melee({ id: "thrust", reach: 2, damage: [7, 11], hitAt: 700, duration: 1200, interval: 1900, reaction: "pierce", animation: "lunge", afflict: { kind: "bleed", chance: 0.3 } })),
            ranged({ id: "dirge", reach: 6, damage: [2, 4], hitAt: 900, duration: 1600, interval: 5000, reaction: "arcane", animation: "wail", projectile: { kind: "wail", speed: 7 }, afflict: { kind: "slow", chance: 1, look: "frost" } }),
        ],
    },
    flayedHierarch: {
        label: w`Gilded staff and flaying curse`,
        attacks: [
            melee({ id: "sweep", damage: [8, 13], hitAt: 800, duration: 1500, interval: 2000, stagger: 300, reaction: "crush", animation: "melee", afflict: { kind: "bleed", chance: 0.35 } }),
            ranged({ id: "flay", reach: 7, damage: [5, 9], hitAt: 850, duration: 1600, interval: 3200, reaction: "arcane", animation: "drain", projectile: { kind: "drain", speed: 8 }, afflict: { kind: "wither", chance: 0.6 }, drain: 0.6 }),
        ],
    },
    // (A hell's gorgers: creatures.js. Their maws bite ("bite"), spew ("spew") and roar)
    slagGorger: {
        label: w`Maw and slag`,
        attacks: [
            melee({ id: "bite", damage: [6, 10], hitAt: 550, duration: 1300, interval: 1600, reaction: "pierce", animation: "bite", afflict: { kind: "burn", chance: 0.35 } }),
            ranged({ id: "slag", reach: 6, damage: [4, 8], hitAt: 750, duration: 1800, interval: 3200, reaction: "fire", animation: "spew", projectile: { kind: "lava", speed: 7 }, afflict: { kind: "burn", chance: 0.7 }, pool: { kind: "lava", ms: 4000, radius: 1 } }),
        ],
    },
    forgeBrute: {
        label: w`Club and maw`,
        attacks: [eitherOf(
            melee({ id: "smash", reach: 1.6, damage: [9, 15], hitAt: 1100, duration: 2500, interval: 2600, stagger: 450, knockdown: 1200, reaction: "crush", animation: "melee", afflict: { kind: "burn", chance: 0.4 } }),
            melee({ id: "bite", damage: [6, 10], hitAt: 550, duration: 1300, interval: 1600, reaction: "pierce", animation: "bite" }))],
    },
    chainedGlutton: {
        label: w`Spiked club and devouring maw`,
        attacks: [eitherOf(
            melee({ id: "smash", reach: 1.6, damage: [10, 16], hitAt: 1100, duration: 2500, interval: 2600, stagger: 450, reaction: "crush", animation: "melee", afflict: { kind: "bleed", chance: 0.4 } }),
            melee({ id: "devour", damage: [8, 13], hitAt: 550, duration: 1300, interval: 1900, stagger: 300, reaction: "pierce", animation: "bite", afflict: { kind: "bleed", chance: 0.5 }, drain: 0.5 }))],
    },
    bloatGorger: {
        label: w`Maw and bile`,
        attacks: [
            melee({ id: "bite", damage: [5, 9], hitAt: 550, duration: 1300, interval: 1700, reaction: "pierce", animation: "bite", afflict: { kind: "disease", chance: 0.35 } }),
            ranged({ id: "bile", reach: 6, damage: [3, 6], hitAt: 750, duration: 1800, interval: 3000, reaction: "arcane", animation: "spew", projectile: { kind: "venom", speed: 7 }, afflict: { kind: "poison", chance: 0.8 }, pool: { kind: "venom", ms: 4000, radius: 1 } }),
        ],
    },
    pitRavager: {
        label: w`Club and teeth`,
        attacks: [eitherOf(
            melee({ id: "rend", reach: 1.6, damage: [8, 13], hitAt: 1100, duration: 2500, interval: 2500, stagger: 300, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.5 } }),
            melee({ id: "bite", damage: [6, 10], hitAt: 550, duration: 1300, interval: 1400, reaction: "pierce", animation: "bite", afflict: { kind: "bleed", chance: 0.4 } }))],
    },
    gorgerWarlord: {
        label: w`Spiked club and maw`,
        attacks: [eitherOf(
            melee({ id: "smash", reach: 1.8, damage: [12, 19], hitAt: 1100, duration: 2500, interval: 2600, stagger: 500, knockdown: 1400, reaction: "crush", animation: "melee" }),
            melee({ id: "bite", damage: [9, 14], hitAt: 550, duration: 1300, interval: 1700, reaction: "pierce", animation: "bite", afflict: { kind: "bleed", chance: 0.4 } }))],
    },
    // (The Lord of the Pit's henchmen: creatures.js. Their claws rend, the blow landing two fifths of
    // the way through it, as their model's clip has it)
    henchman: {
        label: w`Claws`,
        attacks: [melee({ id: "rend", damage: [9, 15], hitAt: 780, duration: 2000, interval: 2300, stagger: 350, reaction: "hack", animation: "melee", afflict: { kind: "bleed", chance: 0.35 } })],
    },
    // (A hell's walkers, each level's: creatures.js. Their claws rake, the blow landing three tenths
    // of the way through it, as their model's clip has it)
    hellwalker: {
        label: w`Raking claws`,
        attacks: [melee({ id: "rake", damage: [7, 12], hitAt: 560, duration: 1900, interval: 1900, reaction: "slash", animation: "melee", afflict: { kind: "bleed", chance: 0.3 } })],
    },
    // (The Lord of the Pit, the Infernal Demon: its claws swept, the blow landing a third of the
    // way through, as its model's clips have it; hellfire flung from its hands as they open, six
    // tenths of the way through its spell)
    demonLord: {
        label: w`Burning claws and hellfire`,
        attacks: [
            melee({ id: "smash", damage: [9, 15], hitAt: 500, duration: 1500, interval: 1800, stagger: 450, reaction: "crush", animation: "hammer", afflict: { kind: "burn", chance: 0.5 } }),
            ranged({ id: "hellfire", reach: 8, damage: [7, 12], hitAt: 900, duration: 1500, interval: 3200, stagger: 250, reaction: "fire", animation: "wand", projectile: { kind: "fireball", speed: 12 }, afflict: { kind: "burn", chance: 0.8 } }),
        ],
    },
    // (Vharzul the Greenflame (creatures.js), the Pit's first lord: the Lord of the Pit's claws, a
    // little harder, burning; and the thin places' green fire flung from his hands as they open
    // (riftFire, as the rift's own is), six tenths of the way through his spell, further than the
    // Lord's hellfire. His wings and his ring of green fire are moves of his own (creatures.js `moves`))
    vharzul: {
        label: w`Burning claws and green fire`,
        attacks: [
            melee({ id: "smash", damage: [10, 16], hitAt: 500, duration: 1500, interval: 1800, stagger: 450, reaction: "crush", animation: "hammer", afflict: { kind: "burn", chance: 0.5 } }),
            ranged({ id: "greenfire", reach: 10, damage: [8, 13], hitAt: 900, duration: 1500, interval: 3400, stagger: 250, reaction: "fire", animation: "wand", projectile: { kind: "riftFire", speed: 13 }, afflict: { kind: "burn", chance: 0.8 } }),
        ],
    },
    // (A hell's cerberus, the Halls of Bone's master (creatures.js): up close, its three heads
    // snapping together (the jaws shut a little over half way through, Attack 3's first snap), or a
    // lunge, its forelegs thrown forward and its middle head snapping low (nearly half way through,
    // Attack 1), knocking whoever it catches back a step and laying a wound open; further off, fire
    // breathed from its middle head, its flames out from 0.9 seconds into its clip (beasts/model.js
    // MODELS cerberus `fire`), setting whoever it reaches burning. All three heads' fire at once is a
    // move of its own (creatures.js HOUND_INFERNO))
    cerberus: {
        label: w`Three jaws and hellfire`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [8, 13], hitAt: 650, duration: 1150, interval: 1700, stagger: 300, reaction: "hack", animation: "bite", afflict: { kind: "bleed", chance: 0.35 } }),
                melee({ id: "lunge", reach: 2, damage: [9, 14], hitAt: 680, duration: 1500, interval: 1900, stagger: 450, reaction: "pierce", animation: "lunge", afflict: { kind: "bleed", chance: 0.4 } }),
            ),
            ranged({ id: "breath", reach: 9, damage: [6, 10], hitAt: 1100, duration: 2500, interval: 6500, stagger: 300, reaction: "fire", animation: "breath", projectile: { kind: "flame", speed: 14 }, afflict: { kind: "burn", chance: 0.8 } }),
        ],
    },
    // (Ashmaw, the Hound Unchained (creatures.js): the Halls' hound's bites, lunge and fire, harder,
    // its fire setting whoever it reaches burning every time. Its leap and its three heads' fire at
    // once are moves of its own (creatures.js `moves`))
    ashmaw: {
        label: w`Three jaws and hellfire`,
        attacks: [
            eitherOf(
                melee({ id: "bite", damage: [11, 17], hitAt: 650, duration: 1150, interval: 1600, stagger: 350, reaction: "hack", animation: "bite", afflict: { kind: "bleed", chance: 0.4 } }),
                melee({ id: "lunge", reach: 2, damage: [12, 19], hitAt: 680, duration: 1500, interval: 1800, stagger: 500, reaction: "pierce", animation: "lunge", afflict: { kind: "bleed", chance: 0.45 } }),
            ),
            ranged({ id: "breath", reach: 10, damage: [9, 14], hitAt: 1100, duration: 2500, interval: 6000, stagger: 350, reaction: "fire", animation: "breath", projectile: { kind: "flame", speed: 14 }, afflict: { kind: "burn", chance: 1 } }),
        ],
    },
    // (The Demon Boss, the Breach's master (creatures.js demonBoss): one of its three blows at
    // random, each landing where its model's clip has it: its right claw raked across before it (a
    // little over a second in, Attack 2), laying a wound open; both claws swept round from the side
    // (a second and a half in, Attack 1), knocking whoever it catches back a step; or its fist
    // brought down overhead (well over a second in, Attack 3), knocking them off their feet and
    // setting them burning. Its leap and its hellfire's flare are moves of its own (creatures.js
    // DEMON_LEAP, DEMON_FLARE))
    demonBoss: {
        label: w`Burning claws`,
        attacks: [
            {
                kind: "melee",
                reach: 2,
                either: [
                    melee({ id: "rake", reach: 2, damage: [8, 13], hitAt: 1050, duration: 1900, interval: 2200, stagger: 350, reaction: "slash", animation: "rake", afflict: { kind: "bleed", chance: 0.35 } }),
                    melee({ id: "sweep", reach: 2, damage: [7, 12], hitAt: 1150, duration: 2200, interval: 2500, stagger: 500, reaction: "crush", animation: "sweep" }),
                    melee({ id: "smash", reach: 2, damage: [10, 16], hitAt: 1350, duration: 2100, interval: 2600, stagger: 450, knockdown: 1000, reaction: "crush", animation: "smash", afflict: { kind: "burn", chance: 0.5 } }),
                ],
            },
        ],
    },
    // (Ashkhar the Bellbound (creatures.js ashkhar): the Breach demon's three blows, harder, and cold
    // where its fire was smothered to frost under the Order of the Bell's chains, its fist's blow
    // chilling whoever it lays low, slowing them. Its leap and its frost's flare are moves of its own
    // (creatures.js `moves`))
    ashkhar: {
        label: w`Frozen claws`,
        attacks: [
            {
                kind: "melee",
                reach: 2,
                either: [
                    melee({ id: "rake", reach: 2, damage: [10, 16], hitAt: 1050, duration: 1900, interval: 2100, stagger: 400, reaction: "slash", animation: "rake", afflict: { kind: "bleed", chance: 0.4 } }),
                    melee({ id: "sweep", reach: 2, damage: [9, 15], hitAt: 1150, duration: 2200, interval: 2400, stagger: 550, reaction: "crush", animation: "sweep" }),
                    melee({ id: "smash", reach: 2, damage: [12, 19], hitAt: 1350, duration: 2100, interval: 2500, stagger: 500, knockdown: 1000, reaction: "crush", animation: "smash", afflict: { kind: "slow", chance: 0.6, look: "frost" } }),
                ],
            },
        ],
    },
    // (The Stone Golem of Harrowstone: creatures.js. Up close, one of its three blows at random, each
    // landing where its model's clip has it: its hammer thrust down over its shoulder (the blow
    // well over half way through, Attack 3), swept round at its side (two fifths of the way,
    // Attack 1), knocking whoever it catches off their feet, or brought down on the ground before
    // it as it crouches (a third of the way, the end of Attack 5), the ground heaving under
    // everyone round where it lands (`quake`: battle.js #quake), throwing them. Further off, a
    // boulder torn out of the ground and hurled (a chain of its clips: beasts/model.js `chains`),
    // let go seven tenths of the way through, landing where its target stood as it let go
    // (battle.js BOMBS boulder): out of the way of it, it misses)
    stoneGolem: {
        label: w`Hammer and boulders`,
        attacks: [
            {
                kind: "melee",
                reach: 2,
                either: [
                    melee({ id: "smash", reach: 2, damage: [12, 19], hitAt: 1140, duration: 2000, interval: 2400, stagger: 450, reaction: "crush", animation: "smash" }),
                    melee({ id: "sweep", reach: 2, damage: [10, 16], hitAt: 1090, duration: 2600, interval: 2800, stagger: 500, knockdown: 1400, reaction: "crush", animation: "sweep" }),
                    melee({ id: "pound", reach: 2, damage: [14, 22], hitAt: 860, duration: 2400, interval: 3200, stagger: 500, reaction: "crush", animation: "pound", quake: { ahead: 1.6, radius: 3.5, toss: 1.2, kind: "golemPound" } }),
                ],
            },
            ranged({ id: "boulder", reach: 24, least: 5, damage: [12, 20], hitAt: 1890, duration: 2600, interval: 7000, stagger: 400, reaction: "crush", animation: "heave", bomb: "boulder" }),
        ],
    },
    // (The River of Fire's master, the Greater Demon: the Lord of the Pit's fists and hellfire as
    // they were, a little less hard, its hit points a master's three times: dungeons/play.js
    // CHAMPIONS)
    greaterDemon: {
        label: w`Burning fists and hellfire`,
        attacks: [
            melee({ id: "smash", damage: [8, 13], hitAt: 640, duration: 1100, interval: 1600, stagger: 450, reaction: "crush", animation: "hammer", afflict: { kind: "burn", chance: 0.5 } }),
            ranged({ id: "hellfire", reach: 8, damage: [6, 10], hitAt: 700, duration: 1300, interval: 3200, stagger: 250, reaction: "fire", animation: "wand", projectile: { kind: "fireball", speed: 12 }, afflict: { kind: "burn", chance: 0.8 } }),
        ],
    },
    // (The orcs on a dungeon's throne (creatures.js): a great axe in both hands, swept, chopped down
    // or spun round low, the blow landing nearly two fifths of the way through, as their model's
    // clips have it; their stand-ins holding a battle axe. The Warlord's the heavier, the Reaver's
    // the quicker)
    orcWarlord: {
        label: w`Great axe`,
        equipment: ["battleAxe"],
        attacks: [melee({ id: "cleave", damage: [10, 17], hitAt: 720, duration: 1900, interval: 2100, stagger: 400, reaction: "chop", animation: "hammer", afflict: { kind: "bleed", chance: 0.3 } })],
    },
    orcReaver: {
        label: w`Great axe`,
        equipment: ["battleAxe"],
        attacks: [melee({ id: "hack", damage: [8, 14], hitAt: 640, duration: 1700, interval: 1800, stagger: 300, reaction: "chop", animation: "hammer", afflict: { kind: "bleed", chance: 0.35 } })],
    },
    // (The Orc King (creatures.js): his great axe chopped down, swept, backhanded (each nearly two
    // fifths of the way through its clip, as his model has it: beasts/model.js), or in a combo of
    // three blows (`blows`: each when it lands, its share of the blow's harm), a third flurry ending
    // in a kick that throws; or a kick alone, throwing whoever it lands on back (`toss`). His leap
    // and his spin are moves of his own (creatures.js `moves`))
    orcKing: {
        label: w`Great axe`,
        equipment: ["battleAxe"],
        attacks: [
            {
                kind: "melee",
                reach: MELEE_REACH,
                either: [
                    melee({ id: "chop", damage: [13, 21], hitAt: 640, duration: 1750, interval: 2000, stagger: 450, reaction: "chop", animation: "chop", afflict: { kind: "bleed", chance: 0.35 } }),
                    melee({ id: "sweep", damage: [11, 18], hitAt: 720, duration: 1800, interval: 2000, stagger: 400, reaction: "chop", animation: "sweep" }),
                    melee({ id: "backhand", damage: [10, 16], hitAt: 620, duration: 1700, interval: 1900, stagger: 400, reaction: "chop", animation: "backhand" }),
                    melee({ id: "combo", damage: [12, 19], hitAt: 530, duration: 2600, interval: 2900, stagger: 350, reaction: "chop", animation: "combo", blows: [{ at: 530, share: 0.45 }, { at: 1070, share: 0.45 }, { at: 1890, share: 0.7 }] }),
                    melee({ id: "flurry", damage: [12, 19], hitAt: 500, duration: 2300, interval: 2600, stagger: 350, reaction: "chop", animation: "flurry", blows: [{ at: 500, share: 0.45 }, { at: 1200, share: 0.45 }, { at: 1720, share: 0.35, toss: 1 }] }),
                    melee({ id: "kick", damage: [6, 10], hitAt: 540, duration: 1250, interval: 1500, stagger: 300, reaction: "punch", animation: "kick", toss: 1.1 }),
                ],
            },
        ],
    },
    // (His champions (creatures.js orcIronjaw, orcBloodtusk), drawn from his model: their axes swept
    // and chopped as his are, a kick that throws now and then)
    orcChampion: {
        label: w`Great axe`,
        equipment: ["battleAxe"],
        attacks: [
            {
                kind: "melee",
                reach: MELEE_REACH,
                either: [
                    melee({ id: "chop", damage: [9, 15], hitAt: 640, duration: 1750, interval: 2000, stagger: 400, reaction: "chop", animation: "chop", afflict: { kind: "bleed", chance: 0.3 } }),
                    melee({ id: "sweep", damage: [8, 13], hitAt: 720, duration: 1800, interval: 2000, stagger: 350, reaction: "chop", animation: "sweep" }),
                    melee({ id: "kick", damage: [4, 7], hitAt: 540, duration: 1250, interval: 1500, stagger: 300, reaction: "punch", animation: "kick", toss: 0.9 }),
                ],
            },
        ],
    },
    // (His raiders (creatures.js orcRaider): a cleaver each, hacked as a goblin's is, harder)
    orcRaider: {
        label: w`Orc cleaver`,
        equipment: ["cleaver"],
        attacks: [melee({ id: "hack", damage: [6, 11], hitAt: 520, duration: 900, interval: 1400, stagger: 250, reaction: "hack", animation: "cleaver", afflict: { kind: "bleed", chance: 0.15 } })],
    },
    // (The Order of the Bell (creatures.js bellInitiate and the rest), each blow when their model's
    // clips land it (beasts/model.js order: each clip cut off once its blows are struck). An
    // initiate's knife, cut, slashed and back, or in a flurry of two, quick and light. A brother's
    // sword the same, harder, and his heater shield driven into whoever's before him now and then,
    // throwing them back. A spear-brother's spear, reaching further: thrust twice, jabbed twice, or
    // driven in. A bowman's arrows, drawn and loosed, from as far as a bow shoots. The Black Choir's
    // morning stars, cut, slashed and back, in a flurry, or with the shield, each crushing, heavier
    // than a brother's. Their stand-ins holding a cleaver, a sword, a staff for a spear, a bow, a war
    // hammer)
    bellKnife: {
        label: w`Knife`,
        equipment: ["cleaver"],
        attacks: [
            {
                kind: "melee",
                reach: MELEE_REACH,
                either: [
                    melee({ id: "cut", damage: [4, 7], hitAt: 640, duration: 1300, interval: 1500, stagger: 150, reaction: "slash", animation: "cut", afflict: { kind: "bleed", chance: 0.2 } }),
                    melee({ id: "slash", damage: [5, 8], hitAt: 560, duration: 1700, interval: 1900, stagger: 150, reaction: "slash", animation: "slash", blows: [{ at: 560, share: 0.55 }, { at: 1200, share: 0.55 }] }),
                    melee({ id: "flurry", damage: [4, 7], hitAt: 400, duration: 1400, interval: 1600, stagger: 120, reaction: "slash", animation: "flurry", blows: [{ at: 400, share: 0.55 }, { at: 800, share: 0.55 }] }),
                ],
            },
        ],
    },
    bellSword: {
        label: w`Sword and shield`,
        equipment: ["sword", "kiteShield"],
        attacks: [
            {
                kind: "melee",
                reach: MELEE_REACH,
                either: [
                    melee({ id: "cut", damage: [8, 13], hitAt: 640, duration: 1300, interval: 1600, stagger: 250, reaction: "slash", animation: "cut" }),
                    melee({ id: "slash", damage: [9, 14], hitAt: 560, duration: 1700, interval: 2000, stagger: 250, reaction: "slash", animation: "slash", blows: [{ at: 560, share: 0.55 }, { at: 1200, share: 0.6 }] }),
                    melee({ id: "flurry", damage: [8, 13], hitAt: 400, duration: 1400, interval: 1700, stagger: 200, reaction: "slash", animation: "flurry", blows: [{ at: 400, share: 0.55 }, { at: 800, share: 0.55 }] }),
                    melee({ id: "bash", damage: [6, 10], hitAt: 320, duration: 1300, interval: 1800, stagger: 400, reaction: "crush", animation: "bash", blows: [{ at: 320, share: 0.45, toss: 0.7 }, { at: 640, share: 0.6 }] }),
                ],
            },
        ],
    },
    // (A mace-brother's morning star, swung as a brother's sword is, its blows crushing: partly
    // through armour, staggering longer; his shield driven into whoever's before him as a
    // brother's is)
    bellMace: {
        label: w`Morning star and shield`,
        equipment: ["mace", "kiteShield"],
        attacks: [
            {
                kind: "melee",
                reach: MELEE_REACH,
                either: [
                    melee({ id: "cut", damage: [9, 14], hitAt: 640, duration: 1300, interval: 1700, stagger: 350, crushing: 0.25, reaction: "bludgeon", animation: "cut" }),
                    melee({ id: "slash", damage: [10, 15], hitAt: 560, duration: 1700, interval: 2100, stagger: 350, crushing: 0.25, reaction: "bludgeon", animation: "slash", blows: [{ at: 560, share: 0.55 }, { at: 1200, share: 0.6 }] }),
                    melee({ id: "flurry", damage: [9, 14], hitAt: 400, duration: 1400, interval: 1800, stagger: 300, crushing: 0.25, reaction: "bludgeon", animation: "flurry", blows: [{ at: 400, share: 0.55 }, { at: 800, share: 0.55 }] }),
                    melee({ id: "bash", damage: [6, 10], hitAt: 320, duration: 1300, interval: 1800, stagger: 400, reaction: "crush", animation: "bash", blows: [{ at: 320, share: 0.45, toss: 0.7 }, { at: 640, share: 0.6 }] }),
                ],
            },
        ],
    },
    bellSpear: {
        label: w`Spear and shield`,
        equipment: ["staff", "kiteShield"],
        attacks: [
            {
                kind: "melee",
                reach: 1.8,
                either: [
                    melee({ id: "thrust", reach: 1.8, damage: [9, 14], hitAt: 560, duration: 1700, interval: 1900, stagger: 300, reaction: "pierce", animation: "thrust", blows: [{ at: 560, share: 0.6 }, { at: 1160, share: 0.55 }] }),
                    melee({ id: "jab", reach: 1.8, damage: [8, 13], hitAt: 640, duration: 1800, interval: 2000, stagger: 250, reaction: "pierce", animation: "jab", blows: [{ at: 640, share: 0.55 }, { at: 1240, share: 0.55 }] }),
                    melee({ id: "drive", reach: 1.8, damage: [10, 16], hitAt: 680, duration: 1900, interval: 2200, stagger: 350, reaction: "pierce", animation: "drive", blows: [{ at: 680, share: 0.6 }, { at: 1320, share: 0.6 }], afflict: { kind: "bleed", chance: 0.25 } }),
                ],
            },
        ],
    },
    // (A rider of the Bell's sword, from the saddle of a barded warhorse: two cuts down at whoever's
    // by the horse's side as it canters, each landing when its clip has it, 0.7 s into the 1.3 s of
    // it played (beasts/model.js `spans`); reaching further than a man on foot does, from up there.
    // The Black Choir's rider's harder)
    riderSword: {
        label: w`Sword from the saddle`,
        equipment: ["sword", "kiteShield"],
        attacks: [
            {
                kind: "melee",
                reach: 2.2,
                either: [
                    melee({ id: "ride", reach: 2.2, damage: [14, 22], hitAt: 700, duration: 1300, interval: 1700, stagger: 450, reaction: "slash", animation: "ride" }),
                    melee({ id: "sweep", reach: 2.2, damage: [15, 24], hitAt: 700, duration: 1300, interval: 1800, stagger: 500, reaction: "slash", animation: "sweep", toss: 0.5 }),
                ],
            },
        ],
    },
    choirRiderSword: {
        label: w`Sword from the saddle`,
        equipment: ["sword", "kiteShield"],
        attacks: [
            {
                kind: "melee",
                reach: 2.2,
                either: [
                    melee({ id: "ride", reach: 2.2, damage: [17, 26], hitAt: 700, duration: 1300, interval: 1700, stagger: 500, reaction: "slash", animation: "ride" }),
                    melee({ id: "sweep", reach: 2.2, damage: [18, 28], hitAt: 700, duration: 1300, interval: 1800, stagger: 550, reaction: "slash", animation: "sweep", toss: 0.6 }),
                ],
            },
        ],
    },
    bellBow: {
        label: w`Longbow`,
        equipment: ["bow", "quiver"],
        attacks: [ranged({ id: "arrow", reach: 13.5, damage: [7, 12], hitAt: 1200, duration: 1700, interval: 2300, stagger: 200, reaction: "pierce", animation: "shoot", projectile: { kind: "arrow", speed: 22 } })],
    },
    choirMace: {
        label: w`Morning star and shield`,
        equipment: ["warHammer", "kiteShield"],
        attacks: [
            {
                kind: "melee",
                reach: MELEE_REACH,
                either: [
                    melee({ id: "cut", damage: [12, 19], hitAt: 640, duration: 1300, interval: 1700, stagger: 400, reaction: "crush", animation: "cut" }),
                    melee({ id: "slash", damage: [13, 21], hitAt: 560, duration: 1700, interval: 2100, stagger: 400, reaction: "crush", animation: "slash", blows: [{ at: 560, share: 0.55 }, { at: 1200, share: 0.65 }] }),
                    melee({ id: "flurry", damage: [12, 19], hitAt: 400, duration: 1400, interval: 1800, stagger: 350, reaction: "crush", animation: "flurry", blows: [{ at: 400, share: 0.5 }, { at: 800, share: 0.6 }] }),
                    melee({ id: "bash", damage: [9, 14], hitAt: 320, duration: 1300, interval: 1900, stagger: 450, reaction: "crush", animation: "bash", blows: [{ at: 320, share: 0.45, toss: 0.9 }, { at: 640, share: 0.65 }] }),
                ],
            },
        ],
    },
    // (Prior Osric Vane, the Voice of the Bell (creatures.js priorVane): his war mace and shield,
    // each blow at its clip's own moment (beasts/model.js priorVane): a swing wound up from behind,
    // landing 1.15 s in (his cut); a swing and a blow back (his slash); two blows from on high (his
    // flurry); and four together (his combo). Slower than a knight's and heavier for it, his blows
    // land as hard over a fight as the Choir's morning star did in his hand. His toll is a move of
    // his own (creatures.js `moves`))
    priorMace: {
        label: w`War mace and shield`,
        equipment: ["warHammer", "kiteShield"],
        attacks: [
            {
                kind: "melee",
                reach: MELEE_REACH,
                either: [
                    melee({ id: "cut", damage: [21, 32], hitAt: 1150, duration: 2000, interval: 2400, stagger: 500, reaction: "crush", animation: "cut" }),
                    melee({ id: "slash", damage: [18, 29], hitAt: 800, duration: 2000, interval: 2400, stagger: 450, reaction: "crush", animation: "slash", blows: [{ at: 800, share: 0.6 }, { at: 1450, share: 0.65 }] }),
                    melee({ id: "flurry", damage: [17, 26], hitAt: 450, duration: 1600, interval: 2000, stagger: 400, reaction: "crush", animation: "flurry", blows: [{ at: 450, share: 0.5 }, { at: 900, share: 0.6 }] }),
                    melee({ id: "combo", damage: [16, 25], hitAt: 300, duration: 2600, interval: 3000, stagger: 450, reaction: "crush", animation: "combo", blows: [{ at: 300, share: 0.35 }, { at: 750, share: 0.35 }, { at: 1550, share: 0.5 }, { at: 2100, share: 0.6 }] }),
                ],
            },
        ],
    },
});

/** A weapon (a WEAPONS key) or a creature's own (a NATURAL key), or null. */
export const weaponOf = (id) => (id ? (WEAPONS[id] ?? NATURAL[id] ?? null) : null);

/** The weapons a new character can start with, in the order to offer them. */
export const STARTING_WEAPONS = Object.freeze(["sword", "staff", "wand", "grimoire", "hammer", "bow", "gauntlets", "boots"]);

/** The damage range halfway between two attacks' (each end may come to a half). */
export const averageDamage = (a, b) => [(a.damage[0] + b.damage[0]) / 2, (a.damage[1] + b.damage[1]) / 2];

/**
 * What a character fights with: its weapon's attacks (a WEAPONS key, or none) and, wearing
 * spiked boots (`boots`, or the "boots" weapon itself), kicks. A list of attacks in the order
 * they're preferred; an entry with `either` is one of those attacks, chosen at random each time
 * (kicks and a melee weapon's blows, each with the damage halfway between theirs).
 */
export function armsOf(weapon, boots = false) {
    const kick = WEAPONS.boots.attacks[0];
    const attacks = weaponOf(weapon)?.attacks ?? [];

    if (!boots || weapon === "boots") {
        return attacks;
    }

    if (!attacks.some((attack) => attack.kind === "melee")) {
        // Kicking whoever's next to it (first: a ranged attack reaches them too)
        return [kick, ...attacks];
    }

    return attacks.map((attack) => {
        if (attack.kind !== "melee") {
            return attack;
        }

        const damage = averageDamage(attack, kick);

        return { kind: "melee", reach: Math.max(attack.reach, kick.reach), either: [{ ...attack, damage }, { ...kick, damage }] };
    });
}

/** How far apart two squares are for an attack: rings of squares round `from` ([x, y]). */
export const ringsApart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

/** Straight-line distance between two squares' middles. */
export const distanceBetween = (a, b) => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));

/**
 * Can an attack from square `from` reach square `to`? Melee reaches the squares touching the
 * attacker's; ranged, squares whose middles are within its reach, and no nearer than its `least`
 * if it has one (sight is checked separately).
 */
export function inReach(attack, from, to) {
    const rings = ringsApart(from, to);

    if (rings === 0) {
        return false;
    }

    if (attack.kind === "melee") {
        return rings <= attack.reach;
    }

    const distance = distanceBetween(from, to);

    return distance <= attack.reach && distance >= (attack.least ?? 0);
}

// A weapon's attacks (a WEAPONS or NATURAL key) or a character's (armsOf)
const listOf = (arms) => (typeof arms === "string" ? weaponOf(arms).attacks : (arms ?? []));

/**
 * The first attack that reaches from one square to another, of a weapon (a WEAPONS key) or a
 * character's (armsOf), or null. Where that's one of two (`either`), one at random (`random`:
 * createRandom's; without it, the first).
 */
export function chooseAttack(arms, from, to, random = null) {
    const list = listOf(arms);
    let attack = null;

    for (let k = 0; k < list.length; k++) {
        if (inReach(list[k], from, to)) {
            attack = list[k];
            break;
        }
    }

    if (attack?.either) {
        return random ? random.pick(attack.either) : attack.either[0];
    }

    return attack;
}

/** The furthest any attack of a weapon (a WEAPONS key) or a character's (armsOf) reaches, in squares (0: none). */
export function longestReach(arms) {
    const list = listOf(arms);
    let longest = 0;

    for (let k = 0; k < list.length; k++) {
        longest = Math.max(longest, list[k].reach);
    }

    return longest;
}

/** How long from one blow of an attack to the next (ms), sooner by a `haste` (a share: core/gear.js Swift), never sooner than the blow itself takes. */
export const blowEvery = (attack, haste = 0) => Math.max(attack.duration ?? 0, Math.round(attack.interval * (1 - (haste || 0))));

/**
 * Roll an attack's damage: a whole number from its least to its most, each equally likely. (An
 * averaged range with halves: a number between them, rounded.)
 */
export function rollDamage(attack, random) {
    const [least, most] = attack.damage;

    if (Number.isInteger(least) && Number.isInteger(most)) {
        return random.int(least, most);
    }

    return Math.round(random.range(least, most));
}
