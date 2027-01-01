// The game's heads-up display, drawn with the page (not in 3D): the player's name and health, a
// name and health bar over every other character, numbers for the damage each blow does, and
// messages across the middle of the screen (in a fight, moved up under the buttons or down over the
// Action Bar where it'd cover those fighting). Down the right side, an icon for each of those
// attacking the player: a likeness of them in a red frame, a thin line of their health along its
// foot, whoever the player's set on glowing and pulsing, and locked on, in the lock's sights;
// tapped or held, the game's told. Under a
// health bar, an orange bar shows stamina while it isn't full; under that, an icon for each thing
// lingering on them (poison, a web...) on a blood-red disc, then each spell lasting on them (a
// ward, Reflect...) and each boon (a blessing) on a sapphire tile, darkening round as it wears off:
// in one row as wide as the bars, the last that won't fit an ellipsis, all of them shown while the
// player's card is held. A choice to be made (who to summon; whether to go to someone summoning
// them) asked in a small panel. Once they've registered with the adventurers' guilds, their rank
// shows on their card by their name, a chip of its metal (Copper to Mithril). Down the left side,
// under the minimap, an icon for each of the player's party (their hired adventurers, the creatures
// they've called, the dead they've raised), a likeness in a green frame, the one they've chosen to
// help glowing; tapped or held, the game's told.

import { ICONS, useDefs } from "./icons.js";
import { HOLD_MS, TAP_SLOP } from "./press.js";
import { unreadLabel } from "./partypanel.js";
import { t, tr } from "../core/words.js";
import { secondsSaid } from "./numbers.js";

// How a fight can look on a plate (core/might.js fightLook)
const FIGHT_LOOKS = Object.freeze(["easy", "fair", "hard", "deadly"]);

// How far a message is kept from the buttons along the top and the Action Bar (pixels); and
// with no Action Bar up, how far from the bottom it can come
const MESSAGE_GAP = 10;
const MESSAGE_LOW = 150;

const element = (tag, className, text = "") => Object.assign(document.createElement(tag), { className, textContent: text });

// Things told one after another with commas between, "a, b, c": the commas the language's own
const commas = (items) => (items.length ? items.reduce((all, each) => t`${all}, ${each}##a list, by commas`) : "");

// The lock's sights round the icon of an attacker the player's locked on (attackers): a bracket at
// three corners, and a padlock at the fourth, its top left
const LOCK_SIGHTS = `<svg viewBox="0 0 60 60">
    <path d="M44,1.5 H58.5 V16 M58.5,44 V58.5 H44 M16,58.5 H1.5 V44" fill="none" stroke="#ffd25a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="9" cy="9" r="8.5" fill="#1d1712" stroke="#ffd25a" stroke-width="1.5"/>
    <path d="M6,8.5 V6.8 a3,3 0 0 1 6,0 V8.5" fill="none" stroke="#ffd25a" stroke-width="1.7"/>
    <rect x="4.6" y="8.3" width="8.8" height="6.4" rx="1.3" fill="#ffd25a"/>
</svg>`;

/**
 * How the bars over the others shrink and fade the farther their characters are from the player's
 * own: full size within `near` metres of them, and beyond that smaller and fainter evenly with the
 * distance, gone at the edge of sight (`far` metres; less far where it's dark, as the battle sees
 * it: light.js sightAt), so how big a bar is says how near its character is.
 */
export const PLATE_SIZE = Object.freeze({ near: 12, far: 60 });

// (The player's card, an icon: held a long press, HOLD_MS, not moving more than TAP_SLOP pixels,
// as a long press is everywhere: app/press.js)

/**
 * The party's icons down the left side (pixels): as big as `most` while they fit between the
 * minimap and the thumb stick (or the bottom of the screen, `margin` from it), shrunk to fit as
 * small as `least`, `gap` between them; and more than fit at that, the last a "+N" chip for the rest.
 */
export const PARTY_ICON = Object.freeze({ most: 44, least: 30, gap: 6, margin: 16 });

/**
 * What's said in the party and to the player, on screen (chatLine): how long each line's shown
 * (s, the last fifth of it fading), and how many at most at once (the oldest let go first).
 */
export const CHAT_FEED = Object.freeze({ seconds: 6, most: 3 });

/**
 * How the party's icons fit `count` of them into `room` pixels down the side (PARTY_ICON): how
 * big each is, how many are shown, and how many are left for the "+N" chip (0: none).
 */
export function partyFit(count, room) {
    const { most, least, gap } = PARTY_ICON;
    const size = Math.min(most, Math.floor((room - (count - 1) * gap) / Math.max(1, count)));

    if (size >= least || count === 0) {
        return { size: Math.max(least, size), shown: count, more: 0 };
    }

    // (At their least, as many as fit with the chip under them)
    const shown = Math.max(0, Math.floor((room + gap) / (least + gap)) - 1);

    return { size: least, shown, more: count - shown };
}

// Taps and holds on an icon (an attacker's, one of the party's), each told `onPress` (gesture "tap"
// or "hold", { time: ms, as performance.now(), x, y: where the finger is, pixels (held, where it
// went down: a wheel opened by the hold goes right under it, or, at the screen's edge, beside it),
// pointerId, pointerType (a mouse's wheel, slid onto the screen, is clicked: game.js) }):
// held HOLD_MS, not moving off it (TAP_SLOP), a hold; let go before then, a tap; pressed from the
// keyboard, a tap
function pressable(root, onPress) {
    let held = null;
    const letGo = () => {
        clearTimeout(held?.timer);
        held = null;
    };

    root.addEventListener("pointerdown", (event) => {
        letGo();

        const press = { x: event.clientX, y: event.clientY, done: false };

        press.timer = setTimeout(() => {
            press.done = true;
            onPress("hold", { time: performance.now(), x: press.x, y: press.y, pointerId: event.pointerId, pointerType: event.pointerType });
        }, HOLD_MS);
        held = press;
    });
    root.addEventListener("pointermove", (event) => {
        if (held && !held.done) {
            if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > TAP_SLOP) {
                letGo();
            }
        }
    });
    root.addEventListener("pointerup", (event) => {
        if (held && !held.done) {
            onPress("tap", { time: event.timeStamp, x: event.clientX, y: event.clientY, pointerId: event.pointerId });
        }

        letGo();
    });
    root.addEventListener("pointercancel", letGo);
    root.addEventListener("contextmenu", (event) => event.preventDefault());

    // (Pressed from the keyboard, as a tap)
    root.addEventListener("click", (event) => {
        if (event.detail === 0) {
            const { left, top, width, height } = root.getBoundingClientRect();

            onPress("tap", { time: performance.now(), x: left + width / 2, y: top + height / 2, pointerId: null });
        }
    });
}

// What each kind of the party's called, said with their name
const PARTY_KINDS = { player: t`in your party`, adventurer: t`hired adventurer`, summon: t`called to your side`, risen: t`raised from the dead`, tamed: t`tamed, at your side`, unit: t`with you` };

/**
 * What one of the party said to its ready check, as it's marked on their icon and its leader's
 * panel (party, readyCheck): a tick, ready; a cross, not; an hourglass, not said yet; a dash, no
 * answer in time.
 */
export const READY_MARKS = Object.freeze({
    ready: Object.freeze({ mark: "✓", said: t`Ready` }),
    not: Object.freeze({ mark: "✗", said: t`Not ready` }),
    waiting: Object.freeze({ mark: "⧗", said: t`Not said yet` }),
    none: Object.freeze({ mark: "–", said: t`No answer` }),
});

// A wary beast's mood as its plate marks it (core/wary.js MOODS: hud.mood): its mark, and what
// it's said to be (a hunter watching them, stalking)
// How the player stands in each foe's enmity (battle.js enmityStanding), as its icon on the right
// says it, after its name: its ring red, orange, yellow or grey (hud.js attackers)
const STANDINGS = Object.freeze({ held: t`on you`, near: t`on you, another close behind`, pull: t`about to turn on you`, none: null });

const MOOD_MARKS = Object.freeze({
    warn: Object.freeze({ mark: "!", said: t`Warning you off` }),
    watch: Object.freeze({ mark: "◉", said: t`Watching you`, hunts: t`Stalking you` }),
    avoid: Object.freeze({ mark: "↩", said: t`Keeping away` }),
    curious: Object.freeze({ mark: "?", said: t`Curious` }),
    fed: Object.freeze({ mark: "✓", said: t`Fed: leaving you be` }),
    flee: Object.freeze({ mark: "↯", said: t`Fleeing` }),
});

/**
 * How big a bar's drawn (a share of its full size, and as faint: 0, not at all) over a character
 * `distance` metres from the player's, `sight` of the way as far as by day seen where it is
 * (light.js sightAt).
 */
export function plateScale(distance, sight = 1) {
    const far = PLATE_SIZE.far * sight;
    const near = Math.min(PLATE_SIZE.near, far);

    if (distance <= near) {
        return 1;
    }

    return distance >= far ? 0 : (far - distance) / (far - near);
}

/**
 * How big a bar over someone's head is taken to be at full size (CSS pixels: styles.css
 * `.floater`'s least width, an elite's or a commander's (`elite`) and a fortification's (`fort`),
 * and what its name and its bar come to in height), for telling which bars cover which
 * (Covering). Taken, not measured: reading a bar's size back from the page would lay the page
 * out again for every bar, every frame.
 */
