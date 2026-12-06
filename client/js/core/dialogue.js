// Talking to people: conversations as trees of what they say and what the player can say back.
//
// A tree is nodes, each with what the person says (`say`) and the player's choices of reply
// (`choices`), each leading to another node (`next`), or ending the talk (`next: null`). A node's
// words can be one line, a few to pick from (at random, never the same twice running), or groups
// of lines for different moments ({ if, lines }: the first whose condition holds). Its choices can
// be another node's (`choices: "more"`), so a talk comes back round to what can be asked.
//
// Conditions (`if`) show a choice, or pick lines, only when they hold: whether they've met the
// player before (`met`), something they remember of the player (`flag`, `notFlag`), something
// the player knows, learnt from anyone (`knows`, `notKnows`), or `all`, `any`, `not` of others.
// Several in one hold only together. Anything else is asked of the game (`check`: gold, a quest's
// state...), and holds until the game knows better.
//
// A choice can do things (`do`: a list): `remember` or `forget` a flag (theirs about the player),
// `learn` something (the player's, known to everyone's conversations after). Anything else is
// something done in the world, handed to the game (`onEffect`): buying (`buy`, `price`), paying
// (`pay`), renting a room (`rent`), a quest moving on (`quest`, `step`), hiring (`hire`)... The
// game decides what each does; for now none changes the world, and the talk just goes on.
//
// Words are filled in: {player} (the player's name), {name} (the speaker's given name),
// {fullName}, {title}, {place} (where they are: the tavern's name), and any of the folk by their
// part ({madam}, {barkeep}, {greybeard}..., and {keeper}, whoever keeps the rooms upstairs, the
// madam if no one else: their given names). What's upstairs, if anything (`upstairs`: true,
// false, or which: "bordello", "mixed", "inn"), is asked of the game.
//
// What fills a place has one form, whoever fills it (app/game.js #officialOf, #soldierWords and
// the rest), so a line can be said in another language whatever it's filled with:
//  - a people, {holder}, {oppressor}, {peace1}..., {war1}...: with its article, small, "the
//    orcs" (the page's "the {0}##a people"): a language's article is that key's, never the
//    line's. ({oppressor} with no one over them is "no one": no line shows it then.)
//  - {foes}: peoples so, listed ("the orcs and the elves"), or "no one, for now": a line has to
//    read with either, so it's best ended on it.
//  - {age}: the war's age as it's named, set small, its article its own: "an uneasy peace",
//    "war", "conquest".
//  - a name as it is, no article: {town}, {march1}..., {player}, {name}, {ruler} (a title and a
//    name), {rank} (a rank's title, capital, "Freeholder"), {byname}, {patronTitle}.
//  - a small noun phrase, what a verb takes: {reward}, {reward1}... ("30 gold and 15
//    standing"), {newsCount} ("three pieces of news"), {special}, {foe} ("giant rat").
//  - a small clause that can stand as a sentence: {unrest} ("the people are 40% of the way to
//    rising").
//  - whole sentences, capital and stop their own: {offer}, {offer1}..., {standingNext},
//    {traits}, {trustWords}, {fullWhy}, {news}, {hearsay}, {rumour1}..., {rankNote}.
//  - numbers: {level}, {kills}, {wounds}, {price}... (no line has a form for one alone).
//
// Everyone of a role (roles.js) talks as the role's tree (TREES) says, unless they have their own
// (OWN_TREES, by id). Pure data and a little bookkeeping, no DOM.

import { CRAFTERS } from "./recipes.js";
import { Variety } from "./variety.js";
import { filled, w } from "./words.js";

/** Where the talking's done, for {place}. */
export const PLACE = "Wenches and Ale";

// Ending a talk
const FAREWELL = { say: w`Farewell.`, next: null };

/**
 * What's asked of a crafter (core/recipes.js CRAFTERS: the smith, the specialists who make, the
 * masters and the four new) for what they'd make: its `commission` effect names the crafter (a
 * CRAFTERS id), and the talk ends on it as it does on buying. The game opens the keeper's shop on
 * its Craft tab (app/game.js: `shopWanted.tab`, "craft").
 */
export const commissionOf = (shop) => ({ say: w`What can you make?`, next: null, do: [{ commission: shop }] });

/**
 * How many of a player's hired adventurers mending at the guild a receptionist names, to choose
 * which to send for or let go ({mender0} and on: the game's words). More than can be led.
 */
export const MENDERS_LISTED = 8;

// What a receptionist says of each notice on the board, read in full ({offer1}, {reward1} and
// on: the game's words). Each written out whole, as the board's choices are: a line as it's
// written is what a language says it by (core/words.js).
const NOTICE_LINES = Object.freeze({
    1: [w`{offer1} It pays {reward1}.`, w`{offer1} {reward1}, when it's done. Don't die!`],
    2: [w`{offer2} It pays {reward2}.`, w`{offer2} {reward2}, when it's done. Don't die!`],
    3: [w`{offer3} It pays {reward3}.`, w`{offer3} {reward3}, when it's done. Don't die!`],
    4: [w`{offer4} It pays {reward4}.`, w`{offer4} {reward4}, when it's done. Don't die!`],
});

/**
 * A specialist's, a crafter's or a master's shopkeeper's talk (docs/WAR.md *Shops*): greeted
 * (`first`, the first time; `again`, after), their wares to buy (`shop`: their shop's kind), what
 * they'd make, a crafter's (commissionOf), today's special asked after ({special} and
 * {specialPrice}, or that it's gone: `{ special }` in a condition), and one thing to ask them about
 * (`ask`, and what they say: `answer`).
 */
function keeperTree({ shop, first, again, ask, answer, special, gone }) {
    const buy = { say: w`Show me what you have for sale.`, next: null, do: [{ shop }] };

    return {
        start: "greet",
        nodes: {
            greet: { say: [{ if: { met: false }, lines: first }, { lines: again }], choices: "more" },
            more: {
                say: [w`What else?`, w`Anything more?`, w`Ask away.`],
                choices: [buy, ...(CRAFTERS[shop] ? [commissionOf(shop)] : []), { say: w`What's today's special?`, next: "special" }, { say: ask, next: "ask" }, FAREWELL],
            },
            special: {
                say: [{ if: { special: true }, lines: special }, { lines: gone }],
                choices: [{ if: { special: true }, say: w`Let me see it.`, next: null, do: [{ shop }] }, { say: w`Something else.`, next: "more" }, FAREWELL],
            },
            ask: { say: answer, choices: [{ say: w`I see.`, next: "more" }, FAREWELL] },
        },
    };
}

/**
 * Whether what's upstairs in a tavern (`upstairs`: "bordello", "mixed", "inn", or null for no
 * floor above) is as a condition wants (`want`: true for anything, false for nothing, or which).
 */
export function upstairsIs(want, upstairs) {
    return typeof want === "boolean" ? Boolean(upstairs) === want : upstairs === want;
}

