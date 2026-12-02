// The pack: a panel over the game (opened with its button, or I) showing what the player's grown
// into and what they carry (core/progress.js), in two tabs:
// - Gear: a paperdoll, their character (drawn live by the game: `dollView`) with a slot for each
//   part of them round it (core/gear.js GEAR_SLOTS), the off hand greyed out behind a two-handed
//   weapon; the totals of all they wear and have grown into, the sets they wear and who they pass
//   for; and what they carry, two pages of slots, each a stack of things alike, sorted at a tap;
// - Skills: each skill's rank and title, how far to the next, what makes it grow, what it's brought.
// Trading with a shopkeeper (from their talk), it has two tabs across its top instead: Buy (as
// it opens), the shop's wares under their kinds (weapons, what's worn, jewellery, draughts,
// tomes...), the commoner made first, each to buy; and Sell, what the player carries, each with
// what it fetches and a button to sell it (what that shop won't buy greyed, and why). Trading
// with another player (face to face: core/host.js), it shows what each offers: what they carry is
// offered (as many as they like), or taken back, and gold; once both agree, it changes hands.
//
// A thing is tapped to see what it is (app/gearinfo.js: its name in the colour of its make, what
// it does, its set; gear in the pack compared with what's worn), in a card beside it (over the
// paperdoll, where there's room) with buttons for what can be done with it (a weapon or body
// armour one of the player's hired adventurers could wear, Give to them: `giveTo`); one used, or a
// tap anywhere else (or its ×, or Escape), and the card goes. In a list (a shop's wares, what's carried to sell, what's offered
// in a trade) a row's tapped to open what it is beneath it, a shop's ware with what's rolled on it
// as it's bought and what buying and putting it on would change. Held, a piece of gear goes on (or, worn, comes off, back into the pack); anything else
// held (or right-clicked) opens a wheel of what can be done with it, like the action wheel
// (app/wheel.js): use it, put it on an action wheel, split the stack, sell it (trading), throw it
// away, or drop it. Dragged onto another slot of the pack, a stack moves there (onto things
// alike, it's put together with them; onto others, the two swap); a piece of gear dragged onto
// the paperdoll goes on there, and one worn dragged back to the pack comes off. Double-clicked,
// gear goes on or comes off.
//
// At the great chest in an adventurers' guild (core/strongroom.js), it shows the player's stash
// (core/progress.js STRONGROOM) and what they carry together: side by side where there's room
// across, the stash over the pack where there isn't (a phone held upright). The stash's tabs run
// along its top, those still to buy locked, their price on them; one tapped is asked about in the
// panel itself (Buy, or Not now). A thing clicked, on either side, is sent across: onto a stack of
// things alike there, or into the first free place (the pack's, on whichever page; the tab
// shown's). Dragged, it goes where it's let go: a place on either side, or another tab (held over
// a tab, the stash turns to it, as the pack's pages turn). What a thing is can be seen without
// moving it: a mouse left over it a moment shows its card, gone as the mouse moves off; under a
// finger the first tap shows its card (with Take out, or Put in the stash) and a second tap on it
// sends it across; held, or right-clicked, its card too. Sort puts the tab shown in order, and Stow alike puts into it everything
// carried that stacks with what it holds already.
//
// Junk (core/progress.js isJunk; docs/GAME.md *Junk*): anything carried that sells somewhere can
// be marked as junk, or not, in its card (Mark as junk, Not junk), on its wheel (SW), with J (what
// the pointer's over, or else what's chosen) or a controller's Triangle (what's in focus). What's
// marked shows a tag on its slot (in the pack and the stash) and on its row on a shop's Sell tab,
// and its card says so. On every shop's Sell tab, Sell all junk sells all the junk that shop buys
// at once, asked first in the panel itself with what it comes to ("Sell 12 things for 340 gold?":
// Sell, or Not now); what it won't buy is said, still junk, for a shop that will.
//
// Crafting (docs/CRAFTING.md: core/crafting.js, app/craftinfo.js): at a crafter's (core/recipes.js
// CRAFTERS), a third tab, Craft, beside Buy and Sell: everything it makes, by piece under where it
// goes, each piece's main materials in their makes' colours, what the pack's short of for each
// greyed and said (never hidden). One chosen shows the piece's three slots, each one's choices from
// what's carried (never the stash's: the main material, a second, an essence if the player likes),
// the chosen ingredient's card a tap away; and the piece shown before it's made: its make, its
// name, each power and the range it'll come out in, a legendary weapon's effect, the fee and what
// its ingredients are worth; Craft makes it at once (refused, why's said in the panel), and the
// piece made is shown. On the Sell tab there, a piece the crafter breaks down has Break down in its
// row, saying first what comes back; and Break down all junk sits under Sell all junk, asked once
// in the panel with what comes back. Escape (a controller's Circle) goes back from a piece to the
// list; L1 and R1 turn Buy, Sell and Craft; a main material held (right-clicked, or a controller's
// Square) shows its card.
//
// It only shows and asks: what's done is the host's (core/host.js commands), through the game.

import { GEAR_SLOTS } from "../core/gear.js";
import { alike, PACK_PAGE, PACK_SIZE } from "../core/progress.js";
import { listed } from "./bestiary.js";
import { yieldsSaid } from "./craftinfo.js";
import { MAKES, rarityOf } from "./gearinfo.js";
import { ICONS, iconOf, ITEM_ICONS, useDefs } from "./icons.js";
import { HOLD_MS } from "./press.js";
import { ActionWheel, directionOf, flickReach } from "./wheel.js";

// A thing offered in a trade, whole (core/host.js #offer): what it is, not how the pack shows it
const THING_KEYS = ["id", "quality", "boost", "level", "people", "bonuses", "affixes", "name", "effect", "unique"];
const thingOf = (item) => Object.fromEntries(THING_KEYS.filter((key) => item[key] !== undefined && item[key] !== null).map((key) => [key, item[key]]));

// A long press on a thing (HOLD_MS, as everywhere: app/press.js) puts it on or takes it off (or
// opens its wheel); a finger this far (px) from where it went down is dragging it (or, with the
// wheel open, has flicked)
const DRAG = 8;

// At the stash, a mouse left over a thing this long (ms) shows what it is, in its card, till it's
// moved off it
const HOVER_MS = 250;
const FLICK = 30;

// The card for what's tapped in the pack: at most this wide (px), and this far from it; beside it
// only with at least ABOUT_SIDE (px) of room
const ABOUT_WIDTH = 330;
const ABOUT_GAP = 12;
const ABOUT_SIDE = 220;

// Where each thing that can be done with something goes on its wheel
const PLACES = { use: "n", onWheel: "ne", split: "e", sell: "se", offer: "se", discard: "s", junk: "sw", drop: "w", toss: "nw" };

// Where each slot is round the paperdoll: down its left, down its right, and along its foot
const DOLL = Object.freeze({ left: ["head", "chest", "bracers", "legs", "mainHand"], right: ["amulet", "cloak", "gloves", "belt", "offHand"], foot: ["ring1", "boots", "ring2"] });

// What each slot's called on the paperdoll (short enough for its tile)
const SHORT = Object.freeze({ mainHand: "Weapon" });

// A padlock, on a tab of the stash still to buy
const LOCK = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/></svg>';

// A tag tied on, on a thing marked as junk (its slot's corner, its row on the Sell tab)
const JUNK_TAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12 L8.5 5 H22 V19 H8.5 Z" fill="currentColor" stroke="#1d1a16" stroke-width="1.6" stroke-linejoin="round"/><circle cx="8.5" cy="12" r="2" fill="#1d1a16"/></svg>';

// Gold as it's shown at the stash: 10,000 (the same in every browser, whatever its language)
const thousands = (gold) => String(gold).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

// How many things, in words: "one thing", "12 things"
const thingsSaid = (count) => (count === 1 ? "one thing" : `${count} things`);

// How fine a crafter works (core/recipes.js CRAFTERS `best`), in words: "up to masterwork"
const UP_TO = Object.freeze({ common: "the common", fine: "fine", masterwork: "masterwork", rare: "the rare", veryRare: "the very rare", legendary: "the legendary" });

// What stands for each slot when nothing's in it, faintly
const PLACEHOLDERS = Object.freeze({ head: "nasalHelm", amulet: "amulet", cloak: "travelCloak", chest: "mail", bracers: "bracers", gloves: "gloves", belt: "belt", legs: "trousers", boots: "leatherBoots", ring1: "ring", ring2: "ring", mainHand: "sword", offHand: "roundShield" });

const element = (tag, className, text = "") => Object.assign(document.createElement(tag), { className, textContent: text });

function button(text, onClick, { label = text, disabled = false, className = "pack-button" } = {}) {
    const each = element("button", className, text);

    each.type = "button";
    each.disabled = disabled;
    each.setAttribute("aria-label", label);
    each.addEventListener("click", onClick);

    return each;
}

// A thing's icon, as SVG (a uniform's piece in its people's colours)
const icon = (item, size = 40) => `<svg viewBox="-24 -24 48 48" width="${size}" height="${size}" aria-hidden="true">${typeof item === "string" ? (ITEM_ICONS[item] ?? "") : iconOf(item)}</svg>`;

// What a thing is and does, in a card (app/gearinfo.js describe; or, not gear, what it does): its
// name in the colour of its make (`named`; not where it's beside it already, with `count`), what
// kind of thing it is and how well made, what it does, what's rolled on it as it's bought (a
// shop's), what putting it on would change (headed `compare`), and what it sells for (`worth`)
function card(thing, { named = true, count = 1, compare = "Put on instead of what's worn:", worth = false } = {}) {
    const info = thing.info ?? null;
    const quality = thing.quality ?? "common";
    const rarity = rarityOf({ id: thing.id, quality, unique: thing.unique });
    const box = element("div", `pack-card rarity-${rarity}`);

    if (named) {
        const title = element("p", "pack-what");

        title.append(element("strong", `pack-name rarity-${rarity}`, `${thing.label}${count > 1 ? ` ×${count}` : ""}`));
        box.append(title);
    }

    if (info?.kind) {
        box.append(element("p", "pack-kind", `${info.kind}${rarity !== "common" ? ` · ${MAKES[rarity] ?? rarity}` : ""}`));
    }

    if (info?.lines.length) {
        const lines = element("ul", "pack-lines");

        lines.append(...info.lines.map(({ text, tone }) => element("li", `tone-${tone}`, text)));
        box.append(lines);
    } else if (!info && thing.about) {
        // (What a thing that isn't gear does: "Heals 25 hit points.")
        box.append(element("p", "pack-does", thing.about));
    }

    if (info?.rolls) {
        const rolls = element("ul", "pack-rolls");

        rolls.append(
            element("li", "pack-rolls-title", info.rolls.title),
            ...info.rolls.choices.map(({ name, text }) => {
                const choice = element("li", "tone-roll");

                choice.append(element("span", "pack-roll-name", name), document.createTextNode(` ${text}`));

                return choice;
            }),
        );
        box.append(rolls);
    }

    if (compare && info?.compare?.length) {
        const changes = element("ul", "pack-compare");

        changes.append(element("li", "pack-compare-title", compare), ...info.compare.map(({ text, tone }) => element("li", `tone-${tone}`, text)));
        box.append(changes);
    }

    // (Marked as junk by the player: core/progress.js isJunk)
    if (thing.junk) {
        box.append(element("p", "pack-junk-note", "Marked as junk: Sell all junk sells it from your pack at any shop that buys it."));
    }

    if (worth && info?.price) {
        box.append(element("p", "pack-worth", `Sells for ${info.price} gold${count > 1 ? " each" : ""}`));
    }

    return box;
}