export const PLATE_BOX = Object.freeze({ width: 110, elite: 140, fort: 170, height: 38 });

/**
 * Bars over heads that cover one another (Covering): one is hidden once more than `covered` of
 * it lies under those placed before it; hidden, it's shown again only once less than `clear` of
 * it does (so one at the edge doesn't come and go); and either way no sooner than `hold` seconds
 * after it last changed (so two that keep changing places don't flicker: they change over once
 * in that long at most).
 */
export const PLATE_COVER = Object.freeze({ covered: 0.5, clear: 0.3, hold: 0.5 });

/**
 * Which of a frame's bars over heads are hidden under the others. They're placed in the order of
 * precedence (app/precedence.js: whoever comes first has their bar), each a box on the screen;
 * one that lies under those shown before it by more than PLATE_COVER allows is hidden this
 * frame, and those hidden cover no one. How much of it lies under them is the shares of it under
 * each added up (all of it at most): a little more than what's truly covered where those over
 * it overlap each other, which, shown, they do by less than half. Knows nothing of the page:
 * boxes and numbers (test/plate-cover.test.js).
 */
export class Covering {
    // (The boxes shown so far this frame, four numbers each: left, top, right, bottom)
    #boxes = new Float32Array(4 * 64);
    #count = 0;

    /** A frame begun: nothing placed yet. */
    begin() {
        this.#count = 0;
    }

    /** How many bars are shown so far this frame. */
    get shown() {
        return this.#count;
    }

    /** How much of a box lies under those shown so far (0 to 1). */
    under(left, top, right, bottom) {
        const area = (right - left) * (bottom - top);
        const boxes = this.#boxes;
        let covered = 0;

        if (!(area > 0)) {
            return 0;
        }

        for (let k = 0; k < this.#count * 4; k += 4) {
            const across = Math.min(right, boxes[k + 2]) - Math.max(left, boxes[k]);
            const down = Math.min(bottom, boxes[k + 3]) - Math.max(top, boxes[k + 1]);

            if (across > 0 && down > 0) {
                covered += across * down;

                if (covered >= area) {
                    return 1;
                }
            }
        }

        return covered / area;
    }

