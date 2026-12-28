# The wilds

Out of town the world has creatures in it: wolves on the roads, bears in the woods, slimes in the
meadows, and each people's own strange things in the wilds of their lands. They're about as strong
as a new adventurer near home and stronger the further out, with the mightiest kept to the
perilous places for players near the height of their power. This covers what they are, where and
how strong, how they behave, how they're kept about the players, and how they're built and
animated.

The code: `client/js/core/creatures.js` (what each is), `core/battle.js` (how they fight),
`core/host.js` (keeping them about the players, and the elites), `core/director.js` (what the wilds
deal as a player crosses them), `core/caches.js` (the adventurers'
caches and the brigands keeping them), `core/weapons.js` `NATURAL` (their fangs, claws
and breath), `core/afflictions.js` (what lingers after their blows, and the cures),
`client/js/beasts/` (how each looks and moves), and `world/effects.js`, `world/ailments3d.js`
(their fire, venom, webs and roots, and what shows on whoever they hit). The model viewer
(`model-viewer.html`, *The model viewer* below) shows every one, doing everything it does.

## The creatures

Hit points are at the first tier (each tier up multiplies them, and the blows, by 1.18: about a
third more to beat). "Pack" is how many come together at their least tier; packs grow by one every
two tiers above it, up to their most.

| Creature | HP | Temper | Pack | Tiers | Where |
| --- | --- | --- | --- | --- | --- |
| Giant rat | 22 | aggressive | 1–2 | 1–3 | anywhere |
| Porcupine | 34 | defensive | 1 | 1–3 | woods, meadow, heath, farmland, elfwood, tundra |
| Green slime | 30 | defensive | 1–2 | 1–3 | meadow, farmland, woods, marsh, jungle, elfwood |
| Bat swarm | 26 | aggressive | 1 | 1–4 | anywhere |
| Wolf | 24 | aggressive | 2–4 | 2–5 | woods, tundra, heath, elfwood, meadow, snow, darkwood |
| Wild boar | 44 | territorial | 1–2 | 2–5 | woods, farmland, meadow, heath, jungle |
| Adder | 20 | territorial | 1 | 2–6 | heath, meadow, marsh, savannah, badlands, jungle, farmland |
| Bandit | 32 | aggressive | 1–3 | 2–7 | farmland, meadow, woods, heath |
| Brown bear | 60 | territorial | 1 | 3–7 | woods, mountain, tundra, elfwood, darkwood |
| Puma | 40 | territorial | 1 | 3–7 | mountain, woods, heath, badlands, darkwood |
| Dire wolf | 30 | aggressive | 1–3 | 3–8 | tundra, snow, woods, heath, mountain |
| Werewolf | 64 | aggressive | 3–5, with its wolves | 5–9 | woods, darkwood, heath, tundra, elfwood, mountain, meadow; only by night |
| Goblin raider | 26 | aggressive | 2–5 | 3–8 | heath, mountain, badlands, woods |
| Goblin bomber | 22 | aggressive | among goblin raiders | 3–8 | with goblins (*Goblins*, below) |
| Goblin King | 34 | aggressive | leads goblins | 3–8 | the goblins' elite (*Goblins*, below) |
| Skeleton | 34 | aggressive | 1–3 | 3–9 | marsh, heath, tundra |
| Cultist | 28 | aggressive | 1–3 | 3–8 | marsh, jungle, darkwood, volcanic |
| Troll | 90 | aggressive | 1–2 | 4–9 | mountain, snow, tundra, heath |
| Ogre | 80 | aggressive | 1–2 | 4–9 | badlands, heath, mountain, savannah, marsh |
| Wyvern | 60 | aggressive | 1–2 | 5–9 | mountain, badlands, volcanic, snow |
| Black shuck | 50 | aggressive | 1 | 3–8 | the humans' wilds only |
| Boggart | 30 | territorial | 1 | 1–6 | the humans' wilds only |
| Badger | 30 | territorial | 1 | 1–4 | the humans' wilds only: woods, heath, meadow |
| Wild bull | 56 | territorial | 1–2 | 2–6 | the humans' wilds only: meadow, farmland |
| Rook flock | 24 | territorial | 1 | 1–4 | the humans' wilds only: farmland, meadow |
| Knucker | 70 | territorial | 1 | 3–8 | the humans' wilds only: woods, marsh, meadow |
| Hodmedod | 44 | aggressive | 1 | 2–7 | the humans' wilds only: farmland, at night |
| Will-o'-wisp | 22 | aggressive | 1–2 | 1–7 | the elves' wilds only |
| Blighted treant | 80 | territorial | 1 | 4–9 | the elves' wilds only |
| Mandrake | 20 | defensive | 1–2 | 1–4 | the elves' wilds only: elfwood |
| Hound of Annwn | 28 | aggressive | 2–4 | 3–7 | the elves' wilds only |
| Pixie swarm | 20 | territorial | 1 | 1–4 | the elves' wilds only: elfwood, meadow |
| Hart | 40 | territorial | 1–3 | 2–5 | the elves' wilds only: meadow, elfwood |
| Kelpie | 62 | aggressive | 1 | 3–8 | the elves' wilds only |
| Cave spider | 24 | territorial | 1–4 | 1–7 | the dark elves' wilds only |
| Shadow stalker | 50 | aggressive | 1 | 4–9 | the dark elves' wilds only |
| Cave olm | 26 | territorial | 1–2 | 1–4 | the dark elves' wilds only |
| Giant centipede | 26 | aggressive | 1–2 | 1–5 | the dark elves' wilds only |
| Basilisk | 44 | territorial | 1 | 3–7 | the dark elves' wilds only |
| Draugr | 72 | aggressive | 1–2 | 4–9 | the dark elves' wilds only |
| Mare | 34 | aggressive | 1 | 2–6 | the dark elves' wilds only, at night |
| Hyena | 22 | aggressive | 2–5 | 1–7 | the cat folk's wilds only |
| Sand scorpion | 30 | territorial | 1–2 | 1–7 | the cat folk's wilds only |
| Jackal | 18 | aggressive | 2–4 | 1–4 | the cat folk's wilds only |
| Cape buffalo | 64 | territorial | 1–3 | 3–7 | the cat folk's wilds only |
| Nandi bear | 62 | aggressive | 1 | 4–8 | the cat folk's wilds only |
| Locust swarm | 22 | aggressive | 1 | 1–4 | the cat folk's wilds only |
| Spitting cobra | 30 | territorial | 1 | 2–6 | the cat folk's wilds only |
| Bog frog | 28 | territorial | 1–2 | 1–6 | the lizard folk's wilds only |
| Marsh crocodile | 60 | territorial | 1 | 3–8 | the lizard folk's wilds only |
| Giant leech | 20 | territorial | 1–2 | 1–3 | the lizard folk's wilds only: marsh |
| Jaguar | 42 | territorial | 1 | 2–6 | the lizard folk's wilds only: jungle |
| Great boa | 58 | territorial | 1 | 4–8 | the lizard folk's wilds only |
| Bloodfly swarm | 18 | aggressive | 1 | 1–4 | the lizard folk's wilds only: jungle, marsh |
| Ahuizotl | 38 | territorial | 1–2 | 3–7 | the lizard folk's wilds only: marsh, jungle |
| Magma slime | 45 | territorial | 1–2 | 1–8 | the orcs' wilds only |
| Rock tusker | 80 | territorial | 1 | 4–9 | the orcs' wilds only |
| Gila monster | 30 | defensive | 1 | 1–4 | the orcs' wilds only: badlands, heath |
| Salamander | 32 | territorial | 1–2 | 2–6 | the orcs' wilds only: volcanic, badlands |
| Death worm | 40 | territorial | 1 | 2–6 | the orcs' wilds only: badlands |
| Vulture flock | 30 | aggressive | 1 | 1–4 | the orcs' wilds only: badlands, heath |
| Chimera | 85 | aggressive | 1 | 5–9 | the orcs' wilds only: volcanic, badlands |
| Giant ant | 24 | aggressive | an ants' nest's packs | 1–9 | the ants' nests only (docs/DUNGEONS.md) |
| Great centipede | 52 | aggressive | an ants' nest's packs | 3–10 | the ants' nests only |
| Dungeon spider | 32 | aggressive | an ants' nest's spider packs | 2–10 | the ants' nests only |
| Elite dungeon spider | 72 | aggressive | leads each spider pack | 3–10 | the ants' nests only |
| Giant cockroach | 22 | aggressive | an ants' nest's packs, 3–5 | 1–8 | the ants' nests only |
| Dungeon wasp | 26 | aggressive | an ants' nest's packs, 2–4 | 2–10 | the ants' nests only |
| Dungeon scorpion | 64 | aggressive | an ants' nest's packs, 1–2 | 3–10 | the ants' nests only |
| Black widow | 54 | aggressive | alone under a gallery's roof, lurking; or a mini-boss, the Widow matriarch | 3–10 | the ants' nests only |
| Ant Monster | 96 | aggressive | 1, calling its flock | 4–10 | the ants' nests: their boss |
| Egg clutch, egg sac, soul jar | 40, 34, 44 | none: never moves or strikes, hatching what's in it now and then | set out as a boss's fight has them | at its boss's tier | a dungeon boss's arena only: the Ant Monster's, the Broodmother's, the Tomb Lord's (docs/DUNGEONS.md *Every boss's fight*) |
| Restless ghost | 26 | aggressive | 1–2 | 3–9 | the ruins, ruined castles and graveyards, with their dead |
| Wraith | 46 | aggressive | 1 | 5–10 | the ruins and ruined castles, with their dead |
| Drake | 90 | aggressive | 1 | 10 | the drake's lair |
| Dreadthorn | 220 | aggressive | 1 | 10 | a Dreadthorn's lair |
| Wight lord | 70 | aggressive | 1 | 9–10 | the ruined castles |
| High priest of the cult | 80 | aggressive | 1, with six of the faithful | 10 | a hell's way in, by night (docs/DUNGEONS.md *Hells*) |
| Frost troll | 75 | aggressive | 1 | 9–10 | the high snows |
| Mythril golem | 130 | aggressive | 1 | 6–9 | mountain, snow, tundra; and the caves (*The crafters' quarry*, below) |
| Adamantite golem | 130 | aggressive | 1 | 8–10 | volcanic, badlands, mountain; and the caves |
| Orichalcum colossus | 130 | aggressive | 1 | 10 | the burning lands far out, perilous; and a hell's River of Fire |
| Gilded scarab | 22 | aggressive | 2–4 | 3–7 | the cat folk's wilds only |
| Ironbark treant | 80 | territorial | 1 | 6–9 | the orcs' wilds only |
| Ghostwood treant | 80 | territorial | 1 | 8–10 | darkwood, marsh, only by night; and the ancient temples |
| Sylvan ancient | 80 | territorial | 1 | 8–10 | the elves' wilds only, perilous |
| Gloomweaver | 80 | aggressive | 1 | 8–10 | the dark elves' wilds only, perilous; and the ants' nests |
| Moon moth | 70 | aggressive | 1 | 8–10 | elfwood, meadow, only by night, perilous |

A few do something besides biting and clawing: the adder, bog frog, magma slime, salamander,
death worm and knucker spit (venom, venom, lava, fire, acid, venom), a spitting cobra spits venom
in the eyes (staggering whoever it catches, and leaving none lying), a mandrake shrieks
(staggering whoever's near), a pixie swarm dazzles (staggering and slowing whoever's near: led
astray), a basilisk's glare staggers and slows whoever meets it, a great boa and a knucker throw
their coils round whoever they're after (crushing and slowing them), a kelpie's bite and an
ahuizotl's tail-hand drag whoever they hold (slowing them), a chimera's serpent tail strikes
(venomous) and it breathes fire as the drake does, the
will-o'-wisp looses bolts of light, the treant calls up roots, the cave spider
spits webs, the drake breathes fire, the wight lord and a draugr lay a curse, a mare sends
nightmares (withering), a ghost wails (staggering whoever it reaches) and a wraith draws the life out of whoever it holds its hand out to (each flies
as a projectile). A ghost's touch is the grave's cold, slowing; a wraith's claws wither.
The bog frog's tongue reaches two squares off. The rock tusker's charge, a Cape buffalo's, and a
kelpie's hooves knock whoever they catch off their feet (below). Many leave something lingering: poison, a sickness, a curse, fire, a
bleeding wound, a web or roots holding them (below: "What lingers").

### Werewolves

A **werewolf** is someone under a curse, out only by night (`night: "only"`), far out (tiers 5 to
9) in the woods, the dark woods, the heaths, the tundra, the elves' woods, the mountains and the
meadows. It hunts at the head of a pack of the wolves it calls to it: each of its pack but itself
a dire wolf or a wolf (creatures.js `band`), two to four of them, more the further out. It's fast
(3.8 m/s chasing), sees in the dark as well as by day, is too heavy to be thrown by a blast
(`steady`), and its hide turns a tenth of every blow. Its claws rake (6–11, laying a wound open a
third of the time), or it springs on whoever it's after, its whole weight behind it (9–16,
staggering): weapons.js `werewolf`. At daybreak, out of everyone's sight, it goes with the night
(*By night*, below). It drops its pelt and claws, and what was in its purse.

It's drawn from a model of its own once that's read (*Drawn from a model*, below): a bought one,
2.4 metres tall, in its own grey skin or one of three others, the dusk's (black), the ash's (pale)
or the russet's, by its seed; it rakes with its claws, leaps on whoever it's after, and howls and
looks about as it rests. Its model's read before one's met, wherever one may be by night and near
its dens. Till it's read, a great dark wolf, a third bigger than a dire wolf, stands in for it
(beasts/looks.js).

**The Moonfang** is the first of the werewolves, the master of each of their dens: one or two a
world, a cave's mouth cut into a wooded hillside, the bones of what's been dragged home about it
(`werewolf's den`: worldplan/settle.js `WEREWOLF_DENS`, setpieces/neutral.js). It's always there,
by day or night, with two of its werewolves, each at the head of a pack of its own (the wolves
it runs with join it against a stronger side), and three dire wolves (`LAIRS`), once a player's
within 100 metres; slain, it's gone 40 minutes. It's drawn from the werewolf's model, 3.4 metres
tall to a werewolf's 2.4, always in the moonfang's skin, black with a pale glow (beasts/model.js
`MODELS`), its hide turning a quarter of every blow; its claws rake harder (10–17) and its spring
reaches further and knocks down (14–24): weapons.js `moonfang`. Its pelt and a fang are its own
(`moonfangPelt`, `moonfangFang`), and its den's hoard has an old relic in it. Its model's asked
for once a player's within 1.5 km of a den (game.js `#modelLairs`), as a Dreadthorn's is near its
lair; it doesn't circle over its den as a drake does. Till it's read, the werewolf's stand-in,
bigger still and black, its eyes pale as the moon, stands in for it.

### Goblins

Goblins go about in raiding parties, and some of each party (each but its leader, 3 in 10:
creatures.js `band`, `memberOf`) are **goblin bombers**: slighter, a sack of bombs on the back, a
leather cap against the sparks. A bomber keeps its distance: come within 4 metres of it, it backs
off 6 (battle.js `KEEP`), at most once every 4 seconds, and fights where it stands between; it
never closes in to claw. From up to 10 metres off it lobs a lit bomb (every 3.8 seconds at most)
at where whoever it's after stands: the bomb flies at 9 m/s (half a second at least), lands and
fizzes there 1.5 seconds, a ring of light on the ground as wide as its blast, pulsing quicker as
its wick burns down; then it bursts (battle.js `BOMBS`, `#blast`). The blast hurts its thrower's
enemies within 2.5 metres (5–10 at its heart, half at its edge, times its tier: as fire, so a
ward against fire takes its share; but no shield, cover or dodge) and **throws them**: flung away
from its heart, 3 metres from its heart and half that from its edge, as far as the ground's
clear, onto the nearest free square (battle.js `TOSS`). The thrown are in the air 0.55 s and
0.09 s more a metre, and down and getting up 2.6 seconds in all (they can't move, fight, cast or
use anything); then they can't be thrown again for 4 seconds. Players and their companions are
thrown as anyone is; never the heavy or the unsolid (bats and the other flocks and swarms,
bears, trolls, ogres, wyverns, wisps, treants, crocodiles, rock tuskers, wild bulls, Cape
buffalo, Nandi bears, great boas, knuckers, kelpies, chimeras, draugar, drakes, ghosts, wraiths,
mares, frost trolls, and a hell's fiends, cinder husks, dirge wardens, flayed hierarchs, forge
brutes, chained gluttons and gorger warlords: creatures.js
`steady`), the perilous places' own, an elite, a dungeon's boss (or a hell's level's master), a
fortification, a palisade or a wagon. The thrown body's a ragdoll (docs/CHARACTERS.md *Thrown*); a creature's tumbles whole.

Some of a hell's own kinds (docs/DUNGEONS.md *Its own kinds*) leave a blast of their own where they
fall dead (creatures.js `burst`): a cinder husk its embers, a bloat gorger its bile, lying there a
moment (1.2 and 1 second), a ring on the ground as wide as it'll reach, swelling, heard gathering,
then bursting as a bomb does on whoever of its foes is within 2.2 or 2.4 metres (never its own
kind), throwing them less far; the embers as fire, the bile as earth, poisoning whoever it
catches as often as not (battle.js `BOMBS` `cinders`, `bile`: their `look`, `element` and
`afflict`). So whoever kills one up close should step away. Others of them keep some kinds of harm
off themselves as a player's charms do (creatures.js `wards`: a cinder husk and a slag gorger half
of fire's, a dirge warden half of water's, a flayed hierarch some of magic's; battle.js `charmed`,
half at most); and a flayed hierarch's curse and a chained glutton's bite draw back into them a
share of the harm they do, healing them (weapons.js `drain`: told as "healed", as Vampirism's is).

The goblins' elite (*Elites*, below) is the **Goblin King**, not an "Elite Goblin raider":
bigger than any of them (as tall as a man), broad, crowned and caped in red edged with gold,
leading a war band of raiders and bombers on its round. A great cleaver up close; and every 7
seconds, at whoever keeps more than 3.5 metres off (as far as 11), a bigger bomb (`bigBomb`:
8–15 at its heart, 3.5 metres round, throwing them 1.4 times as far, its wick 1.8 seconds),
never itself thrown. It leaves the elite's prize, nearly always 3 to 5 Goblin Bombs, and a much
better chance of the Explosion spell's tome (docs/MAGIC.md): about two in five, where any other
that carries a tome seldom has this one. On the caves' throne it's harder still: docs/DUNGEONS.md
*Who's in it*.

A bomber leaves 1 to 3 **Goblin Bombs** three times in four, a raider one now and then (spoils.js).
A Goblin Bomb (progress.js `ITEMS.goblinBomb`; never sold) is thrown from the pack ("Throw") or
from an enemy's action wheel or the Action Bar at the foe the player's named or set on, or the
nearest they can see within 12 metres (host.js `#use`, battle.js `lob`): thrown as a bomber
throws (an underarm lob, an overarm one or a sidearm hurl), it does 14–24 at its blast's heart,
and throws their enemies, never the player or their friends and allies. Refused, and kept, with
no one in reach, out of sight, or in the middle of a blow or a spell.

### The crafters' quarry

Nine creatures put in the wilds for what the crafters make things of (docs/CRAFTING.md *New
beasts*: what each leaves, and how each would be given a model of its own), each the kind of one
there is, fighting as it does (its weapon, its ways, its temper, its hit points at the first tier),
drawn from its model, or its stand-in, in a colour and size of its own (beasts/model.js
`quarryModel`), till a model's bought for it:

- **The golems**, the Stone Golem's kind: its hammer smashed, swept and pounded, its boulders
  heaved at whoever keeps off; earth harms them little, they see through the ground by night as by
  day, and no blast moves them. A **mythril golem**, silver-blue, four fifths as big (the Stone
  Golem's model in its frost skin), in the mountains, snows and tundra far out; an **adamantite
  golem**, dark green (its moss skin), in the burning lands, the badlands and the mountains
  further out still; and the **orichalcum colossus**, red-gold, half as big again (its ember skin,
  its cracks glowing), perilous, alone in the burning lands at their furthest. The first two are
  met in the caves too, the colossus in a hell's River of Fire.
- A **gilded scarab**, a giant cockroach as big again and a half and gold, in twos to fours in the
  cat folk's wilds: its bite carries a sickness, and it rears up to strike down.
- **The treants**, the blighted treant's kind, unblighted, keeping their ground, slamming and
  calling up roots: an **ironbark treant**, grey as iron, in the orcs' wilds far out; a
  **ghostwood treant**, pale, in the dark woods and marshes only by night, and in the ancient
  temples; and the **sylvan ancient**, silver-barked and half as big again, perilous, alone at
  the edges of the elves' wilds.
- The **gloomweaver**, a black widow half as big again and violet-black, perilous, alone in the
  dark elves' wilds at their furthest, and in the ants' nests: its bite and its pounce envenom.
  Met in the open, it doesn't hang from a roof as a black widow does.
- The **moon moth**, a dungeon wasp more than twice as big and white, perilous, alone, out only by
  night over the elves' woods and the meadows far out: its sting and its dive poison. It flies, so
  no fresh tracks lead to it (core/director.js `TRACKLESS`).

The perilous among them are met out in their lands' wilds all the same (creatures.js `abroad`, as
the frost trolls of the high snows are), never as an elite. The tenth tier's only ever reached in
the mountains, snows and burning lands far out, and the elves' and dark elves' lands, the elves'
woods and the meadows never go past the eighth: so the sylvan ancient, the gloomweaver and the moon
moth are met from the eighth tier.

## How strong, and where

The tier of a place goes up the further it is from home: `tierAt` counts from the player's own
people's start (where their heroes begin). It's the first tier as far as 1,450 m out
(`TIER_LAND.from` 600 m and `every` 850 m), the second from there, and one more every 850 m
further, up to 8 in the open. The high, cold and burning lands (snow, mountain, volcanic) two
tiers more once they're past tier 6, up to 10. So what's near home is a match for a new
adventurer, and the danger grows the further they go. What's found at a place (`candidatesAt`) is
whatever likes its land and has that tier among its tiers; the people's own creatures only in the
wilds of their lands. Each people has creatures of its own from the first tier, so what's about a
start town differs by who you play: the humans' boggarts, the elves' will-o'-wisps (by night),
the dark elves' cave spiders, the cat folk's hyenas and sand scorpions, the lizard folk's bog
frogs and the orcs' magma slimes. (The wild camps keep their own ladder, the first tier within
about 2 km of the start: docs/WORLD.md.)

The perilous places hold the mightiest, each a master and its guards (`LAIRS`): the drake at the
drake's lair, with two wyverns; a Dreadthorn at each of its own lairs, with three wyverns; the
Moonfang at each werewolves' den, with two werewolves and three dire wolves; a wight
lord and its dead in each ruined castle (three skeletons, two ghosts and a wraith); the frost troll
in the snows, and the crafters' quarry's perilous out in their lands (`abroad`: *The crafters'
quarry*). And by night at each hell's way in, its cult at their rite (`RITES`: kept as a lair
is, but only after dark): a high priest of the cult, robed and a head taller than its faithful,
swinging its staff and calling hellfire down from nine metres, with six of the faithful round its
ring (docs/DUNGEONS.md *Hells*). The Dreadthorn is the mightiest of all, a fight for a party: its hide turns a third of
every blow (armour 0.35), its bite reaches two metres and lays a wound open, and its breath reaches
nine, setting whatever it reaches burning. Its hoard is greater than a drake's (`LOOT.greatHoard`,
500 to 900 gold and masterwork things), with an old relic in it as a ruined castle's has. Its
scales, horn and heart are its own (`dreadthornScale`, `dreadthornHorn`, `dreadthornHeart`, up to
700 gold for the heart). It circles high over its lair while it lives (34 to 48 metres), and comes
down to fight. Badly hurt (two fifths of its hit points or fewer), it takes to the air now and then
(`hover`, battle.js `#hover`): two seconds going up, twelve up there, two coming down, and not again
for 25 seconds after it's down. It goes up between blows, and stays where it is going up and
coming down. Up there:

- no blow up close reaches it, nor does its bite reach down. Whoever has only a blade waits under
  it, as near as they'd strike from;
- it breathes fire down from seven metres up, and starts no breath it wouldn't finish before it
  comes down;
- arrows, bolts and spells reach it, and killed up there it falls.

Whoever's fighting it is told it's out of reach of blows. It's drawn from its own model (HuyKhoi2407's Dreadthorn Dragon: beasts/model.js),
fetched as the player nears one of its lairs (within 1.5 km); a greater, darker drake stands in for
it until then (beasts/looks.js). Its fire is a long jet from its jaws, spreading along the ground
(beasts/breath.js). The ghosts and wraiths are found nowhere else but with the
dead at the ruins (core/places.js `PLACE_BANDS`): the restless dead of whoever lived there long ago;
and at the old graveyard outside each people's start town, a few bones and a ghost led by a
skeleton (`PLACE_BANDS.graveyard`), out by day as by night, so the dead and what they leave
(bone dust, old skulls, ectoplasm) are met near home, before the far ruins.
Once slain, a master is gone a long while (it comes back after `slain` has passed). The world
plan's wild camps (bandits, wolves, goblins, spiders and the rest) come to life when a player's
near them, as strong as the camp's distance from that player's home (`CAMP_FOLK`).

## Kept about the players

Players together are taken as one group (core/strength.js `groupsOf`: each measured against the
players in the cells round them, core/near.js, which groups them exactly as measuring each against
everyone did): those on one map within 60
m of one another (`STRENGTH.apart`), one after another, so three walking in a line 50 m apart are
one group. A player on their own is a group of one.

The host keeps about four creatures (`WILDS.count`; five after dark; against a stronger side, as
many more as *How the wild answers* has it: twelve for four alike, fifteen after dark) within 60 m of each group out in
the world (of any of its players), each pack as big and as tough as their side has it, put out about its leader (their party's leader, if
they're with them, or else the first of them into the world), as strong as the land is from that
leader's home, 30 to 44 m away (out of sight), 60 m or more clear of every settlement
(`WILDS.clear`, so they don't gather at a town's edge; measured against the settlements in the
cells round the spot, core/near.js, not all the world's: the same answer, `clearOfSettlements`) and 10 m or more from every road, track and
trail (`WILDS.road`; they may wander onto one after), and lets them go once every player's 90 m away
(never one that's fighting). Ground cleared of them stays clear a while: each one killed out in the
world marks where it fell for two minutes (`WILDS.cleared`, the host's `cleared`, kept in a
snapshot), and while it lasts none are put out within 60 m of it and one fewer is kept about
anyone within 60 m of it, whoever they are; so a player who clears the ground round them has it to
themselves for two minutes, and then they come back, a pack at a time as each mark runs out. A
camp's folk come out when a player's 60 m from it and go once everyone's 140 m off. So there's
always something about, and never more than a player can see: the creatures are shared by everyone
playing (whoever's near sees the same ones and can fight them together), and each is kept, moved
and fought by the host like anyone else, so it plays out the same on every machine.

## A side's strength

How strong the players' side is, as the wild weighs it (core/strength.js, the host's `#side` and
`strengthOf`): each group's players, and everyone with any of them within 60 m (`STRENGTH.reach`),
their hired adventurers and the creatures they've called or raised.

- **Each one's fighting value** is how long they'd last and how fast they harm, met in the middle:
  √(toughness × harm), from what they are now.
  - *Toughness* is their health over the share of each blow that gets through: their armour, their
    knack for slipping blows (Evasion) and their shield (half of what it catches, as only blows
    from in front land on it), each taking off at most 90% (`STRENGTH.most`).
  - *Harm* is hit points a second: their best attack's blow on average, as strong as their power
    for it, over the time from one to the next (kicks mixed in with a weapon's blows, the two on
    average). A caster's spells are cast the hardest-hitting for the time they take first, each
    as often as it's ready (a cast holds the next for a second, or as long as it takes to cast),
    till there's no more time to cast in; their weapon in the time that's left.
  - So gear, skills, spells and a creature's tier all count. A new adventurer and a newly hired
    one are about alike; as the player grows, their hire is less beside them.
- **The side's strength (S)** is its members' values summed, over its strongest player's: a
  player alone is 1, two alike 2, a new player and a new hire about 1.3, a mighty player and that
  same hire about 1.1. Never less than 1.
  - *Allies the game fights for count for less* than their value: a hired adventurer at half
    (`STRENGTH.hired`, 0.5), and a creature called, raised or tamed at about a third
    (`STRENGTH.called`, 0.3). Their foes' enmity (*Whom they go for*) has hired warriors take foes
    off their leader and hold them, and called creatures draw them, but the game's own fighters
    still spare their leader less than another player would: at half, a player with four hired of
    the tier's might loses about 0.65 and 0.9 of what one alone does at tiers 5 and 8 (the balance
    runner, *Tuning it*, below; the owner: "At half their worth", and before enmity, "About a
    third").
  - *One knocked down* (a hired adventurer, battle.js `downed`) counts as if standing: they'll be
    up again, so their getting up isn't taken for the side growing (*More mid-fight*).
- **The opposition (F)** the wild sets against it is a little less than it, S^0.85
  (`OPPOSITION.answer`): 1 alone, about 1.8 for two alike, about 3.25 for four. So each of a
  group finds it a little easier than alone, and every ally is still worth having.

The debug overlay shows it for the player's side ("Side S 2.00  F 1.74  (2 players, 0 allies)").

### How the wild answers

The opposition's spent as most games played together spend theirs (`SCALING`, worked out when
the foes are put out, never after):

- **An ordinary one of a pack:** more of them (how many × F), each a little tougher (hit
  points × F^0.25).
- **A pack's leader** (an elite, a cache's chief): tougher still (hit points × F^0.8), the escort
  with it more and each a little tougher, as ordinary ones are.
- **Their blows are as hard as ever,** so defences that hold alone hold together.
- A number of them that comes out in between is made whole with the world's own dice (4.5 is as
  often 4 as 5), so every machine in a game puts out the same; alone, none are thrown.

| Their side | S | How many | Each one's hit points | A leader's |
| --- | --- | --- | --- | --- |
| Alone | 1 | ×1 | ×1 | ×1 |
| Two alike | 2 | ×1.8 | ×1.16 | ×1.6 |
| Four alike | 4 | ×3.25 | ×1.34 | ×2.6 |
| A new adventurer and a new hire | about 1.3 | ×1.25 | ×1.06 | ×1.2 |
| A player and four hires of the tier's might | about 1.6 | ×1.5 | ×1.11 | ×1.4 |

So a tier-4 wolf pack is three wolves of 39 hit points against one player, five or six of 45
against two, nine or ten of 52 against four. Each of a side of N alike so takes about N^-0.2 of
what one alone would (0.87 for two, 0.76 for four): a little easier together, as the balance
runner bears out (*Tuning it*, below: it was S^0.75 first, then S^0.8, when each of four took about
two thirds of what one alone did once the runner was put right).

### A crowd's answer

A world's rule, `scaling` (core/host.js `RULES`; the scaling plan's `2-16`), says how a side
bigger than a party is answered. `side`, as ever and unless a world says, is everything above at
any strength. `crowd`, a world shared by strangers' (the `shared` preset), is the same for a side
of strength four or less, and past it (core/strength.js `CROWD`, `scalingFor`):

- **How many come** is counted from a softened strength, 4 × (S / 4)^0.5: eight alike are
  answered with about 4.4 times as many as one alone (5.9 by `side`), sixteen with 5.9 (10.6),
  twenty-five with 7.1 (15.4).
- **An ordinary one's hit points** are never more than three times one alone's.
- **A leader's** are as against a side of 25, however many more there are (about 8.9 times).
- **A side halved or more** mid-fight has the pack's living made no tougher than they'd be
  against those left (`#eased`: hit points whole and left, in proportion); never tougher.

The balance runner has sides of 8, 16 and 25 alike answered so (`npm run balance -- --sides
eight,sixteen,twentyfive`); their aims are N^-0.2 still, not tuned against runs.
(`test/strength.test.js`, `test/creatures.test.js`.)

### A crowd's followers

