# How Pellagos works

Pellagos is one character, made by the player, in a market town set in a world 8 kilometres
square, all of it on 1-metre squares, against an orc that patrols the fields. Everything is drawn in real-time 3D with Three.js, sized
so that people and buildings look right beside each other, and made to run on phones.

The code is in three layers, each only using the ones below it:

- **The rules** (`client/js/core`): the world, the battle, the weapons. Plain JavaScript with
  seeded random numbers and no DOM or Three.js, so it runs the same everywhere and is tested in
  Node. The world's **host** (`core/host.js`) is the one authority over it: the game only shows
  it, and sends what its player does as commands, so other players can later hop in and out
  (see [WAR.md](WAR.md), *Hop in, hop out*).
- **The drawing** (`client/js/world`, `client/js/characters`): the 3D view, the town, the ground,
  the characters, their animations and the effects.
- **The page** (`client/js/app`, `client/js/main.js`): the loading screen, the title, making a
  character, the game's controls and heads-up display, saving, debug mode.

## The world (core/overworld.js, core/world.js)

`buildWorld({ seed, race })` makes the world from one seed, so a saved character always comes
back to the same world:

- **Its plan** (`worldplan/`, [WORLD.md](WORLD.md)): the land, the peoples, their settlements,
  roads, rivers, sites and camps.
- **The town**, `generateWorld`'s (below), set into the world where a player of their people
  starts (their town nearest their capital: humans, for now), with everything in it (the spawns,
  the orc's patrol, the tavern, the links' ends) moved to its place. The world's `origin` is the
  town's corner, `[x, y]`; `stamp` is where the town is and its own squares; `home` is the town as
  it was made, on its own. The town's main streets head out the ways the plan's roads leave it.
- **The world outside** (`Overworld`, the `town` map): all of it, on 1-metre squares, made a
  chunk 64 metres square at a time from the plan as it's needed, the town's squares in the chunks
  it's in, and its streets carrying on as the plan's roads (see WORLD.md, *The world in chunks*).
  The roads keep to an easy grade, cut into the land and built up over it, climbing what's too
  steep for them in hairpins; and foot paths lead off them up into the hills and mountains, to
  the caves, ruins, shrines, standing stones, ruined castles and lairs there, zigzagging up the
  steepest slopes and climbing the steepest of them in mossy old stone steps (`core/trails.js`,
  `art/kits/steps.js`). Each people's castle and high places stand on a rise, on a
  mound; their pools lie in hollows; and the enemies' camps are pitched on level ground, not on
  a mountain's side (`core/terrain/flats.js`).
- **Every other settlement** (`core/settlements.js`: the plan's capitals, cities, towns,
  villages, hamlets and farmsteads), laid out by `layoutTown` from its own seed the first time
  the world within a chunk of it is made, and set into the chunks it's in as the town is, the
  plan's roads carried on to its streets' ends.
- **The sites no people keeps** (`core/setpieces/neutral.js`, built by `art/kits/neutral.js` and
  the castle kit's `RUINED`): the ruins of old halls, caves, shrines, rings of standing stones,
  ruined castles, the drake's lair, the Dreadthorns' lairs, the broken watchtowers no one mans, and the old graveyard
  outside each people's start town. Old and weathered,
  as the Elden Ring's are; the peoples' own towns, castles and farms are kept up and lived in.
  - **Laid out** from the site's seed, the same everywhere: its parts, what of it stands in the
    way (only that blocks; the rest is open ground) and its heart, open ground in its middle,
    where a lair's master stands (`Sites.heartOf`).
  - **Standing stones:** 7 to 11 whole stones of the land's rock round a flat altar stone, some
    leaning, some fallen. **Shrine:** a stepped plinth with a weathered figure (robed, an obelisk
    or a pair of hands), braziers burning either side, a curved wall behind. **Cave:** cut into a
    hillside where there's one near (`sites.js` `HILLSIDE`: the land rising 6 to 14 m across it),
    facing down the hill: a floor dug level into the hill in front of a face of rock, the hill
    going on over the face's broken brow and the rock under it; in the face, a dolmen doorway
    (two rough stones leaning in, one laid across) round the black of the way in; torches either
    side. Where the land's flat, a pit sunk 3.2 m into the ground instead, lined with old stone
    crumbling at its rim, steps down its front to a dark doorway. **Ruins:** an old hall's walls
    broken off along their tops, a door and a breach, column stumps, some fallen, heaps of fallen
    stone; against its back wall in the middle, a gabled stair-house of its stone, a round-arched
    door in its front onto the dark of the stair going down to its crypt, a skull set over it, ivy
    hanging over it (`RUINS.crypt`). **Ruined castle:** the humans' castle as it's laid out, left to ruin: its walls and
    towers crumbled (below), its keep open to the sky with joists still across it, its gatehouse's
    bridge fallen, its houses heaps of stone and charred timbers; old barrels, crates and a cart
    left by its walls. **Drake's lair:** a hollow dug into a mountainside, a great dark doorway
    in the face at its back, ridges of dark rock coming down either side, bones. **A Dreadthorn's
    lair:** the same, greater (its doorway 11 metres wide and 9 high, its face higher, more bones),
    dug into a steeper mountainside if it must (`HILLSIDE`'s `always`). **Broken
    watchtower:** its walls broken off at different heights round its top.
  - **Graveyard** (`GRAVEYARD`, laid out as old churchyards are; the research behind it, from
    what's written about English and Scottish churchyards, is summed up in the constants'
    comments): 24 by 20 m, walled round in dry field stone 0.9 to 1.4 m high, narrowing as it
    rises (16% of its thickness a metre: `GRAVE.batter`), a stretch of a side fallen now and
    then; its way in between two capped stone piers, its iron gates hanging open, fallen, or
    gone; a flagstone path up its middle to a chest tomb, or seldom (one yard in twelve: a few
    hundred stand in all of Britain's twenty thousand churchyards) a family's mausoleum (a stone
    house on two steps, pilasters at its front corners, a gabled roof with its pediment over the
    door or a pyramid of slates, a name panel over its iron door, the door ajar now and then);
    two to four chest or table tombs beside the path, their lids shoved askew or cracked across,
    the dark showing; seldom an obelisk, and a grave railed round in iron on a stone kerb now and
    then; a yew by the gate, on the path's west side.
    - **The graves** run east and west as the world lies, whichever way the yard's turned to its
      road, the headstone at the west end. They're in rows, close as an old yard's are (2.7 m
      apart along them, under a metre side by side: about sixty in a yard), but each set off its
      place and turned a little, a few plots left empty. The north side (the side no one wanted)
      is as full, but fewer of its graves have a stone: that no one was buried there is a myth.
    - **Headstones** at under half the graves (about thirty in a yard, a quarter of the north
      side's), the rest unmarked mounds, as most of an old yard's are: round-headed, segmental,
      shouldered, pointed, flat, or a cross (some ring-headed), 0.55 to 1.3 m high (the taller
      the rarer), set in the ground a third of their whole length, of the land's stone (the
      humans' grey limestone, buff sandstone, grey granite). Seven in ten face west, two east,
      one the path. Nearly half lean over the grave as the coffin under it gives way and the
      ground sinks (back from their faces, for those facing west); a quarter are sunk; a few
      have fallen (face up or down), or snapped off with their tops lying beside. A footstone at
      a quarter of the marked graves' feet. Weathered, with what grows on its stone (`LICHENS`):
      limestone's orange lichens most on its west faces and tops, where the weather and the birds
      come; sandstone's grey-green all over; granite's grey crusts and yellow-green map lichen,
      sparser; and green algae on every stone's east and north faces.
    - **Over each grave:** a low mound gone to grass, a mound of earth freshly turned, nothing
      (sunk level), or the grave broken open where its dead have risen: a dark hole, the earth
      dug out of it heaped lumpily on one side, clods rolled off, the broken boards of the
      coffin about.
    - **What's in the way:** its walls and piers, the tombs, the mausoleum, the obelisk, the
      yew's trunk, each headstone and footstone, and a railed or opened grave whole; the mounds
      and the path are walked over. The yew is planted as the land's trees are (`Sites.treesIn`,
      a spruce for now).
  - **Crumbled, not cut** (`art/kits/decay.js`): built as it stood, then only what's left made.
    A wall's broken top is jagged at the size of a stone: sloping where stones fell one by one,
    stepping a course where a row held, dropping in a V where a breach fell, lowest where slow
    noise along it says most went. A tower's rim crumbles the same way round. What fell lies in
    lumpy heaps against the foot, about a third as high as what fell, blocks tumbled down them;
    a loose stone or two left perched on top.
  - **Old stone** (terrain plan M7b-3a; `painters.js OLD_STONE`, the `coursed` painter, MATERIALS'
    `old`; `atlas.js AGED`): the ruins' walls are built of their people's stone gone old (the
    humans' and the wild's dark green-grey, the elves' pale, the dark elves' black, the lizard
    folk's lime), laid in random courses 20 to 60 cm high, each block one to three times as long
    as its course is high, its own shade, greener or browner, darker towards its foot, its upper
    edge catching the light, flecked with lichen, its corners chipped; the mortar between is near
    black and sunk deep, so the relief shadows it. A copy covers 4.2 m, so the courses don't
    repeat along a wall's height. Where a wall's broken, along its broken top and at a breach's
    ends, it shows the rubble core its faces were filled with (`rubble-old`; `decay.js`
    `crumbledWall`'s and `crumbledRing`'s `core`), and what fell lies in heaps of the same. Where
    it's drawn, the old stone weathers (the atlas's shader, for its layers alone, so the peoples'
    kept-up towns and castles never do): moss on what faces up, in patches about a metre and a
    half across, a little on what faces north, and near to (within 70 m) in the joints between its
    blocks; dark streaks down its faces. No new draws, programs or triangles: a few dozen
    operations a pixel of old stone.
  - **As they were built** (terrain plan M7b-3b; `decay.js` `crumbledWall`'s `openings`,
    `archOf`, `stringCourse`, `buttress`): tall pointed windows through the walls, their jambs,
    sills and heads the wall's whole depth; where the broken top has fallen below a window's
    head it's open above, its jambs standing as high as the wall beside them, so a window the
    wall broke through is a notch. Bands of stone (string courses) run proud of the faces, lit
    along their tops, broken where a window crosses them and gone where the wall's fallen
    below them; stepped buttresses stand out from the faces. An old hall's walls (`HALL`,
    `hallWindows`) have lancets 0.6 m wide every 3 m or so where they still stand above their
    sills, a base course and a course under the sills, and buttresses on their outer faces near
    their ends and between their windows. A ruined keep (`castle.js KEEP_RUIN`, `keepWindows`)
    has two rows of lancets 1.4 m wide, one over another, at 0.3 and 0.62 of its
    height, where its walls still stand, and a course under each row on its outer faces.
  - **Ivy** (terrain plan M7b-3c; `art/kits/ivy.js`): hanging in curtains from the old walls'
    broken tops, 1.5 to 4.5 m across, about one every 5 m along a face (fewer on a hall's inner
    face), round the towers and the watchtower too: draped over the top's edge,
    down the face in a mass of dark leaves standing a little proud of it (proud of the keep's
    courses too), shorter at its sides, its foot ragged where its strands hang on, as far as
    0.3 to 0.85 of the wall below it, never more than 7 m. Never over a window, a slit, a
    doorway or a buttress, nor on a wall less than 1.2 m high. Cards of leaves cut out of their
    picture, drawn as the hedges' sprigs are (the same program), all of a chunk's ivy one draw,
    casting no shadow. The peoples' kept walls have no curtains: only, now and then, a patch
    climbing a cottage's bare wall from its foot (*Houses*, below).
  - **Left behind** (`art/kits/leftovers.js`): grey, weathered and charred beams, snapped off or
    fallen, posts standing where halls stood; barrels whole, tipped over or burst (their staves
    splayed, a hoop in the grass); crates, some broken open; a cart left on one wheel.
  - **Lying with the land:** each part stands where it is and reaches 1.4 m into the ground, so
    nothing floats where the land falls away; on the flattest ground within 48 m of the plan's
    spot (a cave or the lair on the hillside nearest the slope it wants). Levelled only where it
    must be: a ruined castle's courtyard, a cave's dug floor or pit. Moss on what faces up, dark
    at the foot.
  - **Its trail comes to its front** (WORLD.md, *Trails*).
- **Each people's works** (`core/setpieces/works.js` `layoutWorks`, laid out and set down as the
  sites no people keeps are; built by `art/kits/works.js` in each people's own timber, roofing
  and stone, `WORKS_STUFF`; docs/WAR.md, *The works*). Worked as such places were before there
  were engines to do it, and kept up: fresh timber and fresh-cut stone, the dirt of work at
  their feet. Each has its yard open at its front, where its wagons are loaded, four posts for its
  guards and a round for the rest to walk.
  - **A lumber mill** (`MILL`), 36 by 32 m: a clearing in the woods, the trees standing round it
    at its back and down its sides (real trees, of the woods' kinds or the people's own, blocking
    as the land's do), its front open, the stumps of those felled between. A saw shed in the
    middle at the back: an open roof on posts over two tall trestles, a log along them and a
    long two-man saw standing in its cut, a plank sawn off leaning on a trestle, sawdust under
    it, as a pit saw's worked. The logs dragged in, piled on their skids, staked; the planks
    sawn from them stacked to dry, sticks between their courses. The woodcutters' lodge of
    boards, its door to the yard, a bench by it, its stone chimney smoking, its firewood stacked
    along its back; a chopping block, an axe in it; a heap of sawdust; and a charcoal clamp, a
    mound of earth and turf sooty at its crown, smoke seeping from its top and its vents, billets
    waiting by it.
  - **A mine** (`MINE`), 32 by 32 m: a hole in the ground. A pit sunk 3.6 m into it (a pad, as a
    cave's pit is), its floor trodden earth with loose stone about it, a crib of logs holding back
    the foot of its bank at the back, timber steps down its front, a ladder up its back. Over the
    shaft at its middle (a square collar of timbers round its black mouth), a headframe: two
    trestles, a beam across their tops and the wheel on it, the rope from the windlass at its
    front going up over the wheel and down the shaft; the bucket set down by the collar. Its
    spoil heaped round its rim, between the stops of its guards' round. At its front the ore
    heaped, red with iron; a bloomery's clay furnace glowing at its mouth, smoke from its top,
    its bellows beside it, under a roof on posts, its slag tipped by it; charcoal heaped for it;
    a tool shed, open at its front, the picks and shovels leaning in it; a wheelbarrow.
  - **A quarry** (`QUARRY`), 36 by 32 m: stone round it on three sides. Its faces, at the back
    and down each side, cut back into the rock in two benches, square as the blocks were taken
    from them a course at a time, so their skyline steps along them, the land's turf over their
    tops, the rock behind falling away to the land outside; a block half split from the lower
    bench, the iron wedges in a row along its split. A shear-legs crane leaning out over the back
    face, stayed back to it, a windlass between its feet winding a block up from the floor. Rough
    blocks stacked on its floor; the dressed stone stacked by the masons' lodge, a lean-to over
    their banker with a block on it being dressed and templates leaning on its back wall; their
    chippings heaped; a block on a sledge, rollers laid before it; boulders round its back.
  - **From afar** (`far/shapes.js` `worksShapes`): a quarry's faces, a mine's spoil heaps and
    headframe, the roofs of the sheds. A mill's trees are the land's from afar.
  - **On the maps:** each works' icon, rimmed by who holds it (`mapicons.js`; docs/WAR.md, *The
    works*).
  - **Its convoy's wagons** (`art/kits/wagon.js`; docs/WAR.md, *Convoys on the roads*): an ox in
    each one's shafts (`beasts/looks.js` `ox`: deep and heavy, its head carried low, its horns out
    to the sides and curving up), a yoke across its neck bowed down to the shafts. The wagon
    behind it four-wheeled, of boards in its people's timber, a stake at each corner and two along
    each side; its wheels of felloes and eight spokes, turning as it goes. Laden with what its works
    yields: logs in two courses, a little longer than its bed; blocks squared and dressed, two by
    two, a rough one over them; or iron in bars, laid along and across, with red ore heaped by
    them. Emptied once its goods are in, and going back for more. The model viewer
    (`model-viewer.html?creature=ox&load=stone&people=orc`) shows one.
- **Each people's fortifications** (`art/kits/forts.js` `fortObject`, set down by
  `world/forts3d.js` where the war builds them; docs/WAR.md, *Fortifications*):
  - **a guard tower:** 3.6 m square and 9.5 m high, two rows of loops in each face, its door at
    the back with a torch by it, and its top as its people build it (`FORT_LOOKS`);
  - **a forward garrison:** a 10 m curtain of stone or a palisade of stakes, a turret at each
    corner, its gate at the back, its barracks' roof showing over the wall;
  - **the humans':** Wind Ways' timber forts (a licensed model, `world/forts3d.js` `fortModel`):
    the watchtower, and a palisade 19.4 m square with its walkway, its gate and a watchtower in
    each corner (standing over twenty metres: `core/war/forts.js` `fortSize`); their stand-in a
    tower under a timber gallery and a palisade of stakes;
  - **round it:** the ground cleared, 3 m round its squares (`CLEARING`: no crops, no trees), and
    its people's banner by its door or gate;
  - **seen:** whole within 200 m, from afar as boxes and roofs in its people's colours;
  - **on the maps:** its icon, rimmed by its people (`mapicons.js` `FORT_ICONS`);
  - **the building lab:** `building-lab.html?show=forts` shows every people's.

`generateWorld({ seed, kind, exits })` makes the town:

- **A town** laid out by `setpieces/town.js` (below), in metres, its main streets leaving the
  ways `exits` asks.
- **Fields** round it, with the town's streets carrying on as roads to the edge, and trees dotted
  about (about one for every 70 square metres, kept clear of the roads, the town, the orc's
  patrol and where people start).
- **Squares**: the map is 132 by 132 squares of 1 metre, each blocked or not, with the kind of
  ground on it. A building blocks the squares under it (whose middles are more than 0.3 metres
  inside it, turned as it stands); a prop only the middle half of its footprint (a well or stall
  4 metres across, barrels 2); a tree the four squares round its trunk; so people can walk round
  them. Apart from that, each square says whether it can be seen through (`opaque`): houses, the
  special buildings and trees (in town and in the fields) are taller than anyone's eyes and hide
  what's behind them; props (`SEE_OVER`: a well, barrels, crates, a cart) are in the way but can be
  seen over. Everything that depends on seeing uses it (the battle's `canSee`).
- **Where everyone starts**: the player in the middle of the market place, the orc 3 squares in
  from the north-west corner, and the orc's patrol from there halfway down the map's west side.
- **The tavern** (`tavernOf`), 12 metres square, facing the market place whichever way that is:
  its door, the two squares at it (`front`), the square to come out onto (`outside`), and the way
  up to it cleared (every square in front of the door 2.4 metres wide, out past its front, so
  that it's squares side by side at any angle, not only corner to corner).

### Towns (core/setpieces/town.js)

`layoutTown({ seed, kind, exits })` lays out a settlement the way old towns grew (after
Watabou's Medieval Fantasy City Generator, written afresh at the game's scale), in metres, x
east and y south. See any at `town-map.html?seed=5&kind=town` (`SETTLEMENT_KINDS`):

| Kind | Radius (m) | Rings of lanes | Landmarks round the market (or green) |
| --- | --- | --- | --- |
| Farmstead | 13 | | None: a farmhouse, its barns, stable and sheds round a yard |
| Hamlet | 17 | | A tavern, on a green |
| Village | 30 | | A tavern, a church, a smithy and an adventurers' guild; sometimes a windmill |
| Town | 48 | 1 | The same, and half the time a second tavern; a town hall |
| City | 84 | 3 | The same, a market hall and a second tavern; often a third tavern and a second smithy; a town hall |
| Capital | 112 | 4 | The same, a market hall, three taverns (often four) and two smithies; the keep |

A farmstead's or hamlet's streets are earth, not cobbled; a farmstead's yard is beaten earth and
a hamlet's middle is a green. Its houses have one storey, or two now and then.

- **A market place** near the middle: a polygon of five to seven corners, 10 to 13 metres out
  (in a town), cobbled.
- **Main streets** (4.4 metres wide) from it to where the roads leave (`exits`: the ways the
  world's roads go; ways closer than 50 degrees made one; three or four round if none are
  given), bending as they go (their heading wandering smoothly up to 26 degrees either way of the
  way out), cobbled in the middle of town and earth further out.
- **Lanes** (3 metres) curving round between neighbouring main streets, a ring of them (a city
  three), wandering in and out, and alleys off them.
- **Houses** along both sides of every street and round the market, one lot after another, 6 to
  10 metres across and 8 to 12 deep, each turned to face its street where it stands (so they
  stand at every angle as the streets bend), 0.4 metres back from it (up to 2 metres more where
  the street bends towards its corners), wall to wall with their neighbours or nearly, a yard
  behind most (with a vegetable bed, a tree, or barrels, crates, sacks or a cart by the back
  wall; fenced, gone into by its gateway, its bed planted and washing hung out: below). Fewer
  lots are built on towards the edge, and none past it (the edge wanders).
- **Back buildings** (outhouses, workshops, barns: 4.5 to 7.5 metres) filling the blocks behind
  the houses, each lined up with the street nearest it and facing it, a narrow way between them.
- **How the humans' houses are built**: a town's, a city's or a capital's timber, brick and
  cottage houses, on the streets and behind them, of a bought kit of half-timbered pieces
  (Meshsmith Foundry's: docs/LICENSED_MODELS.md, *The house kit*), its frames, plaster or brick,
  windows and doors on its own 2 metre grid, the gables row on row and the roofs' tiles on the
  line their rafters rise along; on some fronts a gable of their own rising through the roof,
  dormers on some roofs, and behind some houses a wing (or behind a gable-fronted one, a lower
  range against its back gable). Their
  stone houses, and every village's, hamlet's and farmstead's, are the game's own (kits/house.js),
  as they all are without the licensed models. About a quarter of the rest are the game's own
  too, mixed in so no street is all the kit's: none round the market, few on the main streets,
  more down the lanes and out behind (kithouse.js `KIT_MIX`: each house's own draw from its seed,
  the same every time). A town's, a city's and a capital's roofs are all tiled: a cottage's or a
  barn's thatch is clay or slate there, and only a village's are thatched.
- **Landmarks**: the tavern, church, smithy and guild (and in a city, the market hall) facing
  the market, slid along its edge if need be but never round its corner (or, failing that,
  facing a main street near it); a well and stalls on it, clear of where the main streets leave;
  a windmill out at the edge, by a main street. A layout that can't place the four that can be
  entered (tavern, church, smithy, guild) is laid out again. Each has an `id` of its
  own in the layout (`tavern-1`) and a seed.
- **Where it's ruled from**: in a town or a city, a town hall; in a capital, the keep. Once all
  else is laid out, the biggest house within six tenths of the radius of the market (the nearest,
  of two as big) is made over into it, keeping its style and storeys (two at least), so nothing
  else in the layout moves. It can be entered too (`ENTERED` has them all).
- **Where its garrison's quartered** (docs/WAR.md M16): in a village, a town, a city or a
  capital, a barracks (a village's guardhouse: `barracks`), made over in the same way from the
  biggest house on a street out towards its edge, on dry land (failing that, as near to it as
  there is). It can be entered. A tavern has its name, sign and storeys, and what's
  upstairs (`core/lore/taverns.js`: below); a church its patron, one of the Six
  (`core/lore/gods.js`: below), and its grade and build (`churchOf`: a village's parish church,
  a town's church, Romanesque or Gothic by its seed, a city's minster; taking nothing from the
  layout's random, so the layout's the same).
- **Its shops** (docs/WAR.md *Shops*): in a town, a city or a capital (those with a church, an
  adventurers' guild, a blacksmith and a seat: `keepsShops`), a swordsmith's, an armorer's, an
  occult scriptorium and an alchemist's (`SPECIALISTS`); and in each of three villages, towns or
  cities of each people, chosen with the world (worldplan/settle.js, the place's `master`), the
  Master Swordsmith's, the Master Armorer's or the Mystic Emporium (`MASTER_SHOPS`). Each is made
  over in the same way, last, from the house nearest the market whose door opens onto a street
  (on dry land if one can be; failing that, over a lagoon with its doorstep on a walk), so
  nothing else moves for them. They can be entered.
- **Its crafters** (docs/CRAFTING.md *Which settlements keep which*: `craftersOf`, by its kind and
  its seed, from a random of their own): a village one of a bowyer's, a leatherworker's and a
  tailor's; a town two of them; a city two and a jeweller's; a capital all four
  (`CRAFTER_SHOPS`), so a capital keeps every kind of shop there is but the masters'. Each is
  made over as the specialists' are, from the house nearest the market whose door opens onto a
  street, after everything else (the stable too), so every building stands where it did before
  there were any: a world laid out before keeps every building it had, a few of its houses made
  shops. None in a place of `CRAFTER_SPARE` (3) houses or fewer, so none is left with fewer than
  three (a lizard folk's village of two houses), and never laid out again for one. They can be entered.
- **Trees** dotted about the open ground left.

**Each people's own** (`layoutTown({ ..., people })`, `PEOPLE_TOWNS`): the same builder, laid
out their way, their buildings built by their own kits (below, *Each people's buildings*). The
cat folk's houses stand in lots of their own, with walled compounds out past the town houses; the
orcs' settlements are ring forts, four straight ways crossing at a big market with a ring road
round them, their longhouses on long lots; the lizard folk's houses stand on stilts over a
lagoon, a ragged band of water round the middle over a bed of mud, with plank walks on stilts
along the streets over it (below, *The lizard folk's lagoon*); the elves' ways wind among trees (a tree tried every 45 square metres
of open ground); the dark elves' is an orb web, seven spokes and three rings round a big market,
their houses packed close. None has a windmill: their towns, cities and capitals raise their own
special places instead (up to three, by size). From a size of their own each is walled in their
way, a gatehouse across each main street where it leaves. The cat folk's, orcs' and lizard folk's
markets and main streets are trodden earth, as their roads are, not cobbled; their trees are mostly their own
(`homeTree`: three in five). The humans' layouts are just as they were.

**The lizard folk's lagoon** (`look.water`: from 0.46 to 0.84 of the radius, ragged), laid out to
be walked:
- **Crossed three ways at least:** a lizard folk's settlement has three main streets at least,
  however few roads come in (`WATER_WAYS`: the rest out to its edge in the widest gaps between
  them), so its rings of lanes are laid and the lagoon's crossed on walks from every side. Before,
  a city with one road in had one street, its houses scattered over the water with no way to them.
- **The walks:** each street's straight runs over the water, as wide as the street, a metre onto
  the bank at each end; where a street turns more than 15° over it (`WALK_TURN`), a square of deck
  across the bend fills its outside, so the way round it is as wide as the walk. Each is laid at a
  `layer` of its own (`WALK_LAYERS`): a main street's over a lane's over an alley's, every other run
  of a street's over the next, the squares across the bends under all, so where they overlap one's
  drawn, not both. A street's square over the water that no walk covers (the outside of a gentle
  bend) is blocked, as the rest of the water is.
- **Nothing to be gone to over open water:** no outbuilding behind the houses stands in it, and no
  yard; what's gone into (a tavern, a church, a smithy, a guild, the town hall) and a people's own
  places open onto dry land or a walk (the squares before the middle of their front), and their
  ways in are never cleared over the water (`openEntrances`' `water`, `walks`). Houses on stilts
  stand in it along the walks, as they did.
- **Only where it's two squares across:** a square of it on its own, or a strip a square wide,
  would lie as high as its banks (below), so it's land.

In the world (`core/lagoons.js`), the lagoon's bed is dug down below the town's ground, 0.5 m a
metre out from the nearest dry square, 1.1 m at most (`LAGOON`: never so steep it'd be a cliff); its
water lies 0.25 m below the town's ground (`below`), drawn level out under its banks, as deep as
the bed's below it; the walks' decks are as high as the town's ground (each walk's `level`), on
stilts down into the bed; and a house on stilts over it stands on the bed, its stilts in the water
(`town3d.js grounded`: no stone foundation, as a house on a slope has). Before, the lagoon lay at
the ground's own height: drawn with no depth, it looked like a band of dry mud, the walks lying on
it.

Every piece is a rectangle turned to face some way (`facing`, as characters face): its middle,
its size in plots as the art kits build it, and `footprint(piece)` its corners. A town is 20 to
50 houses, a city 50 to 80, a capital 90 or more, a village 5 to 15, a hamlet or farmstead 3 to
8 buildings.

**Taverns' names** (`core/lore/taverns.js`, `nameTavern`) are made the ways old inns were named,
the name and the picture on the sign going together: The (adjective) (thing) (The Golden Crown,
The Drunken Boar), The (thing) and (thing) (The Rose and Crown, The Fox and Hounds), The
(creature)'s Head, The (number) (things) (The Three Bells, The Seven Stars: the sign shows that
many). What's upstairs goes with the name: rooms to let (an inn), rooms with a courtesan or two,
or a whole house of courtesans, most often named as one (The Velvet Garter, The Silken Sheets).
A one-storey tavern has nothing upstairs. No two taverns in a settlement share a name. The start
town's first tavern is *Wenches and Ale*, as it always was.

**The Six** (`core/lore/gods.js`). In the beginning there was only the Silence, and in it one
ember, the Hearth. Lonely, it broke into six sparks, and each woke as a god:

| God | Title | Of | Sign |
| --- | --- | --- | --- |
| Aurelia | the Dawnmother | Life, health and vigour | A golden sun rising over a green bough |
| Brannoc | the Red Horn | Battle and the hunt | A stag's antlers over a crossed spear and bow |
| Ithriel | the Veiled Star | Magic and the arcane | An eye within a seven-pointed star |
| Morvaine | the Keeper of the Last Gate | Death and what lies after | A lantern hanging from a key |
| Seliane | the Rose of Evening | Love and romance | A red rose twined through two rings |
| Dunmar | Anvilhand | Skills, crafts and trades | A hammer crossed with a chisel over an anvil |

A seventh spark would not wake: the Hollow One, which only wanted, and fed on the others' light.
The Six drove it into the dark under the world, but its hunger seeps out still, and the orcs are
what it made of the first hunters it caught. Each god has a story, a festival and sayings; every
temple is to all six, under one of them as its patron. All the arithmetic is exact (`core/exact.js`:
sines, cosines, arctangents and square roots with + - * / alone), so the same seed gives the same
town in every browser. Laying out a town takes about 20 to 80 ms.

### Maps and links (core/interiors.js)

The world outside (the town in it) is one map; each floor of a building is another, on the same
1-metre squares, and
bigger inside than the building looks from outside (18 by 15 metres in a tavern 12 metres
square), to walk about in easily: two metres and more between the tables, round the hearth,
behind the bar and on the stairs, a hallway three metres wide upstairs, and doorways two wide:
`world.maps` is `{ town, taproom, upstairs }`, each `{ id, width, height, blocked, opaque (what
blocks sight), ground, origin }`. A floor is drawn as a plan, a row of characters for each row
of squares, north at the top:

```
TAPROOM              UPSTAIRS
<SSSSS............   .SSSSS>.W.BBwW.BBw   .  floor           W  wall      T  table
<SSSSS...........K   .SSSSS>.W.BB.W.BB.   D  door            H  hearth    b  bench
.................K   ........W....W....   <  foot of stairs  C  bar       K  barrels
..............C..K   ........Wc...Wc...   >  top of stairs   M  counter   B  bed
....bb...bb...C..K   ........W....W....   S  stairs          w  washstand c  chest
....TT...TT...C..K   ..MMM...WW..WWW..W                      L  chaise    o  side table
HH..bb...bb...C..K   ..................
HH............C..K   ..................
HH............C..K   ..................
HH..bb...bb...C..K   ........WW..WWW..W
....TT...TT...C..K   ........W....W....
....bb...bb......K   ....o...Wc...Wc...
.................K   ........W....W....
..................   ........W.BB.W.BB.
........DD........   .LL.....W.BBwW.BBw
```

The tavern's folk (`tavernFolk`, in `world.folk`): in the taproom, the barkeep behind the bar,
going between it (facing the room) and the barrels (drawing ale); two serving wenches, going
between the front of the bar and the tables, setting tankards down on them; and four patrons on
the benches facing the tables. Upstairs, the madam keeps to her counter, and a courtesan waits
in each of the four bedrooms, just inside its door looking out into the hallway, or by the bed
(listed after everyone else, so everyone else keeps the name they had). Each has a title (what
they are: "Barkeep"), a class (`role`: roles.js, how they pass the time and talk) and a sex, and
a name drawn from the world's seed (`names.js`: a given name for their sex and a byname, such as
"Maud Thatcher", none used twice), so a saved world keeps its people's names.

Walls, hearths and stairs block walking and sight; furniture only walking. Each run of the same
thing is one piece (a table, a bed, a stretch of wall), for the art and the minimap. The maps
are joined by links, `world.links`: the tavern's door (from the town's `front` squares to the
taproom's `D` squares) and its stairs (from `<` to `>`). Each end of a link is `{ map, squares,
arrive, facing }`: the squares that go through it, and where (and which way facing) whoever
comes through it from the other end stands, facing the way they're going, it behind them:
straight in from the door, as far as the floor's clear, up to five steps (`COME_IN`) and no more
than a third of the way across the floor (`comeIn`: four in the taproom, two in a watchtower's
nine metres), facing into the room; a step clear of the foot of the stairs and of their top, on
a floor big enough (`offStairs`), turned from them into the room; and on the square outside the
tavern, facing out the way it does. So the camera behind them looks across the room, and a door
or stairs behind them can't be tapped by mistake (app/doors.js counts a tap on one only looking
towards it: see *Tapping a door or the stairs*), a tap on the ground round the player a step,
not straight back through. (`NET_VERSION` 62: both ends of a game must agree where they come out.)
`routeBetween` finds the links from one map to another (breadth first, looking only at the links
of each map on the way: a list of them by map, made again when links are added).

### Every building's inside (core/insides.js)

Wenches and Ale's floors are made with the town, as above. Every other building that can be gone
into (`ENTERABLE`: taverns, smithies, temples, adventurers' guilds, town halls, keeps, barracks and the shops), in the start town and in
every settlement as it's laid out, is known to the world's `interiors` (`Interiors`, by key:
`${place}:${piece id}`, such as `home:tavern-2`), and its front door is one of the world's links
from the start (`${key}/door`), its inside end still to make (`pending`). Its floors and folk are
made the first time they're wanted (`ensure`, `make`): when the game gets them ready as the
player comes near, or when anyone (the player, or the orc after them) goes through its door. They
join `world.maps` and `world.links` in place (so the battle and the doors see them at once), each
building at a place of its own past the world's edge (from 10.2 km east, 100 metres apart), and
are kept. That place is the building's own by what it is in the world's plan, its slot
(`INSIDE_SLOTS`, `placeSlot`, `siteSlot`): a settlement's building's by its place's number in
the plan and its own among the place's landmarks (48 to a place, 320 places), a site's by its
site's number (1,024 after them), sixty slots to a row. So it's the same whichever buildings
were made before it, in a world made again and in every copy of it, and a game told of a world
by its server can make an inside as its hero goes in, knowing no order
(generated/multiplayer_scaling_plan.md 3-11). It was the next free place in the order buildings
were made, which only a copy that made them all in the host's order could know. A building with
no slot (more to a place than there's room for, or one added with no word of where it is) is
still placed so, after all the slots. `NET_VERSION` 234: two versions would draw an inside in
different places.

- **The door** (`ENTRANCES`, `entranceOf`) is where the art builds it: so far in from the front
  of the lot, so far along it and so wide, for each kind (a tavern's in the middle, 1.8 metres
  in; a church's up its steps; a smithy's off to one side, behind its open front). The squares up
  to it are cleared (`openEntrances`), as the start town's tavern's always were.
- **A tavern's taproom** (`taproomPlan`) is Wenches and Ale's room, 18 by 15 metres, with its
  hearth, bar and barrels, and its tables set out one of five ways (`LAYOUTS`: four, six, two long
  ones, a hall of four long ones, or a few), stairs up along the north wall if there's a floor
  above, and walls of one of five finishes (`FINISHES`: plaster, whitewash, ochre, planks or
  stone). From the tavern's own seed, the same every time.
- **Upstairs**, if it's two storeys, as its name has it (`core/lore/taverns.js`): a madam's house
  (a madam at the counter and four courtesans in the rooms), an inn with a courtesan or two
  (an innkeeper, and one or two), or rooms to let (an innkeeper alone), in rose and velvet or in
  whitewash and wool.
- **Its folk** (`tavernFolkOf`) are worked out from its plan: the barkeep behind the bar and at
  the barrels, one or two serving wenches between the bar and the tables' ends, four to six
  patrons on the benches (the drinker, the alewife, the farmer, the greybeard, a tinker, a
  drover), and upstairs whoever keeps it, and the courtesans. They're named from the building's
  seed, each with an id of their own (`${key}/barkeep`) and a seed for their looks.
- **A smithy** (`smithyRooms`) is a workshop 16 by 12 metres, and is known by its smith once
  they're named ("Oakes's Forge"):

  ```
  RRRRR..FFFF..OOO   F  forge (hearth and hood)   P  bellows      A  anvil
  .......FFFF..OOO   Q  quenching trough          G  grindstone   R  racks
  ......PFFFF.....   X  workbench                 O  charcoal
  ................
  .QQ.............
  .QQ.....A.......
  ................
  ...........G....
  X...............
  X..............R
  X..............R
  X......DD......R
  ```

  Its folk (`smithyFolkOf`): the smith, going from the forge (heating the work: `heat`) to the
  anvil (hammering it: `forge`), to the trough (quenching it: `quench`) and back to the anvil;
  and the apprentice, at the bellows (`pump`) and the grindstone (`crank`).
- **A temple** (`templeRooms`) is a nave 16 by 18 metres, to all of the Six under its patron
  ("the Temple of Aurelia"): the patron's altar on a dais at the north end, their statue behind
  it; a shrine to each of the other five along the walls (`shrinesOf`: in the order they woke),
  and a stand of votive candles; pews either side of the aisle, facing the altar; and a basin of
  water either side of the door:

  ```
  ................   Z  the patron's statue   a  altar    s  shrine
  ......ZZZZ......   v  votive candles        p  pew      f  basin
  ......aaaa......
  ................
  s..............s
  ................
  ..pppp....pppp..
  ................
  s.pppp....pppp.s
  ................
  ..pppp....pppp..
  ................
  s.pppp....pppp.v
  ................
  ..pppp....pppp..
  ................
  f..............f
  .......DD.......
  ```

  Its folk (`templeFolkOf`): the priest (a man or a woman), going between the altar, where they
  bless the pews (`bless`), and the shrines, lighting their candles (`light`); an acolyte, at
  the votive candles and the basins; and two to four worshippers seated in the pews.
- **An adventurers' guild** (`guildRooms`) is a hall 20 by 16 metres ("the Adventurers'
  Guild"), as the guilds of adventure stories have them: the counter across the north end, with
  shelves of ledgers and scrolls on the wall behind it; the quest board along the west wall;
  four tables with benches; the hearth on the east wall, across the room from the board, and the
  guild's portal beside it (*The guild's portals*, below); on the hearth's other side, against the
  wall, the great chest each hero's stash is opened at (*The stash*, below); and barrels either
  side of the door:

  ```
  eeeeeeee............   e  shelves     M  counter   q  quest board
  ....................   T  table       b  bench     H  hearth
  ..MMMMMMMM..........   K  barrels     U  portal    +  the stash's chest
  ....................
  q..................+
  q.....bbb.....bbb..+
  q.....TTT.....TTT..H
  q.....bbb.....bbb..H
  q..................H
  ......bbb.....bbb...
  ......TTT.....TTT...
  ......bbb.....bbb..U
  ...................U
  ...................U
  KK................KK
  .........DD.........
  ```

  Its folk (`guildFolkOf`): the receptionist behind the counter, stamping notices at either end
  of it (`stamp`) and filing them on the shelves behind her (`file`); two adventurers at the
  quest board, reading the notices (`read`), one going up to the counter now and then; and two
  to four more at the tables, drinking to their last job. Each adventurer has a calling
  (warrior, ranger, mage, rogue or cleric: every one before any comes twice), dressed and armed
  as it has them, their weapons sheathed; those at the tables hold tankards instead of their
  swords, staves and hammers. The quest board's notices can't be taken yet.
- **A barracks** (`barracksRooms`) is a long room 18 by 14 metres: the garrison's arms racked along
  the north wall and its barrels beside them, its captain's desk before the shelves of its rolls,
  bunks two high along the walls, the hearth, the mess table and its benches, and strongboxes by
  the door. No folk: its garrison is the host's, of whoever holds the town (`barracksPosts`: its
  captain behind the desk, its guardsmen at their posts; docs/WAR.md M16).
- **A shop** (`shopRooms`, `SHOP_INSIDES`: a specialist's, a crafter's or a master's) is one room 18 by 12
  metres, floorboarded, its door in the middle of the south wall between two windows, the counter
  across it under its cloth with its keeper behind it, a rug up from the door (all but the
  alchemist's), torches on the side walls and either side of the door (beside it, never over
  the doorway), and the rest as its trade has it (`interiors3d.js` `shop`, by its `look`). What
  it sells is set out as makers' models and museums' scans (`shopWares`: `scripts/build-props.js`,
  furnished as a dungeon's are, and only on its counter, tables, benches, lecterns, racks and
  stands, never on the floor in anyone's way):
  - a swordsmith's: racks of blades along the back wall, and down the sides two long sword racks
    each, four blades standing hilt up in each; shelves of sheathed blades; two tables of blades
    laid out on leather (an arming sword, a long sword and a dagger in its sheath; a claymore, a
    sabre and a mace), a sword on the counter; a whetting bench with a dagger and a hammer on it,
    and a grindstone;
  - an armorer's: a wall of painted shields behind the counter, shelves of helms and gauntlets,
    harness on its stands in two rows down the room, a heater or a kite shield leant at the foot
    of each along the walls; fitting benches with a barbute and a mail shirt or a shield on them;
    a great helm and a barbute on the counter;
  - an occult scriptorium: shelves of books and scrolls all round; two copying desks, each an open
    book, a quill, a scroll and a stack of books by a candle and an inkpot; a great book open on
    each lectern; books and an hourglass on the counter; candle stands;
  - an alchemist's: shelves of phials and jars of every colour all round; two worktables, each an
    alembic, a bronze mortar, stoppered flasks and apothecary's jars; casks along the walls; a
    mortar, a jar and a flask on the counter;
  - the Mystic Emporium: shelves of curios, phials, books and skulls; robes of the arcane on
    stands; two tables, a crystal ball on one and a celestial globe on the other, by jewels on
    velvet, an open book, a skull or a candleholder and a flask; an hourglass, books and a flask
    on the counter; candle stands;
  - the Master Swordsmith's and the Master Armorer's as a swordsmith's and an armorer's, under
    velvet and gold: banners either side of the counter; the great swords on a master's tables and
    in its racks (a zweihänder, a knight's sword, claymores), a visored barbute on its counter;
  - a bowyer's (docs/CRAFTING.md *The crafters*): bows hung strung from pegs on boards along the
    back wall and down the sides, their bellies out, staves leant below; shelves of quivers and
    sheaves of shafts; two tables under green wool, two bows laid unstrung on each, staves in the
    rough, a quiver, a hatchet and a basket of fletchings; shaving benches with a saw and a
    mallet; casks of shafts; a basket and a candlestick on the counter;
  - a leatherworker's: hides stretched on their frames and laced to them along the back wall and
    down the sides; shelves of leathers folded, belts coiled and boots; two cutting tables, a
    sheepskin, a board, a mallet, gloves, a belt and a strap on each; a jerkin on a stand; benches
    with a knife and a pot of dye; a tub of tan; a board and a basket on the counter;
  - a tailor's: shelves of bolts of cloth of every colour all round; two dummies wearing gowns or
    cloaks; two cutting tables, a bolt unrolled across each, cloth folded in piles, shears,
    baskets of thread and buttons and a candleholder; candle stands to sew by; a basket, a
    candlestick and a dish of pins on the counter;
  - a jeweller's: shelves of caskets, cups and plate; two cases of rings and stones on velvet, a
    lid of glass propped open behind them, cups and a little ewer on each; benches with a
    candleholder and a bowl of stones; candle stands; a cup and a candleholder on the counter.

  The humans' shops are furnished from a prop kit, Wind Ways' shop furniture (a licensed model,
  `world/propkits.js`; docs/LICENSED_MODELS.md *Prop kits*): the counter its panelled counters end
  to end, the chests by the door its chests and cabinets, a basket on a chest and a lantern on a
  cabinet; and upstairs at an inn, the side table and the chests by the beds. Till it's read, and
  without the licensed models, each is drawn as the game's own.

  Its keeper (`shopFolkOf`) serves from behind the counter and goes to the shelves or racks on the
  back wall now and then; dressed as a smith (the swordsmith, the armorer and the leatherworker),
  an apprentice in a leather apron (the bowyer), an innkeeper in good plain cloth (the tailor and
  the jeweller), an arcanist (the scribe, the Emporium's proprietor), an herbalist (the alchemist)
  or a quartermaster (the masters). The shop's known by its keeper's family name ("Ashdown's
  Blades", "Ashdown's Harness", "Rowe's Apothecary", "Rowe's Bows", "Rowe's Leathers", "Rowe's
  Tailoring", "Rowe's Jewels") or its own ("the Occult Scriptorium", "the Master Swordsmith's",
  "the Mystic Emporium"). They sell what their shop sells (core/progress.js SHOPS, docs/WAR.md
  *Shops*), and talk (core/dialogue.js): of their trade, and of today's special by name and price
  (`{special}`, `{specialPrice}`), or that it's gone; and a crafter's (every one but the
  alchemist's) are asked "What can you make?" (`commissionOf`: docs/CRAFTING.md *The crafters*).
- **A town hall** (`hallRooms`) is a chamber 18 by 14 metres: shelves of the town's rolls along
  the north wall and the reeve's long desk before them, the council table with its benches, the
  notices on the west wall, a hearth on the east, strongboxes, and petitioners' benches by the
  door. Its folk (`hallFolkOf`): the reeve at the desk (stamping, and at the rolls), the clerk
  between the rolls and the notices, and a petitioner or three on the benches, waiting.
- **A keep** (`keepRooms`) is a great hall 22 by 16 metres: two thrones on a dais against the
  north wall, a red carpet from them to the door, pillars down the hall, the council's two
  tables, a hearth in each side wall, the steward's desk and shelves, strongboxes, and the
  armoury's racks of swords, spears and shields. Its folk (`keepFolkOf`): the ruler on the
  throne (crowned; named and titled for their people's ruler by the host, or a governor if the
  keep isn't its holders' seat), the steward, councillors at the tables, and four sentries in
  mail by the thrones and the door. What the officials of both do is in
  [WAR.md](WAR.md) (*The player's people*).

### Townsfolk (core/townsfolk.js)

Every settlement's people are out in its streets about their business, and a castle's in its
wards, once a player comes within 100 m of its edge (`TOWNSFOLK_REACH`); they go home once every
player's 220 m off. How many are out by day goes by the place (`TOWNSFOLK`: a farmstead 2, a hamlet
3, a village 5, a town 8, a city 12, a capital 14, a castle 5); once the torches are lit, a third
of them (`NIGHT_SHARE`, at least one).

**Who.** Each is of a calling (`CALLINGS`), drawn in turn from a shuffle of a mix for the place:
a village's mostly shoppers and field hands, a town's and a city's shoppers, porters, merchants,
sweepers, friars and a few field hands; a castle's servants, grooms and scribes. They're named
and seeded from the place's id and the world's seed (`townsfolkOf`), so the same folk are out
whenever a player comes back, in every copy of the world, and their ids are
`townsfolk:<place>/<n>`. A shopper is a townsman or a townswoman, or in a village a villager; a
friar of another people is their own priest (`PRIESTS`: the elves' moon-priests, the dark elves'
web-priests, the cat folk's sun-priests, the lizard folk's serpent-priests, the orcs' shamans).
What each calling wears below is a human's: each other people's are in their own everyday dress
(characters/dress.js, docs/CHARACTERS.md *Each people's everyday dress*), with their own basket.

| Calling | Wears and carries (characters/folk.js) | Goes to |
| --- | --- | --- |
| Shopper | tunics, kirtles and skirts, an apron, a coif or a hood; a pannier on the back, a basket, or a jug | stalls, tradesmen's houses, the well, houses, the market, the church |
| Porter | a smock or tunic, a hood or coif; a sack or a bundle of firewood on the back | tradesmen's houses, stalls, yards, the ways out, the market |
| Field hand | a smock, a straw hat; a hoe over the shoulder or a hay fork | the ways out (the fields), yards, the well, the market, houses |
| Merchant | good cloth: a jerkin over a dyed tunic, or a velvet bodice and a gown | the market, stalls, the guild, the hall, the tavern, tradesmen's houses |
| Sweeper | a smock and apron, a hood or coif; a broom | the market, stalls, the church, the tavern, the hall, houses |
| Friar | a brown habit (a man's over trousers, a woman's with its skirt), a hood; a walking staff or a ledger | the church, the market, houses, the well |
| Servant (a castle's) | a chemise and kirtle or a shirt, an apron, a coif; a jug, a pannier or firewood | the courtyard, the keep's door, the wards' heart |
| Groom (a castle's) | a jerkin and breeches; a hay fork | the wards' heart, the courtyard |
| Scribe (a castle's) | a tunic (and a jerkin) over trousers, or a gown; a ledger | the keep's door, the courtyard |

**Where.** A settlement's errands are found on its layout (`errandsOf`): its market's middle and
round it, in front of each stall, round its well, in front of its tradesmen's houses and the other
houses, at its church's, tavern's, guild's and hall's doors, a little in from each way out (the
fields beyond), and in its yards. A castle's are its courtyard's squares, a dozen spread through
them, its keep's door and its heart (`wardErrandsOf`). Each is a square someone can be put to
stand on (`roomy`: clear of walls), facing what's there. Each townsperson goes round one errand of
each kind its calling goes to (`order: "alternate"`, battle.js `#routine`: never the same kind
twice running), lingering at each a while (`LINGER`: a few seconds at a way out, up to a quarter
of a minute at the well or a house), so most of the time they're walking. Each comes out at an
errand of theirs no player can see, if there's one. Two or three making for the same errand, or
for the square the player's standing on, stop by whoever's there first rather than in them, and
are there (*The battle*, *Moving*); none of them walks through the player.

**What they do.** Walking, they swing their free arm, what they carry held as it's carried (a
pannier, sack or firewood on the back; a jug as a tankard; a fork, broom or staff upright as a
mage's staff; a ledger open on the palm). Lingering where a player can see them, they're at their
ease a moment (`ROLES.townsfolk`: looking about, stretching the back, a yawn, shifting the weight,
a glance back), the left hand's alone, what's in the right kept there. Tapped, they talk
(`TREES.townsfolk`): busy but glad of a word, of their town, and of the war as it's heard there.
No one fights them; they run from danger (*The battle*, *The folk in danger*), the enemies of
whoever holds their town among it. The host keeps them in its snapshot (`townsfolk`: each place's,
their looks and errands with them; `SNAPSHOT_VERSION` 5).

**Sheltering from the Behemoth** (`SHELTER`, host.js `#sheltering`; WAR.md *The Behemoth of the
Rift*). While the Behemoth of the Rift comes on their town and still stands, the townsfolk run
(3.2 m/s, `battle.reroute` and a routine's `pace`) for the nearest door on any of their place's
townsfolk's rounds (`doorsOf`, `shelterOf`: a house's, a tradesman's, the church's, the tavern's,
the guild's, the hall's, a castle's keep's; not a stall, the well, the market or a way out; nor a
house the Behemoth burnt, till it's built again: `errandsOf` `burnt`, WAR.md *Burnt houses*) and go
in there, the door heard as they do. One standing at a door already goes straight in. One still
on the way after 40 seconds goes in wherever they are. Indoors, they're off the streets but kept
(`indoors`: where they went in, and in the snapshot). Their crier stays out, crying it. Once it's
slain, or gone back the way it came, they come out of the doors they went in by, one every
1.5 seconds, facing away from them, the door heard again, and go about their business; any still
on their way in turn back to it from where they are. In the start towns of four worlds, all of
them were in within eight seconds of its coming.

**Drawn.** A step at a time, as the soldiers and the wild's creatures are (app/game.js
`#nextEnlistee`), but after them, the nearest the player first, and none while a building's being
got ready: only there to be seen about, they keep neither the town's guards waiting to be drawn
nor a tavern's folk waiting on their skins (seed 2's start town: its 6 guards drawn as soon as
before, its 8 townsfolk within a few seconds after).

#### The crier

Every settlement with a square to cry the news in (a village and bigger) has its crier, and every
castle its herald (`CRIERS`: a village crier, a town crier, a castle's herald; none in a hamlet or
a farmstead). He comes out and goes home with his place's townsfolk, but always out, by night as
by day (`crierOf`, id `crier:<place>`, his role `crier`), named and seeded from the place and the
world's seed, as they are.

- **Where**: by the market's middle, facing it (not on it: a new hero first stands there), then by
  its well (a castle's heart, then before its keep's door), a long while at each (`CRYING`: 20 to
  40 seconds in the square, 8 to 16 by the well).
- **Looks**: in his people's livery and its chain of office, as a town's officer is
  (characters/liveries.js `LIVERY.crier`), and a hat of his own (characters/items.js `crierHat`:
  black felt, low and rounded, a crimson band, a long ivory plume over the left ear sweeping back;
  none over a cat's ears). His handbell is by its handle in his right hand, as a jug is carried
  (`handbell`: a turned wooden handle, the brass bell below the fist, its clapper in it).
- **At his ease** (`ROLES.crier`, characters/actions.js): ringing his bell high, rocked back and
  forth (the news's bell heard from where he stands, `newsHeard`), crying the news with his left
  hand raised high and open to whoever's about, looking over the square one way and the other (no
  hand shading his eyes: it would go into his hat's brim), shifting his weight, a glance back.
- **On the minimap**: each crier out is marked with a bell, at the edge the way he is when he's
  further than it shows (app/minimap.js `criers`, as the wild's elites are).
- **Calling out** (core/crying.js `callOf`, app/game.js `#cryOut`): as the player comes within
  25 m of him (`CALLING.near`), out of a talk and a fight, he calls out over his head in a bubble
  (app/hud.js `say`), ringing his bell as he does. He opens with one of his calls for their ear
  (`OPENINGS`: "Oyez! Oyez! Oyez!", "Hear ye! Hear ye!", "Attend! Attend!", "Attend yourselves!",
  "Make way! Make way!", "Good people!", "Heed the word!", "Silence for the scroll!", "Gather
  'round!", "Come all!", "Hark! Hark!", "Hearken, all!", "Give ear, good folk!", "Be it known to
  all!", "Draw near and listen!"), each in turn: every one once before any again, never the same
  twice running. Then, while a hell rift's open in the wilds, that first (app/game.js `riftCry`:
  which way it is from him and how far, docs/WILDS.md *Hell rifts*); else the latest of the war's
  news they've yet to hear from a crier. He never cries the same news to them again within
  three minutes (`CALLING.again`), nor calls more often than every 45 to 60 seconds; with no news
  to cry, one of the town's own cries (`CRIES`: something lost or found, a bylaw, the market; by
  night, the hour and the watch), each once before any again. A bubble's shown as long as its
  words take to read (`bubbleSeconds`: 2.5 to 6 seconds), two short lines at most.
- **His bell from afar** (`BELL`): while there's news the player's yet to hear, his bell is rung
  from where he stands, heard up to 160 m off, no oftener than every three minutes, to bring them to
  him; and how much of it there is shows on the compass (the minimap folded into it: a badge, as
  the party's unread messages are).
- **Far news is his** (app/game.js `NEWS_NEAR`): the war's outcomes far from the player, even
  their own people's, are no longer told in a message box but left for a crier to cry, who cries
  their own people's news wherever it happened (news.js `newsSince`'s `realm`): a town taken, a
  works seized or cleared, a camp stormed or held, an army routed, a convoy fallen on, a supply
  wagon taken, their army's supplies not getting through. Near them (300 m, or as near as each was
  told before), still told there and then; and what calls on them to act now is still a box,
  wherever it is: a palisade being hacked or breached, a barracks cleared, a last stand at a keep.
- **Talked to** (`TREES.crier`, app/game.js `#crierOf`): the war's news since the player last
  listened to any crier (docs/WAR.md *The crier*). How much there is, then three pieces of it at
  a time (`CRY.page`), oldest first, as long as the player wants to hear more. Where they've heard
  to is kept with what they've talked of (their talk memory's `news`), so another crier goes on
  where the last left off. Never having listened, they hear the latest five (`CRY.first`); away so
  long the war's log has gone on past them, he says so. And what's said of the country round
  about (*Rumours of places*); and among the town's own cries, that he'll tell it, if asked.

#### Rumours of places

A town's crier tells, if asked, what's said of the places round it the player's still to find
(core/rumours.js; `TREES.crier`'s `hearsay`; app/game.js `#hearsayOf`): "Livestock keeps going
missing south-east of town, out by old Kemp's farm at Keldale. Someone swears they saw a bug as big
as a wagon!"

- **Which places** (`rumouredOf`): the places worth finding out in the world: its dungeons (the
  ants' nests, the caves, the outlaws' hideouts, the old tombs; not the hells, whose cults' word is
  their own: docs/DUNGEONS.md *Word of it*); its ruins, ruined castles, caves, the drake's and the
  Dreadthorns' lairs, the werewolf's den, the Tower of Sar Mordal ("There's a green light in the
  sky at night north of town, over the old tower. Things came through his door and killed his
  wife. He went in after them, and he never came back."), its shrines and standing stones, its
  watchtowers out in the wild; and the wild's camps (bandits, wolves, goblins, giant spiders, the restless dead,
  trolls, raiders, cultists). The nearest to the town first, within 2 km of it (`RUMOURS.reach`),
  and only those the player hasn't found and hasn't heard of (`rumoursNear`).
- **Found** (core/explored.js `knows`): the one rule for it, the maps' own: the player's been in
  the chunk it's in, or one of the eight round it (`sighted`), or they've seen it from high ground
  (`spotted`: docs/WILDS.md *Seen from high ground*). So a rumour's place and its icon on the maps
  never disagree: the icon shows just as the rumour's found.
- **What's said** (`rumourWord`): a hook, which way it is from the town, always true, and what
  stands by it, then something wild said of it. What stands by it is the nearest farmstead,
  hamlet or village within 900 m of it and nearer it than the town (`landmarkOf`): a farmstead as
  its farmer's ("old Kemp's farm at Keldale", his name made from the farm's id as the world's
  people's are: names.js `namePeople`), a hamlet or village by its name; with none, how far it is
  on foot. The lines by the kind of place (a dungeon's by its theme, a camp's by its faction), which
  of them by the place and the town, so the same is said there every time. The way is never
  false; only the tales are tall.
- **How many**: the first time the player asks a crier, two (`RUMOURS.first`); then one a talk.
  While three of those he's told of are still to be found (`RUMOURS.open`), he tells no more ("Go
  and see for yourself, and I'll have more for you when you're back"); with none left near, he says
  it's quiet.
- **Kept**: each heard is kept with what the player's talked of (their talk memory's `heard`:
  the place's id, the town's, the war's turn), a quill heard as it's written in the journal.
- **In the journal** (app/journal.js, *Heard tell*): each as it was said, who said it and where,
  and which way and how far it is from the player now (the middle of its circle: roughly); those
  still to find first, the newest first, then the last five found, faded.
- **Shown at a shrine**: a god prayed to shows somewhere near the shrine still to be found (docs/
  WILDS.md *Shrines*), kept as a crier's rumour is, said in the same words but "of the shrine",
  "Shown at the shrine of" its god; circled on the map as theirs are.
- **On the world map** (app/game.js `heardCircles`, app/worldmap.js): a faint dashed circle round
  about each still to find, a "?" in its middle, fog or no. 200 m across from its middle to its
  edge (`RUMOURS.radius`), its middle off the place's by 30 to 70% of that, which way by the place's
  id (`circleOf`: the same for everyone in a world, and the place always inside it). The newest
  eight (`RUMOURS.kept`), and a hell's cult's heard of as near besides, in violet with a crescent
  moon. Each goes once its place is found, as its icon comes. The map's key shows both.
- **The guild's board** asks after the same places (docs/WAR.md *Out towards what's still to
  find*): its beasts out towards the nearest, on a hunting ground short of it, and a look round
  where one's said to be.

### Treasure hunts (core/treasure.js; docs/WILDS.md *Treasure maps*)

A treasure map read out in the wilds marks where it leads for its reader and their party:
- **On the world map and the minimap** (app/game.js `treasureCircles`, app/mapicons.js
  `drawSearch`): a dashed ring round about where it's buried, faintly filled, an X at its middle,
  in the map's make's colour (a common map's parchment, a fine one's blue, a masterwork's gold, a
  rare one's violet, a very rare one's rose, a legendary one's orange); the player's own bolder than
  their party's. Fog or no, till it's dug up or given up.
- **In the journal** (app/journal.js, *Treasure hunts*): each map named in its make's colour, whose
  it was, and which way and how far its circle is from the player now; their own each with a
  *Give up* button (the hunt let go, its keepers with it).
- **Where it's buried** glints once the player's within 15 m of it (world/treasure3d.js
  `TreasureGlints`: a gold four-pointed star over a mound of turned earth, twinkling, turning and
  swelling about every second and a half), for its hunters only.

### Trails (core/tracks.js; docs/WILDS.md *Tracking*)

The signs read on the trails out of the wild's camps and lairs, toward each home:
- **In the journal** (app/journal.js, *Trails*): a note for each home, the latest read first,
  those still to follow before those tracked: what wore it ("Wolf trail"), how many of its signs
  they've read of the three that track it, which way the last ran and toward what, and which way
  and how far that sign is from them now; once tracked, that it's marked on their map, and which
  way and how far the home is.
- **On the world map and the minimap**: a tracked home's icon, with a pale paw at its corner
  (app/mapicons.js `drawTracked`); on the world map whether it's been found or not.

### Moon roads (core/rings.js; docs/WILDS.md *Moon roads*)

The rings of standing stones the player's stood in, and tonight's moon:
- **In the journal** (app/journal.js, *Moon roads*): tonight's moon and how the rings carry those
  who step into one by night; under a full moon, where Lunara's guardian keeps its moonsilver
  tonight; then each ring stood in, the nearest first, with the moon it wakes under and which way and
  how far it is, those awake tonight edged in pale green.

### Legends (core/rare.js; docs/WILDS.md *Rare encounters*)

The world's rare encounters, and what the player keeps of them:
- **On the world map and the minimap** (app/game.js `rareIcons`, app/mapicons.js `legend`): an
  eye opened wide in a sea-green star where a rare encounter out was seen, by them or one of their
  party, till it ends.
- **On the maps, too**: where one of the world's threads leads next (a scroll, its seal
  sea-green), and a place a thread's revealed, known to every player; and where a thread's card is
  kept that they fell to, to them alone. None of a thread they've given up.
- **In the journal** (app/journal.js, *Legends*): those out that they or their party have seen,
  with what was said of each and which way and how far it was seen from them now; the world's
  threads still to follow, each's step, what's known of the next and where (docs/WILDS.md
  *Threads*), each with *Give up* (free: for them alone, the thread going on for the rest); those
  they've given up, who'll take them back on it and where (its rumour's teller at its home guild,
  else any guild's receptionist: the thread theirs again where it stands); those overcome in this world, the latest first, by whom and where (a unique's never
  to come again); the threads followed to their end; and the uniques their character's been
  given, each in its sea-green, with its tale, kept with them.
- **In talk and the shops**: a thread's question in the talk of the one it's for (and, one they
  gave up, theirs to take back up of whoever told it them); a thread's
  contract on a guild's board; a festival's prices, and a thread's wares on a shop's shelves.
- **At a door**: one a thread's lock keeps shut (or a hell's portal sealed from this side, or a
  sealed room's door without its key) says what might open it as it's chosen, and isn't walked to;
  any that refuses says why. A sealed room's door on a dungeon's floor is an arch against the rock
  (world/vault3d.js), its seal glowing sea-green while it's shut.
- **In the pack** (app/gearinfo.js `rarityOf`, styles.css `.rarity-unique`): a unique's its own
  make, *Unique*, sea-green in its card, its cell and its glow on the ground (world/drops3d.js),
  found nowhere else and bound to them: nothing to sell, drop or give it by, only *Throw away*,
  asked first (gone for good, and never given again). Its effect, if it has one, whatever it is
  (*Legendary weapons*, above).
- **A world's boss** (creatures.js `worldBoss`: the Stone Golem, the Orc King, Vharzul the Greenflame, Ashmaw, Ashkhar the Bellbound): its bar across the
  top of the screen as the Behemoth of the Rift's is (hud.js `boss`, game.js `#bossBar`, its title a
  title), and its model wanted as soon as it's about, drawn from it at once, in view or not; and
  those of the champions it rallies to it (creatures.js `rally`).
- **A foe's last words** (rare.js `RARE_CARDS` `last`: the Orc King's), said to those who took part
  as it falls, before they're told they've overcome it.

### Writings (core/writings.js, app/reader.js)

What's written down and left where it was, to be found and read there: the wizard Sinclair's
journal, open on his lectern in his study at the top of the Tower of Sar Mordal (docs/WILDS.md
*The Tower of Sar Mordal*; its floor's `writing`, core/insides.js). Ten pages: how he came to the
tower with his wife Maren and found the world thin there; the Oculus, the glass he looked through
into the red sky beyond; the working that failed, and the rift that opened from the other side
while he slept; Maren killed by what came through it; his going through after them; and, years
later, in another hand, a guild scout's note.

- **Read where it lies**: the lectern tapped (the pointer a hand over it, before any way out
  behind it), the player walks up to the square before it and it opens; or opens at once, if
  they're by it already (app/game.js `readHere`).
- **The reader** (app/reader.js): an old book open over the game, a page at a time, its heading,
  how it's written (a shaking hand, a pencil) and who signed it; its pages turned on and back by
  its buttons or the arrow keys, and shut by its button or Escape. The book's opened and its pages
  turned as the journal's and the pack's are (`bookOpen`, `pageTurn`).
- **Kept** the first time it's read, with what the player's talked of (their talk memory's
  `writings`: its id; `keepRead`), in their world, and told so: "The journal of Sinclair of Sar
  Mordal: kept in your journal, under Writings."
- **In the journal** (app/journal.js, *Writings*): each read, where it was found, to read again
  anywhere (its *Read* button).
- Only the player's own game shows it: nothing of it is the host's.

### The bestiary (core/bestiary.js, app/bestiary.js)

A page in the journal for each kind of creature the player has met, filling in as they find out
more of it, as a hunter's research does in Monster Hunter. Every creature has a page (all 136 in
core/creatures.js `CREATURES`): the wilds', each people's own, the camps' and lairs', the ants'
nests', the hells', the Rift's and the crafters' quarry (docs/CRAFTING.md *New beasts*).

- **Research** (core/bestiary.js `Bestiary`, `RESEARCH`): each kind earns points, and its page goes
  up a level as they add up:

  | Earned by | Points |
  | --- | ---: |
  | The first sight of one (as far off as 30 m, light allowing: battle.js `canSee`) | 1 |
  | A sign of one read on a trail (docs/WILDS.md *Tracking*) | 2 |
  | One slain (by the player, or by those fighting at their side) | 1 |
  | One of the mightiest slain: a perilous one, a lair's master, an elite at the head of its kind, a dungeon's boss or mini-boss, the Behemoth | 5 |

  | Level | Points | Opens |
  | --- | ---: | --- |
  | Sighted | 1 | **What it is** (core/lore/bestiary.js `BESTIARY_LORE`): a few lines, and where it's met |
  | Known | 4 | **Its ways**: how it sets on whoever comes, how many go together (and who guards a lair's master), when it's out, the camps and lairs it keeps to, the sign of it on its trail, how far out it's met |
  | Studied | 8 | **How it fights**: its hit points at its least and most level, the share of every blow it turns, the harm it keeps off, what it can't be done (thrown), and each of its attacks (its harm, its reach, what it leaves) |
  | Mastered | 14 | **What it leaves**: each thing it may drop and how often, in its make's colour, with what it's for (*Crafting*); and the player's edge on it |

  Slain unseen (in the dark, from afar), one counts as seen too. Seen once is enough: the sight
  of it earns nothing more.
- **Mastered**: the player knows where to strike it, and every blow, shot and spell of theirs at
  its kind lands a tenth harder (`RESEARCH.edge`: battle.js `#hit`, the player's actor's
  `mastered`, set by host.js `#outfit`). And the adventurers' guilds pay for their notes on it,
  gold (and merit on their card, if they're registered): 12 gold and 6 more for each level out it's
  first met, 2 merit and half a merit more a level; twice as much for the mightiest (`PAY`,
  `payOf`: 24 gold for a wolf's, 144 for the Dreadthorn's).
- **Told** (host.js `#sighting`, `#slew`, `#researched`; the `bestiary` event): "New in your
  bestiary: Wolf. (J for your journal.)" and a quill heard writing; "Your bestiary: Wolf, known
  now."; "Wolf: mastered. You know where to strike it now, 10% harder. The adventurers' guild
  pays you 24 gold for your notes, and 3 merit on your card." with the cue for a rank and coins.
- **In the journal** (app/journal.js, its *Bestiary* tab; app/bestiary.js): how many of the 136
  kinds have been met, then each met, by where (the wilds, each people's wilds, lairs and
  strongholds, the ants' nests, the hells), the best known first, its level beside it as four
  pips (gold-edged once it's mastered). Each opens its page: its portrait, its name, its level
  and how far to the next, how many seen, read and slain, and each part of it as far as it's been
  found out, what's still to find shut ("At Studied: watch for it, read the signs it leaves, and
  slay it to learn more."). Every word of it is the game's own: the creature's table, its
  weapon's, what it leaves (spoils.js), and its lines in core/lore/bestiary.js.
- **What it leaves, for crafting** (docs/CRAFTING.md *The bestiary*): every part a creature leaves
  but what's eaten is an ingredient, so each is named in its make's colour (progress.js `gradeOf`:
  an ingredient's make, as gear's is), with what it's for, briefly, its power in a weapon ("Often:
  Demon's horn. Fire on each blow, in a weapon."). Its name tapped opens its card beneath it, as
  it's shown in the pack (*Crafting*: what it is, what it's for, where it comes from); tapped
  again, it's put away.
- **Its portrait** (app/game.js `portraitOf`, `PORTRAIT`): one of its kind as the game draws it
  (beasts/beast.js `dressCreature`: from its own model, waited for up to 8 s and else its
  stand-in; people-shaped ones holding what they fight with), standing at rest, alone, high above
  the camera where no shadow or fire reaches it, seen three-quarters on and a little from above,
  lit as on a fair day whatever the hour, on the paperdoll's dark: drawn once into a picture of
  its own (world/view.js `portrait`, 224 pixels square, framed on all of it as it's posed: `fit`)
  and kept for the rest of the game, shown beside its name in a gold frame. It's drawn when its
  page is first opened (a second or so: dark till then), and tried again if it came out blank.
- **Kept with the character** (core/progress.js Progress `bestiary`: each kind's points, whether
  it's been seen, and how many of its signs read and how many slain), as what they carry is,
  into whatever world they go, and in every snapshot (`SNAPSHOT_VERSION` 33: an older world's
  players with none yet). Both ends of a game must agree on what's seen and slain and on the
  edge: `NET_VERSION` 156.

## The battle (core/battle.js)

The battle runs in fixed steps of 50 ms, the same on every device, whatever the frame rate.
Each step makes events (`attack`, `draw`, `projectile`, `hit`, `miss`, `death`, `respawn`,
`exhausted`, `cast`, `healed`, `stunned`...) for the drawing to show; `advance` hands over all
of them since it was last called (so a spell cast between frames is shown too). Nothing in it
draws anything.

**Among those near** (`#indexed`). A field battle has hundreds in it, and each of them looks for
the nearest enemy it can see, whoever's after it, whoever's in its way and whoever's on a square
it might step to, every step. So the battle keeps where everyone stands by cell, 8 metres a side
(`INDEX_CELL`), brought up to date at the start of each step and whenever anyone's put somewhere
new, or has walked more than a metre from where it has them (`INDEX_SLACK`: a step's walk is a
fifth of that at a sprint). Bringing it up to date notes where everyone is and moves those who've
crossed into another cell from one cell's list to the other's, at their place in the battle's
list (`#reindexed`): list for list what making it afresh gives, which it's only done when someone
comes into the battle, leaves it or changes map (with 918 in it, 25 players apart, making it
afresh every step was 0.25 ms of each; `Battle.reindexing` off makes it afresh as before, and a
battle plays out the same either way, `test/field-battle.test.js`). Each looks only among those in the cells near enough, the nearest cells first,
and stops at cells too far off to hold anyone nearer than the nearest yet found; of two as near,
the first in the battle's list, as looking through everyone found. It makes no difference to what
happens: a battle of 24 a side and the player plays out the same, blow for blow, either way
(`test/field-battle.test.js`). Everyone's found by id at once (`actor`), not looked for: by a
list of everyone by id, brought up to date in place as anyone comes or goes (it was made again
of everyone at the next asking, which with towns' worth coming or going in one step was most of
the step). One taken out (`remove`) is forgotten by everyone still in: whoever was after it,
talking to it or shooting at it no longer is, and no one keeps a grudge, a sight, a sparing, a
blow or an enmity by its id. That goes through everyone, so many taken out together are
forgotten in one going through (`removeAll`; or `remove` given a list and `forget` of it after,
with nothing read between of whom anyone's after), which leaves everyone exactly as one for each
did. A town's buildings' folk, its townsfolk and its soldiers are let go so when every player's
far (core/host.js `#lookAround`, `#townsfolk`, `#dismiss`): with a hundred towns' players gone
at once, 2,800 were let go in the one step and it took 1.1 s, 2,800 goings through and as many
lists made (generated/multiplayer_scaling_plan.md 1-27). `Battle.forgetting` off does it as
before, and the battle and the world are the same step for step either way
(`test/leaving.test.js`). Whether
anyone's after one further off than it can see is looked up among who was after whom as the step
began (`#chasers`), not through everyone, and before it looks round at all.

Whatever asks who's round a point asks the same cells (`#standingNear`): a spell that strikes all
round its target or leaps on, a bomb's or a blast's burst, what lies burning on the ground, what
falls across a boss's arena, a war cry, a slipping away, a beast that sees through Invisibility.
It's given them in the battle's list's order, so each blow and each roll of the dice falls as it
did when everyone was gone through. A guard tower, and a player standing still, look for the
nearest enemy only as far off as their weapon reaches, and at anything standing over more than
its own square (a `footprint`: struck at its nearest square) however far off its middle is. A
courtesan's beckoning and the folk's resting ask only the players whether they're in sight, and
of those only the ones the index has near enough to see (below). A
second battle (a tower, a standing player, casters, bombs, a cry, one unseen) plays out the same
either way too. This is the multiplayer scaling plan's rule for its grids, slice 1-10's
(`generated/multiplayer_scaling_plan.md`): the cells only cull, the test asked of each is the one
it always was, in the order it always was.

**The players near** (`#heroesNear`). Whoever asks after the players near it went through every
player in the battle: a soldier or a beast set on no one, every step, for one to go for
(`#drawnTo`, `#playerSeen`); the folk, for one to rest or beckon in sight of (`#rest`,
`#beckon`); a way to be found, for whether a player's near either end of it (`#pathTo`). With a
hundred players spread over a world that was 62,000 askings a step of players a town away. The
index keeps the players by cells of their own, 32 metres a side (`HERO_CELL`), brought up to
date with it, and each asking takes the players within its reach from those and goes through
them in the battle's list's order: the same players, in the same order, fewer of those too far
to pass the test always made of them. They're given in a list of their own (`#nearHeroes`),
which no other search fills, so nothing a loop over it calls can fill it under the loop. Two
things keep it exact. The index is asked only while the battle's list is the one the step's
lists of its players were made of (`#mustered`: no one added or taken out since), and otherwise
every player's gone through as before; and a player who was down as the step began and is up
again in the middle of it isn't gone for till the next, as before (`#upright`). With
`Battle.indexing` off every player's gone through: a battle with five players among the
soldiers plays out the same either way (`test/field-battle.test.js`), and so does a walk
through a city's crowd with players coming, going and falling (`test/sparing.test.js`).
`test/budget.test.js` holds the players measured (`battle.playerPairs`): 7,550 in ten seconds of
50 players spread, where it was 3,825,888.

**Cheaper, with nothing changed** (generated/multiplayer_scaling_plan.md 1-16 to 1-18). Three
more of the battle's economies are of the same kind, each behind a switch that plays the old
form, and each proven by the same walk through a city's crowd (three players among its folk and
soldiers, wolves let loose in it) coming out the same step for step either way, every step's
events, the world's sum as it goes and all of it at the end (`test/sparing.test.js`), and by
`test/field-battle.test.js`'s two battles to the same hash:

- **Nothing made to throw away** (`Battle.sparing`). A step made some 4 MB of things it threw
  away at once with a hundred players spread: an array for each pair of a stride's numbers, a
  function for each look for a spell lasting on someone or for what ails them, a list of the
  spells on everyone with none, a number on the heap for each of the index's cells asked for
  (they were numbered up to 2^32, and are under 2^30 now). The same sums are made in the same
  order with each number by itself (`#walked` and what it asks: `#bumpsAt`, `#clearAt`,
  `#asideAt`), looks made by place, and functions the battle keeps.
- **Where a walker stands, remembered** (`Battle.remembering`, `#onMesh`). Stepping aside, a
  walker asks the mesh whether it stands on it and whether it would where it steps, for each of
  up to eight steps it tries, and again at its next stride. What the mesh said of where it
  stands is kept while it stands there and none of the navigation tiles round it has been put
  in since (navigation.js `stands`): about half the askings. The tiles are still made sure of
  and counted as used exactly as an asking does, so the mesh lets go of the same tiles at the
  same times (the test holds that with the mesh kept to six tiles, so they're let go and baked
  again in the middle of the walk).
- **Fewer goings through everyone** (`Battle.mustering`). The players are kept as a list,
  brought up to date as anyone's added or taken out (`#cast`), where each step looked for them
  among everyone twice; who's after whom is noted in one going through (`#mustered`); the index
  is brought up to date in one, not two (`#reindexed`); what ails anyone is gone through only
  when something ails someone (`#ail`); and each character's turn begins by reading what it
  has, where five things were called to find it has none. Whatever's done to anyone is done in
  the order it was.

**A look for danger only where there could be any** (`Battle.counting`, `#afraid`; plan 1-20;
since the folk of a building no player is in take no turn at all, `Battle.idling`, this leaves out
only the looks of those calming on a map everyone else has left, and of the old form played with
that switch off, which is where its tests play it: it goes when `Battle.idling` does). No
one neutral frightens anyone, and a building's folk are mostly on a map with no one else, so two in
three of the folk's looks for danger (half of all the searches a step made with a hundred players
spread: 441 a step, 220 now) went through those round them to find no one. The index now counts,
for each map, those on it who aren't neutral (`bold`), and one of the folk on a map with none looks
for no one. The count is never told of anything: it's read off everyone, their `map` and their
`neutral` as they are, every time the index is made or brought up to date, which the first asking
of it in every step does (a step begins by marking it out of date), and the look asks the index
first exactly as the search did. So whoever comes to a map in whatever way (added, through a door,
set down by the host, their map written straight onto them as the host brings a leader's followers,
a stranger no longer neutral, one fallen up again) is counted before any look that would have found
them, and nothing that writes a character has anything to remember. One lying dead is still
counted, which only means a look is made that finds no one. `test/counting.test.js` brings a wolf
into a tavern's room of folk by each of those ways and has them run at the same step with the
switch off, every step's events and the whole battle the same; `test/sparing.test.js`'s walk
through a city comes out the same with under half the searches, and nothing else counted
differently.

**One shape** (`OPTIONAL`, `#made`). Every character in a battle has the same properties in the
same order, whatever it is and whatever it's been given since: `add` makes each with all its own,
and then with every property only some come to have (a player's gear's, a follower's orders', a
boss's fight's, a wary beast's mood: some sixty), undefined until it's given. A browser's engine
reads `actor.x` quickly where every object it meets there is laid out alike; a field battle's
hundred had eight or nine layouts among them, and one a property had been deleted from was a
slow lookup at every read for good. So none is ever deleted off a character (Polymorph takes a
creature's wards away by making them undefined), and one carried on from a snapshot is made the
same way before what was kept of it is put on it. A snapshot keeps only what a character's been
given (`#given`), none of what's still undefined, so it holds what it held, and costs what it
did to make (copying the sixty for each made it half as slow again); carrying on from one costs
a quarter more than it did (4.1 ms for a hundred, from 3.2), once, as a world's joined or
opened. The world's own snapshot keeps less of each still (`snapshot({ keep })`, the host's
`core/keptactor.js`: nothing a character has as one just made has it, nor its attacks while
they're its weapon's own), and since every character carried on is made as `add` makes one
first, what was left out is there again as it was: docs/WAR.md, *Playing together*. A new property of the kind goes in `OPTIONAL`;
`test/field-battle.test.js` fails if the field battle's characters aren't all one shape. The
host's own `delete actor.sight` and `delete actor.keep` once two armies' clash is over
(`#clashOver`) are still to become undefined too.

A search among those near makes no list of its own: it fills one the battle keeps (`#found`) and
says how many, read before anything else may search (those that nest, the colossal's, ask for
lists of their own). Points are read by index (`a[0]`, `a[1]`), not taken apart. Measured in
Node on the host's field battle of 50 a side, a step left 1.1 MB to be collected before and under
half a megabyte after; a hundred fighting on an open field, 265 KB and 137.

**What it comes to** (the performance review of November 2026; Node 22 on a busy 4-core machine,
each step's least time over 3 runs of the host's field battle, `core/host.js` `FIELD_BATTLE`).
With the searches that make no lists, the one shape, looking round four times a second and ways
found each in its own step (below), the battle's part of a step while 50 a side fight went from
1.16 ms to 0.50, its 99th percentile from 3.7 ms to 1.4 and its worst from 7.1 to 4.0; 100 a
side, 2.39 ms to 1.07, 9.2 to 3.1 and 12.7 to 5.7. The host's whole step while the lines march,
before the first blow: 1.34 ms to 0.71, and 2.84 to 1.00. A phone's about five times these
(core/netplay.js). Two hundred all fighting within sight of each other on an open field gain
least, a tenth (1.65 ms to 1.46, three rounds of the review's `bench.mjs` back to back): every
one of them is set on someone, and looks every step.

**Lines of battle** (`formation`; core/formation.js; the research behind them in
[WAR.md](WAR.md#lines-of-battle-m17)). A formation is an army's line: where the middle of its
front rank is (`anchor`), the way it faces, where it's marching and how fast, and whether,
standing, it closes with the enemy (`advance`). Each soldier in one (`add`'s `formation`: its
place, `[right, back]` in metres, and its role) keeps to its place as the line goes: its post is
where its place is now (`#keepRank`), and it goes after enemies only as far from it as its role's
leash (`ROLES`: the shield line 10 m, the two-handers 12, archers 15, casters 16, healers 5).

- **Marching** (`#march`). The line walks on towards where it's sent at its pace, facing that
  way, and stands there. While any of it's fighting, and 1.5 s after (`HOLD_MS`), it stands.
- **Closing with the enemy.** A line that advances, standing, looks every quarter second for
  the nearest enemy within 60 m of any of it (`ADVANCE.sight`; further than a soldier sees, as a
  captain watches the field) and marches on them, its front stopping 2 m short.
- **Closing its ranks** (`#closeRanks`). Once a second (`CLOSE_MS`), if any of it have fallen
  (or joined: also when one's fallen and another's joined in the same second, as many as before,
  `#regroup`), its line's laid out again for those left: the front ranks' places filled first,
  and each rank's middle before its ends, each by whoever of its role was nearest it. So the
  rank behind steps up into a gap in front, the line narrows as it thins (keeping two ranks
  while it can), its rear guard comes into the line as the line needs it, and with none of its
  shield line left its two-handers are its front. One more than 3 m from its place runs to it
  (`RANKS_RUN`).
- **Thinking less often.** One in a line looks again for whom to fight only every quarter second
  (`RETHINK_MS`), meanwhile set on whoever it was set on (at once if they fall): hundreds looking
  every step was most of what a field battle cost.

**Looking round four times a second** (`RETHINK_MS`, `turnOf`). Anyone set on no one does the
same: a guard at its post, a soldier in camp, a beast in the wild looks for an enemy every
quarter second, not every step, and asks as often whether it's in a fight at all (to draw its
weapon, or put it away: `#arm`). With no enemy near, nothing ends such a search early, so a crowd
at peace cost more than one fighting: a hundred soldiers standing in camp took 1.28 ms of every
step, three times what the same hundred took fighting, and four hundred 9.3 ms. Now 0.23 and 1.5
(Node, the review's `idle.mjs`). What it changes in play:

- A guard or a beast notices an enemy who isn't a player up to a fifth of a second after they
  come into sight, and an alarm raised by one of its own as late.
- **A player's noticed in the step they come into sight**, as before: between its looks, one set
  on no one still asks whether a player's near with room on them (`#drawnTo`), and one that sees
  further than most, or one of the wild's, whether a player's anywhere in its sight
  (`#playerSeen`). Its weapon's drawn the step after.
- Whoever's set on someone looks every step, as before, and one whose foe falls or is lost looks
  for the next at once: only a look that finds no one puts the next one off.
- Anyone someone's already after (set on them, striking at them, told to fight them) is in its
  fight at once, as before (`#chasers`); so is anyone told to fight.
- A weapon's put away up to a quarter second later than its ten seconds.

Each looks in a step of its own of the five, by its id (the sum of its letters' codes, the
remainder by five: `turnOf`), so a camp's looks are spread evenly over the steps, the same in
every copy of the world, and nothing's kept of it: a snapshot holds no more. Those in a line
look in their own step too (they all looked in the same one, every fifth step twice the
others'), and the folk look about them for danger in their own step of the eight. A healer still
looks for whom to mend every step its spell's ready.

**Ways after someone, each in its own step** (`#pursue`, `REPATH_MS`). One chasing another finds
its way again at most every half second as they move. Everyone who set out after someone in the
same step (a pack struck, two lines meeting) then found their way again in the same step, every
tenth: of a hundred fighting on an open field, 88 ways in one step, then 62, 62 and 60, and those
were the battle's slowest steps. Now each way found after someone counts as found in the chaser's
own step of the ten (this one or the last before it, by its id as above), so its next is found
in its own step: the same hundred find 19 at most in a step after the first, two hundred 38
where it was 186. The first way of a chase is found at once, as before, and the next up to half
a second sooner than it was.

**Casters and healers** (`add`'s `casts` and `heals`: spell ids). A caster casts at whoever it's
set on the first of its spells that's ready, if they're within its reach and in sight
(`#castAt`), before going after them; a soldier's are its people's school's first two, the
stronger first (core/host.js `soldierOf`). A healer heals first: whoever of its own within its
spells' reach and in sight is the most hurt, under 80% of their health (`HEALING.below`), with its
weakest spell that's ready, or, under half (`HEALING.mend`), its strongest (`#mend`); with no one
hurt enough, it fights as any other.

**The player first** (`AGGRO`). An enemy within 15 squares of a player, that can see them and
whose leash reaches them, goes for them before anyone else (`#drawnTo`), so long as there's room
on them: at most 6 of their enemies up close and 4 shooting or casting at once (`#roomOn`, from
who's on each player as the step begins, `#mustered`, and anyone newly set on them since). The
same holds for the nearest enemy and an alarm raised.

**The cap holds back only those the player hasn't struck** (the owner: "If a player strikes an
enemy, it can be hostile beyond the cap"; the user before: "make sure any unit that is attacked
attempts to defend itself"). Anyone a player strikes, stuns, casts at or taunts may come for
them, however many are on them already:

- set on no one, it turns on them at the blow (`#turnOn`), room or no;
- on someone else, it leaves them for the player as its enmity has it (the harm the player's
  done it past what the other has, docs/WILDS.md *Whom they go for*), room or no: for 10
  seconds after each blow there's always room on a player for one they've struck (`#roomOn`,
  its `struckBy`, `DEFEND_MS`). Before, such a one was kept on whoever it was fighting while the
  cap was full;
- once on the player, it stays on them as anyone does: the cap never takes off one that's on.

So an archer who puts an arrow into each of twenty has twenty on them, and a bomb among those
standing by brings every one it catches. Those of the struck one's own who only saw it are the
player's enemies from then, but are held back by the cap like any other. It's the guards' and
soldiers' cap (`ai` "patrol"): the wild's creatures have none, a pack of ten all come.
The rest fight whoever else is near: a player in a battle of hundreds has a fight, not a crowd,
on them (`test/battle-rules.test.js`: six of ten up close, four of ten shooting). That's whom each goes for first; once set on, it keeps to whoever's top of its enmity,
whoever's harmed it most, and can be taunted off them (docs/WILDS.md *Whom they go for*).

- **Moving.** Each character is a circle 0.3 metres across the middle (`BODY`), anywhere on the
  ground: its `x, y` are metres, and the square it's on is the one under its middle. It finds
  its way over its map's navigation mesh (`core/navigation.js` `navigatorOf`, below, and
  [WORLD.md](WORLD.md#navigation-meshes)): the corners of the shortest way round walls and
  furniture, over bridges, along roads (which count for less), off cliffs and out of deep
  water, kept to the centimetre. (No way is looked for across more than 256 of the mesh's
  32 m tiles, a box 512 m a side: sent further at once, by whatever order, a character has no
  way, as before a wall with none round it, and nothing's made for one. A hero stands, a
  `move` let go after its few tries; WORLD.md, *Navigation meshes*.) It walks straight from corner to corner, a fifth of a metre at
  a time, facing the way it's going, so it turns only at corners. It never walks into anyone:
  where someone's in the way it steps aside round them, turning 30°, 60°, 90° or 120° (away from
  them first, and on round them the way it first went: with them all but straight ahead it
  turned one way, then back the other, rocking where it stood), wherever its body's clear of
  the blocked squares, or no nearer them than it is (its way can run nearer a wall than its
  body's breadth), and, standing on the mesh, it's still on the mesh (`#clear`: the mesh keeps
  off a house's walls, a prop, a fence, where the squares don't reach; two of a patrol stepping
  round each other walked into a cottage's wall); having stepped aside near a corner of its
  way, it heads on for the next, on the mesh too. Someone standing where it's going, it stops
  by them as soon as they're in its way: it's there, as near as it gets (not one after someone,
  which stops once they're within reach, from another square than theirs: an orc and a guard
  closing on each other both stopped on one square, and neither could strike). Where there's no room
  it waits; after 0.4 s, with whoever it's after within reach it stops to fight, with someone
  standing still within 1.6 m of where it was going (`THRONG`) it stops there, and now and then
  it finds its way again. Getting no nearer where it's going for 1.5 s (two jostling in a
  narrow way), it squeezes past whoever's there for 2 s: but never a player (unless it's one),
  nor, unless it's after someone, anyone standing still, or held up, within `THRONG` of where
  it's going. **Players and their companies never block each other** (`#mingles`; the scaling
  plan's 2-32): a player, or one who follows a player (a hired adventurer, a creature called or
  raised), goes straight through another player and through another's company, with no wait
  and no step aside, so no one can hold a doorway, a stair or a narrow way against the rest.
  An enemy is in the way as ever (two in a duel, or of peoples at war where players fight), as
  is one of the wild's keeping to its own leader. And no one comes to rest inside another: one
  standing within `THRONG` of where it's going still stops it by them, and one who stops short
  while going through another (or finds them come to stand where it was going) steps out to
  the nearest square no one's on (`#standApart`). A player and their own company are to each
  other as they were. `NET_VERSION` 261. Before, the
  townsfolk making for an errand where someone stood (another of them, or the player standing
  on its square) went round and round them, then squeezed through onto where they stood, and
  stood there in them. Sent to fight someone, it stops as soon as they're within reach (with a
  blow up close, once it's within 1.2 metres of them). Everything else is still the squares': where it's put, what it
  can see and reach, where it's going (`core/grid.js`: `blocked`, `opaque` and `ground` for any
  square, blocked off the map, whether kept in rows or in chunks). Out in the world, someone's
  put to stand only where there's room (`roomy`, `nearestFree`): a square whose middle is 0.45 m
  or more (`ROOM`) from every building's walls as they're walked round, so no guard's posted in
  a house's plinth, and no one's put where they couldn't walk away from. The player walks at 1.7 m/s;
  the orc patrols at 1.1 and chases at 1.8.
- **The navigation meshes.** The world outside has the overworld's tiled mesh, baked from the
  terrain and what stands on it. A map of squares on its own (a building's floor, a town laid
  out on its own, a test's rows) has a mesh of its own, baked from its squares a 32-metre tile
  at a time as it's wanted (`navigation/squares.js`): flat, each square that isn't blocked two
  triangles of floor, in voxels a tenth of a metre across, kept 0.3 metres from walls, so a
  doorway or a passage a square wide is still walked. A tavern's floor takes 10 to 30 ms to
  bake, and it's baked off the page's thread as its building's got ready (the host's "open"),
  kept till the floor's mesh is made the first time anyone walks it, which takes it then (WORLD.md,
  *Navigation meshes*: baked in the step that first asked, before, or still if it's asked before
  it's back). The 16 maps of squares last walked keep their meshes. The battle asks the meshes
  two things: its ways, and whether someone stepping aside round another, or back towards their
  way, thrown or leaping somewhere, or getting down from a horse, would still be standing on
  the mesh there (`#clear`: `walkable`; what it says of where they stand remembered while they
  stand there, `#onMesh`), which keeps them out of what's drawn where the squares
  don't reach. What's in the way, and where someone can be put, are still asked of the squares.
  A copy of a world someone else hosts takes the host's ways (below) and finds none, but it
  asks the second for itself, so it needs the tiles under whoever's walking: its game has those
  round its own hero baked ahead as the host's does, and those under each way the host sends
  baked as the way's heard, some steps before it's played (`Joining.onWay`, `NavBaker.along`).
  The answer's the same wherever a tile was baked, and whenever: the same bytes.
- **Running and stamina.** Told to run (a move or fight order with `run`), a character sprints
  at `SPRINT` times its walking speed, 6.5 / 1.4 (about 4.6): as much faster as people sprint
  (about 6.5 m/s) than walk (about 1.4 m/s). For the player that's 7.9 m/s. It speeds up at
  6 m/s each second (a second from a walk to a sprint) and slows at 7, slowing in time to arrive
  (or to reach an enemy it's charging) at a walk. Running uses 1.5 points of stamina a second;
  walking, standing and fighting get 1 a second back (faster after a courtesan's company: below). A character has as much stamina as hit
  points, and it never goes above that or below none. With none left, a runner walks the rest of
  the way (the `exhausted` event). Coming back to life, a character is rested. The orc doesn't
  run.
- **Straight ahead.** An `ahead` order (`{ type: "ahead", facing, run }`) sends a character in a
  straight line the way it faces, as far as it can go: its way is one corner, where a line along
  the mesh that way (up to 400 metres, or its `reach` if that's shorter: held input asks for 30,
  app/steering.js) meets the mesh's edge (a wall, less its body's width, or the world's).
  Running, it sprints while its stamina lasts, then walks.
  - *Sliding past what's in the way* (`SLIDE`): with the straight way clear for less than 1.5 m (a
    lamppost, a tree or a barrel just ahead; a wall gone along at a slant), the ways 20°, 40° and
    60° to either side are looked along too, each no more than 3 m, and it goes the one that gets
    it furthest on the way it was sent, if that's half a metre or more. So it slips round a post
    and goes on, and slides along a wall, while sent straight into a wall it stays where it is.
    Held input, given again every half second, comes back to the straight way once it's past. (The
    user: "I keep getting stuck when trying to walk by lampposts and other objects".)
- **Reach.** A melee attack reaches the eight squares touching the attacker's: N, NE, E, SE, S,
  SW, W and NW (Chebyshev distance 1). A ranged attack reaches any square whose middle is within
  its range and that the attacker can see: a line between the two squares' middles that crosses
  no opaque square (a wall or a house hides a target; a table or barrels don't). The line is
  looked along four points a metre, each square it crosses asked about once. From a deck raised
  over the ground, or at someone on one, it's looked over what's low (an army's camp's stakes from
  its walkway: `RAISED`, `LOW`, docs/WAR.md *A storm near a player*); and no blow's struck
  between two more than 0.75 m one over the other there (the walkway and the lane under it).
- **Looking for enemies.** Every step, each armed character asks whether it's in a fight, and
  each on patrol, in the wild or following someone which enemy it can see is nearest: each of
  them about everyone else. How two peoples stand in the war takes the longest to ask (the war's
  realms, their overlords and what's between them), so the cheap questions come first: someone
  dead, on another map, or more than 12 squares off either way (further than anyone sees) and not
  after it isn't asked about; nor is anyone no nearer than the nearest enemy yet. The answers are
  the same. With these and the walled-in goals, a step of 68 fighting outside the town (40
  raiders, the town's guards and the player, in Node; every character where it was and doing what
  it was every half second, as before) takes 0.35 to 0.41 ms on average, where it took 0.89 to
  1.07, and one in a hundred more than 2.8 ms, where it was 16 to 20.
- **Spiked boots** (`boots`, or the boots on their own: weapons.js `armsOf`) add kicks. With a
  melee weapon, each blow is a kick or the weapon, one or the other at random (the battle's seeded
  random numbers), both doing the damage halfway between the two: a range with halves, rolled as
  the whole numbers inside it, evenly (3.5–7.5 rolls 4 to 7). With a bow, wand or grimoire, a kick
  comes first for whoever is next to it, doing the boots' own damage; the ranged attack is for
  anyone further off.
- **Drawing weapons and putting them away.** Everyone starts with their weapon put away
  (`armed`: false). A character draws it (a `draw` event, `on`) in a fight: attacking or told to
  fight, an enemy in sight, or an enemy after it (chasing it, attacking it, or told to fight it).
  It can strike 700 ms later (`DRAW_MS`), and an attack waits for it. With no enemy in sight or
  after it for 10 seconds (`SHEATHE_AFTER_MS`), and not attacking, it puts the weapon away
  (`on`: false, taking `SHEATHE_MS`). Coming back to life, it's put away. One set on no one,
  with no one after it, asks whether an enemy's in sight four times a second, not every step
  (*Looking round four times a second*, above): its weapon's drawn up to a fifth of a second
  after one comes into sight.
- **Fighting on its own.** Standing still, the player attacks the nearest enemy within reach. Told
  to walk somewhere, they go there (an attack that's begun lands first: neither walking away nor
  the stick calls it off, as an Action Bar blow is committed too; `NET_VERSION` 179).
  Told to fight someone, they walk until that enemy is within reach, then attack. A shot needs
  its target in sight, looked for as far as it reaches: a bow's 13.5 m (18 m till the user cut
  it by a quarter), past the 12 m anyone looks round for enemies, so an archer told to fight
  someone shoots from 13.5 m.
- **The orc.** It patrols between its two points, waiting a moment at each end. When it sees the
  player (within 12 squares, in sight) it chases them, finding a new path at most every 0.5 s as
  they move, and attacks whenever they're within reach. If it loses sight of them for 3 seconds it
  goes back to its patrol. Hit, it turns on whoever hit it.
- **An attack** (weapons.js) lands its blow `hitAt` into it and lasts `duration`, and can't be
  repeated for `interval`. A melee blow hits if the target is still within reach. A ranged attack
  lets go of a projectile (an arrow at 22 m/s, a bolt at 14, a fireball at 9) that homes in on its
  target and hits when it arrives. It doesn't follow for ever: once it's flown one and a half
  times as far as its attack reaches without coming up with them (`SHOT_FLIES`: an arrow 20 m, a
  grimoire's fireball as far as half again its reach), it gives up, and hits no one (a `fizzle`
  event, `spent`). Whoever stands, or walks, is hit as before; only one who outruns a shot gets
  away from it. Before, a fireball let go at a rider who galloped off followed them 344 m, for 38
  seconds, and landed when they stopped.
- **Damage** is rolled for each hit: a whole number from the attack's least to its most, each
  equally likely (the battle's seeded random numbers). It comes off the target's hit points and
  staggers them for a moment (they can't move or start an attack): a punch 0.08 s, a hammer 0.45.
- **Spells** (spells.js: every one, in docs/MAGIC.md), cast with `cast(id, spell, target)`,
  take a moment to cast, then land: healing (on anyone), harming (an enemy, and those round them
  or it leaps to), stunning, lasting on whoever it's cast on, and the wonders the host works.
  **Stun** (the Hexes') is cast on an enemy within 18 metres that the caster can see (0.4 s): for
  3 seconds it can't move, attack, cast or think, and whatever it was starting is called off;
  the orc then turns on whoever stunned it. **On a boss a stun wears thin** (`STUNS`; whatever
  resists taunts: a dungeon's boss, a hell level's own, one of a kind, an elite, the Behemoth):
  any stun (a spell's, a shield bash's, a legendary weapon's) lasts half as long on one, and each
  one within 20 seconds of the last half as long again, till it would last less than a step and
  is shrugged off ("Resisted"; it still counts as one). Hold's 6 seconds are 3, then 1.5, 0.75...
  on a boss; left alone for 20 seconds, it's 3 again. Before, Hold alone, cast again as it came
  ready, kept a tier-10 boss stunned 99.5% of two minutes, never beginning a blow; now 6% (10%
  with the Hexes skill at its last level), and it begins 42. What's kept of it is on the boss
  (`stunned`: how many in the run, and when the last was), in the snapshot with it. Each spell has its own cooldown, and after any, none
  can be cast for a second. A spell that can't be cast says why (`cooldown`, `busy` while
  staggered, stunned or casting, `healthy` at full health, `range`, `sight`, `lifeless` with no
  one living there, `friendly` on someone who isn't an enemy...) and nothing happens; none of
  these shares a name with the host's own refusals (so healing at full health says "Already at
  full health", not "Your pack is full"). Casting stands still, and calls off an attack that
  hasn't landed; walking off doesn't stop a spell once it's begun.
- **Dying and coming back.** At no hit points a character falls; the player gets up in the
  market square 5 seconds later, with full health, and the orc back in its corner 30 seconds
  later (whichever map they fell on; 10 minutes, if the town's soldiers felled it: docs/WAR.md).
- **The folk** (`neutral`: the tavern's; `hostile(a, b)` says who fights whom) are on a team of
  their own, and no one fights them: nobody sets on them, casts at them or attacks them, and they
  fight no one. They go about their business (`ai: "routine"`): seated, or going from stop to
  stop, each in turn or, alternating, one of another group at random (the bar, then a table),
  waiting at each (seconds, from and to), facing its way, and doing its act there (serving,
  pouring: an `act` event). Someone standing on a stop, they stop next to it; unable to get to
  one for 8 seconds, they go on to the next. Their ways are found four a step (`ROUTINE_WAYS`:
  the rest ask again the next step), so a town waking doesn't look for every one's way in
  the same step. Their comings and goings use their own random
  numbers, so they don't change how the fighting goes.
- **The folk in danger** (`#afraid`, `FLEE`). Every 0.4 seconds each of the folk looks about them
  (each in its own step of the eight, not all in the same one: `turnOf`) for whoever frightens
  them, within 12 squares and in sight:
  - anyone fighting (set on someone still standing);
  - a creature of the wild out for blood (aggressive, or a menace to all), not one following
    someone;
  - an enemy of the people whose town they're in (their `side`: whoever holds it in the war, the
    host says): a soldier of a people at war with them, a player of one, the orc; not one passing
    for one of them in their uniform.

  Not one of the folk, a wagon, or a fortification standing there. They run from the nearest,
  3.2 m/s, 8 squares at a time away from it (or as near that way as there's room, turning up to
  100° aside; nowhere, cowering where they are), leaving whatever they were doing: one at a table
  gets up from it (`sitting`, for the game's drawing). Once they've seen no one to fear for 6
  seconds, they go back to what they were doing, where they were going, and one that sits back to
  its seat, sitting in it the way it sat. A keep's sentries, a watchtower's lookouts and the
  guild's adventurers, whose part is to fight (roles.js `fights`), stand their ground instead,
  facing it. One talking with a player keeps talking, as with Fear. (`SNAPSHOT_VERSION` 21: the
  battle keeps whose town they're in and whom they're afraid of; `NET_VERSION` 85: both ends of a
  game must agree on who runs where, and on the soldiers defending themselves: docs/WAR.md.)
- **Resting.** While the player can see them (`canSee`), the folk rest now and then: every 4 to
  9 seconds, seated or waiting at a stop, one of their class's five rests (roles.js), never the
  same twice running (a `rest` event: `{ id, role, rest }`), staying where they are until it's
  done. Not straight after an act, nor the moment the player first sees them (0.8 to 3 seconds
  later); unseen, never.
- **Standing till someone comes in** (`Battle.idling`, `#stirred`, `#idles`; plan 1-22, the
  owner's ruling of 14 November 2026). The folk of a building, and the soldiers quartered in a
  barracks, stand as they are while no player is on their map (their floor: a tavern's upstairs
  is a map of its own): no turn, no walking, no look for danger, no way found, no act and no
  rest. They're in the battle from when a player first goes in till every player's 40 m from
  the door, the soldiers till the building's let go (below, *Made as the door's gone into*),
  and every copy of the world has them. They
  go on from where they stood, their waits as they were, none begun afresh,
  from the step after the one a player comes onto their map in (through its door, up its
  stairs, set down there, come into the world there), a player fallen there counting as one
  there; and stand again from the step after the last has gone. So a room come back to is as it
  was left, one of its folk perhaps in the middle of a walk, and whoever's wait fell due while
  they stood sets off at once. Two times of each one are kept up while it stands (`#lull`), and
  nothing else. The time of its next look about is put on to its own step of the next few, as a
  look that found no one puts it, so a room doesn't all look for danger in the one step, and a
  garrison at its posts is in every way as it was when it was stepped unseen: it notices
  whoever comes in at the step it would have. And the time of its next rest, come due, is put
  off a moment of its own (0.8 to 3 s, on its own dice), as a rest come due with no one to see
  it always was: so those who sit, in sight of the door, begin their rests one after another in
  the three seconds after it's gone through, as they did, and not all in the one step (the
  owner's ruling of the same day).
  - **Who's stepped all the same.** No one's held on a map that holds, as the step begins, a
    player, or anyone alive who isn't about their own quiet business there: a creature of the
    wild, a follower left there, a soldier who came in after someone (it goes out again by the
    door), one of the garrison set on someone, soldiers of two sides. So no one's held where
    anyone could fight them or frighten them. On a quiet map, one with something of its own to
    see to still takes its turns: fallen (up again at its place), afraid (till it's calm, six
    seconds after what frightened it has gone; then it stands where it is, one that sits up
    from its seat till someone comes in), ailing, set on by someone, in the middle of a blow,
    its weapon out. Nothing in a dungeon is ever held, nor anyone out in the world.
  - **Every copy holds the same ones.** Who's held is worked out as each step begins from who
    is on which map, which every copy has, and nothing is kept of it: a snapshot holds nothing
    new (`SNAPSHOT_VERSION` as it was), and a world carried on from one taken in the middle of
    a hold, or in the step a door's gone through, plays on the same. A copy on the old rules
    would step them, so `NET_VERSION` is 227.
  - **What it saves.** With a hundred players spread, 2,000 of the battle's 3,300 characters
    are indoors with no player there; plan 1-22 has what was measured. `Battle.idling` off
    plays them about their rounds unseen, as they were, for the tests that set the two side by
    side (`test/idling.test.js`, which has the switch's date: the two aren't the same battle),
    and `npm run load -- --astir` to compare. With a player kept standing on every floor of
    every open building the world plays the same step for step either way.
- **Made as the door's gone into** (`Host.peopling`, `RELEVANCE.away`, core/host.js `#people`,
  `#vacate`, `#peopled`; plan 1-23, the owner's ruling of 14 November 2026: "the same room
  while nearby"). A building's folk, a barracks' garrison and a scene's court aren't in the
  battle till a player goes in. The building's got ready as ever, 22 m from its door (its
  floors made, for the game and the world server to build and bake ahead: *Getting buildings
  ready*, below), with no one in it.
  - **When they're made.** In the step a player's command to go in by one of its ways is taken
    (`enter`, from however far the game shows the way: `ENTER_REACH`, 224 m), before that
    command has moved anyone: so they're in the battle, in every copy, before any step that
    could set the player down among them, and kept while that player's on their way. Failing
    that, in the step a player's set down inside by anything else (carried in by magic, through
    the guild's portal, up again where they sleep); failing that, by the next look round that
    finds a player in it (one come into the world there). A `peopled` event tells of it
    (`{ key, folk }`), which the game hears: folk made a moment after it saw its player going
    in are dressed all the same. Made, they stand as they're made till
    the step after a player's on their floor, as above, and are about their business within a
    second. Making a tavern's fifteen takes a third of a millisecond and finds no way.
  - **The same room while nearby.** Its folk stay, standing as they were left, while any
    player is in the building, told to go into it, or within 40 m of its door
    (`RELEVANCE.away`; a player in another building counts as at that building's door).
    Whoever comes back finds the room as it was, bit for bit, and it goes on from there.
  - **Let go, and made afresh.** The look round (twice a second) that finds no player in it or
    told to go in, and every player more than 40 m from its door, takes its folk out of the
    battle (`#vacate`, a `vacated` event; the building stays got ready to 90 m, its floors
    kept). Whoever goes in after that finds its folk made afresh, each where its plan puts
    them, as a building let go at 90 m always was. One hired away stays hired.
  - **Those who fight are kept to 90 m** (the owner's ruling of 14 November 2026). A barracks'
    garrison and a scene's court (Bellhaven's Order of the Bell) are made at the going in like
    everyone, but the 40 m rule never lets them go: once made they're kept as they were left,
    fallen or standing, till the building itself is let go, 90 m from every player, as they
    always were. So a fight can't be begun again whole by stepping 40 m back from the door: a
    garrison part put down is as it was left for whoever comes back from nearer than 90 m, its
    relief due when it was (docs/WAR.md, *Barracks*), and no one's made twice. Who these are
    is said by how they're made, not by what they carry: those the building *posts* (`#posted`:
    `#quarter`, `#holdCourt`), who are soldiers and creatures a player can fight. A building's
    *folk* (`building.folk`: keepers, patrons, officials, a keep's sentries and a guild's
    adventurers among them) are neutral in the battle, no one can fight them, and they follow
    the 40 m rule. In a building with both, its folk go at 40 m and come back afresh while
    those posted stay as left (`#peopled` for the one, `#manned` for the other).
  - **Every copy has the same ones.** Nothing new is kept: whose folk are in is read off who's
    in the battle (`#peopled`), and who's posted off what the world kept of them already
    (`#manned`: `quartered`, `courts`), so the snapshot is as it was (`SNAPSHOT_VERSION` unchanged),
    and a world carried on from one taken at any point of this plays on the same. A copy on
    the old rules would have them in its battle, so `NET_VERSION` is 228.
  - **What it saves.** They're out of the snapshot, the checksum, the battle's index, the
    light's pass and every going through the roster while no one's gone in; plan 1-23 has what
    was measured. `Host.peopling` off makes them as the building's got ready and keeps them
    till it's let go, as they were, for the tests that set the two side by side
    (`test/peopling.test.js`, which has the switch's date), and `npm run load -- --peopled` to
    compare. Wenches and Ale's twelve are the world's own, not a building's got ready, and are
    in the battle always, as they were.
- **Talking.** Told to `approach` someone (`{ type: "approach", target }`), a character walks to
  the nearest square it could talk to them from (`canTalk`: seeing them, next to them, or up to
  3.2 squares away across something in the way: the bar, a table, a counter), there (searching
  outwards from where it stands) or after them as they move, and stops facing them (an `arrived`
  event). `talk(id, withId)` has someone talk to another (null: stop): the folk stop what they're
  doing and turn to face them (seated, they stay facing their table); the player turns to them
  while standing.
- **Doors and stairs.** Every character is on a map (`actor.map`), and only sees, reaches,
  paths round and fights those on the same one. An `enter` order (`{ type: "enter", link }`)
  walks a character to one of the link's squares on its map; standing on one (or next to one
  someone else is standing on), it goes through, coming out at the other end's `arrive` square
  (or the nearest free one), facing its way (the `cross` event). A player's `enter` is taken
  only from within 224 m of the way through (`ENTER_REACH`, from where their hero stands to the
  nearest of its squares on their map); from further off the host refuses it, "Too far away."
  (the `far` refusal, said as any other at a door), with nothing asked of the door, no building
  got ready behind it, no way looked for and no order given. That's as far off as the game
  offers one: a tap finds a door within the 160 m the near camera sees (`Doors.at`'s reach;
  before, a tap at the horizon could find one no one could see), the camera is 32 m behind the
  hero at the most, and 32 m more is for a hero moving while the command's on its way. Before,
  an `enter` was taken from anywhere on the door's map, and the host looked for the whole way
  there as it heard it: from 7.5 km off, minutes of one step (WORLD.md, *Navigation meshes*;
  the scaling plan's 1-25). A projectile whose target goes
  through fizzles. The orc, chasing someone who goes through a door or up the stairs within 3
  seconds of it last seeing them, follows them the same way; left on another map, it finds its
  way back through the links to its patrol. The player, set to fight someone who goes through,
  goes after them the same way.

Each weapon has one or more attacks, used in order of preference by whichever can reach, so a
weapon can have melee and ranged attacks (a staff that strikes up close and casts from afar
would be one line in weapons.js):

| Weapon | Attack | Reach | Damage | Blow lands | Lasts | Every | Stagger | Reaction |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sword | slash | melee | 4–8 | 380 ms | 760 ms | 1100 ms | 150 ms | slash |
| Staff | strike | melee | 3–7 | 330 | 700 | 1000 | 150 | strike |
| Wand | bolt | 7 m | 2–6 | 300 | 620 | 1000 | 150 | arcane |
| Grimoire | fireball | 7 m | 4–9 | 720 | 1100 | 1800 | 250 | fire |
| War hammer | smash | melee | 6–12 | 640 | 1100 | 1700 | 450 | crush |
| Bow | arrow | 13.5 m | 3–7 | 660 | 1000 | 1400 | 150 | pierce |
| Spiked gauntlets | punch | melee | 2–5 | 170 | 420 | 600 | 80 | punch |
| Spiked boots | kick | melee | 3–7 | 360 | 760 | 1050 | 220 | kick |
| Orc cleaver | hack | melee | 3–8 | 520 | 900 | 1400 | 200 | hack |
| Greatsword | cleave | melee | 7–13 | 520 | 950 | 1250 | 300 | cleave |
| Battle axe | chop | melee | 9–17 | 700 | 1200 | 1600 | 400 | chop |
| Mace | bludgeon | melee | 5–10 | 460 | 880 | 1300 | 300 | bludgeon |

The greatsword and the battle axe are no one's to start with: the smith, the armoury and the watch
sell them (45 and 40 gold), and a line of battle's two-handers carry them (core/host.js
`ROLE_ARMS`). Both are two-handed and swing as the war hammer does (its guard, blows and sound),
and over a fight strike about half again as hard as a sword, as the hammer does; the axe slower
and heavier.

The mace isn't in the character creator either: it's found (any foe's spoils as other gear is, and
the Order of the Bell's mace-brothers', core/spoils.js `bellMaceman`), and bought at a smith's, a
swordsmith's and the Master Swordsmith's (32 gold). It's one-handed, taken with any shield, and swung, drawn and hung
at the hip as the cleaver is (`animation: "cleaver"`). Over a fight it strikes about as hard as a
sword, a little slower and harder, but its blows stagger twice as long, and it **crushes**: a
quarter of each blow goes through armour (`crushing: 0.25`: an armoured foe's armour takes 0.75 of
its share off it; a foe in armour of 0.4 takes 7 of a blow of 10, not 6). Each of an attack's
`crushing` share counts the same way, the mace-brothers' morning stars' (`NATURAL.bellMace`) too.

Each mace has a **look** of its own, rolled on it as it's made (wherever it's found or bought:
core/gear.js GEAR mace `looks`, the last thing rolled on it) and kept with it, in the pack, in a
save and in a trade, two maces stacking only if they look alike; its card says it ("Looks like a
morning star: a spiked steel ball on a long haft"). It's one of five CC0 maces, each about as
likely: Poly Haven's ornate mace (`ornate`), Price's [W007] studded mace (`studded`), [W008]
star-headed mace (`star`) and [W004] composite mace (`bronze`), and Lucian Pavel's morning star
(`morningStar`), all from OpenGameArt but the first. It's only how the mace looks: every look fights
as a mace does. A mace found before maces had looks looks like the first. The Prior's Vespers has
none: it looks as his own.

| Spell | On | Reach | Casts in | Does | Cooldown |
| --- | --- | --- | --- | --- | --- |
| Vigor | anyone | 16 m | 500 ms | 8–12 hit points back | 4000 ms |
| Burn | an enemy | 16 m, in sight | 450 ms | 9–15, may set them burning | 2500 ms |
| Stun | an enemy | 18 m, in sight | 400 ms | can't act for 3000 ms (a boss half as long, and less each time) | 5000 ms |

(The rest, each school's tiers and the tomes' spells, are in docs/MAGIC.md.)

Both sides have 50 hit points. In play-testing (test/combat.test.js simulates fights on
generated worlds), a sword fight with the orc lasts about 10 seconds and the player usually wins
with a fair few hit points to spare.

### Legendary weapons (core/legendary.js)

Every legendary weapon has an effect of its own, apart from its bonuses, rolled on it as it's made
(gear.js `rollGear`; one made before effects has one all the same, `effectFor`, the same in every
game): Frostbind, Cinderburst, Earthsunder, Stormlash or Ruinblast (the user: "On legendary
weapons, each weapon should have a separate slot for an "effect" ... visual and flashy").

- **Its charge** (`CHARGE`, battle.js `#charge`): every blow struck with it (a swing, a shot, a
  bolt, a kick) fills it a mark, full after as many blows as it strikes in eight seconds of steady
  fighting (`chargeOf`: a sword's 7, a war hammer's 5, spiked gauntlets' 13; Swift's sooner blows
  fill it sooner still); thirty seconds without striking or being struck, and it's lost. Full
  ("charged", a chime, the player's own), the next blow that lands lets it loose on whoever it
  struck (`#unleash`), and it's empty again. Shown over the player's card beside where the
  Prismatic sigil shows (app/charge.js), not on the action bar: a ring of marks lit blow by blow
  in the effect's colour, its sign in the middle, pulsing full, flaring as it's let loose, and
  gone while it's empty (the user: "have something pop up like the sigil and go away/reset the
  charge after 30 seconds of not being in combat").
- **The effects** (`EFFECTS`), each as strong as the weapon's level (`effectAt`): its harm in
  proportion to it (a level-10 weapon's a tenth of a level-100's: the user, "a legendary of power
  10 has a weak effect versus a legendary of power 100"), times the wielder's power for their
  blows; how long it holds them, how far it reaches and throws, from a little at the first level
  to all of it at the highest. Warded against by their element (Ruinblast by none), never dodged,
  caught only on a spellward.
  - *Frostbind* (water): 10 to 16 harm, the foe frozen solid 0.5 to 2 seconds ("Frozen"), then
    slowed in frost. Ice spears close round them, a white-blue flash, shards and snow.
  - *Cinderburst* (fire): 12 to 18 harm, fire bursting 1.2 to 2.5 m round the foe, setting it
    burning, those round it six tenths of the harm and half the time set burning. Two rings of
    fire, flames, a scorch on the ground.
  - *Earthsunder* (earth): 12 to 18 harm, stone spears from the ground 1 to 2 m round the foe,
    throwing them down 0.4 to 1.2 seconds (those round it, six tenths of the harm). The ground
    cracks, dust, the camera shaken a little.
  - *Stormlash* (air): 14 to 20 harm, lightning leaping from the foe to 1 to 3 more within 6 m of
    the last, three quarters as strong each leap, each stunned a moment. A bolt from above, forks
    from foe to foe.
  - *Ruinblast*: 16 to 24 harm, an explosion 1.5 to 3.5 m round the foe (the nearer, the worse),
    hurling them back half to one and a half times as far as Explosion does. A white flash, a
    ring, the blast's own look and a great boom (the user: "explosive knockback ... knockback and
    some explosive damage").
- **Its look** (world/legendaries.js): in hand, the weapon glows its effect's colour and motes come
  off it all the time (frost misting, embers, grit sifting, sparks, a gold glow), many more trailing
  a blow as it's struck; put away, nothing. Each let loose has its sound (audio/catalog.js,
  *Legendary weapons*).
- **On any piece, a unique's** (core/rare.js `UNIQUES` `effect`; gear.js `effectOf`): a unique may
  have an effect of its own whatever it is, held or worn (the user: "Update unique effects to be
  possible on all items ... All wearable or wieldable items"): a helm, an amulet, a ring, a shield,
  boots. Its card says what it does (app/gearinfo.js `effectWords`), at its own level. Random
  legendaries are as they were: only a weapon rolls one, and only one of the five blows let loose
  (`BLOW_EFFECTS`).
  - *One of the five on a piece that isn't the weapon*: let loose by the blows of whoever wears it,
    whatever they strike with, as a legendary weapon's is (its charge their weapon's): the Last
    Link's *Cinderburst*, a ring hammered from the last link of Ashmaw's chain (docs/WILDS.md
    *Ashmaw*), and Bellsilver's *Frostbind*, an amulet of a link of the silver that bound Ashkhar
    the Bellbound (docs/WILDS.md *Ashkhar the Bellbound*).
  - *A ward* (`ward`: `WARD_CHARGE`, battle.js `#steel`, `#wardThrough`), let loose on whoever wears
    it by the blows they take: every blow that does them harm fills its charge a mark, full after 6
    (lost after thirty seconds without being struck); full, it's let loose on them at once. Two so
    far. *Stoneheart* (earth), the Heart of Harrowstone's (docs/WILDS.md *The Stone
    Golem*): every blow on them 4 to 10% lighter, always; full, their skin stone 3 to 6 seconds,
    every blow on them 35 to 55% lighter again and none able to knock them down or throw them (a
    shell the grey-gold of cut stone closes round them and holds while it lasts, shards and grit
    thrown off, a ring of dust, a stone's grind heard; "Stoneheart: your skin turns to stone!").
    Any ward's made of the same: its numbers (`guard`, `skin`, `harden`), what the wearer's told
    (`felt`), and its `element`, which says how it's drawn and heard (app/game.js `WARD_LOOKS`: the
    shell's, the shards' and the ring's colours, its element's casting heard). And *Knell*, the
    Bulwark's (the Prior of the Bell's kite shield: docs/DUNGEONS.md *The Prior's spoils*), a
    unique's own too: full, the shield rings out like the Great Bell, and whoever struck the blow
    that filled it, and every foe of its bearer within 1.4 to 2.4 m of them, stands stunned 0.8 to
    1.6 seconds (battle.js `#knell`; the stun its own, `toll`, not warded against as frost or
    lightning is). A gold flash and rings where they stood, gilt motes, and a bell's note, kept low
    (`legendKnell`: it rings often); "Knell: your shield rings out like the Great Bell!".
  - *A unique's own* (`unique`, never rolled on a legendary weapon), on every blow with no charge to
    fill (`always`: no charge shown, `charge.js`). Two so far. *Cleave*, Kingsplitter's (a
    great axe: docs/WILDS.md *The Orc King*): every blow up close carries on through every other foe
    within 2.6 m of its wielder and no more than 60° either side of the way to whoever it was struck
    at (battle.js `#cleave`), each struck half as hard at the axe's first level to four fifths at its
    highest (`share`), their armour's (a blow of its own, `cleave`: dodged and caught on a shield as
    any is), staggered half as long; a pale arc swept out to its reach and a spray off each it
    caught, steel heard ringing (`clash`); in hand, a cold steel glow, glints falling off it
    (world/legendaries.js, effects.js `legendCleave`). Its card: "Cleave: every blow up close
    cleaves on through every other foe within 2.6 m before you, each struck 80% as hard". In might,
    its share again of every blow's harm on half a foe more (might.js `CLEAVED`). And *Witchfire*
    (fire), Greenbrand's (a sword ground from Vharzul the Greenflame's horn: docs/WILDS.md *Vharzul
    the Greenflame*): every blow up close sets the foe struck burning (battle.js `#witchfire`), and
    the fire leaps on from them to the nearest foe not yet caught within 4 m, once at the blade's
    first level, twice at its highest (`leaps`), each struck a third as hard to three fifths
    (`share`), their armour's, fire's (warded against fire, the less), and set burning too; a green
    flash and green flames off the foe struck, a tongue of green fire leaping on to each it caught,
    heard as a Cinderburst (`legendCinderburst`); in hand, a green glow, green flames licking up off
    it (effects.js `legendWitchfire`). Its card: "Witchfire: every blow up close sets the foe struck
    alight with green fire, leaping on to the 2 nearest foes within 4 m of them, each struck 60% as
    hard and set alight". In might, as a cleave.
  - *A unique's own, with a charge* (`unique` without `always`): *Toll*, Vespers' (the Prior of the
    Bell's war mace, its charge a mace's, 6 blows). Full, the blow rings out like the Great Bell:
    every foe within 1.6 to 2.6 m of the one struck takes 8 to 18 harm at the mace's level (its
    `damage`, as the five's), is thrown back from it (the one struck, away from its wielder) 0.3 to
    0.55 times as far as Explosion throws, and stands stunned 0.7 to 1.5 seconds (battle.js
    `#unleash`, its reaction a crushing blow's). A gold flash, rings, gilt motes, the foes flung, and
    a bell's note over a thump, kept low (`legendToll`: it rings every few blows).
  - *Graded* (`graded`: the Prior's, rare.js `UNIQUES` `graded`; legendary.js `GRADE`, `rollGrade`):
    each is made with a grade of its own, 0 to 1, the finest the rarest: a random share to the power
    2.5 (about one in twelve in the top fifth, one in twenty-five in the top tenth, the average 0.29).
    Its grade sets how many bonuses it rolls (a legendary's 3 to 5: gear.js `rollGear` `grade`) and
    how strong (each halfway between its roll and the grade), and its effect's numbers (`graded`: a
    toll's or a knell's stun 0.6 to 1.6 times as long, its reach 0.85 to 1.2 times as far: a
    level-100 Vespers' stun 0.9 seconds at the poorest, 2.4 at the finest). It's kept with the piece
    (progress.js `thingOf`; two of different grades aren't one stack) and carried into the fight
    (might.js `fighterOf`: `legendary.grade`, `ward.grade`). Its card says how true it rings
    (`gradeWords`: flat, dull, clear, true, "as true as the Great Bell itself") and its grade out of
    100. Bound as any unique is, but he gives up one or the other each time he falls, so throwing
    one away isn't for good (app/pack.js).
  - *One of each at most* (might.js `fighterOf`: `legendary`, `ward`): the weapon's first, then
    each piece's as they're worn. Each counts in their might (`warded`: what it keeps off, its stone
    skin's share of a fight at one blow every 1.5 seconds).

### Duels (core/host.js DUEL; core/battle.js `dueling`, `truce`)

Two players can fight each other by a duel, in any world. One asks the other from the Party
menu's Players tab (**Duel**; "Challenged" while they're asked), within 40 m on the same map; the
other is shown "*Name* challenges you to a duel." with Accept, Decline and Ignore, and has 30
seconds to answer. Asking back is saying yes. One asking at a time, and one duel at a time, for
each player. The command is `duel` (`do`: `ask` with `who`, `accept`, `decline`, `yield`,
`accepting` with `on`); the host tells each of the two by a `duel` event (`asked`, `sent`,
`declined`, `unanswered`, `lapsed`, `begun`, `over`), which no one else hears.

- **It begins** three seconds after it's accepted. From then the two heroes and their companies
  (their hired adventurers, their companions, whatever they've called to their side) are enemies
  of each other and of no one else: in one party or of one people though they be, and whatever
  their peoples' war. Nobody else can be struck by it or join it, and a blow in it makes no
  enemy of the other's people, so a town's guards stay out of it.
- **It's over** when one yields (**Yield**, where Duel was), when one's hero is felled by the
  other's side, when the two are 60 m apart or on different maps, or when either leaves the
  world. Both sides are at peace again at once: what each held against the other is let go.
- **No one dies of it.** A hero felled in a duel, and anyone of a company felled in one, is down
  three seconds and up where they fell with three tenths of their health (battle.js
  `DUEL_DOWN_MS`, `DOWNED`): not woken in the market square, no wound for a follower, no
  companion lost. Nothing's won either: no spoils, no skill learnt by its blows, no favour owed,
  no request counted.
- **Accept duels** (Game options, Chat and players; on to start with, kept with the game's
  settings) is told to the host when it's off. A player who isn't accepting duels is never
  asked: whoever tries is told "This player is not accepting duels.", and they're shown nothing
  at all. Nor can they ask anyone while it's off.
- **Where players fight only by a duel.** A world's rule `pvp` is `war` (players of peoples at
  war are enemies, as ever: every world a browser hosts, and a server's `company` worlds) or
  `optin` (a server's `shared` worlds, docs/SERVER.md *A world's preset*): there players and
  their companies are never each other's enemies unless they're in a duel.

A game sent views is told its own duel in its summary (`duels`), so it knows whose enemy it is
without a copy of the world. Tests: `test/duel.test.js`, and two browsers in
`e2e/together.spec.js`.

### Riding (core/mounts.js)

A player buys a horse at a stable and rides it (the owner: "Players should be able to purchase a
horse from a stable and that provides an item called a "mount whistle" that can be used to call and
dismiss a specific purchased mount").

- **Stables.** Every town, city and capital of every people has one, by a road in: the house
  nearest where a main street comes into it, out towards its edge, made over (setpieces/town.js
  `STABLE_OUT`). It's built by the human kit in every people's own wood, paint and roof (art/kits/
  landmarks.js `stable`, `STABLE_LOOKS`: a human one's roof the street's, clay, slate or shingles):
  a long, low, boarded range of stalls open to its yard, half doors in a colour, a hay loft's hood
  and hoist over them, a vent on its ridge; a trough and a hitching rail either side of the middle
  of its yard, kept clear (`STABLE_CLEAR`), hay bales, its horseshoe sign and a lantern; a fenced
  paddock and a haystack behind it where its lot is deep; on a plank deck on piles over a lizard
  town's lagoon. Far off it's a low barn of its people's colours (far/shapes.js `stableShapes`,
  `FAR_STABLE`). Its stablemaster stands
  before it (townsfolk.js `stablemasterOf`, role "stablemaster"; dialogue.js `stablemaster`) and
  sells a horse for 400 gold (mounts.js `STABLE`), and brings back a fallen one for 100, whichever
  stable it was bought at. What's paid is the host's (host.js `#stableService`), never the game's.
- **A horse and its whistle.** Each horse bought comes with a mount whistle of its own (progress.js
  ITEMS `mountWhistle`, its `horse`): its coat (bay, grey, dapple grey, palomino or white), its mane
  (the light hair or the long dark mane, tinted one of its colours), its name, all drawn for it as
  it's bought (`horseFrom`, the same on every copy of the world), and whether it's fallen. A whistle
  never stacks with another's, and it's bound to its owner (progress.js `bound`): never sold,
  dropped, given or traded. A player may have several; only one is out at a time.
- **Calling it.** Blowing a whistle (host.js `#whistle`) calls its horse up out of the ground in a
  ring of light at its owner's side (battle.js `mount`: at the horse's left, where they stand,
  `MOUNT.beside`; its right where that's blocked), only out under the open sky (the town's map:
  not indoors, nor in a dungeon or a cave), never in a fight (`#beset`), nor once it's fallen. They
  wait while it rises (`MOUNT.rise`), then get up into the saddle (`mount`, the rider's clip) and
  ride. Its health is its rider's times `MOUNT.health`, rising as theirs does.
- **Riding.** It carries its rider at a trot as they walk, `MOUNT.walk` times as fast as they'd
  walk on foot (3.7 m/s to 1.7), and at a gallop as they run, `MOUNT.run` times as fast as they'd
  run (13.4 m/s to 7.9), and in between as they speed up (mounts.js `carried`; battle.js `#move`).
  A run on horseback takes none of their stamina: it comes back as at a walk, and they gallop on
  with none left. Blowing the whistle again (or its Action Bar slot: the whistle whose horse is
  out, else the first standing) gets them down at its side and it sinks back into a ring
  (`dismount`, `sinking`).
- **Fighting.** Any blow, spell, throw or ability gets them down first, quickly (`MOUNT.hop`), and
  what they were doing is done once they're down (battle.js `#horseback`: a spell cast then); the
  horse sinks away. Going through a door, or carried off by magic, it sinks where it stood
  (`#unhorse`). They can't camp or emote on horseback (REFUSALS `riding`).
- **Struck on horseback.** Blows aimed at the rider land on the horse (`carries`, `#horseStruck`;
  its health a brown bar under theirs, hud.js `setMount`): nothing of them touches the rider, nor
  are they staggered or knocked down. At none left it falls dead (`fallen`), throwing them off
  (TOSS's throw times `MOUNT.thrown`, away from whoever struck it) and down a while, lies dead
  `MOUNT.fall` ms and sinks away; its whistle says it's fallen (host.js `#horseFell`) till a stable
  brings it back.
- **Drawn** (world/mounts3d.js): Malbers Animations' realistic horse (beasts/model.js MODELS
  `horse`, the catalog's beast-horse and its skins), trotting at a walk and flat out at a run,
  rising and sinking through the ground, dying as it falls. Its rider's posed on it from the rider's
  clips (characters/riding.js, the catalog's beast-horse-rider: retargeted onto their own body,
  their pelvis where the clips have it over the horse, its seat under the horse's CG bone as it
  bobs), getting up and down from the side they do it from. Riding, they sit in the saddle's
  seat, between its pommel and its cantle: 0.17 m behind where the clips have their pelvis, which
  on this saddle is against the pommel (riding.js `SEAT.back`; sat back as their feet go into the
  stirrups, and forward again as they come out). Their feet are in the stirrups at
  every gait, whatever their legs' length: each leg's bent to put the ball of the foot on its
  stirrup's tread, as the saddle hangs from the horse as it goes (mounts3d.js `STIRRUPS`; from the
  shortest human's legs, 0.78 m, nearly straight, to the tallest elf's, 1.22 m). The horse wears
  its bridle and reins, and the rider holds them: each hand closed in a loose fist round its rein
  (fitted to their own hand, as a held haft is: grip.js), the thumb over the curled index finger,
  and the rein's end coming out of the top of the fist under the thumb (characters/riding.js
  `REIN_HOLD`, `pinchOf`), as far as their feet are in the stirrups; else the reins hang on its
  neck as its clips have them (mounts3d.js `REINS`). The camera looks a little higher at them
  (`HORSEBACK.camera`). The horse is got ready before it's called: while the player carries a
  whistle, its model and its rider's clips are read ahead (fetched in the background, as what's
  predicted is), the horse itself is made and its shaders compiled, hidden (mounts3d.js `ahead`),
  and its model is kept, called or not, so it rises out of its ring as itself and not as its
  stand-in; short of memory (the memory guard up a level) it's read but not made, and let go of
  with the rest. Another player's, in the same world, is fetched and kept, and read when it's
  called. Without the licensed models a bay built in code stands in (looks.js
  `horse`) and the rider's sat on it as on a bench. A horse is shown once it's ready to draw: made
  hidden, its shaders compiled in the background where the browser can and its pictures sent
  (view.js `prepare`, `upload`), the one it takes the place of drawn till then (the stand-in, once
  the model's read, carrying on from where it was: mounts3d.js `#ready`). The model's shaders
  compiled as it was first drawn held a frame up 3.1 s on an iPhone (a player's debug log,
  2026-11-10). Its model, and the rider's clips, are asked for as anyone calls a horse, and asked
  for again every `ASK_AGAIN` seconds while a horse is out and either isn't had: the model's let go
  of like any other while no one rides (beasts/model.js `forgetModels`: after `MODEL_LINGER`, or at
  once by *The memory guard*), or couldn't be read. Asked for only once, every horse called after
  that was a stand-in for the rest of the game (a player's party on an iPhone, 2026-11-11).
- **Heard** (audio/catalog.js "Riding"): the whistle, the ring opening and closing, the saddle,
  its hooves a stride at a time, its whinny as it comes, and its fall.

## Drawing the world

### The view (world/view.js)

A WebGL renderer with ACES tone mapping, a sky and fog, light from all round (below) and a sun
whose shadow map follows the player (a little ahead of them, where more of the ground is in view,
the further out the more: up to 12 of its 24 metres). The camera starts behind the player, as
far back as the screen's held (view.js `startDistance`):
- **On a PC or a screen held sideways,** 10.5 metres back (`DISTANCE.start`), looking down 12
  degrees from the horizon (camera.js `PITCH.start`) at a point 2.4 metres up, a little over their
  head (view.js `LOOK_UP.sideways`, `lookUpFor`). So they stand in the lower middle of the
  picture, the camera looks over their head at the ground from 7 metres ahead of them on, and a
  name board over a door they've walked up to is in it: one 5.3 metres up (a barracks', on its
  floor above) with them standing 5 metres from it, its top a tenth of the way down. (Before,
  from 5.5 metres 25 degrees down at their middle, it was out of the picture, and so was the top
  of the door. And from 5.5 metres 15 degrees down at their middle, their own head and shoulders
  hid what was straight ahead of them 5 to 25 metres off.) It looks that far up from the start's
  distance or further; nearer them, zoomed in or drawn in by a wall behind them, the point comes
  down to their middle with the camera, so they're kept in the picture. And it looks that far up
  looking out across the land, 12 degrees down or less (`LOOK_UP.level`); tilted down onto them,
  the point comes down to their middle, there from 35 degrees down (`LOOK_UP.down`, the higher
  view the camera once started in).
- **On a phone held upright,** 5.5 metres back (`DISTANCE.upright`), looking down 15 degrees
  (`PITCH.upright`, `startPitch`) at their middle (0.8 metres up: `LOOK_UP.middle`), which the
  upright framing (below) makes about 21 degrees from 7 metres, low over their shoulder.
- **Indoors,** at their middle, under the ceilings.

It zooms between 5 and 32 metres, from any side (`yaw`: from the south, looking north, to start
with). Looking out to the horizon draws more than looking down: in the browser tests' software
renderer the start view draws about half the frames a second that 25 degrees down from 5.5
metres did, nearly all of it the near world between 30 and 160 metres off (the ground, trees,
undergrowth and water there), so the tests have more time (contribution.md). On a device that
can't keep up, Adaptive draws fewer pixels. On a phone held upright it looks down more steeply from further back
(below), measured against 35 degrees (view.js `PITCH`). **The opening fly-in** (view.js `fly`,
`FLIGHT`; game.js `#flyIn`): as a player comes into a world (a new game, Continue or joining
one; not after a death, a door or a dungeon, and only out of doors), the camera starts 110 metres
off, looking 85 degrees down (as steeply as it goes), north up as on the map, and comes down to
its place behind the player over 4 seconds, eased in and out (no frame taking it on more than
0.1 s, so a slow first frame doesn't skip it).
Anything the player does brings it down at once: a key, the wheel, a tap or click let go of
(after it's done what it was for, aimed as the flying camera saw it), the stick or the keys
steering, or a controller (padplay.js). Game options, Camera, **Opening fly-in** (on) turns it
off; the quick start straight into a game, `?play`, leaves it out unless `&flyin` is added.

**The sky** (world/sky.js), outdoors, at the time of day (Day and night, below): deep blue
overhead paling to the haze at the horizon (the fog's colour, so the world's far edge melts into
it), the sun where the shadows come from (a bright disc in a warm glow, gone once it's set), the
moon on the other side of the sky (its disc lit as much as its phase has, its seas darker, a faint
glow round it), the stars at night (one in some of the cells of a grid over the sky, twinkling;
none where the grid's cells are smaller than a pixel), and clouds drifting slowly across on the
wind, soft-edged, white where the sun's on them and grey-blue underneath, thinning towards the
horizon, lit as the sky is (gold at dusk, grey-blue at night). It's one
dome round the camera, drawn first and behind everything (it writes no depth), in the picture's
own colours (untouched by the tone mapping, as the fog and the background are): a gradient, the
sun, and two reads of a small tiling texture of noise (128 texels) for the clouds, drifting at
their own speeds, so it costs little even when it fills the screen. Worked out in the picture's
colours, it's put out in light's when it's drawn into a texture rather than onto the screen (the
light from all round is drawn from it, and so is the world behind the open pack, where the sky
was once pale grey, turned into the picture's colours twice). Indoors there's none.

**The light from all round** (world/environment.js). Every lit material (in three.js r186 the
buildings' and the ground's as well as the characters') takes the light on its shaded side, and
anything shiny its reflection, from one environment map. Outdoors it's the game's own sky above
(the dome, clouds and all) and the sunlit ground below (a warm grey); indoors, a dim room of
warm plaster and dark boards, lit low on one side by a fire and from above by lamps. Each is
drawn once, when the view's made, into a map 128 pixels a face (3 MB for the two), both the same
size, so going in or out changes only which is read, never a shader. Out of doors in the world,
the sky's is drawn again as the day turns (Day and night, below). They replace a
photographer's studio room (6 MB, twice as long to make) and a hemisphere light, under which a
white wall in the shade got twice as much light as the sun gave it in the open, so nothing had a
sunny side and a shaded one, and steel mirrored grey walls. Now, outdoors, a wall in the sun gets
about three times the light of one in the shade, which is sky-blue (the sun a little stronger,
3.5, to make up the sunny side's share); steel mirrors the sky and the ground; indoors the light
is warm, and dim (a little over half as strong): a room's own flames and the daylight through its
windows light it (Inside the taverns, below). The character maker keeps a studio's light of its own (made as it's got ready on the
title, let go when it closes), so colours are chosen as they are.

**Glows** (lamps, faerie fire, lava: world/art/engine/atlas.js glowMaterial) are shown in their
own colours, untouched by the tone mapping, as the flames indoors are, not dulled and paled to a
lit surface's.

**Steady shadows** (world/shadows.js). The sun's shadow map moves in whole texels across the
sun's own view as it follows the player, so its texels stay put on the ground and shadows' edges
stand still as the player walks. (Whole texels along the world's own axes, as it once moved,
aren't whole texels to a sun looking down at a slant: edges crawled.) As the day goes, the way
the shadows are cast from follows the sun (or the moon) round only in small steps
(`stepShadows`: a ninth of a degree, about every second and a half by day), so the map's texels
stay put between them; a map turned a little every frame drew every shadow's edge a little
differently each frame, and all of them shimmered as if in the wind. Shadows fade out over the
outer fifth of the map rather than stopping along a straight line, which shows when the camera's
drawn back or looks towards the horizon. Their soft edge (about 5 cm on medium and high) is
about the sun's own: the half-degree sun blurs a 2 m figure's shadow by 2 cm, a house's eaves' by
7 cm.

**The shadow maps the view's own** (world/shadows.js `shadowMapOf`). three.js makes a light's
shadow map the first time it's drawn into, if its shadow has none: a depth picture, which the
lit shaders read (compared and filtered by the graphics card), and with it a colour picture of
four bytes a texel that's drawn into every time and never read, 4 MB for the sun's map on Low and
16 MB on Medium and High. The view makes each map first (the sun's whenever its size is set, a
lamp's cube with it), the same in every way but that colour picture, a byte a texel, the least a
render target can have: 1 MB and 4 MB. It's set up as three.js r186 sets its own up
(`WebGLShadowMap`), so `test/light.test.js` has three.js make its own beside it and fails if
they're alike no longer: a newer three.js that sets its maps up otherwise is noticed there.

**Shadow maps drawn with only what they need** (world/shadowpasses.js; the terrain plan's M7k).
three.js asks each mesh whether it's in a shadow camera's view, with that light's own frustum;
the view answers for the sun and the lamps (`watchShadows`):
- **A chunk's buildings** are merged into one mesh (town3d.js `joined`), which keeps where each
  building's corners are in it (`runsOf`: a run for each building, things in no building in runs
  no more than 16 m across). A lamp's shadows (six views from its flame, out to its reach) and
  the sun's draw only the runs in their view, as a few draws of the mesh's parts (runs within
  1,500 corners of each other drawn as one), or none. A lamp in an elven town drew a million
  triangles each time its shadows were drawn again; it draws what's within its reach.
- **Something small** (a character, a creature, what they carry: 6 m round or less) is drawn
  into the sun's shadows only if its shadow may fall where the camera looks this frame
  (`setShadowView`): round it and as far down the sun's light as its shadow can fall (up to
  40 m, longer the lower the sun). A creature out of view behind the camera cost 40,000 to
  80,000 triangles in the sun's shadows. The lamps' shadows, drawn only every few frames, keep
  everyone in reach, so the shadows don't lag when the camera turns.
- **Characters** (the terrain plan's M8) are drawn into them with their fewest triangles, near or
  far (`castCheaply`, characters/character.js): the whole body's far level (under its clothes
  too), a far thinner hair and what hangs from it (a skirt, a cloak); what's fitted over it
  casts none of its own, a draw into each shadow map for the body, not one a garment. A player
  cast 45,600 to 49,100 triangles into the sun's shadows and casts 7,500 to 8,300 or fewer; a
  follower, the orc or a wild one 4,700 to 7,100 where they cast 41,000.
- **Creatures drawn from a model** (beasts/model.js) cast theirs from their least detailed level
  alone, its meshes (a part of several materials; the Order of the Bell's body and cloak) joined
  into one and drawn with about three tenths of its triangles once they're made (`shadowShape`,
  `SHADOW_DETAIL`): a draw into each shadow map, made once for everyone drawn from the model.
- **What's seen is the same:** what's left out lies outside a shadow map's view, or casts where
  the camera doesn't look; characters' shadows are drawn from fewer of the same triangles, a few
  millimetres out where the shadow map's texels are centimetres across.

**The far land and the haze** (world/far/, world/fog.js; the terrain plan's M6a). Outdoors the
world's drawn twice over each frame:
- **What's far first,** with a camera of its own (from 40 m out to half as far again as the far
  land reaches): the sky's dome, and the far land, ground out to the horizon round the player.
- **Then everything near,** its depths forgotten, over it, with the camera that sees 160 m.
- **The far land** is levels of ground, each a square of 64 by 64 cells round the player, the
  finest 8 m between its corners and 512 m across, each level out twice as coarse and twice as
  wide (a geometry clipmap: Losasso and Hoppe), three of them on low (out to 1 km), four on
  medium (2 km), five on high (4 km); one draw call each, 8,192 triangles. Each cell is split
  along whichever of its diagonals is the more level (far/levels.js `splitAlong`, worked out
  with its heights), so a ridge or a valley runs along the triangles' edges; split the same way
  everywhere, any running the other way was drawn as a row of teeth from high up.
  - **Its ground** is the land's as seen from afar (core/terrain/height.js `distantHeights`):
    lakes and the sea carved in and lying flat at their level; no rivers. Each level's edges are
    eased into the next one's (every other corner halfway between its neighbours), so they meet
    without a crack.
  - **Its still water** (the terrain plan's M7d-2). Each corner has how deep the water is over the
    land, and on land how far below it the nearest water's surface is (less than 0, both up to
    4 m). Between corners that's 0 just where the shore is, so the shore is drawn there, sharp
    across a pixel: it follows the land in curves, not the corners in 8 m steps. The water looks
    as the water nearer does (water.js `STILL_WATER`): its own colour over its bed, the bed seen
    through it where it's shallow (red taken out first, so the shallows are green); the sky from
    the same blurred map, as much as the water nearer reflects at that roughness and that
    glancing a look; and the sun's glint. So a lake or the sea far off reflects the sky and the
    clouds and pales to the horizon, and meets the water nearer without a band.
  - **Worked out off the page's thread** (far/far-worker.js), a level at a time, about 10 ms each
    on a desktop; as the player walks, the finest moves every 16 m, the coarsest every 256 m.
  - **Hidden where nearer ground's drawn:** each level is lifted out of sight inside the next one
    in, and all of them within 112 m of the player, where the chunks' ground is. Lifted, not
    sunk: what's lifted, and the walls left round it, face away from the camera, so the GPU
    drops them before drawing a pixel (sunk, they faced it and covered the lower half of the
    picture, all drawn over again by the near ground: a sixth of a slow frame).
- **Its colour is the ground's as seen from afar** (ground.js `farGround`): the lands', the
  homelands' and the grass's patches, rock where it's steep, each texture its average colour
  (one tiling every few metres is a pattern, not a texture, from a kilometre off). The far land
  works it out at each corner (in the vertex shader: some 13,000 to 21,000 corners, not the half
  of the picture's pixels it covers, a dozen texture reads each) and blends between them; the
  chunks' ground turns to the same, a pixel at a time, from 100 to 150 m in front of the
  camera, so where the far land takes over no seam shows.
- **The haze** thickens the further off, exponentially, from 20 m (none nearer) to all but gone
  (95 %) at the far land's edge, as air does: so the near world is clearer than it was (15 % at
  130 m, where the old fog was all there was), and hills, the volcano and the plains show
  kilometres off, paling into the sky's own colour at the horizon. Fogs nearer than 400 m
  (indoors; the labs, which don't see far: View's `far`) are linear as before.
- **What stands up near the player** (buildings, trees, rocks, folk) fades out a few pixels at a
  time from 128 to 154 m in front of the camera, before the near camera stops and would cut it
  through. The ground doesn't: it goes on into the far land. Nor does the water: it goes on to
  where the near camera stops, its ripples gone by 128 m, and the far land's water and the far
  rivers, which look as it does there, take over. (It used to fade out too. Where it had gone,
  the bed under it showed, or nothing at all: looking down on a lake from high up, the bed was
  past where the near camera stops before the far land began, so the sky's colour showed
  through in dots.)
- **Costs** (medium, the browser tests' software renderer): 4 to 8 more draw calls and about
  50,000 more triangles a frame outdoors (the far land's 32,000, and more of the near world
  showing through the thinner haze); indoors, none.

**The look of the lands** (world/look.js, world/fog.js; the terrain plan's M6b). Each land has
a look of its own (`LOOKS`), which the world takes on round the player:
- **What a look is:**
  - the sky overhead and at the horizon (the haze's colour too, so the far land melts into it);
  - the sun's colour and strength;
  - the mist in the low ground: how thick it is at its floor, how high its floor lies over the
    ground round about (the average within 80 m), and how quickly it thins going up;
  - a grade over the picture: a tint, and colour turned up or down.
- **Some of them:**
  - the meadow is the day as it was;
  - farmland and the savannah are warmer and golden (the savannah's horizon dusty gold);
  - marshes lie under a thick, low mist, paler and greyer;
  - the elves' woods are cool and bright, a blue mist among the trees;
  - the darkwood's sky is violet, its sun weaker, its colours drained;
  - the badlands and the volcano's ash are red, the ash's sky grey-brown;
  - snow and the mountains are clear, white-blue, a little drained.
- **Blended and eased.** The look is the lands' within 80 m of the player, the nearer the more
  (so it changes smoothly as they walk), and it eases towards that over 1.5 s. Indoors there is no
  mist and no grade; out again, the land's look comes back.
- **The mist** is worked out exactly for each pixel: how much mist the line of sight passes
  through, from the eye's height to the point's (the integral of an exponential), so a valley seen
  along is hazy, the same valley seen from the heights is hazy only below, and the heights are
  clear. It's only under the far haze (outdoors, in the game), and costs a few sums a pixel.
- **The grade** follows the ACES tone mapping (three.js's custom tone mapping: ACES, then the
  tint and the colour). It's applied before the haze, so the far land and the sky, which are the
  look's own colours, aren't tinted twice. With no grade (the meadow, indoors, the labs) the
  picture is as before.
- **Shared values.** The mist's and the grade's values are put into every three.js material's
  uniforms once, before anything's drawn, as the same objects, so setting them sets them
  everywhere. Going in and out still makes no new shader programs.
- **Through the day** (below), the look's sky, sun and grade are the day's: the look's by day,
  dawn's and dusk's colours either side of the sun's rising and setting, the night's after. The
  light from all round is drawn from the look's sky at the time of day.

**Day and night** (core/daytime.js, world/daytime.js; the terrain plan's M7e):
- **The clock.** A day is 60 minutes of play, kept by the war's own clock (a turn a minute, and
  the time into the next), so it needs nothing kept of its own: whoever holds the world keeps it,
  it's saved with the war, sent to whoever joins in the war's state and checked with it, so every
  player has the same hour; it stops when the world's paused, as the war does. From midnight: the
  night to minute 7, the dawn to 11 (the sun rising at 9), the day to 47, the dusk to 53 (the sun
  setting at 50), the night again; a new world starts at mid-morning (minute 18). The moon turns
  through its phases over eight days, a quarter full and waxing in a new world. `daylight(time)`
  (1 by day, 0 by night, even through the dawn and the dusk) is what the rules will go by.
- **The sun's way:** rising in the east, over the south (56 degrees up at noon), setting in the
  west, evenly; under the north through the night, quicker, but as slowly as by day near the
  horizon, so the dusk and the dawn come on as slowly as the sun sets and rises.
- **The sky's colours:** the land's look by day; either side of the sun's rising and setting,
  dawn's pinks or dusk's golds at the horizon (over about four minutes); a deep blue at night, a
  little lighter under a full moon; the stars fading in and out with the night.
- **The light:** the sun's, warm and low at either end of the day, coming on over a few minutes as
  it rises; at night the moon's, cold and blue-white (full, a strength of 1 against the
  sun's 3.5; new, 0.3, from the stars), its shadows paler than the sun's. The two are handed
  over at the horizon, where neither gives any light. The light from all round falls with the sky
  (its colours, and the ground under it lit as the day is), drawn again into its map (128 pixels a
  face: 36 small draws) once the sun's moved (by 0.03 radians: about every 25 seconds by day) or
  the sky's changed enough since it was last, at most every two seconds (at once after a big
  change); every lit material takes it, the far land too, with no new shaders. At night the picture's exposure is half as much again (the eye used to the
  dark), so a full moon's night is blue and readable, a new moon's dark.
- **What's lit by the sky alone** (the chimneys' and the volcano's smoke, the falls' mist, the
  sunlit motes (pollen, dust, snow), the clouds, the far trees) is as dark as the sky's light,
  from one shared value; fireflies, wisps and embers glow on.
- **Indoors** the daylight at the windows (the sun through them, the beams of light) falls with
  the day, none at night, and the glass shows the night's sky as it goes (dark blue, faintly
  moonlit: interiors3d.js `NIGHT_PANE`); the exposure is the day's.
- **Lit windows** (the buildings' atlas, below: `WINDOW_LIGHT`, `daytime.js` `windowsAt`): from
  three minutes before the dusk to the night's start, the town's windows come on one after
  another; all night they're lit (some going out after midnight), and through the dawn they go
  out.
  - **Their light on the ground** (terrain plan M7j-3; `world/windowpools.js`): in front of each
    lit window a pool of warm light lies on the ground, widest and brightest at the wall's foot,
    fading out as it spreads (1.6 m out from a window at the foot of the wall, 3.4 m from one 4 m
    up, fainter the higher it is; none from one over 7 m up), coming on, going out late and
    flickering with its own window (`atlas.js windowOn`: the windows' glow and the pools share
    it). The windows are the upright panes the atlas finds as a building's merged (`toAtlas`'s
    `panes`: each pane's middle, the way it faces out from its building's middle, and its seed;
    not a lantern's glass or a bottle's, `PANES`). A chunk's pools (and the start town's) are
    one mesh lying on the ground and added onto it, a few corners a window; by day not drawn at
    all, and fading out from 35 to 80 m off. Its shader's made at load (the chunks' primer). The
    peoples whose windows are dark (the cat folk's, the orcs', the lizard folk's) or glow on
    their own (the dark elves') have none.
- **Fire** (world/fire.js, lights.js, firelight.js, kits/torches.js): every fire in the game is
  drawn and lit the same way, from a candle to a fire spell. You asked for wavy, realistic fire
  ("Real fire is kind of wavy"), each fire its own light ("Shouldn't the torches and the spells
  be their own independent light sources?"), and the candles, chandeliers and spells to share it.
  - **Where:** torches in iron brackets either side of a keep's door (a capital's too) and of a
    gatehouse's way through, inside and out; the lanterns by taverns' and town halls' doors, and
    lamps on iron posts round the market of a town or bigger (`kits/props.js` lamppost: either side
    of each main street where it comes in, and in the market's corners; about two in a town, six
    in a capital); a brazier by each pair of guards at a town's roads out, across the road from
    their banner (`core/war/muster.js` `braziersOf`, drawn with the banners: `banners3d.js`);
    braziers at the neutral sites' shrines and torches on posts at their camps; every people's
    smithy's forge (and the orcs' braziers and their forge's burning chimney top, the cat folk's
    kiln); the war camps' fires; indoors, every hearth, forge, candle and wheel of candles. A kit
    marks each (a built piece's `userData.lights`: [x, y, z, kind], and for a torch on a wall the
    way out from it), and `lightsOf` finds them in the world.
  - **The flame** (`FIRES`: candle, lantern, torch, brazier, camp fire, hearth, forge, spell):
    several tongues a fire (a torch's 3, a camp fire's 8), each a strip of six segments (twelve
    for one taller than a man) turned to face the camera. Each rises from the fire's foot,
    twisting round its middle as it goes and drawing in towards it, leaning downwind more the
    higher it is, licking (a wave running up it) and growing and falling back on its own. In the
    fragment shader noise rises through each tongue, warping it from side to side and eating it
    away more the higher up, so its tip breaks off; it's hottest low in its middle and coloured as
    a glowing body is (red, orange, a white-yellow heart), drawn premultiplied so its heart adds
    light and its sooty edges hide a little of what's behind. Three reads of a small tiling noise
    texture made in the game (128 pixels). Fewer tongues from 8 m off, none past 140 m (its glow
    is left).
  - **How it burns** (`fireSignal`): a fire puffs as buoyant flames do, about 1.6 / √(its width)
    times a second (a torch 5.6, a camp fire 1.8): each puff grows slowly and collapses quickly,
    its own size, the rate wandering a little; and a slow gust, mostly calm, sets how hard it
    puffs and how far it leans in the breeze (`FIRE_WIND`: the flags' breeze, a gust sweeping
    along a row of torches). The same sums run in JavaScript and on the GPU, whole numbers only
    hashed, so 32-bit floats give the same within a fortieth of a puff.
  - **Embers and smoke:** embers rise from torches, braziers and camp fires as their plume
    carries them, cooling from yellow to red, a few pixels at most, none past 30 m; a thin wisp of
    smoke over a torch, a fuller column over a camp fire, their undersides lit by the fire at
    night (smoke.js `SMOKES`).
  - **Its light rises and falls with it** (`lightNow`): far steadier than the flame (each puff at
    most 5% either way, the gusts about 11%), a little higher as it stands taller, leaning with it,
    about 2,000 K (a candle's warmer). A torch on a wall lights it from a quarter of a metre out.
  - **Each its own light** (view.js `lightNear`): the two that matter most where the player is
    (a spell's first, then the nearest) are the view's two real lamps, lighting the folk and
    everything else and casting shadows; up to 16 more near the player each light the world's
    buildings, ground, trees and folk on their own (`FIRE_LIGHT`, a point light's sums added to
    every lit material's shader once, `fireLit`; read as a list, so no shader's made again
    however many there are), nothing lit behind the wall a torch is on. Torch 4.5 candela,
    reaching 11 m; lantern 3, 9 m; brazier 6, 12 m; camp fire 8, 14 m. Torches and lanterns are
    lit at night; braziers, forges and camp fires day and night.
  - **Against the dark** (view.js `NIGHT_FIRE`): the eye opens up at night, so firelight that's
    lost in the day stands out after dark. Out of doors every fire's light is three times as
    strong at night as by day and reaches a third further (a torch 15 m, a camp fire 19 m),
    coming on as the windows do through the dusk, so a lamp's pool of light shows on the street
    under a full moon and a camp fire lights its tent. A spell's flash is as bright as it's made
    whatever the hour; the Light spell's globe is lit as a fire is (13.5 m at night).
  - **Lamp shadows** (QUALITY `lampShadows`): on High and Medium the first lamp (a spell's, or
    the nearest fire) casts shadows, on Low none (a 256-pixel cube map; each shadowed lamp is 5
    taps of its map in every lit pixel, so only one, as the research found phones can afford).
    It's drawn again when the lamp lights another fire, and then every few frames drawn (every 2
    on High, every 4 on Medium: frames, not the game's steps, so a frame that took several steps
    costs no more), so the shadows of the folk and the stones round a camp fire dance with the
    flame without being drawn every frame. Which lamps cast shadows follows the quality the player chose, not the level the
    game drops to while keeping up, so no shader's made again while it's struggling.
  - **The fire lab** (fire-lab.html): a torch either side of a door, a brazier, a camp fire,
    candles on a table and the seven fire spells cast again and again, at midnight, dusk or noon,
    in the breeze or still.
- **Seeing at night** (core/light.js; battle.js canSee; the terrain plan's M7e-3): out in the
  world everyone sees less far in the dark, the battle's sight (12 m) times the sky's light: all
  of it by day, a moonless night's 0.35 (about 4 m) to a full moon's 0.55 (about 7 m), falling
  through the dusk. Where it's lit they see as by day: in a settlement and 10 m past its edge
  (its windows, lamps and braziers), 14 m round a war camp's fire, 6 m past a fire on the ground,
  9 m round a carried torch. It goes by where the one seen stands, so a torch-bearer is seen from
  the dark before they see who's there. The host works it out each step (`Host#light`) from what
  every copy of the world has (the clock, the plan, the camps, the fires, who has a torch), only
  near the players, so every copy sees alike. Each light is measured against the players in the
  cells round it, and only the settlements in the cells round a player are looked at at all
  (core/near.js: what's lit, and in what order, is what measuring every light against every
  player gave, test/culling.test.js). Who has a torch is looked for among the soldiers alone,
  from a list the battle keeps of them as it keeps its players (battle.js `soldiers`: brought up
  to date as anyone's added or taken out, and made again whenever it isn't of the battle as it
  stands); only who is a soldier is kept, and whether each is out, standing and has a hand free
  is read off it each step, so a fall, a door or a weapon changed can't leave the list behind.
  The Light spell's globes are looked for, among everyone, only while one may be lasting on
  someone (battle.js `lightUntil`: a time none lasts beyond, put later as a Light's put on).
  With `Host.bearing` off everyone's gone through each step, as before, and a night of musters,
  falls, doors, weapons and Lights is lit the same step for step either way
  (test/bearing.test.js). The light is still made every step: the torches walk, and made less
  often it would light other squares than it does. Indoors, and talking, as ever.
  - **A player sees further** at night than the rest (light.js `PLAYER_SIGHT`, `playerSight`;
    battle.js `#lightFor`): 60% of their sight on a moonless night and 80% under a full moon, in
    step between and on to the day's, where the wild and everyone else see 35 to 55%. Their sight
    is how far they can cast, shoot or throw at someone (as far as it reaches, scaled so: a 16 m
    spell's 9.6 to 12.8 m, where it was 5.6 to 8.8), and how far bars over others are drawn. At
    35 to 55%, a foe drawn plainly on the screen 10 to 20 m off, its bar over it, couldn't be cast
    at, nothing in the way. How far the wild and everyone else see a player is as it was, so a
    hero with Light or by a torch still sees an ambush before it sees them. `NET_VERSION` 183.
  - **Why not** (battle.js `whyUnseen`; spells.js `CAST_FAILURES`): a spell, an aimed shot or a
    bomb at someone the player can't see is refused saying why: "Out of range" (past its reach),
    "Out of range in the dark" (in its reach, nothing between, but further than the light lets
    them see), or "Something's in the way" (a wall, a house, a rock or a tree between). It once
    said "Can't see it" for the last two alike, and "Out of reach" for the first.
  - **Bars greyed** (hud.js `place`'s `dim`, `.plate.unseen`): a foe within the player's reach
    (the furthest of their weapon's and the spells they know to cast at one: game.js `#reachOf`)
    that they can't act on, too dark or something in the way, has its bar greyed, so it reads as
    not reachable yet before it's tapped.
- **The Light spell** (docs/MAGIC.md; world/globes.js): its tome at every adventurers' guild for
  10 gold; cast, a globe over the caster's shoulder lights the dark 12 m round them as by day for
  fifteen minutes (cast again to put it out).
- **Torches carried** (world/carried.js; Character `holdTorch`; items `handTorch`): when the
  windows come on (half through the dusk) until they go off (half through the dawn), every
  soldier with a hand free (sword, cleaver or wand) carries a torch in their shield's hand, the
  shield hidden; bowmen and two-handed fighters none. Its flame burns at its head as they go
  (fire.js, a torch's), and it's a light of its own among the world's fires.
- **Passing the time** (core/host.js `REST`, `#camp`, `#sleep`; daytime.js `untilWaking`; the
  terrain plan's M7e-3): a room taken at an inn (the innkeeper's, 8 gold, or the madam's, 10) is
  slept in; or out in the world, **Make camp** (an action for a wheel, at the top of the player's
  own wheel's other side to start with, or the Action Bar) pitches their people's tent behind
  them and builds a fire a step in front, and they sleep by it. Not in a settlement ("find an
  inn"), indoors, in a fight, or with anything hostile within 40 m (said at once, before
  anything's asked: host.js `campRefusal`). Making camp asks how long (hud.js `chooseCamp`):
  - **so many hours** of the world's (− and +, an hour to a day, eight to start with, then the last
    chosen; an hour is two and a half minutes of play: daytime.js `HOUR`);
  - **until sundown**: a second past sunset, when it's dark enough for the night's creatures to
    come out (daytime.js `SUNDOWN`; light.js `torchesLit`);
  - **until morning**: sunrise, when the night's over and its creatures go to ground;
  - each of the last two with how many hours off it is; or Cancel.

  A room at an inn is slept in to the next sunrise or sunset at least five minutes off. Either
  way they wake mended, their stamina full (the screen coming up from black, told how long they
  slept: "You sleep by the fire for 8 hours, 20 minutes gone."), the war's turns meanwhile all
  played as they would have been. Their hired adventurers wake mended too: every wound gone, one
  knocked down up again, all whole (host.js `#restMends`; told for each that had a wound, "Tam is
  rested, their wounds mended.": docs/WAR.md *Mercenaries that grow*). The camp's fire burns on three minutes after, lighting the dark round it as a war
  camp's does (seen as by day within 14 m). **Only a player alone in the world passes its time**
  (the owner's ruling of 23 November 2026; the scaling plan's 2-5 and 2-6): with anyone else in
  it, in a browser's world or a server's, a rest passes none, its host's neither. The rester and
  their hired adventurers are mended at once, the camp's made or the room paid for, and they're
  told "You rest by the fire, and you're mended. Time doesn't pass while others are in the
  world."; making camp then asks no how long. No one waits on anyone else to rest. Alone, the
  time is passed as above (in a browser's world by its host's player; in a server's by its one
  player: core/host.js `REST`, `#sleep`). Docs/WAR.md M11.
- **Not by time:** the pack's paperdoll is lit as on a fair day whatever the hour. With no world
  (the labs) the sun stands where it always did.

**Up high, rock and snow** (ground.js `ALPINE`). Grass gives way to rock with height:
- **Rock:** from 130 m to 220 m, rock reaches onto gentler slopes (at the top, slopes 0.12 gentler
  than lower down).
- **Snow:** from 205 m to 245 m up, snow lies on anything that isn't too steep, so cliffs stay
  rock and the peaks are capped white.
- **Wandering lines:** both lines wander up and down by as much as 30 m with the ground's patches.
- **No snow on ash:** the volcano's dark lands never get snow.
- **Near and far:** the far land shows the same rock and snow, so snowy peaks stand out kilometres
  off.
- **Where it shows on seed 1:** mountains (their median 161 m, the highest 296 m), the snow lands
  (median 247 m), and the mountain lakes' rims.

**On the horizon** (world/far/volcano.js, shapes.js, gather.js, silhouettes.js; the terrain
plan's M6c). What stands up from the land is seen from as far as the far land reaches:
- **The world's landmark, the volcano:**
  - a lake of lava in its crater, glowing (brighter than white, so the tone mapping keeps it
    bright), flickering slowly;
  - its walls lit from below, the light fading two thirds of the way up;
  - a glow over the crater, facing the camera, fading rather than greying through the haze;
  - a column of smoke: 28 puffs rising 650 m over 110 s, leaning east-south-east on the wind,
    billowing (a small noise texture drifting through each), lit orange at its foot by the
    fire and grey above, in the sun.
  - One draw for the fire and one for the smoke; under 1,000 triangles. Only for the eye: the
    lava does nothing in the rules.
- **What's built, as it's seen from afar** (silhouettes): each settlement laid out as it is when
  the player comes to it (the same layout), its houses as boxes with their people's roofs, its
  towers as columns and cones, its walls and gates as long boxes:
  - humans gabled, the elves pointed, the dark elves spired, the cat folk flat, the lizard folk
    steep and thatched on stilts, the orcs low longhouses (round huts as columns and cones);
  - each people's colours (pale stone and green for the elves, black and violet for the dark
    elves, mud brick for the cat folk, timber and thatch for the lizard folk, dark timber and
    basalt for the orcs);
  - churches with their towers and spires as high as they're built (a minster's two), keeps and
    halls three storeys high.
  - How far each kind's seen: capitals and cities as far as the far land reaches, towns 2 km,
    villages 1.2 km, hamlets 700 m, farmsteads 600 m; past 900 m only the bigger buildings (two
    storeys or more, or wider than 8 m), towers and walls.
- **The peoples' great places:** each people's castle (the humans' curtain walls and keep; the
  dark elves' black tower and its spire; the elves' towers and great tree; the lizard folk's
  stepped temple-fortress; the cat folk's mud-brick towers; the orcs' broch), the obsidian spire,
  the starwatch, the ziggurat, the sun temple, the war totem, the tree hall, the abbey, the
  windmill, the manor, pride rock and the watchtowers. And the sites no people keeps as they're
  laid out near to: the ruins' walls, the lair's ridges, the broken watchtowers,
  the ruined castles' pieces at their broken heights (shrines and stones are too low to be seen
  far off, and a cave's face is cut into its hill). Where a place has been set down (its chunk made), there; until then, in the middle
  of its cell.
- **Turning into the real thing.** The silhouettes are drawn twice (with the far land, and with
  the near world), and from 128 to 154 m in front of the camera they fade in, a few pixels at a
  time, in just the pixels the near world's buildings leave as they fade out (fog.js
  `FAR_FADE_IN`), so the one turns into the other.
- **Worked out off the page's thread** (silhouette-worker.js), again every 160 m the player walks
  or when a place is set down; laying settlements out takes the longest (a capital a fifth of a
  second), so what's ready is sent every half second, nearest first, and the layouts are kept.
- **Costs** (start town, seed 1): about 10,500 triangles on low, 17,000 on medium and 30,000 on
  high, in one draw for each copy.
- **The trees from afar** (world/far/trees.js; the terrain plan's M6d): past where the chunks'
  own trees are drawn, out to 700 m on medium and 1.2 km on high (none on low), every tree the
  land would grow there as one card turned to face the camera:
  - **Where:** the overworld's own way of planting them, replayed (the same random numbers, chunk
    by chunk), so each card stands where its tree will when the player comes near. None where the
    land across the four metres round it is too steep to climb (38°: the terrain plan's M7d-3), as
    the chunk keeps its trees' squares clear of its cliffs; before, cards stood all over cliffs and
    rock faces, as if floating in front of them, where no tree would be when the player came near.
    Only what else the chunk would keep a tree off (its roads, its rivers' banks, what's built)
    isn't known from afar; the places still to be built, the start town and the lakes and the sea
    are.
  - **What:** its kind's height and crown (round for oaks and beeches, oval for birches, poplars
    and silverbarks, conical for spruces and nightspires, a ball on a bare trunk for pines, flat
    for acacias), its edge ragged, lit from above and from the sun's side, in its kind's colour.
  - **Handing over:** they fade in from 128 to 154 m in just the pixels the near trees fade out of
    (`FAR_FADE_IN`).
  - **Costs:** two triangles a tree, all in one draw: about 6,000 trees round the start town on
    medium, 15,000 in the woods. One plain mesh of cards, four corners a tree, made in the worker,
    not one card drawn instanced: the browser tests' software renderer draws instances almost one
    at a time (12,000 trees cost a quarter of a frame instanced, next to nothing as one mesh).
- **The rivers from afar** (world/far/rivers.js): the far land's corners are too far apart for a
  river's channel, so each river's course (core/terrain/waters.js) is drawn on the far land as a
  ribbon of water on its surface, as wide as the river (4 m at least, so it isn't lost a long way
  off), as a lake far off looks (`STILL_WATER`: a metre and a half deep over a river's bed, the
  sky and the sun in it). Drawn with the far land only: the water nearer goes on to where it
  starts. About 5,000 triangles to 2 km.
- **Both** are drawn a little towards the eye, the more the further off, so the far land's coarse
  ground doesn't hide them; and worked out with what's built, in the same worker.

**Left as they are.** The tone mapping stays ACES (graded, above): AgX (tried, pictures with the
change) greyed the lamplit taproom and dulled the painted colours, and Khronos Neutral turned the
taproom orange.

**Following the player** (app/camera.js). From the player's first step, the camera keeps up
with them, and with **Camera follows** turned on (Game options; off to start with, on a touch
screen and with a mouse alike: save.js `cameraDefaults` 4, below) swings round behind them as
follows. Turned off, it keeps the way it's turned and its tilt as they walk,
only keeping up with them (and in a fight, framing it as below). Following, it keeps up with them, at the same height and zoom, on a leash: as they go it stays where it was, but for
keeping them in view at its distance (the camera study's recommendation 2, as Cinemachine's lazy
follow does). Walking across its view, it swings round after them; walking towards it, it backs
away rather than turning round, coming round only as they go by it. Walking away from it or
across it (within 80 degrees of away from it, fading out by 100), it also turns round to look
from behind them, the way they're going, on a spring, gathering speed and slowing smoothly, never
faster than 4.2 radians a second: a quarter turn (they set off across its view) is three-quarters
done in 0.7 s and done in about 1.2 s. The way they're going is averaged over a third of a second,
so a path's corners don't swing it about. Stood still, it stays where it's turned. Put somewhere
else (coming back to life), it catches them up without turning (its leash only on while they
walk, and within 3 metres of them). The minimap stays north up; the wedge showing which way the
camera looks turns on it.

**Turned by hand.** A drag (a finger, or any mouse button) turns it round the player and tilts
it, as far as Camera turning and Camera tilting say (Game options: each its own, half as far to
twice as far), and the browser's own menu never opens over the world or the world map ("Save
image as" and the like: a player on a PC found it opening as they turned the camera with the
right button: view.js, worldmap.js). On a PC, **Q** and **E** turn it while held (2 radians a
second, times Camera turning: game.js `KEY_TURN`, `#keyTurn`), as a drag does, and **R** puts it
back behind the player, the way they face, as it starts: swung round on its spring and tilted
down as it starts for how the screen's held (12 degrees sideways, 15 upright: camera.js
`recentre`, `startPitch`; it's done only once it's tilted too, not as soon as it's round), and
zoomed to where it starts (10.5 m sideways, 5.5 upright: view.js `startDistance`,
`zoomToDistance`; in a dungeon's level, its own framing again). On a phone, so does a tap on the thumb stick (its knob,
let go of within 0.3 s without sliding more than 12 px; anywhere it lands, with Stick under your
thumb: steering.js `STICK_TAP`, `tapped`). A thumb come down on the knob holds it where it
landed, pushed only as it slides, so the tap walks nowhere; down on the rim, it's pushed that way
at once, as ever. Tapping the player's own mark on the minimap does too (within a tap's reach of
them, where walking there would go nowhere: game.js `mapTap`). A fight
the battle cam framed is let be after either, as after a drag. Held keys are let go of as the game
stops listening (the menu opened), so a key let go of meanwhile can't leave it turning. The wheel
and the zoom buttons zoom eased in (half the way there in 35 ms: view.js `zoomSmoothly`); a pinch
follows the fingers.

**Finding the way through** (Game options, Camera, on to start with: game.js `#openWay`,
`OPEN_WAY`). Walking where the walls or a dungeon's rock leave the camera less than half of its
distance for half a second (not in a fight, nor a second after a drag), it turns the least way
round, 5 degrees at a time, to where it has four fifths of it, looking from behind the way the
player's going rather than in front (each radian off that counting half a radian more turning);
nowhere so roomy, to the roomiest, if that's a quarter more of it than where it is. It looks again
every 0.15 s, so it follows a winding tunnel. Turned off, it stays turned the way it's left.

**In a fight** (the camera study's recommendations 5 and 6: framing the fight by itself, as
touch suits, not a lock the player turns on). Whoever the player's fighting (the one they're set
on, or else the nearest coming for them; and the last of those for 2 seconds after, through a
lull: game.js `#kept`, `FIGHT_VIEW`):
- **The battle cam** (Game options, on to start with; following or not: camera.js `battle`,
  `#framing`) takes the fight over only once the player and their foe are both wholly on the
  screen (game.js `#battleFoe`, `#inFull`, `FULL_VIEW`: each from their feet to the top of their
  head, and a fifth of their height either side of them, a beast half its length, all in front of
  the camera and a little in from the screen's edges), and from then on till the fight's over;
  fighting someone else, it waits till they're wholly on the screen too. Till then the camera goes
  on as if there were no fight: it doesn't turn, lean or draw back for them (someone fighting the
  player out of view has an arrow at the screen's edge, below). It had swung round at once to
  whoever came for the player, from wherever they were, off the screen or behind the camera.
  Then it swings round to look at the fight three-quarters on: 60 degrees round from straight
  behind the player looking at their foe, either side. Of the two, and of those a step (15 degrees)
  or two nearer behind them or further round, it takes the one that leaves the fewest of them
  hidden (the line from each one's chest and knees to where the camera would be, over the town's
  buildings, trees and props too, a well's roof or a stall, and the world's trees: view.js
  `hiddenFrom`, town3d.js `props`) or out of the view (as below: a foe far off, a bow's shot away,
  brings it nearer behind them); of those as clear, the one it turns least to, each step off
  counting as 30 degrees more turning and the side it's on 45 less, so it keeps to its side as
  the foe steps about rather than swapping round. Indoors, where nothing's on a height map, a way
  to look from that would crowd the camera in against the walls or a dungeon's rock to less than
  60% of its distance counts as one of them hidden, and so does a dungeon's rock between (view.js
  `#hiddenInside`, `CRAMPED`), so it frames a fight in a tunnel from along it, where there's room
  behind it. It frames each foe once: turned by hand (a drag, Q or E, or R) while it frames the
  fight, it lets that foe be till the fight's over (game.js `battleCamLeft`), the camera left as
  the player turned it; it had swung back round to frame the fight a second after every drag. The
  steering's the player's again, but not the view: the hole cut through whatever hides that foe,
  and a big one's draw-back, stay (once, a drag lost both for the rest of the fight). Someone else
  the player then fights it frames once they're wholly on the screen.
- **With the battle cam off, it doesn't swing round behind the player** as they move about, but
  turns only as far as keeps both of them within 60% of the way from the middle of the view to
  its side (camera.js `keep`: the least turn, 5 degrees at a time, either way round; if none does,
  the one that keeps them nearest it), following or not. A drag holds it, as ever, and a second
  after it's let go, it brings the foe back into view.
- **It leans towards the foe:** 40% of the way, up to 4.5 metres, and no more than a quarter of
  the camera's distance across the ground (`LEAN`), so a foe far off doesn't lean the player out
  of the bottom of the picture.
- **Out of doors it draws back** for a foe much taller than the player (a wyvern, a drake: 15%
  for each metre over 2.5) or far from them (an archer: 7% for each metre past 4), up to half as
  far again, easing there over a second or so (view.js `BIG_FOE`, `backFor`). For the colossal
  (the Behemoth of the Rift, 13 m tall: WILDS.md), within 90 m of it, it draws back up to 2.4
  times as far (`colossal`), looking 16 degrees less steeply down to see up to its head (`lower`).
- **A boss's bar** (hud.js `boss`): within 150 m of the Behemoth of the Rift, its name and
  strength are across the top of the screen (`#bossbar`), till it falls or they're further off.
- **What's in the way of the foe is cut through** too: a second dithered hole round them, as
  big as they are (town3d.js `CUTAWAY`), through the town's buildings and trees and, now, the
  world's woods (chunks3d.js: the woodland's bark and leaves cut as the town's are).
- **Those attacking the player out of view** each have a red arrow at the screen's edge,
  pointing the way to them across the ground (in front of the camera, up; behind it, down), the
  nearest three, clear of the Action Bar, gone once they're in view (game.js `#threats`, hud.js
  `threats`): violet for one that shoots or throws at them (`--hostile-ranged`), and bigger and
  flashing quickly while a blow or shot at them is drawn back, not yet let go, as God of War's
  arrows say what's coming (still, asked for less motion).
- **The foes about the player** each have an icon down the right side of the screen (on a
  phone on its side, in a row under the top buttons, clear of the Action Bar and the stick), the
  first six (game.js `#attackers`, `ATTACKERS`; hud.js `attackers`, its group "Enemies"):
  whoever the player's set on first; then those attacking them, in the order they came to it;
  then the rest they can see within 40 m (as far as the lock holds, `ENEMIES.reach`; seen as
  far in the dark as a player sees, *Seeing at night*: `#enemiesSeen`, looked for four times a
  second, not every frame; one who dies let go at once, not left till the next look), the
  nearest first, their frame fainter and their name read "…, in
  range" (`.attacker.idle`). Till 2026-10-25 only those attacking them, and whoever they were set
  on, were listed. Each icon: their likeness in a red frame (`--hostile`), a thin line of
  their health along its foot, whoever the player's set on glowing and pulsing (still, asked for
  less motion). The likeness is drawn once they've been drawn half a second (`LIKENESS_AFTER`:
  drawn the moment they're built it came out blank, and one that does is drawn again,
  `#likeness`), head and shoulders from in front of them (a creature
  not shaped as a person, all of it, from a little to its side), alone on the paperdoll's dark
  in a picture of its own and read back without stalling (view.js `portrait`, `LIKENESS`:
  three.js leaves such a picture untoned, so it's toned as the screen is, `toneOf`, a little
  brighter to read so small). Drawn into a picture of its own, each of its materials wants a
  shader of its own: they're made first, in the background where the browser can
  (KHR_parallel_shader_compile, Safari and Chrome), and it's drawn once they're ready (made as it
  was drawn, they held a fight's frame up, each new kind of attacker's). It's lit by the scene's
  lights, kept in a list (view.js `sceneLights`: found by walking the scene once, and again only
  once the scene's been given or lost something of its own; each likeness walked a town's two
  thousand nodes for them twice, hidden floors and all, and the picture behind the pack once
  more); one of a
  crowd shows their name's first letter till they're drawn in full. Tapped, an icon sets the
  player on them where they stand (an `engage` order with `stand`, as tapping them does);
  tapped on whoever they're going after, they stop (`#halt`); tapped twice in quick succession
  (`DOUBLE_TAP_MS`), they run up to them; held (`HOLD_MS`), they walk up to them, into reach of
  what's in hand, locked on (game.js `#attackerPressed`). Pressed from the keyboard, an icon's a
  tap. With **Auto target lock** on (*Locked on*, below), each of those locks on too, and a tap
  on whoever they're locked on lets go instead.
- **Whom each foe is on** (Game options, Gameplay: **Show whom foes are on**, on to start with;
  game.js `showEnmity`; docs/WILDS.md *Whom they go for*), as Final Fantasy XIV and World of
  Warcraft show it, without numbers:
  - *A ring round each foe's icon* (battle.js `enmityStanding`, read from the player's own copy
    of the battle: nothing more's sent): red and thickest, it's on them and no one's close
    (`held`); orange, on them with another within a tenth of them (`near`); yellow and dashed,
    on someone else but the player's past them, about to draw it (`pull`); thin and grey, not
    (`none`). Thicker the surer it's on them, so it doesn't lean on colour alone, and said in its
    name ("Wolf, on you, another close behind").
  - *A dot at its foot* for whom else it's on: another player of their party in their colour
    (app/mapicons.js `partyColour`), one of their own with their initial ("Wolf, on Tam").
  - *A count on each of the party's icons* (*The party*, below): how many foes are on them, at
    its top left, so "Tam ③" is a warrior holding three.
  - *A taunt's mark* over a foe taunted, by its name on its bar, its time left swept round it,
    whose it is said ("Taunted by you": hud.js `taunt`, game.js `#tauntMarks`).
  - *Told, now and then* (once every 30 s at most, `DRAWN_OFF_EVERY`), one of theirs drawing a
    foe off them ("Tam draws the wolf off you.": the `taunted` event's `from`).
  Off, none of it's shown.
- **Stepping through them from the keyboard** (game.js `cycleTarget`, `#setOn`), each sets the
  player on the foe as a tap on its icon does (where they stand, locked on with Auto target
  lock): **X** the next in the enemies list's order and **Z** the last, round again at either
  end (an order of its own: those after the player as they came, then the rest the nearest
  first, the one set on where it falls among them, so a press steps on rather than swapping the
  same two); **Tab** the nearest foe in sight, then each next one out, round again to the
  nearest, and **Shift+Tab** back (the order kept as it was while the presses come within 4 s,
  `ENEMIES.keep`, not taken afresh as everyone moves). Tab is the game's while it's played and
  no panel's open (not the browser's, moving its focus off the game to the next button); with
  no foe in sight, "No foe in sight".
- **Locked on** (Game options, Gameplay: **Auto target lock**, on to start with; game.js
  `autoLock`): whoever the player sets on, by a tap or a double tap on them or their icon, or
  Attack on their wheel, is locked on (the `engage` order's `lock`; battle.js `lock`). It stays
  their target wherever they go: walking or running off from it, it's still ringed, its bar
  lit, their spells and blows in the Action Bar aimed at it (game.js `#target`: who they're
  set on, or else locked on), and its icon kept among the foes' down the right, attacking them or not. Once they
  stand again, it's struck if it's in reach, before whoever's nearer; out of reach, whoever is,
  as ever (`#obey`); they don't go back after it of their own accord. An Action Bar blow at
  it (a power strike, an aimed shot, a shield bash: docs/WAR.md *Abilities*) is struck where
  they are if it's in reach, wherever they're going kept, the swing holding them a moment.
  Out of reach while they steer, it's waited on if it's within 3 m and struck as it comes into
  reach (host.js `BLOW_WAIT`: 0.75 s at most, as a spell's queued); never coming into reach, or
  further off, it's refused as a spell out of reach is ("Out of range", its slot flashed red,
  nothing spent), so the stick, not the blow, says where they go. Set on another, the lock
  goes with them (with Auto target lock off, set on another without it, the lock's let go and
  the other set on, not locked on). It's let go once it's fallen, once it's 40 metres off
  (`LOCK_REACH`) or somewhere else (through a door, unless the player's going after it), and
  once the player's fallen (`#keepLock`). While they're locked on it, its icon is in the lock's
  sights: a gold bracket at three of its corners and a padlock at its top left (hud.js
  `LOCK_SIGHTS`, `.attacker.locked`), told "locked on (tap to let go)". **Tapped**, that icon lets
  go (an `unlock` command): set on no one, nothing ringed, till they choose someone again;
  standing, they strike whoever's in reach, as ever; walking somewhere, they walk on. With Auto
  target lock off, the player's set on whoever they choose as before, unlocked, but an enemy's
  icon **held** locks on it, walking up to it. What's shared (`NET_VERSION` 176) and kept (each
  actor's `lock`: `SNAPSHOT_VERSION` 40, none in a world kept before) changed.
- **Auto Target** (Game options, Gameplay, on to start with; game.js `autoTarget`,
  `#nextTarget`): the player's target fallen, whoever struck it down, the nearest foe they can
  see is set on at once, so spells and blows can be chained from one to the next. It's the nearest
  of those Tab steps through (`#enemiesSeen`: seen, within 40 metres), always, whether or not it's
  after them or has noticed them (the owner's ruling, 2026-12-28), so it can bring others into a
  fight. It's set on as a tap on its icon sets it (where they stand, locked on with Auto target
  lock, or if the last was), and struck only if it's in reach. What they're doing is kept (the
  `engage` order's `onward`; battle.js; `NET_VERSION` 273): walking somewhere, they walk on,
  locked on it; unseen (Invisibility), they're only locked on it, not shown by a blow they didn't
  ask for; and whoever they've set on themselves meanwhile stays theirs. Nothing if they let go of
  the last themselves, if it got away, or if there's no foe in sight. Followers told to attack
  the player's target go on to it with them.
- **The party** (game.js `#partyIcons`; hud.js `party`; core/host.js `partyOf`) is those with the
  player: their hired adventurers (docs/WAR.md *Followers*), then the creatures they've called
  to their side, then the dead they've raised (docs/MAGIC.md), each with an icon down the left
  side, under the minimap and the Party button that heads them (`#partybutton`), over the thumb
  stick if it's shown: their likeness (drawn once, as an attacker's is, kept in
  `partyLikenesses`) in a green frame (`--ally`; violet, `--summoned`, for a creature called;
  bone, `--risen`, for one raised), a thin line of their health along its foot, a called
  creature's time left along its head, two bars in its corner while they're told to wait, how
  many foes are on them at its top left (Show whom foes are on, above), faded while they're
  elsewhere (another floor). The icons are 44 pixels while they fit between the
  Party button and the stick (or the Action Bar, up, under them; or the bottom), shrunk to
  fit down to 30, and past that as many as fit with a "+N" chip under them opening the party
  menu (`PARTY_ICON`, `partyFit`: measured only when what decides it changes, `#partyFit`). Their
  names over them are green (`.floater.ally`), as are their dots on the minimap. **Tapped**, an
  icon chooses them to help (`allyTarget`, `#chooseAlly`): ringed in green on the ground
  (effects.js `setAlly`: the target ring's band in green, without its arrowheads), their icon
  glowing, and the heals and wards in the Action Bar cast on them (a spell that can be cast on
  a friend, `forFriends`; anything else on the player as ever); tapped again, the player's own
  again; gone (fallen, dismissed, their time up), let go. **Tapped twice** in quick succession,
  the player runs to them (an `approach` order with `run`). **Held**, their followers' wheel
  opens beside the icon, slid onto the screen from its edge (*The action wheel*, *Near the
  screen's edge*), flicked from where the finger went down or, held with a mouse, its slice
  chosen by the pointer (`#openMemberWheel`: the page's own pointer events for that pointer), as held on one of the
  party in the world does (*The action wheel*: the `unit:` actions are core/host.js `order`
  commands, `#orderUnit`; `NET_VERSION` 99, and with Guard me, Fall back, Hold fire, their own
  ability and things given to them, 187). Told, each says so ("Bram guards you.", "Bram holds
  fire."), their ability as it's used ("Bram: Shield bash!"), and a thing given ("You give Bram a
  healing draught."). The **party menu** (app/partypanel.js `PartyPanel`: the Party button, the "+N" chip,
  or P; shown again four times a second while open, `PARTY_MENU_EVERY`) lists them all, each
  with their likeness (tapped, chosen to help), what they are ("Hired warrior", "Called wolf ·
  4:05 left": `memberKind`), their health, whether they follow, wait or guard the player, and
  whether they're holding fire ("· Holding fire": core/host.js `stance`), and Follow or Wait and
  Dismiss; with no one, how to come by some. A hired adventurer's shows their level ("Hired
  warrior · level 4", a renowned one's trait before it), their wounds, "Down" while they're
  knocked down, and "Trusts you more: choose how they grow" when there's a way to choose; and
  **More** (Less to close it: `PartyPanel #grown`, game.js `#mercView`; docs/WAR.md *Mercenaries
  that grow*) shows what they've grown into: their level and how far to the next (or held at the
  most the player can lead now), their trust and the ways it's let them grow (each pair's two,
  the chosen one pressed: a `pick` command), what they wear (Take back: an `unoutfit` command),
  what they've done, a veteran's gift and their mastery, their renown, and Rename (a `rename`
  command; empty, their own name again). Those mending at a guild are listed after the rest, with
  what it costs to send for them; with no one else, the menu says they still count among those
  the player can lead. One waiting elsewhere shows "Not here: Follow calls them to you", and Follow
  brings them from anywhere. Dismissing's asked first (a hired adventurer goes back
  to the guild where they were found, to be hired again there; a creature's gone for good), from the menu or the wheel alike: "Dismiss
  Bryn?", Dismiss Bryn or Keep them (game.js `onAskDismiss`, main.js `askDismiss`: the
  `#dismissask` dialog), where the menu once asked twice ("Dismiss?" for three seconds); and in
  talk, "We part here" has them ask whether you're sure first (they'll be back at their guild), "I'm sure" or "No. Stay with me" back to
  their orders (dialogue.js `follower`'s `parting`). On a narrow screen a panel open hides the column, which would cover its edge.
  **Playing together** (docs/WAR.md *Parties*), the other players in the player's party head the
  column, the longest in it first (`host.fellows`), before the player's own: gold-framed (`.member
  .player`), the one leading it crowned (`.member.leader`: "leading your party"), their own units
  not shown there but named in the menu ("With them: ..."). The menu then has **Your party**
  (its players, the leader crowned: "♛"; Leave party for the player, asked twice; and, for its
  leader, Make leader and Remove, asked twice, for each other), and the others in the world to
  **Ask to your party** (Invite; "Asked" while they're asked; none while it's full), made again
  only when what it shows of them changes (`PartyPanel #together`). Asked, the player's shown the
  asker's name and **Accept**, **Decline** or **Ignore** (`hud.choose`, gone when it lapses,
  `#partyEvent`), with the "wake" cue; or, with **Refuse party invites** in Game options' Chat and
  players (`refuseInvites`, saved), or asked by someone they've blocked (below), nothing at all. What becomes of the party is said in the banner ("Bryn
  joins the party.", "You lead the party now.", "The party's no more: no one's left in it with
  you."). **A ready check** (core/host.js `READY`; game.js `readyCheck`, `#readyEvent`): the
  party's leader asks whether everyone's ready, by **Ready check** on their own row of Your party,
  Y (rebindable on the bindings page; on a controller, from the menu), or "/ready" typed in its
  chat (anyone else told "Only your party's leader can call a ready check."). Everyone hears a
  small hand bell ("newsHeard"). The rest are asked "Ada asks: are you ready?", **Ready** or **Not
  ready**, for 30 seconds (`READY.askMs`; `hud.choose`, no answer let go of); the leader's ready
  already. Each player's icon in the column is marked as they say (hud.js `READY_MARKS`, at its
  top right: ✓ green, ✗ red, ⧗ not said yet, – no answer), kept 10 seconds after it's over
  (`READY.markedMs`). It's over once everyone's said, or its time's up (one who leaves the party
  not waited for): "Everyone's ready!" (with the "wake" cue) or "Not ready: Bryn, Cai (no
  answer)." in the banner and the party's chat. The leader has its panel meanwhile (hud.js
  `readyCheck`, up out of the way of a question asked of them): each of the party and what
  they've said, how long's left, a countdown's length (**3 s**, **5 s** or **10 s**:
  `READY.countdowns`, 5 to start with) and **Start countdown**, asking first, if anyone isn't
  ready, "Not everyone is ready. Start anyway?" (Start anyway, or Back), and Close. A countdown
  (a ready check going, over first) shows on every one of the party's screens, big across the
  middle (hud.js `countdown`: each number swelling in, then "Go!" in green; still, with reduced
  motion), a wooden tick each second ("wheel") and a fuller one at "Go!" ("wheelSelect"), and
  "Ada counts down from 5." in the chat. Playing together, the menu has three tabs (`PartyPanel showTab`): **Party** (all that),
  **Chat** (below) and **Players** (below). **Chat** is the party's own talk (core/netplay.js: sent to those in it alone; docs/WAR.md
  *Parties*): what's been said, the newest at the foot, the player's own lines as "You" in green,
  others' by name in gold, and the party's comings and goings among them in grey; eight quick
  phrases (`QUICK_PHRASES`: "On my way!", "Wait for me.", "Follow me!", "Help!", "Ready.",
  "Thanks!", "Well fought!", "Back to town.") said with a tap, each a phrase of the quick chat's
  table sent by its id (core/quickchat.js `QUICK_CHAT`, `QUICK_SHOWN.panel`: docs/WAR.md
  *Parties*, The quick chat's phrases); and a line to type, sent with Enter
  or Send (none of the game's keys while typing in it). In no party of players, there's no one to
  hear, so it's greyed. Another's line plays a chime ("chatHeard": two glockenspiel notes) and, not
  seen at once, counts on the Party button (hud.js `partyUnread`: a red badge, "1" to "9+") and on
  the Chat tab, till it's seen; the menu opened then opens on the chat. Enter, with nothing else
  to press, opens the chat ready to type. The last 50 lines are kept (`CHAT.kept`), with the game
  only. Above the line to type, **To** (`PartyPanel` `toPicker`): the party, or any other player
  (those in the party first, "(party)"), a **direct message** to them alone (docs/WAR.md
  *Parties*: a party one to someone in the party, a world one to anyone else). Each such line, the
  player's and theirs alike, is in violet (`--whisper`): "To Cai: ...", "From Cai: ..."; one that
  isn't taken says why in the banner ("Cai isn't taking direct messages."). **Message**, by each
  of the party on the Party tab and by everyone on the Players tab, opens the Chat To them, ready
  to type (game.js `#messageTo`). Playing with others, To has **Shout (nearby)** too (docs/WAR.md
  *Parties*, Shouts): the line's heard by every player within 60 m, in the party or not, each
  such line in gold, "Cai shouts: ...", the player's own "You shout: ...", and it needs no party. Under the line to type, **Hear
  shouts from players nearby** (`PartyPanel` `shoutsSwitch`, `hearShouts`; on to start with)
  turns them off: none are shown, and To has no Shout. To has **Area (this town, or this stretch
  of land)** beside Shout (docs/WAR.md *Parties*, The area channel): heard by every player in the
  same settlement, or on the same 256 m of land out of one, "Cai, to the area: ...", in gold as a
  shout is, and off with the same switch. In a squad (docs/WAR.md *Parties*, A squad in the
  page), To has **Squad** too: the line goes to the party and to every player of the parties
  allied with it, wherever they are, "Cai, to the squad: ...", in the squad's pale blue; allies'
  dots are on the minimap and the maps in that blue, and the Party tab's **Squad** section forms,
  joins, leads and leaves one. At a town invaded or a hell rift it offers a **muster** too
  (docs/WAR.md *Parties*, Musters): an open squad of whoever's come, joined with **Join the
  muster** and over when the fight is. With **Party chat on screen** (Game options' Chat and players,
  `chatOnScreen`, on to start with), each line said, the party's or a direct message, shows a
  moment just above the Action Bar too (where it rises in a fight), small, three at most,
  the newest at the foot, faded after six seconds (hud.js `chatLine`, `CHAT_FEED`), unless the
  Chat's open to read; all of it's still in the Chat. **Players** is everyone playing in the world, under headings (partypanel.js `playersPage`):
  the player and their party ("Your party (3)"; "You (1)" in none), **Your squad** (the players
  of the parties allied with theirs, near or not), **Nearby** (on the player's
  map within 150 m, `PLAYERS_PAGE.near`) and **Everyone else**, each with how many are under it;
  **Find a player by name** above them shows those with what's typed in their name alone; and 25
  to a page (`PLAYERS_PAGE.size`), with Previous and Next once there are more. (`PartyPanel #everyone`, game.js
  `#everyone`; "In this world (N)"), the player first, then the rest of their party (the longest
  in it first), then everyone else by name, each with what they are (their standing and people:
  "Knight of the Elves"), how they stand as chips (`playerStatus`: "In your party", "Leads your
  party", "In Bryn's party", "Leads a party", "In no party", or "Asked to your party"; "Away
  (AFK)" once marked away, core/host.js `AFK`, its row fainter; "Fallen", or "Resting"; and "At
  war with your people"), and where they are (game.js `#whereWords`: the floor or building
  they're in, or the town or named place they're at within 250 m, `PLAYERS_TAB.near`, else "Out
  in the wilds"; with which way and how far from the player, journal.js `bearing`, or "Near
  you"). Anyone in no party is to be asked to the player's (**Invite**; "Asked" while they're
  asked; greyed while it's full); and, for its leader, anyone in it put out of it (**Dismiss**,
  asked twice: the party's Remove); each messaged (**Message**), and **Block**ed (asked twice;
  "Blocked" among their chips, and **Unblock**): their direct messages and party invites never
  reach the player, and they're none the wiser (game.js `block`, `isBlocked`; docs/WAR.md
  *Parties*); and anyone challenged to a duel (**Duel**, or **Yield** to the one the player's
  in one with: *Duels*, above); with a line at the foot on what can be done. Game options' **Chat and players** has
  Party chat on screen, **Refuse party DMs**, **Refuse world DMs**, **Accept duels** and Refuse party invites (each
  kept with a hero a world server keeps but the first), **War messengers** (on to start with: a
  messenger finds the player with a war mission when the war's near them, docs/WAR.md *War
  missions by messenger*; `messengers`, sent to a server-kept world's host as the player's own
  settings), **Nanny Mode** (off to start with: quick phrases only, said and seen, in every
  world, by the player's own choice, with a code to lock it if they like; docs/WAR.md
  *Parties*, Nanny Mode by a player's own choice), and **Blocked players**: everyone blocked,
  by name, in this world or another, and who that world knows them as, each to **Unblock**
  (main.js `showBlocked`). In a world on a
  server, playing together or alone, the menu's header has **World** (game.js `onWorldPanel`,
  main.js `worldPanelFromParty`): the world's own panel, as the menu's World opens it (docs/
  SERVER.md *Owning a world*), the game paused under it as the menu pauses it. For its owner
  alone, at its foot, **Delete this world** (main.js `showWorldDelete`): what goes with it said
  (its land, its war, its heroes, who's sent out, every key and invite), then its name typed,
  and **Delete it for good** (app/servers.js `deleteWorld`); everyone in it is sent out, the owner
  back to the title told so, and each player's game forgets what it held for it.

**Seen too close** (world/nearfade.js): pushed right up to the player (indoors a metre off, by a
wall behind; out of doors 2.6 metres, by a building), the camera's near plane would cut through
them, so whatever of them is nearer the camera than 1.5 metres, along the way it looks, is
dithered away, the more the nearer, all of it nearer than 0.7 (`NEAR_FADE`: the camera study's
recommendation 4, as Elden Ring fades what's near its camera). Each of their materials is made so
once (by its shader: the fragment's own depth, so no transparency, nothing drawn out of order, and
their shadows whole), as they're put on.

**The camera's settings** (Game options; app/save.js, game.js `cameraSettings`): **Camera
follows** (off, on a touch screen and with a mouse alike; R or a tap on the thumb stick puts it
back behind the player: above): on, it swings round behind the player as they walk (above); off,
it keeps the way it's turned and its tilt as they walk, only keeping up with them (following
saved under any earlier defaults, when it was on for everyone, off for everyone, or on only on a
touch screen, is forgotten once, for today's: save.js `cameraDefaults` 4); **Opening fly-in**
(on): coming into a world, the camera comes down from high overhead (above); **Battle cam** (on): in a fight, once the player and their foe are both wholly
on the screen, it frames it three-quarters on (above); **Find the way through** (on): where walls
crowd it as the player walks, it turns to look along the way through (above); **Camera turning**
(50 to 200%, 100): how far a drag turns it, and how fast Q and E do; **Camera tilting** (50 to
200%, 100): how far a drag tilts it; **Invert tilt** (off): dragging up looks down; **Screen
shake** (on): off, the greater spells don't shake it. Following and how far a drag turns and
tilts it go by the device (touched or pointed at); the rest go with a hero a world server keeps
(save.js `PLAY_SETTINGS`).

**Turning it by hand.** A drag (a finger, or the mouse held down) turns the camera round the
player: across the screen's width, half round, the view turning the way the drag goes (dragged
right, it looks further right); up or down its height, it tilts 60 degrees (dragged up, it looks
further up, lower down). It tilts between 75 degrees (almost straight down) and, outdoors, 45
degrees *above* the horizon: looking up into the sky, the camera comes down behind the player to
just over the ground (0.45 metres) and then tilts up from there, the player sinking down the
picture and, at the last, out of it. Indoors it tilts up to 40 degrees above the horizon, to look
up at the ceiling: anywhere well over the ceiling the camera's free to be (0.25 metres over it,
looking down into the room, the ceiling's not drawn), but under it, it's kept inside the walls
(0.35 metres in from them) and 0.6 metres under the ceiling (clear of its deepest beams, 0.32
metres, by more than the camera's near plane), no nearer the player than a metre (view.js
`roomReach`), coming in closer than a wall behind or the ceiling over it rather than going out
through it, quickly in and slowly back out, as at a building outside; going over the ceiling or
back under it, it's there at once, never passing through it, and back under only 0.15 metres
lower than it went over (over again 0.15 higher: `ROOM.band`), so a slow drag or pinch there
can't flicker it from one to the other. (A room open to the sky, a broken
tower's top, has no ceiling to keep under.) Coming into a room (through a door, or up or down
the stairs), the camera looks across it from behind the player, 22 degrees down, from as far
back as the ceiling and the wall behind allow (5.6 metres at most: `ROOM_VIEW`; just under the
ceiling, about 4.3 metres back, in a room three metres high), the room's far side over the
player's head; going back out of doors, it's as far off and tilted as it was before they went in
(game.js `#arrive`). Zoomed out far enough, it goes over the ceiling, looking down into the room.
While held, it doesn't turn itself; let go, it stays where it was
turned while the player stands, and once they've walked a second, it swings back round behind
them, facing the way they go (keeping its tilt, unless it was looking up past 10 degrees down:
then it eases back down past 10 to see where they're going: camera.js `PITCH.walking`); turned
round in front of them, as
they go by it.
A drag that starts on the player and sets off mostly upwards is a swipe (straight ahead the way
the camera looks), not a turn; two fingers are a pinch (zoom). Tilting costs nothing: the town is a few merged meshes,
drawn whole whichever way the camera looks (about 90 draw calls and 170,000 triangles either way).

**A phone held upright** (view.js `PORTRAIT`, `framed`). With the same lens, a screen taller
than wide sees a third as much across as one held sideways (24 to 29 degrees, against 60 to 70),
so the camera frames it as portrait games do: out of doors, it looks down more steeply, up to 15
degrees more (35 becomes 50; the further down it looks, the more, none looking level or up), from
1.3 times as far back, so more of the ground round the player shows; through a lens 58 degrees
tall (36 on a screen wider than tall), about 35 degrees across at 9:16. Turning the phone, it eases
from one framing to the other in about half a second. The pitch and zoom the follow camera and the
player ask for are the same either way: only where the view places the camera changes. Indoors
only the lens is wider: the room's ceiling and walls keep the camera where it is.

The drawing's fitted to the canvas whenever the canvas's size on the page changes (a
`ResizeObserver` on it), not only when the window says it's been resized: Chrome on Android says
so while the phone's still turning, the page half laid out, and not again once it's done, and the
world was left drawn stretched or squashed. The world map's canvas is watched the same way, and
the 3D view drawn at the screen's pixels again if they change (`matchMedia` on the resolution).

**Quality levels** trade looks for speed. Game options' **Visual quality** slider chooses one, Low
to High (suggested for the device until it's moved, view.js `detectQuality`: an iPhone and a
phone or tablet with 4 GB of memory or 4 cores or fewer low, other phones and tablets medium,
computers high); debug mode can change it too. An iPhone is Low for its memory, and said so
outright: Safari tells a page neither what the device has nor what the page holds, and closes
it at about 550 MB of what the game can count (*Crash reports*). It came out Low before only
because Safari tells no memory and says 4 cores for any device with fewer than 8, which every
iPhone's chip has; with 8, or a Safari that said otherwise, it would have gone to Medium by
itself, 2.25 times the pixels and four times the shadow map. The game aims at 60 frames a second at every level:
(Signs are the buildings' name boards and hanging signs and the roads' fingerboards, painted half
size each way on Low, a quarter of the pixels: view.js QUALITY `signs`, kits/signs.js
`signDetail`. At every level a sign's painted so only while it's within 40 metres of the player
(chunks3d.js `DETAIL_NEAR`, where a chunk's buildings change detail), and a quarter of its full
size each way further off, from when it's built: *Signs painted as they're seen*, below. A name
board's picture casts no shadow of its own, its frame casting the board's (kits/signs.js
`signMaterial` `shadow`), so each is drawn once a frame, not twice: a village's crafter's shop, its
board and sign more, kept the village in the building lab under its 120 draw calls.)

| Level | Pixels | Shadow map | Antialiasing | Hair | Skin textures | Undergrowth | Tall grass | Motes | Chimney smoke | Far land | Far trees | Fields afar | Cliffs | Rocks | Signs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Low (iPhones, older phones) | 1× | 1024 | no | a fifth of the strands | 512 | half | none (its look on the ground) | none | half its puffs | 1 km | none | no | none (painted on the ground) | coarse, with the rest of the land's features | half size |
| Medium (phones) | up to 1.5× | 2048 | yes | 30% | 512 | three-quarters | to 12 m, thinner to 28 m, thinning out to 44 m | 300 | three-quarters | 2 km | to 700 m | yes | yes | as stone (the cliffs' material), fine in the player's chunk and those round it | full size |
| High (computers) | up to 2× | 2048 | yes | 45% | 1024 | all of it | to 18 m, thinner to 40 m, thinning out to 62 m | 600 | all of it | 4 km | to 1.2 km | yes | yes | fine everywhere, their lichen pixel by pixel | full size |

**Signs painted as they're seen** (world/chunks3d.js `#signs`, kits/signs.js `signAt`). A name
board's picture is 2048 by 330 at full size, 3.4 MB on the graphics card with its mipmaps, and
every sign of every chunk drawn held its own however far off: a capital's 30, 62 MB on Medium and
15.6 MB on Low. Now each is painted as the level has them only while it's within 40 metres of
the player (`DETAIL_NEAR`), and a quarter of its full size each way further off, a sixteenth of
the pixels, from when it's built (`signsAhead`): never painted big first. Coming within 40
metres it's painted again as the level has them, and going off again it's kept so till it's 16
metres further (`SIGNS_KEPT`), so walking to and fro there paints nothing; no more than one's
painted again a frame. What's drawn is the same: the camera's with the player, and whatever it
sees that's 40 metres from them is further from it still, where the graphics card draws from a
smaller copy of the picture than the quarter-size one anyway. That holds while the widest board
there is (the guild's, 7 metres) has a pixel of its picture or more to each of the screen's
there, at the screen's corners, where it's drawn biggest for how far off it is
(`signsFar`, from view.js `pixelsAcross`, set as the view's sized): on a phone, or a screen 1080
pixels tall, a quarter; on one 1440 or 2160 tall, a half; wider or taller than that, as near.
Walking into the human capital (seed 1, in Node, a 1080 screen), its signs' pictures held, with
mipmaps: 120 metres out 30.0 MB on Medium before and 1.9 MB now (7.5 and 1.9 on Low); 60 metres
out 55.2 and 6.7 (13.8 and 4.1); in the middle of its market, half of them within 40 metres, 62.4
and 38.5 (15.6 and 10.8). A lab's are all painted as near ones are (`farSigns: false`: its
camera goes where it likes), and the start town's too (town3d.js).

**How often it's drawn** (`app/pacing.js`). The browser asks for a frame each time the screen
refreshes: 60 times a second on most screens, 90, 120 or 144 on many phones and monitors. Drawn
every time, a phone with a 120 Hz screen did twice the work of 60 for a picture no one can tell
from it, grew hot, and slowed itself down to cool. Every quality level draws no oftener than
60 a second (`frameRate`, the game's target): a frame's drawn when the browser asks within 0.6 of
the screen's refresh of when one's due, so the frames keep to the screen's beat. At 60: every
other frame at 120 Hz, every other at 144 (72 a second), every frame at 90 (which has no even 60;
never fewer frames than the rate asks for, rather than uneven ones). A frame that takes longer to draw
than the rate allows is followed by the next at once. The screen's refresh is the shortest time
between the browser's askings over the last 30 (so it follows a screen changing its rate). The
battle keeps its own time, whatever the frame rate (a step each twentieth of a second).

**Keeping up** (Game options: **Adaptive**, on to start with; `app/governor.js`). The game aims at
60 frames a second, and mustn't stay below 30. With Adaptive on, after 5 seconds of play (things
being got ready make it slower at first), judged over 3 seconds (the median frame: a hitch now and
then doesn't count): below 30 a second, it draws less, a step at a time, settling 4 seconds at each
before it's judged again. Fewer pixels first (85%, then 70% across and down: only the drawing
buffer's size changes), then the quality level below at every pixel (the far land and the
undergrowth drawn again, less of them), and so on to the lowest level at 60% and 50%. Once it's
been near 60 (54 or more) for 15 seconds it tries the step above again, up to the quality chosen
and no further; a step that let it fall below 30 is tried again only after a minute, then two,
four..., so a device at the edge doesn't see-saw. A game stopped a while (a gap of over a second,
the page in the background) is judged afresh. Choosing a quality starts again from it, at every
pixel. Game options says what it's drawing while it keeps up ("Keeping up: drawing medium, 85% of
the pixels"), and debug mode shows it on the quality line. Not under automation
(`navigator.webdriver`): a test's frames, drawn in software, are always slow, and what it measures
mustn't change.

**Against the frames the browser asks for** (`app/frames.js` `Beat`, kept by `Pacing.beat`). A
phone saving its battery asks for 30 frames a second, not 60 (an iPhone's Low Power Mode; a
browser's energy saver and a 30 Hz screen do the same), and 30 drawn is then all there is to draw.
Fed a steady 30, the crowded fight below used to be left with 6 bodies in full for good, and the
steps above could go down to Low at half the pixels, for nothing. So "too slow" and "near 60" are
judged against the beat:

- **The beat** is the shortest time between two frames drawn over the last 10 seconds (`BEAT.span`),
  never shorter than 60 a second's, which it's taken to be till it's shown otherwise. Only a frame
  the game's own work left room for shows it (its work before it no more than half the time it
  came after, `BEAT.room`): one the game itself made late says nothing of what the browser asked
  for, so a device too slow for 60 is still judged against 60, however long it lasts.
- **Too slow** is slower than 30 a second and more than 1.3 beats a frame (`GOVERNOR.over`: 23 a
  second on a beat of 30); **near enough** is within a tenth of the beat. The crowded fight's 48
  a second is of 60: 24 on a beat of 30.
- **Frames that went to building aren't judged by** (`frames.js` `BUILDING`): one that came after
  more than half a beat of building (`#visit`: the buildings' insides and their folk, the crowds'
  figures, the soldiers and creatures dressed a step at a time) is kept as one that says nothing,
  and a window most of whose frames are such isn't judged at all. Drawing less cures none of it:
  an iPhone's slow stretches (2026-11-11, its debug log) were all building, 18.5 to 31.6 ms a
  frame of it for three seconds at 20 to 28 frames a second, and it was drawn at 0.85 and 0.7 of
  Low's pixels for them.
- **Steps that bought nothing are put back.** Each step down is judged against how the frames
  came before it: 5% quicker (`gain`) and it's bought something. Down at the last step with
  nothing bought, what's slow isn't what's drawn: every step is put back at once, and it's held
  there, not stepping down again till the beat changes, the frames come a fifth slower than they
  did (`worse`), or a minute's gone by (then two, four...). Not judged a step at a time: on a
  screen that shows a frame late or not at all, the frames come no quicker till enough's been
  taken away. Steps taken on a beat that's since slowed (the phone set to save its battery as it
  played) are put back as soon as the new beat's known.
- Game options says so on a phone or a tablet ("Your device is saving its battery and asking for
  30 frames a second, so the game draws 30, and takes nothing away for it": `app/graphicsnotes.js`
  `powerNote`, on a beat of 25 to 36 a second), and the debug log's `frame.beat` carries the beat.

The frames are kept in typed rings (`FrameWindow`) and their middle looked for four times a
second, sorted in a scratch array: a list of frames mapped, copied and sorted every frame made
149 KB of garbage a frame for the governor, the throng and the invasion budget together (about
290 µs a frame in Node; 5 µs now).

**A crowded fight first** (Adaptive too; `app/throng.js`). With more than 10 about who can be drawn
in their kind's crowd (hired adventurers, and the wild's people-shaped creatures and beasts, within
80 metres),
frames slower than 48 a second (the middle of 1.5 seconds' worth) put the 4 least seen of them in
their crowds, and so on every 3 seconds or so while it stays slow, never fewer than 6 left in full
(*Standing in*, below). Meanwhile the steps above wait (`Governor.hold`), so those far off are
drawn for less before everything is. After 6 seconds near 60 again, 2 are drawn in full again at
a time; 2 drawn in full again that made it too slow go back to their crowds, and aren't tried again
for 20 seconds, then 40, 80..., so it doesn't see-saw. Judged against the beat and not by frames
of building, as the steps above are; and with as many in the crowds as can be and the frames no
quicker than before any were, they're all drawn in full again and left so (for 20 seconds, then
40..., or till the beat changes or the frames come a fifth slower).

**How big an invasion** (`app/budget.js`, with Adaptive on or off). While there's no invasion on,
the game measures how long its frames take to update and draw (after 5 seconds of play, the middle
of the last 10 seconds', looked at twice a second), works out how many soldiers it has room for at
30 frames a second (core/invasions.js `sizeFor`: at most 360 on a computer, 160 on a phone, 120 on
a smaller one, never fewer than 60) and tells the host whenever that changes by a tenth (its
`budget` command): an invasion's as big as the smallest told by the players in its town
(docs/WAR.md *Invasions*). A frame's work is the processor's alone (it ends when the drawing's
handed over, not when the picture's made), so a device kept back by its graphics tells the least,
60, whatever its work says: while Adaptive's drawing less than the quality chosen (any step down),
or while the middle frame comes more than a fifth behind the beat (`BUDGET.behind`). A bigger
invasion would only take more of the picture away.

**Clear of buildings.** In the town, a building can stand between the camera and the player,
from whichever side it looks. The view marches out along its line from where it looks over the
height of what's built on each square (`buildings`: houses, landmarks, walls, towers,
gatehouses and keeps, not props or trees) and, finding one in the way, comes in closer than it
(staying 0.6 metres clear of it), or rises over it (up to 85 degrees), whichever leaves the
camera furthest from the player, a degree higher counting as 0.15 metres nearer, and never nearer
than 2.6 metres: a building a little way behind brings it in, one right behind lifts it over.
Never nearer than 2.6 metres and still in the building there counts only if rising doesn't clear
it: from close by, rising high over a house costs more than its few metres, and it sat in the
house.
It looks along three lines, its own and one a quarter metre either side of it (the lens is wider
than a line: view.js `PULL.wide`), and turning, as far round as it'll have turned in a quarter of
a second too (15 degrees at most), so it's in already as a wall comes round into the way. It comes
in (and rises) quickly, and goes back out slowly, once the way's been clear for 0.4 s (`hold`),
so walking past a row of houses with gaps between doesn't pump it in and out.

**The cutaway.** Whatever still hides the player (a tree, or a building too close to come in
front of), the view finds by marching along the line from the player to the camera (as far as
the camera, not past it: what's behind the camera hides nothing) over the town's height map (what's
built and the trees; not the props, a well, a cart or a stall, which are low enough to see the
player round, as out in the world), and the town's materials cut a round,
dithered hole through whatever is nearer the camera than the player (a few lines added to their
shaders; the shadows they cast stay whole).

### The ground (world/ground.js)

A mesh under each chunk of the world, rising and falling with the ground (WORLD.md, *The ground
in play*): its corners a metre apart in the chunk the player's in, and further apart further off
(`QUALITY.ground`, view.js: on high, a metre in the ring of chunks round it too and two metres
beyond; on medium and low, two metres in that ring and four beyond, turning to the far land's
look: the view, *The far land and the haze*), redrawn
finer or coarser as the player moves, lit by its slope worked out from the corners round each (across
into the chunks beside it). A metre apart, each square's split from its north-west corner to its
south-east, as the rules read heights between corners, so it's drawn just where everything stands
on it; further apart, each along its more level diagonal, as the far land is, so ridges seen from
further off don't run in steps. A skirt hangs two metres down round each chunk's edge, so where
chunks drawn at different spacings meet no gap shows between them. Where the ground's steeper
than about 33°, rock shows through the grass, all rock by about 45°: a rock texture seven metres
across laid from the side and from above, as the slope faces, at two sizes turned against each
other so it doesn't repeat; and within 8 m of the camera, fading out by 28 m, the light and shade
of a copy four times finer (1.7 m across, turned again) laid over them (`ROCK_DETAIL`), so rock
close by isn't a blur: two more texture reads, on rock alone and only that near. The rock's
picture (painters.js `rock`) is broad faces of broken stone, each a shade of its own, their edges
wavering, with bedding layers running across them, broad blotches and a fine grain; long cracks
along only some of the faces' edges, each its own depth and broken off here and there, finer ones
fainter; and pale flecks of crystal and lichen. (It was blotches and grain with dark cracks
wandering all over it, in loops, from close by like worms.) (A town on its own, in the labs, has one flat mesh under it all,
carrying on 110 metres past its edges into the fog.) A small "splat" texture, four texels to a metre made
from the chunk's squares (and three more round it, so the edges blend across chunks as if there
were none), says how much road, cobbles, soil and courtyard earth is at each point, with soft,
ragged edges, the same wherever the world's cut; the grass beside a road is worn to the road's dirt,
about a third of it right beside it (the eight squares round it) and half that a square further
off, as raggedly as the edges' noise has it (terrain plan M7b: `WORN`), so a road frays into the
grass rather than stopping at a line (mipmapped, so a far road's ragged edge, many
texels to a pixel, doesn't crawl as the camera moves); the shader blends tiling textures by it over
grass, each at its real size (cobbles about 16 cm across). The grass's own picture (a copy every
5 m) is read without its repeats showing (`UNREPEATED`, after Inigo Quilez's "texture repetition":
two copies, each shifted and every other one turned on its side as a broad noise has it, blended,
their mip level from where they're read so there's no seam where the shift changes: one more
texture read a pixel); before, its darker blob and band showed past the tall grass as a
checkerboard of 5 m squares and stripes along the world's lines (the user's photo by an aqueduct).
That noise (the patches', 61 m a copy, turned off the world's lines) also shades everything a
little lighter or darker, and wanders the lands' edges. The grass takes its land's colour
(`LAND_COLOURS`: a little yellower in farmland, darker in the woods, dark in the darkwood, pale
gold on the savannah, rust in the badlands, ash grey on volcanic land, grey on mountains, white
with snow, sand on beaches), from one texture of the whole world a texel to the plan's cell,
blended between cells, with the edges wandering 26 metres or so so the cells don't show. Every
chunk's ground shares one shader; chunks of grass alone share a material too.

**Few enough textures for a phone.** A phone's GPU lets one shader read only so many textures (an
iPhone's 16; this machine's browser allows 32), and a shader that reads more doesn't compile
there, so nothing it draws is seen. The ground reads its tiling textures (the grass, the kinds of
ground over it and the rock: `TILE`) from one texture array, and the land's maps from two
(`landLayers`: its colour and its grass afar, in sRGB; its two homeland maps and its farmland),
14 textures in all with its water, shadow and the sky's light (it read 22, and wasn't drawn on an
iPhone). A browser test walks out of the start town and fails if any shader drawn on the way
reads more than 16.

**Fields** (`core/fields.js`, the user: "Plowed ground is organized into fields"): farmland is
laid out as it's farmed, not ploughed in patches. The land's cut into blocks about 72 metres
across (`FIELDS`), their edges wandering by as much as 18 metres so no two are the same size,
each farmed if the land at its middle is farmland. A verge of grass 2 metres wide runs inside
each block's edges (4 metres of it between two blocks: where hedgerow trees grow, the land's
own things lie and the plough turned). About one block in five is left as pasture, grass all
over; the rest are in parallel strips, all of a block's one way (east to west or north to
south), 8 to 20 metres wide as its block has them, a metre's baulk of grass between each and the
next, and grass where a block runs out with no room for another. No field comes up to a road,
a bridge or a settlement's street out through its fields: at least 2 metres of the wild's own
grass are left between them, edge to edge (the user: "Farm fields should not butt right up
against roads"; overworld.js `VERGE`). The land keeps that verge square by square (a square's
middle within the verge and a road's half width, and a square's diagonal more, of a road's line),
but the ground draws a field's soil back from a road along the road's own line: 3 metres from its
edge, over a ramp of 0.6, as ragged as any edge (ground.js `FIELD_EDGE`, from overworld.js
`fieldByRoad`, the squares the road's verge alone leaves grass, and `roadEdgeAt`, how far a point
is from a road's edge), so a field by a road that runs at a slant has a straight edge, not a
staircase of whole squares. (The fields drawn far off, past the chunks, are worked out on the GPU
from the fields alone, `FIELDS_GLSL`: the verge, under a pixel there, isn't.) Each
strip's its own crop
(`CROP`): ploughed (a third of them), wheat, barley, greens, or fallow (grass). Ploughed and sown
strips are soil, their furrows running along them (the soil's texture turned for a block's strips
running north to south); the ground under a sown strip is its crop's colour (`CROP_COLOURS`),
its furrows showing through, so the strips show far off and on low quality, and the crop stands
in it as tall grass (*Tall grass*, below). Each chunk keeps its squares' strips (`chunk.crops`: a
byte each, its crop and which way its strip runs), from the world's seed and the squares' whole
metres by integer hashing alone, the same in every browser; the ground reads them from a small
texture a texel a square (`fieldsOf`), its chunks with fields only, each sown crop carried two
squares out over the grass round it (`FIELD_EDGE.spread`), so that where the soil's soft edge,
or its blur far off, reaches past a strip's squares it's the crop's colour, not a band of bare
earth round it. Trees aren't planted in the
strips (on the verges, as hedgerow trees), and of the land's own things only haystacks and
scarecrows stand in them. A hedgerow runs along each farmed block's edges (its first row and
column: `hedgeAt`; kits/hedges.js), one continuous wall of small hawthorn leaves: here trimmed
flat-topped and straight-sided, there rounded, there grown out tall and shaggy, from a metre and
a third to nearly two and a half tall and a metre to a metre and two thirds thick, all of it
changing slowly along its length (`HEDGES`); darker towards its foot and in the hollows between
its lumps, lighter and yellower along its top, flecked with blossom. Half the blocks' edges have
a gateway four metres wide in them, and a hedge breaks where a road, water or a settlement's
ground meets it. Its body is a profile swept along each run of it a ring every half metre (a
metre on low), its face pushed in and out by smooth noise from where it is in the world, so a
run carries on into the next chunk without a seam; rounded off over a few rings where it ends;
drawn with a tiling picture of leaves, lit as one soft mass, casting shadows. Sprigs of leaves,
cut out of their picture as the trees' leaves are, stand out of its top and sides, sixteen a
metre (half on low), so its outline is leaves, not a line. Nothing else grows in it (no
undergrowth, no tall grass); the drawing's alone, in no one's way.

**The fields seen from afar** (terrain plan M7b-2c; `ground.js FIELDS_GLSL`, `FIELDS_AFAR`): past
where the chunks' ground turns to the ground as it's seen from afar (100 to 150 metres), and in
the far land to the horizon, the fields go on: the ground's shader works out each point's field
and strip itself, in the same 32-bit integer hashing as `fieldAt` and from the same numbers, so
it agrees with the rules metre for metre (a test draws the GPU's fields over farmland and checks
every metre against the core's). It needs only the world's seed and which of the plan's cells are
farmland (`landColours`' `farm`, a texel a cell). Each strip is its crop's colour on its soil
(fallow and pasture its grass); past 250 metres the baulks between strips are left out (a metre
of grass there is less than a pixel), and past 300 metres the verges and hedges along the blocks'
edges are a dark band, where the hedges themselves are no longer drawn. On medium and high
(`QUALITY.fields`); on low the far land stays the farmland's colour.

**Where something stands on it** (a house, a wall, a rock, a trunk: the squares that can't be
seen through), less of the sky reaches the ground, so less of the light from all round (view.js)
does there. A chunk's field of it is worked out when it's drawn, from seven squares round it:
where things stand, blurred three squares across and along, twice over, a byte a square. At a
great building's foot it's about half (as a tall wall hides half the sky), a third a couple of
metres out, next to none round a lone trunk; the ground loses that share of its light from all
round, not of the sun's, so sunlit ground stays bright while its shade darkens towards the walls,
and buildings past the sun's shadows still sit on the ground.

**Under everyone standing on it** (world/contacts.js): townsfolk and soldiers cast no shadow of
the sun (there are too many of them), and would look set down on the street rather than standing
on it. Under each is a soft round shadow of the light from all round that their body keeps off
the ground at their feet, lying along the ground's slope (flat on a bridge's deck): half as dark
in the middle (`CONTACT.strength`), fading out over about half their height. It fades as they rise off the ground (Levitate), over half a second as they
fall dead, and to a fifth for someone unseen (Invisibility). Everyone's is one instanced mesh, a
single draw call, the list made again each frame from those drawn (only those listed sent to the
GPU); a creature casts its own shadow and has none.

**Each people's homeland** (the world plan's territories, as first claimed) has its own ground
over the grass (`HOMES`, painted as the materials `home-cat` and so on: painters.js): the cat
folk's gold grass on red earth, the orcs' red clay baked hard and cracked into plates with black
grit between, the lizard folk's black mire shining wet in its hollows with moss spreading over
it, the elves' deep moss and clover strewn with fallen gold leaves and white blossom, the dark
elves' black leaf litter with violet in it. Two small textures a texel to the plan's cell say
how much of each people's homeland is at each point (one with four peoples in its channels, the
other the fifth), read where the land's colour is, so the edges wander the same way; the most
of any there draws that people's ground from a texture array of the five (6 metres to a copy,
read again at 17 metres turned, so the repeats don't show), over the land's colour. None is laid
under the sea or lakes. The patches (below) show less over it.

The grass isn't the same everywhere (`PATCHES`): from a little texture of noise (128 texels,
tiling, a different noise in each of its four channels: made once), read coarse (170 metres to
a copy) and fine (43), it's drier and straw-coloured in broad patches, lusher and darker in
others, and here and there worn to bare earth (the earth taking the land's colour where that's
strong: grey ash, sand, snow), the patches' edges ragged. None of it touches the roads, fields
and streets, and it costs a texture read or two.

### The world outside (world/chunks3d.js)

The world is drawn a chunk at a time round the player: the 25 chunks within two of theirs (160
metres or more each way, into the fog). Loading, those round where they start are built (about
a second); after, as they go, the nearest chunk not yet drawn is built, and those more than three
chunks away are thrown away, so however far they go there's only so much of it, and never a
loading screen. A chunk is drawn a step at a time, hidden till it's whole: its squares first,
where the world hasn't made them yet, a piece a step (core/overworld.js `chunkWithin`: fourteen
pieces of about a millisecond, where the chunk whole was 12 to 15 ms of one frame, twice its
budget), then its ground's splat a
few rows at a time, the looks its features want (each made the first time it's wanted) one a
step, then its features, its trees. Each frame draws what it can in its budget (`BUILD_BUDGET`, 6
ms, shared with the settlements' buildings and the undergrowth), a step at least, and begins no
more than one chunk; while the game loads, a turn gets 40 ms (`LOAD_BUDGET`). A chunk is 64
metres, so it's a few frames from begun to drawn, two chunks off in the fog. The settlements a
little further off (within five chunks) are laid out ahead in a worker (world/layouts.js: see
WORLD.md), so coming near a town doesn't stall a frame laying it out.

**The ground the world will soon want** (app/game.js `#groundAhead`, core/host.js `soon`:
docs/WAR.md *Made ahead on the world server*). A town's soldiers come out when the player's 120 m
from its edge and its townsfolk at 100, on ground further off than the 25 chunks drawn: a city's
far side is 300 m away. The step that brought them out made that ground, 4 to 8 chunks at once,
and the game stood still for a tenth of a second or two (120 to 480 ms here, by the clock) coming
up to every town, city and capital, an army or a camp. So the game asks the host twice a second
what ground it will soon want (once the player's within 80 m more), has the chunks' own workers
work out those chunks' heights, lay out the settlements by them and find the trails near them,
and makes one of them a piece a frame (`Overworld.chunkWithin`: fourteen pieces to a chunk, about
a millisecond each here), one whose settlement or trail is still with a worker left till it's
back (3 seconds at most). The same answer names the dungeons the player's coming to, whose
levels are worked out on the layouts' worker before they're within sight of the way in
(docs/DUNGEONS.md *Its levels*). A copy of someone else's world does the same: its steps want the
same ground. Nothing hangs on it being done in time: the step makes what it finds missing, as it
always did, and the world's the same either way. Each chunk has:

- **Its ground** (above).
- **Water** (world/water.js): a sheet over the lakes, the sea, rivers and mountain streams, its
  corners at the water's surface every 2 m (a river runs down its valley; out of a river's
  channel, a lake's or the sea's level wherever that can stand, so still water beside a river
  higher up is never drawn at the river's height). Where the surface drops 0.6 m or more over a
  lip, the sheet leaves it out, and the fall's own sheet is drawn. It's drawn
  where a field says, worked out when the chunk's drawn, four bytes a square, from nine squares
  round the chunk so it meets its neighbours'. It's worked out a few rows a step, about 3.5 ms a
  water chunk in all on a desktop.
  - **How far each square is into the water** from the nearest dry one (or out of it, on land),
    softened and sampled between squares, so the shore runs in curves rather than stepping
    square by square.
  - **How the water runs** (metres a second, east and south): a river's current, the way its
    course goes through the wandering, still in lakes and the sea.
  - **How deep it is**: its surface less the ground under it.

  It's drawn like this:
  - **Ripples.** A small tiling picture of slopes (whole waves running ten ways, so it tiles
    without the lines a noise lattice leaves) is read twice, half a cycle (1.6 s) apart. Each
    read is carried along by the current from where it last started over, and faded out as it
    starts again, so neither's restart shows (flow maps, after Valve's Portal 2 water). The
    cycles are set off from place to place so they don't pulse together, and a lake's ripples
    drift with the wind.
    - On medium quality and up, a finer picture is laid over it the same way (`QUALITY.water`).
    - Water ripples harder the faster it runs, and gentler further off.
    - That's three texture reads a pixel on low and five on medium and high. There's no depth
      pass, reflection pass or refraction pass.
  - **Foam:** a broken line along the shore, and streaks where water runs faster than about
    2 m/s (rapids, lips), more the faster.
  - **Colour.** The bed's light comes up through the water, each colour less the further it has to
    come (Beer and Lambert: 0.85, 0.4 and 0.5 of red, green and blue taken out a metre, red
    first, so the shallows are green and the deep blue-green).
    - One share of the bed behind can't be kept more of one colour than another. So the bed is
      kept as much as its red comes through, and the rest of its green and blue are added as
      the bed would look under the light falling on the water there.
    - Shadows on the water darken what's under them too.
    - The water's own colour is what it takes out. The sky and sun are reflected off it, more
      the more glancing the look (Fresnel, after Schlick, 0.02 square on).
  - **The bed** is drawn as packed earth (the land sets soil there, drawn ploughed, whose furrows
    showed through); across a ford, along the way over it, as a track's pebbly earth, a bar of it
    showing under the shallows between the banks trodden bare either side, the grass worn beside
    it as beside any track (WORLD.md, *Fords*). The ground reads the water's field too
    (world/ground.js):
    - It's wet, so darker, under the water and a metre and more up its banks.
    - There's no rock at the water's edge or under it: the bed's own ground, not a channel's cut
      edge drawn square by square as cliff. Where it's all but sheer, as the rock a fall drops
      down, it's rock all the same.
    - On medium quality and up, light gathers under the water where the ripples bend it
      (caustics): a small tiling picture of a cell pattern's edges, read twice, drifting its own
      ways, wobbled by each other, the dimmer of the two kept, fading the deeper it is.

  Water can't be walked into, but can be seen over, except where it's shallow and slow enough to
  wade (fords, lakes' shallows, and mountain streams, stepped across: WORLD.md).
- **Fords** (world/art/kits/fords.js) are marked so they're seen from afar: stepping stones
  straight across the water at each, their tops just clear of it (boulders in rocky lands), a
  fallen tree's trunk across too in wooded lands, no two alike (askew of the stones, tapering
  from its root to its broken top, bent, knotted, a bare branch or two, torn roots or a snapped
  stump, barked or weathered bare), and the way over trodden bare up both banks. Only drawn, in
  no one's way: the ford's waded as it was (WORLD.md, *Fords*).
- **Waterfalls** (world/falls.js), wherever a river or stream spills over a lip 0.6 m high or
  more:
  - **A sheet** falls from the lip across the river's width. Thrown forward as fast as the water
    comes over (faster the higher the lip) and pulled down as anything falls, it arcs out and
    spreads a tenth wider to its foot, 0.3 m under the pool below. Its foam-white streaks run down
    it fast over green-blue water, fading at its sides and breaking up at its foot. Where a
    stream runs into a river, its fall is where its water meets the river's, at the bank, not at
    the river's middle, where its course ends.
  - **Mist** rises off the pool below a lip 1.5 m high or more (on medium quality and up): eight
    puffs a fall, each a soft round square turned to face the eye, rising and spreading over 4.5
    seconds as it fades in and out, all of a chunk's in one draw.
  - Each chunk draws the falls whose lips are in it, its sheets in one draw and its mist in
    another.
- **Bridges**, where roads cross rivers: each a straight deck of boards laid across it, from a
  little way onto one bank to a little way onto the other, along the road, with a dark beam along
  each edge and a rail on posts along each side. Anyone on one stands on its boards, 16 cm up
  (stepping up onto it and down off it smoothly).
- **Stone bridges** (kits/bridges.js; where they are, WORLD.md *Roads*; the terrain plan's
  M7i-2, from the user's photos of a packhorse bridge, a rubble bridge with a ring of dressed
  stones round its arch, a row of arches of coursed stone and Tower Bridge): as grand as their
  road (`GRADE_OF`, `STONE_BRIDGE.grades`).
  - **A track's packhorse bridge:** narrow, humped over one high arch (or two), of warm grey
    rubble, its arch ringed with long thin stones, its low parapets topped with stones set on
    edge, a tall one and a short one in turn; a few tufts growing out of them.
  - **A road's:** one to three arches of rubble, each ringed with dressed stones, rounded
    cutwaters of dressed stone on its piers, its parapets coped with slabs, a pillar at each end
    of them.
  - **A trade road's:** a row of lower arches of light grey coursed stone, pointed cutwaters
    carried up to a string course at the road's level, coped with slabs; near a capital or a
    city, a gate tower over its middle pier (or on the bank, over one arch): corbelled out a
    little past its faces at the road's level, the road through it under a round arch ringed
    with dressed stone, small pointed windows up it, a slate roof and a turret at each corner
    under its own spire.
  - **Its arches** (`archesOf`) spring 0.3 m over the water, from 0.6 m onto each bank and from
    piers 1.4 m wide, their crowns under the deck; each a segment of a circle as wide as its
    grade's arches span for how high they rise (three times on a packhorse bridge, 2.6 on a trade
    road's), or a half circle springing higher if it's narrower. Round each, on each face, its
    own stones (voussoirs): long and short in turn, each its own shade, standing a few centimetres
    proud, a deeper keystone at its crown; under it, its vault.
  - **Its stone** is old (atlas.js AGED: moss in its joints and on what faces up, streaks down
    its faces), three new pictures in the atlas (`rubble-bridge-old`, `stone-bridge-old`,
    `dressed-old`); dark and green-brown along the waterline (fully up to 0.3 m over it, fading
    by 0.9 m), darker under its arches, greener on what faces up. The ground under a stone bridge
    is drawn as it is under a timber one (its cobbles are the deck's).
  - **What grows** at its ends (`bridgeGrowth`): its land's plants (no pebbles, bones or sticks)
    along the foot of its walls on each bank, thicker by the water; none in the snow; grown with
    the land's undergrowth (no more draws), as thick as that's drawn.
  - **Cost:** 2,700 to 4,000 triangles a bridge, built in four steps as its chunk is drawn (2 to
    3 ms each once the game's warmed up), merged with the buildings' atlas into a draw or two a
    chunk, casting shadows.
- **Stone steps** (kits/steps.js), up the trails' steepest stretches (WORLD.md, *Trails*): a
  stone across the path for every 18 cm of its climb, its tread 0.3 to 0.9 m deep (the gentler
  the climb, the longer), reaching 15 cm past the path's edges; one stone or, as often as not on
  a wide one, two side by side. Each tread stands just over the path at its back, so none of the
  ground shows through it; past the path's edges a stone goes into the bank, or stands out over
  the ground falling away, set 20 cm into it. The ground under them still rises smoothly (it's
  what's walked, and what the navigation mesh is made from), so a walker's feet are at most a
  step's height into a tread. Of old stone the colour of the land's rock (`STEP_STONE`: the
  ruins' coursed stone, its moon, black and lime stones on pale, dark and red rock), so the
  atlas weathers them as it does the ruins: moss on the treads, streaks down the risers. A
  chunk's steps are one mesh, drawn with the atlas (one draw, and one more for shadows): on seed
  1, 49 of the 247 chunks the trails cross have some, at most 206 stones (2,472 triangles), 557
  triangles on average.
- **Cliffs** (kits/cliffs.js; the terrain plan's M7h), where the ground's too steep to climb:
  before, a smooth slope with rock painted on it; now a skin of rock standing out of it.
  - **Its shape:** the ground's own, on a lattice 2 m apart, each point moved a little off it
    its own way (so no grid shows) and pushed out along the ground's normal by how steep it is:
    from 36° it begins to stand out, by 41° it's all out; gentler than that it sinks half a metre
    under the ground, so it has no edge. Out by 0.35 m at the least, more in the rock's bedding
    (a ledge jutting at the foot of each layer every 5.5 m of height, the layers tilted and
    wandering across the land), and broken into buttresses 13 m across and crags 6.5 m (nothing
    finer than the lattice draws, or it's spikes). A cell whose side climbs more than 2.5 m has
    that side split (up to six pieces) and its triangles fanned from its middle, so a sheer
    face isn't one long sliver; each side's split the same in the cells either side of it.
  - **Its colour,** each point's own (so they blend, no face standing out): its layer's own
    shade, darker up under the ledge above, moss on what faces up in a green land, snow on it
    high up or in the cold; where it's hardly a cliff, at its brow and its foot, the ground's
    colour beside it (its land's grass and a third painted rock), so where it comes out of the
    ground no line of rock shows. Scree lies at the cliffs' feet: chips of the same rock where the
    ground eases off below a cliff.
  - **Its picture,** the land's rock (pale, red or dark where the land's is), three times the
    size it is on a boulder (the rocks are drawn with the same material: *Rocks*), laid on from three sides by where each pixel is in the world, each
    side's as much as the rock faces that way (`cliffMaterial`): a skin bent every way can't have
    a picture laid flat on it without seams or smears. Each patch of rock (about 9 m) reads it
    from a place of its own, two blended where patches meet (Inigo Quilez's "texture
    repetition"), and the rock's lighter and darker in broad patches, so its copies don't line up
    in rows. Most pixels read the picture four times, six at a corner.
  - **The same either side of a chunk's edge** (worked out from the world, not the chunk: the
    ground's heights read from the chunks round it, fetched first, one a step). Never on a road,
    a bridge, water or what's built. Only what's drawn: it stands on ground no one walks (or sinks
    under where they could), so the rules don't know of it.
  - **Cost:** a chunk's cliffs are a mesh of their own (one draw, and its shadows), made a few
    rows at a time (at most 4 or 5 ms a step, 20 to 30 ms a chunk all cliff), up to about 4,700
    triangles; 24,000 to 77,000 in the mountains round the player on seed 1. None on low quality
    (the rock's still painted on the ground there): lowered to low while playing, those drawn are
    hidden, and shown again when it's raised; a chunk drawn on low has none till it's drawn again.
- **Arches of rock** (kits/arches.js; placed by core/arches.js, WORLD.md *Arches of rock*): a
  fin of rock with a hole worn through it, as real ones are (Delicate Arch, Arch Rock on Mackinac,
  the red sandstone arches): its legs blocky and layered, its top level or bowed, a little
  lopsided, what's fallen from it lying about its feet and, as its land has it, what grows on it.
  - **Its shape:** a field of distance to the rock (`rockField`, worked out in its own frame:
    along the fin, up, and across it), meshed by surface nets on a 0.6 m lattice (`rockOf`). Its
    crest runs from the ground beyond each foot (as far as that foot `reach`es) up and over, steep
    or rounded at each end; the hole through it worn to the opening between its legs' squares,
    springing from a quarter to over half of its height, its crown as high as it `rise`s; over
    it a cap of rock 1.8 to 3.4 m deep (at least a sixth of its span), level, or bowed down at its
    middle (most of them a little, some a lot). 1.6 to 2.4 m through, tapering up its legs and
    flaring at their feet, wandering and leaning a little. On it: beds 0.9 to 1.6 m deep, some
    standing out as ledges, some worn back, the harder ones capping it; joints cutting it into
    blocks; knobs (4.5 m and smaller) and pocks. Some (two in five, where a foot reaches far
    enough) have a small window of their own worn through beyond one leg. Below a person's head
    it's kept inside its legs' squares (what's walked round is what's blocked), and whole over
    its opening. 4,000 to 6,000 triangles, worked out in 35 to 100 ms in Node, made a little each
    frame as its chunk is drawn (about nine pieces), so it never stalls a frame.
  - **Its colour and picture** are the cliffs': each point's bed a shade of its own, moss and
    snow on what faces up, the land's rock (red in the savannah and badlands, pale on the heath)
    laid on from three sides (`cliffMaterial`); darker in its hollows and under its overhangs
    (how open each point is to the sky, along its normal).
  - **What's fallen from it** (`fallen`): five to eleven big blocks against its legs, round the
    edges of their squares, and 10 to 44 chips of scree about it, thicker by its legs, some under
    its span; each sat on the ground, a little of it sunk.
  - **What grows on it** (`growthOf`): its land's undergrowth (tufts, heather, bracken, ferns,
    cotton grass, dry grass, thistles and cacti, as the land has them; no pebbles or bones): on its
    ledges and top, and round its feet; plenty in a green land (heath, mountain, tundra, beach),
    less in a dry one (savannah, badlands), a little on the volcanic land, none in the snow. Drawn
    with the land's undergrowth (one more draw), at the qualities that's drawn at.
  - **Drawn at every quality** (its legs are in the way whether it's drawn or not), a mesh of its
    own in its chunk (one draw and its shadows'), casting shadows; from afar, out to 2 km, its
    legs (each as long as its squares) and the rock over them as three boxes in its rock's colour
    with the other far shapes (far/shapes.js `archShapes`); on the minimap, its legs as thick
    strokes along the fin, as wide as their squares.
- **Broken aqueducts** (kits/aqueducts.js; placed by core/aqueducts.js, WORLD.md *Broken
  aqueducts*): a row of piers of old pale stone across a dip in the human lands, round arches
  between them ringed with their own stones, and over them the channel that carried the water.
  - **A pier** stands from 0.6 m into the ground to the channel's floor (or, broken, to a jagged
    stump of blocks, ivy hanging from it on one side or both, six times in ten), a band of dressed
    stone round it where its arches spring (its impost).
  - **Its arches** (`archesOf`): half circles from pier to pier, their crowns 0.9 m under the
    channel's floor, each ringed on each face with its own stones, long and short in turn, each
    its own shade, a few centimetres proud, a deeper keystone; under each, its vault. Where its
    piers stand more than 14 m tall, a lower row of arches under the upper, a string course of
    dressed stone along its faces halfway up, and the lower row's top a deck of the piers' stone
    between them.
  - **The channel** over them: its floor, two walls 0.9 m high and 0.45 m thick, the water's
    way 0.8 m wide between them, and over it what's left of its cover slabs (a slab a metre or so
    long, each there about half the time), flush with the walls' tops.
  - **Where it's broken:** an arch fallen from between its piers leaves a stub springing from each
    whole pier beside it, its stones broken off and the wall over them broken lower; under it,
    its stone in a heap of blocks of every size, some half sunk; a fallen pier leaves a bigger
    heap where it stood, a broken one a smaller one at its foot.
  - **Its stone** is old (`stone-lime-old` and the bridges' `dressed-old`, weathered by the atlas
    as the ruins' is), darker towards its foot and under its arches, greener on what faces up.
  - **Cost:** about 3,000 triangles an aqueduct, each chunk drawing its own piers and the arches
    from each to the next (a pier at a time, each a step as the chunk's drawn: 1 to 8 ms), merged
    with the buildings' atlas into a draw or two a chunk and one more for its ivy, casting
    shadows. Drawn at every quality (its piers are in the way whether it's drawn or not); from
    afar, out to 2 km, a box for each pier standing and for each arch (far/shapes.js
    `aqueductShapes`); on the minimap, each standing pier a block, the channel a line on to the
    next where the arch to it stands, a fallen pier's rubble a smudge.
- **Hill citadels** (kits/citadel.js; laid out by core/setpieces/citadel.js, WORLD.md *Hill
  citadels*): the humans' castle, three walled wards one above another up its hill, each part
  built on its own and drawn by the chunk it stands in.
  - **Its walls** from tower to tower: where a wall holds up its ward's terrace, the retaining
    wall's face battered all the way down (1 in 6) and the curtain on it, one face of 18 to 24 m
    of masonry from below; the outer ward's battered at its foot. A string course where the
    terrace is and another under the wall-walk; battlements on the outer edge (merlons 1.4 m wide
    and 1.8 m high, 2.1 m apart, on a parapet 1.1 m high, a man's height and chest high: they were
    1 m cubes), a low parapet on the inner; arrow slits along the face (drawn near only).
  - **A crown of machicolations** on the inner wards' walls and towers, the gatehouses and the
    keep: stone corbels at the merlons' pitch in two courses, standing out 0.35 and 0.7 m, under a
    parapet standing out over them, its underside dark: the strong shadow line under every top.
  - **Its towers**, round and battered at the foot (down the terrace's face, a talus, where they
    stand at its edge); the outer ward's topped with battlements, the inner wards' with a crown
    and a steep cone of slate 2.6 and 3 times as tall as it's wide round (Saumur's), the inner
    ward's flying pennants.
  - **The outer gate** between twin round towers 4.5 m round, crowned, its house deep between
    them, its passage under a round arch ringed with darker voussoirs, its portcullis half raised,
    torches either side. **The moat** round the outer ward, round, the world's own still water
    (its shader, its shores, its depth): the outer wall and its towers rise out of it on their
    battered feet; its far side a curved wall of stone leaning back as it rises, darker where the
    water laps it, a coping of dressed stone along the glacis's edge, its back going down into the
    glacis (nothing to see under it), a short mown verge behind it. **The bridge** over it: from
    the gate the drawbridge let down, its leaf of heavy planks bound with iron, its chains up to
    the gatehouse over the gate; then a pier, and two stone spans on a pier between them to the
    gate tower, parapets along them, cobbles on its deck. **The gate tower** over its far end,
    standing out into the water from the far side and back over the glacis: square, battered at its foot, its
    passage under round arches with a portcullis, a crown of machicolations over its outer face,
    battlements round its other sides, a turret corbelled out at each outer corner under a cone, a
    steep slate roof, arrow slits, torches either side of its gate. **The inner gates** under
    gatehouses rising 4 m over their walls, 10 m wide and reaching 3 m into their wards, crowned;
    **a stair** up to each against its terrace's face, doubling back on itself: its first flight
    along the outer lane from beside the gate away from it, a landing, its second back up the
    lane against the wall to a landing before the gate (steps 0.18 m high and 0.36 m deep, 3.5 m
    wide, each built down into the ground), parapets along its open sides.
  - **The inner close**: the great hall (tall walls, buttresses down its front with tall pointed
    windows between, a 55° slate roof between coped gables, a louvre on its ridge, its door under
    a porch); the chapel (its nave under a 55° roof, buttresses and lancets, its apse round under a
    half cone, a flèche on its ridge with a cross, its west door under a round window); and the
    keep: a battered plinth, string courses at each floor, two tall windows a face a floor, a
    crown of machicolations round its top and a steep slate roof behind; on two opposite corners a
    needle tower 2.5 m round rising 13 m over it under a spire 6.5 times as tall as it's round, a
    flag at each point; on the other two a bartizan corbelled out under a little cone; its door in
    a forebuilding up three steps (`CITADEL.keep.steps`: 0.2 m each, 0.8 m deep, 4 m wide; it had
    one, knee high, walked through at the ward's level), torches either side. **Lean-to ranges** along the lower wards'
    walls: stone under a slate roof sloping down from the wall, windows, a door, chimneys.
  - **Cost:** about 37,000 triangles a citadel near (walls 17,000, towers 11,500, the keep
    2,400, the moat's far side 1,500, the gate tower and bridge 1,000), each chunk building its own parts a piece at a time as
    it's drawn (2 to 16 ms a part), merged with the buildings' atlas, casting shadows; its moat
    in its chunks' water. Its stone the atlas's (`stone`, `stone-dark`, `stone-warm`), its roofs
    `slate`. From afar (far/shapes.js `citadelShapes`, about 1,750 triangles): its walls boxes, its
    towers columns under their cones, a dark band where each crown's parapet stands out, its moat's
    water a ring of 24 flat stretches, the bridge and the gate tower, the hall and chapel under their roofs,
    the keep under its roof, its needles and bartizans.
  - **The ground round it** kept clear (WORLD.md *Hill citadels*): grass, no fields or hedges, no
    trees, near or seen from afar (the far fields' shader leaves them out inside `FIELDS_CLEAR`).
  - **Walked** (WORLD.md *Hill citadels*): over the bridge and through the gate tower and the
    gate on their decks, the player standing at their height; up each stair flight by flight,
    step by step (`CITADEL.stair` the rules' match for the look's `CITADEL_LOOK.stair`); its wards'
    open ground paved; up the keep's steps, on their decks, and in by its forebuilding's door
    (`citadelWays` `door`).
- **Trees** (`Woodland`, kits/trees.js): every variant kept once and drawn wherever it's planted
  (Three.js's BatchedMesh), all the world's wood in one draw call and its leaves in another, only
  the trees in view (and, into the sun's shadows, only those in its); the crowns' shells and the
  patches round the feet merged a chunk at a time. Merged a chunk at a time, as the start
  town's were (they're planted here with the rest now: *The town*), a wood of 25 chunks would
  take 100 megabytes or more.

- **The settlements' buildings, props and trees**: each piece whose middle is in the chunk,
  built by the art kits as the town's are and merged with the one material (the atlas, above);
  the trees are the chunk's. Buildings are built a few at a time, within 6 ms a frame, so walking
  up to a city never stalls a frame; while loading, the game waits for those round the start.
  Each piece's meshes are made ready to merge (baked to their places, drawn into the atlas:
  town3d.js `partsOf`) in a step of their own after it's built, so the chunk's merge once they're
  all built is only joining them (`joined`): a capital's chunk's was one piece of 10 to 28 ms.
- **Chimney smoke** (terrain plan M7c; `world/smoke.js`), in the settlements and the start town:
  from the houses' chimneys and the orcs' longhouses' smoke hoods, seven hearths in ten (the same
  ones every time), and always from a smithy's forge and an orc grog hall's crown, which smoke
  higher and a little wider (`SMOKE`). A column of nine puffs, each rising 8 m over ten
  seconds, spreading from 0.3 m to 1.7 m across as it goes, leaning on the breeze the higher it
  rises and wandering a little from its line; coming in as it leaves the chimney and thinning
  away at its top, billowing (noise drifting through each puff), lit from above and greyer as it
  thins. Each puff's a square turned to face the eye, where it is in its rise worked out on the
  graphics card from the trees' breeze's time, so nothing's sent each frame. The kits record
  each chimney's top as they build it (`solid.smoke`, kept in the built object's
  `userData.smoke`); a chunk's smoke, and the start town's, are one mesh each, with one
  material for all of it. Low quality draws half of each column's puffs and medium
  three-quarters, dropped evenly so a column thins rather than breaking up (`QUALITY.smoke`).
  In the start town: 11 columns, 99 puffs, one draw, about 200 triangles, casting no shadow.
- **Banners and flags** (terrain plan M7c; `world/cloth.js`), moving in the breeze:
  - **What hangs where:** the crown's long banners on a human keep's front either side of its
    door and on a castle's gatehouse and keep; the leaf's either side of an elven keep's door, the
    spider's on a dark elven keep's front, the sun's on a cat folk's keep; the orcs' ragged
    war-red and black war banners (a black hand on them) on their poles; the peoples' banners at
    their towns' ways out (WAR.md); and pennants, in the people's colour, flying from a human
    castle's towers and keep, a human keep's front turrets and a lizard folk palace's roof.
  - **How they move:** a banner hanging from a bar swings to and fro, more towards its foot (as
    much as 12 cm), ripples (4.5 cm), hangs in standing folds (one and a half across it), and
    its foot is carried a little downwind; one hung on a wall only stands out from it, a little,
    never into it (on a wall that leans in, the cat folk's, hung out from its top as far as the
    wall leans over its length). A pennant flies out from its pole on
    the breeze (the way the chimneys' smoke leans), waves running out along it, flapping more
    towards its fly, drooping a little at its end.
  - **How they're drawn:** each people's cloth (its colour darkened for its field, or the crown's
    red and the cat folk's indigo, whose own are lost on their walls; a trim of their colour,
    their emblem, a swallowtail foot), a plain swallowtail, a plain square, a ragged war banner
    and a pennant (white, tinted by the colour they're given) are painted side by side in one
    picture (`clothPicture`). The
    kits record each cloth as they build (`solid.cloth`, kept in the built object's
    `userData.cloth`: where its top is, which way it faces, how wide and long it is, its kind and
    look); a chunk's, and the start town's, are one mesh each (`clothMesh`), with one material:
    each cloth a grid of 6 by 8 squares (a pennant's 8 by 3), every corner of it where its top is,
    where it hangs and which way it faces worked out in the vertex shader from the trees'
    breeze's time, lit as the buildings are, both sides of it. Cut out of its picture (alpha to
    coverage). Its shadow falls where it is as it moves: its corners all lie at its top until
    the vertex shader puts them in place, so it's drawn into the shadow map by a depth material
    of its own running the same placing (`clothDepthMaterial`), cut out where the picture is. One
    draw a chunk with any (and one for the start town's), and one more into the shadow map: 288
    triangles on a human keep (two banners, two pennants), 576 on a human castle, 384 on an orcs'
    keep, 192 on a cat folk's (measured, drawn with them and without).
- **Awnings** (terrain plan M7c; `world/cloth.js` `awning`), over every market stall and a
  better-off shop's counter, of canvas in the wind:
  - **What hangs where:** a stall's awning (kits/props.js) runs from a rail 2.45 m up at its back
    out past its front, falling 40 cm as it goes, a valance 24 cm deep sewn along its front; a
    shop's (kits/house.js), on a house whose household is better off (`plan.wealth` over 0.4,
    two shops in three), reaches 95 cm out from a rail over its counter, falling 35 cm, held
    up by two iron rods, its valance 20 cm. A poorer shop keeps its upper shutter of boards
    propped up as an awning, as before.
  - **How they move:** pinned at its corners, an awning's middle lifts and settles on the
    breeze (as much as 7 cm, gusting), the canvas shivering a little; its valance swings and
    ripples as a banner does, a third as much.
  - **How they're drawn:** four looks (`AWNINGS`), red, blue, green or gold stripes on a pale
    ground (the gold on brown), each picked by the stall or shop, are painted beside the
    banners in the cloths' picture: eight stripes from back to front, paler towards the back
    where the sun's faded them, a seam where the valance is sewn on, the weave a little uneven,
    and the valance's foot cut in scallops, one to a stripe. An awning is drawn from the upper
    four fifths of its look's cell and its valance from the foot (`rows`), each a cloth of its
    own (kinds `awning`, 8 by 4 squares, and `valance`, 8 by 2) in the chunk's one cloth mesh, so
    they're no draws of their own. 96 triangles each, its shadow shading the counter under it;
    the stall's boards painted as stripes before are gone (24 triangles fewer), a shop's
    shutter swapped for a rail and two rods (about the same). The cloths' picture is four cells
    wider (1,792 by 224 pixels, about 0.6 MB more with its mipmaps).
- **Gardens, fences and washing lines** (terrain plan M7c; `art/kits/yards.js`), in the yards
  behind the peoples' houses (laid out with their towns: `layoutTown`'s `yards`, worked out once
  the town's laid out, from no draws of its own, so every town's laid out as it was):
  - **Fences** along a yard's sides and back where nothing stands (a tree, a pile of barrels, a
    building), and where two yards meet, only one: the humans' wattle hurdles between round
    stakes or posts and rails, the elves' clipped hedges, the dark elves' black stone kerbs with
    iron bars, the cat folk's mud walls, the lizard folk's reed screens, the orcs' sharpened
    stakes, each its own height. They're in everyone's way, as a wall is (the squares along them
    `blocked`, half a metre at a time, and the navigation mesh walking round each run as it's
    drawn, as thick as its people's fences, and closed along the back of its house:
    WORLD.md's *Navigation meshes*), though not in
    anyone's sight. A yard is gone into by its **gateway** (`YARD_FENCE`): 1.6 m across,
    somewhere along the longest run of its back's fence if that's 2.6 m or more, or else of a
    side's, its gate swung open into the yard between stout gateposts (the humans' a barred gate
    braced across or a hurdle, the lizard folk's a panel of reeds framed in cane, the orcs'
    lashed stakes), the dark elves' an iron gate between black stone piers, the cat folk's an
    opening between two mud pillars, the elves' hedge just parted. About one yard in eight is
    left open (no fence at all), and where something stands in a fence's line (a tree, barrels)
    there's a way in round it too.
  - **Beds** (a third of the yards): the layout's soil, cut back clear of anything stood in it,
    raised in its people's edging (boards, pale or black stone, mud, cane; the orcs' heaped),
    planted in rows along it of what its people grow (`plantsOf`, each row one crop, spaced as
    it would be: `PLANTING`; a row in four bare): the humans' cabbages, leeks, runner beans up
    their canes, carrots, lettuces, onions, herbs, hollyhocks and marigolds; the elves' lavender,
    hollyhocks, lilies, herbs, chives, beans and lettuces; the dark elves' leeks, kale, lilies,
    herbs, chives and onions; the cat folk's squashes, peppers, onions, sunflowers, marigolds and
    herbs; the lizard folk's taro, squashes, peppers, herbs and leeks; the orcs' cabbages,
    turnips, kale and onions. Each is a plant, drawn as the undergrowth is (below; land
    "garden", eight looks of each from a seed): a cabbage's leaves cupped round its heart, a
    leek's fan of blades on its white shaft, carrot and turnip tops (the turnip's purple
    shoulders showing), beans climbing a wigwam of canes with their flowers and pods, a squash's
    great leaves and a gourd or two, sunflowers and hollyhocks taller than a man, peppers red and
    green, taro's elephant ears, lilies' trumpets, lavender's spikes, marigold and chive heads;
    each leaf stirring in the breeze.
  - **Washing lines:** across the back of nearly half the yards with room for one (none where a
    tree stands in the way), on two posts, sagging, as many as seven pieces of washing pegged out
    along it in their people's colours (linen, unbleached, faded blue and red; the dark elves'
    violets, the cat folk's saffron and indigo), hanging and swinging in the breeze as the
    banners do (`world/cloth.js`, a grid of 4 by 4 squares each); the orcs' a rack of hides.
  - **Kept to the town:** a yard reaching past its settlement's edge into a river or a lake,
    under a bridge or over a road isn't there at all (`Settlements` drops it as it lays the
    settlement out in the world, its fence's squares unblocked: `settlement.yards`), so no fence
    stands in water or across a road.
  - **How they're drawn:** built by the kit as each yard's piece of the chunk (the start town's
    with the rest of it), on the ground as it lies under the yard (`lieOf`: its corners'
    heights), merged with the buildings into the atlas's material; their washing in the chunk's
    cloth; the plants grown with the chunk's undergrowth (`Overworld.yardsIn`, sowing), so only
    near the player, sinking away from 40 m, and every bed planted whatever the quality level
    (only the wild undergrowth thins). An orc's stakes, a dark elf's iron bars and gate and a
    washing line's rope are only worth drawing near (`Solid.near`), left undrawn past
    `DETAIL_NEAR`: a yard's fences and gateway are 64 to 880 triangles close by (by people; the
    orcs' stakes the most), 36 to 400 from further off; a plant 50 to 400 triangles (an onion
    80, a cabbage 200, beans on their canes 390), a bed's 10 to 220 plants 1,800 to 27,000
    triangles, and at most about 80,000 within 56 m of anywhere in the most planted human city
    (seeds 1 to 3). No draws of their own (but a chunk's cloth, where it had none: its
    washing); each piece of washing 32 triangles, casting no shadow; a new tint and two plain
    colours, no new picture. Built in a few milliseconds a yard, a piece of the chunk's
    buildings at a time.
- **Each people's castle, special places and watchtowers** (core/sites.js: WORLD.md), each
  whose middle is in the chunk, built by its people's kit as a settlement's pieces are (the
  humans' castle a hill citadel, each part drawn by the chunk it stands in: *Hill citadels*; their
  abbey, windmill and manor as their landmarks).
- **The land's own features** (core/wilds.js places them: see WORLD.md, *The world in chunks*;
  kits/wilds.js draws them), one mesh a chunk with the atlas, casting shadows, and the rocks
  among them in a mesh of their own (*Rocks*, below):
  - boulders (weathered granite in the green lands, fresh jointed granite in the mountains,
    sandstone slabs on the savannah and the badlands, pale limestone on the heath, cobbles on the
    shore, black basalt in the volcanic lands), each longer than it's broad, lying along the way
    the rock runs there, sunk into the ground as the earth's built up round it over the years,
    among a few smaller stones strung out along the same way (terrain plan M7b: core/wilds.js
    `CLUSTER`), rocky outcrops, basalt columns in the volcanic lands, cairns and standing stones;
  - trees long fallen and gone silver (their trunks bending and tapering, broken branches, the
    root plate torn up with earth still in it), old stumps (*Stumps*, below), dead trees still
    standing, piles of logs;
  - bushes (with red, black or white berries, pink or white flowers, the heath's yellow gorse):
    each a lumpy mound of small leaves in its land's green, lit as one soft mass, darker at its
    foot, sprigs of leaves standing out of it so its outline is leaves, drawn as the hedges are
    (`world/art/kits/bushes.js`); termite mounds on the savannah, haystacks and scarecrows in
    the fields, stretches of ruined wall, and in the badlands now and then the ribs, spine and
    horned skull of some great beast;
  - in each people's homeland, their own besides the land's (`HOMELANDS`): the cat folk's red
    termite spires and granite kopjes, the orcs' horned skulls on poles hung with red rags,
    clusters of sharpened stakes and the wrack of old fights (a broken cart wheel, a shield,
    spears, a helm, bones), the lizard folk's mangrove roots arching out of the mud and stelae
    carved with glyphs under a serpent's head, the elves' moonstones (a crescent cut in each that
    holds the light) and bud lamps hanging from curling verdigris posts, the dark elves' stumps
    shrouded in web, silk cocoons and clusters of black crystal with violet hearts.
- **Stumps** (`world/art/kits/wilds.js` `stump`, `STUMPS`; the research report behind them,
  *Realistic procedural tree stumps*): each land's own trees' (`STUMP_LANDS`: oak and pine in
  the fields, beech in the woods, alder and birch in the marsh, birch in the elves' woods, oak
  and spruce in the darkwood, buttressed trees in the jungle), each one age, its top, bark, moss
  and fungus all of a piece:
  - **Its wall** fourteen sides round in rings from just under the ground, its outline a few slow
    waves, its foot flaring out in lobes where its roots go (two or three running from them into
    the ground), its bark wrapped round it a whole number of times (no seam), lit smooth, darker
    at its foot and between its roots.
  - **Its top** made inward from the wall's own top ring, so nothing shows through where they
    meet (a stump's body is closed but for its foot, under the ground): the bark's cut edge, the
    inner bark a step down, then the cut wood, its sapwood and heartwood (pale round orange in
    oak and pine, all one in the others) round a pith off the middle. Sawn, the cut level or a
    few degrees out; felled, the hinge left standing across it, torn and jagged; broken off,
    torn, highest on the side that held, one to three slivers standing up there, bare of bark,
    the floor of the break sinking a little to the middle (never peaked) and shards of
    splintered wood standing in it.
  - **The cut wood** drawn with the end grain's picture (`engine/painters.js` `ENDGRAIN`, two
    layers of the atlas, 256 pixels square): its rings out from the pith, wide when the tree was
    young, then narrowing, years good and bad among them, each pale earlywood and then latewood
    ending sharp, none narrower than three pixels (narrower, they'd shimmer far off: they fade
    to their wood's colour instead), rays, the pith dark, and checks where it dried, wide at the
    bark and tapering in. Drawn once in the middle of its picture, centred on the pith, turned
    and mirrored so no two show the same (and not shifted when placed, as the bark is).
  - **Its age:** fresh (cream, its rings faint, a hairline check or two), weathered (silver,
    checked wide, its latewood standing as ridges, moss at its foot on its shaded side, now and
    then bracket fungus) or old (darker, greener, its heart rotting or rotted out to a hollow,
    more moss, bracket fungus in tiers more often than not).
  - About 260 to 360 triangles each (a few hundred more in a view than the old ones, which were
    about a hundred).
- **Rocks** (`world/art/kits/rocks.js`; the research report behind them, *Realistic procedural
  rock generation*): not balls pushed in and out by noise and cut flat, lit facet by facet, but a
  few big fracture planes joined by edges worn round, quiet noise on top, and dirt, wear, moss and
  lichen where they'd be.
  - **Their shapes** (`shapeOf`): a radius for every way out from the rock's middle, its stone's
    joint sets (two or three roughly square to each other, each a plane either side, some missing:
    `ROCK_FAMILIES`), a bedding pair for sandstone, many breaks for basalt or scree, none for a
    water-worn cobble (its axes as Zingg's classes have them), over a squashed, lumpy core; the
    planes and the core joined by an exponential smooth minimum, its width how long the rock's
    weathered: a fresh block's edges sharp, a granite corestone's worn round, a corner where three
    planes meet rounder than an edge where two do. A chip or two knocked off its edges, pits worn
    in limestone, grooves along a sandstone's beds, and noise of a few hundredths of its size.
    Each land's rocks are its stone's (`LAND_ROCKS`); a standing stone, a moonstone and a carved
    glyph stone have flat sides (`standing`); a cairn's stones are slabs.
  - **Their triangles:** that radius read at the corners of a ball of triangles divided a few
    times (an icosahedron's, made once for each detail and welded: `sphereOf`), its normals its
    faces' smoothed where they turn less than its family's crease and kept apart where they turn
    more: a worn rock lit as one soft mass, a fresh one keeping its edges. A boulder or a standing
    stone 320 triangles near (`ROCK_DETAIL`) and 80 far; a boulder's lesser stones 180 and 20; the
    far rock's corners among the near one's (the ball's divided in halves and quarters), so it's
    the same rock either way, as tall, set the same.
  - **Their colour,** baked into their corners: darker where the sky's hidden (their own hollows,
    where a pile's rocks touch, and the ground at their foot), lighter on their worn edges and
    darker and dirtier in their hollows (how the surface bends round each corner), lighter and
    darker in broad patches, banded along a sandstone's beds. Where each is placed (`stoneColour`,
    as it's turned and tilted): moss on what faces up and to the north (and damp creeping up their
    feet in the wet lands), snow on their tops filling their hollows first (as white as snow is,
    however dark the stone), lichen in colonies, round patches of it on what's open to the weather,
    most on their tops and to the west (its kinds `LICHEN_KINDS`: a grey-green crust, the
    yellow-green of map lichen, orange, a pale crust, as their stone takes them), and their foot
    the ground's colour (its land's grass, as a cliff's is).
  - **On the ground:** a boulder or a stone sunk as deep as its family is (a corestone a third of
    its height, a slab an eighth); those that lie (a boulder, a stone, an outcrop, a kopje)
    leaning half as far as the ground slopes under them, standing stones upright; chips strewn
    round a bigger boulder (`CHIPS`: 3 to 9, broken off it over the years); and the ground darker
    round every rock as tall as it stands, not only round what's taller than eyes
    (world/ground.js `ROCK_CONTACT`).
  - **Drawn** (`ROCK_TIERS`, by Visual quality): on Low with the rest of the chunk's features,
    coarsely; on Medium in a mesh of their own a chunk (`stoneMesh`, one more draw and its shadows)
    with the cliffs' material, their picture laid on from three sides by where they are in the
    world (no seams, no stretching, its patches the cliffs'), finely divided in the chunk the player's
    in and those round it, the rest coarsely, each chunk's drawn again as the player comes and goes
    (chunks3d.js `#rocksNear`, their looks made a step at a time); on High finely everywhere, with
    `rockMaterial` (engine/atlas.js `ROCKS_HIGH`): the cliffs' material, and the lichen's colonies
    painted pixel by pixel, round and ragged, each with a dark rim, more of them where the rock has
    more; finer relief near (its picture read again, smaller, gone by 16 m); its worn edges catching
    the light. A program of its own, made while the game loads (chunks3d.js `primer`) on High.
  - **Cost:** a near rock's look 3 or 4 ms to make on a desktop, a far one 1 ms (a pile a step a
    rock); a chunk's rocks placed in a few milliseconds. Their corners shared between triangles
    (`StoneMesher`) and packed (normals in bytes; colours, texture coordinates and layers in half
    floats: 30 bytes a corner, not 48 a triangle's corner), let go of by the page once they're on
    the graphics card. About 100,000 rock triangles round the player in the worst mountains on
    Medium, twice that on High.
  - **The rest that's stony** drawn as rock: the scree at the cliffs' feet and round the arches
    (kits/cliffs.js `chip`: freshly broken chips), the fords' stepping stones (cobbles the water's
    worn smooth), a rockslide's heap (`obstacles3d.js`: freshly broken rock with the cliffs'
    material, a mesh to each) and the dens' boulders (a corestone's shape). Skulls and a cactus's
    ball keep the old lump (kits/wilds.js `lump`).
  - **Where they lie** is the world's (core/wilds.js `ROCKFALL`, WORLD.md): many more small than
    big, rockfall's talus fanned out below a cliff (bigger blocks further out), more on steep ground.
- **Undergrowth**, near the player only (every chunk whose nearest edge is within 64 metres,
  let go past 84), built a few things at a time in the same 6 ms a frame and drawn in tiles 32
  metres square, each built only once it's within 64 metres of the player (8 more than where it's
  first seen, so it's ready before it rises out of the ground) and drawn only while it's within
  56:
  - grass in tufts (short and tall, with seed heads; dry straw on the savannah and in the
    badlands, marram on beaches, sedge and reeds with bulrushes by water and in the marsh);
  - wildflowers in drifts of one kind: daisies, poppies, cornflowers, buttercups, dandelions
    and their clocks, foxgloves, cow parsley, yarrow, campion, thistles, heather, lavender,
    bluebells in the woods, cotton grass in the marsh and tundra; and carpets of them on the side
    of a hill that faces the sun (`CARPETS`, terrain plan M7b: where slow noise 70 metres across
    says, a little on the flat and none on the shaded side; as many again and more, most of one
    kind, the kind changing every 160 metres or so, the grass among them fewer);
  - ferns and bracken, mushrooms (fly agaric, clusters of brown caps, puffballs, and now and then
    a fairy ring), pebbles and stones (scree in the mountains), sticks and fallen branches,
    fallen leaves, molehills, rabbit holes, bones and horned skulls, cacti and tumbleweed,
    shards of obsidian, shells and driftwood, and the stone ring and charred sticks of someone's
    old campfire;
  - in each people's homeland, its own among them (`HOME_UNDERGROWTH`): the cat folk's potsherds
    and horned skulls, the orcs' bone piles and broken blades, the lizard folk's eggshells and
    glyph stones, the elves' white petals and glowing moon buds, the dark elves' glowing caps and
    blackthorn.

  Where each thing grows comes from its square: grass, not blocked, no road, bridge or water;
  how much and of what from its land (`UNDERGROWTH`: in a lush meadow about a quarter of the
  squares have something) and from smooth noise fields across the world, so there are bare
  stretches and lush ones, flowers in drifts of a kind, tufts in clumps, pebbles where it's
  rocky, sticks and mushrooms where the land's been let go and in the trees' shade, reeds by the
  water; thinner, and only the tidier kinds, in the towns. The same every time.

  **How it's drawn cheaply.** Every look is made once, the first time it's wanted, eight of each
  kind for each land, from a seed (24 MB of them kept at most, `LOOKS_KEPT`: those least lately
  wanted let go of, and made again the same if they're wanted again): rocks as rocks.js makes
  them (*Rocks*, below); trunks and branches tapered, bent tubes; stumps in rings (*Stumps*,
  above); mounds, haystacks and mushrooms turned on a lathe. Blades of grass and petals are real triangles, not pictures
  with holes in (a blade is one triangle, a flower's head five), so nothing is drawn twice over
  the same pixel and the GPU keeps its early depth test. Each thing is placed turned its own way,
  stretched, tinted and its texture shifted, so no two look alike, and a tile's are baked into
  one mesh (a lush chunk's undergrowth is about 20,000 triangles, 4 ms to build, grown a step at
  a time in the frames' budget: where it grows a few rows of squares at a time and the looks it
  wants made one a step, then each tile as the player comes near enough, placed a millisecond at
  a time, its mesh a step). Its material is the atlas's (`wildsMaterial`): both sides lit as the
  ground is, each blade's tip stirring in the breeze (how much each vertex sways), and past 40
  metres from the player everything sinking into the ground (to its foot: how high each vertex
  is over that), gone by 56, so nothing pops in or out. How thick it grows follows the quality
  level. Each vertex is 36 bytes, not 56 (`Mesher.geometry`, swaying): its position and layer
  as floats (the ground's up to 420 metres high, where a half float's in steps of a quarter of a
  metre), its normal in bytes, and its colour, its texture coordinates, its sway and how high it
  is over its foot in half floats, each triangle's texture coordinates moved a whole number of
  copies of its picture towards 0 first (they're shifted hundreds of copies by where each thing
  grows, too far out for a half float; the atlas repeats, so it reads the same); and each four
  bytes or a multiple of four, as graphics cards read them without copying them first.
- **Tall grass** (terrain plan M7b; `world/grassmap.js`, `world/grass.js`), thick over the open
  land round the player, knee to waist high: a field, as the Elden Ring's are, not tufts on a
  lawn.
  - **Where, how tall, how dry** (`grassMap`, a texel a square metre of each chunk, the same
    every time): only on open grass (no road, ploughed strip or yard, nothing standing, no water
    or bridge); as thick and tall as its land grows it (`GRASS_LANDS`: a meadow's thick and knee to
    waist high, a savannah's tall and golden, the woods' thin, none on snow), its lands blended
    across their cells' edges; in clumps and in tall and short stretches (slow noise); golden
    where the ground's own dry patches are, greener where they're lush, none where it's worn
    bare; thinner on steep ground and up towards the rock, and short and thin in a settlement.
    Its tips' colour is the land's grass's, turned to straw as it's dry. Ordered round what's
    there (the research report's "ordered layers"): thicker and taller in a ring two metres
    round what stands (a rock, a tree, a wall's foot: `GRASS_RINGS`), where the scythe and the
    sheep don't reach; trodden short, thin and yellowed within a metre or two of a road or a
    path, then thicker and taller at its verge, two to five metres off (`GRASS_PATHS`); drier
    and thinner on the side of a hill that faces the sun, greener on the shaded side
    (`GRASS_SUN`, `sun.js`). (These read the chunks round it as well, so a chunk's grass is
    worked out once the eight round it are drawn too, the same every time.) In the
    fields' strips (*Fields*, below), their crops (`CROP_STANDS`): wheat waist high and golden,
    barley a little shorter and paler, greens low and leafy, sown thick, all of a height and
    upright (the map's alpha says it's sown; none on ploughed strips).
  - **Drawn on the GPU**, four draws: each band one clump of blades (eight, each bent in two,
    inner; ten, near; eight single wider blades, far; eight single blades wider still, distant)
    drawn once for each cell of a lattice round the player. A
    clump's cell is its own spot on the land, the lattice wrapping round as the player goes, so
    nothing moves but at the bands' edges; where in its cell it grows, which way its blades lean,
    how tall each is and how green, from a hash of its cell. The blades stand on the ground as
    it's drawn (its heights round the player in a texture, read in the vertex shader), lean out
    from their clump's middle and with the breeze, darker at their feet. The far band takes over
    from the near over the near band's last fifth, and the distant band from the far over the far
    band's last fifth (*Where it ends*, below). The
    inner band (terrain plan M7j-2; medium and high only, 6 and 9 metres round the player) grows
    its clumps among the near band's, closer together (0.35 m apart to the near's 0.5), so the
    grass round the player, where the camera looks closest, is about two and a half times as
    thick, thinning out to the near band's alone over its outer half. Each band's lattice is
    centred a little ahead of the player the way the camera looks. No alpha: opaque blades, so
    Apple's GPUs draw nothing behind them.
  - **In the wind** (terrain plan M7j-2; `world/wind.js`, `GRASS_GUSTS`): the blades lean the way
    the wind blows (`WIND_WAY`, the way the smoke leans and the flags fly), and where a gust is
    passing (`windGust`: patches of stronger wind about 9 m long downwind and 16 m across,
    travelling downwind at 5 m a second and changing shape as they go; at any moment about a
    fifth of the land in one) they lean half their height further, are pressed a quarter lower
    and stir harder, their tips up to 60% paler as they bend: a wave running through the grass
    and through the standing crops. Past the blades, the ground's grass look and the fields'
    crops are paler the same way (`ground.js GROUND_GUSTS`, worked out at the ground's corners),
    so the waves run on across the meadows and fields out of the grass's reach. The undergrowth
    tosses harder in a gust and leans with it (`atlas.js WILDS.gust`), and the trees' leaves stir
    harder and lean downwind (`kits/trees.js TREE_GUSTS`). Every gust's worked out in the vertex
    shaders from where it is and the breeze's time, so nothing's sent each frame; the hash it's
    made from is in whole numbers, so the GPU's gusts are just the ones `windGust` gives.
  - **Where it ends** (`GRASS_END`; the distant band on medium and high, 44 and 62 metres round
    the player, its clumps 1.5 m apart and their blades 0.3 m wide). From as low as the player
    looks, each row's tips stand against the ground and the grass further off, so grass that
    ended at its full height (as the far band did, at 28 m on medium and 40 m on high, sinking only
    over its last few metres) ended in a line along its last tall row: bright tips and dark gaps
    against the smooth ground past it. Now:
    - The last band thins out over the stretch from where it's all there to its edge, a clump at a
      time, and grows shorter, to 15% of its height.
    - Every band's blades take the colour of the ground's grass look past them (38% of their tips'
      colour) further off, from 60% of the far band's reach to 60% of the way through the distant
      band's end: from there a blade's a pixel or two, and the grass is seen as its colour in the
      mass, not a flicker of bright tips and dark gaps. The grass fades into the ground and no line
      shows.
    - It's never drawn further than its map reaches: a chunk's width every way from the player
      (*Its map*, below).
  - **Clear round a campfire** (`GRASS_CLEARINGS`; `TallGrass.setClearings`): none grows inside
    the ring of stones of a fire near the player (a camp's, `camps3d.js clearings`; an old
    campsite's, `finds3d.js clearings`; one left in the undergrowth, `chunks3d.js hearths`), and
    round it it's trodden short, from 30% of its height at the stones back to all of it 1.2 m
    out. Up to eight at once, the nearest the player, sent each frame; each blade looks at where
    its foot is in the vertex shader.
  - **The ground under it** is darker and the grass's own colour as thick as it grows, so the
    gaps between the blades read as more grass (`ground.js GRASS_UNDER`), out to the distant
    band's edge.
  - **Past where it's drawn, and on low** (terrain plan M7b-2c; `ground.js GRASS_AFAR`), where no
    blades are, the ground takes the tall grass's look so the land doesn't turn to lawn: each
    land's grass (`grassLooks`, a texel a cell of the plan: its tips' colour, dried as the land
    is, and how thick it grows) as dark as the grass drawn is in the mass (its blades' bases and
    the shadows among them), in clumps, golden in the dry patches, none where it's worn bare or
    up in the rock, and lighter and darker as the grass's picture is, more so, so it isn't a flat
    colour. It fades in over the distant band's last stretch as the blades fade out, and the far land
    carries it to the horizon. One more texture read a pixel.
  - **Its map** is worked out for the nine chunks round the player as they and the chunks round
    them are drawn, a few rows at a time in 2 ms a frame (a chunk's about 10–20 ms in all), into
    a texture four chunks a side that wraps as the player goes.
  - **Cost** (the meadow by the river on seed 1, the software renderer, relative only): about
    100,000 triangles more on medium (330,000 to 430,000) and 210,000 on high, two draws; none on
    low. The inner band about 31,000 triangles more on medium and 67,000 on high, one draw; the
    gusts a little more work for each blade's corners and the ground's, and a multiply a pixel.
    The distant band about 29,000 triangles more on medium and 56,000 on high, one draw, most of
    them folded away where no clump grows (about 4% longer a frame on high); and a clump that
    doesn't grow (most of each band's lattice: its middle, its corners, wherever the map has no
    grass) skips the rest of the vertex shader's work.

- **Motes** (terrain plan M7b; `world/motes.js`) drift in the air round the player, each land's
  own (`MOTES_OF`): pollen over the meadows, fields and heath, dust over the dry lands, the woods
  and the mountains, fireflies over the marsh and in the jungle, pale wisps in the elves' woods
  and the darkwood, embers rising over the volcano's ash, snow falling on the snowfields. One
  draw of a hundred or more soft glowing dots (150 on medium, 300 on high, none on low), each
  where a hash of its own puts it in a box 28 metres across round the player, drifting on its land's
  breeze and wandering about it, wrapping round the box as the player goes and fading towards
  its edges; fireflies and embers flicker. Crossing into another land, one kind fades out and the
  next in; none indoors, but where a place's look has its own (an ants' nest's spores, glowing
  faintly green: docs/DUNGEONS.md), and through a door the last place's are gone at once.

The chunks also say how tall their trees, features and buildings are on each square, for the
cutaway. The minimap is painted from the same chunks.

### What flies (world/flyers3d.js)

Now and then (a try every 5 to 14 seconds, seven in ten coming to something, three flocks at
most) a flock of the land's birds flies by: songbirds and crows over the fields and woods, gulls
by the water, vultures circling high over the savannah, the badlands and the mountains, herons
over the marsh, parrots over the jungle, geese in a V over the tundra and the snow (`LAND_BIRDS`).
A flock comes from 95 metres off to one side and flies across, passing by near the player, or
circles a while over somewhere near them (vultures mostly do) before it goes; it's gone once it's
115 metres off. Each bird flies at its kind's height (songbirds 5 to 16 metres up, vultures 28 to
42) and speed, bobbing a little out of its place in the flock, its wings beating in time of their
own and, as much of the time as its kind does (a vulture nearly always), held out to glide. Each
kind of bird is one instanced mesh (a dozen or two triangles a bird, drawn whatever the number),
its wings beaten in the shader; so a sky full of birds costs a draw call a kind.

Over the wild lands wyverns hunt in (the mountains, the badlands, volcanic land and the snow),
a wyvern flies over now and then (a try every 40 to 110 seconds), 18 to 30 metres up; and within
420 metres of a great lair, while its master's alive and not down on the ground to be fought,
it circles over its lair's side of the player: a drake 28 to 40 metres up, a Dreadthorn higher (34
to 48), slower and wider (the nearest lair's, one at a time; another's goes on its way). They're the creatures
as they're drawn on the ground (beasts/), flying: legs tucked up, neck out ahead, tail streaming,
wings spread wide, beating or held out to glide, leaning into their turns. A wyvern or the drake
put out near the player (within 140 metres) to fight is seen coming down out of the sky to where
it is: one already flying about, if there is one, or from far up behind (`BeastAvatar.arrive`),
gliding lower all the way, then flaring, nose up and beating hard, and touching down facing the
way it will fight. It's where its battle's creature is all along; it's only drawn coming down.
Nothing in the air can be fought. Each player's game draws its own fliers, from its own random
numbers. A wyvern or the drake is built a little each frame (2 ms) before it comes (`hatching`),
so the first of each of its looks, a tenth of a second or more to sculpt, stalls no frame; the
labs' and tests' `send` puts one up at once.

### Inside and out (app/game.js)

Each map is drawn at its own place in the 3D world (`MAP_ORIGINS`: the world outside at the
origin, the taproom 10 kilometres east, past the world's edge, upstairs 100 metres south of
that), so nothing of one (shadows, blood, sounds) is ever seen or heard on another; a
character's place on its map is offset by its map's origin. Only the map the player is on is
shown: the world outside and the town, or one floor inside. Going
through, the screen dips to black and fades back in over 0.45 s, the camera behind the player
the way they face. Indoors, the view (`setIndoors`) has a dark background and closer fog (all
the fog's colour by 38 m, and the camera sees no further than 4 m past that, `INDOORS.clip`, so
a dungeon's rock and what's in it beyond isn't drawn at all; a dungeon's level whose look has its
own air, an ants' nest's, its own, closer, and dust lying low over its floor), the light from all round dimmed, the sun shining in at the room's windows on its sunny side (none for
a room without windows), and the room's flames flickering, each lighting it
(world/roomlight.js): the two lighting the player most are the view's two point lights, lighting
the folk and everything else too, and the rest light the room's walls, floor, ceiling and
furniture from a list in their shaders. Where the player carries a light (an ants' nest), it's
the second point light, over them wherever they go. The two point lights are always in the scene, out (at no
intensity) outdoors, so that going in and out never makes Three.js recompile every lit material's
shaders.

**Getting buildings ready.** Every half a second, outside, the game looks over the buildings
that can be gone into: one whose door is within 22 metres of the player (or whose door they're
making for) is got ready: its plans made, then each floor built, one to a piece of work, for at
most 6 ms a frame. Its folk are in the battle only from when a player's told to go in (above,
*Made as the door's gone into*: before 14 November 2026 they were from when it was got ready),
standing as they're made till a player's on their floor (*Standing till someone comes in*), and
each is dressed (their body,
garments and skin: CHARACTERS.md, *Built a step at a time*) only once the player goes in: told
to go through one of its ways in, or inside (`DOORSTEP`, app/game.js `#doorstep`), a piece of
work each after its floors. Not as they come near its door, as they were till 2026-10-25: a
player walking past Wenches and Ale's door had its 25 folk dressed in six seconds, taking an
iPhone from 350 MB held to 490 MB, and Safari closed the page. They're let go of again (their characters thrown
away, skins and all) once the player's 12 metres from it outside, though the building's still
got ready, its floors kept a little further (below): standing in the start town's square, its tavern's, smithy's,
church's and hall's doors 11 to 16 metres off, all their folk were once dressed and kept, 25 of
the 41 bodies about thirty seconds in, each holding its skin on the page and the graphics card;
dressed only at their doors, 16 were (headless Chromium, High, seed 1: the bodies' own copies 348
MB before and 110 MB after, the page's heap 748 MB and 464 MB, all told 988 MB and 715 MB); now
none of theirs are, till the player goes in. A building's folk are those on its own floors:
Wenches and Ale's twelve (seven in the taproom, five upstairs), not every one of the world's folk,
as its were till 2026-10-25. Going in there dressed all the folk of every building got ready and
the townsfolk out in the streets with them, 41 in eight seconds, an iPhone's memory from 457 MB to
683 MB, and Safari closed the page as the player began to talk to the madam upstairs; back in
after it, the game began upstairs with all 41 dressed as it loaded, and the world came up blank (a
player's crash report). The townsfolk out in the streets, and a stranger by the road, are dressed
as those who come out are, the nearest first, after everyone else (`#nextEnlistee`): as a joined
game begins, those out already, and again as it's sent the world (`rehost`; with the soldiers and
wagons, not those waiting on their kind's figure in the crowds, nor the fallen). And not while the
player's inside anywhere (`#walledOff`, as for those a dungeon's walls stand between): only there
to be seen about, they're dressed as the player comes out again. Nor the soldiers and the wild's
creatures out in the world (`#onlySeenAbout`: not anyone's own, a follower or a tamed or called
beast, nor the colossal and a town's engines). And those held in full already are let go of once
the player's been inside 3 seconds (`SHUT_IN`, `#shutIn`; a step in and out again lets go of no
one), 8 at a look, twice a second (so as not to hold a frame up letting a town's go): the
soldiers to their crowds (where their kind's figure's made; else undressed), the folk
and the wild's people-shaped creatures undressed (not the beasts built in code: their bodies
shared, each one small), each dressed again as the player comes out, the nearest first, the
townsfolk after everyone else. An iPhone on Low let the game's tab go asking a city's smith what
he had for sale: 49 bodies held, 3 of them in the smithy, the rest out in its streets (the
townsfolk, the crier, guards and barracks soldiers drawn in full as the player walked to his
door), 537 MB in all (a player's crash report, 2026-10-27). In seed 2's start town on Low, its
smithy held 10 rather than 19 (the bodies' own copies 24 MB, not 65), and five seconds out again
the townsfolk were all but all dressed. A floor is built a step at a time too (interiors3d.js `buildingInterior`: its rooms and
furniture laid out, made into meshes, made ready to merge, merged; its builders, every corner
they laid merged, are let go of then, and nothing the floor keeps, its `update`, its `drive`
or its furnishing, reads what was built: they read it once, and two floors held 4.2 MB of
builders for as long as they were held). If the player's through the
door before its folk are all dressed, its floors are built at once and the screen's kept dark
while the folk are dressed, with 30 ms of each frame (`ENTERING`, `#entering`; their skins painted
in the skins worker meanwhile; nothing drawn while it's dark, the frames' time theirs instead),
for 3 seconds at most, the rest coming in as they're dressed
after, then lit: not all of them in the one frame, as before (a guild's dozen, 3.9 s in one
frame in headless Chromium). Its floors aren't built as it's got ready, 22 metres off, but only
once the player's within 8 metres of its door or making for it (`FLOORS`, `#prepare`,
`#floorsWanted`), a piece at a time, or at once if they go straight in. They're thrown away again
once the player's 16 metres from its door (from the door of the building they're in, if they're in
one), all of them built and nothing else of it being done, though the building's still got ready;
built again once they're back within 8 metres. And of the buildings further off than 8 metres, no
more than 12 floors are kept all told (`FLOORS.most`, `#fewerFloors`): past it, the furthest
buildings' let go of first, never one within 8 metres (it'd only be built again at once). A floor's put away till the player goes in, so it's never given to
the graphics card: it's held on the page alone, a few megabytes each (its building's own parts, 1
to 3.6 MB in the start town; the wares in it are shared). An iPhone let the game's tab go holding 59
of them in a crowded town, uncounted then: what they hold is in the debug log now (`interiorsMB`,
below), and 40 metres became 30. Walking from door to door round the start town (headless
Chromium, High, seed 1), the floors kept came to 3 to 14 MB at each stop, not 11 to 15 MB; back in
the square, those within 40 metres of it were still kept (13.7 MB, from 14.6). Then another let it
go holding 56 (82 MB) standing in a big town's square, every building round it got ready, its floors
built then and kept to 30 metres, 20 at most only of those further off than 22: so since
2026-10-25 a building's floors are built only at its door, and kept to 16 metres, 12 at most. In
the start town's square, the four buildings round it (their doors 12 to 16 metres off) are got
ready, none of their floors built, where all four were. Once the player is
90 metres away (and outside), it's let go: their characters and any floors thrown away (built
again if they come back); the plans are kept, and a garrison or a court in it goes then. Its
folk are out of the battle sooner, once every player's 40 metres from its door (*Made as the
door's gone into*). Wenches and Ale's floors are built at the start and kept; its folk are
dressed and let go of at its door as any building's.

**The memory guard** (app/memoryguard.js `MEMORY_GUARD`, app/game.js `#memoryGuarding`): on a
touch screen (a phone or a tablet), what the game holds is looked at every 2 seconds, as Safari's
debug log tells it whatever the browser (`memoryNow`: the graphics card's, the sound's, the
way-finding's, and the bodies', the floors', the models' and the character kit's copies on the
page; not the page's heap, which only
Chromium's tell of: with it, a city on an emulated phone in headless Chromium came to 443 MB with
nothing short), and past 400 MB it holds less (level 1), past 460 MB less again (level 2; the
marks were set on 2026-11-10 against a count that told a compressed picture as four bytes a pixel
and left the models' and the kit's page copies out, and against a tab an iPhone closed at 541 to
548 MB so counted. Counted as it is now the same town reads about as much or a little less, the
pictures' over-count gone and the kit and the models come in, while what's held and counted
nowhere fell much further, so the marks leave more room than they did and are kept):
no more than 20 bodies in full, then 12 (the rest drawn in their crowds, the furthest first, by the
bodies' budget: `#bodiesBudget`, never fewer than a battle's nearest soldiers; the room those drawn
from a bought model have of their own, `QUALITY.models`, isn't cut, a copy sharing its model's
shapes and pictures with every other of its kind), the recorded sounds
kept decoded to 24 MB, then 12 (audio/sound.js `squeeze`: past it, those played least lately let go
of at once, and the made sounds let go of after a minute unplayed, not five), and, coming to a
higher level, the beasts' bodies and models none's drawn from let go of at once, not after a while
(`#forgetting`; `MemoryGuard`'s `letGo`, which is where anything else held idle is let go of). It
comes back down a level once it's 40 MB under that level's mark and has been at it 30 seconds
(`guardLevel`), so it isn't let go of and taken up again and again. But holding less itself takes
what's held well under the mark (the sound alone goes from 82 MB to 24, a body's 10 to 15), so in
a busy place it came down, built its bodies and decoded its sound again, passed the mark and went
back up: every 38 seconds in the city of the report below at 15 MB a body, 88 bodies built again
in ten minutes; every 78 in a town just over the mark (the real `guardLevel`, on a model of what its
levels save). So a level come to within 2 minutes of coming down (`again`) doubles the wait before it
next comes down: 30 seconds, a minute, two, four, eight, then ten, forgotten once it's held as
much as ever for 10 minutes (`forget`). The same city: 10 changes of level in its first ten
minutes, not 32, and 29 bodies built again, not 88; over an hour 20 changes, not 189, and 56
bodies, not 508. What's held is read once every 2
seconds for the guard and the debug log's notes both (`memoryLately`), in a task just after the
frame, not in it: reading it walks every body about. The debug overlay
says so ("holding less (memory guard 1)"), and the debug log carries its level (`memory.guard`,
and at each of the notes' readings, `trend`).
Safari on an iPhone closes a page that holds too much with no warning, and tells it nothing of its
memory: two players' crash reports of 2026-11-11 had it let the game's tab go at 541 MB (in a human
city, 30 bodies about, the sound 82 MB, the graphics card 312) and at 551 MB (out in the cat folk's
wilds with 98 beasts and people about, after 575), the same mark as a city smithy's 537 MB on
2026-10-27; till then nothing held less as it came near it.

**A dungeon's levels, only those about the player** (`#dungeonHeld`, `#dungeonFloors`): a
dungeon's floors aren't all built and kept as a building's are, but only the level the player's on
and the ones either side of it (outside, at its way in, the first alone); the rest let go of
(their meshes, their interiors, what the minimap had of them) and built again as the player comes
near them, a piece at a time as any floor is. Down in a boss's arena, everything above it but the
level its door's on is let go of. Measured before (headless Chromium, High): a three-level cave's
levels came to 56 MB of the page's floors as the player went in, most of it the two below.

**Doors and stairs** (app/doors.js). Each end of each link has a box a tap's ray can hit (a
building's front door, the inside of the door, the side of the stairs, the stairwell upstairs)
and a glow round its edge (new doors, as settlements are laid out and buildings made, are picked
up by `sync`): a green ribbon with a softer band either side, drawn additively. A tap on
one (after enemies, before the ground) tells the player to go through; it glows for at least
1.2 s, and while the player's on their way, pulsing, then fades.

**A place's creatures got ready at its door** (`#readyAtDoor`, app/readying.js). A tap on the door
of a place whose creatures are drawn from models not read yet (a dungeon: beasts/model.js
`modelsInside`) doesn't send the player through at once. They wait while those models are fetched
(hurried, ahead of everything else) and read, the world stopped if no one else is in it, a card
over the game saying how far it's got, and go through once they're all read. Go in now, offered
after five seconds, goes through at once, those not ready drawn as their stand-ins till they are.
Not now stays out. The models were mostly fetched already, as the player came within 150 metres of
its way in (not read: `APPROACH`). Kept while the player's in there, they're let go of 30 s after
they've left (docs/WILDS.md *A place's creatures, ready before they're met*).

**Tapping a door or the stairs** counts only looking towards it: the tap's ray heading into its
face (out of which its `normal` points, towards whoever would go through), and coming first to
its face or to the floor just before it, within its box (`at`). Not when the ray only passes
through its box on its way to the floor past it: from over the wall behind a door, with the
player come in and facing into the room; from by the stairs, inside their box, turned from them;
over the stairwell upstairs, looking at the floor beyond it; or from over the roof behind the
player come out of a building. Turned to look at it, a tap on it takes them through. Nor one
further along the ray than the near camera sees (160 m, `FAR.nearFar`): nothing past that is
drawn, and the host takes no `enter` from further off than that and the camera's 32 m behind
the hero come to, with a little over (*Doors and stairs*, `ENTER_REACH`); the tap's a step on
the ground there instead. One the host won't take all the same is said as any other refusal
at a door ("Too far away.", with the sound of one).

**The folk in the game.** Wenches and Ale's are built at the start, like the player and the orc
(their looks and clothes are `presets.js`'s `FOLK`; a start town of another people's tavern's folk
are of that people, made up as any other building's are: `world.js` `peoplesOwn`), and every other
building's as it's got ready, each of the people whose place it is (the people who founded it,
whoever holds it now) (docs/WAR.md M5: a cat folk's town's are cat folk,
named in their own tongue) and looking as their part, sex and seed have them (`characters/folk.js`, `folkLook`:
their height, build and face, their forebears' skin, eyes and hair, how they wear their hair and
beard, and what their part wears: the barkeep's apron, a wench's bodice and skirt, a patron's
tunic or kirtle, the madam's gown, a courtesan's lingerie in one of four colours, the priest's
white vestments, the guild receptionist's uniform, an adventurer's calling's arms and armour,
sheathed); the receptionist has the youthful look of a heroine of an adventure story, a young
woman with big bright eyes, a small nose and mouth and a soft jaw, and bright hair in twin tails
or a bob; all with less
hair than the player, as there are more of them, and nothing worn that never shows, lit but
casting no shadows. They have no name plates, can't
be tapped to fight (a tap walks up to them to talk), and show on the minimap as blue dots. Only
those on the player's map are drawn and animated; coming onto a map, everyone on it is put where
they are. Their acts and rests play their animations, and a sound: tankards clinking (at the top
of a toast, and softly as one's set down), ale pouring from a tap, a tankard thumped on a table.
In a smithy, each of the smith's three blows rings on the anvil and throws sparks off it; the
work hisses in the trough, steam rising; the bellows breathe and the forge's fire flares with
them (`view.flare`); and the grindstone rasps and turns while it's cranked (`interior.drive`). In
a temple, the priest's blessing chimes softly and a golden glimmer rises over the pews, and a
lit candle sends up a spark. In a guild, each of the receptionist's stamps thumps on the counter,
and paper rustles as she files a notice and as the adventurers read the board.

**Classes and resting** (core/roles.js). Everyone has a class (a role): the barkeep, a serving
wench, a patron, an innkeeper, the madam, a courtesan, the blacksmith and the apprentice, the
priest, an acolyte and the worshippers, the guild's receptionist, and adventurers (the player,
and those at the guild). A class has a title and five resting
animations, shared by everyone of it (their poses: actions.js `RESTS`, see
[CHARACTERS.md](CHARACTERS.md#resting)):

| Class | Its rests |
| --- | --- |
| Barkeep | wiping the bar, stroking his beard, leaning on the bar, arms folded, rubbing his neck |
| Innkeeper | wiping the counter, a hand to the chin, leaning on the counter, arms folded, rubbing the neck |
| Serving wench | wiping her brow, a hand on her hip, tucking back her hair, a curtsy, stretching her back |
| Patron (seated) | a toast, a long drink, a belly laugh, thumping the table, looking about |
| Madam | fanning herself, hands on her hips, touching her necklace, drumming her fingers, smoothing her gown |
| Courtesan | twirling her hair, a slow stretch, a hand on her hip, blowing a kiss, smoothing down her sides |
| Blacksmith | wiping the brow, looking over the work, rolling the shoulders, stretching the back, shifting the weight |
| Priest | hands folded in prayer, arms raised in praise, a bow of the head, the sign of the Hearth, hands clasped behind |
| Acolyte | hands folded in prayer, a bow of the head, looking about, the sign of the Hearth, a yawn |
| Worshipper (seated) | praying, head bowed, looking up, the sign of the Hearth, hands in the lap |
| Apprentice | wiping the brow, looking about, rolling the shoulders, a yawn, stretching |
| Guild receptionist | a cheerful wave, chin in her hands, a little bow, tidying the papers, tucking back her hair |
| Adventurer (the player, and at the guild) | stretching, looking about, rolling the shoulders, a yawn, shifting the weight |

The folk rest when the battle says (every 4 to 9 seconds while the player can see them).

**Beckoning.** A class can beckon (`beckons`: the courtesans). When the player comes into her
sight (on her map, within sight, with no wall between: so only through her doorway, from the
hallway in front of it), a courtesan turns to them and beckons them into her room (an "act"
event, `beckon`: `BECKON`'s timing), and the screen says so ("Gisela beckons you over"). She
does it once while they stay in sight, and again only after they've been out of it for 6 seconds
(`BECKON.again`), so walking up and down the hallway doesn't set her off at every step. Standing
her ground until she's done, she rests as the other folk do after. The
player rests after standing for 15 seconds (`PLAYER_RESTS_AFTER`) with no input (a tap, a click,
a key, the mouse wheel), no enemy in sight or after them, and no one to talk to: at once, then
every 4 to 9 seconds after each, any of the five but the last. Anything the player does eases
them out of it.

### Talking (core/dialogue.js, app/talk.js)

Tapping one of the folk (after enemies) walks the player up to them (the battle's `approach`),
and once there, a talk opens: a panel across the bottom of the screen with their name (as the
world named them) and title, what they're saying, and the player's replies, one button each
(or its number on a keyboard). Escape, the cross, walking off (any other order), getting more
than 4 squares apart, or an enemy in sight or after the player ends it. They stop what they
were doing and face the player until it's over, whatever they were about (a patrol, their
rounds, a seat), so none walks off mid-talk; a soldier who sees an enemy goes to fight it. A
talk that ends in trading keeps them so till the trade's done (WAR.md *Shops*).

A conversation is a tree (`TREES`, one for each class; `OWN_TREES` for folk with their own, by
id, such as the greybeard's siege story; and for folk who talk as another class does, `talk`:
the adventurers drinking at a guild's tables are patrons who talk as adventurers). Each node has what they say and the replies to it:

- **Lines**: one, or a few to pick from (never the same twice running), or groups for different
  moments (`{ if, lines }`: a stranger is greeted differently from someone they've met, and the
  madam knows if the barkeep sent the player). Words are filled in: `{player}`, `{name}`,
  `{fullName}`, `{title}`, `{place}` (the building they're in), `{town}`, and the given names of the folk
  there by their part (`{madam}`, `{barkeep}`..., and `{keeper}`: whoever keeps the rooms
  upstairs). What's upstairs (`if: { upstairs }`: anything, nothing, or which) chooses what the
  barkeep says of it, and whether there's a bed to ask for; an innkeeper has a talk of their own.
- **Replies** (`choices`: or another node's, `choices: "more"`, so a talk comes back round to
  what can be asked), each leading to another node (`next`) or ending the talk (`next: null`);
  with none to offer, just "Farewell."
- **Conditions** (`if`) show a reply, or choose lines: `met`, what they remember of the player
  (`flag`, `notFlag`), what the player knows from anyone (`knows`, `notKnows`), and `all`,
  `any`, `not`. Anything else (gold, a quest's state) is asked of the game (`check`), and holds
  until the game knows better.
- **Effects** (`do`) of a reply: `remember` and `forget` (theirs, about the player) and `learn`
  (the player's, known to every conversation after) are kept now, and saved with the character
  (save.js `saveTalks`: for a saved character only, set aside for another). Everything else is
  something done in the world, handed to the game (`onEffect`): buying (`{ buy: "ale", price:
  2 }`), paying, renting a room, a quest moving on (`{ quest: "orc", step: "accepted" }`). The
  world doesn't change yet: the game keeps the last 50 (`game.done`) for when it does.

**The guild's talk.** The receptionist is cheerful and a little flustered: she welcomes a
stranger to the town's branch of the guild, and signs the player up as an adventurer (`{ guild:
"register" }`: one card, good at every branch, kept with their standing: "Rank: Copper. Everyone
starts at Copper, don't pout!"). The card is the host's alone: the player learnt `guildMember`
before the guilds kept cards, and such a save is given its card from it (host.js `cardOf`); still
learnt, it gave a card on the next load even where the host had refused the sign-up. Whether they're
registered (`member`) is the game's, so every branch knows the card: one from another branch is
greeted by its rank the first time she sees it, and no one's offered another. She tells of the
quest board, their card ("How's my card looking?": their rank, `{guildRank}`, and how much more
merit to the next and what it opens, `{guildNext}`), the ranks (Copper, Iron, Bronze, Silver,
Gold and Mithril: merit for every job, and a rank earned kept: docs/WAR.md M8), the other
branches, and the portal ("What's that archway by the hearth?": where it goes, only to branches
the player's been into; what it costs, and what each rank takes off; that it's members' only, and
companions go free; each ending with what the player's own rank takes off, `{portalShare}`: the
full fare at Copper, so much off at Iron to Gold, nothing to pay at Mithril, or that they must
register first), and the chest on its other side ("What's the big chest by the hearth?": the
player's own stash, the same at every branch, two tabs and more at ten thousand gold apiece). Talking to her, the talk shows the player's rank by her name. Asked what's on the board, she lists its notices, up to four
(`notice1` to `notice4`: what each asks in a few words, and what it pays: docs/WAR.md M8); one
picked is read in full, and taken, or the player looks at the others. The adventurers are wry and give advice ("Be nice to
{receptionist}. She decides who gets the good notices.").

**The courtesans' talk** (`TREES.courtesan`) is warm and teasing, all innuendo and nothing
explicit, and built to lead to things done in the world once the game does them. Each greets a
stranger, someone she's met, or someone she's danced with differently, and she offers:

- **Herself**: where she came from (one of a few stories), once, and whether she misses home.
- **What she offers**: her company for the evening (`{ company: true, price: 20 }`, remembered as
  `company`, so she greets the player as a caller after; and the talk ends as the door closes), a
  dance (remembered, so she teases about it after), or just talk. What her company does for a
  caller she hints at (the wind of a boy of sixteen for an hour after), and so does the madam
  (asked what her ladies offer: callers get their wind back twice as fast for an hour; asked if
  it's safe, a clean house, mostly, and the adventurers' guild sells a draught for the rest).

**A courtesan's company** (core/host.js `COMPANY`), paid for: three times in four an hour's
**afterglow**, a boon (`afterglow`, on the player's plate as a rosy heart) that brings their
stamina back faster by a whole share rolled between 50% and 100% (`recoveryTimes`, the battle's
`recovery`), said as it's rolled ("Afterglow: stamina back 73% faster, for an hour."); another
company rolls it again. The rest of the time the player's caught something (the `pox`,
core/afflictions.js): **diseased** for the hour, their stamina coming back at 40%, as the wild's
sickness has it, but never hurting (an hour of that would be the end of anyone), and ended by the
same Cure disease draught. Either's kept between visits for what's left of its hour (the
afterglow with its roll). Only a courtesan's to give: asked of anyone else, nothing's paid.
(`NET_VERSION` 63: both ends of a game must agree on the stamina a run uses, and on what a
company does.)
- **What she's heard**: secrets from her callers, for a price (`{ pay: 5 }`, and the player
  learns `courtesanRumours`): the east gate, the miller's gold, the greybeard's friends at the
  keep, the ruins east of town, and the orc (which the player learns of, if they hadn't).
- **A favour** (once she's told of herself): a merchant keeps her mother's locket. Promising to
  get it back starts a quest (`{ quest: "locket", step: "accepted" }`); once the player knows
  they have it (`locketFound`, for the game to teach them when it gives them the locket), they
  can give it back (`{ quest: "locket", step: "returned" }`).

### Inside the taverns (world/interiors3d.js)

The rooms are built from their plans with the art kits' materials, five art pixels to the metre:
walls of plaster on a stone footing between timber posts under a beam, with leaded windows and
curtained doorways; flagstones in the taproom and planks upstairs; and a beamed ceiling over
every floor (below). In the taproom, the
tables with candles, tankards and plates, and benches; the bar, with tankards along its top, and
behind it two tiers of casks on a stillage, each with a brass tap, and shelves of tankards; the
hearth, a stone chimney breast with a mantel, logs and embers, three flames and a boar on a spit
turning slowly over them; two wheels of candles over the tables and a lantern over the bar;
and the stairs, two metres wide, twelve steps and a
handrail rising 3 metres along the north wall. Upstairs, rugs, the counter with a velvet runner, a ledger, a
bell, a candle and a vase of flowers, a chaise longue and side table, the stairwell with its
rail, and four bedrooms with canopied beds (their drapes red or purple), washstands and chests,
lit by red-shaded sconces; at an inn, whitewashed walls, beds hung in green, blue and ochre wool
and linen, and plain glass in the sconces. Each floor is built by its style (`map.style`), each
taproom with its own walls (`map.finish`). Everything that doesn't move is drawn from the atlas, as
the buildings outside are (atlas.js `atlasVariant`: their textures lit as relief, what shines
shining, cut away in front of the player as below): a mesh for the walls, one for the ceiling and
one for the rest, only the glass in the windows, the candle flames, the roast and the lights
apart, and the flames' glows and the beams of daylight each one more. That's 6 to 15 meshes a
floor, where each material was a mesh of its own (23 to 43), and nothing painted for
them (the taproom drew with 79 draw calls in all, with the characters and the sun's shadows; now
42). The spit turns as one mesh, and each fire is one. What's painted, dyed or woven in gold or
silver inside is cloth (`cloth-gold`...: banners' devices, a rug's border), not metal.

A smithy has bare stone walls and beaten earth dark with soot; the forge, waist-high stone with a
bed of glowing coals, two flames and a hood narrowing to the chimney, tongs and pokers hanging
from its beam, and its fire the room's light; the bellows beside it, their nozzle into the
forge; the anvil on its stump, a glowing bar on it; the quenching trough, open, iron-banded; a
grindstone in its frame; racks of tools along the north wall, and of swords and a shield along
the east; the workbench with its vice and files; and the charcoal heaped in a corner, sacks by
it. In the smithy the town's music is heard as if through its walls, under the forge's crackle.

A temple has whitewashed walls between pillars, tall windows down both sides, and pale
flagstones with a red runner up the aisle to the dais: two broad steps to the altar, stone under
a white cloth bordered in gold, with candlesticks and a book; behind it the patron's statue, a
robed figure in white with arms held out in blessing and a halo in the god's colour, on a
plinth, their colours hanging either side. Each shrine is a niche of its god's colour with a
small white statue of them and three candles before it. There are pews with high backs, a stand
of votive candles in three iron tiers, stone basins of water on pedestals, and a great ring of
candles hanging over the nave. In a temple the town's music is hushed, far off.

An adventurers' guild has floorboards and ochre plaster walls with windows on two sides, and the
guild's banners, blue with a gold shield, either side of the counter and by the door. Behind the
counter, shelves of ledgers, scrolls in their pigeonholes and a strongbox. The counter is dark
wood with the guild's crest on its front and a blue runner along its top, and on it a bell, a
ledger, a stamp and its pad, a stack of notices and a quill in its pot. The quest board is a
framed board thick with notices, each pinned or sealed in red wax, some curling. The tables have
tankards, a map, dice and candles; the hearth has a fire and a great horned skull over it; a ring
of candles hangs over the tables. Beside the hearth stands the portal: an arch of dressed stone
(the people's: marble for the elves, basalt for the orcs), nine runes up its face and two on each
leg glowing pale blue, a worn step before it, and in it a veil of light swirling into a vortex,
lighting the room round it a cold blue (`FLAMES.portal`). The veil is worked out as it's drawn
(veil.js `veilShader`, after the way games draw swirling fluid): in log-polar coordinates
about its eye (so its eddies stay round however near the eye), twisted into five arms that wind
tighter towards it and stay still, as a galaxy's do, while what's on them flows along, turning and
falling inward (so it never winds itself up); a noise flowing along them, warped by another (the
folds of a fluid: Inigo Quilez's domain warping), its finer folds only where there's room to draw
them; in deep blues to cyan, with streaks of light along the arms, a bright eye, the light drawn in
towards it, a churning rim against the stone, and the whole breathing slowly. Everything in it comes
round whole every two minutes (`VEIL.loop`), the time it's given wrapping with it, so it never
jumps; the noise repeats round the eye, so there's no seam. At medium quality and up its fluid has
one fold more (as the water's ripples: `WATER_DETAIL`). In the guild the tavern's jig plays as
lively as in a taproom.

**Ceilings.** Every floor has its ceiling, 3 metres up (`STOREY`), each people's own way
(`CEILINGS`): the humans' of limewashed plaster between joists half a metre apart, carried on great
beams across the room every 3 metres or so; the orcs' dark planks on round logs; the cat folk's
reed mats over palm-trunk vigas; the lizard folk's reeds on bamboo poles over beams; the elves' a
pale ceiling with slender ribs; the dark elves' black stone on heavy charred beams. Over the
taproom's stairs it's open, trimmed with timbers, a dark well going up out of sight. The wheels
of candles hang from it on three chains to a ring and a chain up to a hook, and a smithy's lantern
hangs on its chain. What of the ceiling is lower than the camera isn't drawn (`cutsAway`'s
`ceiling`): from under it, it's all there; from over it (the camera looking down into the room, as
it starts), none of it, so the room's seen as before; and with the camera at its height, it's cut
level with the camera, edge on, so it never pops in or out. While the camera's over all of it,
it isn't drawn into the view at all (the interior's `seenFrom`: its geometry's to draw none but
for the sun's shadows), rather than every pixel of it worked out and then thrown away, which cost
software drawing nearly twice as long a frame; it still casts its shadow, so the sun comes in
only at the windows. Boxes have no undersides unless
they're to be seen from below (Solid `box`'s `under`): the ceiling's boards, joists and beams, the
beams along the walls' tops, and the heads of windows and doors do.

**Windows and daylight.** Windows are openings in the walls (`walledIn`: the wall built under
their sills and over their heads, the posts either side standing clear of them), 1.2 metres wide,
from 0.95 to 2.3 metres up, framed in timber through the wall's thickness, with a sill, a mullion
and leaded glass: diamonds of glass in lead, each a little different, the sky's pale light in it,
the sun's warmer on the sunny side, and by night the night's dark sky (`NIGHT_PANE`). The glass
casts no shadow. The sun shines in through the
windows on the side with the most of them (the south's, east's, west's, north's first, if as
many: `daylightOf`), 35 degrees up and 18 round to one side, the walls' and ceiling's shadows
leaving only the windows' patches of it on the floor and the walls opposite, split by their
mullions; and through each sunny window a beam of it shows in the dusty air (`shaftsOf`: the
window swept along the sunlight to the floor), brightest at the window, fading to the floor and at
its edges, motes drifting through it.

**Flames.** Every flame lights the room (`lighting.flames`, as each is built: `lit`): each candle
(on the tables, the bar, the counter, beside the beds, before the shrines), each wheel of candles
(as bright as its candles), each sconce and lantern, and each hearth's or forge's fire, its own
colour, flickering its own way (roomlight.js `strengthOf`; a forge's flaring as the bellows are
pumped). A room with more than 16 has its nearest candles of a kind taken together, as bright
(`gather`). The two lighting the player most, as a point light would, are the view's two lamps
(`pickLamps`: one already lit kept unless another lights them half as much again), lighting the
folk; the rest light the room's own materials, the same sums three.js does for a point light
(`roomLit`, after its lights in their shaders: the two lamps' left out, so nothing's lit twice;
the rest listed one after another, `ROOM_LIGHT.count` of them, so each pixel works out only the
room's own, not all 16).
And their light comes back off the walls, floor and ceiling (`fillOf`: their colours times their
strengths, over the floor, `BOUNCE` times that), so a room's never black past their reach and the
more flames, the brighter. Each flame has a soft glow round it, its colour, a little unsteady, no
bigger on the screen than a phone draws a point, and none where its flame's cut away (one drawing
a floor). The lamps each people lights (`LAMPLIGHT`) colour its wheels and candles.

The hearths' and forges' fires and every candle's flame (on the tables and in the wheels) are
world/fire.js's, as out of doors, cut away as the rest of the room is; each fire's and candle's
light rises and falls as its flame is drawn (`strengthOf` with its seed and rate: the same signal
by the drawing's clock), and embers rise from the hearth. What stands in front of the player is taken down, so they're
always in view whichever way the camera looks: a strip 5 metres wide
from them to the camera (`INTERIOR_CUT`: the player's position, the direction to the camera and
the floor's bounds, set each frame by `cutFor`). In it, the walls (and what's on them: posts,
beams, lintels, doorway curtains, windows, sconces, the chimney breast and the door) come down to
their stone footing (built apart, and never cut), a whole square's length at a time, as each
square's middle is in the strip or not (a square round the edge judged where the edge runs
through it), so a wall is never sliced along its length. Only what of a wall stands between the
player and the camera comes down, so a wall behind them stays however near it they stand,
whichever way the camera looks from in front of them: a wall through the floor (upstairs, between
the bedrooms and the hallway: cut as `wall` "x" or "z", the way it runs) where it stands across its
run between them; the walls round the edge, and whatever's in a square along them (a hearth, the
shelves, a quest board, a banner, a pillar by the wall), where it stands further in from the
edge than the camera and less far than the player (counted as at least 0.1 metres in, in a
doorway, say), so with the camera beyond a wall all of it in the strip comes down, and with the
camera in the room only what stands out from the wall further than the player does; and anything
else above head height (1.7
metres: bed canopies, the shelves over the barrels) that's no more than half a metre over the line
from the camera to the player's head, so looking up from low down, a wheel of candles overhead
stays. Every other wall stands full height, so the
rooms keep their shape. Every interior material is drawn on both sides, and where a cut shows
the inside of something (a wall's end, a post), it's dark wood (`cap`), as if solid. `cutsAway`
does the same sums as the shaders, for tests. Wherever a wall has a gap of one or two squares,
it's a doorway, with a lintel and its curtains tied back at either side (`doorways`).

### The town (world/town3d.js, world/art)

The art kits build every piece of the town's layout in the art's world pixels, five to a metre,
facing south; each is turned about its middle to face the way the layout says:

- **Houses** (kits/house.js) in four styles, each house its own from its seed: whitewashed
  cottages under thick thatch (tiles in a town, a city or a capital; half-hipped or hipped, pitched over 50 degrees, their eaves
  rounded and their ridges a raised block with a scalloped edge), timber-framed houses (their
  upper floors jettied out 30 to 55 cm on a bressummer, with joists' ends and brackets under
  it), brick houses with stone quoins, bands and dressings, and stone houses with deep-set
  windows and pointed-arched doors. Barns and stables behind the houses are boarded, with wide
  doors. The layout says how many storeys each has (a village's mostly one, a town's one to
  three, a city's mostly two or three; a cottage has rooms in its roof, lit by dormers) and
  which trade a house on the market or a main street keeps a shop for (baker, butcher,
  greengrocer, potter, weaver, chandler, cooper, cobbler, apothecary), its front open over a
  counter of boards, its goods set out: a striped awning over it if the household's better off
  (moving in the breeze: *Awnings*), or else the upper shutter propped up as one.

  A house is laid out as a builder would (a facade grammar, after Wonka and Müller's split
  grammars; its sizes the carpenters', and BlendBuildingCreator's, studied not copied): its
  storeys, then each wall split into bays, each bay given a door, a window or nothing (the front
  a door and a window on every floor, bay over bay; the sides and back fewer), then each opening
  let into its wall (a real hole, its reveal going back to leaded glass, glass with a glazing
  bar, or a dark opening with shutters, as the house can afford), dressed with a sill and lintel,
  shutters (painted on a better-off house, open at a slant), window boxes of flowers, a door's
  strap hinges and step; then the timber frame (kits/framing.js) fitted round the openings:
  sole plate and top plate, posts at the corners and between the bays, a rail at the sills,
  studs cut where the windows are, and in the solid panels braces (an upturned V in the lower
  panels, a St Andrew's cross under a window, a corner brace up top), or close studding on a
  rich house; then the roof (kits/roofs.js: gabled, hipped or half-hipped, with thickness, the
  fascia and soffit at its eaves, the verges' bargeboards, ridge and hip tiles, an old ridge
  sagging; a roof open beneath, over the well or a shelter on posts, has the underside of its
  boards drawn under every slope instead, so it isn't seen through from below), the gables
  carried up under it (framed on a timber house, with a little window), the chimney stack (up a
  gable end outside, or through the roof) and dormers, each with its own gable over its window.
  Nothing at the roof's top is seen through from the street: the ridge and hip tiles sit on the
  slopes, closed beneath and at their ends (a ridge's run on a little past a gable's verges), a
  thatched ridge's band has its scalloped edge cut down into the thatch, and the bargeboards are
  boards all round, seen from behind where they stand up past the roof. A stack outside never goes up the front
  gable, across the door and the name board or sign over it: a house with its gable to the street
  has it up the back one.

  Its weathering is painted on its corners: dirt splashed up the foot of the walls, damp rising
  up them (darker and a little brown-green to 0.15 m, gone by 0.95 m) and, on a wall facing north
  as the house stands, a little green in patches low down (to 0.4 m, gone by 1.8 m: terrain plan
  M7j-3, `peoples/kit.js` `wallWeather`, the same on every people's houses: `weathering`'s
  `facing`; none on a tent), shade under the eaves and jetties and in the reveals, streaks, moss
  on the roof where it faces north, and each house's limewash a little its own colour. Kept,
  not let go: the ruins' moss and ivy curtains are theirs alone. About three cottages in ten have
  a patch of ivy climbing a bare stretch of a side or back wall from its foot (`ivy.js`
  `ivyClimb`, `CLIMBING`: 1.1 to 2.4 m across, up to 0.55 to 0.9 of the ground floor's height,
  lower to its sides; never on the front, nor within 0.3 m of an opening, nor across the middle
  of a gable end where a chimney may stand), from its own random numbers so the rest of the house
  is as it was: about 16 triangles a patch, drawn with the chunk's ivy. A colour worked out at
  corners is blended between them, so a plain stretch of wall drawn as one face from its foot to
  its eaves would blend the dirt into the shade: one grey, a tenth darker than it's meant to be
  over the walls of 391 houses, and more than a little wrong over nearly half their area. So the
  weathering says where it turns (its `bands`: where the dirt fades out at 1.25 m, where the shade
  under the eaves begins 0.9 m below them, and just over the eaves, where it stops, so a gable
  isn't shaded all the way up), and every upright face half a metre wide or more is cut level
  there (Solid.face). The walls are then drawn within 2% of their weathering, 5% of their area
  more than a little out (the rest mostly timbers, too narrow and dark to be worth cutting), for
  15% more triangles; each people's weathering says where it turns too (their walls from 18 to
  51% of their area out to 7 to 18%, for 4 to 7% more). In the start town a frame draws 5 to 6%
  more triangles for it (the same draw calls), and building a piece takes about as much longer
  as it has more (the slowest, a cat folk's castle, about 20 ms rather than 16 on a desktop: the
  weathering, worked out for every corner, now reads its numbers without taking lists apart,
  which V8 didn't do for free). Most houses are 300 to 2,000 triangles (a two-storey timber
  house with a jettied front about 2,400).
- **Burnt houses** (kits/burnt.js `burntOf`; core/burnt.js, WAR.md *Burnt houses*): a house the
  Behemoth of the Rift set burning is built as it stood by whatever builds it (any people's
  kit: town3d.js `builderOf`), then made over as it is at its stage (`BURNT_LOOKS`):
  - **burning**, and **burnt** the day after: its glass gone, and whatever grew on it; its walls
    broken off jagged between three and nine tenths of the way to its eaves (by noise over a
    couple of metres, a triangle at a time where its middle is, so it breaks off in steps as
    courses and panels fall: `clipped`), and blackened, more the higher up and in patches,
    a little brown; its roof fallen in. On the ash over its floor lie heaps of stone and charred
    boards; what's left of its beams lies across it, fallen at one end or on the ash, a post or
    two still up. While it burns, two to four great fires leap in it (lights.js `blaze`: their
    flames 1.6 m across and 2.6 m high, their embers, their light on what's round them, 20 m, as
    a torch's is, and their smoke, a great dark column 15 m high: smoke.js `blaze`); the day
    after, two columns of smoke rise from it still;
  - **framed**: its walls up to its eaves again, soot left on them here and there; new rafters
    every 60 cm or so up to a ridge, a tie beam across every third pair; scaffolding all round it
    (two rows of poles every 2.4 m or so, ledgers every 2 m up, boards on the highest lift and
    every other one below, a brace now and then); timber stacked by its door; no glass in yet;
  - **roofed**: whole again but a little soot, the scaffolding still up along its front and a
    side.
  Its hearth, its lamps and its banners are out till it's whole. Where it's drawn in the start
  town, the block it's in is built again as it goes from stage to stage (town3d.js `rebuild`,
  what was drawn kept till it is: its pieces, and their chimneys, banners, lights and windows,
  kept with each block for it); out in the world, the chunks it's in (chunks3d.js `rebuild`,
  `burntOf`). The game looks every half second at how far on each is (game.js `#syncBurnt`).
  The building lab shows a street's or a town's houses at each stage (`&burnt=burning`,
  `burnt`, `framed`, `roofed`: *Houses*), and a settlement's out in the world.
- **Special buildings** (kits/landmarks.js), each from its piece of the layout. Every people's
  name boards and hanging signs are clear to see from the street (`test/signs.test.js` looks at
  each of them from in front, from below, from 30° either side and, a sign hanging out from a
  wall, from 30° and 55° along the street): nothing of the building stands before them, its
  lamps, braziers and beam ends beside or below them, a hanging sign's stay tied up to the wall
  above its bracket (or propping it from below, short of the sign), never across it, and each
  picture a little in front of its frame's face, never in it. A hanging sign hangs from what's
  behind it, its board 20 to 45 cm off it (its bracket's reach in front of the wall: not inside a
  buttress or pier standing out from the wall, nor hung out in the air), with nothing within 30 cm
  either side of the board; every church's, of every grade, Romanesque or Gothic, is looked at:
  - **Taverns**, built as the houses are (timber-framed, stone or brick, as the tavern's seed
    says), one storey or two, with a wide door in the middle of the front. The tavern's name is
    painted in gold blackletter (UnifrakturMaguntia, kits/signs.js, loaded as a web font) on a
    board just over the door, however many storeys it has (landmarks.js `OVER_DOOR`, as the
    guild's, the town hall's and the shops' are: its frame 30 cm clear of the door's top, so
    whoever walks up to it, the camera behind them, sees it before them; along the floor above,
    as it was, it was never in view walking up to it), on a ground of oxblood, green, blue or
    black; its ground floor 4.1 m tall at least on two storeys to have room for it and its sign. Its
    sign hangs from an iron bracket past the board's end: the tavern's emblem
    (kits/emblems.js: 25 of them, a stag, a boar, bells, a crown, a rose, a ship, keys... one of
    them or as many as the name says) painted in gold on a coloured field in a gilt frame, the
    name on a scroll under it. A lantern hangs on the other side of the door, under the board,
    with barrels and a bench outside. *Wenches and Ale* is stone below and a jettied,
    timber-framed floor above, its sign a barmaid in a red bodice raising two foaming tankards.
  - **The adventurers' guild**: a two-storey hall of stone, timber or brick, 16 by 12 metres,
    its name on a blue board just over its door (its ground floor 4.3 m tall), blue banners with
    gold hanging under the board either side of the door, its crest (a shield over crossed
    swords) hanging past the board's end, and a board of notices outside.
  - **The town hall**: the house it was, in its street's look (a cottage's made timber, for a
    storey above), with a wide door in the middle of its front up a stone step, "Town Hall" on a
    dark red board just over it (its ground floor 4 m tall), the sign of the town's keys past
    the board's end, and a lantern either side of the door, under the board.
  - **The shops of the house kit** (art/kits/kitshop.js; the humans', in every settlement they
    stand in, a village's master's as a city's): each built of the kit (docs/LICENSED_MODELS.md,
    *The house kit*) in a look of its own, the same on every lot, so a shop's known by its
    building from town to town: walls of a colour and an awning of stripes no house has
    (painters.js TINTS, cloth.js `SHOP_AWNINGS`), its fill, roof, storeys and timbers' figure
    (`SHOP_LOOKS`). The swordsmith's brick sooted dark over a stone ground floor under red clay,
    its eaves to the street, square panels, a broad forge stack at one end smoking thick, red and
    black stripes; the armorer's limewash blued like steel over stone, a slate hipped roof, close
    studding, steel blue and white; the Occult Scriptorium's oxblood plaster, three jettied storeys
    under a tall slate gable to the street with a finial, leaded glass, purple and black; the
    alchemist's sage green under an orange half-hipped roof with a dormer, X braces, its chimney
    smoking green (smoke.js: a chimney's own colour), green and cream. The masters' are their
    trade's look grander: the Master Swordsmith's three storeys, close studded, finials on its
    gables; the Master Armorer's three storeys, a gable over its door rising through its hipped
    roof where there's room; the Mystic Emporium's violet, three jettied storeys, leaded glass, a
    gable over its door or a dormer, violet and gold. The crafters' (docs/CRAFTING.md): the
    bowyer's yew-orange plaster over a stone ground floor under shingles, jettied a little, braced
    timbers, olive and buff stripes; the leatherworker's umber under a red half-hipped roof,
    square panels, brown and tan; the tailor's madder rose, three jettied storeys under a slate
    gable to the street with a finial, leaded glass, rose and white; the jeweller's lapis blue
    over stone, a slate hipped roof with dormers, close studded, leaded glass, lapis and gold. Its
    door is the kit's (1.05 m by 2.06 m
    over the plinth: core/insides.js `SHOP_DOORS`, and the glow round it), in the middle of a 2 m
    module in the middle of its front, its leaf where the game has its door (1.8 m in), up a
    step; its front laid out symmetrically about it (`centredRun`): a shop window either side
    under its awning, what it sells set out under them (no higher than the awnings over them).
    Its name's on a board on the first floor's wall over the door (the ground floor's storey has
    no room over the kit's door under its band), standing in front of the frame, over the sill
    and under the windows either side; its sign hangs from an iron bracket on the first floor's
    front corner post (either corner: the door's in the middle), its board across the front so
    it's seen from up and down the street, under the eaves and any jetty, over the awnings, a
    master's banners (either side of the way in, out in front of the awnings) and the Emporium's
    lanterns (by the door), within its own lot clear of its neighbours' eaves
    (`test/kitshop.test.js` measures them all on lots of every size, and in laid-out villages,
    towns, cities and capitals). Till the kit's read, and without the licensed models, the game's
    own below, in its look's walls, roof and storeys, with the kit's door. Each people's shops
    have looks of their own: any other people's are its own kit's (below) till theirs are set out
    in `SHOP_LOOKS` and built (world/kithouses3d.js `SHOP_KITS`).
  - **The shops** (art/kits/shopfront.js; the specialists', the crafters' and the masters', the game's own): the
    house it was, in its look's walls, roof and storeys (kitshop.js; a people's with none, its
    street's look, a cottage's made timber, its eaves clear of the name), its door in the
    middle of its front up a step, its name on a board just over it, however many storeys it has
    ("Swordsmith", "Armorer", "Occult Scriptorium", "Alchemist", "Bowyer", "Leatherworker",
    "Tailor", "Jeweller", "Master Swordsmith", "Master Armorer", "Mystic Emporium"; landmarks.js
    `OVER_DOOR`: its foot 2.72 m up from the floor,
    its frame 30 cm clear of the door's top and above the windows and their awnings, its ground
    floor 3.8 m tall at least on two storeys to have room for it). So whoever walks up to it, the
    camera tilted forward behind them (15 degrees down), sees it whole before them from 4 m off
    and further (along the floor above, as it was, it was never in view walking up to it; at the
    camera's usual 35 degrees down, it's above the view close up). Its sign hangs past the
    board's end, above the awnings (inside a master's banners): a sword, a great helm, an open
    book and quill, a flask, a longbow and arrow, a stretched hide, a tailor's shears, a ring
    with its stone, crossed blades under a crown, a helm, and a glowing orb (new emblems:
    emblems.js). A striped awning over each window
    (a master's has banners in velvet and gold instead), and what it sells set out either side of
    the door (`dressShop`): a rack of blades and a whetstone; a harness on its stand and a board
    of shields; a lectern with a book open on it and tomes stacked by a skull; a shelf of bottles
    and herbs hung to dry; a rack of bows and a straw butt with arrows in it; a hide on its frame
    and hides piled on a trestle by a pair of boots; bolts of cloth in a rack and a dummy in a
    cloak; a jeweller's case under a propped lid of glass and its scales; the Emporium's orb
    glowing on a marble pillar between lanterns of violet and green glass. Each people builds its own (`shop` in each kit), as its barracks: the elves a round hall of marble
    under one petal roof, its name on a board standing by the way in; the dark elves a thorn
    house; the cat folk a mud-brick town house; the lizard folk a plastered house on its platform
    under a band of glyphs; the orcs a longhouse, its name hung under its porch and its sign
    nailed to the porch's post. The others' signs hang from a post by the door (`standingSign`).
  - **The barracks** (a village's guardhouse): the house it was, in its street's look (a
    cottage's made stone), its door in the middle of its front up a step, "Barracks" (or
    "Guardhouse") on a board over it or along the floor above, the sign of a shield by it, a
    torch either side of the door, shields hung on its front between the windows, a rack of
    spears against it on one side and a straw butt with painted rings on the other. Each people
    builds its own (*Each people's buildings*): the elves a round hall of marble under one petal
    roof, its name on a board standing by the way in; the dark elves a thorn house with a rack of
    glaives and iron spikes along its plinth; the cat folk a town house with a lookout tower at
    one front corner; the lizard folk a long house of white plaster on a low terrace, a rack of
    spears tipped with obsidian and a war drum; the orcs a longhouse, its name hung under the front
    of the porch over its door, posts topped with skulls either side, a rack of spears and a war
    banner. The building lab
    (`building-lab.html?show=landmarks`) shows each people's, and its inside (`show=insides`).
  - **The keep**: a great stone tower, battlemented, a round turret at each corner under a cone
    of slate, a hipped roof inside the battlements, arrow slits and taller lights on every face,
    and a door of dressed stone up two steps between two long banners of the crown (stirring in
    the breeze: *Banners and flags*), the crown's sign by it, and the crown's flags flying from
    its two front turrets.
  - **The church**: built to a grammar of Romanesque and Gothic (`world/art/kits/church.js`), as
    grand as its place (`core/setpieces/pieces.js` `churchOf`, from the settlement's size):
    - a village's **parish church**, Romanesque: thick walls with small round-headed windows,
      pilaster strips and a corbel table under the eaves, a buttress at each corner, a round
      apse, and a squat tower over the door under a low stone pyramid;
    - a town's **church**: a nave over lower aisles lit by a clerestory, buttressed between the
      aisles' windows, an apse; Romanesque (round arches, a low pyramid on its tower) or Gothic
      (pointed arches, stepped buttresses with pinnacles, a many-sided apse, a spire of eight
      faces between four pinnacles), as its seed falls;
    - a city's or a capital's **minster** (and an abbey's church), Gothic: a west front between
      two towers and their spires, a rose window with stone tracery over a gabled portal, a tall
      clerestory held up by flying buttresses from pinnacled piers over the aisles, a many-sided
      apse, and a slender spire on its ridge.

    All of them on the same 12 by 16 m lot with the door where the temple inside is entered (up
    two steps in a portal of warm stone, round-arched or pointed under a steep gable), on a socle
    of dark stone; the Six's gilded sun of six rays on the spire (a minster's on the spire over
    its ridge), and the patron's sign by the door (the patron's emblem: Aurelia's sun, Brannoc's
    stag, Ithriel's star, Morvaine's lantern, Seliane's rose, Dunmar's anvil), hung from the face
    of the buttress up the tower's corner beside the portal (a minster's from its tower's wall
    there). The building lab
    shows one of each. From afar a church stands as tall as it's built, a minster with its two
    towers (`world/far/shapes.js` `FAR_CHURCHES`).
  - **The smithy**: a stone workshop with an open shed over the forge, anvil and quenching
    trough, and its sign (an anvil and hammer) by the door.
  - A market hall on stone columns with stalls of produce beneath, and a windmill with a
    thatched cap and four sails.

  (KayKit's buildings were tried first, but they're toy-like: their doors are twice a person's
  height.)
- **Props** (kits/props.js) are built for the game in the same hand: a well (a ring of stone,
  two posts, a windlass and bucket, a roof of shingles), barrels of staves bellying out under
  iron hoops, crates battened at their edges, sacks tied at the neck, a handcart, a stack of
  logs, a pile of stone, a rack of spears, an archery butt painted in rings, and market stalls
  with striped canvas awnings (in the breeze: *Awnings*) over counters of goods. (KayKit's models were the town's props before;
  next to the houses they looked like toys.)
- **Trees** (kits/trees.js) are grown for the game, nothing to download: seven kinds, each grown
  several ways (24 variants in all, each from its own seed, so the same every time), each tree
  where it stands turned its own way and a little bigger or smaller.

  | Kind | How it grows | Height |
  | --- | --- | --- |
  | Oak | A short trunk splitting into crooked, spreading limbs; a broad crown of lobed leaves; dark furrowed bark | 7 to 9 m |
  | Beech | A tall smooth grey trunk; boughs in a dome; bright oval leaves | 8 to 10 m |
  | Birch | A slender white trunk with black marks; arching boughs, drooping twigs, small pale leaves | 7.5 to 9.5 m |
  | Scots pine | A bare trunk, orange and scaly higher up; a flat crown of upturned boughs, needles in tufts | 8.5 to 10.5 m |
  | Spruce | Whorls of boughs in tiers to a point, drooping, needles in flat sprays | 7.5 to 9.5 m |
  | Lombardy poplar | Short boughs straight up, a column | 9.5 to 12 m |
  | Apple | Low and twisted, a round crown, apples among the leaves | 4 to 5 m |

  A tree grows as a trunk that leans a little and tapers from its foot; boughs round it
  (by the golden angle, or in whorls), as long as the kind's crown shape says for how far up
  they are, bending up to the light or down under their weight (resting on the ground rather
  than going into it) and crooked; and branches on those. The wood is tubes, their bark running
  up them; the leaves are cards (squares with a picture of a cluster of leaves on a twig, or a
  spray or tuft of needles) round the branches' ends, turned every which way (a spruce's lying
  level along its boughs), lit as if the crown were one rounded mass (their normals point out
  from its middle, and they're lit the same from either side), darker deep inside it, and each a
  little warmer or cooler. Their edges are soft where the picture's drawn multisampled
  (alpha-to-coverage, as the hair's and the banners' are), a plain cut-out where it isn't.

  **Rooted.** The trunk's foot (`rootedFoot`) swells out towards the ground, all round and more
  in a buttress over each root (2 or 3 for a birch, 5 or 6 for a beech, as the kind's `foot`
  says), and carries on 20 cm into the ground, so there's no edge where it stands. Each root
  runs on down from its buttress as one spur, broad and low along the ground (its top showing
  as a ridge in the earth), then steeply into it while still thick: going in gently, a round
  root shows as a long thin point, like a claw. The bark is darker and mossy low down, to the
  full colour 1.1 metres up (a birch's nearly black at the foot). Round each foot lies a patch
  of bare earth, moss and what's fallen (oak, beech, birch, poplar or apple leaves in their
  autumn colours, a few windfall apples, or pine and spruce needles and cones), fading into
  the grass: each kind's drawn on a canvas, laid a centimetre over the ground and drawn over it.
  These add about 240 triangles, so a tree is about 1,900 triangles on average.

  **Shadows.** The leaves don't cast shadows themselves: thousands of overlapping cards, each
  tested against its picture, cost more to draw into the sun's shadow map than everything else
  in the view (on the software renderer in the browser tests, a frame at the forest's edge took
  1.1 seconds instead of 0.35). Each crown's shadow is cast by its shell instead: 180 triangles
  round the middles of its leaf cards (as far as they reach in each direction, smoothed, so a
  spruce's comes to a point and a poplar's is tall and narrow), drawn only into the shadows
  (`onBeforeShadow` and `onBeforeRender` switch it on and off). Three.js draws a shell's far
  side into them, so a crown's own leaves, inside it, aren't in its shadow, while the ground,
  the buildings and folk under it are. Its own depth material (`dapple`) makes holes in it with
  a noise in the world, a few where the sun looks through the middle of a crown and more towards
  its edge, so the shadow is dappled with a broken, leafy edge. The bark casts its own shadow.

  The pictures (bark, leaves and litter) are drawn on canvases when the game starts (each kind's
  side by side on one picture), so every tree shares three materials. The leaves stir in a
  breeze (`TREE_WIND`: each part of a crown in its own time, more the higher up), and anything
  of a tree within 3 to 7 metres of the camera fades out in a dithered pattern, so the camera
  never looks through a wall of leaves. The start town's trees are planted with the world's
  (`buildTown`'s `woodland`, the chunks' `Woodland`: each variant kept once and drawn wherever
  it stands, each tree culled on its own), its crowns' shells and the patches round its feet one
  mesh each. They were merged, a copy of its variant's wood and leaves for every tree, a tile of
  the map 24 metres square at a time (`plantTrees`, which the labs, having no chunks, still
  use): for a town's 124 trees (seed 2) 14.3 MB of corners on the page, and as much again on the
  graphics card as its tiles came into view. Planted either way a tree's the same: the same
  materials, every corner where its merged copy had it (to a fifth of a millimetre: the batch's
  matrices are 32-bit floats), lit and tinted the same, and its box, which says how high it
  stands on each square for the camera's cut-away, the same to the bit (`Woodland.plant`'s
  `fitted`).

The world round the town, its trees too, is drawn a chunk at a time (world/chunks3d.js, above).

Textures are sized in metres too: bricks courses of 10 cm, slates of 15, stone courses of 35.
Each is painted (engine/painters.js) with how high each pixel stands as well as its colour:
mortar low between the bricks, a slate's lower edge over the next, the grain of the timbers.

**One material** (engine/atlas.js). Everything built (houses, landmarks, props) is drawn with
one Three.js material: every texture is a layer of one texture array (256 pixels square, 26
layers), painted in workers while the land is laid (asked for before they're done, the texture
takes theirs once they are, rather than painting them all again on the page: 1.4 s of it in
headless Chromium, about 5 s on a phone); each vertex says which layer it's drawn
from, and its colour (a plain material's colour, times its weathering) multiplies the layer's.
The kits still ask for their materials by name (engine/materials.js `material`), and a textured
one's own picture is painted only when it's first wanted (drawn, or asked for: `paintPicture`):
out in the world it's drawn with the atlas instead, so it never is. They were painted as the kits
first asked for each: the start town's while loading (28 pictures, 352 ms in headless Chromium;
then 14, 181 ms: the ground's and the tavern's insides; now 8, the ground's alone, the insides
drawn from the atlas too), the rest in the middle of building a chunk as the player first reached
another people's lands (57 in all: 1.1 s in Node, up to 118 ms for one). A bridge's planks are
painted as it's made.
Its heights are lit as relief (bump mapping: how the height the one read of the texture gives
changes to the next pixel, across and up), so walls and roofs have depth close up at no cost in
triangles. (It read the heights at the next pixels again: a frame of the start town took a tenth
longer in software rendering, for the same picture.) Glass (windows, leaded ones too; water in a
well or a pool; obsidian), iron, gold and silver, and slate shine (`SHINES`): a highlight where
the sun or a lamp catches them, and the sky reflected in them, more of it at a glancing look
(Fresnel, less so the rougher the surface: Karis's fit for phones), and that much less of the
sky's light taken in beneath. (The sky's there to reflect only where three.js says the light
from all round is the baked kind, by a name of its own: `ENVMAP_TYPE_CUBE_UV` in r186,
`ENVMAP_TYPE_PMREM` in r187. The atlas and still water, world/water.js, ask for either, and a
test fails if three.js has neither: without it what shines would mirror nothing, and nothing
would say so.) Glass mirrors the sky sharply; iron has a broad dull sheen; gold
and silver reflect in their own colour, their own paint half as bright; slate has a soft sheen,
mostly at a glancing look. What's painted, dyed or woven in gold or silver has a colour of its
own that doesn't shine (`paint-gold`, `cloth-gold`, `cloth-saffron`, `cloth-silver`; golden
fruit are `quinces`). A vertex's shine rides on its layer (256 times it, added: no more
kept for it), so everything's still one material; only what shines does any more work.
Windows are lit at night (`WINDOWS`: their glass, plain, leaded, green or violet, and the
lanterns'; not water or obsidian): a warm glow from within, flickering a little as a hearth's or a
candle's light would, on the glass and not its leading (Day and night, above). Each window has a
seed of its own (1 to 15), worked out as its building's merged (its glass told apart as the
triangles that touch, the seed from where its middle is), riding on its layer too (2,048 times
it): through the dusk the windows come on one after another by their seeds, by the night's start
all of them; after midnight about a third go out, one after another; through the dawn the rest
go out, the last to come on going out first. A tavern's, a church's, a guild's and a keep's windows, and the lanterns,
are lit all night. The insides' windows aren't lit (they show the night outside).
Everything that doesn't move is merged a
block of the town (32 metres square) at a time, so each block is a draw call or two, and only
the blocks in view (and in the sun's shadows) are drawn: a town of 23,000 to 39,000 triangles
of buildings and props. What's only worth drawing near (a timber's sides and ends, a band's or a
strap's: anything standing no more than 10 cm proud of its wall, whose front is drawn anyway)
is kept apart as it's built (Solid's near faces) and merged last (town3d.js `joined`: the mesh's
userData.far says where it begins), and a chunk more than 40 metres from the player draws only
what comes before it (chunks3d.js `DETAIL_NEAR`, `drawFar`): a third fewer triangles in the
humans' buildings from there, and nothing to see missing, those sides being thinner than a
pixel at that distance even on a phone.

What the atlas draws is given to the graphics card in about half the bytes it was
(engine/corners.js `sharedCorners`, as each piece is made ready to merge: town3d.js `partsOf`).
A corner was 48 bytes, five 32-bit floats' worth of attributes, and every triangle had three of
its own. Now corners alike in everything, to the bit, are kept once and the triangles say which
they're drawn from (an index: the same triangles in the same order, so `userData.far` and the
shadow passes' runs count the triangles' corners as before), and which way a corner faces is
three signed bytes, not three floats. At the human capital (seed 1) 871,000 corners drawn are
480,000 kept, 55%, each mesh's index 16 bits: 39.9 MB before and 20.0 MB now, 24 bytes a
corner drawn; a quarter of making a piece ready is sharing its corners (71 ms of 248 over 120 of
the capital's pieces, in Node). Nothing seen changes:
- **The normal.** The lit shaders make it a unit long again, so only its direction counts, and
  of the directions three bytes can say a near one's looked for, not only each side rounded on
  its own (`byteNormal`): over a hundred thousand ways to face, a thirtieth of a degree off on
  average and never a third (rounded, a sixth on average); a wall's, a floor's and a 45 degree
  roof's exact. A third of a degree is half a percent of the sun's light on a face at most.
- **The colour stays in floats.** Some are over 1 (a tint's: 1.02 at the capital), which a byte
  can't say, and the darkest are 0.003, where a byte's steps are as big as the colour: soot, iron
  and slate would come out in blotches. (Half floats would do, four to a corner, but that's
  another shader for the one material, and a sixth of what's saved.)
- **The layer stays a float.** With its shine and its window's seed it's up to 33,000, so it
  doesn't fit the normal's fourth byte, and it's four bytes however it's kept.
A licensed kit's houses, indexed as they come, and what's drawn with a material of its own (a
sign, ivy, a light) are as they were.

While it's built, `buildTown` also records how tall whatever stands on
each of the town's squares is (a
`heightMap`, read anywhere with `at(x, z)`; a building over the squares under it and its eaves,
as it's turned, not its turned box), for the cutaway.

### Each people's buildings (world/art/peoples)

Every people builds with the same engine as the humans (engine/solid.js: walls with real
openings, lathes, lofts, tubes, the one atlas material and its weathering) and the same pieces
of a layout (a house of a type and size, a landmark, a structure, a wall, a tower, a gatehouse,
a prop), each people's kit (`PEOPLE_KITS`, `builderFor`) building them its own way; the humans'
are the kits above. What's turned on a lathe, run along a tube or lofted is shaded as the round
thing it is: each corner has its own normal (straight out from a rod's path, tipped along it as
far as it narrows; round and up a lathe's outline), so huts, domes, thatch cones, pots, rods,
spikes and ribs look round rather than cut in facets, at no cost. Where an outline turns sharply
(over 40°: a hut's wall meeting its roof) it keeps its edge, and what's meant to be faceted says
so (`smooth: false`: pinnacles, needle spires, the dark elves' pyramid roofs and obsidian
shards, the orcs' hide pyramids). A spike let into a wall, a spout, a post on what it stands on
has only its outer end capped. Each builds from its seed, never the same twice, within a budget of
triangles (a house under 6,000, a landmark 9,000, a special place 14,000). A solid's faces work
out each corner's texture position and colour once, however many triangles it's in, and keep
their corners as they're drawn, 32-bit floats in room that grows (`Floats`), not lists of
numbers turned into them after: the same bytes, a quarter less time building a capital's and
a city's chunks of each people, and less garbage to collect.

- **The cat folk** (cat.js, cat-landmarks.js, cat-places.js), after the Sahel's mud-brick
  (Djenné, Timbuktu, the Tiébélé compounds): round huts and beehive huts of mud under thatch,
  granaries, figure-eight houses, flat-roofed block houses and Sahel town houses with timber
  spikes (toron) and pinnacles, walled compounds, their walls battered and whitewashed in bands;
  a court tavern, a Djenné-style temple, a smithy with its clay furnace, a domed guild hall, a
  town hall with stone cats, a kasbah keep and a mat-roofed market; the sun temple, pride rock
  and the watering hole; a kasbah castle, mud walls, gatehouse and bastions. The tavern, guild,
  town hall, barracks and shops, Sahel town houses on a plinth, have two steps up it to the door,
  as wide as the door bay and sunk a little into the ground (cat.js `STOOP`).
- **The orcs** (orc.js, orc-places.js): bow-sided longhouses of hide on battered basalt, round
  hide huts on rings of stone, basalt block houses and hide tents; a grog hall, a broch temple, a
  great forge, the war council's and chieftain's halls, a broch keep and a loot market; the war
  totem, the skull pit and the fighting pit; a ring-fort castle, a palisade of sharpened stakes,
  a gate and lookouts; skulls, horns, iron spikes and war-red banners.
- **The lizard folk** (lizard.js, lizard-places.js), after the Maya's houses and temples:
  apsidal marsh huts, deck houses and saddle-roofed clan houses on stilts, reed-arch halls, palm
  thatch and bamboo; a reed-hall tavern, a stepped temple, a forge shed, a spirit house, a
  palace hall, a platform keep and a floating market; the ziggurat, the hatchery and the serpent
  pool; a temple-fortress, a serpent wall, a gate and a lookout; serpents' heads and frets.
- **The elves** (elf.js, sylvan.js): ground houses and pagodas of pale stone under petal roofs,
  houses round great trees and up in their canopies; a hall of leaves, a colonnaded temple, a
  pavilion smithy, a stave-roofed guild, a council tree, a tiered keep and a market under leaf
  canopies; the moonwell, the tree hall and the starwatch; a tree castle, wave-topped walls and
  an ogee gate. A piece can grow great trees with the town's.
- **The dark elves** (darkelf.js, sylvan.js: the same flowing lines, turned sharp): thorn
  houses of black stone and charred planks under swept hips with fins and fangs, spire houses
  and pods; a hall tavern with a spider on its sign, an octagon temple gripped by spider-leg
  buttresses, a smithy, a stepped-gable guild, the Archon's hall, the Black Tower and a
  web-strung market; the spider shrine, the obsidian spire and the shadow gate; a ring castle,
  thorn walls and a gate; faerie fire violet in their lancets and along their eaves.

Each has its own well and stalls on its market (props.js), and builds its insides of its own
stuff (world/interiors3d.js: the cat folk's mud and laterite, the orcs' basalt, hides and logs,
the lizard folk's lime and bamboo, the elves' marble and heartwood, the dark elves' black stone
and charred planks), lighting its lamps its own way (firelight, pale moonlight, lavender) and
dressing its walls (sun discs, horned skulls, a Maya fret, a vine with moon buds, obsidian fangs
and webs). The dark elves' black stone wants more light than others' rooms, so theirs have more
of it, their own way: their violet lamps hanging round the walls are lit with witchlight (cold,
all but steady: `FLAMES.witchlight`), and half a lamp's spacing on from each, clear of the
windows, a cluster of amethyst shards glows in an iron cup on a bracket at a sconce's height
(`DARK_SHARDS`, `FLAMES.shard`); their candles and wheels burn a pale lavender (`LAMPLIGHT`). A
taproom of theirs is about half as bright again as it was.

**Their trees** (kits/trees.js, `HOME_TREES`): in each people's homeland most of the trees
(seven in ten) are their own, and in their settlements three in five: the cat folk's acacia (a
short trunk forking into climbing limbs, spreading level at the top in a flat umbrella), the
orcs' ironbark (squat, blasted and twisted, a few rust-red leaves left on it), the lizard folk's
weeping willow, the elves' silverbark (tall and straight, pale as birch without the black, its
leaves gold-green) and the dark elves' nightspire (a spruce's tiers, taller and narrower, black,
its needles violet). They're grown by the same rules as the rest, three ways each.

**Their war camps** (camps3d.js, peoples/camp.js): the humans pitch ridge tents of canvas in
their colour; the cat folk low domes of matting banded with ochre, a mat on forked posts over
the door; the orcs cones of hide on poles crossed above them, a horned skull lashed at the top;
the lizard folk palm thatch on decks of planks on bamboo legs; the elves leaves of green cloth, a
silver rib along each; the dark elves steep violet and black pyramids, a spike at the top and
silk strung over the door. Each people's tent is built once and copied.

See them all at `building-lab.html?people=cat&show=street` (or `landmarks`, `structures`,
`insides`, `castle`, `place`, `village`..., `home` for the middle of their homeland, `camps` for
every people's camp).

### Characters in the world (world/avatar.js)

An avatar is a character (characters/character.js) kept in step with its actor in the battle.
The game shows everyone between where they were at the last two battle steps, so they move
smoothly at any frame rate, and the avatar follows that on a spring (critically damped, of
stiffness 12 a second). The spring rounds off the corners of the battle's ways (and its steps
aside round others), so a sprint runs in smooth lines; it trails
by under a third of a metre walking and about a metre and a quarter sprinting, and catches up
as the character slows to arrive. The walk's stride follows how far the avatar really moved, and
it turns smoothly to face the way it's going (standing or attacking, the way its actor faces). Characters in the game grow only part
of their hair (the quality level's share, in fewer, wider strands: at the game's distance it
looks the same), which roughly halves their triangles.

**Posed as often as they're seen.** Posing a body (the walk, what's layered over it, the feet on
the ground and the hands reaching) is most of what a character costs a frame, so it's done only
as often as it can be seen to be (`Avatar.every`, `posingEvery`, from `View.heightOnScreen`: how
tall it looked when the world was last drawn, or out of view): the player every frame, and anyone
150 pixels tall on the screen or taller; smaller, every 2, 3 or 4 frames; out of view, every 8,
and at once when it comes back into it. Anyone moving fast enough for it to show is posed more
often: a foot on the ground mustn't slide more than a pixel and a half with the body between
poses, and in a blow, a flinch or a fall the hands count as going 4 metres a second, so a fight
is posed every frame unless it's tiny. Everyone follows their actor every frame whatever; a
body's posed for all the time and way since it last was. One that casts a shadow (a player's) is
never taken to be out of view. Creatures are posed every frame: they cost 10 to 40 µs. They're
drawn only in view, and the wight lord's cape is blown about only in view (WILDS.md, *Drawn
only in view*).

**Fewer triangles as they're smaller.** By the same measure, anyone but the player is drawn with
a quarter of its body's and garments' triangles under 360 pixels tall (in full again over 420),
and under 140 (the quarter again over 170) with a tenth of its body's, its garments' as far as
they go without sinking under what they're over, and a far thinner hair; its eyes with a tenth at
both (`Character.fitDetail`, characters/lod.js, described in
[CHARACTERS.md](CHARACTERS.md#performance)): the same vertices, pictures and bones, more lists of
triangles made in a worker, once for everyone dressed alike. In a crowd only the 2, 4 or 6 biggest
on the screen (by Visual quality: world/view.js `QUALITY.crowd`) are drawn in full, the rest at
the quarter at most (`#crowding`). Everyone, the player too, is drawn into the shadow maps with
their fewest, near or far (below, *Shadow maps drawn with only what they need*).

Attacks, flinches and falls (characters/actions.js, described in
[CHARACTERS.md](CHARACTERS.md#fighting-actionsjs)) are started by the battle's events: an
`attack` event starts the weapon's attack (in any of its five ways but the one it last used),
timed so its blow lands when the battle's does (a kick with a weapon in hand leaves the hands on
guard); a `draw` event draws the weapon from where it's put away with its flourish, or puts it back,
with its sound as the hand takes it or lets it go (a blade's ring leaving its scabbard and the click
of its hilt going home, something slung off the back or taken from the belt, knuckles cracking);
a character only stands on guard with its weapon out, while it's fighting: striking, having struck
in the last 2.5 seconds, or with an enemy it can see within its weapon's reach and 2 metres
(`#fighting`; each one's answer to that last kept, and worked out again every quarter second of the
battle's time, each at its own: app/fight.js `foeNear`, `guardDue`. Asked of everyone for everyone
every frame, it took 0.4 to 0.8 ms of each in an invasion of 173, measured in Node, and 0.03 to
0.06 kept); a
`hit` makes the target flinch in the way the attack's `reaction` says, from the side the blow came
from, flushes their skin red for a moment and shows the damage; a `death` makes them fall as a
body does (back from a blow in front, or down onto the knees and over; forward from one behind:
[CHARACTERS.md](CHARACTERS.md#fighting-actionsjs), Falling), letting go of what they hold, lie
still for 4 seconds once they're down and sink out of sight until they come back; a `knockdown`
throws them onto their back, and they get up as the battle lets them. The thud, the blood
pooling under them and their shadow fading wait till they hit the ground (`die` and `knockdown`
say when).

**Where they look** (`#gazing`; characters/gaze.js, described in
[CHARACTERS.md](CHARACTERS.md#the-vitruvian-body)). Everyone's eyes and head turn towards whoever they're
fighting (their attack's target, or the one they're set on, alive and on the same map); else
whoever they're talking with (the player and the one they're talking to look at each other);
else, for anyone but the player, the player when they come within 4.5 metres and 100° of ahead
of them, for 2 to 5 seconds at a time, then not for another 4 to 10 (`GAZE_NOTICE`: noticed, not
stared at); else ahead, glancing about now and then. They look at the other's eyes (93.5% of
their height up). The dead don't look at anything.

**Emotes** (core/emotes.js; the animations' ways in
[CHARACTERS.md](CHARACTERS.md#emotes)). Eight: wave, bow, nod, shake the head, cheer, fist
pump, puzzled and beckon.
- **The player's**, from their own wheel or the Action Bar (each `emote:` and its name: a new
  character has a wave, a bow, a nod and a cheer on wheel two). It's a command to the host
  (`{ type: "emote", emote }`), so everyone they play with sees it (the host's `emote` event:
  `{ id, emote }`, played on whoever's on the player's map). They stop where they were going to
  show it; it's refused mid-blow or mid-spell ("Not in the middle of a blow or a spell."), down or
  dead. It ends, eased out of, as soon as they're off somewhere, fighting or fall. `NET_VERSION`
  60.
- **The folk's greeting** as someone comes to talk to them (the host's `talk` event):
  `greetingOf` their role or kind (`GREETINGS`): a bow from a ruler, steward, councillor, reeve
  or priest; a nod from a sentry, a soldier or a follower; a wave from everyone else (sat down, a
  nod). They nod at every other reply the player chooses.
- **Cheering** (`cheering`): a foe falling within 12 metres of those standing about (not going
  anywhere, fighting, talking or sat down), each of them cheers or pumps a fist 0.3 to 1.2
  seconds after (by their ids and the fallen's: the same every time; `CHEERING`). The folk cheer
  a creature of the wild or the orc falling at anyone's hand but another creature's; soldiers
  and followers a foe of theirs falling at the hand of anyone who's no foe of theirs. A soldier
  of the town struck down by a raider: only the raider's own cheer.

Each emote shows its face (smiling for a wave, a cheer, a fist pump and a beckon; as they are for
the rest). They're for the eyes only: nothing in the battle waits on them but the player's own
stopping.

**Everyone but the player's own hero** has their garments drawn all at once, one mesh with one
picture of the whole outfit (docs/CHARACTERS.md, "Equipment"), so a soldier in their people's
uniform is 12 to 17 draw calls rather than 21 to 26. The player's own are drawn one by one: they
change what they wear, and are seen closest.

**The other players** are drawn all at once too (app/game.js `OUTFITTING`, `#outfitting`; the
scaling plan's slice `5-5`, [generated/crowd_rendering_plan.md](../generated/crowd_rendering_plan.md)),
but never while it would keep a change from showing:

- **What they put on shows at once**, drawn one by one in the frame the host says so (`#regear`:
  `setEquipment(ids, { merge: false })`), as it always was. Once it's been as it is 5 seconds of
  the game's time (`after`), their outfit's picture is put together a step at a time, 2 ms of a
  frame (`budget`: a step at least, one player's at a time, the first changed first; in the
  skins' worker where it can be, waited for a frame at a time: docs/CHARACTERS.md, *Garments'
  pictures painted elsewhere*), the
  garments drawn one by one meanwhile; then, in one frame, their meshes are one mesh drawn with
  it (`Character.merging`), and each garment's own material is let go of. A second change while
  it waits or while it's put together starts the 5 seconds over, and nothing's kept of what was
  begun: the picture half made for the outfit they wore is let go of (`#giveUpOutfit`), unless
  someone else is making the same one.
- **Come into the world as it's played**, a player's dressed at once (`#mirror`), so one by one,
  their outfit put together from the next frame; one built a step at a time (as the game loads,
  or made again after a polymorph) is built all at once from the first.
- **The way back** (`drawApart(id)`, `piecewise`): any one of them put back to one by one, at
  once and for as long as they're in the world, and all at once again (`drawApart(id, false)`).
  `OUTFITTING.others` off, they're all one by one, as they were.
- Whatever's on them is as it was: what they carry, a shield on the back and a helm are things
  of their own, not garments; wounds are on the one mesh from the frame it's made
  (world/wounds.js patches whatever a body's drawn with); one unseen by Invisibility stays so,
  its one mesh made as faint as the meshes it's made from, and so does what they put on
  meanwhile (it showed plain till the spell ended). A likeness for a party icon is drawn from
  whichever they are then.

Measured in headless Chromium (software, 1000 × 600, the start town of seed 1), the player and
seven others before them, each in gear of their own (the starting gear; the humans', the elves'
and the orcs' uniforms; a jerkin and travel cloak; plate; a gambeson and cloak):

| The seven others | One by one | All at once |
|---|---|---|
| Meshes (skinned) | 105 (79) | 56 (30) |
| The frame's own draws of them | 105 | 56 |
| The frame's own draws of all eight heroes | 119 | 70 (41% fewer) |
| ...and with the sun's shadow maps' draws of them (47 near the camera, 88 far, the same either way) | 166 near, 207 far | 117 near (30% fewer), 158 far (24% fewer) |
| Pictures their garments are drawn with, on the graphics card, 131 to 184 pixels tall | 33.3 MB (20 garments' pictures at 512, each shared by all who wear it) | 18.7 MB (seven outfits' at 512) |
| ...43 to 60 pixels tall | 33.3 MB | 4.7 MB (at 256) |
| Held on the page by the seven | 45.8 MB | 34.8 MB near, 23.9 MB far |

A garment's picture is shared by everyone who wears it and an outfit's is its wearers' alone, so
what's saved in pictures depends on who wears what: six of those twenty garments are the
player's own hero's too, kept whatever the others wear, and with the seven near the camera the
whole card held as much either way (282.1 MB all at once, 281.9 MB one by one, the kit's idle
pictures let go of). Seen small, an outfit's pictures are a quarter the size and it's all
saving. Putting the seven's outfits together took 4.0 seconds of the game's time between them.

**How it looks.** In full, the same: the same garments in the same places (the one mesh is the
meshes it wore), with the outfit's one picture where each garment had its own, which differs
only along the garments' edges, a texel wide, where the picture says which of two is on top.
Each of the seven was pictured alone, lit as on a fair day, one by one and then all at once in
the same pose (put together in place, the game stopped), and the two pictures compared by the
measure the levels of detail are held to (CHARACTERS.md *Performance*, about 2%: the share of
the figure's own pixels that change by more than 48 levels of 255):

| Wearing | In full, 835 to 887 px tall | At the quarter level, 277 to 294 px tall | Full against the quarter, one by one (all at once) |
|---|---|---|---|
| The starting gear | 0.00% | 0.2% | 0.3% (0.1%) |
| A jerkin, gloves and travel cloak | 0.01% | 0.6% | 0.9% (0.2%) |
| A gambeson, bracers and cloak | 0.01% | 0.4% | 2.6% (2.2%) |
| The orcs' uniform (a breastplate) | 0.02% | 1.0% | 1.3% (0.8%) |
| The humans' uniform (mail under a surcoat) | 0.09% | 2.0% | 3.1% (2.0%) |
| The elves' uniform | 0.21% | 2.4% | 3.4% (2.6%) |
| Plate (mail, a breastplate, gauntlets, greaves, sabatons) | 0.06% | 3.2% | 5.9% (4.2%) |

Under 360 pixels tall a body's drawn with a quarter of its garments' triangles (*Fewer triangles
as they're smaller*, above), and there the two differ more, not by their pictures but by their
triangles: an outfit's lowered as one mesh, the same for all who wear it, as every soldier's is,
where one by one each garment's lowered by itself. The last column is what the level itself
changes, seen as close as the first: the one mesh is nearer its own full detail than the
garments one by one are to theirs, in every outfit. (The same picture taken twice differed in no
pixel. Pictured without waiting for the lower levels to come from their worker, one just put
together is in full beside one at the quarter, and plate differed by 6%: what's compared has to
be at one level.)

### Soldiers in their crowds (world/crowd.js)

A field battle of a hundred a side couldn't be drawn character by character: each soldier is a
dozen meshes and a skin of its own, posed every frame, and built a few a second (a hundred took
about a minute to come). So with a battle's soldiers about the player (more than 24, which a town's
own guards never are: `MARSHAL.from`), the first of them in the order of precedence (*Who comes
first*, below: whoever's fighting the player or their party, then the biggest on the screen)
are drawn in full, as many as the Visual quality draws so (`QUALITY.soldiers.full`: 4, 6 or 10),
and the rest in their **crowds** (app/game.js `#marshal`, twice a second; one in full let go to the
crowd only once it's 3 places past the last drawn in full). However few there are, those more than
45 metres from the camera are drawn in their crowds too (`DETAIL.reach`; but whoever the order
puts before those who merely stand about), their bodies in full let go, and built in full again as they come within it: that far
off, a body's drawn at its lowest detail anyway (a person's under 50 pixels tall on a phone held
upright). One drawn in full goes to its crowd only once it's 10 metres further than that
(`DETAIL.slack`), so none goes back and forth at the edge. Fewer soldiers than a battle's are drawn in
their crowds too once there's no room for them in full: a phone holds only so many bodies drawn
in full, each about ten megabytes between the page and its graphics card (an iPhone's tab was
let go with 54 of them on Low, by a capital's guards and townsfolk and a caravan's escort passing;
steady at 40), so the soldiers about are drawn in full only as far as the quality's budget has
room beside everyone else drawn in full or about to be (`QUALITY.bodies`: 32 on Low and Medium,
24 on High, its skins four times the pixels; never fewer than `soldiers.full`), the rest in
their crowds, their bodies in full let go. The debug log says how many soldiers were about,
how many had room, and how many were further off than anyone's drawn (`soldiers`; *Further than
anyone's drawn*, below). The folk out in the world (the townsfolk in the streets, a
crier in his square, a stranger by the road) are held in full only as far as the budget has
room too (`#folkRoom`, twice a second), in the same order: whoever the player's talking or
trading with first, then the biggest on the screen, those on another map last. The townsfolk past the room, and those more
than 45 metres from the camera, are drawn in crowds of their own (*The townsfolk in their
crowds*, below). The rest past the room (a crier, a stranger, or one of the townsfolk while their
crowd's figure is made) aren't drawn: undressed, the furthest first, or not dressed at all, and
dressed once there's room for them again. The debug log says how many there were, how many had
room and how many were in their crowds (`folk`).

**One room, in one order** (app/game.js `#seats`, app/precedence.js `seated`). The soldiers about
(fewer than a battle's), the wild's people-shaped creatures (*Past the bodies' budget, let go*,
below) and the folk out in the world share the budget's room, beside everyone else held in full
(the players, a building's folk, anyone's own, a battle's soldiers; not the beasts built in code,
nor those in the models' own room). Each of the three is looked at by its own job, at its own
time in the half second (`#marshal`, `#rationing`, `#folkRoom`), and each asks who has a place of
all three together, ranked in the order of precedence (*Who comes first*, below), and acts on
its own:

- The quality's few soldiers (`soldiers.full`) have a place whatever else is held, as many of
  the creatures, and whoever of the folk the player's talking or trading with: counted in the
  room all the same.
- Those held in full, or in line to be, keep their places, the first of them as many as there's
  room for: the rest are let go at once (the budget cut by the memory guard).
- Whatever room's left goes to the first of those not held, of whatever kind.
- With none left, one not held who'd have a place by the order alone is given the place of the
  last one held, where that one's more than 3 places after it (`MARSHAL.margin`): that one's let
  go by its own job at its next look, and only then is the nearer one built, at its own job's
  next. So there are never more held than the budget, and two near each other in the order,
  changing places as they walk, change nothing: for a body built in another's place to be let
  go for that one again, the two must change places by more than twice the margin.

Till 2026-11-13 each of the three had the room the other two had left (the budget less everyone
else held), and left one of its own in full only just past its room as it was. So the last places
went to whichever was looked at first, for good: the folk, looked at before the soldiers, took
what the soldiers had let go, and neither gave way. Soldiers 24 metres from the camera stayed in
their crowd while townsfolk 44 metres off were held in full, and both rooms could be taken at
once, more held than the budget (31 with a budget of 29, in the browser test of this:
`e2e/pellagos.spec.js`, "soldiers come near the camera are built in full"; the test of the
soldiers' bars beside it failed now and then on CI for the same, one of its twelve never built).
**Further than anyone's drawn** (app/game.js `#marshal`, `#soldierBeyond`). Nothing of anyone
more than 160 metres from the player, either way, is drawn (`DRAW_REACH`, `#inSight`: hidden,
whatever body they have). So a soldier on the player's map out there holds no body in full,
whatever the budget, on every quality:

- One not drawn yet isn't built: it's taken out of the line, and stands in its kind's crowd,
  hidden, once the figure's made (asked for, for that); till then it waits on it, as one near
  does. The dressing doesn't begin one the marshal hasn't looked at yet (`#unlooked`).
- One held in full is let go to its crowd once it's 10 metres past the reach
  (`OUT_OF_REACH.slack`), and one being built is given up there, so one walking the edge isn't
  let go and built again at every step. Within the slack it's left as it is.
- Come back within reach, it's one of the soldiers about again: drawn in its crowd from that
  frame, and built in full in the figure's place if it's within 45 metres of the camera, or
  fighting the player, and has room, as anyone is.
- Where its kind's figure can't be made, it's built in full after all, as it was.

Till 2026-11-14 these were no one's to ration: each was built in full in its turn and counted
with everyone else, never seen. A field battle's far army of twelve, 200 metres off, held twelve
of Low's 32 places, each a body made and kept in the page (its pictures weren't sent to the
graphics card, never shown; in the browser test of the soldiers' bars,
`e2e/pellagos.spec.js`, 37 bodies were asked of the 32, so one to three of the twelve it watches
were rightly in their crowds whenever enough of the town's folk walked nearer the camera; now 25
are held, and there's room for the twelve throughout). The debug log's `soldiers` says how many
are out there (`beyond`): a town's own, mustered with a player within 120 metres and kept out
till none's within 250 (core/host.js `MUSTER`), and anyone's round another player far off. The
wild's people-shaped creatures out there (round another player: the wild's are let go 90 metres
from everyone) are still built as the budget has room, the last in its order, and the folk who
have no crowd (a crier, a stranger by the road).

In seed 2's start town on Low, its nine had room for 29, and under a budget of 8
the furthest of them, 40 metres off, went undrawn till there was room again (till 2026-10-28;
now in their crowd):

- **One figure for each kind.** A soldier of each people, sex and weapon (`human:m:sword`) is
  built once, as a template: a character as any soldier is (`soldierLook`), its weapon drawn. Its
  body, clothes, hair and all it carries are merged into one mesh at the far level of detail,
  bound to its skeleton: everything carried bound to the bone it's held by, so a sword stays in the
  hand.
  - **Carried in hand and put away.** What it puts away is merged twice (`figureOf` `stowed`): in
    hand, and put away as the soldier puts it away (its sword in its scabbard at the hip, its
    shield slung across its back: equipment.js SHEATHS, SLING). Each corner says which it is
    (`crowdSet`, `CROWD_SETS`: always there, the weapon in hand or put away, the shield on the arm
    or on the back), and the graphics card folds away the one not shown (below). The two cost a
    tenth more corners than one.
  - **Its picture.** One picture holds its skin's and its clothes' pictures side by side and its
    hair's below them (256 or 512 pixels square each, by quality), and the pictures of up to
    three of what it carries beside its hair's, where their pictures lie within their whole (a
    face painted on, not a grain repeated across it); what's only coloured (its eyes, its weapon's
    and shield's parts) is coloured at its corners, and any other picture by its colour, all told.
  - **Its shine.** Each corner shines as what it's of does (`crowdSurface`: its material's, or its
    part's in an item's folded material, metalness and roughness): the blade, the helm, the mail
    and a shield's rimmed back as metal, in the sky's light, as the soldier's own are. All its
    corners were drawn matte till 2026-10-28, so a shield's silver back, seen from behind, was a
    chalk-white slab where the soldier in full has a dark gleaming one.
  - Then it's lowered, in the lower-detail worker, to about 45% of its triangles for those
  near the camera and 18% for those 24 metres or more from it, its picture's seams and its
  smallest pieces let go (`CROWD.near`, `CROWD.far`): a figure is 3,500 to 5,400 triangles near and
  1,400 to 2,100 far (as a character drawn far off is 4,800 to 12,900).
- **Its moves recorded** (`recordingMoves`). On the template, each is played once (avatar.js,
  actions.js) and where each of its bones is, 20 times a second, is kept in a picture of numbers,
  a row a moment (`CROWD.fps`). It's merged before its fall is recorded, as falling it lets go of
  what it holds.
  - **Standing:** on guard (2 seconds of its guard's sway), with its weapon in hand (`ready`) and
    at ease, put away (`stand`, a second each: none sways but on guard), and onto guard and off it
    from standing with it in hand (`rise`, `lower`: the 0.3 seconds an avatar takes to ease there).
  - **Going:** walking with it in hand (`walk`), strolling at ease, a hand on the pommel of what
    hangs at its hip as a soldier in full's is (`stroll`), and running, on guard (`run`); a stride
    each.
  - **Doing:** its weapon's blow, a cast for a kind that casts (`CROWD_CASTS`: a grimoire's or
    wand's at an enemy, a staff's healing), a flinch and its fall; and drawing its weapon from
    standing at ease and putting it away (`draw`, `sheathe`: as actions.js `draw` plays them, a
    shield slung on its back taken off it first and slung there after), for a kind with a weapon
    or shield to put away.
  - **Seamless.** What's played over and over is recorded once it's stood a moment
    (`CROWD.settle`), and the moments after its end are eased into its start over `CROWD.ease`
    seconds, as a herd's are (beasts/herd.js): it goes round with no jump bigger than its own
    moments'. Till 2026-10-28 its guard was recorded from the moment it was told to stand on
    guard, the arms still coming up from its sides: every 2 seconds, going round, the sword hand
    dropped 33 cm and the shield hand 48 cm in a frame and rose again.
  - **The same every time.** Each is played from the start of its guard's sway (avatar.js
    `phase` 0; an avatar's is at random, so those on guard together don't sway as one), so its
    hands are recorded where they were the time before, and onto guard ends 4 cm from where on
    guard begins. Till 2026-10-31 each move's sway began at random: onto guard ended 3 to over 8
    cm from where on guard began, a different jump on every load.
  - **What's in hand.** Each moment says what's in hand then (its flags, the last texel of its row:
    the weapon, the shield; 1 in hand, 0 put away, `AS` as the soldier drawn so is), so a draw
    shows the shield on the back, then on the arm, then the sword drawn too.
  - **Half floats.** Kept as half floats (`templateFrom`, three.js HalfFloatType): a millimetre or
    so out at most on a body two metres tall, half the memory. A kind's moves are 440 KB so, where
    its fewer moves were 365 KB as floats.
- **Kept as what it's drawn with** (`packedFigure`, once both lists of fewer triangles have come).
  The figure as merged holds every corner of the far level of detail, and what it carries twice
  over: a human swordsman's 28,973, of which its triangles near and far use 9,080, under a third.
  Only those are kept, numbered anew, and each attribute as what it is, not floats: where it is
  as floats still; which way it faces a signed byte each way (half a degree out at most); where
  its picture is and its colour sixteen bits each (its colour's in linear light, where a byte's
  steps would show in its darks); the bones it's bound to and how much to each a byte each, as a
  body's own are, the weights still adding up to what they did; its shine, its set and its part
  bytes. 37 bytes a corner where each was 92, and posed it's where it was (`test/crowd.test.js`:
  within two millimetres of the soldier's own, as before). Then the page's copies of its corners,
  its triangles and its moves are let go of once the graphics card has them (world/release.js):
  nothing reads them once it's made. Measured in Node (`size` 256): a human swordsman's figure
  3.91 MB on the graphics card before and 1.66 MB after (its corners 2.54 MB to 0.32), and on the
  page 3.70 MB before and 0.63 MB once it's sent (its picture's canvas); an elf archer's 3.44 to
  1.47 MB on the card; one of the townsfolk's 1.39 to 1.05. With a list still to come after the
  longest wait (`CROWD.wait`), every corner's kept as it's numbered, packed the same, and the
  list drawn as it comes.
- **What a figure holds** (`figureHeld`, `Crowd.held`, `FIGURE_MOST`; the plan's `5-7`), counted
  from its own numbers as it's made, before any of it's let go of, and told with what the game
  holds (`memoryNow` `held.figuresMB`). Measured in the game on Low (`e2e/crowd.spec.js`): a
  human swordsman's 1.65 MB (its corners 0.36, its picture 0.83, its moves 0.46); a hero's kind's
  1.25 to 1.28 MB (0.08 to 0.10, 0.83, 0.34). None may hold more than 2.5 MB there. The picture
  is most of it: 512 by 320 pixels with its smaller copies. A figure's moves are its own (0.3 to
  0.5 MB): one picture of moves for every kind with the same bones would save a quarter of a
  kind, and isn't built.
- **A figure before the first arrival** (the plan's `5-12`). Till a person-shaped figure had been
  made on a device, another player in a crowd was a name and a bar: seconds on a phone, most of a
  minute in software. Three things close it:
  - *Shipped.* Two plain figures ship with the game, a man and a woman (`client/models/figures/`,
    `SHIPPED_FIGURES` in characters/herocrowd.js; `npm run build:figures` makes them): the figure
    a human hero's kind is made as, its picture at half the size (256 by 160), as the bytes a
    kept figure is (world/figurestore.js). 545 KB and 544 KB, 1.06 MB together; each holds 0.6 to
    0.7 MB on the graphics card. They're in the catalog to be fetched as wanted, not before the
    game starts, and only where there are other players or can be: on going into a world joined,
    opened to others or a world server's (`#heroFiguresAhead`), when another player first comes
    (`#mirror`), and before the crowd harness's heroes do (`gather`). A game played alone never
    fetches them. `Crowd.give` reads one into the crowds, kept whether anyone's of it or not.
  - *The last drawn.* `heroStandIn` draws a hero as a shipped figure of their sex only when
    nothing made on the device can be drawn, a soldier's included; in their own colours and build
    against it, as against any plain figure. Their own kind's takes over as it's made.
  - *Not shown as a name and a bar meanwhile.* Another player who comes while the shipped figures
    are still being read, with nothing else to draw them as, isn't mirrored till they are: a
    frame or a few, and never longer than `SHIPPED_FIGURES.wait` (3 s). With none to be read
    (offline, a file gone) it's as it was: the first is dressed in full at once, the rest have
    their name and bar till a figure's made.
  - *Ahead of need.* In such a world, while other players can be in crowds at all, the figures of
    the player's own people are asked for before anyone needs one, their own sex's first, then
    those of the players there (`heroKindsAhead`: four kinds at the most, each once, and only
    while there's room among the kinds of hero's figures, the plan's `5-8`), made in the
    frames' time to spare with the rest. One a device kept from an earlier session is read in a
    frame or two, not made (world/figurestore.js), so on any but a first visit they're there
    almost at once. A kind no one's of for a minute is let go as ever, and read back when wanted.
- **Its picture's canvas emptied** (world/release.js `releaseCanvas`): a figure made here has its
  picture drawn on a canvas, which the page went on holding once the graphics card had it (0.63 MB
  on Low, 2.6 MB at twice the size: the last of a figure the page kept). It's emptied as it's
  sent, how big it was drawn kept. One read from an earlier session's keeping never had one.
- **Given more room as a crowd grows** (`Batch`), what draws a kind is made again twice as big, and
  the old one's own (each instance's moment and state) let go of off the graphics card, the
  figure's corners and triangles taken off it first: three.js lets go of every attribute a
  geometry has when it's let go of. Till 2026-11-11 its own were taken off instead, so each time
  a crowd doubled its figure was let go of and sent again (2.5 MB), and its own never were.
- **Drawn all at once.** Everyone of a kind is an instance of its figure, drawn in one go near and
  one far: a draw or two a kind, whatever how many. Each is posed on the graphics card from the
  picture of moves, between the two moments it's between (`crowdFrame`), nothing of it posed on the
  page; what it carries is shown in hand or put away as the nearer moment's flags say (or as it is,
  `crowdState`), the other folded into a point. Those out of view aren't drawn.
- **From one move into another**, it eases from where it was drawn last over a fifth of a second
  (`CROWD.blend`: the new move's moment and the last drawn, the share of that easing out, in the
  two moments it's posed between as ever), and goes onto guard or off it through `rise` and
  `lower`, not at once (after a blow it's still on guard; a draw ends with its weapon in hand). Not
  one that wasn't drawn just now, out of sight: it's seen as it is.
- **To the game, avatars like any other** (`CrowdAvatar`). Each follows its actor on the same
  spring, faces the way it goes, and is told of blows, flinches and falls as an avatar is: it's
  drawn standing (on guard only while it's fighting, as one in full is; else with its weapon in
  hand, or at ease with it put away: `armed`, as the battle has it), walking or strolling or
  running (its stride kept with how far it's gone), drawing its weapon or putting it away as the
  battle does (app/game.js `#draw`), striking (the blow recorded played as fast or slow as the
  battle's lasts), casting, flinching, falling and lying. What lands on it (an arrow) stays at its
  chest. It casts no shadow, as no soldier does, and shows no wounds or flush of red. Whoever comes
  into the nearest few is built in full meanwhile, drawn in the crowd till it's ready, and goes
  back to the crowd when it's further off again; one of the nearest few not drawn at all yet is
  drawn in its crowd till it's built too, once its kind's figure's made, not unseen till it's
  built.
- **One for the other** (app/game.js `#handOver`, `#toCrowd`, `#fading`). Built in full in its
  place, a soldier has its weapon in hand or put away as its crowd's figure had, is on guard if
  it was, and is as far through a stride (Walker `phase`, the crowd's `stride`); gone to its crowd,
  the crowd's figure the same as it was in full. Its crowd's figure's kept where it is, as it's
  going, till the one in full is shown (its shaders ready and its pictures sent: `#register`), then
  fades from sight over a quarter of a second (`CROWD.fade`: a few more of its pixels left out each
  frame, an ordered dither), the two drawn together meanwhile. Out of the camera's view, the one in
  full isn't shown till it comes into view (its pictures sent then: `#sending`), so its crowd's
  figure waits there with it; one figure fading for each at most (`#unfade`: a new one in its place
  lets the old go at once). Till 2026-10-28 a soldier went from its crowd on guard, its shield on
  its arm, to standing at ease in full, its shield on its back, at once; and its crowd's figure was
  gone the moment the one in full was made, unseen for the frames till that was shown.
- **Made as they're wanted.** A kind's template is made a step at a time with half of each frame's
  time for building those drawn (`MARSHAL.share`), its skin painted and its detail lowered in their
  workers meanwhile: about a second each on a desktop. A soldier waiting on its kind's isn't drawn,
  nor built in full; where a kind couldn't be made, its soldiers are built in full after all. One
  that falls while it waits is forgotten, never seen, and one that goes out of reach waits on: not
  built in full, as they were till 2026-10-25 (a joined game in the midst of an invasion had 38 of
  its dead in line to be, far off).
- **Not begun in full till the marshal's looked** (`#unlooked`, `#nextEnlistee`). The marshal
  looks a couple of times a second, and between its looks whoever's next of those waiting to be
  dressed is begun as soon as the one before is done, or let go. So a soldier brought out since
  it last looked, or looked at with other room than there is now (the bodies' budget cut by the
  memory guard, the quality changed: `#roomSaid`), isn't begun: the marshal's asked to look in
  the next frame (its clock set to 0), and only what it leaves to be dressed is. One of the
  wild's people-shaped creatures waits on the rationing the same way. Till 2026-11-11 such a one
  could be begun in that while with no room for it: a second of the processor and ten megabytes
  on a phone just as its budget was cut, and, built, left in full, as one only just past the room
  is (`MARSHAL.margin`). With each of the frame's jobs on its own clock (*The frame's own jobs*,
  under *Performance*), the folk's room is looked at a quarter of a second before the marshal
  next looks, and whoever it stopped dressing left the next soldier to be begun: seed 2's start
  town's nearest guard, its budget cut to no room at all, was built in full and stayed so
  (`e2e/pellagos.spec.js`, "a guard in its crowd").
- **Sooner while they're unseen** (`FIGURES`). While any soldier near waits so, unseen, the figures
  are made with 10 ms of each frame (`FIGURES.budget`) rather than that share, the kinds of those
  nearest the player first (whoever's fighting them before anyone: `Crowd.first`, `#marshal`),
  those built in full given their own share after. And a world kept or joined in the thick of a
  fight has the figures of the kinds of those within 60 metres of the player made while it loads,
  the nearest first, for at most 10 seconds (`FIGURES.reach`, `FIGURES.most`, `#figuresFirst`;
  "Mustering the soldiers"): everyone about of a kind made is drawn in their crowd from the first
  frame, those nearest then built in full in their place as there's room. Locally, a guest on Low
  joining a host's town as 50 Northmen invaded it (126 soldiers about, of 28 kinds) saw none of
  them for 45 seconds, and 25 of 74 a minute and a half in, 4 kinds made. Now, its loading 10
  seconds longer (the most), it sees 64 to 69 of the 126 from the first frame, 10 or 11 kinds made
  while it loaded: 46 of the 53 within 60 metres, and all of them 6 seconds on; and 21 kinds are
  made a minute and a half in.
- **Kept between sessions** (world/figurestore.js; `Crowd`'s `store`). A kind's figure comes out
  the same for the same kind, picture size and code, and making it is one to seven seconds of the
  processor (measured in Node: 1.3 s for one of the townsfolk, 3.1 for an elf archer, 6.6 for a
  human swordsman, the first, its garments painted too), a step at a time while its soldiers wait
  unseen. So once made, as it's packed, it's kept in the browser's Cache storage (the cache
  `pellagos-figures-v1`, listed in client/sw.js so the service worker leaves it alone; nothing's
  ever served from it) as one run of bytes: its corners, its triangles near and far, its picture's
  pixels and its moves, about 1.5 MB for a soldier. The next session's crowd looks there first
  (`keptOrMade`: a frame or two, waited on as work done elsewhere is) and draws from what it
  finds, its numbers read where they are in the bytes and let go of off the page once sent; the
  picture's pixels are what the canvas had, drawn the same way.
  - **Under the code's version** (app/version.js `codeVersion`: the commit the site was put
    together from), so a figure made by other code is never read, and is let go of the first
    time the store's opened. A copy run from the repository ("dev": `npm start`, the tests) keeps
    none and makes each as ever.
  - **By what it's made from** (`figureId`): its kind, its picture's size, the kit's skin size and
    all its maker's told (its look, its weapon's ways), hashed. A kind made its own way (a
    beast's: beasts/herd.js) isn't kept.
  - **The 40 most recent** (`FIGURES_KEPT.most`), by when each was last made or read (written
    down beside them, `figures/used.json`), the rest let go of: 60 MB at the very most.
  - **Never needed.** Where the storage can't be had, refuses, or gives back what isn't a figure
    as this code lays one out (`FIGURES_KEPT.format`), or there's no waiting on it (a figure
    wanted at once), the figure's made as it always was; one whose fewer triangles hadn't both
    come isn't kept.
- **Let go of once they're not.** A kind's figure with nobody of its kind in the crowds for a
  minute (`CROWD_KEEP`, `Crowd.draw`) is let go of: its figure, its picture and its moves, off the
  graphics card (under 2 MB on Low; 4 or so till 2026-11-11), made again should one of its kind come. Kept for good, as
  they were till 2026-10-25, an iPhone that let the game's tab go held 18 kinds.

Drawn so, a frame's work hardly grows with the crowd: in headless Chromium on "medium", out on open
ground with every soldier in the crowds, a frame's update took 14 ms for 50 a side and 18 ms for
100, where the battle's own steps are most of it; the crowds themselves don't show among what a
frame's JavaScript spends its time on. A crowd's figure's drawn with the fewer triangles beyond
`CROWD.far.from` metres or under `CROWD.far.below` pixels tall on the screen.

### The townsfolk in their crowds (characters/folkcrowd.js)

The townsfolk out in the streets past the bodies' room, and those more than 45 metres from the
camera (`DETAIL.reach`, as the soldiers'; one drawn in full only once it's `DETAIL.slack` further),
are drawn in crowds of their own (app/game.js `#folkRoom`), their bodies in full let go or never
built; whoever the player's talking or trading with never. Till 2026-10-28 those past the room
went undrawn, and those far off were each a body in full. Not a crier in his livery, nor a stranger
by the road, nor one of a look of their own (presets.js FOLK): they're held in full as there's room,
or not drawn.

- **One figure for each people and sex** (`folk:human:f`, `folkKind`), not one for each look:
  a town's nine townsfolk are eight or nine looks, and a figure is 1.3 MB or so on Low (*What a
  figure holds*). It's made
  from one of them in plain, light clothes, above the hips and below (a woman's a skirt), boots
  on, nothing on the head or in the hands (`folkFigureLook`): a human fair-skinned and fair-haired,
  in a linen shirt or chemise; another people's the fairest of 48 of them, in the lightest of
  their own everyday dress for each piece (dress.js `everydayDress`'s `pick`), with their own parts
  (a cat's ears and tail, a lizard's tail, an orc's tusks), a cat's fur unstriped. Its hair short,
  or a bob, where their people wear it so; no beard.
- **What of it each corner is** (world/crowd.js `crowdPart`, `CROWD_PARTS`): its skin, its clothes
  above its hips and below them to its knees (by where each corner is, as it's bound to its
  bones: its boots below as they are), a skirt all of it below, its hair; the rest (its boots,
  its eyes) as it's made.
- **Each in their own colours** (`folkTint`): each part dyed, the figure's light and shade kept and
  its colour taken outright (the colour of their own over how light the figure's is there: so a
  saffron wrap can be dyed indigo, which a colour multiplied channel by channel can't): their
  skin's tone; the outermost of what they wear above the hips and what's under it, half and half
  (a black jerkin over a linen shirt, a bodice over a chemise); trousers, a skirt, or a loincloth
  below (or as above if they wear nothing there; their skin's, bare above the hips); their hair's
  colour (their skin's, bald). Each instance's four colours are kept in a little picture of them
  for its kind (a row of 64 instances to a row of 256 texels, the near ones' first, then the far
  ones': `Batch` `tints`), the instance's row in `crowdState`'s third (-1 for a soldier, as its
  figure is). A soldier's figure carries the mark and the picture too, unused.
- **And their own build** (`folkBuild`): as much taller as their height's slider is over the
  figure's, and broader as their weight's and their muscle's are, by at most 8% either way.
- **Calm** (`recordingMoves`' `calm`): only standing at ease, strolling and running at ease, a flinch
  and a fall are recorded, none of it on guard, and no blow.
- **Made as they're wanted**, as the soldiers' are: asked for as soon as one of the townsfolk is
  far off or past the room, and made a step at a time in the background meanwhile, those waiting
  held in full or undrawn as before. Let go of a minute after the last of them is (`CROWD_KEEP`).
- **One for the other**, as the soldiers are: near again with room, each is dressed in full in
  their place, their crowd's figure fading over a quarter of a second once they're shown
  (`#handOver`). Inside a building those in their crowds stay so till the player's out.

Measured in seed 1's start town, its nearest city and its nearest capital on Low (headless
Chromium), as they were and under a budget with room in full for two of the folk:

| | Townsfolk | Before: drawn | After: drawn | Bodies' memory before → after | Squeezed before → after |
|---|---|---|---|---|---|
| Redton (a town) | 9 | 9 in full | 9 in full | 56 → 56 MB | none drawn → 8 in their crowd (the crier not) |
| Wilingbury (a city) | 13 | 13 in full, 4 of them past 45 m | 9 in full, the 4 in their crowd | 71 → 49 MB | 2 in full → 4 in full, 9 in their crowd |
| Redemoor (a capital) | 15 | 15 in full, 3 past 45 m | 12 in full, the 3 in their crowd | 77 → 67 MB | 3 in full → 3 in full, 12 in their crowd |

A frame took about as long (a median of 10 to 13 ms either way); the two figures are made in the
background in a second or so each, before they're wanted, as soon as one of the townsfolk is far
off.

### Other players in their crowds (characters/herocrowd.js)

Another player's hero was the one character with no cheaper form: a body in full each, whatever
was held, a hundred of them a thousand draw calls. Now they share the bodies' room with the
soldiers, the wild's people-shaped creatures and the folk (app/game.js `#seats`, `#heroRoom`,
twice a second; generated/multiplayer_scaling_plan.md, `5-2`), and those past it are drawn in
crowds.

- **How many are in full** is the player's to say: **Other players in full**, on Game options'
  **Other players** page (`#othersinfull`, a page of its own: Graphics has no room for another
  line on a phone's screen; save.js `OTHERS_IN_FULL`, `othersInFull`; the plan's `5-4`): **Automatic**, **4**, **8**, **16** or **All**. Till it's chosen it's Automatic on a
  touch screen, where a phone's memory holds only so many bodies, and All elsewhere, as they all
  were (`othersInFullOf`). The game's told as it's set and as it starts (`game.othersInFull`:
  `"auto"`, a number, `"all"`; and `"room"`, as many as the room has, a link's alone). A link's
  `&heroes=auto`, `room`, `all` or a number comes before the setting, for the crowd harness (*A
  crowd of heroes*).
  - **Automatic** (`#heroesMost`): as many as the quality has it (`QUALITY.heroes`: 4 on Low, 6 on
    Medium, 12 on High). With **Adaptive** on, fewer while the frames come too slowly: four more
    in their crowds at a time, down to none, and four back once there's been time to spare for
    six seconds (a `Throng` of their own, `heroThrong`, with its own rules, `HERO_THRONG`; looked
    at before the followers' and creatures', then the governor). A cut that buys nothing is put
    back, and left a while, as theirs is. With Adaptive off (and in a measured run, which turns
    it off) it's the quality's number throughout.
  - **A number** is that many at the most whatever the frames do. **All** is every one, whatever
    the bodies' room.
  - Whichever it is but All, never more than the bodies' room has places for beside everyone else
    held in full, so the memory guard still bounds it.
- **Who's never in a crowd:** whoever's someone to the player (app/precedence.js `first`): their
  party, whoever they're set on, whoever's set on them or their party, whoever they're trading
  with. They have a place whatever the number, beside it, and count in the room. The player's own
  hero is never looked at.
- **The rest, in the order:** the nearest the camera first. One in full keeps its place from one
  only just before it, so two as near aren't swapped back and forth: by 3 places
  (`MARSHAL.margin`), by twice as many as are in full (`MARSHAL.heroes`), or by a quarter of all
  the other players about (`MARSHAL.among`), whichever's most. In a hundred walking about each
  other three places are crossed in a moment, and with a narrow margin no body was built before
  its hero had lost its place. A body begun for one who's lost their place is given up at once,
  not finished and then let go: it held the place meanwhile, and on a slow device fewer were in
  full than had room. And anyone more than 45 metres from the camera is in their crowd whatever
  room there is, as the folk are.
- **A figure for each people, sex and class** (`hero:orc:f:heavy:great`, `heroKind`): the figure
  their people's townsfolk are drawn from (`heroFigureLook`: plain and light), in armour as heavy
  as the hero's and bearing their kind of arms, one that fights so and casts (*A hero's class in
  their figure*, below; the plan's `5-8`). No more kinds of them alive at once than the quality
  has, however many heroes.
- **A hero's class in their figure** (characters/herocrowd.js `heroClass`; the plan's `5-8`): how
  heavy their armour is, and what arms they bear, taken from what they have on and their weapon.
  - *Armour, three weights* (`HERO_WEIGHTS`): `light` (cloth, or nothing over it), `medium`
    (leather, a gambeson, mail: the figure wears a jerkin), `heavy` (plate: mail, a breastplate,
    gauntlets and sabatons).
  - *Arms, six kinds* (`HERO_ARMS`): `great` (a war hammer, a greatsword, a battle axe: the
    figure holds a hammer), `blade` (a sword, a mace, a cleaver: a sword), `shield` (any of
    those with a shield on the other arm: a sword and a round shield), `staff` (a staff, a wand,
    a grimoire: a staff, and a robe if the armour's light), `bow` (a bow and quiver), `fists`
    (spiked gauntlets or boots: nothing in hand).
  - *The figure* is its people's plain one with the class's armour over it and its arms in
    hand (drawn and put away as a soldier's are), on its guard and striking as that weapon does.
    Each hero is still in their own colours and build on it (`heroTint` against the class's
    look); plate stays steel.
  - *No more kinds alive than the quality has* (`QUALITY` `heroKinds`: 8 on Low and Medium, 10
    on High; `#heroKindsKept`, `heroKindsWanted`), made or being made. A figure holds 2.5 MB at
    the most on Low, so 20 MB there; on High, with its bigger pictures, under 50. Twice a second
    the heroes with no place in full are counted by kind. With room, the kind that serves the
    most heroes is asked for: a kind counts for the heroes of it, and, while its people and sex
    has no figure at all, for every hero of that people and sex too. So each people and sex gets
    a figure before any gets a second class. With no room, a kind no one's of any more (or one
    asked for ahead of need) is let go for one that's wanted; a kind someone's of is never let
    go for another.
  - *One whose class has no figure* is drawn as the nearest made (`heroStandIn`): of their
    people and sex first, then bearing their arms, then in armour as heavy, then the plain ones.
    The plain figures that ship with the game are still the last (`5-12`).
  - Measured in the harness in software on Low (`e2e/crowd.spec.js`, forty heroes of every
    people): some thirty classes among them, eight figures, of eight peoples and sexes, 1.2 to
    1.5 MB each; a human man's in plate with a hammer and one in robes with a staff differ in
    their corners and their pictures.
- **Each in their own colours and build** (`heroTint`, `heroBuild`, as the townsfolk's): their
  skin, what they wear above their hips and below, their hair; as tall and broad as they are,
  within 8%. Dyed again as they change what they wear (`#regear`).
- **A body let go, not hidden** (`#heroToCrowd`, `#toCrowd`): the body in full is disposed of, its
  outfit's picture and their horse with it, so what the bodies hold doesn't grow with the crowd.
  With a place again they're dressed again a step at a time, their figure fading as they're shown
  (`#handOver`).
- **A crowd come at once** (`#mirror`; the plan's `5-6`): every other player who comes into the
  world is in a crowd from the first, and those with a place are built in full a step at a time
  after, within what a frame spends on building (`#heroRoom` asks, `#nextEnlistee` builds:
  whoever's someone to the player first, then the nearest). So a hundred arriving don't stop a
  frame to build a hundred bodies, and none is built only to be let go. One alone, with room in
  full and no figure to draw them as, is dressed there and then as they all were, not unseen
  while they're built; no second in that frame.
- **Never unseen while a figure's made** (herocrowd.js `heroStandIn`; `#heroDrawnAs`,
  `#heroShown`): until their own kind's figure is made, a hero in a crowd is drawn as the nearest
  to it that is: their people's and sex's townsfolk's (the plain figure theirs is made from),
  then one of their people's of the other sex, then one of their sex's of another people, then
  anyone's, a soldier's last. Dyed and built against whichever it is (`#heroDyed`,
  `heroFigureOf`), but as a soldier, in that figure's own colours and gear: for a moment an
  arriving crowd may be the town's guards. Each is their own kind from the look after its
  figure's made. With no figure of a person made at all, they're one of the plain figures that
  ship with the game (*A figure before the first arrival*, the plan's `5-12`); and with those
  not to be had, they have only their name and bar, till the first is.
- **The figures made in the order** (`crowds.first`): those the heroes about are waiting on before
  any other kind's, in the order those heroes are held in full (app/precedence.js). A figure
  made in an earlier session is read, not made (world/figurestore.js).
- **A figure that can't be made** leaves its heroes in full with room, and past it with only
  their name and bar.
- **A crowd's side-costs** (app/sidecosts.js; the plan's `5-9`): what a hundred players cost
  besides their bodies.
  - *Who's thinned:* another player drawn in a crowd who is no one to the player (not of their
    party, not who they're fighting, nor fighting them: app/precedence.js), acting on no one who
    is (`#aside`). Whoever's someone to the player, anyone in full, and anything cast on the
    player or on someone of theirs, is shown and heard as ever.
  - *Their spells' effects* (`#sideShown`; `#castSeen`, `#spellLanded`, a heal's glow): all of
    them within 10 metres of the player, none past 36, an even share between (`SIDE`,
    `sideKept`: spread over their turns, not by chance), and no more showing at once than the
    quality has (`QUALITY` `crowdEffects`: 6 on Low, 8 on Medium, 12 on High). A cast not shown
    doesn't show its landing either. The caster's figure still casts.
  - *Their sounds* (`#sideHeard`: a cast's, its landing's, a heal's, a swing's): the same share
    by distance, and played sparingly (audio/sound.js `sparing`): never with the last 8 of the 24
    voices, which are kept for the player's own sounds, their party's and their target's.
  - *The ground darkened under them* (world/contacts.js): under players in their crowds too
    now, and, with more to shadow than the quality has (`QUALITY` `contacts`: 48 on Low, 96 on
    Medium, 128 on High), under the nearest the player, not whoever came first.
  - Measured in the harness in software on Low (`e2e/crowd.spec.js`): a hundred players in
    their crowds all casting a heal at once add 22 draw calls at the most (the plan allows 40);
    six casts' effects showing at the most, twelve effects shown and 188 thinned; 48 of 102
    shadowed, none further than 5 metres off.
- **What a figure doesn't do:** emote, sit or ride (a rider in a crowd is drawn on foot, their
  horse not drawn). One unseen by Invisibility has as little of their figure seen as of a body.
  One polymorphed is a creature, and drawn as one.

Measured with the crowd harness at Low, in software (`e2e/crowd.spec.js`): a hundred human heroes
with four in full add 10 to 30 draw calls to the start town's frame (74 alone, 84 with them; 25
all in full added 247), and what the bodies hold is 30 MB with 25 of them and 28 MB with 100.
Twelve kinds of figure, a hundred heroes of every people, took eight and a half minutes to make
drawn in software; what they cost in memory is the plan's `5-7`. Forty of every people come at
once are all seen within half a second of the first figure being made (a third of a second, measured).

### Plates in one draw (world/plates3d.js)

The bar over another player's head (their name and health) was a piece of the page, moved every
frame: forty heroes about, some 350 writes to the page in four seconds, each making the browser
lay it out and paint it again. Those of the players who are no one to the player are now drawn
all at once, over the world (generated/multiplayer_scaling_plan.md, `5-3`).

- **Whose** (app/hud.js `place`): another player's bar, while it's not the target's, one of the
  party's or an attacker's (`always`), and nothing's lingering on them (`setAfflictions`). Those
  stay pieces of the page, with all a bar shows. So do everyone else's: a soldier's, a
  creature's, the folk's.
- **One picture, one draw** (`Plates3D`): each plate has a cell of one 2,048-pixel picture (`PLATES`,
  `PLATE_CELLS`: 224 cells), its panel, its name and its bar's track drawn there once with the
  canvas's own text, in the page's own font, at twice its size on the screen; and all of them
  are one instanced mesh, drawn last, without depth, fog or tone mapping. Where each stands, how
  big, how faint and how full its bar is are numbers in a buffer. The bar's fill is the shader's,
  green, or orange at three tenths or less, as the page's is.
- **Its cell kept** (`PlateCells`): a plate's drawn again only when what's written on it changes
  (its name, whose side they're on, "AFK" by one away: `plateLabel`). With every cell taken, the
  one longest unseen is given up; a plate gone frees its cell.
- **The same order and the same hiding:** they're placed as the page's are, in the order of
  precedence, and one that would lie under those before it is hidden (`Covering`); the first
  placed is drawn over the rest. They're all under the page's own pieces, the party's bars and
  the minimap among them.
- **Nothing written to the page for them:** the plate's piece of the page is hidden once, and its
  health and breath are kept, not written, till it's a piece of the page again (`#unbatch`: set
  on, joined to the party, something lingering on it).
- **What one doesn't show:** the numbers on its bar, its breath, and what's lingering on them (one
  with anything lingering is a piece of the page).
- **The way back:** `?plates=dom` in the link (`game.plates` "dom"): every bar a piece of the page,
  as they all were, and no batch made.

Measured with the crowd harness (`e2e/crowd.spec.js`, forty heroes at Low): one more draw call
for all of them; no writes to the page for them in three seconds of frames, where there were
some 350 in four.

### Standing in (app/game.js #thronging, app/throng.js)

The players' hired adventurers, the wild's people-shaped creatures (bandits, goblins, cultists,
trolls...) and its beasts (wolves, boars, bears, spiders, serpents, frogs, skeletons...: WILDS.md
*In a crowd*) more than 45 metres from the camera are drawn in their kind's crowd, as the soldiers
are, however quick the frames (`DETAIL.reach`, as the soldiers': lowest detail drawn in full that
far off, and posed on the graphics card with the rest of their kind). Nearer, with Adaptive on, a
crowded fight that comes too slowly (*A crowded fight first*, above) has those least seen of them
drawn so too, as many as the throng leaves in full (`Throng.full`, judged by those within the
reach only; all of them without Adaptive): so a quicker machine, or a phone of a later year,
draws more of them in full. Looked at a couple of times a second (`MARSHAL.every`), and at once
when the throng changes:

- **Who stays in full.** Whoever the order of precedence puts before those who merely stand
  about (*Who comes first*, below: whoever's fighting the player or their party, however far
  off), the four of the players' allies nearest them (`MANY.full`), one thrown by a blast, then
  the biggest on the screen (the nearest the camera, as big as they are; those out of view last);
  never a dungeon's boss or mini-boss, nor an elite. One drawn in full goes to its crowd only once
  it's 3 places past the last (`MARSHAL.margin`), or 10 metres past the reach (`DETAIL.slack`), and
  once its kind's figure's made.
- **Their kinds.** A hired adventurer's their own (as they look, with their weapon: there are a
  few, named, on the party's icons); a creature's as one of its kind looks (`humanoidLook`: a bandit's or cultist's sex), holding its
  weapon, drawn as big as it is (`CrowdAvatar.size`); a beast's as the one of the three of its kind
  it's built as (`beasts/herd.js`), as big as it is. Made a step at a time as a soldier's kind is.
- **Their bodies kept.** Each stays the game's avatar, following its actor, struck, healed and
  killed as ever, but neither posed nor seen: what's drawn of it is put on a layer no camera sees
  (`OFFSTAGE`, so casting no shadow either), as is whatever it takes up meanwhile. A stand-in
  (`CrowdAvatar`, `standIn`) is drawn where it is, the way it faces, going as fast as it goes
  (`track`: its weapon in hand or put away, on guard or not, as the body has them), told whatever
  it's told to do: a blow, a cast, a flinch, a fall, getting up, drawing its weapon or putting it
  away (`echo`: what it doesn't do, a beast's dodge, isn't told); already down, lying there. Its
  stride is kept as long as it is big, and it runs from a pace the smaller the smaller it is, as a
  beast does. Drawn in full again, its body's seen and posed again at once (for no more than a
  moment's time), as far through a stride as its stand-in, which fades from sight as a soldier's
  crowd's figure does (*One for the other*, above): nothing to build either way.
- **Past the bodies' budget, let go.** The wild's people-shaped creatures (not a boss, mini-boss or
  elite) are held in full only as far as the bodies' budget leaves room, as the soldiers are
  (`QUALITY.bodies`, *Soldiers in their crowds*, above; app/game.js `#rationing`, twice a second).
  - The budget counts everyone else held in full or about to be, but the beasts built in code, whose
    bodies are shared and small; its room is shared with the soldiers about and the folk out in
    the world, in the one order (*One room, in one order*, above), never fewer of the creatures
    than `soldiers.full`.
  - In the order of precedence (*Who comes first*, below): whoever's fighting the player or
    their party first, then the biggest on the screen where it stands; those on another map last.
  - Those past the room are drawn in their kind's crowd as a soldier is (`CrowdAvatar`, not a
    stand-in), their body in full let go; one not built yet isn't built at all. One in full gives
    its place only to one more than 3 places before it (`MARSHAL.margin`).
  - Built in full again once there's room for it, as it comes near or sets on the player.
  - A dungeon's level is put out at once: one's foes had seventy-two bodies held on an iPhone,
    which let the game's tab go (a player's crash report, 2026-10-14). Forty-eight goblins about the
    player in headless Chromium on "high" (a budget of 24, 12 of it held by everyone else drawn in
    full) settle with 12 in full and 36 in their crowd.
  - One that's died never drawn isn't built just to lie there (`#mirror`).
  - **Those drawn from a bought model have a room of their own** (`QUALITY.models`, 40 at every
    level). Once its kind's model is read, such a creature (a hell rift's demons) is held in full
    beside the budget, the nearest first, and counted in the budget only past that room. A copy of
    a model shares its shapes and its pictures with every other of its kind, its skeleton and
    colours its own; a body in full as a character has its own skins painted. One drawn still as
    its stand-in (a character built before its model was read) is in the budget till it's drawn
    again from the model (`#modelling`).
  - Measured in headless Chromium on Low, forty of a hell rift's demons about the player, queued
    as the host's events queue them: before, 20 were drawn from their models, 15 as their
    stand-ins and 5 in their kinds' crowds, the pictures on the graphics card 82 MB more than the
    player alone (53 MB of it the stand-ins' and crowds' painted skins), 86 more draw calls. With
    their own room and their models read first, all 40 from their models within 6 seconds: 50 MB
    more pictures (31 MB of it the models', shared by every copy), 66 more draw calls, the page's
    own memory 6 MB more than before.
  - The debug log says how many there were, how many had room, and how many were held in the
    models' own room (`creatures`).

In headless Chromium on "medium", 30 bandits, goblins, cultists and trolls and 8 hired adventurers
about the player, each walking a little circle: all drawn in full, a frame's update took 12.6 ms
and 340 draws; with all but 9 standing in, 5.7 ms and 181 draws, as many triangles (the debug
overlay's bodies line: "10 in crowds (29 standing in)", those in view). With wolves, boars, cave
spiders, skeletons, bears and dire wolves instead, a frame's update took about the same either way
(5.4 ms in full, 5.7 standing in: a beast's cheap to pose), but its draws went from 227 to 174 and
its triangles from 765,000 to 674,000: what a beast saves in a crowd is the graphics card's.

The body budget near a fight (WILDS.md *A ceiling*) was raised from forty to sixty on these
numbers. Bandits, wolves, goblins, boars, cultists, cave spiders, trolls and skeletons with 8 hired
adventurers about the player, the same way (a frame's update, draws and triangles):

| About the player | All in full | All but 8 standing in |
|---|---|---|
| 40 | 15.5 ms, 259 draws, 675,000 triangles | 6.5 ms, 172 draws, 705,000 triangles |
| 60 | 12.8 ms, 326 draws, 753,000 triangles | 6.3 ms, 170 draws, 800,000 triangles |
| 80 | 14.1 ms, 383 draws, 818,000 triangles | 6.5 ms, 171 draws, 913,000 triangles |

Those standing in cost about the same however many there are; in full, each is posed less often
the smaller it is on the screen (WILDS.md *A ceiling*), so the update hardly grows either, but the
draws do. Memory (Chromium's JS heap, and what the scene's geometry and pictures hold): 350 MB,
84 MB and 104 MB before any of them; 685, 226 and 318 MB with forty built; 756, 261 and 378 MB with
eighty. Most of what the first forty add is the first of each kind (its skin, garments, a crowd's
figure); each one more takes about 4 MB.

### Who comes first (app/precedence.js)

Where not everyone can be had as they'd best be, one order says who's before whom: who's held in
full where a phone's memory holds only so many bodies (`#marshal`, `#rationing`, `#folkRoom`,
the three sharing the one room in it: `seated`, *One room, in one order*, above),
who's drawn in full in a crowded fight that comes too slowly (`#thronging`), and whose bar is
shown where bars over heads overlap (*The screens*, below). It's the "full-tier order" of the
scaling plan's Stage 5 ([generated/multiplayer_scaling_plan.md](../generated/multiplayer_scaling_plan.md);
the research behind it and what's built of it so far are in
[generated/crowd_rendering_plan.md](../generated/crowd_rendering_plan.md)):

1. the player themself;
2. the other players in their party;
3. whoever they're set on: the battle's target, the one they've chosen to fight (its bar lit),
   or whoever their blow under way is at;
4. whoever's attacking them (set on them, or a blow at them under way);
5. whoever's fighting their party (set on one of them, or one of them set on it);
6. whoever they're talking to, buying from or trading with;
7. then the biggest on the screen, the nearer first of two as big;
8. and those on another map after everyone on the player's, in the same order among themselves.

`standingOf(viewer, actor)` says which of 1 to 6 someone is (`STANDING`), `Order.rank` ranks any
of the battle's actors by it, and `first(entry)` says whether one comes before those who merely
stand about. The module knows nothing of the game (plain actors and numbers: it runs under
Node), and makes nothing new once it's ranked as many: each place keeps its own `Order`, whose
entries are filled in again every look, a couple of times a second for who's held and every
frame for the bars. The player as it needs them (`#viewer`) is one object filled in again: who
they're set on and striking as they are that frame, their party and its foes and whoever
they're trading with looked up twice a second.

Each place had an order of its own before (three copies of "fighting the player", the folk's
"kept" for whoever the player talked to, and four sorts). What changed with the one order:

- Whoever's fighting the player was ranked a fixed 160 metres nearer the camera than they were;
  now they're before everyone who isn't, whatever the distances.
- Whoever's fighting the player's **party**, and whoever they're talking or trading with, count
  everywhere: only the folk knew of the talk before, and nothing knew of the party.
- The soldiers, the creatures and the folk were ranked by how near the camera they were; now by
  how big on the screen, which is the same thing for bodies of one height, and puts a troll
  before a goblin as near.
- Past 45 metres from the camera, whoever the order puts first is kept in full (in a crowd else):
  that was whoever was fighting the player, and for the folk whoever they talked to.

Who's held in full when there's room for everyone is as it was. What each place keeps of its
own, and why:

- **Held or let go, by how big they'd be seen, in view or not** (`#stature`: the soldiers, the
  creatures, the folk). One out of view isn't ranked last, as one who only stands in is: a body
  let go of as the camera turns from it would be built again as it turns back, seconds of work.
  Each is taken to be as tall as its kind is (a person's height; a creature as big as its seed
  makes it), however it's drawn now, never as tall as its own body where it has one: its place
  must not change as it's built in full or let go. Measured by its own body's height (as it was
  for a day, 2026-11-11), a soldier is as tall as its kind's figure in its crowd and as tall as
  itself in full, so one ranked within the room in its crowd and more than the margin past it in
  full was built, let go and built again for as long as it stood there: two of a field battle's
  eighty were, some twenty times each in two minutes, a body built every few seconds for nothing
  and a soldier forever fading between its crowd's figure and itself (`e2e/pellagos.spec.js`,
  the debug overlay's field battle, waits for them all to be drawn and sorted).
- **Standing in** (`#crowdable`): the four allies nearest the players and one thrown by a blast
  come before the rest (`STANDING.kept`, after everyone the order names): the nearest allies
  cast shadows and are drawn in more detail, which a stand-in can't, and a crowd's figure has no
  move for being flung. Those out of view are last: only a stand-in is swapped, in a moment.
- **Which kinds' figures are made first** (`#marshal`, `FIGURES`): by how near the player, not
  how big on the screen. The figures are first made while the game loads, before the camera's
  behind the player, and a kind's is made for everyone of it wherever the camera looks.

The scaling plan's slices that let the other players into the bodies' budget and the crowds
(`5-2`), choose how many of them are in full (`5-4`) and queue a crowd arriving at once (`5-6`)
are to rank by this order.

### The paperdoll (app/pack.js, world/view.js)

The pack's Gear tab shows the player themself in the middle of its slots, drawn live
(`View.renderPreview`): while it's open, the world isn't drawn. It was drawn once as the pack
opened, onto the screen as every frame is, and copied into a picture, which is shown behind the
panel, still and dimmed (to 0.27 of its colours). It isn't drawn into a picture of its own: three.js
draws into one untoned and linear, with a second shader for every material in sight, all made in
that one frame (40 at a town's gate). That was more than an iPhone could take as the pack opened:
the page was lost. The debug log notes the drawing as work begun ("the world drawn behind the
pack"), so a crash in it says so. Then
each frame the player alone (their character and the lights on a layer of their own, `PREVIEW`)
is drawn into the paperdoll's box, from in front of them, framed on the whole box (as much of it
as isn't scrolled out of sight: a scissor, and the camera's view offset), without redrawing the
shadows. So what they wear shows at once as it goes on, walking on the spot, and dragging across
them turns them round. The panel's clear there, its ground drawn round the box, so what else lies
under it is hidden while it shows: the minimap, the party's column, the tip a game starts with, and,
on a phone held upright, the names and numbers over creatures (`client/styles.css` `.pack-dolled`).

### Effects (world/effects.js)

Arrows, bolts and fireballs fly from the attacker's hand to the target's chest (arrows arcing a
little), bolts and fireballs leaving trails. Where each blow lands there's a burst for its
reaction: sparks for cuts and arrows, dust and a flash for blunt blows, fire for fireballs, a
swirl of violet light for arcane bolts. Arrows stick in whoever they hit for a couple of
seconds, or, where they made a wound, until it heals (no more than eight in anyone: the oldest
go).

**Five looks.** Fireballs, arcane bolts, heals and stuns each come in five looks (`LOOKS`), all
plainly what they are but none quite like another, and chosen like the attacks' ways
(`core/variety.js`): any at first, then any but the caster's last. A fireball may be a blaze, a
roaring red one (bigger, a deeper whoosh), a small bright comet with a long tail, one spiralling
round its path, or a smouldering one trailing smoke; a bolt an orb, a spark jittering about its
path, a pulsing one, two balls circling each other, or a streak drawn out along its path. Each
bursts where it lands in its own colours and size, and its whoosh is pitched to it. A spell is
cast and lands in the same look: the light gathering in the hand is in its colours.

Every spark, puff, drop of blood and flame is a particle in one of two fixed-size buffers (one
glowing, one not) drawn in a draw call each; nothing adds a light (adding lights makes Three.js
rebuild every lit material's shaders).

**Blood** sprays from each blow's wound, thrown the way the blow went (more from worse wounds, none
from burns), and drips from the badly hurt: below half their hit points now and then, below a
quarter often, twice as often on the move. Drops that reach the ground leave a spot; a blow that
makes a wound (or kills) splashes the ground beyond; and the fallen bleed into a pool under their
chest, spreading over five seconds, drained away when they get up. Spots, splashes and pools are
one instanced mesh (256 at most, the oldest going first), each a picture from a 2 by 2 atlas
drawn as the game starts (three splashes, a pool), wet and a little glossy, fading after about 45
seconds. Burns smoke and throw embers while they smoulder.

### Battle damage (world/wounds.js)

Every blow that lands leaves a **mark** of its kind where it lands; falling below 75%, 50% and 25%
of their hit points (the thresholds: stages 1 to 3), the blow that did it leaves a **wound** for
each one it crossed, bigger and worse. The kind is the attack's reaction:

| Reaction (weapon) | Mark | Wound |
| --- | --- | --- |
| slash (sword) | a nick | a long cut, dark inside, raw at the edges, blood running down |
| hack (orc cleaver) | a cut | a deep, wide gash, bleeding more |
| pierce (bow) | a hole | a hole with the arrow left in it, blood welling and running |
| crush (war hammer) | a bruise | a swollen bruise, split open and bleeding |
| bludgeon (mace) | a bruise, smaller | a swollen bruise, smaller than a hammer's, split open and bleeding a little less |
| cleave (greatsword) | a cut | a long cut, longer than a sword's, bleeding more |
| chop (battle axe) | a cut | a deep, wide gash, wider than a cleaver's, bleeding most |
| strike (staff) | a welt | a long welt, raw and bleeding along the middle |
| punch (spiked gauntlets) | a bruise pricked by spikes | a bruise torn by a row of spike holes, bleeding |
| fire (grimoire) | a scorch | charred black, raw round it, glowing embers a few seconds; burnt through clothes |
| arcane (wand) | a few veins | crooked veins spreading from it, glowing violet a few seconds, then dark |

A blow lands facing the way it came from (the most facing of a few dozen random points on the
body), at its kind's height (fists higher), never on the hands or head. Healed back above a
threshold, that stage's wounds and marks go (and the arrows in them); at full health, all of
them; coming back to life, all of them. An arrow in a mark (a lesser hit, no threshold crossed)
falls out half a minute after their last blow (`LOOSE`), its mark still painted; an arrow in a
wound stays till it's healed. (Health doesn't come back by itself, so without that a scratch at
83 of 85 would leave a player walking about with eight arrows in them till they next drank or
slept: the user, "check how long arrows that hit the player stay stuck in them".)

A character's damage is one 512-texel texture over the body's UV map, which its clothes share:
red for blood, green for bruising, blue for charring, alpha for cuts. It's made at the first blow
and let go once they're all healed (or back to life): till then they're drawn with one texel of no
damage, shared by everyone, rather than 1.3 MB of GPU memory and 1 MB of the page's each, most
never struck (the starting town's 8 who can be wounded: 67 textures drawn with, now 60). Each
wound is painted in 3D:
every texel knows where on the body it is (garments.js `texelMap`), so a wound is shaped round its
point across the body's surface (sideways, up it, and turned), wherever the UV map's seams fall,
and blood runs straight down. The body's material and a copy of each garment's (the originals
are shared with everyone who wears them) mix it in with a few lines added to their shaders:
- **Skin**: bruising darkens it purple; a cut is raw red at its edges and dark inside; blood is
  dark red, thicker where there's more, and wet (less rough); char is black.
- **Cloth**: scuffed paler where struck, soaked with blood and scorched; cut, torn or burnt through
  where the cut's deep, its edges frayed pale (singed brown round a burn), showing the skin and its
  wound beneath.
- **Metal**: scratched bright, dented dark, bloodied and blackened.

Burns' embers and arcane veins glow (added light, in the same shaders) for 4 and 5 seconds,
flickering as they die down.

The enemy the player is told to fight (tapped) has a red ring round it on the ground, with four
arrowheads pointing in: one mesh, its colours and see-through-ness in its vertices, drawn
without the scene's tone mapping so it stays red. It closes in on the enemy when it's chosen
(from nearly twice the size, in a quarter of a second), then turns slowly and pulses, following
it until it falls or the player is told to do something else. Its bar over its head is lit red
too.

Spells gather light in the caster's left hand as they're cast (in their school's colours; a
heal's or a stun's in the look it'll land in), and each lands in its own look, grander the higher
its tier (world/spellfx.js: docs/MAGIC.md, "How spells look"). A heal lands in green light round the character and a
ring (or two, one after the other) spreading over the ground: sparkles swirling up round them, a
fountain thrown up from their feet, a tight spiral column, petals of light falling from over their
head, or a white flash. A stun lands in a flash, and stars circle the stunned character's head
(always facing the camera) until it wears off: three gold stars, four quick ones in a whirl, a
crown of five small gold and white ones, two big comets on a tilted circle, or three lilac ones
on a wobbling halo.

### The minimap (app/minimap.js)

The map the player is on from above, north up, in the top left corner of the screen, level with
the spellbook, journal, pack and menu buttons in the top right, any room along the top left
between them (a canvas, a third of the screen's width on phones, up to 188 pixels; on a screen
400 pixels wide or less, the gaps between the buttons 8 pixels, not 12; on a phone on its side,
no bigger than there's room for over the thumb stick, the party's column beside it, not under
it: styles.css, `max-height: 500px`): out in the world,
the 128 metres round the player; inside, the whole floor. Each square is coloured for its ground
(grass in its land's colour, road, cobbles, soil, courtyard, water, bridges) or what stands on it
(roofs over buildings, blue-grey for the tavern, church and other landmarks, props, trees), with
a little variation from square to square; the buildings get a dark edge and a light ridge and
the trees round crowns, and the land's features marks of their own (boulders grey, fallen trees
and walls lines, bushes dark green), and each ford a row of pale stones straight across the
water, on onto its banks (`fordMark`: as plain as a bridge's planks). That's painted four pixels to the metre: the town once, and the world a
patch 192 metres square at a time round the player, the town's picture laid in it and the other
settlements' buildings and props painted over their ground the same way. Once the player's 16
metres from the patch's middle and going further out (4 m gone since it was shown), the next is
begun, as far ahead of them again the ways they're going out (24 m at most each way, so put on
whole chunks' quarters it still holds all that's shown), and painted a step at a time (a chunk's
squares, the town, a settlement, a chunk's trees: at most 2 ms a drawing), then shown in its
place, well before what's shown would reach this one's edge (only a leap across the world paints
one at once). Standing still, none is begun. (A player's iPhone crashed with patches begun over and
over: one put further ahead didn't hold what was shown, and was let go once painted and begun
again; and, one put ahead by however far the view was from this one's middle, standing still the
view was as far from the next one's the other way, and so on, every few frames.) Painting a whole patch in one frame was 6 to 13 ms on a desktop,
several times that on a phone, every 32 metres or so. Each frame (at most 30 times a second)
draws it scaled to fit, then which way the camera looks (a wedge from the player the way it looks
over the ground, or the way they face when it looks straight down: always the same size, 30% of
the minimap across and 63 degrees wide, however the camera's tilted or zoomed, fading out over
its far two-thirds: `LOOK`), where the player is going, the enemies (red dots, the target ringed), an icon over each building the
player has gone into and each place worth finding round them (below), the party's pings out in
the world (docs/WAR.md *Parties*: a green dot with rings swelling out from it; further than it
shows, smaller, at its edge the way it is, as the wild's elites are), the player's markers in its
view (*The world map*), the other players in their party (*Each in their own colour*, below), and
the player (an arrowhead pointing the way they face). A tap on it walks
the player there, or fights an enemy within 12 pixels of the tap; a double tap runs; holding it
(a long press: half a second, without moving, app/press.js `HOLD_MS`) opens the world map. Inside, each floor is painted from its plan: the
floor, walls, furniture in its colours, the stairs' treads, round barrels, the hearth's fire and
the doorway; only those on the same floor as the player are shown.

**Only what's changed is gathered and drawn.** It asked for everything thirty times a second and
drew the same picture each time the player stood still. Now:

- **The same picture isn't drawn again.** What it's asked to draw is made one number (`#stamp`:
  where each thing would be to a pixel of the screen's, which way the player faces and looks, the
  icons' kinds and rims); the same as the last, it isn't drawn, but four times a second whatever
  (`STILL_EVERY`). Anything that pulses or fades by the clock keeps it drawn every time: whoever
  the player's set on (ringed), an elite, a hell rift, a ping, the next patch being painted.
- **Its size is kept** till the browser says it's changed (a `ResizeObserver`; without one, asked
  each time): asked every drawing, after the frame's written to the HUD, it made the browser lay
  the page out again to answer.
- **Everyone on it is gathered in one pass** over those about (app/game.js `#drawMinimap`), into
  lists kept from one drawing to the next, and out in the world only those within what it shows
  (and 12 m past it): three passes made a list and an object for each of them every time.
- **Its icons are those near the player** (`#iconsNear`), gathered four times a second or once
  they've gone 4 metres (every drawing, played on by hand), from lists that are kept: the works',
  the fortifications' and who holds each place till the war's turn, how many there are, how much
  of the world's set down or who holds any of them changes (`#marksKept`: looked at each time it's
  asked, as one number of them all), one's taken or cleared (`#marksStale`), or a second's gone by
  (`MARKS_KEPT`: two peoples' standing with each other changed between turns); a dungeon's words
  written only when it's cleared. Each of a world's two hundred and more was listed, sentence and
  all, for every drawing: 56 to 70 µs of each before, 3 to 5 now (Node; a world three hours into
  its war, 36 works, 60 forts, 237 places, 53 dungeons).

**Each in their own colour** (app/mapicons.js `PARTY_COLOURS`, `partyColour`; app/game.js
`partyView`). The other players in a party (not followers, hired adventurers nor creatures called:
those stay green) each have a colour of their own by their place in it, the order they joined, the
same for each of them: violet, orange, pink and lime (none of them an ally's green, anyone else's
light blue, an enemy's red or an elite's gold). On the minimap each is a dot in it, however far off
(not only those drawn, within 160 metres); further than it shows, a badge with their initial at
its edge the way they are, an arrow's point out of it (`drawPartyMember`, `PARTY_MARK`), and one
inside a building or down in a dungeon where its door is. A tap on a badge says who it is, where
and which way ("Bryn, in Wenches and Ale: 120 m north-east"), rather than walking there. Their
icon in the party's column is framed in it, their initial in it (`--member-colour`), and the
party menu shows it by their name.

**Battles near** (app/game.js `battleView`; app/mapicons.js `drawBattleArrow`, `drawCommander`;
docs/WAR.md *Battles*). Out in the world, over the dots: an arrow from each body of a battle that's
charging, wheeling round a flank, sent in or sent to try the enemy's line, to where it's going, the
red of the player's enemies or the green of the rest, rimmed dark; and at each commander standing,
a crown of gold on a disc of the same (those drawn kept for tests: `battles`). A commander's bar
over their head is edged and named in gold, as an elite's; a standard-bearer's name is under a
gold pennant (app/hud.js `track` `rank`).

**Folded into a compass.** A round button over the minimap's top left corner (`#minimapfold`, 30
pixels) is a compass too: its needle (`#minimapneedle`, red to the north) turns with the camera as the
folded compass's rose does (below), so its red end points the way north lies on the screen, whereas
the minimap under it keeps north up (it stood still, north up, whichever way the camera looked).
Tapped, it folds the minimap away: in its place, in the top left corner of the
screen, a small compass (`#compass`, 52 pixels: `--compass-size`), the party's column moving up
under it. A badge on it (`#newsunread`, as the party button's) says how much of the war's news
there is to hear from a crier near (*The crier*), none at nothing. Its rose (a ring, ticks every eighth of the way round, gold points and a red north
needle, an N at its tip) turns with the camera, so its N points the way north lies on the screen:
looking north, N straight up; looking east, N on the left; looking south, N at the bottom
(minimap.js `compassTurn`, from which way the camera looks over the ground, as the minimap's wedge
has it; game.js `#turnCompass`, each frame the minimap would be drawn, the rose's or the needle's
SVG transform set only once it's turned more than about a third of a degree). Tapped, the compass opens the minimap
again. Both are Game options' Minimap switch (`minimap`, remembered with the other settings), so
folding it with the button turns the switch off, and opening it with the compass on (the fold
playing the tap's sound, the opening the map's unfolding).

**The icons** (`app/mapicons.js`) are only over the buildings that can be gone into, and only once
the player has been inside (a house that can't be entered never has one): a round dark badge
rimmed in the colour of what it is, with its sign: a foaming tankard for a tavern (amber), an
anvil throwing a spark for a smithy (steel), a temple's columns under its pediment for a temple
(white and gold), crossed swords behind a blue shield for an adventurers' guild (gold), crossed
gold keys for a town hall (red), a jewelled crown for a keep (violet), a crested helm for a
barracks (steel blue), and for the shops a sword (steel), a breastplate (blue steel), an open book
and quill (red), a flask of green (green), crossed swords and a breastplate under a crown (gold:
the masters'), and a violet orb (violet: the Emporium). They're
drawn on a canvas from paths on a 24-unit grid, the same on the minimap (22 pixels), the world
map (24) and its key.

**Places worth finding** (`core/places.js`; the terrain plan's M7.5) have icons too, wherever
they are: every site the world plan puts out between the settlements and every wild camp.
- **Their icons:** a castle (a tower under a flag), a manor, an abbey or temple (a church with its
  tower, also a ziggurat, the sun temple and the spider shrine), a windmill, a watchtower (also the
  starwatch and the obsidian spire), a people's great hall (the tree hall, the hatchery, the
  shadow gate, the fighting pit), a holy spring (the moonwell, the watering hole, the serpent
  pool), a great rock (pride rock), a totem (the war totem, the skull pit), ruins, a ruined
  castle, a cave's mouth, the drake's claw marks, a shrine's flame, standing stones and a camp's
  tent.
- **Their rim** is the colour of who holds the place now (`PLACE_RIMS`): its people's gold,
  outlaws' red, the restless dead's pale green, a great beast's orange, grey once it's been
  cleared; a shrine, the stones and a camp keep their own.
- **Where they're shown:** on the minimap, those in its view, where each stands once it's been set
  down (a site's heart, sites.js `placedAt`; a camp where it's pitched, overworld.js
  `campPlacedAt`) and at its plan's spot till then. On the world map, only those found (core/
  explored.js `knows`): within a chunk of where the player's been, or seen from high ground
  (docs/WILDS.md *Seen from high ground*).

**An adventurers' cache** (`core/caches.js`; docs/WILDS.md, *Adventurers' caches*) is marked with
a chest's icon (`cache`: its rounded lid, iron bands and gold lock, rimmed gold) once the player's
come within 60 m of it (`CACHE_SEEN`, app/game.js `cachesSeen`; said as it's seen), on the minimap
and the world map alike; rimmed grey once it's opened, and gone with it, once every player's left
it far behind (the host's "cache" event, `gone`).

**A dungeon's way in** (docs/DUNGEONS.md, *Dungeons in play*) is marked with an arch over steps
going down (`dungeon`, rimmed rust) on the minimap, and on the world map once the land round it's
been seen (app/game.js `dungeonIcons`); rimmed grey while it's cleared, till it's made again.

**Who holds them** is mixed by the war, a world at a time (`heldAtStart`):
- Each people's castle is theirs.
- Their other places (manors, abbeys, halls, temples, watchtowers and the like) are theirs, or
  outlaws' in about a third of them (`PLACE_TIMES.taken`, by the world's seed and the place's).
  Holy springs, pride rock and the war totem are theirs alone.
- A watchtower out in the wild, and a cave, are outlaws'. The ruins and the ruined castles are the
  restless dead's, and so is the old graveyard outside each people's start town; the drake's
  lair is the drake's, a Dreadthorn's lair the Dreadthorn's, and the shrines and standing stones
  no one's.
- **Cleared and retaken:** once a place's occupiers are put to the sword (`War.clearPlace`, kept
  with the war: `places`, by the place's id, the turn it was cleared and how often), it stands
  empty for 120 of the war's turns (two days of the world's clock: `PLACE_TIMES.retake`), then
  it's held as it was at the start again (`holderOf`). A people's own hold isn't cleared.

**Held, in play** (`core/host.js` `#places`, `PLACE_BANDS`): once a player comes within 90 metres
of a place held by outlaws or the dead (not the ruined castles or the lair, which keep their own
masters: `LAIRS`), its band is put out round its heart, and let go again once every player's 180
metres off (back as many as ever the next time, unless it's been cleared).
- **As many and as strong as the place is big and its land dangerous:** 3, 5 or 7 of them by its
  size, one more for every 3 tiers of the land's danger (creatures.js `tierAt`), round the middle
  4, 6 or 9 metres off; outlaws (`bandit`), or the dead (M7.5c-3: their bones, their ghosts and
  a wraith, by turns: `bandFolk`, `skeleton`, `ghost`, `skeleton`, `wraith`, `ghost`), at the
  land's tier.
- **Their leader**, 2 tiers above them, stands in the middle: a bandit chief (`banditChief`, new:
  a big warrior with a sword, and better spoils) or a wight lord, the greater one of the dead,
  guarding their old relic.
- **A graveyard's dead** are a band of their own (`PLACE_KINDS.graveyard.band`, `bandOf`:
  `PLACE_BANDS.graveyard`): bones and a ghost by turns (`skeleton`, `ghost`, `skeleton`), led by a
  skeleton, with no relic to guard. Near home the land's at its first tier, so they're three at
  the first tier and their leader at the third: the first of the dead a new adventurer meets.
  They're out by day as by night (the wild's skeletons only come out after dark), and rise again
  two days after they're laid to rest, as every place's holders do; camping makes the days pass.
- **They guard it:** each goes for anyone who comes within 10 metres of them (`guard`), and none
  wanders off; they don't count among the wild's creatures about a player.
- **The chest** stands by the leader on open ground (drops3d.js: the JMI 3D Toolkit's iron-bound
  wooden chest, MIT, read from the catalog; a chest made in code till it's read, or if it can't be),
  locked while they hold the place (tapped: "It's locked fast, and its guardians still hold the
  place."). Once the last of them falls (the leader with them), the place is cleared (the war
  keeps it, and its rim on the maps goes grey), "The dead of … are laid to rest, for now" or
  "… is cleared of its outlaws, for now", and the chest is thrown open (the model's own opening,
  three quarters of a second) on a heap of gold coins (world/gold3d.js: some four hundred let fall
  one by one onto the heap, each coming to rest tilted as what's under it lies, so they lie over one
  another as coins heaped up do, a few on edge, a few spilt on the rim and the ground by it; gems
  and a goblet in it; the sun glinting off a coin here and there as you look) with a share for each
  player within about 40 metres (`rollLoot("chest")`: 25 to 60 gold, a third more for each tier of
  the land's danger above the first, `CHEST_GOLD`; a potion, a piece or two of gear in the livery
  of the place's people, a human's at the ruins and caves, now and then a fine sword or bow),
  theirs alone to take, for five minutes. The dead's chest (and a ruined castle's hoard) holds one
  of their old relics in each share too (progress.js `RELICS`, `rollRelic`: a legendary amulet or
  ring, its three bonuses rolled as any's are, named for whoever lived there long ago, "Signet of
  the Last King", "Reliquary of the Hollow Saint"), and the player's told of it by name ("The
  chest's open, and in your share an old relic of theirs: the Torc of the Drowned Queen. Tap it to
  take it.").
- **Ready before it's seen** (drops3d.js `#warm`): as the game starts, once the chest's model is
  read (or can't be), one chest locked and one thrown open on its gold, an icon and every rarity's
  glow are got ready to draw out of sight: their shaders compiled in the background where the
  browser can and their pictures sent (view.js `prepare`, `upload`). Each made its shaders in the
  frame it was first drawn, and held it up: the chest 0.6 s as a camp came into sight, and its
  gold 0.35 s as a cache was opened, on a Mac's Chrome (a player's debug log, 2026-11-16). The
  icons' material made then is kept, and its shader with it: three.js lets a shader go once no
  material has it, so once the last icon was let go of, the next made it again.
- **The guilds want them cleared:** an adventurers' guild offers a contract on a place within
  1.5 km of its town held by outlaws or the dead ("Put them to the sword", docs/WAR.md), done once
  it's cleared with the player there.
- **Gone into** (M7.5b-1: a cave, the drake's lair, a broken watchtower out in the wild; M7.5b-4,
  the crypt under the ruins and a ruined castle's keep): its way in is a door as a building's
  (`sites.js` `entranceAt`: the mouth, the tower's door, the ruins' stair-house's, the breach in
  the ruined keep's front where its door was, kept clear of what stands in the way), its floors
  made the first time they're wanted (`insides.js` `addSite`, the key `site:` and the site's id;
  `caveRooms`, `lairRooms`, `cryptRooms`, `ruinRooms`, `towerRooms`), drawn as the buildings'
  insides are (`interiors3d.js`):
  - **A cave:** a passage in from its mouth (daylight in it) to a chamber, rock all round,
    earth underfoot; the outlaws' bedrolls and their fire, sacks and a crate, torches on the walls.
  - **The drake's lair:** a great cavern of dark rock, the floor scorched, bones about it, embers
    glowing in its cracks, heaps of gold at the back.
  - **The crypt under the ruins** ("The crypt under Peningmoor Ruins"): down the stair, daylight
    at its head, into a vaulted aisle between two rows of pillars, ribs across the vault from
    pillar to pillar; its walls old dressed stone, two tiers of burial niches let into them, a
    skull or bones in some; stone tombs either side, lidded, a cross cut in each lid, one here and
    there pushed askew on the dark within; bones about the floor; at the back, in its apse, the
    dead's master by their chest, candles burning in iron stands either side (`t` a tomb, `k` the
    candles, `I` a pillar: interiors.js).
  - **A ruined castle's keep** ("The great hall of Jazeh"): open to the sky (`open`), its walls
    broken off along their tops, high and low, the daylight through tall windows where they still
    stand high enough; its flagstones, grass come up between them; two rows of pillars, some
    broken off short; heaps of what fell from its floors and roof (`m`, interiors.js), a charred
    joist across each; bones; at the back the dais and its two thrones of stone, one toppled,
    braziers burning either side, the wight lord before them by its hoard; the land outside seen
    over the walls.
  - **A broken watchtower:** below, flagstones, old stone walls, the stairs up, rubble, a torch by
    the door; above, boards, a broken parapet, open to the sky (`open`: the view keeps the sky),
    its walls falling away to the ground far below.
  - **Who's within** (`host.js` `#inside`): the band's chief and their locked chest at the back of
    the cave or the crypt or the top of the tower (the plan's "l" and "h"), as many of the band as it has room
    for at its posts (its "g", half the band at most), each clear of the way in (below), the rest
    outside; the band's held
    while a player's within. Put to the sword, the chest's shares lie where it stood, inside, for
    the players there (in or near it), and the guild's contract is done for them; a player within
    is told the place is cleared ("The dead of Peningmoor Ruins are laid to rest, for now.") as one
    outside near it is.
  - **No one's set on as they come in** (`insides.js` `clearOfWaysIn`, `battle.js` `WARY_MS`):
    - **Where they stand.** Everyone holding a place gone into, its chief too, stands at least
      five rings of squares (`WAY_IN_CLEAR`) from where anyone comes in on their floor: a door's
      arriving square (two steps in) or a stair's. That's past the followers placed round whoever
      came in, a summoned companion behind them, and a step more. A post that's already that far
      off is kept; one nearer the door moves to the far side, as near its chief as there's room
      (the chief, as far in as the floor goes). They still wander about there as they did, so one
      may come nearer before anyone arrives.
    - **A moment's pause.** One of them first seeing someone come in (a player or anyone with
      them) turns to them and draws, but does nothing else for two seconds: no moving, no blow,
      no spell. Struck meanwhile, by a blow or a spell, that one fights back at once; the rest
      keep their pause. Someone arriving once a fight's on gets no pause. Once it's let them go
      (all gone, or out of sight a while), it pauses again the next time.
    - A creature put out alone at a post stands right on it (a pack round its square, as
      before).
    - **Seen across the stairwell** (`interiors.js` `readPlan`): on the floor the stairs come up
      to (a tower's top), their squares are the open stairwell with its waist-high rail. They
      can't be walked over but are seen across, so a chief in the top's far corner, behind the
      stairwell, sees whoever comes up and is seen by them. On the floor the stairs go up from,
      they hide what's behind them, as before. (A player: "top level of towers the guy spawns
      in the corner and isn't necessarily targetable till you get closer.")
    - **Versions:** `NET_VERSION` 47; seen across the stairwell, 177.
  - **A ruined castle's wight lord** keeps within its keep's great hall by its hoard (`LAIRS`
    `within`), half of each kind of its dead with it (three skeletons, two ghosts and a wraith,
    each at a post of its own), the rest in the courtyard; slain, the hoard's opened as the
    drake's is, an old relic in each share.
  - **The drake's hoard** lies at the back of its lair, a chest locked while the drake lives
    (`#lairs`); once it falls, it's opened, a share for each player there (`LOOT.hoard`: 180 to 320
    gold, potions, a ring and maybe an amulet, now and then a masterwork sword or bow).
  - **A Dreadthorn's hoard**, in its own lair (the same cavern), is greater (`LOOT.greatHoard`: 500
    to 900 gold, two potions, masterwork rings, amulets, swords and bows), with an old relic in
    each share as a ruined castle's has (creatures.js `LAIRS`: `hoard`, `relic`).
  - Its sound's its own (`sound.js` PLACES: a cave's, the lair's and the crypt's hushed, the
    tower's and the ruined keep's open).
  - **The humans' abbeys and manors** (M7.5b-2): gone into by the door of the temple or the keep
    each is built round (`sites.js`: their landmark's `entranceOf`, the way kept clear), the same
    temple and great hall as a town's (`insides.js` `add`, keyed `site:` and its id; named for the
    place: "Galingdale Abbey", "Brombridge Manor"). Its people's, its folk are in it: a priest,
    an acolyte and worshippers; the manor's lord or lady on the throne ("Lord of Brombridge
    Manor", speaking for the realm of the town nearest it), their steward, councillors and
    sentries. Held by outlaws, none of them (`host.js` `#notTheirs`): the band's chief before the
    altar or the thrones, the chest beside it, guards up the aisle (`insides.js` `heldWithin`,
    for plans without the marks) but none near the door (below), the rest outside; put to the
    sword, it's empty a
    while, then held again.
  - **The peoples' watchtowers and the elves' tree hall** (M7.5b-2b; `insides.js`
    `STRUCTURE_DOORS`): each people's watchtower has a door in its foot (the humans' round tower,
    now on its own three plots, with a stone frame, a step and a torch; the cat folk's under a
    timber lintel; the elves' an ogee, the tower turned a side to the front; the dark elves' a
    lancet; the lizard folk's a red portal at the foot of their stepped lookout; the orcs' an open
    deck on poles, none). Within, kept, not broken (`watchtowerRooms`, the art's `look` "kept"):
    below, a guardroom, its walls whole and its door shut, the racks of their arms by the stairs,
    a table and benches, barrels, a torch either side of the door; above, the parapet whole and a
    brazier burning. Its people's: a lookout going round the top, a sentry below by the door
    (speaking for the realm of the nearest town of their people's). The elves' tree hall is gone
    into by its door into a great hall as a keep's, in their marble and green, its lord or lady
    on the throne ("Lady of Caeliavyn Tree Hall"). Held by outlaws, as an abbey or a manor is.
    The other peoples' own places stay open to the sky (the pits, the hatchery, the spider shrine,
    the spire, the shadow gate), their bands outside.
  - **The sun temple and the ziggurat** (M7.5d; `insides.js` `STRUCTURE_DOORS`, `SITE_PATRONS`):
    the cat folk's sun temple is gone into by the door in its middle tower's foot, up on its
    platform behind the obelisk and the altar, 2.5 m off the ground: from the foot of its broad
    stair, as a castle's raised keep door is (`sites.js` `raisedEntry`, `entranceAt`; the way
    kept clear round the stair's foot, the platform not on the walking mesh). The lizard folk's
    ziggurat has a new red portal at its foot, east of its great stair, under a band of glyphs
    and a lime-stone cornice, a step up from the ground (lizard-places.js `ziggurat`; the
    ziggurats in their towns have it too). Within, each is a temple as an abbey's, its nave
    under its own god: the sun temple Aurelia's (the Dawnmother), the ziggurat Ithriel's (the
    Veiled Star), their statues behind the altar and the other five's shrines down the aisles;
    its people's, a priest, an acolyte and worshippers, and the herbalist's counter selling
    draughts and cures, holy jewels and books of prayer (as an abbey's, M7.5c-2; their talk no
    longer naming the abbey, so it's theirs too). Held by outlaws, the chief before
    the altar, the chest beside it, guards up the aisle and the rest outside.
  - **The peoples' castles walked into** (M7.5b-3; `setpieces/castles.js`): the elves', the
    orcs', the cat folk's and the dark elves' castles are no longer solid all through. What of each is solid is
    laid out as its kit builds it (the elves' seven towers and the walls between them, the
    pillars of their gate and the great tree; the orcs' bank and palisade, the bastions either
    side of its gap, the motte, the longhouse and the hut; the cat folk's curtain walls, corner
    towers, gate tower, planted beds, fountain and tower house; the dark elves' black wall and
    eight towers, the two slender towers either side of their gate with a web hung between them,
    the spiders before it, the terrace in the middle), and its courtyard within is open
    ground walked into through its gate (4 m wide at the least, so it's walked through at any
    turn the castle's set down at): flagstones (the orcs' trodden earth) through the gateway and
    all within, nothing grown in it (`sites.js` `courtAt`; the dark elves' dark cobbles). Each
    has its keep, gone into from the courtyard: the elves' the tall tower at the back of their
    ring, an ogee door in its foot between two lamps, facing the great tree and the gate; the
    orcs' their longhouse, the clan's hall, by the door under the porch in the middle of its
    south side, a step up onto its plinth; the cat folk's their tower house, by the door in the
    middle of its front; the dark elves' the Black Tower on its terrace, up stairs on the
    terrace's south face, between two violet lamps (gone into from the stairs' foot: the walking
    mesh is the land's, the terrace not on it); the lizard folk's their palace up on the
    platform of their temple-fortress, by the middle of the three doors in its south face (gone
    into from the end of the causeway: the platform, its courtyard and its moat aren't walked).
    Within, the keep's great hall: its lord or lady on the throne ("Lord of
    Sassmau Castle"), their steward, councillors and sentries, speaking for the realm of the town
    of their people's nearest it (`insides.js` `townOf`). The humans' castles, hill citadels
    (WORLD.md *Hill citadels*), walked into over their bridge, through their gate tower and up
    the stairs from ward to ward, their keep gone into by the door of its forebuilding.
  - **The undercroft** (the terrain plan's M7.5c-1; `insides.js` `CASTLE_KEEP`, `UNDERCROFT`,
    `undercroftFolkOf`; world/interiors3d.js `undercroft`): a people's castle's keep (not a
    town's, a manor's or the elves' tree hall's: `siteKind`) has its armoury below its great
    hall. The stairs go down from the hall's north-west corner, where its racks were, a stone
    parapet round the stairwell. Below, 24 by 16 metres under a groin vault on four pillars
    (pilasters where its bays meet the walls; not drawn while the camera's over it, as a
    ceiling): the castle's forge in the north-east as a smithy's (the forge under its hood,
    bellows, anvil, quenching trough, grindstone, coals and workbench: `forgeworks`), its smith
    and apprentice at work there; the quartermaster behind their counter before the castle's
    racks of arms, a suit of armour on a stand either side; the garrison's long table and its
    benches between the pillars; the arcanist behind theirs in the south-west, their shelves of
    jars and phials of coloured glass against the south wall, their worktable beside it (an
    alembic over its lamp, books, a crystal ball, a mortar and pestle, candles); barrels along
    the west wall and strongboxes in the corner; lit by the forge, four torches on the walls and
    the arcanist's candles. What each sells is in WAR.md (*Shops*); the smith talks of the
    garrison's mail and the lord's horses (`castleSmith`), the quartermaster of where the steel
    comes from, the arcanist of what they're brewing and why they don't sell tomes. Heard
    further off than the hall (`sound.js` `undercroft`). The stairs between the floors have
    their foot below and their top above whichever floor the door opens into (insides.js
    `make`). `NET_VERSION` 37.
  - **The smaller places' shops** (M7.5c-2): an abbey that's its people's has its herbalist, a
    brother or sister of its order in a plain habit, behind a counter in the north-west corner of
    its nave, their shelves of jars, phials and books on the wall behind (`insides.js` `ABBEY`;
    the town's temples as they were), turning to their shelves now and then; talking of their
    garden (`herbalist`). A people's watchtower that's theirs has its quartermaster by the racks
    in its guardroom (`watchFolkOf`), who sends anyone after better to a castle
    (`watchQuartermaster`). What each sells is in WAR.md (*Shops*).

**What the player's found** (`core/explored.js` `Explored`): the buildings they've gone into (by
key: marked the first time they cross into one of its floors) and the chunks of the world they've
set foot in (64 metres square; the chunk they're standing in is marked as they go, out in the
world). The chunks are a bit each, 128 by 128 of them in 2 KB; kept with a saved game in
`pellagos.<id>.explored` (`{ created, seed, entered, visited }`, the chunks as base64), for that
character only, as the talks are.

### The world's link (app/worldlink.js)

How the world the player's in is linked, in the minimap's top right corner as its fold is in its
top left (`#worldlink`, a round button 30 pixels across; the minimap folded, beside the compass):

- **At home**, in their own world on this device alone, a lantern, its flame lit and breathing
  slowly.
- **Away**, a scrying orb on its brass stand, glowing as well as the link holds: green, amber or
  red (`linkQuality`, by how long a word takes there and back: under 150 ms good, under 400 ms
  fair, longer poor: `LINK_QUALITY`; amber till it's first timed), flickering red once it's
  dropped and the game's reconnecting. Away is:
  - in another's world: a friend's (joined by code, through a world server's broker) or one on a
    world server, by the round trip to it: the middle of the latest five (`Joining` `lately`:
    docs/WAR.md *Timing the link*), so the first, held up as the page builds the world (15 s and
    more), is soon forgotten;
  - in their own opened to friends, once one's come into it, by the slowest of their links (each
    joined game says how long its own has been taking: `Hosting` `slowest`).
- **Tapped**, it says how in a message for 4 seconds, as it does to a screen reader and as its
  tooltip (`worldLinkOf`): "Your own world, here on this device."; "In Wren's world, linked
  directly. A word there and back: 80 ms. The link's strong."; "In Thornwick on Tom's Mac mini. A
  word there and back: 230 ms. The link's fair."; "Your world, open to friends: 2 friends in it. The
  slowest link: a word there and back in 140 ms. The link's strong."; "The link's weak: expect
  delays." when it's poor, "Timing the link…" till it's timed, and "The link's dropped:
  reconnecting…" (the round trips to the nearest 10 ms).

The game looks at it every half second (game.js `#worldLink`: who it's with and how, `linkAbout`,
set by main.js as it joins), and the HUD redraws it only when what it shows changes (hud.js
`worldLink`). With reduced motion, neither the flame nor the orb moves.

### The world map (app/worldmap.js)

Held on the minimap (or M on a keyboard), the whole screen becomes a map of the world, the game
paused under it, until it's closed (the cross, Escape, or M again). It opens on the player, about
900 metres across the screen's shorter side; drag one finger (or the mouse) to look about, spread
two fingers apart to zoom in and bring them together to zoom out, or scroll (from a quarter of a
metre to a pixel out to the whole world), or use its buttons: where you are, zoom in, zoom out. Two
fingers on it carry the map with them as well as zooming it, what was under them kept under them
(a phone tells of each finger's move on its own, so the middle between them is followed, not only
how far apart they are); the page itself never pinches or scrolls under it (`touch-action: none`,
and Safari's own pinch kept off). Its key (each building's icon, the fog and the pin) is folded away to a "Key" button in
the bottom left corner, so the map's seen whole on a phone: tapped, the key opens above it; tapped
again, it folds away. It stays as it was left till the game's loaded again. At the war table the
same button holds the war's key.

- **The land** is one picture of the world's plan, four pixels to a cell (32 metres), each cell in
  its land's grass colour as the minimap has it, shaded by the hills as if lit from the
  north-west, with the seas, lakes and rivers; the roads between the settlements over it.
- **Nearer in** (4 metres to a pixel or closer), each chunk the player has been in is shown as
  the minimap paints it, every square of it: the ground, water and bridges, the town and the
  settlements' buildings, props, trees and the land's features, at two pixels to the metre.
  They're painted as they come into view (app/mappatches.js), from the middle out, a few a frame
  (`PATCH_BUDGET`: twelve at most, for 10 ms; the rest next frame), each kept about as big as
  it's shown (`PATCH_SIZES`: 32, 64 or 128 pixels across), and every one in view is kept while
  it is, however many there are. Those out of view are made small, then let go of, to keep to
  15.7 MB (`PATCH_PIXELS`). They were all kept 128 pixels across, and only the last 240: with
  more than that in view (far out, much of it explored), each frame painted six more and let go
  of the six drawn first, the top row's, so it never finished, and a band of missing chunks
  rolled down the map over and over (a player's, 2026-12-28). Closed, it lets go of what's
  quickly painted again (`rest`): all but 3 MB of them, the latest seen, made small first; the
  fog's layer and its own pixels, 25 to 30 MB it used to keep the whole game.
- **The fog** lies over every chunk the player hasn't set foot in: opaque, cloudy (a tiling
  tile of soft noise in the fog's colours, moving with the map as it's dragged), with the chunks'
  square edges. Nothing of the land shows through it; it lifts off a chunk the moment the player
  walks into it, or another of their party does (docs/WAR.md *Parties*), and, as a Knight reads
  their people's war table, off what its scouts see and where their side's towns, works and forts
  stand (docs/WAR.md *The war table*). Nothing else lifts it. It's drawn from the game's own
  record of where the player's been, taken again each time the map's opened and each time the
  game's sent the world again (`setExplored`; main.js `joining.onState`): in another's world,
  a world server's among them, the game's copy of the world is set right now and then (its link
  dropped and found, or its copy astray or behind), and every player in it is made again, their
  record with them. The map once kept the record it was first made with, so after that the fog
  stood still till the page was loaded again (a player's report, December 2026). What's painted
  of the fog, and the icons over the land (app/game.js `icons`), are painted again when the
  record's another, not only when its count of changes is: a new record's count starts again
  and can come level with the old one's (`e2e/map-reveal.spec.js`).
- **Over it**: the names of the settlements the player has been in (20 metres to a pixel or
  closer), the fords in the chunks they've been in, three pale stones straight across each (from
  20 metres to a pixel to where the chunks are shown square by square, which have them as the
  minimap does), the icons over the buildings they've gone into (6 metres to a pixel or closer),
  and the player, pointing the way they face (inside, at the building they're in).
- **What an icon is** is said over it, small, as the mouse comes over it, or as a finger taps it
  (for four seconds, or till the map's touched again; a second tap still runs there), app/
  worldmap.js `TIP`, `iconAbout`: a building gone into by its name and kind ("Wenches & Ale
  (tavern)"); a place by its name and who holds it ("Thornbury Abbey: held by outlaws");
  a works or fortification by whose it is ("Guard tower: the Orcs', at war with yours"); a
  dungeon, cache or remains, and whether it's cleared, opened or searched; who of the party found
  it, and whether it was tracked home; a marker by its kind and words; a request's star by the
  request (game.js `worldMapView`'s icons' `about`, else mapicons.js `ICON_NAMES`, the key's
  names too).
- **The pin** (the terrain plan's M7g): held still somewhere (a long press, half a second, moving less than 8 pixels),
  a pin's dropped there if the player's been there (one pin: a new one moves it; under the fog
  the map says "You haven't been there: drop a pin somewhere you've been", and the game itself
  won't take one there, `setPin`), shown with the
  way to it from where they are, a glowing blue line, and how far that is beside the pin (along
  the way, or as the crow flies while there's none: "640 m", and past a kilometre in kilometres
  to a tenth, "1.3 km": worldmap.js `distanceLabel`); held on the pin, or its button (a pin with
  a cross, by the zoom buttons), it's taken away. Reached, it's taken away too: walking into the
  ring of light round its foot (2.17 m from it: pin3d.js `PIN_REACHED`, `FOOT_RING`) from outside
  it, with the pin's chime and "You've reached your pin." (one dropped where the player stands,
  or kept from a game they start in its ring, stays till they've stepped out of the ring and back
  in: game.js `#pinned`). It's kept with the character (save.js `loadPin`), not the world: each
  player's is their own. Out in the world (world/pin3d.js
  `PinMarks`) it's a round column of blue light rising 900 m from where it stands (a strip turned
  to the camera, never thinner than about ten pixels, light rising slowly up it; additive, no
  shadows), drawn in the near pass where it's within the near camera's reach and in the far pass
  above that and out past the far land (brought in to the far camera's reach and shrunk as much,
  a little fainter through the haze), so it's seen from anywhere, day or night; a glow on the
  ground round its foot; and the way there, a ribbon of misty blue light floating over the ground
  from the player the way they'd walk, only along a way that can be walked (below), for up to
  180 m (past that the column shows the way). It's turned to face the camera, 0.6 m across (never
  thinner on the screen than a few pixels), a bright thread down its middle in a mist feathered out
  to its edges, wavering, a shimmer drifting along it, rising and falling a few centimetres as it
  floats; every 1.5 s a swell of whiter light leaves the player and runs along it at 12 m/s (a sharp
  front, a long tail), fading as it goes, till it's out of sight; and wisps drift up off it over
  its first 40 m (pin3d.js `WAY_LINE`, `WAY_WISPS`). Five draws. Its middle floats 0.5 m over the
  ground as it's drawn, its heights the mean of those 2 m either way, so it glides over bumps and
  across dips, never lower than that (`floatingOver`): away from the player the chunks' ground is
  drawn with its corners 2 or 4 m apart (Low and Medium; 2 further off on High), cutting across the
  land's own heights, so laid on those it went under the drawn ground wherever the land dipped
  (ground.js `drawnHeight`, chunks3d.js `groundDrawnAt`; on a bridge's or a walkway's deck, the
  deck). It's laid again whenever a chunk's ground is drawn otherwise (`groundVersion`). It's drawn
  1.2 m nearer the camera than it is, where it's seen on the screen the same (`through`): the tall
  grass's blades (knee to waist high) never hide it, as they hid the old line laid 0.14 m over the
  ground in stretches; a hill, a wall or a tree in front of it does. Where the player's come to
  along it is followed every frame (`from`), so it fades in from their feet as they go, and its
  pulses, counted from them, run on without a jump each time it's laid again. The way over the
  navigation mesh it's laid along is kept while the player's within 3 m of it, unless one found
  anew goes further towards the pin along the way across the world (game.js `PIN_WAY.kept`): laid
  anew each time the way was asked for, as the mesh's tiles came in, it grew and shrank by up to
  100 m and now and then went. And none over the mesh, found or kept, that goes round far further
  than the way across the world does (more than half as far again, and 20 m) is taken
  (`PIN_WAY.detour`): over the tiles in so far, while those round the player weren't yet, one went
  back the way they'd come and on again, and kept for being the longer, the line ran back behind
  them from then on.
- **The way there** (core/journey.js `wayAcross`): found over the world plan's cells (32 m), not
  the navigation meshes (whose tiles are baked only round the players: kilometres of them would
  stall the game). Each cell's ground is worked out once a world, in about a tenth of a second
  (`crossingsOf`: while loading, with a pin kept): the sea and lakes not crossed, nor a river but
  at a ford or on a road's bridge (a mountain stream's waded anywhere), nor a step from one cell's
  middle to the next climbing more than 37°; a metre along a road counts for 0.6, through a
  stream 1.6, across a ford 2.5, and a climb for more (A*, eight ways from each cell, the same
  every time). The way's then pulled straight wherever one cell can see another across ground of
  its own kind. Across the world it takes 3 to 40 ms; it's good enough for the map, but at 32 m
  a cell it goes straight through buildings, trees and walls. So the line on the ground is only
  ever the navigation mesh's way (over the tiles there already, none baked for it: `wayIn`,
  `nearestIn`), round whatever stands in the way: from the player to the point on the mesh
  (within 6 m) nearest the way across the world 160 m along it, or failing that 120, 88, 64, 40
  or 20 m along (to the pin itself, nearer than that); none at all until some can be found. On
  the map, that near part, then the rest of the way across the world. It's found again as the
  player moves (at most every 0.3 s, once they've moved a metre), every 1.5 s while it falls
  short (as the tiles round the player come in), and across the world again once they're 40 m
  off it.
- **Markers** (core/markers.js; drawn by app/mapicons.js `drawMarker`): up to ten of the
  player's own (`MARKERS.most`), anywhere on the map, fog or no, each a pin with a round head in
  its colour and its sign in it: a flag (red), a star (gold), danger (a skull, bone white), loot (a
  chest, gold-brown), a camp (a tent, orange), sight (an eye, blue), herbs (a sprig, green) or a
  mystery (a question mark, violet). Its button (a pin with a plus, over the pin's) makes the next
  tap put one there (`mapMode`: Cancel, or the button again, calls it off; with ten, "10 markers
  already: tap one to take it away first"): the marker's dialog (`#marker`, main.js `askMarker`)
  asks what it marks (the eight, each drawn as on the map, the one chosen ringed) and a few words of
  the player's own (24 letters at most, tidied as a line said in a party is: `markerWords`). The
  words are under it, 8 metres to a pixel or closer, in its colour (or, for one shared without
  any, whose it was: "Bram's"). Tapped (its head, within 20 pixels; then it's not the first of two
  taps), the dialog says what it is, which way and how far, and who shared it, with **Share with
  your party** (in one: docs/WAR.md *Parties*), **Run there** (as a double tap), **Take it away**
  and **Close**. They're kept with the character in each world (save.js `loadMarkers`), as the pin
  is, and on the minimap too (16 pixels) where they're in its view. In the key: "Your markers (up
  to 10): tap one to share it or take it away".
- **In a party** (docs/WAR.md *Parties*): the places another of the party found for the player
  first say who under their icons, 3 metres to a pixel or closer ("found by Bryn", in the party's
  pale green). The party's pings are drawn as they come, fog or no, each a green dot with two rings
  swelling out from it over and over (app/mapicons.js `drawPing`), who made it under it, kept
  moving while there are any. The other players in the party are each a pin where they are, fog
  or no, in their own colour (*The minimap*), their name under it in it, and one inside somewhere
  at its door, where they are under that ("in Wenches and Ale"): `drawPartyPin`, drawn again
  every 0.4 s while the map's open (`PARTY_REDRAW`). Its ping button (rings round a dot, over the pin's: only in a
  party) makes the next tap a ping (`pingMode`, the bar at the top saying so, ringed green till
  then; Cancel or the button again calls it off), said: "Pinged: your party sees it on their
  maps, and a column of green light there".
- **Tapped twice** (two taps within 350 ms and 18 pixels; not while picking somewhere for
  Wizard's Walk, nor pinging): the place is the player's destination, run to as a double tap in the world would
  (app/journey.js `Journey`): the map closes and they run (walking on once out of breath) a leg at
  a time, each an order to a point on the way 72 m ahead, over the navigation mesh, the next sent
  as they near its end. If they stop getting nearer for 5 s or stray 48 m off it, the way's found
  again from where they are, twice at most; then they stop and are told the way's blocked. Anything
  else the player does ends it. If there's no way there at all, the map says "A path cannot be
  found" and nothing's done; from indoors, "Step outside to set off".

A redraw waits for the next frame, or 50 ms if the browser has no frame coming (as when nothing
else on the page is changing, with the game paused).

### The guild's portals (core/portals.js)

Every branch of the adventurers' guild has a portal in its hall, on the east wall beside the
hearth, across the room from the quest board. Through it, a member of the guild steps to any other
branch they've been into, for gold.

- **Which branches** (`Explored.portals`: their places' ids, kept with what's explored): each one
  the player's gone into the hall of (the host's `cross` into a guild's building), said the first
  time ("This branch of the guild is open to you now..."). A character kept from before there
  were portals has every branch in country they'd uncovered (the chunk its settlement's middle is
  in) or whose hall they'd been in opened as they join (`branchesFound`: worked out once, as
  their kept explored has no `portals`); after that, only those they go into. A world joined to
  someone else's keeps none of it, as with where the player's been there.
- **Using it.** Tapping the portal (its arch, or the step before it) walks the player up to it
  (the square before its middle), and there the travel map opens: anything else they're told to
  do on the way, and it's forgotten (`#keepToPortal`). Not a member, it doesn't open: "The veil
  stays dark: the portals are for the guild's members. Register at the counter first."
- **The travel map** is the world map (*The world map*, above) with the same land and fog, but
  titled "Guild portal", without its key, its pin or the requests' marks, and of the buildings
  only the branches open to the player (`branchesFrom`), each however far out it's zoomed: the
  guild's icon with its town's name over it and its fare under it ("8 gold", "Free"), and the
  branch they're in ringed in blue, "You are here". It opens with them all in view (below the bar
  across its top: "Tap a branch of the guild to step through to it", and what their rank takes
  off), or on the player if there's only theirs ("No other branch is open to you yet..."). Held
  or tapped twice, nothing happens; Cancel or the cross closes it.
- **Asked first.** A branch tapped (within 28 pixels of its icon) asks: "Step through to
  Dunholm?", how far it is, its fare and what their rank takes off it, and the gold they have;
  "Pay 8 gold and step through", or "Stay". Without the gold, the button says "Not enough gold" and
  can't be pressed.
- **The fare** (`fareOf`): 5 gold, and 7 more a kilometre between the two branches' settlements
  as the crow flies (`PORTAL`), times the rank's share (`GUILD_RANKS` `fare`: Copper 1, Iron 0.8,
  Bronze 0.6, Silver 0.4, Gold 0.2, Mithril 0), rounded, at least 1 gold but at Mithril, who go
  free. Neighbouring branches (about half a kilometre apart) cost a Copper about 9 gold; a typical
  trip of 3.5 km, 30; across the world (9 km), 68.
- **Through** (`{ type: "travel", to }`, the host's `#travel`): the host checks the player stands
  at the portal of the branch they're in (within 2.5 squares of its middle: `PORTAL_REACH`), is a
  member, isn't in the middle of a blow or a spell or a fight (no one's after them), that the
  branch is open to them and isn't this one, and that they have the fare; then lays out its
  settlement and makes its hall if they aren't yet, takes the fare, and carries them there: out of
  its portal and on into the room, as far as one comes in at a door (up to 4 squares: `outOf`),
  facing into it. Their followers (and companions by magic) come through after them, as through
  a door, for nothing; any told to wait stay where they are. Refused, the game says why (`portal`,
  `unregistered`, `here`, `unexplored`, `fighting`, `midst`, `gold`). It's heard and seen as
  being carried by magic is (`carried`, `why: "portal"`), in the portal's own blue, and said:
  "Through the portal: the guild's branch in Dunholm, for 8 gold."

### The stash (core/strongroom.js, core/progress.js STRONGROOM, app/pack.js)

Every hero has a stash, as Diablo's players have: room for what they'd keep but not carry. It's
opened at the great chest in any adventurers' guild's hall, against the east wall on the hearth's
other side from the portal (insides.js GUILD's `+`, two squares long), and it's the hero's own:
kept with their gold and pack (`Progress.strongroom`), carried wherever they go, so every guild's
chest, in every town of every people and every world they go into, opens the same stash.

- **Its room** (`STRONGROOM`): tabs of 40 places, each a stack of things alike, as the pack's
  slots are (`alike`). Two tabs to begin with; tabs 3 to 6 bought one at a time, in order, for
  10,000 gold each. Anything the pack holds can go in, what's bound to the hero too (a unique, a
  horse's whistle): it stays theirs there. What's worn is taken off first.
- **The chest** is the halls kit's chest (`medieval-hall-chest`, world/propkits.js), drawn a fifth
  bigger than the pack made it (1.2 m along the wall: interiors3d.js `STRONG_CHEST`), so it reads
  as more than a chest anywhere else, its back to the wall and its front to the room, clear of the
  window, the hearthstone and the shield over it. Every people's guild has the halls kit, toned
  to theirs. Without the licensed models, and till the kit's read, the game draws its own great
  chest there: dark planks bound with iron, its lid domed, iron at its corners, a hasp and a lock.
- **Opening it.** Tapping the chest walks the player up to it (the square before its middle,
  `beforeStrongroom`), as a tap on the portal does, and there the stash opens (`#keepToStrongroom`,
  `openStrongroom`); anything else they're told to do on the way, and it's forgotten. Over it, the
  mouse's pointer is the hand. With a controller, standing before it and looking at it, Cross
  opens it ("Your stash"). It doesn't open while the player's trading with another ("Finish your
  trade first.").
- **The panel** is the pack's, titled "Stash", the hero's gold in its corner: the stash and what
  they carry together, side by side (the stash eight places a row, a page of the pack five, the
  places the same size), or on a phone held upright the stash over the pack, both eight a row;
  on a short screen (a phone on its side) the panel nearly the screen's height and the stash ten
  a row. The stash's tabs run along its top, the one shown lit; those still to buy dashed, with a
  padlock and "10,000". Beside them, **Sort** (the tab shown put in order, as the pack's Sort puts
  the pack) and **Stow alike** (everything carried that stacks with what the tab holds put on it).
- **Moving things.** A thing clicked, on either side, is sent across: onto a stack of things alike
  there, else into the first free place (the pack's, on whichever page; the tab shown's). Dragged,
  it goes where it's let go: a place in the tab shown (onto things alike, into it empty, or
  swapped with what's there), a slot of the pack, or a tab's button (wherever it goes in that tab).
  Held over a tab, the stash turns to it, as the pack's pages turn. Held, or right-clicked, what it
  is is shown in its card, with what can be done with it (Take out; carried, Put in the stash and
  the pack's own). With the keys, Enter on a place sends it across; with a controller, Cross does,
  and Square shows the card.
- **Seeing what a thing is without moving it** (app/pack.js). A mouse left over a thing, in the
  stash or carried, for a quarter of a second (`HOVER_MS`) shows its card beside it: what it is,
  what's rolled on it, and for gear what taking it out and putting it on would change. The card
  has nothing to click and is never in the mouse's way; it goes as the mouse moves off, and a
  click still sends the thing across at once. Under a finger, the first tap on a thing shows its
  card, with Take out (or Put in the stash, and the pack's own); a second tap on it, or its
  button, sends it across; a tap on another thing shows that one's card instead. A card held or
  right-clicked open stays till it's put away, whatever the mouse is over. The line under the
  pack says which: "Point at something..." with a mouse, "Tap something to see what it is, and
  tap it again..." on a touch screen.
- **A tab bought.** A tab still to buy tapped is asked about in the panel itself, over the
  places: "Buy tab 3?", what a tab costs and the gold they have, and "Buy for 10,000 gold" or "Not
  now". A later one tapped asks for the next first ("Tab 4 first: the stash's tabs are bought in
  order"). Short of the gold, it's refused and said why in the panel, the coins dropped
  (`buyDenied`); bought, the coins are heard, "Tab 3 of your stash is yours.", and it's turned to.
- **Shutting it**: its cross, Escape (a card or a tab asked about is put away first), anything
  that closes the pack, or the player walking away from the chest (further than `STRONGROOM_REACH`,
  2.5 squares from its middle), going through a door or falling. The chest's lid is heard as it
  opens and as it shuts (`chestOpen`, `chestClose`), and a stack moving across (`pickup`).
- **The host's** (`{ type: "strongroom", do, ... }`, host.js `#strongroom`): `put` (a slot of the
  pack into a tab, at a place or wherever it goes), `take` (a place of a tab into the pack), `shift`
  (from a tab to a place of a tab, or onto another), `sort`, `stow` and `buy` (the next tab, for its
  price, as a shop's ware's paid). Each only for a hero alive, standing at the chest of an
  adventurers' guild's hall (within `STRONGROOM_REACH`), with no horse out; all of it or nothing,
  the pack, the stash and the gold as they were if it's refused. Refused, the game says why
  (`strongroom`, `strongroomFull`, `strongroomLocked`, `strongroomTabs`, `strongroomOwned`,
  `strongroomOrder`, `strongroomUnalike`, `full`, `gold`, `dead`, `riding`). Each told
  (`strongroom`, with what was done to which tab), so the panel's shown again on every copy of the
  world. It changed lockstep's commands, so `NET_VERSION` went to 229; and what a snapshot holds,
  so `SNAPSHOT_VERSION` went to 54, a world kept before it carried on with each player's first
  two tabs, empty (`SNAPSHOT_STEPS` 53). On a device it's kept with what they carry (app/save.js
  `loadProgress`), and a character kept before there were stashes has the first two tabs, empty.
  A world server keeps it with each hero it keeps, and a character's file carries it.

### Junk (core/progress.js isJunk, junkSale; core/host.js #sellJunk; app/pack.js)

As in Diablo IV, a hero's player can mark what they carry as junk, and sell all of it at once at
any shop (the owner asked for it at every shop, 14 and 15 November 2026).

- **What can be.** Anything that sells somewhere (`junkable`: the adventurers' guild buys
  everything), so not what's bound to the hero (a unique, a horse's whistle: refused, `bound`).
  Only the player ever marks anything, and only what's in their pack: nothing's junk by itself,
  and nothing they didn't mark is ever sold.
- **Marking it.** In a thing's card (tapped in the pack; a thing carried held or right-clicked
  at the stash; a row opened on a shop's Sell tab), **Mark as junk**, or **Not junk** once it is
  (a thing in the stash keeps its mark there, and is marked or unmarked once it's carried again);
  on its wheel,
  SW; with J (`junk`, a key of the Pack's own: app/keys.js `pack`, before the world's, so J opens
  the Journal anywhere else), the thing the pointer's over, or else the one in focus or chosen;
  with a controller, △ on the thing in focus (its prompt "△ Junk"). The softest tick (`tap`) as
  it's marked. A junk thing has a small tin tag in its slot's top left corner, its picture
  dimmed, in the pack and the stash, the same tag after its name on the Sell tab, and its card
  says "Marked as junk". **Sort** puts it after everything else, in the same order among itself
  (the stash's tabs too).
- **The mark is the player's own.** A stack is junk or not as a whole (`junk: true` on it), and a
  junk stack and one that isn't, of the same thing, never stack together (`stacksWith`: taken
  up, bought, found, Stow alike, dragged onto each other, a pack kept loose read in): so what
  comes into the pack is never made junk by landing on a junk stack, and no mark's ever lost by
  a junk stack landing on one that isn't. That was chosen over a stack taking either's mark,
  which would sell what wasn't marked or keep what was. Only where there's no other room (a
  full pack, or a full tab of the stash) does a thing go on a stack alike marked otherwise, and
  then the two aren't junk (`placeFor`): what's found is never lost for a mark, and nothing's
  ever sold that wasn't marked. A stack split keeps its mark on both
  halves; a thing moved into the stash or out of it keeps it; thrown away and taken back, it's
  junk again. What leaves the hero leaves its mark behind (`take`, `thingOf`): sold, dropped
  (picked up again, it isn't junk), traded or given to another player, given for a contract,
  used, given to a follower to wear, and put on (worn gear is never junk; what comes off comes
  into the pack unmarked). What's left of a stack is still junk.
- **Sell all junk**, on every shop's Sell tab, over what's carried: a button, and what the junk
  comes to there ("Junk: 12 things, 340 gold here."; "<the keeper> buys none of your junk.";
  with none marked, how to mark it). Pressed, it's asked in the panel itself, as a tab of the
  stash is: "Sell 12 things for 340 gold?", what they won't buy staying junk, that there's no
  buying it back, and **Sell** or **Not now**. Each stack sells for what selling it alone would
  fetch there (`priceOf`, with the haggling: a creature's part for all it's worth), times how
  many; all of it together, and the Trade skill grows by all of it as by selling it. Never what's
  in the stash. What that shop won't buy (`buys`: its own line) stays junk, said under the bar
  ("Still junk, as <the keeper> won't buy them: 2 wolf pelts, a healing draught. The adventurers'
  guild buys everything."), and said again once it's sold ("You sell your junk: 3 things for 3
  gold. 3 things they won't buy are still marked as junk..."), the coins heard (`coins`).
- **Break down all junk**, under it at a crafter's (*Crafting*): all the junk that crafter breaks
  down, asked once with what comes back, the rest still junk for a crafter that will.
- **The host's.** `{ type: "markJunk", index, junk }` (true or false) and `{ type: "sellJunk",
  to, price, count }`: the shopkeeper near (`#shopkeeper`, refused `far`), alive (`dead`), the
  total and the count the player was shown (`junkSale`, which the pack's question is worked out
  by too), refused if they've come to anything else meanwhile (`junkChanged`), so nothing's sold
  that wasn't in the question; nothing marked (`junkNone`); nothing marked that shop buys
  (`junkUnwanted`). All of it or nothing: the pack and the gold as they were if any of it fails.
  Told (`junkSold`: what went, for how much, how many are left junk). It changed lockstep's
  commands, and the checksum counts the marks, so `NET_VERSION` went to 230. No switch: it's a
  game feature, as the stash was, not the replication programme's (contribution.md, section 3).
- **Kept** with what's carried, wherever that is: in a snapshot, on a device (app/save.js), in a
  character's file, by a world server with the hero, and brought by one who joins (only `true`
  is a mark). `SNAPSHOT_VERSION` and `SAVE_VERSION` stayed as they were: the mark is a field of a
  stack kept only where it's set, and absent (all that's kept before it) it means what it always
  did, not junk, so there's nothing for a step to fill in; an older game reading a newer save
  drops the marks and nothing else.

### Crafting (core/crafting.js, recipes.js, materials.js; core/host.js #craft, #salvage, #salvageJunk; app/pack.js, app/craftinfo.js)

Every piece of gear can be made at a crafter's, of what the wild leaves and what the crafters
sell: docs/CRAFTING.md has the whole of it (the ingredients, the recipes, the powers, the
crafters, the prices). What the player sees:

- **The Craft tab.** At every crafter's (core/recipes.js `CRAFTERS`: a blacksmith, a swordsmith,
  an armorer, an occult scriptorium, the three masters, and the four new crafters as they come),
  the trading panel has a third tab beside Buy and Sell. It lists everything the crafter makes
  (`recipesAt`; in a capital, every crafter to the legendary, by the same rule the host makes it
  by: crafting.js `inCapital`), each piece under where it goes (Weapons, The other hand, Head,
  Body, Forearms and hands, Waist, Legs and feet, Back, Jewellery: app/craftinfo.js `craftList`),
  with what it takes ("A metal, a leather, and an essence if you like") and each main material it's
  made in, the commonest first, in its make's colour. What the pack's short of is greyed, struck
  through and said ("Gold Sword: you haven't Gold ingot (0 of 1)"), never hidden: the owner's
  choice, as Monster Hunter greys what can't be made yet.
- **A piece chosen** shows its three slots (`slotsOf`): its main material, its second and an
  essence, each slot's choices what the pack carries of its kind (never the stash's), each in its
  make's colour with how many are carried of how many it takes, and None for the essence. It's
  filled first with the commonest second carried that keeps the piece as fine as its main material
  can make it, and no essence (`usingFirst`). A main material finer than the crafter works is shown
  but not to be had ("master's"). Under each slot, the chosen ingredient's card, a tap away.
- **What it'll be**, before it's made (`previewInfo`, of core/crafting.js `previewOf`: what the host
  makes it by): its name in its make's colour ("Steel Demon Sword", "One-handed weapon · Fine"),
  its level (the player's might's), its blows, a legendary weapon's effect, a wand's spell power
  and a shield's block (each rolled as it's made), its own armour and bonus, and each power its
  ingredients bring with the range it'll come out in and which of them brings it ("+8–18% of each
  blow's harm again as fire, setting the foe struck burning as often (Demon's horn)"); then the
  fee and the gold they have, what its ingredients are worth, and what the pack's short of.
- **Craft** makes it at once (the host's `craft`, with the fee shown: refused if it's changed),
  the piece in the pack, its powers rolled in the ranges shown, shown in the panel as it came out
  ("Made, and in your pack"), and said: "Made for you: Steel Demon Sword, for 45 gold. It's in
  your pack.", the anvil rung and the work quenched (`anvil`, `hiss`). Refused (short of the gold,
  the ingredients gone meanwhile...), why's said in the panel under it, as the stash's refusals
  are, the coins dropped (`buyDenied`).
- **Breaking down**, on the Sell tab at a crafter's: a piece it breaks down (`salvagesAt`: what it
  makes, no finer than it works, never what's bound) says in its card what it gives back
  ("Broken down here: a steel ingot back."), and **Break down** asks in the panel first ("Break
  down Fine sword? You'd get back a steel ingot. Broken down, it's gone for good.": Break down, or
  Not now; of a stack, how many first). **Break down all junk**, under Sell all junk, does all the
  junk that crafter breaks down at once, asked once with what comes back and what stays junk.
  Said ("You break down your junk, 3 things: back come 4 iron ingots."), a hammer's crush heard
  (`crush`).
- **An ingredient's card** (`ingredientInfo`), tapped in the pack, held (or right-clicked) at a
  crafter's or opened under a slot, or tapped in the bestiary: its name in its make's colour, what
  kind of ingredient it is ("Ingredient: a leather · Fine"), what it is, its power in a weapon, a
  wand or grimoire, and worn, as strong as it comes on a piece of the player's level, what it goes
  into (the pieces it's the main material or the second of; an essence, anything), and where it
  comes from: the crafters that sell it, the creatures that leave it (by name once they're in the
  bestiary, "Left by something in the woods..." till then), and broken-down gear; a creature's
  part, what the guild pays.
- **The keys and a controller**, as at the stash: Enter (Cross) chooses a material and crafts, its
  Craft in focus once a piece is chosen; Escape (Circle) puts away what's open, then goes back
  from a piece to the list, then shuts the panel; L1 and R1 turn Buy, Sell and Craft; Square on a
  material shows its card. On a phone, upright or on its side, it all fits the panel, scrolled.
- **Opened on its Craft tab** by a crafter's keeper's "What can you make?" once the talk's over
  (core/dialogue.js `commissionOf`), or by the game's `openCrafting(keeper)`.
- **The new blows seen**: a crafted weapon's fire, frost and the rest after the blow they ride on
  (`ON_BLOW`) show a little of their element where it landed (the burn's flames and embers, frost,
  a legendary weapon's sparks, venom's bubbles, acid, a blessing's gold, a curse's shadows:
  app/game.js `BLOW_LOOKS`), and their number in their element's colour, smaller than the blow's;
  no flinch or wound of their own. Each grows the skill the blow it rides on grows: a bow's shot's,
  Marksman; any other's, Blade (host.js `#learn`).

### Sound (audio/)

The effects and the town's sounds are made in code as the game starts, the footsteps and the
weapons', armour's and bodies' sounds are recorded, and the music is played on recordings of real
instruments. Every one of them can be
heard outside the game in the **sound studio** (`sound-studio.html`, `js/lab/sound-studio.js`):
each sound described (`catalog.js`: what it is and when the game plays it) with where it comes
from, played as the game plays it (through `sound.js`, at the game's levels, from as far off as
asked), each recording and each made variant on its own, the wind, and the music in each place. `dsp.js` has the building blocks for the made ones: noise,
filters (biquads, sweeping for swings), envelopes, tones, and a plucked string (Karplus-Strong,
tuned between samples with an all-pass filter so it's in tune at any pitch). `sound.js` plays
it all with the Web Audio API, in three **buses**, each with its own volume (the sliders in Game
options, heard on a curve, `volume ** 2`, as ears hear loudness: halfway is 12 dB down),
turned on or off together by the Sound switch. The mix is turned down about 10 dB, gently
compressed, and limited just under full scale, so a busy fight turned up can't clip:

| Bus | What | To start with |
| --- | --- | --- |
| Effects | Blows, spells, footsteps, cues | 50% |
| Environment | The ambience: the wind, water, birds and beasts, a town's bustle, a room's hush; the tavern's hearth | 40% |
| Music | The town's score, or the tavern's jig | 35% |

The defaults are set for a phone at about 40% volume (a player's own setting): blows and spells
reach about −31 to −37 dBFS at their loudest, footsteps about −56, and the music averages about
−42, a little under the blows. Each slider has 9 to 18 dB of room to turn up. Settings saved on
the earlier, louder scale (`volumeScale` other than 2) have their volumes forgotten, for these.

**Effects** (`synth.js`), each in a few variants so repeats don't sound the same (never the same
variant twice running), and each made about as loud as the others (by its loudest 30 ms), then
played at its own volume:

- **Swings** for each melee attack, timed so they're loudest as the blow lands; **launches** for
  arrows, bolts and fireballs; a **hit** for each reaction (a blade's ring for slashes, a knock
  for the staff, a heavy thump for the hammer, a thunk for arrows, a zap for arcane bolts, a
  roar for fire, a meaty thud for punches); a body **falling** as it hits the ground.
- **Recorded weapons, armour and bodies** (`client/sounds`, made by `npm run build:sounds` from
  the recipes in `scripts/sounds/weapons.js`): real recordings, all CC0, played instead of the
  made swings, hits, draws and falls once they're in (for the made ones' places, from the start;
  those with none made, `RECORDED_ONLY`, a made one in their place till then, or nothing):
  - **Swings**: one sabre's cuts for the sword, the cleaver (broader) and the hammer (flat, low;
    the greatsword's and battle axe's too);
    a bamboo staff; a sleeve's whoosh for a punch, a fighter's swish for a kick; a bamboo stick
    flicked for a wand. Each recording's loudest moment is known (`peak`), so it's timed to land
    with the blow.
  - **The bow**: an arrow drawn from a leather quiver as the shot starts, the longbow's string
    drawn back, and its thrum as it's loosed.
  - **Hits**: wet slaps for a blade's bite (a sword's brighter, a cleaver's deeper), a wooden
    staff's crack, a deep thud for the hammer, a denser one made in code for the mace with a dull
    clank of its flanges over it (`bludgeon`), fists on a bag, a boot's thud, an arrow into a
    target. A blow caught on a shield knocks on its boards, but a blade's rings on its iron
    (`clash`).
  - **Armour** (`ARMOUR`, by what's worn over the chest: `game.js` armourOf): under a weapon's
    or a fist's blow (not a spell's), mail jangles, plate clanks, leather slaps. With each step,
    a little under the footstep, mail's rings shift and plate knocks; leather swishes running.
  - **Drawing and putting away**: a sword drawn from a leather sheath as it really is, a quiet
    scrape (no film's ring); a strap's creak and a wooden knock for a staff, hammer, cleaver,
    bow or wand; a shield's strap and boards as it's slung; a heavy book for a grimoire; leather
    creaking as fists close.
  - **Falls**: a body hitting the floor from its first heavy contact; mail rattling after it for
    anyone in mail or plate; and an armed body's weapon clattering down just after.
- **Spells** (`sound.js` spellSounds, cast, landed, carried; `game.js` on each cast, landing and
  carrying-off): recorded (`scripts/sounds/spells.js`, all CC0 or public domain), real things
  standing in for magic. Each school keeps its sound up its tiers, growing longer, denser and
  lower rather than louder: **Low** (tiers 1–2), **Mid** (3–5), **High** (6–7; healing's fifth):
  - **A cast** swells from the first moment to its release, loudest as it's let go (each
    recording's `peak`); one cast quicker than its sound swells starts part way in. Fire's a
    match's flare to a wildfire's roar; earth's a slab grinding to a rockfall; air's a gust,
    then a Tesla coil's sizzle and sparks; water's bubbling, then boiling and ice; healing's a
    singing bowl under rising chimes. Stun, Hold and the other spells cast at an enemy have the
    arcane bolt's whoosh and bowed cymbal; a tome's spell on a friend or oneself, healing's swell.
  - **A missile** flies the last of the cast, loudest halfway: Burn's, Fireball's and
    Burstflame's fire, Stone Crush's stone, Blister's and Waterbolt's water, Poison's bolt.
  - **A landing** starts at once: a fire catching to a great burst; a rock's knock to a boulder
    and a rockfall over the ground's rumble; a cutting gust, then lightning's crack and thunder;
    a splash, steam, ice cracking, a mud pot festering; healing's chimes, a chord, a tubular
    bell. Shockbolt has its own (a spark's crack and a coil's buzz). A spell's blow is heard as
    it lands, not as the blow it feels like (no armour under it); the fire it leaves on the
    ground, and a spell turned back by Reflect, sound as they always have.
  - **The tome spells** as they land: strength given (Embolden, Swole, Surge, Dodge, Levitate:
    chimes sweeping up to a glockenspiel's note), a ward raised (the Resist spells, Reflect,
    Inertial Barrier: a rubbed wine glass), a cure (and Pacify: a singing bowl struck softly), a
    hex (Poison, Vampirism: whispering over bowed metal), Fear, a creature summoned (Summon,
    Attraction, Zombify), Polymorph's flexatone warble, Light's flare and note.
  - **Carried off by magic** (Teleport, Word of Recall, Wizard's Walk, a summons, a Scroll of
    Safety): gone with a bottle's uncorking pop where they were, come with one where they arrive
    (the player's own heard wherever they go); Invisibility, a hushed going.
  - **A Scroll of Safety**'s circle: a cymbal rolled up to a crescendo, loudest as they're
    carried off. **A spell broken off** before it's let go (stunned, knocked down) is cut short
    and fizzles (a match that won't catch); a Scroll of Safety with nowhere to take them too.
  - **The stun's** zap and warble are kept, made, as a stun lands.
  - **Downloaded only once wanted** (recorded.js `ON_DEMAND`, about 1 MB in all, 24 MB
    decoded): the player's own spells' as they come to know them (and a broken-off spell's,
    the Scroll of Safety's and carrying-off's from the start); anyone else's the first time it's
    heard, what's made playing in its place till then (the made bolt, fireball, heal...), or
    nothing.
- **The wild's creatures** (`sound.js` CREATURE_VOICES, voice; `game.js` #calling, #aloft and on
  each attack, blow and death): recorded (`scripts/sounds/creatures.js`, all CC0 or public
  domain), real animals where there are any (the National Park Service's wolves, grizzlies and
  bison; a pet rat, a cobra, wild boars, an alligator, a frog), the nearest real thing for the
  rest (a hissing cockroach for a spider, a tree creaking for a treant, a lion, a bison and an
  alligator slowed for a drake, men's voices for goblins and trolls, whispers and moans for the
  dead). Each creature has its family's (21 families), played slower and lower for a bigger one
  of the family and higher for a smaller (a dire wolf a wolf's at 0.85, a wyvern a drake's at
  1.15):
  - **A call** as it sets on someone (no sooner than 8 s after its last), and now and then as it
    goes about its business (every 25 to 70 s, never two creatures' within 5 s), heard to 50 m.
    A drake or a wyvern in the sky calls now and then too.
  - **An attack**, loudest as its blow lands: a beast's every blow, a people-shaped one's (a
    bandit, a goblin, a troll) about half of them, 0.9 s apart at least.
  - **Hurt**, no oftener than every 0.7 s; struck dead, its death instead.
  - **Dying**, and falling: a body's thud for its size (a rat's light, a bear's or a drake's
    heavy), none for a slime, a ghost or the bats (a skeleton's bones and a treant's crash are in
    their deaths); the people-shaped as a person falls.
  - **Wings**: a drake's and a wyvern's beating in the air when they beat hard (heard to 45 m),
    and flaring as one comes down to land; the bats fluttering under their voice. **A drake's
    fire** is its own (a fire whooshing up), and **a magma slime** sizzles under its voice.
  - **A woman** among the bandits and cultists is silent: no woman's voice is recorded yet.
  - **Downloaded only once wanted**, as a creature's drawn (about 2.5 MB in all; a family's
    about 100 to 200 KB). **Out of breath**: the player panting, recorded too.
- **Footsteps**, as each foot lands (the walker says when), on what it lands on (`footing.js`):
  - **Laid ground** as it's laid: wooden boards (floors, a bridge's deck), stone (cobbles, flags);
    a road's packed dirt, and ploughed soil's.
  - **Out in the world, the land's own** (its biome): sand on a beach, snow in the snow and the
    tundra, scree on mountains, badlands and the volcano's ash, mud in the marsh, leaf litter in
    the woods, grass everywhere else. Up high, scree from 175 m and snow from 225 m, whatever the
    land. A road in sand, snow or scree is as loose as the land; ploughed soil in the marsh is mud.
  - **Through water**, splashing, where it's waded.
  - **Recorded** (`client/sounds`, listed in `recorded.js`, made by `npm run build:sounds`): four to
    six footfalls on each footing, cut from recordings by one recordist, Nox_Sound on Freesound
    (CC0), so every footing sounds like the same walker. Soft-soled boots, close and dry: a dull
    thud and the ground's own sound, no heel's click (medieval shoes were flat). They're
    downloaded with the music's recordings (about 215 KB in all), made about −20 dBFS loud (their
    sharp starts are far louder than the rest of them) and played up to match the made sounds'
    loudness, and they're played instead of synth.js's made footsteps once decoded; until then,
    or if they can't be downloaded, the made ones play. The made ones are leather-soled, a dull
    pat with the ground's own sound (a stone's knock and grit, a board's hollow ring, snow's
    squeaky crunch, scree's rattle, mud's slap and suck, leaves' crackle), with their weight in
    the harmonics a phone's speaker plays.
  - Barely heard, and never in the way (`FOOTSTEPS`): well under the blows and the world round
    them (a walk's about a fourteenth of a slash, a run's about a ninth), a little louder and
    brighter running, each step a little louder or softer than the last, and heard only within
    15 metres (a blow's heard to 34), so a busy street doesn't patter.
  - **Creatures** (`GAITS`, by their bodies: `beast.js`): as heavy as they're big (their height,
    over a person's or, on all fours, over 1.2 m), louder and lower the bigger. A big stride's a
    walk at a pace a small one runs at. Beasts on all fours step softer, on paws. A spider's legs
    skitter, a slime squelches, a serpent slithers and a frog's webbed feet slap, whatever's under
    them. Nothing's heard of what floats or flies in a swarm, of a drake in the air or of anyone
    Levitating.
  - **Stairs**: four treads on the stairs' boards or stone as anyone goes up or down them, on the
    player's floor (coming up, louder; going away, quieter); on wooden stairs, a recording of old
    treads creaking under them (`stairs`, played 1.4 times as quick).
- **A door**, recorded, when anyone goes through one on the player's side of it (so the orc
  following them in is heard): each building's own (`ambience.js` `doorOf`). An old wooden door's
  creak and shutting into a house, a tavern, a smithy, a guild or a shop; a heavy one into a keep, a
  temple, a town hall or a watchtower; an iron gate into a ruined keep; a trapdoor down into a
  crypt; none into a cave or the lair, open to the air.
- **Cues** and the interface, and the player's things in their hands: see below.

They're heard from where they happen: full volume within 4 metres of the player, fading to
nothing at 34, and panned left or right; at most 24 at once.

**The player's things, the interface and the cues** (`scripts/sounds/items.js`, `audio/handling.js`):
recorded (all CC0: Freesound's, OpenGameArt's packs, Kenney's, and the Versilian Community Sample
Library's chimes, harp, glockenspiel and hand bells, the cues in the music's D Dorian), each as
soft as a light hand on it ("audible, but barely and not distracting"): the interface's 0.15 to
0.25, the things in hand 0.25 to 0.35, the cues 0.35 to 0.4, all under any blow.

- **Coins and trade**: a purse of coins for gold off a foe, bought or sold at a shop, paid for in
  talk (ale, a meal, a room, a blessing) or for a hire; coins scooped up taking a sack or a chest's
  share; a trade with another player done (coins and a chime); a pouch dropped on a table for
  anything refused for want of gold.
- **In hand**: picked up (leather creaking), dropped (a bag's thud), thrown away (a knife's thud
  on a carpet), each from the host's events (`picked`, `dropped`, `discarded`; taken back with
  Undo). A piece put on or taken off is heard by what it's made of (`handling.js` `wearSound`):
  cloth, leather, mail or plate, a people's hauberk as its livery has it (an orc's a breastplate,
  a lizard's a gambeson), a shield slung, a weapon taken up, a ring's or an amulet's chink.
  Something used (`useSound`): a draught drunk (a vial's pop and two gulps), food eaten, a
  bandage wound on, a salve's pot opened, a scroll unrolled, a tome opened. The spellbook and the
  journal opened as a book; the pack's strap unbuckled and buckled, its pages and tabs turned; the
  world map unfolded. A cleared place's chest: its lock turned and its lid lifted, shut once its
  share's all taken. A request taken, and signing up at a guild, written with a quill.
- **The interface**: the action wheel's soft wooden tok opening and turning, a fuller tick as an
  action's chosen on it; an Action Bar action's quick rattle; a card slid over felt as a talk begins, a
  tiny tick for each reply; two dull knocks for anything refused, a key's click for a target.
- **Cues**: two chimes on D for a foe slain (one the player or a follower felled, or one the
  player fought in the last 30 s; not the folk and soldiers' own fights), three falling for the
  player or a follower fallen, a rising fifth for waking (and a spell learnt, a place cleared,
  another player asking to trade or summoning); a harp's run for a new rank (a skill's, among the
  player's people, in the guilds), a school's next tier or a spell grown; a harp and chimes for a
  request done; a small hand bell for news of the war near (a fortification razed or fallen, an
  envoy arrived or struck down, a convoy fallen on, a supply wagon taken, a seat's ruler making
  their last stand) and, from a Knight up, their people's army's supplies not getting through; a
  glockenspiel's note for a pin set; and out of breath.
- **When they're downloaded**: the interface's, the cues' and the coins' with the rest at the
  start (54 files, 226 KB); the things in hand's (`sound.js` `ITEM_SOUNDS`) wanted once the game
  starts, after what's heard first. Till a recording's in, the made sound nearest it stands in (a
  chime for a new rank, coins for a trade done, the made wheel for a choice on it); the recorded
  wheel, target, refusal and slain cue a little softer than the made ones were.

**The environment** (`ambience.js`, `sound.js` setAmbience): recorded beds looped round and
round, and calls now and then, each as where the player is makes them (all CC0 or public domain,
from Freesound, the National Park Service's and the Versilian Community Sample Library's;
`scripts/sounds/ambience.js`, each recording's page in the sound studio).

- **What's round the player** (`app/surroundings.js`, worked out every half second out of doors):
  the land underfoot and whether it's high (the mountains, the snow, the tundra, or above 175 m);
  how far a stream, a river, a waterfall's lip, the sea and a lake are; how much of round about is
  a settlement's (here and 22 m off all round); how far its market and its smithy are; how far a
  camp fire, and a brazier while it's lit. Indoors, how far the hearth is (in a hell, its heart,
  and where its Hellforge is). And the time of day.
- **Beds**, out of doors:
  - the wind: over open land, dry grass rustling (`windOpen`); in the woods, gusts through the
    trees (`windForest`); up high, wind singing over a mountain (`windHigh`); half as loud in a
    town. The made wind (a ten-second loop without a seam) blows until a recorded one's in;
  - water near, louder nearer: a stream (35 m), a river (60 m), a waterfall (90 m), the sea's
    surf (120 m), a lake lapping (45 m);
  - crickets after dark, rising as the light goes (not on the snow, the mountains or the sea;
    quieter in a town), and frogs in the marsh and round a lake;
  - a town's bustle (quieter at night), its market's by day within 45 m of its middle;
  - a camp fire's crackle within 16 m, a lit brazier's roar within 10 m.
- **Beds indoors** (`INDOORS`): a taproom's crowd and its hearth (louder nearer), the crowd
  quieter upstairs and in an adventurers' guild; a smithy's forge; a temple's hush, quieter in a
  town hall and quieter still in a shop (papers rustling in both); a crypt's still air (with drips; quieter in a keep, with a brazier in a castle's
  undercroft); a cave's drips; the drake's lair's belching spring; wind through a ruined keep and
  a watchtower; an ants' nest's close, still earth (the crypt's still air, a little of the cave's
  drips: its own place, `nest`, a dungeon theme's `sound`); a hell's realms, each its own place,
  with its drone (docs/DUNGEONS.md *The sound of hell*).
- **Beds made in code** (synth.js `BEDS`, beside the recorded ones in setAmbience's `beds`): a
  hell's drone and the Halls of Bone's heart, each a loop without a seam (8 and 4.8 seconds),
  made in a worker once it's first wanted (not at the start: the drone is a third of a second's
  work), looped whole as the made wind is, and let go of a minute after it's last heard.
- **A bed played slower and lower** (setAmbience's `rates`, a place's in `INDOORS`): a made bed
  slides to its new rate over 2 seconds (a hell's drone, lower each realm down); a recorded one
  takes it from its next copy, its loop and crossfade the longer for it.
- **Calls** (`CALLS`), each from somewhere round the player (or a tree near, or its smithy):
  birdsong by day (every 4 to 14 seconds; more in the woods, fewer in a town or on dry land, none
  up high), the dawn chorus from first light to five minutes after sunrise, crows over open land,
  gulls by the sea, an owl at night, a tree creaking in the woods; in a town, dogs (fewer at
  night), hens and horses, the cock crowing at dawn (on a farm too); cattle and sheep on farmland
  and meadow; the smith's hammer from the smithy by day, through a low-pass filter as from off.
  A made bird's chirp sings in a recorded bird's place till it's in. In an ants' nest, something
  chittering far off in its tunnels (every 10 to 28 seconds, 16 to 32 m off): a giant ant's or a
  spider's call slowed (a call's `pitch`, 0.72) and muffled through the earth (1 kHz). In a hell,
  lava hissing close by, the dead groaning and wailing far off through the rock, and the
  Hellforge's hammer from the forge.
- **A murmur** (setAmbience's `murmur`, `MURMUR`): in an ants' nest, its colony heard at work in
  the earth round about: a made sound (synth.js `colonyRustle`: a patter of tiny clicks, 900 a
  second at 1.3 kHz, over a low rumble, swelling and dying away in under two seconds) played over
  and over from 4 to 13 m round the player, every 0.8 to 1.5 seconds, each overlapping the last,
  muffled (2.6 kHz). Made, not recorded: there's nothing to download.
- **Soil trickling** in an ants' nest is heard where it falls as it starts (synth.js
  `soilTrickle`: a dry patter of grains over a soft sandy hiss, a clod or two among them; heard
  up to 16 m off: app/game.js, world/trickles.js `started`).
- **A church's bell** in a town at the hours of prayer (6, 9, 12, 15 and 18 o'clock: `TOLLS`),
  three strokes 2.4 seconds apart, from 60 to 120 m off.
- **Leaves** rustle in a tree within 22 metres (every 2.5 to 7 seconds), from where the tree is;
  in the taproom the hearth's fire crackles too (a few pops, every 0.2 to 0.9 seconds, from the
  hearth).
- **Looping**: each bed's file is its loop and a crossfade longer (`recorded.js` `loop`:
  [length, crossfade], 11 to 37 seconds and 1 to 3; at 48 kb/s). A copy is set going a moment
  before the last one's loop ends, fading in over the crossfade (sine) as the last fades out
  (cosine): together as loud as either, the way two unrelated sounds add, so there's no seam and
  no dip. The loops' lengths were chosen with no common factor, so beds heard together line up
  again only after minutes.
- **Loudness**: a bed's recorded at about −30 dBFS over its length, so at 1 it's as loud as the
  made wind was. Changing place, each bed fades to its new loudness over 2 seconds.
- **Downloaded where it's heard**: every bed and call is on demand (`want`), asked for as the
  player comes where it's heard. A bed is big decoded (a 37-second loop is about 8 MB), so one
  silent for a minute is let go of, decoded again from its MP3 (kept) if it's heard again; and
  all of them are kept to a budget with the rest (below). The rain and the thunder are in the
  sound studio only, as there's no weather yet.

**Music.** A score (`score.js`) in the style of the 1985 *Bard's Tale*: the old games' bard songs
were short, looping, old-world tunes, played on the Commodore 64's sound chip and the Apple II's
speaker. This one is original, and played on recordings of real, old instruments
(`instruments.js`), from the Versilian Community Sample Library (VCSL, CC0: public domain):

| Instrument | Plays | Recording |
| --- | --- | --- |
| Alto recorder | the tune, harmony, long notes | Baroque Alto Recorder, sustained |
| Ocarina (a small, round clay flute) | the tune, softly | sustained, with a gentle vibrato |
| Folk harp | arpeggios, the quiet verse's tune | Folk Harp, medium |
| Strumstick (a small plucked folk instrument, for a lute) | strummed chords | fingered, medium |
| Harpsichord | the bridge's arpeggios | Flemish harpsichord, 8' |
| Renaissance chamber organ | the bass, and chords above it | 8' stop |
| Hand chimes | a few notes over the choruses | Hand Chimes |
| Frame drum, tambourine | the beat | a large and a small hand drum's hits; a tambourine's |

Each pitched instrument was recorded every few semitones; a note plays the nearest recording,
a little faster or slower (never more than 2 semitones, but for the ocarina's three lowest
notes, below the library's lowest). Recorder, ocarina and organ notes sound for as long as the
note lasts, then fade; plucked and struck ones ring on.

**The tavern's music** (`tavern.js`) is a jig, lively, led by a lute: there's no recording of a
real lute under a free licence to be had, so it's played on the nearest, a classical guitar's
nylon strings (FreePats' Spanish classical guitar, CC0), with lute-like double stops (a second
voice a third below the tune's longer notes), and its quick notes stopped a third of a second
after they end, as a finger on the string would. In 6/8 at 108 dotted crotchets a minute, in D
Mixolydian (D major with a C natural, as old dance tunes often are), with a third strain in B
minor; like a dance tune, each strain is eight bars, played twice; about a minute and a half:

| Section | Bars | Tune | With |
| --- | --- | --- | --- |
| Intro | 4 | | the lute strumming, the drum and tambourine lightly |
| A, A again | 8, 8 | the lute; the recorder a third below the second time | the lute's bass and chords (a bass note on each beat, the chord between), the drums |
| B, B again | 8, 8 | the lute; then the recorder, the lute an octave below | long recorder notes, the drums, with a fill |
| C, C again | 8, 8 | the lute, in B minor; then the recorder, the lute a third below | the drums |
| A on the lute | 8 | the lute alone, over a bass note a bar | |
| Break | 4 | | the lute strumming, the drums, with fills |
| Last A, last B | 8, 8 | the lute with the recorder | the drums, with fills |
| Outro | 4 | the lute | ending on A, to lead back to D |

The drums play a jig's beat (the frame drum low on each beat and high on its last quaver, the
tambourine on the off-beats), and each beat's first quaver is leant on. It's about as loud as the
town's score.

**A fight's music** (`battle.js`) is martial and driving, but played by the town's band with what
an army brings, from the VCSL and from Versilian Studios' VS Chamber Orchestra: Community Edition
(VSCO 2 CE, CC0), all of it played softly, so none of it's harsh:

| Instrument | Plays | Recording |
| --- | --- | --- |
| French horns | the theme, the calls, chords under the second tune | VSCO 2 CE's F horn, sustained, medium |
| Cellos | a galloping figure under everything, in quick quavers | VSCO 2 CE's cello section, spiccato |
| Timpani | each chord's root on the beat, a flourish every eighth bar | VCSL's Timpani 2, tuned to each note |
| Bass drum, field drum | the march (the bass drum on the strong beats, the field drum softly on the others, its quavers leading into each eight bars) | VCSL's Bass Drum 1; its rope-tensioned snare drum, struck softly on its head, the snares on |
| The town's band | the theme up high (recorder and ocarina), the second tune (recorder), harp, strumstick, organ, chimes, frame drum, tambourine | as the town's |

D minor (D Aeolian, its A chords major so they lead home), 4/4 at 132 beats a minute, 46 bars,
about a minute and a half: the cellos galloping alone (2 bars), the horns' theme over them (8:
the tonic struck twice and a leap to the fifth, answered, climbing to F and back to A), the theme
two octaves up on recorder and ocarina over the horns (8), a second tune towards F major on the
recorder (8), the drums alone under the horns' calls (8), everyone (8), and the turn (4), ending
on A, to lead back into the cellos' D minor: its notes run right up to the loop, so there's no
gap there.

**Each people's music** (`elves.js`, `dark-elves.js`, `cat-folk.js`, `lizard-folk.js`,
`orcs.js`, written out with `writing.js`) is heard in their own lands, and through their
buildings' walls (where a place has no music of its own); the humans' is the town's.
Each is in the town's old-world, modal idiom, and played softly on recordings from the VCSL and VSCO
2 CE:

| People | Mood | Mode, metre | Played on |
| --- | --- | --- | --- |
| Elves | woodsy and calm, no drums | F Lydian, 6/8 at 56, 2 min | a flute's tune over a folk harp rippling, a recorder answering, a section of violins holding the chords, hand chimes now and then |
| Dark elves | shadowy and unsettling | E Phrygian (the F over the drone's E unsettles), 4/4 at 60, 2 min | a pipe organ's low drone on E that never moves, tubular bells tolling far off, a flute low and breathy, cellos, a bowed vibraphone's glassy held notes, a harp's slow broken chords |
| Cat folk | warm and sunlit | G major, their tunes on its five notes, 4/4 at 104, 2 min | a kalimba rippling over its own low tines, an ocarina and a balafon (soft mallets) trading tunes, bongos, a conga, a small shaker |
| Lizard folk | humid and hypnotic | A Dorian, 4/4 at 88, 2 min | a marimba's figure going round and round, the same each bar but for its chord, over a pipe organ's drone on A; a slit drum and a shaker; a flute's long notes over it, the cellos taking up its tune |
| Orcs | forward and assertive | G minor, 4/4 at 100, 1½ min | war drums stamping (a bass drum, tenor drums, the timpani), cellos driving in quick short notes, the tune on French horns with tenor trombones an octave under them, the brass calling and the drums answering in the middle |

**Each kind of dungeon's music** (`caves.js`, `crypts.js`, `nest.js`, `lair.js`, `ruins.js`,
`hell.js`) is heard down in it, in place of the land's, a little under it (80%):

| Where | Mood | Mode, metre | Played on |
| --- | --- | --- | --- |
| Caves, bandits' hideouts | dark, echoing, alone | A minor, 4/4 at 56, 2¼ min | cellos holding a low chord, a bowed vibraphone's cold notes, a kalimba and a marimba dropping notes like water from the roof (placed at random, seeded), a slit drum far off |
| Crypts, the ancient tombs | a requiem | D minor, 3/4 at 60, 1½ min | a slow chorale (a pipe organ's deep bass under the chamber organ's chords, a breath between them), tubular bells tolling, a flute's low lament |
| An ants' nest | skittering, tense | E Phrygian, 4/4 at 116, 1½ min | cellos plucked, creeping by half steps; a marimba ticking high up; a shaker and a slit drum; a vibraphone holding two notes a half step apart |
| The great lairs | vast, ominous | C minor, 4/4 at 66, 2 min | a bass drum beating slow and double like a great heart, a gong, French horns and trombones on a slow theme, the cellos taking it up, the timpani |
| Ruined keeps, broken towers | glory long gone | D minor, 3/4 at 72, 1¾ min | the town's ballad, its verse in D minor (its B naturals flattened), on the recorder and then the folk harp alone, the strings holding the chords |
| A hell's realms | forlorn, creepy, without hope | A minor, 4/4 at 50, 2½ min | no beat: an organ's soft chords over a bass that only ever falls by half steps, the cellos with it, two bells a tritone apart, a vibraphone's cold notes, a flute's sighs |

A hell's is played as much lower in each realm as its drone is (`hell.js` `shifts`, `sound.js`
PLACES `shift`): the Breach's as written, the Halls of Bone's a tone under it, the River of
Fire's two, the Pit's a fifth, always in tune with the drone. There's no fight's music in a
hell. Each score is written at its own overall level (`writing.js` `level`), so the quiet ones
come out about as loud as the rest.

Every score loops without a seam: each starts at once, plays right up to its end, and never goes
a bar without a new note (`test/music.test.js`).

**Where it's heard** (`setPlace`, told by the game whenever the player's map changes): each score
has its own track (its instruments' channels, into its own level and low-pass filter). Out of
doors and through the walls of a building (`setLand`, from the game's `#hearAround`), the music
is the land's: the score of the people whose lands they are (their territory as first claimed,
whoever holds it now: `overworld.homeAt`; `sound.js` `LANDS`), the town's in the humans'. Once
the player's been in another people's lands for two seconds (`LAND_HEARD`, so walking along a
border doesn't turn it back and forth; straight away as the game starts), their music fades over
in four (`LAND_FADE`), where it left off; in the wild between lands, and indoors, it stays as it
was. Going into
the tavern, the land's music fades out over 1.5 seconds as the tavern's fades in, from its start;
coming back out, the land's comes back where it left off. Upstairs, the tavern's music is heard
through the floor: at 40% of its level (about 8 dB down) and muffled (low-passed at 650 Hz),
changing over 0.8 s on the stairs. In a fight (`setBattle`, told by the game every frame:
`app/fight.js`), its music fades in over 1.2 seconds over whatever's heard, from its start (the
cellos), wherever the player is but a hell's realms, as loud and clear indoors as out. The player's
in one while anything alive and hostile to them is after them or striking them, or they're
striking at something hostile (or swung at what they're set on in the last 2.5 seconds); it's
done 2.5 seconds after the last moment of that, and then the fight's music fades out over 5.5
seconds as what was heard fades back, where it left off: about eight seconds after the fight's
over, it's back. If another fight starts while it's fading out, the fight's music comes back from
where it's got to rather than from its start. Whenever one score fades into another, the one
fading out plays on till it's silent.

`npm run build:music` (`scripts/build-music.js`) makes the recordings: for each instrument, it
reads the library's SFZ file (which recording is which note; VSCO 2 CE has none, its files named
for their notes, an octave under the usual names), picks recordings every 4 semitones
or so across the notes the music plays, and downloads them (kept in `.cache`; the guitar's are
FLAC, decoded with `@wasm-audio-decoders/flac`). Each is mixed to
mono, started where its note starts (never a "release" recording, the sound after a note
ends, which some instruments also have), fine-tuned (by the SFZ's tuning),
resampled to 32 kHz, cut to as long as the score needs (0.5 to 3.8 seconds, the held
instruments' long enough for the slow scores' longest notes, and each under 40 KB), faded out,
made about as loud as the others (by its loudest 50 ms in its first 0.6 seconds) and saved as an
80 kb/s MP3 named for what's in it: 152 recordings, about 3.4 megabytes in all, listed in
`samples.js`. Each score downloads only the recordings its own notes play (`instruments.js`
`scoreFiles`, as low as it's played anywhere): about 1.5 MB for the town's, the tavern's and a
fight's, then 130 to 680 KB for each other score's own. The softest takes are used (and one
of the pipe organ's, its low F sharp, all but silent, left out). (MP3 adds about 35 ms of silence at the start of each, the same for every one, so
the music is in time with itself.)

It's in D Dorian (D minor with a raised sixth, the old dances' mode), in 3/4 at 96 beats a
minute, 128 bars, four minutes long:

| Section | Bars | Tune | With |
| --- | --- | --- | --- |
| Intro | 8 | recorder fragment | harp, a low D on the organ |
| Verse | 16 | recorder | strumstick, organ bass, drum |
| Chorus | 16 | ocarina, recorder harmony in the second half | harp, organ, drum and tambourine |
| Verse | 16 | ocarina | long recorder notes under it, strumstick, organ bass, drum |
| Chorus | 16 | ocarina, recorder harmony | harp, organ, chimes, drum and tambourine |
| Bridge | 16 | recorder | harpsichord arpeggios, organ, drum and tambourine (to B flat and back) |
| Quiet verse | 16 | harp | organ, a few chimes |
| Last chorus | 16 | ocarina, recorder harmony | harp, strumstick, organ, chimes, drum and tambourine, with fills |
| Outro | 8 | recorder | harp fading, organ: ending on A, to lead back to D |

The accompaniment is written from each section's chords; the timing and loudness of every note
vary a little (seeded, so it's the same each time). `sound.js` plays it note by note, 1.2
seconds ahead (checked every 0.2 s), each instrument panned in its place in the band and through
a hall's reverb, and carries straight on round from the end to the beginning, so it loops
without a seam. It plays on every screen.

`worker.js` makes the sounds in a worker, so the page never waits (without module workers
they're made on the page, a few at a time): as the game starts, only those heard all the time,
the footsteps, the swings and the blows (`MADE_AHEAD`: about 5 MB, and the wind's 2), the most
needed first; each other one the first time it's wanted (`#make`), and played as soon as it's
made, each time it was wanted meanwhile (eight at most: `MADE_WAITING`), each if that's within a
quarter of a second of when it was to start (`MADE_LATE`: its delay on, or as its peak was timed;
in the worker, a few hundredths), not at all if later. An invasion's war horn is blown twice at
once, the second 2.2 seconds on: till 2026-10-28 only the last wanted was kept, and lateness
judged from when it was wanted, so the first raid's first blast was never heard. Some are made
before they're wanted (`makeAhead`), to be on time the first time: the player's own spells' as
they come to know them (`#wantSpells`: kept as long as the game goes on, while their recordings
aren't in: a prismatic blast takes 0.2 to 0.4 s to make, so the first one cast was heard late
or not at all),
and an invasion's horns, the raiders', the town's and the retreat, as it's told of (the raiders'
blown at once, both blasts heard once it's made, a few hundredths on; the town's answer, 4.6 s
on, and the rest, made by then). One made as it was wanted and not played for five minutes
(`MADE_KEPT`) is let go of, made again the next time it's wanted, but for those slow to make
(more than a tenth of a second's making: `MADE_QUICK`), and those kept. In Node on a desktop the
69 made as they're wanted take 2.75 seconds to make in all, 2 to 200 ms each (six more than a
tenth), and hold 26 MB, 22 of it in those quick to make again. All of them, 98 sounds in 247
variants at the browser's 48 kHz, were made at the start till 2026-10-27, 33 MB held from then on, an explosion's or a war
horn's as much as a footstep's; an iPhone's tab was let go holding 105 MB of sound (a player's
crash report). In headless Chromium on a phone's screen, standing in seed 2's start town, the
sound held 76 MB rather than 103. The sound studio makes every one at the start, to play any
asked for at once. Meanwhile the recordings of
the town's, the tavern's and a fight's music (`FIRST`) are downloaded, six at a time, in the
background (not on the loading screen: the game doesn't wait for them), kept by the service
worker, and decoded once sound starts; the music begins when the score it starts with has all of
its. Each other score's own recordings are downloaded the first time it's wanted, three at a
time (130 to 680 KB each, a hell's and the lizard folk's the most); till
they're in, what's heard plays on (as loud and as muffled as the new one would be there), then
fades over. Offline without them, it just doesn't play (or plays on without them). Browsers let a
page make sound only after a tap, click or key, so it starts on the first one (the start or end
of a touch, a click or a key: Safari on iPhones counts only the end of a touch, and wants
something played in it, so a moment of silence is). On an iPhone or iPad, Safari mutes a page's
Web Audio (which this is) while the ring switch is on silent. While the game
is paused, the music and the wind play on (the birds and leaves wait). Everything is silent
while the page is hidden, and off (suspended) when turned off in Game options; turned off from
the start, the browser's sound isn't started at all (taps don't start it), so it isn't kept
working on silence, until it's turned on. Nor is anything made, downloaded or decoded while it's
off: what the game asks for meanwhile (the sounds made and the first recordings downloaded as it
loads, `prepare`; a spell's or a creature's recordings, `want`; a sound made ahead, `makeAhead`)
is only noted (`held`), and begun when the switch is turned on. A player who never turns it on
keeps none of it: some 8 MB of made sounds and 4 MB of recordings as the game starts, a 2.3 MB
download, before this.

**Kept decoded to a budget** (`sound.js` `DECODED_BUDGET`). A recording's played from the
browser's decoded copy, 32-bit samples, 15 to 25 times its MP3: all the recorded sounds decoded
come to about 177 MB (their MP3s to about 10), a bed's 2 to 4 MB, and an iPhone's debug log saw
them climb from 63 to 120 MB before Safari closed the page. Each is decoded at the rate its
sound needs, where that's below the browser's own (`#decodeData`, `mp3Rate`; through an
`OfflineAudioContext` at that rate): the music's at the 32 kHz they were recorded at, a bed
at 24 kHz and any other recorded sound at 36 (`recorded.js` `RECORDED_RATES`), the browser's
being 48 kHz on an iPhone. A recorded sound's rate is lower than its MP3's own because the MP3
encoder cuts the top off what it's given: the beds' MP3s (48 kb/s, which the encoder makes 32
kHz) have nothing above 12 kHz, −104 dB of them in every one, and the rest (64 kb/s, 48 kHz)
nothing above 18 kHz, −71 dB at most. (32 kHz would do for most of those, but mail hits and
snakes' hisses have real sound between 16 and 17 kHz.) So each holds a quarter less decoded and
sounds the same; `npm run build:sounds` checks every sound it makes, or keeps, against its rate
and stops at one with more up there than goes unheard (`DECODED`, `UNHEARD`: −60 dB). The
music's notes are left at their own rate: some are bright to the top of it, and only two of the
152 have nothing at all above 8 kHz. Before 2026-11, each was decoded at its MP3's own rate (all
of them 236 MB, a bed 3 to 5); before 2026-10-25, at the browser's, 48 kHz on an iPhone, where
the 32 kHz ones held half as much again for nothing heard (everything's played at a rate of its
own anyway: a note at its pitch, a sound with its lilt, as the made sounds' 48 kHz are where the
browser's is 44.1): all the recorded sounds 276 MB, a bed 4.5 to 7.3, the music started with 27
MB rather than 18. An iPhone's tab let go holding 103 MB of sound; in headless Chromium (44.1
kHz) the sound held at the start came from 100 MB to 90. Where it can't be (no
`OfflineAudioContext`, or one that won't make or decode at that rate), it's decoded at the
browser's rate, as before.
So no more than 36 MB of them is kept decoded on a touch screen (48 MB while each held a third
more: the same sounds stay decoded), 96 MB anywhere else (less, a
phone short of memory: the memory guard's `squeeze`, *The memory guard* above). Past it,
as each sound's decoded, those played least lately (or decoded, not played since) are let go of
first (a bed by when its last copy was set going), never one sounding (a bed heard, or fading
out; a sound played and not done), one being decoded, or the one just decoded. Their MP3s are
kept (and counted in what the sounds hold), so one let go of is decoded again from it the next
time it's wanted, never downloaded again; meanwhile it plays as it did before it was first in:
its made sound, what stands in for it, or nothing. What's sounding at once can come to more
than the budget (a busy place's beds are 11 to 15 MB, the sounds downloaded at the start 16):
the rest are let go of once they're done. The music's recordings for the town's, the tavern's
and a fight's (about 18 MB decoded) are kept as they are; another score's own are let go of once
it's not been heard for a minute (`MUSIC_KEPT`), their MP3s kept, decoded again (never
downloaded again) if it's wanted again; and the sound studio keeps everything decoded. Travelling through sixteen places in
Chromium (the town by day and by night, the taproom, a smithy, the wilds' lands by day and by
night, a cave, a crypt, the lair, a temple, a ruin), with their creatures' voices and a few
spells, what was decoded climbed past 150 MB, and was still climbing; kept to the budget, it
stayed at 96 MB or under (48 with a touch screen's), with 8.5 MB of MP3s kept, and about 90
recordings decoded again over nine minutes (under 30 with a computer's budget).

The browser's sound can also stop on its own, and `sound.js` starts it again however it stops:

- **Suspended or interrupted** by the browser (a call, an alarm, a notification, another app's
  sound, the screen locking): asked to resume straight away, and when the page is shown or
  focused again (an interrupted one resumes when the interruption's over), and on the next tap,
  click or key suspended and then resumed, as Safari on iPhones won't resume an interrupted one
  otherwise (turning the sound off and on did the same).
- **Stuck**: Safari on iPhones can say it's playing with its clock standing still. A check every
  0.2 s notices the clock not moving for 1.5 s and starts it again the same way; if it's stuck
  again within 6 s, the browser's sound is made anew.
- **Closed**: made anew.

Made anew, it keeps every sample (the browser's copies work in the new one) and the music carries
on from the note it had got to. A note that can't be played is skipped rather than stopping the
rest, and the 24 effects allowed at once are counted by when each ends, so effects the browser
never says have ended can't use them up.

### The action wheel (app/wheel.js)

Press and hold (half a second, without moving: a long press is the same everywhere, on the world, an icon, the maps, the pack and the Action Bar, app/press.js `HOLD_MS`; a tap may move 12 pixels, `TAP_SLOP`) on the player or an enemy, and a see-through wheel
(SVG, 264 pixels across) opens with its middle right under where the finger went down, cut into
eight slices like a compass: N, NE, E, SE, S, SW, W and NW (`DIRECTIONS`). Keep holding and
flick: as soon as the finger is 30 pixels from where it went down, the slice it's in is tried,
lit gold if it's used; letting go before then does nothing. So the wheel's drawn round the
point it's flicked from, wherever on someone the finger landed (it opened round their middle
once, so the slice the finger seemed to go into wasn't always the one it did).

**Near the screen's edge** (`wheelPlace`, `flickReach`). Where it wouldn't all be on the screen
round the finger (on one of the party's icons down the left, say, a third of it was off the
screen, Wait here, Guard me and Dismiss with it), it's slid onto the screen, 6 pixels in from
the edge, the notch and the home bar, and, if that leaves the finger on its slices rather than
its hub, on further the way it slid, till the finger's 24 pixels clear of them; it grows out from
the finger as it opens. It's flicked from where the finger went down all the same, so W is still
a flick left: a puck in its hub (`ActionWheel.point`) goes the way the finger does, reaching the
hub's edge as the finger flicks into the slice past it. Opened by a mouse and slid so, its
slices are chosen by the pointer instead (`clickable`, `sliceAt`), as a wheel at the edge
couldn't be flicked into past it: the slice under it is lit, and chosen as the button's let go
of over it; let go of where it went down (or over S, turning it over, or over a slice refused),
the wheel stays open, its slices clicked, and a click anywhere else or Escape closes it, doing
nothing more (game.js `#letGoWheel`, `#lingerWheel`). And a flick toward the screen's edge needs
only as far as there's room for, 6 pixels short of it (no less than 12), where that's under the
30 pixels it is elsewhere. The pack's wheel for a thing does the same, held (app/pack.js).

**Two sides.** S (`FLIP`) turns the wheel over: flicked into, the wheel's other side (wheel two,
and from there back to wheel one) opens again under the finger, to flick from there (chosen by
a mouse's pointer, where it is). Its hub says which side it is. The other seven slices (`PLACES`) hold what the player's put there.

**What's on them.** The player has three wheels to set, each with two sides (`SETTABLE`):
- **Their own** (held on themselves): the heals and the spells cast on oneself or a friend
  (docs/MAGIC.md), things from the pack to use (a healing draught, a hot meal, an ale: `item:potion`...), each showing how many
  there are, and greyed out once none are left, a war cry and slipping away once learnt
  (docs/WAR.md *Abilities*), and the emotes (`emote:wave`...: *Emotes*, under *Characters in the
  world*).
- **An enemy's**: Attack (`attack`, at the top to start with: walking up to them, into reach of
  what's in hand, and fighting them, as a tap on them did before a tap set on them where the
  player stands: *Tapping*), the elements' spells, Stun, and once learnt Hold and the tomes'
  spells cast at enemies, a power strike and an aimed shot (a blow for another kind of weapon
  than the one in hand is greyed out), a taunt (docs/WAR.md *Abilities*), and what's thrown at
  them from the pack: a goblin bomb, and food for the wild's beasts, meat bait and a feed bag
  (`actionOf`: thrown to the one held on, docs/WILDS.md *Bait*). Wheels kept from before Attack
  was have it put at the top of their first side once (`WHEELS_VERSION` 2, `version`), what was
  there moved to the first empty slice; and from before Cover me was, it's put on their
  followers' other side once, at NE or the first empty slice (`WHEELS_VERSION` 3).
  The first time a player carries meat bait or a feed bag it's put on the first empty slice of an
  enemy's wheel of itself, and they're told where ("Meat bait is on an enemy's wheel one, at NE:
  hold on a beast and throw it to them."), unless it's on a wheel or the Action Bar already; only
  once for each (game.js `PLACED_OF_ITSELF`, kept with the wheels as `placed`), so one taken off
  stays off.
- **Their followers'** (`unit`: held on one of their own, an adventurer they've hired, a creature
  they've called or the dead they've raised, or on their icon down the left: *The party*; the
  user: "Introduce a configurable follower wheel that allows full configuration of commands,
  spells, and other actions that are unique to followers"): what to tell them (core/host.js
  `#orderUnit`, docs/WAR.md *Followers*), Attack my target (`unit:assist`, "My target" on its
  slice, to fit), Follow me, Wait here,
  Guard me, Fall back, Hold fire (`unit:stance`: At will instead, with its own icon, while
  they're holding fire), Cover me (`unit:cover`: a hired warrior taking the foes on them off
  them, a creature called roaring; docs/WAR.md *Followers*), their own ability (`unit:ability`: by its own name and icon on each,
  "Shield bash", "Burstflame", "Heal me"..., swept over while it cools down) and Dismiss; the
  heals, cures and wards to cast on them (a spell that can be cast on a friend, `forFriends`);
  and the draughts, meals and cures to give them (`give`: core/followers.js `givable`), each
  showing how many there are. What they're doing already is greyed (Follow me while following,
  Wait here while waiting, Guard me while guarding), and their ability for one with none. Wheels
  kept from before there was one start with it as a new character's does (`readWheels`).

A soldier of a people not friendly to the player's has a wheel of its own, with just Fight
(picking a fight with them), and no other side. Anyone else who isn't an enemy, held on, opens
the player's own wheel, only what can be cast on a friend lit.

A new character's wheels have Vigor at N on their own, Make camp at N on its other side with a
wave (NW), a bow (NE), a nod (W) and a cheer (E) round it, and Burn (N), Hurt (NE), Rumble (NW),
Blister (E) and Stun (W) on an enemy's (`WHEELS`: the elements' greyed until their tomes are
read, docs/MAGIC.md, and a flick at one says where the tome's sold); on their followers', Attack
my target (N), their ability (NE), Follow me (E), Fall back (SE), Dismiss (SW), Wait here (W)
and Guard me (NW), and on its other side Vigor (N), Cover me (NE), Hold fire (E) and a healing
draught (W);
everything else starts empty, until the player puts something there in **Game options, Action
Wheel and Bar, Action wheels** (app/wheelsetup.js). There, tabs choose whose wheel (Yourself, A
foe, Your followers) and which side;
the wheel's drawn as it opens in play, and tapping a slice lists what can go in it
(`assignable`): "Nothing", and what's been learnt and is carried, listed as the Action Bar
options list it (app/choices.js: below). Tapping S turns it over, as
flicking it does. What's on the wheels is kept with the character (save.js `pellagos.<id>.wheels`),
and read back safely (`readWheels`: only what goes on each wheel, in its seven slices). A skill
ranking up with an ability says to put it on a wheel.

### The Action Bar (app/quickbar.js)

In a fight, four slots (or six: below) rise from the bottom of the screen side by side
(`QuickBar`), sliding up in 0.28 s, and the player's name and the zoom buttons go up with them, 10 pixels above (the
HUD's `quick-up`). A fight is an enemy the player's set to fight (the one ringed), or anyone
hostile on their map set to fight them or striking at them (`#underAttack`); the slots stay up
3 s after the last of it (`QUICK_LINGER`), so they don't come and go between blows, and go down
at once if the player falls.

**Always show** (Game options, Action Wheel and Bar, Action Bar: the Always show switch under Six across,
`quickAlways`, off to start with, kept on this device as Six across is): the slots stay up out of
a fight too, so they (and their keys) can be used before one starts, for a buff, healing or Light
at night (app/game.js `quickAlways`, `#quickActions`). They still go down if the player falls.

**What's in them.** Each holds anything a wheel's slice can (a spell, a blow, a thing to use;
not Fight): Vigor, Stun, Burn and a healing draught to start with (`QUICK`), shown with its icon
and name, a count for a thing to use, and a line along its foot saying who it's used on (red,
the foe; green, the player). They're kept with the wheels (`pellagos.<id>.wheels`'s `quick`, read
back safely by `readWheels`: six, each something that can be one, or empty; a save from when there
were four has the last two empty).

**Two bars.** The Action Bar has two bars, Action Bar 1 (`quick`) and Action Bar 2 (`quickTwo`,
kept with the wheels as Action Bar 1 is and read back the same way: six empty slots to start
with, `QUICK_TWO`, and for a save from before there was a second). Both show four or six as Six
across says. The **Swap Bar** button at the bar's right end (`.quick-swap`, 40 pixels wide, a
column of the bar's grid after its slots: the bar's up to 600 pixels wide, or 680 six across)
swaps them, tapped or clicked, or the key left of 1 (`` ` `` on most keyboards: `event.code`
Backquote, so it's that key whatever's printed on it), while the bar's up (game.js `swapQuick`).
The button shows the action wheel's two arrows chasing each other round over the number of the
bar shown, lit gold while it's Action Bar 2 (`data-page`), and with a keyboard the `` ` `` in its
corner as a slot shows its number. It swaps as it's pressed, not waiting on a lift (a phone's Safari
can lose a finger's lift, as below). Swapped, the slots flip over to the other bar's one after
another, left to right (`turn`, `SWAP_FLIP`: each 0.18 s, 0.025 s after the one before, edge on
till its turn: what's in them is the other bar's by then), the button's arrows turn half round,
and the action wheel's wooden tok sounds. A slot still pressed is let go of as it swaps, so a
finger down on Action Bar 1's slot does nothing on Action Bar 2's. Everything below goes for the
bar shown: its keys (1 to 4, or 6), its taps, flicks and holds, what's greyed and cooling, and a
Prismatic chain's next spell ringed in it. The bar shown is kept as it is till it's swapped again,
so the next fight brings it up as the last ended (`quickPage`; not saved: a game begun again starts
on Action Bar 1). Bait carried for the first time isn't put on an enemy's wheel if it's on either
bar.

**Six across** (Game options, Action Wheel and Bar, Action Bar: the Six across switch, `quickSix`, off to start
with; `QUICK_SHOWN`): six slots instead of four, a little closer together, on a bar up to 640
pixels wide. Each slot is a size container (styles.css), so what's shown goes by how wide each
slot is, not by the device: up to 75 pixels wide, its name is 9 pixels high; up to 57 (a phone
held upright), its name's hidden and its icon is 30 pixels across. Held on its side, a phone's
slots are wide enough for their names again, the icon over the name to fit. With four, the
last two are kept but not shown, and their keys do nothing.

**Tapped** (or 1 to 4 on a keyboard, 1 to 6 six across), a slot's used at once, with no wheel to open:
- an attack, a hex or a blow (`offensive`: what goes only on an enemy's wheel) on the enemy the
  player's set to fight;
- anything else (healing, a ward, a draught, a spell that finds its own mark) on the player.

It's greyed while it can't be used as things are (`#quickRefusal`): not learnt (an element's
spell before its tome's read), none left to use, a blow for another kind of weapon or a spell
needing a wand or grimoire in hand, or an attack with no enemy set on (anyone can be after the
player without one being set on: the slots are up, and their attacks greyed). While it cools
down it's greyed over the share of its cooldown left, swept round from the top and back as it
passes, as a wheel's slice is (one spell's cooldown is all the spells', `#cooldowns`). Tapped
while it can't be used, it flashes red and says why ("Tap a foe first: that's used on them",
"You've none left", "Not ready yet"); an empty slot tapped opens its choices.

**Flicked** up or down (a finger moved 24 pixels, more up or down than across, `STRAY`: at
once, without waiting to be lifted), a school's spell turns to the next of its school (up) or
the last (down) that the player knows (`flicked`: Healing's Vigor, Mend Wounds, Detraumatize,
Renewal and Astral Heal, or an element's seven, `SCHOOLS`' tiers; a tier not yet known is
passed over). It's kept, as if chosen in the Action Bar options. The old spell rolls out the way it was
flicked and the new one in after it, like a slot machine's reel (`roll`: 0.16 s out, 0.2 s in,
overshooting a little and settling; blurred as they move), with the wheel's chosen sound. At
either end of its school, or for anything else (a hex, a blow, a thing to use, an empty slot),
the slot gives 9 pixels that way and springs back (`bounce`, 0.26 s), with a tap. Where only
icons are shown, the new spell's name is said a moment over its slot (`.quick-name`, 1.1 s).
Asked for less motion (`prefers-reduced-motion`), the spell's simply changed.

**A Prismatic chain** (MAGIC.md, "Prismatic Destruction"): while one of the player's is live, a
slot holding a spell of an element it goes on with shows the chain's next spell of it, if they
know it (`#quickKeys`: it's what a tap casts, and what's greyed or cooling), rolled in up as a
flick is, and ringed in the element's colour (`chain`, `data-chain`), a dashed border marching
round it and pulsing, as a combo's next action is in other games. What the player's put in the
slot isn't changed: it's shown again as the chain moves on, or ends. The Prismatic sigil stands
over the player's card while the chain lasts (app/sigil.js), tapped to cast the element's
Prismatic spell with a piece just earned (pulsing in its colour), or Prismatic Destruction once
it's whole. Asked for less motion, the ring's still there, dashed and glowing, but nothing
marches or pulses.

**Changed** by holding a slot (0.5 s, `QUICK_HOLD_MS`; sliding off it does neither): the game
pauses (when no one else is playing in the world) at **Game options, Action Wheel and Bar, Action Bar**
(app/quicksetup.js) with that slot chosen on the bar it's on, and Back to the game carries on. The
Action Bar in Game options has two tabs over its slots, **Action Bar 1** and **Action Bar 2** (as the
action wheels' sides have), opened on Action Bar 1 from Game options; a tab shows that bar's slots,
the same slot chosen, the heading saying which ("Action Bar 2, slot 3"). It shows the four slots (or six) as they rise; tap one, then what goes in it: "Nothing", or anything
learnt and carried that can go on either wheel (`assignable("quick")`), Cure and Buff all among
them once a spell each casts is known (docs/MAGIC.md, *Cure and Buff all*). **The list**
(app/choices.js, the wheels' too):
- **By kind**, tabs over it: All, then only the kinds there are of On an enemy, Heals, Buffs,
  Cures, Summons, Travel, Abilities, Orders, Emotes and Items (wheel.js `ROLES`, `rolesOf`),
  worked out from what each does (its target, healing, cures, how long it lasts...; the spells
  that take the caster somewhere or call something to them, named). A filter, never a lock:
  anything goes in any slot it could before, and one can be of more than one kind (an antidote's
  a cure and an item; Renewal heals and cures).
- **Whom each is for**, under its name (`whomFor`): On an enemy, Anyone (healing, the cures), You
  or a friend (the wards, Cure), On yourself, On a body, Called to your side, To a place, Where you
  are (making camp), Your followers, An emote. A slot says the same to a screen reader.
- **A school's spells as one** (`pickerEntries`): its highest tier known, with a button beside it
  ("3 tiers") that opens the rest under it, highest first, dashed; opened of itself while one of
  them is in the slot or what's typed is one of their names, and closed again by the button.
  Flicking the slot in play goes through them as before.
- **What can't be used as things are** (a spell needing a wand or grimoire not in hand, a blow
  for another kind of weapon, none left: game.js `#unusable`) after the rest, greyed.
- **Fewer, bigger**: eight or fewer shown (a kind chosen, a name typed: `ROOMY`), each is drawn
  bigger, easier to tap.
- **Found by name** on a PC (a fine pointer that hovers): a box over the list, the list narrowed
  as it's typed in; hidden on a touch screen.

The click a browser fires as the finger's lifted lands on
whatever's under it by then: after a hold (the Action Bar options opened over the finger still down) or an
empty slot's tap, that's the Action Bar options, its **Back to the game** lying over the slot at the foot of
a phone's screen, and it closed again at once. A click within 0.7 s of a finger's lift from a slot
(`TAP_CLICK_MS`) that lands anywhere but the bar is swallowed; after a tap, the click lands on the
slot itself, and goes as it did.

**A press never waits on its lift** (app/press.js `Press`, one for each slot). A phone's Safari
doesn't always say a finger's been lifted: a swipe in from the screen's edge, or since iOS 27 a
touch it hands to a gesture of its own, never ends, and a slot that waited on it heard no touch
again till the page was loaded again (as a player found, Vigor and the draught at either end the
slots it happened to). So:
- a touch on a slot still pressed takes over from the press lost, and is used once;
- a press ends the moment it can't be a tap (held, flicked, slid off), and every way it ends
  (lifted, called off by the browser, the slot no longer keeping the pointer: `lostpointercapture`)
  goes through one drop, done before the game's told, so a use that fails can't leave it held;
- a hold only changes the slot if it's still the same press and the bar's still up;
- it's let go of, nothing used, as the bar's put away, the game stops listening (the menu, a
  pause: `#deafen`), the page's hidden or closed, or the page loses the player (`blur`);
- and a moment after every finger's off the screen (`touchend`, none left on it: 0.1 s,
  `BARE_MS`, for the press's own lift to be heard first), a press a finger began before
  then is dropped, as Flutter does for iOS 27.

Each press lost, dropped as the next began or once no finger was on the screen, is kept in the
debug log ("Press lost", game.js `#pressLost`): the slot, what was in it, how long it was held,
how it was found and whether the bar was up.

Each action (`ACTIONS`, or `item:` and a thing to use: `actionOf`) has an icon (app/icons.js:
SVG, in colours that say what it does: a glowing green cross for Vigor, gold stars round a violet
dazed head for Stun, every spell its own (app/spellicons.js); a red draught, a steaming bowl, a frothing tankard; for the
emotes, in skin and cloth over a warm glow, a hand waving, a figure bowing, a head nodding or
shaking, a figure with its arms flung up, a fist punched up, a head under a question mark, a
hand calling over). The icons' gradients
are put in the page once, where every icon finds them (`useDefs`).

While a slice is cooling down (a spell's own cooldown, or a blow's own twelve seconds), it's
greyed over as much of it as the cooldown has left, the grey drawing back as it passes. A flick
at a greyed slice, an empty one or one that can't be used flashes it red and is refused. One the
game turns down once chosen (a spell or an aimed shot out of reach or out of sight: "Out of
range", "Out of range in the dark", "Something's in the way") flashes red too, not lit as chosen, as does the Action Bar slot, and
nothing starts cooling down. The game plays on while it's open; a second finger (a pinch) closes
it.

### A game controller (app/gamepad.js, app/padplay.js, app/padkeys.js)

A PS5 controller (DualSense) paired over Bluetooth plays the whole game, as does any controller
the browser reads with its standard layout (an Xbox controller, a Switch Pro, an 8BitDo). It
works on an iPhone or iPad (iOS 14.5 or later) and a Mac in Safari, and in Chrome on Android,
Windows and a Mac. The browser never says a button's pressed: the controller's read once a frame
(`navigator.getGamepads()`) and the frames set side by side (`PadReader`: pressed, held for the
Action Bar's 500 ms, let go, and the sticks with a round dead zone taken off, 15% as it comes).
It's seen only once a button's pressed with the page in front, as the browser keeps it hidden till
then. Nothing's pretended to be a key or a tap, and nothing new crosses the wire in a world with
others: the controller gives the orders keys and touch give, through the game's own ways in
(`Game` `padMove`, `padLook`, `padDo` and the rest).

**In the world.** The left stick walks and runs (steering.js `pad`, a third source beside the keys
and the thumb stick: past seven tenths, running, as the stick does; L3 switches to walking). The
right stick turns and tilts the camera round the player as a drag does (2.6 radians and 70 degrees
a second at full tilt, times the Camera speed set), letting it go to swing back behind them as
they walk. The buttons, as they come (`ACTIONS`; each can be set otherwise):

| Button | Does |
|---|---|
| ✕ Cross | Do what's in front: talk, trade, fight, pick up, open, go through, read, pray. With nothing there, go after the foe set on |
| ○ Circle | Stop. Held: let go of the foe locked on |
| □ Square | The Pack. Held: their own wheel |
| △ Triangle | The Party panel. Held: the wheel of whoever they're set on, or else of whoever's in front |
| R1, L1 | The next and last foe, nearest first (as Tab and Shift+Tab) |
| D-pad ← → | The next and last in the enemies list (as X and Z) |
| D-pad ↑ ↓ | Zoom in and out |
| L3, R3 | Walk or run; the camera back behind them |
| R2, L2 held | Action Bar 1 or 2 on □ △ ○ ✕ and D-pad ← →, slots 1 to 6 (`BAR_SLOTS`) |
| Options | The menu |
| Create | The world map. Held: the ring of panels |

What's in front (`Game` `padFront`, gamepad.js `pickInFront`) is looked for every 120 ms among
whoever a tap would talk to, trade with or fight (a body of their own or a crowd's figure), things
dropped and chests, doors and stairs the player stands before, the guild's portal, the war table, a
lectern, the town's trail signs and its shrines: the nearest within reach (5 metres; a foe 10, the
portal 8) within 60 degrees either side of the way the camera looks over the ground, or within
arm's length (1.5 metres) any way, its angle off counting as much as its distance; the one picked
last stays picked while it's no more than a quarter further than the best, so it doesn't flicker.
It's marked over it with the symbol of the button that does it and what it'd do ("✕ Talk"), and
Cross does it as a tap on it would (`#order`, `#talkTo`, `#tradeWith`, `#pickUp`).

A wheel held open (□ or △ held), or the ring of panels (Create held: the world map, Journal,
Spellbook, Party chat, Party and Pack, clockwise from the top), has its slice picked by either
stick pushed well towards it (six tenths of the way, `PICKED`): the thumb holding the button can't
work the stick beside it, so the other one does too. A wheel's South turns it over in place, and
the stick has to come back to the middle before it picks again. With a bar's trigger held, the bar
comes up even out of a fight, turned to that bar as the swap does (and back as it's let go), each
slot showing its button; a slot held, either stick flicked up or down turns its spell, as a flick
of a finger does.

**In a window** (a dialog, a panel over the world, the title or the character maker), the D-pad or
the left stick goes from button to button by where they sit on the screen (gamepad.js
`nearestThatWay`: the nearest that way, sideways distance counting twice), within the window in
front alone; ✕ presses (a switch flips, a choice turns to the next, a field's typed in), ○ goes
back as Escape does (a dialog's own `cancel` told first, so the menu goes back a page), L1 and R1
turn its tabs (a book's pages), ← → move a slider or turn a choice, the right stick scrolls, □
does what a long press does (an item's wheel in the Pack), and in the Pack △ marks the thing in
focus as junk, or not (*Junk*; its prompt "△ Junk"). On the world map, the left stick moves
over it and the right stick zooms it (`WorldMap` `pan`), the D-pad still going between its buttons. The button in focus is ringed in gold
and the window's prompts stand at the foot of the screen ("✕ Choose ○ Back L1 R1 Tabs"), raised
over the window as a popover. With **Swap ✕ and ○** on (Game options), they're the other way round
everywhere.

**Typing** (padkeys.js). A world's four-letter code is picked a letter at a time (`CodePicker`:
↑ ↓ the letter, ← → the next); anything else is typed on the game's own keyboard (`PadKeyboard`,
over the foot of the screen: ✕ types, □ deletes, △ a space, L1 Shift, R1 done, ○ closes, what's
typed kept). To the party, ready lines stand over its keys (`READY_LINES`: "On my way!", "Help!"
and the rest, the quick chat's phrases `QUICK_SHOWN.pad` names), sent the moment one's chosen,
by its id.

**The page knows** (`body[data-pad="on"]`) from the controller's first press till a touch, a click
or a key on a keyboard: only then are its rings, marks and prompts shown, and the Action Bar's
keys its buttons. **Sound** can't start from a controller's press, as the browser doesn't take one
as the player touching the page: it's tried anyway, and if the game's still silent the player's
told, at most once a minute, to tap the screen once. **Rumble** (Chrome, and Safari on a Mac; not
an iPhone or iPad), on unless turned off, at the strength set: a slow heartbeat (two beats) every
1.1 s while the player's under a quarter of their health, and a deep thud as the camera's shaken
by a slam or a landing near them (a boss's blow, a boulder, a Behemoth's step: `Game` `onShake`,
Camera shake on or off). **Taken out** mid-game (a flat battery, Bluetooth lost), the game pauses
and says so.

**Game options, Controls, Controller** shows the controller seen (or how to pair one) and sets
its rumble and strength, the camera's speed and either way turned round, the sticks' dead zone,
✕ and ○ swapped, and the symbols shown (matching the controller by its name, or PlayStation, Xbox
or Nintendo's). Which button does what is set on the **Bindings** page, beside the keys (below):
a button held can be set to an action too, and a bar's trigger is the bar's alone (`rebind`).
**Text size** (Graphics) grows the windows, the HUD's buttons and words, the keyboard and the
prompts (CSS `zoom`: 1.15 Large, 1.35 Larger, for a TV), never the game's view.

### Keys, mouse buttons and bindings (app/keys.js, app/handhelds.js)

**Every key can be set.** Each of the game's actions (`KEY_ACTIONS`, in groups: moving, the
camera, doing and fighting, the Action Bar, panels and the menu, talking, reading a book) has two
keys, a main one and a spare, as they come: W, A, S, D and the arrows walk; Shift held walks rather
than runs; Q and E turn the camera, R puts it back behind; = and - (or the number pad's + and -) zoom;
F does what's in front (as a controller's ✕: talk, open, pick up, fight), C stops, V lets go of
the foe; Tab and Shift+Tab the next and last foe nearest first, X and Z the enemies list's; G held
your own wheel and T held theirs, the keys that move aiming it as a stick does; 1 to 6 (or the
number pad's) the Action Bar's slots, \` swapping its bars; I the Pack, J the Journal, B the
Spellbook, P the Party panel, Enter the party's chat, M the world map, O held the ring of panels
(the keys that move pick from it); Escape the menu, or back out of what's open (a wheel, a talk, a
panel, the Pack's look at something); 1 to 9 a talk's lines, and ← and → a book's pages; with the
Pack open, J marks the thing pointed at (or chosen) as junk, or not (*Junk*: the Pack's own keys,
before the world's, so J opens the Journal everywhere else). A key's
kept by where it sits (`KeyboardEvent.code`), so they're in the same places on any layout, and
shown as the keyboard in hand prints them where the browser says (`navigator.keyboard`). One key
does only one action where the player is (in the world, talking, reading, or in the Pack: a
talk's lines share the digits with the Action Bar, a book's arrows with walking, the Pack's J with
the Journal). Shift held to walk doesn't stop a
key doing its own (Shift+I still opens the Pack, unless Shift+I's set to something).

**The mouse's other buttons** (the middle, the right, back and forward; the left's the game's tap,
and the wheel zooms) can be set to any action too, as a key; set, the browser's own for them (its
menu, going back a page, scrolling by the middle button) isn't done, and the game doesn't take it
for a tap or a drag. As they come, none is.

**Game options, Controls, Bindings** lists every action with its key, its spare and its controller
button. Chosen by its name, an action takes whatever's pressed next: a key (into its main box), a
mouse button, or a controller's button (or one held). Chosen by one of its boxes, only that one's
set, or cleared. Escape's set like any other key while one's listened for (the menu doesn't close);
a modifier pressed alone is set as it's let go of. Whatever had what's pressed lets it go, left
without, and the page says which (**Taken from The Journal**), so it can be given another. Given
up after ten seconds, a click elsewhere, or **Cancel**. **Every key and button as it came** puts
them all back. The keys set are the device's (`keyBindings`, beside `padBindings`), and the hint,
the stick's and the camera's notes and the HUD's buttons' titles name them as they're set.

**Handheld presets.** The handheld gaming PCs (the Steam Deck, the Legion Go, Go 2 and Go S, the
ROG Ally and Xbox Ally families, the MSI Claw) give a browser their controller as an Xbox
controller, its buttons the game's as they come; their back buttons, trackpads and gyro never
reach a page, except as keys or mouse buttons their own software (Steam Input, Legion Space,
Armoury Crate SE, MSI Center M) is set to send. So a handheld's preset (Bindings, **Handheld
presets**) gives its back buttons' actions keys if they have none (four: your own wheel, their
wheel, the world map, the Journal; two: the wheels), and says, step by step, how to set each back
button to send its key in that software, with the keys as they're set now (Gamepad mode in
Armoury Crate, the secondary function off; a non-Steam game in Steam with the Gamepad with Mouse
Trackpad layout; the Claw's firmware first). It sets the sticks' dead zone (less for the Hall-effect
and TMR sticks of the Legion Go 2 and the Claw) and Large text for the small screen. **The Legion
Go in FPS mode** (its right controller a mouse, the left sending keys) sets the mouse's buttons
beside the keys: right click does what's in front, the middle recentres, back and forward the
wheels; and says which keys to give the left controller in Legion Space. Which handheld it is can
only be guessed (Chrome and Edge on Windows don't name it; under Steam every controller's
Steam's): by its controller's maker and product where the browser gives them, or a touch screen,
a controller and the screen's size together (`guessHandheld`). The guess is only offered: once in
play (**Playing on a Steam Deck? Game options, Controls, Bindings has a preset for it.**), and on
the Bindings page till one's chosen.

## The screens (main.js)

1. **Loading.** The loader (app/loader.js) downloads everything listed in `app/manifest.js`
   (made by `npm run build:manifest`, which follows the game's imports, and checked by a test),
   sixteen files at a time (in one round trip over HTTP/2 or 3; over HTTP/1.1 the browser keeps to
   six at a time itself, so asking for more costs nothing), reading each as it arrives. The bar
   shows the bytes downloaded out of the
   total (the files' sizes on disk, which is what arrives, whatever compression the server uses),
   and each group of files has its own row and bar: the 3D engine, the ways over the world
   (Recast), the game's code, the body and its shapes, its skin details, the lettering, and the
   things in the world (the treasure chest's model). The data is kept in memory and handed
   to the character kit and the model loader from there; the code is imported from the browser's
   cache: first the way-finding on its own, and wholly (`core/navigation.js`, the one module that
   waits as it loads, for Recast's WebAssembly: a top-level await), then the rest, three imports
   side by side (`app/session.js`, `app/creator.js`, `app/hud.js`). Imported with the rest while it
   still waited, mobile Safari ran modules over it before those they import were done ("Cannot
   access 'TALK_REACH' before initialization"), and the game never loaded (test/boot.test.js).
   Then the last part of the bar is starting the 3D view and unpacking the body; the skin
   atlas is worked out in a worker meanwhile, and the title doesn't wait for it (making a
   character or playing does: CHARACTERS.md, *The skin atlas worked out elsewhere*). Nothing
   before the loader imports Three.js, so the engine's download is counted too. Debug mode asks the
   GPU's name only once it's shown: asking waits for everything the GPU's been given (over a second
   of the start in software rendering).
   Every file is fetched by the hash of its bytes (`path?h=hash`, the hashes in the manifest):
   the code, the engine, the WebAssembly, the fonts and the data (the body, its skin, the chest).
   The service worker (`sw.js`) keeps each for good and never asks the server for it again: a
   release that changes a file changes its address, so a visit after an update downloads only
   the files it changed, and a reload downloads nothing (generated/game_delivery_plan.md). The page
   names its own release's code by those addresses (the import map in `index.html`, written by
   `npm run build:manifest`, and `main.js`'s own script), so a page is only ever its own release's
   files. The 68 modules `main.js` imports itself, nine levels of imports deep, are preloaded by
   the page (`<link rel="modulepreload">`, written after the import map by `npm run
   build:manifest`: before it, Safari 16 and 17 ignore the map), so a first visit asks for them
   all at once, not a level at a time, a round trip each, before the loading bar moves. The style
   sheet is asked for by its hash too (and named in the import map, so the page's release lists
   it): it holds up the first paint, and from what's kept it comes with no word to the server.
   What's asked for by name (a worker's modules, which an import map doesn't reach; the
   font; the WebAssembly Recast's glue fetches) the service worker gives from the same copies, by
   the release of the page asking (or the newest: a worker, the game's page before it's said).
   Never to the site's other pages (the model viewer, the labs, the admin's page), which never say
   a release: the newest a game's page said may be older than theirs (the game not opened since an
   update), and its copies of the game's code put together with their own newer code don't work
   (the Stone Golem shown under *For the mightiest*, from the viewer's own code, and again under
   *Coming to the wilds*, from the game's old models); what they ask for by name is fetched from
   the network first, as everything else is. It keeps a copy only once its bytes match the
   hash, fetches a file the loader's fetching once (the page importing it straight after waits for
   it), and lets go of what no release in use lists: the newest's, and that of each page still
   open on an older one (generated/asset_streaming_plan.md, section 5). The service worker is
   registered by the page's own script as the page is read, so on a first visit it installs while
   `main.js` and what it imports download. The loader waits for it to take over (3 s at most; not
   at all once it's known it can't be registered, or that the one registered can never start,
   where every load used to wait out the 3 s), so it keeps what's downloaded, and the page
   asks it to keep the style sheet, `main.js` and what it imports, which came before it took over,
   from the browser's own copies.
   The page itself, and `version.js` (stamped with the commit after the manifest's made), are
   checked with the server on each load, by the service worker's own copy's tag (`If-None-Match`),
   so "not modified" doesn't hang on the browser's HTTP cache, which it may have let go. The
   loading screen says "Loading" for a file from this device (a copy the service worker keeps,
   which says so: `X-Pellagos-Kept`) and "Downloading" for one that's downloaded, and how much of
   it all was downloaded ("13.9 MB in 0.4 s: 0.1 MB downloaded, the rest from this device"), so a
   load that downloads nothing doesn't look like one that downloads everything. On a visit after
   the first the loader asks the service worker which of its files it keeps, before it starts, and
   doesn't ask for those it only downloads (the code, the fonts, the WebAssembly): they're counted
   as loaded, from this device, and first asked for when the page imports them. (It used to ask
   for all 400 code files and read through their 13 MB only to count them.) The data it keeps in
   memory it still reads, from what's kept. Installed (on the
   Home Screen, or as an app), the game asks the browser to keep what it's downloaded for good
   (`navigator.storage.persist`: `device.js keepDownloads`), where browsers grant it without
   asking; on an iPhone in Safari, Game options says it's kept for good on the Home Screen, as
   Safari lets a site's go after a week unused. The catalog's models are given half the room the
   browser says it has left, 1 GiB at most (recent Chrome says 10 GiB more than it's using,
   whatever the disk). The game's own server (`npm start`, `npm run
   world-server`) tags each file by its hash, so one that's the same is "not modified" whatever
   date a release gave it, and sends code and pages compressed (brotli or gzip). The game's website
   (GitHub Pages) serves the game's own code with its comments and indentation taken out
   (`scripts/build-site.js`, as the site's put together: 3.69 MB of it to download becomes 2.14
   MB), each file still its own module, by the hash of the file as it's served, a source map
   beside it.
   An update's downloaded in the background while the game's open (`app/updater.js`): every 15
   minutes (and as the title screen's shown, after that), the page asks for itself afresh and
   reads its import map; a release with another name is newer. Its manifest and catalog (named
   there by their hashes) say the rest of its files, and the service worker downloads those it
   doesn't keep, one at a time, each checked by its hash and kept as in use till a page on it says
   so. Once they're all there the title screen says an update's downloaded, with **Start it** (the
   page loaded again, downloading nothing more); in a game, it's said once, to start the next
   time. A new service worker taking over no longer reloads a page that's still loading (it's
   whole whichever worker gives it its files, each by its hash), so the start isn't run twice.
   **The pictures behind them** (`app/backdrop.js`, `client/images/backdrops/`). Behind the loading
   screen and the title, with its menus, a painting of the world, each faded into the next every
   20 seconds (`BACKDROP`): the market town at dusk first, its orc in the fields, then in turn
   (`BACKDROPS`) the elves' halls among their great trees, the cat folk's mud-brick city at sunset,
   the town as a raid's torches come down the road (painted only tall), the orcs' ring fort on its
   moor under a storm, the six peoples' homes round the valley (painted only wide), a ford by
   moonlight with a werewolf over the wolves' eyes, two armies drawn up at dawn, the lizard folk's
   stilt village on its lagoon, the Dreadthorn over its burning keep, the dark elves' halls under
   their cliff, an ancient temple's torchlit depths, and the Behemoth of the Rift rising over a
   town's walls: thirteen, the evenings, nights and dawns mixed.
   Each is shown the way the screen's held, the tall ones upright and the wide ones else, a scene
   painted only one way shown only so; it covers the page (the town kept in sight at the foot of a
   tall one cut down to a wider screen), under a darker wash so the screens' words stand out, and
   drifts slowly while it's shown (`DRIFTS`, each in turn): in towards the town at its foot, out
   again, across one way and back the other. It grows by no more than a tenth and moves no further
   than that leaves room for, so it always covers the page, eased in and out over its turn and the
   fades either side; an animation of its transform, which the browser plays on the graphics card,
   so a phone busy loading the game isn't slowed. Each is an AVIF (12 to 76 KB), or a WebP where a
   browser can't show that (21 to 106 KB, and one an AVIF that won't show falls back to), and each
   is downloaded only as it's due: a phone the tall ones (16 KB the first, 296 KB the twelve) and a
   computer the wide (32 KB the first, 427 KB the twelve), where their masters' JPEGs
   (`scripts/backdrops/`, as the owner made them with Google's Gemini, at its 1K: `npm run
   build:backdrops`) come to 3.8 MB. A master made at 2K (2752 by 1536) is made no more than 2560
   pixels its longest side (`BACKDROP.most`): as big as a computer's screen, or a phone's as it
   drifts. The first is in the page itself (`index.html`), so it's fetched as the page is read,
   before the code, and the service worker keeps them as it does its other pictures (from its copy
   first). None is behind making a
   character (its 3D view) or the game: they're let go of as either begins, so neither the page
   nor the graphics card holds them while it's played (about 4 MB each, decoded), and the first's
   made again back at the title. With less motion asked for (`prefers-reduced-motion`), the first
   stays, still.
   **The crest** (`app/crest.js`, `client/images/crest/`). Over the loading screen and the title, at
   the top of the screen, the game's crest: a seal of hammered gold, the market town on its hill,
   rising behind a wide ribbon of dark leather; below the ribbon the town's fields run down into a
   cleft in the dark under the world, where the Hollow One's amber eyes watch (`core/lore/gods.js`);
   a longsword behind it all, crimson banners and laurels of oak and wheat either side, and six
   medallions of gold bearing the signs of the Six. Four are above the ribbon, either side of the
   seal: Aurelia's sun rising over a bough, Ithriel's eye in a seven-pointed star, Seliane's rose
   through two rings and Dunmar's hammer and chisel over an anvil. Two are below it, either side
   of the cleft, keeping it: Brannoc's antlers over a spear and bow, and Morvaine's lantern
   hanging from a key. PELLAGOS is on its ribbon.
   It's as wide as the screen leaves room for, no more than 620 pixels, nor a quarter of the
   screen's height tall, so the title's card has room under it on a computer; on a phone held
   upright it's the screen's width, on one on its side much smaller. It's the same crest over both
   screens, where it was, each's card under it; on no other screen.
   - **Its own lettering**: Cinzel Decorative Bold (`client/fonts`, SIL Open Font License, as its
     maker made it: `CREST_FONT`), the same on every device, small enough for a little of the
     leather above and below it, its flourishes too (`CREST.leather`). Its letters are set in the
     ribbon's middle as they're drawn (`Crest.level`: how far the ink is from the middle of its
     line, measured, the name moved by that), so in another lettering too, should it not come:
     Palatino, on an iPhone, sets its capitals well above the middle of their line. The ink is
     measured at 1000 pixels, where its edges are true to a thousandth of its size (at the size
     it's drawn at, only to the pixel), and again whenever the crest's resized, as a phone's
     turned: where letters sit in their line goes by the pixel at each size.
   - **Forged as the page opens**, once its lettering's here (or it's waited 2 seconds for it:
     `CREST.forge`). Each letter of the name is struck in turn (0.12 seconds apart, the first 0.4
     seconds in), white-hot as it lands, and cools to gold over 1.4 seconds.
   - **Then** a shine runs across the name once, left to right, a second after it's forged
     (`CREST.shine`); torchlight flickers warmly on the leather behind it; and the eyes in the
     furrows blink every 5 to 8 seconds, one time in five twice (`CREST.blink`), their glow pulsing
     slowly between.
   - **Still with less motion asked for**: forged already, no shine, flicker or blinking. Nothing
     of it moves once the game's begun (making a character, or playing).
   - **Made from the owner's painting** (Google's Gemini), painted on flat magenta and cut out of it
     (`npm run build:crest`: the magenta as the master has it at its corners, never quite #FF00FF;
     each pixel's share of it made see-through and taken out of its colour, so no pink fringe is
     left), an AVIF of 77 KB with its see-through beside it, or a WebP of 113 KB (1376 by 768
     pixels). It's in the page itself, so it's fetched as the page is read.
2. **The title.** **Continue as** the character played last, in the world they're in; make a
   **New character**; choose another of those kept (**Characters on this device**, up to six), or
   a world (**Worlds on this device**, up to eight) and who goes in; play with others
   (**Multiplayer**, below); and the debug mode switch.
   - **Multiplayer** (index.html `#multiplayer`, main.js `openMultiplayer`; app/multiplayer.js)
     gathers every way to play in a world with others, each opening over it and coming back to it:
     - **About Multiplayer** (`#mpguide`, laid out as About is): which way for what you have or
       want, the two kinds of world, each of the five below step by step, your characters in a
       world on a server, coming back on another device, what to do when one won't join, and
       running a server; with pictures of who links to whom (inline SVG, `.mp-diagram`, each with
       its words as its title) and examples of each kind of code and link.
     - **Join a World on another Device** (`#join`): a friend's world opened from their game
       (docs/WAR.md M11), by its four-letter code, **looked for on** the server it's open through
       (a choice of servers, below); and the worlds their hosts have listed on the servers known,
       each joined with a tap (its code put in, looked for where it's listed).
     - **Public Worlds** (`#publics`; the scaling plan's 6B-12): every public world of the
       servers this game knows, and of those its own list names (`client/public-servers.json`:
       the official server, which needn't be known). Each server's asked as the list opens, and
       the list drawn again as each answers: a world's name, its badge (with **Public**), the
       server it's on, and how many are in. None: "There are no public worlds just now." Tapping
       one goes in as Join a World Hosted on a Server does, the server known from then on.
     - **Join a World Hosted on a Server** (`#worlds`): each known server's worlds (those it
       lists, those open to anyone, and those a key or ticket's held for here), an invite link
       pasted, **Enter a short code** on a server, a key for a world; who comes. The server the
       game was opened from is first, and the invite link's box under them all.
     - **Known Servers** (`#servers`): every server known, asked how it is as it opens: up (its
       version, how far, the worlds it lists, whether it connects players and how many players'
       worlds are open, and whether anyone may make worlds there), still being asked, can't be
       reached, another version, can't be reached from this page (https to a server at home), or
       taking the game from its own page alone; **Check again**, **Test from outside**, **Open the
       game from this server**, **Forget**; those found **Nearby**; a server added by its address
       or an invite link; **Add the default server back**; and **My servers and tickets**.
     - **Host on this Device** (`#hosthere`): who hosts (one of the characters kept, or a new
       one) and **through which server**; then the character's played (or made, or their world
       chosen, first), and as soon as it's under way their world's opened to others through that
       server (main.js `hostIfAsked`, within ten minutes of asking), its Invite showing the server,
       the code, and the link with **Copy the link**, **Share…** and its code to scan; and, where
       the page is at `localhost` or an address at home, that the link opens there alone
       (app/multiplayer.js `linkReach`).
     - **Host on a Server** (`#hostserver`): a known server chosen (each saying whether anyone may
       make worlds there or it needs a creator key); **a new world** (its name, what it's about,
       whose town, its characters, most players, listed, open to anyone, and its seed) or **a world
       from this device** (as Bring my world: which, as whom, its name, others' characters, its
       rules set once it's there); the key that makes worlds, if it needs one; then its **invite
       link** (copied, shared, scanned), a **short code** if asked for, and **Go in**.
   - **The default server**, `https://pellagos.duckdns.org:8480` (app/servers.js
     `DEFAULT_SERVERS`), is known to every game from the first, added once (`offerDefaults`):
     forgotten, it isn't added again, but Known Servers offers it back. The browser tests never
     reach it (playwright.config.js: its name doesn't resolve there).
   - **The title's worlds on its server** (the game opened from a world server: `#titleworlds`,
     main.js `frontDoor`) are cards, as Multiplayer's lists' are: each world's name, what it does
     with its players' characters, who's playing, and how to go in. They're over the title's menu,
     the player's own first, then those they hold a key or ticket to, three at most (`TITLE_WORLDS`)
     with a button for them all (`#titleworldsmore`: Join a World Hosted on a Server). The first
     that can be gone into is the title's main button: gold, and what Enter presses; **Continue
     as…** is an ordinary one under it. With none to show, it's said under the menu, and Continue's
     the main one, as when the game's opened from anywhere else. The server's asked for them as the
     game loads (`load`), so they're there as the title's first shown.
   - **One tapped on the title goes straight to who goes in** (`#worldask`; main.js
     `goInFromTitle`, `state.trip`): Join a World Hosted on a Server isn't shown between. Asking
     the server, waiting in line, going in and what went wrong are said in that dialog, and Back
     gives it up, to the title.
   - **A new character** there is made in the character maker, kept on the device as any other,
     then goes straight in, a new hero of the world's own (`chooseHero`).
   - **A server's API is never kept by the service worker** (sw.js `LIVE`: `/api/…` and `/relay`),
     so how a server is, and the worlds it lists, are always as it says now.
   - **Which server a world's opened through, and a code's looked for on** (app/multiplayer.js
     `relayChoices`): the relay in the page's address (`?relay=`); the page's own world server; the
     page's own relay (`npm start`'s: server/index.js answers a page asking for `/relay` with 426,
     main.js `pageRelay`; never asked from a world server's page or GitHub Pages); then each known
     server, those that can't connect players greyed with why. Chosen: the one chosen last
     (`pellagos.relay`), if it can be; else the first of those, the default server before other
     known ones. The game menu's Invite others opens through the same choice; a world kept open
     across a reload goes back through the server it was open through.
   - **The headers** of what its buttons open (**Make your character**, **Characters on this
     device**, **Worlds on this device**, **Multiplayer**, its windows, **You** and **About
     Pellagos**), and of its worlds on a server, are in the title's own lettering: the
     crest's Cinzel Decorative (styles.css `.lettering`). It's half as wide again as the other
     headers' lettering, so it's a little smaller, the smaller the narrower the screen (16 to 22
     pixels), each header on one line on a phone 360 pixels wide or more; on a narrower one, or
     for a long name, over two even lines.
   - **On an iPhone or iPad, in a browser tab** (Safari, or Chrome, which is Safari underneath:
     `device.js` `isIOS`, a touch screen, not opened from the Home Screen, `isInstalledApp`), a
     card under its buttons suggests playing from the Home Screen, and why (index.html
     `#homescreen`, app/homescreen.js): **your saves are kept** (in a tab, iOS deletes everything
     a site keeps, the characters and worlds saved on the device too, after seven days of
     browsing without opening it; on the Home Screen it doesn't), **full screen** (no browser bars
     over the game) and **quicker to start** (what it's downloaded stays downloaded); then how
     (Share, under ⋯ in Safari on newer iPhones, then Add to Home Screen) and, with characters
     kept on the device, to take them along first (Export all, then Import from a file there: the
     Home Screen game keeps its own, apart from the tab's). **Not now** puts it off three days and
     **Don't show again** for good (the setting `homeScreenAfter`: `HOME_SCREEN`). About's
     *Saving* says the same.
   - **About**, at the bottom, opens what the game is and how it's played, in a dialog that
     scrolls (index.html `#about`): the game, starting, getting about, fighting, magic, gear and
     gold, towns and folk, the world and its war, your party, playing together, saving, the keys,
     the options and the credits. A row of contents along its top takes you to each part (on a
     phone, one row swiped sideways), and it ends with which version of the game this is
     (app/version.js). It opens at the top each time.
   - **Characters and worlds on this device** are kept apart (save.js), where each character once
     had one world, the one they started in. A character can go into any world kept here, and each
     world keeps its own war. What goes with a character wherever they go: their look, what
     they've grown into (skills, spells and their schools), what they carry (gear, pack and gold),
     their action wheels, the last messages they were told and what they've been told once. What
     each world keeps of each character who's been in it (their **place** in it): what its folk
     remember of them and what they've learnt there, what they've found of it, where they stand
     with its peoples and the requests they carry, their followers there, and where they were and
     how. Each is kept under keys of its own: a character's under their id, their place in a world
     under the place's, and a world (`pellagos.<id>.about`: its name, seed and places) and its war
     under the world's; `pellagos.worlds` lists the worlds. A character kept before worlds were
     apart is given a world of their own, named for them ("Ash's world"), the first time they're
     looked at: under their own id, with their place in it under their id too, so everything
     kept of them stays where it was (save.js `settle`). A new character starts in a world of
     their own the same way, unless they're made for one; with eight worlds kept (save.js
     `MOST_WORLDS`), they're asked which they go into.
   - **Going into someone else's world** (one opened to others, or a world on a server whose
     players bring their own), a character takes only who they are and what they carry: what
     they've grown into and carry is kept on this device as it changes there, and is what they
     bring next time, and so are their action wheels and Action Bar, their messages and what
     they've been told once. What that world knows of them is its own, kept by it, by their own
     id, with where they pinned its map and their markers on it: theirs again the next time they
     come (docs/SERVER.md, "Visitors"). A hero a world on a server keeps (one made there, or
     copied in) is the world's, all of them: their wheels, Action Bar, pin, markers, messages
     and what they've been told once too, told the world as they change (core/host.js `OWN`, the
     `own` message: docs/WAR.md) and theirs again on any device; and so are their settings for
     how they play (save.js `PLAY_SETTINGS`: below), the device or browser they come in on taking
     them up (docs/SERVER.md, "What's the player's own of a hero"). A world on this device
     opened to others does the same for those who visit it: each visitor's place in it under
     their own id (`places[<their id>]`, with their name and when they were last seen), up to
     twelve (save.js `MOST_VISITORS`, the one gone longest forgotten), the list saying how many
     have visited ("Ada and 2 visitors have been here"; save.js `visitorOf`, `keepVisitor`).
   - **Characters on this device** lists those kept, the one played last first, each with their
     people, what they wield (as they have it now), their gold, the world they're in, and when
     they last played. Tapped, one's played in the world they're in (in none, they're asked which,
     or to make one), and is the one Continue carries on with from then. Each has a **Delete**
     button, which asks first: "Ash will be permanently deleted, with what they carry and what
     they've learnt. The worlds they've been in stay, in Worlds on this device. This can't be
     undone." Kept, nothing changes; deleted, everything kept of them goes, their places in every
     world with it (save.js `forgetCharacter`). The list shows even with none kept, to bring one
     in.
   - **Worlds on this device** lists the worlds kept, the one played in last first, each with its
     war's turn, who's been in it, and when it was last played. Tapped, one asks **Who goes into
     Thornvale?**: each character kept, said to be "here now", "been here before" or "new here",
     and **A new character**, made for it. Someone who's been before carries on where they left
     off (core/host.js `placeOf`; should they fall, they get up in their people's starting town,
     as one new to the world would, wherever they came in: `join`); anyone else comes new to its
     folk, with all they carry. Each world has **Rename**, and
     **Delete**, which asks first ("its war, and what its folk remember of everyone who's been
     there. Your characters stay"). **A new world** asks its name and, if wanted, its seed: the
     same seed makes the same land again, with a war of its own.
   - **Export** beside each saves that character as a file (`<name>.pellagos-character`), and
     **Export all** every one in a file of the day's (app/character-file.js: `pellagos.character.1`,
     each character as save.js `exportCharacter` gives them, with the world they're in: their place
     in it, its war and its name, all as if it were theirs alone, as a character's export always
     was): to keep somewhere safe, or to carry to another browser or device. **Import from a file**
     brings in what's in one, each as a new character kept here, with the world they came with as
     a new world here, named as it was. Not one that's kept here already (the same character: by
     their own id, below; or, kept before characters had ids, the same hero started at the same
     moment in the same world: delete them first to bring the copy back), nor with six characters
     or eight worlds kept. A character kept by an older version of the
     game is brought forward a step at a time (save.js `SAVE_STEPS`, never taken away), then
     whatever this version hasn't got is left out or put right, and the game says what: things,
     spells, skills and followers' callings it no longer has (a renamed spell kept by its new
     name), a people or a starting weapon (human, a sword), parts of their look (as a new hero's),
     a world that can't be read (a new one, with what they carry), or a war kept by a newer
     version (it starts again in the same land). A file from a newer version of the game is
     refused, saying so. A hero taken home from a world on a server comes in the same way, with a
     copy of that world as it was, by its name (docs/SERVER.md, "Heroes as files").
   - **Each character's own id** (core/guid.js): kept on their hero (`hero.guid`, a random version
     4 GUID, made without `crypto.randomUUID`, which a game opened from the Wi-Fi hasn't got),
     from when they're first kept; one kept before ids is given one the first time it's looked
     at. It goes with them in their files, to worlds on servers and into others' games, so two of
     the same name are never taken for each other. A copy a world keeps as its own has an id of
     its own, and the one it was copied from as its `origin` (docs/SERVER.md, "Heroes as files").
   - **New character**, with six kept already (save.js `MOST_CHARACTERS`), first asks which of
     them is to make way, then to be sure ("...permanently deleted, ... once your new character is
     made"). They're deleted only once the new character's made: backed out of making one, they're
     kept.
   - **Joining** brings the character played last; **Change who comes** chooses another kept, or
     a new one (with fewer than six).
   - **Back into a world** (app/rejoin.js; main.js `goBackIn`). While the player's in another's
     world (one on a world server, or a friend's joined by its code), or has their own open to
     friends through a world server's broker, where is kept on this device (`pellagos.inworld`:
     the server and world, or the code and the broker it was joined through, or their own world's
     code and the broker's token to take its listing back; the character on this device, or their
     hero's slot in a world that keeps them), written again every ten seconds (`REJOIN.every`).
     It's let go of once they leave as they mean to (Quit, or closing their own to others), are
     sent out, or the world's host closes it.
     - **When:** the game started again within half an hour of that (`REJOIN.within`), after a
       crash or a reload, it goes straight back in. A join link followed goes back in if it's that
       world's, else it's asked to join as ever. A game whose link's lost for good while playing
       goes straight back in too, from the title.
     - **The dialog:** "Back into Thornwick", "On Tom's Mac mini, as Ada." (or "Back into Wren's
       world", "By its code, ABCD, as Ada."), listing each stage of the way (`REJOIN_STAGES`):
       - on a world server: reaching it, showing who they are, finding their place in the world,
         opening the way in, and coming in, the world sent;
       - in a friend's: reaching the server, finding the world by its code (and linking to it),
         and coming in;
       - in their own: loading it, and opening it to their friends again.
     - **A server's restart** (the scaling plan's 6C-3; docs/SERVER.md *Restarting, with
       notice*). A world server about to restart, for its keeper or for a new version, says so
       first: "The server restarts in 15 minutes. Everything's saved first, and you'll be taken
       back in as soon as it's up." (a "notice": said as it's given, and again at 5 minutes, 1
       minute and 10 seconds; "The server won't restart after all: carry on." if it's taken
       back). When the notice runs out the world stops as it stands ("The server's restarting:
       you'll be taken back in as soon as it's up."), the link's closed saying why
       (`server-restarting`), and the game goes straight back in from the title by this same
       dialog. While the server's expected back nothing's crossed out and there's nothing to
       press: a stage that can't be got past is tried again by itself for three minutes
       (`RESTART`: after 1.5 s, then twice as long each time up to 10 s, each wait shortened by
       up to half so a server's players don't all arrive in the same instant; "The server isn't
       back yet: trying again in 3 s…"). When the restart began is kept with where they were, so
       a page loaded again meanwhile carries on trying. A server back as a newer version than
       the game loads the page again, once, into the game that plays it, and carries on. After
       three minutes it's a stage gone wrong as any other, with **Try again**. A game that
       doesn't know the notice reads past it, and is sent out as by any closed link.
     - **Each stage** is marked under way (a gold ring turning), done (a tick), or where it went
       wrong (a cross), with why, in the words joining uses (the server's, the relay's or the
       host's), and **Try again**. **Cancel** (or Escape) stops it, closing whatever link it had
       made, and lets the world go.
     - **In:** once the world's come, the loading screen builds it as ever, and the same character
       carries on where they stood. On a world server, their place is kept five minutes, and the
       session left behind is taken over (docs/SERVER.md, *Coming in again while they're in*).
       Meanwhile their hero stands where the link left them: once the host's heard nothing from
       their game for 4 seconds, it stops them, whatever they were told (docs/WAR.md, *Gone
       quiet*), so they're not run on by a stick no one's holding, into whatever's ahead.
     - **Their own world, opened again:** the broker keeps its listing two minutes once its host's
       page has gone without closing it to others (docs/SERVER.md, *Players' own worlds*). Taken
       back in that time, it's under the same code ("Your world's open to friends again, under its
       code, ABCD: those who were in it are coming back."), listed as it was, and those who were in
       it, told it's away meanwhile, are told it's open again and go straight back in. Later, it's
       opened under a new code, and said so. Through the old relay, there's no code to take back.
   - **You** (app/you.js; docs/SERVER.md, "Players and their codes"), under the title's buttons:
     the player's own identity, the same on every server, made the first time it's wanted (going
     by the name of the character played last). **The name you go by**, kept when it's changed;
     **your player id** (a UUID worked out from the identity's key); **Show my code** (it, its code
     to scan, **Copy my code**, **Save my code as a file**, with a warning that whoever has it can
     play as them); and **Use my code from another device**, which asks first, as this device's
     own identity is replaced, and asks the name they go by (as they do there: a code is the key
     alone). **Make a new code**, for when someone else may have seen theirs: pressed twice
     (it says first what it does), it makes a new identity and asks every server this device
     has played on to know them by it instead (docs/SERVER.md, `POST /players/rekey`), then
     says how many do and how many couldn't be reached. Kept in `pellagos.player`
     (`{ version, secret, name, created, saved }`; `saved`: they've said they saved the code,
     or brought it from another device).
     A **public world** (docs/SERVER.md) asks two things the first time, in this order. First
     **Before you go into a public world**: the month and the year they were born (nothing
     chosen for them, nothing saying which answers are let in), its five rules, and a box to
     tick, **I'll keep to these rules**; only an age range is kept by the server. An answer
     that keeps them out says so plainly, and is remembered on the device (`pellagos.age`) as
     well as by the server: it isn't asked again. Then, before who plays is
     chosen, they're shown the code to save (**Save your player code first**: it, **Copy my
     code**, **Save my code as a file**, and **I've saved it** to go on), since in a public
     world the code is the only way back to their heroes from another device. Asked once.
     **See what servers keep of me** asks every server this device has played on for what it
     keeps by their player id and saves the answers as one file; **Delete what servers keep of
     me**, pressed twice (it says first what it does), has each let go of it, and says what's
     still kept (docs/SERVER.md, *A player's own export and deletion*). Their code stays on the
     device either way. Two links under the buttons open the server's own pages: **What a
     server keeps about you** (`privacy.html`) and **The rules of public worlds**
     (`rules.html`).
     Loaded only once it's wanted, with the signing it brings (vendored noble-ed25519), so the
     title doesn't wait for it.
3. **Making a character** (app/creator.js): the character stands on a plinth, lit from the front
   and edged in blue light from behind, while the panel beside it (below it on an upright phone)
   changes them. The camera frames what each tab changes: the whole body, the face close up, the
   head and shoulders for colours and hair. A finger (or the mouse) dragged across the view walks
   round them; two fingers spread apart come nearer, brought together stand further off (as the
   mouse wheel does), out to half as far again as the tab frames them from, and in as near as the
   camera can come without cutting into them. It's kept 8.5 cm from every one of them, not only
   those on its line to what it looks at (`clearAlong`: a sphere round it, its near plane 5 cm off
   and well inside, with room for them to stir as they stand), measured from every corner of
   what's drawn of them as they stand (each triangle wider than 6 cm filled in, one point kept in
   each 2 cm cube, and each counted as its cube, so the camera stays the cube's 3.5 cm across
   further off, 12 cm from each point kept: `pointsOf`, 4 ms a frame), once they're drawn and again
   once they've settled after a change. (Kept 10 cm beyond the last of them within 8 cm
   of its line, it once came 4.9 cm from the back of a character's head, inside its near plane.) Turning, it
   eases back before an arm or a shield comes between; while a weapon's swung, it keeps out of its
   sweep. The screen's layer lets what's pressed beside its panel through to the view. The body tab starts with their people (human, elf,
   dark elf, cat folk, lizard folk or orc: characters/peoples.js), which makes them one of that
   people, their own parts on and their skin tones to choose from (app/heroes.js
   `heroOfPeople`); they start in one of their people's towns. The weapon step lists the eight weapons (spiked boots
   among them) and a switch to wear spiked boots with any other, showing how their damage mixes.
   It shows the weapon chosen drawn with its flourish, then held on guard and swung every few
   seconds (in spiked boots too, a kick every other time). The hero's `boots` is saved with them.

   **Got ready on the title** (`Creator` `prepare`, main.js `readyCreator`): opened on a fresh
   page, it used to stop the page for seconds (in headless Chromium, 2.1 s building the character
   at once and 0.7 s compiling their shaders on the first frame, after waiting a second or more for
   the skin atlas; several times that on a phone), with nothing on the screen to say why. Now,
   once the title's up, the character maker's made and its new character got ready meanwhile:
   built a step at a time (`Character.building`, their skin painted in the skins worker), 6 ms a
   frame (`PREPARE.idle`); their shaders compiled alongside the page where the browser can
   (`compileAsync`); then posed and drawn once where no one sees it (the title's paintings are over
   the view), so their stance, how what they wear hangs, the shadows' shaders and their pictures
   on the graphics card are all done before they're shown. They're kept out of sight till then
   (`standby`): `avatar` is the one shown. New character takes it up as far as it's got: ready,
   it opens at once (headless Chromium, the title up 10 s: their first frame 0.32 s after the tap,
   most of that the sound started by it; it was some 5 s); not yet, the rest's done faster
   (`PREPARE.shown`, 40 ms a frame) behind a screen of the stage's own dark saying **Making your
   character**, its bar filling as they're built (about 130 steps, `PREPARE.steps`, the last share
   for the shaders) and a light passing along it while the skin atlas is still being worked out,
   with **Back** to the title; it's taken away once they're first drawn. Tapped as soon as the
   title shows, that screen's up 0.12 s after the tap, and the page goes on drawing it while they're
   made. Another character asked for (not the new one got ready) is built at once, as ever, and
   the one got ready given up. A game begun from the title instead (`playing`, `playingJoined`) lets
   go of the one got ready; back at the title, another's got ready.
4. **Playing** (app/game.js): building the world, with a progress bar for each part (the ground,
   each piece of the town, the characters, compiling every shader before the first frame, and drawing one frame behind the loading
   screen, so the shadows' shaders are made and what's in sight is on the graphics card before the
   world's shown: left to the first frame seen, that held an iPhone 2.6 s), then
   the game. First its plan (docs/WORLD.md), which isn't laid out on the page: laying one out is
   a second and a half or more of the page standing still, 60% of building the world, the same
   every time for a seed. A worker lays it out (`app/plans.js`, `plan-worker.js`) and hands it
   over, its typed arrays moved, with the land its waters are worked out from; the page takes it
   as its own (`adoptPlan`), and builds the rest. It's kept between visits (IndexedDB), by the
   commit the code was built from (`version.js`) and the seed, so a load after the first reads
   it back in milliseconds and a new release never gets an old one's plan (theirs are let go of);
   a copy run from the repository, with no version of its own, keeps none. A joined game's the
   same, what the host says meanwhile waiting as it does while the world's built. With no worker
   to be had, the page lays it out, as it used to. Its count ("120 of 202") is of steps known before it starts: each chunk round the
   player (counted as it's drawn, however many goes it takes), each piece of the town and its
   trees, each floor of the tavern, everyone dressed before the first frame (the orc, anyone else
   playing), each kind of soldier's figure made (below) and five more; it never passes its total, and ends on it. The soldiers, wagons and the
   wild's creatures about already (a world kept, or joined, in the thick of things) aren't dressed
   before the first frame but drawn as those who come later are, the nearest first, each in full
   or in its kind's crowd as there's room (`#marshal`, `#rationing`, `#thronging`), and the fallen
   among them not at all; in the thick of a fight, the figures of the kinds of soldiers near the
   player are made first, for at most 10 seconds ("Mustering the soldiers", a step a kind: *Soldiers
   in their crowds*, below), so that they're seen from the first frame. Dressing them all first, an iPhone on Low joining a world as an
   invasion's northmen fought in its town dressed 132 of them in full (582 MB) and let the game's
   tab go before its first frame, again each time it was loaded; and a Mac's Safari, on High, held
   1.35 GB. Nor are any floors built at the start but Wenches and Ale's: a world kept or joined
   comes with the plans of every building the host's got ready, and the iPhone built all 59 of
   them, 87 MB kept for good; each is built only once the player comes to its door, as below. (The loading screen is drawn before the world starts to be built, so a tap on
   Continue shows at once; if getting the world ready fails, it says so, with Back to the title
   and Load afresh.) The world's planned while the skin atlas may still be being worked out in the
   skins worker, and waited for only once the characters are built; the buildings' atlas is
   painted in workers while the land is laid, and not painted again on the page (the ground's
   undergrowth asks for it first); and everyone built at load (the player, anyone else playing,
   the orc; the tavern's folk are built once it's started: below) is built a step at a time, as
   they are in play, so that each one's skin is painted in the skins worker while the rest of them
   is built (CHARACTERS.md, *Skins painted elsewhere*). In headless Chromium on "high", from opening
   `?play` to playing: the page's own work 11.7 to 13.5 s before, 9.7 to 10.4 s now; building the
   world (`Game.build`) 7.4 s of it before, 4.2 to 4.7 s now. A tap walks; a press and hold on the player or an enemy opens the action wheel (flicking down turns it to its other side); a second tap within 350 ms and 60 pixels of the first (going by when
   the taps happened, so a slow frame between them doesn't matter) turns it into a run, as does
   a Shift-click. **Tapping an enemy** sets the player on them where they stand (an `engage`
   order with `stand`, `NET_VERSION` 98: battle.js strikes them while they're in reach, a bow's
   shot or a blow's, and doesn't go after them; out of reach, whoever is in reach is struck, as
   standing), ringed as their target; tapped twice, the player runs up to them, into reach of
   what's in hand; Attack, at the top of an enemy's wheel, walks up to them. Tapping whoever the
   player's going after, or the player themselves, while they're walking or running anywhere,
   stops them where they are (game.js `#halt`: still set on whoever they were after, where they
   stand). With Auto target lock on, whoever's tapped is locked on too, and stays the player's
   target as they walk off (*Locked on*). Where the player and someone else overlap on the screen, a tap's the other's: the
   player's counted 6 pixels further off (`#whoIsAt`), whichever's looked at first, so a tap on
   whoever stands just beyond their head, the camera behind them, is theirs. The attackers'
   icons down the right side do the same for whoever each is, held
   walking up to them (*Those attacking the player*). A drag turns the camera round the player
   (and tilts it). A swipe up that starts on the player (40 pixels up within 600 ms, mostly up)
   turns them the way the camera looks (over the ground) and sends them straight ahead that way,
   running while their stamina lasts and then walking (an `ahead` order, which turns them as
   well as setting them off), with the ring where they'll stop; blocked straight away, it's
   refused with a sound (still turned that way). That same `ahead` order is what held input comes
   out as (app/steering.js): W, A, S, D or the arrow keys, and a thumb stick in the bottom left
   corner. Forward is read off the camera, as the swipe up reads it, so turning the camera turns
   what forward means while a key is still down; two keys together give the way between them, and
   a stick's angle goes through whole, so diagonals need nothing of their own (which is why a
   stick suits this where four buttons wouldn't). The order is given again as that way turns (past
   about 7 degrees), when the walk or run changes, and every half second besides; a `stop` order
   goes when the last of the input is let go. Held input's order reaches only 30 metres ahead
   (`reach`, steering.js `HELD_REACH`), not the 400 a swipe up looks along: given again every
   half second, it never gets there, and that near, the way's all on navigation tiles already
   baked round the player (`BAKE_AHEAD`), where looking 400 metres along each new way baked tiles
   on the spot, stalling the game a fifth of a second or more at a turn of the stick (measured
   steering a minute round two worlds: up to a second, and 39 to 44 of 120 orders longer than a
   frame; with the 30 metres, none over 1.5 ms, the player walked just the same). Nor does the
   minimap ring where an order held input gives reaches, a little way on ahead of them, as if
   they were going there. So no held key crosses the wire, only the way it adds up to, and the
   host still decides where they get to. Held keys run, as in most games, and Shift held along
   with a way walks (a click walks and a Shift-click runs, as before); the stick runs pushed past
   seven tenths of its reach. Out of breath (the battle's `exhausted`), held input walks on the
   way it's held till a quarter of their stamina is back (steering.js `RUN_AGAIN`), and only then
   runs again: asked to run again at once, it would sprint a moment on the little got back since,
   run out again and stutter between the two, "Out of breath" said each time. The stick
   keeps to its corner rather than springing up under the thumb, and only its own circle takes
   touches, so the rest of the view taps and drags as before; or, with **Stick under your thumb**
   (Game options, under Thumb stick, off to start with), its zone is the bottom left of the
   screen (up to 380 by 340 pixels) and the stick springs up wherever the thumb lands there, the
   way it's pushed measured from that point, and goes back to its corner let go (the camera
   study's recommendation 7: Apple's guidelines, and fewer glances and less drift measured with
   it), tapping there walking the player no more. **Thumb stick** in Game options (on) puts it
   there, and it's there from the start (tapping still walks, anywhere but its circle; turned off
   when it was off till asked for is forgotten once, for the new default: save.js
   `stickDefaults`); turned off, it goes, and tapping alone walks. The keys steer whether it's
   shown or not, nothing is said of the stick in the opening hint while it's off, and a pause
   lets go of whatever was held. A thumb on the stick isn't waited on for its lift alone, as a
   Action Bar press isn't (*The Action Bar*): a phone's Safari doesn't always say a finger's
   lifted, and a stick left held ran the player on with nothing touching it, the next thumb on it
   ignored. A thumb down on it while another's held takes over from the one lost; it's let go of,
   the player stopped, as the stick no longer keeps the pointer (`lostpointercapture`), as the
   page's closed (`pagehide`), and 0.1 s after every finger's off the screen (press.js `BARE_MS`),
   if it went down before then. Each one lost is kept in the debug log ("Press lost", game.js
   `#pressLost`). Nothing else takes the stick's touches from it (what lies over
   its corner, the hint and the floating words, takes no touches), and its circle doesn't blur
   what's behind it, which a phone's GPU did afresh every frame. *The mouse pointer*
   (app/pointer.js): with a mouse (a fine pointer that hovers: a touch screen has none), it's a
   little sword over the whole page, so it's easy to find on a big screen of grass: a steel
   blade, a gilt guard, outlined dark (drawn by scripts/build-pointers.js into
   `client/images/pointer/`, at 1x and 2x for a sharp screen). Over the view it shows what a
   click there would do (game.js `#aimAt`, tap()'s choice in its order without doing any of it,
   looked at again every tenth of a second while the mouse is over it, as what's under a still
   mouse moves too): its blade lit red over an enemy, a speech bubble over someone to talk to (or
   a player to trade with), an arch over a door, the stairs or the guild's portal, and a hand
   over something on the ground to pick up or search, or the war table; the plain sword over
   the ground. Its badge sits in the sword's free corner, so where it points, its tip, never
   moves. Shaken (four or more turns back within 0.7 s, each after 30 pixels one way, 500 pixels
   in all: a sweep however fast, a circle or a wiggle isn't one), its blade glows gold and it
   grows half again, staying lit 1.5 s after the shaking stops, as the operating systems' shake
   to find does (macOS, KDE's shake cursor, Windows' Find My Mouse). It's the system's pointer,
   set by CSS (styles.css: `--pointer`, and `--pointer-view` over the view), never drawn by the
   game, so it never trails the mouse; over a button it's the sword too (the button lights as
   before), and where you type, the text cursor. **Sword pointer** in Game options (Graphics, on)
   turns it off for the system's own; **Large pointer** (off) makes it half as big again, 44
   pixels, as the game accessibility guidelines ask: a choice of size, not one size for all. The heads-up display
   (app/hud.js) shows the player's name and health in the bottom right corner (and, once
   they've registered with the adventurers' guilds, their rank there by their name: a chip of
   its metal, Copper to Mithril, docs/WAR.md M8; the thumb stick,
   unless it's turned off, in the bottom left; the zoom buttons, which Game options also leaves off, take that
   right corner and send the card up above them; all of them go up over the Action Bar in a
   fight, above), with an orange
   stamina bar under the health bar while stamina isn't full, "Out of breath" when a run
   ends for want of it, the minimap (in the top left corner; the spellbook, journal, pack and
   menu buttons in the top right), bars over the other characters (the target's lit red, and
   over the rest), and the damage each blow does. A bar's full size within 12 m of the player's
   character, and beyond that smaller and fainter evenly with the distance, frame by frame as
   either moves, gone at the edge of sight: 60 m by day, less far in the dark, as far as the
   player sees there (light.js `sightAt` and `playerSight`, as the battle has it: 36 to 48 m at
   night;
   `PLATE_SIZE`, `plateScale`). So how big and how solid a bar is says how near its character is.
   They're placed in the order of precedence (*Who comes first*, above; game.js
   `#barsOverHeads`), the first over the rest and all of them under the buttons, and **one that
   would lie under those before it isn't shown** (hud.js `Covering`): once more than half of it
   is under them (`PLATE_COVER.covered`; each bar's taken to be as big as its kind's drawn,
   `PLATE_BOX`, not measured on the page), so a file of soldiers seen end-on has a few bars, not
   a stack of them. Never hidden: the bar of the one the player's set on, those of the other
   players in their party, those of their own (a hired adventurer, a creature tamed, called or
   raised) and their party's own, and that of whoever's attacking them. One hidden comes back only once less than three tenths of
   it is covered (`clear`), and nothing changes twice within half a second (`hold`), so none
   flickers as two change places. It's everyone's bar that's hidden so, not only a soldier's: a
   wild creature's, a townsperson's, another player's, a fortification's. The party's icons
   are as they were. A soldier has a bar only
   within 60 m of the player (and 6 m further once it has one; the one the player's set on
   wherever it is): a hundred in an invasion each had one in the page, most of them past where
   a bar's drawn at all. A body's stood on its ground the frame it's put down (drawn that frame,
   built in full in its crowd figure's place, or come through a door: game.js `#place`), so its
   bar is over its head from that frame. It used to be at no height till the frame after (a
   body's stood on its ground as the frame's bodies are gone through, and these are put down
   after that), its bar drawn for that frame hundreds of pixels down the screen, out on high
   ground, where, lying under someone else's, it would then be kept hidden half a second; and a
   first mend, giving no one a bar on the frame they were put down, made a soldier's bar blink
   off for a frame each time its body was built in full in its crowd figure's place. Each bar
   is put where the camera that draws the frame sees its head: the camera's matrices made as it's
   placed (view.js `#place`, and again as the greater spells shake it), not only as it's drawn, so
   a bar no longer trails its character by a frame as the camera turns (it shook, the more the
   faster the turn and the nearer the character: a companion at the player's side worst).
   Messages
  are told across the middle of the screen for a few seconds (hud.js `message`: news of the war,
  requests, spells learnt, standing and rank), 28% of the way down, as wide as their words up to
  the screen's width but 16 px a side (and 640 px), so a phone held upright reads a few full lines
  rather than a tall column of two or three words to each (styles.css `#banner`; it once wrapped
  at half the screen); taps go through them
  (but for an Undo's button) to whoever's under them. A little X at a message's top right puts it
  away at once (a target bigger than it looks, for a finger; drawn, not a letter, so a message's
  words are only its own: the user, "Provide a little X in the top right of the box to dismiss
  them"); it's still kept for the journal. In a fight they're kept clear of those
  fighting, the player, who they're fighting and whoever's after them, each where they are on
  the screen with their name and bar over them (game.js `#clearOfFight`, `MESSAGE_CLEAR`): where
  a message would cover one of them, it's moved up under the buttons along the top (and the
  minimap, on a screen so narrow it would reach under it), or else down over the Action Bar,
  or else to the left of the screen or its right, a little up from half way (the player and
  their foe one over the other down the middle; left of the attackers' icons), whichever is
  clear of them and the icons (or covers least of them), staying there while that's clear, eased there (moved as it is, its width kept), and back once
  the fight's over (hud.js `keepClear`, `messagePlace`). The last ten are kept for the journal
  (journal.js `keepMessage`, `MESSAGES_KEPT`): its Messages tab, at its top, shows them, the
  newest first, each with how long ago it was told, and the same message told again running
  counted ("2 times, last 5 min ago"); its Journal tab goes back. Refusals and the like,
  shown less than two seconds ("Can't do that.", "Out of breath": `KEPT_FROM`), aren't news and
  aren't kept, nor one shown till the next ("The picture was lost…").
  **A foe slain** that's the player's to be told of (one they or a follower felled, or one they
  fought in the last 30 seconds: game.js `#ours`) isn't told across the screen: "The wolf is
  slain!" rises off its body as it hits the ground, in red and a little bigger than what's picked
  up (styles.css `.damage.slain`), from its hips where it lies (a beast's, its body; one drawn in
  a crowd, without bones, 30% of its height over where it stood: `#lying`, `SLAIN_RISES`), and
  isn't kept for the journal (game.js `#slain`). Its body off the screen, or behind the camera, it rises over the
  player instead. A foe of note (creatures.js `notable`: an elite, a dungeon's boss or mini-boss,
  a perilous place's own or a site's or lair's master, a wyvern) is still told across the screen
  and kept, as before (the user: "Keep the full popup for major enemies such as elites, sub
  bosses, and bosses").
  **What a felled foe had on it** (a soldier's or the town orc's gold and things, straight into the
  pack: host.js `#loot`) rises over the player as what's picked up does ("+9 gold, healing
  draught", game.js `#gained`), not said across the screen, and is kept for the journal ("You find
  9 gold, healing draught."; the user: "Make the gold loot message from soldiers and the town orc
  rise up over the character as well").
5. **The menu** (the menu button, or Escape) pauses the game (unless others are playing in the
   world too: then it says "Others are playing: the world goes on.", and no one can stop it for
   everyone, its host and a server world's owners neither; docs/WAR.md rule 6): Resume, Invite others (the world opened
   to others: a code, and who's come), Game options, or back to the title. Joined to a world on
   a server and alone in it, the menu stops it too (its `hold`), and so does the page hidden; with
   anyone else in, neither does (the user: "if there are more than one player in the game in a
   network game, the game cannot be paused except by an action taken in game options by the
   host"). **Game options** is a list of its groups, at the top,
   each a page of its own, short enough to see whole on a phone without scrolling (the user:
   "Move the buttons for the game options menu to the top from the bottom. Organize the menu
   into submenus so the scrolling isn't as long"):
   - **Action Wheel and Bar** (first, the user: "make the menus that support editing the action
     bar more accessible. Under Game Options, make them the first category called "Action Wheel
     and Bar""): the Action wheels page (the player's own, a foe's and their followers': *The
     action wheel*) and the Action Bar page (*The Action Bar*).
   - **Graphics:** the Visual quality slider (Low, Medium, High) and the Adaptive switch
     (Keeping up, above; under it, what it's drawing while it keeps up, that a phone's saving
     its battery and asking for 30 frames a second, and that the quality chosen smooths edges, or
     doesn't, only once the game's next loaded: the picture's drawing surface is made smoothed or
     not when the game loads, world/view.js, so the rest of a level changes at once and its edges
     then; `app/graphicsnotes.js`), full screen while playing (below), screen shake, and with a mouse the
     sword pointer and under it, while it's on, the large pointer (*The mouse pointer*, above).
   - **Sound:** a switch that turns all the sound on or off, and a slider (0 to 100%) for each
     bus: sound effects, environment and music (a sound plays as the first two are moved, to
     hear how loud).
   - **Controls:** the thumb stick, and under it the stick under your thumb; **Tap/Click to Move**
     (on to start with: a tap or click on the ground walks the player there; off, only the stick,
     the keys or a controller do, so a tap meant for the stick or a click beside the keys doesn't
     send them off, while tapping someone, an enemy, a door or what's dropped still goes to it and
     the minimap and the world map still send them: game.js `tapToMove`; on a touch screen, the
     stick and it are never both off, the other turned back on: main.js `keepAWayToWalk`); the
     zoom buttons; and the minimap (off, the compass in its place: above).
   - **Camera:** Camera follows, Opening fly-in, the battle cam, Find the way through, Camera
     turning, Camera tilting and Invert tilt (*The camera's settings*, above).
   - **Gameplay:** the Auto-snag switch (off to start with) and under it, while it's on, what it
     takes (its own page: docs/WILDS.md *What they leave*); Auto target lock (on to start with:
     *Locked on*, under *Those attacking the player*); Auto Target (on to start with: the same
     place); Show whom foes are on (on to start with:
     the rings, dots, counts and taunt marks, *Whom each foe is on*); Resist all summons;
     and Mercenaries, a page of its own: Mercenaries' chatter (on to start with: their words over
     their heads, docs/WAR.md *Mercenaries that grow*) and Mercenaries can die (off to start
     with: the world's rule, `RULES` `mortal`, which only the world's host's player or an owner
     can change: main.js `showMortal`, game.js `mayRule`, `setMortal`).
   - **Debug log** (below).

   Each page under the main one has an arrow back (‹) at the left of its heading and Back at its
   foot; both, and Escape, go back a page (main.js `menuBack`, `MENU_PAGES`), to the group's
   button, focused (Action wheels and the Action Bar back to Action Wheel and Bar, what auto-snag
   takes to Gameplay; the Action Bar opened from a fight back to the game), and from the main page to
   the game. Escape pressed again and again with nothing else done between, the browser closes
   the menu itself after a couple, whatever the page asks (Chrome's close watchers): the game's
   resumed then, as Resume does, never left stopped with no menu up.

**Full screen while playing** (on to start with: Game options; app/fullscreen.js): the game asks
the browser for the whole screen whenever play starts or carries on from a tap, click or key
(Continue, a character chosen or made, Resume), or on the next tap on the game if it's playing
without (play started with no tap, as `?play` or joining a world does; Resume by Escape, which
browsers don't take as asking): asked once the tap's done all it does, and not for one that opens
a window or pauses (the menu button, the pack, M for the map), as the page gone full screen after
a window's opened covers it (still there to be tapped, though not seen). A window that opens as
it's being granted all the same is opened again over it. It's left going back to the title, or
turned off. Left any other way while playing (Escape, the browser's own button, Android's back,
another app), the game pauses, as the menu button does, and Resume asks again. On a phone it's locked to landscape too,
where the browser allows it (Android). Browsers grant it only straight after a tap, click or key,
so it's asked only then (`navigator.userActivation`), never to be refused in the console; and
not at all where the page may not have it: an iPhone keeps full screen for videos, so there's no
switch, but a word that a game added to the Home Screen plays without Safari's bars.

If the browser takes the picture away (as phones do when short of memory, or switching apps), the
game pauses and says so ("The picture was lost…"); when it's given back, what was drawn into (the
light the materials reflect, the shadows) is made again and the shaders compiled again, and the
message goes. Once the page has let go of its copies of what's on the graphics card (*What the
game holds*, below), which is soon after the world's first drawn, the drawing can't be given them
again: the page is loaded again instead, where the player was ("The picture's back. Loading the
game again…", main.js `onRestored`), and the title has Continue as them. A host with others in
their world loses them then, as on any loading. A frame whose work throws an error is told once in the console, and the world is
still drawn; a piece of a settlement that fails to build is left out, the rest built without it.

Up to six characters are kept in the browser's local storage (save.js), each under an id of its
own (eight letters and digits): `pellagos.<id>.save` is `{ version, id, hero, seed, created,
played, world }`, where `hero` is `{ name, shape: { macro, details }, look: { skin, eyes, hair },
weapon }` and `world` the id of the world they're in (null for none); and beside it, under
`pellagos.<id>.` too, what goes with them wherever they go: what they've grown into and carry
(`progress`), their action wheels, the last messages they were told (`messages`: `[{ text, at,
times }]`, the ten newest), and what they've been told once and needn't be again (`told`:
`["spoils"]`, the first loot a fight left them: docs/WILDS.md *What they leave*).
`pellagos.characters` is `{ ids, last }`: those kept, and the one played last.

Up to eight worlds are kept beside them (above, "Characters and worlds on this device"),
each under an id of its own: `pellagos.<id>.about` is `{ version, id, name, seed, created, played,
places }`, `places` saying, by character id, each one's place in it (`{ id, created }`); its war
is `pellagos.<id>.world`. What it keeps of each character is under their place's id: what's been
said (`talks`), what they've found of the world (`explored`), where they stand (`standing`), their
followers, map pin, where they were (`place`) and how (`vitals`). Everything's marked with when
whatever it's of was started and the world's seed, and is read only for that. `pellagos.worlds` is
`{ ids }`. A character kept before worlds were apart has their world made for them under their
own id, and their place in it too, so all that was kept stays where it was. Settings (the minimap and sound switches, the three volumes, the camera's, debug mode and its
controls) are in `pellagos.settings`, the same whoever's played; those for how the player plays
(`PLAY_SETTINGS`: auto-snag and what it takes, the target lock, saying no to summons and invites,
the battle cam, finding the way through, tilt inverted and the greater spells' shaking; not how
the camera follows or turns by hand, which go by the device) are kept by a world server with a hero it keeps too, and taken up from it as
they come in (above), so they're theirs whichever device or browser they play on: each web
address the game's opened from keeps its own (a home-screen app, a browser and a server's two
addresses each their own).

Kept before there could be several (`SAVE_VERSION` 1), the one character had the keys to itself
(`pellagos.save`, `pellagos.progress`...). It's moved under an id of its own the first time the
title's shown, as the one played last, with everything kept of its world (by its seed: a new
character's first keys could be marked a moment out from it, and were lost on loading; not now,
nor for the one moved). If what's under the old keys comes back, as the same character (when it
was started, its seed), it's let go.

**Where they were** is kept in `<id>.place` (save.js `savePlace`: `{ x, y, facing }`, metres out
in the world) whenever the game stops: paused (the menu), quit to the title, the page hidden (another
app on a phone, another tab) or closed (`pagehide`), and every turn of the war (a minute of play)
besides, should it stop some other way. Inside a building, it's the step outside its door; down,
it's where they'll get up. The next time, they carry on there (game.js `place`; the land's built
round it as it loads), facing as they were, or on the nearest square that can be stood on within
eight; if none can, where the world puts them. They still get up at home if they fall. A world
joined to someone else's keeps nothing of this here: that world remembers it, by their own id.

**The war's turn is kept just after its frame** (main.js `saveSoon`): each minute's saves (the
world's snapshot taken, encoded and written, the legends, and where and how the player is: five
things written to the browser's storage, 1 to 2.5 ms up to three hours into a world and 2.6 to 8.6
after, measured in Node) are done in a task of their own after the frame the turn came in, which
has the turn's own work in it, not inside it; at once when the game stops, the page is hidden or
closed (`keepPlace` does whatever's waiting first), so nothing's lost for the wait. **A save the
browser refuses** (its storage full, or taken away as the game's played) is said once, plainly:
"This browser has stopped keeping your game: its storage may be full. What happens from here may
not be saved." (save.js `hearRefusal`). Every save after a character's first went unlooked at
before, and a game could stop being kept with nothing said.

**How they were** is kept with where they were, at the same moments, in `<id>.vitals` (host.js
`vitalsOf`, save.js `saveVitals`): their hit points and stamina; what lingers on them after blows
(poison, a burn, a bleed...: each's kind, how hard it hurts, how it shows); the spells lasting on
them (Levitate, a ward, Reflect...: and how far grown, and whether they cast it themselves); their
boons (a sharpening, a blessing, a Stamina Boost, a courtesan's afterglow with its roll); and how long till each ability and spell can be
used again. Each's kept by what's left of it, in the world's own time, which stands still while
the game's stopped: so the next time, it's as long as it was, however long they were away. It's
put back as they join (host.js `restoreVitals`): their boons first (a Stamina Boost doubles the
breath they can have), then their hit points and stamina (no more than they can have now), the
rest with what was left of it. Anything the game no longer knows is let go, and nothing lasts
longer than it can (a boon its own time, an ability its wait); a boon's what the game says it
is, not what was kept (an afterglow's roll no more than the most a roll can be, nor less than the
least). Fallen when kept, they get up whole, at home. A Scroll of Safety being read
isn't kept: read again. A world joined to someone else's keeps nothing of this here either: that world remembers it.

A save of another version, or one naming a weapon the game doesn't know, is ignored rather than
misread; if the browser won't store anything (private browsing), the game still plays, it just
forgets.

## Debug mode

The switch on the title screen turns on an overlay (app/debug.js) on every screen, until it's
switched off (in the game, under the minimap). It folds away to just the frame rate. It shows:

- the frame rate, the screen's refresh and the most the quality level draws, a graph of the last
  120 frames' times (green under a sixtieth of a second, amber under a thirtieth, red over), and
  how long each frame's update and drawing take on the CPU;
- what was drawn: draw calls, triangles, points; geometries, textures and shader programs in
  memory; the quality level, pixel ratio and drawing buffer size;
- the GPU (where the browser says) and how long it takes to draw a frame (`world/gputimer.js`: the
  browser's timer queries, `EXT_disjoint_timer_query_webgl2`, where it has them, most desktop
  browsers and few phones yet; each read a frame or more later, once the GPU's done, never waited
  for, and only while the overlay's shown), the JavaScript heap (Chrome), the screen, cores and
  memory;
- the battle: its time, how many steps each frame ran, projectiles in flight, how strong the
  player's side is as the wild weighs it (its strength S, the opposition F set against it, and how
  many players and allies are counted: docs/WILDS.md *A side's strength*), how many characters
  and creatures were drawn that frame, how many of them were posed in it and how many cast a
  shadow, and how many soldiers in their crowds ("Bodies 38 drawn  12 posed  9 shadows  0 in
  crowds"); and each character's place, hit points, stamina and what it's doing (with its speed,
  running);
- how much was downloaded and how long each group took, and how long each part of the world took
  to build;
- the debug controls: a field battle, an invasion, the Behemoth of the Rift, burnt houses, and a
  rare encounter (*Rare encounter*: Deal, debug mode's sample ahead of the player; Inside, its
  inside sample on the dungeon floor they're on: docs/WILDS.md *Rare encounters*, *Inside*);
- the downloader (app/fetcher.js, which fetches the models the game downloads only as they're
  wanted, in the background): what it's fetching and how far it's got, its rate and what the link
  has carried (each part as the browser timed it, Resource Timing's, not as the page heard of it:
  a page busy drawing heard late, the link seemed slower than it was, and downloads were paced
  down to it), alone or together, the queueing delay it sees (the round trip over the least lately),
  how many files are queued, done and failed, and why it's holding off (the game starting, a player
  joining, the link coming back) or fetching only what's needed (saving data).

Its controls change the quality level, the render scale (drawing fewer pixels), whether the sun
casts shadows, and show the squares characters walk on (blocked ones red) with everyone's path
(out in the world, the 160 squares round the player, shown afresh as they go).

**Field battle** musters two armies of 10 to 200 a side before the player, the way the camera looks
(core/host.js `FIELD_BATTLE`, the host's `fieldBattle` command and event), each in a line of battle
(the battle's *Lines of battle*): the player's people's ahead of them, its rear 8 metres off, the
orcs' (the humans', for an orc) beyond, the two fronts 48 metres apart, facing each other. Each
army's mixed as a standing army's is (core/formation.js `MIX`: two fifths shield line, a quarter
archers, the rest two-handers, casters and healers), each soldier carrying what its people's carry
in its role (`ROLE_ARMS`), casters casting their people's school's spells and healers healing
(`soldierOf`). The two march to meet halfway and close with each other. The player's people's
fight beside them; the others are everyone's enemies. Once either side's all fallen, those left
stand 20 seconds, then go as soon as they're not fighting, their lines with them; and five minutes
after it was mustered, everyone left in it goes (`FIELD_BATTLE.linger`, `lasts`, the host's
`fields`: kept in its snapshot), so a world a server keeps for weeks isn't left holding every field
battle's victors. It's for seeing how many this device draws and plays smoothly, out on open
ground: in the world, and only in a world the player opened (not one they've joined), or in a world
server's world by its owners, if its rules allow them the debug commands.

**Invasion** brings an invasion to the town or city the player's in, now, of the band chosen (any
of the five, the corsairs too away from the sea) or as one due would come (the host's `invade`
command: docs/WAR.md *Invasions*), on the same terms.

**Burnt houses** burns the six houses nearest the player in the town or city they're in, as the
Behemoth of the Rift burns them as it's turned back, back-dated so they're halfway through the
stage chosen (burning, burnt out, framed or roofed: the host's `burn` command; docs/WAR.md *Burnt
houses*), on the same terms.

## The debug log

Game options' **Debug log** (app/telemetry.js) keeps the last five times the game froze, slowed,
hit an error or crashed, the newest first, each with what was going on then, to be copied and sent
to whoever's looking into it. It's kept in the browser's storage (`pellagos.debuglog`), and
across loads, till it's cleared. It's sent nowhere but to a world server whose world the game fell
over in, unless that's turned off (*Crash reports*, below).

Each event says which copy of the game it came from: its code (`code`, the commit's first 10
digits, and `built`, when it was put together; app/version.js, written in as the site's put
together: .github/workflows/pages.yml, scripts/stamp-version.js; "dev", with no time, for a copy
run from the repository) and its assets' release (`build`, app/assets.js: it changes only when the
models and pictures do, so it can't say which code it was). A crash says the code of the page that
fell over, from its notes, not of the page that found it. So does the log as copied, at its top,
and the Debug log page, above the events ("This copy: code 9c6a608eb2, put together ...").

- **A freeze**: 200 ms or more without a frame, while playing and in view. Either a frame's own
  work took that long, kept with where its time went (its phases, marked as the frame goes:
  the battle's steps, setting up, everyone moved and posed, the effects and the HUD, the world
  round the player, the buildings' insides and their folk, the bars over heads, drawing); or the
  time went between frames, the page busy with something else (collecting its garbage, a worker's
  word handled, the browser held up), kept with the frame before's phases. With what the graphics
  card was given meanwhile (`made`, since the frame began, or the frame before for time between
  frames): the shaders made, how many of each by their material's type and name (three.js
  numbers each program as it's made, so the newest when a frame begins is all that's kept), and
  what they were for (`made.for`, the game asked only then, `madeFor`: each material using one,
  and what it's on and in, by name: `MeshStandardMaterial: body < home:guild-1/receptionist`,
  as a material's name is often none), and how many more textures and geometries it holds; a
  frozen frame that made a dozen shaders, or sent forty pictures, says so.
- **Slow going**: the middle of 3 seconds' frames under 30 a second, with each phase's time on
  average over them.
- **An error** no one caught, a frame's work failing (app/game.js `#fault`) or a promise refused,
  with its stack; or **the picture lost** (WebGL's context taken back, as a phone short of memory
  does).
- **A crash**: while playing, in view, a few notes of how it's going are written every 2 seconds
  (`pellagos.alive`: how it's going, the frames before, the slow work and errors lately, when
  the page wrote them, `pageAt`, ms since it loaded, as the slow work's `at`), and marked closed
  when the page is closed, hidden, or the game's paused. Loading again and finding them unclosed,
  the game fell over (a phone's browser loads the page again when it runs out of memory): kept as
  a crash, with those notes, what the game held then among them. With them, how what was held went
  over the minute before (`trend`: at each of the last 30 notes, what was held all told, the
  graphics card's, the sounds', the bodies', the floors', the models' and the character kit's own
  copies, the heap where it's told, how many
  bodies and actors, and the memory guard's level, `guard`: rising as more are dressed, or jumping
  at the end; the guard coming and going every minute or so would be it undoing its own work,
  *The memory guard*), and the work begun lately
  (`begun`: the last six, each written down as it takes its first step, `pellagos.working`, core/
  steps.js `Steps.begun`; one begun after the last notes, `afterNotes`, was likely under way as the
  page fell, as a step of it taking half a second can be, the page never back from it to say so).
- **Memory**: what the game holds passing 768 MB, 1 GB, 1.5 GB, 2 GB or 3 GB, once each, or the
  page's heap past 80% of its limit (where the browser tells), with what holds it.

Each event says how it was going (`Game.telemetryState`: where the player is, the quality and
share of pixels drawn, how many drawn in full, the bodies drawn, posed and standing in, the
actors and avatars, draw calls, triangles, geometries, textures and shader programs, the frame
rate and update and drawing times, playing together or not, what the game holds, and the
device), the last 60 frames' times, and the slowest work done a step at a
time in the 30 seconds before it: each step of one taking over 20 ms is named (core/steps.js
`Steps.slow`: a crowd's figure, a character dressed, a building got ready, the minimap painted, a
beast sculpted; and the fortifications and stockades drawn, twice a second, when that's slow;
and in the battle's steps, a player's way's navigation tiles baked on the spot, and a dungeon's
levels made, as it's come near; and each of the battle's steps itself, and the handling of what
it brought, by the news it brought, `a step of the world (roused 23, open 5, join)` and
`handling the world's news (gone)`: app/game.js `#handleTimed`; and anyone dressed at once,
`dressing player p2 at once`), with when (`at`, ms since the page loaded). Where
the browser says what ran (Chromium's long animation frames), a freeze has the scripts too, the
longest first: each one's file and place in it, its function and what called it; that's the
nearest to a stack a freeze has. Each kind is kept at most every 20 seconds, so one bad patch
doesn't fill the log; and one that wouldn't be kept is never worked out (`#due`), so in a patch
where every frame's a freeze, how it's going isn't asked of the game each frame, only to be
thrown away (in Chromium, 109 times a minute before, the log's own cost in those frames 1.3 ms on
average). It costs a frame a dozen clock readings; the rest is only done when something's kept,
or every 2 seconds for the notes, and those after the frame, in a task of their own, not in it
(`aliveSoon`: a frame's shown only once its work's done; and not written if the game's closed or
hidden meanwhile, which would leave notes unclosed and a crash found that wasn't one). The
bodies' own copies (`heldOnPage`) look at each material's pictures by the properties known to
hold them (looked for again only when the material's version changes), not at every property of
every material: in a town of 13 bodies, 0.34 ms where it took 0.88.

**What the game holds** (`Game.memoryNow`, in each event and in the debug overlay's *Memory* and
*Held* lines): the page's JavaScript heap where the browser tells (Chromium's; Safari tells
nothing), what the graphics card's been given (world/gpumemory.js: buffers, pictures with their
levels and faces, and render targets with their samples, in bytes, told at the WebGL calls that
give it them and take them back, wrapped on the context; never a frame's draws, so it costs
nothing a frame. A compressed picture, a bought model's or a prop's, is counted by its blocks,
16 bytes or 8 for each 4 by 4 texels or more, as three.js r186 gives it: storage for every level
with the compressed format, then each level's blocks. It was counted at four bytes a texel, a
format the counter didn't know, so a 1024 by 1024 picture with its mipmaps came to 5.33 MB
where it holds 1.33 (0.67 in ETC2 without alpha), and the crash reports' graphics card totals
were that much too high wherever bought models and kits were in view: the memory guard's marks
were set against those. And a buffer that's gone with nothing said is counted out once the
browser collects it (a `FinalizationRegistry`): three.js gives one back only when its geometry's
disposed of, and a body's index, made again as what it wears changes, is simply let go, so the
count only grew, 3.5 MB over 24 bodies), the sounds' decoded copies and the samples and recordings kept to make them
(audio/sound.js `memory`: the browser holds decoded sound outside the heap it tells of; the
recorded sounds' MP3s among them, kept to decode them again: *Kept decoded to a budget*, under
*Sound*), the way-finding's WebAssembly (core/navigation/recast.js `wasmBytes`: it grows as
tiles are baked and gives nothing back), the bodies' own copies on the page (`bodiesMB`: their meshes and pictures,
kept to be posed and painted again, each counted once: world/release.js `heldOnPage`), the
buildings' floors' (`interiorsMB`: theirs the same way, the hidden ones never given to the
graphics card, counted again only when one's built or let go of or its wares come in, game.js
`#interiorsHeld`; "floors'" in the overlay), the models' and the scenes' as they're read
(`modelsMB`, beasts/model.js `modelsHeld`: their shapes, their clips' keys, and their pictures
and their skins' till the graphics card has them, each file once; what the bodies drawn from a
model share with it is counted with the bodies, not again; "models'" in the overlay: one read
near its lair and never drawn from was counted nowhere till 2026-11-11), the character kit's
(`kitMB`, characters/kit.js `heldByKit`: its wardrobe's pictures, each garment's and each
outfit's, its looks of eye, and the body's and the skin atlas's own data; "character kit's" in the
overlay; let go of, all that's idle, as the memory guard goes up a level: `letGoOfIdle`), all of them
together, and how many bodies, chunks, interiors and crowd kinds are kept, and the beasts' looks
kept (how many, their sculpted bodies' and folded pieces' size, and how many none is drawn on:
beasts/sculpt.js `kept`, WILDS.md *Let go of when none is drawn*). A compressed picture (a
model's, a scene's, a kit's: KTX2) is counted as its levels' bytes, as compressed as the page
holds them, and as nothing once it's let go of: counted as four bytes a pixel till 2026-11-11, a
1024-pixel ETC2 picture of 0.67 MB was 4 MB, so one knight of the Bell in view added some 60 MB
to the bodies' that wasn't there, and a floor's bought furniture as much to the floors'. Where the heap isn't
told, the bodies', the floors' and the models' copies stand in for it in the total, the least of it: in Chromium, playing on
in a town while 30 bodies were dressed took the heap from 325 to 485 MB and the page's own
resident memory to 1.2 GB, the bodies' copies growing about 4.5 MB a body, three-quarters of the
heap's growth, over a fixed 300 MB or so of the world's own. On a phone the graphics card shares
the phone's memory, and what the page has given it counts against the page: on an iPhone, where
the browser tells nothing of the heap, it and the bodies' copies are most of what can be seen.

**Letting go of what's on the graphics card.** What's given to the graphics card is drawn from
its copy, and the page's copy would only be read to give it the same again. For what nothing on
the page reads once it's made, the page's copy is let go of once it's there (world/release.js, on
three.js's `onUpload` and `onUpdate`): each chunk's undergrowth meshes (kits/wilds.js) and hedges
(kits/hedges.js), with their bounds worked out first (culling's done by them); everything merged
into the art's one material (town3d.js `joined`: the start town's blocks, each chunk's
settlement's buildings, a stone bridge, an aqueduct, each building's inside once it's shown; a
capital's buildings were 40 MB of corners over its chunks, and the start town's blocks and kit
houses 13 MB, held twice over), each merged mesh's box worked out first too, for whatever asks
how high it stands, and `kept` asked of `joined` for anything that would read one after it's
drawn (nothing does: what's built again, a house burnt or the house kit read, is built from its
pieces); a chunk's land's own features (kits/wilds.js `featureMesh`), its trees' crowns' shells
(kits/trees.js `Woodland.plant`) and its ground's corners (ground.js `chunkGeometry`: made again
from the chunk's heights when it's drawn coarser or finer), with the ground's triangles where
they're the chunk's own, but not those every chunk drawn a metre apart shares, which three.js
takes off the graphics card with any chunk thrown away that drew with them and gives it again
from the page's copy; the ground's splat pictures (ground.js); the buildings' and props' picture atlas (art/engine/atlas.js), with the
copy kept to hand it to the next atlas made (`prepareAtlas` resolves with nothing: a promise
keeps what it resolved with, and the game's build kept its promise of the layers in a closure
for the whole game, 15 MB the graphics card had long had); the buildings' name boards and hanging signs and the
roads' fingerboards (kits/signs.js `textureOf`: each its canvas, left a pixel square; a board was
2048 by 330, 2.6 MB on the page; a capital's 38, all sent, were 63 MB on the page, besides 63 MB
more of them on the graphics card at full size than at Low's half, a player's iPhone let go of in a
cat folk's capital, 2026-11-10); every picture of a bought model, a scene and a kit, as its file's
read (art/engine/models.js `releasePictures`, `releaseCompressed`: a KTX2 picture's levels, as
compressed as the graphics card keeps them, so the page's copy was as big again: 2 to 10 MB for a
creature's kind on a phone, about 21 for an ants' nest's nine kinds and 22 for Bellhaven; one
nothing's drawn with yet keeps them, its only copy; its levels are left as new, empty ones, and
marked to be sent again it isn't, as a keep's wall and floor are for each of its levels,
world/dungeons3d.js `setKitPicture`; the labs keep theirs, the castle lab sending them again at
other sizes); and each of the game's characters' own skin, 4 MB of
colour and 1 MB of bumps at High (`Character`'s `release`, for those the game dresses: painted
again, as a disguise or a change of look does, it's sent and let go of again; and held a quarter
the size while the body's small on the screen, as its outfit's pictures are: CHARACTERS.md,
*Pictures at the size they're seen*); and an outfit's two pictures, but its colour at the least
size, which a crowd's figure is made from (world/crowd.js: from a character of its own, given
that; one whose skin's been let go of is coloured by its material there). A garment's own
picture, which outfits are put together from, is kept on the page till it's been unused half a
minute, then painted again when it's wanted (characters/wardrobe.js; CHARACTERS.md, *What the kit
lets go of*). Not the lab's (saved as a template: `skinCanvas`), nor a mesh that's merged,
cloned, posed or bent. The two workers that turn KTX2 pictures into what the graphics card takes
are let go of too, once nothing's been read for a minute (art/engine/models.js `KTX2_REST`,
`restingAfter`): each holds the transcoder's WebAssembly, whose memory grows to the biggest
picture it's turned and never shrinks, counted by nothing, and three.js kept them for good; the
next model read has them made again, a few hundredths of a second (`e2e/models.spec.js`). What each body keeps that's the same for every body of its build is kept once for them all:
its skin's bones and weights as drawn, where its picture is and where its face's moves are kept
(`skinningOf`, by the body's data: one attribute of each for every body, so the graphics card's
given each once, 0.33 MB a body before; taken off a body's geometry before that's let go of, as
three.js lets go of the graphics card's copy of every attribute a geometry has), and the moves' compiled tracks only once a move's first played (characters/
actions.js `tracksOf`: all of them were compiled as the page loaded before), each track's numbers
in one run, key after key (`compile`, `width` of them a key), not an array for each key: tens of
thousands of little arrays, 12.4 MB for every attack, rest, emote, draw and put-away, 3.3 MB so,
the same numbers; and the triangles hidden under what a body wears are a bit each, not a set of
their numbers (14 MB for 34 bodies) nor a byte (438 KB for 16; 55 KB so). Thirty seconds into the start town (headless
Chromium, High, seed 1) the bodies' own copies on the page were 348 MB before and 307 MB after, the
page's heap 748 MB and 687 MB, and the graphics card's 201 MB and 209 MB (the pictures of what the
camera sees sent while loading, not when first looked at), what the game holds all told 988 MB and
935 MB; most of what's left on the page are the skins of the folk dressed inside buildings the
player isn't in, kept till they're seen (no longer dressed: *Getting buildings ready*). And Recast's WebAssembly (the navigation meshes) starts with
16 MB, not the 64 MB it was built with: its static data and stack are under 100 KB, and it grows as
the meshes want more, in the page and in the navigation worker both (scripts/vendor-recast.js
patches the vendored module's memory section: scripts/wasm-memory.js). Turning the camera all the
way round where the game starts (Chromium, High), the page's array buffers held 316 MB before and
234 MB after (Recast's memory 48 MB less, the meshes and pictures let go of 34 MB; the debug
overlay's *Memory* line 572 MB, 487 MB after), and the navigation worker 48 MB less again; the
JavaScript heap's objects, about 58 MB, and what the graphics card holds, about 165 MB, are the
same.

**Sent as it's built, not when it's first looked at** (world/sending.js). three.js sends a mesh's
corners and pictures the first time it draws it, and draws only what the camera sees. So what
was built behind and beside the camera waited: a quarter of a minute into the start town, 9.1 MB
of undergrowth, 1.7 MB of hedges and eleven chunks' ground pictures (2.9 MB) were still to send,
all of them in the frame the camera first turned round, and what the page lets go of once it's
sent it kept till then. Now what's newly built is drawn once wherever the camera looks
(`sendSoon`: each chunk's meshes as it's shown, each tile of its undergrowth, its buildings as
they're merged, its rocks and its ground drawn again, a sign painted again; the start town's
blocks, trees' shells and smoke, banners and lights), in a pass of its own after the frame's
(`sendSome`, which the view calls each frame once it's drawn): the next of what's waiting put on
a layer of its own with the lights the frame's camera sees (all of them, so three.js draws each
with the shader it has for it and makes no other), culled by nothing, and drawn into no pixel at
all (a scissor round none of them), so the picture's as the frame left it; the shadows aren't
drawn again for it, and the renderer, the scene and the meshes are left as they were. It's a
pass of its own, and not a frame in which they're simply not culled, so that none of it counts
among what the frame draws (`renderer.info.render`, put back as the frame left it: the labs' and
the browser tests' counts of draw calls and triangles are the frame's alone) and none of it is
drawn into the sun's shadows. And it comes after the frame, not before: the frame has drawn the
shadow maps its lit shaders read, and a map just made (the first frame's, a lamp's just set to
cast) has nothing in it till then, which the graphics card refuses to draw with
(`GL_INVALID_OPERATION`, the sampler's kind and the picture's at odds). No more than 2 MB of
corners go a frame (`SEND_SOON`, a mesh with fewer counted a quarter of a megabyte for its
pictures), so the land round the start, all built before the first frame, goes over the first
second or so of play; what the camera does see meanwhile is sent as it always was and takes no
turn, what's hidden (a tile of undergrowth not yet near, a chunk still being drawn) waits till
it's shown, and `view.sentAhead` counts what's gone this way. In the start town (headless
Chromium, High, seed 2) 157 meshes go in the first 9 frames, 8 a frame, the frame's own draw
calls and shaders the same through them. And with what else was done with it (every merged mesh
let go of, the town's trees the woodland's, the buildings' corners shared, the shadow maps'
colour a byte): the page's copies of the town's, the chunks' and the insides' meshes and
pictures (`heldOnPage`) were 142 MB as play began and 95 MB once the camera had turned all the
way round, and are 57 MB from the first second, the camera turned or not; and the graphics card,
the camera turned all the way round, held 300 MB by the counter and holds 243 MB (corners 76 MB
and 59 MB; pictures 222 MB and 182 MB, by a counter that no longer takes a compressed picture
for four times its size, gpumemory.js).

**The undergrowth, built only as it's wanted.** A tile of undergrowth that's never drawn never
reaches the graphics card, so the page keeps its copy: grown for every chunk within 64 metres,
four tiles a chunk, a third of them were built out past the 56 metres where any of it shows, for
nothing but to be held. Now each tile is built only once it's within 64 metres itself (chunks3d.js
`UNDERGROWTH.ahead`: 8 more than where it's first seen), shown or hidden as soon as it's made (not
drawn once far off before the next frame hides it), and each of its vertices is 36 bytes, not 56
(above). Where the game starts (Chromium, High), 24 tiles are built rather than 36 (850,000
vertices rather than 1.5 million; 29 MB of them rather than 82), the page holding 21 MB of them
before any's drawn rather than 69, and none once the camera's turned all the way round rather than
36 MB (12 tiles never drawn); the graphics card's buffers then 72 MB rather than 88. In the woods
130 metres west, likewise, 5 MB of the undergrowth's copies were held rather than 40 (4 tiles
built, not yet in sight, rather than 15), and the graphics card's buffers were 99 MB rather than
128. The picture's the same, but for a pixel here and there on an edge.

### Crash reports

When the game falls over while the player's in a world on a world server, the debug log goes to
that server the next time they come into the world, for its admin to look into (app/crash-
reports.js; docs/SERVER.md, *Crash reports*). It's on to start with: Game options' Debug log page
has **Send crash reports**, which turns it off.

- **Which world:** loading again, the game finds the crash (above), and where the player was
  (`pellagos.inworld`, *Back into a world*: `rejoin.js lastInWorld`, read before going back in's
  asked, however long ago it was written). If that's a world on a world server, written within 30
  seconds of the crash's notes (`CRASH_REPORTS.near`: it's written every 10 seconds while they're
  in it), the crash was in that world. A friend's world, their own open to friends, one they'd
  left, or none: there's no server of theirs to send it to, and nothing's kept for sending.
- **What:** the debug log as it stood once the crash was kept (`telemetry.log()`: the crash first,
  then whatever was kept before it, and which code this is), the same as **Copy the log** gives.
  Past 240 KB (`CRASH_REPORTS.bytes`), the oldest events besides the crash are left out.
- **Waiting:** it waits on the device (`pellagos.crashreports`), for that world on that server
  alone; the newest five (`CRASH_REPORTS.kept`), each for a week at most (`CRASH_REPORTS.within`).
- **Sent:** once the player's welcomed into that world (going straight back in, or coming in any
  other way later: main.js `sendCrashes`, from `playServerWorld`), each waiting for it, the oldest
  first, by their session there (`ServerClient.reportCrash`, `POST /worlds/:id/crashes`). Taken,
  it's let go of; refused for good (not one, too big, no such world: `REFUSED_FOR_GOOD`), let go
  of too; if the server can't be reached or is busy, it waits for the next time.
- **Turned off:** nothing more's kept for sending, and any waiting are let go of. The debug log
  itself keeps the crash as ever.

## Measuring a device

The debug log keeps only what went wrong. To know how a device keeps up, every frame of some
minutes of play is counted: a **measured run** (app/measure.js, app/measuring.js; generated/
multiplayer_scaling_plan.md, Stage 0). It's asked for by the link the game's opened with, and by
nothing else: `measure=<name>` beside whatever else the link says, and `minutes=` for how long (12
unless said, 30 at most, a part of a minute will do):

- `/?play&seed=1&measure=alone&minutes=12` for the quick start;
- `/?join=CODE&measure=friend` for a friend's world;
- `/?measure=eight-spread` and then into a world any other way (a world on a server, from **Worlds
  on servers**): the first game under way from the page is the one measured.

Without `measure` in the link nothing of it runs: its code isn't read (main.js `measure`), no game
has a meter (`game.measure` is null, one test of it a frame), and nothing's kept or sent. Its two
modules aren't among what's downloaded before the game starts either (they're not in the manifest,
as the Action Bar's set-up isn't): they're fetched when a link first asks for a run, so that load
needs the network.

- **The run** begins once the game's under way and is as long as its frames' own times add up to,
  so a game stopped (the menu open with nobody else in the world, the page put away) stops the run
  with it. Another game come to from the same page (another world gone into) carries the same run
  on. A name is kept to letters, digits, dots and dashes, forty at most.
- **One quality throughout:** Adaptive is off for the run whatever Game options says (main.js
  `applyViewSettings`), so the level and the pixels drawn don't change under what's measured (but
  for the run's own two probes, below) and everyone's drawn in full. The level is the one chosen (or suggested, left to the game), or the
  link's own `&quality=low`, `medium` or `high`. The memory guard still acts, as it does for a
  player; the report says its level.
- **What's counted** (measure.js `Meter`), each frame: its interval (ms since the frame before),
  its work (the game's own, as the debug log times it: telemetry.js `lastInto`), each of the debug
  log's eight phases (`PHASES`: the world's steps, setting up, the bodies, the effects, the world
  round the player, the insides, the bars, drawing), and on a frame that played steps of the world
  the ms one took (`perStep`: the steps phase over the steps played; a joined game's steps caught
  up after it are counted among the steps, their time in the phase after). Each goes into a
  histogram whose buckets are 4.4% wide (`MEASURE.per`: 16 to a doubling, from 0.05 ms to 3.3 s),
  so a percentile read from one is within 2.2% of the time it stands for; the worst is kept as it
  was. Counting a frame makes no object, array or number (the frame's times are written into the
  meter's own array), so measuring gives the device no garbage to collect.
- **Heat** (`MEASURE.heat`; the report's `heat`): a phone that warms up slows its processor down,
  and Safari tells a page nothing of it, so it's read from the frames: the middle of their work in
  the twelfth minute over the middle of it in the second (of a run of another length, its last
  twelfth over its second: `windows.cool`, `windows.warm`). 1 is no warmer; 1.25, a quarter longer
  for the same work. Null where either stretch had fewer than thirty frames (a run cut short
  before its last twelfth).
- **The graphics card or the processor** (`MEASURE.probe`; the report's `gpuBound`): for the twenty
  seconds up to 6:00 and up to 11:00 the game draws 0.7 of the pixels each way, half of them (the
  meter's `probing`, put into effect by game.js `#measured` with the view's `adapt`, the picture
  a little softer meanwhile), and the frames then are set against those of the twenty seconds
  before (`windows.probes`: `before` and `during`, each how the frames came, the mean of the
  quickest 95 in 100 of their intervals so the hitch as the picture's resized doesn't count, and
  the middle of their work). Frames that came in nine tenths of the time or less for half the
  pixels were waiting on the graphics card: `gpuBound` true (for the run, if either probe says
  so). Frames that came no quicker were held by the processor, or weren't held at all, on the
  screen's beat already: false. The probes end before the twelfth minute begins, so heat is told
  from frames drawn whole. Only in a run of three minutes or more (of another length, the same
  shares of it: a thirty-sixth of the run up to its half and up to its eleventh twelfth), and
  null where a stretch had fewer than thirty frames.
- **What's held** is read every two seconds, as often as the memory guard reads it and no oftener
  (`MEASURE.every`; game.js `#measured`: just after a frame, and on a phone the guard's own
  reading, so measuring walks the bodies about no more than playing does), counted as the guard
  counts it (`#held`: the graphics card's, the sound's, the way-finding's and the page's own
  copies, not the heap).
- **The report** (`Meter.report`, JSON; under 48 KB for fifteen minutes however the times fall):
  the run's name, when it began, which code and assets, the quality, the share of the pixels,
  `hz` (how many frames a second the browser was asking for: a run on a phone saving its battery,
  30, isn't one to keep), the map, whether joined or hosting, how many players, actors and bodies,
  the guard's level and the device (as the debug log says it: the browser, the screen, the
  drawing's size, the cores); `seconds` measured and whether it was `done`; over the run, `frames`,
  how many came more than 33, 50, 100 and 200 ms after the one before (`over`), `stepsPlayed` and
  `stepMs` (the ms a step took on average), the draw calls a frame (`calls`), the most held
  (`heldMB`), `heat` and `gpuBound` with the stretches they're told from (`windows`), and each
  series' count, mean, p50, p95, p99 and worst (`total`); a row for each
  minute (`rows`: the same counts, and each series as `[p50, p95, p99, worst]`), the last a part of
  a minute if the run ended in one; each series' histogram (`histograms`: its first bucket with
  anything in it, then each bucket's count; `percentileOf` reads any percentile back); and every
  reading of what was held (`held.mb`, MB, one every `held.every` seconds).
- **On the page:** how long's left is counted down at the top of the screen ("Measuring alone:
  11:32 left", index.html `#measure`, brought up to date once a second, outside the frames); the
  report as far as it's got is kept on the device every ten seconds (`localStorage`
  `pellagos.measure`, `MEASURING.keep`: the last run's, one), so a run the browser ends early, the
  tab closed for what it held, leaves what it had measured, the readings of what was held to the
  last ten seconds among it; and the screen's kept awake where the browser lets a page ask
  (`navigator.wakeLock`, asked for again whenever the page comes back into view; where it's
  refused or there's none, the run goes on, and the screen's the owner's to keep awake). Measured
  through, the report's kept as it ended, the screen let go, and the words say so.
- **Where the report goes** (main.js `measureDone`): in a world on a world server, to that server
  as the run ends, by the player's session there (`ServerClient.reportMeasure`, `POST
  /worlds/:id/measures`), for its admin to read on the management page (docs/SERVER.md, *Measured
  runs*); the words say "sent to" the server. It's sent whatever **Send crash reports** says: the
  link asked for it. A run that never got to send it, the browser having closed the page for what
  it held or the server out of reach, waits on the device (`pellagos.measure.waiting`: which
  server and world, and when the run began) and is sent, as far as it got, the next time the
  player's welcomed into that world, whatever link they came by (`sendMeasures`,
  measuring.js `waitingMeasure`); taken, or refused for good, it waits no longer. A run begun
  after it takes its place, sent or not. With no server (the quick start, a friend's world), or to
  have it anyway, **Copy results** beside the words copies the report as JSON (where the browser
  won't copy, as on a page over plain http, it's shown selected, to copy by hand), and **Close**
  puts the words away.

**Measuring a phone, and where it gives up.** The steps the owner follows on the iPhone (the link
to open, for how long, what comes back and where it's read) are in docs/SERVER.md, *Measuring a
phone*. The same run, left going with `&minutes=30` until Safari closes the page, is how the
game's own count of what it holds is set against what iOS says it killed the page for (Console's
`jetsam` lines, Web Inspector's Memory timeline): the report kept every ten seconds carries the
count read every two (`held.mb`) to within ten seconds of the end, and is sent when the phone's
next in the world. The memory guard's marks (*The memory guard*) are reset from that.

## Device tests

Every performance test and soak that has to be run on a device itself is a **device test**
(client/js/app/devicetests.js): a preset of a measured run (*Measuring a device*, above) with what
it's judged by. They're run from the debug overlay (Debug mode, on the title screen), under
**Device tests**. A test that needs a device belongs here: add its preset and its checks to
`DEVICE_TESTS`, and the menu, the pack, the results and the server's table all have it.

**The tests** (`DEVICE_TESTS`, in the order the pack runs them):

| Test | What's run | Minutes |
|---|---|---|
| `solo-low`, `solo-medium`, `solo-high` | The quick start alone, at each quality: the baselines | 12 each |
| `crowd-25-full` | 25 scripted heroes, every one a full character (the plan's Phone C0) | 12 |
| `crowd-100` | 100 scripted heroes, four in full and the rest in their crowds: Stage 5's gate run (5-11; Phone C2, C7, C8) | 12 |
| `crowd-100-casting` | The hundred, each casting a heal every few seconds (`&casting=1`, app/gathering.js `cast`; Phone C9) | 6 |
| `soak-crowd` | 30 minutes among fifty heroes, left to the game to draw | 30 |
| `here` | The world as it is, measured where the player stands: a real crowd on a world server, a battle | 12 |
| `p2-shadow` | Phone checkpoint P2, in a lockstep world on a world server: this game's frames asked for and held to its copy (`needs: "lockstep"`, `asks: "shadow"`) | 5 |
| `p3-mirror` | P3, in a lockstep world: everyone else drawn from those frames, not from the copy (`asks: "mirror"`) | 4 |
| `p4-forecast` | P4, in a replicated world: walking, sprinting and fighting, the forecast's corrections counted (`needs: "replicated"`) | 5 |
| `p5-session` | P5, in a replicated world with a second device: a dungeon, a party, the page put away and brought back | 10 |

**What each is judged by** (its `checks`; a result's verdict is its worst check's):

- *Every test:* the plan's phone frame threshold. It ran its whole length; frame time's 95th
  percentile is 25 ms or under (up to 33 is **amber**: reported, not failed); under 1% of frames
  over 50 ms; heat (work late in the run over work early) 1.25 or under; memory counted 400 MB or
  under. A browser asking for fewer than 50 frames a second (a phone saving its battery) is amber.
- *`crowd-100`:* Stage 5's gate beside them. Median frame 16.7 ms or under; 300 draw calls a frame
  at the most; the players adding 60 or fewer over this device's `solo-low`; the bodies' phase
  3 ms or under at its 95th percentile and never over 50 ms.
- *`crowd-100-casting`:* their spells adding 40 draw calls or fewer over this device's `crowd-100`.
- *`soak-crowd`:* memory at the end no more than 1.15 times memory at the start; the memory guard
  at rest.
- *The checkpoints* (the scaling plan's P2 to P5): `p2-shadow`, at least one frame held to the
  copy and no difference from it; `p3-mirror`, the hero looked ahead from the mirror at least
  once, and its frames' 95th percentile within 3 ms of this device's `p2-shadow` (amber over
  it); `p4-forecast`, the hero commanded at least once; `p5-session`, the page put away and
  brought back and the view taken again, at least once each (amber otherwise). What's heard from
  the server is held to 20 KB a second, gate (a)'s line for a client (amber over it). The
  forecast's corrections and the round trip are reported, not judged: the plan gives them no
  line but "no worse than lockstep".
- A check with nothing to judge (no heat on a short run; no baseline on this device yet; no
  shadow frames from a server that sends none) is **noted**, not failed: run the baseline and
  it's judged from then on.

**What a result says of the link and of the device.** A run in a world joined keeps what its
link was over the run (`netOver`, from `Game.netAbout` as the run begins and ends; a measured
run's report has it as `net`): how the world's played (`netcode`), the round trip as it ended
and the worst of its last trips, how late the world's words came, KB a second heard, the
shadow's frames compared and differences, how often the forecast looked ahead and put the hero
right (by half a metre to two, by more, at once) and by how much at the most, how often the
world or view was taken again, and how often the page was put away. A run alone keeps none of
these. Every result keeps its device's **topology** (`topologyOf`, from `Game.deviceAbout`):
system, browser and its version, the graphics card as the browser names it, the screen, the
page's size and the size it's drawn at, pixel ratio, cores and memory as told, touch, the
largest texture, the connection as the browser tells it (its kind, `4g` and the like, Mbit/s,
round trip, data saving), and whether the game's installed to the home screen. It's the kind of
device, never which one: the browser's agent itself isn't kept.

**Capture Critical Testing Data** (the overlay's **Run Critical Tests**; `DEVICE_CRITICAL`,
`criticalFor`; main.js `debug.tests.critical`, `testHere`). The device's side of the server's
feature of the same name (docs/SERVER.md): the list of runs development is waiting on from real
devices, each one of the tests measured where the player is. One tap in a world on a world
server plays every one that world can, in turn, four seconds apart, and each is sent to that
server as it ends: `p4-forecast` then `p5-session` (15 minutes), in a replicated world, as every
world is unless its server's switched to the backup. (`p2-shadow` and `p3-mirror`, which need a
lockstep one, were on the list till 29 December 2026 and can still be run singly.) What a test asks for is switched on as it begins and
off as it ends (unless the page's own link, `?shadow` or `?mirror`, asked for it), and the
overlay says what to do meanwhile and which runs this world can't play. The list is managed as
the server's is (contribution.md, section 2): an entry's added when a real device's numbers are
wanted, and taken out once they've come back and been read.

**Running them** (app/debug.js; main.js `debug.tests`):

- **Run** runs the test chosen. One from the quick start loads the page again as its link says
  (`testLink`: `?play&seed=1&...&measure=<id>&minutes=<n>&test=<id>`), so a game under way is left;
  `here` and the checkpoints begin at once where the player is (a checkpoint only in a world on
  a world server played as it needs).
- **Run the pack** runs every test from the quick start in turn, unattended (96 minutes): each
  ends, its result's kept, and four seconds later the next begins by itself (`&pack=` carries the
  rest). When the last ends the page goes back to where the pack was begun.
- As a test ends, the countdown's place says its verdict and which checks weren't met, and the
  result's kept on the device (`DeviceResults`, localStorage `pellagos.devicetests`: the newest
  40): the test, when, the device's kind (`deviceName`: an iPhone by the models its screen could
  be and its system's version, "iPhone 14 Pro, 15 or 16, iOS 18.1 (393x852 @3)"; Safari says no
  more of the model than its screen's size, which several models share, so it's a guess among
  them (`IPHONE_SCREENS`), and none for a phone set to its zoomed display. Another phone or
  tablet by its kind and screen, a computer by its system and browser), a few numbers
  (`numbersOf`) and each check.
- **Results** shows this device's results as text in the overlay, with the last run's whole
  report, to select; **Copy** puts them on the clipboard at the tap. This is how results come
  off a device with no server.
- **Send results** sends those not yet sent to the world server the player's on. They're also
  sent by themselves as a test ends in a world on a server, and on next coming into a world
  there, if the server's said it takes this player's (docs/SERVER.md *Device tests*).
- `&quick=<minutes>` beside a pack's link, or on the page a test's run from where the player
  is, measures each for that long instead (the browser tests).

## A crowd of heroes

What a town full of other players costs a device can't be seen until there's a world with that
many in it, so a game played alone can be given one: the **crowd harness** (app/gathering.js;
generated/multiplayer_scaling_plan.md, `5-1`). Debug only, and asked for two ways:

- `crowd=N` in the link, beside the quick start: `/?play&seed=1&crowd=25`. With a measured run
  beside it, `/?play&seed=1&crowd=100&measure=crowd&minutes=12` is Stage 5's gate (main.js
  `gatherIfAsked`: the first game the page opens, once it's under way; without `play` the link's
  `crowd` does nothing).
- **Crowd of heroes** on the debug overlay: 10, 25, 50 or 100 at a time with **Gather**, and
  **Send away** for all of them (app/debug.js; `game.gather`, `game.ungather`).

What comes:

- **Scripted heroes, as players.** Each is joined to the world as one who'd joined it would be
  (core/host.js `join`), so each is a full character, drawn as another player's hero is today, and
  counted wherever players are. Their ids start `crowd-`.
- **Mixed peoples and gear** (`gatheredHeroes`): of each people a hero can be in turn, left out the
  ones the player's own is at war with, so no one sets on them; each with one of the weapons a
  character can start with, what such a character starts with on, and over it a helm, armour, a
  cloak, gloves, a belt and the rest, each for a share of them, some fine. Made from the world's
  seed with the game's seeded numbers: the same heroes every time, in every browser.
- **Walking about** (`Gathering.step`): they're stood within 6 squares of the player, and each is
  told somewhere new to walk within 14 squares of the player every 6 seconds of the world's time,
  give or take 4, a third of them at a run (`GATHERING`). So they keep up with a player who walks
  off, and none is marked away. While the player's inside somewhere they stand where they are.
- **How many** (`GATHERING.most`, `touch`): 200 in all, 100 on a touch screen. Asked for more,
  as many as there's room for come. Till `5-2` a touch screen had 25 at the most, as many full
  characters as a phone holds; now those past the room are drawn in their people's crowds
  (*Other players in their crowds*).
- **How many of them are in full** (`&heroes=room`, `all` or a number, beside `crowd=`;
  `game.othersInFull`): as a game has it unless said, all of them but on a touch screen.
  `/?play&seed=1&crowd=100&heroes=4` is a hundred with four in full. `&plates=dom` has their
  bars as pieces of the page, as they were (*Plates in one draw*).
- **Where it's refused:** in a world joined, or one opened to others (the game says why), and
  anywhere but out in the world. A world opened to others with a crowd in it has them sent away
  first: they're no one's to send to another game.
- **Nothing's kept.** A game played alone is made afresh each time, so they're gone with it; sent
  away, they leave as a player leaves. While they're in the world it isn't one player's alone, so
  the menu doesn't stop it (`host.pausable`).
- **Run only when asked for:** `app/gathering.js` is read the first time a crowd's asked for, and
  no game has one till then (`game.gathering` is null). It's among what's downloaded with the
  game, so a phone that has the game kept needs no network for it.

**What a measured run says of it.** The report's `world` carries `gathered` (how many of the
harness's heroes were in it) beside `players`, and `drawn` what the last frame drew (`calls`,
`triangles`: the renderer's own count). The steps played and the ms one took (`stepsPlayed`,
`stepMs`, and each minute's) matter more here than anywhere: the device steps the hundred heroes
itself, and a page playing its own world plays two steps a frame at the most, so a slow step
slows the world, and its frames may look better than a real crowd's would. Read the frames
beside the steps: twelve minutes hold 14,400 steps.

**The numbers before** (`e2e/crowd.spec.js`, which notes them on its run: 25 heroes at Low, here
drawn in software, so they say what's drawn and stepped, not how fast a phone is). The player alone in the start town: 81 draw calls and 217 thousand
triangles a frame. With the 25 about, all in view: 328 draw calls and 416 thousand triangles, so
each hero costs some 10 draw calls and 8 thousand triangles at Low, and the 25 are three quarters
of the frame's draw calls; 377 MB held by the game's own count. A hundred so would be a thousand
draw calls, against the gate's 60 for players: what `5-2` onward is for. The phone's own numbers
are the owner's to take, with the gate's link.

## Performance

A frame draws the town (the blocks of it in view: a draw call or two each), the ground (one draw
call) and two characters (a body, garments and hair each, about 35,000 to 45,000 triangles at
the game's hair detail), and again from the sun for shadows. In the taproom there are nine
characters (the folk casting no shadows): about 220 draw calls and 630,000 triangles; only the
characters on the player's map are drawn or animated. The tavern's folk aren't built before
the game starts (they were about three seconds of loading on a desktop computer): only seen
inside, they're built as any other building's folk are, a step at a time once the player's at
its door (`tavernFolk`), with whatever time's left after any building the player's coming near
and only while none is (so that its folk's skins aren't kept waiting behind theirs in the skins
worker), the screen kept dark while the rest are built if the player walks in first (and all at
once only when the game starts inside, while it's loading). In headless
Chromium on "high", from opening `?play` to playing: 14.0 to 18.2 s before, 10.9 to 14.3 now.
Anyone who comes into view while playing (soldiers,
the folk of a building near, the wild's people-shaped creatures) is built a step at a time
within the frames' budget (CHARACTERS.md, *Built a step at a time*): the longest step 10 to 40
ms on a desktop, where each was one piece of 300 to 800 ms. Their skins are painted meanwhile in a
worker (CHARACTERS.md, *Skins painted elsewhere*), so a town's guards are all out in about 4 s of
frames and a tavern's folk in about 3 (headless Chromium on "high"). Soldiers and creatures are
drawn the nearest the player first (`#nextEnlistee`): one begun further off is put by for one
nearer, and taken up again after, and one waiting on its skin lets the next nearest be built
meanwhile, so an enemy by the player isn't left undrawn while guards across the town are built.
The wild's creatures are always drawn so, never all at once: drawing everyone the host has
(`#mirror`: a player come or gone, a building let go, a corpse taken away) leaves them to it, as
a pack just put out dressed in one go held a frame up for seconds on an iPhone. And no one a
dungeon's walls stand between is drawn till the player comes to them (`#walledOff`): a level's
foes, woken while the player's on the level above, nor the world outside's while the player's
down in one; a level's own are drawn as the player comes to it, with more of the frame while
the screen comes up from black (an iPhone that went down into a cave dressed the 36 foes of the
level below at once, none of them seen, and Safari closed the page).
Someone still being built when the player comes onto their map is put where they are when
they're drawn. A beast's body is sculpted and its pieces folded a step at a time too, the first
time each of its kind's three looks is wanted (WILDS.md, *Built a step at a time*): about 70 ms
(up to 310) in one piece before, now steps of half a millisecond (a few longer, up to 18: the first built, its code compiled then), then kept. On phones the quality level draws
fewer pixels and thinner hair and uses smaller textures, and debug mode shows what each costs.
With the world round the town, in the browser tests' views a frame makes 80 to 150 draw calls
and draws 180,000 to 260,000 triangles, in the town or out of it, shadows included (the world's
trees are culled one by one, so only those in view are drawn). Starting as each people, on a
phone's quality, a frame is 70 to 95 draw calls and 160,000 to 200,000 triangles in their town
(the elves' about 390,000, among its great trees), and 85 to 105 draw calls and 220,000 to
350,000 triangles out in their homeland. Looking level towards the horizon shows more of the world
(an orc's town: 136 draw calls and 300,000 triangles); looking up into the sky, less (about 100
and 240,000). The sky's dome is one draw call; the birds one a kind flying; a wyvern or the
drake in the air about 18,000 triangles in seven draw calls, casting no shadow. A chunk is
drawn a step at a time within each frame's budget (the longest step a few milliseconds on a
desktop): walking across the world, no frame's streaming takes over 8 ms there. The near camera
sees 160 metres; past that, the far land out to 1, 2 or 4 km (low, medium, high), in four to
eight more draw calls and about 50,000 more triangles (the view, *The far land and the haze*).
Everything that can be is built once: the town is merged, shaders are compiled while loading
(the far land's and the sky's with the rest's, drawn first as they are; and a character,
creature, wyvern or drake that comes later has its compiled before it's first drawn, hidden till then: `View.prepare`, in the background where the browser can, so a kind not
seen before doesn't stall the frame it appears in; the birds each have their own colour from the
start, so their shader's the one compiled while loading), the pictures of what the camera sees are
sent to the graphics card while loading too (`View.upload`, after the shaders: three.js otherwise sends
each in the first frame it's drawn in, and the first frames wait on them all), and the loading
waits till the graphics card has them (`View.settled`, a fence looked at between frames: what's
sent is only on its way, the browser's graphics work being done in a process of its own, and
would otherwise hold up the first frames still), and someone coming
into view (made, come into the player's building or near them, or the camera turned to them) is
kept hidden till theirs are sent, two a frame (`SENDING`, app/game.js `#sending`: a skin and its
bumps are 5 MB, and a building's dozen folk all sent in the one frame held it up); those out of
sight (a building's folk the player's outside), or out in the world out of the camera's view (3
metres round them, for their shadows), aren't given room on the graphics card till they're
wanted. In headless
Chromium (High, seed 1) the draws before play begins took 9.2 s before and 3.8 s after, with
0.6 s more of loading sending the pictures, particles reuse two buffers (uploaded and drawn only as far as the highest one alive, and not at all with none: they were 192 KB a frame, 6,000 points drawn, whatever was alive), blood on the ground is one instanced mesh, and projectiles and
effects add no lights. Battle damage costs a texture lookup or two a pixel on each character,
and a small texture (a megabyte) each, uploaded again only when a blow lands or a wound heals.
Each frame works out the place in the world of only what's shown (`View #updateShown`: the
scene's own update is off), not the floors and folk of the buildings got ready near the player,
hidden till they're gone into: 1,300 of a town's 2,200 nodes, 0.52 ms a frame down to 0.10 in
headless Chromium. The bars over the others' heads are placed only for those who have one, from
where the canvas is on the page, kept till it's resized (`View.toScreen`): reading it after a
bar's been moved made the browser lay the page out again, once for everyone in sight, every frame
(5–6% of a steady frame's JavaScript; now under 1%). How big a bar is where its character stands
is worked out first, and one with none there (past sight, dead, on another map) has its head
neither found nor put on the screen, where every one was, every frame; a bar's shown or hidden
on the page only when that changes. Characters are posed only as often as
they're seen, each pose cheaper (see *Characters in the world*): a frame's JavaScript in headless
Chromium at 1280 × 720, the median and the 90th percentile, went from 2.3 and 4.1 ms to 1.3 and
2.1 in the town, 2.6 and 4.7 to 1.9 and 3.0 in the taproom (nearly everyone there's big on the
screen: that's the cheaper poses), and 2.3 and 5.9 to 1.4 and 2.4 walking out of the town.

**The frame's own jobs** (app/game.js `#update`; the performance review of 2026-11). What a frame
does besides moving and drawing everyone is spread so that no one frame carries much of it:

- **The jobs done a couple of times a second** (the fortifications near drawn, the soldiers
  marshalled, the boss's bar, the bodies' budget, who's shut in, the folk's room, the throng,
  what's heard, the criers, sizing up, the doors; the models looked for every 2 seconds) each
  have their own share of each half second (`PACED`, a twentieth of a second apart; app/clocks.js
  `nextSlot`), kept to whenever each is done, and one that comes due on a frame that stepped the
  battle waits for the next (`clockTurn`; never one asked for now, its clock set to 0). They all
  began at 0 and were set back to the same half second by the same arithmetic, so one frame in
  thirty did all of them, for ever, and a third of the time that frame stepped the battle too.
- **Whether an enemy's close by**, for the guard stance, is kept for each character and worked
  out again every quarter second (*Characters in the world*, above), not asked of everyone for
  everyone every frame.
- **What's held is read once every 2 seconds, after the frame** (*The memory guard*, above).
- **What follows the battle is looked at as the battle steps**, not every frame (`fresh`,
  app/clocks.js `followsNow`): the allies near, whether the player's in a fight (for its music),
  the party's icons, the Action Bar's state, the enemies list, and what lingers on anyone while
  nothing does. They change twenty times a second and were worked out sixty. Looked at on the
  frame after one that stepped (so a step's own frame is the lighter), at once after anything the
  player tells the battle (`#command`: a tap answers in the next frame), every tenth of a second
  whatever (a joined game waiting on its host), and every frame while the game's played on by
  hand (`advance`, as the browser tests play it). **Those after the player** (alive, on their map,
  set on them or striking at them, their enemies) are found once then and kept (`#afterMe`) for
  all who ask every frame: the arrows at the screen's edge, the message kept clear of the fight,
  who the camera frames, the Action Bar, the enemies list; each used to look through everyone for
  them, and who the camera frames asked everyone's standing before anything cheaper. Measured in
  headless Chromium, a field battle and an invasion with the player in the fight, played as
  frames play it: 161 looks in 480 frames, the list kept the same as one looked for afresh.
- **The HUD's lasting pulses move only opacity and transform** (styles.css): the glow round
  whoever the player's set on (for the whole of every fight), their legendary weapon's charge
  full, a hell rift's tear. Each animated a shadow or a filter, which a browser paints again on
  the page's thread every frame; now the glow at its brightest is a layer of its own behind the
  icon (a pseudo-element), faded in and out, which the browser does by itself. They look as they
  did: set still at the start, middle and end of a beat, old beside new in headless Chromium, the
  pictures are 0.5 to 2 of 255 apart on average (`test/pulses.test.js` holds what moves). The
  party's icon of whoever's chosen to help and a Prismatic chain's Action Bar slot still animate
  their shadows: both clip what's inside them, so a glow of their own would need another element
  round them; they pulse only while one's chosen, or a chain's next spell is on the bar.
- **The HUD keeps what it last showed.** A character's stamina, told for everyone in sight every
  frame, is compared as numbers with what was last told before anything's looked up in the page,
  its bar found once and kept with its plate (`#setStamina`); an Action Bar slot filled with the
  same as last time is left (quickbar.js `fillSlot`). And what a message is kept clear of that
  doesn't move with the fight (the screen, the message's size, the buttons, the minimap, the
  Action Bar, the enemies list: six boxes read from the page) is measured again only when what
  decides it changes, and for a moment after (hud.js `#messageRoom`): read every frame straight
  after the enemies list was written, it made the browser lay the page out again each time.

## Testing

- `test/setpieces.test.js`: settlement layouts (farmsteads, hamlets, villages, towns, cities and
  capitals, 50 of them): the same for a seed, more built the bigger the place, a tavern in every
  hamlet and bigger, and a tavern, church, smithy and guild in every village and bigger, round the
  market, each with an id of its own, taverns named once each, a farmstead's one farmhouse,
  every street joined to the market and every way out, every house turned to face its street
  (at over 40 angles) with its front walked up to from the market, no building on another or on
  a street, each blocking the squares under it and hiding what's behind it (props not), main
  streets leaving the ways asked; the lizard folk's lagoon crossed three ways at least whatever
  roads come in, every square of it walked on under a walk, no outbuilding in it, and every door
  that's gone into reached from the market; the exact sums matching Math's; and castle layouts.
- `test/world.test.js`, `test/combat.test.js`: the world's layout and pathing on many seeds,
  what hides what's behind it (houses, landmarks, trees) and what can be seen over (props), and
  the battle: walking open ground in a straight line (facing one way the whole way, never more
  than a centimetre off the line), keeping clear of walls and turning only at corners; reach in
  every direction, line of sight (seeing and shooting over barrels, not through walls), attack
  timing, projectiles, damage rolls,
  staggering, death and respawn, the orc's patrol, chase and giving up, running (its speed,
  speeding up and slowing down, charging), stamina (used, got back, running out, never below
  none or above its most), spells (heal rolls, stun freezing the orc and calling off its blow,
  the cooldowns, every reason a cast fails), going straight ahead (to the first wall,
  sprinting, then walking with no stamina), and a simulated minute on a generated world.
  `test/overworld.test.js`: the world outside (blocked off its edges, the same chunks however
  they're come to, the town set in just as it was made with everything in it moved, its streets
  carried on as roads, water blocked but seen over, bridges walked over, trees as thick as their
  land has them and of its kinds, clear of roads and water; a way out of the town along the roads
  across many chunks, found quickly; the player walking out into the world; chunks made quickly;
  the other settlements laid out as the world near them is made, the same every time, set in as
  they were laid out, each piece with one chunk, and the plan's roads carried on to their
  streets' ends; each people's castle and places set down clear of roads and water, each square's
  land looked at once).
  `test/chunks.test.js`: the world drawn round the player (a chunk a step at a time, hidden till
  it's whole, no more than one begun a frame; one half drawn thrown away when the player's gone,
  and all near drawn at once when asked; the undergrowth grown over several frames, the same as
  all at once, each tile of it built only once the player's near enough to see it soon, and more
  as they come nearer; the splat and the undergrowth's places the same a step at a time; a
  settlement's buildings built a piece at a time, each made ready to merge in a step of its own,
  merged the same as all at once, drawn whole while the player's near and without the timbers'
  sides from further off; the page's copy of what's merged of a chunk let go of once it's sent,
  its buildings, its land's features, its crowns' shells and its ground's corners, with its
  ground's triangles where they're its own, not those every chunk drawn a metre apart shares,
  and its buildings built again from their pieces, whole; each sign painted a quarter each way
  while it's far from the player, from when it's built, as the quality has them once it's
  within 40 metres, kept so till it's well off again, one painted again a frame and what it
  showed let go of, a half on a taller screen, none finer near on Low, and a lab's all as near
  ones are); and the
  settlements ahead laid out off the page's thread (asked for nearest first and once each, and
  taken as they were laid out; the same laid out in another thread, and one laid out from
  anything else not taken).
  `test/navigation.test.js` (with WORLD.md's): a map of squares' own mesh walked through a
  doorway a square wide, kept a body's width from walls.
- `test/insides.test.js`: every building's door where the art builds it, whichever way it faces,
  and the way up to it cleared; taprooms set out every way, everything reachable from the door;
  upstairs as the tavern's name has it, or none; the folk worked out from the plan (on the floor,
  seated on benches, their rounds reachable, who keeps upstairs and how many courtesans); a
  smithy's forge, bellows, anvil, trough and grindstone all got to from its door, the smith and
  apprentice at them, and the smithy named for its smith; a temple's altar, statue, five shrines
  to the other gods, pews, votive candles and basins, the priest's and acolyte's rounds got to
  from the door, worshippers seated facing the altar, and the priest in white vestments; a
  guild's counter, shelves, quest board, tables and hearth, the receptionist stamping behind the
  counter and filing at the shelves, adventurers of every calling at the board and the tables,
  the receptionist in the guild's uniform with twin tails or a bob, adventurers sheathed and
  those drinking holding tankards; every kind of building drawn by its style, and a floor built
  a step at a time the same as at once, none of its builders kept once it's built (each held
  weakly and the garbage collector run: none left), its grindstone turning still while it's
  cranked; the
  settlements' taverns', smithies', temples' and guilds' doors among the world's links as they're laid
  out, their floors and folk
  made once when wanted, each building somewhere of its own; going in through a door not made yet
  in the battle; each floor built by its style and the doors picked up; folk made up as they're
  wanted, as their part and sex have them, each their own; what's upstairs in talk; and the
  battle letting go of a character.
- `test/interiors.test.js`: the tavern's folk (on benches facing tables, stops on the floor and
  reachable, each with a class and a name, resting while the player can see them and never
  unseen, never the same rest twice running and staying put for it, the wenches serving round
  the tables and back to the bar, the barkeep pouring behind it, the madam at her counter, walked
  up to and talked to across the bar or next to a patron, stopping to talk and carrying on after,
  and no one fighting any of them); reading plans, the tavern's floors (every table, bench, bed and the
  bar reachable), the tavern's door clear and reachable on 40 seeds, routes between maps, going
  in, up, down and out, orders only on the map a character is on, fighting only there, the orc
  following through the door and up the stairs and finding its way back, the player going after
  a target that goes through, respawning on the map started on, arrows fizzling; and the doors
  and stairs to tap: a target at each end, hit by a tap on it on its map only, glowing when
  tapped and while the player makes for it; on one only looking towards it (not from behind it,
  from over the wall behind a door, or from by the stairs, the tap passing through its box on
  its way to the floor); coming in a few steps from a door (`comeIn`: as far as the floor's
  clear, up to five steps, a third of the way across it) and a step off the stairs (`offStairs`),
  facing into the room, and out facing out; and seeing the player indoors: the walls in the strip in front of them down
  (a whole square at a time, the outer walls as the square inside them), those to the side,
  behind or level with them standing, anything else cut only above head height, and the
  doorways found in the walls.
- `test/rooms.test.js`: the rooms' ceilings (over every floor of every kind, every people's, the
  whole room, at the storey's height; seen from below, their undersides facing down; open over
  the stairs, a dark well over them; the wheels of candles under them), drawn only where they're
  higher than the camera (and not at all while it's over them, but for their shadows), and only what's in the way of seeing the player cut away (looking up
  from low down, not what's overhead); the daylight from the side with the most windows, 35
  degrees up, reaching the floor of every kind of room through its windows, the glass casting no
  shadow, and its beams from the sunny windows down to the floor; every room lit by its flames
  (its fires first, no more than 16, the nearest candles taken together if too many), each with
  a glow; flames flickering and a forge's flaring; the two lighting the player most the view's
  lamps, one kept unless another's half as bright again, the rest listed for the room's shaders;
  the light coming back off the room; and
  the camera looking up indoors, kept inside the walls under the ceiling and anywhere over it.
- `test/characters.test.js` (with CHARACTERS.md's): the tavern's folk's bodies and clothes,
  skirts, gowns and aprons (hanging from the waist, flaring to the hem, skinned to the thighs and
  shins), sitting on a bench (thighs level, shins upright), and raising a tankard in a toast; and
  every item's opaque parts in one mesh, each part its material's colour, metalness and roughness,
  a two-sided part's faces turned over too, its shader's lines put in three.js's, and copied with
  its folds; skin's roughness painted in its picture's alpha (oilier down the T-zone, fur matte,
  scales glossy, the seams too), lit wrapped round (red furthest) and hair in bands along its
  strands, each in place of three.js's lines, and still skin or hair copied.
- `test/beast-building.test.js` (with WILDS.md's): a creature's body sculpted and its pieces
  folded over many small steps, the same as all at once (a wolf; a skeleton, all pieces; a magma
  slime, made molten after); a look shared once made (another of it built at once), and one
  wanted meanwhile taking up the sculpting where the first had got to; a beast dressed in steps
  through its sculpting; any other error let through, and what's wanted made at once after.
- `test/garment-worker.test.js`: garments' pictures painted in the skins' worker (its code run
  in the test): nothing a worker can't import; its colours three.js's to the last bit; an
  outfit's two pictures and a garment's own the page's to the last byte, none of them painted
  or kept on the page; painted here when the steps can't wait, the worker fails or can't paint
  one; one making for two wearers built turn and turn about; nothing left behind when a wearer's
  given up on mid-making, or a body at any step of its building; an outfit made whole again
  there without a frame waiting on it; and what the worker keeps and lets go of.
- `test/character-building.test.js`: characters built a step at a time the same as all at once
  (soldiers, folk and a hero); the skin, hair, a boot, a garment's picture and an outfit's the
  same step by step; the hair grown once (none hidden by a tankard; under a helmet only below its
  rim); a garment's cut kept for everyone measured alike; a look of eye's picture shared; a step
  waiting on work done elsewhere told to do it now when the steps can't wait, and come back to
  when they can; and skins painted in the worker (run in the test), cat folk's fur and lizard
  folk's scales too, waited for and put on last: the same characters, painted here instead when
  the steps can't wait or the worker fails; and a soldier's things in few meshes (each item one,
  the lashes both sides at once).
- `test/wounds.test.js`: battle damage on the real body: the thresholds, a kind for every
  reaction, a mark every blow and a wound for each threshold crossed, each kind painted its own
  way (cuts bleed, blunt blows bruise, fire chars and never bleeds, arcane light leaves veins),
  landing facing the blow at its kind's height (not on the hands or head), healing a stage at a
  time (their arrows with them), gone on coming back to life, glows fading, eight arrows at most,
  a lesser hit's arrow falling out half a minute after the last blow (struck again, the wait
  starting again) and a wound's kept till it's healed,
  and the body's and garments' materials mixing it in (skin's own lines kept, its roughness under
  the blood's wetness).
- `test/gpumemory.test.js`: what the graphics card's been given to hold: buffers given data or a
  size, given again and given back; pictures by format, levels and faces (given whole, by size, as
  storage, compressed, with their mipmaps), given back; render targets with their samples; each
  format's bytes a texel; nothing once the drawing's lost; a compressed picture given as three.js
  gives it (storage for every level, then each level's blocks) counted by its blocks, 1.33 MB
  for a 1024 one in ASTC, BC7 or ETC2 with alpha and half that without, a cube's faces and an
  array's layers, a level smaller than a block still a block, and every compressed format
  three.js can ask WebGL for known (found by its names for them: a newer three.js with one more
  fails there); and a buffer, a picture and a render buffer gone with nothing said counted out
  once the garbage collector's run, not one given back since nor one of a drawing lost.
- `test/release.test.js`: a mesh's attributes and index let go of as each is uploaded, its bounds
  worked out first and how many corners it has still known; a picture's pixels once uploaded, and
  whatever else held them, what it was told before still told, and a picture waiting for its pixels
  let go of only once it has them; the atlas's painted layers handed to nothing that waits for
  them (`prepareAtlas` resolving with nothing), its texture alone having them till it's sent;
  Recast's WebAssembly starting with 16 MB, still a module with
  its memory its own, and made to start with 64 again the module as built but for two bytes.
  `test/crowd.test.js` also: a character's skin and bumps let go of once they're sent, if it's one
  of the game's (not otherwise), painted again into the same texture, sent and let go of again,
  and a crowd's figure still made from one whose skin's gone. E2E: the picture lost once the page
  has let go, and given back: the page loaded again, the title carrying on with the same
  character.
- `test/sending.test.js`: what's newly built drawn once in a pass of its own, 2 MB of it a frame
  in the order it was built: nothing culled, alone with every light the frame's camera sees, into
  no pixel, nothing cleared and the shadows not drawn again; the renderer, its count of what the
  frame drew, the scene and the meshes as they were after, if the drawing throws too; a mesh with
  few corners, or none left on the page, counted a quarter of a megabyte; no turn for one the
  camera saw meanwhile, one told what it was told before, one that's hidden or in no scene yet
  waited for, one in another scene left to it; what's never culled, or seen by no ordinary
  camera, left alone. `test/chunks.test.js` also: all of a chunk it's drawn sent over the frames
  after, each mesh once, and its ground again, drawn coarser.
- `test/corners.test.js`: which way a corner faces in three bytes (a wall's, a floor's and a 45
  degree roof's exact, any other within a third of a degree and a thirtieth on average, never
  further than each side rounded on its own, a vector that isn't a unit long too); corners alike
  kept once (a box's 36 drawn from 24, the same triangles corner for corner in the same order,
  40 bytes each, a dark colour, one over 1 and a layer of thousands as they were; two in one
  place that differ in a colour or a layer still two; one indexed already left as it is); and a
  house merged into the atlas the very triangles its pieces are, in under 0.6 of the bytes.
- `test/gputimer.test.js`: the GPU's time for a frame read once it's done (never waited for) and
  smoothed, a time the GPU's clock was disturbed for thrown away, no more than four waiting, and
  nothing where the browser has no timer.
- `test/governor.test.js`: the steps down from the quality chosen (fewer pixels, then the level
  below, to the lowest at half the pixels); a game at 60, or between 30 and 60, left as it is;
  below 30, a step at a time, not before it's played a while, settled at each; back near 60 a
  while, up again to the quality chosen and no further; a step that let it fall tried again only
  later, longer each time; a hitch now and then and a game stopped a while forgiven; carrying on
  from a game before, and back to the quality chosen when it's chosen again; every step put back
  once none has bought anything, tried again after a minute, then two; 30 a second on a beat of 30
  left as it is, and well behind it not; steps taken before the beat was known to have slowed put
  back; a stretch of building at 25 frames a second leaving the quality alone.
  `test/frames.test.js`: the window of frames (the same middle as a sorted copy, frames not to be
  judged by left out, nothing said once they're most); the beat (60 till shown otherwise, 30 for a
  browser asking for no more, not taken from frames the game itself made late, a game stopped
  saying nothing); and the frame loop's three fed a steady 30, however the times are rounded:
  nothing taken away. `test/graphicsnotes.test.js`: what Game options says of a device saving its
  battery, and of smoother edges waiting on a reload. `test/clocks.test.js`: the frame's jobs done a
  couple of times a second, never two in one frame at 60 frames a second, none begun on a frame
  that stepped the battle unless asked for now, all still done when every frame steps. E2E: told it can't
  keep up, fewer pixels then the level below, and debug mode and Game options say so; Visual
  quality chosen in Game options, drawn at it, every pixel, remembered; Adaptive off, remembered.
- `test/version.test.js`: which code this is (app/version.js): "dev" as kept in the repository;
  the commit's first 10 digits and its time once stamped (scripts/stamp-version.js), as long as
  the noughts were, once, anything but a commit and a time refused; stamped by the deploy into the
  site's copy after it's copied; loaded with the page, not by the loader.
- `test/telemetry.test.js`: the debug log: a frame's own work held up, kept with where its time
  went; the time gone between two quick frames, with the frame before's phases; slow going, with
  each phase's time on average; the slowest work done a step at a time named, and a step that takes
  long told by name (core/steps.js); what the browser says ran, the longest first; an error with its
  stack, the same once so often; the picture lost; a crash found on loading from a game's unclosed
  notes, none if it was closed; a crash keeping the minute before it (what was held at each of the
  notes, when the last were written, only the slow work of the last half minute, and the work
  begun lately, that begun after the last notes marked), work told of as it takes its first step,
  once, by name (core/steps.js); memory past each mark once, and the heap near its limit, a crash
  keeping what was held; what a frozen frame gave the graphics card (the shaders made, by material,
  and the textures and geometries sent), nothing if nothing, and since the frame before for time
  between frames; each kind kept at most so often, the newest five, across loads, and cleared; an
  event not worked out when it can't be kept (how it's going asked once in a run of freezes); the
  notes written after the frame, once however often asked, and not if closed meanwhile; each event
  naming its code and when it was put together, a crash the code that fell over; the
  log as text to copy; and the debug overlay's memory lines, the way-finding's and
  the bodies' own copies among them. `test/release.test.js`: what the page still holds of objects
  counted, each mesh and picture once however many share it, none let go of. E2E: a crash found from
  the last game's notes; a frame held up (with what the graphics card held) and an error thrown,
  each kept; the Debug log in Game options showing them, copied and cleared.
- `test/measure.test.js`: a measured run's meter: a time's bucket within 2.2% of it from 0.05 ms to
  3 s; each minute's and the run's percentiles of the interval, the work, a step and every phase
  matching a sorted array's to within a bucket, the worst exactly, and any other percentile read
  back from a histogram; the frames over 33, 50, 100 and 200 ms, the steps played and what one
  took, and the draw calls counted; a row for each minute and for the part of one under way, with
  every phase, and nothing counted once the run's done; a minute's row left empty by a frame that
  took minutes; what's held kept, never more readings than the guard's cadence gives; fifteen
  minutes' report under 48 KB, as a phone has them and with every bucket of every histogram filled;
  and, by the engine's own sampling of what's made, `observe()` making nothing on a frame (closing
  a minute, under 4 KB of numbers); heat and the probes on devices made up for it: one that keeps
  cool on the screen's beat (heat 1, the graphics card not the limit, the probes at 5:40 to 6:00
  and 10:40 to 11:00), one whose work grows 40% (its twelfth minute over its second), one whose
  frames come twice as quick for fewer pixels (the graphics card the limit), one whose frames
  don't, one bound only once it's hot, one a little quicker (not bound); and nothing said of what
  wasn't measured (a run cut short, a run too short to probe, too few frames). `test/measuring.test.js`: the run a link asks for (none without
  the parameter; its name and minutes); the first game under way measured, the countdown following
  the frames, another game carrying the run on, the screen asked to stay awake and again as the
  page comes back; the report kept every ten seconds and as it ends, the timer stopped, the screen
  let go and the game's meter taken away; running with no wake lock, storage or place to show it;
  and the frame the debug log timed written into a meter's array. E2E (`e2e/measure.spec.js`):
  without the parameter nothing shown, no meter, nothing kept and Adaptive as it's set; with it
  Adaptive off, twenty seconds counted down, and a report kept of one row with every phase, which
  **Copy results** copies. A run waiting for its world's server, for that world alone, till it's
  sent (`test/measuring.test.js`); the server's side, `test/admin.test.js`,
  `test/world-store.test.js` and `e2e/admin.spec.js` (docs/SERVER.md, *Measured runs*).
- `test/throng.test.js`: a crowded fight that keeps up, or one with few about however slow, left
  as it is; too slow, a few more in the crowds at a time, settled each time, never all; time to
  spare a while, a few back at a time, all in the end; more drawn in full that made it too slow
  tried again only later, longer each time; a hitch now and then and a game stopped a while
  forgiven; all in full again with few about; all in full again once as many as can be are in the
  crowds and it's no quicker; 30 a second on a beat of 30 leaving all in full; a stretch of
  building leaving them so. `test/governor.test.js` also: held while the throng
  changes what's drawn. `test/crowd.test.js` also: a stand-in drawn where the one it stands for
  is, as big, going as it goes, told what it's told (its own actions put back after, a class's or
  its own), lying if it's down; what's drawn of the one in full kept from being seen and seen again
  as it was. `test/herd.test.js` (WILDS.md *In a crowd*): beasts in their crowds. E2E: a crowded
  fight told it's too slow, those least seen of its bandits, wolves and spiders standing in, kept
  but unseen, and drawn in full again told there's time to spare.
- `test/precedence.test.js`: the one order of precedence (app/precedence.js): how someone stands
  with the player, the first that's true of them; the order itself (the player, their party,
  whoever they're set on, attackers, the party's foes, whoever they're talking or trading with,
  then the biggest on the screen, the nearer of two as big, other maps last); what a place keeps
  of its own, after everyone the order names; ranking making nothing new once it's ranked as
  many; one room shared in it (`seated`: the places to the first of whatever kind; the same
  places whoever looks first, never more held than the room; one held let go for a nearer one
  only once more than the margin after it, and the nearer one built only once it's gone; two
  near each other changing places changing nothing; a kind's own few kept whatever the room);
  and the game ranking by it in each place, and sharing the bodies' budget by it, with no order
  of its own left.
  `test/plate-cover.test.js`: bars over heads that cover one another (hud.js `Covering`): how
  much of one lies under those shown before it, one more than half under them hidden and
  covering no one, a file seen end-on showing a few, the ones always shown never hidden, one
  hidden back only once it's clear by a margin, nothing changing twice within the hold, and a
  bar taken to be as wide as the page draws it. E2E: a file of twelve soldiers seen end-on has
  fewer bars than soldiers, in the order (the biggest on the screen first), the first shown and
  each over those shown after it, none shown or hidden again within half a second over three
  seconds of frames; none kept for soldiers 200 m off; two foes brought within sight, one a
  hand's breadth behind the other, have bars again, the one the player's set on shown, lit and
  over them all and the other's under it not shown, and the other way about from the next frame
  once they're set on the other. And, of four slimes drawn before the camera, each one's bar is
  over its head from the first frame it's put anywhere, the frame its body's drawn. And twelve
  soldiers before the camera, their bars clear of one another, each keep their bar shown on
  every frame as five or more of them are let go to their kinds' crowds for want of room and
  built in full again in the figures' places.
- `test/outfit-merging.test.js`: a body's garments, drawn one by one, drawn all at once after
  (`Character.merging`): the same mesh and the very same material as one dressed all at once;
  one by one till the one step that puts them together; in a step where someone else wears the
  outfit; dressed again meanwhile, what was begun stops and nothing's left counted for it;
  given up on, nothing's left half made in the kit, but what someone else is making too; lace
  and what hangs left as they were; only each garment's triangles in full put together. E2E
  (`e2e/together.spec.js`): another player come into the world is dressed one by one in that
  frame and put together from the next; what they put on shows at once, one by one, and is put
  together again five seconds on, a second change starting over; one put back to one by one
  (`drawApart`) stays so.
- `test/pacing.test.js`: how often the world's drawn: every other frame of a 120 Hz screen at 60,
  evenly; a 144 Hz one at 72 and a 90 Hz one at 90; 30 when asked; every frame with no rate, or when
  drawing takes longer than the rate allows; following the screen changing its rate.
- `test/pointer.test.js`: the mouse pointer (app/pointer.js): lit by a quick shake back and
  forth any way, staying lit a while after and then going out, and not by a sweep however fast,
  a circle, a wiggle or a slow back and forth; its pictures, every look at every size, 1x and 2x,
  each the size it's said to be and none over 128 pixels, shaken half again as big; its CSS
  value pointing with the sword's tip, both scales where the browser takes them, the system's
  pointer last; and its CSS everywhere but where one types, over the view as the game says.
- `test/quality.test.js`: the level suggested for a device: an iPhone Low as Safari tells of it
  (no memory told, 4 cores said for its 6), and still Low with 8 cores or its memory told; any
  other phone or tablet, an iPad among them, by its memory and cores; a computer High; this
  device's browser asked, told of no other.
- `test/camera.test.js`: the camera following from the player's first step, catching up and
  turning behind them (walked away from, it doesn't turn; walked towards, it turns all the way
  round), easing round (three-quarters of a half turn in 0.5 to 1.2 s, never a jump), steady
  through a path's corners, staying where it's turned when they stand; dragged, turning and
  tilting, no lower than the view allows nor higher than 75 degrees, holding while they stand,
  not turning itself while held even as they walk, and swinging back behind them once let go and
  walking; starting 12 degrees down from 10.5 m, over the player's head (15 on a phone held
  upright from 5.5 m: `startPitch`, `startDistance`, framed to about 21 from 7 m) and looking up
  to 45 degrees over the horizon at most, easing
  back down to 10 once they walk if it was looking up; catching up without turning when the player
  comes back to life elsewhere, and leaning towards a foe. With the battle cam, in a fight
  (following turned off or on), swinging round to see them both 60 degrees from behind the
  player; round the other way, or nearer behind them or further round, where what stands there
  would hide them; nearer behind them for a foe a bow's shot away, keeping both in view; keeping
  to the side it's on; held by a drag and framing the fight again a moment after it's let go;
  and turned off, keeping the foe in view by the least turn, following or not. An attacker's
  likeness toned as the screen is (view.js `toneOf`: black black, mid-grey half way, the
  brightest white, more exposure brighter, a red still red).
- `test/steering.test.js`: steering by held input (app/steering.js): held keys running to start
  with, walking with Shift held, and stopping let go; out of breath, walking on the way they're
  held (or the stick's pushed) till a quarter of their stamina is back, the order given again
  walking all the while, then running at once, and not stuttering back to a walk as it goes down
  again; still walking let go and held again before it's back. A thumb whose lift is lost: another
  thumb taking over (the lost one told, its late lift nothing); let go of and stopped as the stick
  no longer keeps the pointer or the page's closed; a moment after every finger's off the screen,
  one that went down before let go of, stopped and told, one down since kept, and a mouse's.
- `test/sky.test.js`: the sky's dome round the camera, drawn behind everything, its horizon the
  haze's colour; birds for every land, a dozen triangles or so each; flocks of the land's birds
  now and then, never too many, at their heights, gone once far off; a wyvern over the lands they
  hunt in, built over several frames before it comes, and none over a meadow; the drake circling within sight on its lair's side of the
  player, handed over to land and gone from the air, and flying off when its lair's no longer
  near; none of it indoors; a wyvern coming down out of the sky to where its actor is, lower all
  the way, landing facing its way; a drake soaring where it's put; nothing without wings coming
  down out of the sky.
- `test/actions.test.js`: attacks (five ways of each, every one landing in front at a fighting
  height, never the same way twice in a row, all five used; their timing, where the hands reach
  on different bodies, two-handed grips, alternating punches), rests (five named for every
  class, never the same twice running, easing out when stopped, the hands where each says,
  patrons staying seated), reactions and falls, on the real body; a character posed as often as
  it's seen (every frame big on the screen, less often smaller or out of view, more often moving
  fast or in a blow), following its actor every frame and posed for all the time and way since,
  a foot on the ground each time.
- `test/dialogue.test.js`: names (for each one's sex, none twice, the same for the same world),
  and conversations: one for everyone, every tree hanging together (every reply leads somewhere,
  every node can be got to, every talk can end), every name filled in, strangers and friends
  greeted differently, what's asked remembered, what's learnt carried to others, world effects
  handed to the game, conditions it doesn't know asked of it, lines said differently each time.
- `test/effects.test.js`: five looks each for fireballs, bolts, heals and stuns, each like what it
  is (fireballs orange and red, bolts violet and blue, heals green, stars bright); flying in them
  (straight, spiralling, jittering, as twins, drawn out), bursting in their colours, rings and
  stars; particles uploaded and drawn only as far as the highest one alive, and none with none.
- `test/party.test.js`: the player's party (host.js `partyOf`): their hired adventurers, then the
  creatures they've called, then the dead they've raised, whatever order they came in, and no
  one else's; each told to wait (standing guard), to follow again or to go, a follower and a
  called creature alike, and refused for anyone not theirs; one set on whoever the player's set
  on (`assist`), after them till they're down and then following again, refused with no one set
  on; and what a creature at their side brings down counting for the player, its loot theirs.
  Parties of players (`PARTY`, the `party` command): asked and said yes to, a party the asker
  leads, the two allied though their peoples are at war; said no to, or let lapse, the asker
  told and no party; four at most, its leader putting one out and making another leader, the one
  longest in it leading when the leader leaves, and none left with one in it; what one brings
  down counting for another of the party near it (as much the stronger, their own loot), not for
  one 60 metres off; and parties and who's asked kept in the snapshot, as they were. And
  (test/netplay.test.js) what's said in a party: heard by each in it, the sayer too, and never
  sent to a player outside it; tidied, held to 200 characters, the sixth line in 10 seconds held
  back, none said out of a party, nothing said not sent; and every copy of the world the same
  after.
- `test/fullscreen.test.js`: full screen asked for as play starts or carries on (the navigation
  bar hidden), not again while it's on, left back at the title with nothing paused; the player
  leaving it pausing the game, asked again as play carries on; only on to off pausing, told of
  more than once or not, and asked once while it's being granted; turned off, left at once and not
  asked, turned on, asked on the next tap playing, not from the menu; asked only straight after a
  tap (taking no for an answer), Safari's prefixed way (told it's granted as it changes), and not
  at all where the page may not. E2E: asked for as Continue starts the game; left by the player,
  paused, Resume asking again; turned off in Game options, left at once, kept, and not asked
  again; on, asked as play carries on, not from the menu; playing without it, the menu button's
  tap not asking, a tap on the world asking; a window opened as it's granted opened again over
  it; back at the title, left.
- `test/explored.test.js`: the buildings gone into, once each; a chunk's fog lifted when it's set
  foot in, and only that chunk, to the world's corners and nothing off it; kept and read back
  just as it was.
- `test/app.test.js`, `test/town3d.test.js`, `test/manifest.test.js`, `test/sw.test.js`: saving
  (and what's been said in talks, and what's been found of the world, for the saved character
  only),
  heroes (and forgetting volumes saved on the old scale, and camera following saved when it was
  on to start with), where a message goes in a fight (clear of those fighting, staying where it
  is while that's clear), the minimap's colours (in the town and inside) and its patches of the world (painted the same a step at a time as at once; the next
  painted ahead of the player while they're well inside this one, and shown before its edge would
  show), how far round the compass is turned (its N north as the camera looks), the action wheels (which of eight slices a flick is in, its shapes, its
  actions and icons, every item's icon, what goes on each wheel, and reading them back; the
  party's wheel's orders never set nor quick), the party's icons fitted down the side (full size,
  shrunk, then a "+N" chip) and what the party menu says each is, the
  loader's byte counting, the ground's blending, the town's
  builders (and its trees planted in the world's woodland where it's given one, none merged a
  copy each, standing just as high on every square; `test/trees.test.js`: a lot drawn in the
  woodland just as `plantTrees` merges it, every corner where its merged copy has it, lit and
  coloured the same, the same triangles, boxes, shells and patches), the loading list and the
  service worker.
- `test/audio.test.js`: every sound (clean, as loud as the others, no clicks, swings timed to
  their blows, a sound for every attack, each on its bus, the bow's plucked string in tune), the
  wind's seamless loop, and playing them: from where they happen, on their buses at their
  sliders' volumes, timed, silent hidden or turned off, the music's recordings downloaded and
  decoded (or, offline, not, without fuss), the music scheduled ahead and round again without a
  gap, fading into the tavern's going in (from its start), quieter and muffled upstairs, and back
  to the town's where it left off, and the sound started again however it stops (interrupted, hidden, stuck, closed, a note
  going wrong, effects never ending); the recorded sounds kept decoded to their budget (the
  least lately played let go of first, never one sounding, their MP3s counted and kept to
  decode them again, what's made playing meanwhile).
- `test/music.test.js`: the score (its sections and length, every note in time and near a
  recording of its instrument, a tune in every section, in key, ending on A to lead back to D),
  the tavern's jig (its strains of eight bars, the lute in every one, the drums on every beat,
  in D Mixolydian with C sharp only where it should be, looping without a seam),
  the recordings (one for every instrument and kind of drum hit, each note played from the
  nearest, every file a small MP3 in `client/music` and nothing else there) and the build
  script's reading of the library's SFZ and WAV files.
- `test/buildings.test.js`: houses laid out the same for the same piece, with the storeys the
  layout asks for (more in cities than villages), a door at the front and a window on every
  floor of it, shops, openings clear of the corners, each other and the floor above, jetties
  only on timber houses, built within their lots in a few hundred to a few thousand triangles,
  weathered; barns boarded; a wall's openings leaving holes and a gable its outline; every
  landmark of six towns and cities built within its lot, each tavern with its own name board and
  sign, the guild's, each temple's patron's (a sign painted again another size for how far off
  it's seen from, a quarter each way or as much more as the screen needs: `signsFar`, on a
  phone, a 1080, 1440 and 2160 screen and wider); every emblem painted, one or several; every prop
  built; a textured material's picture painted only when it's wanted, once for it and its copies
  (none for a house merged into the atlas); the atlas's layers (the same every time, with relief) and a house drawn from it as one
  mesh, the page's copy of it let go of once it's sent, its box and sphere worked out first (or
  kept, asked to); a solid's faces kept as the 32-bit floats they're drawn with, however many there are;
  upright faces cut where their tone turns (not narrow ones, level ones, or those it doesn't
  turn across), and houses' walls drawn within a few percent of their weathering (they were a
  tenth darker); round things shaded round (a drum's corners straight out from its axis, a
  pyramid left in facets, an edge kept where a hut's wall meets its roof, a dome, a rod and a
  vault shaded through, a spike's normals tipped towards its point); glass, metal and slate's
  shine given with their layer (a tinted material's as the one it's tinted from's), and lit in
  the buildings' shader (each change to three.js's Lambert shader found: a highlight from each
  light, the sky reflected), not the wilds'; each people's insides of its own stuff (the atlas's
  layers they're drawn from), each inside drawn from the atlas, a mesh for its walls and one for
  the rest (a floor in a dozen meshes at most, nothing painted of its own, only its daylight,
  flames, roast and lights apart), a god's colour from the plain layer, and the atlas as the
  insides draw it: the one atlas, cut after its own changes.
- `test/wilds.test.js`: the noise (smooth, seeded, tiling when asked); the ground's patches (a
  tiling texture with dry, lush and bare in it); the land's features (placed across every land,
  many kinds, a few a chunk; the same every time; taking their squares, hiding what's behind the
  tall ones, clear of roads, water, the town and the settlements); every kind of thing drawn for
  every land's look, whole and within its budget of triangles, no two looks alike; a chunk's
  features as one mesh; the undergrowth only on open grass, the same every time, thinner when
  asked and in the towns (but not their fields), built a few things at a time in tiles within
  budget, and packed into 36 bytes a vertex, each value read back as it was made.
- `test/neutral.test.js`: the sites no people keeps laid out the same for the same seed, within
  their plots, their hearts open; a ruined castle's pieces left to ruin and its gate's way open;
  every one on seed 1 set down, blocking only what stands, its heart open, lying with the land
  but for the ruined castles; those with trails facing them, each trail ending before its front
  on open ground; every part built within its budget; the castle's ruined pieces lower than they
  stood, each its own way where it stands, the same again; and seen from afar where they stand,
  shrines and stones not at all.
- `e2e/building-lab.spec.js`: the building lab's street of houses (twenty, in fewer than thirty
  draw calls) and its town; the taverns, guild, temples and smithy with their boards and signs; a
  village drawn in its chunks; and a meadow with its features and undergrowth, in fewer than 70
  draw calls.
- (The tests wait for `window.pellagos.playing`, which the page sets once the game is under way,
  its world stepped and drawn a frame (`Game.underway`), not just started: before then, a tap
  can land where the camera was, and nothing's been explored yet.)
- `e2e/pellagos.spec.js`: the whole game in Chromium: loading, debug mode, making a character
  through to playing them, carrying on with a saved character (and again after the picture's lost
  and given back, the page loaded again), a fight to the death, walking by
  tapping, running by double-clicking and double-tapping with the stamina bar showing and going,
  swiping up from the player to go straight ahead (running),
  steering by W, A, S, D (running, two of them diagonally, Shift held walking, letting go stopping) and by the
  thumb stick (there from the start, walking pushed partway, running at its rim, stopping let go,
  and gone turned off in Game options, the keys still steering without it; asked to
  float, springing up under the thumb where it lands, walking the way it's pushed from there, and
  back to its corner let go), the mouse pointer a sword over the page and its buttons, over the
  view its blade lit red over an enemy, a speech bubble over someone neutral (as the folk are),
  the sword over the ground, shaken lit and bigger and a moment later not, large, and turned off
  the system's own,
  a bow fight leaving arrows in bleeding wounds, blood on the ground and a pool under the fallen,
  healed and come back to life without them,
  the music's recordings downloaded and playing after a tap (and carrying on when the browser
  suspends or closes its sound), the camera following from the first step and ending up behind a
  long walk, a drag turning and tilting it (holding while the player stands, and swinging back
  behind them once they walk), dragged up to look into the sky (the camera over the ground, the
  sky drawn, birds flying by, drawn one mesh a kind) and looking down again once they walk, the
  camera clear of a building behind the player in the town, the
  target ring, tapping the tavern's door (lit green) to walk in and come out four steps inside it
  facing into the room, the camera behind them under the ceiling looking across it (and at each
  door and stairs after, taps round the player walking them, not taking them back through; up
  and down the stairs, turned from them; out, facing out), the folk there (seen, without name plates, resting, not to be
  fought), tapping the barkeep to walk up and talk (his name and title, what he says, replies
  by tap and by number key, Escape to stop), up the stairs (the madam), down and out again,
  another tavern got ready as the player comes near (its own taproom, sound, minimap and folk
  inside), its folk let go of a little way off and dressed again at its door, let go far off,
  and walked straight into, its floors built at once and its folk dressed while the screen's
  dark, then lit, a smithy's smith heating,
  hammering and quenching and its apprentice at the bellows and grindstone (each heard), a
  temple's priest in white blessing and lighting the shrines' candles, worshippers praying, and
  the priest telling of the temple's patron, a guild's receptionist stamping notices and
  adventurers reading the board and drinking, their weapons sheathed, and the receptionist
  signing the player up,
  walking by the
  minimap, a building gone into marked on the minimap, the world map held open from it (the game
  paused under it, the fog over every chunk but those walked into, the tavern's icon and the
  town's name on it, zooming out, closed by Escape and by M), walking 300 metres out of the town into the world (the chunks round the player drawn,
  those left behind thrown away, the minimap following), Game options (its groups at the top,
  each a page that fits a phone's screen with its own settings and no other's, back from each by
  the arrow in its heading, Back at its foot or Escape to the group's button, focused; Escape
  again and again deep in, the menu closed and the game going on) and the volume sliders
  (remembered), the minimap off and the compass in its corner (turned a quarter round as the
  camera is, the party's column under it; tapped, the minimap back; folded again with the button
  on its corner, remembered), the
  action wheel (stunning the orc, a flick refused while cooling down, then a heal), the action
  wheels set in Game options (a draught put on wheel two, drunk by flicking down then NE), the
  Action Bar on a phone's screen (the minimap in the top left corner, level with the buttons
  in the top right; up in a fight with the name and zoom buttons over them; Stun tapped on the orc and Vigor
  on the player, each swept over while cooling and refused; attacks greyed with no foe set on;
  put away 3 s after the fight; held, the Action Bar options opened at that slot, Rumble put in it), six
  across (only icons on a phone held upright and names on its side; Mend Wounds flicked down to
  Vigor and up to Detraumatize with its name said, bouncing at either end and on Stun; the 5 key),
  a press whose lift is lost (swallowed before the page hears it: let go of as the slot lets go of
  the pointer, or once no finger's on the screen, or taken over by the next touch and kept in the
  debug log; let go of as the bar's put away or the page loses the player; a hold and Back
  leaving the next tap heard), the Action Bar options opened by a hold or an empty slot's tap staying open
  as the finger's lifted, its Back to the game under it,
  and a
  phone screen. Drawing without a GPU is slow, so fights are played on with
  `game.advance(seconds)`, which runs the game without drawing each frame.