    /**
     * A bar placed after those placed before it this frame, its box on the screen (pixels):
     * whether it's hidden under them. `state` is the bar's own, kept by whoever places it from
     * frame to frame and changed here: { hidden, since (when it last changed: `now`'s seconds;
     * -Infinity for one never placed) }. `always`: never hidden (the bar of the one the player's
     * set on, of one of their party, of whoever's attacking them), and shown at once.
     */
    place(state, left, top, right, bottom, now, always = false) {
        const under = always ? 0 : this.under(left, top, right, bottom);
        const hidden = !always && under > (state.hidden ? PLATE_COVER.clear : PLATE_COVER.covered);

        if (hidden !== state.hidden && (always || now - state.since >= PLATE_COVER.hold)) {
            state.hidden = hidden;
            state.since = now;
        }

        if (!state.hidden) {
            if ((this.#count + 1) * 4 > this.#boxes.length) {
                const more = new Float32Array(this.#boxes.length * 2);

                more.set(this.#boxes);
                this.#boxes = more;
            }

            const at = this.#count * 4;

            this.#boxes[at] = left;
            this.#boxes[at + 1] = top;
            this.#boxes[at + 2] = right;
            this.#boxes[at + 3] = bottom;
            this.#count++;
        }

        return state.hidden;
    }
}

/**
 * Where a message goes to keep clear of those fighting (`rects`: { left, top, right, bottom }
 * each, pixels), as big as it is (`size`: { width, height }): of the places it can go (`places`:
 * { x, top } each, pixels, `x` its middle across; the first where it goes as a rule), the one
 * it's at (`now`: an index) while that's clear of them all, else the first that is, else the one
 * over least of them. Returns an index into `places`.
 */
export function messagePlace(places, rects, { width, height }, now = null) {
    const over = ({ x, top }) => rects.reduce((sum, rect) => sum + Math.max(0, Math.min(x + width / 2, rect.right) - Math.max(x - width / 2, rect.left)) * Math.max(0, Math.min(top + height, rect.bottom) - Math.max(top, rect.top)), 0);

    if (now !== null && now < places.length && over(places[now]) === 0) {
        return now;
    }

    let best = 0;
    let least = Infinity;

    for (const [k, place] of places.entries()) {
        const covered = over(place);

        if (covered === 0) {
            return k;
        }

        if (covered < least - 1e-6) {
            [best, least] = [k, covered];
        }
    }

    return best;
}

export class Hud {
    /** @param {HTMLElement} root - The #hud screen (index.html). */
    constructor(root) {
        this.root = root;
        this.plate = root.querySelector("#playerplate");
        this.floaters = root.querySelector("#floaters");
        this.banner = root.querySelector("#banner");
        this.top = root.querySelector(".hud-top");

        // (A message's little X, at its top right: tapped, it's put away; no words of its own)
        this.bannerClose = element("button", "banner-close");
        this.bannerClose.type = "button";
        this.bannerClose.setAttribute("aria-label", t`Dismiss##a message`);
        this.bannerClose.addEventListener("click", () => this.message(""));
        this.quick = root.querySelector(".quickbar");

        // (What's said in the party and to the player, a moment on screen: chatLine. Read out from
        // the party menu's chat, not from here twice)
        this.chatFeed = element("ol", "chatfeed");
        this.chatFeed.setAttribute("aria-hidden", "true");
        root.append(this.chatFeed);

        // (Which of the places a message can go it's at in a fight, or null: where it goes as a rule)
        this.bannerAt = null;
        this.netStatus = root.querySelector("#netstatus");

        /** The minimap's canvas (app/minimap.js draws it). */
        this.map = root.querySelector("#minimap");

        /** How the world's linked (app/worldlink.js: worldLink), in the minimap's corner; tapped, onWorldLink's told. */
        this.linkButton = root.querySelector("#worldlink");
        this.onWorldLink = () => {};
        this.linkButton?.addEventListener("click", () => this.onWorldLink());

        /** The column down the left for the player's party (party), headed by the Party button. */
        this.partyColumn = root.querySelector("#party");
        this.partyButton = root.querySelector("#partybutton");
        this.tracked = new Map();

        /**
         * The bars drawn all at once, over the world (world/plates3d.js Plates3D: the game's to
         * make and give, app/game.js #barsOverHeads), or null: every bar a piece of the page.
         * And whether this frame's are being placed among them (placing).
         */
        this.batch = null;
        this.batching = false;

        /** The players marked away (AFK: core/host.js), by id: marked by their names. */
        this.away = new Set();

        /** The id of the player the plate's for (this game's own: app/game.js me). */
        this.playerId = "player";
        this.bannerTimer = null;
        this.targeted = null;

        /** Hears each message told across the screen (text, seconds): the game's, to keep the last (journal.js). */
        this.onMessage = () => {};

        /**
         * Hears an attacker's icon (attackers) tapped or held: (id, "tap" or "hold", when: ms, as
         * performance.now()).
         */
        this.onAttacker = () => {};

        /**
         * Hears one of the party's icons (party) tapped or held: (id, "tap" or "hold", { time: ms,
         * as performance.now(), x, y: where the finger is, pixels, pointerId: the finger still
         * down, held, or null }); and the "+N" chip for the rest of them tapped.
         */
        this.onPartyMember = () => {};
        this.onPartyMore = () => {};

        // Held, the player's card grows to show all that's on them (not one row of it, the rest
        // an ellipsis); a tap, or held again, and it's back
        let held = null;
        const letGo = () => {
            clearTimeout(held?.timer);
            held = null;
        };

        this.plate.addEventListener("pointerdown", (event) => {
            letGo();

            const opened = this.plate.classList.contains("all");

            held = { x: event.clientX, y: event.clientY, timer: setTimeout(() => this.showAll(!opened), HOLD_MS) };

            if (opened) {
                // (Open: a tap shuts it)
                held.tap = true;
            }
        });
        this.plate.addEventListener("pointermove", (event) => {
            if (held && Math.hypot(event.clientX - held.x, event.clientY - held.y) > TAP_SLOP) {
                letGo();
            }
        });
        this.plate.addEventListener("pointerup", () => {
            if (held?.tap) {
                this.showAll(false);
            }

            letGo();
        });
        this.plate.addEventListener("pointercancel", letGo);
        this.plate.addEventListener("contextmenu", (event) => event.preventDefault());
    }

    /**
     * A hell rift open in the wilds (core/hellrift.js; app/game.js #riftChip): a red chip across the
     * top, under the buttons, its time left ("Hell rift 23:41", the last minutes urgent) and, while
     * the player's in its land, the brimstone its demons have left them; null, none. (Changing the
     * page only when what it shows changes)
     */
    rift(state) {
        if (!state) {
            if (this.riftChip) {
                this.riftChip.hidden = true;
            }

            this.riftShown = null;

            return;
        }

        if (!this.riftChip) {
            this.riftChip = element("div", "riftchip");
            this.riftChip.id = "riftchip";
            this.riftChip.setAttribute("role", "status");
            this.riftChip.append(element("span", "tear"), element("span", "words", t`Hell rift`), element("span", "time"), element("span", "brimstone"));
            this.root.append(this.riftChip);
        }

        const seconds = Math.max(0, Math.ceil(state.left / 1000));
        const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
        const shown = `${time}:${state.brimstone ?? ""}:${Boolean(this.bossBar && !this.bossBar.hidden)}`;

        if (shown === this.riftShown) {
            return;
        }

        this.riftShown = shown;
        this.riftChip.hidden = false;
        this.riftChip.classList.toggle("urgent", seconds <= 300);
        this.riftChip.classList.toggle("low", Boolean(this.bossBar && !this.bossBar.hidden));
        this.riftChip.querySelector(".time").textContent = time;

        const brimstone = this.riftChip.querySelector(".brimstone");

        brimstone.hidden = state.brimstone === null || state.brimstone === undefined;
        brimstone.textContent = t`${state.brimstone ?? 0} brimstone`;
    }

    /**
     * The bar for the great foe near the player (`foe`: { name, hp, maxHp }; the Behemoth of the
     * Rift, app/game.js #bossBar): its name over its health, across the top under the buttons;
     * null, none. (Changing the page only when what it shows changes)
     */
    boss(foe) {
        if (!foe) {
            if (this.bossBar) {
                this.bossBar.hidden = true;
            }

            this.bossShown = null;

            return;
        }

        if (!this.bossBar) {
            this.bossBar = element("div", "bossbar");
            this.bossBar.id = "bossbar";
            this.bossBar.setAttribute("role", "status");
            this.bossBar.append(element("div", "name"), Object.assign(element("div", "bar"), { innerHTML: '<div class="fill"></div>' }));
            this.root.append(this.bossBar);
        }

        const shown = `${foe.name}:${foe.hp}:${foe.maxHp}`;

        if (shown === this.bossShown) {
            return;
        }

        const share = foe.maxHp ? Math.max(0, foe.hp / foe.maxHp) : 0;

        this.bossShown = shown;
        this.bossBar.querySelector(".name").textContent = tr(foe.name);
        this.bossBar.querySelector(".fill").style.transform = `scaleX(${share.toFixed(3)})`;
        this.bossBar.setAttribute("aria-label", t`${foe.name}: ${Math.round(share * 100)}% of its strength left`);
        this.bossBar.hidden = false;
    }

    /** Show all that's on the player on their card (`all`), or one row of it, the rest an ellipsis. */
    showAll(all = true) {
        this.plate.classList.toggle("all", all);

        const row = this.plate.querySelector(".ails");

        if (row) {
            this.#fit(row);
        }
    }

    /** Show the player's name, health and stamina (their id: what's said of them after). */
    setPlayer({ id = "player", name, hp, maxHp, stamina = maxHp, maxStamina = maxHp }) {
        this.playerId = id;
        this.plate.querySelector(".name").textContent = name;
        this.#setBar(this.plate, hp, maxHp);
        this.#setStamina(this.plate, stamina, maxStamina);
    }

    /**
     * Show a bar over another character (hostile ones in red; a fortification's, `kind` "fort",
     * or a camp's stakes hacked at, "stakes", broader and heavier, as strong as it stands; one of
     * the wild's elites', core/creatures.js ELITES, or a battle's commander, core/engagement.js,
     * `rank` "commander", edged and named in gold; a standard-bearer's, "standard", their name
     * under a pennant).
     */
    track(id, { name, hp, maxHp, stamina = maxHp, maxStamina = maxHp, hostile = true, wild = null, kind = null, ally = false, rank = null }) {
        // (One it has already let go, not left where it was with nothing to move it: one begun as the
        // world was made, before its creature was drawn, stayed in the corner of the screen for good
        // as the creature was given another)
        this.tracked.get(id)?.remove();

        const level = wild?.tier ?? null;
        const plate = element("div", `floater plate${hostile ? " hostile" : ""}${ally ? " ally" : ""}${kind === "fort" || kind === "stakes" ? " fort" : ""}${wild?.elite || rank === "commander" ? " elite" : ""}${rank === "standard" ? " standard" : ""}`);
        const bar = element("div", "bar");
        const breath = element("div", "bar stamina");

        bar.append(element("div", "fill"), element("span", "value"));
        breath.append(element("div", "fill"), element("span", "value"));
        breath.hidden = true;
        // (A creature's name, or one of the world's people's, in the player's language; a player's
        // own is never said otherwise, whatever it is: one called "Wolf" is Wolf)
        plate.append(element("span", "name", kind === "player" ? name : tr(name)), bar, breath);
        plate.dataset.id = id;

        // (A creature of the wild's: its level, by its name: "Lv 3", the "Lv" the style sheet's,
        // from here)
        if (level) {
            const chip = element("span", "level", String(level));

            chip.dataset.before = t`Lv ##before a creature's level, on its plate`;
            plate.querySelector(".name").append(chip);
        }

        if (this.away.has(id)) {
            this.#markAway(plate, true);
        }

        // (What the plates drawn all at once need of it, world/plates3d.js: `batch`; only another
        // player's is ever drawn so, and only while it's no one to the player: place)
        plate.what = { name, hostile, ally };
        plate.batchable = kind === "player";
        plate.share = maxHp ? Math.max(0, hp / maxHp) : 0;

        // (Not shown till it's placed, over their head: till they're drawn there's nowhere it is)
        plate.hidden = true;
        plate.classList.toggle("targeted", id === this.targeted);
        this.floaters.append(plate);
        this.tracked.set(id, plate);
        this.setHealth(id, hp, maxHp);
        this.setStamina(id, stamina, maxStamina);
    }

    /**
     * Show the player's rank in the adventurers' guilds on their card, by their name: a chip of
     * its metal (`card`: game.js guildCard, { title, key, merit, to, next }), or none till they register.
     */
    setGuild(card) {
        const chip = this.plate.querySelector(".guild");

        if (!chip) {
            return;
        }

        chip.hidden = !card;
        this.plate.classList.toggle("guilded", Boolean(card));

        if (card) {
            const told = card.next ? t`Adventurers' Guild: ${card.title} rank, ${card.to - card.merit} merit to ${card.next.title}` : t`Adventurers' Guild: ${card.title} rank`;

            chip.textContent = tr(card.title);
            chip.dataset.rank = card.key;
            chip.title = told;
            chip.setAttribute("aria-label", told);
        }
    }

    /** Show how much gold the player has, under their name. */
    setGold(gold) {
        const coins = this.plate.querySelector(".coins");

        if (coins) {
            coins.textContent = t`${gold} gold##a purse's or a price's, where there's little room`;
        }
    }

    /**
     * How a fight with a character looks to the player, on its plate (core/might.js fightLook):
     * `look` "easy" (greyed: what it leaves less likely exceptional), "fair", "hard" or "deadly"
     * (none: as it is); and, while Evaluate's on them, its `power` (0 to 100; `pack`, with others of
     * its pack that came at them), else none.
     */
    sizeUp(id, { look = null, power = null, pack = false } = {}) {
        const plate = this.tracked.get(id);

        if (!plate) {
            return;
        }

        for (const each of FIGHT_LOOKS) {
            plate.classList.toggle(`look-${each}`, each === look);
        }

        let chip = plate.querySelector(".power");

        if (power === null) {
            chip?.remove();

            return;
        }

        if (!chip) {
            chip = element("span", "power");
            // ("Pw 31": the "Pw" the style sheet's, from here)
            chip.dataset.before = t`Pw ##before a creature's power, on its plate`;
            plate.querySelector(".name").append(chip);
        }

        chip.textContent = String(power);
        chip.classList.toggle("pack", pack);
        chip.title = pack ? t`Its power, with those of its pack fighting you` : t`Its power`;
    }

    /**
     * A wary beast's mood on its plate (core/wary.js: "warn", "watch", "avoid", "curious", "fed" or
     * "flee"; null or "attack", none): a mark by its name, coloured for it; a hunter (`hunts`)
     * watching them, stalking them.
     */
    mood(id, kind, { hunts = false } = {}) {
        const plate = this.tracked.get(id);

        if (!plate) {
            return;
        }

        const marked = MOOD_MARKS[kind] ?? null;
        let chip = plate.querySelector(".mood");

        for (const each of Object.keys(MOOD_MARKS)) {
            plate.classList.toggle(`mood-${each}`, each === kind);
        }

        if (!marked) {
            chip?.remove();

            return;
        }

        if (!chip) {
            chip = element("span", "mood");
            plate.querySelector(".name").prepend(chip);
        }

        chip.textContent = marked.mark;
        chip.title = (hunts && marked.hunts) || marked.said;
        chip.setAttribute("aria-label", chip.title);
    }

    /**
     * A taunt on a foe, marked on its plate by its name (`left`: the share of it still to go, 0 to
     * 1, swept round its mark as it passes; null: none, its mark gone); `by`: whose taunt it is.
     */
    taunt(id, left, by = "") {
        const plate = this.tracked.get(id);

        if (!plate) {
            return;
        }

        let chip = plate.querySelector(".taunt");

        if (left === null) {
            chip?.remove();

            return;
        }

        if (!chip) {
            chip = element("span", "taunt");
            plate.querySelector(".name").prepend(chip);
        }

        chip.style.setProperty("--left", left.toFixed(2));
        chip.title = by ? t`Taunted by ${by}` : t`Taunted`;
        chip.setAttribute("aria-label", chip.title);
    }

    /** Take away the bar over a character (gone from the world). */
    untrack(id) {
        this.tracked.get(id)?.remove();
        this.tracked.delete(id);
        this.batch?.forget(id);

        if (this.targeted === id) {
            this.targeted = null;
        }
    }

    /** Change a character's health (the player's plate, or its bar). */
    setHealth(id, hp, maxHp) {
        const plate = this.#plateOf(id);

        if (!plate) {
            return;
        }

        plate.share = maxHp ? Math.max(0, hp / maxHp) : 0;

        // (One drawn with the rest, world/plates3d.js: its bar's the batch's to draw, from that
        // number; the page's written when it's a piece of the page again, #unbatch)
        if (plate.batched) {
            plate.owed = { ...plate.owed, health: [hp, maxHp] };

            return;
        }

        this.#setBar(plate, hp, maxHp);
    }

    /**
     * Show what's lingering on a character (the player's plate, or over another's bar): an icon
     * for each ([{ kind, icon (an ICONS key), label, left (the share of its time still to go),
     * buff (what does them good: a spell lasting on them, a boon; not an affliction), curing (the
     * one the player's Cure would cure: ringed) }]), or none.
     */
    setAfflictions(id, ailments) {
        const plate = this.#plateOf(id);

        if (!plate) {
            return;
        }

        // (With something lingering on it, a bar over a head is a piece of the page, never one of
        // those drawn all at once: place)
        if (plate !== this.plate) {
            if (plate.plain === (ailments.length === 0)) {
                if (!ailments.length) {
                    return;
                }
            } else {
                plate.plain = ailments.length === 0;
            }
        }

        let row = plate.querySelector(".ails");

        if (!ailments.length) {
            row?.remove();

            return;
        }

        if (!row) {
            row = element("div", "ails");
            plate.append(row);
        }

        // (Made again only when what's on them, or its order, changes; how long each has to go,
        // every time)
        const key = ailments.map(({ kind, icon, curing = false }) => `${kind}:${icon}${curing ? ":curing" : ""}`).join(",");

        if (row.dataset.key !== key) {
            const more = element("span", "ail more", "…");

            // (The icons' gradients and glows in the page, as the wheels and the pack put them:
            // the plate may show one before either's been opened)
            useDefs(this.root.ownerDocument);

            more.setAttribute("role", "img");
            row.dataset.key = key;
            row.replaceChildren(
                ...ailments.map(({ kind, icon, label, buff = false, curing = false }) => {
                    const each = element("span", `ail ail-${kind}${buff ? " buff" : ""}${curing ? " curing" : ""}`);

                    each.title = curing ? t`${label}: Cure's next` : tr(label);
                    each.setAttribute("role", "img");
                    each.setAttribute("aria-label", tr(label));
                    each.innerHTML = `<svg viewBox="-24 -24 48 48" aria-hidden="true">${ICONS[icon] ?? ""}</svg>`;

                    return each;
                }),
                more,
            );
            this.#fit(row);
        }

        ailments.forEach(({ left }, index) => row.children[index]?.style.setProperty("--left", Math.max(0, Math.min(1, left)).toFixed(3)));
    }

    // One row of what's on someone, as wide as their bars: as many as fit, the last of them an
    // ellipsis if not all do (all of them on the player's card while it's held open)
    #fit(row) {
        const icons = [...row.children].filter((each) => !each.classList.contains("more"));
        const more = row.querySelector(".more");

        for (const each of icons) {
            each.hidden = false;
        }

        more.hidden = true;

        if (row.closest(".plate")?.classList.contains("all") || row.scrollWidth <= row.clientWidth + 1) {
            return;
        }

        more.hidden = false;

        let shown = icons.length;

        while (shown > 1 && row.scrollWidth > row.clientWidth + 1) {
            icons[--shown].hidden = true;
        }

        const hidden = icons.length - shown;

        more.title = t`${hidden} more: hold your card to see them all`;
        more.setAttribute("aria-label", more.title);
    }

    /**
     * The player's horse's health (core/mounts.js: blows aimed at them land on it, ridden), its
     * name with it: a brown bar under theirs, shown while it's out; hidden (`hp` null) once it's
     * gone.
     */
    setMount(hp, maxHp, name = null) {
        const bar = this.plate?.querySelector(".bar.mount");
        const shown = hp === null ? "none" : `${hp} / ${maxHp} ${name ?? ""}`;

        if (!bar || bar.dataset.shown === shown) {
            return;
        }

        bar.dataset.shown = shown;
        bar.hidden = hp === null;

        if (!bar.hidden) {
            bar.querySelector(".fill").style.transform = `scaleX(${Math.max(0, hp / maxHp).toFixed(3)})`;
            bar.querySelector(".value").textContent = `${Math.ceil(hp)} / ${maxHp}`;
            bar.querySelector(".horse").textContent = name ?? "";
            bar.setAttribute("aria-label", t`${name ?? t`Your horse`}: ${Math.ceil(hp)} of ${maxHp} health`);
        }
    }

    /** Change a character's stamina: its orange bar, shown while it isn't full. */
    setStamina(id, stamina, maxStamina) {
        const plate = this.#plateOf(id);

        if (!plate) {
            return;
        }

        // (One drawn with the rest shows no breath: the page's written when it's a piece of it again)
        if (plate.batched) {
            if (plate.staminaOwed !== stamina || plate.staminaOwedMost !== maxStamina) {
                plate.staminaOwed = stamina;
                plate.staminaOwedMost = maxStamina;
                plate.owed ??= {};
                plate.owed.stamina = true;
            }

            return;
        }

        this.#setStamina(plate, stamina, maxStamina);
    }

    /**
     * How many lines said in the player's party they haven't seen (partypanel.js unreadLabel), as
     * a badge on the Party button: none, no badge.
     */
    /**
     * How much of the war's news the player hasn't heard from a crier yet, on the compass (the
     * minimap folded into it: a badge, as the party's unread messages are; none at nothing).
     */
    newsUnread(count) {
        const compass = document.getElementById("compass");
        const badge = compass?.querySelector("#newsunread");
        const label = unreadLabel(count);

        if (!badge || badge.textContent === label) {
            return;
        }

        badge.textContent = label;
        badge.hidden = !label;
        compass.setAttribute("aria-label", label ? (count === 1 ? t`Compass: open the map. ${count} piece of news to hear from a crier` : t`Compass: open the map. ${count} pieces of news to hear from a crier`) : t`Compass: open the map`);
    }

    /**
     * Words said over someone's head (`id`'s: a crier calling out), in a bubble, for `seconds`, in
     * place of any they were saying; none ("") takes them away. Placed each frame (placeSaid), as
     * their plate is.
     */
    say(id, text, seconds = 3) {
        this.said ??= new Map();

        const bubble = this.said.get(id) ?? { element: element("div", "floater said") };

        if (!text) {
            bubble.element.remove();
            this.said.delete(id);

            return;
        }

        bubble.element.dataset.id = id;
        bubble.element.textContent = text;
        bubble.element.hidden = true;
        bubble.until = performance.now() + seconds * 1000;
        this.floaters.append(bubble.element);
        this.said.set(id, bubble);
    }

    /**
     * Where someone's words go (`point`: client pixels over their head; null, not on screen), how far
     * off they are (`depth`, metres: the nearer over the further, over everyone's plates); gone once
     * their time's up.
     */
    placeSaid(id, point, { depth = 0, now = performance.now() } = {}) {
        const bubble = this.said?.get(id);

        if (!bubble) {
            return;
        }

        if (now >= bubble.until) {
            bubble.element.remove();
            this.said.delete(id);

            return;
        }

        bubble.element.hidden = !point;

        if (point) {
            bubble.element.style.transform = `translate3d(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
            bubble.element.style.zIndex = String(Math.max(1, 20000 - Math.round(depth)));
        }
    }

    partyUnread(count) {
        const badge = this.partyButton?.querySelector("#partyunread");
        const label = unreadLabel(count);

        if (!badge || badge.textContent === label) {
            return;
        }

        badge.textContent = label;
        badge.hidden = !label;
        this.partyButton.setAttribute("aria-label", label ? (count === 1 ? t`Party, ${count} unread message` : t`Party, ${count} unread messages`) : t`Party`);
    }

    /** Mark another character as one of the player's party (its name in green), or not. */
    setAlly(id, ally) {
        const plate = this.tracked.get(id);

        if (plate?.what) {
            plate.what.ally = ally;
        }

        plate?.classList.toggle("ally", ally);
    }

    /** Mark the character the player is set to fight (its bar lit up), or no one (null). */
    setTarget(id) {
        if (id === this.targeted) {
            return;
        }

        this.tracked.get(this.targeted)?.classList.remove("targeted");
        this.targeted = id;
        this.tracked.get(id)?.classList.add("targeted");
    }

    /**
     * A frame's bars about to be placed, in the order of precedence (app/precedence.js: `place`
     * told each one's place in it, `over`), at `now` seconds of the game's clock: none placed yet
     * (Covering).
     */
    placing(now, rect = null) {
        this.covering ??= new Covering();
        this.covering.begin();
        this.placingAt = now;

        // (Those drawn all at once, world/plates3d.js: none yet this frame; `rect`, where the
        // canvas they're drawn on is on the page)
        this.batching = Boolean(this.batch && rect);

        if (this.batching) {
            this.batch.begin(rect);
        }
    }

    /** A frame's bars all placed (after `placing` and each `place`): those drawn all at once, drawn. */
    placed() {
        if (this.batching) {
            this.batch.end();
        }
    }

    // A bar drawn with the rest (world/plates3d.js) a piece of the page again: what it was told
    // meanwhile, its health and its breath, written now
    #unbatch(plate) {
        const owed = plate.owed;

        plate.batched = false;
        plate.owed = null;

        if (owed?.health) {
            this.#setBar(plate, ...owed.health);
        }

        if (owed?.stamina) {
            this.#setStamina(plate, plate.staminaOwed, plate.staminaOwedMost);
        }
    }

    /**
     * Move a character's bar to a point on the screen (client pixels), or hide it (null): drawn at
     * `scale` of its size and as faint (plateScale; hidden at none), standing on the point; the
     * one the player's set to fight over them all. Placed in the order of precedence (`over`: its
     * place in it this frame, 0 the first, after `placing`), it's over those placed after it, and
     * hidden where it would lie under those placed before it (Covering, PLATE_COVER), unless it's
     * never to be (`always`: one of the party's, an attacker's; the target's never is). Placed
     * with no order said, the nearer (`depth`: metres from the camera) is over the farther, and
     * none is hidden under another.
     */
    place(id, point, { scale = 1, depth = 0, dim = false, over = null, always = false } = {}) {
        const plate = this.tracked.get(id);

        if (!plate) {
            return;
        }

        let hidden = !point || scale <= 0;

        if (!hidden && over !== null && this.covering) {
            // (Its box: as big as its kind is taken to be, standing on the point)
            plate.box ??= plate.classList.contains("fort") ? PLATE_BOX.fort : plate.classList.contains("elite") ? PLATE_BOX.elite : PLATE_BOX.width;
            plate.cover ??= { hidden: false, since: -Infinity };

            const half = (plate.box * scale) / 2;

            hidden = this.covering.place(plate.cover, point.x - half, point.y - PLATE_BOX.height * scale, point.x + half, point.y, this.placingAt, always || id === this.targeted);
        }

        // (Another player's who's no one to the player, with plates drawn all at once: one of
        // those, world/plates3d.js, a name and a bar; its piece of the page hidden, once, and not
        // written to again while it's so. One with something more to show, a mark or what's
        // lingering on it, stays a piece of the page)
        if (this.batching && plate.batchable && !always && id !== this.targeted && plate.plain !== false) {
            if (!plate.batched) {
                plate.batched = true;
                plate.hidden = true;
            }

            if (!hidden) {
                plate.what.away = this.away.has(id);

                if (!this.batch.add(id, plate.what, point.x, point.y, { scale, opacity: Number(scale.toFixed(2)), share: plate.share, dim })) {
                    // (No room among them: none this frame)
                }
            }

            return;
        }

        if (plate.batched) {
            this.#unbatch(plate);
        }

        // (Only when it changes: showing or hiding one lays the page out again)
        if (plate.hidden !== hidden) {
            plate.hidden = hidden;
        }

        if (!hidden) {
            const faint = scale.toFixed(2);

            // (A foe in reach the player can't act on yet, too dark or something in the way: greyed)
            if (plate.dim !== dim) {
                plate.dim = dim;
                plate.classList.toggle("unseen", dim);
            }

            plate.style.transform = `translate3d(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;

            if (plate.faint !== faint) {
                plate.faint = faint;
                plate.style.opacity = faint;
            }

            const layer = id === this.targeted ? 10000 : Math.max(1, 9999 - (over ?? Math.round(depth)));

            if (plate.layer !== layer) {
                plate.layer = layer;
                plate.style.zIndex = String(layer);
            }
        }
    }

    /**
     * Arrows at the screen's edge for those attacking the player out of view, each pointing the
     * way to them: [{ x, y (client pixels), angle (radians, clockwise from pointing up), ranged
     * (one that shoots or throws: its own colour), winding (a blow or shot at the player drawn
     * back: flashing) }]; the rest hidden.
     */
    threats(arrows) {
        this.arrows ??= [];

        // (Their own layer, over the buttons and the Action Bar: styles.css #threats)
        if (!this.threatLayer) {
            this.threatLayer = element("div", "");
            this.threatLayer.id = "threats";
            this.threatLayer.setAttribute("aria-hidden", "true");
            this.root.append(this.threatLayer);
        }

        while (this.arrows.length < arrows.length) {
            const arrow = element("div", "threat");

            this.threatLayer.append(arrow);
            this.arrows.push(arrow);
        }

        this.arrows.forEach((arrow, k) => {
            const at = arrows[k];

            arrow.hidden = !at;

            if (at) {
                arrow.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${at.angle.toFixed(3)}rad)`;
                arrow.classList.toggle("ranged", Boolean(at.ranged));
                arrow.classList.toggle("winding", Boolean(at.winding));
            }
        });
    }

    /**
     * A number rising from a point on the screen: the damage a blow did (or "Miss"), or `kind`
     * "heal" (green: hit points back) or "stun" (the word, in gold).
     */
    damage(point, text, { toPlayer = false, kind = "" } = {}) {
        if (!point) {
            return;
        }

        const number = element("div", `damage${toPlayer ? " to-player" : ""}${kind ? ` ${kind}` : ""}`, String(text));

        number.style.left = `${point.x.toFixed(1)}px`;
        number.style.top = `${point.y.toFixed(1)}px`;
        number.style.setProperty("--drift", `${(Math.random() * 40 - 20).toFixed(0)}px`);
        number.addEventListener("animationend", () => number.remove());
        this.floaters.append(number);
    }

    /**
     * A line said in the player's party, or a direct message to or from them, on screen just above
     * the Action Bar for CHAT_FEED.seconds, then faded (Game options: Party chat on screen):
     * `who` said it ("Bryn", "You", "From Cai", "To Cai"), what, and whether it's theirs (`mine`)
     * or a direct message (`dm`). The newest at the foot, CHAT_FEED.most at most.
     */
    chatLine({ who, text, mine = false, dm = false }) {
        const line = element("li", `chatfeed-line${mine ? " mine" : ""}${dm ? " dm" : ""}`);

        line.append(element("span", "chatfeed-name", who), `: ${text}`);
        line.style.setProperty("--chatfeed-life", `${CHAT_FEED.seconds}s`);
        line.addEventListener("animationend", () => line.remove());
        this.chatFeed.append(line);

        while (this.chatFeed.children.length > CHAT_FEED.most) {
            this.chatFeed.firstElementChild.remove();
        }
    }

    /**
     * A message across the middle of the screen, for `seconds` (or until the next one, or till its
     * little X is tapped).
     */
    message(text, seconds = 3) {
        clearTimeout(this.bannerTimer);
        this.banner.textContent = text;
        this.banner.hidden = !text;
        // (Another message: as big as it is, for keepClear to measure again)
        this.bannerSaid = (this.bannerSaid ?? 0) + 1;

        if (text) {
            this.banner.append(this.bannerClose);
            this.onMessage(text, seconds);
        }

        if (text && seconds) {
            this.bannerTimer = setTimeout(() => (this.banner.hidden = true), seconds * 1000);
        }
    }

    /**
     * Keep a message clear of those fighting (`rects`: where each is on the page, { left, top,
     * right, bottom }, pixels, their name and bar over them too): where it goes as a rule (28% of
     * the way down) if that's clear of them, else just under the buttons along the top (and the
     * minimap, on a screen so narrow it would reach under it), else just over the Action Bar
     * (or the bottom), else at the left of the screen or its right (left of the attackers' icons),
     * a little up from half way; the one over least of them if none is, never over the icons where
     * it can help it. None fighting, back where it goes as a rule.
     */
    keepClear(rects) {
        if (this.banner.hidden || !rects.length) {
            if (this.bannerAt !== null) {
                this.bannerAt = null;
                this.banner.style.translate = "";
            }

            return;
        }

        const { screen, width, height, middle, side, under, quick, icons } = this.#messageRoom();
        // (On a phone on its side they're a row under the buttons, not a column down the side: under
        // them, then, and nothing to keep clear of lower down)
        const row = icons && icons.bottom < screen.top + screen.height / 2;
        const below = row ? Math.max(under, icons.bottom - screen.top + MESSAGE_GAP) : under;
        const [usual, aside, low] = [screen.height * 0.28, MESSAGE_GAP + width / 2, screen.height * 0.45 - height / 2];
        const places = [
            { x: middle, top: usual },
            { x: middle, top: below },
            { x: middle, top: quick - screen.top - MESSAGE_GAP - height },
            { x: Math.min(middle, side + aside), top: low },
            { x: Math.max(middle, (icons && !row ? icons.left - screen.left : screen.width) - aside), top: low },
        ];
        const at = messagePlace(
            places,
            [...rects, ...(icons ? [icons] : [])].map(({ left, top, right, bottom }) => ({ left: left - screen.left, top: top - screen.top, right: right - screen.left, bottom: bottom - screen.top })),
            { width, height },
            this.bannerAt,
        );

        if (at !== this.bannerAt) {
            this.bannerAt = at;
            // (Moved from where it goes as a rule, as wide as it is there)
            this.banner.style.translate = `${(places[at].x - middle).toFixed(0)}px ${(places[at].top - usual).toFixed(0)}px`;
        }
    }

    // What a message is kept clear of that doesn't move with the fight (keepClear): the screen,
    // how big the message is, how far down the buttons along the top (and the minimap, where it
    // reaches under the message) come, where the Action Bar's top is (or the bottom), and the
    // attackers' icons (down the right, or in a row under the buttons). Seven boxes read from the page, straight after the frame's
    // written to it (the enemies list, the arrows), which made the browser lay the page out again
    // every frame a message was up in a fight: measured again only when what decides them changes
    // (the screen, the message, the minimap, the Action Bar up or down, how many icons), and for
    // a moment after, while things slide into place; as #partyFit is.
    #messageRoom() {
        const quickUp = Boolean(this.quick?.classList.contains("up"));
        const key = `${innerWidth}x${innerHeight} ${this.bannerSaid ?? 0} ${this.map.hidden} ${document.body.dataset.minimap} ${quickUp} ${this.attackerCount ?? 0}`;
        const now = performance.now();

        if (key !== this.roomKey) {
            this.roomKey = key;
            this.roomSettle = now + 400;
        } else if (now > this.roomSettle && this.room) {
            return this.room;
        }

        const screen = this.root.getBoundingClientRect();
        const { offsetWidth: width, offsetHeight: height } = this.banner;
        // (Under the buttons, and the minimap too where it reaches under the message: a narrow screen)
        const map = !this.map.hidden && this.map.getBoundingClientRect();
        // (Where it goes as a rule is the middle of the screen; on a phone on its side, of what's to
        // the right of the party, beside the minimap there: styles.css --beside-party)
        const middle = this.banner.offsetLeft;
        const side = middle > screen.width / 2 + 1 ? Math.max(0, this.partyButton.getBoundingClientRect().right - screen.left) : 0;
        const reaches = map && map.right > screen.left + middle - width / 2;
        const under = Math.max(this.top?.getBoundingClientRect().bottom ?? screen.top, reaches ? map.bottom : screen.top) - screen.top + MESSAGE_GAP;
        const quick = quickUp ? this.quick.getBoundingClientRect().top : screen.bottom - MESSAGE_LOW;
        // (Clear of the attackers' icons down the right side, too)
        const icons = this.attackerColumn && !this.attackerColumn.hidden ? this.attackerColumn.getBoundingClientRect() : null;

        this.room = { screen, width, height, middle, side, under, quick, icons };

        return this.room;
    }

    /**
     * The icons down the right side of the screen for the foes about the player, in order (none:
     * gone): [{ id, name, hp, maxHp, target, locked, attacking, picture, standing, on }] (`target`:
     * whoever the player's set on, its frame glowing and pulsing; `locked`: the player locked on
     * them, the lock's sights round it and a padlock at its corner; `attacking`: after the player,
     * its frame full red, else in range and seen, not after them (yet), its frame fainter;
     * `picture`: an ImageData, their likeness, or null till it's drawn, their name's first letter
     * shown till then; `standing`: how the player stands in its enmity (battle.js
     * enmityStanding), a ring round it, thicker the surer it's on them: red, it's on them; orange,
     * on them with another close; yellow, about to turn on them; grey, not; none, not shown
     * (Game options: Show whom foes are on); `on`: whom else it's on, { name, colour }, a dot at
     * its foot in a player's colour, or with the initial of one of their own). Tapped, or held
     * (HOLD_MS, not moving off it), each tells onAttacker.
     */
    attackers(list) {
        if (!this.attackerColumn) {
            this.attackerColumn = element("div", "");
            this.attackerColumn.id = "attackers";
            this.attackerColumn.setAttribute("role", "group");
            this.attackerColumn.setAttribute("aria-label", t`Enemies`);
            this.root.append(this.attackerColumn);
            this.attackerIcons = new Map();
        }

        const shown = new Set(list.map(({ id }) => id));

        for (const [id, icon] of this.attackerIcons) {
            if (!shown.has(id)) {
                icon.root.remove();
                this.attackerIcons.delete(id);
            }
        }

        list.forEach(({ id, name, hp, maxHp, target, locked = false, attacking = true, picture, standing = null, on = null }, k) => {
            const icon = this.attackerIcons.get(id) ?? this.#attackerIcon(id);
            const health = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));

            if (this.attackerColumn.children[k] !== icon.root) {
                this.attackerColumn.insertBefore(icon.root, this.attackerColumn.children[k] ?? null);
            }

            icon.initial.textContent = name.slice(0, 1).toUpperCase();
            icon.root.classList.toggle("target", Boolean(target));
            icon.root.classList.toggle("locked", Boolean(locked));
            icon.root.classList.toggle("idle", !attacking && !target);
            // (How the player stands in its enmity and whom else it's on, after its name; what the
            // player's doing about it, and a tap's, last)
            const said = [name, STANDINGS[standing], on ? t`on ${on.name}` : null, locked ? t`locked on (tap to let go)` : target ? t`set on` : attacking ? null : t`in range`];

            icon.root.setAttribute("aria-label", commas(said.filter(Boolean)));
            icon.root.setAttribute("aria-pressed", String(Boolean(target)));
            icon.health.style.transform = `scaleX(${health.toFixed(3)})`;

            // (How the player stands in its enmity, its ring; and whom else it's on, its dot)
            if (icon.standing !== standing) {
                for (const each of Object.keys(STANDINGS)) {
                    icon.root.classList.toggle(`enmity-${each}`, each === standing);
                }

                icon.standing = standing;
            }

            const onKey = on ? `${on.name}|${on.colour ?? ""}` : "";

            if (icon.onKey !== onKey) {
                icon.onKey = onKey;
                icon.on.hidden = !on;
                icon.on.textContent = on && !on.colour ? on.name.slice(0, 1).toUpperCase() : "";
                icon.on.style.background = on?.colour ?? "";
            }

            if (picture && !icon.painted) {
                icon.canvas.width = picture.width;
                icon.canvas.height = picture.height;
                icon.canvas.getContext("2d").putImageData(picture, 0, 0);
                icon.painted = true;
                icon.root.classList.add("painted");
            }
        });

        this.attackerColumn.hidden = list.length === 0;
        // (How many: what a message is kept clear of is measured again as that changes, #messageRoom)
        this.attackerCount = list.length;
    }

    // An attacker's icon (attackers): a button with their likeness and a line of their health, the
    // lock's sights (shown while locked on them), and a dot for whom else it's on; a tap or a hold
    // on it heard
    #attackerIcon(id) {
        const root = element("button", "attacker");
        const canvas = element("canvas", "attacker-likeness");
        const initial = element("span", "attacker-initial");
        const line = element("span", "attacker-health");
        const health = element("span", "attacker-health-fill");
        const lock = element("span", "attacker-lock");
        const on = element("span", "attacker-on");

        root.type = "button";
        root.dataset.id = id;
        line.append(health);
        initial.setAttribute("aria-hidden", "true");
        lock.setAttribute("aria-hidden", "true");
        lock.innerHTML = LOCK_SIGHTS;
        on.setAttribute("aria-hidden", "true");
        on.hidden = true;
        root.append(initial, canvas, line, lock, on);
        pressable(root, (gesture, { time }) => this.onAttacker(id, gesture, time));

        const icon = { root, canvas, initial, health, on, painted: false, standing: null, onKey: "" };

        this.attackerIcons.set(id, icon);

        return icon;
    }

    /**
     * The icons down the left side of the screen, under the minimap and the Party button (over the
     * thumb stick, if it's shown), for the player's party, in order (none: gone): [{ id, name, hp, maxHp, kind, ally,
     * waiting, away, left, picture, leader, ready }] (`kind`: "player", "adventurer", "summon", "risen" or "unit";
     * `ready`: what a player said to the party's ready check, "ready", "not", "waiting" or "none",
     * marked at its corner (READY_MARKS), or null;
     * `leader`: a player leading the party, crowned; `colour`: a player's own in the party, their
     * frame and initial in it (app/mapicons.js PARTY_COLOURS); `foes`: how many foes are on them,
     * a count at its corner (none, or Show whom foes are on off: none shown);
     * `ally`: the one the player's chosen to help, its frame glowing green; `waiting`: told to wait
     * where they are; `away`: not where the player is; `left`: a called creature's time, the share
     * of it left, or null; `picture` as attackers'). As many as fit (partyFit), shrunk to, then a
     * "+N" chip for the rest. Tapped or held, each tells onPartyMember; the chip, onPartyMore.
     */
    party(list) {
        if (!this.partyIcons) {
            this.partyMore = element("button", "member-more", "+0");
            this.partyMore.type = "button";
            this.partyMore.hidden = true;
            this.partyMore.addEventListener("click", () => this.onPartyMore());
            this.partyColumn.append(this.partyMore);
            this.partyIcons = new Map();
        }

        const column = this.partyColumn;
        const { size, shown, more } = list.length ? this.#partyFit(list.length) : { size: PARTY_ICON.most, shown: 0, more: 0 };
        const showing = list.slice(0, shown);
        const ids = new Set(showing.map(({ id }) => id));

        for (const [id, icon] of this.partyIcons) {
            if (!ids.has(id)) {
                icon.root.remove();
                this.partyIcons.delete(id);
            }
        }

        if (column.dataset.size !== String(size)) {
            column.dataset.size = String(size);
            column.style.setProperty("--member-size", `${size}px`);
        }

        showing.forEach(({ id, name, hp, maxHp, kind, ally = false, waiting = false, away = false, left = null, picture = null, leader = false, colour = null, foes = 0, ready = null }, k) => {
            const icon = this.partyIcons.get(id) ?? this.#memberIcon(id);
            const health = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
            const look = `${kind}|${ally}|${waiting}|${away}|${name}|${leader}|${colour}`;

            // (Under the Party button)
            if (column.children[k + 1] !== icon.root) {
                column.insertBefore(icon.root, column.children[k + 1] ?? null);
            }

            // (What doesn't change from frame to frame, set only when it does)
            if (icon.look !== look) {
                icon.look = look;
                icon.root.className = `member ${kind}${ally ? " ally" : ""}${waiting ? " waiting" : ""}${away ? " away" : ""}${leader ? " leader" : ""}${icon.painted ? " painted" : ""}`;
                icon.initial.textContent = name.slice(0, 1).toUpperCase();

                if (colour) {
                    icon.root.style.setProperty("--member-colour", colour);
                } else {
                    icon.root.style.removeProperty("--member-colour");
                }
                icon.root.setAttribute("aria-label", commas([name, leader ? t`leading your party` : (PARTY_KINDS[kind] ?? PARTY_KINDS.unit), waiting ? t`waiting` : null, ally ? t`chosen to help` : null].filter(Boolean)));
                icon.root.setAttribute("aria-pressed", String(ally));
            }

            icon.health.style.transform = `scaleX(${health.toFixed(3)})`;
            icon.time.hidden = left === null;

            // (What they said to the party's ready check: READY_MARKS)
            if (icon.readyShown !== ready) {
                icon.readyShown = ready;
                icon.ready.hidden = !ready;
                icon.ready.className = `member-ready${ready ? ` ${ready}` : ""}`;
                icon.ready.textContent = READY_MARKS[ready]?.mark ?? "";
                icon.ready.title = READY_MARKS[ready]?.said ?? "";
            }

            // (How many foes are on them)
            if (icon.foesShown !== foes) {
                icon.foesShown = foes;
                icon.foes.hidden = !foes;
                icon.foes.textContent = foes ? String(foes) : "";
                icon.foes.title = foes ? (foes === 1 ? t`${foes} foe on them` : t`${foes} foes on them`) : "";
            }

            if (left !== null) {
                icon.time.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, left)).toFixed(3)})`;
            }

            if (picture && !icon.painted) {
                icon.canvas.width = picture.width;
                icon.canvas.height = picture.height;
                icon.canvas.getContext("2d").putImageData(picture, 0, 0);
                icon.painted = true;
                icon.root.classList.add("painted");
            }
        });

        if (this.partyMore.textContent !== `+${more}`) {
            this.partyMore.hidden = more === 0;
            this.partyMore.textContent = `+${more}`;
            this.partyMore.setAttribute("aria-label", t`${more} more of your party`);
        }
    }

    // How the party's icons fit (partyFit) between where they start, under the minimap (on a phone
    // on its side, beside it), and the thumb stick (if it's shown, and under them), the Action Bar
    // (if it's up, under it) or the bottom:
    // measured again only when what decides it changes (how many, the screen, the stick, the
    // minimap, the Action Bar), and for a moment after, while things slide into place
    #partyFit(count) {
        const body = document.body.dataset;
        const quickUp = this.root.classList.contains("quick-up");
        const key = `${count} ${innerWidth}x${innerHeight} ${body.stick} ${body.stickFloat} ${body.minimap} ${quickUp}`;
        const now = performance.now();

        if (key !== this.partyKey) {
            this.partyKey = key;
            this.partySettle = now + 400;
        } else if (now > this.partySettle && this.partyFitted) {
            return this.partyFitted;
        }

        const screen = this.root.getBoundingClientRect();
        const button = this.partyButton.getBoundingClientRect();
        const top = button.bottom + PARTY_ICON.gap;
        const over = (box) => box.left < button.right && box.right > button.left;
        const stick = body.stick === "on" ? this.root.querySelector("#stick")?.getBoundingClientRect() : null;
        const quick = quickUp && this.quick ? this.quick.getBoundingClientRect() : null;
        const floor = Math.min(stick?.height && over(stick) ? stick.top - PARTY_ICON.gap * 2 : Infinity, quick && over(quick) ? quick.top - PARTY_ICON.gap * 2 : Infinity, screen.bottom - PARTY_ICON.margin);

        this.partyFitted = partyFit(count, floor - top);

        return this.partyFitted;
    }

    // One of the party's icons (party): a button with their likeness, a line of their health along
    // its foot and, a called creature's, a line of its time along its head; a tap or a hold on it heard
    #memberIcon(id) {
        const root = element("button", "member");
        const canvas = element("canvas", "member-likeness");
        const initial = element("span", "member-initial");
        const line = element("span", "member-health");
        const health = element("span", "member-health-fill");
        const time = element("span", "member-time");
        const wait = element("span", "member-wait");
        const foes = element("span", "member-foes");
        const ready = element("span", "member-ready");

        root.type = "button";
        root.dataset.id = id;
        line.append(health);
        time.append(element("span", "member-time-fill"));
        time.hidden = true;
        foes.hidden = true;
        ready.hidden = true;
        initial.setAttribute("aria-hidden", "true");
        wait.setAttribute("aria-hidden", "true");
        root.append(initial, canvas, line, time, wait, foes, ready);
        pressable(root, (gesture, press) => this.onPartyMember(id, gesture, press));

        const icon = { root, canvas, initial, health, time, foes, ready, painted: false, look: null, foesShown: 0, readyShown: null };

        this.partyIcons.set(id, icon);

        return icon;
    }

