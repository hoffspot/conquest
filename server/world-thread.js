// The supervisor's side of a running world (generated/world_server_plan.md §2): its thread
// (world-worker.js, one per world, so a crash or a stall in one doesn't touch the others, and
// ending it gives back all its memory), what's said to it and what it says back.

import { Worker } from "node:worker_threads";

export class WorldThread {
    #asked = new Map();
    #asks = 0;
    #opening;

    /**
     * @param {object} stored - The world (storage/worlds.js StoredWorld).
     * @param {object} [hooks]
     * @param {function} [hooks.onSend] - What it sends a player's game (peer, text).
     * @param {function} [hooks.onClose] - A player it's sent out (peer, reason).
     * @param {function} [hooks.onState] - How it is, as it reports it (state).
     * @param {function} [hooks.onJournal] - A line its thread put in the world's journal (text).
     * @param {function} [hooks.onExit] - Its thread ended (code, error: if it failed).
     * @param {object} [limits] - What bounds how many it takes at once beside its world's own
     *     setting: { ceiling } (the server's, its mostPlayersCeiling setting: no more than that,
     *     whatever the world's says), and { mostPlayers }, taken in place of both, from a server
     *     opened with one (world-server.js open's `limits`); none, on any server that's run as one.
     */
    constructor(stored, { onSend = () => {}, onClose = () => {}, onState = () => {}, onJournal = () => {}, onExit = () => {}, onBinary = null, onSaid = null, onReport = null, onBlock = null, onFlood = null, onTally = null } = {}, { words = null, mostPlayers = null, ceiling = null, netcode = null, replication = null, saveEvery = null, feedThread = null, feedPace = null } = {}) {
        this.stored = stored;
        this.id = stored.id;
        Object.assign(this, { onSend, onClose, onState, onJournal, onExit, onBinary, onSaid, onReport, onBlock, onFlood, onTally });

        /** How it last said it was (world-worker.js report), and whether its thread's ended. */
        this.state = null;
        this.ended = false;
        this.error = null;

        /** Once it's open: { from, forwarded, ms, worldTime }; refused (failed) if it can't be. */
        this.opened = new Promise((resolve, reject) => {
            this.#opening = { resolve, reject };
        });
        this.opened.catch(() => {});

        this.thread = new Worker(new URL("./world-worker.js", import.meta.url), { workerData: { folder: stored.folder, ...(stored.storage ? { storage: stored.storage } : {}), ...(words?.length ? { words } : {}), ...(mostPlayers ? { mostPlayers } : {}), ...(ceiling ? { ceiling } : {}), ...(netcode ? { netcode } : {}), ...(replication ? { replication } : {}), ...(saveEvery ? { saveEvery } : {}), ...(feedThread ? { feedThread } : {}), ...(feedPace ? { feedPace } : {}) } });
        this.thread.on("message", (message) => this.#heard(message));
        this.thread.on("error", (error) => {
            this.error = error;
        });
        this.thread.on("exit", (code) => {
            this.ended = true;
            this.#opening.reject(this.error ?? new Error(`World ${this.id}'s thread ended (${code}) before it opened.`));

            for (const resolve of this.#asked.values()) {
                resolve({ ok: false });
            }

            this.#asked.clear();
            this.onExit(code, this.error);
        });
    }

    #heard(message) {
        switch (message.type) {
            case "opened":
                this.#opening.resolve(message);
                break;
            case "failed": {
                const error = new Error(message.message);

                error.name = message.name;
                this.error = error;
                this.#opening.reject(error);
                break;
            }
            case "send":
                // (To one player's game; or the same to several, told of in one word)
                for (const peer of message.peers ?? [message.peer]) {
                    this.onSend(peer, message.text);
                }

                break;
            case "binary":
                // (A frame for one player's game, its bytes handed over, not copied: 3-12)
                this.onBinary?.(message.peer, Buffer.from(message.buffer));

                break;
            case "binaries":
                // (A step's frames together, each player's link and then its bytes)
                for (let at = 0; at < message.frames.length; at += 2) {
                    this.onBinary?.(message.frames[at], Buffer.from(message.frames[at + 1]));
                }

                break;
            case "close":
                this.onClose(message.peer, message.reason);
                break;
            case "state":
                this.state = message;
                this.onState(message);
                break;
            case "journal":
                if (typeof message.text === "string") {
                    this.onJournal(message.text);
                }

                break;
            case "said":
                // (A line said in a public world, for the chat log: who said it, what, and to whom)
                this.onSaid?.(message.peer, message.line, message.to);
                break;
            case "tally":
                // (What each player in a public world's done lately: access/anomalies.js)
                for (const one of Array.isArray(message.tallies) ? message.tallies : []) {
                    this.onTally?.(one.peer, one.counts);
                }

                break;
            case "flood":
                // (A player's game saying too much for too long: core/netplay.js FLOOD)
                this.onFlood?.(message.peer, message.kind);
                break;
            case "block":
                // (A player's game saying they've blocked someone there, or no longer)
                this.onBlock?.(message.peer, { about: message.about, on: message.on === true });
                break;
            case "report":
                this.onReport?.(message.peer, { about: message.about, why: message.why, names: message.names, places: message.places });
                break;
            case "saved":
            case "stopped":
                this.#asked.get(message.id)?.({ ok: message.ok });
                this.#asked.delete(message.id);
                break;
            default:
                break;
        }
    }