A world's rule, `followers` (core/host.js `RULES`, `CROWDING`; the scaling plan's `2-17`;
`test/crowding.test.js`): `free`, as ever and unless a world says; `limited`, a world shared by
strangers' (the `shared` preset), unless its own setting relaxes it (**freeFollowers**:
docs/SERVER.md). By `limited`:

- **In a crowd**, more than six players on one map within 80 m of a player, that player takes
  on no hired adventurer past one (hiring, or sending for one mended: "Too many are gathered
  here...") and calls, raises or tames no creature past one (told so; nothing comes). Those
  already with them stay and fight: only new ones are held back (the owner's ruling, 24
  November 2026).
- **No one's followers come into a town's buildings** (a shop, a tavern, a guild: `#townInside`),
  crowd or not. They wait outside **out of sight** (`#bring`: hidden as one lying in wait is,
  core/battle.js `hidden`, so not drawn, not moving and no one's enemy; the owner: "We don't want
  a mass of followers standing outside a shop"), the player told ("Those with you wait
  outside."), and are in sight again as their leader comes out, or rises again elsewhere. One
  hired inside a guild is with them there till they leave it.

### An area's director

A world's rule, `director` (core/host.js `RULES`; the scaling plan's `2-18`;
`test/director.test.js`): `player`, as ever and unless a world says, a card dealt ahead of each
player (one for those together) as far as they cross the wilds; `area`, a world shared by
strangers' (the `shared` preset), the same decks, but no more dealt into the land than it holds
(core/director.js `AREA`, `areaCap`; `#areaFull`):

- The land's in cells of 256 m. A cell and those round it hold no more of the director's things
  at once than 2 and the square root, rounded down, of the players there: 3 for one, 4 for
  four, 5 for nine to fifteen, 7 for twenty-five.
- The things counted: the caches still shut (not a treasure's keepers), the finds, the
  strangers, what's across the way, and the ambushes not yet sprung. Fresh tracks aren't one.
- A card that would be one more **waits in its deck**, tried again a moment later, till
  something's opened, searched, sprung or let go.
- A card's put no further ahead than the next cell, so every block of three cells by three it
  could be one more in is counted. No block ever holds more, however many players deal into
  it from either side: twelve in a column 70 m apart, walked 2.2 km over the same ground, never
  have more than five about any of them, where dealt to each player they have eleven.
- A rare encounter's card is dealt whatever the area holds: it's the character's own.

### Where it applies

Wherever foes are put out near the players, against the side there when they are:

- **Roaming packs, elites and caches:** against the group's side (*Kept about the players*,
  *Elites* and *Adventurers' caches*, below).
- **Wild camps:** against the players within the camp's round; its folk and its patrols each
  ordinary ones.
- **Lairs:** against the players near it or inside it; its master as a leader, its guards
  ordinary ones.
- **The outlaws' and the dead's places, and works overrun** (docs/WAR.md): against the players
  near or inside; the leader as a leader, the band ordinary ones.
- **Dungeons** (docs/DUNGEONS.md): each level as it wakes, against the players on it, on the
  level above it, or (the first level) by its way in. The boss and mini-bosses are leaders; each
  pack ordinary ones, the more of it beside those its plan has. And a dungeon's as strong as its
  land, or as the mightiest of those finding it is, whichever's the more, as a cache is
  (`caches.js` `cacheTier`): settled as it's made, and kept with it.

### More mid-fight

What a pack is is settled when it's put out, and those there never grow tougher, nor weaker. But
should the side it's fighting grow by one or more since (`REINFORCE.grown`: a player come, more
called to their side), more of the pack come (`host.js` `#reinforce`): as many more as the
opposition grown has them, each as tough as the side now has them, from 10 m past the fight
(`REINFORCE.from`), beyond those it's fighting; held to the body budget (*A ceiling*). Each
roaming pack, elite's escort and cache's band is kept for it (`host.packs`, in snapshots), till
it's gone.

### A ceiling

Every machine in a game draws everyone near a fight, so there's a body budget there
(`BODIES`): sixty at most of the side's and the wild's within 80 m of where foes are put out.
They're counted among those the battle's index has near the place while it's up to date, and
by going through everyone in the battle otherwise (`host.js` `#bodiesNear`, `Host.indexing`:
the same count either way, test/indexing.test.js).

- **Foes give way first.** Past it, what more of a pack there'd have been goes into the hit
  points of those there are instead (six there for nine wanted, each half as tough again), never
  fewer of them than against one alone. The opposition still matches the side, with fewer bodies.
- **Allies keep their rules.** Hirelings follow Command, and the creatures called and raised the
  spells' levels (docs/MAGIC.md); but where the budget's full about a player who calls or raises
  another, the oldest of theirs goes for it.

So many near a fight are drawn for less (`app/game.js` `MANY`):

- **A creature small on the screen** (under 40 pixels tall) casts no shadow, and is posed only as
  often as a character as small would be (`world/avatar.js` `posingEvery`: every second to fourth
  frame, every eighth out of view); where it is and which way it faces, every frame.
- **A creature drawn smaller** is drawn with fewer triangles, as a character is (`characters/lod.js`
  `LODS`: a quarter of them under 360 pixels tall, a tenth under 140), made once for each kind
  built alike, off the page's thread, over its very vertices (`beasts/beast.js` `lowerDetail`).
- **The players' allies past the nearest four** (hired adventurers, creatures called or raised in
  people's shape) are drawn at the middle level of detail (`characters/lod.js`), with their
  contact shadow and not the sun's, and so posed seldom out of view.
- **Too slow even so** (Adaptive), those least seen of the hired adventurers, the people-shaped
  creatures and the beasts are drawn in their kind's crowd, as a battle's soldiers are, a few at a
  time, and drawn in full again a few at a time once there's time to spare (docs/GAME.md *Standing
  in*; *In a crowd*, below).

Why sixty: with all but the nearest few standing in their crowds, sixty about a fight cost less to
draw than forty all in full did before there were crowds (docs/GAME.md *Standing in*: the update
under half, a third fewer draws), and even with Adaptive off (all in full), sixty take 326 draws to
forty's 259. Each body more takes about 4 MB (its own skin, garments and pose, past the first of
its kind), so eighty waits on the game taking less memory first. What the world's rules cost about
one fight hardly grows with it: 0.34 ms a frame for forty, 0.41 for sixty, 0.48 for eighty, all
fighting (the host's battle step, in Node).

### What the more leave

Those of a pack more than a player alone would have met (`extra`: past as many as there'd be
alone, or come mid-fight) leave their gold and their parts, and nothing else: no gear, no tome, no
draught nor bomb (*What they leave*, below). Their dice are thrown all the same, and what's found
on them left out, so the world's dice go on as they would. Otherwise four together would each
come away with about twice the gear for three quarters of the fight. An elite, a cache's chief and
its hoard, a dungeon's boss and mini-bosses, and every pack's first as many as alone keep one roll
for each player near.

### Tuning it

`npm run balance` (`scripts/balance.js`) runs the world's rules alone, nothing drawn: sides of
each make-up out in the wilds at tiers 2, 5 and 8 (`SIDES`: one player, two, four, one with four
hired warriors of the level a guild offers for the tier, docs/WAR.md *Mercenaries that grow*, one
with a company of four (a warrior, a cleric, a mage and a ranger), a summoner with five
creatures), fight after fight on fresh ground:

- **The players** are as strong for the tier as its creatures (hit points and power × its
  `tierPower`) and three times as hardy (`RUN.hardy`: what their gear and skills would make them),
  kept so through everything that outfits them again (a skill's rank come up), as hurt as they
  were (`boosting`).
- **At each ground** they make camp first (a player rests between fights; their hired
  adventurers' wounds mended), then each runs at the nearest foe coming at the side (else the
  nearest about), as a player would.
- **A fight's over** when none's left near, or none's come to blows with them for 20 s
  (`RUN.quiet`: those left are wary beasts keeping away); or lost, once every player's fallen (a
  player who falls is out of it, as in play, where they'd wake at home). What's left of the wild
  there is let go before the next, as if walked away from.
- **For each side and tier** it says the side's S and F, the foes fought a fight, how long to the
  last blow, the hit points each player lost in one (and a minute), what their allies bore of the
  wild's blows (`borne`, and the share of them, `drawn`: what enmity has them take off their
  leader), how often a player fell and their allies were knocked down, how many fights were won,
  and the share of what one alone loses that each of them does, beside its aim (`SIDES` `aim`).
- **The aims:** each of N alike about N^-0.2 of what one alone loses (0.87 for two, 0.75 for
  four); a player with four hired adventurers, a company, or five creatures called, about 0.8
  (the user: "About 0.8 of solo").

Fights go one way or another by what's about (a pack of trolls or a lone wolf), so it takes a
good many to say: a world's dice are the same each run, so `--seeds` pools the fights of several
worlds, and two settings are told apart on the very same fights.

```
npm run balance                        # every side, at tiers 2, 5 and 8 (a few minutes)
npm run balance -- --tiers 5 --sides solo,four --fights 6
npm run balance -- --json              # the numbers as JSON
npm run balance -- --seeds 2,3,4,5,6,7,8,9 --fights 8   # 64 fights a side: what tuning takes
```

**What it found, put right** (eight worlds, 64 fights a side and tier; each player's share of
what one alone loses, at tiers 2, 5 and 8):

| Side | Aim | Before | After |
| --- | --- | --- | --- |
| Two | 0.87 | 0.75, 0.86, 0.63 | 0.78, 0.97, 0.69 |
| Four | 0.75 | 0.63, 0.68, 0.65 | 0.74, 0.81, 0.68 |
| One with four hired | 0.8 | 1.43, 1.28, 1.01 | 1.08, 0.87, 0.84 |
| A summoner with five | 0.8 | 1.08, 1.17, 0.94 | 0.85, 0.82, 0.73 |

- **The runner first** (the user: "Fix all the identified issues with the runner and balance"):
  its players' strength for the tier was let go of at their first rank come up, a little way
  into the first fight; a wary beast keeping out of reach held a fight to its end; a fallen
  player was stood up again where they fell to go on, so a fight lost ran on, more packs coming;
  and what was left of the wild chased the side to the next ground, kilometres off. "Before" is
  the old rules measured with the runner put right.
- **Then the rules:** the wild answering S^0.85 (it was S^0.8); a hired adventurer and a creature
  called, raised or tamed counted at 0.3 of their worth (they were 1, and hired ones a half for a
  while); one knocked down counted as if standing; and a night's rest mending a hired
  adventurer's wounds (docs/WAR.md *Mercenaries that grow*).
- **Still off:** each of two takes a little less than the aim (0.81 for 0.87), and a player with
  hirelings a little more at tier 2, where one alone loses only about 50 hit points a fight and a
  few fights sway it. The wild goes for whoever's nearest, most often the player, rather than for
  those hitting it hardest: threat, for a change of its own, is what's next.

**With enmity** (*Whom they go for*; the same eight worlds), hired warriors take foes off their
leader and hold them, so they could be counted at the owner's "half" again (`STRENGTH.hired` 0.5);
a creature called weighs three times its caller in foes' enmity, and stays at 0.3:

| Side | Aim | Before enmity | With it | Allies' share of the blows |
| --- | --- | --- | --- | --- |
| Two | 0.87 | 0.78, 0.97, 0.69 | 0.94, 0.86, 0.71 | |
| Four | 0.75 | 0.74, 0.81, 0.68 | 0.62, 0.80, 0.62 | |
| One with four hired (at 0.3; 0.5) | 0.8 | 1.08, 0.87, 0.84 | 0.22, 0.65, 0.91 | 0.86, 0.65, 0.53 |
| One with a company (at 0.3; 0.5) | 0.8 | 0.68, 0.93, 0.84 | 0.48, 0.70, 0.97 | 0.37, 0.54, 0.54 |
| A summoner with five | 0.8 | 0.85, 0.82, 0.73 | 0.82, 0.81, 0.81 | 0.23, 0.28, 0.27 |

How the hired were weighed (averaged over tiers 5 and 8, where a fight's long enough to say):

| `STRENGTH.hired` | Four hired | A company |
| --- | --- | --- |
| 0.3 | 0.64 | 0.56 |
| 0.4 | 0.71 | 0.60 |
| 0.5 | 0.76 | 0.84 |
| 0.6 | 0.77 | 0.88 (1.14 at tier 8) |

And the called: weighed 2 in foes' enmity, five creatures cost their summoner 0.86 to 0.97 of what
one alone loses, at 0.3 or at 0.5; weighed 3, 0.81 at every tier.

- **Still off:** the hired by tier. At tier 2 four warriors hold everything (their leader loses a
  fifth of what one alone does), at tier 8 they're knocked down twice a fight and the wild's back
  on their leader (0.91). How sturdy a hired adventurer is beside the tier's creatures, not whom
  the wild goes for, is what's left. Four players take a little less than the aim (0.68 over the
  tiers, for 0.75): the wild answering S^0.875 put them at 0.85, and two at 0.89, so 0.85 stays.

That the players together are one group, one roll for an elite and one cache between them, the
wild answering their side's strength wherever foes are put out, more coming mid-fight, a dungeon
as strong as its finders, and the more of a pack leaving only their gold and parts, changed the
rules every game plays by (`NET_VERSION` 107), and what a snapshot holds (`SNAPSHOT_VERSION` 26:
the packs kept, each dungeon's tier).

## Might and power

What a player finds is made for how mighty they are, and an easy kill finds the exceptional less
often (core/might.js; the user: "Propose a design similar to the game borderlands where the players'
power/strength is taken into consideration when rolling the number of attributes and attribute
ranges of an item drop ... If a player can easily smash an enemy by virtue of the differences in
power between the player and enemy, the probability of receiving exceptional loot from that enemy
should be reduced").

- **One scale for both, 0 to 100** (`MIGHT`, `scaleOf`): a fighting value (*A side's strength*,
  above: √(toughness × harm)) a step up each time it's so many times as much, a fresh hero with a
  sword 0 (a fighting value of 20.6), a hero of the highest ranks in legendary gear of the highest
  level about 100 (eighteen times that). A tier of a creature's (×1.18) is about six steps; ten
  steps is about ×1.34.
- **A player's might** (`mightOf`, `heroValue`) is what's lasting about them, and nothing else:
  their gear (its make and level, what's rolled on it, a legendary weapon's effect, let loose as
  often as its charge fills), their skills and abilities (a Power strike's or an Aimed shot's
  doubled blow now and then), the spells they know that harm faster than their blows do (as *A
  side's strength* has them: a mighty weapon's wielder doesn't leave off it for a weak spell), their
  healing (their best healing spell's and Vampirism's, as if cast a fifth of a 30-second fight,
  and what Leeching draws back: as hit points more), their stuns beyond what anyone's Stun does
  (as harm not done to them, at most 30%), and their charms. Not their followers, nor the creatures
  they've called or raised, nor a boon, a draught or a spell that lasts a while (the user: "hired
  followers, summons, or zombies should not be taken into consideration for power"). A fresh hero
  is 0; a hero at rank 1 in a fine kit with fire's second spell about 26; at rank 3 in masterwork
  with fire's fourth about 58; at rank 5 in a legendary sword and tower shield and every school's
  seventh spell about 86 (93 in gear of level 50, 99 in gear of level 100). Shown in the pack's
  totals. What a player finds is made for the highest might they've had in the last ten minutes
  (`LOOT_MIGHT`, Host `mightFor`, kept as they're outfitted: `mightPeak`), so their gear taken off
  just before a kill makes nothing of an easy one.
- **A foe's power** (`powerOf`) is its own, as it is: its tier, an elite's or a champion's strength,
  its armour (a rat near home 0, a bear of the fifth tier about 16, a troll of the ninth 57, the
  Dreadthorn 84, a dungeon's boss Demon Lord 99; the Behemoth and the kaiju 100). People (soldiers,
  orcs, raiders) each their own. A pack of the wild's counts together only for those of it that came
  at a player (`#fights`: each one that's set on them, struck at them, kept by pack and player, the
  fallen too, till the last of the pack's gone), as one (`packPower`: √(their toughness together ×
  their harm together)): three wolves of the third tier that fought a player together are about 17,
  where each alone is 0; a wolf that never reached them is its own (the user: "Monster's power
  should be calculated on an individual basis, not in packs unless the pack acts together to attack
  the player").
- **A piece's level** (`levelFor`, `LOOT_LEVEL`) for a player's share of a kill: the fight's power,
  kept to no more than 10 below their might and no more than 5 above it, and a little luck (3
  either way), 1 to 100. A fair fight finds pieces of their own might's level; a harder one up to
  5 more; an easy one never more than 10 less; a strong friend can't lift a weak one more than 5.
  In a party, each player's own might counts for their own share. What a level does: docs/WAR.md
  *Levels*.
- **An easy kill** (`falloff`): a player more than 10 mightier than the fight's power finds a
  rare, very rare or legendary piece half as likely for each 10 more, never less than a tenth as
  likely, what's taken given to the common, fine and masterwork, each as much more as it was
  likely (progress.js `fallenOff`); 2 less mighty, as it's reckoned, against a kind they've Mastered
  in their bestiary (`MASTERED_STEPS`). Only the makes rolled: never a relic, moonsilver, a map's
  prize, an invasion's thanks or the armoury's gift; nor gold, parts, draughts or tomes.
- **Where nothing was fought** (`tierPowerOf`): what's found stands for its land's tier, ten steps
  a tier past the first: an adventurers' cache's band, a place's chest, a lair's hoard (its
  master's tier), a dungeon's chests and fallen (its level's tier) and hoard (the hoard's tier), a
  treasure, a fallen adventurer's remains. A shop's wares, the armoury's gifts and an invasion's
  thanks are made at the player's might's level, as it is.
- **The tiers of old** (`mightTier`): what came with a player's might of 0 to 8 before comes with
  one for every ten of it, 0 to 10: the war's ages (docs/WAR.md), the smith's makes, an adventurers'
  cache's, a treasure's, a dungeon's and a hoard's tier.
- **Seen** (app/hud.js `sizeUp`, game.js `#sizeUp`): each foe's plate coloured by how a fight with
  it goes for the player (`fightLook`): grey and dimmed, what it leaves less likely exceptional
  (more than 10 weaker than them); as it is, a fair fight; amber, harder (more than 10 stronger);
  red, far harder (more than 25); an elite's name stays gold, its level by it coloured instead
  (styles.css `.look-easy`, `.look-hard`, `.look-deadly`). The Evaluate spell (docs/MAGIC.md) shows its power by its name
  too ("Pw 31"), crossed blades after it while it's with others of its pack that came at them.

## Elites

Now and then, out past the land nearest home, a pack's led by an elite of its kind: an "Elite
Wolf" at the head of the wolves, an "Elite Brown bear" alone (`creatures.js` `ELITES`, the host's
`#putOutElite`). A kind with an elite of its own has that instead (`elite`, `eliteOf`): the
goblins' is the Goblin King, called by its own name (*Goblins*, above). (Not the dungeons' packs'
stronger members, `docs/DUNGEONS.md`, which are only a tier up.)

- **Where, and how often.** Each time a pack's put out about a group (*Kept about the players*,
  above) in land of the second tier or further (`ELITES.least`, from its leader's home), about one
  time in twelve (`ELITES.chance`) it's an elite's instead: one roll for the group, not one for
  each of them.
  It's put out 80 to 100 m off (further than the rest, to be seen coming), with the same clearances
  from the settlements, roads and cleared ground, on dry land all round its round. None of the
  perilous kinds (a frost troll, say) is ever one.
- **How many.** Never two within 400 m of each other (`ELITES.apart`), so never more than one
  about a player; and none of a group one's been put out for has another for ten minutes
  (`ELITES.rest`, the host's `eliteRest`, kept in a snapshot), nor is one put out for a group while
  any of them is still resting from their last. So out in the wilds players meet one now and then,
  about one each ten or so minutes' going at the most, however many of them there are together.
- **How strong.** Three times the hit points and a quarter harder blows than one of its kind
  (`ELITES.hp`, `ELITES.power`), and a tier up on the land's on top of that (`ELITES.up`): an
  Elite Wolf where wolves are of the second tier has the hit points of about four of them, and
  bites like one of the third and a quarter more.
- **Its kind with it.** It leads as many of its kind as a pack of theirs there would be, ordinary
  ones at the land's tier, keeping with it; one of a kind that goes alone (a bear, an adder) is
  alone. Against a stronger side (*How the wild answers*), it's tougher still (its hit points ×
  F^0.8), and its kind with it more and each a little tougher.
- **Its round.** It walks a round of six stops 10 m about where it was put out (`ELITES.loop`,
  `ELITES.stops`), resting a moment at each, its kind keeping with it.
- **Avoiding it.** It sees 18 squares (`ELITES.sight`; the rest see 12), so it notices from
  further off; but it goes no further after anyone than 12 m beyond its round (`ELITES.leash`: 22 m
  from its middle), and only sets on someone within that. So a player who keeps a wide berth of it
  (25 m or more from its middle) is left be, and one who runs from it is let go once they're past
  that. It's let go once every player's 160 m away (`ELITES.far`), not 90 m as the rest are.
- **Seen from afar.** It's drawn a quarter bigger, its coat gilded and what glows on it brighter
  (`beasts/champions.js` `CHAMPION_LOOKS.elite`), radiant: a glow of gold on the ground round it
  and sparks of gold rising about it (`world/ailments3d.js` "elite"). Its name and level are in
  gold over it, on a broader plate edged in gold (`hud.js`, `.floater.elite`), and it's a star of
  gold on the minimap from 80 m off (`ELITES.marker`), at the minimap's edge the way it is while
  it's further than the minimap shows, before it's noticed anyone.
- **What it leaves** (`spoils.js` `ELITE_SPOILS`, `caches.js` `elitePrize`), for each player
  within 30 m when it falls, beyond what one of its kind would:
  - its kind's gold three times over, and a purse for a beast that carries none (never nothing);
  - its kind's things much likelier, as if found eight tiers above its least (a wolf's pelt about
    two times in three);
  - on one with hands, a tome four times as likely, at any tier;
  - and always a prize: a piece of gear any cache might hold, or (three times in ten) a charm,
    made as a cache's two tiers further out would be. Never common; mostly fine to rare, now and
    then very rare or legendary, and better the further out; of a level for the player's might and
    the elite's power, the exceptional less likely for one it came too easily to (*Might and
    power*).

## The wilds director

Every so far a player crosses the wilds, something's dealt ahead of them from a deck of what the
wilds hold (`core/director.js`, the host's `#caches` and `#deal`), as the old tabletop wilderness
dice did, so that crossing them is more than one guarded chest after another.
- **How often** (`DIRECTOR.every`): every 250 to 450 m crossed (rolled each time), counted as a
  cache's is (*Adventurers' caches*, below): on foot, out of the settlements, afresh for everyone
  together once one's dealt to any of them.
- **The deck** (`DIRECTOR.cards`, `shuffled`): an adventurer's cache, a fallen adventurer's
  remains, an old campsite, fresh tracks, a stranger, something across the way, an ambush
  (*Ambushes*, below). Each comes once a deck, in an order of its own, the deck shuffled
  again once it's all been dealt, never with the card just dealt first again (Left 4 Dead's
  director dealt its bosses so: no two of the same running). Each player has their own, kept in
  the world's snapshot (`travel`). A card with nowhere to go ahead waits for the next look.
- **Where** (`#spotAhead`): as a cache is, 70 to 100 m ahead, on open ground clear of the roads,
  the settlements, the places worth finding and every other cache and find.
- **A fallen adventurer's remains** (`FINDS.remains`): bones stretched out where they lay, a cloak
  gone to rags under them, a pack by their head, and their sword thrust upright in the earth by
  their hand, its hilt over the tall grass (world/finds3d.js); a coin over them till they're searched.
  Said once a player's within 60 m ("The remains of an adventurer who fell out here long ago.
  Search them: they may have left something.") and marked on their maps with a skull. Tapped,
  they're searched (a chest that's no chest: `#searchRemains`), a share for each player near
  (`rollRemains`): 6 to 16 gold, 35% more for each tier past the first; a piece of gear 35% of the
  time, made as a cache's is at the land's tier; a healing draught 40%; a treasure map 20%, made as
  a chest's at the tier. Half the time there's a note in their hand, of the nearest place within
  1.5 km that player hasn't found (`noteOf`, of those rumours are told of): written in the journal
  as a crier's rumour is ("A fallen adventurer's note"), its circle on the world map, said with a
  quill's scratch. Searched once; their mark greyed after.
- **An old campsite** (`FINDS.campsite`): a ring of stones round a bed of ash and burnt logs, a
  log to sit on, a lean-to of branches, and a rag tied to a pole by it to find it again over the
  grass. Said within 60 m ("An old campsite… A good place to
  make camp: safe from the wild, and you'd wake well rested.") and marked with its fire ring.
  Camped at within 8 m of its ring: a camp's only refused for the wild with something hostile
  within 16 m (not 40), the fire's lit in its ring, and they wake well rested (`WELL_RESTED`: the
  breath back half again as fast and every heal 10% more, for 20 minutes, kept between visits as
  any boon is).
- **Fresh tracks** (`FRESH`, the host's `#putTracks`): a short trail of prints, not long made, from
  8 m ahead of the player to 10 m short of a pack of the wild's roaming 30 to 85 m off (those ahead
  of them first), or, none, one of the land's put out 60 to 85 m ahead (within the 90 m the wild's
  roaming packs are kept about a player). Every 6 m, wandering up to 3 m off the straight way
  (`freshTrail`), drawn as the trails out of the wild's homes are (*Tracking*), but deeper; never
  to what leaves no prints, what flies, floats or swarms (`TRACKLESS`, held to world/tracks3d.js by
  a test). Said once a player's within 12 m of them ("Fresh tracks, not long made: a wolf's, and
  not alone. They lead off to the north-east: they're on your minimap."), and from then on dotted
  on their minimap the way they lead, prints being hard to make out in long grass. Follow them and
  find the pack first, or see what made them and steer clear. Let go after six minutes, once their pack's all gone, or once every player's 140 m
  from where they start.