    /** How playing together's going, while it isn't as it should (text), or nothing (null). */
    status(text) {
        this.netStatus.textContent = tr(text) ?? "";
        this.netStatus.hidden = !text;
    }

    /**
     * Show how the world's linked (`link`: app/worldlink.js worldLinkOf's { away, quality, words }):
     * at home the lantern, away the orb glowing as well as the link holds, said in words to a
     * screen reader and as its tooltip; or, null, none.
     */
    worldLink(link) {
        const button = this.linkButton;

        if (!button) {
            return;
        }

        button.hidden = !link;

        if (!link) {
            return;
        }

        button.dataset.link = link.away ? "away" : "home";

        if (link.quality) {
            button.dataset.quality = link.quality;
        } else {
            delete button.dataset.quality;
        }

        button.setAttribute("aria-label", tr(link.words));
        button.title = tr(link.words);
    }

    /**
     * A message with something to be done about it (a button, `action`: "Undo"), for a while:
     * the button tapped, `onAction` is heard and the message goes.
     */
    offer(text, action, onAction, seconds = 6) {
        const act = document.createElement("button");

        this.message(text, seconds);
        act.type = "button";
        act.className = "banner-action";
        act.textContent = action;
        act.addEventListener("click", () => {
            this.message("");
            onAction();
        });
        this.banner.append(" ", act);
        this.bannerSaid = (this.bannerSaid ?? 0) + 1;
    }

