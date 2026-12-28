# conquest

[![Deploy to GitHub Pages](https://github.com/hoffspot/conquest/actions/workflows/pages.yml/badge.svg)](https://github.com/hoffspot/conquest/actions/workflows/pages.yml)

**Pellagos**: make a character, choose a weapon, and defend a market town from the orc that
prowls its fields, then walk out of it into the world round it: 8 kilometres of fields, woods,
rivers and roads, drawn round you as you go, with no loading screens. It's drawn in real-time 3D with [Three.js](https://threejs.org), plays in the
browser on phones, tablets and computers, and can be installed as an app.

**Play it at <https://hoffspot.github.io/conquest/>.** The character lab, for building and
dressing characters and watching them walk and fight, is at
<https://hoffspot.github.io/conquest/character-lab.html>. The world map, showing the whole world
(8 kilometres square: six peoples, their cities, towns, villages, hamlets and farmsteads, the
roads between them, and the ruins, caves and enemy camps in the wild), is at
<https://hoffspot.github.io/conquest/world-map.html>. The town map, laying out a settlement (a
farmstead, hamlet, village, town, city or capital) from a seed as the game's are laid out (streets wandering out from a market place,
lanes curving round between them, and houses turned every way to face them), is at
<https://hoffspot.github.io/conquest/town-map.html>. The dungeon map, drawing a dungeon cooked up
from a seed and a theme (caves, an outlaws' hideout or an ancient temple) level by level, with its
rooms, stairs, boss, mini-bosses, packs, chests, props and torches, is at
<https://hoffspot.github.io/conquest/dungeon-map.html>. The building lab, building a street of every
style of house, the taverns (each named, with its own painted sign), the adventurers' guild, the
temples and the smithy, a whole town, any kind of settlement out in the world, or a stretch of
any land (its rocks, fallen trees, grass and wildflowers), for any of the six peoples (each
building its own way: the cat folk's Sahel mud-brick, the orcs' hide longhouses and ring forts,
the lizard folk's stilt houses over their lagoons, the elves' and dark elves' flowing stone and
great trees), their castles and special places, their homelands' own ground, trees and things
lying about, and their war camps, in 3D from a seed to go round and look at, is at
<https://hoffspot.github.io/conquest/building-lab.html>.

The model viewer, for watching the game's models move, is at
<https://hoffspot.github.io/conquest/model-viewer.html>. Choose any creature of the wilds, a
dungeon's boss or mini-boss, one of the people (an adventurer or a soldier with any weapon of
theirs, or one of the townsfolk in their role, of any people, a woman or a man), or one of the
game's things (a works' wagon and its ox, laden as you choose; what's carried and worn; the
catalog's props, the treasure chest opening), or any creature's or scene's own model as it was
made (*Every model, as it was made*, `?model=`: every part, clip and skin in its file, the Order
of the Bell's every helm and arm, the Prior's every skin, the White Castle whole and as it's seen
from afar), and it's drawn as the game draws it. Its panel lists a model's parts, each shown or
hidden or seen alone, and lays a set's out side by side (Bellhaven's keep's kit: its column,
pilaster, cornice, window, bell, wall, floor, arch and brazier). It walks, runs, attacks, rests, is struck, knocked down and dies (the wyvern,
the drake and the Dreadthorn fly, come down to land and hover). Its panel plays each of the game's
moves for it by name (one of the people's every motion: their attacks, work, rests, emotes, spells,
blows and falls), and every clip in a model's file by name. It pauses, slows to a tenth, steps a frame back or on, and plays a move
once or over and over. It shows the skeleton and the wireframe. It says how much there is to draw
(triangles, textures, bones, clips), how big it is and whose it is. On a phone, either way up,
its bars are a row each, playback is a row of icons always there, and its panel is in tabs, under
what's shown or beside it. (It was the creature lab:
`creature-lab.html` sends on to it.)
The uniform lab, showing each people's soldiers in their uniforms and their officials in their
livery side by side, is at <https://hoffspot.github.io/conquest/uniform-lab.html>.
The fire lab, showing every kind of fire (torches, a brazier, a camp fire, candles) lighting what's
round it at night and the seven fire spells cast again and again, is at
<https://hoffspot.github.io/conquest/fire-lab.html>.
The sound studio, describing every sound the game makes (what it is, when the game plays it, and
where it comes from: recorded, and by whom, or made in code) and playing each as the game plays it
(each of its recordings and its made variants on its own, from as far off as you like, at the
game's own levels), with the wind and the music in each place, is at
<https://hoffspot.github.io/conquest/sound-studio.html>. It's kept up to date with the sounds:
each is described in `client/js/audio/catalog.js`, and a test fails if one isn't.
The motion check's contact sheet, drawing each place a motion goes wrong on some people's body (a
joint past its range, something in the body, a foot sliding or in the ground, a hand off its haft)
as it happened, is at <https://hoffspot.github.io/conquest/motion-sheet.html>. Choose a report
there (a CI run's `motion-report`), or run `npm run check:motion` and `npm start` to see your own
(contribution.md, *The motion check*).

The war between the six peoples, played out on a world's map turn by turn (who holds which town,
the forces out, the rulers and how they stand with each other, and the news), is at
<https://hoffspot.github.io/conquest/war.html>.

[docs/GAME.md](docs/GAME.md) describes how the game works: the world, the fighting, the drawing,
the screens and debug mode. [docs/CHARACTERS.md](docs/CHARACTERS.md) describes the character
engine, and [docs/WORLD.md](docs/WORLD.md) the world: its plan, and how it's built from it in
chunks. [docs/WAR.md](docs/WAR.md) sets out the war between the six peoples that's being built,
and how the engine's made ready for other players to hop in and out of a running world.
[docs/WILDS.md](docs/WILDS.md) describes the wild's creatures: what they are, where and how strong,
the adventurers' caches their brigands keep, how they behave, what lingers after their blows and
its cures, what they leave, trading between players, and how they're built and animated in code.
[docs/DUNGEONS.md](docs/DUNGEONS.md) describes the dungeons: one to three levels deep, cooked up
from a seed and a theme, how each kind is dug and what's put in them; their ways in out in the
wilds, who wakes in them, their chests and bosses' hoards, how they're drawn, how they're made
again once cleared, and how to add a theme. [docs/MAGIC.md](docs/MAGIC.md) describes
magic: the schools and how they grow, wands and grimoires, the tomes and their spells, the wonders
the host works, the spellbook, and how every spell looks. [docs/MAC_APP.md](docs/MAC_APP.md) is
the guide to Pellagos Server for the Mac, the menu-bar app that keeps worlds for players to come
and go in: installing it (`scripts/install-mac.sh`, one line in Terminal), what macOS asks, its
menu, and building it.
[docs/SERVER.md](docs/SERVER.md) is the guide to running a world server, however it's run: its
management page, worlds and their keys, reaching it from the internet, backups, bringing worlds
in, and updating it. [docs/OPERATIONS.md](docs/OPERATIONS.md) is what to look at each day and what to
do when an alert fires. [docs/LANGUAGES.md](docs/LANGUAGES.md) is how the game's read in other languages, and how to word
something so every language can say it. [docs/LICENSED_MODELS.md](docs/LICENSED_MODELS.md) is how the models that
aren't free to reuse (the Dreadthorn, the werewolf, the centipede, the Ant Monster, the ant, the Dungeon Spider, the Elite Dungeon Spider, the Dungeon Scorpion, the Giant Cockroach, the Dungeon Wasp, the Black Widow, the Greater Demon, the Fiend, a hell's six flayed, its six gorgers, the Pit henchman, a hell's walkers, the Infernal Demon, the Stone Golem, the Orc (the Orc King, the Orc Warlord and the Orc Reaver), the Kaiju, the cerberus, the Demon Boss and the horses players ride; Bellhaven, the White Castle; the human peoples' timber forts; and the humans' town houses' kit) are kept out of the public repository and scrambled where
they're served, and what the owner sets up for it.

## How to play