/** Each role's conversation, by role (roles.js). */
export const TREES = Object.freeze({
    barkeep: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    {
                        if: { met: false },
                        lines: [
                            w`Welcome to {place}, stranger. {name}'s the name; I keep the bar. What'll it be?`,
                            w`Wipe your boots, traveller, the floor's only just been swept. I'm {name}. What can I get you?`,
                        ],
                    },
                    { lines: [w`{player}! Back again. The usual?`, w`Ah, {player}. Still in one piece, I see. What'll it be?`, w`Good to see you, {player}. Thirsty?`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`Anything else?`, w`What else can I do for you?`, w`Something else?`],
                choices: [
                    { say: w`What have you got for sale?`, next: null, do: [{ shop: "tavern" }] },
                    { say: w`An ale, if you please. (2 gold)`, next: "ale", do: [{ buy: "ale", price: 2 }] },
                    { say: w`Heard any news?`, next: "news" },
                    { if: { rumour: true }, say: w`What's the word on the war?`, next: "war" },
                    { if: { hell: true }, say: w`Anything strange out in the wilds?`, next: "cult", do: [{ heard: "hell" }] },
                    { if: { notFlag: "askedPlace" }, say: w`Tell me about this place.`, next: "place", do: [{ remember: "askedPlace" }] },
                    { if: { upstairs: true }, say: w`I'm after a bed for the night.`, next: "room", do: [{ learn: "sentByBarkeep" }] },
                    FAREWELL,
                ],
            },
            war: {
                say: ["{rumour1}", w`Word from the road: {rumour2}`, w`You'll have heard? {rumour3}`, "{rumourRuler}", w`A carter swore to it: {rumour1}`],
                choices: [
                    { say: w`What else is being said?`, next: "war" },
                    { say: w`Thanks for that.`, next: "more" },
                ],
            },
            // (The nearest hell's cult, as it's heard here: core/cultword.js)
            cult: {
                say: [w`Strange? {hellRumour}`, w`{hellRumour} I don't ask, and I'd not go looking.`, w`Keep your voice down. {hellRumour}`],
                choices: [{ say: w`I'll keep that in mind.`, next: "more" }],
            },
            ale: {
                say: [
                    w`There you are. Brewed out back, so mind what you say about the taste.`,
                    w`One ale, foaming. Best in town, and the only one in town, so there's no arguing.`,
                    w`Here. Drink it before it gets ideas.`,
                ],
                choices: "more",
            },
            news: {
                say: [
                    w`There's an orc prowling the fields north-west of town. Came down from the hills after the harvest, they say.`,
                    w`A merchant came through asking after the old ruins east of here. Paid in foreign coin, too, which is always a bad sign.`,
                    w`{greybeard} swears the well in the square whispers at night. Mind you, he swears a lot of things after his fourth.`,
                    w`The miller's put his prices up again. Bread's dearer than ale now, and that's not natural.`,
                ],
                choices: [
                    { if: { notKnows: "orc" }, say: w`An orc, you say?`, next: "orc", do: [{ learn: "orc" }] },
                    { say: w`Anything else going on?`, next: "news" },
                    { say: w`Thanks for that.`, next: "more" },
                ],
            },
            orc: {
                say: w`Big brute, with a cleaver the size of a door. Took two of {farmer}'s sheep last week. Kill it, and your drinks are on the house for a month.`,
                choices: [
                    { say: w`Consider it done.`, next: "more", do: [{ quest: "orc", step: "accepted" }] },
                    { say: w`I'll think about it.`, next: "more" },
                ],
            },
            place: {
                say: [
                    { if: { upstairs: "bordello" }, lines: [w`This is {place}: ale down here, and other comforts up the stairs. For those you'll want {madam}. Tell her I sent you.`] },
                    { if: { upstairs: true }, lines: [w`This is {place}: ale down here, and clean beds up the stairs. {keeper} keeps the rooms. Tell them I sent you.`] },
                    { lines: [w`This is {place}: ale, a fire, a bench to sit on, and no questions asked. What more does anyone need?`] },
                ],
                choices: "more",
            },
            room: {
                say: [
                    { if: { upstairs: "bordello" }, lines: [w`Beds are {madam}'s business, upstairs. Tell her {name} sent you and she'll not charge you double.`] },
                    { lines: [w`Rooms are upstairs, and {keeper}'s the one to ask. Tell them {name} sent you.`] },
                ],
                choices: "more",
            },
        },
    },

    barmaid: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    {
                        if: { met: false },
                        lines: [
                            w`Hello, love! I'm {name}. You look like you could use a drink, and a sit down.`,
                            w`Mind the tray! Oh, hello there. {name}, at your service. What can I bring you?`,
                        ],
                    },
                    { lines: [w`{player}! Sit anywhere you like, I'll be round.`, w`Back for more, are you? Can't keep away.`, w`There's my favourite customer. Don't tell the others.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`Anything else, love?`, w`What else?`, w`Something more?`],
                choices: [
                    { say: w`Something to eat? (4 gold)`, next: "food", do: [{ buy: "stew", price: 4 }] },
                    { say: w`How's the work?`, next: "work" },
                    { if: { rumour: true }, say: w`What's the word on the war?`, next: "war" },
                    { if: { notFlag: "tipped" }, say: w`Here, for your trouble. (1 gold)`, next: "tip", do: [{ pay: 1 }, { remember: "tipped" }] },
                    { if: { flag: "tipped" }, say: w`Another coin for your trouble. (1 gold)`, next: "tipAgain", do: [{ pay: 1 }] },
                    FAREWELL,
                ],
            },
            war: {
                say: [w`You hear everything, carrying trays. {rumour1}`, w`The soldiers were saying: {rumour2}`, w`{rumour3} That's what they're all on about.`, "{rumourRuler}"],
                choices: [
                    { say: w`What else is being said?`, next: "war" },
                    { say: w`Thanks for that.`, next: "more" },
                ],
            },
            food: {
                say: [
                    w`Stew's rabbit today. Or it was rabbit this morning. Best not ask.`,
                    w`There's bread, cheese and a bit of the boar, if {barkeep}'s not looking.`,
                ],
                choices: "more",
            },
            work: {
                say: [
                    w`Run off my feet! {barkeep} counts every drop, and that lot by the hearth never tip.`,
                    w`Oh, it's all right. The fire's warm and the company's mostly harmless.`,
                ],
                choices: [
                    { say: w`Tell me about the regulars.`, next: "regulars" },
                    { say: w`Sounds hard.`, next: "more" },
                ],
            },
            regulars: {
                say: [
                    w`That's {drinker}. Drinks like a fish and sings like a crow, usually at the same time.`,
                    w`{alewife} brewed for the whole town before {barkeep} came. She's never forgiven him.`,
                    w`{farmer}'s in every night since the orc took his sheep. Drowning his sorrows, he says. They're very good swimmers, his sorrows.`,
                    w`Old {greybeard}? Fought in some war or other. Ask him about it, and bring a pillow.`,
                ],
                choices: [
                    { say: w`And the others?`, next: "regulars" },
                    { say: w`I see.`, next: "more" },
                ],
            },
            tip: { say: w`Ooh, generous! Your tankard'll never be empty while I'm about, see if it is.`, choices: "more" },
            tipAgain: { say: w`Again? You'll spoil me, {player}!`, choices: "more" },
        },
    },

    patron: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    {
                        if: { met: false },
                        lines: [
                            w`Eh? Oh, hello. I'm {name}. Pull up a bench, if you can find one.`,
                            w`You're not from round here, I can tell. It's the boots. {name}, pleased to meet you.`,
                            w`Shh, I'm drinking. ...Oh, all right. {name}. What is it?`,
                        ],
                    },
                    { lines: [w`{player}! Sit, sit.`, w`You again! Good. Buy me a drink.`, w`Ah, {player}. Pull up a bench.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What else?`, w`Go on, then.`, w`Anything else? I'm very busy. Drinking.`],
                choices: [
                    { say: w`Buy you a drink? (2 gold)`, next: "drink", do: [{ buy: "ale", price: 2, for: "them" }, { remember: "boughtDrink" }] },
                    { say: w`What's the news?`, next: "news" },
                    { if: { rumour: true }, say: w`What's the word on the war?`, next: "war" },
                    { if: { hell: true }, say: w`Seen anything odd out there?`, next: "cult", do: [{ heard: "hell" }] },
                    { say: w`Seen the orc about?`, next: "orc", do: [{ learn: "orc" }] },
                    FAREWELL,
                ],
            },
            war: {
                say: [w`Well, since you ask. {rumour1}`, w`Heard it from a soldier, so it must be true: {rumour2}`, w`{rumour3} Or so they say.`, w`{rumourRuler} Makes you think.`, w`Keep this to yourself. {rumour1}`],
                choices: [
                    { say: w`What else is being said?`, next: "war" },
                    { say: w`Thanks for that.`, next: "more" },
                ],
            },
            // (The nearest hell's cult, as it's heard here, by one who's had a few: core/cultword.js)
            cult: {
                say: [w`Odd? I'll tell you odd. {hellRumour}`, w`{hellRumour} ...Not that anyone listens to me.`, w`Shh. {hellRumour} Don't tell them I told you.`],
                choices: [{ say: w`I'll keep that in mind.`, next: "more" }],
            },
            drink: { say: [w`Now there's a friend! Your health!`, w`Bless you. Bless your boots, even.`], choices: "more" },
            news: {
                say: [
                    {
                        if: { upstairs: "bordello" },
                        lines: [
                            w`{barkeep} waters the ale on market days. Don't tell him I said so.`,
                            w`They say {madam} upstairs was a lady once. A real one, with a castle and everything.`,
                            w`My cousin saw lights in the old mill at night. Ghosts, or smugglers. Either way, I'm not going.`,
                            w`There's a blacksmith by the square who'll put an edge on anything, if you can stand his singing.`,
                        ],
                    },
                    {
                        lines: [
                            w`{barkeep} waters the ale on market days. Don't tell him I said so.`,
                            w`My cousin saw lights in the old mill at night. Ghosts, or smugglers. Either way, I'm not going.`,
                            w`There's a blacksmith by the square who'll put an edge on anything, if you can stand his singing.`,
                            w`The guild's put up a notice for wolves again. There's always wolves.`,
                        ],
                    },
                ],
                choices: [
                    { say: w`Go on.`, next: "news" },
                    { say: w`Fascinating.`, next: "more" },
                ],
            },
            orc: {
                say: [
                    w`Came out of the woods by the north-west road. Took three sheep and a cart. Keep off the fields at dusk, if you've any sense.`,
                    w`Seen it? I've smelled it. Keep to the streets, friend.`,
                ],
                choices: "more",
            },
        },
    },

    madam: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false, knows: "sentByBarkeep" }, lines: [w`{barkeep} sent you, did he? Then you'll be no trouble. I'm {name}, and this is my house.`] },
                    { if: { met: false }, lines: [w`Well, now. A new face at my counter. I'm {name}, and this is my house. What brings you upstairs, darling?`] },
                    { lines: [w`{player}, darling. Back so soon?`, w`Ah, {player}. I wondered when we'd see you again.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What else can I do for you, darling?`, w`Anything else?`, w`Well?`],
                choices: [
                    { say: w`A room for the night. (10 gold)`, next: "room", do: [{ rent: "room", price: 10 }] },
                    { say: w`What sort of house is this?`, next: "house" },
                    { say: w`What do your ladies offer?`, next: "ladies" },
                    { say: w`Just looking.`, next: "looking" },
                    FAREWELL,
                ],
            },
            room: {
                say: w`The end room's yours. Clean sheets, a lock on the door, and breakfast if you're up before noon.`,
                choices: [{ say: w`Thank you.`, next: "more" }, FAREWELL],
            },
            house: {
                say: w`The respectable sort, darling. Warm rooms, good company and better discretion. Mostly the discretion.`,
                choices: [{ say: w`I see.`, next: "more" }, FAREWELL],
            },
            // (What a courtesan's company does for a caller: hinted at, host.js COMPANY)
            ladies: {
                say: [
                    w`Company, darling, the best this side of the river. Twenty gold, and you'll go down my stairs with a spring in your step: my regulars swear they get their wind back twice as fast for an hour after. Pick a door; any of my girls will see to you.`,
                    w`A warm fire, a warm bed and warmer company. Ask the soldiers who come up here before a long march: an hour with one of my girls, and they say they could run to the next town and not stop for breath.`,
                ],
                choices: [
                    { say: w`Is it safe?`, next: "safe" },
                    { say: w`I'll think about it.`, next: "more" },
                    FAREWELL,
                ],
            },
            safe: {
                say: w`I keep a clean house, darling. Mostly. And if a caller should go home with more than they came for, the adventurers' guild sells a draught for that.`,
                choices: "more",
            },
            looking: {
                say: w`Looking's free, darling. Everything else has a price.`,
                choices: [{ say: w`Fair enough.`, next: "more" }, FAREWELL],
            },
        },
    },
    // Whoever keeps the rooms upstairs at an inn: brisk and kindly
    innkeeper: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    {
                        if: { met: false, knows: "sentByBarkeep" },
                        lines: [w`{barkeep} sent you up? Then you're welcome. I'm {name}; I keep the rooms at {place}. Clean sheets, a lock on every door, and no questions.`],
                    },
                    {
                        if: { met: false },
                        lines: [w`Evening. I'm {name}; I keep the rooms at {place}. Clean sheets, a lock on every door, and no questions.`, w`A room? You've come to the right door. {name}, at your service.`],
                    },
                    { lines: [w`Back again, {player}? Your old room's free.`, w`{player}. A bed, or just a chat?`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`Anything else?`, w`What can I do for you?`, w`Yes?`],
                choices: [
                    { say: w`What have you got for sale?`, next: null, do: [{ shop: "tavern" }] },
                    { say: w`A room for the night. (8 gold)`, next: "room", do: [{ rent: "room", price: 8 }] },
                    { if: { upstairs: "mixed" }, say: w`And the ladies down the hall?`, next: "ladies" },
                    { say: w`Who stays here?`, next: "guests" },
                    { if: { rumour: true }, say: w`What's the word on the war?`, next: "war" },
                    FAREWELL,
                ],
            },
            war: {
                say: [w`The guests bring it in with the mud on their boots. {rumour1}`, w`A merchant stayed last night. {rumour2}`, w`{rumour3} Bad for trade, all of it.`, "{rumourRuler}"],
                choices: [
                    { say: w`What else is being said?`, next: "war" },
                    { say: w`Thanks for that.`, next: "more" },
                ],
            },
            room: {
                say: [w`The room at the end on the left. Breakfast's at dawn and not a moment after.`, w`Here's your key. Mind the third stair; it talks.`],
                choices: "more",
            },
            ladies: {
                say: w`They pay for their rooms like anyone, and what they do in them is their business. Be polite, or be gone.`,
                choices: "more",
            },
            guests: {
                say: [
                    w`Drovers, mostly, and a merchant now and then. And adventurers, lately, since the guild's been busy.`,
                    w`Whoever pays. A knight stayed here once. He snored like a bear and tipped like a king.`,
                ],
                choices: [{ say: w`Sounds lively.`, next: "more" }, FAREWELL],
            },
        },
    },
    // The smith: gruff, proud of the work, fond of the apprentice underneath it
    smith: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Mind the sparks. {name}; I'm the smith. What d'you need?`, w`Hah! Stand back from the forge, friend. {name}'s the name. Blades, shoes, hinges: if it's iron, I'll make it.`] },
                    { lines: [w`{player}. Blade holding up?`, w`Back again, {player}? Let's see what you've done to that edge.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What else?`, w`Speak up, the fire's loud.`, w`Anything more?`],
                choices: [
                    { say: w`Show me what you have for sale.`, next: null, do: [{ shop: "smith" }] },
                    commissionOf("smith"),
                    { say: w`Could you put an edge on my blade? (3 gold)`, next: "sharpen", do: [{ buy: "sharpening", price: 3 }] },
                    { say: w`What are you working on?`, next: "work" },
                    { if: { notFlag: "askedApprentice" }, say: w`Who's that at the bellows?`, next: "apprentice", do: [{ remember: "askedApprentice" }] },
                    FAREWELL,
                ],
            },
            sharpen: { say: [w`There. You could shave a cat with that. Don't.`, w`Good steel, that. Treat it better and it'll outlive you.`], choices: "more" },
            work: {
                say: [w`Ploughshares for the farms up the road. Not glorious, but folk have to eat.`, w`A gate for the temple. Dunmar's own work, if I say so myself, and I do.`, w`Horseshoes. Always horseshoes. The drovers go through them like bread.`],
                choices: [{ say: w`Honest work.`, next: "more" }, FAREWELL],
            },
            apprentice: { say: w`That's {apprentice}. Two years with me and still pumps like they're milking a goat. Good heart, though. Don't tell them I said so.`, choices: "more" },
        },
    },
    // The smith's apprentice: eager, a little overawed, full of plans
    apprentice: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Oh! Hello. I'm {name}. I'm the apprentice. Well, one day I'll be the smith, but for now I'm the apprentice.`, w`Can't stop, sorry, the fire drops if I do. I'm {name}.`] },
                    { lines: [w`Hello again! I'm still pumping.`, w`Ask {smith}, not me. I only know about bellows.`] },
                ],
                choices: [
                    { say: w`How long have you been at it?`, next: "long" },
                    { say: w`Carry on.`, next: null },
                ],
            },
            long: {
                say: w`Two years. Two more and I swear my oath to Dunmar, and then I'm a journeyman, and then I go to the city and make swords for knights. That's the plan.`,
                choices: [{ say: w`Good luck with it.`, next: null }],
            },
        },
    },
    // A castle's smith, at the forge in its undercroft: the garrison's mail and the lord's horses
    // keep them busy, and they'll say so
    castleSmith: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Mind the sparks. {name}; I keep {place}'s forge. What d'you need?`, w`Hah! Stand clear of the coals, friend. {name}'s the name. If the garrison wears it or swings it, I made it or mended it.`] },
                    { lines: [w`{player}. Blade holding up?`, w`Back down here, {player}? Let's see what you've done to that edge.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What else?`, w`Speak up, the fire's loud.`, w`Anything more?`],
                choices: [
                    { say: w`Show me what you have for sale.`, next: null, do: [{ shop: "smith" }] },
                    commissionOf("smith"),
                    { say: w`Could you put an edge on my blade? (3 gold)`, next: "sharpen", do: [{ buy: "sharpening", price: 3 }] },
                    { say: w`What are you working on?`, next: "work" },
                    { if: { notFlag: "askedApprentice" }, say: w`Who's that at the bellows?`, next: "apprentice", do: [{ remember: "askedApprentice" }] },
                    FAREWELL,
                ],
            },
            sharpen: { say: [w`There. You could shave with that. Don't.`, w`Good steel, that. Treat it better and it'll outlive you.`], choices: "more" },
            work: {
                say: [
                    w`Mail for the garrison. Rings, rings and more rings: they split them on the practice yard faster than I close them.`,
                    w`Shoes for the stables. The lord's horses go through iron like a drover's.`,
                    w`Hinges for the postern gate. Not glorious, but a gate that sticks is a gate that kills you.`,
                ],
                choices: [{ say: w`Honest work.`, next: "more" }, FAREWELL],
            },
            apprentice: { say: w`That's {apprentice}. Keeps the fire up, mostly. Ask the quartermaster for anything fancy; I make, they keep.`, choices: "more" },
        },
    },
    // A castle's quartermaster, keeping its armoury in the undercroft: an old soldier, blunt, who
    // knows the worth of good steel and won't hear it haggled cheap
    quartermaster: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`You've found the armoury. {name}, quartermaster. What's issued to the garrison is the garrison's; what's on the racks behind me is for sale.`, w`Stop there. {name}, quartermaster of {place}. You want steel? You've come to the right cellar.`] },
                    { lines: [w`{player}. Still in one piece, I see. Something on the racks for you?`, w`Back, {player}? Mind the counter. What'll it be?`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What else?`, w`Well?`, w`Anything more?`],
                choices: [
                    { say: w`Show me what's on the racks.`, next: null, do: [{ shop: "armoury" }] },
                    { say: w`Where does it all come from?`, next: "makers" },
                    { if: { notFlag: "askedLegendary" }, say: w`Is any of it really the best there is?`, next: "best", do: [{ remember: "askedLegendary" }] },
                    FAREWELL,
                ],
            },
            makers: {
                say: [
                    w`Most of it from the forge behind you. The best of it from the old masters, paid for in blood or gold, and the treasury prefers gold.`,
                    w`From the forge, from the towns, and now and then off a dead lord's back. Steel doesn't care who wore it last.`,
                ],
                choices: [{ say: w`I see.`, next: "more" }, FAREWELL],
            },
            best: {
                say: w`There's a blade or a coat on these racks you'll find nowhere else this side of the war, and you'll pay for it like it. A {town} smith couldn't make it in a lifetime.`,
                choices: "more",
            },
        },
    },
    // A people's watchtower's quartermaster, by the guardroom's racks: what the garrison doesn't
    // need it sells, and it doesn't pretend it's more than it is
    watchQuartermaster: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Quartermaster. {name}. If you're buying, the racks are behind me; if you're not, the stairs are behind you.`, w`{name}, quartermaster of the watch. We've steel to spare, a little. Plain stuff, but it holds an edge.`] },
                    { lines: [w`{player}. Back for more?`, w`Ah, {player}. The racks haven't changed much.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`Well?`, w`What else?`],
                choices: [
                    { say: w`Show me what's on the racks.`, next: null, do: [{ shop: "watch" }] },
                    { say: w`Anything better than this?`, next: "better" },
                    FAREWELL,
                ],
            },
            better: {
                say: w`Better? Go to a castle and ask its quartermaster, and bring a fat purse. This is a watchtower. We keep watch.`,
                choices: [{ say: w`Fair enough.`, next: "more" }, FAREWELL],
            },
        },
    },
    // An abbey's herbalist (or a sun temple's or a ziggurat's), a brother or sister of its order:
    // gentle, practical, fond of their garden
    herbalist: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Peace be with you. I'm {name}; I keep the garden here and the stillroom. You look as if you could use something from either.`, w`Welcome. {name}, herbalist. The brothers and sisters pray; I brew. Both help, I'm told.`] },
                    { lines: [w`{player}. Bruised again?`, w`Back, {player}? The draughts are fresh.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What do you need?`, w`Anything more?`],
                choices: [
                    { say: w`What do you sell?`, next: null, do: [{ shop: "abbey" }] },
                    { say: w`What grows in your garden?`, next: "garden" },
                    FAREWELL,
                ],
            },
            garden: {
                say: [
                    w`Feverfew, comfrey, bitterroot for the marsh fever, and a rose the elders won't let me cut. The draughts are mostly the comfrey.`,
                    w`Whatever the deer leave. And a little nightshade, for the rats, kept well away from the rest.`,
                ],
                choices: [{ say: w`Thank you.`, next: "more" }, FAREWELL],
            },
        },
    },
    // A castle's arcanist, among their jars in the undercroft: learned, dry, a little vain of it
    arcanist: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Careful. That jar is older than you are, and less forgiving. I'm {name}; I serve {place} in matters arcane. And I sell.`, w`Ah. A visitor who isn't the quartermaster. {name}, arcanist. Wands, draughts, a ring or two: what's your need?`] },
                    { lines: [w`{player}. Back for more of what keeps you breathing?`, w`Ah, {player}. Something for the wand hand, or for the wounds?`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What else?`, w`Ask, then.`, w`Anything more?`],
                choices: [
                    { say: w`What have you for sale?`, next: null, do: [{ shop: "arcane" }] },
                    { say: w`What are you brewing?`, next: "brewing" },
                    { say: w`Do you sell tomes?`, next: "tomes" },
                    FAREWELL,
                ],
            },
            brewing: {
                say: [
                    w`Healing draughts, mostly. The garrison bleeds, I mend. It's dull, and it pays.`,
                    w`A cure for the marsh fever. Two parts bitterroot, one part patience. I'm out of patience.`,
                    w`Something I'd rather not name in case it hears me. Don't touch the green one.`,
                ],
                choices: [{ say: w`I'll leave you to it.`, next: "more" }, FAREWELL],
            },
            tomes: {
                say: w`Tomes? Go to the adventurers' guild for those; they pay the libraries. What I sell you can use the day you buy it.`,
                choices: "more",
            },
        },
    },
    // The specialists' shopkeepers (docs/WAR.md *Shops*): a swordsmith, proud of their steel
    swordsmith: keeperTree({
        shop: "swordsmith",
        first: [w`Mind your elbows: everything in here's sharp. {name}. I make blades, and only blades.`, w`Looking for steel? {name}'s the name, and blades are the trade. Have a look along the racks.`],
        again: [w`{player}. That edge of yours still keen?`, w`Back for steel, {player}? There's new on the racks today.`],
        ask: w`What makes a good blade?`,
        answer: [w`Folding, quenching, and a smith who won't sell what isn't ready. The blacksmith down the street makes horseshoes too. I don't.`, w`Balance first, edge second, looks last. Pick one up: if it wants to move, it's good.`],
        special: [w`Today's the one on the wall behind me: {special}. {specialPrice} gold, and it won't be there tomorrow.`, w`{special}. Took me a month. {specialPrice} gold, and I'd ask more if I didn't want it gone to a fighter.`],
        gone: [w`Sold this morning, to someone with a heavier purse than yours, I'd wager. Come back tomorrow.`, w`Gone already. There'll be another tomorrow: there always is.`],
    }),
    // An armorer: practical, measuring everyone who comes in by eye
    armorer: keeperTree({
        shop: "armorer",
        first: [w`Stand still a moment. Hm. Broad in the shoulder, short in the arm. {name}, armorer. What are you after?`, w`Mail, plate, a good shield: {name} has it. Let's see what fits.`],
        again: [w`{player}. Took a knock or two since, by the look of you.`, w`Back again, {player}? Let's see what needs mending.`],
        ask: w`Mail or plate?`,
        answer: [w`Mail if you'd rather run, plate if you'd rather not have to. Either beats a shirt.`, w`Depends what's hitting you. Arrows, plate. Claws, mail. Spells, neither: try the scriptorium.`],
        special: [w`The one on the stand by the counter: {special}. {specialPrice} gold. Fits like it was made for you, near enough.`, w`Today it's {special}: {specialPrice} gold, and I'll fit it myself.`],
        gone: [w`Gone already. A knight came in with a full purse and an empty back. Tomorrow.`, w`Sold. I'll have something finer on the stand by tomorrow.`],
    }),
    // An occult scriptorium's scribe: soft-spoken, ink to the elbows, a little uncanny
    scriptorium: keeperTree({
        shop: "scriptorium",
        first: [w`Quietly, please: some of the books are sleeping. I'm {name}. Tomes, scrolls, a charm or two. What do you seek?`, w`Ah. Someone who reads. Or wishes to. {name}, scribe of this house. Welcome.`],
        again: [w`{player}. The ink's still wet on today's scrolls.`, w`You've come back, {player}. They always do.`],
        ask: w`What's a spell scroll?`,
        answer: [w`A spell written out by someone who knows it, folded up and waiting. Read it, and it's cast, once. You needn't know it yourself.`, w`Every word of a spell, in order, inked by a careful hand. Read it aloud and it does the rest. Then it's only paper.`],
        special: [w`Today: {special}. {specialPrice} gold. It came to us, as such things do; it won't stay long.`, w`Behind the counter, under the cloth: {special}. {specialPrice} gold, for whoever it chooses.`],
        gone: [w`It's found its reader already. Tomorrow there'll be another.`, w`Gone, I'm afraid. Come back tomorrow; I'll have copied something worth your while.`],
    }),
    // An alchemist: brisk, a little singed, forever mid-experiment
    alchemist: keeperTree({
        shop: "alchemist",
        first: [w`Don't touch the green ones. Or the blue. Actually, don't touch anything. {name}, alchemist. What ails you?`, w`Ah, a customer! {name}. Draughts, elixirs, oils for your blade: if it's in a bottle, I made it.`],
        again: [w`{player}! Still alive, I see. My draughts work, then.`, w`Back for more, {player}? I've a new batch cooling.`],
        ask: w`What's an oil for?`,
        answer: [w`Rub it on your blade, or your arrowheads. For a while after, what you hit might burn, or freeze, or sicken. One at a time, mind.`, w`It clings to steel and bites whatever it's put into. Fire oil burns, frost oil slows, venom oil poisons. Don't lick your sword.`],
        special: [w`Today's special, cooling on the back shelf: {special}. {specialPrice} gold. I'll not make another for a while.`, w`{special}. Took me three tries and an eyebrow. {specialPrice} gold.`],
        gone: [w`Sold already. Someone wanted it more than you. Tomorrow I'll brew something else.`, w`Gone! Come back tomorrow. Bring gold.`],
    }),
    // The crafters (docs/CRAFTING.md *The crafters*): a bowyer, patient, fond of their woods
    bowyer: keeperTree({
        shop: "bowyer",
        first: [w`Mind the staves, they're seasoning. {name}, bowyer. Bows, staves, quivers: if it bends and doesn't break, it's mine.`, w`Come in, come in. {name}. Yew in the racks, ash on the bench, and a bow for every arm. What draws you?`],
        again: [w`{player}. How's your string holding?`, w`Back again, {player}? I've a stave just come right that you should feel.`],
        ask: w`What makes a good bow?`,
        answer: [w`The wood, first: sapwood for the back, heartwood for the belly, as the yew grows it. Then years of patience. Then a good string.`, w`A stave that's been let season and not hurried. Hurry a bow and it'll take its revenge on your fingers.`],
        special: [w`Hanging behind me: {special}. {specialPrice} gold. I'll not have wood like that again this year.`, w`{special}. {specialPrice} gold. Seasoned three winters, and worth every one of them.`],
        gone: [w`Gone at first light, to a hunter who knew what they had. Tomorrow.`, w`Sold already. Come back tomorrow; there's another seasoning.`],
    }),
    // A leatherworker: blunt, smelling of tan and oak bark, proud of a stitch
    leatherworker: keeperTree({
        shop: "leatherworker",
        first: [w`Don't mind the smell; that's the tan pit out back. {name}, leatherworker. Boots, jerkins, belts, bracers. What's falling apart on you?`, w`{name}. Hides in, leather out, and it'll outlast you if you oil it. Have a look.`],
        again: [w`{player}. Those boots of mine still keeping the wet out?`, w`Back, {player}? Let's see what you've worn through.`],
        ask: w`Why leather, and not mail?`,
        answer: [w`It's quiet, it's light, and it doesn't rust. Boiled and shaped, it'll turn a blade near as well as iron, and you can still run in it.`, w`A man in mail hears every step he takes. A man in my leather hears everyone else's.`],
        special: [w`On the stand there: {special}. {specialPrice} gold. Every stitch by hand, and every one of them tight.`, w`{special}. Best hide I've had in a twelvemonth. {specialPrice} gold.`],
        gone: [w`Sold this morning. A courier, and they'll be running in it now. Tomorrow.`, w`Gone already. There's more on the frames; come back tomorrow.`],
    }),
    // A tailor: quick, particular, a tape about the neck and pins in the mouth
    tailor: keeperTree({
        shop: "tailor",
        first: [w`Oh, look at that hem. No, no, come in. {name}, tailor. Cloaks, gambesons, a good hat; whatever you're wearing, I'd have cut it better.`, w`Welcome! {name}. Wool, linen, silk from the south. Stand straight; I'm measuring you whether you like it or not.`],
        again: [w`{player}! Still in that cloak? We can do better.`, w`Back again, {player}? I've a bolt in you'd look well in.`],
        ask: w`What's a gambeson?`,
        answer: [w`Linen quilted over layers of wool, as many as you can bear. It turns a cut, and it's warm on watch. Knights wear one under their mail.`, w`Cloth that fights back. Twenty layers, stitched through, and a blade bites the first and gives up by the tenth.`],
        special: [w`On the dummy by the window: {special}. {specialPrice} gold, and I'll take it in for you myself.`, w`{special}. {specialPrice} gold. There's not another cut like it this side of the mountains.`],
        gone: [w`Gone! A lady from the hall had it off the dummy before I'd finished the buttons. Tomorrow.`, w`Sold, I'm afraid. I'll have another finished by tomorrow.`],
    }),
    // A jeweller: soft-spoken, a loupe in one eye, watching every hand near the cases
    jeweller: keeperTree({
        shop: "jeweller",
        first: [w`Hands where I can see them, if you please. Thank you. {name}, jeweller. Rings, amulets, a stone set as you like it.`, w`Good day. {name}. Gold, silver and the stones the mountains give up. Look in the cases; ask before you touch.`],
        again: [w`{player}. A pleasure, as ever. The cases are new today.`, w`Ah, {player}. Something to catch the light?`],
        ask: w`Is there power in a stone?`,
        answer: [w`Some say a garnet keeps a traveller safe and an amethyst keeps the head clear. I say a stone well set keeps its wearer whatever it holds.`, w`In some. A quartz takes a spell and holds it, a little. The rarer stones hold more, and cost more, and are worth it.`],
        special: [w`In the case under the lamp: {special}. {specialPrice} gold. It's the finest piece I've set this season.`, w`{special}. {specialPrice} gold, and I'll polish it for you while you count.`],
        gone: [w`Gone, to a buyer who didn't haggle. Come back tomorrow; I've a stone to set tonight.`, w`Sold already. Tomorrow there'll be another in the case.`],
    }),
    // The masters (one of each in each people's lands): a Master Swordsmith, grave and exacting
    masterSwordsmith: keeperTree({
        shop: "masterSwordsmith",
        first: [w`You stand in the house of {name}, Master Swordsmith. Kings have waited at that door. What is your need?`, w`{name}. Every blade here has a name, and some have histories. Look, but carefully.`],
        again: [w`{player}. You return. Good: a blade should find its hand.`, w`Welcome back, {player}. The forge has been busy.`],
        ask: w`Why are your blades so dear?`,
        answer: [w`Because they're the last blade you'll buy. Rare steel, folded a hundred times, and a year of my life in each.`, w`Anyone can make a sword. I make the swords that are spoken of after.`],
        special: [w`Today, on the stand of honour: {special}. {specialPrice} gold. I'll make no other like it.`, w`{special}. {specialPrice} gold. It will outlive us both.`],
        gone: [w`It has found its bearer. Return tomorrow, and I'll show you another.`, w`Gone, to a worthy hand, I hope. Tomorrow, another.`],
    }),
    // A Master Armorer: proud, deliberate, a craftsman of legend
    masterArmorer: keeperTree({
        shop: "masterArmorer",
        first: [w`Welcome to the house of {name}, Master Armorer. What's made here has turned dragonfire. What do you need?`, w`{name}. My harness has stood in every war of this age. Few can afford it. Fewer deserve it.`],
        again: [w`{player}. Still in one piece; my armour, I hope?`, w`Welcome back, {player}. The anvils have been singing.`],
        ask: w`What sets your armour apart?`,
        answer: [w`Every plate shaped to its wearer, every ring riveted by hand. It'll stop what would have killed you, and look well doing it.`, w`Rare steel, old secrets, and patience. Mostly patience.`],
        special: [w`Today: {special}. {specialPrice} gold. There's none finer in these lands.`, w`On the great stand: {special}, {specialPrice} gold. Try it on, if you can afford to.`],
        gone: [w`It's spoken for, already gone. Tomorrow I'll set out another.`, w`Sold. Come back tomorrow.`],
    }),
    // The Mystic Emporium's proprietor: smooth, knowing, never quite saying where things came from
    emporium: keeperTree({
        shop: "emporium",
        first: [w`Welcome, welcome, to the Mystic Emporium. I am {name}. Wonders, curios, things that shouldn't exist: all for sale, for the right price.`, w`Ah, a seeker. {name}, at your service. Tomes, jewels, charms that hum in the dark. Look, but don't touch the mirror.`],
        again: [w`{player}! I'd hoped you'd return. I've new wonders today.`, w`Back again, {player}? The orb said you'd come.`],
        ask: w`Where do your wares come from?`,
        answer: [w`Here and there. Tombs, mostly. Don't ask whose.`, w`Collectors die, and their heirs need gold. I'm happy to help. Everyone's happy.`],
        special: [w`Today's marvel: {special}. {specialPrice} gold, and cheap at that.`, w`Under the glass, there: {special}. {specialPrice} gold. One of a kind, I assure you.`],
        gone: [w`Gone already, I'm afraid. Wonders go quickly. Tomorrow, another.`, w`Sold, to a discerning buyer. Come back tomorrow: there's always another marvel.`],
    }),
    // A temple's priest: kindly and unhurried, glad to tell of the Six to anyone who asks
    priest: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Peace of the Hearth be on you, traveller. I'm {name}, and I keep this temple in {patron}'s name, and the other five's.`, w`Welcome, child of the Hearth. I am {name}. Come in out of the world a while.`] },
                    { lines: [w`{player}. The Six have kept you, I see. Come.`, w`Welcome back, {player}. The candles are lit; they always are.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What would you ask of the temple?`, w`Speak, and be easy.`, w`Is there more on your heart?`],
                choices: [
                    { say: w`Have you healing draughts to sell?`, next: null, do: [{ shop: "temple" }] },
                    { say: w`Tell me of the Six.`, next: "six" },
                    { if: { notFlag: "askedPatron" }, say: w`Whose temple is this?`, next: "patron", do: [{ remember: "askedPatron" }] },
                    { say: w`I'd have a blessing. (5 gold to the alms box)`, next: "blessing", do: [{ buy: "blessing", price: 5 }] },
                    { say: w`What is the Hollow One?`, next: "hollow", do: [{ learn: "hollowOne" }] },
                    FAREWELL,
                ],
            },
            six: {
                say: w`In the beginning was the Silence, and one ember in it: the Hearth. It burned alone an age of ages, and in its loneliness it broke into six sparks, and each spark woke. Ask me of any of them.`,
                choices: [
                    { say: w`Aurelia?`, next: "aurelia" },
                    { say: w`Brannoc?`, next: "brannoc" },
                    { say: w`Ithriel?`, next: "ithriel" },
                    { say: w`Morvaine?`, next: "morvaine" },
                    { say: w`Seliane?`, next: "seliane" },
                    { say: w`Dunmar?`, next: "dunmar" },
                    { say: w`That's enough for one day.`, next: "more" },
                ],
            },
            aurelia: { say: w`Aurelia, the Dawnmother, woke first and breathed on the cold world till it greened. Every heartbeat is a spark of her dawn; the sick are healed in her name.`, choices: "six" },
            brannoc: { say: w`Brannoc, the Red Horn, woke hungry and ran the whole world in a night. He taught the first people to hunt, and stood at the Hearth's door when the Hollow One came. Soldiers swear by his horn.`, choices: "six" },
            ithriel: { say: w`Ithriel, the Veiled Star, read in the stars how the world was made, and hid its laws in a veil. Those who find a thread of it are mages. Mind the thread you pull.`, choices: "six" },
            morvaine: { say: w`Morvaine keeps the Last Gate at the edge of the world, with his lantern, so no soul need cross in the dark. He is gentle, and patient, and never late.`, choices: "six" },
            seliane: { say: w`Seliane, the Rose of Evening, laughed, and the laugh made the others turn and see each other. Lovers leave roses at her shrine. So do some who only wish they were.`, choices: "six" },
            dunmar: { say: w`Dunmar Anvilhand woke with his hands already moving. He built the hills and taught every craft there is. Apprentices swear their oaths to him, and every guild keeps his mark.`, choices: "six" },
            patron: {
                say: w`This is {patron}'s house, {patronTitle}, though all six are honoured here: see the shrines along the walls. {patron} keeps this town, and it keeps {patron}'s days.`,
                choices: "more",
            },
            blessing: {
                say: [w`Kneel, then. May the Dawnmother warm your blood, the Red Horn guide your aim, and the Keeper keep his lantern lit for you a long while yet. Go in peace.`, w`The Six see you, {player}. Go lightly, and come back whole.`],
                choices: "more",
            },
            hollow: {
                say: w`The seventh spark, that never woke. It only wanted, and fed on the others' light. The Six drove it under the world, into the dark the old books call the hells, but its hunger seeps up still. The orcs are what it made of the first hunters it caught; the Hollow Choir would have it wake again.`,
                choices: "more",
            },
        },
    },
    // The acolyte: young, earnest, a little in awe of it all
    acolyte: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Oh! Welcome to the temple. I'm {name}; I look after the candles. Mostly the candles.`, w`Be welcome. I'm {name}, an acolyte of {patron}. Can I help you find a shrine?`] },
                    { lines: [w`Hello again, {player}! The candles are all lit today.`, w`{player}! Have you come for a blessing? {priest} is just there.`] },
                ],
                choices: [
                    { say: w`Which shrine is which?`, next: "shrines" },
                    { say: w`Carry on.`, next: null },
                ],
            },
            shrines: {
                say: w`{patron}'s is the great altar. Then along the walls: gold for the Dawnmother, red for the Red Horn, violet for the Veiled Star, grey for the Keeper, rose for the Rose of Evening, blue for Anvilhand. Well, all but {patron}'s own.`,
                choices: [{ say: w`Thank you.`, next: null }],
            },
        },
    },
    // A worshipper in the pews: shushing, or glad of company
    worshipper: {
        start: "greet",
        nodes: {
            greet: {
                say: [w`Shh. {patron} listens best in quiet.`, w`I come every day. It helps. What brings you?`, w`Sit a while, friend. The Six don't mind company.`],
                choices: [
                    { say: w`What do you pray for?`, next: "pray" },
                    { say: w`Sorry to disturb you.`, next: null },
                ],
            },
            pray: {
                say: [w`My son. He went east with the drovers, and there's been no word.`, w`A good harvest, and the orcs to stay in their hills.`, w`That's between me and {patron}.`],
                choices: [{ say: w`I hope you're heard.`, next: null }],
            },
        },
    },
    // An adventurers' guild's receptionist: bright, eager, a little flustered, very proud of her
    // guild. Whether the player's registered (`member`), and their rank ({guildRank}: Copper to
    // Mithril, standing.js GUILD_RANKS) and how near the next ({guildNext}), are the game's: one
    // card, good at every branch
    receptionist: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false, member: true }, lines: [w`Oh! A card from another branch! {guildRank} rank, {player}. Welcome to the {town} branch! I'm {name}, and the counter's mine.`, w`Welcome to the {town} branch of the Adventurers' Guild! I'm {name}. And you're... {player}, {guildRank} rank. Your card's good here too, of course!`] },
                    { if: { met: false }, lines: [w`Welcome to the Adventurers' Guild! I'm {name}, and I look after the counter. Oh! Are you new? You look new. Not in a bad way!`, w`Hello, hello! Welcome to the {town} branch of the Adventurers' Guild! I'm {name}. How can I help you today?`] },
                    { if: { member: true }, lines: [w`{player}! You're back! And all your fingers still on, too. What can I do for you?`, w`Welcome back, {player}! {guildRank} rank, and the board's got new notices, if you're looking.`] },
                    { lines: [w`Oh, it's you again! Have you thought about registering?`, w`Hello again! The counter's all yours.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`Anything else?`, w`What else can I help with?`, w`Yes? I'm listening!`],
                choices: [
                    { say: w`I'd like to buy or sell something.`, next: null, do: [{ shop: "guild" }] },
                    { say: w`What does the guild buy?`, next: "buys" },
                    { if: { member: false }, say: w`I'd like to register as an adventurer.`, next: "register" },
                    { if: { due: true }, say: w`I've finished a job from the board.`, next: "reported", do: [{ report: true }] },
                    { if: { all: [{ member: true }, { room: true }] }, say: w`Anything on the board for me?`, next: "offer", do: [{ work: "ask" }] },
                    { if: { member: true }, say: w`How's my card looking?`, next: "card" },
                    { say: w`What's the quest board?`, next: "board" },
                    { say: w`How do the ranks work?`, next: "ranks" },
                    { say: w`Are there other branches?`, next: "branches" },
                    { say: w`What's that archway by the hearth?`, next: "portal" },
                    { say: w`What's the big chest by the hearth?`, next: "chest" },
                    { if: { hell: true }, say: w`Anything odd being reported out in the wilds?`, next: "cult", do: [{ heard: "hell" }] },
                    // (One of theirs gone home to mend, sent for: core/host.js #sendFor, any guild;
                    // the one they ask about, or the first)
                    { if: { mending: true, recallPurse: true }, say: w`Send for {mending}, please. ({recallPrice} gold)`, next: "sentFor", do: [{ recall: true }] },
                    { if: { mending: true, recallPurse: false }, say: w`Could you send for {mending}? ({recallPrice} gold)`, next: "sendShort" },
                    { if: { mending: true }, say: w`I won't be needing {mending} any more.`, next: "release" },
                    { if: { menders: true }, say: w`Not {mending}: another of mine with the healers.`, next: "menders" },
                    FAREWELL,
                ],
            },
            // (Which of theirs mending, by name: the game's words, MENDERS_LISTED of them)
            menders: {
                say: [w`Let me see... {menders} of yours with the healers. Which one?`, w`{menders} of yours, mending. Who did you want?`],
                choices: [
                    ...Array.from({ length: MENDERS_LISTED }, (_, k) => ({ if: { mender: k }, say: `{mender${k}}`, next: "more", do: [{ mender: k }] })),
                    { say: w`Never mind.`, next: "more" },
                ],
            },
            sentFor: {
                say: [w`Of course! A runner's gone for {sentFor}. Patched up and paid for, they'll be at your side before you're out the door.`, w`{sentFor}? Mended nicely, I hear. I'll send word; they'll be with you straight away!`],
                choices: [{ say: w`Thank you.`, next: "more" }],
            },
            sendShort: {
                say: w`The healers want {recallPrice} gold for {mending}'s keep, I'm afraid. Come back when you have it!`,
                choices: [{ say: w`I'll be back.`, next: "more" }],
            },
            // (Asked first: let go, they're on the roll, what they wore sent back: core/host.js #letMendingGo)
            release: {
                say: w`Let {mending} go? Once they're mended they'll be back on the books where you found them: yours to hire again there, but not to send for.`,
                choices: [
                    { say: w`Yes, let them go.`, next: "released", do: [{ release: true }] },
                    { say: w`No, I'll keep them on.`, next: "more" },
                ],
            },
            released: {
                say: w`Done. Their things are sent on to you, and the guild will look after them. It always does.`,
                choices: [{ say: w`Thank you.`, next: "more" }],
            },
            // (The nearest hell's cult, as the guild's heard of it: core/cultword.js)
            cult: {
                say: [w`Odd? Well. {hellRumour} There's no notice up for it. Nobody's come back to claim one.`, w`Between us? {hellRumour} The guild's not posting it. Not yet.`, w`{hellRumour} If you go, go at Gold rank or better. And not alone!`],
                choices: [{ say: w`I'll keep that in mind.`, next: "more" }],
            },
            register: {
                say: w`Wonderful! Name: {player}. Rank: Copper. Everyone starts at Copper, don't pout! Here's your card. Don't lose it; the replacement fee is terrible, and I have to fill in the form.`,
                choices: [{ say: w`Thank you!`, next: "more", do: [{ remember: "registered" }, { guild: "register" }] }],
            },
            // (Their rank, and how near the next: the game's words)
            card: {
                say: [w`Let me see... {player}, {guildRank} rank! {guildNext}`, w`Ooh, give it here. {guildRank}! {guildNext}`],
                choices: "more",
            },
            board: {
                say: w`That's where the jobs go up! Beasts on the roads, camps outside the walls, bounties from whoever's paying. Register, ask me what's up, and bring me word when it's done. Gold on the counter, straight away!`,
                choices: "more",
            },
            buys: {
                say: w`Anything you drag back from the wild! Pelts, fangs, scales, stings, a beast's bits and pieces. Nobody else in town will take those, and we pay what they're worth. And anything else you've found: the shops only buy their own trade, but we'll take it all. We sell what a new adventurer needs, too: draughts, cures, a wand, scrolls of the first spells, and the tomes that open the elements' schools.`,
                choices: [
                    { say: w`Let's trade, then.`, next: null, do: [{ shop: "guild" }] },
                    { say: w`Good to know.`, next: "more" },
                ],
            },
            // (The notices on the board, up to four (standing.js BOARD_SIZE), each read in full and
            // taken, or not)
            offer: {
                say: [
                    { if: { offer1: true }, lines: [w`Ooh, here's what's up on the board! All fresh. Which one?`, w`Let me see... these just went up. See anything you like?`] },
                    { lines: [w`Oh! The board's bare right now. Someone took the last one this morning. Try again later?`, w`Nothing for you just now, sorry! Check back in a little while.`] },
                ],
                choices: [
                    { if: { offer1: true }, say: w`{brief1}, for {reward1}.`, next: "notice1" },
                    { if: { offer2: true }, say: w`{brief2}, for {reward2}.`, next: "notice2" },
                    { if: { offer3: true }, say: w`{brief3}, for {reward3}.`, next: "notice3" },
                    { if: { offer4: true }, say: w`{brief4}, for {reward4}.`, next: "notice4" },
                    { if: { offer1: true }, say: w`None of them, thanks.`, next: "more" },
                    { if: { offer1: false }, say: w`I'll come back.`, next: "more" },
                ],
            },
            ...Object.fromEntries(
                [1, 2, 3, 4].map((k) => [
                    `notice${k}`,
                    {
                        say: NOTICE_LINES[k],
                        choices: [
                            { say: w`I'll take it.`, next: "accepted", do: [{ work: "accept", which: k }] },
                            { say: w`Let me look at the others.`, next: "offer" },
                        ],
                    },
                ]),
            ),
            accepted: {
                say: [w`It's yours! I've stamped it. Come back and tell me when it's done.`, w`Wonderful! Off you go, then. Carefully!`],
                choices: "more",
            },
            reported: {
                say: [{ if: { reported: true }, lines: ["{reported}"] }, { lines: [w`Hmm, the board says it's not done yet. Come back when it is!`] }],
                choices: "more",
            },
            ranks: {
                say: w`Copper, Iron, Bronze, Silver, Gold, and then Mithril, which only three people have: one of them's a legend and the other two won't stop talking about it. Every job off the board puts merit on your card, and enough merit's the next rank: harder jobs, better pay! Fail one and it's marked against you, but a rank you've earned is yours to keep.`,
                choices: "more",
            },
            branches: {
                say: w`There's a branch in every village and town, and in the cities too. The same card works at all of them. And they all have a counter, and someone like me behind it. Though not quite like me. And a portal, so once you've been to one, you can pop back any time!`,
                choices: "more",
            },
            // (The guild's portal: where it goes, what it costs, and what their rank takes off:
            // core/portals.js, the game's words)
            // (The stash's chest: core/strongroom.js, core/progress.js STRONGROOM)
            chest: {
                say: w`That's your stash! Well, everyone's. Open it and it's your own, and only yours: whatever you leave in it, you'll find in the chest at any branch. Two tabs of room to start with, and more for ten thousand gold apiece, up to six.`,
                choices: "more",
            },
            portal: {
                say: w`Oh, the portal! Every branch has one. Step up to it and you can go through to any other branch you've been inside. Only those, mind: the veil won't open on a hall you've never stood in. Something about knowing where you're going.`,
                choices: [
                    { say: w`What does it cost?`, next: "fare" },
                    { say: w`Can anyone use it?`, next: "members" },
                    { say: w`Good to know.`, next: "more" },
                ],
            },
            fare: {
                say: w`Five gold to step through, and seven more for every kilometre to the other branch, as the crow flies. But the higher your rank, the less you pay: a fifth off at Iron, two fifths at Bronze, and so on up. Mithril go free! {portalShare}`,
                choices: [
                    { say: w`Can anyone use it?`, next: "members" },
                    { say: w`Good to know.`, next: "more" },
                ],
            },
            members: {
                say: w`Members only! It's the guild's, after all. Show your card at the arch, and it opens. Bring your companions along too; they don't pay a thing. {portalShare}`,
                choices: [
                    { say: w`What does it cost?`, next: "fare" },
                    { say: w`Good to know.`, next: "more" },
                ],
            },
        },
    },
    // One of the player's followers (docs/WAR.md M9): told to wait, to follow, or to go
    follower: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { waiting: true }, lines: [w`Still here, {player}, like you said.`, w`Holding this spot. Are we moving?`] },
                    { lines: [w`Orders, {player}?`, w`What is it?`, w`Right behind you. What do you need?`] },
                ],
                choices: [
                    { if: { waiting: false }, say: w`Wait here.`, next: "waiting", do: [{ follower: "wait" }] },
                    { if: { waiting: true }, say: w`Come on, with me.`, next: "following", do: [{ follower: "follow" }] },
                    { say: w`How are you holding up?`, next: "holding" },
                    { say: w`We part here. Go your own way.`, next: "parting" },
                    { say: w`Nothing. Carry on.`, next: null },
                ],
            },
            // (What they've grown into, in their own words: core/host.js followers, the game's words)
            holding: {
                say: [
                    { if: { wounded: true }, lines: [w`{wounds} wounds and counting. A draught wouldn't go amiss.`, w`I've been better. {wounds} wounds; another bad fall and I'm off to the guild to mend.`] },
                    { lines: [w`Level {level}, {kills} foes down since I joined you. {trustWords}`, w`Fit as a fiddle. {kills} of them down so far, and I'm level {level} now. {trustWords}`] },
                ],
                choices: [{ say: w`Good. Back to it.`, next: "greet" }],
            },
            // (Asked first: they go back to their guild, core/host.js #rollCall)
            parting: {
                say: [w`You're sure? I'll be back at the guild where you found me. You'll have to pay me again, mind.`, w`Parting ways? I'll go back to the guild. Hire me again there, if you've a mind to.`],
                choices: [
                    { say: w`I'm sure. Go well.`, next: "parted", do: [{ follower: "dismiss" }] },
                    { say: w`No. Stay with me.`, next: "greet" },
                ],
            },
            waiting: { say: [w`I'll be here.`, w`Right. I'll hold here till you're back.`], choices: [{ say: w`Good.`, next: null }] },
            following: { say: [w`About time. Lead on.`, w`With you.`], choices: [{ say: w`Good.`, next: null }] },
            parted: { say: [w`Fair enough. It was good work while it lasted.`, w`Then I'll be off. Look me up at the guild if you need a blade again.`], choices: [{ say: w`Farewell.`, next: null }] },
        },
    },
    // The townsfolk out about their business in the streets (core/townsfolk.js): busy, but glad
    // enough of a word; they tell of their town, and of the war as it's heard there
    townsfolk: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Mind yourself! Oh, a stranger. Welcome to {town}, then.`, w`Good day to you. Don't mind me, I'm off before the best of it's gone.`, w`Can't stop long, there's work wants doing. What is it?`, w`Morning! Or is it afternoon already? The day runs off with you.`] },
                    { lines: [w`You again! Still about, then?`, w`Busy day. What can I do for you?`, w`{player}, isn't it? Good day to you.`, w`Back in {town}? It suits you.`] },
                ],
                choices: [
                    { if: { rumour: true }, say: w`What's the news?`, next: "news" },
                    { if: { hell: true }, say: w`Anything strange about these parts?`, next: "cult", do: [{ heard: "hell" }] },
                    { say: w`What's this place like?`, next: "place" },
                    { say: w`Don't let me keep you.`, next: null },
                ],
            },
            // (The nearest hell's cult, as it's heard here: core/cultword.js)
            cult: {
                say: [w`Strange? {hellRumour}`, w`{hellRumour} That's what they say, anyway.`, w`Don't say it was me told you. {hellRumour}`],
                choices: [
                    { say: w`What's this place like?`, next: "place" },
                    { say: w`Thank you. Good day.`, next: null },
                ],
            },
            news: {
                say: ["{rumour1}", w`They were saying at the well: {rumour2}`, w`{rumour3} That's what I heard, anyway.`, "{rumourRuler}"],
                choices: [
                    { say: w`What else?`, next: "news" },
                    { say: w`What's this place like?`, next: "place" },
                    { say: w`Thank you. Good day.`, next: null },
                ],
            },
            place: {
                say: [w`{town}? Quiet, mostly. The market's busy of a morning, and the tavern of an evening.`, w`Honest folk here, mostly. Keep an eye on your purse at the market all the same.`, w`The guild's always after someone to see off the beasts on the roads. If you're handy, ask there.`, w`Bread's dear and the well's deep, but it's home.`],
                choices: [
                    { if: { rumour: true }, say: w`What's the news?`, next: "news" },
                    { say: w`Thank you. Good day.`, next: null },
                ],
            },
        },
    },
    // A town's stablemaster before their stable, by the road in (core/townsfolk.js
    // stablemasterOf; docs/GAME.md *Riding*): a horse sold, its mount whistle with it ({horsePrice}:
    // core/mounts.js STABLE; what's paid, the host's: host.js #stableService), and a fallen one
    // brought back, whichever stable it was bought at ({fallenHorse}, the first of theirs fallen,
    // {revivedHorse} once it's back; {revivePrice}); whether they've the gold for each ({
    // horsePurse }, { revivePurse }), and a horse fallen ({ fallen })
    stablemaster: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { fallen: true }, lines: [w`You've the look of someone who's lost a horse. {fallenHorse}, was it? Don't fret: I can bring them back.`, w`Lost {fallenHorse} out there? It happens to the best riders. For {revivePrice} gold I'll have them on their feet again.`] },
                    { lines: [w`Good horses, every one of them. Looking to ride?`, w`Mind the muck, friend. You'll be wanting a horse, then?`, w`Steady, steady... Not you: the mare. What can I do for you?`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`Anything else?`, w`What'll it be?`, w`Yes?`],
                choices: [
                    { if: { horsePurse: true }, say: w`I'd like to buy a horse. ({horsePrice} gold)`, next: "sold", do: [{ stable: "buy" }] },
                    { if: { horsePurse: false }, say: w`What does a horse cost?`, next: "short" },
                    { if: { all: [{ fallen: true }, { revivePurse: true }] }, say: w`Bring back {fallenHorse}, please. ({revivePrice} gold)`, next: "revived", do: [{ stable: "revive" }] },
                    { if: { all: [{ fallen: true }, { revivePurse: false }] }, say: w`Could you bring back {fallenHorse}? ({revivePrice} gold)`, next: "reviveShort" },
                    { say: w`How does the whistle work?`, next: "whistle" },
                    { say: w`What if my horse falls?`, next: "falls" },
                    FAREWELL,
                ],
            },
            sold: {
                say: [w`There: yours, and this whistle with them. Every horse of mine knows its own whistle's note, and only that one.`, w`A fine choice. Here's their whistle: keep it close, and they'll never be far.`],
                choices: [{ say: w`How do I call them?`, next: "whistle" }, { say: w`Thank you.`, next: "more" }],
            },
            short: {
                say: w`{horsePrice} gold, and worth every coin. Come back when your purse is heavier.`,
                choices: [{ say: w`I'll be back.`, next: "more" }],
            },
            revived: {
                say: [w`There. {revivedHorse}'s on their feet and none the worse. Blow the whistle and they'll come.`, w`Done. A good rub down, a bit of something in the feed, and {revivedHorse}'s ready for the road again.`],
                choices: [{ say: w`Thank you.`, next: "more" }],
            },
            reviveShort: {
                say: w`It's {revivePrice} gold for bringing a horse back, friend. I've the feed and the healer to pay.`,
                choices: [{ say: w`I'll be back.`, next: "more" }],
            },
            whistle: {
                say: w`Blow it out under the open sky, never indoors or underground, and your horse comes up out of the ground in a ring of light, ready for the saddle. Blow it again and you're down, and away they go the same way. Not with foes on you, mind: no horse comes to a fight.`,
                choices: "more",
            },
            falls: {
                say: w`Blows meant for you land on your horse while you're up on it. Take enough and it'll fall and throw you. Bring its whistle to me, or to any stable, and I'll bring it back for {revivePrice} gold. And get down before you fight: a horse is for riding, not for war.`,
                choices: "more",
            },
        },
    },
    // A place's crier in its square (core/townsfolk.js crierOf): the war's news since the player
    // last listened to any crier, how much there is ({newsCount}), then a few pieces of it at a
    // time ({news}: each `hear` of it heard, app/game.js #crierOf); whether there's more ({ news }),
    // and whether the war's gone on past where they last listened ({ rolled }). And what's said
    // of the country round about (core/rumours.js): a place still to be found, one at a time
    // ({hearsay}: each `hear` of it heard); whether he has one to tell ({ hearsay }), or has told
    // all he will this time ({ toldAll }), or till they've found some of those he's told of ({
    // heardAll })
    crier: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { all: [{ news: true }, { rolled: true }] }, lines: [w`Oyez! You've been gone so long, {player}, more's happened than I can cry. Here's the latest of it.`, w`Hear ye! Where have you been? There's more news than I can cry since you last heard me. The latest, then.`] },
                    { if: { news: true }, lines: [w`Oyez! Oyez! Oyez! I've {newsCount} since you last stopped to hear me, {player}.`, w`Hear ye, hear ye! I've {newsCount} for you, friend. Gather close.`, w`Oyez! You'll want to hear this: I've {newsCount} since you were last by.`] },
                    { lines: [w`Oyez! Nothing new since you last heard me, friend. All's well in {town}.`, w`Not a word more since last you listened. Come back by, and I'll have more.`, w`No news is good news, they say. I've none since last you heard me.`] },
                ],
                choices: [
                    { if: { news: true }, say: w`Let's hear it.`, next: "news", do: [{ hear: "news" }] },
                    { if: { hearsay: true }, say: w`What's said of the country round about?`, next: "hearsay", do: [{ hear: "hearsay" }] },
                    { if: { hearsay: false }, say: w`What's said of the country round about?`, next: "nohearsay" },
                    { say: w`What does a crier do?`, next: "crier" },
                    { say: w`Carry on.`, next: null },
                ],
            },
            news: {
                say: ["{news}", w`Hear ye! {news}`, w`{news} So it's cried!`],
                choices: [
                    { if: { news: true }, say: w`Go on.`, next: "news", do: [{ hear: "news" }] },
                    { if: { news: true }, say: w`That'll do for now.`, next: "done" },
                    { if: { news: false }, say: w`Is that all?`, next: "done" },
                ],
            },
            done: {
                say: [w`That's the news, {player}. God keep {town}!`, w`So it's cried. God keep {town}!`, w`That's all I have for now. Come back by: there's always more.`],
                choices: [
                    { if: { hearsay: true }, say: w`And what's said of the country round about?`, next: "hearsay", do: [{ hear: "hearsay" }] },
                    { say: w`Thank you.`, next: null },
                ],
            },
            // (A place still to be found, as it's said here: core/rumours.js rumourWord)
            hearsay: {
                say: [w`Word from the country round about: {hearsay}`, w`Here's what's said in the market. {hearsay}`, w`{hearsay} That's what they're saying, anyway.`],
                choices: [
                    { if: { hearsay: true }, say: w`What else is said?`, next: "hearsay", do: [{ hear: "hearsay" }] },
                    { if: { news: true }, say: w`And the news?`, next: "news", do: [{ hear: "news" }] },
                    { say: w`I'll go and see for myself.`, next: null },
                ],
            },
            nohearsay: {
                say: [
                    { if: { heardAll: true }, lines: [w`I've told you all I've heard, {player}. Go and see for yourself, and I'll have more for you when you're back.`, w`You've heard all I'd tell you of what's out there till you've been to look. Off you go!`] },
                    { if: { toldAll: true }, lines: [w`That's all I've heard of late. Stop by another time.`, w`No more for now, friend. Ask me again when you're next by.`] },
                    { lines: [w`Quiet as a churchyard round {town}, these days. Nothing strange said of the country round about.`, w`Nothing strange said of the country round about, that you've not found already.`] },
                ],
                choices: [
                    { if: { news: true }, say: w`And the news?`, next: "news", do: [{ hear: "news" }] },
                    { say: w`Good day.`, next: null },
                ],
            },
            crier: {
                say: [
                    w`I cry the news of the war in {town}'s square: what's won and lost, who's marching and who's fallen. Stop by whenever you pass, and you'll miss none of it.`,
                    w`The town's ears, I am, and its mouth. Whatever's heard of the war, I cry here, day and night. And what's said of the country round about, if you ask.`,
                ],
                choices: [
                    { if: { news: true }, say: w`Then let's hear it.`, next: "news", do: [{ hear: "news" }] },
                    { if: { hearsay: true }, say: w`What's said of the country round about?`, next: "hearsay", do: [{ hear: "hearsay" }] },
                    { say: w`Good day.`, next: null },
                ],
            },
        },
    },
    // The strangers met out in the wilds (core/director.js STRANGERS). A pedlar resting by the way
    // with their pack: chatty, a little sly, everything in it a bargain to hear them tell it; their
    // odds and ends (progress.js SHOPS pedlar), and some days something special
    pedlar: keeperTree({
        shop: "pedlar",
        first: [w`Well met! First face I've seen since the ford. {name}, pedlar, at your service. Odds and ends for the road?`, w`Easy, friend, I'm only a pedlar. {name}'s the name. Draughts, cures, this and that: all you'll want out here, and no town for miles.`],
        again: [w`{player}! The road brings us together again. Something for the way?`, w`Back again, {player}? I've not sold out yet.`],
        ask: w`Isn't it dangerous, out here alone?`,
        answer: [w`Dangerous? I've a quick pair of legs and nothing a wolf wants. Bandits, now: I pay them in gossip.`, w`It is. That's why it's dearer than in town, friend: you're paying for my nerve as much as my wares.`],
        special: [w`Something special in the bottom of the pack, since you ask: {special}. {specialPrice} gold, and it's yours.`, w`I picked this up on the road: {special}. {specialPrice} gold. You'll not see another out here.`],
        gone: [w`Nothing special today, I'm afraid. What you see is what I've got.`, w`Special? Only my company. Have a look at what I've got.`],
    }),
    // A hunter lying hurt, a beast's work: healed (a healing draught given, a healing spell cast on
    // them: { draught }, { healer }, whether the player has one), they tell of a place round about
    // (app/game.js, once they're tended: { tended }); turned down, they limp off
    woundedHunter: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { tended: true }, lines: [w`You've my thanks, {player}. I'll not forget it.`, w`Good as new, near enough. Mind how you go out there.`] },
                    { if: { met: false }, lines: [w`Easy... I'm no threat. {name}, hunter. A boar had me in the side, and I've bled more than I like. Have you anything to heal me?`, w`Thank the gods, someone. {name}. A wolf caught me napping, and I can't walk far like this. Can you help me?`] },
                    { lines: [w`Still here, as you see. You've nothing for this wound?`, w`Back again? I could use that help, if you've any.`] },
                ],
                choices: [
                    { if: { tended: false, draught: true }, say: w`Here, drink this. (A healing draught)`, next: null, do: [{ tend: "draught" }] },
                    { if: { tended: false, healer: true }, say: w`Hold still, let me see to it. (Cast a healing spell)`, next: null, do: [{ tend: "spell" }] },
                    { if: { tended: false }, say: w`What did this to you?`, next: "beast" },
                    { if: { tended: false }, say: w`I've nothing to spare. I'm sorry.`, next: "refused", do: [{ tend: "no" }] },
                    { if: { tended: true }, say: w`Safe travels.`, next: null },
                    { if: { tended: false }, say: w`Hold on. I'll be back.`, next: null },
                ],
            },
            beast: {
                say: [w`Came out of the brush at me before I'd nocked an arrow. I put one in it, for all the good it did. It's still out there.`, w`Bigger than any I've seen these parts. Something's driving them down from the high ground, mark me.`],
                choices: "greet",
            },
            refused: {
                say: [w`No... no, I understand. I'll manage. I always have.`, w`Then I'll limp on as I can. Watch yourself out there.`],
                choices: [FAREWELL],
            },
        },
    },
    // Hungry bandits barring the way: food or gold ({toll} gold; { food }, { toll }: whether the
    // player has the one or the other), or they fight; paid ({ paid }), they let them by
    bandits: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { paid: true }, lines: [w`We've had ours. Go on, before the lads change their minds.`, w`Off with you. We're square.`] },
                    { lines: [w`That's far enough, friend. We've not eaten in three days, and you look well fed. Food, or {toll} gold, and you go on your way.`, w`Hold there. Times are hard, and this road's ours. Something to eat, or {toll} gold, and no one gets hurt.`, w`Easy now. We're hungry, not cruel. Food or {toll} gold, and you walk on by.`] },
                ],
                choices: [
                    { if: { paid: false, food: true }, say: w`Here, take some food.`, next: "fed", do: [{ toll: "food" }] },
                    { if: { paid: false, toll: true }, say: w`Here's your gold. ({toll} gold)`, next: "paid", do: [{ toll: "gold" }] },
                    { if: { paid: false }, say: w`You'll get nothing from me.`, next: null, do: [{ toll: "refuse" }] },
                    { if: { paid: true }, say: w`Farewell.`, next: null },
                ],
            },
            fed: {
                say: [w`Meat! Gods be good. On your way, friend, and no hard feelings.`, w`That'll fill a belly or two. Off you go, then. We never saw you.`],
                choices: [FAREWELL],
            },
            paid: {
                say: [w`Pleasure doing business. Mind the road.`, w`There, that wasn't so hard. Go on.`],
                choices: [FAREWELL],
            },
        },
    },
    // An adventurer at the guild: seasoned, a little wry, glad to give advice
    adventurer: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    // (One who followed the player before and was let go: core/host.js hireOffer `back`)
                    { if: { back: true }, lines: [w`{player}! I thought I'd seen the last of you. Need a blade again?`, w`Back for me, are you? I kept my blade sharp, just in case.`, w`You again. I'm still on the guild's books, if you want me.`] },
                    // (One of the renowned: core/followers.js RENOWN)
                    { if: { renowned: true }, lines: [w`{name}. You'll have heard of me, I expect. {renown}, they say, and they're right.`, w`Yes, {name}. That {name}. {renown}, if you want it in a word.`] },
                    { if: { met: false }, lines: [w`New blood, eh? Name's {name}. Word of advice: read the notice twice before you take it.`, w`Hm? {name}. Don't mind me, I'm waiting for a better job to go up.`, w`You look like you can handle yourself. {name}, Iron rank. Almost Bronze.`] },
                    { lines: [w`{player}. Still breathing? Good.`, w`Oh, you again. Seen anything worth the walk?`] },
                ],
                choices: [
                    { say: w`Any advice?`, next: "advice" },
                    { if: { rumour: true }, say: w`Heard anything on the road?`, next: "war" },
                    { if: { hell: true }, say: w`Anything out there worth the walk?`, next: "cult", do: [{ heard: "hell" }] },
                    // (As strong as the player's can be, and as dear: core/host.js hireOffer)
                    { if: { hire: true, purse: true }, say: w`Would you ride with me? (level {hireLevel}, {hirePrice} gold)`, next: "hired", do: [{ hire: true }] },
                    { if: { hire: true, purse: false }, say: w`Would you ride with me? (level {hireLevel}, {hirePrice} gold)`, next: "short" },
                    // (For hire, but the player's company full: said why, those mending counted)
                    { if: { full: true }, say: w`Would you ride with me?`, next: "full" },
                    { say: w`Good hunting.`, next: null },
                ],
            },
            full: {
                say: [w`And follow who? You've as many at your back as you can lead. {fullWhy}`, w`You've a full company already. {fullWhy}`],
                choices: [{ say: w`Another time, then.`, next: null }],
            },
            hired: {
                say: [w`Gold up front, and I'm yours. Lead on, {player}.`, w`Done. I've waited long enough for a job worth taking. Where to?`, w`{hirePrice} gold? You've a deal. Try not to get us both killed.`],
                choices: [{ say: w`Let's go.`, next: null }],
            },
            short: {
                say: [w`{hirePrice} gold, and I see you've not got it. Come back when you have.`, w`I don't ride for promises. {hirePrice} gold, up front.`],
                choices: [{ say: w`Another time, then.`, next: null }],
            },
            war: {
                say: [w`On the road, you hear things. {rumour1}`, w`Came past it myself: {rumour2}`, w`{rumour3} Good for business, war.`, w`{rumourRuler} I'd not want to cross them.`],
                choices: [
                    { say: w`What else?`, next: "war" },
                    { say: w`Any advice?`, next: "advice" },
                    { say: w`Good hunting.`, next: null },
                ],
            },
            // (The nearest hell's cult, as one who's been out there's heard of it: core/cultword.js)
            cult: {
                say: [w`Worth the walk? {hellRumour} Not worth it, if you ask me.`, w`{hellRumour} Two Iron-rank lads went to look. We're still waiting on them.`, w`Something's out there. {hellRumour}`],
                choices: [
                    { say: w`Any advice?`, next: "advice" },
                    { say: w`Good hunting.`, next: null },
                ],
            },
            advice: {
                say: [w`Wolves come in threes. If you see one, look for the other two.`, w`Never take a job from a man who won't say what's in the box.`, w`The camps get meaner the further you go from home. Start close.`, w`Be nice to {receptionist}. She decides who gets the good notices.`],
                choices: [{ say: w`I'll remember that.`, next: null }],
            },
        },
    },
    // A soldier of a town's guard, or on its patrols: what they say depends on how their people
    // stand with the player's (`stance`: their own, allies, or neither), and they tell of the town,
    // who holds it and rules them, and the war
    guard: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { stance: "own" }, lines: [w`Keep your wits about you out there, {player}.`, w`All quiet at {town}. For now.`, w`Good to see one of our own. The roads aren't what they were.`] },
                    { if: { stance: "allied" }, lines: [w`Friend of {holder}? Then pass, and welcome to {town}.`, w`Our peoples stand together. Mind you don't make me regret it.`] },
                    { lines: [w`State your business in {town}, stranger.`, w`{holder} keep the peace here. See that you keep it too.`, w`No trouble now. We're watching you.`] },
                ],
                choices: [
                    { say: w`Who holds this place?`, next: "holder" },
                    { say: w`How goes the war?`, next: "war" },
                    { say: w`Farewell.`, next: null },
                ],
            },
            holder: {
                say: [
                    { if: { stance: "own" }, lines: [w`{town} is ours: {holder} hold it, and {ruler} rules us all. Long may it last.`] },
                    { lines: [w`{town} is held by {holder}, under {ruler}. Remember it.`] },
                ],
                choices: [
                    { say: w`How goes the war?`, next: "war" },
                    { say: w`Farewell.`, next: null },
                ],
            },
            war: {
                say: [w`These are days of {age}. We stand against {foes}.`, w`{age}, they're calling it. {holder} are at war with {foes}.`, w`Ask the taverns for the news. All I know is {age}, and we've {foes} to watch for.`],
                choices: [
                    { say: w`Who holds this place?`, next: "holder" },
                    { say: w`Stay safe.`, next: null },
                ],
            },
        },
    },
    // The officials of their people's rule (docs/WAR.md M4): what they say is asked of the game
    // (core/host.js postOf, dueTo; app/game.js fills their words): whether the player's their own
    // people's (`own`), whether they've room for more work (`room`), what's offered (`offer`),
    // whether they've something to tell of (`due`), how it went (`reported`), whether they've the
    // rank for the keep (`keep`), an armoury gift due (`armoury`), counsel they can give
    // (`counselMarch`, `counselPeace`, `counselWar`) and its choices (`march1`... `war3`), and where
    // to build (`counselBuild`, whether the council has `plans`: the building screen); serving
    // another people, whether it's time to rise (`counselRise`, `ready`: docs/WAR.md M10)
    reeve: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { own: false }, lines: [w`You're not of {holder}, stranger. The hall's no business of yours.`, w`{town} answers to {holder}. You don't. Say what you want and be on your way.`] },
                    { if: { met: false }, lines: [w`Reeve of {town}. I keep its rolls, its taxes and its peace, for {ruler}. And you'd be {player}.`, w`{name}, reeve here. {town} runs on its rolls, and I keep them. What brings you, {player}?`] },
                    { lines: [w`{player}. Back again. What is it?`, w`Ah, {player}. The rolls never end. Speak.`, w`{player}. I hope you've come with good news.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What else?`, w`Anything more?`, w`Well?`, w`Go on.`],
                choices: [
                    { if: { due: true }, say: w`It's done, what was asked.`, next: "reported", do: [{ report: true }] },
                    { if: { all: [{ own: true }, { room: true }] }, say: w`Is there work for me?`, next: "offer", do: [{ work: "ask" }] },
                    { if: { own: true }, say: w`Where do I stand with our people?`, next: "standing" },
                    { say: w`How goes the war?`, next: "war" },
                    FAREWELL,
                ],
            },
            offer: {
                say: [
                    { if: { offer: true }, lines: [w`{offer} There's {reward} in it for you.`, w`Here's one for you. {offer} {reward}, when it's done.`] },
                    { lines: [w`Nothing just now. Come back in a while: there's always something.`, w`The rolls are quiet today. Try me again later.`] },
                ],
                choices: [
                    { if: { offer: true }, say: w`I'll do it.`, next: "accepted", do: [{ work: "accept" }] },
                    { if: { offer: true }, say: w`Not this time.`, next: "more" },
                    { if: { offer: false }, say: w`I'll come back.`, next: "more" },
                ],
            },
            accepted: {
                say: [w`Good. It's in the rolls now: don't make me strike it out.`, w`Then go. Come back to me when it's done.`, w`I'll hold you to it, {player}.`],
                choices: "more",
            },
            reported: {
                say: [{ if: { reported: true }, lines: ["{reported}"] }, { lines: [w`Not yet, it isn't. Come back when it is.`] }],
                choices: "more",
            },
            standing: {
                say: [w`The rolls have you down as {rank}. {standingNext}`, w`{rank}, by the rolls. {standingNext}`],
                choices: "more",
            },
            war: {
                say: [w`These are days of {age}. {holder} stand against {foes}.`, w`{age}, they're calling it. We've {foes} to reckon with.`, w`Taxes up, men gone to the camps. That's {age} for you. We're against {foes}.`],
                choices: "more",
            },
        },
    },
    clerk: {
        start: "greet",
        nodes: {
            greet: {
                say: [w`It's the reeve you'll want, not me. I only keep the rolls.`, w`Mind the ink. Are you here for the reeve?`, w`{player}, isn't it? You're in the rolls.`],
                choices: [
                    { if: { due: true }, say: w`I've word for the rolls: it's done.`, next: "reported", do: [{ report: true }] },
                    { say: w`What's the talk of the hall?`, next: "news" },
                    FAREWELL,
                ],
            },
            reported: {
                say: [{ if: { reported: true }, lines: ["{reported}"] }, { lines: [w`The rolls don't say so. See the reeve.`] }],
                choices: [
                    { say: w`What's the talk of the hall?`, next: "news" },
                    FAREWELL,
                ],
            },
            news: {
                say: [w`Days of {age}. Every other letter's about {foes}.`, w`More soldiers wanted, more taxes wanted. {age}, the reeve calls it.`, w`Letters from {ruler}'s steward every week. It's {foes} they're worried about.`],
                choices: [FAREWELL],
            },
        },
    },
    petitioner: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    w`I've waited since dawn to see the reeve about my neighbour's goats. Since dawn!`,
                    w`They've doubled the tithe again. For the war, they say. What war? I've a roof to mend.`,
                    w`My son went to the camps a month ago. I've come to ask if there's word.`,
                    w`A boundary stone, moved in the night. I know who did it. I'll have it in the rolls.`,
                ],
                choices: [
                    { say: w`I hope you're heard soon.`, next: "thanks" },
                    FAREWELL,
                ],
            },
            thanks: {
                say: [w`So do I. Or I'll be sleeping on this bench.`, w`Kind of you. Nobody else here's said as much.`],
                choices: [FAREWELL],
            },
        },
    },
    // A war messenger come to the player out in the world (core/missions.js, core/host.js
    // #messengersAbout): who sends them, what's asked, what it pays at the player's rank, and that
    // it pays more the higher their rank; taken, or turned down
    messenger: {
        start: "greet",
        nodes: {
            greet: {
                say: [w`{player}! I've come a long way to find you. Word from {sender}.`, w`{player}? Good, I've found you. I come from {sender}.`, w`A message for you, {player}, from {sender}.`],
                choices: [{ say: w`Go on.`, next: "offer" }],
            },
            offer: {
                say: ["{missionText}"],
                choices: [{ say: w`And what's in it for me?`, next: "reward" }],
            },
            reward: {
                say: [w`{reward}. {rankNote}`],
                choices: [
                    { say: w`Tell them it will be done.`, next: "accepted", do: [{ mission: "accept" }] },
                    { say: w`Not this time.`, next: "declined", do: [{ mission: "decline" }] },
                ],
            },
            accepted: {
                say: [w`I'll tell them. It's in your journal, with the way there.`, w`They'll be glad of it. Go well.`],
                choices: [{ say: w`Farewell.`, next: null }],
            },
            declined: {
                say: [w`As you will. I'll tell them.`, w`Another time, then.`],
                choices: [{ say: w`Farewell.`, next: null }],
            },
        },
    },
    // An army's or a reserve's commander come to brief a player who's come to join it (core/
    // missions.js briefingOf): what they face, the player's part, and their own objective
    briefing: {
        start: "face",
        nodes: {
            face: {
                say: ["{brief1}"],
                choices: [{ say: w`What do you need of me?`, next: "part" }],
            },
            part: {
                say: [w`{brief2} {brief3}`],
                choices: [{ say: w`Anything else?`, next: "extra" }],
            },
            extra: {
                say: ["{brief4}"],
                choices: [{ say: w`Understood.`, next: null, do: [{ briefed: true }] }],
            },
        },
    },
    ruler: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { own: false }, lines: [w`You stand before {ruler} of {holder}. Say what you came to say, stranger, then go.`, w`One not of {holder}, in my hall? Speak quickly.`] },
                    { if: { keep: false }, lines: [w`And who might you be? My steward sees to petitioners. Make a name for yourself, {player}, and then we'll talk.`, w`The throne's time is for those who've earned it. You've not, {player}. Not yet.`] },
                    { lines: [w`{player}. You've served us well. What would you have of us?`, w`Our {rank}. Come, speak.`, w`{player}. We were speaking of you. Well, what is it?`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`Well?`, w`What more?`, w`Go on.`, w`We're listening.`],
                choices: [
                    { if: { due: true }, say: w`It's done, as you asked.`, next: "reported", do: [{ report: true }] },
                    { if: { all: [{ own: true }, { keep: true }, { room: true }] }, say: w`How may I serve?`, next: "offer", do: [{ work: "ask" }] },
                    { if: { counselMarch: true }, say: w`Where will we strike next?`, next: "march" },
                    { if: { counselPeace: true }, say: w`Have you thought of peace?`, next: "peace" },
                    { if: { counselWar: true }, say: w`There are others we could bring to heel.`, next: "warOn" },
                    { if: { counselBuild: true }, say: w`Where should we build our defences?`, next: "build" },
                    { if: { counselRise: true }, say: w`Is it time we rose against {oppressor}?`, next: "rise" },
                    { say: w`How goes the war?`, next: "war" },
                    { say: w`By your leave.`, next: null },
                ],
            },
            offer: {
                say: [
                    { if: { offer: true }, lines: [w`{offer} Do it, and there's {reward}.`, w`There's a thing. {offer} {reward}, and our thanks.`] },
                    { lines: [w`Nothing needs you just now. We'll send for you.`, w`Rest a while. There'll be need of you soon enough.`] },
                ],
                choices: [
                    { if: { offer: true }, say: w`It will be done.`, next: "accepted", do: [{ work: "accept" }] },
                    { if: { offer: true }, say: w`Not this, I think.`, next: "more" },
                    { if: { offer: false }, say: w`As you wish.`, next: "more" },
                ],
            },
            accepted: {
                say: [w`Good. Go.`, w`We'll hear of it, one way or the other.`, w`Then don't keep us waiting.`],
                choices: "more",
            },
            reported: {
                say: [{ if: { reported: true }, lines: ["{reported}"] }, { lines: [w`Is it? We've heard nothing of it.`] }],
                choices: "more",
            },
            march: {
                say: w`Speak, then. Where would you have us march?`,
                choices: [
                    { if: { march1: true }, say: w`On {march1}.`, next: "heeded", do: [{ counsel: { march: 1 } }] },
                    { if: { march2: true }, say: w`On {march2}.`, next: "heeded", do: [{ counsel: { march: 2 } }] },
                    { if: { march3: true }, say: w`On {march3}.`, next: "heeded", do: [{ counsel: { march: 3 } }] },
                    { say: w`I'll think on it.`, next: "more" },
                ],
            },
            peace: {
                say: w`Peace. With whom?`,
                choices: [
                    { if: { peace1: true }, say: w`With {peace1}.`, next: "heeded", do: [{ counsel: { peace: 1 } }] },
                    { if: { peace2: true }, say: w`With {peace2}.`, next: "heeded", do: [{ counsel: { peace: 2 } }] },
                    { if: { peace3: true }, say: w`With {peace3}.`, next: "heeded", do: [{ counsel: { peace: 3 } }] },
                    { say: w`Forget I spoke.`, next: "more" },
                ],
            },
            warOn: {
                say: w`Bring whom to heel?`,
                choices: [
                    { if: { war1: true }, say: w`{war1}.`, next: "heeded", do: [{ counsel: { war: 1 } }] },
                    { if: { war2: true }, say: w`{war2}.`, next: "heeded", do: [{ counsel: { war: 2 } }] },
                    { if: { war3: true }, say: w`{war3}.`, next: "heeded", do: [{ counsel: { war: 3 } }] },
                    { say: w`Forget I spoke.`, next: "more" },
                ],
            },
            // (The building screen: app/building.js, its words filled in once a plan's chosen)
            build: {
                say: [
                    { if: { plans: true }, lines: [w`The council's walked the borders. Here's where they'd raise towers and garrisons, and what each would cost us. Which first?`, w`Towers, garrisons... the council has its plans, and the stores are never deep enough. Look them over. Which would you have first?`] },
                    { lines: [w`The council sees nowhere we need build just now. Ask again when the borders shift.`, w`Nowhere, for now. We've what we need, or nothing to build it with.`] },
                ],
                choices: [
                    { if: { plans: true }, say: w`Show me the plans.`, next: "planning", do: [{ plans: "open" }] },
                    { say: w`Another time.`, next: "more" },
                ],
            },
            planning: {
                say: ["{planned}"],
                choices: "more",
            },
            rise: {
                say: [
                    { if: { ready: true }, lines: [w`Softly. The people are ready, near enough: {unrest}. Say the word, and we rise.`, w`{unrest}. It's enough, if you're with us. Is it now?`] },
                    { lines: [w`Not yet. {unrest}: rise now and they'd crush us. Do what you can for us, and ask me again.`, w`Softly! No. {unrest}. We'd be hanged by the week's end.`] },
                ],
                choices: [
                    { if: { ready: true }, say: w`Now. We rise!`, next: "heeded", do: [{ counsel: { rise: true } }] },
                    { say: w`Then we wait.`, next: "more" },
                ],
            },
            heeded: {
                say: ["{counsel}"],
                choices: "more",
            },
            war: {
                say: [
                    { if: { serving: true }, lines: [w`We answer to {oppressor} now. We stand against {foes}, because they tell us to.`, w`These are days of {age}, and we serve {oppressor} in them. For now.`] },
                    { lines: [w`These are days of {age}. We stand against {foes}.`, w`{age}. We've {foes} to answer, and answer them we will.`] },
                ],
                choices: "more",
            },
        },
    },
    steward: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { own: false }, lines: [w`The keep's business is with {holder}, stranger. State yours.`] },
                    { if: { keep: false }, lines: [w`{ruler} isn't receiving, not for the likes of you. Not yet. But letters and tithes come to me. What have you?`, w`Steward of the keep. Letters, tithes, petitions: through me. What is it, {player}?`] },
                    { lines: [w`{player}. The keep has use for you, if you want it.`, w`Ah, our {rank}. What can the keep do for you?`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`What else?`, w`Anything more?`, w`Well?`],
                choices: [
                    { if: { due: true }, say: w`I've brought what was asked.`, next: "reported", do: [{ report: true }] },
                    { if: { all: [{ own: true }, { keep: true }, { room: true }] }, say: w`Is there work from the keep?`, next: "offer", do: [{ work: "ask" }] },
                    { if: { armoury: true }, say: w`I'm told the armoury has something for me.`, next: "gift", do: [{ armoury: true }] },
                    { if: { own: true }, say: w`Where do I stand?`, next: "standing" },
                    { say: w`How goes the war?`, next: "war" },
                    FAREWELL,
                ],
            },
            offer: {
                say: [
                    { if: { offer: true }, lines: [w`{offer} The keep pays {reward}.`, w`This, from the keep: {offer} {reward}, on your return.`] },
                    { lines: [w`Nothing for you just now. Come back tomorrow.`, w`The keep's needs are met, for now.`] },
                ],
                choices: [
                    { if: { offer: true }, say: w`I'll do it.`, next: "accepted", do: [{ work: "accept" }] },
                    { if: { offer: true }, say: w`Not this time.`, next: "more" },
                    { if: { offer: false }, say: w`Tomorrow, then.`, next: "more" },
                ],
            },
            accepted: {
                say: [w`Good. I'll note it.`, w`It's written. Go.`],
                choices: "more",
            },
            reported: {
                say: [{ if: { reported: true }, lines: ["{reported}"] }, { lines: [w`I've nothing that says so.`] }],
                choices: "more",
            },
            gift: {
                say: ["{gift}"],
                choices: "more",
            },
            standing: {
                say: [w`You're {rank}, by the keep's reckoning. {standingNext}`],
                choices: "more",
            },
            war: {
                say: [w`Days of {age}. {foes}, and the treasury none the fuller for it.`, w`{age}. We stand against {foes}, and the grain stores are counted twice a day.`],
                choices: "more",
            },
        },
    },
    councillor: {
        start: "greet",
        nodes: {
            greet: {
                say: [w`Hm? Oh. Yes? The council's sitting, you know. More or less.`, w`You'll forgive me: we've been at it since the bells.`, w`Another petitioner? No? Well, then.`],
                choices: [
                    { say: w`Tell me of {ruler}.`, next: "ruler" },
                    { say: w`What does the council say of the war?`, next: "war" },
                    FAREWELL,
                ],
            },
            ruler: {
                say: [w`Between us? {traits}`, w`{traits} But you didn't hear it from me.`],
                choices: [
                    { say: w`What does the council say of the war?`, next: "war" },
                    FAREWELL,
                ],
            },
            war: {
                say: [w`Days of {age}, and {foes} to think of. The council's divided, as ever.`, w`{foes}. Some want more war, some want less. I want my supper.`],
                choices: [
                    { say: w`Tell me of {ruler}.`, next: "ruler" },
                    FAREWELL,
                ],
            },
        },
    },
    sentry: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { own: false }, lines: [w`Keep your hands where I can see them.`, w`One wrong move, stranger.`] },
                    { lines: [w`Move along.`, w`Nothing to see. Move along.`, w`The throne's that way, if you've business there.`] },
                ],
                choices: [
                    { say: w`Who rules here?`, next: "ruler" },
                    FAREWELL,
                ],
            },
            ruler: {
                say: [w`{ruler}. Long may they reign.`, w`{ruler}, of {holder}. Mind your manners in there.`],
                choices: [FAREWELL],
            },
        },
    },
    // A courtesan: warm, teasing, and never quite saying it. What she offers (her company, a
    // dance, what she hears from her callers, a favour to be done) is handed to the game to do;
    // her company's afterglow (host.js COMPANY) is hinted at, as it is by the madam
    courtesan: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    {
                        if: { met: false },
                        lines: [
                            w`Well, look what's wandered up the stairs. I'm {name}. Come in, sweetling, I don't bite. Not unless I'm asked nicely.`,
                            w`There you are. I saw you in the hall and hoped you'd find my door. {name}, at your service. Any service at all.`,
                            w`Don't hover in the doorway, it lets the warm out. I'm {name}. Sit, if you like. The bed's softer than the chair.`,
                        ],
                    },
                    { if: { flag: "company" }, lines: [w`{player}! Back for more? Still got your wind from last time?`, w`There's my favourite caller. Did you run all the way here, {player}? You're hardly out of breath.`] },
                    { if: { flag: "danced" }, lines: [w`{player}! Come to tread on my toes again?`, w`Back for another dance, {player}? My feet have only just forgiven you.`] },
                    { lines: [w`{player}, I was hoping you'd come back.`, w`Back again, {player}? I'll start to think you like me.`, w`Ah, my favourite face. Come in, {player}, come in.`] },
                ],
                choices: "more",
            },
            more: {
                say: [w`So, what'll it be?`, w`What else can I do for you, sweetling?`, w`Well? Don't be shy.`, w`I'm all yours. For now.`],
                choices: [
                    { if: { notFlag: "toldOfHerself" }, say: w`Tell me about yourself.`, next: "herself", do: [{ remember: "toldOfHerself" }] },
                    { say: w`What is it you offer?`, next: "offer" },
                    { say: w`Heard anything interesting lately?`, next: "secretsPrice" },
                    { if: { all: [{ notFlag: "favourAsked" }, { flag: "toldOfHerself" }] }, say: w`You look troubled.`, next: "troubled" },
                    { if: { flag: "favourAsked", notFlag: "locketReturned" }, say: w`About your locket...`, next: "locket" },
                    { say: w`Another time.`, next: "leaving" },
                ],
            },
            herself: {
                say: [
                    w`A fisherman's daughter from the coast, with a laugh too loud for chapel and legs too long for mending nets. {madam} found me singing for pennies on the quay. Now I sing for gold, and only when I feel like it.`,
                    w`I was a lady's maid at the keep, once. The lady's husband liked me better than she did, so here I am. The pay's better, and nobody makes me curtsy.`,
                    w`A miller's girl, run off with a travelling player. He left; I stayed. {madam} says I've a gift for making men forget their troubles. And their purses.`,
                ],
                choices: [
                    { say: w`You've done well for yourself.`, next: "flattered" },
                    { say: w`Do you miss home?`, next: "home" },
                    { say: w`I see.`, next: "more" },
                ],
            },
            home: {
                say: w`Every morning. Then I remember why I left, roll over, and go back to sleep.`,
                choices: "more",
            },
            flattered: {
                say: [w`Flattery will get you everywhere, {player}. Well. Almost everywhere.`, w`Keep talking like that and I'll forget to charge you.`, w`Oh, you're a sweet one. I like sweet ones. They blush.`],
                choices: "more",
            },
            offer: {
                say: [
                    w`Company, sweetling. A fire, a glass of something red, a pair of warm hands for your aching shoulders, and a listening ear. My callers swear they have the wind of a boy of sixteen for an hour after. Whatever happens after that, {madam} doesn't ask and I don't tell.`,
                    w`Company, sweetling, and a little of my magic. A captain told me he ran up the keep's stairs after an hour with me, and had his breath back before the top. Whatever happens after that, {madam} doesn't ask and I don't tell.`,
                ],
                choices: [
                    { say: w`Your company for the evening. (20 gold)`, next: "company", do: [{ company: true, price: 20 }, { remember: "company" }] },
                    { say: w`Just a dance, then.`, next: "dance", do: [{ remember: "danced" }] },
                    { say: w`Just talk.`, next: "more" },
                ],
            },
            company: {
                say: [
                    w`Then close the door behind you, sweetling, and let me take care of the rest. You'll go down those stairs lighter than you came up.`,
                    w`Good choice. Mind the bedpost. And your manners. You'll thank me the next time you've a hill to run up.`,
                ],
                choices: [{ say: w`(Close the door.)`, next: null }],
            },
            dance: {
                say: [w`No music? Then I'll hum. There. One, two, three... you're lighter on your feet than you look.`, w`Hands where I can see them. Lower. Not that low. There, now we're dancing.`],
                choices: [
                    { say: w`You're a fine dancer yourself.`, next: "flattered" },
                    { say: w`That'll do for me.`, next: "more" },
                ],
            },
            secretsPrice: {
                say: w`Men tell me all sorts, lying back with their eyes closed. But secrets aren't free, sweetling.`,
                choices: [
                    { say: w`For your trouble. (5 gold)`, next: "secrets", do: [{ pay: 5 }, { learn: "courtesanRumours" }] },
                    { say: w`Keep them, then.`, next: "more" },
                ],
            },
            secrets: {
                say: [
                    w`A captain of the watch told me, between sighs, that the east gate's left unbarred on market nights. For a price.`,
                    w`One of the miller's men swears there's a purse of gold under the millstone. Men swear a great many things up here.`,
                    w`{greybeard} isn't half the fool he plays. He was a sergeant once, and he still has friends up at the keep.`,
                    w`A merchant cried in his sleep about the ruins east of town. Something down there frightened him more than his wife does.`,
                ],
                choices: [
                    { if: { notKnows: "orc" }, say: w`Anything about an orc?`, next: "orc", do: [{ learn: "orc" }] },
                    { say: w`Tell me another. (5 gold)`, next: "secrets", do: [{ pay: 5 }] },
                    { say: w`Thank you.`, next: "more" },
                ],
            },
            orc: {
                say: w`The farmers won't stop talking about it. Out in the fields north-west, big as a barn door and twice as ugly. Stay out of its sight, sweetling. I'd hate to see that face spoiled.`,
                choices: "more",
            },
            troubled: {
                say: w`Am I? It's nothing. Only... a merchant took my mother's locket as surety against a debt I paid him twice over, and he won't give it back. Silver, with a shell on the lid. It's all I have of her.`,
                choices: [
                    { say: w`I'll get it back for you.`, next: "promise", do: [{ remember: "favourAsked" }, { quest: "locket", step: "accepted" }] },
                    { say: w`Who is this merchant?`, next: "merchant" },
                    { say: w`That's not my business.`, next: "unkind" },
                ],
            },
            merchant: {
                say: w`Fat as a Michaelmas goose, rings on every finger, lodges by the market square. He'll say he's never heard of me. He's heard of me.`,
                choices: [
                    { say: w`I'll get it back for you.`, next: "promise", do: [{ remember: "favourAsked" }, { quest: "locket", step: "accepted" }] },
                    { say: w`I'll think about it.`, next: "more" },
                ],
            },
            promise: {
                say: w`You would? Oh, you sweet thing. Bring it back to me and I'll show you just how grateful a girl can be. With a song. To start with.`,
                choices: "more",
            },
            unkind: {
                say: w`No. No, I suppose it isn't. Forget I said anything.`,
                choices: "more",
            },
            locket: {
                say: [
                    // (The game lets the player know it once they have it: for now, never)
                    { if: { knows: "locketFound" }, lines: [w`You found it! Come here, you. No, closer.`] },
                    { lines: [w`Any luck with that merchant? Silver, with a shell on the lid. Don't let him fob you off with tin.`, w`He's still got it, hasn't he? Men like him never let go of anything shiny.`] },
                ],
                choices: [
                    { if: { knows: "locketFound" }, say: w`Here it is.`, next: "returned", do: [{ remember: "locketReturned" }, { quest: "locket", step: "returned" }] },
                    { say: w`I'm working on it.`, next: "more" },
                ],
            },
            returned: {
                say: w`My mother's locket. I never thought I'd hold it again. Whatever you want tonight, sweetling, it's on the house.`,
                choices: "more",
            },
            leaving: {
                say: [w`Don't keep me waiting too long.`, w`You know where to find me.`, w`Leaving so soon? Pity.`],
                choices: [{ say: w`Farewell.`, next: null }],
            },
        },
    },
});