    /**
     * Ask the player to choose (`title`; `options`: [{ label, value }]), in a small panel over
     * the middle of the screen: `onChoose` hears the value chosen, or nothing (`cancel`'s label, if
     * there's a way out: null for none), or `lapse` (a value) if `seconds` go by first. Asked
     * again, the last is forgotten (heard as cancelled). Returns a way to withdraw it.
     */
    choose(title, options, onChoose, { cancel = t`Cancel`, seconds = null, lapse = undefined } = {}) {
        this.choice?.withdraw();

        const panel = element("div", "choice");
        const heading = element("p", "choice-title", title);
        const buttons = element("div", "choice-options");
        let timer = null;
        const done = (value) => {
            clearTimeout(timer);
            panel.remove();

            if (this.choice === asked) {
                this.choice = null;
            }

            onChoose(value);
        };
        const asked = { withdraw: () => done(undefined), panel };

        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", title);

        for (const { label, value } of options) {
            const button = element("button", "button choice-option", label);

            button.type = "button";
            button.addEventListener("click", () => done(value));
            buttons.append(button);
        }

        if (cancel) {
            const button = element("button", "button choice-cancel", cancel);

            button.type = "button";
            button.addEventListener("click", () => done(undefined));
            buttons.append(button);
        }

        panel.append(heading, buttons);
        this.root.append(panel);
        this.choice = asked;

        if (seconds) {
            timer = setTimeout(() => done(lapse), seconds * 1000);
        }

        return asked;
    }

