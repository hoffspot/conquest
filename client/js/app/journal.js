// The journal: a panel over the game (opened with its button, or J) telling the player where they
// stand with their people (core/standing.js):
// - their rank, how far to the next, and what each opens;
// - their card from the adventurers' guilds (one, good at every branch): its rank, how much more
//   merit to the next, and what each gives;
// - the requests they carry: who asked, what, how far it's come, where to go and how long's left,
//   and who of their party shared it with them (each can be given up; and, in a party, shared
//   with the others of it: core/host.js #shareRequest);
// - their people: who rules, whom they're at war with and allied to, how many towns and works
//   they hold, what's in their stores and which of their works others hold (docs/WAR.md *The
//   works*), and how the other peoples regard them (grudges and favours: docs/WAR.md M7);
// - the requests lately done, failed or given up;
// - where their people stand at the war's end: serving another and how near to rising, fallen, or
//   ruling the continent (docs/WAR.md M10);
// - their company: the followers they lead (docs/WAR.md M9), each's level, those mending at the
//   guilds, and how many more they could; and their roll, those who followed them and have left;
// - what they've heard tell of (docs/GAME.md *Rumours of places*): what the criers have told of
//   the places round their towns, and what's said of the hells' cults, as it was said, who said
//   it, and which way it is, till each is found;
// - what they've read of what's written and left to be found (core/writings.js: Sinclair's
//   journal), each to be read again (app/reader.js);
// - the treasures they're hunting (core/treasure.js): their own maps' and their party's, which way
//   each is, their own each to be given up;
// - the trails they've read signs on (core/tracks.js): what made each, how many of its signs
//   they've read and which way the last ran, till they've tracked it home (then where that is);
// - the moon roads (core/rings.js): tonight's moon, and the rings of standing stones they've stood
//   in, the moon each wakes under and where it is;
// - the world's legends (core/rare.js): the rare encounters out that they or their party have
//   seen, those overcome in the world and by whom, and the uniques their character's been given;
// - by a tab at its top, the bestiary: a page for each kind of creature met, telling as much of
//   it as they've found out (core/bestiary.js; its pages made by app/bestiary.js and given it, so
//   the journal, wanted before the game's loaded (app/save.js), needs nothing of the creatures);
// - and, by another, the last messages they were told across the screen (the HUD's banner: hud.js
//   message), the newest first, and how long ago.
//
// It only shows and asks: what's done is the host's (core/host.js commands), through the game.

import { t, tr } from "../core/words.js";
import { kilometresSaid, metresSaid, number } from "./numbers.js";

const element = (tag, className, text = "") => Object.assign(document.createElement(tag), { className, textContent: text });

// "north-east", from a step [dx, dy] (y south)
const COMPASS = [t`east`, t`south-east`, t`south`, t`south-west`, t`west`, t`north-west`, t`north`, t`north-east`];

// Things told one after another with commas between, "a, b, c": the commas the language's own
const commas = (items) => (items.length ? items.reduce((all, each) => t`${all}, ${each}##a list, by commas`) : "");

/** What bearing() says of somewhere nearer than `near`: "here", in the player's language. */
export const HERE = t`here`;

/** Which way, and how far, somewhere is from a point: "1.2 km north-east"; "here", nearer than `near` metres. */
export function bearing(from, to, near = 60) {
    if (!from || !to) {
        return "";
    }

    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const distance = Math.hypot(dx, dy);

    if (distance < near) {
        return HERE;
    }

    const way = COMPASS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];

    return t`${distance < 1000 ? metresSaid(Math.round(distance / 10) * 10) : kilometresSaid(number(distance / 1000, 1))} ${way}##distance, way`;
}

/** Which way alone somewhere is from a point ("north-east"), or null for none or "here". */
export function wayTo(from, to, near = 60) {
    if (!from || !to || Math.hypot(to[0] - from[0], to[1] - from[1]) < near) {
        return null;
    }

    return COMPASS[(Math.round(Math.atan2(to[1] - from[1], to[0] - from[0]) / (Math.PI / 4)) + 8) % 8];
}

const STATES = Object.freeze({ done: t`Done`, failed: t`Failed`, abandoned: t`Given up`, void: t`Came to nothing` });