/** Conversations of their own, by id, for folk who don't talk just as their role does. */
export const OWN_TREES = Object.freeze({
    greybeard: {
        start: "greet",
        nodes: {
            greet: {
                say: [
                    { if: { met: false }, lines: [w`Sit down, sit down. {name}'s the name. Did I ever tell you about the siege of Harrowmere?`] },
                    { lines: [w`Ah, it's you. Where was I? The siege, yes.`] },
                ],
                choices: [
                    { say: w`The siege of Harrowmere?`, next: "siege" },
                    { say: w`Buy you a drink? (2 gold)`, next: "drink", do: [{ buy: "ale", price: 2, for: "them" }] },
                    { say: w`Another time, old-timer.`, next: null },
                ],
            },
            siege: {
                say: w`Forty days we held the wall. Forty! We were eating our boots by the end. Good boots, too.`,
                choices: [
                    { say: w`What happened then?`, next: "gate" },
                    { say: w`I really must be going.`, next: null },
                ],
            },
            gate: {
                say: w`Then the orcs came over the wall, and I held the gate with nothing but a spoon and some very bad language. Orcs can't abide bad language.`,
                choices: [
                    { say: w`Orcs? Like the one in the fields?`, next: "advice", do: [{ learn: "orc" }] },
                    { say: w`A spoon?`, next: "spoon" },
                ],
            },
            spoon: {
                say: w`A big spoon. Don't laugh. It's on the wall at home.`,
                choices: [
                    { say: w`Of course it is.`, next: "advice" },
                    FAREWELL,
                ],
            },
            advice: {
                say: w`Just the same sort. Big, slow to turn, quick to swing. Get round behind it, and don't stand where it's looking. That's all the wisdom I've got. That, and never eat your boots.`,
                choices: [{ say: w`Thanks, old-timer.`, next: null, do: [{ remember: "gaveAdvice" }] }],
            },
            drink: {
                say: w`You're a good sort. Now, where was I?`,
                choices: [
                    { say: w`The siege.`, next: "siege" },
                    FAREWELL,
                ],
            },
        },
    },
});