**Loading.** The first screen lists everything the game downloads (about 3 MB: the 3D engine,
the game's code, the body characters are made from, its skin details, and the props),
with a bar for each and one for the whole. Then the title screen offers to **Continue as** the
character you played last, make a **New character**, or choose another of the **Characters on
this device**: up to six are kept. With six, a new one takes the place of one you choose, after
asking you to be sure, as they're deleted for good; and any can be deleted from the list. The
**Worlds on this device** are kept apart from them, up to eight: choose one, then who goes in.
What a character carries and has grown into goes with them into any world; each world keeps its
own war, and what it knows of each of them.
**About**, at the bottom of the title, is an overview of the game and how it's played, to scroll
through: getting about, fighting, magic, gear, towns, the war, your party, playing together,
saving, the keys and the options.

**Making a character** takes three steps:

1. **Look.** Choose your **people**: human, elf, dark elf, cat folk, lizard folk or orc. Each
   looks as their people do (elves' long ears, cat folk's ears, tail and fur, lizard folk's
   scales, snout and tail, orcs' tusks), with their own skin colours to choose from, and you'll
   wake in one of their towns, as one of them. Shape the body (build, height, bust, heritage and
   physique), the face, and the colours and hair (skin, eyes, hairstyle, beard). **Random** makes
   someone new, of the same people. Drag across the picture to walk round them, and pinch (or turn
   the mouse wheel) to come nearer or stand further off; each tab frames what it changes.
2. **Weapon.** Everyone starts in a tunic, leather bracers, leather pants and leather boots, and
   chooses one weapon (a bow comes with a quiver of arrows on the back). **Spiked boots** can be
   chosen on their own, or worn with any other weapon (a switch under the list):

   | Weapon | School | Reach | Damage | Attacks a second | Hits |
   | --- | --- | --- | --- | --- | --- |
   | Sword | Melee | Next square | 4–8 | 0.9 | Slash: twists away |
   | Staff | Melee | Next square | 3–7 | 1.0 | Strike: rocks back |
   | Wand | Magic | 7 m | 2–6 | 1.0 | Arcane bolt: a shudder |
   | Grimoire | Magic | 7 m | 4–9 | 0.6 | Fireball: shields their face from the fire |
   | War hammer | Melee | Next square | 6–12 | 0.6 | Crush: knocked back, knees buckling |
   | Bow | Ranged | 9 m | 3–7 | 0.7 | Arrow: a jolt, and it sticks |
   | Spiked gauntlets | Melee | Next square | 2–5 | 1.7 | Punch: the head snaps round |
   | Spiked boots | Melee | Next square | 3–7 | 1.0 | Kick: winded, doubled over |

   The damage is rolled for every blow: any whole number between the two, each as likely.
   Wearing spiked boots with another weapon, you kick too. With a melee weapon (gauntlets
   included), each blow up close is a kick or the weapon at random, both doing the damage halfway
   between the two (a sword and boots: 3.5–7.5, so 4 to 7). With a bow, wand or grimoire you kick
   whoever's next to you, for the boots' own damage, and shoot or cast at anyone further off. The
   kicks are a front kick, a roundhouse, a side kick, a stamp and a spinning back kick, with each
   leg in turn.
3. **Name.** Type one, or ask for a suggestion, and **Begin**.

Your characters are saved in the browser, a new one starting in a world of their own, and so are
your worlds: in each, where they were and how, hurt, poisoned or blessed, a spell still on them,
all carried on the next time as it was.

**In the town.** You wake in the market square. **Tap or click the ground** to walk there, or
**an enemy** to go and fight them: a red ring round it marks it as your target, and its name
lights up, until it falls or you're told to go elsewhere. (With **Tap/Click to Move** off in Game
options, Controls, the ground's left alone: walk with the stick, the keys or a controller, and a
stray tap won't send you off.) **Double-tap** (or double-click) to run there instead, as much
faster than walking as people sprint: 7.9 metres a second to your walking 1.7. Running tires you:
it uses 1.5 points of **stamina** a second, and anything else gets 1 a second back. You have as
much stamina as hit points (50). Your name and health are in the bottom right corner; while your
stamina isn't full, an orange bar under your health shows what's left; with none left you're out of breath, and walk the rest of the way. Standing still,
you attack whatever is within your weapon's reach on your own: melee weapons reach the eight
squares round yours; ranged ones anything in range that you can see. Every weapon attacks in five
ways (a sword slashes, cuts backhand, chops overhead, thrusts and cuts upwards), never the same
way twice in a row, and fireballs, bolts and spells each have five looks too. **Swipe up from yourself**
(a quick flick upwards, starting on your character) to turn the way the camera looks and go
straight ahead that way, as far as you can until something's in the way: sprinting while you
have stamina, then walking. On a keyboard, **W, A, S, D** (or the arrow keys) steer you the way
the camera looks, running; hold **Shift** to walk. Every key can be changed, and the mouse's
right, middle and side buttons given actions, in **Game options, Controls, Bindings**, which also
has presets for handhelds (the Steam Deck, Legion Go, ROG Ally and MSI Claw). Out of breath, you walk on the way you're
steering until a quarter of your stamina is back, then run again.

**Weapons are put away** out of a fight, each in its place on the body:
- the sword in a scabbard at the left hip;
- the wand in the belt;
- the grimoire closed at the hip;
- the staff, war hammer, bow and the orc's cleaver slung on the back, from a strap across the chest.

You draw yours with a flourish when an enemy comes into sight, when anything's after you, or when
you tap an enemy to fight it:
- the sword's salute and twirl;
- the wand's spinning tip;
- the grimoire opened and its pages swept;
- the staff and hammer heaved over the shoulder;
- the bow swung round and its string plucked;
- a burst of shadow boxing for gauntlets, or of shadow kicks for boots.

It takes a moment before you can strike. Ten seconds after the fight, once no enemy is in sight
or after you, you put it away again. The orc does the same, on its patrol.

**The camera** comes down from high overhead as you come into a world, so you see what's round
you, and settles behind you: close and low over your shoulder on a phone held upright; on a PC or
a phone held sideways, further back and over your head, so the sign over a door you've walked up
to is in view (tap or press anything to bring it down at once; Game options, Camera, Opening
fly-in turns it off). It keeps up with you from your
first step, staying turned the way you leave it.
**Drag** (a finger, or the mouse held down) to turn it round you, and up or down to tilt it. Pinch
or scroll to zoom. In the town, when a building would stand between you and the camera, it comes
in closer than the building, or rises over it. Holding a phone upright, it looks down more steeply
from further back, so you see more round you. **Tap the thumb stick** (or press **R**) to put it
back close behind you, low over your shoulder. Turn **Camera follows** on in Game options (it's
off to start with) and, walking away from it or across its view, it swings round smoothly (over
about a second) to look from behind you the way you're going; walking back towards it, it backs away rather than turning
round, coming round only as you go by it; dragged, it stays where you leave it while you stand,
and once you've walked a moment it swings back round behind you. Game options can also change how
far a drag turns it, invert its tilt, and stop spells shaking it. Pushed right up to you by a wall
or a building, it sees through you rather than into you.
**In a fight** the **battle cam** (on to start with; Game options) swings round to see you and
your foe from the side, three-quarters on, from whichever side no building, tree, well or stall
stands between you and it, and keeps to that side as you fight; a drag still turns it, and a
second after you let go it frames the fight again. With the battle cam off, it keeps you and your
foe both in view by itself, turning no more than it must. Either way it draws back for a drake or
a foe far off, and cuts through trees or walls in the way of either of you; anyone attacking you
from out of view has a red arrow at the screen's edge pointing to them. Messages told in a fight
move up under the buttons, down over the Action Bar, or off to the side rather than cover
anyone fighting, and taps go through them. **Down the right side** of the screen everyone
attacking you has an icon: their likeness in a red frame with a thin line of their health along
its foot, the one you're set on glowing and pulsing. Tap one to set on them where you stand (tap
the glowing one to stop going after them), double-tap to run at them, or hold to walk up to them.

**Blows leave their mark.** Every blow that lands leaves a mark of its weapon's kind where it
hits, on the body and through the clothes: a sword's cut, a cleaver's gash, an arrow left
sticking out of a bleeding hole, a staff's welt, a hammer's swollen bruise split open, a spiked
fist's row of holes, fire's charred, smouldering burn (smoke and embers rising from it a while),
arcane light's glowing violet veins. Falling below three quarters, a half and a quarter of their
hit points, the blow that did it leaves a much worse wound. Blood sprays with each blow, gushes
from the worst, splashes the ground and, once they're badly hurt, drips from them, leaving a
trail; the fallen lie in a spreading pool. Clothes are cut, torn and burnt through where they're
hit, showing the wound beneath. Healing back above a threshold heals that stage's wounds and
marks (all of them, at full health); coming back to life, all of them.

**Trees** stand about the town and its fields, and a forest round them: oaks with crooked,
spreading limbs, smooth grey beeches, white birches with drooping twigs, Scots pines on bare
orange trunks, spruces in tiers, tall poplars, and little apple trees, every one grown a little
differently, their leaves stirring in the breeze. Each is rooted: its foot swells out over roots
that run into the earth, the bark dark and mossy low down, on a patch of bare earth, moss and
fallen leaves or needles, and its crown casts a dappled shadow.

An orc patrols the fields from the north-west corner, halfway down the west side and back. When
it sees you (within 12 metres, with nothing in the way: walls, houses and trees hide you, a well,
barrels or a cart don't) it chases you and attacks whenever you're
within reach, giving up if it loses sight of you for three seconds. Each blow knocks off hit
points; at none, a character falls. You get up again in the market square five seconds later,
with full health; the orc comes back to its corner half a minute after it falls.

**The tavern.** Facing the market square (or, where it can't, a street) stands *Wenches and Ale*,
its name in gold blackletter on a red board over its door and, hanging from an iron bracket past
the board's end, a painted sign of a barmaid raising two foaming tankards. **Tap its door**: a green
glow traces round it, and you walk up to it and go in, coming out a few steps inside, facing
into the room, the camera behind you under the ceiling looking across it (and the same off the
stairs, turned from them; coming out of a building, you face the street). A door or the stairs
behind you can't be tapped by mistake: a tap counts on them only when you're looking towards
them, so tapping the floor round you walks you there rather than straight back out. The rooms are bigger
inside than the tavern looks from the street, with room to walk about: two metres and more
between the tables. Inside are long tables with benches, candles and tankards; the bar, with
barrels on a rack behind it, each with a brass tap; a great stone hearth, its fire flickering
and throwing embers, with a wild boar turning on a spit over the flames; and stairs up the north
wall. **Tap the stairs** to go up to the floor above, a brothel: the madam's velvet-topped
counter, a chaise longue by a side table with wine and candles, and a wide hallway to four
bedrooms through curtained doorways, each with a canopied bed, a washstand and a chest. Tap the stairwell there to come down, and the
inside of the door to go out again. Each floor is a map of its own: going through, the screen
dips to black and comes up on the other side. Indoors, the walls just in front of you, between
you and the camera, are taken down to their stone footing (and anything else higher than your
head there), so you can always see yourself whichever way the camera looks, while the rest of
the walls stand. Every room has a beamed ceiling, wheels of candles hanging from it on chains:
drag the camera up to look up at it. The rooms are lit by what would light them: the sun through
their leaded windows, in beams through the dusty air, and their hearths, candles, lanterns and
sconces, each flickering. If the orc is chasing you when you go in, it follows you through the door and up the
stairs, and the fight carries on; and if you're set to fight something that goes through a door,
you go after it.

**The tavern's folk.** The taproom is busy: a burly, bearded barkeep in an apron goes between the
bar and the barrels behind it, drawing ale; two serving wenches, in laced bodices and long
skirts, carry tankards between the bar and the tables and set them down; and four patrons sit on
the benches. Upstairs the madam, in a velvet gown, keeps her counter, and in each of the four
bedrooms a courtesan in lace lingerie (black, crimson under a corset, emerald, ivory; lined where
it counts, so nothing explicit shows) waits by her door. When you come into her sight in the
hallway she turns to you and beckons you in with a curl of her finger. Each has a name of their
own. No one fights them, and they fight no one; they're blue dots on the minimap. While you can
see them they pass the time, every several seconds one of five things their sort does: the
patrons raise a toast (the tankards clink), take a long drink, roar with laughter slapping the
table, thump their tankards down or look about; the barkeep wipes the bar, strokes his beard,
leans on it, folds his arms or rubs his neck; the wenches wipe their brows, put a hand on a hip,
tuck back their hair, curtsy or stretch their backs; the madam fans herself, puts her hands on
her hips, toys with her necklace, drums her fingers or smooths her gown; the courtesans twirl
their hair, stretch slowly, cock a hip, blow you a kiss or smooth their hands down their sides.
Stand still with
nothing going on for 15 seconds and you do too: stretching, looking about, rolling your
shoulders, yawning, shifting your weight.

**Going into the other buildings.** Every tavern, smithy, temple and adventurers' guild, in
your town and in every village, town and city out in the world, can be gone into the same way;
each is got ready as you come near. Every other tavern has its own name, sign, taproom and
upstairs (rooms to let, a courtesan or two, or a madam's house). In a **smithy**, named for its
smith, the smith heats the work in the forge, hammers it on the anvil (ringing, throwing sparks)
and quenches it hissing in the trough, while the apprentice pumps the bellows (the fire flares)
and turns the grindstone. A **temple** is to all of the Six under its patron: a whitewashed nave
with the patron's altar and statue, a shrine to each of the others, pews and candles; a priest
in white vestments blesses the pews and lights the shrines' candles, and worshippers pray. In an
**adventurers' guild**, a cheerful receptionist in the guild's uniform, her hair in twin tails,
stamps notices behind her counter, and adventurers of every calling read the quest board and
drink at the tables; she'll sign you up (Rank: Copper), though the board's jobs can't be taken
yet. Across the room from the board, by the hearth, stands the guild's **portal**: a stone arch
with a veil of blue light. Tap it and you walk up to it and a map opens showing every branch of
the guild you've been inside; tap one, agree to its fare (5 gold and 7 more a kilometre, a
fifth less each rank up, free at Mithril), and you step out of that branch's portal, your
followers with you. The receptionist explains it ("What's that archway by the hearth?"). On the
hearth's other side, against the wall, stands a great iron-bound chest: your **stash**. Tap it
and you walk up to it and it opens beside your pack: 40 places to a tab, two tabs to start with
and up to four more at 10,000 gold each, bought in order (tap a locked tab). Tap anything, in the
pack or the stash, and it goes across, onto a stack alike or into the first free place; drag it to
put it in a place of your choosing, or onto another tab; hold it (or right-click) to see what it
is. **Sort** puts the tab in order, and **Stow alike** puts into it everything you carry that
stacks with what it holds. It's yours alone, and the same in every guild's chest, in every
world your hero goes to. Walk away, or press Escape, and it closes.

**Talking.** Tap one of the folk and you walk up to them (or to the bar, or the other side of a
table) and talk: their name and what they are, what they say, and what you can say back (tap a
reply, or press its number). They stop and turn to you. Each sort has their own things to talk
about: the barkeep sells ale and gossips about the orc, the wenches bring food and know everyone,
the patrons have news and opinions, the madam offers a room, the courtesans flirt, dance, sell
their callers' secrets and ask a favour; and some have their own stories. A courtesan's company
(20 gold; the madam and the courtesans hint at what it does) leaves you, three times in four,
with an hour's **afterglow**, your stamina coming back half again to twice as fast; the rest of
the time you've caught something, and you're **diseased** for the hour (your stamina slow to
come back), unless a Cure disease draught from the adventurers' guild ends it.
They remember you, and what you've asked; and what you learn from one, another may know you
know. Choices that would cost something or change the world (buying, renting, taking on a job)
are there, but for now only the talk goes on. Walk off, or press Escape, to stop.

**Out of the town.** Its streets carry on as roads into the world round it, over rivers on
bridges, through fields, meadows and woods; walk anywhere you can, as far as you like. The world
is drawn round you as you go, with no loading screens: only its far edge in the fog is ever
being built. The hamlets, villages, towns and cities of the world plan are there, each with its
own buildings; the ruins and the enemy camps are still to come.

**What the wilds deal.** Every few hundred metres you cross the wilds, something turns up ahead of
you, dealt from a deck: a fallen adventurer's remains to search (a note in their hand, now and
then, of somewhere near), an old campsite that's safe to camp at, fresh tracks leading to a pack
nearby, an adventurers' cache, or a stranger on the way: a pedlar with odds and ends to sell, a
wounded hunter who'll tell you of a place nearby if you heal them, or hungry bandits who want food
or gold to let you by, and fight if you refuse; or a fallen tree or a rockslide across your way, to
go round or to hold on and clear (quicker with an axe or a hammer, quicker still together), a
cart's load spilled under it, or brigands waiting to jump you the moment it's cleared.

**Adventurers' caches.** Now and then as you cross the wilds, a chest some adventurer
left behind turns up ahead of you, well away from the roads, kept by three to five brigands of that
land (outlaws, goblins under an ogre or a troll, the restless dead, cultists) as strong as the land
or you, whichever's the more, their leader stronger still, the rest walking a round about it. It's
marked on your minimap once you've seen it, and stays locked till the last of them falls; then
your share of it is yours to take: some gold, and a few pieces of gear as good as they were
strong. Walk on and it's gone, and another comes later. See [docs/WILDS.md](docs/WILDS.md).

**The minimap**, in the top left corner (the spellbook, journal, pack and menu buttons are in the top right), shows where you are from above: out in
the world, the 128 metres or so round you, its roads, rivers, roofs and trees; inside, the
whole floor, its walls, furniture and stairs. On it are a pale wedge the way you're looking, you (an arrow pointing the way you face), where
you're going, and the orc when it's where you are (red; ringed when it's your target). Every
tavern, smithy, temple and guild you've been inside has an icon over it: a foaming tankard, an
anvil, a temple's columns, crossed swords and a shield. Tap it to walk there, or tap the orc on it
to go and fight it; double-tap to run. The little compass button on its top left corner folds it
away into a small compass in the corner of the screen, turning as you turn the camera so its N
always points north; tap the compass and the minimap's back. (Game options' Minimap switch does
the same, and either way it's remembered.)

**The world map.** Hold your finger (or the mouse) on the minimap, or press M, and the whole
world opens full screen, the game paused under it. A fog lies over every 64-metre patch of the
world you haven't set foot in, lifting as you walk into each; what you've seen is shown as the
minimap shows it, with the names of the places you've been and the icons of the buildings you've
gone into. Drag a finger to look about, spread two fingers to zoom in and pinch them together to
zoom out (or scroll), and close it with the cross, Escape or M.
What you've found is saved with your character.

**Pins and running far.** On the world map, hold your finger (or the mouse) somewhere you've been
to drop a pin there: out in the world a column of blue light rises from it high into the sky, seen
from far off, and a thin glowing line runs along the ground from your feet the way you'd go; the
map shows the way too. Hold on the pin (or tap the pin button) to take it away. Tap the map twice
anywhere to run there: the map closes and you set off, along the roads where they help, round
lakes and over bridges and fords; if there's no way there, the map says "A path cannot be found".
Anything else you do stops you. Your pin's saved with your character.

**Spells, and the action wheels.** Press and hold on yourself or on an enemy, and a see-through
wheel opens round them, cut in eight like a compass: N, NE, E, SE, S, SW, W and NW. Keep holding
and flick towards a slice to do what's in it; let go in the middle to change your mind. Flick
down (S) and the wheel turns over to its other side, wheel two, opened again under your finger.
What's on your own wheel and an enemy's, both sides of each, you choose in **Game options,
Controls, Action wheels**: the spells and blows you've learnt, and draughts, meals and ale from your pack
(each showing how many you have). You start with **Vigor** on yourself (a little healing), and
**Attack** at the top of an enemy's (walking up to them, into reach of what's in your hands, to
fight them) with **Stun** beside it. Each element's school opens with its first spell's tome, 25 gold at any
adventurers' guild: **Burn**, **Rumble**, **Hurt** and **Blister** (fire, earth, air and water),
waiting greyed on your enemy wheel until you've read them. Each spell has its own
cooldown: while it runs, its slice is greyed over, and the grey sweeps back as it passes. A flick
at a greyed slice, or at an empty one, is refused, and a spell that can't be cast (out of reach,
out of sight, already at full health) says why.

**The Action Bar.** In a fight (an enemy you've set on, or anyone after you), four slots rise from
the bottom of the screen, your name and the zoom buttons lifted above them. Tap one to use what's
in it at once: an attack, a hex or a blow on the enemy you're fighting, and anything else (Vigor,
a ward, a draught) on yourself. Attacks are greyed while no enemy's set on, and each is greyed
over while it cools down, as on the wheels. You start with Vigor, Stun, Burn and a healing
draught; hold a slot (or go to **Game options, Action Wheel and Bar, Action Bar**) to choose what's in it:
tabs list them by kind (On an enemy, Heals, Buffs, Cures, Summons, Travel...), each says whom it's
for, a school's spells are one entry (its best tier, the others under it), and on a PC you can type
a name. **Cure** casts the cure for whatever's on you (or on the friend you've chosen to help):
whatever slows you first, then whatever would hurt most, with a cure spell you know or a cure you
carry; its slot shows which. **Buff all** casts each of your buffs that's off or running out, one
after another (not Light, Surge or Invisibility). Flick a
spell up or down to turn it to the next or last spell of its school that you know (Mend Wounds
down to Vigor, up to Detraumatize); it rolls round like a slot machine's reel, and bounces at
either end. **Six across**, in the Action Bar options, shows six slots instead of four, with smaller
names, or only their icons on a phone held upright. On a keyboard, 1 to 4 (or 6) tap them.