// How a people regards the player's, from what it thinks of them (the war's standing: grudges
// below 0, favours above): its words (English, always: what's shown is `said`), its tone, and a
// whole sentence of it by the people's name
function regardFor(standing) {
    if (standing <= -30) {
        return { words: "bear you a deep grudge", tone: "grudge", said: (name) => t`${name} bear you a deep grudge.` };
    }

    if (standing < -5) {
        return { words: "bear you a grudge", tone: "grudge", said: (name) => t`${name} bear you a grudge.` };
    }

    if (standing >= 30) {
        return { words: "are much in your debt", tone: "favour", said: (name) => t`${name} are much in your debt.` };
    }

    if (standing > 5) {
        return { words: "owe you a favour", tone: "favour", said: (name) => t`${name} owe you a favour.` };
    }

    return { words: "think little of you either way", tone: "none", said: (name) => t`${name} think little of you either way.` };
}

/**
 * How a people regards the player's, in words (English: regardSaid says it to the player), from
 * what it thinks of them: { words, tone ("grudge", "favour" or "none") }.
 */
export function regardOf(standing) {
    const { words, tone } = regardFor(standing);

    return { words, tone };
}

/** How a people regards the player's, told of it by name: "The Orcs bear you a grudge." */
export const regardSaid = (standing, name) => regardFor(standing).said(name);

/** How many of the messages told the player across the screen the journal keeps (the newest). */
export const MESSAGES_KEPT = 10;

/**
 * How long a message must be shown for (s) to be kept: those shown for less, refusals and the like
 * ("Can't do that.", "Out of breath"), aren't news; nor is one shown till the next (0: the picture
 * lost, waiting for it to come back).
 */
export const KEPT_FROM = 2;

/**
 * The messages kept (`log`: [{ text, at (ms since 1970), times }], oldest first) with another told
 * at `at`, shown for `seconds`: the same as the last told again only counted (`times`) and its time
 * moved on, the oldest let go past MESSAGES_KEPT. The log as it was if it isn't kept.
 */
export function keepMessage(log, text, seconds, at) {
    if (!text || !(seconds >= KEPT_FROM)) {
        return log;
    }

    const last = log.at(-1);

    if (last?.text === text) {
        return [...log.slice(0, -1), { text, at, times: last.times + 1 }];
    }

    return [...log, { text, at, times: 1 }].slice(-MESSAGES_KEPT);
}

/** How long ago something was (`at` and `now`: ms since 1970), in words: "just now", "5 min ago", "2 h ago", "3 days ago". */
export function ago(at, now) {
    const minutes = Math.floor((now - at) / 60000);

    if (minutes < 1) {
        return t`just now`;
    }

    if (minutes < 60) {
        return t`${minutes} min ago`;
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
        return t`${hours} h ago`;
    }

    const days = Math.floor(hours / 24);

    return days === 1 ? t`${days} day ago` : t`${days} days ago`;
}

export class JournalPanel {
    /** @param {HTMLElement} root - The #hud screen (index.html). */
    constructor(root) {
        this.panel = element("section", "journal");
        this.panel.hidden = true;
        this.panel.setAttribute("role", "dialog");
        this.panel.setAttribute("aria-labelledby", "journaltitle");

        const header = element("header", "journal-header");

        this.title = element("h2", "journal-title", t`Journal`);
        this.title.id = "journaltitle";
        this.rank = element("p", "journal-rank");
        this.close = element("button", "journal-close");
        this.close.type = "button";
        this.close.setAttribute("aria-label", t`Close`);
        this.close.title = t`Close (Esc)`;
        this.close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
        this.close.addEventListener("click", () => this.onClose());

        header.append(this.title, this.rank, this.close);

        // (Its views, a tab for each: the journal, the bestiary, the last messages told)
        const tabs = element("nav", "journal-tabs");

        tabs.setAttribute("aria-label", t`The journal's pages`);
        this.tabs = Object.fromEntries(
            [
                ["journal", t`Journal`],
                ["bestiary", t`Bestiary`],
                ["messages", t`Messages`],
            ].map(([view, label]) => {
                const tab = element("button", "journal-button journal-tab", label);

                tab.type = "button";
                tab.addEventListener("click", () => {
                    this.view = view;
                    this.page = null;

                    if (this.shown) {
                        this.show(this.shown);
                    }
                });
                tabs.append(tab);

                return [view, tab];
            }),
        );

        /**
         * What's shown: the journal, the bestiary ("bestiary": its contents, or a kind's page,
         * `page`), or the last messages told ("messages").
         */
        this.view = "journal";
        this.page = null;
        this.shown = null;
        // (On a creature's page, the thing it leaves whose card is open: its id, or null)
        this.partShown = null;

        this.body = element("div", "journal-body");
        this.panel.append(header, tabs, this.body);
        root.append(this.panel);

        /** What the player asks (the game does it). */
        this.onAbandon = () => {};
        this.onShare = () => {};
        this.onGiveUpTreasure = () => {};
        this.onGiveUpThread = () => {};
        this.onRead = () => {};
        this.onClose = () => {};
        this.onGiveUpMission = () => {};
        this.onPickMission = () => {};
    }