/** The conversation someone has: their own, or their role's (null for none). */
export function treeFor({ id, role, talk = null }) {
    return OWN_TREES[id] ?? TREES[talk] ?? TREES[role] ?? null;
}

/**
 * A talk under way with someone: what they're saying (`line`), what the player can say back
 * (`choices`), and choosing one (`choose`), until it ends (`ended`).
 */
export class Conversation {
    /**
     * @param {object} tree - A tree (TREES, OWN_TREES).
     * @param {object} options
     * @param {object} options.speaker - Who's talking: { id, name, title } (name as "Given Byname").
     * @param {object} [options.player] - { name }.
     * @param {string} [options.place] - Where they're talking (the tavern's name), for {place}.
     * @param {object} [options.names] - The folk's given names, by id, for {madam} and the like.
     * @param {object} [options.memory] - What they remember of the player: { talks, flags }
     *     (changed as the talk goes: kept by the game).
     * @param {Set<string>} [options.knowledge] - What the player knows (added to as they learn).
     * @param {Variety} [options.variety] - Their lines said last (never the same twice running).
     * @param {Function} [options.onEffect] - Called with each thing done in the world (a choice's
     *     `do` that isn't remembering or learning) and the speaker.
     * @param {Function} [options.check] - Asked whether a condition this doesn't know holds.
     */
    constructor(tree, { speaker, player = { name: w`stranger` }, place = PLACE, names = {}, memory = { talks: 0, flags: [] }, knowledge = new Set(), variety = new Variety(), onEffect = () => {}, check = () => true }) {
        this.tree = tree;
        this.place = place;
        this.speaker = speaker;
        this.player = player;
        this.names = names;
        this.memory = memory;
        this.knowledge = knowledge;
        this.variety = variety;
        this.onEffect = onEffect;
        this.check = check;

        /** Whether they'd met the player before this talk. */
        this.met = memory.talks > 0;
        memory.talks += 1;
        memory.flags ??= [];

        this.node = null;
        this.line = "";
        this.choices = [];
        this.#go(tree.start ?? "greet");
    }