    /**
     * The party leader's ready check (app/game.js #readyEvent): a panel as `choose`'s, not in its
     * way, with each of the party (`members`: [{ id, name, me }]) and what they've said
     * (READY_MARKS, `update`), how long the rest have to say (`seconds`), and the countdown to
     * start: how long, one of `countdowns` (5, if it's one), and Start countdown, asking first if
     * anyone isn't ready ("Not everyone is ready. Start anyway?"), told `onCountdown` (seconds);
     * and Close (`onClose`). Returns { update(marks: Map of id to what they said, { over }),
     * withdraw }.
     */
    readyCheck({ members, seconds, countdowns, onCountdown, onClose }) {
        this.readyShown?.withdraw();

        const panel = element("div", "choice ready-check");
        const heading = element("p", "choice-title", t`Ready check`);
        const list = element("ul", "ready-list");
        const left = element("p", "ready-left");
        const lengths = element("div", "ready-lengths");
        const buttons = element("div", "choice-options");
        const start = element("button", "button choice-option ready-start", t`Start countdown`);
        const close = element("button", "button choice-cancel", t`Close`);
        const rows = new Map();
        const until = performance.now() + seconds * 1000;
        let length = countdowns.includes(5) ? 5 : countdowns[0];
        let marks = new Map();
        let over = false;
        let asking = false;
        let timer = null;

        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", t`Ready check`);
        lengths.setAttribute("role", "group");
        lengths.setAttribute("aria-label", t`How long the countdown is`);

        for (const { id, name, me } of members) {
            const row = element("li", "ready-row");
            const mark = element("span", "ready-mark");

            row.dataset.id = id;
            row.append(mark, element("span", "ready-name", me ? t`${name} (you)` : name));
            list.append(row);
            rows.set(id, { row, mark });
        }

        const pick = () => {
            for (const button of lengths.children) {
                button.setAttribute("aria-pressed", String(Number(button.dataset.seconds) === length));
            }
        };

        for (const each of countdowns) {
            const button = element("button", "button ready-length", secondsSaid(each));

            button.type = "button";
            button.dataset.seconds = String(each);
            button.addEventListener("click", () => {
                length = each;
                pick();
            });
            lengths.append(button);
        }

        const tick = () => {
            const s = Math.max(0, Math.ceil((until - performance.now()) / 1000));

            left.textContent = over ? t`The ready check's over.` : t`${s} s for everyone to say.`;

            if (!over && s > 0) {
                timer = setTimeout(tick, 250);
            }
        };
        const withdraw = () => {
            clearTimeout(timer);
            panel.remove();

            if (this.readyShown === shown) {
                this.readyShown = null;
                onClose();
            }
        };
        const startNow = () => {
            withdraw();
            onCountdown(length);
        };
        const unready = () => members.some(({ id }) => marks.get(id) !== "ready");

        // (Asked first, anyone not ready: then Start anyway, or Back to the list)
        const confirm = () => {
            asking = true;
            heading.textContent = t`Not everyone is ready. Start anyway?`;
            list.hidden = lengths.hidden = left.hidden = true;
            start.textContent = t`Start anyway`;
            close.textContent = t`Back`;
        };
        const back = () => {
            asking = false;
            heading.textContent = t`Ready check`;
            list.hidden = lengths.hidden = left.hidden = false;
            start.textContent = t`Start countdown`;
            close.textContent = t`Close`;
        };

        start.type = "button";
        close.type = "button";
        start.addEventListener("click", () => (asking || !unready() ? startNow() : confirm()));
        close.addEventListener("click", () => (asking ? back() : withdraw()));
        buttons.append(start, close);
        panel.append(heading, list, left, lengths, buttons);
        this.root.append(panel);
        pick();
        tick();

        const shown = {
            panel,
            update: (now, { over: done = false } = {}) => {
                marks = new Map(now);
                over = over || done;

                for (const [id, { row, mark }] of rows) {
                    const said = marks.get(id) ?? "waiting";

                    row.className = `ready-row ${said}`;
                    mark.textContent = READY_MARKS[said]?.mark ?? "";
                    mark.title = READY_MARKS[said]?.said ?? "";
                }

                tick();
            },
            withdraw,
        };

        this.readyShown = shown;

        return shown;
    }