    #post(message) {
        if (!this.ended) {
            this.thread.postMessage(message);
        }
    }

    // Something asked of it, answered once it's done: { ok }
    #ask(type, details) {
        if (this.ended) {
            return Promise.resolve({ ok: false });
        }

        const id = ++this.#asks;

        return new Promise((resolve) => {
            this.#asked.set(id, resolve);
            this.#post({ type, id, ...details });
        });
    }

    /** Someone come in by a key (their player's id, their part, and whether they're kept to the quick chat's phrases, and `why`: access/nanny.js). */
    enter(peer, { player, role, nanny = false, why = null, muted = false, silenced = false, blocks = [], fresh = false }) {
        this.#post({ type: "enter", peer, player, role, nanny: nanny === true, why: nanny === true ? why : null, muted: muted === true, silenced: silenced === true, blocks, fresh: fresh === true });
    }

    /** What it's counted of its players told now, not at its next minute (access/anomalies.js): as the server closes, say. */
    tally() {
        this.#post({ type: "tally" });
    }

    /** One of those in it: whom they've blocked there now (`blocks`, player ids), or whether they're silenced (a moderator's mute): whichever's given. storage/players.js. */
    standing(peer, { blocks, silenced, fresh } = {}) {
        this.#post({ type: "standing", peer, ...(Array.isArray(blocks) ? { blocks } : {}), ...(typeof silenced === "boolean" ? { silenced } : {}), ...(typeof fresh === "boolean" ? { fresh } : {}) });
    }

    /** One of those in it muted by reports of them from now, or no longer (`on`): access/reports.js. */
    muted(peer, on) {
        this.#post({ type: "muted", peer, on: on === true });
    }

    /** A report of theirs answered: taken, or why not (core/netplay.js REPORT_REFUSED). */
    reported(peer, ok, reason = null) {
        this.#post({ type: "reported", peer, ok: ok === true, reason });
    }

    /** One of those in it kept to the quick chat's phrases from now, or no longer (`on`): the server's settings changed. */
    nanny(peer, on, why = null) {
        this.#post({ type: "nanny", peer, on: on === true, why: on === true ? why : null });
    }

    /** What their game said. */
    data(peer, text) {
        this.#post({ type: "data", peer, text });
    }

    /** Their link dropped (their place kept), or came back. */
    drop(peer) {
        this.#post({ type: "drop", peer });
    }

    back(peer) {
        this.#post({ type: "back", peer });
    }

    /** They've gone. */
    leave(peer) {
        this.#post({ type: "leave", peer });
    }

    /**
     * What the world is changed (its name, description and settings: storage/worlds.js
     * WORLD_SETTINGS), so its thread's copy of world.json, which it writes as it saves, has them
     * too, and its settings are followed at once.
     */
    meta(changes) {
        this.#post({ type: "meta", changes });
    }

    /** Everyone in the world told it's to be stopped `seconds` from now (manage.js stopSoon). */
    stopping(seconds) {
        this.#post({ type: "stopping", seconds });
    }

    /** Everyone in the world told the server's to restart `seconds` from now, and why (manage.js drain); null seconds, that it won't after all. */
    notice(seconds, why) {
        this.#post({ type: "notice", seconds, why });
    }

    /** The world stopped as it stands for the server's restart (its pause "restarting": manage.js drain), or (`on` false) let go on again. */
    restarting(on = true) {
        this.#post({ type: "restarting", on });
    }

    /** How many bytes wait unwritten on a player's socket (play.js: as it changes between none and some), for its view feed to hold back by. */
    waiting(peer, bytes) {
        this.#post({ type: "waiting", peer, bytes });
    }

    /**
     * The server's `replication` setting as it stands now ("off", "dark" or "on"), followed at
     * once: dark, the world's view feed makes and counts each player's frames; else it makes none.
     */
    replicate(mode) {
        this.#post({ type: "replication", mode });
    }

    /** The world saved, now (`why`). Returns { ok } once it's on the disk. */
    save(why) {
        return this.#ask("save", { why });
    }

    /** The world saved, then backed up (`why`: storage/worlds.js StoredWorld.backUp). Returns { ok } once both are on the disk. */
    backUp(why) {
        return this.#ask("backup", { why });
    }

    /** A hero it keeps given another name (their player out of the world first): { ok }. access/moderation.js. */
    rename(player, slot, name) {
        return this.#ask("rename", { player, slot, name });
    }

    /** Everyone out, the world saved, and its thread ended. Returns { ok } (whether the save reached the disk). */
    async stop(why = "set aside") {
        const done = await this.#ask("stop", { why });

        await this.thread.terminate();

        return done;
    }

    /** Its thread ended at once, saved or not (a world that wouldn't open, or the server going down hard). */
    async terminate() {
        await this.thread.terminate();
    }
}