    /** Has the talk ended? */
    get ended() {
        return this.node === null;
    }

    /**
     * Say one of the choices back (an index into `choices`): do what it does, and go on to what
     * comes next (or end). Returns the choice, or null (no such choice, or already ended).
     */
    choose(index) {
        const choice = this.choices[index];

        if (!choice || this.ended) {
            return null;
        }

        for (const effect of choice.effects) {
            this.#do(effect);
        }

        this.#go(choice.next);

        return choice;
    }

    /**
     * Say what it's at again, as things now are (what came of something done, heard a moment
     * later: docs/WAR.md M11): the same line, filled in afresh, if its lines still hold (else one
     * of those that do), and its choices as they now hold.
     */
    retell() {
        if (!this.ended) {
            this.#go(this.node, { again: true });
        }
    }

    /** Does a condition hold now? */
    holds(condition) {
        if (!condition) {
            return true;
        }

        const flags = this.memory.flags;

        return Object.entries(condition).every(([key, value]) => {
            switch (key) {
                case "met":
                    return this.met === value;
                case "flag":
                    return flags.includes(value);
                case "notFlag":
                    return !flags.includes(value);
                case "knows":
                    return this.knowledge.has(value);
                case "notKnows":
                    return !this.knowledge.has(value);
                case "all":
                    return value.every((each) => this.holds(each));
                case "any":
                    return value.some((each) => this.holds(each));
                case "not":
                    return !this.holds(value);
                default:
                    return this.check({ [key]: value }, this.speaker) !== false;
            }
        });
    }