    /**
     * A countdown across the middle of the screen (the party leader's: app/game.js #readyEvent):
     * `seconds` down to 1, a second each, then "Go!", gone a second after. One at a time.
     */
    countdown(seconds) {
        clearTimeout(this.counting?.timer);
        this.counting?.shown.remove();

        const shown = element("div", "countdown");
        const counting = { shown, timer: null };
        const step = (n) => {
            shown.textContent = n > 0 ? String(n) : t`Go!`;
            shown.classList.toggle("go", n <= 0);
            // (Each number swelling in afresh)
            shown.classList.remove("beat");
            void shown.offsetWidth;
            shown.classList.add("beat");
            counting.timer = setTimeout(() => (n > 0 ? step(n - 1) : (shown.remove(), this.counting === counting && (this.counting = null))), 1000);
        };

        shown.setAttribute("role", "status");
        shown.setAttribute("aria-live", "assertive");
        this.root.append(shown);
        this.counting = counting;
        step(seconds);
    }

    /**
     * Ask how long to camp, in a panel as `choose` asks: so many of the world's hours (− and +,
     * `least` to `most`, starting at `hours`), till sundown, or till the morning (each with how
     * many hours off it is: `sundown`, `morning`). `onChoose` hears { hours }, "sundown" or
     * "morning", or nothing (cancelled). Returns a way to withdraw it.
     */
    chooseCamp({ hours = 8, least = 1, most = 24, sundown, morning }, onChoose) {
        const asked = this.choose(
            t`Make camp`,
            [
                { label: sundown < 1 ? t`Until sundown (within the hour)` : t`Until sundown (about ${Math.round(sundown)} h)`, value: "sundown" },
                { label: morning < 1 ? t`Until morning (within the hour)` : t`Until morning (about ${Math.round(morning)} h)`, value: "morning" },
            ],
            onChoose,
        );
        const buttons = asked.panel.querySelector(".choice-options");
        const row = element("div", "camp-hours");
        const less = element("button", "button camp-step", "−");
        const more = element("button", "button camp-step", "+");
        const count = element("span", "camp-count");
        const sleep = element("button", "button choice-option camp-sleep");
        let chosen = Math.max(least, Math.min(most, hours));
        const show = () => {
            count.textContent = chosen === 1 ? t`${chosen} hour` : t`${chosen} hours`;
            sleep.textContent = chosen === 1 ? t`Sleep ${chosen} hour` : t`Sleep ${chosen} hours`;
            less.disabled = chosen <= least;
            more.disabled = chosen >= most;
        };

        for (const [button, by, label] of [
            [less, -1, t`An hour less`],
            [more, 1, t`An hour more`],
        ]) {
            button.type = "button";
            button.setAttribute("aria-label", label);
            button.addEventListener("click", () => {
                chosen = Math.max(least, Math.min(most, chosen + by));
                show();
            });
        }

        sleep.type = "button";
        sleep.addEventListener("click", () => {
            asked.panel.remove();

            if (this.choice === asked) {
                this.choice = null;
            }

            onChoose({ hours: chosen });
        });
        row.append(less, count, more);
        buttons.prepend(row, sleep);
        show();

        return asked;
    }