**Magic.** Each school grows with its spells that land, bringing its next spell at each tier:
Healing up to **Astral Heal** at the fifth, and each element up to its seventh (**Hellfire**,
**Disintegrate**, **Ionize**, **Absolute Zero**), which fills the screen. A wand or grimoire in
hand makes spells stronger, by 10% to (very rarely) 100%. Other spells are learnt from **tomes**,
now and then found on the wild's creatures with hands, or given by the adventurers' guilds for
their harder work: wards and cures, Teleport, Invisibility, Summon (a creature, or another player:
with **Resist all summons** in Game options you'll always say no), Zombify, Fear, Polymorph and
more. The **spellbook** (its button, or B) shows it all, and puts a spell on a wheel or the Action
Bar. See
[docs/MAGIC.md](docs/MAGIC.md).

**Gear.** You've a slot for each part of you: head, amulet, cloak, chest, bracers, gloves, belt,
legs, boots, two rings, and both hands. A two-handed weapon leaves nothing for the other hand (a
bow takes a quiver there); a one-handed one leaves it for a shield. The better made a piece is,
the more bonuses are rolled on it (a *Keen sword of the Bear*), and a legendary one has a name of
its own. Each people's soldiers wear a uniform in their own colours, with their emblem (the
humans in royal blue and gold, the elves in forest green and silver, the dark elves in violet and
black, the cat folk in indigo and saffron, the lizard folk in crimson and turquoise, the orcs in
blood red and black), and their officials a livery; you'll know whose they are at a glance.
Soldiers sometimes drop a piece of theirs, and the smiths sell their own people's. Wear three or
six of a people's pieces for their set's bonuses, and their helm, chest and cloak together to
pass for one of their soldiers (till one sees through it, or you strike one of them).

**Your party.** Those with you are your party: the adventurers you've hired, the creatures you've
called to your side with Summon, and the dead you've raised with Zombify. Called and raised
creatures stay an hour; Summon and Zombify grow as you use them, from one at your side at a time
to five of each (ten together), a new one taking the place of your oldest. Each has an icon down
the left side, under the minimap (and over the thumb stick), in that order, with their likeness
in a green frame (violet for a creature called, bone for one raised), their health along its foot
and a creature's time left along its head; they shrink to fit, and past that a "+N" chip opens
the party menu. Their names over them are green, as are their dots on the minimap. Tap one to
help them: ringed in green, your heals and wards from the Action Bar go to them (tap again,
and they're yours again); double-tap to run to them; hold, and a wheel opens there to tell them
to go for whoever you're set on, to follow, to wait where they are, or to go (flick down for your
healing and wards to cast on them). The **party menu** (the Party button heading the icons, or P)
lists them all, what they are, how they are, and buttons to tell them to follow, wait, or go
(Dismiss asks twice). What a creature at your side brings down counts for you, as a follower's
does: its loot's yours.

**The pack** (its button, or I) shows you in the middle of your gear, live, each slot round you
(the other hand greyed out behind a two-handed weapon), with the totals of all you wear, and 40
slots for what you carry, two pages of 20, each a stack of things alike with its icon and how
many; "Sort" puts them in order. Tap anything to see what it does in a card beside it (a piece
in the pack compared with what you're wearing), with buttons for what to do with it; tap anywhere
else to put the card away. Trading with a shopkeeper, tap a ware to see what it
does before you buy it: what's rolled on it as it's bought (a wand's spell power, a shield's
block, the bonuses a better made piece comes with) as what it could be, and what buying and
wearing it would change; tap something on the Sell tab, or what another player offers, to see it
too. Hold a piece of gear to put it on, or, worn, to take it off; hold
anything else (or right-click) and a wheel of what to do with it opens: drink or eat it, put it
on an action wheel, split the stack (choosing how many), sell it when trading, throw it away
(with a moment to undo), or drop it. Drag a stack onto one alike to put them together, or
elsewhere to move it; drag gear onto yourself to wear it. What's dropped lies on the ground for a
while, a bundle with its icon over it, for you or anyone playing with you to tap and pick up.

**Junk.** Mark anything you'd sell as junk: **Mark as junk** in its card (or on its wheel), J over
it on a computer, or △ on a controller with it in focus. A small tin tag shows on it, in the pack,
the stash and a shop's Sell tab, and Sort puts it last. On any shop's Sell tab, **Sell all junk**
sells all of it that shop buys at once, once you've said yes to the total ("Sell 12 things for 340
gold?"); what it won't buy stays junk, and it says so (the adventurers' guild buys everything).
Only what you mark is ever junk: what you pick up or buy never is, and a piece you put on, sell,
drop or give away loses its mark.

**Crafting.** Every piece of gear can be made at a crafter's (a blacksmith, a swordsmith, an
armorer, an occult scriptorium, the masters) of what the wild leaves and what they sell: an
ingot, a hide or a gem as its main material, a second of another kind, and a creature's part as
its essence if you like ("Adamantite Demon Sword"). Its **Craft** tab lists all they make, what
you haven't the ingredients for greyed; choose one, fill its slots from your pack, and see what
it'll be first (how well made, its name, each power's range, the fee) before **Craft** makes it at
once. On its Sell tab, **Break down** a piece (or all your junk) for ingredients. Tap an
ingredient for its card: what it's for, and where it comes from (the bestiary names the creatures
that leave it, each part in its make's colour). docs/CRAFTING.md has all of it.

**Sound**, in three kinds, each with its own volume:

- **Effects**: swords, staffs, hammers and fists swish; bows twang and spells crackle and chime;
  every kind of blow sounds different where it lands; feet step on cobbles, dirt, grass and
  wooden boards; the tavern's door creaks open and bangs shut.
- **Environment**: the wind blows, birds sing, and the trees near you rustle; in the tavern, the
  hearth's fire crackles.
- **Music**: a four-minute score in the style of *The Bard's Tale* (1985), played on recordings
  of real, old instruments: an alto recorder, an ocarina, a folk harp, a strumstick (a
  small plucked folk instrument, for a lute), a Renaissance chamber organ, hand chimes, a frame
  drum and a tambourine, with harpsichord arpeggios in the bridge. It's in D Dorian, in 3/4, with
  an intro, verses, choruses, a bridge, a quiet verse, a last chorus and an outro that leads back
  into the intro, so it loops without a seam. It's quiet to start with, under the effects.
  In the tavern it fades into a lively jig, led by a lute (played on a classical guitar's nylon
  strings, the nearest to a lute's gut), with a recorder, a frame drum and a tambourine: in 6/8,
  in D Mixolydian with a strain in B minor, about a minute and a half, looping. Upstairs you hear
  it through the floor, quieter and muffled; back outside, the town's music carries on where it
  left off.

The effects and the town's sounds are made in code as the game starts (in a worker, so nothing
waits for them); the music's recordings (about 1.1 megabytes) are downloaded meanwhile. Effects and
the town are heard from where you stand: quieter further away, and to the left or right.