    /**
     * Fill in a line's words ({player}, {name}, {madam}...): English, and remembered, so the
     * page can say the line in the player's language, filled with the same (core/words.js
     * `filled`).
     */
    fill(text) {
        const given = this.speaker.name.split(" ")[0];
        const words = { player: this.player.name, name: given, fullName: this.speaker.name, title: this.speaker.title, place: this.place, keeper: this.names.keeper ?? this.names.madam };

        // (One list of what fills it: this talk's own words first, where there are any, then the
        // folk's names and the game's)
        const names = { ...this.names };

        for (const [word, value] of Object.entries(words)) {
            if (value !== undefined && value !== null) {
                names[word] = value;
            }
        }

        return filled(text, names);
    }

    // Go to a node (null: the end), saying one of its lines and offering its choices
    #go(id, { again = false } = {}) {
        const node = id === null ? null : this.tree.nodes[id];

        if (!node) {
            this.node = null;
            this.line = "";
            this.choices = [];

            return;
        }

        this.node = id;

        // Its lines: the first group whose condition holds, or all of them
        const say = typeof node.say === "string" ? [node.say] : node.say ?? [];
        const lines = typeof say[0] === "object" ? say.find((group) => this.holds(group.if))?.lines ?? [] : say;
        const pick = again && lines === this.said?.lines ? this.said.pick : lines.length ? this.variety.next(`${this.speaker.id}:${id}`, lines.length) : 0;

        this.said = { lines, pick };
        this.line = lines.length ? this.fill(lines[pick]) : "";

        // Its choices (or another node's), those that hold now; with none, just goodbye
        const choices = typeof node.choices === "string" ? this.tree.nodes[node.choices]?.choices ?? [] : node.choices ?? [];
        const open = choices.filter((choice) => this.holds(choice.if));

        this.choices = (open.length ? open : [FAREWELL]).map((choice) => ({
            text: this.fill(choice.say),
            next: choice.next ?? null,
            ends: (choice.next ?? null) === null,
            effects: choice.do ?? [],
        }));
    }

    // Do what a choice does: remember, forget or learn something here; anything else in the world
    #do(effect) {
        const flags = this.memory.flags;

        if (effect.remember) {
            if (!flags.includes(effect.remember)) {
                flags.push(effect.remember);
            }
        } else if (effect.forget) {
            this.memory.flags = flags.filter((flag) => flag !== effect.forget);
        } else if (effect.learn) {
            this.knowledge.add(effect.learn);
        } else {
            this.onEffect(effect, this.speaker);
        }
    }
}
