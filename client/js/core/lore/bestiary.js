// The bestiary's words for each creature (core/creatures.js CREATURES, by the same ids), shown by
// core/bestiary.js and the journal's bestiary as a kind's page fills in: its `lore`, what it is
// and how it lives, as a hunter's notebook would have it; and its `sign`, the sign of it a
// tracker finds on its trail.

import { w } from "../words.js";

export const BESTIARY_LORE = Object.freeze({
    rat: Object.freeze({
        lore: w`A rat grown as big as a terrier, met anywhere near home, alone or in pairs. It comes for whoever it sees, however much bigger they are, and its bite can carry a sickness that leaves you slow to get your wind back.`,
        sign: w`small clawed prints with a tail's drag-line between them`,
    }),
    porcupine: Object.freeze({
        lore: w`A slow, quill-backed gnawer of the woods, meadows, heaths and farmland near home. It wants nothing to do with anyone and fights only whoever strikes it; then it bristles, and its quills draw blood.`,
        sign: w`shed quills in the leaf litter, and bark gnawed from roots`,
    }),
    slime: Object.freeze({
        lore: w`A green jelly, clear enough to see through, creeping over the meadows, fields and wet woods near home. It minds its own business until it's struck, then slams its weight into whoever did it, hard enough to stagger them.`,
        sign: w`a glistening smear that hasn't dried`,
    }),
    bats: Object.freeze({
        lore: w`A swarm of bats, met anywhere, out only after dark and gone to roost by daybreak. They see in the dark as well as by day, come for anyone they find, and their bites can carry a sickness. A swarm is too loose a thing for any blast to throw.`,
        sign: w`droppings under a rock overhang`,
    }),
    wolf: Object.freeze({
        lore: w`Grey wolves run in packs of two to four through the woods, heaths, tundra and snows a little way out from home. They hunt mostly by night, see in the dark as well as by day, and come for anyone they see; a bite can lay a wound open.`,
        sign: w`a line of four-toed prints, claws showing, in single file`,
    }),
    boar: Object.freeze({
        lore: w`A wild boar, bristled and tusked, rooting through the woods, fields, heaths and jungle. It lets no one come near: step within a few paces and it charges, its tusks goring deep. Its meat is good to eat, and heals.`,
        sign: w`split-hoof prints and the earth rooted up`,
    }),
    snake: Object.freeze({
        lore: w`A small viper, zig-zagged down its back, of the heaths, meadows, marshes and dry lands. It keeps to itself until someone treads near, then strikes, and spits venom that lies on the ground a moment; either can leave whoever it catches poisoned.`,
        sign: w`a thin wavy line through the dust`,
    }),
    bandit: Object.freeze({
        lore: w`Outlaws living off the roads through the farmland, meadows, woods and heaths, met in ones to threes. They come for anyone they see, sword in hand, dressed as rogues. What they leave is what they stole: a little gold, some gear, now and then a spell's tome.`,
        sign: w`boot prints, a dropped strap, the ash of a small fire`,
    }),
    banditChief: Object.freeze({
        lore: w`The leader of an outlaw band, met only where the band has taken a place (a manor, an abbey, a windmill, a watchtower, a cave) or keeps an adventurer's lost cache. Bigger than the rest, in a warrior's harness that turns a good share of every blow, the chief stands by the loot and fights for it.`,
        sign: w`one heavy boot among many, and a tally carved in wood`,
    }),
    bear: Object.freeze({
        lore: w`A brown bear of the woods, mountains, tundra and dark woods further out. It lets no one near: come within a few strides and it comes at you, mauling, too heavy for any blast to throw. The caves hold bigger ones still.`,
        sign: w`a broad flat-footed print, and claw marks high on a trunk`,
    }),
    puma: Object.freeze({
        lore: w`A tawny cat of the mountains, woods, heaths, badlands and dark woods. It hunts mostly by night, sees in the dark as well as by day, and springs on whoever comes too near its ground; its claws rake wounds open.`,
        sign: w`round clawless prints, and a kill buried under leaves`,
    }),
    direWolf: Object.freeze({
        lore: w`Half as big again as a grey wolf, near black and maned, its eyes glowing red, it roams the tundra, snows, woods and mountains far out. Dire wolves hunt in ones to threes, mostly by night, and see in the dark. A werewolf gathers them to run at its heels.`,
        sign: w`wolf prints as broad as a man's palm, pressed deep`,
    }),
    werewolf: Object.freeze({
        lore: w`Someone under a curse, out only by night, far out in the woods, heaths, tundra and mountains. It hunts at the head of the wolves and dire wolves it calls to it, rakes with its claws and springs with its whole weight behind it; at daybreak, unseen, it goes with the night.`,
        sign: w`wolf tracks, and among them a bigger print walking upright`,
    }),
    goblin: Object.freeze({
        lore: w`Goblins go about the heaths, mountains, badlands and woods in raiding parties of two to five, cleavers in hand. Bombers go among them, and now and then a party's led by the Goblin King. Their camps are often near a cave.`,
        sign: w`many small prints together, and loot dropped in a hurry`,
    }),
    goblinBomber: Object.freeze({
        lore: w`The slighter goblin with a sack of bombs on its back and a leather cap against the sparks, never met but among a raiding party. It keeps its distance and lobs lit bombs that fizz a moment and burst, throwing whoever's caught off their feet. Its spare bombs can be taken and thrown.`,
        sign: w`burnt fuse ends, and a blackened crater in the turf`,
    }),
    goblinKing: Object.freeze({
        lore: w`The goblins' elite: as tall as a man, broad, crowned and caped in red edged with gold, leading a war band of raiders and bombers. It swings a great cleaver up close and hurls a bigger bomb at whoever keeps off. On a cave's throne it's harder still.`,
        sign: w`a scrap of red cloth edged with gold, among goblin tracks`,
    }),
    orcWarlord: Object.freeze({
        lore: w`An orc come down out of the orcs' lands to take a cave for his own, its goblins his raiders and bombers now. Half as tall again as a man, brown-skinned and red-eyed, in trousers, boots and bracers, he swings a great axe two-handed: swept round, chopped down or spun low, each blow laying a wound open. Too heavy for any blast to throw.`,
        sign: w`an axe's bite in the cave's timbers, and goblin tracks all round`,
    }),
    orcReaver: Object.freeze({
        lore: w`An orc cast out of his own kind, at the head of the outlaws in their hideout. Red-skinned and yellow-eyed, bare-legged and barefoot in a loincloth, he's quicker than the Warlord and nearly as strong, his great axe swept, chopped or spun round low, each blow laying a wound open. The outlaws say he was born to a clan-king's tent, and that the brand between his shoulders was put there by his own brother.`,
        sign: w`bare orc footprints, broad and clawed, among the outlaws' boots`,
    }),
    skeleton: Object.freeze({
        lore: w`The bones of the long dead, risen with a rusty sword in hand and a light deep in each socket. Out in the marshes, heaths and tundra they walk only after dark, but those of the undead camps, the ruins and the graveyards are always there. A cut from that old blade can leave a sickness.`,
        sign: w`bare bone toe-marks in the mud, and flakes of rust`,
    }),
    cultist: Object.freeze({
        lore: w`The Hollow Choir: robed followers of the Hollow One, who say it was the seventh spark, cheated by the Six, and that feeding it will wake it. Met in the marshes, jungle, dark woods and burning lands, oftener by night at their rites. They strike with wands and pitch their camps by the old ruins. At a hell's way in they stand round their high priest till daybreak.`,
        sign: w`candle stubs, and a ring burnt in the grass`,
    }),
    troll: Object.freeze({
        lore: w`A great grey-green brute half as tall again as a man, met in the mountains, snows, tundra and heaths far out. Trolls come at anyone they see, hammer in hand, too heavy for any blast to throw, and goblins work under them. A troll's blood heals more than any meat.`,
        sign: w`huge bare footprints, and branches snapped at shoulder height`,
    }),
    ogre: Object.freeze({
        lore: w`A huge, pot-bellied brute of the badlands, heaths, mountains, savannah and marshes, swinging a hammer at anyone it sees. Ogres lead goblin raiders, and outlaws hire them to guard their hideouts. No blast will throw one.`,
        sign: w`flattened grass where something huge sat, and cracked marrow bones`,
    }),
    wyvern: Object.freeze({
        lore: w`A lesser dragon of the mountains, badlands, burning lands and snows, met alone or in pairs and often seen flying over. It comes down out of the sky to fight, biting or bringing its tail's sting over, venomous. Wyverns guard the drake's lair and the Dreadthorns'; a wyvern's fall is always news.`,
        sign: w`a three-toed print as long as a forearm, a shed scale`,
    }),
    blackShuck: Object.freeze({
        lore: w`A great black hound with eyes like coals, found only in the humans' wilds and only after dark. It is more shadow than flesh: struck, it spills darkness, not blood, and its bite leaves a withering. Old folk say whoever meets its eyes won't see the year out.`,
        sign: w`huge paw prints that begin nowhere and end nowhere`,
    }),
    boggart: Object.freeze({
        lore: w`A small, hairy spite of the humans' wilds, child-high and long in the arm. It claims a patch of ground and flies at whoever sets foot near, its claws carrying a sickness. Country folk say never to give a boggart a name, for then there's no reasoning with it.`,
        sign: w`small splay-toed prints, and coarse brown hair caught on brambles`,
    }),
    badger: Object.freeze({
        lore: w`An old badger, white-faced, of the woods, heaths and meadows of the humans' wilds. It's out mostly by night, sees in the dark, and holds its ground against anyone who comes too close; its bite can open a wound.`,
        sign: w`a broad five-toed print, long claws showing, near a sett`,
    }),
    wildBull: Object.freeze({
        lore: w`A white bull of the old park herds, dark at the ears and muzzle, its horns sweeping out and up. It grazes the humans' meadows and fields alone or in pairs, and charges whoever comes near, goring. No blast will shift it.`,
        sign: w`broad cloven prints, and white hairs on a rubbing post`,
    }),
    rookFlock: Object.freeze({
        lore: w`A black, pale-beaked flock of rooks over the humans' fields and meadows. They keep their own patch of sky and mob whoever comes near, pecking hard enough to draw blood. Farmers say a rookery that leaves its trees takes the land's luck with it.`,
        sign: w`black feathers, and pecked-over furrows under tall elms`,
    }),
    knucker: Object.freeze({
        lore: w`A water dragon of the humans' wilds, a great dark serpent with a finned head, living in a knuckerhole: a still, spring-fed pool the villagers swear has no bottom. It guards its pool, biting, spitting venom and throwing its coils round whoever it catches, and it's too heavy for any blast to throw.`,
        sign: w`a broad flattened track through the reeds to a still pool`,
    }),
    hodmedod: Object.freeze({
        lore: w`A scarecrow come alive, out only by night in the humans' fields: a sack for a head, its eyes alight and its mouth stitched, straw spilling from its cuffs. It walks the furrows with a sickle and reaps whoever it finds. Struck, it bleeds straw.`,
        sign: w`loose straw along the furrows, and an empty scarecrow's pole`,
    }),
    wisp: Object.freeze({
        lore: w`A pale blue light drifting over the elves' wilds after dark, alone or in pairs, said to lead travellers astray. It flares at whoever comes close and looses bolts of light at whoever keeps off, and there's nothing solid in it for a blast to throw. Its essence, drunk, gives you back your wind.`,
        sign: w`a faint glow over wet ground, and no tracks at all`,
    }),
    treant: Object.freeze({
        lore: w`A tree gone bad, rotten with blight, fungus and moss, standing in the elves' wilds far out. It lets no one near, slamming down its limbs and calling up roots that hold whoever they catch. Its bark turns some of every blow, and no blast moves it.`,
        sign: w`torn earth, and toadstools sprouting where it stood`,
    }),
    mandrake: Object.freeze({
        lore: w`A root the shape of a little man, a tuft of leaves on its head, that pulls itself out of the elves' woods and walks. It harms no one who leaves it be; struck, it scratches, and shrieks a shriek that staggers whoever's near. Herbalists say it grows best under a gallows.`,
        sign: w`small holes in loose soil, as if something pulled itself up`,
    }),
    cwnAnnwn: Object.freeze({
        lore: w`White hounds with red ears and burning eyes, running in packs of two to four through the elves' wilds, mostly by night. They are the hunting dogs of the otherworld, and see in the dark. It's said their baying is loudest when they're far off, and fainter the nearer they come.`,
        sign: w`lean running prints in a pack, and red-tipped white hairs`,
    }),
    pixies: Object.freeze({
        lore: w`A glowing swarm of pixies over the elves' woods and meadows, quick to turn on anyone who comes near. They prick, and dazzle whoever's close with their light until they stagger and stumble about, led astray. A swarm has nothing in it for a blast to throw.`,
        sign: w`a ring of trodden grass, dusted with something that glitters`,
    }),
    hart: Object.freeze({
        lore: w`A red stag, antlered, grazing the elves' meadows and woods alone or with one or two others. It won't let anyone near: come too close and it lowers its antlers and charges, goring. Its hide, antlers and venison all fetch a price at the guild.`,
        sign: w`deep-pressed slots, and bark frayed by antlers`,
    }),
    kelpie: Object.freeze({
        lore: w`A black water-horse with weed in its green mane, haunting the elves' wilds, oftener by night. It bites and drags whoever it has towards the water, or rears and brings its hooves down hard enough to fell them; no blast moves it. Whoever holds its bridle, they say, holds the kelpie.`,
        sign: w`hoofprints leading into the water, and none coming out`,
    }),
    caveSpider: Object.freeze({
        lore: w`A spider as big as a dog, of the dark elves' wilds, met in ones to fours and seeing in the dark as well as by day. It guards its ground, biting with venom and spitting webs that bind the legs. Their camps keep to the dark woods and the jungle, and the caves hold their broodmothers.`,
        sign: w`silk strung between the rocks, and husks wrapped in it`,
    }),
    shadowStalker: Object.freeze({
        lore: w`A great cat made of shadow, its eyes violet, met only after dark in the dark elves' wilds. It's half seen until it springs, and its claws rake wounds that bleed; struck, it spills shadow, not blood.`,
        sign: w`a big cat's prints that fade out mid-stride`,
    }),
    olm: Object.freeze({
        lore: w`A blind cave salamander grown big, pale pink, its gills a frill behind its head, of the dark elves' wilds. Eyeless, it still finds whoever comes near as well in the dark as by day, and bites; the bite can carry a sickness. Folk once took them for dragons' young, washed up out of the deep.`,
        sign: w`a pale, slick drag-mark leading from a spring`,
    }),
    centipede: Object.freeze({
        lore: w`A red-brown centipede the length of a walking staff, its yellow legs rippling, of the dark elves' wilds. It hunts mostly by night, sees in the dark, and comes for anyone it finds, its fangs venomous.`,
        sign: w`a long band of tiny pinpricks, rippled like a wave`,
    }),
    basilisk: Object.freeze({
        lore: w`A small serpent crowned with spikes, of the dark elves' wilds, the king of serpents in the old tales. It guards its ground, biting with venom, and its glare, the stare said to turn men to stone, staggers and slows whoever meets it. It sees in the dark.`,
        sign: w`a serpent's track through grass gone brown and withered`,
    }),
    draugr: Object.freeze({
        lore: w`The barrow's dead, risen in rusted mail and an old helm, its dried flesh shrunk onto its bones. It walks the dark elves' wilds, oftener by night, hacking with its barrow blade and laying a grave-curse that withers. Heavy as an ox, they say, and no blast moves it.`,
        sign: w`a broken barrow mound, heavy prints, and flakes of rusted mail`,
    }),
    mare: Object.freeze({
        lore: w`A hunched, hooded shade out only after dark in the dark elves' wilds, riding sleepers' dreams. It presses its weight on whoever it reaches, staggering and slowing them, and sends nightmares that wither. Stables it has visited are found at dawn with the horses' manes in knots.`,
        sign: w`horses' manes tangled into knots overnight`,
    }),
    hyena: Object.freeze({
        lore: w`Spotted hyenas, sloping-backed and big-eared, running in packs of two to five through the cat folk's wilds, mostly by night. They see in the dark, come for anyone, and their bites can carry a sickness.`,
        sign: w`chalk-white droppings and gnawed, cracked bones`,
    }),
    scorpion: Object.freeze({
        lore: w`A sandy scorpion of the cat folk's wilds, met alone or in pairs, out oftener by night. Its shell turns some of every blow; it pinches whoever comes near, or brings its sting over, venomous.`,
        sign: w`rows of tiny dots in the sand, and a burrow's mouth`,
    }),
    jackal: Object.freeze({
        lore: w`Slight, big-eared, black-backed jackals, running in packs of two to four through the cat folk's wilds near home. They hunt mostly by night and see in the dark; their bites are small but can carry a sickness.`,
        sign: w`small neat dog prints in pairs, and a scavenged carcass`,
    }),
    capeBuffalo: Object.freeze({
        lore: w`Heavy-horned and near black, Cape buffalo graze the cat folk's wilds in ones to threes. They let no one near: a charge knocks whoever it catches off their feet, and no blast will shift them. Hunters call them the black death.`,
        sign: w`a wallow churned to mud, and heavy cloven prints`,
    }),
    nandiBear: Object.freeze({
        lore: w`A great sloping beast of the cat folk's wilds, with a hyena's back and a bear's head and claws. It hunts mostly by night, sees in the dark, mauls whoever it finds and is too heavy for any blast to throw. Herders say it comes to the huts on moonless nights.`,
        sign: w`huge clawed forefoot prints, the hind ones small`,
    }),
    locustSwarm: Object.freeze({
        lore: w`A cloud of locusts boiling over the cat folk's wilds near home. It falls on anyone it finds, biting, and there's nothing in a swarm for a blast to throw.`,
        sign: w`stalks stripped bare where a crop stood`,
    }),
    spittingCobra: Object.freeze({
        lore: w`A brown cobra of the cat folk's wilds that rears up high, its hood spread, when anyone comes near. It bites with venom, and spits it at the eyes from a few paces off, staggering whoever it catches; unlike an adder's, its spit leaves no pool lying.`,
        sign: w`a shed skin, wide at the neck, caught on thorns`,
    }),
    bogFrog: Object.freeze({
        lore: w`A frog as big as a hound, of the lizard folk's wilds, guarding its patch of bank. Its tongue shoots out two paces to strike, and it spits venom that lies on the ground a while. Its legs are good eating and heal; its skin is poison.`,
        sign: w`hand-sized webbed prints, and spawn in the shallows`,
    }),
    crocodile: Object.freeze({
        lore: w`A great crocodile of the lizard folk's wilds, low and armoured, lying still on its ground. Come too near and it lunges, its jaws laying wounds open; its hide turns a good share of every blow, and no blast will shift it.`,
        sign: w`a belly-slide down the bank between sprawling clawed prints`,
    }),
    giantLeech: Object.freeze({
        lore: w`A leech as long as an arm, dark and banded, in the lizard folk's marshes near home. It lies still till someone comes close, then fastens on with its sucker and draws blood that keeps running.`,
        sign: w`a three-pointed bite on a drowned beast's hide`,
    }),
    jaguar: Object.freeze({
        lore: w`A gold jaguar with black rosettes, hunting the lizard folk's jungle, mostly by night. It sees in the dark and springs on whoever comes too near, its bite laying wounds open. Old tales make it the lord of the night.`,
        sign: w`round clawless prints by the water, and claw-scored bark`,
    }),
    boa: Object.freeze({
        lore: w`A great boa, banded in brown saddles and more than twice a man's height long, in the lizard folk's wilds far out. It bites, or throws its coils round whoever it's after, crushing and holding them; it's too heavy for any blast to throw.`,
        sign: w`a broad straight track, as if a log were dragged`,
    }),
    bloodflies: Object.freeze({
        lore: w`A whining swarm of bloodflies over the lizard folk's jungle and marshes, worst after dark. They see in the dark, fall on anyone they find, and their stings can carry a sickness; there's nothing in a swarm for a blast to throw.`,
        sign: w`a whine over stagnant water, and beasts with bloody welts`,
    }),
    ahuizotl: Object.freeze({
        lore: w`A sleek black water-dog of the lizard folk's marshes and jungle, with a hand at the tip of its tail. It guards its water, oftener by night, biting, or seizing whoever it can with that hand and dragging them down. The tales say it cries like a lost child to draw people to the bank.`,
        sign: w`dog-like prints by the water, and one small handprint`,
    }),
    magmaSlime: Object.freeze({
        lore: w`A crusted lump of molten rock creeping over the orcs' wilds, glowing through its cracks. It guards its ground, slamming whoever comes near and spitting lava that burns where it lands; its crust turns some of every blow. Cut, it bleeds lava.`,
        sign: w`a smear of cooled black glass, still warm to the touch`,
    }),
    rockTusker: Object.freeze({
        lore: w`A boar of living stone, its eyes glowing like a forge, in the orcs' wilds far out. It lets no one near: its charge knocks whoever it catches off their feet, its stone hide turns a good share of every blow, and no blast moves it. Struck, it chips.`,
        sign: w`deep hoofprints in rock dust, and chips of stone`,
    }),
    gilaMonster: Object.freeze({
        lore: w`A slow, beaded lizard, orange and black, of the orcs' badlands and heaths near home. It wants no trouble and bites only whoever strikes it, but the bite is venomous.`,
        sign: w`short-clawed prints either side of a fat tail's drag`,
    }),
    salamander: Object.freeze({
        lore: w`A black lizard with spots of fire, of the orcs' burning lands and badlands. It guards its ground, its bite burning, and spits fire that lies burning a while. The old tales say it's born in the flames.`,
        sign: w`small scorched footprints across bare rock`,
    }),
    deathWorm: Object.freeze({
        lore: w`A fat red worm longer than a man, of the orcs' badlands. It guards its stretch of ground, biting with venom and spitting acid that lies where it lands. Some say even to touch one is death.`,
        sign: w`a raised furrow in the sand, ending in a hole`,
    }),
    vultureFlock: Object.freeze({
        lore: w`A flock of great vultures, dark and bare-headed, over the orcs' badlands and heaths. They don't wait for whoever they find to die: they drop on them, ripping with beak and talon. There's nothing in a flock for a blast to throw.`,
        sign: w`a carcass picked to the bone, and long dark feathers`,
    }),
    chimera: Object.freeze({
        lore: w`A lion with a goat's horns and a serpent for a tail, breathing fire, from the orcs' burning lands and badlands far out. It mauls with its claws, its tail strikes with venom, its fire sets whoever it reaches burning, and no blast moves it. A hell's forge keeps the greatest of them.`,
        sign: w`lion's prints, a serpent's drag-line, and scorched scrub`,
    }),
    ant: Object.freeze({
        lore: w`An ant as big as a hound, met only in the ants' nests, and there in numbers. It sees in the dark, and its mandibles' bite burns with acid. When the queen calls, they come running.`,
        sign: w`a worn trail of many feet to heaped, dug earth`,
    }),
    greatCentipede: Object.freeze({
        lore: w`A centipede four metres long, keeping to the deeper tunnels of the ants' nests. It sees in the dark, bites with venomous fangs, and rears up to strike down the harder; no blast moves it. The nests' tunnel crawlers are the biggest of them.`,
        sign: w`a long rippling furrow through the tunnel dust`,
    }),
    dungeonSpider: Object.freeze({
        lore: w`A spider as big as a hound, hunting the tunnels of the ants' nests in packs, each led by an elite of its kind. It bites with venom, springs on whoever it's after, and spits its web to slow them; it sees in the dark.`,
        sign: w`low webs across the tunnel, and sucked-dry husks`,
    }),
    eliteDungeonSpider: Object.freeze({
        lore: w`The dungeon spiders' elite, red and black, its markings glowing, at the head of each of their packs. Its fangs are heavier, its sting comes over staggering and venomous, and it sprays web from its spinnerets; its shell turns a good share of every blow. It bursts apart as it dies.`,
        sign: w`sheet-webs sprayed across a gallery, and a red-black moult`,
    }),
    dungeonScorpion: Object.freeze({
        lore: w`An armoured scorpion longer than a man, crept into the tunnels of the ants' nests. It creeps slowly but comes on fast once it's after someone, thrusting with its pincers or bringing its sting over its back, staggering and venomous. Its shell turns a quarter of every blow.`,
        sign: w`pincer scrapes and a dragged tail through the tunnel dust`,
    }),
    giantCockroach: Object.freeze({
        lore: w`Cockroaches longer than a man, feelers and all, swarming at what the ants leave in their middens. Quick and in numbers, they bite, carrying sickness, or rear up and strike down.`,
        sign: w`gnawed refuse on the midden, and an oily, musty smell`,
    }),
    dungeonWasp: Object.freeze({
        lore: w`A wasp longer than a man's arm, hovering in the galleries of the ants' nests in twos and threes. It stings, or dives in from above to drive its sting home, venomous; it sees in the dark.`,
        sign: w`a dropped wing, clear as glass, and a distant drone`,
    }),
    blackWidow: Object.freeze({
        lore: w`A glossy black spider with a red mark, hanging unseen under the roof of an ants' nest's gallery. It drops on its thread onto whoever passes beneath, and its bite and pounce carry a venom of its own, worse than any common poison. The Widow matriarch is the greatest of them.`,
        sign: w`a single strong thread hanging from the dark above`,
    }),
    antMonster: Object.freeze({
        lore: w`The great queen of an ants' nest, waiting at its bottom among the bones of what her ants have eaten. She bites, rears to slam her weight down, and spits acid that lies where it lands; now and then she stops to call, and her ants come running. No blast moves her.`,
        sign: w`every ant trail leading down, to a sweet brood smell`,
    }),
    dragon: Object.freeze({
        lore: w`The drake: a great winged dragon, red-scaled, keeping the one lair of its kind in the world, on burning ground, mountain or snow. It circles high over its lair and comes down to fight, biting and breathing fire that sets whoever it reaches burning; wyverns guard it. Its hoard, scales and heart are a fortune.`,
        sign: w`talon gouges in scorched rock, and a shield-sized scale`,
    }),
    dreadthorn: Object.freeze({
        lore: w`The mightiest of dragons: half as big again as the drake, darker, horned and spined, each with a lair high on burning ground or in the mountains. It fights mostly on the ground, biting and breathing a long fire, and takes to the air when badly hurt. Wyverns guard it, and an old relic lies in its hoard.`,
        sign: w`shed spines like great black thorns among scorched stones`,
    }),
    moonfang: Object.freeze({
        lore: w`The first of the werewolves and master of each of their dens, a cave in a wooded hillside, the bones of what's been dragged home about it. Half as tall again as a werewolf, black with a pale glow and eyes pale as the moon, it's there by day as by night, with two werewolves and three dire wolves.`,
        sign: w`upright clawed prints, huge, and bones dragged to a cave mouth`,
    }),
    ghost: Object.freeze({
        lore: w`The pale shade of someone who lived in the ruins long ago, half seen, glowing faintly, drifting a little above the ground. It haunts the ruins, ruined castles and graveyards with the rest of their dead; its touch is the grave's cold, slowing, and its wail staggers. There's nothing in it for a blast to throw.`,
        sign: w`a cold spot that won't shift, and a wisp of ectoplasm`,
    }),
    wraith: Object.freeze({
        lore: w`A black-robed horror with nothing under its cowl but two cold green lights, bony claws out of its cuffs, haunting the ruins and ruined castles. Its claws wither, and it holds out a hand to draw the life out of whoever it points at. There's no body in its robe for a blast to throw.`,
        sign: w`shreds of black cloth on thorns, and the grass beneath withered`,
    }),
    wightLord: Object.freeze({
        lore: w`The crowned lord of a ruin's dead, a tall armoured skeleton with a greatsword and a torn cape, its eyes burning pale blue. It holds the ruins and the ruined castles' keeps, guarding an old relic, and its curse withers whoever it lands on. It sees in the dark, and no blast moves it.`,
        sign: w`armoured footprints in old dust, and a greatsword's drag-line`,
    }),
    frostTroll: Object.freeze({
        lore: w`A troll of the high snows, its skin pale as frost and its hair white, the mightiest of its kind. Its frozen club can crust whoever it strikes in ice, slowing them, and no blast moves it. The trolls' camps of the farthest snows are theirs, and the caves keep one on a throne.`,
        sign: w`huge bare footprints in hard snow, and ice where it rested`,
    }),
    flayling: Object.freeze({
        lore: w`One of the cult's sacrifices, skinned and given back its life below, met only in a hell's Breach. Flaylings come in swarms, raw red and quick, raking and lunging with claws that leave wounds that bleed.`,
        sign: w`many bloody bare footprints running through the soot`,
    }),
    cinderHusk: Object.freeze({
        lore: w`A flayed thing burnt out and ash grey, shambling through a hell's Breach in twos and threes. Its grasp smoulders and burns, fire does it only half its harm, and it bursts in embers as it falls, so whoever kills one up close should step away.`,
        sign: w`a trail of ash, with embers still glowing in it`,
    }),
    pyreAcolyte: Object.freeze({
        lore: w`A flayed priest of the pyre, the red of blood, met in a hell's Breach. It keeps its distance, sweeping with its staff if anyone comes close, and hurls fire that lies burning on the ground; fire hurts it less than most.`,
        sign: w`burnt circles on the rock where fire was thrown`,
    }),
    ossuaryPriest: Object.freeze({
        lore: w`A flayed priest of a hell's Halls of Bone, ash grey and crowned. It keeps back from a fight, raising skeletons to fight for it and cursing whoever it can reach with grave-rot, a sickness that lingers.`,
        sign: w`bones missing from the charnel heaps, and drag marks`,
    }),
    dirgeWarden: Object.freeze({
        lore: w`A flayed guard of a hell's Halls of Bone, drowned blue, crowned and armoured. Its halberd sweeps whoever's near off their feet, and its dirge chills whoever hears it, slowing them; water does it half its harm, and no blast moves it.`,
        sign: w`frost on the wet walls, and a halberd's drag-mark`,
    }),
    flayedHierarch: Object.freeze({
        lore: w`The highest of the flayed, raw red, crowned and caped, met one at a time in a hell's Halls of Bone. It sweeps with a gilded staff and lays a flaying curse that draws back into it the life it takes; magic does it less harm than most.`,
        sign: w`a cape's hem dragged through blood, and a staff's mark`,
    }),
    slagGorger: Object.freeze({
        lore: w`A headless brute with a maw in its belly, met on a hell's River of Fire in twos and threes. It bites, and spews molten slag that burns on the ground; fire does it half its harm.`,
        sign: w`cooling slag spattered across the causeway`,
    }),
    forgeBrute: Object.freeze({
        lore: w`A blood-red gorger of a hell's River of Fire, headless, its maw in its belly. Its club knocks whoever it catches off their feet, burning; its hide turns a good share of every blow, and no blast moves it.`,
        sign: w`a club's dent in the rock, still hot`,
    }),
    chainedGlutton: Object.freeze({
        lore: w`The greatest of the gorgers of a hell's River of Fire, met one at a time, a spiked club in its fist. The maw in its belly feeds as it bites, healing it with what it takes, and its hide turns a good share of every blow.`,
        sign: w`a chain's drag-line, and bones gnawed clean`,
    }),
    bloatGorger: Object.freeze({
        lore: w`A swollen gorger of a hell's Pit, rotten green, met in twos and threes. It bites, spews bile that poisons and lies on the ground, and bursts in its bile as it falls; whoever kills one close should step back. Its warlord roars more of them to it.`,
        sign: w`pools of yellow-green bile, and a sour stink`,
    }),
    pitRavager: Object.freeze({
        lore: w`A gorger of a hell's Pit, quick for its size, met in twos and threes. Its club and the teeth in its belly leave wounds that bleed.`,
        sign: w`long heavy strides in the dust, and splintered bone`,
    }),
    gorgerWarlord: Object.freeze({
        lore: w`The lord of the Pit's gorgers, in a horned helm under skulls and banners, met one at a time. Its spiked club knocks whoever it catches off their feet, its maw bites, and it roars its bloat gorgers to it; no blast moves it.`,
        sign: w`a skull fallen from a banner pole`,
    }),
    henchman: Object.freeze({
        lore: w`The Lord of the Pit's own: horned, clawed and broad, a man's height, met in twos and threes in his Pit and standing about his throne. Their claws rend, leaving wounds that bleed, and the blow staggers; their hides turn some of every blow, and they see in the dark.`,
        sign: w`deep claw marks scored in black stone`,
    }),
    brimstoneWalker: Object.freeze({
        lore: w`A hell's walker in the Breach, its sinews yellowed by the brimstone: lean, a head taller than a man, as if flayed. Walkers are quick, and their raking claws leave wounds that bleed.`,
        sign: w`long bare footprints in the sulphur`,
    }),
    ashWalker: Object.freeze({
        lore: w`A hell's walker in the Halls of Bone, grey as ash: lean, a head taller than a man, as if flayed. Walkers are quick, and their raking claws leave wounds that bleed.`,
        sign: w`long bare footprints in the bone dust`,
    }),
    hellwalker: Object.freeze({
        lore: w`A hell's walker at home in the River of Fire, raw or charred black, met there more than anywhere: lean, a head taller than a man, as if flayed. Walkers are quick, and their raking claws leave wounds that bleed.`,
        sign: w`long bare footprints in the cinders`,
    }),
    bileWalker: Object.freeze({
        lore: w`A hell's walker in the Pit, green as the bile it wades through: lean, a head taller than a man, as if flayed. Walkers are quick, and their raking claws leave wounds that bleed.`,
        sign: w`long bare footprints, wet with bile`,
    }),
    cultLeader: Object.freeze({
        lore: w`The Hollow Choir's high priest, robed as its faithful are and a head taller, keeping its rite at a hell's way in, only after dark, singing its gate open. It swings its staff and calls hellfire down out of the dark. Once it and all its faithful are slain, the portal stands open till daybreak; the next night the cult's back at it.`,
        sign: w`a pentagram scorched into the earth, candles at its points`,
    }),
    greaterDemon: Object.freeze({
        lore: w`The master of the River of Fire, waiting by the Hellforge at the portal down: a winged, horned demon nearly twice a man's height that forged the black iron of the Lord who sits the Pit's throne now, and the chains he cast his brother Vharzul out with. It smashes with burning fists and hurls hellfire from its hand, and no blast moves it.`,
        sign: w`fist-sized dents in the anvils, still warm`,
    }),
    demonLord: Object.freeze({
        lore: w`The Lord of the Pit, on his horned throne at the bottom of a hell, under the violet light that is his own, the throne he took from his brother Vharzul. Armoured in black iron, his wings burning, nearly twice a man's height, he sweeps with burning claws and flings hellfire from his open hands, and no blast moves him. Beyond his throne lies the way out.`,
        sign: w`sigils glowing violet in polished black stone`,
    }),
    fiend: Object.freeze({
        lore: w`Lean, winged and horned, a head and more taller than a man, fiends hunt every level of a hell in packs, more of them the deeper down. They rake with their claws or spring with their wings spread, searing; their hides turn some of every blow, and they see in the dark.`,
        sign: w`claw-scored stone, and soot in the shape of wings`,
    }),
    riftling: Object.freeze({
        lore: w`The Behemoth's kind, a man's height, quick and hungry, come through the rift beside the Tower of Sar Mordal and keeping it. It was their kind that killed the wizard Sinclair's wife. Their jaws lay wounds open, and their scales turn a tenth of every blow.`,
        sign: w`clawed prints at a run, and a scale mottled green`,
    }),
    riftStalker: Object.freeze({
        lore: w`Half as big again as the riftlings it leads, the rift stalker keeps Sinclair's study at the top of the Tower of Sar Mordal, by his hoard and its old relic. It bites, and breathes the rift's green fire, setting whoever it reaches alight.`,
        sign: w`stone scorched black, its edges tinged rift-green`,
    }),
    kaiju: Object.freeze({
        lore: w`One of the great beasts of the other world, thirty-six metres long, come through the rift by the Tower of Sar Mordal. Now and then by night it comes against a town, everyone's enemy and too vast to be moved, slamming its jaws down, roaring men off their feet and raking the ground with a beam of blue-white fire.`,
        sign: w`footprints a man could lie in, and a glowing scorched furrow`,
    }),
    stoneGolem: Object.freeze({
        lore: w`Four metres of cut stone, raised by an idle mage to work Harrowstone quarry for him, its heart a crystal flawed by a vein of blight no one saw. One morning it turned on the quarry and broke it, and everyone in it, its maker too; it has wandered the hills by the ruins ever since, and folk go miles round. Its hammer knocks men off their feet, it pounds the ground till it heaves, and whoever keeps their distance it hurls boulders at: watch for the shadow, and get out from under it. No blast moves it, and earth harms it little.`,
        sign: w`great round footprints sunk deep in the turf, and boulders torn out of the hillside`,
    }),
    orcKing: Object.freeze({
        lore: w`Vorgash the Ironcrowned, clan-king of the Ashfang, who bound the Ironjaw, the Bloodtusk and the Gravemaw to him and was outlawed by the Horde for it. From his war camp in the marches his raiders burn the border villages. Green-skinned, armoured from shoulder to knee, taller than any orc, he fights with a great axe in combos of three blows, kicks whoever crowds him off their feet, leaps on whoever keeps off and spins his axe all round him, the ground warning of both before they land. Now and then he stands on guard, and only a blow from his side or behind gets through. Worn down, he roars for his champions.`,
        sign: w`the ashes of a border village, and the tracks of his war band leading away from it`,
    }),
    orcIronjaw: Object.freeze({
        lore: w`The chief of the Ironjaw, the first clan to kneel to the Orc King and his champion since. Brown-skinned and broad, he comes at the King's battlecry with a great axe, sweeping, chopping, and kicking whoever's in his way off their feet.`,
        sign: w`a broad orc's tracks beside the King's, never far behind`,
    }),
    orcBloodtusk: Object.freeze({
        lore: w`The chief of the Bloodtusk, the red clan, and the Orc King's champion. Quicker than Ironjaw, he comes at the King's second battlecry, his great axe swept and chopped, his kick throwing whoever's in his way.`,
        sign: w`red ochre smeared on the posts of a burned house`,
    }),
    orcRaider: Object.freeze({
        lore: w`One of the Orc King's war band, sent to burn the border villages: an orc of one of his four clans, a cleaver in hand, its blows now and then laying a wound open. Some stay behind among the ashes for what's left.`,
        sign: w`torches thrown down among the ashes, and orc tracks`,
    }),
    bellInitiate: Object.freeze({
        lore: w`One who would join the Order of the Bell and hasn't yet been let in: olive-clad, the Bell's cross small on the breast, unhelmed, a knife in hand. The Order takes the desperate and the zealous and works them hardest, and an initiate proves faith on the unrung, those who've never heard the Bell. Quick and light, they cut, slash and come again, and they're never alone.`,
        sign: w`a scrap of olive cloth with a little blue cross stitched on it`,
    }),
    bellBrother: Object.freeze({
        lore: w`A brother or sister of the Order of the Bell, ordained, in white over mail, helmed, the Bell's blue cross on breast and shield. They swear to the voice of Bellhaven's Great Bell, and hold that whoever won't kneel to it is unclean. They fight well together: a cut, a slash and back, a flurry, and a shield driven into whoever presses them, throwing them back.`,
        sign: w`a heater shield's edge-mark in the mud, and boot prints in step`,
    }),
    bellMaceman: Object.freeze({
        lore: w`A brother or sister of the Order of the Bell who carries a morning star in place of a sword: in white over mail, helmed, the Bell's blue cross on breast and shield. The Order says the unclean are broken, not cut. Their blows crush through armour and leave whoever they land on reeling, and their shield is driven into whoever presses them.`,
        sign: w`dents in a helm left by the roadside, and a heater shield's edge-mark in the mud`,
    }),
    bellSpearman: Object.freeze({
        lore: w`A spear-brother of the Order of the Bell, in white over mail, helmed, a kite shield on the arm and a long spear that keeps foes off. They hold the Order's gates and its stairs, and strike from further off than a sword reaches: thrust twice, jabbed twice, or driven in to lay a wound open.`,
        sign: w`the butt of a spear struck into the ground at a gate, a blue ribbon tied below the head`,
    }),
    bellArcher: Object.freeze({
        lore: w`A bowman of the Order of the Bell, in white, a flat-topped helm, a longbow and a quiver at the hip. They keep off and shoot from as far as a bow will, and their brothers keep whoever comes at them busy.`,
        sign: w`white-fletched arrows, each shaft painted with a ring of blue`,
    }),
    choirKnight: Object.freeze({
        lore: w`A knight of the Black Choir, the Order of the Bell's inner circle: those who say the Bell speaks to them. In plate under the Choir's black and its cloak, a great helm with the cross cut in it, a morning star and a heater shield. Every blow crushes, the shield throws, and no blast moves them. The brothers lower their eyes as they pass.`,
        sign: w`black thread caught on a nail, and the deep marks a morning star leaves in wood`,
    }),
    bellRider: Object.freeze({
        lore: w`A rider of the Order of the Bell, in plate under the Order's white, on a grey warhorse in steel barding. They ride the roads round Bellhaven two by two, and let travellers pass, but whoever's crossed the Order they ride down: cuts from the saddle at whoever's by the horse, and the horse spurred over whoever keeps off, its hooves throwing them.`,
        sign: w`the deep, evenly spaced prints of shod warhorses in pairs, and fresh dung on the road`,
    }),
    choirRider: Object.freeze({
        lore: w`A knight of the Black Choir on a barded warhorse, leading one of the Order of the Bell's patrols round Bellhaven, the great helm with the cross cut in it over the Choir's black. Harder than the brothers who ride with them, and no more merciful.`,
        sign: w`black thread caught on a hedge at a rider's height`,
    }),
    priorVane: Object.freeze({
        lore: w`Osric Vane was a hedge-priest of the Six until he found the old Order of the Bell's Rule in a burnt chapter house. He came to Bellhaven, empty a hundred years, unchained the Great Bell's clapper and rang it, and heard it answer. He calls himself the Voice of the Bell now, and the Order he raised up cleanses in its name. He holds the belfry under the bell in gilded plate under a halo of thorns, a head taller than any man, a war mace in his hand and the Black Choir about him. When he raises his mace over his head and drives it into the floor the Bell's voice rings out all round him and throws whoever it catches, the ground warning of it first. Worn down, he cries out to the Bell, and the Choir answers. He does not stay dead: what's in the bell keeps him, and when it tolls again he stands beneath it again, his Order sworn against whoever struck him down.`,
        sign: w`the Great Bell's toll at an hour no bell should ring, heard for miles`,
    }),
    vharzul: Object.freeze({
        lore: w`Vharzul, the first Lord of the Pit, thrown down from its throne by his brother and cast up through a thin place into the world above, the gates below barred to him. Burning between the worlds turned his fire green. He keeps to the Sundered Ring, the broken stones where he came through, and only by night, testing whoever comes for one strong enough to go down and take back his throne. Nearly twice a man's height, his wings spread, he sweeps with burning claws, flings green fire from his hands, throws whoever crowds him with a sweep of his wings and bursts green fire all round him, the ground warning of it first. Worn down, he tears the thin place open behind him, and fiends come through it. Fire harms him little, and no blast moves him.`,
        sign: w`standing stones split and scorched, and a scar of green glass in the turf between them`,
    }),
    cerberus: Object.freeze({
        lore: w`Every hell keeps a hound in its Halls of Bone: five metres of black-furred dog with three heads, chained at the way down so the dead stay down. Its three heads snap together, it lunges and lays wounds open, one head breathes fire at whoever keeps off, and now and then all three breathe at once, the ground before it burning: the ground warns of it first. No blast moves it, fire harms it little, and it sees in the dark.`,
        sign: w`a chain as thick as a man's arm, its links bitten bright, and bones gnawed to splinters`,
    }),
    ashmaw: Object.freeze({
        lore: w`A hell's hound, broken loose. When the Hollow Choir sang their gate open too wide, it came up out of the Halls of Bone after them, tore their camp apart, and went off into the wilds with its chain's last links still about its necks, its coat gone the grey of ash. It hunts the land round the hell it came from. It bites with three heads, lunges, breathes fire, leaps on whoever keeps off and breathes fire from all three heads at once, the ground warning of both first. Worn down, it throws its heads back and howls, and the dead claw their way up to it. Fire harms it little.`,
        sign: w`paw prints as wide as a shield, the grass burnt black round each, and a broken chain's links dropped along the way`,
    }),
    demonBoss: Object.freeze({
        lore: w`The Breach, a hell's first level, is where the thin place first tore open, and a demon holds it: near three metres of horned, clawed brute, its hide the red of a coal. Its cultists and the magma keep about it. It rakes, sweeps and brings its fist down overhead, knocking whoever it catches off their feet. Whoever keeps off it, it leaps on. Now and then it brings both fists down at its feet, and hellfire bursts out all round it: the ground warns of it first. No blast moves it, fire harms it little, and it sees in the dark.`,
        sign: w`claw marks scored deep in the rock, and the ground about them scorched black`,
    }),
    ashkhar: Object.freeze({
        lore: w`A demon of the Breach that came up through a thin place on the moors a hundred years ago. The Order of the Bell bound it under their shrine in chains of blessed silver, and the cold of the silver smothered its fire to frost. When the Magpies stripped the shrine's silver for coin, it woke. Its hide has gone the blue of ice, and frost follows wherever it walks. It rakes and sweeps with frozen claws, and its fist's blow chills and slows. It leaps on whoever keeps off it, and brings its fists down so that frost bursts out all round it, the ground warning of both first. Worn down, it roars, and the moor's restless dead come to it. Cold harms it little.`,
        sign: w`prints as long as a man's arm, frost rimed in each though the day is warm, and links of tarnished silver chain`,
    }),
    antClutch: Object.freeze({
        lore: w`A heap of the Ant Monster's eggs, each as big as a man's head, sealed into the walls of her brood chamber. When she is hard pressed they split, and her brood comes boiling out of them. While two or more of them stand, she takes only half the harm of any blow: break them.`,
        sign: w`waxy shell, curled and split, sticky with something clear`,
    }),
    eggSac: Object.freeze({
        lore: w`A Broodmother's egg sac, silk wound round and round a hundred eggs, hung about her cavern. When she is hard pressed they tear open, and spiderlings pour out of them. While two of them stand, she takes only half the harm of any blow: cut them down.`,
        sign: w`a torn ball of grey silk, and tiny tracks leading away from it`,
    }),
    soulJar: Object.freeze({
        lore: w`A squat urn of black stone, glowing green within, set in a sanctum by a Tomb Lord to hold the souls of those buried there. While two of them stand he takes only half the harm of any blow, and the dead rise from them to fight for him: shatter them.`,
        sign: w`shards of black stone, cold to the touch, a faint green light fading in them`,
    }),
    mythrilGolem: Object.freeze({
        lore: w`A golem of the Stone Golem's kind, smaller, its stone veined silver-blue with mythril, walking the mountains, snows and tundra far out and the caves under them. No one made it that anyone knows of: the old songs say the mountains make them, where the mythril runs thick. It swings its hammer, pounds the ground and hurls boulders at whoever keeps off. Broken, it gives up its mythril, and now and then a sapphire grown in its chest. No blast moves it, and earth harms it little.`,
        sign: w`deep footprints in the scree, glinting silver-blue where the stone's scraped`,
    }),
    adamantiteGolem: Object.freeze({
        lore: w`A golem as big as the Stone Golem, mossed over and dark green-black, of the burning lands, the badlands and the mountains furthest out, and the caves under them. Adamantite is the hardest thing there is, and so is it. It fights as the Stone Golem does, hammer, pound and boulder. A diamond is grown in the heart of one in eight or so.`,
        sign: w`a boulder torn out whole, and the rock round the hole scored dark green`,
    }),
    orichalcumColossus: Object.freeze({
        lore: w`Half as tall again as the Stone Golem, its stone shot through with red-gold orichalcum that glows like embers in its cracks, the colossus walks alone in the burning lands at their furthest, and in the River of Fire in the hells. The drowned kings' crowns were made of what it's made of. It fights as the golems do, hammer, pound and boulder. Broken, it gives up its orichalcum, and now and then the star ruby in its chest.`,
        sign: w`footprints a stride apart, the ash in each still warm`,
    }),
    gildedScarab: Object.freeze({
        lore: w`A beetle of the cat folk's wilds as long as a man, its shell gold, real gold, grown out of whatever it eats. They go about in twos to fours, bite and rear up to strike down, and their bite can carry a sickness. The cat folk say they're the sun's own, and won't hunt them; others do, for the gold.`,
        sign: w`a gleam of gold flaked off on a stone, and small round balls of dung rolled in a line`,
    }),
    ironbarkTreant: Object.freeze({
        lore: w`A treant of the orcs' wilds, its bark grey and as hard as iron, as tall again as a man. It lets no one near, slamming down its limbs and calling up roots that hold whoever they catch. An axe turns on it. Felled, its wood sinks in water and turns an axe, and the orcs' shield makers pay well for it. No blast moves it.`,
        sign: w`an axe's head snapped off and left lying among grey roots`,
    }),
    ghostwoodTreant: Object.freeze({
        lore: w`A pale treant you can almost see through, walking the dark woods and the marshes only by night, far out, and standing in the ancient temples' dark where its roots have broken the floor. Its wood is cold and whispers. It lets no one near, slamming down its limbs and calling up roots. By day there's only a pale dead tree where it stood.`,
        sign: w`a pale dead tree that wasn't there yesterday, frost on its bark`,
    }),
    sylvanAncient: Object.freeze({
        lore: w`A tree of the elves' wilds older than the elves, silver-barked and half as tall again as any treant, walking alone at the very edges of their lands. The elves leave it be, and ask whoever's hunting it to. It lets no one near, slamming down its limbs and calling up roots. Felled, its wood is as light as a reed and stronger than steel, and its sap golden and sweet. No blast moves it.`,
        sign: w`a ring of saplings in a clearing, all of one silver kind`,
    }),
    gloomweaver: Object.freeze({
        lore: w`A black widow grown half as big again and violet-black, of the dark elves' wilds at their furthest and the deepest galleries of the ants' nests. It spins between the dark trees a web whose thread catches whatever it touches, and hunts at its edges, biting and pouncing with a venom of its own, worse than any common poison. It sees in the dark.`,
        sign: w`a web as wide as a house strung between two trees, its thread violet-black`,
    }),
    moonMoth: Object.freeze({
        lore: w`A moth as big as a horse, white as the moon, out only by night over the elves' woods and the meadows at their furthest. The elves say it spins its silk of moonlight. It stings, and dives in from above to drive its sting home, venomous. Its wings shed a glittering dust, and what's spun of its silk glows.`,
        sign: w`a glittering dust on the grass, and a pale wing's scale as big as a hand`,
    }),
});
