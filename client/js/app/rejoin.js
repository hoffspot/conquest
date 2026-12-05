// Back into a world after a crash or a reload (docs/GAME.md *Back into a world*). While the player's
// in another's world (one on a world server, or a friend's, joined by its code), or has their own
// open to friends through a server's broker, where is kept on this device (`pellagos.inworld`),
// written again every ten seconds as they play (REJOIN.every), and let go of once they leave it as
// they mean to (or are sent out, or close their own to others). The game started again within
// half an hour of the last time it was written (REJOIN.within), it goes straight back in (their
// own world opened to friends again, under its code if the broker's kept it): a dialog shows each
// stage of the way as it's come to (REJOIN_STAGES), and what's wrong if it can't get there, to try
// again; Cancel stops it.
//
// Pure: main.js keeps it, reads it and follows it (its storage handed in).

import { t } from "../core/words.js";

/** How long after it was last written a world's gone back into (`within`, ms), how often it's written while playing (`every`), and where (`key`). */
export const REJOIN = Object.freeze({ within: 30 * 60 * 1000, every: 10000, key: "pellagos.inworld" });

/**
 * The stages of the way back in, by the kind of world, as the dialog lists them: [id, what's being
 * done]. Once the world's come, the loading screen builds it as ever.
 */
export const REJOIN_STAGES = Object.freeze({
    server: Object.freeze([
        ["reach", t`Reaching the server`],
        ["prove", t`Showing who you are`],
        ["enter", t`Finding your place in the world`],
        ["open", t`Opening the way in`],
        ["ask", t`Coming in, and the world sent`],
    ]),
    friend: Object.freeze([
        ["reach", t`Reaching the server`],
        ["find", t`Finding the world by its code`],
        ["ask", t`Coming in, and the world sent`],
    ]),
    hosting: Object.freeze([
        ["load", t`Loading your world`],
        ["reopen", t`Opening it to your friends again`],
    ]),
});

/**
 * Back in after a world server's restart (its link closed saying "server-restarting", after its
 * notice: server/manage.js drain; the scaling plan's 6C-3). The way back in is tried again by
 * itself for `for` (ms: three minutes) from when the link closed (a record's `restart`, kept so a
 * page loaded again meanwhile carries on): after `first` the first time, twice as long each time
 * after to `most`, each wait shortened by up to `jitter` of itself, so a server's players don't
 * all come back in the same instant.
 */
export const RESTART = Object.freeze({ for: 180000, first: 1500, most: 10000, jitter: 0.5 });

/** How long to wait (ms) before trying again, having tried `tries` times (`random`: 0 to 1). */
export function restartWait(tries, random = Math.random()) {
    const whole = Math.min(RESTART.most, RESTART.first * 2 ** Math.min(16, Math.max(0, tries)));

    return Math.round(whole * (1 - RESTART.jitter * Math.min(1, Math.max(0, random))));
}

/** Whether the way back into `record`'s world is still being tried by itself, as of `now` (ms). */
export const restartTrying = (record, now = Date.now()) => Number.isFinite(record?.restart) && now >= record.restart && now - record.restart < RESTART.for;

const CODE = /^[A-Z]{4}$/;

// A kept record as it should be: { kind: "server", server, world, ... } or { kind: "friend", code,
// ... }, with when it was written (`at`), or null
function valid(record) {
    if (!record || typeof record !== "object" || !Number.isFinite(record.at)) {
        return null;
    }

    if (record.kind === "server") {
        return typeof record.server === "string" && typeof record.world === "string" ? record : null;
    }

    if (record.kind === "friend") {
        return typeof record.code === "string" && CODE.test(record.code) ? record : null;
    }

    if (record.kind === "hosting") {
        return typeof record.code === "string" && CODE.test(record.code) && typeof record.token === "string" && typeof record.broker === "string" && typeof record.character === "string" ? record : null;
    }

    return null;
}

/**
 * Keep where the player is (`record`), as of `now` (ms): on a world server { kind: "server", server
 * (its key, app/servers.js KnownServers), world (its id), worldName, serverName, hero (their hero's
 * slot, in a world that keeps them; else null), character (the id of the character on this device
 * they came as, or null), name (who they are there) }; in a friend's { kind: "friend", code,
 * broker (the address of the server's broker it was joined through, or null for the old relay),
 * character, name, host (whose world it is) }; their own, open to friends through a server's
 * broker, { kind: "hosting", code, token (the broker's, to take its listing back), broker,
 * listed (whether it's listed for all on the server to see), character, name }.
 */
export function keepInWorld(storage, record, now = Date.now()) {
    try {
        storage?.setItem(REJOIN.key, JSON.stringify({ ...record, at: now }));
    } catch {
        // (Storage full or refused: nothing to go back into, should it fall over)
    }
}

/** Where the player was, if they were in another's world within REJOIN.within of `now`; else null (and anything kept, forgotten). */
export function inWorldOf(storage, now = Date.now()) {
    const record = lastInWorld(storage);

    if (record && now - record.at >= 0 && now - record.at < REJOIN.within) {
        return record;
    }

    forgetInWorld(storage);

    return null;
}

/**
 * Where the player last was, in another's world (or their own open to friends), however long ago,
 * and nothing forgotten; else null: for a crash to know which world it was in (app/crash-reports.js
 * crashedIn), before inWorldOf's asked whether to go back in.
 */
export function lastInWorld(storage) {
    try {
        return valid(JSON.parse(storage?.getItem(REJOIN.key) ?? "null"));
    } catch {
        return null;
    }
}

/** Let go of where the player was: they've left it as they meant to. */
export function forgetInWorld(storage) {
    try {
        storage?.removeItem(REJOIN.key);
    } catch {
        // (Nothing to forget)
    }
}

/**
 * What the dialog's headed with, and says under it: { title: "Back into Thornwick", about: "On
 * Tom's Mac mini, as Ada." } on a world server; { title: "Back into Wren's world", about: "By its
 * code, ABCD, as Ada." } in a friend's; { title: "Back into your world", about: "Opening it to
 * your friends again, under its code, ABCD, as Ada." } in their own.
 */
export function rejoinWords(record) {
    const named = Boolean(record.name);

    if (record.kind === "hosting") {
        return { title: t`Back into your world`, about: named ? t`Opening it to your friends again, under its code, ${record.code}, as ${record.name}.` : t`Opening it to your friends again, under its code, ${record.code}.` };
    }

    if (record.kind === "server") {
        const server = record.serverName ?? null;

        return {
            title: record.worldName === null || record.worldName === undefined ? t`Back into your world` : t`Back into ${record.worldName}`,
            about: server === null ? (named ? t`On its server, as ${record.name}.` : t`On its server.`) : named ? t`On ${server}, as ${record.name}.` : t`On ${server}.`,
        };
    }

    return { title: record.host ? t`Back into ${record.host}'s world` : t`Back into your friend's world`, about: named ? t`By its code, ${record.code}, as ${record.name}.` : t`By its code, ${record.code}.` };
}