    get open() {
        return !this.panel.hidden;
    }

    /**
     * Show (or show again) where the player stands: { standing: { title, points, from, to, opens,
     * next }, guild (their card from the adventurers' guilds: { title, key, merit, from, to, opens,
     * next }, or null till they register), requests: [{ id, title, from, text, progress, where, left,
     * shared (who of their party shared it with them, or null) }], party (whether they're in one, with
     * others: each request to share with them), people: { name,
     * ruler, war: [names], allies: [names], towns, regard: [{ name, standing, tone }], fate (a line, or
     * null: serving another, fallen, ruling the continent) }, done: [{
     * title, from, state }], heard: [{ words, from, where, found }] (what they've heard tell of:
     * those still to find first), writings: [{ id, title, found }] (what they've read: core/
     * writings.js), treasures: [{ id, title, from, where, grade, own }] (the treasures they're
     * hunting: core/treasure.js), trails: [{ title, words, where, tracked }] (the trails they've
     * read signs on: core/tracks.js, those still to follow first), moonRoads: { tonight, rings: [{
     * name, phase, where, tonight }], trial (where Lunara's guardian is tonight, under a full moon)
     * } or null (the rings stood in: core/rings.js), legends: { notes: [{ title, state, words, where,
     * thread (a thread of the world's they follow, its id: theirs to give up, onGiveUpThread) }], uniques: [{ name, about }] } or null (the world's rare encounters: core/rare.js), bestiary (what's been found out about each kind of creature: {
     * met: the kinds met (app/bestiary.js contentsOf), of: how many kinds there are, levels: how
     * many levels each has, pageOf(kind): its page, app/bestiary.js pageOf, or null; and
     * portraitOf(kind): a promise of its portrait's URL, or null: app/game.js portraitOf }),
     * company: [{ name, calling, level, hp, maxHp, waiting, down }] (their followers), mending: [{
     * name, calling, level }] (those mending at the guilds), roll: [{ name, byname, calling, level,
     * gone, kills, day }] (those who've left them: core/host.js #rollCall), most (how many they can
     * lead), messages: the last told, oldest first (keepMessage) }.
     */
    show(shown) {
        const { standing, guild = null, requests, missions = [], missionsDone = [], party = false, people, done, company = [], mending = [], roll = [], most = 1, heard = [], writings = [], treasures = [], trails = [], moonRoads = null, legends = null, bestiary = { met: [], of: 0, levels: 4, pageOf: () => null }, messages = [] } = shown;

        this.shown = shown;
        this.rank.textContent = people ? t`${standing.title} of ${people.name}##a rank, the people it's held among` : tr(standing.title);
        this.panel.hidden = false;

        for (const [view, tab] of Object.entries(this.tabs)) {
            tab.setAttribute("aria-pressed", String(this.view === view));
        }

        if (this.view === "messages") {
            this.body.replaceChildren(this.#messages(messages));

            return;
        }

        if (this.view === "bestiary") {
            const page = this.page ? bestiary.pageOf(this.page) : null;

            this.body.replaceChildren(...(page ? this.#creature(page, bestiary.portraitOf, bestiary.cardOf) : this.#bestiary(bestiary)));

            return;
        }

        const sections = [];

        // Their rank, and the next
        const rank = element("div", "journal-standing");
        const bar = element("div", "journal-bar");
        const fill = element("div", "journal-fill");

        fill.style.width = `${standing.to === null ? 100 : Math.round(((standing.points - standing.from) / (standing.to - standing.from)) * 100)}%`;
        bar.append(fill);
        rank.append(
            element("p", "journal-line", t`${standing.title}: ${standing.opens}##a name, what's said of it`),
            bar,
            element("p", "journal-note", standing.next ? t`${standing.to - standing.points} more standing to ${standing.next.title}: ${standing.next.opens}` : t`There's no higher to rise.`),
        );
        sections.push(this.#section(t`Standing`, rank));

        // Their rank in the adventurers' guilds, and the next (or how to sign up)
        const card = element("div", "journal-standing journal-guild");

        if (guild) {
            const guildBar = element("div", "journal-bar");
            const guildFill = element("div", "journal-fill");

            guildFill.style.width = `${guild.to === null ? 100 : Math.round(((guild.merit - guild.from) / (guild.to - guild.from)) * 100)}%`;
            guildBar.append(guildFill);
            card.append(
                element("p", "journal-line", t`${guild.title} rank: ${guild.opens}`),
                guildBar,
                element("p", "journal-note", guild.next ? t`${guild.to - guild.merit} more merit to ${guild.next.title}: ${guild.next.opens}` : t`Mithril: there's no higher rank.`),
            );
            card.dataset.rank = guild.key;
        } else {
            card.append(element("p", "journal-note", t`Not registered. Any guild's receptionist will sign you up: one card, good at every branch.`));
        }

        sections.push(this.#section(t`Adventurers' Guild`, card));

        // The war missions messengers brought them (core/missions.js): each, who sent it, what's
        // asked, the way there and the time left; a commander's briefing, once heard; done, their
        // pick of the armoury to make; and the last few done or failed
        const war = element("ul", "journal-list missions");

        war.append(
            ...missions.map(({ id, title, from, text, state, progress, where, left, briefing = null }) => {
                const row = element("li", `journal-request journal-mission${state === "won" ? " won" : ""}`);
                const head = element("div", "journal-request-head");
                const actions = element("div", "journal-request-actions");
                const button = (words, label, act) => {
                    const each = element("button", "journal-button", words);

                    each.type = "button";
                    each.setAttribute("aria-label", label);
                    each.addEventListener("click", act);

                    return each;
                };

                head.append(element("span", "journal-request-title", tr(title)), element("span", "journal-request-from", tr(from)));
                row.append(head, element("p", "journal-request-text", tr(text)));

                if (briefing?.length) {
                    row.append(element("p", "journal-mission-briefing", briefing.map((line) => tr(line)).reduce((all, line) => t`${all} ${line}##sentence, sentence`)));
                }

                if (state === "won") {
                    actions.append(button(t`Choose your reward`, t`Choose your reward for ${title}`, () => this.onPickMission(id)));
                } else {
                    row.append(element("p", "journal-request-progress", [progress, where, left].filter(Boolean).map((each) => tr(each)).join(" · ")));
                    actions.append(button(t`Give up`, t`Give up ${title}`, () => this.onGiveUpMission(id)));
                }

                row.append(actions);

                return row;
            }),
            ...missionsDone.map(({ title, from, state }) =>
                element("li", `journal-done ${state}`, state === "done" ? t`${title}, for ${from}: done` : state === "failed" ? t`${title}, for ${from}: failed` : state === "void" ? t`${title}, for ${from}: came to nothing` : t`${title}, for ${from}: ${state}`),
            ),
        );

        if (!missions.length && !missionsDone.length) {
            war.append(element("li", "journal-empty", t`None yet. When the war comes near you, a messenger will find you with work: the higher your rank, the more it pays.`));
        }

        sections.push(this.#section(t`War missions`, war));

        // What they've been asked
        const list = element("ul", "journal-list requests");

        list.append(
            ...requests.map(({ id, title, from, text, progress, where, left, shared = null }) => {
                const row = element("li", "journal-request");
                const head = element("div", "journal-request-head");
                const actions = element("div", "journal-request-actions");
                const button = (words, label, act) => {
                    const each = element("button", "journal-button", words);

                    each.type = "button";
                    each.setAttribute("aria-label", label);
                    each.addEventListener("click", act);

                    return each;
                };

                head.append(element("span", "journal-request-title", tr(title)), element("span", "journal-request-from", tr(from)));

                // (In a party: shared with the others of it, each who could take it)
                if (party) {
                    actions.append(button(t`Share`, t`Share ${title} with your party`, () => this.onShare(id)));
                }

                actions.append(button(t`Give up`, t`Give up ${title}`, () => this.onAbandon(id)));
                row.append(
                    head,
                    element("p", "journal-request-text", tr(text)),
                    element(
                        "p",
                        "journal-request-progress",
                        [tr(progress), tr(where), tr(left), shared ? t`shared by ${shared}` : ""].filter(Boolean).join(" · "),
                    ),
                    actions,
                );

                return row;
            }),
        );

        if (!requests.length) {
            list.append(element("li", "journal-empty", t`Nothing asked of you. The reeves at the town halls have work for those who want it, and the guilds' boards for adventurers.`));
        }

        sections.push(this.#section(t`Requests`, list));

        // What they've heard tell of, and where
        const told = element("ul", "journal-list heard");

        told.append(
            ...heard.map(({ words, from, where, found }) => {
                const row = element("li", `journal-heard${found ? " found" : ""}`);

                row.append(element("p", "journal-heard-words", t`“${words}”`), element("p", "journal-heard-from", [tr(from), found ? t`Found` : tr(where)].filter(Boolean).join(" · ")));

                return row;
            }),
        );

        if (!heard.length) {
            told.append(element("li", "journal-empty", t`Nothing heard yet. Ask the criers in the towns' squares what's said of the country round about.`));
        }

        sections.push(this.#section(t`Heard tell`, told));

        // The treasures they're hunting, their own each to be given up
        if (treasures.length) {
            const hunts = element("ul", "journal-list treasures");

            hunts.append(
                ...treasures.map(({ id, title, from, where, grade, own }) => {
                    const row = element("li", "journal-treasure");
                    const head = element("div", "journal-request-head");

                    head.append(element("span", `journal-request-title rarity-${grade}`, tr(title)), element("span", "journal-request-from", tr(from)));
                    row.append(head, element("p", "journal-request-progress", [tr(where), t`the circle's on your world map`].filter(Boolean).join(" · ")));

                    if (own) {
                        const give = element("button", "journal-button", t`Give up`);

                        give.type = "button";
                        give.setAttribute("aria-label", t`Give up the hunt for ${title}`);
                        give.addEventListener("click", () => this.onGiveUpTreasure(id));
                        row.append(give);
                    }

                    return row;
                }),
            );

            sections.push(this.#section(t`Treasure hunts`, hunts));
        }

        // The trails they've read signs on, and where they lead
        if (trails.length) {
            const followed = element("ul", "journal-list trails");

            followed.append(
                ...trails.map(({ title, words, where, tracked }) => {
                    const row = element("li", `journal-trail${tracked ? " tracked" : ""}`);
                    const head = element("div", "journal-request-head");

                    head.append(element("span", "journal-request-title", tr(title)), element("span", "journal-request-from", tracked ? t`Tracked` : t`Following`));
                    row.append(head, element("p", "journal-request-text", tr(words)), element("p", "journal-request-progress", tr(where)));

                    return row;
                }),
            );

            sections.push(this.#section(t`Trails`, followed));
        }

        // The moon roads: tonight's moon, and the rings they've stood in
        if (moonRoads) {
            const roads = element("ul", "journal-list moon-roads");

            roads.append(
                element("li", "journal-empty", t`Tonight's moon: the ${moonRoads.tonight}. By night, step into a ring's middle and the stones carry you to the ring it wakes. Under a full moon, choose any ring you've stood in; under a new moon, they sleep.`),
                ...(moonRoads.trial ? [element("li", "journal-empty", tr(moonRoads.trial))] : []),
                ...moonRoads.rings.map(({ name, phase, where, tonight }) => {
                    const row = element("li", `journal-trail${tonight ? " tracked" : ""}`);
                    const head = element("div", "journal-request-head");

                    head.append(element("span", "journal-request-title", tr(name)), element("span", "journal-request-from", tonight ? t`Awake tonight` : t`The ${phase}##the moon a ring wakes under`));
                    row.append(head, element("p", "journal-request-progress", [t`Wakes under the ${phase}`, tr(where)].filter(Boolean).join(" · ")));

                    return row;
                }),
            );

            sections.push(this.#section(t`Moon roads`, roads));
        }

        // The world's legends: the rare encounters out, those overcome, and the uniques they keep
        if (legends && (legends.notes.length || legends.uniques.length)) {
            const told = element("ul", "journal-list legends");

            told.append(
                ...legends.notes.map(({ title, state, overcome = false, words, where, thread = null }) => {
                    const row = element("li", `journal-trail${overcome ? " tracked" : ""}`);
                    const head = element("div", "journal-request-head");

                    head.append(element("span", "journal-request-title", tr(title)), element("span", "journal-request-from", tr(state)));
                    row.append(head, ...(words ? [element("p", "journal-request-text", tr(words))] : []), ...(where ? [element("p", "journal-request-progress", tr(where))] : []));

                    // (A thread of the world's they follow, to give up: whoever told it takes them
                    // back on it)
                    if (thread) {
                        const give = element("button", "journal-button", t`Give up`);

                        give.type = "button";
                        give.setAttribute("aria-label", t`Give up ${title}`);
                        give.addEventListener("click", () => this.onGiveUpThread(thread));
                        row.append(give);
                    }

                    return row;
                }),
                ...legends.uniques.map(({ name, about }) => {
                    const row = element("li", "journal-trail journal-unique");
                    const head = element("div", "journal-request-head");

                    head.append(element("span", "journal-request-title rarity-unique", tr(name)), element("span", "journal-request-from", t`Kept with you`));
                    row.append(head, element("p", "journal-request-text", tr(about)));

                    return row;
                }),
            );

            sections.push(this.#section(t`Legends`, told));
        }

        // What they've read, each to be read again
        if (writings.length) {
            const read = element("ul", "journal-list writings");

            read.append(
                ...writings.map(({ id, title, found }) => {
                    const row = element("li", "journal-writing");
                    const about = element("div", "journal-writing-about");
                    const again = element("button", "journal-button", t`Read`);

                    about.append(element("span", "journal-writing-title", tr(title)), element("span", "journal-writing-found", tr(found)));
                    again.type = "button";
                    again.setAttribute("aria-label", t`Read ${title}`);
                    again.addEventListener("click", () => this.onRead(id));
                    row.append(about, again);

                    return row;
                }),
            );
            sections.push(this.#section(t`Writings`, read));
        }

        // Their people
        if (people) {
            const about = element("div", "journal-people");

            // (Serving another, fallen, or ruling the continent: docs/WAR.md M10)
            if (people.fate) {
                about.append(element("p", "journal-line journal-fate", tr(people.fate)));
            }

            about.append(
                element("p", "journal-line", t`Ruled by ${people.ruler}, from ${people.seat}.`),
                element("p", "journal-line", people.war.length ? t`At war with ${commas(people.war)}.` : t`At peace.`),
                element("p", "journal-line", people.allies.length ? t`Allied with ${commas(people.allies)}.` : t`Allied with no one.`),
                element("p", "journal-note", people.towns === 1 ? t`${people.towns} town and ${people.works} works held.` : t`${people.towns} towns and ${people.works} works held.`),
                element("p", "journal-note", t`In their stores: ${people.stores}.`),
                ...(people.lost ?? []).map((line) => element("p", "journal-note journal-lost", tr(line))),
            );

            // (How the peoples they've met regard them)
            if (people.regard?.length) {
                const regard = element("ul", "journal-list regard");

                regard.append(...people.regard.map(({ name, standing, tone }) => element("li", `journal-regard ${tone}`, regardSaid(standing, `${name[0].toUpperCase()}${name.slice(1)}`))));
                about.append(regard);
            }
            sections.push(this.#section(t`Your people`, about));
        }

        // Their company: each follower, their level and how they are, and those mending at the
        // guilds (docs/WAR.md *Mercenaries that grow*)
        const band = element("ul", "journal-list company");
        const follower = (name, state, kind = "") => {
            const row = element("li", `journal-follower${kind ? ` ${kind}` : ""}`);

            row.append(element("span", "journal-follower-name", name), element("span", "journal-follower-state", state));

            return row;
        };

        band.append(
            ...company.map(({ name, calling, level, hp, maxHp, waiting, down }) => {
                const health = Math.max(0, Math.round((hp / maxHp) * 100));

                return follower(
                    name,
                    down
                        ? waiting
                            ? t`Level ${level} ${calling}, down, waiting`
                            : t`Level ${level} ${calling}, down`
                        : waiting
                          ? t`Level ${level} ${calling}, ${health}%, waiting`
                          : t`Level ${level} ${calling}, ${health}%`,
                );
            }),
            ...mending.map(({ name, calling, level, price }) =>
                follower(name, Number.isInteger(price) ? t`Level ${level} ${calling}, mending at the guild: send for them at any guild's desk (${price} gold)` : t`Level ${level} ${calling}, mending at the guild`, "mending"),
            ),
            element("li", "journal-empty", company.length + mending.length ? t`You can lead ${most} in all.` : t`No one follows you. Adventurers at the guilds will, for gold: you can lead ${most}.`),
        );
        sections.push(this.#section(t`Your company`, band));

        // Their roll: those who followed them and have left, fallen or gone their own way, the
        // latest first (core/host.js #rollCall)
        if (roll.length) {
            const gone = element("ul", "journal-list roll");

            gone.append(
                ...roll.map(({ name, byname, calling, level, gone: how, kills, day }) => {
                    const on = (day ?? 0) + 1;

                    return follower(
                        byname ? t`${name}, ${byname}##name, byname` : name,
                        how === "fallen"
                            ? kills === 1
                                ? t`Level ${level} ${calling}, ${kills} foe; fell on day ${on}`
                                : t`Level ${level} ${calling}, ${kills} foes; fell on day ${on}`
                            : kills === 1
                              ? t`Level ${level} ${calling}, ${kills} foe; parted on day ${on}`
                              : t`Level ${level} ${calling}, ${kills} foes; parted on day ${on}`,
                        how,
                    );
                }),
            );
            sections.push(this.#section(t`Your roll`, gone));
        }

        // What's been done
        if (done.length) {
            const past = element("ul", "journal-list done");

            past.append(
                ...done.map(({ title, from, state }) => {
                    const row = element("li", `journal-done ${state}`);

                    row.append(element("span", "journal-done-title", tr(title)), element("span", "journal-done-state", from ? t`${STATES[state] ?? state} (${from})##how it ended, who it was from` : (STATES[state] ?? state)));

                    return row;
                }),
            );
            sections.push(this.#section(t`Lately`, past));
        }

        this.body.replaceChildren(...sections);
    }

    hide() {
        this.panel.hidden = true;
        this.view = "journal";
        this.page = null;
    }

    // The bestiary's contents: each kind met, by where it's met (app/bestiary.js contentsOf), its
    // level beside it, each opening its page
    #bestiary({ met, of, levels }) {
        const sections = [element("p", "journal-note bestiary-about", t`${met.length} of ${of} kinds of creature met. Watch for them, read the signs they leave on their trails, and slay them to learn more: mastered, you strike them harder, and the adventurers' guilds pay for your notes.`)];

        for (const group of [...new Set(met.map(({ group: each }) => each))]) {
            const list = element("ul", "journal-list bestiary");

            list.append(
                ...met
                    .filter((one) => one.group === group)
                    .map(({ kind, name, level, title }) => {
                        const row = element("li", "bestiary-entry");
                        const open = element("button", `bestiary-row${level >= levels ? " mastered" : ""}`);

                        open.type = "button";
                        open.setAttribute("aria-label", t`${name}: ${title}, ${level} of ${levels}`);
                        open.append(element("span", "bestiary-name", tr(name)), element("span", "bestiary-title", tr(title)), this.#pips(level, levels));
                        open.addEventListener("click", () => {
                            this.page = kind;
                            this.partShown = null;
                            this.show(this.shown);
                            this.body.scrollTop = 0;
                        });
                        row.append(open);

                        return row;
                    }),
            );
            sections.push(this.#section(tr(group), list));
        }

        if (!met.length) {
            sections.push(element("p", "journal-empty", t`Nothing met yet. Whatever you see out in the wilds, in the dungeons and in the hells is written in here.`));
        }

        return sections;
    }

    // A kind's page in the bestiary, as far as it's been found out (app/bestiary.js pageOf), its
    // portrait beside its name once it's drawn (`portraitOf`), and the way back; what it leaves each
    // in its make's colour, its card a tap away (`cardOf`: an ingredient's, app/craftinfo.js)
    #creature(page, portraitOf = null, cardOf = null) {
        const back = element("button", "journal-button bestiary-back", t`All creatures`);
        const head = element("div", "journal-standing bestiary-head");
        const about = element("div", "bestiary-head-about");
        const frame = element("div", "bestiary-portrait");
        const picture = element("img", "bestiary-portrait-picture");

        picture.alt = t`${page.name}, as it looks`;
        picture.hidden = true;
        frame.append(picture);
        portraitOf?.(page.kind)?.then((url) => {
            if (url && picture.isConnected) {
                picture.src = url;
                picture.hidden = false;
            }
        });
        const bar = element("div", "journal-bar");
        const fill = element("div", "journal-fill");

        back.type = "button";
        back.setAttribute("aria-label", t`Back to the bestiary`);
        back.addEventListener("click", () => {
            this.page = null;
            this.show(this.shown);
        });
        fill.style.width = `${page.to === null ? 100 : Math.round(((page.points - page.from) / (page.to - page.from)) * 100)}%`;
        bar.append(fill);
        about.append(
            element("h3", "bestiary-page-name", tr(page.name)),
            element("p", "journal-line", t`${page.title}, ${page.level} of ${page.levels}`),
            this.#pips(page.level, page.levels),
            bar,
            element("p", "journal-note", [page.next ? t`${page.next} next.` : t`Mastered: there's no more to learn of it.`, tr(page.counts)].filter(Boolean).join(" · ")),
        );
        head.append(frame, about);

        const sections = page.sections.map(({ heading, open, lines, parts = [] }) => {
            const body = element("div", `bestiary-section${open ? "" : " shut"}`);

            body.append(...lines.map((line, k) => (parts[k] ? this.#part(parts[k], cardOf) : element("p", "bestiary-line", tr(line)))));

            return this.#section(tr(heading), body);
        });

        return [back, head, ...sections];
    }

    // Something a creature leaves (app/bestiary.js spoilsOf): how often, its name in its make's
    // colour, and what it's for, briefly; an ingredient's name tapped, its card beneath it (as it's
    // shown in the pack: what it is, what it's for, where it comes from), tapped again, put away
    #part({ id, rarity, before, label, after, use }, cardOf) {
        const box = element("div", "bestiary-part");
        const line = element("p", "bestiary-line");
        const info = cardOf?.(id) ?? null;
        const name = element(info ? "button" : "span", `bestiary-part-name rarity-${rarity}`, tr(label));
        const shown = () => {
            box.querySelector(".bestiary-card")?.remove();

            if (this.partShown === id) {
                box.append(this.#ingredientCard(info));
            }

            name.setAttribute("aria-expanded", String(this.partShown === id));
        };

        box.dataset.part = id;
        line.append(tr(before), name, tr(after), ...(use ? [" ", element("span", "bestiary-part-use", t`${use}.`)] : []));
        box.append(line);

        if (info) {
            name.type = "button";
            name.setAttribute("aria-label", t`${label}: what it is`);
            name.addEventListener("click", () => {
                this.partShown = this.partShown === id ? null : id;
                shown();
            });
            shown();
        }

        return box;
    }

    // An ingredient's card, as the pack's are (app/pack.js card: its name in its make's colour, what
    // kind of thing it is and how well made, `made`, and its lines)
    #ingredientCard({ label, rarity, kind, made, lines }) {
        const card = element("div", `pack-card bestiary-card rarity-${rarity}`);
        const list = element("ul", "pack-lines");

        list.append(...lines.map(({ text, tone }) => element("li", `tone-${tone}`, tr(text))));
        card.setAttribute("role", "group");
        card.setAttribute("aria-label", t`${label}: what it is`);
        card.append(element("p", "pack-kind", made ? t`${kind} · ${made}` : tr(kind)), list);

        return card;
    }

    // A kind's level, as pips: one for each of its `levels`, filled as far as it's come
    #pips(level, levels) {
        const pips = element("span", "bestiary-pips");

        pips.setAttribute("aria-hidden", "true");

        for (let k = 0; k < levels; k++) {
            pips.append(element("span", `bestiary-pip${k < level ? " on" : ""}`));
        }

        return pips;
    }

    // The last messages told, the newest first
    #messages(messages) {
        const list = element("ol", "journal-list messages");
        const now = Date.now();

        list.append(
            ...[...messages].reverse().map(({ text, at, times }) => {
                const row = element("li", "journal-message");

                row.append(element("span", "journal-message-text", tr(text)), element("span", "journal-message-when", times > 1 ? t`${times} times, last ${ago(at, now)}` : ago(at, now)));

                return row;
            }),
        );

        if (!messages.length) {
            list.append(element("li", "journal-empty", t`No messages yet. What you're told across the screen is kept here, the last ten.`));
        }

        return this.#section(t`The last ${MESSAGES_KEPT} messages`, list);
    }

    #section(heading, content) {
        const section = element("section", "journal-section");

        section.append(element("h3", "journal-heading", heading), content);

        return section;
    }
}
