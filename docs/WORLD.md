# The world plan

The game is growing from one market town into a whole world, 8 kilometres square. It won't be
built all at once: it's laid out first, from a seed, as a **plan** (`client/js/core/worldplan`).
The plan says what every part of the world is: its land, who lives there, and what lies between.
The world is built from it in chunks as the player comes near (*The world in chunks*, below).
Built again, the same seed gives the same chunk.

The plan is pure data: typed arrays and plain objects, with no DOM or Three.js. So it runs in
Node for the tests, and in a worker for the game. Laying one out takes a second and a half or
more, so it's laid out once for a seed (`planWorld`): the few most recently asked for are kept
and shared, frozen so nothing can change one for everyone else (`layOutWorld` lays one out
afresh). Going back into a world, or a test building it again, it's there at once.

The game doesn't lay it out on the page (`client/js/app/plans.js`): a worker does, and hands it
over, and it's kept between visits by the code's version and the seed (docs/GAME.md, *The
screens*, Playing). A plan handed on, or kept, is the plan laid out here, byte for byte, and is
taken as the page's own with `adoptPlan`: frozen, and `planWorld`'s for its seed from then on.
One thing goes with it, `landOf(plan)`: the land its waters are worked out from. That's the land
alone, as it was while the world was settled (`settle.js`'s view of it), not the plan with what
was set into it after. A river's surface keeps under the land's own height, which a scene set
into the land changes: worked out from the plan itself, some seeds' rivers come out elsewhere
(seed 7's surfaces differ in 32 cells, by up to 16 m), a world unlike everyone else's. So the
land's handed over in the same piece as the plan, still the plan's own arrays, and `adoptPlan`
refuses a plan without it (`test/plans.test.js`).

The unit tests, each file in a process of its own, keep plans the same way, on disk between
processes (`keepPlans`; `test/plan-cache.js`, each plan by its seed and a hash of the planner's
code, so none outlives a change to it).

See it at <https://hoffspot.github.io/conquest/world-map.html> (or `npm start` and open
<http://localhost:8080/world-map.html>). Try `?seed=12&race=orc` to choose the world and the start.

## Size and grid

| | |
| --- | --- |
| The world | 8,192 metres square (`WORLD_SIZE`), with the sea round it |
| The plan's cells | 32 metres (`CELL`), 256 a side: every layer is one value a cell |
| The chunks it's built in | 64 metres (`CHUNK`), 128 a side, each 64 by 64 squares of 1 metre |

**Layers** (one value per cell):

- `height`, `temperature` and `moisture`: 0 to 1;
- `level`: the height water would stand at, the land's hollows filled to where they'd spill (a
  lake's or a river's surface);
- `water`: none, sea, lake or river;
- `biome`: the kind of land;
- `territory`: which people's lands, if any;
- `road`: none, track or road.

**Lists:**

- `places`: the settlements;
- `roads`: each as the cells it runs over, with its bridges;
- `sites`: ruins, caves, shrines and the like;
- `camps`: the enemies' camps.

Each place, site and camp has its own `seed`, for building it later.

## The peoples

Six peoples share the world. Each always lives in its own climate, but where its lands fall is
different in every world.

| People | Climate | Their lands | Their own buildings | Place names |
| --- | --- | --- | --- | --- |
| Humans | Temperate | Farmland, meadows and woods; heath where it's dry | Abbey, windmill, manor | Ashford, Brombury, Thornbridge |
| Elves | Mild and wet | Elfwood: the elves' old bright forest, meadows where it's dry | Moonwell, tree hall, starwatch | Silimere, Galadithas, Eleniawen |
| Dark elves | Cool and damp | Darkwood: gloomy forest; heath where it's dry | Spider shrine, obsidian spire, shadow gate | Velaeryn, Nyxazith, Malithlor |
| Cat folk | Hot and dry | Savannah: grassland with few trees | Sun temple, pride rock, watering hole | Rassari, Kakhan, Sharah |
| Lizard folk | Hot and wet | Jungle, and marsh where it's wettest | Ziggurat, hatchery, serpent pool | Oqsszul, Tlatzrith, Chakix |
| Orcs | Warm and very dry | Badlands; volcanic ash on the hills | War totem, skull pit, fighting pit | Drukugzag, Gorugash, Thrakadush |

Each people's `lands` (in `races.js`) says which biome their territory is, and whether a spot is
drier or wetter than their heartland. Hills in their lands get the people's hill biome. Patches of
woods, meadow or marsh break the lands up.

## The land (`terrain.js`)

1. **Heartlands.** One for each people is put anywhere at least 40 cells from the edge and at
   least 72 cells (2.3 km) from every other.
2. **Climate.** Each heartland takes its people's climate. Four wild places, as far from the
   heartlands as they'll go, take their own: two cold (frozen north), one sodden (marsh) and one
   scorched (waste).

   Every cell blends these, the nearer counting more, with a little unevenness. High ground is
   colder. So every people lives in its own climate, and the land between blends from one to the
   next.
3. **Height:**
   - rolling land everywhere;
   - mountain ridges that rise away from the heartlands, so ranges stand between peoples, not in
     their midst;
   - higher ground where it's cold;
   - the sea round it all, with a ragged coast.

   Heartlands are kept low hills, a little higher in the middle so rain runs off them. A volcano
   rises 30 to 38 cells beyond the orcs' heartland, towards the middle of the world, with ash
   fields round it. A faint ripple over all the land lets rain find its own way down.
4. **Rivers and lakes.** The land is flooded up from the sea (priority flood):
   - Hollows fill. A hollow at least a little deep, of 5 to 260 cells and not on a heartland,
     is a lake.
   - Bigger hollows are basins, with a river running through. Each cell of a hollow is filled a
     random little higher than the one before, so water finds a wandering way across it, not a
     straight line.
   - Each cell drains down the steepest way over the flooded land.
   - Rain is added up running down, more where it's wetter. Where enough runs, about 150 cells'
     worth, it's a river.
   - Every river reaches the sea, through lakes and other rivers.
5. **Territories.** Each people's lands spread from their heartland over land (not across the
   sea or a lake):
   - A step on the flat costs 1, more going up into the hills, and 3 to cross a river.
   - A people's lands reach as far as 54. Lands on the flat are about 1.5 km across from the
     middle; less against mountains.
   - Where two peoples' reaches come within 12 of each other, neither holds it. The **marches**
     between them are wild, and so are the far corners.
   - About 35 to 45% of the land is wild.
6. **Lands (biomes):**
   - water, and beaches by the sea;
   - snow on the peaks and cold heights; mountains on high ground (volcanic in the orcs' lands);
   - in a people's territory, their lands;
   - in the wild, the climate's: snow and tundra in the cold, boreal woods, savannah, jungle,
     badlands or volcanic ground in the heat, marsh where it's sodden, heath where it's dry, and
     woods and meadows between.

| Land | Where |
| --- | --- |
| Sea, lake, beach | Round the world; in hollows; by the sea |
| Farmland, meadow, woods, heath | The humans' lands; temperate wild land |
| Marsh | Sodden places; among the lizard folk's jungle |
| Elfwood, darkwood | The elves' and the dark elves' forests |
| Savannah | The cat folk's lands; warm wild land |
| Jungle | The lizard folk's lands; hot, wet wild land |
| Badlands, volcanic | The orcs' lands; the volcano and its ash fields; hot, dry wild land |
| Tundra, snow | The cold wild places; peaks |
| Mountain | High ground |

## Who lives where (`settle.js`)

**Settlements.** Each people has:

| Kind | How many | Spread (m) | Apart (cells) | Adventurers' guild |
| --- | --- | --- | --- | --- |
| Capital | 1, on the best land near their heartland | 200 | 30 | Yes |
| City | 2 or 3 | 125 | 24 | Yes |
| Town | 4 to 6 | 60 | 16 | Yes |
| Village | 6 to 9 (as many as fit) | 30 | 9 | Yes |
| Hamlet | 5 to 8 (as many as fit) | 18 | 6 | No |
| Farmstead | 6 to 10 (as many as fit) | 12 | 3 | No |

- Each is built on flat, dry land in their territory, better by a river or lake. They aren't built
  on beaches, mountains, marsh or volcanic ground.
- Two settlements keep at least the average of their "apart" from each other (but for a place
  moved out of water, below).
- **None stands in water.** Last of all, once the roads, sites, camps, hamlets and farmsteads are
  laid out, each place whose houses, walls and yards (as far as they reach from its middle, every
  people's: 140 m for a capital, 110 m for a city, 76 m for a town, 52 m for a village, 32 m for
  a hamlet, 28 m for a farmstead: `BUILT`) would stand over a river or a stream, however narrow,
  a lake or the sea, as the land's waters are drawn, is moved (`keepOutOfWater`). The ground is
  looked at every 12 m wherever any of the land's water is within two cells. The place goes to
  the nearest cell of its people's land good to build on, no more than 24 cells off
  (`MOVE_MOST`), where none of it would, as far from the other places as places are laid out if
  there's such a cell within 8 cells (`MOVE_KEEPING`), 5 cells from the sites and clear of the
  camps. Where there's no such cell, it may come nearer the
  others, but only so far as to stay clear of where they reach (`REACH`, a place's streets out to
  its edge, and a cell between); and where there's none of that either, it goes to the nearest
  that's least in water, if that's less than where it was. A lake's or the sea's water is looked
  for at each point and half the way to the points round it. The roads and tracks to each place
  moved are laid again in the order all the roads were laid, each over those laid before it, so
  they run as they would have; the others are kept where they were. So only the places in water
  move: about 20 to 30 of a world's
  180, most by a cell or two (32 to 100 m), none in the three worlds checked by more than 302 m.
  Nothing else moves: the sites, camps, hamlets and farmsteads are laid out where they would be
  anyway. This adds about 0.35 s to laying out a world, and 0.25 s to building one (the
  rivers' courses it works out are the plan's own, not worked out again: `watersOf(plan, made)`). (Before, 9 to 12 places in a world stood
  over water. A river kept its channel under a town while the town's squares were open street
  over it, so the town was cut in two on the navigation mesh.)
- Each is named in its people's tongue, from its starts, middles and ends. A name is never used
  twice in a world, and names with a part said twice ("Ingingwick") or three vowels together are
  passed over.

- **Hamlets and farmsteads** are settled last, with their own random numbers, so the rest of the
  world is just as it was before them. A hamlet goes anywhere dry in its people's lands, clear of
  everything else. A farmstead goes on farmland, a meadow, the savannah or heath within 12 cells
  of a town, city or village if it can, and elsewhere near one if not. Both keep 320 m clear of
  camps, like every settlement, and 5 cells from sites.

In all, a world has about 6 capitals, 15 cities, 30 towns, 40 to 50 villages, 30 to 40 hamlets
and 40 to 55 farmsteads.

**Roads:**

- Each people's settlements are joined by the shortest network, plus a couple more roads where
  going round by the network is much further. Roads to villages are tracks.
- The capitals are joined by **trade roads**.
- Each road is laid over the land the easiest way (A* over the cells). Going up and over woods,
  marsh, jungle, mountains, snow or volcanic ground costs more. (One way-finder lays all of a
  world's roads, about 150, in the same lists, each putting back only the cells it touched,
  rather than each road making and filling its own lists of all 65,536; and the queue that
  floods the land and finds the ways, `queue.js`, a binary heap, moves what's put in or taken
  out into its place rather than swapping it along. Laying out a world takes 0.7 s in headless
  Chromium, 0.84 to 0.9 s before; the same worlds, checked seed by seed.)
- Crossing a river is a **bridge**, and costs more.
- Following a road already there costs a third, so roads share their way where they meet. Trade
  roads are laid first, then roads, then tracks.
- Each hamlet has a track to the nearest bigger place of its people. Farmsteads have no road:
  they're reached over the fields.

**Sites** between the settlements, 5 cells clear of them and 8 from each other:

| Site | How many | Where |
| --- | --- | --- |
| Castle | 1 for each people | In their lands, by a road |
| Each people's own buildings | 1 of each of 3, for each people | In their lands |
| Ruins | 36 | Anywhere |
| Caves | 28 | Hills and rough land |
| Shrines | 26 | Anywhere |
| Standing stones | 14 | Heath, meadow, tundra, marsh, farmland |
| Watchtowers | 18 | By roads |
| Ruined castles | 5 | Only in the wild |
| A drake's lair | 1 | Volcanic ground, mountains or snow, in the wild |
| A Dreadthorn's lair | 1 or 2 | Out in the wild, high on volcanic ground or in the mountains (any high wild land if a world has too little), on a hillside, 40 cells (about 1.3 km) from each other and from the drake's (`DREADTHORN_LAIRS`) |
| A werewolves' den | 1 or 2 | Out in the wild, in the dark woods or the woods (any wild elves' woods, tundra, heath or mountain if a world has too little), on a hillside (where the land rises at least 0.2 m a metre across its cell, so there's one near to cut it into), 30 cells (about 1 km) from each other and from every other great lair (`WEREWOLF_DENS`) |
| The Tower of Sar Mordal | 1 | Out in the wild, on heath, badlands, tundra or mountain (any wild land if a world has too little), at least 1.8 km from every people's start (a little nearer each time, if nowhere that far will do), 30 cells (about 1 km) from every great lair, den and hell (`RIFT_TOWER`; WILDS.md *The Tower of Sar Mordal*) |
| An old graveyard | 1 for each people | Outside their start town, 8 to 17 cells out (about 250 to 550 m), in their lands, as near a road as there's room (`graveyards`) |
| Each people's works | 2 lumber mills, 2 mines and 2 quarries for each people | In their lands, not on their edge (`WORKINGS`), on gentle dry ground: mills in the woods, mines and quarries up in the hills, where there are any; by a road where there's one; two of a kind 24 cells apart (`workings`; docs/WAR.md, *The works*) |

Ruins, castles, people's buildings, works and the great lairs have names. The graveyards are laid
out last, once every place has been moved out of the water, from random numbers of their own, so
nothing else in the world moves for them; then the works, the same way; then the Dreadthorns'
lairs, the same way again, their ids after every other site's; then the werewolves' dens, after
those; then the hells' ways in; and last of all the Tower of Sar Mordal.

**Enemy camps.** There are 72 camps, of eight factions:

| Faction | Likes | And near |
| --- | --- | --- |
| Bandits | Farmland, meadow, woods, heath | Roads |
| Wolf pack | Woods, tundra, heath, elfwood | |
| Goblins | Heath, mountains, badlands, woods | Caves |
| Giant spiders | Darkwood, jungle | |
| Restless dead | Marsh, heath, tundra | Ruins |
| Trolls | Mountains, snow, tundra | |
| Raiders | Badlands, savannah, volcanic | |
| Cultists | Marsh, jungle, darkwood, volcanic | Ruins |

- Camps are 320 m clear of any settlement's edge, and 14 cells from each other. Each is of a
  faction that likes the land there, more often one that likes what's near.
- Three camps are pitched round where a player of each people starts, 0.9 to 2 km away and
  inside their lands or out: the first a player meets.
- The rest are out in the wild and at the edges of the peoples' lands.
- Each camp sends out 1 to 3 **patrols**, which roam no further than 180 to 320 m from it
  (`roam`). So meeting enemies means their camp is somewhere near. Destroying a camp will make
  its area safer (in play: a later step).

**How dangerous a camp is** (`campTier(camp, start)`, tiers 1 to 8) is decided in play, from how
far the camp is from where the player started:

- tier 1 within 2 km of the start;
- one tier more for every 850 m further;
- tier 8 from about 7 km.

A player of any people finds at least three tier-1 camps near their start, and camps of tier 5 to 8
at the far side of the world.

## Starting, and the adventurers' guild (`plan.js`)

- **Where a player starts** (`startFor(plan, people)`): a player picks their people and starts in
  their lands, in the town nearest their capital as the places are laid out (marked `start`
  before any place is moved out of water, so it's the same town whether or not the capital or a
  town has been moved since). It has a guild branch.
- **Branches** (`guilds(plan)`): every capital, city, town and village has a branch of the
  adventurers' guild, about 95 in a world. Players step between the branches they've been into
  through the portal in each one's hall, for gold (docs/GAME.md *The guild's portals*).
- **Districts** (`guildFor(plan, x, z)`): each branch's district is the land nearer to it than to
  any other branch.
- **Points of interest** (`openGround(plan, branch, seed, count)`): a branch will make these up
  out in the open ground of its district, between the settlements. They're clear of
  settlements, roads, water, sites and camps, and the same from the same seed. This is where
  the guild sends adventurers, so the land between the settlements isn't empty.

**Other lookups:**

- `landAt(plan, x, z)`: the land, people, water, road and height at a point;
- `cellAt(x, z)`: the cell a point is in;
- `campTiers(plan, start)`: every camp's tier.

## The world map (`world-map.html`, `js/lab/world-map.js`)

- **Draws** the plan for a seed:
  - the lands, shaded as if lit from the north-west by the ground's own heights (see *The
    ground's height* below), rock too steep to walk grey, with the rivers;
  - each people's lands, tinted and edged in their colour;
  - roads (trade roads widest, tracks dashed);
  - settlements (capitals ringed; guild towns edged heavier), with their names as you zoom in;
  - sites, marked by kind;
  - camps, as triangles coloured and numbered by tier from the chosen start;
  - optionally, patrol ranges and guild districts.
- **Controls:**
  - wheel or pinch to zoom, drag to move about;
  - point at anything to see what it is, and how high the ground is there;
  - choose the seed, or another at random;
  - choose which people to start as.
- **Its address** remembers the seed and the people.

## The world in chunks (`core/overworld.js`)

`buildWorld({ seed, race })` lays out the plan, makes the town (`core/world.js`) and sets it in
where a player of that people starts (`startFor`), and makes the world outside, `Overworld`: a
map like any other (`core/grid.js`: blocked, opaque and ground for any square), all 8 km of it on
1-metre squares, made a chunk at a time as it's needed and kept (the last 256 used: about 5 megabytes), the same
every time it's made again. The game draws it round the player as they go (`world/chunks3d.js`:
see GAME.md). A world server, with players in several places at once, keeps as many chunks as
they need (`keep`, told by `server/ahead.js`; its ground's heights with them, `Ground.keep`):
never fewer than the 256. A chunk can be made a piece at a time by whoever makes the world ahead
of need (`chunkWithin`, `MAKING`: its squares eight rows a piece, then its ground, its trees, its
features; a piece at the least each time it's asked for, the chunk kept once it's whole, and
finished at once if it's asked for whole meanwhile), which is how the server makes what's round
its players between its steps and the game makes the ground the world will soon want between its
frames (docs/WAR.md *Made ahead on the world server*). The chunk is the same however it was
made; one half made when a fortification, a stockade or what's fallen across the way changes is
begun again, so none is made of the world at two moments. Each square of a chunk comes from the
plan's cell under it:

- **The town**, where it's set in: its own squares, just as it was made.
- **The other settlements** (`core/settlements.js`): each capital, city, town, village, hamlet
  and farmstead is laid out by the town builder (`layoutTown`, from its own seed and kind, its
  main streets heading the ways its roads leave it) when the world within a chunk of its square
  is first made, and kept. The same place is laid out the same every time. A town takes tens of
  milliseconds to lay out, a capital up to two hundred (more on a phone), so the game lays out
  those within five chunks of the player ahead, and those by the ground the world will soon want
  (`core/host.js` `soon`), in a worker (`world/layouts.js`), and gives them
  to the world (`give`), which takes one when it's first wanted if it was laid out from just what
  it would be laid out from here (`specOf`), and otherwise lays it out itself: the same either
  way, so everyone playing together has the same world, and in the same order. Where it has
  something (its streets, its market or green, its buildings, yards and trees, and everything
  inside its edge), the world takes its squares; its fields are the land's own. Its buildings,
  props and trees are drawn with the chunk their middles are in (`piecesIn`), and so are the
  yards behind its houses, their fences in the way (their squares blocked) but for their
  gateways, their beds' plants grown with the undergrowth (`yardsIn`: GAME.md); a yard reaching
  past its edge into water, under a bridge or over a road is dropped, its fence's squares
  unblocked (`settlement.yards`).
  Each people's settlements are laid out and built their own way (`layoutTown({ people })`:
  GAME.md, *Towns*), the start town too: a cat folk's start is a cat folk's town. A lizard
  folk's lagoon is the world's water (its squares `WET.still`), its bed dug down below the town's
  ground (`Ground`'s `sunkNear`: `#lagoonsNear`, `core/lagoons.js lagoonDepths`), its surface 0.25 m
  below it (`surfaceAt`, out to 3 squares round its water: `lagoonReach`), and its plank walks
  drawn as bridges, their decks as high as the town's ground (`#walksIn`: each walk's `level`, its
  settlement's pad's), their squares bridges' (`heightAt` stands anyone on one on its deck).
  GAME.md, *The lizard folk's lagoon*.
  A settlement's main streets run out through its fields to its edge. Where one crosses a river
  there (none is left under its houses: *Who lives where*), it has a bridge of its own
  (`#streetBridges`). The bridge is found along the street and on past its end, 10 m past any
  river it would run into there (`STREETS_ON`, but no more than 80 m: `STREETS_FAR`), so it reaches
  the far bank, as a road's bridges are found, and is made as a road's: of stone on a town's and
  bigger places' streets, of stone or timber on a village's and smaller places'. There's none
  where a road's bridge crosses there already. These bridges are drawn, walked over and in the
  navigation mesh as a road's are, and found as the settlement's laid out, so a chunk is the same
  whichever chunks were made first. Any other square of its streets over the land's water is the
  water's: waded where the land's would be, else not walked.
- **Fingerposts** (`core/signposts.js`; the user: "a wooden road sign with nearest town names on
  the roads leading out of town"): each town, city and capital has one beside its main road out
  (its biggest: a trade road, a road, then a track), always outside the ground of every
  settlement (past its fields, and its walls and gatehouse if it has them), so walled peoples'
  cities have theirs on the world's road past their gate. It stands on the first stretch of that
  road past the edge of its ground, 6 m along it to its right going out if there's room, else its
  left, else further along (up to 40 m: `SIGNPOST.past`), or a little further off the road (up
  to 5 m: `SIGNPOST.aside`), clear of every settlement's ground, the water, its own roads and the
  roads as planned. If its main road has no room anywhere, its next biggest is tried. It's
  raised as the road out is joined to the town's streets (`Overworld#join`, `#raisePost`; the
  start town's when its roads are laid), looking at nothing that's laid as the world's made (the
  trails, the other settlements' joins), so it's the same whichever chunks are made first. It's a
  prop of its town's (`signpost`, one plot): drawn with the chunk its middle's in, its four
  squares blocked (`Overworld.fingerposts`), the navigation mesh walking round its foot as it's
  drawn (`setpieces/outlines.js`). A squared oak post 3 m tall on a stone foot, capped, with a
  board for each of the nearest three other towns, cities and capitals (`boardsFor`), the nearest
  at the top, all above anyone's head: each board points straight at its town, its end shaped
  to a point, and is lettered on both faces, the right way round from either side, with the
  town's name, how far it is from the post as the crow flies, to a tenth of a km, and an arrow
  towards the point (`world/art/kits/props.js` `signpost`, `kits/signs.js` `fingerboardTexture`).
  The building lab's *structures* has one to look at.
- **Each people's castle, special places and watchtowers** (`core/sites.js`, `Sites`): the
  plan's castle for each people, their three buildings of their own (the cat folk's sun temple,
  pride rock and watering hole; the orcs' war totem, skull pit and fighting pit; the lizard
  folk's ziggurat, hatchery and serpent pool; the elves' moonwell, tree hall and starwatch; the
  dark elves' spider shrine, obsidian spire and shadow gate; the humans' abbey, windmill and
  manor) and the watchtowers, built at their size (`siteSize`: the humans' castle a hill citadel,
  *Hill citadels* below, 42 by 42 plots at the most; a tower 2 by 2). Each is set down the first
  time a chunk near it is made
  (`settle`), at its cell's middle or as near as it can be (up to 48 metres off, in 4-metre
  steps round it) clear of roads and water, facing the nearest road within six cells (each
  square's land looked at once however many tries it's under, and the squares that ruled out
  earlier tries looked for first: a castle that has to move is set down in a few tens of
  milliseconds, where it took up to a second); it takes
  the squares under it (blocked, and not seen through), and trees and the land's features keep
  6 metres clear of it. The same every time. The elves', the orcs', the cat folk's and the dark
  elves' castles
  take only the squares under what of them is solid (`core/setpieces/castles.js`: their walls,
  towers and buildings), their courtyards open ground walked into through their gates
  (`courtAt`: flagstones, the orcs' trodden earth), their keeps' doors cleared as a neutral
  site's (the elves' back tower, the orcs' longhouse, the cat folk's tower house, the foot of the
  stairs up to the dark elves' Black Tower: the terrain plan's M7.5b-3). The lizard folk's
  temple-fortress stays solid all through but for the end of its causeway, its palace's door
  gone into from there.
  - **Where they'd rather lie** (`LIE`): each people's castle, the dark elves' obsidian spire,
    the elves' starwatch, the cat folk's pride rock and the watchtowers stand on the highest
    ground they can within 64 m of their cell's middle (of spots 16 m apart, as high as they
    stand over the land 24 m past their reach, none whose land rises or falls more than 6 m
    across them); the cat folk's watering hole, the lizard folk's serpent pool and the elves'
    moonwell in the lowest. The land's own height is looked at, on a lattice 8 m apart, each
    point once. Then their ground is raised on a mound over the land's (a castle 4 m, the spire
    5, the starwatch 3, pride rock 4, a watchtower 2) or sunk into it (the watering hole 1.5 m,
    the serpent pool 1.2, the moonwell 0.8), its banks eased into the land as every pad's are.
    Of the next best spots, the first clear of roads and water is taken; wherever's clear, as
    for the rest, if none is.