**War missions.** When the war comes within a couple of kilometres of you (an enemy camp, a
convoy or supply wagons on the road, their works or a guard tower, our works or a town under
threat, our reserve or army in the field), a messenger comes to find you, from your people's
ruler, the nearest lord or a general, at most once every ten minutes and never in a fight (if
you're indoors, they wait outside). They walk up and hail you; tap them, and they tell you what's
asked and what it pays: gold, standing and your pick of three pieces from the armoury, more and
finer the higher your rank.
Take it or turn it down (that costs nothing, and none comes again for a while). Taken, it's in
your journal under **War missions** and marked on the world map with a red ring and a star; done,
you're paid on the spot and choose your piece (or Later, from the journal). Giving one up, or
failing it, costs a little standing. Sent to stand with our reserve or march with our army, its
commander walks up when you get there; tap them to be briefed: how many are coming and under
whom, your part, and an objective worth more (their commander, or their standard). In a party,
one messenger comes for you all, and a mission taken is each of yours, at your own rank. Turn
them off in Game options, Chat and players, **War messengers**.

**Game options**, in the menu, is a list of groups at the top, each a short page of its own:
**Action Wheel and Bar** (the Action wheels page, yours, a foe's and your followers', and the
Action Bar page), **Graphics** (visual quality, Adaptive, full screen, screen shake), **Sound**,
**Controls** (the thumb stick, Tap/Click to Move, zoom buttons and minimap), **Camera**
and **Gameplay** (Auto-snag, other players' summons and party invites), then the **Debug log**.
The arrow in each page's heading, or Back at its foot, goes back a page. Under Sound, turn all the
sound on or off, and set how loud the effects (50% to start with), the environment (40%) and the
music (35%) are. The defaults suit a phone at about 40% volume, with plenty of room to turn each
up. They're all remembered.

| Action | Touch | Mouse and keyboard |
| --- | --- | --- |
| Walk | Tap the ground | Click the ground |
| Run | Double-tap the ground | Double-click (or Shift-click) the ground |
| Find the pointer | (No pointer on a touch screen) | Shake the mouse: the sword pointer's blade glows and it grows for a moment (Game options, Graphics: Sword pointer, Large pointer) |
| Fight | Tap an enemy to set on them where you stand (striking once they're in reach); double-tap to run at them; hold on them and flick up (Attack) to walk up to them | Click an enemy (double-click to run at them; hold and flick up to walk up to them) |
| Stop | Tap whoever you're going after, or yourself | Click them, or yourself |
| Fight from the icons down the right | Tap an attacker's icon to set on them where you stand (the glowing one: stop going after them); double-tap to run at them; hold to walk up to them | Click (double-click to run at them; hold to walk up to them) |
| Your party, from the icons down the left | Tap one's icon to choose them to help (ringed in green: your heals and wards from the Action Bar go to them; tap again for yourself); double-tap to run to them; hold, then flick: their followers' wheel (Attack my target, their own ability, Follow me, Wait here, Guard me, Fall back, Dismiss; flicked down, your heals, Hold fire and a draught to give them), set as you like in Game options, Action Wheel and Bar | The same with the mouse |
| Party menu | The Party button (top of the icons down the left) | The Party button, or P |
| Go through a door, up or down stairs | Tap the door or stairs | Click the door or stairs |
| Talk to someone | Tap them, then tap a reply | Click them, then click a reply or press its number; Escape to stop |
| Zoom | Pinch, or the + and − buttons | Scroll, or the + and − buttons |
| Walk or fight on the map | Tap the minimap (double-tap to run) | Click the minimap (double-click to run) |
| Fold the minimap into a compass, and back | Tap the compass button on its top left corner; tap the compass to open it again | Click them |
| Cast a spell | Hold on yourself or an enemy, then flick to a slice | Hold the button down on them, then flick the mouse |
| Action Bar (in a fight) | Tap one of the four (or six) along the bottom; hold one to change it; flick a spell up or down for the next or last of its school | Click one, or press 1 to 4 (or 6); drag a spell up or down |
| Pause, Game options | The menu button | The menu button or Escape |
| Do what's in front, stop, let go of the foe | Tap them | F, C and V |
| Your own wheel, their wheel | Hold on yourself or them | Hold G or T, steering to a slice with W, A, S, D |
| Change a key, a mouse button or a controller button | Game options, Controls, Bindings | Choose the action, then press the key, click or button |

**Playing together.** There are two ways.

- **Worlds on a server.** A world server (a Mac at home, or any computer with Node) keeps worlds
  that go on being there when everyone's left, and wait for them to come back. The title's
  **Multiplayer** has it all: **Known Servers** adds a server by its address, an invite link or
  its QR code (or from those found nearby on the Wi-Fi) and says which are up (every game knows
  the default server, `pellagos.duckdns.org:8480`, from the first); **Join a World Hosted on a
  Server** comes into a world with its invite link, key or short code; **Host on a Server** makes
  one (with a creator key, or none where the server lets any player make worlds), or brings one
  of their own characters' worlds there (its land and its war, with a copy of that character in
  it), and gives its invite link and a short code, them its owner. Each world says what it does with its
  players' characters: **visiting** (they bring their own, kept on their device as they play),
  **copies** (each copied in once, the copy the world's own), or **made here** (one taken home
  leaves it for good); and its owner can take it **offline** for upkeep. A world's **invite link** (its owner's World
  panel, or the management page's **Invite players**) opens the game from the server and takes
  anyone in, a character made first if they have none; a world **open to anyone** needs no link,
  and the server's own address shows its worlds on the title. **About Multiplayer** goes through
  every way to join or host a world, a friend's own or one on a server, with pictures of who links
  to whom, examples, and what to do when one won't join. **You**, on the title, is the player's own identity, the same on every
  server: the name they go by, their player id (a UUID), and their code to carry them to another
  device.
  Up to 8 play in a world at once. Its owner looks after it from its management page: worlds,
  keys, players, backups, and opening it to the internet. Run one from the Mac's menu bar
  ([docs/MAC_APP.md](docs/MAC_APP.md)), or with `npm run world-server`; how, and what it keeps,
  is in [docs/SERVER.md](docs/SERVER.md). On a Mac with Apple silicon, this line in Terminal
  installs the menu-bar app from the newest release and opens it (the same line updates it):

  ```sh
  curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-mac.sh | bash
  ```

  On Linux with systemd, this installs it as a service of its own (docs/SERVER.md, *On Linux*;
  there's a `Dockerfile` too):

  ```sh
  curl -fsSL https://raw.githubusercontent.com/hoffspot/conquest/main/scripts/install-linux.sh | sudo bash
  ```
- **Your own world, opened to others.** Multiplayer's **Host on this Device** (or, playing, the
  menu's **Invite others**) gives a code, a link to copy, share or scan, and the server it's open
  through; others choose Multiplayer, **Join a World on another Device**, and type the code,
  looking on the same server (or open the link). It can also be listed on the server for its
  players to join with a tap. Games
  connect to each other directly, or through the server when they can't. The world is yours, the
  one who opened it: what others do is done in it, and when you close it to others (or leave),
  they're told, and go back to their title screen.

Either way, each comes with their saved character (or makes one first), as one of their own
people, by one of their people's towns if it isn't the world's, so they're at peace or at war
with the others as their peoples are. Come and go as you like: the world goes on, and the menu
doesn't pause it while anyone else is in it. A link that drops a moment (a phone moving from Wi-Fi
to its mobile network) comes back by itself, and everyone's shown what's happening meanwhile.
What characters grow into, carry and earn goes with them (or stays with the world, if it keeps
its players' heroes). Up to four can play as a **party**: ask another from the party menu
(**Invite**), and they're asked to Accept, Decline (you're told), or Ignore it (let go unanswered
after 30 seconds; with **Refuse party invites** in Game options you're never asked). In a party,
you're never enemies, whatever your peoples; what any of you brings down within 40 metres of the
others counts for you all (each finds their own loot on it, and a guild's request for it counts
for each); and each other's icons head your party down the left, the leader's crowned. Anyone in
it can ask others; its leader can put one out or make another leader, and when they leave, the
one longest in it leads. The party menu's **Chat** tab is the party's own talk (no one outside it
sees a word): type a line, or tap a quick phrase ("On my way!", "Help!"); Enter opens it ready to
type. A chime and a red count on the Party button say how many lines you haven't seen. The wild
answers how strong your side is, those with you and all (docs/WILDS.md, *A side's strength*): out
in the wilds, players together find more of a pack and each a little tougher, an elite or a
cache's chief tougher still; each of you faces a little less than you would alone, and those more
than one alone would meet leave only their gold and their parts. See
[docs/WAR.md](docs/WAR.md#playing-together-m11).

**Debug mode.** The switch on the title screen shows an overlay, on every screen, of how the game
is running: frame rate and a graph of frame times, how long updating and drawing take, what's
drawn (draw calls, triangles, textures, shaders), memory, the GPU and screen, the battle (how
strong the player's side is, as the wild weighs it, and how many characters and creatures are
drawn, posed and casting shadows), and how long each part took to download and build. Its controls change the drawing quality, render
scale and shadows, and show the squares characters walk on and their paths. See
[docs/GAME.md](docs/GAME.md#debug-mode).

**Debug log.** Game options' Debug log keeps the last five times the game froze, slowed, hit an
error, crashed into reloading or held more memory than it should, each with what was going on:
where the frame's time went, what the browser says ran, the slowest work being built, the error's
stack, what was drawn, what the game held (the graphics card's, the sounds', the heap), and the
device. Copy it to send to whoever's looking into it. It's kept on the device, never sent. Debug
mode shows what the game holds too. See [docs/GAME.md](docs/GAME.md#the-debug-log).

## Quick start

You need [Node.js](https://nodejs.org/) 22 or newer.

```sh
npm install
npm start
```

Open <http://localhost:8080>. To go straight into a game with a random character, open
<http://localhost:8080/?play> (add `&weapon=bow`, `&boots` for spiked boots too, `&seed=12` for another town,
`&people=elf` for one of another people, `&quality=low`, `medium` or `high` to draw at that level
this once, whatever Game options has, or `&flyin` for the opening fly-in, which
the quick start leaves out). The character's made from the seed, so it's the same one every time
for a seed (the browser tests come in this way, and what's true of one body isn't of the next);
`&hero=1`, `2` and so on is another of the same seed. `?join=ABCD` opens Join a World on another Device with a
world's code in it.

The server also carries the relay that games playing together talk through (at `/relay`: a
WebSocket), so others on your network can join your world at your computer's address.

The game is plain ES modules with no build step, so any static web server can serve the
`client/` folder.

| Setting | How |
| --- | --- |
| Port | `PORT=3000 npm start` (default 8080) |
| Network interface | `HOST=127.0.0.1 npm start` (default: all interfaces) |
| Restart the server when its code changes | `npm run dev` |

To play on a phone on the same Wi-Fi network, open the address the server prints, for example
`http://192.168.1.20:8080`, or use the online copy. For full screen without the browser's
toolbars, install it: on iPhone tap **Share** then **Add to Home Screen**; on Android use
**Install app** in the browser's menu. Installed from the online copy (or any HTTPS address), it
also plays offline.

### Hosting on GitHub Pages

[.github/workflows/pages.yml](.github/workflows/pages.yml) publishes the `client/` folder to
GitHub Pages every time `main` changes. It tests nothing again: a pull request is merged only
once CI has passed on the very files it makes of `main` ([contribution.md](contribution.md),
section 2). To set it up, in the
repository's **Settings > Pages**, set **Source** to **GitHub Actions**. The workflow can also be
run by hand from the **Actions** tab.

The site's copy of the game's own code has its comments and indentation taken out as it's put
together (`scripts/build-site.js`: esbuild's whitespace-only minify, so no name changes and no
code's rewritten). Each file is still a module of its own at its own address, with a source map
beside it (`game.js.map`), and the copy's manifest and import map are made again, so every hash
is of the file as the site serves it. The game's 450 modules go from 3.69 MB to 2.14 MB as the
site sends them (gzipped). Only the site's copy: the repository, `npm start`, the tests and the
Mac app run the code as it's written. To make one here:
`cp -R client _site && node scripts/build-site.js _site`.

## Development

Contributing, with Claude Code or without it: [contribution.md](contribution.md) explains how to set up,
the checks CI runs and how to run them, and how to open a pull request that's safe to merge.

```sh
npm run lint        # ESLint
npm test            # unit tests (Node's built-in test runner)
npm run test:affected   # the same unit tests, those your change can reach first
npm run test:e2e    # plays the game in Chromium using Playwright
npm run check       # lint + unit tests
npm run build:manifest  # after changing what the game downloads: lists it for the loading screen, and the catalog
npm run vendor:three    # after changing the three version in package.json: copies it to client/vendor
npm run build:characters -- --mpfb2=../mpfb2  # rebuilds client/characters from MakeHuman's MPFB2
npm run build:vitruvian -- --from=../charmorph-vitruvian  # then the game's body, from CharMorph's Vitruvian
npm run build:music     # remakes client/music, the music's instrument recordings, from the VCSL and VSCO 2 CE
npm run build:sounds    # remakes client/sounds, the recorded sounds, from their CC0 recordings (scripts/sounds)
npm run build:textures  # remakes client/textures/dungeons, the dungeons' photographs, from CC0 scans
npm run build:props     # remakes client/models/dungeons, the dungeons' furniture and dressing, from CC0 and CC BY models
npm run e2e:durations -- report.json  # keeps how long each browser test took, for CI's split
```

`npm test` checks that `client/js/app/manifest.js` (the loading screen's list of files, their
sizes, and the data's hashes) and `client/js/app/assets.js` (the catalog of models downloaded only
as they're wanted, from `client/models/assets.json`) are up to date, and that what's downloaded
before the game starts stays within its budget (16 MB), so run `npm run build:manifest` after
changing the game's code or data. The
browser tests need Chromium: run `npx playwright install chromium` once, or set `CHROMIUM_PATH`
to an existing Chromium or Chrome executable. Every browser test has a page of its own, in a
browser of its own (`e2e/fixtures.js`: without a GPU, the drawing a test leaves queued in its
browser's GPU process would slow the next test down by a minute or more), so they run side by
side (on half the machine's cores; `--workers=N` for more or fewer). They draw at half the
screen's pixels (`deviceScaleFactor: 0.5`, playwright.config.js: a fifth quicker in software
rendering; a test of the pixels themselves sets its own). They draw the game cheaply unless a
test says otherwise (`e2e/fixtures.js`): at Low without shadows, kept as the game's settings
before the page loads where the test keeps none of its own, and looking down on the player once
it's playing (`playing`, which every spec opens the game with), which in software is five times
as many frames a second as High from where the camera starts, out across the land. A test of
what's drawn at a higher quality, of shadows, or of the camera, asks for what it needs
(`playing`'s `quality`, `shadows` and `view`, or `keeping`; `test.use({ drawing: "full" })` for
a whole spec) and says why; one that looks at nothing drawn (menus, chat, who's let into which
world) stops the drawing once the game's playing (`undrawn`, or `playing`'s `drawn: false`). A test that waits on the game's time
stops it and plays it on by hand (`playUntil` in e2e/fixtures.js): drawn without a GPU, a
frame takes a second or more and the game goes on a tenth of a second a frame at most, so
waiting on it as it's drawn is waiting on how slow the machine is. What a test waits for is given
20 seconds (`expect.timeout`), and one that fails leaves a picture of each page, how each game
stood (its messages, the player and who's near them, the camera) and its debug log's text in
`test-results/`. CI splits them
between eight jobs run at once, each about as long as the others: `scripts/e2e-shard.js` gives
each job its share by how long each test last took (`e2e/durations.json`; a test not timed yet
counts as the median), and the job runs it with `--test-list`. After adding tests or making them
much slower or quicker, time them one at a time as CI runs them and keep the times:
`PLAYWRIGHT_JSON_OUTPUT_NAME=report.json npx playwright test --workers=1 --reporter=json`, then
`npm run e2e:durations -- report.json` (a test is timed only where it passed, and a time kept
for a test that's gone is dropped). CI runs for each pull request, and not again for main
once it's merged (contribution.md, section 2); lint and the unit tests are a job of their own.

While the game is running, the browser console reaches it through `pellagos`: for example
`pellagos.game.battle.actor("orc")`, or `pellagos.game.advance(10)` to play on ten seconds
without drawing (handy on slow machines), then draw once (`{ render: false }`: not even that, as
the browser tests do stepping through what happens).

```
client/                 The game (static files served to the browser)
  index.html            The screens: loading, title, making a character, the game, the menu, debug
  styles.css            Layout for every screen size, from phones to desktops
  manifest.webmanifest  Lets the game be installed as an app
  sw.js                 Service worker: keeps a copy of the game for offline play, every file by
                        the hash of its bytes, letting go of what no release in use lists
  characters/           The bodies characters are made from: CharMorph's Vitruvian, the game's
                        (made by npm run build:vitruvian), and MakeHuman's (npm run
                        build:characters), their texture masks, and motion capture clips
  models/assets.json    The catalog: what's downloaded only as it's wanted (the dungeons'
                        photographs and furniture), each file's hash and size added by npm run
                        build:manifest into js/app/assets.js
  models/dungeons/      The scanned and modelled things a dungeon's furnished and dressed with
                        (furniture, barrels, crates, tableware, tools and arms, statues, rocks,
                        logs, skulls and bones, a cart, a sarcophagus, urns), each a GLB with its
                        colour picture and normal map in it as KTX2 (made by npm run build:props
                        from Poly Haven's, OpenGameArt's and museums' CC0 models and makers' CC BY
                        ones)
  textures/dungeons/    The photographs a dungeon's rock, earth, stone and timber are drawn with,
                        each a colour picture and a normal map, as KTX2 (made by npm run
                        build:textures from ambientCG's and Poly Haven's CC0 scans)
  models/kaykit/        KayKit's barrel (CC0), not drawn by the game (its props are its own now):
                        the server's tests' glTF
  models/kenney/        The town's siege engines, a catapult and a ballista, and their wrecks
                        (Kenney's Castle Kit, CC0)
  fonts/                UnifrakturMaguntia, the blackletter of the tavern's signs, and Cinzel
                        Decorative, the crest's name (SIL OFL)
  music/                The music's instruments: short recordings of real ones, as MP3s (made by
                        npm run build:music from the Versilian Community Sample Library and
                        VS Chamber Orchestra: Community Edition, CC0)
  sounds/               Recorded sounds, as MP3s: footsteps on each footing, the weapons', armour's
                        and bodies', the spells', the creatures', the ambience's beds and calls,
                        the player's things in hand, the interface and the cues
                        (made by npm run build:sounds from CC0 and public-domain recordings: its
                        recipes in scripts/sounds, their sources in client/js/audio/recorded.js)
  images/icons/         The app's icons
  character-lab.html    The character lab (with character-lab.css)
  world-map.html        The world map (with world-map.css)
  town-map.html         The town map (with world-map.css)
  dungeon-map.html      The dungeon map: a dungeon level by level (with world-map.css)
  war.html              The war between the peoples (with world-map.css and war.css)
  building-lab.html     The building lab (with world-map.css)
  model-viewer.html     The model viewer: every creature, the people and the things, doing all
                        they do, watched frame by frame, skeleton, wireframe, clips and details;
                        every model as it was made, each part and skin, a set laid out
  creature-lab.html     The creature lab's old address: sends on to the model viewer
  uniform-lab.html      The uniform lab: each people's soldiers and officials (with world-map.css)
  fire-lab.html         The fire lab: every kind of fire and the fire spells (with world-map.css)
  sound-studio.html     The sound studio: every sound described and played (with sound-studio.css)
  vendor/three-r186/    Three.js (minified by scripts/vendor-three.js; loaded through an import map),
                        with the Basis Universal transcoder KTX2 textures are read with (fetched
                        only once a model has one: the catalog's basis-transcoder)
  vendor/recast-navigation-0.44.0/  Recast and Detour as WebAssembly (scripts/vendor-recast.js): the
                        navigation meshes (core/navigation.js); its memory starting with 16 MB
                        (scripts/wasm-memory.js); recast.mjs the one module the game imports
  js/main.js            The screens, from loading to playing (no Three.js: it loads first)
  js/app/               The game on the page
    loader.js           Downloads everything, counting every byte; manifest.js lists it
    catalog.js          Files known by their hash (path?h=hash): what this page's release keeps,
                        told to the service worker; assets.js is the catalog
    updater.js          Updates downloaded in the background: a newer release's files the
                        service worker doesn't keep, then started from the title screen
    fetcher.js          The downloader: the catalog's models in the background, a part at a time,
                        paced to keep out of the way of playing together, checked and kept; a
                        model cut off by a reload carried on from the parts it kept; one the
                        player's waiting for asked for whole, so the server compresses it
    session.js          The 3D view and the character kit, and starting games
    plans.js            A world's plan laid out off the page's thread (plan-worker.js) and kept
                        between visits, by the code's version and the seed
    creator.js          Making a character; heroes.js has random ones and names
    game.js             Playing: the world, the battle, the characters, taps and the camera
    camera.js           How the camera follows the player from behind, and turns and tilts by drag
    doors.js            The doors and stairs to tap, and the green glow round them
    surroundings.js     What's round the player out in the world, for what's heard there: the
                        land, the waters near, a settlement, its market and smithy, fires
    hud.js              Health, stamina, names, damage numbers and messages over the game
    wheel.js            The action wheels: hold, flick, two sides, cooldowns; icons.js draws
                        their icons, and every item's; wheelsetup.js sets what's on them
    quickbar.js         The Action Bar: four slots up from the bottom in a fight, tapped to
                        use on the foe or the player; quicksetup.js sets what's in them
    choices.js          What can go in a slot of the Action Bar or a wheel, to choose from: by
                        kind, whom each is for, a school's tiers as one, found by name
    minimap.js          The minimap: the map the player is on from above (out in the world, the
                        patch round them), with everyone on it, and how far round to turn the
                        compass it folds into; mapicons.js the buildings' icons
    worldmap.js         The world map: the whole world, under a fog where the player hasn't been
    mappatches.js       Its patches: each chunk explored as the minimap paints it, painted once and kept while in view
    debug.js            Debug mode's overlay
    telemetry.js        The debug log: the last freezes, slowdowns, errors, crashes and memory
                        passing its marks, with what was going on (Game options: Debug log)
    measure.js          A measured run's meter: every frame counted into histograms, a row a
                        minute, one small report; measuring.js the run on the page, asked for
                        by a link's ?measure= (docs/GAME.md, Measuring a device)
    talk.js             The talk: who's talking, what they say, and the replies to choose from
    pack.js             The pack: the player live on a paperdoll, a slot for each part of them;
                        two pages of stacks (dragged, held, split, dropped, thrown away,
                        sorted, marked as junk; tapped, a card beside it says what it is); the
                        skills; a shop's wares (tapped, a row opens to say what it is), and its
                        Sell tab's Sell all junk; a crafter's Craft tab, and breaking down.
                        gearinfo.js says what gear does, and what's rolled on a shop's as it's
                        bought; craftinfo.js what a crafter makes and of what, a piece before
                        it's made, and an ingredient's card
    journal.js          The journal: the player's rank, their war missions, their requests,
                        their people, their company; the bestiary (bestiary.js: a page for
                        each creature met, as far as it's been found out); and the last ten
                        messages told across the screen
    spellbook.js        The spellbook: the schools, how far they've grown, every spell known
                        and still to come; spellicons.js draws each spell's icon
    fate.js             The war's great turns for the player's people: victory, brought under
                        another, fallen, risen
    together.js         Playing together: a world opened to others, or another's joined, through
                        the relay (a WebSocket)
    save.js             The saved characters (up to six), what they've grown into and carry;
                        the worlds (up to eight), apart from them, each with its war and what
                        it keeps of each character: what's been said and found, where they
                        were and how; and settings (local storage)
    device.js           Touch screens, landscape, installing and the service worker
    fullscreen.js       Full screen while playing (Game options), and pausing when it's left
  js/core/              The rules. No DOM or Three.js, so they also run in Node
    overworld.js        The world: 8 km of it on 1-metre squares, made a chunk at a time from its
                        plan, with the town set in where the player starts
    settlements.js      Every other settlement, laid out as the world near it is first made
    sites.js            Each people's castle, special places and watchtowers, set down where
                        the plan puts them, clear of roads and water, facing the nearest road
    wilds.js            The land's own features: boulders, fallen trees, bushes... (where, and
                        the squares they take); noise.js the smooth noise they're laid out by
    world.js            The town: on 1-metre squares, fields, trees, where everyone starts, the
                        tavern, and its maps and the links between them
    grid.js             Reading any map's squares (blocked, opaque, ground), in rows or chunks
    navigation.js       Navigation meshes (Recast and Detour): the world's tiles and each map of
                        squares' own, and the ways over them the battle walks
    navigation/         settings.js their measures; tiles.js and squares.js what a tile's made
                        from; bake.js baking one; recast.js loading Recast
    steps.js            Work done a step at a time (generators), or all at once
    interiors.js        Inside buildings: the tavern's floors, drawn as plans of their squares
    insides.js          Every building that can be gone into: its door, and its floors and folk
                        made the first time they're wanted
    explored.js         What the player has found: the buildings gone into, the chunks walked,
                        the trails' signs read and the homes tracked
    portals.js          The guild's portals: the branches open to step through to, and their fares
    strongroom.js       The stash's chest in every guild's hall, and how near it a hero must stand
    host.js             The one authority over a running world: its players (by id), their
                        commands, the buildings near them got ready, kept and made again; and
                        what ground and which dungeons it will soon want made (soon)
    wire.js             What goes between host and players, and into a save, as text
    netplay.js          Playing together: what's done in a hosted world, sent to those who've
                        joined it and done again on their copies of it, step for step
    war/                The war between the peoples (see docs/WAR.md): war.js the realms, towns,
                        forces, turns and conquest; peoples.js their temperaments and rulers;
                        roads.js the ways their forces go; news.js the war told in words;
                        muster.js where a town's guards stand and its patrols go, and how a
                        camp is laid out; armies.js the standing armies' and their camps' sizes;
                        supply.js their supply wagons and depots
    battle.js           Moving (over the navigation meshes, round each other), fighting,
                        damage, dying and coming back; the orc's patrol
    weapons.js          The weapons and their attacks (and the wild's creatures' own)
    creatures.js        The wild's creatures: what each is, where and how strong (docs/WILDS.md)
    bestiary.js         What a player's found out about each kind of creature, by seeing,
                        tracking and slaying it; its words in lore/bestiary.js (docs/GAME.md)
    tracks.js           The trails out of the wild's camps, dens and lairs, their signs to read,
                        and what wore each (docs/WILDS.md *Tracking*)
    dens.js             The roaming beasts' dens: where each kind keeps one, and what keeps it
    shrines.js          The wayside shrines: each to one of the twelve gods, its gift, its
                        sanctuary (the gods themselves in lore/gods.js)
    rings.js            The rings of standing stones as moon roads: the moon each wakes under,
                        where tonight's leads, and the full moon's trial
    caches.js           The adventurers' caches out in the wilds: where, who keeps them, what's in them
    dungeons/           The dungeons (see docs/DUNGEONS.md): build.js cooks a dungeon up from a
                        seed and a theme; themes.js the themes; layouts.js how each is dug;
                        place.js what's put in; play.js its champions and chests in play;
                        graph.js, grid.js and seeds.js what they share
    spoils.js           What they leave: their parts, and what the guild pays for them
    strength.js         How strong a side is, as the wild weighs it: each one's fighting value,
                        the side's strength over its strongest player's, the opposition set
                        against it, and players near one another as one group
    afflictions.js      What lingers after some of their blows (poison, a web...) and the cures
    progress.js         Growing stronger: skills and their trees, abilities, gear and its make,
                        shops, loot, gold and the pack; and from them, might
    gear.js             Gear: a slot for each part of a player, what goes in each (two-handed
                        weapons), bonuses rolled on it, each people's uniform, sets, disguise
    standing.js         Standing in a people: its ranks, the requests the rulers make, the
                        armoury's gifts and counsel's weight
    missions.js         The war's missions, brought by messenger: what's near a player, who
                        sends it, what it pays at their rank, the armoury's three pieces, how
                        it stands, and a commander's briefing
    hurry.js            A fair chance at what's asked: how soon a player could get somewhere,
                        what on the road they could meet before its end, and from when they're
                        held to it (docs/WAR.md *A fair chance*)
    spells.js           Magic: the schools and their tiers, the hexes, and the tomes' spells
                        (docs/MAGIC.md)
    smartcast.js        Cure (the cure for whatever's on someone) and Buff all (each buff
                        that's off or running out): what each would cast as things are
    roles.js            Classes of people (barkeep, patron...): their titles and five rests each
    dialogue.js         Conversations: trees of what's said and the replies, conditions, effects
    names.js            People's names, drawn from the world's seed
    variety.js          Choosing one of a few ways of doing something, never the last one again
    random.js           Seeded random numbers
    lore/               The world's stories: gods.js the Six, taverns.js taverns' names and signs
    setpieces/          Town (and castle) layouts, and the pieces they're made from: town.js lays
                        out every kind of settlement, exact.js does their sums the same everywhere
    worldplan/          The world plan (see docs/WORLD.md): plan.js lays it out from a seed;
                        terrain.js the land, climate, rivers and territories; settle.js the
                        settlements, roads, sites and camps; races.js the peoples, lands and foes
  js/audio/             The sound: dsp.js has the building blocks; synth.js makes the effects
                        and the town's sounds (worker.js away from the page); score.js writes
                        the town's music and tavern.js the tavern's; instruments.js and
                        samples.js are the band's recordings; recorded.js lists the sounds
                        recorded rather than made (client/sounds); sound.js plays it all;
                        ambience.js says what's heard where (beds, calls, a church's bell, doors);
                        handling.js what the player's things sound like in their hands (put on
                        by what they're made of, used by what they are); catalog.js describes
                        every sound, for the sound studio
  js/world/             Drawing the world
    view.js             The renderer, lights, sky, the camera (clear of buildings), quality
                        levels, the cutaway
    gpumemory.js        What the graphics card's been given to hold, for the debug overlay and log
    release.js          The page letting go of its copies of meshes and pictures once they're
                        on the graphics card
    ground.js           The ground: textures blended square by square, in each land's colours
                        and each people's homeland its own ground
    chunks3d.js         The world round the player, a chunk at a time as they go: ground, water,
                        bridges, trees, the land's features, the undergrowth near the player,
                        and the settlements' buildings, each drawn a step at a time in each
                        frame's budget
    layouts.js          The settlements a little way ahead, laid out in a worker
                        (layout-worker.js) for the world to take when it first wants them;
                        and the levels of a dungeon the player's coming to, worked out there
    town3d.js           The town's buildings, props and trees, merged into few meshes
    interiors3d.js      Inside the buildings: the taverns', smithies', temples' and guilds'
                        rooms and furniture, the fires, the boar on its spit, and taking
                        down the walls between the camera and the player; and a dungeon's levels
    caverns.js          A dungeon's rock as one surface, its walls and roof, and its floor
    dungeons3d.js       The photographs a dungeon's drawn with, and the material that lays them
                        over its rock from all three sides (dungeonpictures.js lists them); and
                        the scanned models it's furnished with, read once, each model's copies
                        drawn at once a tile at a time
    dungeondressing.js  What a dungeon's rooms are dressed with by theme and look: what's left
                        by the walls, bones and remains, shelves, stands, vessels, workbenches,
                        and what goes round a table, a fire or a bed
    art/                The art the town is built with: engine/ (solid.js's shapes, the
                        textures' painters.js, materials.js, and atlas.js, the one material
                        everything built is drawn with) and kits/ (house.js, with framing.js and
                        roofs.js; landmarks.js, props.js, trees.js; wilds.js, the land's rocks,
                        fallen trees, grass, flowers and the rest; and signs.js and emblems.js,
                        the taverns' and temples' signs), and peoples/ (each other people's
                        own houses, landmarks, special places, castles, walls, props and war
                        camp tents: cat.js, orc.js, lizard.js, elf.js, darkelf.js...)
    banners3d.js        The peoples' banners by their towns' roads out, in their colours
    camps3d.js          The war's camps near the player: each people's tents round a fire
    sky.js              The sky outdoors: blue overhead to the haze at the horizon, the sun,
                        clouds drifting
    flyers3d.js         What flies over the world: flocks of each land's birds, wyverns over
                        the wild lands, the drake near its lair
    drops3d.js          Things dropped on the ground: a bundle, its icon floating over it
    tracks3d.js         The prints the wild's creatures leave on the ground as they go, as
                        their feet are, fading after a few minutes
    signs3d.js          The signs on the trails out of the wild's camps and lairs: scuffed
                        earth, a snapped stick, a pale glint till it's read
    dens3d.js           The roaming beasts' dens: a bear's mound, a boars' wallow, a cat's rock,
                        a wyverns' nest, a knucker's pool
    moongates3d.js      The rings of standing stones by night: moonlight in their middles while
                        the moon wakes them
    avatar.js           A character in the world, following its place in the battle
    effects.js          Arrows, bolts, fireballs, sparks, dust, fire, arcane light, blood and
                        its splashes and pools, smoke and embers, the target ring, heals'
                        light and the stars round a stunned head, in five looks each; the
                        creatures' fire breathed, venom and lava spat, webs, roots, and what
                        rises off whoever something lingers on
    spellfx.js          How every spell looks, cast and landing, grander the higher its tier:
                        the seventh of each element filling the screen
    ailments3d.js       What lingers drawn on whoever has it: a web, roots, ice, a curse's motes
    wounds.js           Battle damage: each blow's mark and each threshold's wound, painted on
                        the body and its clothes
    squares.js          Debug mode's squares and paths
  js/beasts/            The wild's creatures, built and animated in code (see docs/WILDS.md):
    looks.js            How each looks; beast.js puts one in the world as an avatar is
    champions.js        A dungeon's bosses and mini-bosses: bigger, crowned or helmed, tinted
    sculpt.js           A body's shapes blended into one skinned mesh; its pieces folded in
    quadruped.js        Four legs: faces, tails, legs of every kind, bats' wings
    arachnid.js         Spiders and scorpions, their legs reaching the ground (two-bone IK)
    biped.js, bones.js  Skeletons (every bone near enough) and treants; cloth.js a cape
    blob.js, flyers.js  Slimes (a magma slime's molten crust and sparks); swarms, wisps, frogs
  js/characters/        The character engine (see docs/CHARACTERS.md)
    body.js             Loading and shaping the body; macro.js and details.js are the sliders
    rig.js              The skeleton, anatomical joint angles and their limits, two-bone IK
    character.js        A character: its meshes, look and equipment
    skin.js, hair.js    Painting skin and eyes; growing hair and beards
    garments.js         Clothing and armour fitted to the body
    items.js            Weapons, shields, helmets and packs; equipment.js has slots and sockets
    gait.js             Walking and running data; locomotion.js walks and runs a character with it
    actions.js          Attacking and casting (five ways of each), flinching when hit, falling
    bvh.js              Motion capture: reading BVH files and retargeting them
    presets.js          The human, heroine and orc, and Wenches and Ale's folk
    folk.js             Everyone else's looks, made up from their part, sex, seed and people
    peoples.js          The other peoples' bodies, skins, ears and tails (elves, cat folk...)
    soldiers.js         The peoples' soldiers' looks, of their people, carrying what they fight with
    liveries.js         Each people's colours and emblem: their soldiers' uniforms, their
                        officials' livery, and how a player's gear is drawn
  js/lab/character-lab.js  The character lab
  js/lab/model-viewer.js  The model viewer
  js/lab/inspect.js     What the model viewer says of a model (triangles, textures, bones), its
                        wireframe, and the moments kept to step back through
  js/lab/uniform-lab.js The uniform lab: each people's soldiers and officials side by side
  js/lab/world-map.js   The world map
  js/lab/town-map.js    The town map
  js/lab/dungeon-map.js The dungeon map
  js/lab/war.js         The war
  js/lab/land.js        The land of a world plan painted as a picture, for the maps
  js/lab/building-lab.js  The building lab
  js/lab/fire-lab.js    The fire lab
  js/lab/sound-studio.js  The sound studio
server/                 A static file server for playing locally (npm start: parts of files as asked,
                        files asked for by hash kept a year), and the relay that games playing
                        together talk through (relay.js)
test/                   Unit tests
e2e/                    Playwright browser tests, and how long each took (durations.json)
scripts/                vendor-three.js, build-characters.js, build-manifest.js, build-site.js (the
                        website's copy, its code stripped: the Pages deploy's), build-music.js,
                        build-clips.js (the lab's Mesh2Motion clips), vendor-recast.js (with
                        wasm-memory.js: how much memory a WebAssembly module starts with),
                        e2e-shard.js and e2e-durations.js (CI's split of the browser tests),
                        balance.js (the wild against sides of each size, rules alone: npm run balance),
                        licences/ (vendored code's licences that its package doesn't carry)
utilities/blenderpipeline/  Turns .blend files into game-ready GLB models, animations and all
                        (its own README.md, dependencies and tests)
.github/workflows/      CI (ci.yml) and publishing to GitHub Pages (pages.yml)
docs/GAME.md            How the game works
docs/CHARACTERS.md      The character engine, and the research behind it
docs/WORLD.md           The world: laid out from a seed as a plan, and built from it in chunks
docs/WAR.md             The war between the peoples, and playing with others (hop in, hop out)
docs/WILDS.md           The wild's creatures: roster, tiers, behaviour, and how they're built
docs/DUNGEONS.md        The dungeons: themes, layouts, what's put in, in play, adding a theme
docs/MAGIC.md           Magic: the schools, wands, tomes, wonders, the spellbook, and the spells' looks
docs/LICENSED_MODELS.md Licensed models: kept in a private repository, scrambled where they're served
docs/MODERNIZATION.md   The history: the book's Last Colony, modernized, before Pellagos replaced it
```

### Models from Blender

`utilities/blenderpipeline/` turns `.blend` files, or FBX files as Unity's and Unreal's assets come
(a rigged and animated creature bought for the game, say), into GLB files ready for it. One config
builds it at its full quality, to keep, and made small for play on a phone (`profiles`); other looks
(`variants`) come as small files of their textures alone. It exports the mesh, its deforming bones and every
animation, and bakes materials glTF can't carry (UDIM tiles, procedural shaders) onto one
texture atlas. It sizes the result in metres, takes clips' travel out to play them in place,
compresses and validates it, and reports on it. It has its own dependencies and tests, which
aren't part of CI (Blender is a large download):

```sh
cd utilities/blenderpipeline
npm ci && npm run setup      # setup: Blender as a Python module (needs Python 3.11)
npm run build                # its examples into dist/
npm test && npm run test:browser
```

Its [README.md](utilities/blenderpipeline/README.md) says how to use it, and how to keep a bought
asset out of this public repository. A licensed model the game serves is scrambled
(`npm run scramble`) and kept in a private repository the builds fetch it from; with access to it,
`npm run models:fetch` puts it in your copy ([docs/LICENSED_MODELS.md](docs/LICENSED_MODELS.md)).

## Credits and license

`LICENSE` (Apache 2.0) covers this repository's own code and assets; [NOTICE.md](NOTICE.md) says
what it doesn't cover.

- A world server tells which country a connection is from, for Nanny Mode, by DB-IP's "IP to
  Country Lite" database: [IP Geolocation by DB-IP](https://db-ip.com), under CC BY 4.0. The
  server downloads it itself into its data folder (`server/net/geoip.js`); it isn't in this
  repository.
- The paintings behind the loading screen and the title (`client/images/backdrops/`, their
  masters in `scripts/backdrops/`) and the crest over them (`client/images/crest/`, its master in
  `scripts/crest/`) were made for the game by its owner with Google's Gemini. They're the
  repository's own, under its licence.
- The Dreadthorn is HuyKhoi2407's Dreadthorn Dragon, bought on Superhive. It's in the game with
  permission, in its converted form only, scrambled. It isn't in this repository, but in a private
  one the game's builds fetch it from (`client/models/beasts/LICENSE.md`,
  `docs/LICENSED_MODELS.md`). It isn't free to reuse.
- The werewolf, with its skins, is Werewolf - Mythical Creature, bought on Fab under its Standard
  License, which allows it in a game made with it, never on its own. It's in the game in its
  converted form only, scrambled, and like the Dreadthorn kept in the private repository
  (`client/models/beasts/LICENSE.md`). It isn't free to reuse.
- The centipede is Centipede Monster-V2, the Ant Monster Ant Monster V1b, the ant Ant V2, the
  Dungeon Spider Spider V3, the Elite Dungeon Spider Spider V6a, the Dungeon Scorpion Scorpion
  V5d, the Giant Cockroach Medhue's Cockroach, the Dungeon Wasp Vespa Titanus Giant Wasp, the
  Black Widow Medhue's Black Widow, the Greater Demon Gloomy Demon, the Fiend Monster4, a hell's six flayed Monster1, its six gorgers Monster2, the Pit henchman Andrew Ermakov's Monster3 "Villain's Henchman", a hell's walkers Andrew Ermakov's Monster4 "Walking Villain", the Infernal Demon Lilpupinduy's Infernal Demon RIG, the Stone Golem Alexander Lenski's Armored Stone Golem - Dark Fantasy Boss, the Orc King and his champions, the Orc Warlord and the Orc Reaver Snake|3D's modular orc (their fall Mesh2Motion's, CC0) the Kaiju HuyKhoi2407's Kaiju, the cerberus Panchenko Lyudmila's Cerberus, the Demon Boss her DemonBoss, the Order of the Bell Naked Singularity Studio's Templar Army, its Prior Alexander Lenski's Cathedral Guardian, the horses players ride (and their riders' clips) Malbers Animations' Horse Animset Pro, Bellhaven (its keep's insides drawn with its parts too) DmitriyDryzhak's White Castle, the human peoples' timber forts (a guard tower and a forward garrison) Wind Ways' medieval village pack, the humans' shops' furniture (the game's first prop kit) Wind Ways' medieval shop pack, every people's taverns', halls', temples', smithies' and shops' furniture, lights, tableware and wall dressing (their guilds', town halls', keeps', barracks' and undercrofts'), and the outlaws' hideouts', Bellhaven's keep's and the Halls of Bone's, and the heroes' shields and swords in each faction's designs, Dragon Motion's Medieval Props Kit, and the humans' town houses and shops (built of its pieces, and the insides' floors laid with its wood) Meshsmith Foundry's half-timbered building kit, all bought on Fab under the same Standard License, and kept as the werewolf is: in their converted form only,
  scrambled, in the private repository (`client/models/beasts/LICENSE.md`; the castle's,
  `client/models/scenery/LICENSE.md`). They aren't free to
  reuse.
- The KayKit Medieval Hexagon Pack by Kay Lousberg (<https://kaylousberg.com>), CC0
  (`client/models/kaykit/LICENSE.txt`): its barrel, kept for the server's tests; the town's props
  were its models until the game built its own.
- The dungeons' rock, earth, stone and timber are photographs scanned by ambientCG
  (<https://ambientcg.com>: Rock028, Ground022, Ground048) and Poly Haven
  (<https://polyhaven.com>: quarry_wall, rough_wood, stone_brick_wall_001, large_grey_tiles,
  excavated_soil_wall, red_mud_stones), CC0, made smaller by `scripts/build-textures.js`.
- The dungeons' furniture and dressing, made simpler and smaller by `scripts/build-props.js`
  (each listed in `client/models/assets.json` with whose it is):
  - scanned or made by Poly Haven (<https://polyhaven.com>), CC0: its tables, stools, benches,
    chairs, shelves, cabinet and ladder; barrels, crates, buckets and baskets; goblets, bowls,
    plates, pots, food, vases, candlesticks and candleholders, a lantern; axes, tools, swords, a
    mace, a war hammer and a shield; busts, statues and beasts' heads; a fire pit, boulders,
    mossy rocks, stones, pebbles, logs, roots, stumps, branches and bark; a rat;
  - from OpenGameArt (<https://opengameart.org>), CC0: "Human Skull" by CDmir, and "3D dungeon
    debris: skull and bones" by Paul_Wortmann (after Ouren's bone); and the maces a hero's mace may
    look like: Price's "[W007] Mace", "[W008] Mace" and "[W004] Composite Mace", and Lucian Pavel's
    "CC0 Morning Star";
  - museums' scans, CC0, through Zenodo's mirror (<https://zenodo.org>): the Hunt Museum's
    Ballyscullion Bronze Cauldron and Sheep Skin, the Minneapolis Institute of Art's Sarcophagus
    of Prince Yuan Mi, the Smithsonian's Kneeling Winged Monster and square lidded ritual wine
    container (fangyi), the Archaeological Museum in Kraków's Face urn and a wolf's skull (Virtual
    Małopolska); and "Vertebrate: Ursus spelaeus (PRI 50009)" by Digital Atlas of Ancient Life,
    through Objaverse (<https://huggingface.co/datasets/allenai/objaverse>);
  - from Sketchfab's makers through Zenodo's mirror, CC BY 4.0
    (<https://creativecommons.org/licenses/by/4.0/>), made smaller: "Wooden Cart" by
    filip.hans.nyberg, "Mining cart medieval" by tijerin_art, "Old wooden chest" by Tim0,
    "Medieval weapon rack" by JosueBorghi, "Sæbø / Thurmuth sword" by JohnyNawalony, "Sarcophagus
    of Hunefer" and "Urn (cinerarium)" by The Fitzwilliam Museum, "Etruscan brazier" by
    GlobalDigitalHeritage, "Leponogi Goban Boletus calopus" by Prirodoslovni_muzej_Slovenije, and
    "Some kind of Fungus" by nebulousflynn; and through Objaverse, "Cow Skull" by IsraelK, "Deer
    Skull - Photoscan" by Dmitry Schnein and "sheep skull 3D scan" by Model Thomas (daaanin);
  - bones without pictures, CC BY 4.0, coloured as bone: "Rib Cage_Human Skeleton" (3DPX-016836) by
    My Segmenter on NIH 3D (<https://3d.nih.gov>), and the Human Reference Atlas's male pelvis
    (<https://humanatlas.io>).
- The shops' wares and fittings (docs/GAME.md *A shop*), made simpler and smaller by
  `scripts/build-props.js` as the dungeons' are:
  - from Sketchfab's makers through Objaverse (<https://huggingface.co/datasets/allenai/objaverse>),
    CC BY 4.0 (<https://creativecommons.org/licenses/by/4.0/>): "Arming Sword", "Long Sword",
    "Claymore", "Zweihänder", "Heater Shield", "Quill", "Scroll", "Hour Glass" and "Alembic" by
    FlukierJupiter; "Long Sword Rack", "Barbuta Helmet", "Visored Barbuta Helmet", "Magic Bottle
    01" and "Magic Bottle 02" by Multipainkiller Studio; "Chevalier Sword" by rubenve; "Asset03
    Medieval Grindstone" by Margot D.; "Great Helm" by Ole Gunnar Isager; "Hauberk" by askei;
    "Medieval Open Book 1" by J0Y; "Medieval Book Stack" by GetDeadEntertainment; and "Magic
    crystal ball" by terpsichore;
  - museums' scans, CC0, through Zenodo's mirror: the Virtual Museums of Małopolska's celestial
    globe, pharmaceutical mortar (Wawel Royal Castle) and apothecary albarello (the Museum of
    Pharmacy, Kraków).
- The town's siege engines, a catapult and a ballista, and their wrecks are from Kenney's Castle
  Kit (<https://kenney.nl/assets/castle-kit>), CC0 (`client/models/kenney/License.txt`).
- The treasure chest (its model and its opening) is from the JMI 3D Toolkit by vidarr101
  (<https://github.com/JustMoreInnovation/foundry-vtt-modules>), MIT license
  (`client/models/jmi/LICENSE`).
- Houses laid out with a facade grammar after Wonka and Müller's split grammars; their jetties,
  timber framing and windows sized after the carpenters' own, and BlendBuildingCreator
  (<https://github.com/plastdrake/BlendBuildingCreator>), studied, not copied.
- Characters: the game's body is CharMorph's Vitruvian
  (<https://github.com/Upliner/CharMorph-Vitruvian>), CC0, its sliders' shapes carried over from
  MakeHuman's. MakeHuman's body, its shapes, skeleton and skin weights, the texture masks and the
  walk and zombie walk motion capture clips are from MakeHuman
  (<https://github.com/makehumancommunity>), CC0. Gait data from the normal datasets bundled with
  pyCGM2 (<https://github.com/pyCGM2/pyCGM2>).
  The character lab's idle, walk, run, sword attack and death clips are Quaternius's Universal
  Animation Library as packed by Mesh2Motion (<https://github.com/Mesh2Motion/mesh2motion-app>),
  CC0 (`client/characters/animations/mesh2motion.glb`, made by `npm run build:clips`).
- The Blender pipeline's test models and animations are Mesh2Motion's source art
  (<https://github.com/Mesh2Motion/mesh2motion-assets>), CC0
  (`utilities/blenderpipeline/examples/mesh2motion/LICENSE`). The pipeline runs Blender (as a
  tool; none of it is part of the game), glTF-Transform and meshoptimizer (MIT licenses) and the
  Khronos glTF Validator (Apache 2.0).
- Town layouts after Watabou's Medieval Fantasy City Generator
  (<https://github.com/watabou/TownGeneratorOS>); castle pieces after Castle Builder by Jon
  Rubashkin (<https://github.com/JonRubashkin/Castle-Builder>).
- Music's instruments: recordings from the Versilian Community Sample Library by Versilian
  Studios (<https://github.com/sgossner/VCSL>), CC0, trimmed and made into MP3s by
  `scripts/build-music.js` (with its SFZ files from <https://github.com/smpldsnds/sgossner-vcsl>);
  the French horns, the cellos (bowed and plucked), the violins, the tenor trombones and the
  flute from their VS Chamber Orchestra: Community Edition
  (<https://github.com/sgossner/VSCO-2-CE>), CC0.
  The tavern's lute is FreePats' Spanish classical guitar
  (<https://github.com/freepats/spanish-classical-guitar>), CC0.
- Footsteps: recordings by Nox_Sound on Freesound (<https://freesound.org/people/Nox_Sound/>),
  CC0, cut into single footfalls and made into MP3s by `scripts/build-sounds.js`.
- The weapons', armour's and bodies' sounds: recordings, all CC0, by Still North Media (Ben
  Jaszczak and Brian Nelson: their medieval weapon libraries on OpenGameArt), Jan Schupke (his
  Fantasy Weapons and Apparel library on OpenGameArt), Kenney (Impact Sounds,
  <https://kenney.nl>), and on Freesound by Nox_Sound, Vrymaa, Kinoton, JoeDinesSound,
  Nightflame, kermite607, qubodup, eveninx and fabian13cz; cut, layered and made into MP3s by
  `scripts/build-sounds.js` (each sound's sources and their pages in
  `client/js/audio/recorded.js`, and in the sound studio).
- The spells' sounds: recordings, CC0, from the Versilian Community Sample Library's percussion
  (Versilian Studios, <https://github.com/sgossner/VCSL>), lentikula's Basic Spell Impacts
  (<https://lentikula.itch.io/freecc0-basic-spell-impacts-sfx>), rubberduck's and Jan
  Schupke's packs on OpenGameArt, and on Freesound by Nox_Sound, AlanCat, bassimat, betchkal,
  DaniloSFX, DarkShroom, ecfike, follytowers, geoneo0, hnhnh, hollandm, inoshirodesign, JoseDu,
  joseph.larralde, kev_durr, kingsrow, NahuelMartinez, PostProdDog, radwoc, Renjility,
  rucisko, TheLittleCrow, timbreknight, vero.marengere and wubitog; and the National Park
  Service's Yellowstone sound library (public domain); cut, layered and made into MP3s by
  `scripts/build-sounds.js`.
- The creatures' sounds: recordings, CC0 or public domain, from the National Park Service
  (Yellowstone's sound library, some by Dan Bergum and Jennifer Jerrett, and its Sound Gallery:
  wolves, grizzlies, bison, a pig frog), the U.S. Fish and Wildlife Service's
  bear growls (via AntumDeluge on OpenGameArt), OpenGameArt's packs by qubodup, AntumDeluge,
  artisticdude and rubberduck (and, for the Kaiju's, by Darsycho, pauliuw, Joth, bretbernhoft,
  faxcorp, jwiese and rubberduck), and on Freesound by 2create, ale-batec, aphexx_, betchkal,
  Breviceps, coelhoigor, csaszi, D.jones, elynch0901, felix.blume, florianreichelt, Garuda1982,
  geoneo0, GJ55GB, Halgrimm, hnhnh, JesterWhoo, jmdh, Kinoton, Kodack, Lashim, leonelmail,
  MrFossy, myfreesoundaccount1998, nicotep, Nox_Sound, ozymandias37, qubodup, rubberduck9999,
  Sadiquecat, samararaine, schreibsel, sinewave1kHz, SirBedlam, SnowFightStudios, SpliceSound,
  Soundscape_Leuphana, spookymodem, TheKingOfGeeks360, tonsil5, topklang, TRP, unfa,
  Wigglesworth and Zabuhailo; cut, layered, slowed or sped and made into MP3s by
  `scripts/build-sounds.js`.
- The ambience's sounds: recordings, CC0 or public domain, from the National Park Service
  (Yellowstone's dawn chorus by Jennifer Jerrett, boreal chorus frogs by Neal Herbert, the Dragon's
  Mouth spring by David Restivo), the Versilian Community Sample Library's anvil (Versilian
  Studios), and on Freesound by 3bagbrew, Auxide_Audio, bruno.auzet, bushtobazaar, Canardo55,
  composingatnight, Denis Chapon, dontwanttobehere, evsecrets, felix.blume, Fission9,
  florianreichelt, Gerent, jmbphilmes, keweldog, Kinoton, kyles, LampEight, launemax, ldezem,
  lonemonk, Mystikuum, NachtmahrTV, noisymichael, Nox_Sound, ondondvo, rabban625, richwise,
  Sacha.Julien, scholzn, ScouseMouseJB, Selector, Setuniman, sidequesting, SKrafft, TRP, VMan533,
  Yuval and zembacraftworks; cut and made into MP3s by `scripts/build-sounds.js`.
- The sounds of the player's things in hand, the interface and the cues: recordings, CC0, from Jan
  Schupke's Fantasy Accessory and Fantasy Weapons and Apparel libraries, artisticdude's RPG Sound
  Pack and rubberduck's 80 CC0 RPG SFX on OpenGameArt, Kenney's (RPG Audio, Impact Sounds, Casino
  Audio, <https://kenney.nl>), the Versilian Community Sample Library's hand chimes, folk harp,
  glockenspiel, Nepalese hand bells and woodblock (Versilian Studios), and on Freesound by
  Breviceps, Canakinsound, j1987, SpaceJoe, spookymodem, The_Frisbee_of_Peace, vintage2005 and
  Vrymaa; cut, layered (the cues' notes tuned a semitone or two) and made into MP3s by
  `scripts/build-sounds.js`.
- The tavern's lettering: UnifrakturMaguntia by j. 'mach' wust (after Peter Wiegel), SIL Open
  Font License 1.1
  (`client/fonts/UnifrakturMaguntia-OFL.txt`).
- The crest's lettering: Cinzel Decorative by Natanael Gama, SIL Open Font License 1.1, with the
  Reserved Font Name "Cinzel" (`client/fonts/CinzelDecorative-OFL.txt`), its Bold as he made it,
  unchanged.
- 3D engine: [Three.js](https://threejs.org) (MIT license, in `client/vendor/three-r186/LICENSE`).
- Meshes simplified for characters seen from afar, and models read that were compressed for the
  game: [meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine, its simplifier
  (`client/vendor/meshoptimizer-1.3.0/`) and its decoder (Three.js's copy,
  `client/vendor/three-r186/addons/libs/`), MIT license (`LICENSE.md` and
  `meshopt_decoder.LICENSE.md` there).
- KTX2 textures (kept compressed on the GPU) read with Three.js's KTX2Loader and the
  [Basis Universal](https://github.com/BinomialLLC/basis_universal) transcoder by Binomial LLC
  (Apache License 2.0, with its notice: `LICENSE` and `NOTICE.md` in
  `client/vendor/three-r186/addons/libs/basis/`), [KTX-Parse](https://github.com/donmccurdy/KTX-Parse)
  and [zstddec](https://github.com/donmccurdy/zstddec) by Don McCurdy (MIT license; zstddec's
  WebAssembly is Zstandard's decoder, BSD license: `ktx-parse.LICENSE` and `zstddec.LICENSE` in
  `client/vendor/three-r186/addons/libs/`).
- Navigation meshes: [Recast and Detour](https://github.com/recastnavigation/recastnavigation) by
  Mikko Mononen (zlib license) as built by
  [recast-navigation-js](https://github.com/isaac-mason/recast-navigation-js) by Isaac Mason (MIT
  license), in `client/vendor/recast-navigation-0.44.0/` with both licences (its WebAssembly's
  memory made to start with 16 MB, not 64: noted there).

This repository began as a modernization of Last Colony, the real-time strategy game from
[*Pro HTML5 Games*](https://www.apress.com/9781484229095) by Aditya Ravi Shankar. Pellagos has
replaced it, and none of the book's code, images or sounds is in the repository now. The book's
game is in the git history before `aec39bc0` (24 September 2026), and
[docs/MODERNIZATION.md](docs/MODERNIZATION.md) describes it; that history's code and assets are
under the book's own license, reproduced there
([The book's licence](docs/MODERNIZATION.md#the-books-licence)), not `LICENSE`.

## Devlog

> **History.** This log began in 2022, while the repository was a port of the book's code. The
> book's code and assets are no longer in the repository (see above); the first lines below are
> about that time.

Working through the book Pro HTML5 Games, with all code and assets from the supporting materials.
This application will be neither good nor bug free so YMMV.

- 1/28/2022 Currently at listing 6-15
- 2/1/2022 Up to listing 6-19
- 2/15/2022 AM - Through end of chapter 6
- 2/15/2022 PM - Listing 7-3
- 2/22/2022 AM - Listing 7-6
- 2/28/2022 AM - Up to Listing 7-8
- 3/7/2022 PM - Listing 7-9
- 3/8/2022 PM - Working on Listing 7-10 up to processActions
- 5/3/2023 PM - Working to get back in the saddle
- 5/5/2023 AM - Got Github linked back up. Installed Copilot. Getting back to correct spot in code
- 6/19/2023 PM - Trying to enable new laptop
- 7/2/2025 AM - Since I'm never going to put in the direct work, using this project to learn about setting up Agentic AI. We'll see what that can do.
- 9/23/2026 - Replaced the partial first-edition code with a modernized version of the complete game from the 2nd edition's Chapter 13 (see docs/MODERNIZATION.md).
- 9/25/2026 - Replaced the strategy game with Pellagos: one character, made by the player, against an orc, in a town in real-time 3D (see docs/GAME.md).
