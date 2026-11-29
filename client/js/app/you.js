// The player's own identity on this device (core/player.js: the same on every server; docs/GAME.md,
// "You"), in the browser's local storage, "pellagos.player": { version, secret (base64url), name,
// created, saved }. `saved`: they've said they've saved their code (asked once, before their first
// public world: the scaling plan's 6B-2). Made the first time it's wanted; kept for this page alone if the browser won't keep
// it. Loaded only once it's wanted (a world on a server, or the You panel), with the signing it
// brings.

import { bytesOf, textOf } from "../core/identity.js";
import { cleanPlayerName, codeOf, newPlayerSecret, playerIdOf, proofOf, publicKeyOf, secretOfCode } from "../core/player.js";

const PLAYER_KEY = "pellagos.player";

let here = null;

function read() {
    try {
        return JSON.parse(globalThis.localStorage?.getItem(PLAYER_KEY) ?? "null");
    } catch {
        return null;
    }
}

function write(kept) {
    try {
        globalThis.localStorage?.setItem(PLAYER_KEY, JSON.stringify(kept));
    } catch {
        // (Kept for this page alone)
    }

    here = playerOf(kept);

    return here;
}

// An identity as kept, as loadPlayer gives it; or null if it's no good
function playerOf(kept) {
    const secret = bytesOf(kept?.secret);

    if (kept?.version !== 1 || secret?.length !== 32 || !cleanPlayerName(kept.name) || typeof kept.created !== "string") {
        return null;
    }

    const key = publicKeyOf(secret);

    return { id: playerIdOf(key), key, secret, name: kept.name, created: kept.created };
}

/**
 * The player's own identity on this device: { id, key, secret, name, created }. Made the first
 * time it's wanted, going by `name` (or "Player": they can change it).
 */
export function loadPlayer({ name = null } = {}) {
    return playerOf(read()) ?? here ?? write({ version: 1, secret: textOf(newPlayerSecret()), name: cleanPlayerName(name) ?? "Player", created: new Date().toISOString() });
}

/** The player's name changed (as core/player.js cleanPlayerName allows: else refused). Returns whether it is. */
export function namePlayer(name) {
    const named = cleanPlayerName(name);
    const player = loadPlayer();

    if (named) {
        write({ version: 1, secret: textOf(player.secret), name: named, created: player.created, ...(codeSaved() ? { saved: true } : {}) });
    }

    return Boolean(named);
}

/** The player's code: their secret key written out, to carry to another device (core/player.js codeOf). */
export const playerCode = () => codeOf(loadPlayer().secret);

/**
 * The identity on this device replaced by the one a code is (their code from another device: the
 * code is the key alone), going by `name` (the one they go by there, say: else the one they go by
 * here): { player }, as loadPlayer gives it, or { error: "code" } if it isn't a code (or a
 * character's mistyped).
 */
export function usePlayerCode(code, { name = null } = {}) {
    const secret = secretOfCode(code);

    if (!secret) {
        return { error: "code" };
    }

    // (Brought from where they have it: saved already)
    return { player: write({ version: 1, secret: textOf(secret), name: cleanPlayerName(name) ?? loadPlayer().name, created: new Date().toISOString(), saved: true }) };
}

// What a public world's question came to on this device (the scaling plan's 6B-4): kept apart
// from the identity, so that a new code, or the answer given again, doesn't ask it afresh
const AGE_KEY = "pellagos.age";

/** Whether an answer on this device kept them out of public worlds. */
export function tooYoung() {
    try {
        return JSON.parse(localStorage.getItem(AGE_KEY) ?? "null")?.young === true;
    } catch {
        return false;
    }
}

/** An answer that keeps them out of public worlds, remembered on this device. */
export function keepTooYoung() {
    try {
        localStorage.setItem(AGE_KEY, JSON.stringify({ version: 1, young: true }));
    } catch {
        // (No storage: the server remembers it of their code all the same)
    }
}

/** Whether they've said they've saved their code (asked before their first public world). */
export const codeSaved = () => read()?.saved === true;

/** They've saved their code: not asked again, till they make a new one. */
export function keepCodeSaved() {
    const player = loadPlayer();

    write({ version: 1, secret: textOf(player.secret), name: player.name, created: player.created, saved: true });
}

/**
 * A new code made (their old one seen by someone, say): a new key on this device, by the same
 * name, its code not yet saved. Returns `was(server)`: the proof of the old key for a server, by
 * its id, which with the new one's (`proving`) lets that server move what it keeps of them to the
 * new (server/api.js POST /players/rekey). The old key isn't kept: a server not told now meets
 * them as a newcomer.
 */
export function newPlayerCode() {
    const old = loadPlayer();

    write({ version: 1, secret: textOf(newPlayerSecret()), name: old.name, created: old.created });

    return { was: (server) => proofOf(old.secret, { server, name: old.name }) };
}

/** The player's proof for a server, by its id, as they come into one of its worlds (core/player.js proofOf). */
export function proving(server) {
    const { secret, name } = loadPlayer();

    return proofOf(secret, { server, name });
}