- **A stranger** (`STRANGERS`, the host's `#putStranger`): someone met on the way, put out where a
  cache would be. The next of three, each met once before any again, as the cards are (each
  player's `strangers`, kept with their deck). Let go once every player's 180 m off and none's
  fighting them.
  - *A pedlar*, resting by the way, their pannier on their back and a walking staff in hand (one of
    the folk, `pedlar`, characters/folk.js). Said within 40 m ("A pedlar, resting by the way with
    their pack: they'll have odds and ends to sell."). Talked to, they sell out of their own stock
    for the day (`SHOPS.pedlar`, core/stock.js): a healing draught, meat bait and a feed bag always
    (*Bait*), and three more of the common draughts and cures, one to three of each. Half the days there's a special too, a common
    treasure map or a common charm (`sometimes`). All a quarter dearer than in town (`markup`).
  - *A wounded hunter*, in greens with their bow and quiver slung, down to 30% of their health
    (`hunter`). Said within 40 m ("Someone's down ahead, hurt…"). Healed, with a healing draught
    given them in a talk (the least the player has: `HEALING_DRAUGHTS`) or a healing spell cast on
    them (in a talk, the least the player knows that's ready, or any time from the wheel), they
    tell whoever healed them of the nearest place within 1.5 km that player hasn't found, as a
    fallen adventurer's note does (`noteOf`). It's written in the journal ("A hunter you healed"),
    its circle on the world map, said with a quill's scratch. Eight seconds later they go on their
    way, 60 m off from the nearest player. Turned down in a talk, or left unhealed three minutes
    after a player first came within 40 m, they limp off at half their pace.
  - *Hungry bandits*: three or four outlaws, their chief and his band (`CACHE_BANDS.bandits`), as
    strong as the land there, no one's enemy till they're refused (`neutral`). The chief hails a
    player who comes within 14 m ("Hold there, friend!"; "Bandits bar your way, hungry: they want
    food or gold to let you by…"). Talked to (any of them), they want food (two cuts of the wild's
    meat, else a hot meal: `foodFor`) or gold (12 to 20, 35% more for each tier past the first:
    `banditToll`). Paid, they let everyone by. Refused, or walked away from (a hailed player 30 m
    from their chief, unpaid), they draw their blades and fight like any of the wild's, after that
    player.
- **Something across the way** (`OBSTACLES`, the host's `#putObstacle`): a fallen tree or a
  rockslide, long since down (one or the other at random), 45 to 70 m ahead of the player, across
  the way they're going, road or not. Out of the settlements and away from the places worth
  finding and every other cache, find and obstacle (`cacheClear`), on land, its squares all free.
  - *Over its squares*: a tree seven squares long and one wide, rocks four across and three deep,
    along the world's axis nearest across the way (`obstacleBox`: no slipping through it corner to
    corner). The world blocks them as its chunks are made (overworld.js `setObstacles`), the way
    round's found again (`dropTiles`), and the ground under it's drawn again. Drawn by
    world/obstacles3d.js: the trunk on the ground, its roots torn up in a plate of soil at one end,
    broken branches and a little dead leaf at the other; or boulders heaped over it, stones round.
  - *Said* within 40 m ("A fallen tree lies across the way ahead. Go round it, or hold on it to
    clear it."). Tapped, the player walks up to it and is told to hold on it.
  - *Cleared* (the `clear` command, `#clearing`): held on, the player walks up to it and sets to it
    within 2.5 m of it, stopped, swinging at it every 1.1 s (their weapon's blow, a chop or a crush
    heard). It's six seconds' work alone for a tree, eight for rocks, at a second's work a second;
    twice as quick with an axe or a hammer, 1.75 with a cleaver, 1.5 with a greatsword (`TOOLS`),
    and everyone at it together adds theirs. It costs 5 stamina a second; out of breath, they leave
    off, told so. They leave off too once they let go, walk off or fight.
  - *Cleared, it's gone for everyone*, and it's a game of chance (`clearedTurnsUp`): 30% of the time
    brigands were waiting (`OBSTACLES.brigands`: the land's cache band, three or four, out 7 to
    10 m round it) and jump whoever cleared it the moment they have ("It was a trap!"); 40% of the
    time a cart's load spilled under it long ago, a share for each who cleared it where it lay
    (`rollSpilled`: 8 to 20 gold, 35% more for each tier past the first, and half the time a hot
    meal, an ale, a healing draught, a bandage or a glowcap draught); otherwise only the way clear.
  - Let go once every player's 200 m away and no one's clearing it.
- **An ambush** (`core/ambush.js`, the host's `#putAmbush`): a band of the land lying in wait
  ahead, at a bridge, a ford or a road through the trees if there's one (*Ambushes*, below). Set
  aside for later in the deck, the next card dealt in its stead, in a quiet spell after a hard
  fight, and at night half the time when no one there has light about them (`AMBUSH.dark`).
- **Let go** once every player's 220 m away (`FINDS.far`); another comes later. Nothing's kept in
  a snapshot till one's been dealt (`finds`, `fresh`, `strangers`, `obstacles`, `ambushes`).
- **The pacing** (`PACING`, the host's `#pace`; Left 4 Dead's director: "Algorithm adjusts pacing,
  not difficulty"), kept for each player with their deck:
  - *A quiet spell after a hard fight*: a fight a player fell below half their health in (or
    fell), once it's over (no foe after them for 5 seconds), is followed by a minute to a minute
    and a half of quiet. Half as many of the wild come about them (*Kept about the players*), no
    elite, and the next card dealt's a peaceful one (`peacefulNext`: the first in the deck, or the
    deck shuffled again if none's left in it, never the card just dealt first). Said: "The wild
    grows quiet round you, for a while."
  - *A build-up after a long calm*: four minutes and 400 m crossed out in the wilds without a
    fight, and the land's hunters (`encounterAt`, two at least) are heard 70 to 90 m ahead
    (`#buildUp`): folk with hands drumming (synth.js `warDrums`), beasts calling and others
    answering (their own call; drums for one that has none), heard up to 160 m off, and said which
    way ("A wolf calls, somewhere off to the north-east, and others answer."). 12 to 20 seconds
    later they're put out there and come for the player, running (`#hunt`: "They're on you!", or,
    folk, "Here they come!"). Those sent so aren't minded as wary beasts are (*Wary beasts*):
    they're coming for the player. A third of the time and more (`AMBUSH.silent`, 35%) there's
    no build-up heard: an ambush is laid ahead of them instead, in silence (*Ambushes*), the only
    tell the wild gone still ("The wild's gone quiet round you. Too quiet.").

## Ambushes

One of the wilds director's cards (*The wilds director*, above; `core/ambush.js`, the host's
`#putAmbush`, `#ambushesAbout`, `#spring`): a band of the land lying hidden in wait ahead of a
player, told by something off as they come near, and sprung as they walk into it or wait about
near it. Springing it catches them by surprise: it acts first, from where it lay, and is no harder
for it. Seen through and struck first, before it springs, it's caught out.
- **Where** (`#ambushSite`, `AMBUSH.ahead`, `spread`): 45 to 80 m ahead of the player it's laid
  for, within a third of a turn of the way they're going (any way, none), where a cache may be
  (`cacheClear`: off the settlements and the places worth finding, clear of every other cache,
  find and ambush; the roads no matter), on dry land with room about its heart (two in three of
  the squares within 6 m free: `#openFor`). Of a dozen such places, the one most made for it
  (`#chokepoint`): by a bridge's end or on the way over a ford, then on a road, then in the woods
  (woods, dark woods, elf woods, jungle), then anywhere.
- **Who for**: at night, the one of the party with light about them (the Light over them, or
  standing in a lit place: a torch-bearer's an easy mark), and the card's set aside half the time
  when no one has (*The wilds director*). Its band's as strong as the land there or the mightiest
  player near, as a cache's guards are (`cacheTier`, `cacheCount`; its leader a tier up), and
  tougher against a party, as anything is (strength.js `SCALING`). All of them one pack, so a
  player who fights any of them fights all of them (their power pooled: *Might and power*).
- **Its band, and its way** (`STYLES`, `ambushBand`, `ambushStyle`: one of those of the land there,
  `stylesFor`; the restless dead twice as likely at night):
  - *Bandits* (where there are outlaws, or where there's nothing else): a pincer, their chief and
    two ahead of its heart, one of them a bowman on a rise (`arms` "bow"), and two behind it, who
    go for the hindmost of the party once it's sprung. Told by a glint of steel in the brush
    ("Steel glints in the brush ahead. Someone's waiting there."); sprung within 3 m of its heart.
  - *Goblins* (raiders under an ogre, or goblins under a troll in the trolls' lands): a snare laid
    at its heart that roots whoever steps in it two seconds (`snare`, drawn as a rope noose
    pulled tight round their feet), and two bombers lobbing from the brush. Told by a twig
    snapping ("A twig snaps in the brush ahead. Something's waiting there."); sprung within
    1.5 m.
  - *Wolves* (the land's pack hunters, `huntersOf`: wolves, dire wolves in the cold and the
    heights, hyenas in the catfolk's lands, hounds of Annwn in the elves'): one shown ahead as
    bait, lying in the open, the rest in the cover on either flank, two of them behind. Told by
    the birds bursting from the trees and going quiet ("The birds burst from the trees ahead,
    and go quiet."); sprung within 3 m of its heart, or 8 m of the one in sight
    (`AMBUSH_SHOWN`), or once it's struck.
  - *The dead* (the restless dead, more often by night): four or five under the earth in a ring
    4.5 m round its heart, rising (1.2 s, `rise`) as their hands break through it, clods flung up.
    Told by the earth turned ("The earth ahead's been turned, not long since, and a cold hush
    hangs over it.", mounds of fresh earth drawn there); never glimpsed; sprung within 3.5 m.
  - *Spiders* (the dark elves' wilds): cave spiders and a giant centipede in a ring 5 m round its
    heart, in their holes and overhead. Told by fresh webs strung across the way ("Fresh webs
    strung across the way ahead, and nothing moving."); never glimpsed; sprung within 4 m.
  - *Cultists*: one lying hurt by the way, a "Wounded traveller" (`lure`: no one's enemy till it's
    sprung, at 40% of their health), the rest in the brush 9 m about them. Told only nearer, within
    15 m, by the mark on the lure's sleeve ("Their sleeve bears a mark you've seen on cultists'
    robes."). Sprung on whoever talks to the lure or comes within 3 m of it, or waits about within
    18 m for eight seconds (`linger`).
- **Told** (`AMBUSH.tell`): to the first to come within 24 m of its heart (the cultists', 15 m),
  said, heard (synth.js `steelGlint`, `twigSnap`, `birdsFlush`) and seen (sparks off steel, leaves
  shaken from the brush, birds bursting from the trees: effects.js `birds`, `leaves`). Those of
  its band that can be (`glimpsed`: not the dead nor the spiders) are glimpsed from then on, drawn
  faintly through their cover as anyone hidden is, and can be struck; till then they're hidden
  (`hidden`: not drawn, no bar, not on the minimap, no one's foe nor anyone's to fight).
- **Sprung** (`#spring`): on whoever comes within its style's `spring` of its heart, or once a
  player's waited about within 18 m of it (`near`) seven seconds after its tell (`waits`): its band
  out of cover and after them at once, as if struck by them, those ahead of its heart and its
  leader at whoever walked into it, those behind at the hindmost of the players near (furthest
  back the way they came), the goblins' snare round whoever stepped in it. Said ("Ambush!
  Outlaws, ahead and behind!", "Ambush! Goblins in the brush!", "Ambush! The pack comes in from
  the sides!", "The dead rise from the earth round you!", "Spiders! All round you!", "It's a
  trap! Cultists!") and heard (`ambushSprung`, a goblins' `snareSnap`, the dead's `earthBreak`),
  leaves kicked up where each was lying.
- **Caught out** (battle.js "caught"; the host's `#caughtOut`): one of its band struck while
  hidden or glimpsed, before it springs, and the tables are turned: all of them stunned a moment
  (`AMBUSH.caught`, a second) as they're sprung, and their leader's stash theirs once he falls
  (`stash`: 20 to 45 gold more, and a prize as an elite's: caches.js `elitePrize`). Said: "You've
  caught them out! They're reeling." Striking the one shown (the wolves' bait) springs it as
  walking into it would.
- **Let go** once every player's 220 m from it (`AMBUSH.far`) and none of its band's fighting, or
  once they've all fallen; kept in the world's snapshot (`ambushes`, `SNAPSHOT_VERSION` 44).

## Rare encounters

Now and then, in place of one of the wilds director's cards, something that isn't one of them: a
card from the world's own deck of rare encounters (`core/rare.js`, the host's `#rare…`; the plan:
`generated/rare_encounters_plan.md`). The engine's in the game; the cards themselves are designed
one at a time, each with its thread and its reward: the Stone Golem of Harrowstone (*The Stone
Golem*, below), the Orc King, Vharzul the Greenflame, Ashmaw and Ashkhar the Bellbound, besides
debug mode's sample.
- **Two kinds** (`RARE_CARDS` `kind`): a *unique* card comes once in a world and once to a
  character (one who's overcome it never meets it again, in any world: `progress.legends.met`); a
  *recurring* one now and then, at most once every 4 to 6 hours of the world's play (`RARE.recur`).
- **In a world shared by strangers a unique is each character's to overcome** (the rule `rares`,
  "character"; core/host.js `RULES`; the scaling plan's 2-25), not the world's once. Overcome,
  it isn't gone from the world: it's away half an hour of the world's play (`RARE.returns`), then
  put out again for a group none of whose characters has overcome it. It's open to all who come
  to it, and each of them has its reward once. One who's overcome it never has it dealt to them
  again, in any world, as ever. A world that had it done before the rule was its has it again.
  One is out at a time for every eight players (`rareMost`): one, in any world there can be
  today.
- **And there a thread comes round again** (the scaling plan's 2-26). None of a thread's changes
  to the world is for good: each lasts three world days, three hours of play, unless it says a
  shorter time (`RARE.lapse`, `changeLasts`). A thread in hand or done is the world's one:
  whoever hears of it joins it and doesn't begin another. Three world days after it's done it's
  let go (`Legends.lapsed`, `reopen`; a `thread` event, `reopened`): its rumour's told again,
  its card's dealt again to those who haven't overcome it, and the way in it had opened is shut
  again. Each step's reward is a player's once, however often the thread's begun (`Legends.pay`).
  A thread let go is gone from every player's journal.
- **Each player's own clock** (`Legends` `clocks`, `RARE.wilds`): the time they've spent out in the
  wilds (out of the settlements) since their last rare card, or since they first came out in the
  world. From `least` on, at each of the director's cards dealt them, a chance of the rare one
  instead, rising by `step` (0.007) with each dealt instead, certain once it's `most`: the first
  between 40 and 90 minutes (about an hour), then between 100 and 150 (about two). A simulation of
  400 seeded walks in the unit tests holds it to that, and never past the caps. Seeing one starts
  that player's clock again.
- **Held, not lost**: one that's due but can't be dealt (another's out in the world, the 10
  minutes since the last ended aren't up: `RARE.gap`; a bad moment: a foe after the player or one
  within the last 5 seconds, below half their health, a build-up's hunters coming, the last card
  an ambush; no card fits) stays due, and comes at the next card that's clear.
- **One at a time** in the world, whichever venue, and dealt without repeats: each venue's deck
  (`decks`) shuffled once in an order of its own, a card dealt going to the back, so none comes
  again before the rest have had their turn. A card for a player (and the group they're with) is
  one none of their characters has overcome, not gone from the world, not waiting out its
  `recur`, its gates holding (`gatesHold`: its hours of the day, its lands, its peoples), or passed
  over by them `RARE.pass` (3) times already, and then dealt anyway.
- **Put** ahead of the player (`#rareSpot`): 90 to 140 m on (`RARE.ahead`), further than any other
  card, within a third of a turn of the way they're going (any way, at last), where a cache could
  be, with a sight line to it from where they are, and never where that card was left before
  (`spots`, within `RARE.seen`). Its shape (`SHAPES`) says what it is: so far a `foe`, a named
  champion of what lives there (or its own `creature`), ranked as a dungeon's are, `up` tiers
  above the land (`#rareFoe`).
- **Or kept at a site** (`where` "site": the Stone Golem): never dealt from a deck or ahead of
  anyone, but kept at the place its thread's card step picks (`#threadHaunt`), and dealt there as
  someone who's not overcome it comes within 70 m of it (`RARE.site`, the host's `#rareSites`, at
  each look about), whenever none's out, the gap aside. Failed or passed, it's let go, and dealt
  there again as it's come to again, whole.
- **Its life** (`Legends` `sees`, `takes`, `left`, `end`; the host's `#rareFollow`, at each look
  about): *seen* by whoever comes within 140 m (`RARE.seen`: its sting, `rareSting`, where it is,
  its word, and its mark on the maps, an eye opened wide in a star, mapicons.js `legend`; and to
  the rest of their party, "Bryn has seen something strange to the north-east", marked for them
  too); *taken up* by whoever comes within 40 m of it (`RARE.reach`) or fights it; *done* once it's
  fallen; *failed* (taken up, then everyone 220 m off, `RARE.far`, for 10 minutes, `RARE.wait`, or
  its foe gone some other way, as it is after a reload) or *passed* (not taken up: no one ever saw
  it and everyone's far; or seen, then everyone far for 10 minutes since it was first seen, or its
  hours past, a night one at dawn). Failed and passed, it's let go, goes back in the deck and
  comes again in its turn, never on that spot; said to those who'd seen it ("The Sample is gone
  from here. It may yet be met again."). Done: a unique's gone from the world, a recurring one
  away for its `recur`; said to those who took part ("You've overcome the Sample. It won't come
  again.", `rareDone`) and to those who'd seen it, who did it.
- **Taking part**: whoever was near it as it was taken up, near it as it fell (`RARE.reach`), or
  felled it. Each is given their own reward (`#rareGive`), no rolling for it: a unique (`UNIQUES`),
  found nowhere else, made as a legendary of its base at their level (`makeUnique`: from their
  might, seeded by the world, the unique and the player, so it's the same on every copy), its name
  its own. It's stowed, or left at their feet, theirs, if their pack's full. One who left the world
  before it was given finds it waiting as they come back (`owed`). A character's given each unique
  once (`progress.legends.uniques`): one who's had it is told so instead.
- **Bound**: a unique (`unique` on the item) is coloured as nothing else is (sea-green,
  styles.css `.rarity-unique`, its glow on the ground too), and its card says it's found nowhere
  else and bound to its finder, with its tale. It can't be sold, traded, dropped or given to a
  follower (refused, `bound`: "It's bound to you: it goes where you go, and no further."), and the
  pack offers none of those for it; it can only be thrown away, the player asked first ("Throw
  away Signet of the Sample? It's found nowhere else: thrown away, it's gone for good, and you'll
  never be given it again."), so one no longer wanted needn't take up the pack for good. The
  character's kept as having had it (`progress.legends.uniques`), so it's never given again.
- **The journal's *Legends***: the rare encounters out that the player or their party have seen
  (where, from here), those overcome in this world (by whom, and where), and the uniques their
  character keeps.
- **Kept**: the world's `Legends` (its clocks, decks, the one out, what's been met, the uniques and
  spots used, the recurring ones' return, owed rewards) in the host's snapshot (`legends`,
  `SNAPSHOT_VERSION` 47) for a world server, and on a device with the world's war (save.js
  `saveWorld`, `loadLegends`), each turn and as each changes; carried in a character's export and
  brought to a server with it. A character's own (`progress.legends`: the unique cards they've
  overcome and the uniques they've been given) goes with them into every world. What two games
  say to each other changed with it (`NET_VERSION` 194).
- **Debug mode**: the debug overlay's *Rare encounter* button (`game.rare()`, the host's `rare`
  command) deals the sample (`SAMPLE`: "The Sample", a champion two tiers up, its reward the
  Signet of the Sample) ahead of the player at once, their clock aside, or, while its thread's at
  it, the card that follows it (`SAMPLE_KIN`, "The Sample's Kin"); refused while another's out
  (`rareOut`) or with nowhere for it (`rareRoom`).

### Threads

Every rare encounter's designed with a thread (`THREADS`; a card's `thread`): what comes of it once
it's done, the world's, not its finders' alone. It's begun where the encounter was done, by those
who took part (`Legends` `begin`, the host's `#threadBegin`), and goes on step by step (`advance`,
`#threadDone`); anyone in the world may take up its next step, and each who takes part in a step is
given that step's reward (`reward`: gold, a unique, a writing to read in the journal, each their
own: `#legendReward`). Its steps (`STEPS`), each made ready as it's come to (`#threadSetUp`):
- *card*: a follow-up card (one whose `requires` is that step), dealt in place of the director's
  as any rare card is, before any other while the thread's at it and never otherwise
  (`Legends` `wants`, `pick`); done once it's done; one with hours (`gates` `hours`) only dealt in
  them. One kept at a site has its place: the place of the step before (`here`: Vharzul's, at the
  Sundered Ring), or `far` (110
  to 170 m for the golem's) from where the thread was last (or, `toward` a people, within half a
  radian either side of the way to their nearest settlement: the Orc King's war camp, 220 to 320 m
  out from the village his raiders burned towards the orcs' lands), the highest of a couple of
  dozen spots where a cache could be (`#threadHaunt`), not marked on the maps unless it's to be
  (`mark`), its foe's prints leading there from where it was last (`threadTracks`: wandering 9 m
  either side of the way; game.js `#layTrails`, sunk as deep as any print in any ground; said once,
  as they're come upon, in the step's own words, `spoor`, {way} which way they lead: "Great
  footprints of stone, sunk deep in the ground: the stone golem's. They lead off to the north."). A
  camp pitched there while the thread's at
  it (`camp`: { people, tents }: rare.js `campOf`, its fire 4 m north of where its foe stands, its
  tents in a ring 9 m round the fire, each facing it; drawn as a war's camp is, its people's tents,
  world/camps3d.js, game.js `#syncThreadCamps`), struck once it's past.
- *place*: somewhere to go, `far` (150 to 250 m for the sample's) from where the thread was last,
  where a cache could be (`#threadSpot`), or the plan's place of a kind nearest it (`site`, its
  heart as it's built: the ruins of Harrowstone quarry's), marked on every player's maps (a scroll,
  its seal sea-green: mapicons.js `thread`); done once a player's within its `reach`
  (`#threadFollow`), those there taking part. What's found there is its kind's: places.js
  `PLACE_KINDS` `scene`, laid out round its heart as it's built (setpieces/scenes.js `SCENES`:
  `crushed`, an adventuring company flattened where it stood).
- *talk*: one of the folk (`role`: a barkeep...; an adventurer of a `calling` at a guild, or, none
  of that calling left there, any of its adventurers: `talksFor`) in the settlement nearest where
  it was last (`#nearestTown`; or, `home`, the one its rumour was told in): the thread's question
  (`ask`) added to their first choices (`threadTalk`), and their `reply`; done once it's asked (the
  talk's `{ thread, step }`: the host's `#threadTalk`, for one of that role in that settlement, at
  that step; else refused, `thread`).
- *contract*: a contract on the board of that settlement's adventurers' guild (`#threadContracts`:
  a "Beasts on the roads" of the thread's, its `need` brought down within 500 m of where it was
  last); done as it's reported done, by whoever reports it first (`#rewarded`).
- *lock*: a lock opened as the thread comes to it, its way in marked; done once someone goes in
  by it (*Locks*, below).
- *enter*: a way in to go in by, the plan's dungeon of a `theme` nearest where the thread was last
  (a hell's way in: its cult's camp; a scene's keep, `theme` "keep", the scenes' keeps counted
  among the plan's dungeons: the host's `#keeps`), marked on every player's maps (a scroll, its
  seal sea-green) and in the journal; done once someone goes in by it (the host's
  `#threadCrossed`, its `site`: from the world, or a keep's from its court), they alone taking
  part (as anyone goes into a hell: by night, its rite broken).
- *slay*: a dungeon's master to strike down, the plan's dungeon of a `theme` nearest where the
  thread was last, as an enter step's (the Prior at the top of the Keep of Bellhaven), marked on
  every player's maps; done once its master falls (the host's `#delveFell`, `#threadSlain`),
  those in the dungeon then taking part. Its master's there every time it's made again, so it's
  there to strike down whenever the thread comes to it.
- *fight*: foes to drive out of somewhere: the settlement its opener's rumour told of (`at`
  "opener", its middle; the Orc King's raiders in the border village they burned), or, as a
  place's, a spot `far` from where it was last; marked on every player's maps, as a place is. Its
  `foes` (`{ creature, count: [least, most], title?, champion? }` each, as strong as the land
  there, `up` tiers above it: `#threadFoes`) are put out about it as a player first comes within
  its `reach` (`#threadFight`), kept with the thread (their `thread`: never let go as the roaming
  are), and let go again if everyone goes `RARE.far` from it first, to be put out afresh when
  someone comes back; done once the last of them's fallen, those within twice its reach taking
  part.

As a step's done the world changes as it says (`change`, `CHANGES`; `Legends` `change`, the host's
`#threadChange`), in the settlement it was at (or nearest where it was last), for its `lasts` or
for good: `stock`, a ware on a shop's shelves there (`threadWares`, in the host's `stockOf` and
`#buy`); `price`, a shop's prices there times `times`; `festival`, a festival there, its shops'
prices times `times` (`priceTimes`, `shopPrice`'s `times`; the host's `shopTimes`), cried to the
players in it as it begins ("Oakford holds the Feast of the Sample! Its shops' prices are down for
the day.", `townHorn`); `reveal`, the plan's nearest place of a kind shown on every player's world
map; `burn`, `count` of the settlement's houses set burning, the nearest its middle, as the
Behemoth of the Rift burns them (host.js `#burnAt`; core/burnt.js: burning till sunrise, then
built again over the days after). A thread may change the world as it's begun too (`begins`, in
its first step's settlement: the Iron Crown's border village set burning as its rumour's taken
up). And one may lead on to another once it's done (`then`: begun by those who did its last step,
its `home` its own rumour's settlement, if the world has the place its rumour's of: the
host's `#threadLeads`; the Bellbound's to the Order of the Bell's). Told (host.js "thread"): to those who took part, as it's begun and as each step's done, what's
next (`quill`), and its end (`rareDone`); each reward to whoever's given it. The journal's
*Legends* has each thread: its step, what's known of the next (`threadWords`: its settlement,
which way it is) and where; and those followed to their end, by whom. Kept in the world's
`Legends` (`threads`, `changes`).

A thread can come before its card instead (`opens`, `OPENERS`): begun by a rumour, not a card's end.
An adventurer of a `calling` at the guild in the settlement with a guild nearest the plan's place
of a kind (`openerOf`: the first of that kind, and the nearest village or bigger; or, `near` {
border }, a people's border village, `borderOf`: the village of another people's nearest any
settlement of theirs, and the settlement with a guild nearest it but it, not theirs either) tells
it while
the card it leads to's in play and not done in the world and the thread's not begun (`Legends`
`opening`): their question (`ask`) among their first choices, the tale told a piece at a time
(`tale`, each piece's question asked for the next; {way}, which way the place is from there, and
{place}, its name), then taken up (`take`: the talk's `{ thread, step: null }`, the thread begun
where it was told, its `home` that settlement; their parting words, `taken`, and the talk's over,
so it's not offered again) or left. Every guild has one of every calling the threads' talk asks
for (`TALK_CALLINGS`: a mage and a warrior, so far; insides.js `guildFolkOf`: the last at its
tables taking one up if none of the others has it), and one hired from it leaves the rumour to any
adventurer still there. A thread with no card (the Order of the Bell's) has its rumour told
whenever it's not begun. Or another of the folk tells it where they keep (`role`, `post`: the
Exile's Road's priest, at the temple of that settlement, every village or bigger having one as it
has a guild), who takes back on it whoever gives it up (`keeperOf`: "The priest at the temple in
Sarmir who told you of it will take you back on it, where it stood.").

A player can give a thread up, and take it back up, free, any time (the user: "If the player dies
on a unique quest or drops a unique quest from their journal, ensure there is a logical place they
can go to to pick the quest back up again"):
- **Given up** (the journal's *Legends*, its *Give up* button: the host's `abandon` command with
  its `thread`, `#giveUpThread`; `Legends` `giveUp`, the thread's `left`): for them alone. It goes
  on for everyone else as it was; it's not theirs to follow meanwhile: its steps not done by them
  (`#threadFollow`, `#threadDone`, `#threadCrossed`, `#threadTalk`, refused `thread`), its rewards
  not theirs, its contract not on their board (`#threadContracts`), its card not dealt them
  (`#rareSites`, `#rareMet`), its marks off their maps. The journal keeps it as *Given up*, with
  who'll take them back on it and where (game.js `#takenBackBy`: "The mage at the guild in Sarmir
  who told you of it will take you back on it, where it stood.", and "Sarmir, north-west"), as
  the message said as it's given up.
- **Taken back up** of whoever gave it them (`keeperOf`: its rumour's teller, an adventurer of the
  opener's `calling` at the guild in its `home` settlement; a thread begun by a card's end, the
  receptionist at any guild): their question among the first choices (`threadTalk`, `back`: the
  opener's own `back` words, else `TAKE_BACK`, "About {title}: I'd take it up again."), the talk's
  `{ thread, back: true }` (`#threadTalk`; `Legends` `takeBack`). It's theirs again where it stands
  then, its steps done by the others while they were away done for them too.
- **Fallen to its card** (one kept at a site, its thread at that step, they having taken it on or
  been within `RARE.far` of it: the host's `#threadFell`, at the "death"; `Legends` `fellTo`, the
  thread's `fell`): where it's kept is theirs to find again, though it's not marked for anyone
  else: its haunt on their maps (the scroll), and in the journal ("You fell to it there, and it
  waits for you there still."), till its step's done. And its foe, left alone (everyone fallen to
  it or gone further than `RARE.far`, set on no one), is whole again for whoever comes to it next
  (`#rareFollow`); let go after `RARE.wait`, it's dealt there afresh as someone comes to it.

The sample's thread (`sampleTrail`, debug mode's) has a step of each kind: where the Sample came
from (20 gold; the nearest ruins revealed); the barkeep in the nearest settlement asked (15 gold;
the Feast of the Sample there, a day at four-fifths the prices); the guild's contract there (10
gold besides the contract's own; potions on the barkeep's shelves for good); and the Sample's Kin,
dealt and felled (40 gold); and the way it kept shut gone in by (25 gold).

### Inside

Inside cards (`venue` "inside") come on a dungeon's floors, by each player's own inside clock
(`RARE.inside`: the time since their last inside card, from 20 minutes the first time and 60
after, then a chance on each floor they go into, rising 0.1 with each, certain by the tenth: the
host's `#rareInside`, at the battle's "cross"). One's put on the floor gone into as far from them
as it can be, at least 12 m off and clear of the floor's ways in (`#insideSpot`): a foe of the
floor's own packs, ranked, its card's `up` tiers above the floor (`#rarePutInside`); and it's
followed as any rare encounter is, on that floor (no mark on the world map; to the party, "seen
something strange below ground").

An inside card has a sealed room (`vault`: `opens`, `foes`, `up`; rare.js `VAULT`). As its foe
falls (`#vaultMake`), a door's added to that floor: against the rock within 14 m of where it fell,
beside a square that can be stood on, clear of the floor's ways in (`#vaultDoor`), drawn as a stone
arch over a dark way in (world/vault3d.js), and either its ward's broken then ("A ward breaks as it
falls: a sealed door's open in the rock nearby.", `chainBroken`) or it drops a key where it fell
(`vaultKey`, "Sealed key": anyone's to take up). Till its key's carried through it, the door's
shut: a sea-green seal across the arch, breathing, refused (`vaultKey`), and its hint said as it's
chosen; carried through, the key's spent and the door's open from then on.

The room behind (`#vaultBuild`) is a map of its own, the dungeon's own look (`VAULT.rows`: its
chest at the back, its keepers' places, a flight up into the rock its way out, torches on its
walls), at origins of its own east of the hells' (`vaultOrigin`), so it overlaps nothing; the
dungeon's floors drawn, it's drawn with them. Gone into (`#vaultWake`), its keepers wake (of the
floor's own, `up` tiers more) and its chest's set down at the back, shut ("kept") till they've
fallen (`#vaultFell`: "Its keepers are down. The chest is yours to open."). Opened (`#openVault`),
each who took part in its encounter, and each there then, finds their own reward in it (the card's:
its unique, made at their level), theirs alone till they take it up; one gone from the world is
owed it. The card's kept as met by each who took part as its foe falls.

Kept: the room's record (`Legends` `vaults`: its dungeon and generation, its floor, its door, how
it opens, who took part, its keepers, whether it's cleared and its chest given), the room made
again from it once its floor's made after a reload (`#vaultsAbout`), as the dungeon's floors are
from its seed; and let go of once the dungeon's made anew (another generation). Debug mode's
*Inside* button (`game.rare({ inside: true })`) puts the inside sample (`SAMPLE_DEEP`, "The Sample
Below", a ward its door's, three keepers) on the dungeon floor the player's on (`rareFloor`
anywhere else).

### Locks

A thread can keep a way in shut till it comes to it (`LOCKS`; a `lock` step): a lock is put on
one of the world's places of its kinds (`on`: the sample's on ruins or a cave), chosen from the
world's seed (`lockSite`, the same on every copy), its door (`siteDoor`) refused to anyone outside
(`#lockedOn`, in the host's `enter`: `sealedWay`, "Its way in is sealed fast: something must open
it first."). It's shut from the world's making while its thread is a card's in play, and a debug
thread's only once that thread's begun (`Legends` `shut`), so a world nothing's been dealt in has
none. Choosing its door says at once what might open it (its `hint`), before the player walks
there (the host's `shutOf`, which says as much for a hell's portal sealed from this side). As the
thread comes to its lock step the lock's opened (`opened`) and its way in marked on every player's
maps; the step's done once someone goes in by it (`#threadCrossed`, at the battle's "cross"). And
any way in that won't let a player through now says why (app/game.js `#doorRefused`: a hell's
portal sealed, cold by day, or held by its cult's rite).

### The Stone Golem

The first rare card (`RARE_CARDS` `stoneGolem`; its thread `harrowstone`), a world's boss, once a
world (the user: "We have an enemy imported into the Models called the "Stone Golem". I want to
include them as one of the unique cards"). Twenty years ago the quarry at Harrowstone, up in the
hills, was the richest in the land, and its master wanted it richer. He paid Magister Aldric Venn,
a mage of great power and greater idleness, to make it so; Venn made a golem to quarry the stone
for him, four metres of cut stone, his runes up its arms, its heart a crystal bought cheap off a
pedlar, a hair of black in it he never looked closely enough to see. It worked a season and never
tired; then one morning it turned round and broke the quarry: the cranes, the cutters, the guards,
and Venn himself. It has wandered the hills round the ruins since, and folk go miles round.
- **The ruins of Harrowstone quarry** (worldplan/settle.js `RUINED_QUARRY`, the first of the
  `LANDMARKS`: one a world, laid out after the Tower of Sar Mordal from numbers of its own, so
  nothing laid out before moves for it):
  up in the hills (the plan's height 0.5 to 0.78, off the plain and below the peaks' snows), on
  gentle dry ground, 2,600 to 4,400 m from the nearest people's start (tier 3 or so land) and
  within 900 m of a village or bigger, clear of the other sites and well away from the great lairs,
  dens, hells and the tower; each looser a quarter at a time if nowhere will do. Laid out as a
  people's quarry is (setpieces/neutral.js "ruined quarry"), ruined (`ruinsOf`, as any works can
  be): its faces and stone weathered and grown over (`ruined`: art/kits/works.js in a weathered
  tone), its crane thrown down across the floor (art/kits/neutral.js `fallenCrane`), its masons'
  lodge a heap of rubble and timbers, its cart left on one wheel; two of its cutters' or guards'
  bones in the yard, boulders the golem threw; and in the middle of its floor, its kind's scene
  (places.js `scene`, setpieces/scenes.js `crushed`), what's left of the Lantern Company, four of
  them flattened where they stood, a dark stain pressed into the ground under each, their bones
  crushed flat, their cloaks over them, a round shield beaten flat and a helm crushed, a bow
  snapped and its arrows strewn, a mace and a holy book's loose pages, a staff broken in two and a
  satchel, a boulder on one. On the maps once found, as a quarry (places.js `PLACE_KINDS`), no
  one's.
- **The rumour**: the mage at the guild in the settlement nearest the ruins tells it ("Heard
  anything worth knowing?"), in four pieces (the quarry and Venn; the golem and its flawed heart;
  the morning it turned; the Lantern Company, Bram, Ilsa, old Corwin and Tamsin, who learnt her
  first spells beside the mage, gone up after it ten days ago and not come back), then "I'll find
  out what became of them." begins the thread, the mage's parting words ("Then go with care...")
  ending the talk.
- **The remains** (its first step, a *place*: the ruins' heart): reached, 30 gold to each there and
  Tamsin's note (writings.js `tamsin`, two pages, in the journal's *Writings*: the shield lasting
  one blow, the arrows breaking, "watch the ground, the shadow comes before the rock does", and
  that the crystal was flawed).
- **The golem** (its second, the card): its prints lead from the remains up into the hills to
  where it is (*Threads*, `card`), and it's dealt there as someone comes within 70 m, a dungeon
  master's rank (`champion` "boss", two tiers above the land), "the Stone Golem of Harrowstone".
  Its reward to each who fought it, near it as it was taken up or as it fell (`RARE.reach`), or
  who felled it: the Heart of Harrowstone (`UNIQUES` `heartOfHarrowstone`, an amulet, its effect
  the ward Stoneheart: docs/GAME.md *Legendary weapons*) and 750 gold; a character who's overcome
  it in any world isn't dealt it again, but fights beside those who haven't.
- **Its end** (the third, a *talk* with the mage at its home): 150 gold, the guild's old bounty on
  it ("the guild posted a bounty on that golem the year it went mad, and no one ever thought to
  take it down"), the thread at its end.
- **Given up, or fallen to it**: the mage who told it takes a player back on it, at her guild, where
  it stands ("About the Lantern Company: I'll see it through after all.", her opener's `back`);
  one who falls to the golem has its haunt on their maps and in their journal from then, and finds
  it whole again (*Threads*).

How it fights (creatures.js `stoneGolem`, weapons.js NATURAL `stoneGolem`; a world's boss,
`worldBoss`, its bar across the top of the screen):
- **Built for it**: 130 hit points at the first tier (as the boss of a dungeon, four times that,
  two tiers above the land: about 700 to 1,000), a third of every blow turned by its stone, earth
  harming it little, too heavy to throw, never knocked down; it knows where its foes are by night
  as by day, through the ground, and further off than most (`sight` 26 squares: battle.js
  `#inFight`, its weapon drawn for whoever it's after as far as it sees). It walks, slowly, and
  roams 18 m from where it's put, chasing no further than 60.
- **Up close**, one of three blows at random (`either`): its hammer thrust down over its shoulder
  (12 to 19); swept round at its side (10 to 16), knocking whoever it catches off their feet; or
  brought down on the ground before it as it crouches (14 to 22), the ground heaving 3.5 m round
  where it lands (`quake`: battle.js `#quake`, a blast, earth's, everyone of the other side in it
  hurt and thrown).
- **Further off, boulders** (the user: "Have it toss large rocks at the player in ranged attacks";
  "Lobbed and dodgeable"): from 5 m to 24 m (nearer, it closes in and uses its hammer: weapons.js
  `least`), every 7 seconds, it drives its hammer into the ground and
  crouches, tears a boulder out with its other hand and heaves it up and over (beasts/model.js
  `chains`: the end of its slam, then its shield arm's swing; the boulder in its hand from the
  crouch till it's let go, `carry`), let go seven tenths of the way through. The boulder (battle.js
  `BOMBS` boulder) lands where its target stood as it was let go, 1.2 seconds or so later, bursting
  as it lands, 2.6 m round (12 to 20 at its heart, half at its edge, earth's), throwing whoever it
  catches off their feet; out from under it, it misses. Its shadow's on the ground where it'll land
  as it flies (spellfx.js `#shadow`: small and faint as it's let go, as wide as the blast and
  darkest as it comes down, a red ring round it as far as it'll reach); heard flying (`stoneShot`)
  and crashing down (`impactEarthHigh`), the ground heaving (`quake` "slam").

Kept as every rare card and thread is (`Legends`: its thread's `home` besides, carried on from a
world kept before it as none); the world's plan, its new place, and the rules two games share
changed with it (`NET_VERSION` 196, 197 as debug mode came to deal any card by its id, and 199 as
threads came to be given up and taken back up: *Threads*). Debug
mode's *Card and its thread* (the Stone Golem or the Orc King chosen, *Deal card*: `game.dealCard(id)`, the host's
`rare` command, `card`) brings its thread to it (begun, its steps before done, by the player) and
deals it a little ahead of them at once; refused while another's out, or once it's done in the
world. The model viewer shows it as the game draws it, under
*For the mightiest*: each of its blows, and its heave, the boulder in its hand from the crouch and
thrown on as it's let go, down onto the ground ahead of it (8 m, or nearer to land in view), its
shadow and ring there as it comes.

### The Orc King

The second rare card (`RARE_CARDS` `orcKing`; its thread `ironcrown`, *The Iron Crown*), a world's
boss, once a world (the user: "Build 1, 2, and 3. Give 2 some rich backstory ... Have the unique
drop be the Kingsplitter"; "Have some raiders left over at the burned village that the player has
to defeat before being directed to the Orc King"). Vorgash the Ironcrowned, clan-king of the
Ashfang, fought the chiefs of the Ironjaw, the Bloodtusk and the Gravemaw one after another and took
their clans for his own: four clans under one iron crown, beaten out of the Warchief's own tribute.
The Horde's Warchief outlawed him for it (orc players are sent after him as anyone is); the Horde
gave him no land, so he takes the orcs' neighbours': his war band burns a border village, falls
back to its camp in the marches, and comes again somewhere else. His brother Urzag spoke against
the crown, and Vorgash branded him and cast him out: Urzag is the Orc Reaver, at the head of the
outlaws in their hideouts (docs/DUNGEONS.md). That's never said outright, only hinted at: in the
rumour ("They say he had a brother who spoke against it"), in the King's orders, in his last words
and in the Reaver's page in the bestiary ("the brand between his shoulders was put there by his own
brother").
- **The rumour**: the warrior at the guild in the settlement nearest the orcs' border village
  (`borderOf`: the village of another people's nearest any orc settlement; its guild's warrior, or
  any of its adventurers) tells it ("Heard anything worth knowing?"), in four pieces (the village
  burned two nights back, not by the Horde; Vorgash and his four clans, outlawed, and the brother
  who spoke against him; what he wants and how his war band raids; the guild's two who never came
  back, and the raiders still there), then "I'll go to {place}." begins the thread, and the
  village's houses are set burning (`begins`: six of them, the nearest its middle).
- **The raiders** (its first step, a *fight* in the village): four or five orc raiders and their
  leader, Grukk of the Gravemaw (a mini-boss's rank), among the ashes, out as someone comes within
  45 m. Driven out, 60 gold to each there and the King's orders (writings.js `ironcrown`, found on
  Grukk: burn the village by the marches, fall back to the war camp by the second night, Ironjaw
  and Bloodtusk with him; and, scratched below in the orcs' tongue, "If he comes himself, send him to
  me. My brother chose the hills and the company of thieves over his own blood. He wears my mark on
  his back still.").
- **The King** (its second, the card): his war band's tracks lead out of the village towards the
  orcs' lands, 220 to 320 m, to his war camp (*Threads*, `card`: `toward` the orcs, `mark`ed on the
  maps; its `camp`, seven orc tents in a ring round a fire; its `spoor`, "The war band's tracks: many heavy
  boots, trampling the grass flat. They lead off to the east, towards the Orc King's war camp."),
  and he's dealt there as someone comes within 70 m, a dungeon master's rank, two tiers above the
  land, "Vorgash, the Orc King". As he falls, his last words to those who took part (`last`: "Tell
  Urzag, my brother... he was right. The crown was never worth the clans' blood. I put my mark on
  him for saying so."), then their reward: Kingsplitter (`UNIQUES` `kingsplitter`, a great axe, the
  `axe`, its effect Cleave, its own: docs/GAME.md *Legendary weapons*) and 900 gold each.
- **Its end** (the third, a *talk* with the warrior at its home): 200 gold, the guild's bounty on
  the King, and word of Urzag up in the hills, "a tale for another night".
- **Given up**: the warrior who told it takes a player back on it, at the guild in its home, where
  it stands ("About the Orc King: I'll go after him after all.", its opener's `back`; *Threads*). One who's
  given it up doesn't bring out the raiders or count among those who drive them out.

How he fights (creatures.js `orcKing`, weapons.js NATURAL `orcKing`; a world's boss, its bar
across the top of the screen; 140 hit points at the first tier, four times that as a boss, a
quarter of every blow turned by his armour; too heavy to throw; drawn from Snake|3D's orc in its
finest dressing, 2.17 m tall and a boss's 1.22 times that). Each of these a building block for a
rare card's foe (creatures.js `moves`, `stance`, `rally`; weapons.js `blows`, `toss`, `quake`'s
`telegraph`):
- **His axe up close**, one way at random each time (`either`): chopped down (13 to 21, laying a
  wound open now and then), swept round (11 to 18), backhanded (10 to 16); a **combo** of three
  blows (`blows`: each as his clip has it, 0.53, 1.07 and 1.89 seconds in, 45%, 45% and 70% of
  the blow's harm: battle.js `#combo`), or a **flurry** of two ending in a kick that throws; or a
  **kick** alone (6 to 10), throwing whoever it lands on back 3.3 m (`toss`: battle.js `#hit`, as a
  blast throws, told as a blast of its own, `shove`), unless they catch it on a shield.
- **His leap** (`moves` `leap`: battle.js `#moves`, `#leapFor`, `#lands`): every 11 seconds, the
  first 5 seconds after he first sets on anyone, at whoever's 4 to 10 m off and in sight, he
  crouches and springs (in the air from 0.55 seconds in), coming down 1.3 m short of them
  (`LEAP.short`, as far that way as the ground's clear, on the nearest free square), the ground
  heaving 2.6 m round where he lands (14 to 22, throwing them). Where he'll land is shown on the
  ground as he crouches (`telegraph`: battle.js `#telegraphs`, "telegraph" { x, y, radius, lands };
  spellfx.js `telegraph`: a bomb's pulsing red ring, the ground within it filling from its heart as
  it comes), and told to whoever he's after ("Vorgash, the Orc King leaps at you!"). Drawn
  (beast.js `actions.leap`) carried over the ground from his spring to where he lands, his clip
  lifting him a metre.
- **His spin** (`moves` `spin`): every 13 seconds, the first 9 after he sets on anyone, at whoever's
  within 3 m, his axe spun high all round him (13 to 21, 3.4 m round, throwing; no element of its
  own), its reach shown on the ground round him for the second before it lands.
- **His guard** (`stance`: battle.js `#onGuard`): every 15 seconds, the first 14 after he sets on
  anyone, with whoever he's after within 5 m, he stops and holds his guard up 3.5 seconds, every
  blow and shot from within 60° of the way he faces caught whole (`front`, `chance` 1, `share` 1),
  turning after them no faster than 75° a second, so it's got round: from his side or behind,
  blows get through ("Vorgash, the Orc King stands on guard: strike from the side or behind!"; his
  Block held, his Block Hit as a blow's caught: beast.js `actions.guard`, beasts/model.js
  `guard`). Spells aren't caught.
- **His battlecry** (`rally`: battle.js `#rallies`): at two thirds of his hit points, then at one
  third, once each, he roars (his Battlecry clip, the call a second in), and a champion comes
  running from behind him, a tier under him, by name (host.js `#flock`'s `down` and `title`):
  **Ironjaw**, then **Bloodtusk** (creatures.js `orcIronjaw`, `orcBloodtusk`: his model in its
  brown and red skins, 2.08 m; their axes chopped and swept, a kick that throws; their models wanted
  as soon as he's about, game.js `#modelsAbout`). "Vorgash, the Orc King roars a battlecry: Ironjaw
  is coming!".

His raiders (creatures.js `orcRaider`: drawn as people are, an orc of his clans, green, brown or
grey, tusked, a cleaver each, 6 to 11, laying a wound open now and then) are met only where his
thread puts them. The rules two games share changed with it (`NET_VERSION` 198).

### Vharzul the Greenflame

The third rare card (`RARE_CARDS` `vharzul`; its thread `exile`, *The Exile's Road*), a world's
boss, once a world (the user: "I want to make the green version of the Lord of the Pit a unique
card that shows up out in the wilds somewhere and leads the player to the location of the entrance
to the Hell dungeon. Come up with a backstory on the cultists and why the Hells dungeon exists").

Why the hells are: when the Six drove the Hollow One, the seventh spark, under the world
(core/lore/gods.js), the dark it lies in became its prison, and the hells are that dark, realm on
realm, the Lord of the Pit ruling it in its name. Where the world's skin wears thin (Sinclair's
*thin places*: core/writings.js), the hells press up against it, and by night things come through.
The cult in the wilds is the Hollow Choir: they say the Hollow One was cheated by the Six and that
feeding it will wake it, and every night they sing a gate open at a thin place they keep, a hell's
way in, and feed it what they've taken (the cage and the cart at their camps; the flayed below are
their sacrifices). The temples' priests say as much asked of the Hollow One (dialogue.js
`hollow`), and the bestiary names the Choir (core/lore/bestiary.js `cultist`, `cultLeader`).

Vharzul was the Pit's first lord. His brother, who sits its throne now, threw him down, the Forge
Demon beating out the chains he was cast out in, and cast him up through a thin place into the
world above, every gate below keyed to the Choir's song, which they sing for his brother now, so
none opens to him. Burning between the worlds turned his fire the green of the thin places: he's
drawn from the Lord of the Pit's model in its other skin (beasts/model.js `vharzul`: the
catalog's `beast-infernal-skins`, `dark`, its glows and its armour's cloth green). He haunts the
thin place he came up through, testing whoever comes by night for one strong enough to go down and
put his brother off the throne.
- **The Sundered Ring** (worldplan/settle.js `SUNDERED_RING`, the second of the `LANDMARKS`: one a
  world, laid out after Harrowstone from numbers of its own, so nothing laid out before moves for
  it): on the heaths, the dark woods, the badlands or the marshes, on gentle ground, 2,800 to
  4,600 m from the nearest people's start and within 1,000 m of a village or bigger. Laid out as
  a ring of standing stones (setpieces/neutral.js "sundered ring"), wider and taller, nine to eleven
  of them, every one scorched black (`scorched`), most split across as the world tore under them,
  their stumps broken off jagged and their tops lying beyond them where they were thrown (`split`),
  one or two thrown down whole; no flat stone in its middle but a scar of green glass where the
  ground melted (`scar`, art/kits/neutral.js), the earth round it charred, cracks of glass running
  out from it and shards of it standing up out of it, all of it dark by day and glowing the green
  of the thin places at night (`SMOULDERS` `greenglass`). Before it, its kind's scene (places.js
  `scene`, setpieces/scenes.js `challengers`): Maelis, Tobin and Wynn, burnt where they fell, the
  ground scorched under them, a shield beaten flat, a bow snapped, a staff broken. On the maps once
  found, as standing stones, no one's.
- **The rumour**: the priest at the temple in the settlement nearest the ring tells it (`opens`
  `role` "priest", `post` "temple": "Something weighs on you."), in four pieces: the green fire
  seen from the bell tower on the hill {way} of there; what a thin place is, and the hells the
  Hollow One lies in; the Hollow Choir, who give the hill a wide berth too; and the three who went
  up at midsummer, Maelis, a knight of the Red Horn, the hunter Tobin and a young mage, and never
  came back. "I'll go up to the Ring." begins the thread; "Then go by day first... Aurelia's light
  go with you." ends the talk. Given up, it's the priest who takes a player back on it, at the
  temple there (`back`: "About the Sundered Ring: I'll go up there after all.").
- **The ring** (its first step, a *place*: the ring's heart): reached, 40 gold to each there and
  Maelis's note (writings.js `maelis`, three pages, in the journal's *Writings*: the split stones
  and the glass; Vharzul come up out of it at dusk, naming himself, the Pit's first lord, his
  brother, the gates keyed to the Choir's song; the champion he wants, and how he tested them; and
  "If you are reading this, you are the next. It will come at dusk.").
- **Vharzul** (its second, the card, `here`: at the ring itself): dealt as someone comes within 70
  m, but only after dusk (`gates` `hours`: dusk and night; the host's `#rareSites` holds a site's
  card to its hours), and gone at dawn if no one's taken him on; a dungeon master's rank, two tiers
  above the land, "Vharzul the Greenflame" ("The glass between the broken stones flares
  green..."). As he falls, his last words (`last`: "Strong enough. At last, strong enough..."), a
  burning claw driven into a stone, the mark smoking there pointing the way. Then his reward to
  each who fought him: Greenbrand (`UNIQUES` `greenbrand`, a sword ground from his horn, its
  effect Witchfire, its own: docs/GAME.md *Legendary weapons*) and 900 gold.
- **Through the gate** (the third, *enter*, `theme` "hell"): the hell's way in nearest the ring,
  the way his brand points, marked on every player's maps and in their journal ("Vharzul's brand,
  burnt into a stone of the Sundered Ring, points {way} to where the Hollow Choir sing their gate
  open..."); done once someone goes in by it, by night, the Choir's rite there broken (*The way
  in*, docs/DUNGEONS.md): 250 gold to whoever went in, the thread at its end. Down there, the Lord
  of the Pit is his brother.

How he fights (creatures.js `vharzul`, weapons.js NATURAL `vharzul`; a world's boss, his bar
across the top of the screen; 80 hit points at the first tier, half as many again as his card's
(`shape` `health` 1.5: 120, the Lord's), four times that as a boss, nearly three tenths of every
blow turned by his black iron; fire harming him half as much, `wards`; never
thrown; seeing in the dark and further off than most, `sight` 22):
- **His claws and green fire**: the Lord of the Pit's claws swept one way or the other (10 to 16,
  burning half the time), and the thin places' green fire flung from his hands as they open, 10 m
  (8 to 13, setting them burning: `riftFire`, the rift's own, drawn and heard as the rift
  stalker's is).
- **His wings** (`moves` `wing`, Wing Attack L): every 7 seconds, the first 3 after he sets on
  anyone, at whoever's within 3 m, his wings swept round before him (11 to 18, 2.4 m round a point
  1.5 m before him: `quake`, `wingSweep`), throwing whoever they catch; none behind him.
- **His ring of green fire** (`moves` `flare`, Cast): every 14 seconds, the first 8 after he sets on
  anyone, at whoever's within 4.5 m, green fire burst all round him (13 to 21, 4.2 m round, fire's,
  setting whoever it catches burning: `quake` `afflict`), shown on the ground round him first
  (`telegraph`), drawn as a ring of green flame rolling out (spellfx.js quake `flare`), heard as
  fire bursts (`impactFireMid`).
- **The thin place torn open** (`rally`, Spell Loop): at two thirds of his hit points, then at one
  third, once each, he tears it open behind him and fiends come through (creatures.js `fiend`, two,
  then two or three, a tier under him), told in his own words (`told`: "Vharzul the Greenflame
  tears the thin place open behind him: fiends come through!"); their models wanted as soon as he's
  about (game.js `#modelsAbout`).

Till his model's read (and where the licensed models aren't, as in CI) he's drawn as the Lord's
stand-in, darker, his eyes green (beasts/looks.js). The model viewer shows him under *For the
mightiest*. The rules two games share changed with him (`NET_VERSION` 200: his rally's words, his
fire's burning, the *enter* step).

### Ashmaw

The fourth rare card (`RARE_CARDS` `ashmaw`; its thread `unchained`, *The Hound Unchained*), a
world's boss, once a world (the user: "Import this model of a cerberus I purchased from Fab into
the project... Set it as the boss of the second level in the hell dungeon and also make it a
unique encounter out in the wilderness somewhere. Make up a backstory for it being there that
starts from a rumor in the adventurer's guild").

Every hell keeps a hound in its Halls of Bone: three heads, chained at the way down so the dead
stay down (creatures.js `cerberus`, the Halls' master: docs/DUNGEONS.md *Hells*). One night the
Hollow Choir sang their gate open wider than they meant, and one hell's hound bit through its
chain and came up after them. It tore their camp apart, and went off into the wilds with the last
links still about its necks, its coat gone the grey of ash: the drovers call it Ashmaw. It hunts
the land round the hell it came from, flocks and carters and a woodcutter's hut, the grass burnt
black wherever it sets a foot down. It's drawn from the cerberus's model a tenth bigger, in its ash
skin (beasts/model.js `ashmaw`: the catalog's `beast-cerberus-skins`, `ash`).
- **The rumour**: the ranger at the guild in the settlement nearest a hell's way in (the plan's
  first, `opens` `near` { theme: "hell" }: `openerOf`) tells it (`calling` "ranger"; every guild
  keeps a ranger for it now, `TALK_CALLINGS`), in four pieces: the Choir's camp at {place}, {way}
  of there, found torn to rags, a chain bitten through across the way in; the old tale of the
  hound in the Halls of Bone; what it's taken since, and its name; and Hollis, the guild's best
  tracker, gone out after it, her dogs come home without her. "I'll go out to the Choir's camp."
  begins the thread; "Then go by day, and watch for smoke..." ends the talk. Given up, it's the
  ranger who takes a player back on it (`back`: "About the hound: I'll go after it after all.").
- **The camp** (its first step, a *place*: the hell's way in nearest the guild, `site` "dungeon",
  `theme` "hell"): reached, 40 gold to each there and Hollis's notes (writings.js `hollis`, three
  pages: the camp and the bitten chain; the burnt prints and her dogs turning from them, the hound
  hunting in circles as if looking for something; and at dusk, smoke and a howl from three throats,
  "it is not a dumb beast. It doubled back...").
- **Ashmaw** (its second, the card, kept 140 to 220 m from the camp, on the highest open ground
  there): its prints lead there from the camp, told as they're come upon ("Paw prints as wide as a
  shield, the grass burnt black round each, and here and there a link of broken chain..."); dealt
  as someone comes within 70 m, a dungeon master's rank, two tiers above the land, "Ashmaw, the
  Hound Unchained" ("A howl from three throats at once rolls over the land..."). As it falls,
  what's seen (`last`: its heads sinking one after another, the chain cooling, "Somewhere far
  below, a way down stands unwatched."). Then its reward to each who fought it: the Last Link
  (`UNIQUES` `lastLink`, a ring hammered from the last link of its chain, its effect Cinderburst:
  docs/GAME.md *Legendary weapons*) and 850 gold.
- **The bounty** (the third, a *talk*): back to the ranger at the guild where it was told ("The
  hound's dead. And I found Hollis's notes."), who pays the bounty the farms got up between them:
  200 gold, the thread at its end.

How it fights (creatures.js `ashmaw`, weapons.js NATURAL `ashmaw`; a world's boss, its bar across
the top of the screen; 50 hit points at the first tier, a great hound's, two and a half times as
many as its card's (`shape` `health` 2.6: 130), four times that as a boss, nearly three tenths of
every blow turned by its hide; fire harming it half as much, `wards`; never thrown;
seeing in the dark and further off than most, `sight` 24):
- **Its jaws and fire**: its three heads snapping together (11 to 17, laying a wound open now and
  then) or a lunge (12 to 19, 2 m, staggering harder), one at random (`either`); and fire breathed
  from its middle head at whoever keeps off, 10 m (9 to 14, setting them burning every time:
  `flame`, as the Dreadthorn's is, from between its jaws: beasts/breath.js).
- **Its leap** (`moves` `leap`, Jump): every 10 seconds, the first 4 after it sets on anyone, at
  whoever's 4 to 9 m off, it springs and lands on them (13 to 20, 2.4 m round where it lands,
  throwing them: `houndLeap`), where it'll land shown on the ground first (`telegraph`).
- **Its three heads' fire** (`moves` `inferno`, Fire All: creatures.js `HOUND_INFERNO`, the Halls'
  hound's own too): every 13 seconds, the first 8 after it sets on anyone, at whoever's within 7 m,
  all three heads breathing at once, each head's own fire (beasts/model.js `mouths`, `together`),
  the ground before it from 1 to 8 m bursting into flame (14 to 22, fire's, setting nearly
  everyone it catches burning: `quake` `afflict`), shown on the ground first, drawn as a ring of
  fire rolling out (spellfx.js quake `inferno`), heard as fire bursts.
- **Its howl** (`rally`, Attack 2: its tail curled over its back, its heads thrown low): at two
  thirds of its hit points, then at one third, once each, it howls and the dead claw their way up
  to it (two or three skeletons, then one or two draugr, two tiers under it), told in words of its
  own (`told`: "Ashmaw throws back its three heads and howls: the dead claw their way up out of
  the ground!").

Till its model's read (and where the licensed models aren't, as in CI) it's drawn as a great grey
hound, one head for three (beasts/looks.js). The model viewer shows it, and the Halls' hound, under
*For the mightiest*. The rules two games share changed with it (`NET_VERSION` 201: the hounds, the
ranger's rumour, a place step at a hell's way in).

### Ashkhar the Bellbound

The fifth rare card (`RARE_CARDS` `ashkhar`; its thread `bellbound`, *The Bellbound*), a world's
boss, once a world (the user: "Import this model of a DemonBoss I purchased from Fab into the
project... Set it as the boss of the first level in the hell dungeon and also make it a unique
encounter out in the wilderness somewhere. Make up a backstory for it being there that starts from
a rumor in the adventurer's guild", "Use the Red skin for the Hell dungeon and blue skin or
whatever other skin for the wilds").

A demon holds every hell's Breach, where the thin place first tore open (creatures.js `demonBoss`,
the Breach's master: docs/DUNGEONS.md *Hells*). A hundred years ago one of them came up through a
thin place on the moors, and the Order of the Bell bound it in a pit under a shrine they built
over it, in chains of blessed silver, every link stamped with a little bell; the cold of the silver
put its fire out. The shrine's last keeper, Brother Aldous, died last winter, and the Magpies, a
crew of thieves, stripped its silver. That night frost came over the whole moor in high summer,
and the demon walked out of the pit with a broken chain on its wrist, its hide gone the blue of
ice. It's drawn from the Demon Boss's model a fifth bigger than it's made, in its blue skin
(beasts/model.js `ashkhar`: the catalog's `beast-demon-boss-skins`, `blue`).
- **The rumour**: the rogue at the guild in the settlement nearest a shrine (the plan's first,
  `opens` `near` "shrine": `openerOf`) tells it (`calling` "rogue"; every guild keeps a rogue for
  it now, `TALK_CALLINGS`), asked "You look like you've seen a ghost.", in four pieces: the old
  shrine on the moor, {way} of there, built over a pit with silver chains going down into it; what
  Brother Aldous told of the demon bound there; the rogue's old crew, the Magpies, drawing the chains
  up the week after he was buried, and the frost that came that night; four of them found frozen in
  the bog, and Corbin, the last of them, gone back out to the shrine with what silver he had left.
  "I'll go up to the shrine." begins the thread; "Go by day, and take something warm..." ends the
  talk. Given up, it's the rogue who takes a player back on it (`back`: "About the shrine on the
  moor: I'll go up there after all.").
- **The shrine** (its first step, a *place*: the shrine the rumour told of, `at` "opener", `site`
  "shrine"): reached, 40 gold to each there and Corbin's confession (writings.js `corbin`, three
  pages: the night they took the silver and the frost came; the four in the bog, all facing the
  shrine; and at the shrine, the bell hung again over the empty pit, the demon's name, and how to
  fight it: "it leaps on whoever keeps off, so keep moving, and when the ground whitens round it,
  get clear.").
- **Ashkhar** (its second, the card, kept 140 to 220 m from the shrine, on the highest open ground
  there): its prints lead there from the shrine, told as they're come upon ("Prints as long as a
  man's arm, frost rimed in each though the day is warm..."); dealt as someone comes within 70 m,
  a dungeon master's rank, two tiers above the land, "Ashkhar the Bellbound" ("The air turns
  bitter cold, and frost runs out over the heather towards you..."). As it falls, what's seen
  (`last`: the frost going out of its hide, fire for a moment again, a bell ringing once far off
  over the moor). Then its reward to each who fought it: Bellsilver (`UNIQUES` `bellsilver`, an
  amulet of a link of the silver that bound it, its effect Frostbind: docs/GAME.md *Legendary
  weapons*) and 850 gold.
- **The bounty** (the third, a *talk*): back to the rogue at the guild where it was told ("The
  demon's dead. And I found what Corbin wrote."), who pays the Magpies' share and the guild's
  bounty: 200 gold, the thread at its end.

How it fights (creatures.js `ashkhar`, weapons.js NATURAL `ashkhar`; a world's boss, its bar across
the top of the screen; 48 hit points at the first tier, 2.7 times as many as its card's (`shape`
`health`: 130), four times that as a boss, a quarter of every blow turned by its hide; cold
harming it half as much, `wards` `water`; never thrown; seeing in the dark and further off than
most, `sight` 24):
- **Its claws**: its right claw raked across before it (10 to 16, laying a wound open now and
  then), both swept round from the side (9 to 15, staggering harder) or its fist brought down
  overhead (12 to 19, knocking whoever it catches off their feet, chilling and slowing them now
  and then), one at random (`either`), each when its model's clip has it land.
- **Its leap** (`moves` `leap`, Leap: creatures.js `DEMON_LEAP`, the Breach's demon's too): every
  9.5 seconds, the first 4 after it sets on anyone, at whoever's 4 to 9 m off, it springs and lands
  on them (13 to 20, 2.4 m round where it lands, throwing them: `demonLeap`), where it'll land
  shown on the ground first (`telegraph`).
- **Its frost** (`moves` `frostflare`, Rage: `DEMON_FLARE`, cold where the Breach's demon's is
  fire): every 13 seconds, the first 7 after it sets on anyone, at whoever's within 4.5 m, its arms
  thrown up and its fists brought down at its feet, frost bursting out 4.2 m all round it (12 to
  18, water's, slowing nearly everyone it catches: `quake` `afflict`), shown on the ground first,
  drawn as a pale ring of frost rolling out (spellfx.js quake `frost`), heard as ice cracks.
- **Its roar** (`rally`, Rage): at two thirds of its hit points, then at one third, once each, it
  roars and the moor's restless dead come to it (two wraiths, then two or three ghosts, two tiers
  under it), told in words of its own (`told`: "Ashkhar the Bellbound throws back its horns and
  roars, and the moor's restless dead come to it!").

Till its model's read (and where the licensed models aren't, as in CI) it's drawn as a lean horned
brute half as tall again as a man, grey-blue as ice (beasts/looks.js). The model viewer shows it,
and the Breach's demon, under *For the mightiest*. The rules two games share changed with it
(`NET_VERSION` 202: the demons, the rogue's rumour, a place step at the one its rumour told of).

### The Order of the Bell

A thread with no card of its own (`THREADS` `bellhaven`, *The Bell Tolls Again*): the Order of the
Bell come back to its mother house, Bellhaven (docs/WORLD.md *Bellhaven, the White Castle*), and
how it's broken (the user: "a prophet... rang the Great Bell", "expose and break them", "several
hooks", "the courts become hostile to that player and their party after crossing").

The Order of the Bell was knights and priests of the Six, who kept watch on the thin places and
bound what came through them in blessed silver (Ashkhar the Bellbound, under the shrine on the
moor, was theirs). What they drew up out of the thin place under Bellhaven had no body to chain,
only a voice, so they cast it into the silver of the Great Bell as it was made, hung the bell over
their own heads and chained its clapper. The Order dwindled away a lifetime ago and Bellhaven
stood empty. Then Osric Vane, a hedge-priest who found the Order's Rule half burned in the ashes
of a chapter-house, climbed up to the empty keep, cut the chain and rang the bell, and it
answered him. He calls himself the Prior, the Voice of the Bell: it speaks to each who hears it in
the voice they most wish to hear, and to him with the voice of the Six, and it asks only to be
fed. He's filled Bellhaven again: initiates in olive, brothers and sisters in white with a blue
cross (the mace-brothers among them with a morning star and a kite shield, `bellMaceman`: the
mace's crushing blows, docs/GAME.md), and the Black Choir in black, who sleep under the bell and no
longer sleep (creatures.js `bellInitiate` and the rest; docs/DUNGEONS.md *Bellhaven's keep*). They keep its courts (the
host's `#holdCourt`, docs/WORLD.md), and they ride out to cleanse the farms that won't kneel to
the bell's word: burned, and whoever's in them.

Three ways in, any of them beginning it if it isn't begun:
- **The rumour**: the priest at the temple in the settlement with a guild nearest Bellhaven
  (`opens`: `role` "priest", `post` "temple", `near` "bellhaven"), asked "You keep looking towards
  the hills.", in four pieces: the Great Bell rung again this spring, {way} of there; the old
  Order, and Osric Vane who rang it; his Order in white and black; and the cleansings. "I'll go
  after the cleansers." begins it there, its home that settlement; the priest takes back on it
  whoever gives it up.
- **The courts' warning**: warned off by one of the Order at their posts in Bellhaven's courts
  (core/scenery.js SCENERY `court` `thread`; the host's `#courtsAbout`): begun at Bellhaven, its
  home the priest's settlement.
- **The Bellbound's end** (`THREADS` `bellbound` `then`): the rogue, paying out its bounty, tells
  of a bell rung at Bellhaven the night Corbin went back to the shrine, and it's begun.

Its steps:
- **The cleansers** (a *fight*, 160 to 240 m from where it was begun): initiates and brothers of
  the Bell putting a farmstead to the torch, Brother Anselm the Cleanser among them, a mini-boss.
  All fallen, 60 gold to each who fought them and the Prior's writ (writings.js `writ`: the order
  under the bell's blue seal to cleanse the farms of the valley, and at its foot, in the Prior's
  own hand, "The Black Choir shall see it done").
- **The writ read out** (a *talk*: the priest at the temple in its home): "The cleansers carried
  this: a writ, under the Prior's seal." The priest reads it, will read it from the temple steps
  and send it to every temple in the land, and marks the way to Bellhaven on everyone's maps
  (`reveal`); 40 gold.
- **The keep** (an *enter*, `theme` "keep": the Keep of Bellhaven, gone into from its court):
  going in crosses the Order (the host's `#intoTheKeep`), its courts set against whoever did and
  their party from then on.
- **The Prior** (a *slay*: the keep's master, Prior Osric Vane, the Voice of the Bell, at the top
  of it by the Great Bell, his Black Choir about him): fallen, his own war mace or his shield
  among each hero's spoils, whenever he falls (docs/DUNGEONS.md *His spoils*), 150 gold to each in
  the keep and his book (writings.js `bell`: the night he rang it; what it says to him and to the Choir; the page of
  the old Rule sewn into the back, of what they sealed in the bell, and that it keeps what it
  speaks through, the brother struck down standing beneath it again when it tolls; and his last
  page: "if it does not, then I have fed it a valley, and it is still hungry").
- **The bell silent** (a *talk*: back to the priest): "The Prior's dead. This book was by his
  bell." The priest reads what the Rule says of the bell keeping its voice: when it tolls again
  he'll be standing under it again, his Order with him, and every one of them will know your face;
  go back up as often as you've the stomach for it. 250 gold, the thread at its end, and the Feast
  of the Silent Bell in the town for a day (`festival`, its shops' prices at 85 in the hundred).

Once the Prior's down (the host's `#priorFell`, whenever he falls, the thread's first time or any
after):
- **The Great Bell's one low note**, struck by no one, for those who felled him (SCENERY `court`
  `fallen`; the church bell's recording, deeper): "It's not done with him. When it tolls again,
  he'll walk again, and every one of the Order will know your face."
- **The Order sworn against them** (rare.js Legends `marks` "sworn", and crossed): everyone on his
  floor as he falls, and whoever dealt the last blow, and their parties. Its courts and its riders
  set on them wherever they see them, past their posts' guard and without a word of warning
  (battle.js `sworn`, the host's `#sworn`), not only within a few steps of their posts as on one
  who's only crossed them.
- **He walks again**: the keep's made again once its hoard's been taken and everyone's left, as any
  dungeon is (docs/DUNGEONS.md), the Prior its master again, and the Great Bell's heard tolling
  three times far off by everyone (SCENERY `court` `tolls`): "The Prior walks again." So the keep
  can be fought up again, the Order sworn the whole way.

### Building a card

The Stone Golem, the Orc King and Vharzul the Greenflame are made of pieces any card can be made of. A card that waits
somewhere of its own, with a rumour to begin it and a quest to follow, is these, each data:
1. **Its place** (worldplan/settle.js `LANDMARKS`, one a world each, laid out after those before it
   from numbers of their own): an `id`, a `kind`, a `name`, and where it's to be kept (heights
   `hills`, lands `biomes`, gentle as `steep`, `from`/`to` metres from the nearest start, within
   `guild` metres of a village or bigger for its rumour: Harrowstone's, the Sundered Ring's). Its kind in places.js `PLACE_KINDS`
   (`icon`, `holds`, and `scene`: what's found at its heart, setpieces/scenes.js `SCENES`); its
   layout in setpieces/neutral.js `LAYOUTS` (a people's works ruined: `ruinsOf`), its look in
   art/kits/neutral.js, its size in `NEUTRAL`.
2. **Its thread** (core/rare.js `THREADS`): its rumour (`opens`: told by an adventurer of a
   `calling` at the guild nearest it, every guild keeping one of each called for, `TALK_CALLINGS`;
   `ask`, `tale`, `take`, `taken`, `leave`; and `back`, what's asked and said as a player who gave
   it up is taken back on it, `keeperOf`), then its steps (`STEPS`): a *place* (`site`: its kind;
   `reach`; a `reward` of gold and a writing, core/writings.js); a *card* kept at a site (`far`, and
   `spoor`, how its prints are told, {way} which way they lead; `toward` a people's lands, `mark`ed
   on the maps, a `camp` pitched there); a *fight* (`foes` to drive out first, where its rumour was
   told of: `at` "opener"); a *talk* back at its `home`; or any of the others (*Threads*). A rumour
   told at a people's border village (`near` { border }: `borderOf`), and the world changed as it's
   taken up (`begins`: `burn`, the village set burning), are the Orc King's. A rumour told by
   another of the folk where they keep (`role`, `post`: a temple's priest), a card kept at the place
   of the step before (`here`), and a way in to go in by (*enter*, `theme`: a hell's), Vharzul's. A
   rumour told near a dungeon of a theme's (`near` { theme }) and a place step at one (`site`
   "dungeon", `theme`), Ashmaw's. A place step at the very place its rumour told of (`at`
   "opener": one of many of its kind, a shrine), Ashkhar's.
3. **Its card** (`RARE_CARDS`): `where` "site", `requires` its thread's card step, its `shape` (a
   `foe`: its `creature`, `champion` rank, `up` tiers, `title`, how much tougher than its kind it
   is, `health`) and its `reward` (a unique,
   `UNIQUES`, and gold), `kind` "unique" to come once a world; what its foe says as it falls
   (`last`); the hours it comes in (`gates` `hours`: Vharzul's, after dusk).
4. **Its foe** (creatures.js, weapons.js `NATURAL`): a world's boss (`worldBoss`: its bar across the
   top, its model wanted at once), seeing further (`sight`), never thrown (`steady`); its blows,
   one at random (`either`), heaving the ground (`quake`), lobbing what bursts (`bomb`: battle.js
   `BOMBS`, its shadow on the ground, `shadow`: spellfx.js `BOMB_LOOKS`), none nearer than its
   `least`; a blow struck several times (`blows`), one that throws (`toss`); attacks of its own now
   and then (`moves`: a `leap` at someone, a blow all round it, where it lands shown first,
   `telegraph`), a guard to get round (`stance`), and champions called at its health's marks
   (`rally`: by name, `title`, a tier or more under it, `down`, or told in words of its own,
   `told`): the Orc King's (*How he fights*); a blow that leaves something on whoever it catches
   (`quake` `afflict`: Vharzul's ring of fire, setting them burning).
   Drawn from its model (beasts/model.js `MODELS`: clips played one into the next,
   `chains`; what it carries in its hand, `carry`, thrown on in the model viewer too), its prints
   (world/tracks3d.js `OWN`), its spoils, lore and voice.
5. **Its reward's effect** (core/legendary.js `EFFECTS`, on any piece a unique is: core/gear.js
   `effectOf`): one let loose by blows struck, or a ward by blows taken (`ward`: `guard`, `skin`,
   `harden`; what the wearer's told, `felt`; drawn and heard as its `element` has it, app/game.js
   `WARD_LOOKS`); or a unique's own (`unique`, never rolled on a legendary), on every blow with no
   charge to fill (`always`: Kingsplitter's Cleave, Greenbrand's Witchfire).

Then debug mode deals it by its id (*Card and its thread*), and the unit tests (test/rare.test.js
*the Golem of Harrowstone*, *the Iron Crown*, *the Exile's Road*, *the Hound Unchained*) show how
to follow one through.

## Hell rifts

Once a day of the world, a hells' cult tears a rift open out in the wilds, and for half an hour
the land about it is thick with demons (`core/hellrift.js`, `core/host.js` `#hellRifts`; drawn by
`world/hellrift3d.js`). It's the world's: one at a time, the same for everyone in it. (A world of
many may have one open to every 25 players, two kilometres apart: `RIFTS_OPEN`, `riftMost`,
`riftsApart`, the scaling plan's 2-31. That's one in any world there can be today, none taking
more than 8 players, and one is all the host keeps open.)

- **When.** Each day of the world it's due at a time that day has (`dueOf`: between 4 and 26
  minutes past midnight, the world's own clock), none in a world's first 40 minutes
  (`HELL_RIFT.first`). If it can't open then (no one out in the world), it can a little later
  (`late`: 6 minutes); past that, none that day.
- **Where.** Its heart is torn open 0.8 to 2 km from one of the players (`riftSite`), on dry land
  250 m clear of every settlement, off the roads, out of shrines' sanctuary, its land inside the
  world. Its land is 400 m about its heart (`radius`).
- **How strong.** A tier over the mightiest hero about it (`riftTier`: might.js `calledTier`, +1),
  worked out again for each pack as it comes, so anyone can take part and it's a fight for
  everyone.
- **Its tears.** Six to eight lesser rifts (`tearsOf`) scattered through its land, well apart. Each
  stands out in the world as a hero comes within 120 m of it, a thing to strike (battle.js `tear`,
  `STANDS`: it only stands), and while one's within 70 m pours out a pack of the Breach's demons
  (`RIFT_DEMONS`: fiends, brimstone walkers, flaylings, cinder husks, slag gorgers, pyre acolytes)
  every 40 seconds, no more than two of its packs out at once. Its packs are held to the body
  budget as every pack is (*A ceiling*): none poured while it's full about the tear, and what more
  of a pack there'd have been goes into the hit points of those there are. Struck down, it's
  sealed: a small cache for whoever sealed it and any hero by it.
- **Its land.** The packs put out about the players in it (`#putOut`) are its demons, or now and
  then the cult's cultists (a quarter of them), as strong as its demons are.
- **Drawn as they are.** Its demons' models and its warden's are read as a player comes within
  250 m of its land (app/game.js `#modelsOfRift`), so the first of them met is drawn from its
  model, not its stand-in; and up to forty of them are held in full beside the bodies' budget
  (`QUALITY.models`: docs/GAME.md, *Past the bodies' budget, let go*), none drawn in a crowd as a stand-in.
- **Its guards.** Once a hero's within 60 m of its heart, its guards wake there: the Rift Warden (a
  Demon of the Breach, at a boss's strength), the cult's high priest (a mini-boss's), and three
  fiends. Its altar can't be struck while any of them stands. Let go if every hero goes 200 m off,
  they come again, those slain staying slain.
- **Its altar.** With its guards fallen, its altar stands bare (battle.js `altar`): struck down, the
  rift's closed. Each hero who fought there (struck one of its guards, tears or its altar, or had
  brimstone of it) and is in its land, and any hero at its heart, has a chest of their own: a great
  hoard, and one more hoard for each ten brimstone they had of it (five more at most), made for its
  demons' might. Every creature of it still standing goes back through it.
- **Brimstone.** Each of its demons that falls leaves the heroes within 40 m of it, and whoever
  felled it, brimstone (`BRIMSTONE`): one a demon, three a guard, fifteen the Warden.
- **The letter.** On its altar lies a cultist's letter (`letterOf`), kept in the journal of each hero
  who closed it, under *Writings*: which way the nearest hell is from there that they haven't
  found yet (`hellFor`), how far a walk, and what stands by its camp.
- **Time up.** Half an hour on, it seals itself, its creatures gone back through it, nothing gained.

What everyone sees and hears (app/game.js `#hellRiftTold`, `#riftSky`):

- Torn open, it's told everyone wherever they are, as the criers cry it: which way it is from them
  and how far, with a ripping sting (`riftTorn`) and the crier's bell. The criers in the towns cry
  it too, before any other news, which way it is from them (`riftCry`).
- A red chip across the top, under the buttons (hud.js `rift`), its time left, the last five
  minutes throbbing, and, in its land, the brimstone they have of it. Brimstone rises over them as
  it's had (`brimstone`, a dry crackle).
- On the world map, its land red with a burning tear at its heart where they've uncovered it; where
  they haven't, a red dashed ring with a "?" in it. Its time left on a tap. On the minimap, its land
  ringed in red and its tear throbbing at its heart, or at the edge the way it is.
- In its land the sky reddens as a great fire spell reddens it (view.js `setOmen` "fire"), eased in
  and out.
- Its tears are rips in the world, hanging over the ground: a seething dark in each, a red fire
  swirling deep within it, its torn rim burning red to gold to white-hot at its very edge; the whole
  throbbing like a heart in anger, swelling as it throbs and flickering, a glow licking out round
  its rim, embers streaming up off it and the ground under it glowing. The great tear at its heart
  stands over its altar, a column of red light going up from it, seen across the land; its altar
  is black stone, horned, a burning sigil on it, under a dome of red light while its guards stand.
  A tear sealed folds in on itself (`tearSealed`); its altar smashed, all of it does
  (`altarSmashed`).
- The debug overlay's `hellrift` command tears one open before the player, its heart 120 m off.

## Adventurers' caches

Here and there out in the wilds lies a chest some adventurer stowed and never came back for, and a
band of the land's brigands has found it and keeps it (`core/caches.js`, the host's `#caches`).
- **Where.** It's one of the wilds director's cards (*The wilds director*, above): one turns up
  70 to 100 m ahead of a player, within about 35° of the way they're going. Only ground crossed on
  foot out of the settlements counts: not a step in a town, nor a leap of more than 20 m in half a
  second (carried by magic or a portal). It's put on open,
  dry ground (85% of the squares out to its guards' round free to walk on, and every stop on the
  round: `openAround`), at least 25 m from every road, track and trail with its guards' round and
  all (32 m from the cache), 80 m clear of every settlement, 90 m from the places worth finding and
  the wild camps, and 150 m from any other cache (`cacheClear`). Nowhere like that ahead, it's
  tried for again on the next look, and it may then turn up any way about them. Players crossing
  the wilds together (one group) find one between them, not one each: once one's put out ahead of
  any of them, how far each of them has crossed is counted afresh from there.
- **Who keeps it** (`CACHE_BANDS`), brigands of that land, all with hands:
  - outlaws under a bandit chief in the farmland, meadows, woods, elfwood, heath and on the beaches;
  - goblin raiders under an ogre in the badlands, the savannah and on the heath;
  - goblins under a troll in the mountains, the snows and the tundra;
  - the restless dead (skeletons, a stronger one leading) in the marshes and on the tundra;
  - cultists in the marshes, dark woods, jungle and the burning lands.

  Where more than one band's found, it's any of them.
- **How strong.** As strong as its land (`tierAt`), or as the mightiest player within 120 m of it
  (their might's tier, one every ten of it, a tier above it: `cacheTier`, core/might.js
  `mightTier`), whichever's the more. So it's never weaker
  than what lives there, and a strong player meets a band to match them anywhere. Three keep it
  near home, up to four from the third tier and up to five from the fifth (`cacheCount`, their
  leader too), their leader two tiers above the rest (`CACHES.lead`). Hard to beat alone. Against
  the side of those it's put out for (*How the wild answers*), more of the band and each tougher,
  their leader tougher still.
- **How they keep it.** Their leader stands by the cache; the rest walk a round seven metres about
  it, six stops spread round it (`roundOf`), each starting at its own and standing a moment (1.5 to
  3.5 s) at each before walking on to the next (`wild.round`, battle.js `#wild`). Each goes for
  anyone who comes within 8 m of them (`CACHES.guard`), and they're one pack, so strike one and the
  rest who see it come too.
- **Its chest** is the places' chest (drawn by `world/drops3d.js`), locked while any of them stands
  ("It's locked fast, and those keeping it are still about."). Once the last falls it opens, a share
  for each player within 39 m of it, and for each who struck or felled any of its band (or whose
  follower or creature did: `fought`, host.js `#foughtFor`), however far off they drew them to do
  it, told so ("The adventurer's cache is open: your share waits at its mark."; the user: "I
  kited off the bandit chief and killed him fairly far from the adventurer's cache and killed his
  bandit companions and no chest showed up at the mark on the ground"); theirs alone to take, at
  the cache, for five minutes (`rollCache`): 20 to 45 gold, 35% more for
  each tier above the first; two or three pieces of gear (any but a people's uniform), as well made
  as the band was strong (`CACHE_MAKES`: mostly common and fine near home; masterwork, rare, very
  rare and legendary for the mightiest), a wand's or grimoire's boost rolled as a shop's is; and a healing
  draught, more often than not.
- **On the maps.** Once a player's within 60 m of it, it's said ("An adventurer's cache, and
  outlaws keeping it.") and marked on their minimap and world map with a chest's icon, rimmed grey
  once it's opened.
- **Gone** once every player's 200 m from it (and none of its guards is fighting): its guards let
  go, and the cache with them. Another comes later. Its guards don't count among those kept about
  the players, and the ground where they fall isn't marked cleared.

The caches and how far each player's crossed the wilds since the last are kept in a snapshot
(`SNAPSHOT_VERSION` 7), so a player joining finds them where they are.

## Treasure maps

Now and then a chest holds a map of where something was buried, and any adventurers' guild sells
a plain one (`core/treasure.js`, the host's `#treasures`). Read out in the wilds, it marks a circle
to search on its reader's maps, and their party's; whoever buried it left a band to keep it.
- **The map.** One thing (`treasureMap`, progress.js ITEMS) in every make gear comes in: common,
  fine, masterwork, rare, very rare and legendary (`MAP_GRADES`), named for it ("Rare treasure
  map") and shown in its colour, worth more the rarer (its make's price, as gear's). It's read
  from the pack ("Read"), kept with the tomes and scrolls.
- **Where it's had.**
  - **Bought:** a common one, 40 gold, at any adventurers' guild; never a better one, and no other
    shop has them.
  - **In a share of a chest** (`MAP_FINDS`, `withMap`: each player's share rolled for itself):
    - one in ten of a place's chests and of the adventurers' caches;
    - one in twelve of a dungeon's chests (never its fallen's remains);
    - three in ten of a hoard (a drake's, a dungeon boss's);
    - half of a great hoard (a Dreadthorn's, the Tower of Sar Mordal's).

    How well made it is goes by the chest's tier (`MAP_MAKES`, `foundMap`; a lair's hoard, its
    master's: a drake's and a Dreadthorn's the tenth):
    - tiers 1 and 2: common, now and then fine;
    - tiers 3 and 4: up to masterwork;
    - tiers 5 and 6: up to very rare;
    - tiers 7 and 8: up to legendary, now and then;
    - tiers 9 and 10: rare or better, a legendary one in seven.
  - **In a treasure dug up:** one in eight of the shares holds another, as well made or the next
    better.
- **Read.** Only out in the world (not in a building: "Read it out in the world, under the open
  sky."), and three of a player's own at most at once (`TREASURE.most`: "You're on the trail of
  three treasures already").
  - **Where it leads** (`placeTreasure`): as far off as its make has it (`TREASURES` `reach`), any
    way, 150 m in from the world's edge, on the ground a cache could be on (`cacheClear`: dry, off
    the roads, clear of the settlements, the places worth finding, the camps, any cache or other
    treasure), with a way there across the world from where it was read (core/journey.js
    `wayAcross`).
  - **What's marked:** a circle round the spot, its make's `radius` wide, its middle anywhere that
    keeps the spot within two thirds of the way to its edge.
  - **What it's called:** the map's gone from the pack, and its reader's told which way and how
    far ("The rare treasure map shows somewhere 1.2 km south-west…"), with a quill's scratch.
  - **Nowhere found** ("The map's marks fit nothing round here"): the map's kept.

  | Make | How far (m) | Circle (m) | Keepers | Tiers up | Leader | Gold | Gear | Prize |
  |---|---|---|---|---|---|---|---|---|
  | Common | 300–700 | 40 | 3–4 | 0 | | ×1.5 | 1–2 | |
  | Fine | 450–950 | 50 | 3–5 | 0 | | ×2 | 1–2 | fine |
  | Masterwork | 600–1,300 | 60 | 4–5 | 1 | | ×3 | 2–3 | masterwork |
  | Rare | 800–1,700 | 75 | 4–6 | 1 | | ×4.5 | 2–3 | rare |
  | Very rare | 1,000–2,200 | 90 | 5–6 | 2 | elite | ×6 | 2–3 | very rare |
  | Legendary | 1,300–2,800 | 110 | 5–7 | 2 | elite | ×9 | 3–4 | legendary |
- **Who hunts it** (`huntersOf`): its reader, and whoever's in their party (*Parties*, docs/WAR.md),
  now. Each of them has its circle on their world map and minimap (`drawSearch`, app/mapicons.js:
  a dashed ring in the map's make's colour, faintly filled, an X at its middle; their own bolder
  than another's), and the hunt in their journal (*Treasure hunts*: which way, and whose map), their
  own each to give up ("Give up": the `treasure` command, `do` "abandon"; its keepers let go). Told
  when one of their party reads one ("Bryn's fine treasure map: where it leads is marked…"). Anyone
  else sees nothing of it.
- **Its keepers wake** once one of its hunters out in the world comes within 40 m of its circle
  (`TREASURE.rouse`, `nearTreasure`).
  - **Where they stand:** about where it's buried, on open enough ground for them, as near where
    the map has it as can be (within 12 m: `TREASURE.shift`; `spot`, kept from then on).
  - **Who they are:** a band of the land there (`CACHE_BANDS`, as a cache's: outlaws, goblin raiders,
    goblins under a troll, the restless dead, cultists), as many as its make has (`treasureCount`).
  - **How strong:** as a cache there would be, its make's tiers more (`treasureTier`: the land's
    tier or the reader's might's tier when it was read, whichever's the more), up to the tenth.
  - **How they keep it:** as a cache's band keeps it (#putBand, shared with the caches), against
    the side of the group the hunter's in.
  - **Its leader:** a very rare or legendary map's is an elite (*Elites*: three times the hit
    points, its prize when it falls).
  - **What's told:** those of its hunters near it: "Whoever buried it left outlaws keeping it. Put
    them all down to dig it up."
  - **What's seen:** nothing above ground. Within 15 m of where it's buried (`TREASURE.seen`), its
    hunters see it glint (world/treasure3d.js: a twinkling gold star over a mound of turned earth).
  - **Let go** with the caches once every player's further than 200 m, and its circle's width
    twice over and 40 m more, from them (never while a hunter's near enough to wake them again).
    The treasure stays where it was buried, for them to wake afresh.
- **Dug up** once the last of them falls (#unearth).
  - **Who has a share:** each of its hunters within 39 m of it (as at a cache), and each who struck
    or felled one of them (`fought`) wherever they are, told so ("The treasure's dug up: your share
    waits where it was buried."). Another player there, in no party with its reader, has none.
  - **Each share** (`rollTreasure`), theirs alone to take where it was buried, for five minutes:
    - gold: 20 to 45 times its make's `gold`, 35% more for each tier past the first;
    - gear as well made as a cache's at its tier, as many as its make has;
    - from a fine map on, a prize as well made as the map;
    - a healing draught;
    - now and then (`TREASURE.map`) another map.

    Its lid's lifted ("You dig up the treasure…"), with no lock to turn.
  - **The hunt's done**, and its hunters not there are told ("Bryn's treasure's been dug up,
    without you.").

The treasures hunted are kept in a snapshot (`SNAPSHOT_VERSION` 32, none in a world kept before),
so a player joining finds them as they are; what's said between games changed (`NET_VERSION` 155).

## Seen from high ground

A player on a rise well above the land round them finds the places worth finding that the land
between doesn't hide, without going near (`core/sighting.js`, the host's `#spotting`; the
Alexandrian's "visible" locations, spotted from a distance).
- **High ground** (`highGround`): the land stands at least 10 m above the average of eight points
  80 m round. About one spot in twenty-one is, in the two worlds scanned (seeds 1 and 2):
  hilltops, ridges and crags, not the plains.
- **How far** (`reachOver`): 200 m, and 15 m more for each metre the player stands over the
  place's ground, up to a kilometre.
- **In sight** (`inSight`): no land along the way, sampled every 16 m, stands above the line from
  the player's eyes (1.7 m up) to 4 m over the place's ground. The last 24 m at either end aren't
  sampled: the rise's own top, and the place's own ground.
- **What's found** (`sightedFrom`): the places worth finding they hadn't found (`core/places.js`
  `placesOf`, the dungeons' ways in, and the dens, *Dens*), the nearest first: four from a typical
  rise, fifteen at most in the two worlds scanned. The host looks each time it looks round (every
  500 ms); a look takes about a quarter of a millisecond. It's pure arithmetic over the lie of the land
  (`terrain/height.js` `landHeight`), the same on every copy of the world.
- **Kept** as spotted (`Explored.spot`, `spotted`, kept with the character; nothing's written till
  something's seen, so older saves and snapshots carry on as they were). It's found wherever being
  near would count (`Explored.knows`, the one rule): its icon on the world map, over the fog; the
  rumour of it done with (`rumoursNear`, the journal's circles); a guild's request to survey it,
  ready.
- **Said**, with a quill's scratch: "From up here you can see a ruined castle, 900 m north-east:
  it's on your map." (or how many).
- **The party** finds them too, as found by the one who saw them ("Ada found …", and "found by
  Ada" on the world map), as with shared finds (docs/WAR.md *Parties*).

## By night

The world's clock has a day and a night (docs/GAME.md, *Day and night*), and the wild has its own
hours (`night` in `CREATURES`; the terrain plan's M7e-3):
- **The night's own** (`night: "only"`): the bat swarms, the skeletons out in the open, the
  will-o'-wisps, the black shuck, the shadow stalkers, the hodmedods, the mares and the werewolves
  are out only
  after dark (from half through
  the dusk to half through the dawn, when the guards' torches are lit). At daybreak those out of
  everyone's sight (30 m or more from every player) and not fighting go to ground (let go); none are
  put out by day. The skeletons of the undead camps and the ruined castles are always there.
- **The night's hunters** (`night: "more"`): wolves, dire wolves, pumas, hyenas, sand scorpions,
  badgers, hounds of Annwn, jackals, Nandi bears, jaguars, bloodflies, giant centipedes, kelpies,
  ahuizotls, draugar and cultists are met twice as often after dark, and the night's own three times
  (`NIGHT_WEIGHT`).
- **More of them:** after dark the host keeps one more (`WILDS.night`) about each player out in
  the world, five in all.
- **Seeing in the dark** (`darkSight`): out of the light everyone sees less far at night (a third
  to a half as far: docs/GAME.md, *Seeing at night*), but the night's own, the night's hunters but
  the scorpions and cultists, the cave spiders, the blind cave olms, the basilisks and the wight
  lord see as far as by day. So out in the dark
  they see a hero long before the hero sees them; a torch or a lit road evens it.

## How they behave

- **Temper.** An aggressive creature comes for anyone it sees; a territorial one for anyone who
  comes within its `guard` squares; a defensive one (the porcupine, the green slime) fights only
  whoever strikes it or its pack. The wary beasts roaming the wilds are minded by a reaction roll
  instead (*Wary beasts*, below), their temper swaying it.
- **Packs.** A pack keeps together, following its leader, and turns as one on whoever strikes any
  of them (who sees it).
- **Wandering.** Standing a while, then wandering off a little (within `roam` metres of where it
  was put out), and never chasing anyone more than `leash` metres from there.
- **The people's soldiers** go after any creature near them that's a menace (aggressive or
  territorial) or that's fighting, and leave the harmless be. Followers fight beside their player.
- **Knocked down.** A blow that knocks its target off its feet (`knockdown` on an attack, in ms:
  the rock tusker's charge, 1.5 s; a Cape buffalo's, 1.2 s) stuns them for that long. They fall (quicker than a death), lie
  a moment, sit up with their feet drawn under them and rise; until they're up they can't move,
  fight, cast, use anything or talk (the host refuses: "You're down: get up first").

## Whom they go for

Each of the wild's creatures, and each soldier, keeps a table of those set on it and how much:
its *enmity* (battle.js `ENMITY`, `TAUNT`, `SLIP`; the owner: "how threat is dealt with in the
MMO Final Fantasy XIV"). It goes for whoever's top of it, so whoever harms it most draws it, and a
warrior can take it off whoever it's on.

- **What fills it.** Each blow that lands, its harm (one that misses, `seed`: 1); a lingering ill
  (poison, burning), half its harm (`lingering`) as it ticks; healing someone it's on, half the hit
  points mended (`healing`), the healer's, shared among all those on the one healed. Healing never
  starts a fight: one not on them takes none of it.
- **Weighed by who does it** (their `enmityWeight`): a player 1, more with a shield in hand, 0.2 a
  rank of their Shield (twice as much at Legend, host.js `SHIELD_ENMITY`: FFXIV's tank stance,
  earned by blocking, no button to it); a hired warrior 3 (a Shield master 4), a mage and a
  cleric 1, a ranger 0.7, a rogue 0.5; a creature called 3, one raised 1.5 (followers.js
  `ENMITY_WEIGHTS`); a soldier or a creature 1.
- **Whom it goes for.** The one with the most that it can see and go for (within its leash, and
  for a guard, AGGRO's room on a player: there's always room on a player for one they've struck
  in the last 10 seconds, docs/GAME.md *The player first*). But it keeps to the one it's on till another's past them
  by a tenth, if they're within 3 squares of it (`near`, `hand`), or by three tenths from further
  off (`far`), as in World of Warcraft: no one's pulled back and forth across a fight, and a
  creature fighting up close doesn't cross the field after a mage who's edged ahead. Of two with
  as much, whoever was on its table first.
- **To begin with**, with no one on its table, whom it went for before: the nearest it can see (a
  guard, first a player near it: *How they behave*), put on its table with a seed. One it was set
  on otherwise (sprung at, charging) counts as if seeded.
- **Forgotten** a minute after the last of it (`FOE_MS`); at once if they fall (knocked down or
  dead) or are taken away; and all of it when it gives up and goes home, is pacified, or its nerve
  goes.
- **A taunt** (FFXIV's Provoke) makes one go for the taunter: their enmity set to half again the
  most it has for anyone (`over`), at the least, and on them, made to, for 4 seconds (`ms`); from up
  to 16 squares off (`reach`), on one that can see them, every 15 seconds. It's struck at, as a
  blow is: a wolf taunted, its pack's after them too. While one's taunt holds, another's doesn't
  take (as in Path of Exile); it's over at once if the taunter falls or goes. Always lands: there's
  no roll.
- **A war cry** (`cry`) taunts every foe within 6 squares that can see the crier at once, to a
  fifth again the most, for 3 seconds, every 30.
- **Slipping away** (`SLIP`) halves one's enmity with every foe within 12 squares and gives up any
  taunt of theirs, every 30 seconds.
- **Who uses them:**
  - *The player*: Taunt (Endurance at Adept), War cry (Endurance at Veteran) and Slip away
    (Evasion at Adept), put on an action wheel or the Action Bar (docs/GAME.md *Abilities*). Taunt
    needs no shield: anyone can pull a foe off their cleric.
  - *A hired warrior* (its "protect"): coming to a foe that's on its leader, or on a cleric or mage
    of theirs, it taunts it off them as soon as its taunt's ready (15 s, sooner from level 4). Not
    one its leader's taunted in the last 15 seconds (`leave`): a foe the player's taken is theirs
    to hold. Unless they're under half their health (`rescue`), or they've told it to cover them
    (Cover me, on their followers' wheel: 8 seconds, `cover`). A Shield master (level 10) gives a
    war cry once three or more foes near it (`many`) are on its leader or those it guards.
  - *A hired rogue* of level 7 or more slips away as soon as a foe near it's on it.
  - *A creature called by Summon* comes in with a roar, a war cry 1.5 seconds long (host.js
    `CALLED_CRY_MS`); told to cover its caller, it roars again, every 30 seconds.
- **Bosses resist** (`TAUNT.resist`): a dungeon's boss, a hell level's own, one of a kind (the
  Behemoth among them) or an elite is made to for half as long, and taunted three times within 20
  seconds, shrugs taunts off for 10 (as in Elder Scrolls Online): held, not chain-locked. Stuns
  wear thin on the same ones (`STUNS`: half as long, and each within 20 seconds of the last half
  as long again; docs/MAGIC.md *Hexes*). Their
  tables work as anyone's, and some of their specials read them (docs/DUNGEONS.md: the Goblin
  King's volley at whoever's second, the Ant Monster's flock set on her top). The Behemoth weighs
  whom it's most set on as two more of their fellows near them (battle.js `COLOSSAL_ENMITY`).
- **The same in every copy.** Amounts are only added and multiplied by plain numbers, and ties go
  to whoever was first on the table, so every copy of a world keeps the same tables step for step.
  They're kept in a snapshot (`SNAPSHOT_VERSION` 46: a world kept from before with none yet,
  taunted by no one, a player's own weighed by their calling), and the world's checksum takes in
  whom each is on.

### Who's had a hand in it: the tag ledger

Beside its enmity, one of the wild, a colossus or an invasion's raider keeps a ledger of the
players who've had a hand in its fight (core/battle.js `TAGS`, its `tags`; the scaling plan's
`2-11`). Under each player:

- the harm they've done it, their followers' counted as theirs;
- the harm they've taken from it themselves;
- the hit points they or theirs have mended in those it was on, shared among those on the one
  mended (`Battle.tagsOf` weighs mending at half, `TAGS.healing`).

Harm is what came off the hit points, never more than there were. A tag is let go once its
player's been more than 60 m off, or on another map, for a minute (`TAGS.far`, `TAGS.lapse`;
looked at each second), and a player who leaves the world leaves every ledger. A world's rule,
`loot`, has who's paid read from it (*Who's paid: by nearness, or by tags*, below).
It's kept with the world (a character's `tags`, where it has any) and it's the host's alone:
no game's shown it. (`test/tags.test.js`.)

Who a ledger credits, and how well, is worked out apart from the world (core/credit.js; the
plan's `2-12`; `test/credit.test.js`):

- `eligible`: everyone with some weight in the ledger who isn't marked away.
- An ordinary foe pays each of them in full.
- A leader pays by medal (`tierOf`, `CREDIT`): **gold** for a weight of 5% of its hit points, or
  half a fair share of them (its hit points split evenly among those credited) if that's less;
  **silver** for half of gold's line; **bronze** for any tag. They pay 100, 85 and 75% of
  gold's coin and chance of gear.

### Who's paid: by nearness, or by tags

A world's rule, `loot` (core/host.js `RULES`, `RULE_CHOICES`; the plan's `2-13`;
`test/loot.test.js`), says who's paid for what's brought down:

- **`near`**, as ever and unless a world says: everyone standing within reach, a hand in it or
  not, and the feller's party near.
- **`tagged`**, a world shared by strangers' (the `shared` preset): everyone the ledger credits
  (`eligible`: some weight in it, not marked away), wherever they stand and standing or fallen;
  no one who only stood by.

By tags:

- a foe's spoils (`#spoils`) are a bundle for each with a tag on it;
- what's on it, its count for requests, and the strength of felling it (`#credit`) are each of
  theirs, of the feller's party or not;
- those with a tag on a guard as it falls have fought for what it guarded (`#tagsKept`: a
  cache's, a held place's, a lair's and a rift's `fought`), and its chest, its hoard, a
  treasure's, a rift's brimstone and its chests are theirs alone, not for one who only stood
  there;
- a rare encounter's taken part in (`#rareLook`, `#rareFell`) by those with a tag on one of its
  foes, or whom one's on.

By tags, a **leader** (a pack's, or a lair's or den's master) pays by medal (the plan's `2-14`;
`#spoils`): each credited has their medal's share of its gold (gold 100%, silver 85%, bronze
75%), and its prize with that chance. They're told with their spoils ("A silver medal for
bringing down the wolf: most of its spoils for you.", core/credit.js `medalWords`; the "A quest
done" cue). An ordinary foe pays everyone credited in full, with no medal.

By tags, too, a pack in a fight is sent more of its own when the side **with a tag on one of
it** grows (the plan's `2-15`; `#reinforce`, `#sideTagging`), not when more players come near:
one who only walks past a fight brings no more of them down on those in it.

And in any world: one fallen near a foe with a tag on it is paid with those standing, and one
with a tag who's of another party, or too far off, has it count for their requests.

## Wary beasts

The wild's natural beasts roaming out in the world (`core/wary.js` `WARY`: rats, porcupines,
wolves, dire wolves, boars, snakes, bears, pumas, badgers, wild bulls, rook flocks, harts, hyenas,
jackals, Cape buffalo, jaguars, crocodiles, boas, spitting cobras, Gila monsters, rock tuskers)
don't all simply come for a player on sight: each pack is minded one way or another the first time
it sees one, by a reaction roll as the old tabletop games had it (battle.js `#wary`, `#mind`). The
rest of the wild (the night's own, the fae, the dead, monsters, swarms of vermin, dungeon things)
fights as it always has, and so do the wary beasts that keep a camp, a cache, a lair or a place,
an elite and its escort, and those sent after a player (a build-up's, an ambush's: `reacts`
false). A den's are minded too, the readier to fight for being near it.
- **The roll** (`twoDice`, `moodFor`, `REACTION`): two dice, and what sways it added (`NERVE`, the
  host's `#nerve`, `nerveOf`), the lower the worse for the player: 2 or less, it comes for them;
  3 to 5, it warns them off; 6 to 8, it watches them (a hunter stalks them); 9 to 11, it keeps
  away; 12 or more, it's curious (one that can't be tamed watches instead). One mood for its
  whole pack, rolled against the first player it sees, and rolled again once that player's gone,
  fallen, elsewhere or far off (60 m past its leash), or its while fed is over.
- **What sways it** (`NERVE`): its temper (aggressive −3, territorial −1, defensive +2); how a
  fight with it would go for the player, their might against its power (core/might.js
  `fightLook`: an easy kill +3, fair 0, hard −1, deadly −2); a pack of three or more −1; a night
  hunter after dark −1 (*By night*); near its den −2; light about the player (the Light over them,
  or standing in a lit place) +2 to one shy of fire (`fireShy`: the hunting beasts); a player
  under half their health −2 to a hunter (`predator`); one carrying meat (meat bait, or meat
  carved from a beast) −1 to a hunter.
- **Warning them off** (`MOODS.warn`, `#warnOff`): it stands its ground turned to them and makes
  its display every 2.6 s while they're within 12 m ("warning", `display`: a wolf snarls and
  snaps, a boar scrapes the ground, a bear rears, a big cat hisses and swipes, a bull or buffalo
  paws and stamps, a hart lowers its antlers, a snake coils, a porcupine bristles and rattles its
  quills, a rook flock scatters up and calls: app/game.js `WARNINGS`, audio `beastGrowl`,
  `beastSnort`, `beastHiss`, `quillRattle`). It charges, its pack with it ("charge"), one who comes
  within 5 m (or its guard, territorial) or stays within 12 m six seconds; it settles once they're
  past 16 m.
- **Watching** (`MOODS.watch`): a grazer keeps 12 m off, turned to them (`#watch`); a hunter stalks
  them (`#stalk`), keeping 16 to 22 m off and following them as far as 60 m past its leash,
  closing in again at a run when it falls behind, and strikes once they're under half their
  health, fighting something else, or making camp near it (below). Its eyes shine in the dark at
  night, out beyond the light (world/wild3d.js `EyeShine`: two pale points, up to 42 m off, once
  the day's light is under 35%), as any hunting beast's do.
- **Keeping away** (`MOODS.avoid`, `#keepAway`): off to 20 m from them, and off again if they come
  within 12 m.
- **Curious** (`MOODS.curious`, `#nose`): it comes up to 6 m of them, keeps within 8 m, sniffing
  at them now and then, for a minute; only watching them after that. Fed while curious, it may
  follow them (*Tamed beasts*).
- **Fed** (`MOODS.fed`): food thrown it and eaten (*Bait*), it leaves them be three minutes,
  wandering as it would, unless it's struck.
- **Struck**, any of them, the pack's minded to come for whoever struck it, as ever.
- **Its nerve** (`MORALE`, `#limpOff`, `#unnerve`, `#falter`): at a quarter of its health or under,
  it limps off from the nearest of its foes at 0.9 of its walking pace, slower than a player, so
  one who goes after it catches it ("fled"); and so does the
  rest of its pack once its leader falls or half of it's down (of as many as were put out:
  `packSize`). Cornered, nowhere to go and someone within 2 m, it turns and fights. Once it's 40 m
  from every player, it's gone (let go, its spoils with it). A den's own (*Dens*) stand their
  ground there: minded as the rest, but their nerve never goes (`stands`).
- **Spared** ("spared"; core/bestiary.js `spare`, `RESEARCH.spared`): a pack warned, watching,
  keeping away, curious or fed, and left behind unfought 30 m off: the player knows its kind the
  better for it, a point of research to its page.
- **Shown** (hud.js `mood`, `MOOD_MARKS`): a mark on its bar, coloured: "!" warning you off, "◉"
  watching you (stalking you, a hunter's), "↩" keeping away, "?" curious, "✓" fed, "↯" fleeing;
  its words its title (shown with the mouse over it) and its label. A player who knows its kind well (its bestiary page
  at 2 or more: game.js `MINDS_KNOWN`) is told how it's minded, once a pack and mood ("The wolf's
  hackles are up: it'll come at you if you come on, or stay. Back away.", "The wolf's watching
  you, keeping its distance: waiting for you to weaken.", "The boar watches you warily, keeping
  off.", "The hart wants nothing to do with you.", "The wolf's curious about you. Feed it, and it
  may follow you.").
- **Making camp** (core/host.js `#camp`, `campRefusal`): a wary beast that means no harm just now
  (keeping away, fed, curious, its nerve gone, or a grazer only watching) doesn't keep a player
  from making camp, as one hostile near would. A hunter stalking them does: they're refused, and
  it strikes.

## Bait

Food thrown to the wild's beasts (`core/wary.js` `BAIT`, battle.js `toss`, `#forage`; core/host.js
`#use`): meat for the hunters, feed for the grazers (`WARY` `eats`: the boars, bears, badgers and
rats take either).
- **Meat bait** (`meatBait`, 3 gold: "Scraps of raw meat to throw to a hunting beast…") and a
  **feed bag** (`feedBag`, 2 gold: "A sack of apples and grain…"), sold at the taverns (the
  barkeep, the serving wenches, the innkeeper), the adventurers' guild and always by a pedlar on
  the road (*A stranger*: a healing draught, the meat bait and the feed bag always, and three
  more). Any meat carved from a beast (its `food` part: *What they leave*) does as meat bait.
- **Thrown** at the beast the player's named, set on or locked on, or the nearest they can see
  within 12 m that eats it (`#eaterNear`), landing a stride short of its feet; none, 5 m ahead of
  them. It's a throw like a blow, let go 0.4 s in (refused "Out of range" past 12 m, or in the
  middle of a blow or a spell); seen arcing through the air and lying on the ground where it lands
  (world/wild3d.js `BaitLook`: a bundle of raw meat, or a tied sack of feed with apples at its
  neck), heard landing (`baitLand`). From the pack ("Throw", or "Throw to a beast" for meat carved from one),
  from an enemy's wheel, or from the Action Bar (docs/GAME.md *The action wheel*). Lying uneaten,
  it's gone after a minute.
- **Eaten**: a wary beast that eats it, within 10 m of where it lands, goes to it and eats eight
  seconds (`eat`, heard: `beastEat`), its pack's to share (one bait feeds a pack); then it's fed
  (*Wary beasts*), leaving them be three minutes. One already coming for a player is drawn off
  them only a moment (`distract`, four seconds), and back after them, once for each bait thrown.

## Tamed beasts

A curious wary beast that can be tamed (`WARY` `tames`: the wolves, dire wolves, boars, bears,
pumas, badgers, wild bulls, harts, hyenas, jackals, Cape buffalo, jaguars, rock tuskers and the
porcupine) fed three times (`BAIT.tame`) by the player it's curious of, within its minute of
curiosity (each feeding starting it afresh), follows them ("tamed": core/host.js `#tame`; "The
wolf follows you now, fed and tamed: yours till it falls, or you let it go.", heard: synth.js
`tamedChime`).
- **Theirs** as a creature called by a spell is (a companion: `#companion`, `tamed`), fighting
  beside them, as hurt as it was, but for no while: till it falls or they let it go (Dismiss, in
  the party menu). One at a time: another tamed, the one before goes back to the wild. Never part
  of their might (core/might.js: companions never are).
- **Shown** down the party's side with a tawny rim (hud.js `PARTY_KINDS` `tamed`, styles.css
  `--tamed`), no time left under it.
- **Kept** with their character (characterOf's `followers`: `{ tamed, creature, tier, name }`;
  netplay.js `characterFrom`, one, of a kind that tames; app/save.js `loadFollowers`), and brought
  back with them when they join a world. Carried off by magic (Teleport, Word of Recall, Wizard's
  Walk, a summons, or to safety after they fall), where a creature called by a spell is lost, it
  finds them again as a companion left behind does (`#keepUp`).

## What lingers

Some creatures' blows leave something behind (`core/afflictions.js`; each attack's `afflict` in
`core/weapons.js` `NATURAL`: which, and how likely). Each hurts a little every so often, or
hinders, until it wears off; the one who did it is who brought down anyone it's the last of.
Struck again with it while it's on, it lasts from then (as strong as the stronger). The hurt each
time is as strong as the creature (its tier's power), so a far-out scorpion's venom is worse than
an adder's near home.

| Affliction | Lasts | Hurts | Besides | From | Cure (at the guild) |
| --- | --- | --- | --- | --- | --- |
| Envenomed | 12 s | 2 every 1.2 s | moving at three quarters' pace | a black widow's bite and pounce | Cure poison draught, 12 gold |
| Poisoned | 9 s | 1 every 1.5 s | | adder, bog frog (spit), wyvern and scorpion stings, cave spider's bite, Gila monster's bite, death worm's bite and acid, a spitting cobra's, a basilisk's and a giant centipede's bite, cobra and knucker venom, a chimera's serpent tail | Cure poison draught, 12 gold |
| Diseased | 45 s | 1 every 5 s | stamina comes back at 40% | rats, bats, hyenas, jackals, cave olms, bloodflies, skeletons, draugar, boggarts | Cure disease draught, 18 gold |
| Withered | 20 s | 1 every 2.5 s | healing takes half as well | the wight lord's curse and a draugr's, the black shuck's bite, a wraith's claws and draining, a mare's nightmares | Invigorating draught, 22 gold |
| Burning | 4 s | 1 every 0.8 s | | the drake's fire and a chimera's, a magma slime's lava and slam, a salamander's bite and fire | Burn salve, 8 gold |
| Bleeding | 10 s | 1 every 2 s | | wolves, boars, bears, pumas, crocodiles, knuckers, harts' antlers, ahuizotls, chimeras' claws, a hodmedod's sickle, the drake's bite... | Bandage, 5 gold |
| Slowed | 5 s | | moving at half pace | a spider's web, a treant's roots, a frost troll's club, a ghost's touch, a great boa's or a knucker's coils, pixies' dazzle, a basilisk's glare, a kelpie's bite, an ahuizotl's tail-hand, a mare's weight | Quickening draught, 10 gold |

Caught at a bordello (a courtesan's company, one time in four: docs/GAME.md), the pox is
**Diseased** too, for an hour: stamina comes back at 40%, but it doesn't hurt; the Cure disease
draught ends it as it does the wild's sickness.

A cure ends it at once (and only it: used with nothing to cure, it isn't used). Each can go on an
action wheel, as a draught can.

**How it shows.**
- **On the player's plate**, an icon for each (a venom drop with a skull in it, a black drop with
  a widow's red hourglass and two fangs over it, a pocked ball with
  flies, a cracked grey heart, a flame, a drop of blood, a web or roots or a snowflake for what's
  slowing them), on a blood-red disc ringed in its colour, darkening round as it wears off, the
  soonest over first (before the gold-rimmed sapphire tiles of what does them good, in one row:
  docs/MAGIC.md). Over the bars of anyone
  else with something on them, the same, smaller. The player's told when something takes hold
  ("You're poisoned!"), the first time with the cure and where it's sold, and when it's over.
- **On whoever has it:** venom's bubbles rising and green drips falling, and their skin tinged
  green (a widow's venom thicker and faster, darker in the skin); a sickness's flies circling and a yellow miasma; a curse's violet motes circling them,
  dark shadow rising, a shadow pooled under them; flames licking up them, smoke rising, their skin
  aglow; blood dripping; a web wound round their legs and anchored to the ground; roots burst up
  round their feet and coiled up their legs; ice crusting their feet, frost glittering. Each hurt,
  a number the colour of it over them, and a puff of it.

**The creatures' own attacks.** Fire's breathed in a roaring stream from the drake's jaws to
whoever it's at, smoke rolling off it; venom and lava are spat in an arc and splash where they
land (spattering sparks and smoke, for lava); a web's thrown and bursts; roots burrow along the
ground and break it up at their feet; a curse bursts in shadow; a ghost's wail flies pale and
swirling, a wraith's draining green and dark, bursting in shadow; a mandrake's shriek flies as a
ghost's wail does, a salamander's fire as lava, a death worm's acid as venom, a basilisk's glare
as a curse. What doesn't bleed red spills its own when struck: a slime's gel, a spider's,
scorpion's or centipede's ichor, a treant's or a
mandrake's sap, a skeleton's, a draugr's and a wight lord's bone chips, a rock tusker's stone
chips, a hodmedod's straw, lava from a magma slime, shadow from a black shuck, a shadow stalker, a
wraith or a mare, a ghost's pale motes.

## Their tracks

Each of the wild's creatures leaves a print on the ground where it sets a foot down, out in the
world (world/tracks3d.js; app/game.js `#printed`, from its avatar's footfalls, as they're heard),
so where they've been can be seen, and followed. Only what's drawn in full leaves them, and only
what has feet to leave them with: nothing that flies, floats or swarms (bats, rooks, wisps,
ghosts...), nothing on another map than the world's own.

- **As its feet are** (`printOf`, `PRINTS`): a dog's paw, four toes and their claws (the wolves,
  the hounds, the hyenas); a cat's, round and clawless (the puma, the jaguar, the chimera); a
  bear's broad one, five toes and long claws (the brown bear, the Nandi bear, the badger); a
  cloven hoof (whatever's hooved: the boar, the bull, the hart, the buffalo...); a drake's
  three-toed claw and its heel's spur (the drake, the wyverns, the Dreadthorn, the Behemoth's,
  huge); a lizard's splayed toes (the crocodile, the salamander, the basilisk...); a boot's sole
  and heel, its tread showing (the people-shaped: bandits, cultists...), or a bare foot (goblins,
  trolls, ogres, the dead...); a frog's webbed foot; a spider's or a centipede's eight pricks; a
  serpent's slither; a slime's smear. Each as big as the one leaving it (its gait's `size`).
- **Where each foot comes down** (`footAt`): a four-legged one's forefeet ahead of its middle and
  its hind behind, left and right either side; a two-legged one's either side; a serpent's or a
  slime's under it. Its toes the way it faces.
- **As deep as the ground takes it** (`TAKES`, by what's underfoot as it's heard: audio/
  footing.js): snow and mud deepest, then sand, bare earth and roads, grass and a wood's fallen
  leaves faint (and tall grass hides it), scree fainter still; none on stone, boards or in water.
- **Drawn** as the contact shadows under everyone are (world/contacts.js): darkening the ground,
  so right by day and by night, and fogged away with it; lying along the ground where it slopes.
  All of them one instanced quad, a single draw call: as many as 768 at once (`TRACKS.most`),
  the oldest let go for the newest. Each lies there three minutes (`lasts`), then fades over one
  more (`fade`). Their shapes are drawn once onto a canvas, a cell each (`printAtlas`).
- Only the player's own game draws them: nothing of them is the host's, and both ends of a game
  needn't agree on them.

## Dens

Out in the wild, where each kind's land is, the roaming beasts keep dens of their own (core/
dens.js; host.js `#dens`; world/dens3d.js; app/game.js `#denning`): seed 2 has 31.

- **The kinds** (`DENS`): a bear's den (8 a world at most), a boars' wallow (8), a puma's lair (6),
  a jaguar's lair (4, in the jungles), a wyverns' nest (5) and a knucker's hole (4). Each is kept by
  the mightiest of its kind round about, its master, and a few more of it (`with`): the boars a
  sounder of one to three more, the wyverns a mate, the rest one more at most or none.
- **Where** (`densOf`, laid out once from the world plan, after everything else and by a draw of
  its own, so nothing else moves): a cell of its kind's land, off the water and the roads, 260 m
  clear of the settlements' edges (`DEN.clear`), 4 cells from the sites, 5 from the camps and 10
  from each other; on the flattest ground within 48 m of its cell's middle (terrain/flats.js, as a
  camp's pitched), and only where that's level (no more than 1.2 m up or down 7 m out from it, a
  wyverns' nest 2.5 m, up on a crag); and only so far in as the land's nearly strong enough for
  what keeps it (two tiers short of its kind's least, from every people's start). The trees keep
  14 m clear round each (`DEN.ground`): a glade.
- **Its beasts** (`#dens`): put out once a player's within 90 m (`DEN.near`), kept to it
  (territorial), roaming 7 m; let go once every player's 180 m off (`DEN.far`). Its master a tier
  up on the rest and 1.6 times as hardy (`DEN.master`); the rest as strong as the den's tier from
  the home of the player nearest it (`denTier`, as a camp's, within its kind's tiers). More of them
  and tougher against a stronger side (*A side's strength*). Its master slain is gone 20 minutes
  (`DEN.back`), and one of the mightiest in the bestiary (5 points). If none could be put out (its
  ground not made yet), tried again the next step.
- **Seen** within 140 m (world/dens3d.js `DenProps`), each of a few plain shapes on the ground
  where it lies: a mound of earth with a dark mouth dug into it, boulders and bones (a bear's); a
  hollow of wet mud, the earth rooted up round it, a fallen log (a boars'); a flat-topped rock to
  lie up on, boulders and bones (a puma's or a jaguar's); a ring of heaped sticks round a hollow,
  eggs in it (a wyverns'); a dark still pool ringed with stones and reeds (a knucker's).
- **On the maps** as a lair's icon, rimmed as a beast's place: on the minimap near it, on the world
  map once found (or tracked). Its trails lead to it, as a camp's (*Tracking*).
- **In the bestiary**: among the homes its kind keeps to ("the bears' dens").
- **Kept** in a snapshot (`dens`, as the wild camps are: `SNAPSHOT_VERSION` 35, a world from before
  with none out).

## Shrines

The wayside shrines out in the land (the world plan's sites of kind "shrine": seed 2 has 26) are
each to one of the twelve gods (core/shrines.js; core/lore/gods.js `PANTHEON`): the Six of the
Hearth, whose temples are in the towns (theirs alone), and the Wild Six, the world's own gods,
worshipped only at the shrines:

| God | Of | Their gift at a shrine (`GIFTS`) |
| --- | --- | --- |
| Aurelia, the Dawnmother | life, health and vigour | *Aurelia's Dawn*: 20 more hit points, healing a sixth the stronger |
| Brannoc, the Red Horn | battle and the hunt | *The Red Horn*: blows and shots a twelfth the harder |
| Ithriel, the Veiled Star | magic | *A Thread of the Veil*: spells a sixth the harder |
| Morvaine, the Keeper of the Last Gate | death | *The Lantern's Ward*: a quarter of magic's harm kept off, armour 3% |
| Seliane, the Rose of Evening | love | *The Rose's Grace*: healing a quarter the stronger, breath back a quarter the faster |
| Dunmar, Anvilhand | crafts and trades | *Anvilhand's Mettle*: armour 6%, the shield's bash 15% |
| Tharos, the Thunderlord | the sky, storms and kings | *Thunder in the Hand*: stuns a fifth the more, blows a twentieth the harder, a quarter of the storm's harm kept off |
| Nerreth, the Deep-Caller | the sea and the rivers | *The Tide's Strength*: a quarter more breath, a third of water's harm kept off |
| Ceryn, the Harvest Mother | fields, flocks and plenty | *Harvest Plenty*: 15 more hit points, breath back a third the faster |
| Lunara, the Silver Lady | the moon, the night and the old stones | *Moonsight*: seeing in the dark as the night's creatures do, dodging 5% |
| Wick, the Wayfarer | roads, luck and clever hands | *Fortune's Wink*: dodging 6%, a quarter more gold found |
| Bacchar, the Merry Lord | wine, feasts and revels | *Revelry*: half as much breath again, blows 6% the harder, armour 2% the less |

- **Which god's** (`shrinesOf`): the twelve dealt out round the world's shrines in an order of its
  own (its seed's), so every god has two or three; the same every time.
- **Prayed at** (tapped, the player walks up to the space before its figure, as to a lectern; a
  `pray` command within `SHRINE.reach` 4 m of its heart: host.js `#pray`): its god's gift for half an
  hour (`SHRINE.ms`), a boon as a tavern's drink or a priest's blessing is (host.js `#outfit`: its
  share of each bonus; `darkSight` on the player's actor, battle.js `canSee`; `fortune` in what's
  found, `#fortune`). One god's at a time: a new one takes the place of another god's, but a drink
  and the priests' blessing go on with it. Each shrine answers each player once a world day
  (daytime.js `dayOf`: refused "The shrine has answered you today", `prayed`); kept in a
  snapshot (`SNAPSHOT_VERSION` 36). Told what it is and does, a healing's warmth heard, a burst of
  gold light about them.
- **A hint** (`rumoursNear`): the god shows them somewhere near the shrine they've still to find,
  the nearest: written in their journal under *Heard tell* as a crier's rumour is ("Shown at the
  shrine of Lunara"), in the same words but "of the shrine" (rumours.js `rumourWord` `from`), and
  circled on their map till it's found.
- **A sanctuary** (`SHRINE.sanctuary` 60 m round where it rests, sites.js `restingOf`:
  `sanctuaryAt`):
  - nothing hostile's put out in it (host.js `#putOut`);
  - the wild's creatures don't go after anyone in it, and those chasing give up at its edge
    (battle.js `haven`: as if beyond their leash), unless they've just been struck from it;
  - a camp's always made there, whatever's about (`campRefusal`);
  - a rest there cures the poisons, the sicknesses and the withering curse (`SHRINE.cures`:
    poisoned, envenomed, diseased, the pox, withered), told as each goes ("cured").

## Moon roads

The rings of standing stones out in the land (the world plan's sites of kind "standing stones":
seed 2 has 14) are Lunara's roads (core/rings.js; host.js `#ringStep`, `#walkMoonRoad`; app/game.js
`#ringEvent`, `openMoonRoads`, `#moonlit`).

- **Each ring's moon** (`ringsOf`): each ring bound to one of the moon's eight phases (`PHASES`, a
  world day each: daytime.js `MOON_DAYS`), dealt round them in an order of the world's own so each
  phase has one or two. A night's phase is the moon's at its sunset, held till sunrise
  (`phaseOfNight`).
- **Stood in**: once a player steps into a ring's middle (`RING.middle` 2.6 m of its heart, by its
  flat stone), its moon is theirs to know (core/explored.js `rings`, kept with what they've found):
  told the first time, the quill heard, and in the journal (*Moon roads*: tonight's moon, and each
  ring they've stood in with the moon it wakes under and where it is, those woken tonight edged).
- **By night** (stepping in each time: `inRing`):
  - **under most moons**, they're carried to the ring bound to tonight's (`moonRoad`: of two, the
    one they're not in, or the nearer), with the others of their party standing within its stones
    (`RING.round` 9.5 m) and each one's company (their followers, unless told to wait, and what's
    at their side), each set down in its middle (and not carried on from there till they step out
    and in again); told, a burst of moonlight where they come to (world/spellfx.js `moon`);
  - **under a full moon**, every ring's awake: the world map opens as the moon roads (the travel
    map's way: app/worldmap.js, main.js), showing the rings they've stood in with their moons; one
    tapped and agreed to ("Step into the moonlight"), they're carried there with their party in the
    ring (a `moonroad` command: refused if they're in no ring's middle or haven't stood in that one,
    or if it isn't a full moon);
  - **under a new moon**, the rings sleep: told so.
- **Seen** within 80 m by night while they're awake (world/moongates3d.js `MoonGates`): a pale circle
  of moonlight on the ground in each one's middle, where to step, and a soft light over it, both
  breathing slowly, the ring tonight's moon wakes (or every one, under a full moon) the brighter.
- **The full moon's trial** (`TRIAL`, `trialOf`; host.js `#moonTrials`, `#trialFell`): on each
  full-moon night one ring (by the night, the same every time) holds Lunara's guardian, the Pale
  Stag (a hart) or the Silver Wolf (a dire wolf), turn about each full moon: moon-touched, a
  champion "moon" (dungeons/play.js `CHAMPIONS`: four times as hardy, its blows a quarter again as
  hard; beasts/champions.js: bigger, pale as moonsilver, its eyes brighter), two tiers above the
  land there. Woken once a player's within 60 m, by its flat stone, a locked chest by it; let go,
  the chest with it, at daybreak or once every player's 140 m off. Slain, a share for each player
  there with a relic of moonsilver in it (progress.js `rollMoonsilver`: a legendary amulet or ring,
  "Moonsilver Torc of the Silver Lady"), and not woken again that night; one of the mightiest in the
  bestiary. Told to those near, as it wakes (the wake's chime) and as it falls; and under a full
  moon the journal says where it is tonight.
- **Kept** in a snapshot: each player's `inRing`, the trial out (`trials`): `SNAPSHOT_VERSION` 37.

## Tracking

The wild's camps, dens and perilous sites wear trails out into the country round them, as Monster
Hunter's tracks and a hexcrawl's spoor do: found and followed, sign by sign, a trail leads home
(core/tracks.js; host.js `#readSign`; app/game.js `#trailing`, `#signRead`).

- **The trails** (`trailsOf`, laid out once from the world plan, the same on every machine): each
  wild camp wears two (`TRAILS.camp`), each den two (`TRAILS.den`: *Dens*), each perilous site
  three (`TRAILS.lair`: the drake's and the Dreadthorns' lairs, the werewolves' den, the ruined
  castles, the Tower of Sar Mordal, and the cults' camps at the hells' ways in). Each starts 30 m out of its home (`from`) and winds on 170
  to 250 m (`length`) in 8 m steps (`step`), its way turned a little at each (`wander`) but drawn
  back to it, round the water and 25 m clear of the settlements (`clear`). One that can't get
  half as far as the shortest isn't worn. Seed 2 has 229, to 114 homes (61 of them to its dens).
- **What wore it** (`trailCreature`): a camp's folk, as strong as the camp is from the reader's
  home (as its folk are when met: creatures.js `campFolk`); a den's beasts; a lair's master on its first, its
  guards on the others, one kind after another (the drake, then wyverns).
- **Its signs** (`signs`): three along each, 92%, 60% and 28% of the way out (`TRAILS.signs`), the
  furthest first: what's to be found of what made it (core/lore/bestiary.js `sign`: a line of
  four-toed prints in single file, split-hoof prints and the earth rooted up...), and which way
  the trail runs home from there (`way`: "north-east", toward a point well back along it).
- **Seen** (world/signs3d.js `TrailSigns`) within 40 m: a patch of scuffed earth with a snapped
  stick across it, and over it, till it's read, a pale green glint that swells and fades, slower
  than a treasure's. Tapped (the pointer's hand over it), the player walks up and reads it
  (`#keepToSign`, as a lectern's read). Within 45 m, the trail's prints too (tracks3d.js
  `lookPrint`: as big as one of its kind's been seen, or as its look is), a stride apart, one
  foot then the other, their toes toward its home; fainter than fresh ones (`TRAIL_SEEN.depth`),
  as deep as the ground takes them, and lasting. Laid again once the player's gone 12 m on.
- **Read** (a "read" command, within `TRAILS.reach` 3 m of it, out in the world): told what made
  it, what it is and which way the trail runs, toward what ("toward a wolf pack's camp", `HOMES`),
  and how many of its home's signs they've read; the first time, the quill heard, and its maker
  the better known (core/bestiary.js `read`: 2 points). Read again, told again, nothing more.
- **Tracked**: three of a home's signs read (`TRAILS.tracked`: one trail followed to its end, or
  any three of its trails'), its home's tracked (core/explored.js `tracked`): told where it is,
  a pin's note heard, and marked on the minimap and the world map with a pale paw (app/mapicons.js
  `drawTracked`), on the world map whether it's been found or not.
- **In the journal** (Trails): a note for each home they've read signs toward, the latest first,
  those still to follow before those tracked: what made it, how many signs they've read, which
  way the last ran and where it is now; once tracked, that it is, and where.
- **Kept** with what they've found of the world (core/explored.js `signs`, `tracked`): in the
  save, and in a snapshot (`SNAPSHOT_VERSION` 34: a world from before, its players none read).

## What they leave

A creature brought down may leave something: its parts (a wolf's pelt and fangs, a boar's tusks
and meat, a wyvern's scales and sting, a drake's scales, fangs and heart), and the people-shaped
ones a little gold and gear (`core/spoils.js`). Every player within 30 m when it falls finds their
own bundle on it, rolled for them alone, where it fell, seen only by them, there for five minutes
to tap and take (what doesn't fit in the pack stays there). Each thing in it (and its gold) lies
on its own, round where it fell: its icon, turned to the camera, floats just off the ground and
bobs 3 cm up and down (its foot 2.5 to 8.5 cm off it, each in its own time), over a ring glowing
the colour of how rare it is, the pack's own colours (drops3d.js `FLOAT`, `RING`, `RARITY_GLOW`,
`shownOf`); a tap on any of them takes the lot, and what's left is drawn again, fewer. The first
time a fight leaves a character something they're told so across the screen in a line, for 5 s
("The wolf dropped something. Tap it to take it all, or turn on Auto-snag in Game options, Gameplay."); never
again for that character, not even after the game's started again (game.js `#once`,
`SPOILS_HINT`; kept with the character: save.js `loadTold`, given to the game by session.js
`createGame` and `createJoinedGame`; the user: "The big message on how the drops work is too big
and it pops up every time you restart the game. Make it pop up only once per character and try to
make it more concise and readable"). What's picked up rises over the player ("+3 gold, a rare ring"), not said across the
screen, and is kept for the journal's messages all the same (as a creature's fall rises off its
body, unless it's one of note: an elite, a boss, a perilous place's own or master, a wyvern;
creatures.js `notable`, GAME.md); only what there was no room for is
said (the user: "Only show a message box the first time an item drops for a new player ... Make
each collectible item float slightly above the ground with a glowing circle corresponding to the
items rarity under it"). With
**Auto-snag** on (Game options; off to start with), a player's spoils of a fight (a creature's
sack, a convoy's or a supply wagon's gold: not a chest's share, nor anything a player dropped) are
picked up as soon as they're within reach of them (`PICK_REACH`), each sack once (what there's no
room for is left to tap); and under its switch, **What auto-snag takes** (its own page) chooses
how rare and what kind (gold, and the kinds a shop shows its wares under, progress.js
`WARE_KINDS`: the materials for crafting among them, docs/CRAFTING.md), both ticked for it to take
a thing: Legendary and Weapons alone, say, and
it takes legendary weapons and leaves the rest in the sack, gold too unless that's ticked
(host.js `snaggable`, `snagChoice`, `SNAG_GRADES`, `SNAG_KINDS`; app/save.js `autoSnag`,
`snagGrades`, `snagKinds`: null, everything; the user, "Create a setting called auto-snag ... if
the user only wants to pick up legendary weapons with auto-snag, that configuration is
possible"). Nothing's
certain: each thing has its chance, a little better for each tier the creature's above its least,
and gold's as much more as the creature's stronger. One of a pack more than a player alone would
meet leaves only its gold and its parts (*What the more leave*, above). Any of them, of any tier,
leaves a Tome of Evaluate one time in forty (spoils.js `EVALUATE_DROP`; docs/MAGIC.md). The only way
to share what's found is to trade it (below).

The parts are worth what the adventurers' guild pays for them (only the guild buys them; other
shops have no use for them): a couple of gold for a rat's tail near home, a few for a wolf's pelt,
fifteen or so for a bear's, sixty for a drake's scale and two hundred and fifty for its heart. So
a creature near home is worth a gold piece or two a kill on average (often nothing), a bear a dozen,
and a drake a fortune. Some are good to eat or drink: boar, bear and frog meat heal, troll's blood
heals more, a wisp's essence fills your stamina. Each has its picture in the pack, in its colour.

The guilds' boards want them too ("Wanted at the guild": `standing.js` `offerContract`): a few of
one creature's parts (a creature found near home, anywhere), brought to the counter, paid 1.6
times what they'd sell for, and a few gold more (and handed over out of the pack). "Beasts on the
roads" counts the creatures brought down.

## Trading face to face

What each player finds is theirs alone; the one way anything passes between players is trading,
face to face (`core/host.js`: `trade`, `offer`, `agree`, `cancel`; `TRADE`):

- **Asking.** Tapping another player who isn't an enemy walks up to them (within 4 m) and asks
  them to trade. They're told ("Bryn would trade with you", with a Trade button, for 30 seconds);
  tapping it, or tapping the one who asked, says yes. Asking someone else stops asking the first;
  anyone trading already can't be asked ("They're trading with someone else").
- **Offering.** Once they've said yes, both players' packs open on the trade: what the other
  offers at the top ("Bryn agrees to this", once they have), then what they offer themselves, with
  gold to offer and buttons to agree or call it off, then what they carry. Tapping (or holding)
  something carried offers it, as many as they like of all they have of it (its stacks lit gold);
  anything offered can be taken back. Each change is the whole offer again, and whoever changes
  theirs undoes both players' agreeing: what's agreed to is what's there. What's offered is that
  very thing, whole: its make, level, boost, bonuses, name, people and effect (progress.js
  `heldAlike`, `removeAlike`; before levels, a trade passed on only a thing's kind and make).
- **Agreeing.** Once both have agreed, everything offered changes hands at once: all of it, or
  (if either hasn't all they offered any more, or hasn't room in their pack for what they're
  given) none of it, and neither's agreed any more, with why said. An agreeing says which offers
  its player was looking at (the trade's `rev`, one on with every offer made): if the other's
  changed theirs while it was on its way, it isn't taken for an offer never seen ("The offer
  changed as you agreed: look again."). Before `NET_VERSION` 224 it was, whichever came first.
- **Off.** Closing the pack calls it off; so does either walking more than 7 m from the other,
  falling, or leaving the world.

The host does it all, as it does everything, so every copy of a world played together has it
alike (and a trade's kept with the world: `snapshot`).

## How they're built

Every creature but the Dreadthorn is made in code (no models downloaded), from its look
(`beasts/looks.js`), on one of a few bodies (`beasts/beast.js BUILDERS`). The Dreadthorn is drawn
from a model (*Drawn from a model*). Each of a kind is a little different: a little bigger or
smaller, its colour a little different, its markings its own.

- **Sculpted in one piece** (`sculpt.js`). A body's shapes (ellipsoids, and limbs that taper from
  one width to another) are blended into one surface where they meet, as clay would be, and
  turned into a mesh (surface nets, fine enough for about 4200 points), coloured from its shapes
  with fur, scales, bark or stone in its grain and its belly paler, and bound to its bones (each
  point to the nearest few, weighted by distance) so it bends where they do. The rest of its
  pieces (claws, teeth, horns, quills) are folded into a few meshes on the same bones (`fold`),
  so a creature's two to eight things to draw, 12,000 to 21,000 triangles. Both are made once
  for each of a kind's three looks and shared by every one of it after, until none of that look
  has been drawn for three minutes (*Let go of when none is drawn*).
- **Four-legged** (`quadruped.js`): a deep chest, a waist and haunch (sloping down behind for a
  hyena); a neck and head with a muzzle and jaw, or a cat's short face with whisker pads and
  whiskers, or a crocodile's long flat jaws with rows of teeth and its eyes and nostrils raised on
  top; ears of their kind; brows, horns, a cheek frill of spikes; a hart's antlers (a beam up, out
  and back from the crown, a tine forward at each bend and a brow tine, forking at the top); a
  lion's mane all round the neck, or a horse's ridge of long hair along its top and a forelock.
  Legs of three bones: a dog's on
  its toes; a bear's pillars in front and flat-footed behind, with long claws; a crocodile's
  sprawling out to the sides, swung round forward and back as it walks while its body and tail
  sway; a drake's with great hooked talons. Tails from a dog's brush (slim at the root, full,
  drawn to a point) to a cat's long hanging curve, a crocodile's deep flattened one with its double
  ridge of scutes, and a drake's spade; an ahuizotl's ends in a hand, its fingers curled; a
  chimera's is a serpent, its head at the tip. Wings as a bat's: an upper arm and forearm, three long
  fingers fanning from the wrist, skin stretched between them and back to the flank (a mesh of its
  own bound to the finger bones either side, so it stretches as they spread), folded along the
  flank at rest and beating when it runs or strikes. It flies too (`fly`): legs tucked up under
  it, neck stretched out ahead and head level, tail streaming behind, wings spread wide, beating
  (slower the bigger they are) or held out to glide, rising a little with each downstroke; so
  wyverns and the drake are seen in the air near where they hunt and come down out of the sky to
  fight (GAME.md, *What flies*). The model viewer's Fly and Land show it.
- **Serpents** (`serpent.js`): a body of bones down its length, the skin bound to them, tapering
  to the tail, banded or zig-zagged and pale beneath; a head with a jaw that opens on its fangs and
  a flickering tongue. It slithers (a wave down its length), stands with its front raised in an S
  and rests coiled, tasting the air, or stretched out basking. Some are more than a snake: a
  spitting cobra's hood spread wide beside its neck, and it rears up high (`hood`, `rear`); a
  basilisk's crown of spikes (`crest`); a knucker's great head with fins swept back from it, and
  a ridge of them down its back (`head`, `fins`); a giant centipede's pair of legs to each piece of
  its length, rippling as it goes, its feelers, and its footfalls a spider's skitter (`legs`,
  `feet`). A snake narrows to a fine tail; a giant leech, a death worm and a centipede hardly at
  all, blunt at both ends (`taper`).
- **Eight-legged** (`arachnid.js`): each leg reaches for its own place on the ground, spread round
  the body like the spokes of a wheel so none crosses another or the body, and bends its two bones
  to reach it each moment (knee up); walking, the feet stay planted as the body goes over them,
  then step forward, four at a time.
- **Swarms** (`flyers.js` `swarm`): a few to a dozen and more of the one kind, each flying its own
  round the swarm's middle (as far out as its `spread`): bats with their ears; birds (rooks,
  vultures) with a beak, a fanned tail and long wings beating slower; insects (locusts,
  bloodflies) long-bodied, with two pairs of clear wings beating fast; sprites (pixies) small and
  softly glowing, with clear wings.
- **Slimes** (`blob.js`): a see-through jelly; the magma slime a lumpy crust whose cracks glow
  (white-hot in the deepest, orange, dull red at their edges: how molten each point is is worked
  out once from noise, and its glow pulses slowly across it in the shader), spitting sparks now
  and then.
- **Two-legged** (`biped.js`, `bones.js`, `cloth.js`): a skeleton has the bones a body has, near
  enough, at a real body's sizes: a skull with its brow, sockets (a light glowing deep in each),
  cheekbones, nose and teeth and a hinged jaw; seven vertebrae in the neck, twelve behind the ribs
  and five below, curved as a spine is; twelve pairs of ribs sloping down to the breastbone, the
  lowest floating; collarbones, shoulder blades, the pelvis; the forearm's and shin's two bones
  each, hands and feet of their many small bones. The wight lord's cape is cloth: a grid of points
  joined by threads, fastened across its shoulders, falling under its own weight, streaming back as
  it walks, kept out of its legs, its hem torn. A draugr's flesh is dried dark and shrunk onto its
  bones (`flesh`: over its ribs, belly and hips, the top and back of its skull, its arms and legs;
  its face's bone showing, lank hair hanging), and it wears rusted barrow mail to the knee, a belt
  and an old helm (`mail`). A treant's crown is boughs forking into branches and twigs, sparse
  leaves at their tips. A hodmedod is a scarecrow come alive (`kind: "scarecrow"`), sculpted in one
  piece as a treant is: a sack for a head tied off at the neck, its eyes alight and its mouth
  stitched, an old hat; a ragged, patched coat hanging in skirts below the waist, breeches and
  boots; straw spilling out at the cuffs, the neck and the ankles; a sickle in its hand.
- **The restless dead that never lay down** (`spectre.js`): no legs, a hooded shroud sculpted in
  one piece (sculpt.js) from the hood to the tatters it ends in, each tatter two joints that stir
  as it hangs and stream back as it glides; sleeves sculpted held out from the body, so each goes
  with its arm, the bones of the arm and hand within (bones.js). A **ghost** is half see-through
  and faintly aglow (a soft light round it, seen in the dark), its skull in its hood and its arm
  bones dim through its sleeves, thinning below the waist to a wisp that floats clear of the
  ground; it casts no shadow. A **wraith** is a black robe flaring to a ragged hem, nothing under
  its deep cowl but two cold green lights, bony claws out of its cuffs. Each floats, bobbing, and
  leans into its glide; a ghost reaches to touch, claws, or throws back its head and wails, arms
  spread, brightening; resting, it drifts, mourns (head bowed, hands to its face) or fades almost
  away; struck, it flickers; dying, it sinks and fades to nothing. A wraith rakes with both claws,
  claws, or holds out its hand to drain; resting, it hovers, looms (rising tall, arms spread) or
  turns slowly; dying, it collapses into its empty robe, its lights going out. A **mare** is a
  wraith smaller and hunched (`hunch`), bent forward with its head raised to look ahead, its arms
  hanging long before it. A ghost is four
  things to draw and three soft lights, about 17,000 triangles; a wraith three and two, about
  14,000 (a skeleton's about 20,000).
- **People-shaped** (bandits, cultists, goblins, boggarts, trolls, ogres, frost trolls) are built
  on the character engine as everyone in the towns is (`characters/`), bigger or smaller, their
  hands placed for their size.

Each moves itself (`pose`): walking and running, breathing and looking about, three or four ways
of attacking it varies between, three to six ways of passing the time when nothing's near
(sitting, lying down, sniffing, grooming, howling, coiling, crouching, rooting), flinching when
struck, and dying its own way.

### Built a step at a time

Sculpting a body is the most of building a creature: about 70 ms in the browser the first time
each of a kind's three looks is wanted, up to 310 (a skeleton has no body to sculpt, but 300
bones to fold). Done in one piece in the middle of play, that's a frame or several lost. So where a creature comes while
playing, its body is made a step at a time within the frame's budget, as everyone's is
(CHARACTERS.md, *Built a step at a time*):

- **`sculpting(make)`** (`sculpt.js`) makes something whose making builds bodies (`make`: `new
  BeastAvatar(...)`) a step at a time. A body not made yet isn't made there and then: its build
  gives it back (`Unmade`), and `make` is done again once it's been made. That's the way React's
  Suspense works: the builders (5,000 lines of them) stay as they are, rather than each becoming
  steps of its own. It takes a few milliseconds to build a creature again, and a body made once
  for its look is shared by every one of it after, so only a look's first takes steps.
- **The steps:** so many points of the body's field sampled, cells of its grid netted into a
  surface, or points of its skin bound to its bones (6,000); then its pieces folded, 32 at a time.
  Half a millisecond in the browser, as a rule; the longest, a few builders' first run (their code
  compiled), up to 18.
- **Wanted twice at once** (two wolves of a look coming together), the second takes up the
  sculpting where the first had got to. One made all at once meanwhile (the model viewer) ends
  the steps.
- **The same:** a body made a step at a time is byte for byte what it was made all at once.
- **Where:** creatures coming into view (`dressingCreature`, as the game draws the wild's), and a
  wyvern or the drake before it comes into the sky (GAME.md, *What flies*). The model viewer
  builds at once.
- **Folding** a creature's pieces gathers their points into arrays made once, counted first,
  rather than grown a number at a time: a skeleton's or the wight lord's first build, mostly
  folding, went from 54 to 102 ms to 17 to 47 (in Node).

### Let go of when none is drawn

A look's sculpted body and folded pieces (and its body's fewer triangles when it's drawn smaller,
`lowerDetail`: *A ceiling*) were kept for the whole session once made, whether any of it was
still about or not: every look of every kind met, never given back. Every beast's three looks
(the convoys' ox among them), built in Node, hold 76.6 MB, and as much again on the graphics card
once drawn. Now (`sculpt.js`):

- **Held while drawn.** Each creature built holds its look's body (`hold`, as `BeastAvatar` is
  made) and lets go of it when it's let go of itself (`release`, its `dispose`: gone from the
  battle, a flier landed or gone, a crowd figure recorded), once however often it's disposed.
- **Kept a while after** (`LINGER`, three minutes since the last of its look was let go of): a
  kind met lately is likely met again, and another of it built meanwhile holds it again.
- **Then let go of** (`forget`, every five seconds: the game's `FORGET_EVERY`): out of what's kept,
  and its geometries disposed, so the graphics card lets go of them too, and its body's lower
  levels with it. Not while it's being made again. One wanted after is sculpted again, a step at
  a time, as the first was (45 to 170 ms of steps), the same as it was.
- **Told** in the debug overlay and log, under *Held*: how many looks are kept, their arrays' size,
  and how many of them none is drawn on (`kept`).

So what's kept is the looks of the creatures about and those met in the last three minutes,
rather than every look met since the game began: in Node, all 81 looks with something to keep
(76.6 MB) built and let go of, then kept for three minutes, then none.

### Drawn only in view

three.js leaves undrawn what's out of the camera's view (and out of a shadow's, in the shadow's
pass) by a sphere round each mesh. A skinned mesh's sphere is worked out from the pose it was
first drawn in, which goes stale as it moves, so the creatures' bodies were marked always to be
drawn: every creature near the player was drawn, and cast its shadow, wherever the camera looked.

- **One sphere round each creature** (`beast.js`, `BOUNDS`), shared by its skinned meshes and its
  cape, as a character's are by one round it whatever its pose (`character.js`): the sphere round its body at rest, twice as big, for how it moves. None moves further than
  1.75 times as far, measured over every kind's walk, run, attacks, rests, flinch, fall and
  flight. A swarm says where its bats fly (`spread`). Attacking, the sphere reaches further by as
  far as the attack does (at least 2 m, in its own measures): a frog's tongue shot out, a slime
  engulfing.
- **In view or not** is the camera's and each shadow's own test, so a creature behind the camera
  still casts its shadow into the picture.
- **The wight lord's cape** is cloth, stepped every frame (about 0.6 ms). Out of view
  (`BeastAvatar.seen`, from `View.heightOnScreen`) it's left as it is, hanging from the lord as
  it was, and goes on from there when the lord's seen again.
- **Measured:** 17 creatures of the wild (porcupines, rats, slimes and bats) in a ring 8 to 40 m
  round the player, the camera turned eight ways: the creatures took 66 draw calls and 252,000
  triangles whichever way it looked; now 10 to 18 and 35,000 to 57,000. The wight lord's frame
  out of view went from 0.6 ms to under 0.02.
- `test/beast-culling.test.js`: every kind stays in its sphere through all it does, its cape too,
  and the cape's left as it is out of view and blown about again once seen.

### Drawn from a model (beasts/model.js)

The Dreadthorn is drawn from a model, HuyKhoi2407's Dreadthorn Dragon from Superhive (in the
repository with permission: `client/models/beasts/LICENSE.md`). It was put through
`utilities/blenderpipeline`: 5.1 MB, its textures in KTX2, three levels of detail packed in, and
20 clips, some made there (its attacks, its fall). It's in the catalog (`beast-dreadthorn`), not in
what's downloaded before the game starts.

- **Fetched as it's wanted** (`wantModel`): once the player's within 1.5 km of one of its lairs
  (`modelsNear`, looked at every two seconds: the game's `#modelling`), or one comes into the
  battle. One that couldn't be read is asked for again a minute later.
- **On a touch screen, only fetched till it's close** (`modelsAhead`, the game's
  `SPARING_MODELS`): read, a model's 10 to 20 MB on the page with none drawn from it, and a phone
  within 2 km of a lair it never went to held it all session. So on a phone or a tablet a kind
  that's only predicted (within 1.5 km of one of its lairs, or one that may be met where the
  player is at that hour) is fetched and kept by the downloader, not read (`fetchModel`, as a
  place's creatures are at 150 m), and read once the player's within 400 m of the lair or one of
  its kind's put into the battle (the game's `#modelsMet`). Read near its lair it's kept, none
  drawn from it, while they're within 600 m; one met out in the open is let go of three minutes
  after the last of them's gone, as any is, not kept while it may be met. Read from what's kept
  already it's a moment, so the first of a kind put into the battle waits on its model to be
  drawn, a second at most (`SPARING_MODELS.patience`, the game's `#addingBeast`): it's drawn up
  to a second later, from its model, where its stand-in would be a whole body built only to be
  let go of, and drawn till it's out of view; past that second (the file still coming, saving
  data), as its stand-in, as ever. The colossal, a world's boss, an open rift's demons and a
  place's creatures are read as they were, and everything is on a computer.
- **Its stand-in meanwhile:** until it's read, its look (`beasts/looks.js`, a greater, darker
  drake) is drawn. Once it's read, a stand-in out of view, and not attacking, falling or coming
  down out of the sky, is let go of and drawn again from the model. One at a player's side
  (called, raised or tamed: docs/MAGIC.md) is drawn again in view, one a frame, in the one frame:
  it's hardly ever out of view, and those with a player as their game loaded, before any model
  was read, stayed their stand-ins till they were let go (a player's werewolves, 2026-12-28).
  Put into the battle, it's also waited on for its model, a second at most, on any screen. And a
  kind in the battle whose model couldn't be read is asked for again (`RETRY`, a minute after).
- **Let go of when none is drawn from it**, as a look's body is (*Let go of when none is drawn*,
  above): each drawn from it holds it (`holdModel`, as `BeastAvatar` is made; `releaseModel`, its
  `dispose`), and three minutes after the last is let go of (`MODEL_LINGER`), it's let go of too
  (`forgetModels`, every five seconds: the game's `FORGET_EVERY`): out of what's read, its
  meshes' shapes and its pictures, its skins' too, off the graphics card. Not while the player's
  within 2 km of one of its lairs (the game's `KEEP_MODELS`: further than it's asked for from, so
  it isn't let go of and read again going to and fro at the edge), nor where one may be met at
  that hour (a werewolf's, out in its woods by night: `modelsMet`), nor while it's being read.
  Wanted again, it's read again from what the downloader kept (nothing downloaded again), its
  stand-in drawn meanwhile. One read and never drawn from (asked for near a lair the player never
  went to) is let go of in the same way, counted from when it was read: it used to be kept for
  good. Each read is the model's own (`readGltf`, not the loader's `loadGltf`, which keeps what it
  reads by its address): read from a downloaded copy, each read was kept by the loader for good
  as well, under an address made for that read, so every model let go of and read again was
  another copy held. Told in the debug overlay and log, under *Held*: how many models are read,
  and how many of them none is drawn from (`keptModels`).
- **Kept without what read it** (world/art/engine/models.js `read`): three.js's loader hands back
  what it read a file with beside the model (its `parser`), and that holds the file's bytes again,
  each of its pictures' bytes once more, and its map as text and as objects. Nothing reads it once
  the file's read, so it's let go of at once; a skin's file, which is only its materials, has them
  made first (`readGltf`'s `materials`: the model viewer's skins too). Kept with the model as it
  was till 2026-11-11, it was most of what a model none was drawn from held: in Node, without
  their pictures, the werewolf's as read kept 6.6 MB on the page and keeps 2.2, the Order's 23.8
  and 10.1, its riders' 34.5 and 15.3. What `loadGltf` and `loadModel` read (the props, what's
  carried, a dungeon's pieces) they still keep for the session, by its address: its scene, its
  shapes, its materials and pictures and its clips, and now nothing of the file.
- **A body like any other** (`modelBody`): `BeastAvatar` takes it as its `plan`, as it does one
  built in code. `MODELS` names which of its clips are what (standing, walking, flying, gliding,
  struck, falling; its bite, claw and tail sweep, its breath; its roar) and which bones are its
  joints. Each frame, `poseOf` turns what the game asks of its body into a weight and a time for
  each clip (`test/model.test.js`), and a mixer poses its bones from them. Its fall plays at its
  own pace (3.6 seconds) and is held at its end.
- **A copy that's light to make and to pose** (`copyOf`, since 2026-11-11). The pipeline gives each
  mesh of a model a skin of its own over the same bones (each mesh's positions packed small, its
  skin's inverses making them full size again), and three.js's copy gave each mesh a skeleton of
  its own: a knight of the Bell's nearest level worked out its 149 bones' places 8 or 9 times a
  frame and sent as many bone textures (98 to 110 KB), a rider's 443 bones' 16 times (484 KB), a
  werewolf's 67 four times.
  - **One skeleton between its meshes** (`posedBy`): a mesh whose skin has the same bones in the
    same order, and puts it where the first's would but for one matrix (`skinnedAs`, the test its
    parts are joined by), is bound to the first's skeleton with that matrix times the first's as
    its bind matrix, and drawn just as it was: measured in Node against the model's own skins,
    posed alike standing, walking, running, striking and fallen, no corner of a knight, a rider
    or a werewolf is more than 0.0002 mm from where it was. One that can't be keeps a skeleton of
    its own. So one skeleton's worked out and one bone texture sent a frame: 12 KB a knight, 30 a
    rider, 6 a werewolf, and the skeletons' work a frame 65 to 6 µs for a knight, 300 to 20 for a
    rider.
  - **What it doesn't wear isn't copied**: of the Order's 78 meshes a brother wears 21, and the
    rest were copied, each with a skeleton made for it, then taken out.
  - **A clip made its mixer's when it's first played** (`actionOf`; its idle as it's made, so
    every bone it moves is put back as it was read when no clip moves it, as ever): a knight's
    34 clips' actions were 1.16 MB a copy, most never played.
  - **Its sphere kept with the model**, worked out once for everyone drawn from it so (every
    corner of its least detailed level put through its bones), each with a copy of it.
  - Measured in Node, a copy on the page and the processor's time to make one: a brother 2.04 MB
    and 38 ms before, 0.72 MB and 22 ms after; a Choir knight 2.39 MB and 41 ms, 0.95 and 30; a
    rider 5.17 MB and 66 ms, 2.12 and 53; a werewolf 0.70 MB and 21 ms, 0.42 and 15.
- **Its levels of detail** are the model's own: one mesh each, the one for how big it is on the
  screen shown (`showLevel`, at the same sizes as a body built in code). Its shadow is always cast by
  the least detailed one. When that one isn't shown, it's drawn writing nothing to the screen,
  since three.js casts a shadow only from what the camera drawing sees.
- **Culled by one sphere** worked out from its skin as it stands, made big enough for its wings
  spread (its points are packed small, and made full size by its skin, so the mesh's own sphere is
  far too small).
- **Up in the air** over a fight (its `hover`, above), it hangs seven metres up, rising and falling
  a little (the game's `HOVERING`), posed by its own Hovering clip, and breathes fire with its Hover
  Breath, its head down. Its wings are heard beating, and it calls as it goes up. The stand-in beats
  its wings as it flies.
- **Its fire** (`beasts/breath.js`), while its breath's mouth is open (a second in to 2.8): flames,
  embers and smoke from between its lips, along its snout and turned a little toward its lower
  jaw. They spread along the ground and rise, are drawn where they are in the world as it moves,
  and are stepped a sixtieth of a second at a time, so they look the same at any frame rate. The
  stream the drake's breath draws isn't drawn for it.
- `e2e/models.spec.js`: drawn from its model once it's read, a level at a time, its fire out; its
  stand-in left drawn, with no error, when the model can't be read; a model let go of off the
  graphics card once none's drawn from it, and read again when it's wanted, nothing downloaded
  again.

The **werewolf** is drawn from a model too: Werewolf - Mythical Creature, bought on Fab under its
Standard License (`client/models/beasts/LICENSE.md`), 3.4 MB, 16,456 triangles, two lower levels
packed in, nine clips (three made in `utilities/blenderpipeline`: a howl, a claw swipe and a run).
What's the same as the Dreadthorn's, and what's its own:

- **Fetched before it's met:** wherever one may be met at that hour (`modelsMet`: by night, in
  its woods, five tiers or more from home; looked at every two seconds with the lairs, the
  game's `#modelsHere`), and within 1.5 km of a den, whose werewolves are out by day as by night
  (the game's `#modelLairs` lists each lair's guards drawn from a model as well as its master).
  So one's read before it comes, and isn't fought as its stand-in, which is only let go of out of
  view. Failing that (saving data, say), as one comes into the battle. With it, the three skins
  one of its kind may wear besides its own, all four together; the Moonfang's file is the same,
  read once for both.
- **Its skins** (`MODELS` `skins`): its own grey, or the dusk's, the ash's or the russet's, the
  catalog's `beast-werewolf-skins` (0.2 MB each: only the textures that differ, the pipeline's
  variants). Which one each wears is from its seed, well mixed (`skinOf`), so a pack's each wear
  their own. Its materials are its own copies, the skin's textures in place of the model's.
- **Its levels of detail** are each three meshes, its body and two lengths of fur, shown and
  hidden together; its two materials, its body's and its fur's, both tinted and both flushed red
  when it's struck.
- **Walking into a run** (`clips.run`): its walk at its pace (1.45 m/s, as it's drawn), giving
  way to its run from a fifth again that, all of it at twice, its run's own pace 2.6 m/s.
- **Its ways:** its claws (`claw`, the Claw clip), its spring (`pounce`, a special: its leap, the
  model's Attack clip), resting by howling or looking about; no fire (`mouth: null`).
- **Not in a crowd:** a kind drawn from a model isn't drawn in its kind's crowd (*In a crowd*,
  below: its figure would be its stand-in's); far off, its least detailed level is drawn.
- **The Moonfang's too:** drawn from the same model, bigger (`length`), its stride as long again
  (`pace`, `runPace`), only ever in the moonfang's skin. The model's file is read once for both
  kinds (`wantModel`: by the catalog's entry), each kind's skins read onto it as that kind's
  wanted, once each, so a den's werewolves and its Moonfang share one copy.
- `e2e/models.spec.js`: its model and three skins read, each skin worn by one of its seeds, its
  levels three meshes each, shown together, its fur flushed with its body; the Moonfang drawn
  from the same model as read, bigger, in its own skin.
- `e2e/pellagos.spec.js`, in the game: one met by night drawn from its model in one of its skins,
  clawing and springing at the player (both its model's clips), flushed red when struck, falling
  as its model falls, its pelt and claws and its purse's gold left; its model read out in its
  woods by night before one comes; and, a kilometre from a den by day, the Moonfang's and its
  werewolves' read, one file, before they're met. `test/model.test.js`: where its model's asked
  for (`modelsMet`), by night and day, far out and near home.

**The ants' nests' own** (docs/DUNGEONS.md), each drawn from a model bought on Fab, in the
catalog as the others are (`beast-ant`, `beast-centipede`, `beast-dungeon-spider`,
`beast-elite-dungeon-spider`, `beast-giant-cockroach`, `beast-dungeon-wasp`,
`beast-dungeon-scorpion`, `beast-ant-monster`), sized and paced
by measuring each model in a browser: how long and tall it stands idle, and how fast its feet go
back along the ground while planted.

- **The giant ant** (`ant`): drawn 1.5 m long, about as it's made, half a metre high; rearing to
  bite (its Attack clip); resting by looking about, drinking or rearing up. Its walk is 0.62 m/s
  as it's drawn, its run 1.55.
- **The great centipede** (`greatCentipede`): the centipede's model, made 6.7 m long, drawn 4. It's
  made standing 0.42 m above where it is, so it's sunk that far to the ground (`sink`, metres as
  it's made). Its fangs (Attack), or rearing to strike down (`rear`, a special: Attack 2); resting
  by looking about or eating; flinching and falling as its model does.
- **The dungeon spider** (`dungeonSpider`): made 1.43 m long, legs and all, drawn 1.8 m. It
  bites (Attack, Attack 5), springs (`leap`: Attack 2, rearing high and pouncing), and spits its
  web to slow whoever it's after (`web`: Attack 3, its forelegs flung out); it rests by rearing up
  or eating, and dies flipped over, its legs curled. Its walk is 0.54 m/s as it's drawn, its run
  1.07.
- **The elite dungeon spider** (`eliteDungeonSpider`): a model of its own, red and black, its
  markings glowing (its own emissive map), made 3 m long, drawn 2.8 m, sunk 0.09 m to the ground.
  It's the dungeon spider's elite (`elite`, `king`, as the Goblin King is the goblins'): it leads
  each pack of them. It bites (Attack) or lunges (Attack 3), brings its sting over (`sting`:
  Attack 2, its belly curled forward), and sprays its web from its spinnerets (`web`: Butt
  Attack). It rests by looking about or cowering; its model's only fall is its Explode, so it
  bursts apart as it dies. Its walk carries it as fast as it ever goes, 0.87 m/s as it's drawn: no
  run.
- **The giant cockroach** (`giantCockroach`): made 2.3 m long, feelers and all, drawn 2 m. Quick
  and in numbers: it bites (`Bite`, lunging head down, made for it), paws with its forelegs
  (Attack), or rears up to strike down (`rear`: Rear Strike, made for it); its bite may carry
  sickness. It rests by eating, feeling about or cleaning itself, and dies on its back, its legs
  twitching. Its walk is 0.96 m/s as it's drawn, its run 1.66.
- **The dungeon wasp** (`dungeonWasp`): made 0.8 m long, its abdomen curled under it, drawn 1.3
  m. It's made hovering over where it is, so it's drawn hanging about a metre over the ground
  there (though it's fought on the ground, as the bat and fly swarms are, within any blade's
  reach), and its falls drop it to the ground. It stings (Attack), jabs (Attack 2) or lunges
  (Attack 4), or dives in from above (`dive`: Attack 3), venomous; it rests hanging there, its
  sting out. Its flight carries it, its wings beating the faster the faster it goes; it makes no
  footfalls.
- **The dungeon scorpion** (`dungeonScorpion`): made 1.95 m long, its tail raised over its back,
  drawn 2.4 m; armoured. Its pincers thrust out or snapping (Attack, Attack 2, Attack 4), or its
  sting brought over its back (`sting`: Attack 3), staggering, venomous. It rests rearing up, its
  pincers raised; it flinches to its left, and dies flipped onto its back (Death 2). Its walk is a
  slow creep, 0.17 m/s as it's drawn; its run, 0.66, is what carries it after anyone.
- **The black widow** (`blackWidow`): made 1.79 m long, legs and all, drawn 2.2 m; its full detail
  only (its bristles don't simplify, so its model has no lower details: `detail: 1`). It rears up
  to bite (Attack), or pounces (`leap`: Attack 3, a leap of 1.7 m as it's made and back), each with
  a venom of its own (*Envenomed*, above: over three times poison's hurt, slowing). It rests
  shifting its legs, and dies flipped onto its back, its legs curled. Its walk is 0.68 m/s as it's
  drawn, its run 1.83.
  - **It lurks** (`creatures.js` `lurk`, `battle.js` `#lurk`): put out hanging unseen under the
    roof over where it stands, where its room's roof is highest, as far from the rock as it'll go,
    and never at the rock's edge, where the roof comes down (`place.js` `openestFirst`).
    While it lurks it's no one's enemy nor anyone its: nothing sets on it, no blow, spell or blast
    reaches it, no one bumps into it, and it isn't on the minimap. Once an enemy it can see (and
    has noticed: not Invisible) comes within 3.5 m of beneath it, it drops on its thread: 1.8 s
    coming down, stunned till it lands, then at them. It's told ("… drops on you from the dark
    above!") and heard.
  - **Drawn hanging** (`game.js` `#hanging`, `HANG`; `BeastAvatar.hang`): its middle 0.9 m under
    the rock over it (`caverns.js` `roof`: how high the rock closes over a point), never lower
    than 3.4 m (its lowest out of a blade's reach) nor higher than 6. Its model hangs and drops by
    its own clip (Web Ground: made hanging from a thread 6 m up and sliding down it, touching the
    ground and turning onto its feet; held from where it hangs that high, and played on from there
    over its drop: `model.js` `lurk`, `poseOf`); its thread runs up into the rock. Its stand-in
    hangs upside down under a thread of its own, let down on it and turned over onto its feet. While
    it's up there it's drawn wherever the camera looks (its culling sphere is round where it
    stands, not up there).
- **The Ant Monster** (`antMonster`): made 6.8 m long, drawn 4.2 and 1.5 m tall (1.22 times that
  as a boss). Its mandibles (Attack, Attack 5), rearing to slam down (`slam`: Attack 2), its acid
  spat (`spit`: Attack 3, a pool of venom where it lands) and its flock called (`call`: Call
  Flock, docs/DUNGEONS.md); resting by looking about, swaying or rearing in threat. Its walk carries
  it as fast as it ever goes, 2.34 m/s as it's drawn: no run.
- **The ant borrows the Ant Monster's fall and flinch** (`borrows`, `borrowClips`): its own model
  has neither. Once both models are read (as they are at a nest's door), its Hit React and Death
  are the Ant Monster's, played on its own skeleton. Each of its bones is lent one of the Ant
  Monster's: its body the pelvis, its belly the segments of the tail, each leg's three bones the
  first three of the Ant Monster's four, its head, feelers and mandibles theirs. Each turns in the
  world as its lender turns from how it stands idle, sampled 30 times a second (`BORROW_RATE`).
  The whole ant is carried as the pelvis is, less far across as it's shorter, and less far up and
  down as its body stands lower. It rears, then sinks to the ground with its legs splayed. The
  borrowed clips are made in the browser from the two models as read, so nothing of the bought
  models is kept anywhere else. Drawn before it's lent them, struck, it doesn't flinch, and dead,
  it rolls onto its back (`fallOf`).
- `e2e/models.spec.js`: each drawn from its model, as long as it's drawn, the great centipede and
  the elite dungeon spider on the ground; the ant rolled over dead till the Ant Monster's read, then falling as it does.
  `test/model.test.js`: every clip and bone each names in its model, those the ant borrows (and the
  bones they're played on) in the Ant Monster's; the ant's poses before and after it's lent them.

**The Kaiju** (`beast-kaiju`: HuyKhoi2407's Kaiju, bought on Fab, 36 m long and 13 m tall) is the
Behemoth of the Rift in the game (*The Behemoth of the Rift*, below); the model viewer shows it
among the mightiest, and every clip as it was made (`?model=beast-kaiju`). Its Energy Breath is an
atomic breath (`beasts/beam.js`, `BEAMS`), as a kaiju's should be:

- **Charging** (0.3 s in to 1.3): the glow on its spines and body (its emissive map) lit from its
  tail's tip to its head, a bright crest running along it, turning from green to blue-white and
  brighter as it goes. Its material's a copy of the model's, its shader given how far along it
  each point is, from its tail's tip to its head as it was bound.
- **Aimed** at the ground in front of it, where what it fights would be: first 13 m in front of its
  mouth, raked on to 18 by the time it stops. Its neck and head are turned (each bone a share) so
  the way out of its jaws, halfway between them, meets it, from where the clip has them (whose own
  line hits 6 to 12 m out and wanders as its head bobs). Turned in as its jaws open, let go of as
  they shut, 35° at most.
- **Firing** (1.3 s to 4.6, its jaws wide open): a beam from between its lips to where it lands,
  shot out in a seventh of a second: a white-hot core in blue fire, thickening from 1.2 m to 2.2
  (its radius) and churning, pulses running out along it, light coiling round it and sparks
  running out along it; a flare at its mouth; and where it lands, a blinding flare 20 m across,
  billows of blue-white fire bursting up and out, sparks thrown up every way and on the way it was
  going, the ground lit 18 m round with rings of light running out over it and a track glowing
  where it's raked, and blue mist rolling off and lingering after it stops. Its glow is at its
  brightest, flickering with the beam, and its face is lit by it.
- **Timed by the clip's time,** nothing kept from one moment to the next: each spark and puff is
  where its age puts it, thrown up from where it landed when it was. So it's the same played,
  paused or stepped back and forth through, and costs little a frame (a few of its shaders' values
  set, its head turned, the ground looked along for where it lands), nothing at all in its other
  clips. Drawn as light added to what's behind it, by its own shaders (a draw call each part),
  never culled; no lights are added (that would have every material's shader compiled again).
- `e2e/model-viewer.spec.js`: nothing of it before it charges or in its other clips; charging,
  its glow lit; firing, aimed, its glow at its brightest, landing 10 to 20 m in front of its mouth,
  and the beam's blue-white drawn.
- **Its sounds** (`scripts/sounds/creatures.js`, `kaiju…`; heard in the game as the Behemoth of the
  Rift's, below, and in the model viewer as its clips play, at the moments measured from them:
  `beasts/sounds.js` `CLIP_SOUNDS`): all mixed from CC0
  recordings on OpenGameArt to sound like a kaiju. Its roar is a monster's snarls with a demon's
  held call and a troll's roar, slowed a little, its rumble taken off, 4.75 s, a rasp up to 4 kHz
  over a band near 250 Hz; in its Roar a short cry cut from them as its head goes up (its attack's,
  as its every move is in the game) and its roar as its jaws open wide. Struck, a short
  cry, higher; then it roars back. Its death is its roar slowed and dying away, then the crash of a
  great beast falling as it hits the ground, a footfall's thud with it. It growls now and then
  standing (a demon's growl slowed and muffled). Drawing breath, its snarls play backwards,
  swelling into an overload, loudest as it fires; its atomic breath is an explosion's blast, then a
  demon's growl roaring over a deep rumble and a slowed rocket, its snarls under it, into a second
  explosion over a deep boom as the beam stops. Each foot coming down, walking or running, is a
  sci-fi explosion's crack and a stomp, slowed, rolling away into a rumble, its thud as the foot
  is at its lowest. Each sound has two or three takes, played in turn. `test/clip-sounds.test.js`:
  each a recorded sound the game knows how loud to play and the sound studio describes, at a
  moment inside a clip its model has. `e2e/model-viewer.spec.js`: heard as its clips play, at
  those moments, none paused, and the Sound option turning them off and on.
- **Drawn from another kind's, in a colour of its own** (`quarryModel`, `TINT`): the crafters'
  quarry (*The crafters' quarry*, above) has entries of its own in `MODELS`, by its own ids, made
  from the entry of the creature each is like: its model (the Stone Golem's in its frost, moss or
  ember skin, the giant cockroach's, the black widow's, the dungeon wasp's), its clips and bones,
  drawn as much bigger as it is and going as much faster at its walk's own pace; and its `tint`,
  put on its own copy of each of the model's materials as it's drawn (`modelBody`): the model's
  pictures' light and shade kept, gentler, in the tint's colour, most of the way from its own, so
  even a black widow's or a cockroach's dark model's coloured. Its glow, an ember skin's, as it is.
  A treant's kind has no model to borrow: its stand-in's drawn. Each names its own model to come
  (`own`: `beast-mythril-golem`...), and is drawn from that once one's bought, its entry written in
  `OWN_MODELS` and the catalog given it (docs/CRAFTING.md *Its own model, later*).

### The Behemoth of the Rift (creatures.js `kaiju`, `COLOSSUS`; battle.js `#colossus`)

One of the great beasts of the other world, come through the rift outside the Tower of Sar Mordal.
Drawn from the Kaiju's model (`beasts/model.js` MODELS `kaiju`), 36 m long and 13 m tall, as
it's made; its stand-in till that's read is the Dreadthorn's body, wingless and twice as big
again, its spines glowing green (`beasts/looks.js`).

- **On no side but its own** (`RIFT`, host.js `#against`): everyone's enemy, the players', the
  soldiers', an invasion's raiders' and the wild's creatures', and everyone its.
- **Too vast to be moved**: never thrown, stunned, staggered, knocked down, frightened, slowed,
  calmed or made to falter by a spell; what burns, poisons or bleeds it takes hold.
- **Its body as wide as it's drawn.** Where it stands is under its hips, where its model's made
  standing (its hind feet 2.5 m before that, its fore feet 12). Its body's middle is 7 m before
  that, and the squares 6 m round it are its `footprint`, moved with it each step: whoever's after
  it closes to the nearest of them (as on a fortification's walls), not its middle.
- **Its own walk** (`#stride`, in place of a character's): turning no faster than 0.6 radians a
  second, toward the next corner of its way or to whom it's after, stepping on as it turns (more
  slowly the further it has to turn), through whoever's in its way. Walking, it treads on whoever's
  under it every 0.7 s: within 6.5 m of its body's middle, hurt and thrown aside (`tread`).
  Standing, it shifts its feet every 1.8 s on whoever's within 7.5 m of its body's middle (under it,
  or hard against it: `still`, `round`).
- **Whom it fights** (`#colossalTarget`, looked at again every second): of the enemies it sees
  within 90 m, standing, those within reach of its jaws first (as far from its body's middle as
  they land, 14 m); of them, the one with the most of their fellows within 6 m of them, those where
  its breath would land counting more, and whom it's most set on (its enmity, against the most it
  has for anyone, as two more fellows: `COLOSSAL_ENMITY`). Taunted, it goes for the taunter, as a
  boss does (*Whom they go for*). On its way it walks over whoever's at its feet.
- **Where it goes**: on to them till they're under its jaws (16 m before where it stands), then it
  stands its ground, turned to them, and never backs off. Its breath catches them as they come
  within its reach on the way.
- **Seen**, by night as by day, as far off as anyone looks (battle.js `canSee`): towering and aglow,
  and to the nearest of its body's squares, not where it stands. Whoever's after it is in a fight
  while they see its body as far as they reach, however far off where it stands is (`#inFight`):
  their weapons drawn, not put away. One under it strikes the square of it next to theirs
  (`#aimAt`).
- **Its moves** (`#colossalMove`; weapons.js `kaiju`; each no sooner than its `every` after the
  last), the first it's ready to make that would catch anyone:
  - **Its atomic breath** (every 12 s at most), when three or more stand where it would land, or
    all of them about with fewer left. Its Energy Breath plays: its glow charges for 1.3 s, then
    the beam's raked over the ground from 13 to 18 m before its mouth (its mouth 15.9 m before
    where it stands), over 3.3 s, the way it faces then. A blast every quarter of a second where it
    lands (`#rake`), 4 m round: whoever it catches hurt once a breath (18 to 28), burning half the
    time, and thrown back, away from it, up to 7.8 m. It's drawn by its beam (`beasts/beam.js`),
    aimed where the battle has it land.
  - **Its jaws slammed down** (every 5 s), 16 m before where it stands or 10 m (whichever catches
    more), 5 m round: 26 to 38, most of a soldier's 40. The start of its Roar, its head reared and
    brought down.
  - **Its roar** (every 18 s), once five or more are within 15 m of its body's middle: all of them
    thrown off their feet, its Roar played through its bellow.
  Each plays as much of its clip as the move lasts (MODELS `spans`), at the clip's own pace. Struck
  it flinches in the start of its Hit React; it falls in its Faint, held where it lies.
- **Heard** in the Kaiju's own sounds (*The Kaiju*, above; sound.js `CREATURE_VOICES` `kaiju`):
  its roar as it sets on someone (and twice, 450 m off, as it comes against a town), every move
  loudest as it lands, its cry struck, its death; its breath charging, loudest as it fires, and
  fired, heard 120 m off (app/game.js); each foot coming down as it walks, heard 80 m off
  (sound.js `GAITS` `colossal`); and falling, the crash of a great beast.
- **Seen**: its jaws slammed down and its roar shake the ground (spellfx.js `quake`: earth thrown up
  and dust rolling out, a shockwave for its roar, a little dust under its tread), and the camera
  within 60 m. Within 150 m of the player its name and strength are across the top of the screen
  (hud.js `boss`), and within 90 m the camera frames it, drawn back as far as it's tall and looking
  up at it (view.js `BIG_FOE` `colossal`). Its model's read the moment it comes, and it's drawn
  before anyone else, from its model at once.
- **Its spoils**: scales off its hide, a dorsal spine that still glows, and its heart (spoils.js).
- **Called up** before the player, 70 m off the way they face, by the debug overlay's *Behemoth of
  the Rift* (host.js `"rift"`).
- **Comes against a town** by night, now and then, in place of a band of raiders (WAR.md
  *Invasions*, *The Behemoth of the Rift*).
- `test/kaiju.test.js`: its breath raked over those where it lands, each hurt once and thrown away
  from it; its jaws, its roar, its tread, walking and standing; its walk on them till they're under
  its jaws, turning slowly, its body's squares with it, whoever's in its way brought down; never
  after anyone in a town it's come against; everyone's enemy, nothing that stuns, frightens or
  slows it taking hold.

### The Tower of Sar Mordal (creatures.js `riftling`, `riftStalker`, LAIRS `rift tower`)

The wizard Sinclair's tower, abandoned. Monsters from another world came through a rift he'd
opened and killed his wife; he followed them back through it and was never seen again. The rift's
still open beside his tower, and what comes through it keeps the place: the Behemoth of the Rift
among them, now and then, by night (WAR.md *The Behemoth of the Rift*).

- **One a world** (worldplan/settle.js `RIFT_TOWER`; WORLD.md *Sites*), out in the wild on bare,
  lonely land, far from every people's start. On the maps, a broken tower with the rift's green
  tear beside it (app/mapicons.js `riftTower`); the criers tell of it (core/rumours.js).
- **Outside** (setpieces/neutral.js `"rift tower"`, `RIFT_TOWER_LAID`): a tall tower, its top fallen
  in (15 to 19 m still standing, art/kits/neutral.js `brokenTower`), gone into by the dark doorway
  at its foot; to its east the rift, a ragged tear in the air 4 to 4.6 m tall, swirling green day
  and night (`riftTear`, veil.js `VEILS.rift`), lighting the land round it green after dark
  (lights.js `riftTear`); the bones of what came too near it about it.
- **Inside** (core/insides.js `RIFT_HALL`, `RIFT_STUDY`; world/interiors3d.js `riftHall`,
  `riftStudy`), two floors 12 m across. Below, his hall gone to ruin: his shelves of books, his long
  table with books left open on it, heaps of what's fallen, old bones and someone who died there,
  and the rift's green light seeping up through a crack across the floor. Above, his study, open
  to the sky: his shelves, his table, his lectern with his journal open on it, to be read there
  and kept (GAME.md *Writings*), and his hoard.
- **Kept** (`LAIRS`, `within`: host.js `#lairs`) once a player's within 100 m, back 40 minutes
  after it's slain. The rift stalker is in the study by the hoard (its chest locked while it
  lives, an old relic in it), with a riftling; two riftlings hold the hall; the rest prowl round
  the rift.
- **The riftlings** are the Behemoth's kind, a man's height: 46 hp, quick (3.6 m/s after someone),
  their jaws 6 to 11, laying a wound open 3 times in 10 (weapons.js `riftling`); they see in the
  dark, and their scales turn a tenth of every blow.
- **The rift stalker** leads them, half as big again: 150 hp, its scales turning a quarter of every
  blow, never staggered; its jaws 10 to 17, and the rift's green fire breathed from up to 7 m off
  every 6 s, 12 to 20, setting them alight 6 times in 10 (`riftFire`): a roaring green stream from
  its jaws (app/game.js `BREATHED`, effects.js `riftBreath`), heard as a drake's fire.
- **Drawn** from the Kaiju's own model, small (beasts/model.js `MODELS`, `rift`): a riftling 4.2 m
  long, a stalker 7, running as the Behemoth never does; their bite the start of its Roar, the
  stalker's breath its Energy Breath with no beam (`beam: false`), roaring as they rest. Till it's
  read, the Behemoth's stand-in, small and greener (beasts/looks.js).
- **Heard** in the Kaiju's own voice, higher (sound.js `CREATURE_VOICES`: a riftling's at 1.24, a
  stalker's at 1.12).
- **Their spoils**: riftlings' scales, and a rift-fire gland; a stalker's now and then a glowing
  dorsal spine as the Behemoth's (spoils.js).

### A place's creatures, ready before they're met (beasts/model.js, app/readying.js)

Creatures drawn from models of 3 to 5 MB each live mostly in places with a way in: a dungeon,
first. Their models are got ready before the player meets them, kept while the player's in there,
and let go of soon after they've left (the user: "an interstitial loading page when entering the
place where the models exist so that they have an opportunity to fully download to the local
browser cache before the creature they are associated with is encountered"; "when the area where
they exist is left, they are unloaded out of memory but of course kept in cache").

- **Which.** `modelsInside(building)`: the kinds drawn from a model a place holds. For a dungeon
  that's made, its foes (insides.js `dungeonRooms`); one not made yet, everything its theme can
  put in it (its packs, mini-bosses, bosses and their guards). Other places hold none yet.
- **Fetched on the way.** Within 150 m of a dungeon's way in (the game's `APPROACH`, looked at
  every two seconds with the lairs), its kinds' models are downloaded and kept, not read
  (`fetchModel`, the downloader's `keep`: one kept already isn't even read from where it's kept),
  so nothing's held in memory for a place the player only passes. One that couldn't be had is
  asked for again a minute later.
- **Waited for at the door.** Tapping the door of a place whose models aren't all read
  (`#readyAtDoor`), the player waits there while they're got ready (`readyModels`): each file
  fetched, hurried (the downloader's `hurry`: before anything else, at quiet times too, and
  playing alone as fast as the link goes: a file nothing's come of yet asked for whole, in one
  request, which GitHub Pages sends gzipped, 17% to 32% smaller than its parts come to; a nest's
  26.1 MB is 17.8 MB to wait for), then read. Alone, the world stops meanwhile, as it does
  under the menu. Playing with others it can't: they wait at the door outside. A card over the game
  (`app/readying.js`) shows after a quarter of a second (`READYING.grace`: what's kept already is
  read in less, and nothing's seen). It has the place's name, a bar, so many MB of so many, and
  each creature, *Ready* once its model's read. Once all are, they go in, as tapped.
  - **Go in now**, offered after five seconds (`READYING.patience`), goes in at once. Those not
    read yet are drawn as their stand-ins till they are, as they'd be anywhere; their files are
    still hurried.
  - **Not now** (or Escape) stays out. What's begun is fetched on, no longer hurried.
  - A file that can't be had (a licensed model missing from someone's own copy) is given up on, as
    is the creature's model, which then stays its stand-in. The wait never stops anyone going in.
- **Kept while in there.** The kinds of the place the player's in, or waiting at the door of, are
  kept (`forgetModels`' `area`), however long it is since one was drawn.
- **Let go of soon after.** Once the player's left, and its foes are asleep again (no one near its
  way in: docs/DUNGEONS.md), they're let go of 30 s after they were last wanted (`AREA_LINGER`),
  not the three minutes of one met in the wild: off the graphics card, kept by the downloader, so
  going back in reads them, nothing downloaded. One wanted out in the world as well (near a lair)
  is kept as one met in the wild is.
- **Kept on the phone.** The service worker lets go of the catalog's least recently used files
  first when room runs short. It can't see what the downloader reads from where it keeps them, so
  each file the downloader keeps or reads is told to it as used (sw.js `used`). The big models a
  player's been near aren't the first to go.
- `test/model.test.js`: a place's kinds, made or not; its models kept while the player's in it,
  let go of `AREA_LINGER` after; a place's models got ready, each file kept first, hurried, then
  read, how far it's got, calmed. `test/fetcher.test.js`: a hurried file fetched at a quiet time,
  before the rest, whole in one request playing alone (in parts playing together, or with some of
  it here), carried on in parts from what arrived when cut off; calmed, waiting with the rest; kept
  without being handed over; the service worker told. `test/sw.test.js`: a file the page says was used isn't let
  go of first. `e2e/pellagos.spec.js`, in the game: a dungeon made a den of werewolves (a theme of
  the test's own). At its door, the world stops and the card shows, nothing ready. Not now stays
  out. Tapped again, Go in now is offered after a while, and the player goes in once both models
  are read. Left and walked away from, the models are kept a while, then let go of. Near another
  den, of the Dreadthorn's, its model is fetched in the background, not read.

### In a crowd (beasts/herd.js)

More than 45 metres from the camera, and in a crowded fight that comes too slowly those least
seen, are drawn in their kind's crowd (docs/GAME.md *Standing in*), beasts as well as people. A beast's kind's figure is made once for
each of the three it's built as (`seed % 3`), at its kind's size, each drawn at its own:

- **Its figure.** Its sculpted body and its folded pieces merged into one mesh as they're bound to
  its bones (`figureOf`, as a soldier's), coloured by its corners (its pictures 32 pixels square,
  all white). Its pieces are a triangle apart each (`fold`), so corners alike are welded first:
  a skeleton's 59,000 become 11,000, and its fewer triangles near and far (lod.js) have something
  to take away.
- **Its moves.** Standing, walking, running, its first way of attacking (0.8 s, struck at 0.4), a
  flinch and its fall, each played on it once (`pose`) and recorded 20 times a second. Its walk and
  run are recorded a stride each (its body's `phase`: a quadruped's, a biped's, a spider's legs, a
  serpent's wave, a frog's hop), the oftener for a quick one, so a stride has 16 moments at least
  (a rat's and a porcupine's run, 0.2 s a stride). What's played over and over has its end eased
  into its start over a quarter of a second, as its breathing and looking about aren't in step with
  its stride.
- **Which.** Those whose bodies move by their bones alone, aren't seen through and aren't drawn
  from a model (`herds`):
  four-legged beasts, skeletons and treants, spiders and scorpions, snakes, bog frogs. Not a slime
  (its body squashed as a whole), bats (a swarm), a wisp, a ghost or wraith, the black shuck or the
  shadow stalker (seen through), a wyvern or drake (wings), nor the wight lord (its cape).
- In a crowd, a beast doesn't rest (it stands), and bites with its first way of attacking whatever
  it does in full; a special (a spit, a breath) is a bite too.
- `test/herd.test.js`: which are drawn in a crowd; a wolf's figure, posed as its bones are walking
  and biting, every corner where its own body's is (within half a centimetre); every kind's moves
  recorded, its walk and run a stride each, every one played over and over going round without a
  jump; a stand-in for a beast told its bites, flinches and falls and not a dodge, and its actions
  as they were after; a stand-in twice its kind's size taking a stride in twice the ground.

## The model viewer

`model-viewer.html` (`js/lab/model-viewer.js`, `js/lab/inspect.js`) is for watching the
creatures and the people move, at <https://hoffspot.github.io/conquest/model-viewer.html>. It was
the creature lab; `creature-lab.html` sends on to it, with what it was asked for. Choose a
creature of the wild, a dungeon's boss or mini-boss (DUNGEONS.md), one of the people (an
adventurer, a soldier, or one of the folk in their role: CHARACTERS.md, *The motion check*; or
one of a band invading a town, or its chief: WAR.md, *Invasions*), or one of the things, and it's drawn as the game draws it. The things are a works' wagon and its ox
(WAR.md, *Convoys on the roads*: of a people's timber, laden with wood, stone or metal, or
empty); what's carried and worn that's a model of its own, built in code (characters/items.js:
the weapons, shields, helms and hats, quivers and packs, the tusks and tails); and the catalog's
props (app/assets.js: the dungeons' and the shops' furniture, wares and dressing, Bellhaven's
keep's kit, and the treasure chest, its opening its one clip). And under **Every model, as it was
made**, every creature's and scene's own model in the catalog (`beast-*` and `scenery-*`), as it
is in its file, in the game or not: every part of it at once (the Order of the Bell's body with
every helm, arm and shield it has, its riders' horse and rider), every clip, and every skin (the
Prior's umber, pale and iron; the Order's olive and black), whatever the game's kinds wear of it;
and the White Castle whole, its crag, chasm, bridge and castle (`scenery-bellhaven`, 350 m
across: the ground made as big, the camera let in as near as its parts), and as it's seen from
afar (`scenery-bellhaven-far`), each linked to the castle lab, where it's walked as the game
draws it. Those to come (no kind drawn from them yet) are under *Coming to the wilds*
instead. The crafters' quarry (*The crafters' quarry*) is under its own heading, each drawn as the
game draws it: its stand-in, then the model it borrows in its own skin, colour and size. Drag to
go round it and pinch or scroll to come nearer. The bar at its foot has it stand, walk, run,
attack, be struck, rest, die or be knocked down, and fly, land or hover if it can; over it,
**playback** (below). Its panel (**Inspect**) is beside it on a screen wider than it's tall, and
under it on a phone or tablet held upright, its lower half; what's shown is centred in what the
bars and the panel leave of the view, the camera far enough back to see all of it there (and the
fog as far off, so a big creature seen from far back on a narrow screen isn't lost in it).

- **On a phone** (narrower than 760 px, or shorter than 520: either way up), the page is compact:
  the top bar one row (the picker as wide as there's room for, its buttons icons) and what's shown
  one line under it, cut short; playback one row of icons; what it does one row scrolled across
  (side by side with playback on its side); the panel in tabs (Moves, Show, Details, and Person or
  Wagon), one part at a time, shut with its ✕; every button at least 44 px. The script lays it
  out (`layout`), and again as the screen turns or the bars take more or fewer lines.

The panel and playback:

- **Playback** (the bar over what it does, always there): pause and play (Space), a frame back
  or on (← and →, a thirtieth of a second), as slow as a tenth or twice as fast, and each move
  over and over (**Loop**) or once. Stepping back
  goes through the last ten seconds as they were drawn (`Rewind`: each bone where it was), and on
  again to just where it was.
- **Show:** its skeleton (three.js's `SkeletonHelper`) and its wireframe, each on and off; a
  model's other skins (`?skin=`); and its **parts**, a thing read from a model's file that has two
  or more (`partsOf`: each mesh, or the group three.js reads one of several materials as, none of
  the lower levels of detail packed in): each ticked to be shown or not, **All** and **None**, and
  each one's name to see it alone, the camera on it. A set (the catalog's `pieces`, each a prop of
  its own: Bellhaven's keep's kit, made all in one place, its column, pilaster, cornice, window,
  bell, wall and floor, its arch and brazier; the barrels, goblets, candleholders and rocks) is
  laid out **side by side** on the ground (`layOut`: in rows as near square as they make, the
  lowest at the front, a flat one just over the grass and seen from either side), or as it was
  made with that unticked; never what's skinned, its parts worn on one body. More than 40 (the
  castle's cells) are only counted, all of them shown.
- **Person** (one of the people): of which people, a woman or a man, and, an adventurer, a
  soldier or an invader, with which weapon (an adventurer any a player may start with, or an
  orc's cleaver; a soldier their people's; an invader any of their band's, its chief their own,
  their band their people). **Wagon** (the ox's): its people's timber, and its load.
- **The game's moves,** each by name: a beast's attacks, its special ones and its ways of resting;
  a people-shaped one's weapon's attacks and its ways of resting (characters/actions.js); one of
  the people's every motion, as the motion check plays it (characters/motioncheck.js `motions`):
  their weapon's attacks, drawing and putting it away, their role's work and rests, the emotes,
  the spells, the blows and dodges, and the falls.
- **Clips in its model:** drawn from a model (the Dreadthorn), every clip in its file by name and
  length, played alone as it was made (`modelBody`'s `hold`), and slid through. One built in code
  has none: its moves are worked out as it plays. The Kaiju breathes its beam in its Energy Breath
  (*The Kaiju*, above); `window.lab.breath()` says what it's doing.
- **Sound** (on the playback bar, 🔊 on a phone, shown only with something that makes any): what
  its clips sound like (the Kaiju's: *The Kaiju*, above), as the game plays sounds
  (`audio/sound.js`), its recordings downloaded once it's shown, heard from the first click or key
  press (as browsers want). Heard as a clip plays on, slower or faster as it's played (but not
  slower than half speed), and stopped when it's paused, stepped through or does something else;
  off, nothing. `window.lab.heard()` lists what its clips have asked to be heard, and when.
- **Details** (`detailsOf`): how it's made (a model's file and its size, or the game's code); its
  source (a prop's maker and licence, as the catalog has them); how tall and long it is (a
  thing, how wide, deep and tall); the triangles, vertices, meshes and materials drawn of it as
  it's shown (one level of detail); its textures, each once, the largest first; its bones and
  clips; and its licence, linked to.

`?creature=` opens it on one, `&action=` doing something, `&clip=` playing one of its model's clips
(once the model's read); `?person=` one of the people (`adventurer`, `soldier`, or a role: `smith`),
`&people=`, `&sex=` (`f` or `m`) and `&weapon=` who they are; `?item=` one of the things carried
and worn (an EQUIPMENT id: `sword`), `?prop=` one of the catalog's props (`chest`), `?model=` a
creature's or scene's own model as it was made (`beast-prior`, `scenery-bellhaven`); and the ox's
wagon, `?creature=ox&load=stone&people=orc`. `window.lab.parts()` says each part's name, whether
it's shown and where it is; `window.lab.asMade()`, every model the picker offers as it was made.
`e2e/model-viewer.spec.js` uses it as a player would. `test/inspect.test.js`
covers what it says of a model, its wireframe, and stepping back and on.