export class PackPanel {
    /** @param {HTMLElement} root - The #hud screen (index.html). */
    constructor(root) {
        this.panel = element("section", "pack");
        this.panel.hidden = true;
        this.panel.setAttribute("role", "dialog");
        this.panel.setAttribute("aria-labelledby", "packtitle");

        const header = element("header", "pack-header");

        this.title = element("h2", "pack-title", "Pack");
        this.title.id = "packtitle";
        this.tabs = element("div", "pack-tabs");
        this.tabs.setAttribute("role", "tablist");
        this.gold = element("p", "pack-gold");
        this.close = element("button", "pack-close");
        this.close.type = "button";
        this.close.setAttribute("aria-label", "Close");
        this.close.title = "Close (Esc)";
        this.close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
        this.close.addEventListener("click", () => this.onClose());
        header.append(this.title, this.tabs, this.gold, this.close);

        // (Trading with a shopkeeper: Buy and Sell, across the top)
        this.modes = element("div", "pack-modes");
        this.modes.setAttribute("role", "tablist");
        this.modes.setAttribute("aria-label", "Buy or sell");
        this.modes.hidden = true;

        this.body = element("div", "pack-body");
        this.panel.append(header, this.modes, this.body);
        root.append(this.panel);

        // What's tapped in the pack (or worn), in a card beside it: kept in place as the pack's
        // scrolled or the screen turned; gone at a tap anywhere else in the panel
        this.about = element("div", "pack-about");
        this.about.hidden = true;
        this.about.setAttribute("role", "group");
        this.about.setAttribute("aria-label", "What it is");
        this.panel.append(this.about);
        this.body.addEventListener("scroll", () => this.#placeAbout(), { passive: true });
        this.resized = () => this.#placeAbout();
        globalThis.addEventListener?.("resize", this.resized);
        this.panel.addEventListener("pointerdown", (event) => {
            if (!this.about.hidden && !event.target.closest?.(".pack-about, .pack-cell, .doll-slot, .pack-ask")) {
                this.#select(null);
            }
        });

        // Where the game draws the player on the paperdoll (dragged, they turn round)
        this.dollView = element("div", "doll-view");
        this.dollView.setAttribute("aria-label", "You, as you're dressed");
        this.dollView.setAttribute("role", "img");
        this.#listenTurning();

        // A thing's wheel, over the panel (its slices clicked, when it's opened by a click)
        this.wheel = new ActionWheel(root);
        this.wheel.element.classList.add("item-wheel");
        this.wheel.element.addEventListener("click", (event) => {
            const slice = event.target.closest?.(".slice[data-action]");

            if (slice && this.wheel.element.classList.contains("clickable")) {
                this.#choose(slice.dataset.action);
            }
        });

        // How many? (to split off, sell or drop)
        this.ask = element("div", "pack-ask");
        this.ask.hidden = true;
        this.ask.setAttribute("role", "dialog");
        this.ask.setAttribute("aria-label", "How many");
        this.panel.append(this.ask);

        this.view = null;
        this.tab = "gear";
        this.trading = "buy";
        this.page = 0;
        // (At the stash: the tab still to buy asked about ({ tab, why: why it couldn't be bought,
        // if it was refused }), or null)
        this.buying = null;
        // (On a shop's Sell tab: Sell all junk asked about ({ why: why it couldn't be sold, if it
        // was refused }), or null)
        this.junkAsk = null;
        // (At a crafter's: the piece chosen on the Craft tab ({ base, using: an ingredient's id for
        // each slot, or null }), or null for the list; the piece just made ({ item, info }); why the
        // last Craft was refused; breaking down asked about, on the Sell tab ({ index, count } for
        // a stack, or { junk: true }, and `why` it was refused); and the tab to open on, asked for
        // by the game (openOn))
        this.recipe = null;
        this.made = null;
        this.craftWhy = null;
        this.salvageAsk = null;
        this.wanted = null;
        // (A thing marked as junk, or not, by a key or a controller: its slot or row given the
        // focus back once it's shown again, { index })
        this.refocus = null;
        this.selected = null;
        this.peeking = null;
        this.peeks = new WeakMap();
        this.press = null;
        this.target = null;
        this.asking = null;

        // Clicking away from a wheel opened by a click closes it
        this.away = (event) => {
            if (this.wheel.open && this.wheel.element.classList.contains("clickable") && !this.wheel.element.contains(event.target)) {
                this.#closeWheel();
            }
        };
        document.addEventListener("pointerdown", this.away, { capture: true });

        /**
         * What the player asks (the game does it): a command for the host (core/host.js: equip,
         * unequip, use, buy, sell, arrange, sort, split, discard, drop; trading with another
         * player, offer, agree and cancel), a thing to put on an action wheel (its id), the
         * paperdoll turned (by an angle, radians), and to close; and a page turned (to hear it).
         * At the stash, its commands too (core/host.js "strongroom": `then` hears what came of
         * one, { ok, words }: why not, said), and a tab of it turned to (`onTab`, from 0). A thing
         * marked as junk, or not ("markJunk"), and all the junk sold ("sellJunk", with what the
         * player was shown: its `price` and `count`; `then` as the stash's). At a crafter's,
         * a piece made ("craft", { base, using, fee }: what was shown), gear broken down ("salvage",
         * { index, count }) and all the junk ("salvageJunk", { count }: as shown), `then` as the
         * stash's (a piece made, the result's `item`).
         */
        this.onCommand = () => {};
        this.onWheel = () => {};
        this.onTurn = () => {};
        this.onClose = () => {};
        this.onPage = () => {};
        this.onTab = () => {};
    }

    get open() {
        return !this.panel.hidden;
    }

    /**
     * The tab to open a shop's trade on, the next time it's shown ("buy", "sell", or at a
     * crafter's "craft": the game's openCrafting, a keeper's "What can you make?").
     */
    openOn(mode) {
        this.wanted = mode;
    }

    /** Whether the paperdoll's showing (the game draws the player in `dollView` while it is). */
    get showingDoll() {
        return this.open && this.dollView.isConnected;
    }

    /**
     * Show (or show again) what the player has: { gold, skills: [{ tree, name, rank, title, xp,
     * from, to, grows, ability }], gear: [{ slot, label, item, info, locked, only }] (a slot each:
     * core/gear.js GEAR_SLOTS; what's in it, and gearinfo.js's description of it; `locked`: the
     * off hand behind a two-handed weapon; `only`: what alone it takes), totals (gearinfo.js
     * totals), pack: [a slot each: null, or { id, quality, count, label, about, use ("Drink",
     * "Eat", "Read", "Apply"), aimed (a spell's scroll: read at someone), equip ("Wear", "Wield"), takes (the slot a piece goes in), price (each, sold),
     * wanted (whether the shop being traded with buys it), junk (marked as junk), junkable (whether it
     * can be: it sells somewhere), info }], shop: null or { name, wares:
     * [{ item, label, price, affordable, kind (what it's shown under), left (how many today, of
     * a shop with a daily stock) }] (in the order shown), special (its daily special, or null: {
     * item (as it is, rolls and all), label, price, affordable, left (whether it's still to be
     * had), about, info }),
     * unwanted (what it won't buy, said, or null), junk: { marked (stacks marked as junk), count
     * and price (what of it they buy, and for how much in all: core/progress.js junkSale), left
     * (how many things they won't buy), kept (those, in words) } }, trade: null or (trading
     * with another player) { name, mine, theirs (what each offers: { gold, items: [{ id, quality,
     * count, label }] }), agreed: { mine, theirs }, rev (which offers these are: the host's count of
     * them, said back in agreeing, so an offer changed meanwhile isn't agreed to unseen) } },
     * strongroom: null or (open at its chest) { tab (the one shown, from 0), size, price (of a
     * tab still to buy), tabs: [{ open, used (how many places hold something), next (still to
     * buy: whether it's the next) }], slots (the tab shown's places, each as the pack's are) }.
     */
    show(view) {
        const { gold, pack, shop, trade = null, strongroom = null } = view;

        // (Trading with a shopkeeper anew: buying first, or the tab asked for (openOn), nothing
        // open; at a crafter's, the list of what it makes)
        if (shop && (this.wanted || this.view?.shop?.name !== shop.name)) {
            this.trading = this.wanted === "sell" || (this.wanted === "craft" && shop.craft) ? this.wanted : "buy";
            this.peeking = null;
            this.recipe = null;
            this.made = null;
            this.craftWhy = null;
            this.salvageAsk = null;
        }

        this.wanted = null;

        // (No longer at a crafter's: nothing of its own open)
        if (!shop?.craft) {
            this.recipe = null;
            this.made = null;

            if (this.trading === "craft") {
                this.trading = "buy";
            }
        }

        // (Breaking down asked about: no longer, with nothing there now, or nothing it breaks down)
        if (this.salvageAsk && (this.salvageAsk.junk ? !shop?.salvage?.count : !pack[this.salvageAsk.index]?.salvage)) {
            this.salvageAsk = null;
        }

        // (Opened anew: from the top)
        const opened = this.panel.hidden;

        useDefs();
        this.view = view;
        this.title.textContent = shop ? `Trading with ${shop.name}` : trade ? `Trading with ${trade.name}` : strongroom ? "Stash" : "Pack";
        this.gold.textContent = `${strongroom ? thousands(gold) : gold} gold`;
        this.panel.hidden = false;
        this.panel.classList.toggle("trading", Boolean(shop || trade));
        this.panel.classList.toggle("bartering", Boolean(trade));
        this.panel.classList.toggle("stashing", Boolean(strongroom));

        if (shop || trade || strongroom) {
            this.tab = "gear";
        }

        if (this.selected?.index !== undefined && !pack[this.selected.index]) {
            this.selected = null;
        }

        // (A place of the stash chosen: gone with what's in it, or with its tab turned from)
        if (this.selected?.place !== undefined && (!strongroom || this.selected.tab !== strongroom.tab || !strongroom.slots[this.selected.place])) {
            this.selected = null;
        }

        // (A tab asked about bought, or the stash shut)
        if (this.buying && (!strongroom || strongroom.tabs[this.buying.tab]?.open)) {
            this.buying = null;
        }

        // (Sell all junk asked about: no longer, with the shop shut or nothing left it buys)
        if (this.junkAsk && !shop?.junk?.count) {
            this.junkAsk = null;
        }

        if (this.selected?.slot && !view.gear.find(({ slot }) => slot === this.selected.slot)?.item) {
            this.selected = null;
        }

        this.page = Math.max(0, Math.min(Math.ceil(PACK_SIZE / PACK_PAGE) - 1, this.page));
        this.#showTabs();

        if (opened) {
            this.body.scrollTop = 0;
        }

        this.#render();
        this.#focusAgain();
    }

    hide() {
        this.#closeWheel();
        this.#endAsk(null);
        this.#endPress();
        this.#dolled(false);
        this.panel.hidden = true;
        this.selected = null;
        this.peeking = null;
        this.buying = null;
        this.junkAsk = null;
        this.refocus = null;
        this.recipe = null;
        this.made = null;
        this.craftWhy = null;
        this.salvageAsk = null;
        this.about.hidden = true;
    }

    /**
     * Put away what's open to see what it is (the card, or a row's; at the stash, a tab asked
     * about; Sell all junk or breaking down asked about); or, with none, back from a piece chosen
     * at a crafter's to all it makes: whether anything was.
     */
    unpeek() {
        const open = !this.about.hidden || this.peeking !== null || this.buying !== null || this.junkAsk !== null || this.salvageAsk !== null;

        if (!open && this.recipe) {
            this.#chooseRecipe(null);

            return true;
        }

        if (this.buying !== null) {
            this.#askToBuy(null);
        }

        if (this.junkAsk !== null) {
            this.#askJunk(false);
        }

        if (this.salvageAsk !== null) {
            this.#askSalvage(null);
        }

        if (!this.about.hidden) {
            this.#select(null);
        }

        if (this.peeking !== null) {
            this.#peek(null);
        }

        return open;
    }

    /**
     * J (app/keys.js "junk"): the thing in the pack the pointer's over (a slot, or its row on a
     * shop's Sell tab), or else the one in focus, or else the one chosen, marked as junk, or not.
     * Whether there was one.
     */
    junkKey() {
        const pointed = this.panel.querySelector(".pack-cell:hover, .selling .pack-row:hover");
        const focused = this.panel.contains(document.activeElement) ? document.activeElement : null;
        const chosen = this.selected?.index !== undefined ? this.body.querySelector(`.pack-cell[data-index="${this.selected.index}"]`) : null;

        const target = [pointed, focused, chosen].find((each) => this.canJunk(each));

        return target ? this.junkAt(target) : false;
    }

    /**
     * A thing in the pack (`element`: its slot, or anything in its row on a shop's Sell tab; not
     * the stash's) marked as junk, or not: J, and a controller's Triangle (app/padplay.js). Whether
     * it was one. In focus (a controller's, the keys'), it's given the focus back once it's shown
     * again.
     */
    junkAt(element) {
        const index = this.#carriedAt(element);

        if (index === null || !this.view.pack[index].junkable) {
            return false;
        }

        const at = element.closest(".pack-cell, .pack-row");

        this.refocus = at.contains(document.activeElement) ? { index, row: at.classList.contains("pack-row") } : null;
        this.#do("junk", index);

        return true;
    }

    /** Whether something (as junkAt has it) is a thing carried that can be marked as junk, or not. */
    canJunk(element) {
        const index = this.#carriedAt(element);

        return index !== null && Boolean(this.view.pack[index].junkable);
    }

    // What's carried an element is (its slot of the pack, or in its row on a shop's Sell tab: not
    // a place in the stash), its slot; or null
    #carriedAt(element) {
        const at = this.open && element?.closest?.(".pack-cell:not(.stash-cell), .selling .pack-row");
        const index = at && this.panel.contains(at) ? Number(at.dataset.index) : NaN;

        return Number.isInteger(index) && this.view?.pack[index] ? index : null;
    }

    // A thing marked as junk by a key or a controller, shown again: the focus back on its slot (or
    // its row), as it was before the pack was drawn again
    #focusAgain() {
        const again = this.refocus;

        this.refocus = null;