    /** Remove every floating bar and number. */
    clear() {
        this.floaters.replaceChildren();
        // (Those drawn all at once with them: let go of, made again by the next game that has any)
        this.batch?.dispose();
        this.batch = null;
        this.batching = false;
        this.tracked.clear();
        this.said?.clear();
        this.targeted = null;
        this.message("");
        this.choice?.withdraw();

        if (this.attackerColumn) {
            this.attackers([]);
        }

        if (this.partyIcons) {
            this.party([]);
        }
    }

    #plateOf(id) {
        return this.tracked.get(id) ?? (id === this.playerId ? this.plate : null);
    }

    /**
     * Mark a player away (AFK: core/host.js), or back: "AFK" by their name, on the player's own
     * card or over another's bar (kept, for a bar shown later).
     */
    setAway(id, away) {
        if (away) {
            this.away.add(id);
        } else {
            this.away.delete(id);
        }

        const plate = this.#plateOf(id);

        if (plate) {
            this.#markAway(plate, away);
        }
    }

    #markAway(plate, away) {
        const name = plate.querySelector(".name");
        const mark = name?.querySelector(".afk");

        if (away && name && !mark) {
            const afk = element("span", "afk", t`AFK`);

            afk.title = t`Away from the game`;
            name.append(afk);
        } else if (!away) {
            mark?.remove();
        }
    }

    #setBar(plate, hp, maxHp) {
        const share = maxHp ? Math.max(0, hp / maxHp) : 0;
        const bar = plate.querySelector(".bar:not(.stamina)");

        bar.querySelector(".fill").style.transform = `scaleX(${share.toFixed(3)})`;
        bar.querySelector(".value").textContent = `${hp} / ${maxHp}`;
        plate.classList.toggle("low", share <= 0.3);
        plate.setAttribute("aria-label", t`${hp} of ${maxHp} hit points`);
    }

    // (Every frame, so it changes the page only when what it shows changes)
    #setStamina(plate, stamina, maxStamina) {
        // (As it was last told, most of them full: nothing looked up in the page, nothing written.
        // It's told for everyone in sight every frame; the bar's found once and kept with its plate.)
        if (plate.staminaTold === stamina && plate.staminaMost === maxStamina) {
            return;
        }

        plate.staminaTold = stamina;
        plate.staminaMost = maxStamina;

        if (plate.staminaBar === undefined) {
            plate.staminaBar = plate.querySelector(".bar.stamina");
        }

        const bar = plate.staminaBar;
        const shown = stamina >= maxStamina ? "full" : `${stamina.toFixed(2)} / ${maxStamina}`;

        if (!bar || bar.dataset.shown === shown) {
            return;
        }

        bar.dataset.shown = shown;
        bar.hidden = stamina >= maxStamina;

        if (!bar.hidden) {
            bar.querySelector(".fill").style.transform = `scaleX(${Math.max(0, stamina / maxStamina).toFixed(3)})`;
            bar.querySelector(".value").textContent = `${Math.floor(stamina)} / ${maxStamina}`;
            bar.setAttribute("aria-label", t`${Math.floor(stamina)} of ${maxStamina} stamina`);
        }
    }
}