- **Lakes and the sea**, their shores blended from cell to cell across the cells' middles, a
  little ragged.
- **Rivers** (`terrain/waters.js`): each river cell runs into the cell beside it that more water
  runs through (or a lake or the sea beside it). Its course is a curve through the cells' middles:
  from halfway along the way in, bending round its own cell's middle, to halfway along the way out.
  It carries on from the cell above it that most water comes from; the rest join it from the side.
  - Each curve is drawn as four straight pieces, then wanders up to 7 metres more.
  - Rivers are 3 to 10 metres wide, wider the more water runs in them. They widen half as much
    again as they run out into a lake or the sea.
  - A river is deepest in its middle: 0.75 m, and 0.3 m more for each metre of half-width.
  - Each cell's stretch falls one of three ways:
    - **calm**: under 2 in 100. Its surface slopes steadily down.
    - **rapids**: under 8 in 100.
    - **steps**: steeper, or falling 2.5 m or more over a cell. Pools are held level, each
      under the land all along its stretch (looked at five times along it, where it lies in the
      world), and each spills over a lip into the next where the land under it drops at least
      0.6 m. A cell can drop at its very start, the cell above it ending with a lip down onto it.
      A high drop is a waterfall.
  - How fast a river runs comes from Manning's equation, from its depth and the fall of its
    surface. A pool's fall counts as 2 in 1,000, and the river bed is rougher the steeper it falls.
    - That gives about 0.7 m/s on a calm river, up to 4.5 m/s down rapids.
    - The water speeds up over a lip, and churns below it.
    - It runs fastest in the middle and is still at the banks.
    - It slows to a stop as it runs out into a lake or the sea.
  - **Fords:** about one in five calm cells of a small river (half-width up to 3 m) is a ford.
    Over the middle half of its stretch the river is 1.4 times as wide and 0.35 m deep over
    gravel, so slow and shallow enough to wade.
    - **Listed** (`Waters.fordOf`, `fordsNear`, `fords`): each ford's middle, where it's
      fullest, where it lies in the world, and its banks straight across the river from it as
      the river lies there (the river's wandering leaves them within a metre or so of the water's
      edge); worked out once each.
    - **The way over** (the user: "mark fords on the ground so they're legible at a distance"):
      straight across each ford at its middle, from bank to bank and 6 m on up each
      (`FORD_WAY`), 2.2 m wide, the banks' ground is a foot track's (`Overworld#fordWayAt`:
      `GROUND.road`, its `road` still null, so no bridge is built and no road's rules apply). The
      water across it stays the ford's, waded; its bed's drawn as the track's (`onFordWay`), so
      it shows as a bar of pebbly earth under the shallows. Trees, the land's things and the
      fields keep off it as off a road, the fields a verge off it (`VERGE`). It's worked out from
      the plan's rivers alone, so the same whichever chunks are made first.
    - **Drawn** (`world/art/kits/fords.js`): a row of stepping stones straight across each,
      0.85 m apart, from half a metre up one bank to half a metre up the other, their tops just
      clear of the water, of the land's own rock (`LOOKS`), and half as big again in rocky lands
      (`ROCKY`: the mountains, the badlands, volcanic land and the snows); in wooded lands
      (`WOODED`: woods, the darkwood, the elfwood and jungle) a fallen tree's trunk lies across it
      too, each its own (`fallenTrunk`, from where the ford is; the user: "Fallen logs would not
      look identical and be positioned identically each time"):
      - **where it lies:** askew of the stones by up to about 25° either way, mostly downstream
        of them but a quarter of the time up, a way along the ford, its ends up the banks 0.6 to
        2.4 m each, and always at least 1.5 m clear of the stones, all along it however it lies;
      - **its shape:** 0.22 to 0.38 m thick at its root end, flared there, tapering to two-fifths
        to three-fifths of that at its broken top (its root at either end); bent a little and
        wandering ring by ring, out of round, sagging between the banks onto whatever's under it;
      - **what's on it:** two to five knots (the cut-off stubs of branches long gone), one to
        three bare branches sticking up and out towards its top (drooping, now and then forked,
        any that would reach over the stones turned the other way), and, where it was torn up
        rather than snapped (a little over half the time), three to five broken roots splayed
        back from its root end; its broken ends jagged, long splinters and short;
      - **its wood:** bark, darker underneath; or, three times in ten, lain long enough to have
        lost it, weathered grey; each a little lighter or darker than the next.

      They're only drawn: nothing's blocked and nothing's in the navigation mesh (the user: "the
      art must not be baked solid"), so the ford's walked as it was, across its water.
    - **On the maps:** a row of pale stones straight across the water (`minimap.js` `fordMark`),
      on the minimap and the world map near in, as bridges are; and on the world map further
      out, three stones across each ford in the chunks the player's been in.
  - **Wading:** water up to 0.5 m deep, where its depth times its speed is under 0.6 (the
    flood-safety limit for an adult), can be waded: fords, and the shallows of lakes and the
    sea. Its squares are open, and the navigation mesh walks it as a ford. A river is waded only
    where it can be waded across (a ford), not along the shallows at a deep one's banks.
  - **Mountain streams:** every dry cell of the hills and mountains (half the plan's height and
    up) that 20 cells' rain or more runs through starts a stream. It runs on the way its water
    goes (to the cell beside it more runs through) until it meets a river, a lake or the sea: a
    thousand cells of them. Streams run as rivers do, in the same courses, reaches and steps, but
    are 1.2 to 2.8 metres wide and 0.3 m deep and 0.12 m more for each metre of half-width, with
    no fords. Being so narrow, a stream can be stepped across wherever it's shallow enough to
    wade, however fast it runs.
  - Every river's surface is no higher than the land at its cell's middle less 0.4 m, never
    below the sea's, and never higher than anywhere upstream. Each lake stands at one level:
    its lowest cell's, as low as the rivers running into it. A river running out into a lake or
    the sea is at its level from where it reaches it (a pool spilling over a lip at its shore,
    not out in it), and its bed there never rises off the lake's or the sea's floor.
- **Roads**, along the plan's roads, smoothed from cell to cell (rounded twice at each corner):
  trade roads 4.4 metres wide, roads 3.6, tracks 2.2. Where the plan's cells rise or fall six
  times a road's grade or more from one of its points to the next, that stretch (from three
  points before to two after) is found its own way over the land (`terrain/ways.js`): over a
  lattice of points 4 m apart, sixteen ways out of each, a step steeper than the road's grade
  costing dearly and one three times steeper not taken at all, nor any into a lake or the sea,
  and turning costing a little, so it climbs across the slope in long straight legs and
  hairpins, rounded at its turns (the points it turns at kept, so a hairpin's leg runs all the
  way to its turn; each stretch found from its northern end, so two roads sharing
  it, one going up and one down, share its way). The roads from the town start from where
  its streets leave it. A road to another settlement stops 2 metres short of its square (on
  dry land: never in a river, so its bridge over it is its own) and
  waits: when the settlement's laid out, it's carried on to the end of the main street nearest
  where it comes in. Roads go round lakes, and cross rivers only on bridges: where a road runs
  over a river (looked for every half metre along it), a straight deck from 1.5 metres onto one
  bank to 1.5 metres onto the other, 0.4 metres wider each side than the road. Every square under
  it can be walked over. The roads' and trade roads' bridges are of stone, and half the tracks'
  (by where they cross: `BRIDGE.stone`; the terrain plan's M7i-2): reaching 8 m onto each bank,
  their decks level over the river (4 m over its water on a track's packhorse bridge, humped over
  one high arch; 2.8 m on a road's; 2.6 m on a trade road's, over a row of lower arches) and up a
  straight ramp from each end, no steeper than about a grade of 0.4; a trade road's within 600 m
  of a capital's or a city's edge has a gate tower on it (`tower`). Each knows its road's kind
  (`kind`) and its ramps (`ramps`). A stone bridge's squares are cobbles (walked on as they're
  drawn, with no planks' thickness), a timber one's planks. Where roads share their way over a
  river, the widest of their bridges
  (of those as wide, the westernmost). Bridges are found on the roads as planned, never on the
  bit carried on to a settlement's street, so a chunk is the same whichever chunks were made
  first (a test makes the chunks between the town and a neighbour in both orders).
- **Trails** (`core/trails.js`), foot paths 1.4 metres wide up to each cave, ruin, shrine, ring
  of standing stones, ruined castle and lair in the hills and mountains (the plan's height half
  and up) within 700 m of a road: found their own way over the land as steep roads are, at a
  walker's grade (25 %), within 160 m of the straight way, keeping out of the town and the
  settlements. So a trail up a mountainside zigzags up it in hairpins, and climbs the steepest of
  it in stone steps (below). The sites nearest a road
  are reached first, and each from its road or from a site reached already, whichever's nearer,
  so trails branch from one another rather than running side by side (27 on seed 1). Each is
  found the first time anything's wanted of a chunk its room reaches (`#roadsIn`), or ahead of
  then in the terrain worker (`world/terrains.js`: those within five chunks of the player first,
  then every other in the world, one at a time: about a second's work in all) and
  handed over: the same way either way, so every player's world agrees. It's walked as a road
  and drawn as one, and levelled into the ground as roads are (below). One found in a step after
  all is counted (`core/probe.js` `trails.found`): one alone can take 150 ms.
  - **To the site's front:** the site's turned to face the way its trail comes, and the trail
    ends 2 m before its front, where its way in is (a cave's mouth, a ruin's door, a ruined
    castle's gate); trails branching from it start there too. A cave or lair cut into a
    hillside faces down the hill instead, and its trail ends past the banks of the floor dug in
    front of it, where that floor's level with the hill (`sites.js` `cutOf`).
  - **Stone steps** (`ground.js STAIRS`): where a trail's land rises more than 35 % within 10 m
    either way, it may climb at 45 % (24°) instead of a path's 25 %, in stone steps 0.18 m high
    (`art/kits/steps.js`: GAME.md, *Stone steps*); finding its way, where the land beside it
    rises more than half a metre a metre it may go up in steps, each metre of them counting for
    two of path. On seed 1 about a tenth of the trails' 14 km is in steps, in 64 runs.
  - **Long enough for its climb:** a trail's way is found climbing no faster than its steps
    between any two points it turns at (ways.js `hard`), nor rounding a turn up the slope faster
    (each turn's cut from the point before it to the point after); only where there's no such
    way within its room is one climbing faster found, as before. So it isn't cut deep into the
    land to keep to its grade. Kept to a path's grade on ways too short for their climb, four of
    seed 1's trails were cut 28 to 50 m into the mountains below their sites; now none's cut more
    than the floor dug in front of a cave in a hillside (9 m), and the trail to cave-84, which
    went up a cliff, goes round it, twice as long as the straight way. Walked on the navigation
    mesh 40 m at a time, 3 of their 403 stretches can't be (51 before): where a trail leaves its
    road, and at two tight hairpins.
  - **Round the sites, over rivers at fords:** a trail goes round the footprint of every site no
    people keeps near it (2 m clear: its own but for its front), crosses a river only at a ford
    (where it can be waded), and keeps out of a lake's shallows (where the ground dips under the
    water though the land's lie doesn't). On seed 1 one trail, to a shrine beyond a lake, is no
    longer found.
- **The ground**: grass (drawn in each land's colours, and in each people's homeland, the
  plan's territory as first claimed, its own ground: GAME.md, *The ground*), soil in farmland's
  fields (`core/fields.js`: blocks of parallel strips, each its own crop, grass verges and
  baulks between, some blocks pasture: GAME.md, *Fields*), road, planks on bridges.
- **Trees**, tried every 4 metres (a random way in): as many as the land has (`FLORA`, trees to
  100 square metres: a wood 0.9, the darkwood 1.1, jungle 1.2, a meadow 0.25, farmland 0.12, the
  badlands 0.04; beaches and water none), of its kinds (oak, beech, birch and apple in meadows;
  spruce and pine in the darkwood); in a people's homeland seven in ten are their own tree
  (`HOME_TREES`: the cat folk's acacias, the orcs' ironbarks, the lizard folk's willows, the
  elves' silverbarks, the dark elves' nightspires). Each keeps 2 squares from roads and water, 3 metres from the
  town, and 12 metres from the settlements, sites and camps still to be built, and out of the
  fields' strips (on their verges, as hedgerow trees); its trunk blocks
  the four squares round its point, and can't be seen through. A chunk's trees come from its
  own seed, the same random numbers used for every try, planted or not, so they're the same
  whatever's made round them. Each tree's leaves take a colour from its land's own few
  (`world/canopy.js` `CANOPY`: the farmland's and meadows' greens with warm and golden ones among
  them, the marshes' and the elfwood's bluer greens, the darkwood's violet-dark, the savannah's
  dry olive, the tundra's cold greens and golden birches), picked by where it stands (a hash of
  its trunk's spot) and a little lighter or darker than its neighbours; golden only on
  broadleaved trees, never on a pine or a spruce; the peoples' own trees keep their own colours.
  The trees seen from afar take the same colour, so one turns into the other unseen.
- **Great lone trees** (`core/lonetrees.js`): one tried in every 128 metres square, in its own
  spot two metres or more inside its chunk; kept if its land's open land (a meadow 0.55, farmland
  and heath 0.45, tundra 0.2), there's no water, the land rises no more than 1.6 m across its
  crown (6 m either way), it's 24 metres or more from a settlement's edge and 64 from a place,
  and no square within three metres of it is in a field's sown strip: about two hundred and fifty
  a world on seed 1. Each is a great oak (`greatoak`, three ways grown: 13 to 16 m high, a short
  massive trunk breaking into great crooked limbs, its crown wider than it's high), its trunk
  filling the sixteen squares round its point. The land's other trees keep 16 metres off every
  one (planted or not), near and from afar, so each stands alone. Worked out from the plan alone
  as the world's made (80 to 170 ms), so the overworld and the far trees find the same ones.
- **The land's own features** (`core/wilds.js`), tried every 8 metres (a random way in) from
  the chunk's own random numbers, after its trees: boulders, rocky outcrops, fallen trees,
  stumps, dead trees still standing, bushes, cairns, standing stones, termite mounds, haystacks
  and scarecrows (the only ones in the fields' strips), log piles, ruined walls and a great beast's ribs. Each land
  has about so many a chunk (`LANDS`: none in water, 2 on beaches, 4 in meadows, 7 in the woods,
  9 in the mountains) of its own kinds, as likely as it says; they gather as they would, the
  rocky kinds where smooth noise across the world says it's rocky (and bigger there) and fallen
  wood where it's been let go. Rock lies as rock does (`ROCKFALL`, the research report behind the
  rocks' looks): many more small rocks than big ones, a rocky kind's size within its range falling
  off as an exponential does (and its stones'); below a cliff, its rockfall's talus fanned out up
  to 14 squares from the cliff's foot (where the ground's lower than the cliff: `cliffsOff`, from
  the land's own cliffs in the chunk and those round it as it lies before anything's built,
  `Ground landAt`, so asking sets nothing down round it), rockier there, its blocks
  smaller near the cliff and bigger further out, as they roll; and steep ground rockier. (The
  sizes and the talus with `exact.js`'s logarithm and exponential, the same in every browser.)
  A boulder lies along the way the rock runs there, give or take a
  quarter of a right angle (its strike: `strikeAt`, slow noise 400 metres across, so a stretch's
  boulders all lie one way), among one to five smaller stones (`CLUSTER`: more where it's
  rockier; a quarter to a half its size, a metre or two to four and a half beyond it along the
  strike, either side, straying across it no more than a third as far; from its own random
  numbers, so the chunk's other features are where they'd be without them), each kept as the
  features are (below), none hiding what's behind it. Each takes the squares under it (a
  boulder's disc, a fallen tree's line), and hides what's behind it if it's taller than anyone's eyes (1.65 m), so paths go round
  them and they can be hidden behind; it keeps two squares from roads, bridges and water, clear of
  the trees, the town, the settlements' streets and buildings and the places still to come, a
  square from the next feature, and three squares inside its chunk (so it never meets the next
  chunk's trees). In a people's homeland their own things are among them (`HOMELANDS`: the
  cat folk's termite spires and kopjes, the orcs' skulls on poles, stakes and the wrack of old
  fights, the lizard folk's mangroves and stelae, the elves' moonstones and leaf lamps, the dark
  elves' webbed stumps, cocoons and black crystal), a chunk having as many as its land's or
  three quarters of both together, whichever's more. A world has about three a chunk on
  average. The grass, flowers, pebbles and sticks between them are the drawing's alone
  (GAME.md, *The world outside*).
- **Arches of rock** (`core/arches.js`; the terrain plan's M7h-2, reworked): a fin of rock with a
  hole worn through it, standing over open ground on two legs, one to three in each stretch of
  rocky land. A region is the plan's
  cells of one land joined side to side (mountain, badlands, heath, savannah, volcanic, tundra,
  snow, beach), none in one under 600 cells (about 0.6 km²), one more for each 2,400 cells
  past that, three at most. Each region's cells are tried in an order of the world's own: an
  arch stands in a cell's middle if the cells round it are all its land, with no road or water
  in them; 96 m or more from a settlement's edge or a place; at least 640 m from any other arch;
  with its whole footprint inside one chunk; and on gentle ground (its feet no more than 0.3 of
  its span apart in height, the ground under its middle within 2 m of the line between them).
  Its own numbers give it its way round, its span (9 to 16 m between its legs' middles), how
  high its underside stands (6 to 11 m) and how far on each foot runs outwards along the fin
  (`reach`, 1.5 to 6 m each, the rock sloping down into the ground there: `legsOf`). Seed 1 has
  11, in five lands; seeds 2, 3 and 7 have 8, 10 and 13; worked out once a world (20 to 70 ms).
  Its legs take the squares within 2.4 m of the line from each foot out to where it reaches
  (blocked, and hiding what's behind them); under its span the ground's open and walked through;
  nothing's grown or placed within 4 m past its furthest reach (`roomOf`; a clearing, as round
  the places). If any of its legs' squares is a road's, water, a bridge or built on, it isn't
  there at all. A chunk's arch is one of its features (`kind: "arch"`, `arch`: arches.js's own).
  `NET_VERSION` 26 (24 when its legs were round footprints at its feet). Its rock is the cliffs'
  material, whose shader's made at load (the chunks' primer: a face of rock under the ground); made
  the first time an arch or cliff came into view, it held an iPhone's frame up 0.4 s.
- **Broken aqueducts** (`core/aqueducts.js`; the terrain plan's M7i-3, §9's humans: "ruined
  villages; hill citadels; broken aqueducts"): a straight row of stone piers striding across a dip
  in the humans' land, arches between them carrying a channel no water's run in for an age, a
  stretch of it whole and the rest broken. A region is the plan's cells of the humans' land joined
  side to side, none of them water; none in one under 1,000 cells (about 1 km²), one more for
  each 3,000 past that, three at most. Each region's cells are tried in an order of the world's
  own: from a cell's middle, six headings, the one across the deepest dip (its lowest pier lower
  than its ends) whose every pier is on the humans' land, on no water and no road, 80 m or more
  from a settlement's edge, a place or a site; 900 m or more from any other aqueduct and 80 m from
  any arch of rock. Its own numbers give it 9 to 15 piers 7.5 to 10 m apart (each 2.2 m along it
  and 2.6 m across), its channel 8 to 14 m over the highest ground under it (no pier taller than
  28 m). Its fates are drawn from its own numbers too (`fatesOf`): a stretch of 40 to 65% of its
  piers kept whole, never its ends, its arches all standing (bar one, three times in ten); beyond
  it each pier fallen (a third of them, more at its very ends), broken to a stump (30% of its
  height or more), or whole, an arch between two whole piers there standing one time in two. A
  pier across a chunk's edge has fallen (a chunk's squares are its own). Seed 1 has 2; seeds 2, 3
  and 7 have 1, 3 and 3; worked out once a world (30 to 100 ms). A standing pier takes the squares
  its footprint covers (to a quarter of a square past it: `pierSquares`), blocked and hiding
  what's behind; under its arches and where it's fallen the ground's open (its rubble's walked
  over); nothing's grown or placed within 3.5 m of a pier's middle. Each pier is one of its
  chunk's features (`kind: "aqueduct"`, `aqueduct`, `pier`: its number, `standing`: false if it's
  fallen, or if any of its squares is a road's, water, a bridge or built on, when it has none).
  `NET_VERSION` 28.
- **Hill citadels** (`core/setpieces/citadel.js`, `core/sites.js`; the terrain plan's M7i-4,
  §9's humans: "hill citadels 2–3× today's scale on stepped pads"): the humans' castle, three
  wards one above another up a hill, each walled round, a tower at each corner of its walls
  standing out from them (a third of its radius past their face). Laid out from the site's seed
  (`layoutCitadel`): the outer ward 12 or 14 sided, its walls' outer faces 76 to 82 m from its
  middle, 8 m high; the middle ward 8 sided, 53 to 57 m, 10 m high, 8 to 11 m higher than the
  outer; the inner ward square, 24 to 27 m, 12 m high, 8 to 11 m higher again: the inner walls
  higher than the outer so both can shoot at once (Beaumaris), the towers 30 to 60 m apart, each
  ward's towers 2.5 m or more clear of the wall round it. Its gates a quarter of the way round
  each from the last, the same way round (the way in winds round the hill under the walls,
  turning at every gate: Krak des Chevaliers, Himeji); a stair against each inner ward's terrace
  face up to its gate. Round the outer ward a round moat (Bodiam's, Caerlaverock's, Kirby
  Muxloe's): its far side a circle 10 m out past the outer towers' faces (17 to 18 m from the
  walls' middles), its bed 4 m under the outer ward, its water 1.4 m down (`moatReach`: "face",
  "lip", "glacis"); the outer wall and its towers rise out of it, its far side a curved wall of
  stone 2.4 m thick holding the glacis up, its coping the glacis's edge; over it at the front a
  bridge 4.4 m wide, from the outer gate the drawbridge (its leaf 6 m, let down on a pier), then
  two stone spans to a gate tower, 11 m across and 9 m deep, standing 0.6 m out into the water
  from the far side over the bridge's end (`approachOf`); beyond the moat the glacis, 12 m of flat
  ground at the outer ward's level before the hill falls away. The inner
  close (Stirling's, Edinburgh's Crown Square): the keep in its back corner away from its gate,
  16 to 19 m square and 34 to 40 m high, its door towards the gate; the great hall along the side
  away from it (10 m deep, four fifths of the side), the chapel along the other in front of it (8 m
  deep, 10 to 19 m long, its apse towards the keep). Lean-to ranges along the lower wards' walls
  (7 m deep), on the sides away from the gates and stairs, clear of the next ward's walls and
  towers by 2 m (most citadels have a few; a few have none, as Spiš's lower ward is empty).
  Set down as a castle is, high (`LIE`), but on a footprint of its own (`outlineOf`: its glacis's
  edge, a metre past it, as a polygon of 32 corners) up to 192 m from its spot, where its land rises or falls no more than
  14 m across it: seeds 1, 2, 3, 7, 11 and 23 all find one; with none that near, up to 320 m
  (seed 4242's, roads and water all round its spot). It's set down as the world's made
  (`settleCitadels`, 100 to 200 ms; the one humans' castle a world), not when the player first
  comes near, as its moat and the ground it keeps clear are wanted from afar. Its outer ward and
  glacis on its hill, the land under it on average raised 7 m (`citadelLevel`, to the ground's
  step) and eased out into the land round it over 40 m from the glacis's edge; the moat's bed dug
  into it out to its far side's face, eased up to the glacis over 0.6 m inside the far side's wall
  (the ground's 1 m lattice spreads that a metre and a half either way: still inside the wall,
  and under the water at its face); each ward in a terrace higher (the outer above the moat),
  eased up inside its wall's outer face over 2.5 m (under its retaining wall). Each of these a pad
  (the glacis and the moat's bed discs, then each ward a regular polygon: core/terrain/ground.js
  `sides`, `apothem`, `turn`, `level`), applied in that order. It's walked into (the plan's
  M7.5b-3e; `citadelWays`): over its bridge, through its gate tower and its gate, up the stair
  to each inner ward's gate and on through it, to the door of its keep (gone into: its great
  hall, as the other peoples' keeps). What stands within its outer wall (`citadelWays` `solid`:
  each ward's walls, split at its gate, and its gatehouse; the retaining walls' battered feet;
  its towers, the outer gate's twin towers, the ranges, hall, chapel and the keep on its plinth
  with its forebuilding, its needles and the gate tower's sides and turrets) takes its squares
  (blocked, not seen through); the rest of its wards' ground is open, paved (`GROUND.courtyard`),
  but down a terrace's face under its wall, too steep to stand. Its ways over what's built
  (`citadelWays` `decks`: the way from the bridge's far end over the moat, through the gate tower
  and the outer gate to the outer ward; each stair's lower flight, its turning landing, its upper
  flight, its gate's landing and the passage through the gate into the ward above; the keep's
  steps, from their foot through the middle of each tread to the top one's, level from there to
  its door's sill, as high over the inner ward as the art builds them: sites.js lifts a deck over
  the innermost terrace by as much as it stands over it) are decks, as
  the bridges over the rivers are: their squares open and paved whatever's under them, their
  height along each the deck's (`sites.js` `deckAt`, `decksNear`; the overworld's `heightAt`),
  rising from one end to the other up a flight; under a deck more than a metre over the ground,
  the stair's masonry, nothing's walked (navigation/tiles.js). The rest within it (`insideCitadel`)
  still blocked. Its moat's squares (`inMoat`: from the
  outer wall's face on in under its far side's wall, nearly to its back, so the water meets the
  face wherever the squares fall) are still water at the moat's level (`moatAt`, `moatLevelAt`;
  the overworld's `surfaceAt`), too deep to wade (even where the glacis stands over the water
  under the wall), drawn as the world's water is and on the minimap; the squares from there to
  2 m behind the wall (`CITADEL.moat.kept`) built ground (`rimAt`: blocked and solid, but seen
  over), so no cliff of rock is drawn on the steep ground under the wall and none stand at its
  very edge. Round it, out to its glacis, the hill's fall and 20 m more (about 172 m from its
  middle: `clearingOf`), the ground's kept clear (`clearedAt`): no
  fields or hedges (near, and seen from afar: world/ground.js `FIELDS_CLEAR`), no trees and none
  of the land's features (its clearing). Each of its parts (`citadelParts`: walls, towers, stairs,
  the moat's far side in 16 curved stretches, the bridge, the gate tower, ranges, hall, chapel and keep) is a piece of
  its own, drawn by the chunk it stands in (`piecesIn`), standing on its ward's terrace.
  `NET_VERSION` 29.

Water can't be walked into, but can be seen over, except where it can be waded. A chunk takes
about 3 to 5 ms to make in Node,
its features about 1 ms more, and laying out a settlement 5 to 80 ms more (once).

## Bellhaven, the White Castle (being built)

A place of its own for one quest: the Order of the Bell's mother house, where they forged the
blessed silver (the Bellbound thread), empty a hundred years till a hedge-priest rang its Great Bell
again and raised the Order up anew, zealots who hold it now (docs/WILDS.md, *The Order of the
Bell*). It's a bought scene, DmitriyDryzhak's White Castle
from Fab (licensed: `client/models/scenery/LICENSE.md`): the castle on its crag, a chasm, and a
130 m bridge over it. The owner's plan, in order:
1. **Its own map**, entered by crossing the bridge from a landmark in the world.
2. **The landmark**, where the castle is seen far off, light enough for the world's budget, until
   its way in at the bridge's road's end is stepped onto and the castle loads, behind a loading
   screen.
3. **The keep**, a dungeon behind its doors.
4. Stairs to a map of its own wherever one floor is over another.
5. **The quest**: a rumour of its bell ringing again, the climb from the bridge through the courts
   to the nave, and what the Order sealed there (built: docs/WILDS.md *The Order of the Bell*).

What's built so far:
- **Its model** (`utilities/blenderpipeline`, `private/bellhaven.json`), the artist's whole scene
  in cells of 40 m.
  - `scenery-bellhaven` is 18 MB, for its map: 500,745 triangles at its nearest detail and 166,820
    further off.
  - `scenery-bellhaven-far` is 2.3 MB, the castle from the world round it: 121,026 triangles in
    19 draw calls. Its rocks and its terrain are kept at 3% and 8%, its bridge's piers at 8%, the
    rest at 1.5%. At 1.5% the piers were stacks of white spikes in the chasm.
    - It's built from the artist's scene with its plain back walls dressed with the castle's own
      parts (`private/bellhaven-far.json`, from the `.blend` the skill *set-scene-into-world*'s
      `dress.py` makes): 115 of them, buttresses with their pinnacles and lancets between them
      along the low block's back and sides, pilasters, two tiers of lancets and cornices on the
      towers, and tall lancets in the recess between, dark panes behind their tracery.
    - The parts' materials are copies of the castle's (`M_Dress_*`), kept apart from them (the
      pipeline's `apart`) so they're kept at 20% (cornices 8%) where the castle's at 1.5%.
  - Its rocks that touched nothing are set down or left out (the pipeline's `seat`): 8 set down
    and 60 left out of the 542 in its map's build; none in the far one.
  - Both are fetched only where they're wanted (`tier: "demand"`).
- **Where it's walked**, `client/js/core/scenery/bellhaven.walk.js`, baked from the art (the
  pipeline's README, *Where it can be walked*): a module, so the game's code has it wherever it
  runs (the page, a world server, the tests), with no download of its own.
  - It's one level of 30,027 squares: the ground before the bridge, the bridge (its deck at
    79.2 m), the gate and the court before the keep.
  - The keep's halls aren't in it: their doors are shut in the art. The keep is a dungeon of its
    own behind them (below).
  - The wall-walks and the towers aren't reached either: nothing climbs to them, so they're for
    stairs to an upper map.
  - `core/walk.js` reads it: a square's floor, a point's square, the way between two squares.
- **The castle lab** (`castle-lab.html`, `js/lab/castle-lab.js`) draws it as the game draws the
  world out of doors: the game's quality levels, sun, shadows, fog (55 to 130 m) and camera
  (35 degrees down).
  - It walks the game's camera from the bridge to the keep's doors, or looks round freely, showing
    draw calls, triangles, the graphics card's memory and frame time.
  - *Walk to the keep and measure* gives the walk's numbers to copy. Opened on a phone, they're
    that phone's.
  - It switches the detail (by distance, as the game will, or one everywhere), what's far off
    (blocks of 3 by 3 cells merged into a mesh a material, or the stone all one material, or cell
    by cell), the textures' size (as built, half, a quarter: their largest mipmaps left out),
    shadows, and what casts them.
  - Shadows can be cast by a stand-in a block (its far detail, one mesh of every material at once,
    on a layer only the sun's shadow sees), or by the nearest detail, a draw call a material
    again.
  - Without the licensed models, it draws the walk instead, a block a square.
  - Measured in a desktop browser at Medium, with the stand-ins casting the shadows: along the walk,
    about 70 to 95 draw calls and 145,000 to 220,000 triangles, near the game's phone budget
    (*Performance*, GAME.md). The textures take 39 MB on the graphics card. The phone's own numbers
    are the lab's to give.
- **Its own map** (`core/scenery.js`), a place apart from the world, as a dungeon's levels are.
  - It's a site's inside (`core/insides.js`, the kind `scenery`), so its way in is among the
    world's links. It's made the first time it's wanted, kept in a snapshot in the order it was
    made, and drawn at its own column, beyond every other inside (`SCENERY_ORIGINS`).
  - Its squares are the walk's. A square with a floor is walked on; one without (a wall, a tower,
    the chasm) is blocked, and blocks sight. Every square is raised (`core/battle.js`): no blow is
    struck between a ledge's top and its foot.
  - Its floor's height eases from one square to the next (`heightOn`), counting only the squares a
    step from it, so whoever walks it doesn't jolt up and down, and a ledge stays a ledge.
  - You come in on the slope of earth that rises to its bridge's near end, at 67 m, facing the
    castle across the chasm, the ground falling away either side of it to the land under the
    crag. You go out by the slope's foot, back to its way in in the world.
  - Its navigation is baked from its floors (`core/navigation/walk.js`, `SCENES`): each square two
    triangles at its own height, in the overworld's voxels, the walk's step its climb. Recast's own
    ledge filter is left off, the walk having judged where a body can stand: on the ground's steep
    fall either side of the slope, fanning out sideways, it took every square for a ledge. Every one of the walk's 30,027 squares is on
    the mesh, and the whole of it bakes in under a second on a desktop, a tile at a time as it's
    walked.
- **Its map drawn** (`world/scenery3d.js`) out of doors, under the sky, in the world's sun and fog,
  the world itself hidden.
  - Its art is the lab's: each cell at its detail by its distance from the camera (its nearest
    within 35 m), blocks of 2 by 2 cells far off merged a material each, none past the fog's far
    edge, the shadows cast by a stand-in a block.
  - Measured in the browser tests (High), the castle adds 60 to 95 draw calls and 125,000 to
    205,000 triangles to the game's own 42 and 250,000: 124 draw calls in all at its bridge's foot,
    136 on the bridge, 129 at the gate, 102 in the court.
  - Its art is got ready at its way in, behind the readying card that gets a dungeon's creatures
    ready (`app/readying.js`): the world stops, and the card says how much of it's downloaded. The
    player goes in once it's read; Go in now goes in sooner, the walk drawn till the art's read.
  - Someone who comes in without the wait (brought by their party, or a game carried on in it)
    sees the walk till its art's read: it's asked for once the map's shown.
  - Its art is let go of once its map's left, a castle's worth of memory, to be read again from
    what the downloader keeps the next time it's gone into.
  - Without the licensed models, it draws the walk, a block a square, as the lab does.
  - The minimap paints it from the walk (`app/minimap.js`), and its way out glows across the
    slope's foot (`app/doors.js`).
- **Its court, held by the Order of the Bell** (`core/scenery.js` `SCENERY.bellhaven.court`,
  `host.js` `#holdCourt`): while anyone's in the castle, one of the Order at each of its posts, as
  its building's opened, and gone again once it's let go (no one near), all of them back the next
  time: spear-brothers at the bridge's end, brothers at the gate and either side of the keep's doors,
  initiates at their drill under a brother, bowmen on the court's east side, a brother and a
  spear-brother at its ends; at the castle's finders' tier, as a dungeon's are.
  - They're on a side of their own (`ORDER`, `core/creatures.js`): no one's enemy but those who've
    crossed the Order (`host.js` `#against`). One who lingers by them is warned off, no oftener
    than every 25 seconds ("order" events, `COURT`: said over the brother's head, the player told
    the first time what the Order is).
  - A player crosses the Order by striking one of them (they can be struck, `canFight`) or by going
    into its keep (`#crossOrder`, `#intoTheKeep`): marked so in the world for good (`core/rare.js`
    Legends `marks`, kept in its saves), the cry raised, and those of the court on their floor set
    on them. From then on the court's against them and anyone in their party (`#crossed`).
  - The first warning begins the Order's quest, *The Bell Tolls Again*, if it isn't begun
    (`court.thread`; docs/WILDS.md *The Order of the Bell*): its cleansers, the Prior's writ, the
    keep gone into, and the Prior struck down at the top of it.
- **Its patrols, the Order's riders** (`core/scenery.js` `SCENERY.bellhaven.patrols`, `host.js`
  `#patrolsAbout`; the user: "mounted templars patrolling the area and roads around bellhaven. Each
  one should be quite strong"): two patrols, a knight of the Black Choir with a brother of the Bell
  and two brothers, each on a barded warhorse (`core/creatures.js` `choirRider`, `bellRider`: 170
  and 140 hit points at the first tier, a third of every blow turned, never thrown), ridden out as
  a player comes within 380 m of Bellhaven in the world and let go once everyone's further than
  520 m, at the castle's finders' tier as its court is.
  - Each rides a round of eight stops (`core/terrain/scenes.js` `patrolRound`), 25 m out past
    where the castle stands on the first open ground: the first from its road's end one way round,
    the second from the far side the other. They trot their rounds (2.4 m/s) and gallop after
    whoever they're set on (5.5 m/s).
  - They're on the Order's side, as its court is: no one's enemy but those who've crossed it.
    Striking one crosses it, and crossing it sets those within 120 m on whoever did (`#crossOrder`).
  - They cut down from the saddle at whoever's by the horse (`riderSword`, 2.2 m: the sweep throws
    them), and now and then spur the horse over whoever's 5 to 14 m off (`RIDER_CHARGE`: where it'll
    land shown on the ground first, throwing whoever it catches).
  - Drawn as one model, rider and horse (`beast-order-mounted`, the Templar Army's horse in its
    barding; `client/models/beasts/LICENSE.md`); till that's read, as a grey warhorse
    (`beasts/looks.js`).
- **Its keep**, a dungeon of its own behind the keep's doors off its court (docs/DUNGEONS.md,
  *Bellhaven's keep*): four floors going up, its theme never a wild dungeon's, held by the Order of
  the Bell and none but them.
  - Its way in (`core/scenery.js` `SCENERY.bellhaven.keep`, `sceneryKeep`): the doorway, 2 m wide,
    at the head of the steps up from the court (the scene's -1 to 1 m across, -142 to -140 m in,
    81.4 m up). Stepping into it goes in, as stepping onto Bellhaven's way in does; or its doors
    glow to tap (`app/doors.js`), their face across the doorway's end. Whoever comes out stands
    on the steps before them, facing the court.
  - It's a site's of its own (`keepSiteOf`: `bellhaven-1-keep`, its `parent` Bellhaven's), though
    the plan lays none out: added with its castle's (`core/insides.js` `#addKeep`), kept and made
    again by the host as any dungeon is (`host.js` `#keeps`), its first floor woken as anyone
    comes within 45 m of its doors on the castle's map (`#byWayIn`). Its floors are drawn at a
    column of their own (`KEEP_ORIGINS`).
  - Its creatures are got ready at its doors behind the readying card, as a dungeon's are at its
    way in in the world (`app/game.js` `#readyAtDoor`: whenever a door's gone into from its
    outside end).
  - The castle's art is kept while anyone's in its keep, for coming back out to: let go of once
    they've left the castle's map.
  - Its insides drawn with its castle's own parts and stone (`world/keepkit.js`, docs/DUNGEONS.md
    *Bellhaven's keep*), their kit fetched while its court's crossed (`app/game.js` `#showMap`).
  - Its floors stand where the keep does, high over the land (`core/scenery.js` `keepOutlook`):
    each floor's way in at the keep's doors, the floor going on north into the keep as its plan
    does, turned as the castle stands in the land; the first floor at the doors' 81.4 m, the belfry
    at the keep's `top` (168 m, over its roof and under its spire, as high as the top of the cliff
    behind it that its back's built into), the two between evenly between (`keepFloor`), a long
    stair's climb apart.
    From their balconies and past their walls' open air, the land's seen from there (docs/DUNGEONS.md
    *Bellhaven's keep*): the sky, the far land drawn whole round it, the castle round the keep and
    the horizon, the keep's own walls left out of it over the floor it's seen from (its `shell`:
    the scene's -34 to 34 m across, -216 to -134 m in; `world/landmarkdress.js` `hollowed`).
- **Set into the world** (`core/terrain/scenes.js`), one a world, as the volcano's crater is cut
  into it.
  - Where: laid out last in the world's plan (`worldplan/settle.js` `BELLHAVEN`), on the flattest
    land with room for all it stands on. No road or water within 352 m of its middle, no site or
    camp within 256 m, 320 m beyond every settlement's edge, a road within 900 m, and from 1.8 to
    6 km from the nearest people's start, a guild within 2.6 km.
  - It looks up in the hills first, then anywhere, till the land itself (its ridges and roughness
    too, `landHeight`, at 37 points out to 270 m) rises and falls no more than 60 m round it. In
    the first 16 worlds it's 9 to 58 m.
  - It's turned with its plain back walls to the hills or the woods (`backedOf`): of 24 ways round,
    the one where the land behind it (350, 600 and 900 m back, a little either side) rises most
    over its own and is most wooded, a rise of 80 m weighing as much as woods all round, and its
    front toward its nearest road a fifth as much; and where the hill its crags are eased down to
    the land over (below) is gentlest, a slope of 1 (rise over run, at its steepest) weighing as
    much as woods all round against it (`terrain/scenes.js` `steepestOf`, reckoned as the land
    will lay it). Its own trail comes up from that road to its road's end (`core/trails.js`).
    - In worlds 1 to 8 its hill is 1 to 1.6 at its steepest; in three it backs onto land higher
      than its crags, its hills' own slopes. In world 1 the land behind it was 2.4 before.
  - The land's laid along it and under it (`landHeight`), from what's under the scene, baked with
    its walk: `under`, the lowest of it and the top of its ground over each 4 m patch; and
    `ground`, the top of its own terrain (`M_Ground`) and of all that stands on it over each 2 m.
    - Its own 0 is set by its road's end, the end of the ridge of earth that rises to the bridge's
      near end: that stands 20 m over the land's own lie there.
    - On the open ground leading up to it and round it (its terrain, or nothing of it, 6 m or more
      from all that stands on it, reached from its edges: never within its walls), the land's laid
      along its terrain, 10 cm under it. Its terrain's sunk under the land there, and the land's
      trees and things grow on it.
    - Round all that stands on it (its crag, its rocks, its castle), its own terrain's kept and the
      land laid along it for 4 m in from the open, then eased down under it over 12 m to a metre
      under the lowest of it round each point (8 m each way). The far land, read every 8 m or
      more, then never comes up through it.
    - Where it has no terrain of its own but something stands (its castle over the chasm), the
      land's laid under it the same way.
    - Past its edges, it eases to its own lie over 96 m; or, where its edge stands far over the
      lie or under it (its crags, 110 to 180 m over the land behind them), over a hill as wide as
      keeps it to a slope of 0.7 at its steepest, up to 420 m (`hillOf`, `bandOf`). Its hill stops
      40 m short of each road's, river's, stream's, lake's or the sea's cell, each site (48 m
      round), each camp (32 m) and each settlement (its radius) round it (`aroundOf`, the same for
      the plan and the land), read every 16 m round its box and widening or narrowing along its
      edges by no more than a metre a metre, so the land between never runs to gullies. The world
      is close round it: its hill reaches 96 to 250 m in most of them.
    - Its hill is a forest (`woodsOn`, `height.js` `woodsAt`): where the land falls from its crags
      at a slope of 0.25 or more, or is that steep all the same (read 4 m either way: by its
      chasm's walls, carried out past its edges), trees grow at least 1.5 times as thick as the
      woods' (a jungle's is 1.2), thinning out over the last of it to its foot. On its own open
      ground (where the land's drawn in its terrain's place) they grow as thick where it's steep,
      and its hill's woods are carried in 60 m from its edges, fading; never on its road's end.
      Near and far alike
      (`core/overworld.js`, `world/far/trees.js`), on its cliffs too, which no one climbs. Its
      ground there is a forest's floor, however steep (`world/ground.js` `FOREST_FLOOR`, a texture
      of it over the hill), a little darker and browner, with no rock and no cliff faces drawn
      (`kits/cliffs.js`).
    - Its road's end is a level pad at the ridge's height, out from the ridge into the land.
    - `TERRAIN_VERSION` 14, and `NET_VERSION` 205, since its hill was laid: a game from before has
      another world.
  - Its squares are all it stands on but its way in (`core/sites.js`): blocked, and blocking
    sight. Its way in is the 6 m of the pad at its near edge, stepped onto, or its glow tapped, to
    go in (`app/game.js`), behind the readying card. They come back out on the pad.
  - On the maps it's a ruined castle (`core/places.js`), no one's.
  - Drawn in the world (`world/landmark3d.js`): its far model, read once the player's within
    2.6 km, where the land has it, turned to face its road. It's drawn twice, as the volcano is:
    with the far land and with the near world. It isn't faded out with the near world (`NO_NEAR_
    FADE`): it goes on into the far land, as the ground does.
    - Its own terrain's drawn as the world's ground is (`ground.js` `groundMaterial`: the grass,
      the rock on what's steep, the land's colours there), all of it, so its crag's rocks and its
      castle stand on the ground they were made on, and none of them off it. On the open ground
      it's sunk 4 m, under the land. Each of its two copies has a ground material of its own: one
      material drawn in both passes drew it, past the near world, as a pale sheet.
    - Its far model keeps more of its rocks and its terrain than of the rest (3% and 8% of their
      triangles, 1.5% of the castle's): with fewer, the rocks and the crag they're set into parted,
      and the rocks looked stuck on its cliffs.
    - Without the licensed models, a stand-in: the top of all that stands on it and of its kept
      terrain, over each patch, stone grey.
    - Dressed (`world/landmarkdress.js`), from the heights of its art as it's drawn, read each
      metre: the top of its terrain, of its terrain and rocks, of all of it, and the lowest of
      what isn't its terrain.
      - Shadow at the feet of what stands on its ground. Its ground's darkened round it as the
        world's is round its rocks (`ground.js` `contactOf`), at most 55% as much, so its crag's
        ground in shade isn't black. Not under what hangs over it 1.5 m or more up, its bridge or
        an overhang.
      - Its rocks and walls are darkened by 45% at their feet, over 3 m up from the terrain
        they're in (rocks) or the terrain or rock they stand on (walls), but not where they face
        up.
      - Boulders and scree of our own rocks (`kits/rocks.js`) along its crag's foot, within 10 m
        of its rocks. They lie on the world's land round it, or on its own bare terrain, never on
        its road: 90 boulders, 0.9 to 2.8 m, drawn with the far land and the near world, and 110
        heaps of 4 to 9 stones with the near world.
      - Mist lying in its chasm: 120 soft puffs, 22 to 40 m across, 1 to 11 m over its floor and
        lower walls, drifting to and fro along it. They're faded where they meet the ground, near
        the eye and at the chasm's ends, and lit by the sky's light. None on low quality.
      - Each puff's drawn with the near world within 70 m of the eye, with the far land past
        110 m, and with both a little between, so it's never drawn twice over.
      - The boulders drawn with each have a material of their own: one material between the two
        lit them black.
  - The trees, near and far, grow on the open ground leading up to it and round it, never within
    its walls, on its road's end or up its ridge; and keep off all else it stands on.


## Next

The world's first phase is done: the plan, the chunks, the town builder (`core/setpieces/
town.js`: see GAME.md, *Towns*), every settlement laid out by it and set into the chunks as the
player comes near with its roads built to it, each people's own buildings, castles and special
places built their way, and each people's homeland its own ground, trees and things lying about.
The sites no people keeps are built (terrain plan M7a): the ruins, caves, shrines, standing
stones, ruined castles, the drake's lair and the broken watchtowers, each where it rests, open
where it's entered (GAME.md, *The sites no people keeps*). Next: going into them (the caves'
and catacombs' insides).

The ground is being given height, and the squares a navigation mesh, step by step
(`generated/terrain_navmesh_overhaul_plan.md`). The ground's height, the world standing on it, and
the navigation meshes are below; the squares are still squares, walked as before, with the
steepest blocked, and the meshes only shown (debug mode), not yet walked.

## The ground's height (`core/terrain/`)

`heightAt(plan, x, y)` (`height.js`) is how high the ground stands at any point, in metres: the
same wherever and whenever it's asked, and in every browser (nothing but `+ - * /`, floor and
square roots), so the rules, the drawn ground and a navigation mesh can all stand on the same land,
and so can every player's. Heights are whole 1/1024ths of a metre, so a `Float32Array` holds them
exactly. It's built up in layers:

- **The lie of the land.**
  - The plan's cell heights, read between cells with a cubic B-spline: smooth, and never
    overshooting.
  - Then into metres along a rising curve (`curve.js`): the sea at 0; the plains up to 25 m,
    rising 1 to 3 in 100; the hills to about 95 m; the mountains to 220 m; the peaks to 320.
- **Roughness, by kind of land** (`ROUGHNESS`). Each kind's is read between cells the same way,
  so one blends into the next over a hundred metres or so.
  - Gentle swells of about a metre on the plains, more in the hills. These are simplex noise
    (`simplex.js`, with its slope), smoother where the ground's already steep.
  - Up in the mountains, ridges of up to 110 m (ridged multifractal noise, bent by a warp), so
    steep that only the valleys and passes can be walked.
  - Terraced mesas in the badlands.
  - The volcano's crater (`CRATER`): 60 m across its rim's radius, cut 45 m down from the cone's
    average height round it, so however steep the cone, its top is a bowl. Its floor is flat
    across the middle (where the lava lies: world/far/volcano.js), and at its edge it meets the
    cone exactly, so its rim rises and falls as the cone does (on seed 1, 205 to 241 m; the
    floor 178 m). `craterOf(plan)` gives its middle, rim and floor.
- **Water.**
  - Lakes and the sea sink the land under them where the plan has it wet (read smoothly between
    cells and a little ragged). Their shores fall wherever the land meets their surface, so they
    follow its contours.
  - Each river gets a channel, its surface only ever running down (`waters.js`: the plan's water
    level, `level`, lowered to anything upstream of it). Its bed is a parabola: as deep as the
    river is in the middle, 0.15 m under the surface at its edges. Its banks ease from just above
    the water out to the land, but never rise up out of a lake or the sea the river runs into.
  - `waterAt` says where water stands, and how high.
- **How steep.** `slopeClass` sorts a square by slope: walked freely below 30°, slowly to 38°, not
  at all past that. Slowly, going up it: a walker heading up a steep square (gaining 0.3 m or
  more in the next metre of their way) goes at 0.6 of their speed, walking or running, on foot
  or ridden (`core/battle.js` `CLIMB`; the map's `steepAt`: not a road, a bridge or built
  ground). Down it or along it, as ever; and one who's levitating (the spell Levitate, while it
  lasts) isn't slowed. On seed 1, about nine in ten squares of the plains are open, and fewer than
  one in three in the mountains.

A chunk's heights take about 6 ms to work out (65 by 65 points). `waters.js` also keeps the
rivers and still water the overworld's squares are wet by, as they were. A river's surface is never
higher than the land at its cell's middle less 0.4 m, and never higher than anywhere upstream, so
a river crossing a wide hollow runs along its floor and cuts a gorge through its rim to leave it.

## The ground in play (`core/terrain/ground.js`)

The world is played on the land's height with what's built levelled into it (`Ground`):

- **Pads.** The start town, every settlement's squares, each people's castle and places (settled
  with the chunks round them), and camps (10 m round) stand on pads at the land's average height
  under them (raised or sunk, for the castles and places that lie high or low: above), eased into
  the land round them over 24 m. The town's and the settlements' lie with the land: on the plane
  that best fits it under them (the least squares' over the 5 by 5 points their level's from), no
  steeper than 8 % (`PAD_TILT`); half of seed 1's settlements tilt 1.5 % or less, and nine are held
  to 8 %. The lizard folk's stay level, round their lagoons' water. Where the ground under what's
  built rises or falls 0.3 m or more across it, it stands at its highest corner on a stone
  foundation down past its lowest (`world/town3d.js grounded`; the cat folk's of mud brick). But
  never a foundation under where people walk: a building that can be gone into stands on the
  ground at its door's foot (half a metre out), its foundation stopping at its door's line and the
  rest of it sunk into the ground as it rises behind; and a gatehouse stands on the lowest ground
  under its way through (the middle 60 % of its width), its foundation either side of the way
  (`standsAt`, `walkedOf`). Before, the strip before a door and a gate's way had a foundation's
  top over the ground they're walked on, and whoever walked there stood in it to the knees. The
  light at a door (`app/doors.js`) stands as its building does.
- **Pads and roads:** on a pad, its own height; off them, the roads are levelled into the land as
  the pads have eased it (a road's own height is its profile's, which has the settlements' pads
  in it already), so no road's surface is eased twice. The sites no people keeps lie with the
  land, on the flattest ground within 48 m of where the plan puts them (`sites.js restingOf`),
  with three kinds of pad: a ruined castle's courtyard; a cave's floor dug into its hillside (a
  disc touching the face's line, far enough out that it's as deep at the face as the face is
  high and level with the hill at its front edge, its banks eased over 2.5 m), or, where there's
  no hillside near, its pit sunk 3.2 m into the ground (eased over 2.2 m); and the lair's floor,
  dug the same way. Each pad says how far its edge is eased (`ease`, 24 m if it doesn't say).
- **Ways that meet** (a trail leaving a road, two roads crossing, a hairpin's two legs side by
  side): the ground eases between their heights by how near each one's middle is, so it has no
  step between them, and on a way's middle is all but its own height (taken in the same order
  however they were laid, so it's the same whichever chunks are made first).
- **Camps** are pitched on the flattest ground within 96 m of their cell's middle
  (`terrain/flats.js flatSpot`, `Overworld.campAt`): of the points of a lattice 8 m apart, the
  one whose land varies least over the 5 by 5 points round it (16 m each way), none of the
  nearest under water and not in a cell the plan's roads run through; of those as flat, the
  nearest. Found as the world near each is made, and where its folk are out round it in play
  (host.js), the same whenever it's asked for. On seed 1 a camp's pad stands at most 5.3 m out
  of the land at its edge or into it, where it was 35 m on a mountain's side.
- **Roads and trails** are graded (`graded`): the land's lie along them (sampled every 2 m, on
  the town's and the settlements' pads where they cross them, and over water at their banks'
  height, 0.6 m above it, for their bridges) smoothed 12 m each way, then kept to their kind's
  grade (`GRADE`: trade roads 10 %, roads 12 %, tracks 15 %, trails 25 %, or 45 % where they
  climb in steps) by easing each
  step that's too steep from both its ends at once, a little at a time, so a road is cut into a
  rise as much as it's built up over the dip below it, rather than filling the whole valley
  ahead, its ends held at the land's own height. Its banks ease out to the land 2.5 times as far
  as it's cut or built there (`ROAD.batter`), at least 3 m and at most 12, so a cutting's or an
  embankment's side is no steeper than 1 in 2.5 on average. Where ways meet, their heights are
  eased together by how near each one's middle is (above), summed in the order of their names
  (`road 0042`, `trail cave-79`), so it's the same whichever chunks are made first. Each road is listed in every chunk its banks reach (and each trail found before
  any of them is made), so neighbouring chunks agree on the corners they share. Within 640 m
  of the town no road or trail is steeper than its grade but by a little where it meets
  another; within 900 m a road is cut 5.6 m into the land at most, and built 3.6 m over it.
- **Water keeps its channel and lakes**: nothing levels ground under water.
- Heights are kept a chunk at a time at each metre's corner (65 by 65), read between corners over
  each square's two triangles, split from north-west to south-east, exactly as the ground's drawn,
  so whatever stands on the ground stands on what's seen. They're the same whatever order chunks
  are made in (a road's or pad's height is worked out from the land's own, never from kept
  chunks). The land's own heights for chunks ahead of the player, and for the ground the world
  will soon want (`want`), are worked out off the page's thread (`world/terrains.js`,
  `terrain-worker.js`); a world server's the same, off its world's thread (`server/ahead.js`).
- **The overworld** (`overworld.js`) gives each chunk its corner heights and each square's slope
  class: squares steeper than 38° are blocked, but for roads, bridges and what's built. Lakes and
  the sea are wet where the ground's below their water. `heightAt(x, y)` is the ground, or a
  bridge's deck, arched from bank to bank at least a metre over its river (a stone bridge's level
  over it, up its ramps: `deckOf`), and
  `surfaceAt(x, y)` the water's surface: a river's (sloping down along it), a lake's or the sea's.

**What stands on it** (the drawing, world/):
- Every chunk's ground mesh (GAME.md, *The ground*), its water sheet following the surface (a
  corner every 2 m), and its bridges' decks arched as the overworld has them, on piers down to the
  riverbed (the ground as it's levelled, not the land's own, so a pier on a graded bank stands
  on it); its stone bridges built of stone over their arches (GAME.md, *Stone bridges*).
- Buildings at their piece's ground (on its pad); trees on the lowest ground round their trunk,
  a little into it, with the litter round their feet laid over the ground; rocks, logs and ruins
  on the lowest of five points under them; grass and flowers each at the ground where it grows
  (and sinking into it far off from there).
- Everyone standing at the ground under where they're drawn: snapped to it as it rises and
  falls, easing only up and down steps (onto a bridge's deck); the fallen sinking into it; a
  wyvern or drake gliding down to it to land.
- Birds, wyverns and the drake flying at their height over the ground, rising over what's ahead
  and sinking slowly after, nose up and down as they go.
- **The far land** past the chunks (GAME.md, *The far land and the haze*): the land as it's seen
  from afar (`distantHeights`: the lie of the land with lakes and the sea carved in, but not
  rivers, too narrow to see from far off; the still water's surface where it stands over it),
  worked out on lattices 8 to 128 m apart. Only drawn: nothing in the world stands on it.
- What lies on the ground lies along its slope: the ring where the player's walking to, the
  target's ring, heals' rings, blood, scorches and runes, spells' rings; particles falling to the
  ground where they are; spikes each from the ground where it bursts up; dropped bundles, camps'
  tents and fires, and banners at the ground there; doors' targets at their building's floor;
  debug mode's squares laid over it.
- The camera never goes under the ground between it and the player (raised to look down more);
  a tap finds the ground by marching along the line from the camera until it passes under.

## Navigation meshes (`core/navigation.js`, `core/navigation/`)

Where the world can be walked, as polygons rather than squares: Recast and Detour (built to
WebAssembly by recast-navigation-js, vendored in `client/vendor/recast-navigation-0.44.0/` by
`npm run vendor:recast`, which writes the folder's name into the one place the game spells it,
`navigation/recast.js`; about 200 KB gzipped, loaded with the rules). Everyone walks them
(core/battle.js: GAME.md's *Moving*); debug mode draws them (*Navigation mesh*). Every device
bakes its own tiles, so a new version of Recast must bake the same bytes: `test/bake.test.js`
holds three made-up tiles' bytes and the ways over them as recorded (0.44.0 baked 1,095 tiles of
three worlds, their towns', a scene's and their dungeons', byte for byte as 0.43.1 did, and
found the same 2,012 ways over them to the last bit).

- **Tiles.** The world is cut into 32 m tiles from its origin (256 a side). A tile is baked from
  its square and a 1 m border round it (`tiles.js tileInput`), so it depends only on the world
  (its seed and what's built), never on which tiles were made first, or by whom: the same bytes in
  the page, a worker or the tests (tested).
- **What a tile's made from:**
  - the ground's height at every metre, two triangles a square, each walked as open ground, a road
    (roads, streets, yards and planks), steep (over 30°), a ford (water that can be waded: up to
    0.5 m deep and slow enough), or not at all (deeper or faster water, or over 38°: a cliff);
  - the overworld's *solid* squares (where something built stands: the town's, the settlements'
    and the places' buildings and walls, the wild's features; not water, cliffs, trees, props or
    fences: a layout's `standing`), merged into rectangles, each a box 3 m over the ground under
    it whose top is no floor, and the ground under them no floor either (before, the ground
    inside every building was an island of mesh of its own, which a point just by a wall could be
    found on). Each box stands a centimetre in from its squares' edges: on them, Recast took each
    a voxel further on its east and south sides;
  - the settlements' props and their yards' fences as they're drawn (`standingNear`,
    `setpieces/standing.js`), not by the squares they block: a prop's outlines, one for each thing
    it's made of that stands apart (a stall's posts and its counter, a well and the reeds and jars
    round it), all of it lower than 1.75 m measured from the art (`npm run build:footprints`:
    `setpieces/outlines.js`, checked by `test/footprints.test.js`), and a fence's run as thick as
    its people's fences, a yard closed along its front a metre into the back of the house it's
    behind (`HOUSE_REACH`: the house's own squares step round it where it's turned, leaving a
    way in by a fence's end). Each outline, half a voxel wider, has its ground marked walked by no one
    before the walker's radius is taken off (Recast's `markConvexPolyArea`, as Unity's and
    Unreal's modifier volumes do), so a lamp post's foot takes about a metre across of the mesh,
    and a stall and a lamp three metres apart have a body's way between them. (Before, a prop took
    every square of the middle half of its plots, each a 3 m box: a lamp post 2 m square, a hole
    3 to 4 m across round it, and a stall and a lamp near each other no way between them. A box
    is no good for a prop wider than a voxel or two: hollow, the ground inside it's walked, an
    island.) The rules' squares still block the middle half of a prop's plots;
  - the settlements' buildings as they stand (`buildingOutline`, also by `standingNear`): a
    house's whole lot, and a landmark's lot as far forward as half a metre short of its door
    (`ENTRANCES`' depth and `DOOR_CLEAR`), each an outline marked walked by no one as a prop's
    is. A building's squares are only those well inside its lot (`setpieces/town.js` `INSET`, so
    its streets stay open), and its boxes, turned with the building, step in and out along its
    walls, while every people's kit draws a house's walls a quarter of a metre in from its lot's
    edge: walkers went half a metre into a house's walls, and a guard could be posted against
    one, in its plinth. A landmark's front, the way up to its door, is its squares', as before.
    Every door's still walked up to, and no house is gone into (`test/walls.test.js`);
  - trees as their trunks (0.4 m across at size 1; a great lone oak's 2.4 m), the start town's
    too (`stamp.trunks`): not the four squares round each;
  - bridges' decks, a quad a metre along each, at the deck's height (`deckOf`): the roads', the
    settlements' streets' and the citadels'. `heightAt` gives a deck's height wherever it's over
    the ground, on the squares next to those under its middle too (a stone bridge's ramp up over
    a bank reaches over the corners of squares whose middles it doesn't), as the mesh has it and
    walkers are drawn on it;
  - an army's camp's walkway and the stairs up to it (`war/stockade.js`; `setStockades`), decks on
    their own squares (`RAISED`: no further), the walkway's a square at a time, level at 1.45 m over
    the ground at its middle, each stair's from the ground at its foot up to the walkway beside
    its top; `heightAt` gives their height on their squares alone, the ground under them walked
    by no one;
  - the plank walks over the lizard folk's lagoons, as decks at their planks' height, 0.16 m over
    their decks, as high as the town's ground (`WALK_TOP`, `level`; before, they were only the
    ground under them, walked as a ford or not at all), the squares across their bends with
    them, so a walk turning sharply over the water is walked round its bend. The lagoon's water
    isn't solid, a box on every square of it no walk's middle is over (it was, the boxes eating
    into the planks a square at a time along every walk not on the grid, and into the outside of
    a shallow bend: lanes 3.2 m wide had 1.55 m of mesh, alleys over the water none in places,
    and three side walks came apart, one 238 m round); its ground's walked by no one, never
    waded. `heightAt` gives a walk's deck out to its edges over any of the lagoon's squares, not
    only those whose middles it's over, so a walker on its outer planks stands on them.

  Each square's two triangles split from its north-west corner to its south-east, as the ground's
  drawn and stood on (`terrain/ground.js between`; before, the other way, so on a slope the mesh
  stood up to a few centimetres off the ground).
- **Recast's settings** (`settings.js`, `bake.js`): voxels 0.25 m across and 0.125 m high; a
  walker kept a voxel, 0.25 m, from walls and drops (a little under a body's 0.3 m: the voxel
  over it would keep it half a metre off), 2 m tall, who steps up 0.75 m; islands of mesh under
  4 m² not joined to a tile's side let go; polygons of up to six sides, each keeping its ground's
  kind (`AREA`), which costs a way through it: roads and decks ¾ of a metre each, steep ground 2,
  fords 3. How steep the ground walked can be is its squares' (steep from 30°, a cliff from
  38°: `slopeClass`, as the squares' own `blocked` has it; *The navigation check*, below), not
  the step's. (In half-metre voxels a walker was kept half a metre off, and as much
  again was lost to the voxel at each edge, so a 3.2 m deck had 1.55 m of mesh: now 2.65 m, a
  body's width from each edge. The step was what kept walkers off ground over 37°: in half-metre
  voxels Recast took ground rising more than it from one voxel to the next but one for a ledge.)
  Measured across every street over the lizard folk's lagoons on seed 1 (4,069 m of them): no
  gaps in the mesh along them (45 before, three of them breaks), 3.2 m lanes 2.65 m of mesh
  across at the median (1.55), 2.9 m alleys 2.4 m (1.35), 5 m main streets 4.45 m (3.6). The
  ways found change with the mesh: `NET_VERSION` 50.
- **Drawn** (debug mode's *Navigation mesh*: `world/navview.js`): each tile's polygons, tinted by
  how they're walked, which are where a walker's middle can be; round their edges against a wall
  or a drop (`polygons(tx, ty).edges`) a paler band as wide as the walker's radius, rounded at
  outward corners, where its body reaches, as Recast's demo, Unity's, Unreal's and Godot's views
  draw them. On a plank walk, or by a lamp post, the two together reach what's drawn: anything
  they don't is ground the mesh has lost.
- **Baking** (`navworker.js` with `navbaker.js`): the triangles are worked out on the page (only
  it has the world), Recast's part done in a worker, and the tile added when it comes back; a
  tile wanted before then is baked where it's wanted. The game has the tiles within 96 m of each
  player baked so, nearest first, a tile sent off a frame, and only once the world's chunks under
  it have been made (as they're drawn: making them for a tile would take several frames' time).
  The baker's begun as the game loads (`#bakeAhead`, before its first frame), and the tiles within
  52 m of the player (`WAIT_BEYOND` and the 4 m round a way: those the ways found near a player
  never wait for) are baked all at once then (`ready`, `#bakeNear`), each sent off in a turn of
  its own, and waited for before the game begins. They're in before the shaders and pictures
  are, so loading takes no longer. Before, the ways the world's first steps looked for (its
  guards' rounds, its folk's errands) had their tiles baked on the page as the game began: all
  of them while the baker was begun in the first frame, after that frame's steps; and those near
  the player (5 or 6 tiles) once it was begun as the game loaded, sending a tile a frame. With
  the CPU at its own speed in headless Chromium, the first two steps took 79–170 and 244–428 ms,
  then 61–82 and 107–173, and now 58–93 and 30 or less: the first is the world's own opening
  work, such as mustering its soldiers (an iPhone's took 620).
  The ways anyone but a player looks for (a creature, a soldier, a wagon: `path`'s `wait`), but
  for someone within 48 m of a player going somewhere as near one (battle.js `WAIT_BEYOND`: a
  fight beside a player never waits, its tiles mostly in already as they're baked ahead), don't
  have their tiles baked where they're wanted: those not in yet are sent off after the players'
  (`want`, the navigation's `later`; at most 256 kept waiting), and the way's none till they're
  in, looked for again half a second later. A patrol or a creature a few hundred metres off,
  where nothing's drawn, so never holds a step up while the world under its way is made (seen
  replaying 20 minutes of play: up to 40 tiles for a patrol's 3 m way, 0.6–0.8 s on a desktop,
  several times that on a phone), and stands where it is, unseen, till it can go.
  **A player's way waits too, where its tiles aren't in** (battle.js `Battle.farWaits`;
  generated/multiplayer_scaling_plan.md 1-32): near a player they always are, baked ahead, so a
  tap on the screen is answered in its step as ever. A way over ground no one's near (a hero sent
  500 m across the wilds; one fallen and risen in another town, going back) had every tile
  between its ends baked, and the ground under them made, in the step that heard the command:
  0.7 to 2.8 s of one step on a world server with 100 players spread. Now the tiles are sent on
  as anyone's are, the host says what ground the way runs over (`awaited`, host.js `soon`: made
  between steps by the server's `Ahead` or the game's `#groundAhead`), the hero stands, their
  order kept and none of its legs spent, the way looked for again every half second, and sets
  off once the tiles are in. Only the goal's own ground is looked at as the command's heard (the
  square to stand on there). It waits `WAY_WAIT_MS` (10 s) at the most, then the way's made in
  the step as it was, so a hero always sets off. Nothing waits where tiles are baked on the
  step's own thread (no worker: the navigation's `later` unset). Nor while the game's played on
  by hand (`Game.advance` without `wait`, as the browser tests step it: nothing baked off the
  page's thread can come back meanwhile, and a hero stood at Bellhaven's way in waited the 10 s
  out). The host says which ways wait
  (`["v", time, id, [], 1]`), so every copy's hero waits alike: `NET_VERSION` 233.
  **No way is looked for across more than 256 tiles** (`MOST_ASKED`: the box between its two
  ends, 4 m round it; a line walked over the mesh, `raycast`, the same). Asked across more,
  there's no way, and nothing's baked, sent to be baked or made for it, whoever asks: a hero
  stands where they are and a creature's or a soldier's errand is let go, as before a wall
  with no way round. A player's way never waits for its tiles, so with no most a hero sent
  somewhere far had every tile in that box baked, and every chunk under them made, as the
  command was heard: a door 2 km off, 702 tiles and 225 chunks, 8 s on a busy
  container, and one 7.5 km off stopped a world for more than six minutes (the scaling plan's
  1-25). 256 is sixteen tiles by sixteen, 512 m a side: all a scene's mesh keeps, and a quarter
  of what the overworld's keeps at the least, so one way never lets go of more than a quarter
  of the tiles round the players. The most the game asks across is 110 (an `ahead` order's
  400 m, on a slant); a tap in the view sends a hero 192 m at the most (under 50 tiles), the small
  map 90 m, and a pin on the world map a leg of 72 m at a time. Of the 141,098 ways the tests
  of the host, the battle and the navigation look for, the longest is across 40 tiles (234 m);
  of the 27,296 in eight runs of the load, across 30 (217 m). It goes by the two ends and the
  map's size, never by what's baked, so every copy gives up on the same ways: a rule changed
  for every game alike, which came with `NET_VERSION` 226. `Navigation.bounded` off looks for
  a way however far, as it was, only for the tests that set the two side by side
  (`test/farway.test.js`, which counts tiles baked and chunks made, never time).
  At most 1,024 tiles are kept (a kilometre square), the longest unused let go first; a world
  server keeps as many as its players want round them, up to the 4,096 the mesh takes (docs/WAR.md,
  *As many navigation tiles as its players need*).
  A copy of a world someone else hosts finds no ways (it takes the host's), but its battle asks
  the mesh where a walker stepping round someone may stand (GAME.md's *Moving*), and it baked no
  tile ahead: each was baked in the step that first asked about it, on the page's thread. Now
  its game bakes those round its own hero ahead as a host's does (its look ahead at its hero
  finds its ways over them too), and those under each way the host sends as the way's heard,
  some steps before it's played (`Joining.onWay`; `NavBaker.along`: the tiles within 4 m of the
  way's first 96 m, after those round the hero, and only those whose ground the copy has made).
  Measured with a host and a copy in one process, in the clock's own time, over an 80 ms link,
  both heroes walking about the start town's market for two minutes: before, 12 tiles baked
  inside 12 of the copy's steps, 404 ms of those steps in all, 87 ms the worst; after, none,
  77 tiles baked on the worker. (Both standing still, the folk alone stepping round each other:
  12 tiles in 12 steps and 203 ms, and 6 in 4 and 120 ms on another world; none after.) The
  copy's checks against the host's passed the same number of times either way, 23 of the world
  and 599 of where everyone stood, none failing: a step's the same wherever a tile was baked.
  A tile let go of while it's away at the worker, what stands on it changed (a fortification
  gone up: `dropTiles`), isn't taken when it comes back, the ground as it was: it's baked again
  from what's there now (`changed`). (It was taken, and stayed, a tile that game alone had
  wrong.)
- **A building's floors** are baked in the worker too, as the building's got ready (the host's
  "open": `NavBaker.floor`, for each of its maps; a scene's 132 tiles sixteen a frame). Its mesh
  isn't made for it (a mesh with no tile in it holds 265 KB of Recast's memory, and only 16 are
  kept): the tiles are kept by the navigation (`bakedAhead`) till the floor's mesh is made, the
  first time anyone walks it, and taken then, none baked (`ensure`); let go of when the building
  is. A floor asked for before its tile's back is baked where it's wanted, as ever. A floor's
  triangles take 0.02 to 0.25 ms on the page; Recast's part, off it now, 13 to 30 ms a tavern's
  or a keep's floor on a busy desktop, 200 ms a dungeon's five levels, and a second for
  Bellhaven's grounds. Measured hosting a world in the clock's own time, a player run from door
  to door through the start town for three minutes (ten doors): before, 11 floors' tiles baked
  inside 11 of the world's steps; after, none, each taken from the worker's (their folk first
  walk a floor 4 to 13 seconds after it's got ready; once, a step after, as the world began,
  and that one is baked in its step when the worker's not back yet).
- **Maps of squares** (a building's floors, a town laid out on its own, a test's rows) have
  meshes of their own (`navigatorOf`, `squares.js`): flat, a square that isn't blocked two
  triangles of floor, in voxels a tenth of a metre across, keeping walkers 0.3 m from walls, so
  a doorway a square wide is still walked; 32 m tiles, baked as they're wanted (about 25 ms a
  tavern floor) or taken, baked ahead (above). The 16 last walked keep theirs.
- **Asking** (`Navigation`), in the rules' ground coordinates ([x, y], or [x, y, height]):
  - `path(from, to)`: the way's corners. The tiles between are made sure of first, and 4 m round
    them; if the way falls short, a ring of tiles round them and then three (across a long way,
    one along it), up to 100 tiles (and never more than half a mesh keeps, or it would let go
    of the tiles it's searching): a river's crossing or a pass can be well off the straight
    way, and tiles far from anyone are dear to make (the world under them made first). A way
    to somewhere it still can't get to ends as near as it gets. With `wait` (and somewhere to
    send them: `later`), tiles not in yet are sent on rather than made, and there's no way
    (`[]`) till they're in; widening, it goes as far as the tiles in, and further next time. A
    mesh told to widen later (`widenLater`: a world server's, docs/WAR.md) sends the tiles
    further round on even for a way that's not to wait, unless the way's asked for `now`: one
    every copy of the world asks its own mesh for and goes by at once (where an invasion's
    soldiers may stand, core/host.js `#spots`), which a server and a browser must find the same;
  - `nearest(point)`, `walkable(x, y)`;
  - `stands(x, y, memo)`: `walkable`, its answer kept in `memo` (`standing()`) and given again
    while it's asked of the same point and none of the tiles round it has been put in since
    (`edits`, the mesh's count of tiles put in or taken out, is kept for each tile as it was
    when it went in: `since`). The tiles are made sure of and counted as used as any asking does, so what's let
    go later is the same; the battle keeps a memo for each walker
    (core/battle.js `#onMesh`, `Battle.remembering`);
  - `raycast(from, to)`: how far straight towards a point before the mesh's edge;
  - `polygons(tx, ty)`: a tile's detail triangles, to draw.

  Detour's own polygon references never leave it: they depend on which tiles came in, in what
  order. Ways are the same whatever order the tiles came in (tested).
- **What it costs** (measured in Node on a desktop; tests allow far more for slow machines): a
  tile's triangles about 3 ms once its chunks are made, Recast's part about 8 ms in a town (in
  half-metre voxels it was 3 ms; open country a little more, its ground's slopes cut finer), its
  data about 10 KB (5–8). A way found takes 0.05 ms at the
  median and 0.12 ms at the 95th centile; asking for one that can't be got to (into a building,
  say) searches every tile kept before giving up, up to 0.5 ms. Asking whether a point can be
  stood on (`walkable`, which the battle asked eight times for one step aside of where the
  walker stands, and now asks once: `stands`) takes 3.1 µs in a
  town on a busy desktop: Detour's own call made straight, answered into three objects the mesh
  keeps (4.8 µs through the wrapper's, which makes and destroys them each asking; the same
  answer to the last bit, tested).
- **What a bake leaves behind:** nothing. Recast's WebAssembly is handed to JavaScript by a
  binder that keeps a wrapper on this side for every object, until it's destroyed. The bake uses
  one build context for all its tiles (its timers and logs off: nothing in it from one bake to
  the next), destroys the tile's params, and has the binder forget each heightfield and mesh as
  Recast frees it. (Before, a context, a tile's params and the result of making its data were
  left every bake, and a wrapper for every address a heightfield or a mesh had ever been at:
  2,584 bytes of JavaScript's heap a bake, measured over 400 bakes of the start town's tile, for
  good; a world server that bakes for weeks paid most. Now the heap is level, 0.02 MB over
  1,800 bakes, the measurement's own rounding.) Nor does a mesh: the array a tile's data is
  carried into it in is let go of once the mesh has it (as one that only looks at the data,
  which the mesh owns and frees with the tile), the mesh's params once Detour has copied them,
  and the query's wrapper with the query; the query takes the mesh's one filter for its own. (A
  wrapper was left for every tile ever added, and three for every mesh let go of, a building's
  floor's each time it was walked again.) And a tile's data is kept once, in the mesh: the
  second copy JavaScript kept beside it, which nothing read, was 10 KB a tile in a town, 10 MB
  of an overworld's 1,024 tiles.

### The navigation check

`npm run check:navigation` (`scripts/navcheck.js`; contribution.md, *The navigation check*)
bakes the mesh over blocks of hillside and measures it against the squares. What it found on
26 December 2026, over sixteen hilly blocks each of seeds 1 and 7 (about 50,000 open squares a
world):

- **Hillsides were holed.** The mesh took each half of a square by its own slope, where the
  squares take a square's as a whole (`slopeClass`: the mean of its four corners). Near the
  steepest walked, a square was often open with one half over 38°: 3.0% and 4.1% of the open
  squares from 30° to 38° had no mesh under their middles, each a hole a square across with
  nothing standing in it, which those walking the hillside turned aside for and a held walk
  slid along. The mesh now takes the square's slope as the squares do (and a road's, a
  bridge's and built ground's whatever their slope, as they do): 0.07% and 0.3%. A real step
  in a square is still left out, by Recast's own climb. Open squares over 2 m from any mesh
  (a click with no way) went from 16 and 36 to none and 32. `NET_VERSION` 270.
- **Tiles join.** Of 3,292 places where two tiles meet with walkable ground either side, none
  couldn't be walked straight across, on slopes or off them.
- **Ways are found and direct.** Of 757 ways of 12 to 40 m between points of a block's main
  part, none was lost or stopped short; the longest was 1.4 times the squares' own shortest.
- **Heights.** The mesh's own height is within 0.55 m of the ground's on the steepest blocks
  (0.13 m on the flat). No one's drawn or stood by it: walkers take the ground's height.

What's left, and what else it found:

- **Slivers and shelves.** A strip of open squares one across between cliffs has no mesh (a
  walker's margin each side closes it), and a shelf ringed by cliffs has mesh no way leads to:
  32 squares and 212 of seed 7's 48,769. The squares call both open, so what's placed by the
  squares alone (`nearestFree`) can be put there. Placing by the mesh is the fix, where it
  matters.
- **Steep ground slowed no one,** though a way over it cost twice as much, so ways went
  round ground as quick to cross. The owner's ruling (25 December 2026): going up it is slow
  (*How steep*, above), and Levitate lifts that. A way's cost over it is as it was: Recast's
  costs are the same both ways, and up it is now 1.7 times as long in the walking.


## Tests

`test/navbaker.test.js` checks the baking off the asking thread, on Node's threads as the world
server runs the game's workers: each kind of mesh's tiles the same bytes from the worker as baked
here (a scene's with its ledges left); a building's floors baked as it's got ready, taken by
each floor's mesh when it's made, which bakes none and walks as one baked here; a big floor's
tiles sent a few at a time, and none kept for a floor let go of; a tile let go of while it was
away, what stands on it changed, baked again from what stands there now; the tiles a way runs over
wanted for a copy, and nothing of a way that isn't one; and a battle given its ways asking the
mesh about a walker stepping round another without baking a tile in a step, its walkers ending
where they do when it's baked there.

`test/bake.test.js` holds the bytes of three made-up tiles (the overworld's kind, a scene's, a map
of squares') and the corners of a way over each as recorded: a version of Recast or a setting of
the bake that changes one fails it, before copies of a world part over it. And that bakes leave
nothing behind: after a dozen rounds of each kind of tile, and of one with nothing to walk, the
binder keeps no more wrappers of any class than before; nor after a tile's added and let go of a
dozen times with ways found between, the way the same each time, or a mesh made and let go of;
that the nearest point on a mesh is answered as the wrapper's own asking answers it, on the mesh,
off it and nowhere near.
And that the vendored Recast is the one version `package.json` names, exactly: the lockfile's,
the only folder of it in `client/vendor`, the one `recast.js` imports, once, and the one the docs
and the tests that read its files name.

`test/navigation.test.js` checks the navigation meshes: a tile's triangles and bytes the same
whichever chunks were made first; the town's streets walked as roads, nothing on roofs; ways round
buildings, not through, and straight over a bridge, high on its deck; every plank walk over a
lizard city's lagoon reached from its market, on its planks as high as the town's ground, the
lagoon's water a little below and its bed dug down under them; deep water not walked; the
same ways whatever order tiles came in; baking and finding ways within their budgets; the
longest unused tiles let go of; and a map of squares' own mesh, through a doorway a square wide,
a body's width from walls; across every run of planks over open water in three lizard places,
the mesh as wide as the deck but for at most half a metre each side, the deck's height out to its
edges, and along every street over their lagoons no gap in it (each failed in half-metre voxels
with the lagoon's water boxed in); round a market's props as they're drawn, nothing on them, a
lamp post walked round within 0.9 m of its middle, and a way between any two of them 1.1 m and
more apart (lizard folk's and humans'); the lagoon's water, a prop's and a tree's squares not
solid, only what's built; and each tile's outer edges for the debug view's band, nothing just
beyond them. `test/footprints.test.js` checks `setpieces/outlines.js` is the art's: made again,
the same; a stall and a well of four peoples, turned, drawn inside their outlines; a yard's
fences along the runs it fences, as thick as its people's, its gateway open, closed along its
house's back.
`test/overworld.test.js` walks a way out of the town along the roads,
every half metre of it on the mesh; `test/host.test.js` walks the player from the start through
every door near it; the world-generation tests check every interior's squares can be got to over
the meshes (`test/helpers.js reachable`). `e2e/pellagos.spec.js` checks debug mode draws them
round the player, baked in a worker.

`test/overworld.test.js` checks the world in chunks: blocked off its edges; the same chunks
however they're come to; the town set in just as it was made, with everything in it moved; its
streets carried on as roads, water blocked but seen over, bridges walked over; trees as thick as
their land has them, of its kinds, clear of roads and water; a way out of the town along the
roads across many chunks, found quickly; the player walking out into the world; and chunks made
quickly. Of the other settlements: every place but the start town, hamlets and farmsteads too;
laid out as the world near them is made, the same every time; a village's tavern, church, smithy
and guild; set in as they were laid out, their pieces each drawn with one chunk and their trees
grown; and the plan's roads carried on from their streets' ends. Each people's castle and places
are set down clear of roads and water, each square's land looked at once. `test/chunks.test.js`
checks the settlements laid out ahead: asked for nearest first and once each, the same laid out
in another thread, and taken only when laid out from what they'd be laid out from here. Each people's own trees grow
in its homeland, most of the trees there, and nowhere else. `test/wilds.test.js` checks the
land's features (GAME.md, *Testing*), each people's own in its homeland and only there.

`test/ground.test.js` checks the ground in play: reading between corners as it's drawn; pads
level; roads gentle but where they cross rivers; cliffs blocked; bridges over the water.

`test/terrain.test.js` checks the ground's height:
- simplex noise between -1 and 1, with the slope it says;
- the curve rising all the way, with the sea at 0;
- heights the same in any order, in whole 1/1024ths of a metre, with a chunk's edge its
  neighbour's;
- the plains open and the mountains not;
- lakes and rivers carved under their water, rivers running down;
- a chunk's heights made quickly.

It also checks the rivers:
- each a curve whose pieces join on and turn less than 60° from one to the next, into the next
  cell's too, and only ever down;
- calm, rapids and steps all found, the steps' pools level, each spilling over its lip into the
  next;
- running fastest in their middles and slowest by their banks, faster down rapids, downstream;
- fords on small calm rivers, wider, shallow and slow enough to wade;
- banks never raised up out of the lake a river runs into;
- mountain streams: hundreds of cells of them, each on dry land, running on into a stream, a
  river, a lake or the sea, narrow, shallow, with no fords, often in steps over lips a metre high
  and more.

`test/navigation.test.js` wades across a ford, straight over, and keeps out of the river's deep
water beside it, and steps across a mountain stream running too fast to wade.

`test/fords.test.js` checks the fords made to be seen: each one's middle, as deep and wide as a
ford, its banks straight across it near the water's edge; those near a chunk listed; the way over
each a track's ground up both banks and none of its water, the same whichever chunks are made
first, the fields a verge off it and nothing standing on it; the stepping stones straight across
it over the water, bigger in rocky lands; in wooded lands only, a fallen trunk, forty of them no
two alike (askew either way, either side of the stones, barked or bare, torn or snapped, their
roots at either end, their lengths and branches their own), each up both banks, clear of the
stones, tapering, bent, knotted, lying on the ground; every face facing out; and the maps' row of
stones across it. `test/signposts.test.js` checks the
fingerposts (*Fingerposts*, above).

`test/world-plan.test.js` checks, for three seeds:

- **Laying out:** the same seed gives the same world, another seed another, quickly.
- **Peoples and lands:**
  - each people's lands are big enough and in their climate (on average within 0.15 of it), with
    wild land between (20 to 50%);
  - more than half of each people's lands are their own kinds;
  - every kind of land is in every world, and the volcano is volcanic.
- **Rivers:** more than 90% of rivers reach the sea.
- **Settlements:** each people's are in their lands, on dry land, apart, named once each, with
  guilds in all but hamlets and farmsteads; farmsteads near a bigger place.
- **Roads:** every settlement but a farmstead is joined to its capital, and every capital to the
  others, over land and bridges.
- **Sites and camps:**
  - sites are where they should be, clear of settlements, and caves are mostly in hills;
  - camps are away from settlements and each other, of factions suited to the land, with patrols
    in range;
  - camps are never weaker further from the start: every start has tier-1 camps near it and
    tier 5 or more far off.
- **Starts and guilds:** each people's start is their town nearest their capital (as laid out,
  and marked so), and a guild's open ground lies in its district, clear of what's there.
- **Settlements out of water:** none's houses, walls or yards stand over a river or a stream, a
  lake or the sea (each looked at every 10 m on seeds 1 to 3); every two keep apart as their kinds
  do, or, one moved out of water, clear of where the other reaches.

`e2e/world-map.spec.js` opens the world map in a browser:

- it draws a seed's world and shows where each people starts;
- pointing at the start describes it;
- choosing another people moves the start;
- another seed lays out another world;
- zooming works.

`e2e/town-map.spec.js` opens the town map in a browser: it draws a town for a seed (with its
tavern and houses), a city bigger with more houses, and another seed another town.