        if (again) {
            const at = again.row ? this.body.querySelector(`.selling .pack-row[data-index="${again.index}"] .pack-peek`) : this.body.querySelector(`.pack-cell[data-index="${again.index}"]:not(.stash-cell)`);

            at?.focus({ preventScroll: true, focusVisible: true });
        }
    }

    // The paperdoll showing (or not): the panel clear round it, and what's under the panel (the
    // minimap) out of sight through it
    #dolled(on) {
        this.panel.classList.toggle("dolled", on);
        this.panel.parentElement?.classList.toggle("pack-dolled", on);
    }

    /** Take it away (the game's done). */
    dispose() {
        document.removeEventListener("pointerdown", this.away, { capture: true });
        globalThis.removeEventListener?.("resize", this.resized);
        this.#endPress();
        this.panel.remove();
        this.wheel.element.remove();
    }

    // The tabs: Gear and Skills; trading with a shopkeeper, Buy and Sell across the top instead
    // (trading with another player, neither)
    #showTabs() {
        const trading = Boolean(this.view.shop || this.view.trade || this.view.strongroom);

        this.modes.hidden = !this.view.shop;
        this.modes.setAttribute("aria-label", this.view.shop?.craft ? "Buy, sell or craft" : "Buy or sell");
        this.modes.replaceChildren(
            ...(this.view.shop ? [["buy", "Buy"], ["sell", "Sell"], ...(this.view.shop.craft ? [["craft", "Craft"]] : [])] : []).map(([id, label]) => {
                const mode = button(label, () => {
                    if (this.trading !== id) {
                        this.onPage();
                        this.peeking = null;
                        this.junkAsk = null;
                        this.salvageAsk = null;
                        this.selected = null;
                    }

                    this.trading = id;
                    this.#showTabs();
                    this.#render();
                    this.body.scrollTop = 0;
                }, { className: "pack-mode" });

                mode.setAttribute("role", "tab");
                mode.setAttribute("aria-selected", String(this.trading === id));
                mode.dataset.mode = id;

                return mode;
            }),
        );
        this.tabs.hidden = trading;
        this.tabs.replaceChildren(
            ...[["gear", "Gear"], ["skills", "Skills"]].map(([id, label]) => {
                const tab = button(label, () => {
                    if (this.tab !== id) {
                        this.onPage();
                    }

                    this.tab = id;
                    this.#showTabs();
                    this.#render();
                }, { className: "pack-tab" });

                tab.setAttribute("role", "tab");
                tab.setAttribute("aria-selected", String(this.tab === id));
                tab.dataset.tab = id;

                return tab;
            }),
        );
    }

    #render() {
        const { skills, shop, trade } = this.view;
        const sections = [];

        if (this.tab === "skills" && !shop && !trade) {
            const list = element("ul", "pack-list skills");

            list.append(
                ...skills.map(({ tree, name, rank, title, xp, from, to, grows, ability }) => {
                    const row = element("li", "pack-skill");
                    const bar = element("div", "pack-bar");
                    const fill = element("div", "pack-fill");

                    row.dataset.tree = tree;
                    fill.style.width = `${to === null ? 100 : Math.round(((xp - from) / (to - from)) * 100)}%`;
                    bar.append(fill);
                    row.append(element("span", "pack-skill-name", name), element("span", "pack-skill-rank", `${title} (${rank})`), bar, element("span", "pack-skill-grows", `Grows by ${grows}${ability ? `. ${ability}` : ""}`));

                    return row;
                }),
            );
            sections.push(this.#section("Skills", list));
            this.body.replaceChildren(...sections);
            this.#dolled(false);
            this.about.hidden = true;

            return;
        }

        // Trading with a shopkeeper: their wares under their kinds to buy, what's carried to sell,
        // or (a crafter) what they make; what was in focus given it back, drawn again (a choice
        // made at a crafter's, a piece made)
        if (shop) {
            const focus = this.panel.contains(document.activeElement) ? (document.activeElement.dataset?.focus ?? null) : null;

            this.body.replaceChildren(...(this.trading === "sell" ? this.#selling() : this.trading === "craft" ? this.#crafting() : this.#buying()));
            this.#dolled(false);

            if (this.selected?.ingredient) {
                this.#describe();
            } else {
                this.about.hidden = true;
            }

            if (focus && !this.panel.contains(document.activeElement)) {
                this.#focusOn(focus);
            }

            return;
        }

        // At the stash: it and what's carried, together
        if (this.view.strongroom && !trade) {
            const main = element("div", "pack-main stash-main");

            main.append(this.#stashed(), this.#carried());
            this.body.replaceChildren(main);
            this.#dolled(false);
            this.#listen(main);
            this.#describe();

            return;
        }

        // Trading with another player: what they offer, and what the player does
        if (trade) {
            sections.push(this.#section(`${trade.name} offers`, this.#offered(trade.theirs), element("p", `pack-agreed${trade.agreed.theirs ? " yes" : ""}`, trade.agreed.theirs ? `${trade.name} agrees to this.` : `${trade.name} hasn't agreed yet.`)));
            sections.push(this.#section("You offer", this.#offered(trade.mine, { mine: true }), this.#barter(trade, this.view.gold)));
        }

        const main = element("div", "pack-main");

        // The paperdoll (not while trading), and what's carried
        if (!shop && !trade) {
            main.append(this.#doll());
        }

        main.append(this.#carried());
        sections.push(main);
        this.body.replaceChildren(...sections);
        this.#dolled(this.dollView.isConnected);
        this.#listen(main);
        this.#describe();
    }

    // --- Trading with a shopkeeper ---

    // The shop's wares, each kind under its heading (in the order the game gives them), to buy:
    // its daily special first, if it has one; and, for a shop with a daily stock, how many of
    // each are left today
    #buying() {
        const kinds = new Map();
        const { special } = this.view.shop;
        const left = (count) => (count === null || count === undefined ? [] : [element("span", count ? "pack-left" : "pack-left gone", count ? `${count} left` : "Sold out")]);

        for (const ware of this.view.shop.wares) {
            kinds.set(ware.kind, [...(kinds.get(ware.kind) ?? []), ware]);
        }

        const sections = [...kinds].map(([kind, wares]) => {
            const list = element("ul", "pack-list wares");

            list.append(
                ...wares.map(({ item, label, price, affordable, left: count = null }) =>
                    this.#row({
                        thing: item,
                        label,
                        peek: `ware:${item.id}:${item.quality ?? "common"}:${item.people ?? ""}`,
                        // (What it is worked out as it's opened: the shop's preview, app/gearinfo.js)
                        about: () => card({ ...item, label, ...this.view.shop.preview?.(item) }, { named: false, compare: "Bought and put on instead of what's worn:" }),
                        after: [...left(count), element("span", "pack-price", `${price} gold`), button("Buy", () => this.#buy({ item }, label, price), { label: `Buy ${label} for ${price} gold`, disabled: !affordable || count === 0 })],
                    }),
                ),
            );

            return this.#section(kind, list);
        });

        // (The special: the one thing, as it is, rolls and all; gone once it's bought)
        if (special) {
            const list = element("ul", "pack-list wares special");

            list.append(
                this.#row({
                    thing: special.item,
                    label: special.label,
                    peek: "ware:special",
                    about: () => card({ ...special.item, label: special.label, about: special.about, info: special.info }, { named: false, compare: "Bought and put on instead of what's worn:" }),
                    after: [...left(special.left ? null : 0), element("span", "pack-price", `${special.price} gold`), button("Buy", () => this.#buy({ special: true }, special.label, special.price), { label: `Buy today's special, ${special.label}, for ${special.price} gold`, disabled: !special.affordable || !special.left })],
                }),
            );

            sections.unshift(this.#section("Today's special", list));
        }

        return sections;
    }

    // Something bought (`what`: the buy command's { item } or { special }), once the player's said
    // they're sure: what it is, what it costs and what they'd have left
    async #buy(what, label, price) {
        const gold = this.view.gold;
        const sure = await this.#sure({ title: `Buy ${label}?`, text: `For ${price} gold${Number.isFinite(gold) ? `: you'd have ${gold - price} gold left` : ""}.`, verb: "Buy" });

        if (sure) {
            this.onCommand({ type: "buy", ...what });
        }
    }

    // What the player carries, each with what it fetches (each, of a stack) and a button to sell
    // it (asked how many, of a stack); what the shop won't buy greyed, and why. Over it all, Sell
    // all junk; what's marked as junk tagged, its card with Mark as junk or Not junk
    #selling() {
        const { pack, shop } = this.view;
        const carried = pack.map((stack, index) => stack && { stack, index }).filter(Boolean);
        const list = element("ul", "pack-list selling");

        list.append(
            ...carried.map(({ stack, index }) => {
                const row = this.#row({
                    thing: stack,
                    label: `${stack.label}${stack.count > 1 ? ` ×${stack.count}` : ""}`,
                    className: `${stack.wanted ? "" : "unwanted"}${stack.junk ? " junk" : ""}`.trim(),
                    peek: `carried:${index}:${stack.id}:${stack.quality ?? "common"}`,
                    // (At a crafter's, a piece it breaks down: what comes back, said first)
                    about: () => {
                        const box = card(stack, { named: false });

                        if (stack.salvage) {
                            box.append(element("p", "pack-worth craft-salvage-note", `Broken down here: ${stack.salvage.words} back${stack.count > 1 ? " for each" : ""}.`));
                        }

                        return box;
                    },
                    // (Beneath what it is, as a card's buttons are: Mark as junk, or Not junk; at a
                    // crafter's, Break down, and breaking it down asked about)
                    actions:
                        stack.junkable || stack.salvage
                            ? () => [
                                  ...(stack.junkable ? [button(stack.junk ? "Not junk" : "Mark as junk", () => this.#do("junk", index), { label: `${stack.junk ? "Not junk" : "Mark as junk"}: ${stack.label}` })] : []),
                                  ...(stack.salvage ? [this.#focusable(button("Break down", () => this.#askSalvage({ index }), { label: `Break down ${stack.label}: ${stack.salvage.words} back${stack.count > 1 ? " for each" : ""}`, className: "pack-button craft-salvage" }), `salvage:${index}`)] : []),
                                  ...(this.salvageAsk && !this.salvageAsk.junk && this.salvageAsk.index === index ? [this.#salvageAsked()] : []),
                              ]
                            : null,
                    after: [
                        element("span", "pack-price", stack.wanted ? `${stack.price} gold${stack.count > 1 ? " each" : ""}` : stack.bound ? "Bound to you" : "Not bought here"),
                        button("Sell", () => this.#do("sell", index), { label: stack.wanted ? `Sell ${stack.label} for ${stack.price} gold${stack.count > 1 ? " each" : ""}` : stack.bound ? `${stack.label} is bound to you` : `${shop.name} won't buy ${stack.label}`, disabled: !stack.wanted }),
                    ],
                });

                row.dataset.item = stack.id;
                row.dataset.index = String(index);

                return row;
            }),
        );

        const notes = [];

        if (!carried.length) {
            notes.push(element("p", "pack-empty", "You've nothing to sell."));
        } else if (shop.unwanted && carried.some(({ stack }) => !stack.wanted)) {
            notes.push(element("p", "pack-hint", shop.unwanted));
        }

        if (this.view.gear.some(({ item }) => item)) {
            notes.push(element("p", "pack-hint", "To sell what you're wearing, take it off first."));
        }

        return [this.#section("Your pack", ...this.#junkSale(), ...(carried.length ? [list] : []), ...notes)];
    }

    // Sell all junk (every shop's Sell tab): its button, what it comes to here; asked about, the
    // question with its total; and what's marked as junk that this shop won't buy, said, still
    // junk for a shop that will
    #junkSale() {
        const { junk, name, salvage = null } = this.view.shop;
        const bar = element("div", "junk-bar");
        const said = junk.count ? `Junk: ${thingsSaid(junk.count)}, ${junk.price} gold here.` : junk.marked ? `${name} buys none of your junk.` : "Nothing marked as junk: mark things as junk in their cards, and sell them all here at once.";

        bar.append(
            button("Sell all junk", () => this.#askJunk(true), { label: junk.count ? `Sell all junk: ${thingsSaid(junk.count)} for ${junk.price} gold` : "Sell all junk: nothing marked as junk that they buy", disabled: !junk.count, className: "pack-button junk-sell" }),
            element("p", "junk-said", said),
        );

        const parts = [bar];

        if (this.junkAsk) {
            parts.push(this.#junkAsked());
        }

        // (At a crafter's: Break down all junk, what it comes to here, and asked about)
        if (salvage) {
            const broken = element("div", "junk-bar salvage-bar");
            const told = salvage.count ? `Broken down here: ${thingsSaid(salvage.count)}, for ${salvage.words}.` : junk.marked ? `${name} breaks down none of your junk.` : "Nothing marked as junk to break down.";

            broken.append(
                button("Break down all junk", () => this.#askSalvage({ junk: true }), { label: salvage.count ? `Break down all junk: ${thingsSaid(salvage.count)} for ${salvage.words}` : "Break down all junk: nothing marked as junk that they break down", disabled: !salvage.count, className: "pack-button junk-salvage" }),
                element("p", "junk-said", told),
            );
            parts.push(broken);

            if (this.salvageAsk?.junk) {
                parts.push(this.#salvageJunkAsked());
            }
        }

        if (junk.left) {
            parts.push(element("p", "pack-hint junk-left", `Still junk, as ${name} won't buy ${junk.left === 1 ? "it" : "them"}: ${junk.kept.join(", ")}. The adventurers' guild buys everything.`));
        }

        return parts;
    }

    // Sell all junk asked about in the panel (or no longer: false), its Sell in focus
    #askJunk(on) {
        this.junkAsk = on ? { why: null } : null;

        if (on) {
            this.salvageAsk = null;
        }

        this.#render();

        if (this.junkAsk) {
            this.body.querySelector(".junk-ask .primary")?.focus();
        }
    }

    // Sell all junk asked about: how many things for how much (what the host will pay: core/
    // progress.js junkSale), what's left for elsewhere, that there's no buying it back, why it
    // couldn't be done if it was refused, and whether to (Sell, or Not now)
    #junkAsked() {
        const { junk } = this.view.shop;
        const box = element("div", "stash-ask junk-ask");
        const buttons = element("div", "pack-ask-buttons");

        box.setAttribute("role", "group");
        box.setAttribute("aria-label", "Sell all junk");
        box.append(
            element("p", "stash-ask-title", `Sell ${thingsSaid(junk.count)} for ${junk.price} gold?`),
            element("p", "stash-ask-text", `${junk.left ? `What they won't buy (${thingsSaid(junk.left)}) stays marked as junk. ` : ""}Sold, it can't be bought back.`),
        );

        if (this.junkAsk.why) {
            box.append(element("p", "stash-ask-why", this.junkAsk.why));
        }

        buttons.append(button("Not now", () => this.#askJunk(false)), button("Sell", () => this.#sellJunk(junk), { label: `Sell ${thingsSaid(junk.count)} for ${junk.price} gold`, className: "pack-button primary" }));
        box.append(buttons);

        return box;
    }

    // All the junk sold, as it was asked about (its count and price: the host refuses it if it's
    // come to anything else), or why not said in the panel
    #sellJunk({ count, price }) {
        this.onCommand({ type: "sellJunk", count, price }, (result) => {
            if (result?.ok) {
                this.junkAsk = null;
            } else if (this.junkAsk) {
                this.junkAsk = { why: result?.words ?? null };
            }
        });
    }

    // A row of a list: a thing's picture and name (and, marked as junk, its tag), and whatever
    // goes along it (`after`: its price, a button). Tapped anywhere but a button, what it is opens
    // beneath it (`about`: made as it's opened), and under that what can be done with it (`actions`:
    // its buttons, made as it's opened, if it has any), one row at a time (`peek`: which, kept as
    // the list's shown again); tapped again, it closes.
    #row({ thing, label, className = "", peek, about, actions = null, after = [] }) {
        const row = element("li", `pack-row peekable rarity-${rarityOf(thing)}${className ? ` ${className}` : ""}`);
        const open = element("button", "pack-peek");
        const picture = element("span", "pack-icon");

        picture.innerHTML = icon(thing, 28);
        open.type = "button";
        open.setAttribute("aria-expanded", "false");
        open.append(picture, element("span", "pack-label", label));

        if (thing.junk) {
            open.append(this.#junkTag());
            open.setAttribute("aria-label", `${label}, marked as junk`);
        }
        row.dataset.peek = peek;
        this.peeks.set(row, { about, actions });
        row.append(open, ...after);
        row.addEventListener("click", (event) => {
            if (!event.target.closest?.(".pack-button")) {
                this.#peek(this.peeking === peek ? null : peek);
            }
        });

        if (this.peeking === peek) {
            this.#opened(row);
        }

        return row;
    }

    // One row's open to see what it is (`peek`, a row's), or none: the one that was closed, and
    // the one opened scrolled into view, as much of it as there's room for
    #peek(peek) {
        this.peeking = peek;

        for (const row of this.body.querySelectorAll(".pack-row.peeking")) {
            row.classList.remove("peeking");
            row.querySelector(".pack-peek")?.setAttribute("aria-expanded", "false");
            row.querySelector(".pack-peeked")?.remove();
            row.querySelector(".pack-peeked-actions")?.remove();
        }

        const row = [...this.body.querySelectorAll(".pack-row.peekable")].find((each) => each.dataset.peek === peek);

        if (!row) {
            return;
        }

        this.#opened(row);

        const view = this.body.getBoundingClientRect();
        const box = row.getBoundingClientRect();
        const by = box.top < view.top ? box.top - view.top - 6 : box.bottom > view.bottom ? Math.min(box.bottom - view.bottom + 6, box.top - view.top - 6) : 0;

        if (by) {
            this.body.scrollBy?.({ top: by, behavior: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }
    }

    // A row opened: what it is beneath it, and what can be done with it under that
    // (Mark as junk)
    #opened(row) {
        const { about, actions } = this.peeks.get(row);
        const peeked = element("div", "pack-peeked");
        const doing = actions?.() ?? [];

        peeked.append(about());
        row.classList.add("peeking");
        row.querySelector(".pack-peek")?.setAttribute("aria-expanded", "true");
        row.append(peeked);

        if (doing.length) {
            const box = element("div", "pack-actions pack-peeked-actions");

            box.append(...doing);
            row.append(box);
        }
    }

    // --- Breaking down (at a crafter's: docs/CRAFTING.md *Salvage*) ---

    // Breaking down asked about in the panel: a stack carried (`index`: how many of it, asked
    // first of a stack of more than one), or all the junk (`junk`); or no longer (null). Its
    // Break down in focus
    async #askSalvage(what) {
        if (!what) {
            this.salvageAsk = null;
            this.#render();

            return;
        }

        if (what.junk) {
            this.salvageAsk = { junk: true, why: null };
        } else {
            const stack = this.view.pack[what.index];
            const count = stack?.count > 1 ? await this.#howMany({ title: `Break down ${stack.label}`, verb: "Break down", most: stack.count, value: 1 }) : 1;

            if (!count || !this.view.pack[what.index]?.salvage) {
                return;
            }

            this.salvageAsk = { index: what.index, count, why: null };
        }

        this.junkAsk = null;
        this.#render();
        this.body.querySelector(".salvage-ask .primary")?.focus();
    }

    // A stack carried asked about breaking down: so many of it, what comes back (app/craftinfo.js
    // salvageInfo: each piece's, times how many), that it's gone for good, why it couldn't be done
    // if it was refused, and whether to (Break down, or Not now)
    #salvageAsked() {
        const { index, count, why } = this.salvageAsk;
        const stack = this.view.pack[index];
        const yields = stack.salvage.yields.map((each) => ({ id: each.id, count: each.count * count }));

        return this.#salvageBox({ title: `Break down ${count > 1 ? `${count} of ${stack.label}` : stack.label}?`, text: `You'd get back ${yieldsSaid(yields)}. Broken down, it's gone for good.`, why, label: `Break down ${count > 1 ? `${count} of ${stack.label}` : stack.label} for ${yieldsSaid(yields)}` });
    }

    // All the junk asked about breaking down: how many things, what comes back (core/crafting.js
    // junkSalvage, as the host breaks it down), what's left for a crafter that will, and whether to
    #salvageJunkAsked() {
        const { count, words, left } = this.view.shop.salvage;

        return this.#salvageBox({
            title: `Break down ${thingsSaid(count)}?`,
            text: `You'd get back ${words}. ${left ? `What they won't break down (${thingsSaid(left)}) stays marked as junk. ` : ""}Broken down, it's gone for good.`,
            why: this.salvageAsk.why,
            label: `Break down ${thingsSaid(count)} for ${words}`,
        });
    }

    // Breaking down asked about, in the panel, as the stash's tabs and Sell all junk are
    #salvageBox({ title, text, why, label }) {
        const box = element("div", "stash-ask salvage-ask");
        const buttons = element("div", "pack-ask-buttons");

        box.setAttribute("role", "group");
        box.setAttribute("aria-label", "Break down");
        box.append(element("p", "stash-ask-title", title), element("p", "stash-ask-text", text));

        if (why) {
            box.append(element("p", "stash-ask-why", why));
        }

        buttons.append(button("Not now", () => this.#askSalvage(null)), button("Break down", () => this.#salvage(), { label, className: "pack-button primary" }));
        box.append(buttons);

        return box;
    }

    // What was asked about broken down (a stack, so many of it; or all the junk, as many pieces as
    // the player was shown: the host refuses it if that's changed), or why not said in the panel
    #salvage() {
        const asked = this.salvageAsk;

        if (!asked) {
            return;
        }

        const command = asked.junk ? { type: "salvageJunk", count: this.view.shop.salvage.count } : { type: "salvage", index: asked.index, count: asked.count };

        this.onCommand(command, (result) => {
            if (result?.ok) {
                this.salvageAsk = null;
            } else if (this.salvageAsk) {
                this.salvageAsk = { ...this.salvageAsk, why: result?.words ?? null };
            }
        });
    }

    // --- Crafting (at a crafter's: docs/CRAFTING.md) ---

    // The Craft tab: everything the crafter makes, by piece under where it goes, each piece's main
    // materials (app/craftinfo.js craftList), those the pack's short of greyed and said; or, a
    // piece chosen, that piece (#recipe)
    #crafting() {
        if (this.recipe) {
            return this.#recipe();
        }

        const { craft, name } = this.view.shop;
        const intro = element("p", "pack-hint craft-intro", `${name} makes all of this, up to ${UP_TO[craft.best] ?? craft.best}${craft.capital ? ", as every crafter in a capital does" : ""}. Choose what to have made, and of what: what you haven't all it takes for is greyed. Hold a material, or right-click it, to see what it is.`);

        return [
            intro,
            ...craft.list.map(({ heading, pieces }) => {
                const list = element("ul", "pack-list craft-list");

                list.append(...pieces.map((piece) => this.#craftPiece(piece)));

                return this.#section(heading, list);
            }),
        ];
    }

    // A piece the crafter makes: its picture, its name, what it takes, and its main materials, each
    // in its make's colour, greyed if the pack's short of what it takes (and said: its title, and
    // to a screen reader); one tapped, that piece of it chosen (#chooseRecipe)
    #craftPiece({ base, label, noun, takes, mains }) {
        const row = element("li", "pack-row craft-piece");
        const picture = element("span", "pack-icon");
        const body = element("div", "craft-piece-body");
        const choices = element("div", "craft-mains");

        picture.innerHTML = icon({ id: base }, 28);
        row.dataset.base = base;
        choices.setAttribute("role", "group");
        choices.setAttribute("aria-label", `${label}: of what`);
        choices.append(
            ...mains.map(({ main, make, label: material, word, lacking, can }) => {
                const said = can ? "you have all it takes" : `you haven't ${listed(lacking.map(({ text }) => text))}`;
                const chip = this.#focusable(button(word, () => this.#chooseRecipe({ base, main }), { label: `${word} ${noun}: ${said}`, className: `craft-main rarity-${make}${can ? "" : " lacking"}` }), `main:${base}:${main}`);

                chip.dataset.main = main;
                chip.dataset.card = `main:${base}:${main}`;
                chip.title = `${material}: ${said}`;
                this.#holdable(chip, main);

                return chip;
            }),
        );
        body.append(element("span", "pack-label", label), element("span", "craft-takes", takes), choices);
        row.append(picture, body);

        return row;
    }

    // A piece chosen at a crafter's ({ base, main }: of that main material), its slots filled first
    // from what's carried (app/craftinfo.js usingFirst), its Craft in focus (or, short of what it
    // takes, the way back); or none (null): back to all it makes, the main material it was of in
    // focus again
    #chooseRecipe(choice) {
        const was = this.recipe;

        this.onPage();
        this.recipe = choice ? { base: choice.base, using: this.view.shop.craft.using(choice.base, choice.main) } : null;
        this.made = null;
        this.craftWhy = null;
        this.selected = null;
        this.peeking = null;
        this.about.hidden = true;
        this.#render();

        if (this.recipe) {
            this.body.scrollTop = 0;
            this.#focusOn(this.body.querySelector(".craft-make:not(:disabled)") ? "craft" : "back");
        } else if (was) {
            this.#focusOn(`main:${was.base}:${was.using[0]}`, { scroll: true });
        }
    }

    // A piece chosen: the way back, the piece just made (if one was), its three slots, and what it
    // would be, made of what's chosen (#shown)
    #recipe() {
        const { craft, name } = this.view.shop;
        const { base, using } = this.recipe;
        const back = this.#focusable(button("All they make", () => this.#chooseRecipe(null), { label: `Back to all ${name} makes`, className: "pack-button craft-back" }), "back");

        return [back, ...(this.made ? [this.#madeBox()] : []), ...craft.slots(base, using).map((slot) => this.#slotSection(slot)), this.#shownBox(craft.preview(base, using))];
    }

    // One of a piece's slots: what it takes, its choices from what's carried (each in its make's
    // colour, how many carried, greyed if too few; a main material finer than is worked here, not
    // to be had; the essence, None too), the one chosen pressed; and the chosen one's card, a tap
    // away beneath them (a row, as the Sell tab's are)
    #slotSection({ slot, kind, optional, heading, takes, chosen, choices }) {
        const { craft } = this.view.shop;
        const picks = element("div", "craft-picks");
        const pick = (id, text, { make = "common", have = null, need = 1, enough = true, worked = true } = {}) => {
            const said = id === null ? "None" : !worked ? `${text}: finer work than is done here` : `${text}: ${have} carried${enough ? "" : `, ${need} wanted`}`;
            const chip = this.#focusable(button("", () => this.#pick(slot, id), { label: said, className: `craft-pick rarity-${make}${enough ? "" : " lacking"}`, disabled: !worked }), `pick:${slot}:${id ?? "none"}`);

            chip.setAttribute("aria-pressed", String(chosen === id));
            chip.title = said;

            if (id) {
                chip.innerHTML = icon(id, 22);
                chip.dataset.card = `pick:${slot}:${id}`;
                this.#holdable(chip, id);
            }

            chip.append(element("span", "craft-pick-label", text));

            if (have !== null) {
                chip.append(element("span", "craft-pick-have", worked ? `${have}/${need}` : "master's"));
            }

            return chip;
        };

        picks.setAttribute("role", "group");
        picks.setAttribute("aria-label", heading);

        if (optional) {
            picks.append(pick(null, "None"));
        }

        picks.append(...choices.map(({ id, label, make, have, need, enough, worked }) => pick(id, label, { make, have, need, enough, worked })));

        const section = element("section", "pack-section craft-slot");

        section.dataset.slot = String(slot);
        section.append(element("h3", "pack-heading", heading), element("p", "craft-takes", takes), picks);

        if (!choices.length) {
            section.append(element("p", "pack-hint craft-none", optional ? "You carry no creature's part to put in it." : `You carry no ${kind}.`));
        }

        // (The chosen one's card, tapped open)
        if (chosen) {
            const list = element("ul", "pack-list craft-chosen");
            const choice = choices.find(({ id }) => id === chosen);
            const info = craft.card(chosen);

            list.append(
                this.#row({
                    thing: { id: chosen },
                    label: `What ${info.label.toLowerCase()} is`,
                    peek: `slot:${slot}:${chosen}`,
                    about: () => card({ id: chosen, label: info.label, info }, { named: false, worth: true }),
                    after: [element("span", "pack-price", `${choice?.have ?? 0} carried`)],
                }),
            );
            section.append(list);
        }

        return section;
    }

    // Something chosen for a slot of the piece (an ingredient's id, or null: no essence)
    #pick(slot, id) {
        if (!this.recipe) {
            return;
        }

        const using = [...this.recipe.using];

        using[slot] = id;
        this.recipe = { ...this.recipe, using };
        this.craftWhy = null;
        this.peeking = null;
        this.onPage();
        this.#render();
    }

    // What the piece would be, made of what's chosen (core/crafting.js previewOf, as the host makes
    // it: app/craftinfo.js previewInfo): its card (its name in its make's colour, its level, its
    // blows, each power and the range it'll come out in, a legendary weapon's effect); the fee and
    // what they have; what its ingredients are worth; what the pack's short of; why the last Craft
    // was refused; and Craft (greyed while the pack's short of it). Or, a slot still to fill, what
    // it wants
    #shownBox(shown) {
        const box = element("section", "pack-section craft-shown");

        box.append(element("h3", "pack-heading", "What it'll be"));

        if (shown.reason) {
            box.append(element("p", "pack-hint craft-unfit", shown.words));

            return box;
        }

        const { base, using } = this.recipe;
        const preview = card({ id: base, quality: shown.make, label: shown.name, info: shown.info }, { compare: null });
        const sums = element("div", "craft-sums");
        const make = this.#focusable(button(`Craft for ${shown.fee} gold`, () => this.#craft(base, using, shown.fee), { label: `Craft ${shown.name} for ${shown.fee} gold`, disabled: shown.lacking.length > 0, className: "pack-button primary craft-make" }), "craft");

        preview.classList.add("craft-preview");
        sums.append(element("p", `craft-fee${shown.fee > this.view.gold ? " short" : ""}`, `Fee: ${shown.fee} gold (you have ${this.view.gold})`), element("p", "craft-worth", `What goes into it is worth ${shown.worth} gold`));
        box.append(preview, sums);

        if (shown.lacking.length) {
            box.append(element("p", "craft-lacking", `You haven't ${listed(shown.lacking.map(({ text }) => text))}.`));
        }

        if (this.craftWhy) {
            box.append(element("p", "stash-ask-why craft-why", this.craftWhy));
        }

        box.append(make);

        return box;
    }

    // The piece just made, as it came out (its powers rolled): its card, what putting it on would
    // change
    #madeBox() {
        const { item } = this.made;
        const info = this.view.shop.craft.made(item);
        const box = element("section", "pack-section craft-made");

        box.setAttribute("role", "status");
        box.append(element("h3", "pack-heading", "Made, and in your pack"), card({ ...item, label: info.label, info }));

        return box;
    }

    // The piece shown made (what was shown: the host refuses it if its fee's changed since), and
    // shown as it came out; or why not said in the panel
    #craft(base, using, fee) {
        this.craftWhy = null;
        this.onCommand({ type: "craft", base, using: [...using], fee }, (result) => {
            if (result?.ok) {
                this.made = { item: result.item };
                this.craftWhy = null;
            } else {
                this.made = null;
                this.craftWhy = result?.words ?? null;
            }
        });
    }

    // An ingredient shown (a main material in the list, a choice of a slot) held, right-clicked or
    // a controller's Square on it (a context menu asked for: app/padplay.js): its card beside it
    // (#describe), the tap a hold ends in not choosing it
    #holdable(element, id) {
        let timer = null;
        const show = () => this.#ingredientCard(id, element.dataset.card);
        const stop = () => clearTimeout(timer);

        element.addEventListener("pointerdown", (event) => {
            stop();

            if (event.button === 0) {
                timer = setTimeout(() => {
                    element.dataset.held = String(performance.now());
                    show();
                }, HOLD_MS);
            }
        });

        for (const type of ["pointerup", "pointerleave", "pointercancel"]) {
            element.addEventListener(type, stop);
        }

        element.addEventListener("contextmenu", (event) => {
            event.preventDefault();
            stop();
            show();
        });
        element.addEventListener(
            "click",
            (event) => {
                const held = Number(element.dataset.held ?? -Infinity);

                delete element.dataset.held;

                if (performance.now() - held < 1500) {
                    event.stopImmediatePropagation();
                    event.preventDefault();
                }
            },
            { capture: true },
        );
    }

    // An ingredient's card, beside what it's shown on (`key`: its data-card), as a thing's in the
    // pack is (#describe)
    #ingredientCard(id, key) {
        this.selected = { ingredient: id, key };
        this.#describe();
    }

    // Something shown that can have the focus given back to it once it's drawn again (`key`)
    #focusable(element, key) {
        element.dataset.focus = key;

        return element;
    }

    // The focus given to what's shown with a key (#focusable), scrolled into view if asked
    #focusOn(key, { scroll = false } = {}) {
        [...this.body.querySelectorAll("[data-focus]")].find((each) => each.dataset.focus === key)?.focus({ preventScroll: !scroll, focusVisible: true });
    }

    // --- The paperdoll ---

    #doll() {
        const section = element("section", "pack-section doll-section");
        const doll = element("div", "doll gear");
        const slots = new Map(this.view.gear.map((each) => [each.slot, each]));
        const column = (ids, where) => {
            const side = element("div", `doll-side ${where}`);

            side.append(...ids.map((id) => this.#slot(slots.get(id))));

            return side;
        };

        doll.append(column(DOLL.left, "left"), this.dollView, column(DOLL.right, "right"), column(DOLL.foot, "foot"));
        section.append(element("h3", "pack-heading", "Worn"), doll, this.#totals());

        return section;
    }

    // A slot of the paperdoll: what's in it (edged by its make), or a faint picture of what goes there
    #slot({ slot, label, item, locked = false, only = null }) {
        const cell = element("button", `doll-slot pack-worn${item ? ` rarity-${rarityOf(item)}` : " empty"}${locked ? " locked" : ""}`);
        const weapon = this.view.gear.find((each) => each.slot === "mainHand")?.item;

        cell.type = "button";
        cell.dataset.slot = slot;
        cell.setAttribute("aria-selected", String(this.selected?.slot === slot));
        cell.setAttribute("aria-label", item ? `${label}: ${item.label}` : locked ? `${label}: taken by the two-handed weapon` : `${label}: nothing${only ? ` (${only.toLowerCase()} only)` : ""}`);
        cell.title = item ? item.label : locked ? "The weapon in hand takes both hands" : label;

        // (The off hand behind a two-handed weapon: its ghost, greyed out, as the old games had it)
        cell.innerHTML = `<span class="pack-where">${SHORT[slot] ?? label}</span>${item ? icon(item, 34) : locked && weapon ? icon(weapon, 34) : icon(PLACEHOLDERS[slot], 34)}<span class="pack-label"></span>`;
        cell.querySelector(".pack-label").textContent = item ? item.label : locked ? "Both hands" : only ?? "—";

        if (item) {
            cell.dataset.item = item.id;
        }

        return cell;
    }

    // The totals of all they wear and have grown into; the sets they wear; who they pass for
    #totals() {
        const { rows, sets, disguise } = this.view.totals;
        const box = element("div", "doll-totals");
        const list = element("dl", "doll-stats");

        for (const { label, value, about = null } of rows) {
            const [term, said] = [element("dt", "", label), element("dd", "", value)];

            // (What a total is, said where it's not plain: Might's)
            if (about) {
                term.title = about;
                said.title = about;
            }

            list.append(term, said);
        }

        box.append(list);

        for (const { name, count, next } of sets) {
            box.append(element("p", "doll-set", `${name}: ${count} worn${next ? `, ${next} for more` : ""}`));
        }

        if (disguise) {
            box.append(element("p", "doll-disguise", `In their uniform, you pass for one of the ${{ human: "humans'", elf: "elves'", darkElf: "dark elves'", cat: "cat folk's", lizard: "lizard folk's", orc: "orcs'" }[disguise] ?? `${disguise}s'`} soldiers.`));
        }

        return box;
    }

    // --- What's carried ---

    #carried() {
        const section = element("section", "pack-section carried-section");
        const pages = Math.ceil(PACK_SIZE / PACK_PAGE);
        const tools = element("div", "pack-pages");

        for (let page = 0; page < pages; page++) {
            const used = this.view.pack.slice(page * PACK_PAGE, (page + 1) * PACK_PAGE).filter(Boolean).length;
            const tab = button(`${page + 1}`, () => this.#turnTo(page), { label: `Page ${page + 1} (${used} of ${PACK_PAGE} full)`, className: "pack-page" });

            tab.dataset.page = String(page);
            tab.setAttribute("aria-pressed", String(page === this.page));
            tools.append(tab);
        }

        if (!this.view.trade) {
            tools.append(button("Sort", () => this.onCommand({ type: "sort" }), { label: "Put the pack in order", className: "pack-button pack-sort" }));
        }

        const grid = element("div", "pack-grid carried");

        grid.setAttribute("role", "listbox");
        grid.setAttribute("aria-label", "Carried");
        this.grid = grid;
        this.#fillGrid();

        const hint = !this.view.pack.some(Boolean) ? "Nothing but lint." : this.view.trade ? "Tap something to see it, and offer it." : this.view.strongroom ? (globalThis.matchMedia?.("(pointer: coarse)").matches ? "Tap something to see what it is, and tap it again to send it across; or drag it where it's to go." : "Point at something to see what it is. Click it to send it across, or drag it where it's to go.") : "Tap something to see what it does. Hold a piece of gear to put it on or take it off (or drag it); hold anything else (or right-click) for what to do with it.";

        section.append(element("h3", "pack-heading", "Carried"), tools, grid, element("p", "pack-hint pack-tip", hint));

        return section;
    }

    // The page of the pack shown: its slots
    #fillGrid() {
        const start = this.page * PACK_PAGE;

        this.grid.replaceChildren(...this.view.pack.slice(start, start + PACK_PAGE).map((stack, k) => this.#cell(stack, start + k)));
    }

    #turnTo(page) {
        if (page === this.page) {
            return;
        }

        this.page = page;
        this.onPage();

        for (const tab of this.panel.querySelectorAll(".pack-page")) {
            tab.setAttribute("aria-pressed", String(Number(tab.dataset.page) === page));
        }

        this.#fillGrid();
        this.#describe();
    }

    // A slot of the pack (or, `stashed`, a place in the tab of the stash shown): its stack's icon,
    // how many, and how well made; marked as junk, its tag in its corner
    #cell(stack, index, { stashed = false } = {}) {
        const cell = element("button", `pack-cell${stashed ? " stash-cell" : ""}${stack ? ` made-${stack.quality} rarity-${rarityOf(stack)}` : " empty"}${stack?.junk ? " junk" : ""}`);

        cell.type = "button";
        cell.dataset[stashed ? "place" : "index"] = String(index);
        cell.setAttribute("role", "option");
        cell.setAttribute("aria-selected", String(stashed ? this.selected?.place === index : this.selected?.index === index));
        cell.setAttribute("aria-label", stack ? `${stack.label}${stack.count > 1 ? `, ${stack.count}` : ""}${stack.junk ? ", marked as junk" : ""}` : "Empty");

        if (stack) {
            cell.dataset.item = stack.id;
            cell.innerHTML = `${icon(stack)}${stack.count > 1 ? `<span class="pack-count">${stack.count}</span>` : ""}`;
            cell.classList.toggle("offered", Boolean(this.#offeredOf(stack)));

            if (stack.junk) {
                cell.append(this.#junkTag());
            }
        }

        return cell;
    }

    // The tag on what's marked as junk
    #junkTag() {
        const tag = element("span", "pack-junk");

        tag.title = "Junk";
        tag.innerHTML = JUNK_TAG;

        return tag;
    }

    // --- The stash ---

    // The stash, open at its chest: its tabs along its top (those still to buy locked, their
    // price on them), what's done to the tab shown (Sort, Stow alike), the tab still to buy asked
    // about (if one is), and the tab shown's places
    #stashed() {
        const { strongroom } = this.view;
        const section = element("section", "pack-section stash-section");
        const tabs = element("div", "stash-tabs");
        const tools = element("div", "stash-tools");
        const grid = element("div", "pack-grid stashed");

        tabs.setAttribute("role", "tablist");
        tabs.setAttribute("aria-label", "The stash's tabs");
        tabs.append(
            ...strongroom.tabs.map(({ open, used }, k) => {
                const label = open ? `Tab ${k + 1} (${used} of ${strongroom.size} full)` : `Tab ${k + 1}, locked: ${thousands(strongroom.price)} gold`;
                const tab = button(open ? String(k + 1) : "", () => (open ? this.#turnTab(k) : this.#askToBuy(k)), { label, className: `stash-tab${open ? "" : " locked"}` });

                tab.dataset.tab = String(k);
                tab.title = label;

                // (A tab still to buy a button, not a tab: a controller's L1 and R1 turn the
                // stash's tabs, and would ask to buy each as they passed it)
                if (open) {
                    tab.setAttribute("role", "tab");
                    tab.setAttribute("aria-selected", String(k === strongroom.tab));
                } else {
                    tab.innerHTML = `${LOCK}<span class="stash-price">${thousands(strongroom.price)}</span>`;
                }

                return tab;
            }),
        );
        tools.append(
            button("Sort", () => this.onCommand({ type: "strongroom", do: "sort", tab: strongroom.tab }), { label: `Sort: tab ${strongroom.tab + 1} of the stash put in order`, className: "pack-button pack-sort stash-sort" }),
            button("Stow alike", () => this.onCommand({ type: "strongroom", do: "stow", tab: strongroom.tab }), { label: `Stow alike: everything you carry that stacks with what's in tab ${strongroom.tab + 1}, put in it`, className: "pack-button stash-stow" }),
        );
        grid.setAttribute("role", "listbox");
        grid.setAttribute("aria-label", `Tab ${strongroom.tab + 1} of the stash`);
        grid.replaceChildren(...strongroom.slots.map((stack, place) => this.#cell(stack, place, { stashed: true })));

        const top = element("div", "stash-top");

        top.append(tabs, tools);
        section.append(element("h3", "pack-heading", "Stash"), top, ...(this.buying ? [this.#buyAsk()] : []), grid);

        return section;
    }

    // A tab of the stash turned to (heard)
    #turnTab(tab) {
        if (tab !== this.view?.strongroom?.tab) {
            this.onPage();
            this.onTab(tab);
        }
    }

    // A tab of the stash still to buy asked about in the panel (or no longer: null), its Buy in
    // focus
    #askToBuy(tab) {
        this.buying = tab === null ? null : { tab, why: null };
        this.#render();

        if (this.buying) {
            this.body.querySelector(".stash-ask .primary")?.focus();
        }
    }

    // A tab still to buy asked about: the next (tabs are bought in order), what it costs and what
    // they have, why it couldn't be bought if it was refused, and whether to buy it (or Not now)
    #buyAsk() {
        const { strongroom, gold } = this.view;
        const next = strongroom.tabs.findIndex(({ open }) => !open);
        const price = thousands(strongroom.price);
        const box = element("div", "stash-ask");
        const buttons = element("div", "pack-ask-buttons");

        box.setAttribute("role", "group");
        box.setAttribute("aria-label", `Buy tab ${next + 1}`);
        box.append(
            element("p", "stash-ask-title", this.buying.tab === next ? `Buy tab ${next + 1}?` : `Tab ${next + 1} first`),
            element("p", "stash-ask-text", `${this.buying.tab === next ? "" : "The stash's tabs are bought in order. "}A tab is ${price} gold, and you have ${thousands(gold)}.`),
        );

        if (this.buying.why) {
            box.append(element("p", "stash-ask-why", this.buying.why));
        }

        buttons.append(button("Not now", () => this.#askToBuy(null)), button(`Buy for ${price} gold`, () => this.#buyTab(next), { label: `Buy tab ${next + 1} for ${price} gold`, className: "pack-button primary" }));
        box.append(buttons);

        return box;
    }

    // The next tab bought (once the player's said so), or why not said in the panel
    #buyTab(tab) {
        this.onCommand({ type: "strongroom", do: "buy", tab }, (result) => {
            if (!result?.ok && this.buying) {
                this.buying = { ...this.buying, why: result?.words ?? null };
            }
        });
    }

    // At the stash: a thing tapped sent across, from the pack into the tab shown or from the tab
    // shown into the pack, onto things alike there or into the first free place
    #across(place) {
        const { strongroom, pack } = this.view;

        this.#select(null);

        if (place.index !== undefined && pack[place.index]) {
            this.onCommand({ type: "strongroom", do: "put", index: place.index, tab: strongroom.tab });
        } else if (place.place !== undefined && place.tab === strongroom.tab && strongroom.slots[place.place]) {
            this.onCommand({ type: "strongroom", do: "take", tab: strongroom.tab, place: place.place });
        }
    }

    // How many of a thing exactly as the stack is (its make, level, what's rolled on it) the
    // player offers, trading (or none)
    #offeredOf(stack) {
        return this.view.trade?.mine.items.find((item) => alike(item, stack))?.count ?? 0;
    }

    // What one side of a trade offers: its things and its gold (and, the player's, each to take back)
    #offered({ gold, items }, { mine = false } = {}) {
        const list = element("ul", `pack-list offer${mine ? " mine" : ""}`);
        const rows = items.map((item) => {
            const { id, quality, count, label } = item;

            return this.#row({
                thing: item,
                label: `${label}${count > 1 ? ` ×${count}` : ""}`,
                peek: `${mine ? "mine" : "theirs"}:${id}:${quality ?? "common"}`,
                about: () => card(item, { named: false }),
                after: mine ? [button("Take back", () => this.#reoffer({ item, count: 0 }), { label: `Take back ${label}` })] : [],
            });
        });

        if (gold) {
            const row = element("li", "pack-row");
            const picture = element("span", "pack-icon");

            picture.innerHTML = icon("gold", 28);
            row.append(picture, element("span", "pack-label", `${gold} gold`));

            if (mine) {
                row.append(button("Take back", () => this.#reoffer({ gold: 0 }), { label: "Take back the gold" }));
            }

            rows.push(row);
        }

        list.append(...(rows.length ? rows : [element("li", "pack-hint", mine ? "Nothing yet: tap something you carry to offer it." : "Nothing yet.")]));

        return list;
    }

    // Trading with another player: gold to offer, agreeing to it, calling it off
    #barter(trade, gold) {
        const actions = element("div", "pack-actions pack-barter");
        const offerGold = async () => {
            const count = await this.#howMany({ title: "Offer gold", verb: "Offer", most: gold, value: trade.mine.gold || Math.min(gold, 10) });

            if (count) {
                this.#reoffer({ gold: count });
            }
        };

        actions.append(
            button(trade.mine.gold ? "Change the gold" : "Offer gold", offerGold, { disabled: !gold }),
            button("Call it off", () => this.onCommand({ type: "cancel" })),
            button(trade.agreed.mine ? "Agreed" : "Agree", () => this.onCommand({ type: "agree", rev: trade.rev }), { label: trade.agreed.mine ? "You've agreed" : `Agree to trade with ${trade.name}`, disabled: trade.agreed.mine, className: "pack-button primary" }),
        );

        return actions;
    }

    // What the player offers, changed: as many of a kind of thing as `count` (none: taken back),
    // or the gold; the rest as it was
    #reoffer({ item = null, count = 0, gold = null }) {
        const { mine } = this.view.trade;
        const items = mine.items.filter((each) => !(item && alike(each, item))).map((each) => ({ ...thingOf(each), count: each.count }));

        if (item && count > 0) {
            items.push({ ...thingOf(item), count });
        }

        this.onCommand({ type: "offer", gold: gold ?? mine.gold, items });
    }

    // --- What's tapped, in words ---

    // The thing tapped (in the pack, or worn), in its card beside it: what it is, and buttons for
    // what can be done with it, the card put away as one's used (none, it isn't showing: on
    // another page, none's tapped, or it was chosen for its wheel)
    #describe() {
        // (An ingredient at a crafter's, held: its card, app/craftinfo.js ingredientInfo)
        if (this.selected?.ingredient) {
            const info = this.#selectedElement() ? this.view.shop?.craft?.card(this.selected.ingredient) : null;

            if (!info) {
                this.about.hidden = true;

                return;
            }

            const inner = element("div", "pack-about-body");

            inner.append(card({ id: this.selected.ingredient, label: info.label, info }, { worth: true }));
            this.about.className = `pack-about rarity-${info.rarity}`;
            this.about.replaceChildren(inner, button("", () => this.#select(null), { label: "Put it away", className: "pack-about-close" }));
            this.about.lastChild.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
            this.about.hidden = false;
            this.#placeAbout();

            return;
        }

        const worn = this.selected?.slot ? this.view.gear.find(({ slot }) => slot === this.selected.slot) : null;
        const stashed = this.selected?.place !== undefined && this.selected.tab === this.view.strongroom?.tab ? this.view.strongroom.slots[this.selected.place] : null;
        const stack = this.selected?.index !== undefined ? this.view.pack[this.selected.index] : stashed;
        const thing = worn?.item ?? stack;

        if (!thing || this.selected.quiet || !this.#selectedElement()) {
            this.about.hidden = true;

            return;
        }

        const actions = element("div", "pack-actions");
        const inner = element("div", "pack-about-body");
        const index = this.selected.index;
        const then = (done) => () => {
            this.#select(null);
            done();
        };

        if (worn) {
            if (!this.view.shop && !this.view.trade) {
                actions.append(button("Take off", then(() => this.onCommand({ type: "unequip", slot: worn.slot })), { label: `Take off ${thing.label}` }));
            }
        } else if (stashed) {
            // (In the stash: taken out into the pack)
            const place = { place: this.selected.place, tab: this.selected.tab };

            actions.append(button("Take out", then(() => this.#across(place)), { label: `Take out: ${stack.label}` }));
        } else {
            // (Carried, at the stash: put in it first of all)
            if (this.view.strongroom) {
                actions.append(button("Put in the stash", then(() => this.#across({ index })), { label: `Put in the stash: ${stack.label}` }));
            }

            actions.append(...this.#actionsFor(stack).map(({ key, label }) => button(label, then(() => this.#do(key, index)), { label: `${label}: ${stack.label}` })));
        }

        // (Its buttons beneath what it is, always in view: what it is scrolls, if it must)
        inner.append(card(thing, { count: stack?.count ?? 1, compare: stack ? (stashed ? "Taken out and put on instead of what's worn:" : "Put on instead of what's worn:") : null, worth: true }));
        this.about.className = `pack-about rarity-${rarityOf(thing)}`;

        // (Under a mouse left over it at the stash: what it is and no more, nothing of it to
        // click, gone as the mouse moves off)
        if (this.selected.hover) {
            this.about.classList.add("hovered");
            this.about.replaceChildren(inner);
            this.about.hidden = false;
            this.#placeAbout();

            return;
        }

        this.about.replaceChildren(inner, ...(actions.childElementCount ? [actions] : []), button("", () => this.#select(null), { label: "Put it away", className: "pack-about-close" }));
        this.about.lastChild.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
        this.about.hidden = false;
        this.#placeAbout();
    }

    // What's tapped, as it's shown: its slot of the pack (on the page showing), or of the paperdoll
    #selectedElement() {
        const { index, slot, place, ingredient, key } = this.selected ?? {};

        if (ingredient) {
            return [...this.body.querySelectorAll("[data-card]")].find((each) => each.dataset.card === key) ?? null;
        }

        return index !== undefined ? this.body.querySelector(`.pack-cell[data-index="${index}"]`) : place !== undefined ? this.body.querySelector(`.stash-cell[data-place="${place}"]`) : slot ? this.body.querySelector(`.doll-slot[data-slot="${slot}"]`) : null;
    }

    // The card put beside what it's about, its point at it, in view: beside it where there's room
    // (over the paperdoll; as tall as what's in view, at most); else below it if it fits there,
    // above it if it fits there, or wherever has more room (or over it, if neither has enough).
    // Out of sight while what it's about is scrolled out of view.
    #placeAbout() {
        const target = this.about.hidden ? null : this.#selectedElement();

        if (!target) {
            return;
        }

        const panel = this.panel.getBoundingClientRect();
        const view = this.body.getBoundingClientRect();
        const box = target.getBoundingClientRect();
        const style = this.about.style;
        const margin = 8;
        const clamp = (value, least, most) => Math.max(least, Math.min(most, value));
        const room = { left: box.left - view.left - margin - ABOUT_GAP, right: view.right - box.right - margin - ABOUT_GAP };
        // (Beside it only where the paperdoll is: its picture beside a slot of it, or all of it
        // beside the pack's slots; not where it's above them, a narrow screen's one column)
        const sideOf = (rect, level) => (!rect || (level && (rect.bottom <= box.top || rect.top >= box.bottom)) ? null : rect.right <= box.left ? "left" : rect.left >= box.right ? "right" : null);
        const doll = this.dollView.isConnected ? this.dollView.getBoundingClientRect() : null;
        const beside = sideOf(doll, true) ?? sideOf(this.dollView.closest(".doll-section")?.getBoundingClientRect(), false);
        const side = beside && room[beside] >= ABOUT_SIDE ? beside : null;
        let width;
        let x;
        let y;
        let height;

        style.visibility = box.bottom < view.top || box.top > view.bottom ? "hidden" : "";

        if (side) {
            width = Math.min(ABOUT_WIDTH, room[side]);
            style.width = `${width}px`;
            style.maxHeight = `${view.height - 2 * margin}px`;
            height = this.about.offsetHeight;
            x = side === "left" ? box.left - ABOUT_GAP - width : box.right + ABOUT_GAP;
            y = clamp(box.top + box.height / 2 - height / 2, view.top + margin, view.bottom - margin - height);
            style.setProperty("--point", `${clamp(box.top + box.height / 2 - y, 18, height - 18)}px`);
        } else {
            const below = view.bottom - box.bottom - ABOUT_GAP - margin;
            const above = box.top - view.top - ABOUT_GAP - margin;

            width = Math.min(ABOUT_WIDTH + 60, view.width - 2 * margin);
            style.width = `${width}px`;
            style.maxHeight = `${view.height - 2 * margin}px`;

            const under = this.about.offsetHeight <= below || (this.about.offsetHeight > above && below >= above);

            style.maxHeight = `${Math.max(under ? below : above, Math.min(200, view.height - 2 * margin))}px`;
            height = this.about.offsetHeight;
            x = clamp(box.left + box.width / 2 - width / 2, view.left + margin, view.right - margin - width);
            y = clamp(under ? box.bottom + ABOUT_GAP : box.top - ABOUT_GAP - height, view.top + margin, view.bottom - margin - height);
            style.setProperty("--point", `${clamp(box.left + box.width / 2 - x, 18, width - 18)}px`);
        }

        // (Its point at what it's about, unless it's had to go over it)
        this.about.dataset.side = side ?? (y >= box.bottom ? "below" : y + height <= box.top ? "above" : "over");
        style.left = `${x - panel.left}px`;
        style.top = `${y - panel.top}px`;
    }

    // What can be done with a stack: [{ key, label }] (trading with another player, only offering it)
    #actionsFor(stack) {
        const trading = Boolean(this.view.shop);
        const actions = [];

        if (this.view.trade) {
            return [{ key: "offer", label: this.#offeredOf(stack) ? "Offer more or fewer" : "Offer" }];
        }

        if ((stack.use || stack.equip) && !trading) {
            actions.push({ key: "use", label: stack.use ?? stack.equip });
        }

        // (A weapon or body armour one of the player's hired adventurers could wear: given them,
        // what they wore back in the pack: core/host.js "outfit")
        if (!trading) {
            for (const { id, name } of stack.giveTo ?? []) {
                actions.push({ key: `give:${id}`, label: `Give to ${name.split(",")[0]}` });
            }
        }

        // (Meat carved from a beast: eaten, or thrown to a beast, as meat bait is: core/wary.js)
        if (stack.toss && !trading) {
            actions.push({ key: "toss", label: "Throw to a beast" });
        }

        // (A tome's read, not put on a wheel; a spell's scroll can be, to read at an enemy)
        if (stack.use && (stack.use !== "Read" || stack.aimed) && !trading) {
            actions.push({ key: "onWheel", label: "Put on a wheel" });
        }

        if (stack.count > 1) {
            actions.push({ key: "split", label: "Split" });
        }

        // (A unique's bound to who it was given to: core/rare.js UNIQUES. Not sold, dropped or
        // given; only thrown away, for good, once they've said they're sure)
        if (stack.bound) {
            actions.push({ key: "discard", label: "Throw away" });

            return actions;
        }

        if (trading) {
            actions.push({ key: "sell", label: `Sell (${stack.price} gold${stack.count > 1 ? " each" : ""})` });
        }

        // (Marked as junk, to go with the rest at a shop that buys it; or not: core/progress.js
        // markJunk)
        if (stack.junkable) {
            actions.push({ key: "junk", label: stack.junk ? "Not junk" : "Mark as junk" });
        }

        actions.push({ key: "drop", label: "Drop" }, { key: "discard", label: "Throw away" });

        return actions;
    }

    // Something done with the stack in a slot: asked how many first, for some of a stack
    async #do(key, index) {
        const stack = this.view?.pack[index];

        if (!stack) {
            return;
        }

        if (key === "use") {
            this.onCommand(stack.equip ? { type: "equip", index } : { type: "use", index });
        } else if (key === "junk") {
            this.onCommand({ type: "markJunk", index, junk: !stack.junk });
        } else if (key.startsWith("give:")) {
            this.onCommand({ type: "outfit", follower: key.slice("give:".length), index });
        } else if (key === "toss") {
            this.onCommand({ type: "use", index, toss: true });
        } else if (key === "onWheel") {
            this.onWheel(stack.id);
        } else if (key === "split") {
            const count = await this.#howMany({ title: `Split ${stack.label}`, verb: "Split off", most: stack.count - 1, value: Math.floor(stack.count / 2) });

            if (count) {
                this.onCommand({ type: "split", index, count });
            }
        } else if (key === "sell" || key === "drop") {
            const verb = key === "sell" ? "Sell" : "Drop";
            const count = stack.count > 1 ? await this.#howMany({ title: `${verb} ${stack.label}`, verb, most: stack.count, value: stack.count, price: key === "sell" ? stack.price : null }) : 1;

            if (count) {
                this.onCommand({ type: key, index, count });
            }
        } else if (key === "discard") {
            // (A unique: asked first, being found nowhere else and never given again; the Prior's,
            // graded, his to give again each time he falls, but no two alike)
            if (stack.bound && !(await this.#sure({ title: `Throw away ${stack.label}?`, text: Number.isFinite(stack.grade) ? "It's found nowhere else: thrown away, it's gone for good. The Prior gives up his mace or his shield each time he falls, but no two ring alike." : "It's found nowhere else: thrown away, it's gone for good, and you'll never be given it again.", verb: "Throw away" }))) {
                return;
            }

            this.onCommand({ type: "discard", index });
        } else if (key === "offer" && this.view.trade) {
            // (As many as they carry of it, exactly as it is, in whichever stacks)
            const most = this.view.pack.reduce((sum, each) => sum + (each && alike(each, stack) ? each.count : 0), 0);
            const count = most > 1 ? await this.#howMany({ title: `Offer ${stack.label}`, verb: "Offer", most, value: this.#offeredOf(stack) || most }) : 1;

            if (count) {
                this.#reoffer({ item: stack, count });
            }
        }
    }

    // --- Tapping, holding and dragging things in the pack and on the paperdoll ---

    // What's under a pointer: a slot of the pack ({ index, element }), the paperdoll's
    // ({ slot, element }), or a page's tab ({ page, element }); at the stash, a place in the tab
    // shown ({ place, tab, element }), or one of its tabs ({ shelf: which, open, element })
    #under(target) {
        const stashed = target?.closest?.(".stash-cell");

        if (stashed && this.panel.contains(stashed)) {
            return { place: Number(stashed.dataset.place), tab: this.view.strongroom?.tab ?? 0, element: stashed };
        }

        const shelf = target?.closest?.(".stash-tab");

        if (shelf && this.panel.contains(shelf)) {
            return { shelf: Number(shelf.dataset.tab), open: !shelf.classList.contains("locked"), element: shelf };
        }

        const cell = target?.closest?.(".pack-cell");

        if (cell && this.panel.contains(cell)) {
            return { index: Number(cell.dataset.index), element: cell };
        }

        const slot = target?.closest?.(".doll-slot");

        if (slot && this.panel.contains(slot)) {
            return { slot: slot.dataset.slot, element: slot };
        }

        const page = target?.closest?.(".pack-page");

        return page && this.panel.contains(page) ? { page: Number(page.dataset.page), element: page } : null;
    }

    // What's in a place: a stack in the pack, or a piece worn; or, in the tab of the stash shown, a stack
    #thingAt(place) {
        if (place?.place !== undefined) {
            return place.tab === this.view.strongroom?.tab ? (this.view.strongroom.slots[place.place] ?? null) : null;
        }

        return place?.index !== undefined ? this.view.pack[place.index] : place?.slot ? (this.view.gear.find(({ slot }) => slot === place.slot)?.item ?? null) : null;
    }

    #listen(area) {
        area.addEventListener("pointerdown", (event) => {
            const place = this.#under(event.target);

            if (!place || place.page !== undefined || place.shelf !== undefined || event.button !== 0 || this.press) {
                return;
            }

            const thing = this.#thingAt(place);
            const press = { id: event.pointerId, place, x: event.clientX, y: event.clientY, at: event.timeStamp, hold: null, mode: null, mouse: event.pointerType === "mouse" };

            // Held: gear goes on or comes off; anything else, its wheel
            if (thing) {
                press.hold = setTimeout(() => this.#held(press), HOLD_MS);
            }

            this.press = press;
            this.moved = (each) => this.#move(each);
            this.upped = (each) => this.#up(each);
            document.addEventListener("pointermove", this.moved);
            document.addEventListener("pointerup", this.upped);
            document.addEventListener("pointercancel", this.upped);
        });

        // At the stash, a mouse left over a thing a moment: what it is, in its card, without
        // moving it; gone as the mouse moves off it (a card tapped, held or right-clicked open
        // stays as it is)
        area.addEventListener("pointerover", (event) => {
            const place = event.pointerType === "mouse" && this.view.strongroom && !this.press ? this.#under(event.target) : null;

            clearTimeout(this.hovering);

            if (!place || !this.#thingAt(place) || this.#chosen(place) || (this.selected && !this.selected.hover)) {
                return;
            }

            this.hovering = setTimeout(() => {
                if (this.open && this.view.strongroom && !this.press && this.#thingAt(place) && place.element.matches(":hover") && (!this.selected || this.selected.hover)) {
                    this.#select(place, { hover: true });
                }
            }, HOVER_MS);
        });

        area.addEventListener("pointerout", (event) => {
            const from = this.#under(event.target);
            const to = this.#under(event.relatedTarget);

            if (event.pointerType !== "mouse" || (from && to && from.element === to.element)) {
                return;
            }

            clearTimeout(this.hovering);

            if (this.selected?.hover) {
                this.#select(null);
            }
        });

        // Right-clicked (or the menu key): the wheel, to click on; at the stash, what it is
        area.addEventListener("contextmenu", (event) => {
            const place = this.#under(event.target);

            event.preventDefault();

            if (this.view.strongroom) {
                if (this.#thingAt(place)) {
                    this.#select(place);
                }
            } else if (place?.index !== undefined && this.view.pack[place.index]) {
                this.#openWheel({ place, clicked: true });
            }
        });

        // Double-clicked: gear on, or off (not at the stash, where each click sends it across)
        area.addEventListener("dblclick", (event) => {
            const place = this.#under(event.target);

            if (place && !this.view.shop && !this.view.trade && !this.view.strongroom) {
                this.#wear(place);
            }
        });

        // Enter or Space on a slot: tapped
        area.addEventListener("keydown", (event) => {
            const place = this.#under(event.target);

            if (place && place.page === undefined && place.shelf === undefined && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();

                if (this.view.strongroom) {
                    this.#across(place);
                } else {
                    this.#select(place);
                }
            }
        });

        // Pressed by a controller's Cross (a click from no pointer: app/padplay.js), at the stash:
        // tapped, sent across
        area.addEventListener("click", (event) => {
            const place = event.detail === 0 && this.view.strongroom ? this.#under(event.target) : null;

            if (place && (place.index !== undefined || place.place !== undefined)) {
                this.#across(place);
            }
        });
    }

    #move(event) {
        const press = this.press;

        if (!press || press.id !== event.pointerId) {
            return;
        }

        const [dx, dy] = [event.clientX - press.x, event.clientY - press.y];

        if (press.mode === "wheel") {
            this.#steer(press, dx, dy);
        } else if (press.mode === "drag") {
            this.#drag(press, event.clientX, event.clientY);
        } else if (!press.mode && Math.hypot(dx, dy) > DRAG) {
            clearTimeout(press.hold);
            press.mode = this.#thingAt(press.place) ? "drag" : "moved";

            if (press.mode === "drag") {
                this.#drag(press, event.clientX, event.clientY);
            }
        }
    }

    #up(event) {
        const press = this.press;

        if (!press || press.id !== event.pointerId) {
            return;
        }

        this.#endPress();

        if (press.mode === "wheel") {
            // (Held with a mouse, the wheel slid onto the screen: let go over a slice, that's
            // chosen; where it went down, it stays to be clicked, as one right-clicked does)
            const direction = !press.done && this.wheel.clickable ? this.wheel.sliceAt(event.clientX, event.clientY) : null;
            const key = direction ? this.wheel.actionAt(direction) : null;

            if (key) {
                press.done = true;
                this.#choose(key);
            } else if (!press.done && this.wheel.clickable && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= DRAG) {
                this.wheel.mark(null);
                this.wheel.element.classList.add("clickable");
            } else if (!press.done) {
                this.#closeWheel();
            }
        } else if (press.mode === "drag") {
            const to = this.#under(document.elementFromPoint(event.clientX, event.clientY));

            press.ghost?.remove();
            this.#light(null);

            if (event.type === "pointerup" && to) {
                this.#dropOn(press.place, to);
            }
        } else if (event.type === "pointerup" && !press.mode) {
            // (Held long enough, though the page was too busy to notice in time: gear on or off;
            // at the stash, what it is. Clicked there, it's sent across; tapped with a finger,
            // its card's shown first, and it's sent across tapped again)
            const thing = this.#thingAt(press.place);

            if (this.view.strongroom) {
                if (event.timeStamp - press.at >= HOLD_MS && thing) {
                    this.#select(press.place);
                } else if (!press.mouse && thing && !this.#chosen(press.place)) {
                    // (Under a finger: what it is first, in its card; tapped again, sent across)
                    this.#select(press.place);
                } else {
                    this.#across(press.place);
                }
            } else if (event.timeStamp - press.at >= HOLD_MS && thing && (press.place.slot || thing.equip) && !this.view.shop && !this.view.trade) {
                this.#held(press);
            } else {
                this.#select(press.place);
            }
        }
    }

    #endPress() {
        clearTimeout(this.press?.hold);
        this.press?.ghost?.remove();
        this.press = null;
        document.removeEventListener("pointermove", this.moved);
        document.removeEventListener("pointerup", this.upped);
        document.removeEventListener("pointercancel", this.upped);
    }

    // Held: a piece of gear put on (from the pack) or taken off (worn); anything else, its wheel
    #held(press) {
        const thing = this.#thingAt(press.place);

        if (!thing) {
            return;
        }

        // (At the stash: what it is, in its card, with what can be done with it)
        if (this.view.strongroom) {
            press.mode = "held";
            globalThis.navigator?.vibrate?.(12);
            this.#select(press.place);

            return;
        }

        if ((press.place.slot || thing.equip) && !this.view.shop && !this.view.trade) {
            press.mode = "held";
            globalThis.navigator?.vibrate?.(18);
            press.place.element.classList.add("worn-now");
            this.#wear(press.place);

            return;
        }

        if (press.place.index !== undefined) {
            this.#openWheel(press);
        }
    }

    // A piece of gear on (from the pack) or off (worn)
    #wear(place) {
        if (place.slot && this.#thingAt(place)) {
            this.onCommand({ type: "unequip", slot: place.slot });
        } else if (place.index !== undefined && this.view.pack[place.index]?.equip) {
            this.onCommand({ type: "equip", index: place.index });
        }
    }

    // Dropped somewhere: in the pack, moved (or, worn, taken off there); on the paperdoll, put on
    // there. At the stash: from the pack into a place of the tab shown, or onto another tab
    // (wherever it goes in it); from the stash into the pack (a slot of it, or wherever it goes,
    // dropped on a page's tab), to another place in the tab shown, or onto another tab
    #dropOn(from, to) {
        const { strongroom } = this.view;

        if (strongroom && (from.index !== undefined || from.place !== undefined)) {
            const onto = to.shelf !== undefined && to.open ? to.shelf : null;

            if (from.index !== undefined && to.place !== undefined) {
                this.onCommand({ type: "strongroom", do: "put", index: from.index, tab: strongroom.tab, to: to.place });
            } else if (from.index !== undefined && onto !== null) {
                this.onCommand({ type: "strongroom", do: "put", index: from.index, tab: onto });
            } else if (from.index !== undefined && to.index !== undefined && from.index !== to.index) {
                this.onCommand({ type: "arrange", from: from.index, to: to.index });
            } else if (from.place !== undefined && to.place !== undefined && (from.tab !== strongroom.tab || from.place !== to.place)) {
                this.onCommand({ type: "strongroom", do: "shift", tab: from.tab, place: from.place, into: strongroom.tab, to: to.place });
            } else if (from.place !== undefined && onto !== null && onto !== from.tab) {
                this.onCommand({ type: "strongroom", do: "shift", tab: from.tab, place: from.place, into: onto });
            } else if (from.place !== undefined && to.index !== undefined) {
                this.onCommand({ type: "strongroom", do: "take", tab: from.tab, place: from.place, to: to.index });
            } else if (from.place !== undefined && to.page !== undefined) {
                this.onCommand({ type: "strongroom", do: "take", tab: from.tab, place: from.place });
            }

            return;
        }

        if (to.index !== undefined) {
            if (from.index !== undefined && from.index !== to.index) {
                this.onCommand({ type: "arrange", from: from.index, to: to.index });
            } else if (from.slot) {
                this.onCommand({ type: "unequip", slot: from.slot, to: to.index });
            }
        } else if (to.slot && from.index !== undefined && this.view.pack[from.index]?.equip) {
            this.onCommand({ type: "equip", index: from.index, to: to.slot });
        }
    }

    // Whether a place is the one whose card is open (the pack's, the stash's or the paperdoll's)
    #chosen(place) {
        const now = this.selected;

        return Boolean(now && place) && (place.place !== undefined ? now.place === place.place && now.tab === place.tab : place.index !== undefined ? now.index === place.index : place.slot !== undefined && now.slot === place.slot);
    }

    // A place tapped (or null): what's there chosen, its card shown; `card` false, chosen without
    // it (`quiet`: its wheel opened)
    #select(place, { card = true, hover = false } = {}) {
        clearTimeout(this.hovering);
        this.selected = this.#thingAt(place) ? { ...(place.slot ? { slot: place.slot } : place.place !== undefined ? { place: place.place, tab: place.tab } : { index: place.index }), ...(card ? {} : { quiet: true }), ...(hover ? { hover: true } : {}) } : null;

        for (const cell of this.panel.querySelectorAll(".pack-cell")) {
            cell.setAttribute("aria-selected", String(cell.classList.contains("stash-cell") ? Number(cell.dataset.place) === this.selected?.place : Number(cell.dataset.index) === this.selected?.index));
        }

        for (const slot of this.panel.querySelectorAll(".doll-slot")) {
            slot.setAttribute("aria-selected", String(slot.dataset.slot === this.selected?.slot));
        }

        this.#describe();
    }

    // Where a thing dragged would go lit (the slots of the paperdoll a piece of gear would go in,
    // lit too as it's picked up); over a page's tab, that page turned to
    #drag(press, x, y) {
        const thing = this.#thingAt(press.place);

        if (!press.ghost) {
            this.#select(null);
            press.ghost = element("div", "pack-ghost");
            press.ghost.innerHTML = icon(thing, 44);
            document.body.append(press.ghost);

            for (const slot of this.panel.querySelectorAll(".doll-slot")) {
                const takes = GEAR_SLOTS.find(({ id }) => id === slot.dataset.slot)?.takes;

                slot.classList.toggle("can-take", Boolean(thing?.takes) && thing.takes === takes && press.place.index !== undefined);
            }
        }

        press.ghost.style.left = `${x}px`;
        press.ghost.style.top = `${y}px`;

        const over = this.#under(document.elementFromPoint(x, y));

        if (over?.page !== undefined) {
            this.#turnTo(over.page);
        }

        // (Over a tab of the stash bought, the stash turned to it)
        if (over?.shelf !== undefined && over.open) {
            this.#turnTab(over.shelf);
        }

        this.#light(over?.page === undefined && over?.shelf === undefined ? over?.element : null);
    }

    #light(target) {
        if (target !== this.target) {
            this.target?.classList.remove("target");
            this.target = target ?? null;
            this.target?.classList.add("target");
        }

        if (!target && !this.press) {
            for (const slot of this.panel.querySelectorAll(".doll-slot.can-take")) {
                slot.classList.remove("can-take");
            }
        }
    }

    // Dragging across the paperdoll's picture turns the player round (it's beneath the panel's
    // ground, so heard on the panel, where it is)
    #listenTurning() {
        let last = null;

        this.body.addEventListener("pointerdown", (event) => {
            const box = this.dollView.isConnected ? this.dollView.getBoundingClientRect() : null;

            if (box && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom && !this.#under(event.target)) {
                last = { id: event.pointerId, x: event.clientX };
                this.body.setPointerCapture?.(event.pointerId);
            }
        });
        this.body.addEventListener("pointermove", (event) => {
            if (last?.id === event.pointerId) {
                this.onTurn(((event.clientX - last.x) / Math.max(80, this.dollView.clientWidth)) * Math.PI * 1.5);
                last.x = event.clientX;
            }
        });

        const end = () => {
            last = null;
        };

        this.body.addEventListener("pointerup", end);
        this.body.addEventListener("pointercancel", end);
    }

    // --- A thing's wheel ---

    #openWheel(press) {
        const stack = this.view?.pack[press.place.index];

        if (!stack) {
            return;
        }

        const slots = {};
        const looks = {};

        for (const { key, label } of this.#actionsFor(stack)) {
            slots[PLACES[key]] = key;
            looks[key] = { label: key === "sell" ? "Sell" : key === "offer" ? "Offer" : key === "junk" ? (stack.junk ? "Not junk" : "Junk") : label, icon: key === "use" ? iconOf(stack) : ICONS[key] };
        }

        // (Held, its middle right under where the finger went down, which the way it's flicked is
        // measured from (at the screen's edge, slid onto it, ActionWheel.show: held with a mouse,
        // the slice under the pointer's chosen); right-clicked, over the thing, kept on the screen
        // to be clicked on)
        const box = press.place.element.getBoundingClientRect();
        const [x, y] = press.clicked ? [box.left + box.width / 2, box.top + box.height / 2] : [press.x, press.y];

        press.mode = "wheel";
        press.done = false;
        this.wheelFor = press.place.index;
        this.wheel.show(x, y, stack.id, slots, { looks, hub: iconOf(stack), onScreen: Boolean(press.clicked), mouse: Boolean(press.mouse) });
        this.wheel.element.classList.toggle("clickable", Boolean(press.clicked));
        this.#select(press.place, { card: false });
        globalThis.navigator?.vibrate?.(12);
    }

    // The finger moves with a thing's wheel open: into a slice, it's done (once; toward the screen's
    // edge, less far if there's not room: flickReach), the puck in the hub of a wheel slid onto the
    // screen showing where it's going. Held with a mouse and slid so, the slice under the pointer
    // shown, chosen as it's let go of (#up)
    #steer(press, dx, dy) {
        if (press.done) {
            return;
        }

        if (this.wheel.clickable) {
            this.wheel.mark(this.wheel.sliceAt(press.x + dx, press.y + dy), "aimed");

            return;
        }

        const dead = flickReach(press.x, press.y, dx, dy, { width: globalThis.innerWidth, height: globalThis.innerHeight, flick: FLICK });
        const direction = directionOf(dx, dy, dead);
        const key = direction ? this.wheel.actionAt(direction) : null;

        this.wheel.point(dx, dy, dead);

        this.wheel.mark(direction, direction ? (key ? "chosen" : "refused") : null);

        if (key) {
            press.done = true;
            this.#choose(key);
        }
    }

    // What's in a slice of a thing's wheel chosen: the wheel closes, and it's done
    #choose(key) {
        const index = this.wheelFor;

        this.wheel.hide({ after: 160 });
        this.wheel.element.classList.remove("clickable");
        this.#do(key, index);
    }

    #closeWheel() {
        if (this.wheel.open) {
            this.wheel.hide();
        }

        this.wheel.element.classList.remove("clickable");
    }

    // --- How many ---

    // Ask how many (1 to `most`, starting at `value`): resolves with it, or null if not
    #howMany({ title, verb, most, value, price = null }) {
        this.#endAsk(null);

        return new Promise((resolve) => {
            const range = Object.assign(document.createElement("input"), { type: "range", min: "1", max: String(most), step: "1", value: String(value) });
            const count = element("output", "pack-ask-count");
            const set = (to) => {
                range.value = String(Math.max(1, Math.min(most, to)));
                count.textContent = price === null ? range.value : `${range.value} (${Number(range.value) * price} gold)`;
            };
            const fewer = button("−", () => set(Number(range.value) - 1), { label: "Fewer", className: "pack-button pack-step" });
            const more = button("+", () => set(Number(range.value) + 1), { label: "More", className: "pack-button pack-step" });
            const row = element("div", "pack-ask-row");
            const buttons = element("div", "pack-ask-buttons");

            range.setAttribute("aria-label", "How many");
            range.addEventListener("input", () => set(Number(range.value)));
            set(value);
            row.append(fewer, range, more);
            buttons.append(button("Cancel", () => this.#endAsk(null)), button(verb, () => this.#endAsk(Number(range.value)), { className: "pack-button primary" }));
            this.ask.replaceChildren(element("h3", "pack-ask-title", title), count, row, buttons);
            this.ask.setAttribute("aria-label", "How many");
            this.ask.hidden = false;
            this.asking = resolve;
            range.focus();
        });
    }

    // --- Sure? ---

    // Ask the player whether they're sure (`title`, `text` under it, `verb` on the button that says
    // they are): resolves true, or false if not (Cancel, or asked something else first)
    #sure({ title, text, verb }) {
        this.#endAsk(null);

        return new Promise((resolve) => {
            const buttons = element("div", "pack-ask-buttons");
            const yes = button(verb, () => this.#endAsk(true), { className: "pack-button primary" });

            buttons.append(button("Cancel", () => this.#endAsk(false)), yes);
            this.ask.replaceChildren(element("h3", "pack-ask-title", title), element("p", "pack-ask-text", text), buttons);
            this.ask.setAttribute("aria-label", title);
            this.ask.hidden = false;
            this.asking = (answer) => resolve(answer === true);
            yes.focus();
        });
    }

    #endAsk(answer) {
        const resolve = this.asking;

        this.asking = null;
        this.ask.hidden = true;
        resolve?.(answer);
    }

    #section(heading, ...content) {
        const section = element("section", "pack-section");

        section.append(element("h3", "pack-heading", heading), ...content);

        return section;
    }
}
