// The server's off-site set (generated/multiplayer_scaling_plan.md 6C-6): every hour, all it
// would take to bring this server back on another computer, sealed here and put in a bucket of
// the owner's that speaks S3 (net/s3.js: Cloudflare R2, Backblaze B2 and the like). Off until
// the owner's given it a bucket and its key: nothing's sent anywhere till then.
//
// What a set holds: the server as an archive (storage/archive.js: its settings, what it proves
// itself with, every world's folder, its heroes and its latest save, every going world saved
// first; a world's five older saves left out, which the hourly sets themselves stand in for),
// and, where the server keeps a database (its `storage` setting), a whole copy of that beside
// it, taken in one read (SQLite's VACUUM INTO).
//
// It's sealed before it leaves (AES-256-GCM) with a recovery key made here the first time a
// bucket's set, shown to the owner once and to be kept somewhere that isn't this computer:
// whoever runs the bucket can't read a set, and neither can its owner without that key. The
// bucket's secret and the recovery key are in the platform's token store (platform/index.js:
// the Keychain on a Mac), never in the data folder's settings, a journal or a log.
//
// Only PUT is asked of the bucket as it runs, and nothing's ever deleted there, so what it
// holds can't grow: a set's put under the hour it was made (hourly-00 to hourly-23, by UTC, each
// written over a day later), the first of each day under its weekday too (daily-0 to daily-6),
// and a small note of which is newest (latest.json, not sealed: a name, a time and a size).
//
// Brought back by `--restore-from <bucket>` (serve.js; restoreFrom below): the newest set (or a
// named one) fetched, opened with the recovery key and staged as any archive is restored.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { Bucket, bucketOf } from "./net/s3.js";
import { archiveFolder, readArchive, stageRestore } from "./storage/archive.js";
import { BACKUPS, ensureFolder, exists, FILE_MODE, readJSON, stampOf, writeJSON } from "./storage/files.js";
import { DATABASE_FILE, databaseAt } from "./storage/sqlite.js";
import { SERVER_VERSION } from "./storage/versions.js";
import { AUTOSAVES, autosaveName, STATE, WORLDS } from "./storage/worlds.js";

const HOUR = 3600000;
const gzipped = promisify(gzip);
const gunzipped = promisify(gunzip);

/**
 * How a set's written (`format`: latest.json's, and what's sealed with each set); how often
 * one's made (`every`, ms) and how often the server looks whether one's due (`look`, ms: a set
 * that failed is tried again at the next look); how long with none an alert tells of it
 * (`stale`, ms: alerts.js); the file the bucket's address and how the last went are kept in, in
 * the server's folder; the names in the token store; and what a set's called in the bucket.
 */
export const OFFSITE = Object.freeze({
    format: "pellagos.offsite.1",
    every: HOUR,
    look: 600000,
    stale: 6 * HOUR,
    file: "offsite.json",
    tokens: Object.freeze({ secret: "offsite:secret", recovery: "offsite:recovery" }),
    latest: "latest.json",
    extension: ".pgos",
});

/** What the command line's restore reads its keys from (never the command line itself, which others on the computer can read). */
export const OFFSITE_ENV = Object.freeze({ keyId: "PELLAGOS_OFFSITE_KEY_ID", secret: "PELLAGOS_OFFSITE_SECRET", recovery: "PELLAGOS_OFFSITE_RECOVERY", region: "PELLAGOS_OFFSITE_REGION" });

const MAGIC = Buffer.from("PGOS1\n", "latin1");
const KEY_ID = /^[A-Za-z0-9]{8,128}$/;
const REGION = /^[a-z0-9-]{2,32}$/;
const SET_NAME = /^(?:hourly-(?:[01]\d|2[0-3])|daily-[0-6])$/;
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** A new recovery key: 32 random bytes, as the owner writes it down. */
export const newRecoveryKey = (random = randomBytes) => random(32).toString("base64url");

function keyOf(recovery) {
    const key = Buffer.from(String(recovery ?? "").trim(), "base64url");

    if (key.length !== 32) {
        throw new Error("That isn't a recovery key: it's 43 letters, digits, - and _, as the server showed it when the bucket was first set.");
    }

    return key;
}

/** Bytes sealed with a recovery key (AES-256-GCM, a new nonce each time): what's put in the bucket. */
export function sealSet(plain, recovery, random = randomBytes) {
    const iv = random(12);
    const cipher = createCipheriv("aes-256-gcm", keyOf(recovery), iv);

    cipher.setAAD(Buffer.from(OFFSITE.format, "utf8"));

    return Buffer.concat([MAGIC, iv, cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
}

/** A sealed set opened. Throws, with why, for one that isn't a set, or wasn't sealed with this key (or has been changed since). */
export function openSet(sealed, recovery) {
    const key = keyOf(recovery);

    if (!Buffer.isBuffer(sealed) || sealed.length < MAGIC.length + 28 || !sealed.subarray(0, MAGIC.length).equals(MAGIC)) {
        throw new Error("That isn't one of this server's off-site sets.");
    }

    const decipher = createDecipheriv("aes-256-gcm", key, sealed.subarray(MAGIC.length, MAGIC.length + 12));

    decipher.setAAD(Buffer.from(OFFSITE.format, "utf8"));
    decipher.setAuthTag(sealed.subarray(sealed.length - 16));

    try {
        return Buffer.concat([decipher.update(sealed.subarray(MAGIC.length + 12, sealed.length - 16)), decipher.final()]);
    } catch {
        throw new Error("The set couldn't be opened: the recovery key isn't the one it was sealed with, or the set's been changed since.");
    }
}

/** A set's parts as one run of bytes: a note of what's in it ({ format, made, by, parts: [{ name, bytes }] }), then each part. */
export function packSet(parts, { made = new Date() } = {}) {
    const note = Buffer.from(JSON.stringify({ format: OFFSITE.format, made: made.toISOString(), by: SERVER_VERSION, parts: parts.map(({ name, bytes }) => ({ name, bytes: bytes.length })) }), "utf8");
    const length = Buffer.alloc(4);

    length.writeUInt32BE(note.length);

    return Buffer.concat([length, note, ...parts.map(({ bytes }) => bytes)]);
}

/** A set's bytes read back: { made, by, parts (a Map: name → bytes) }. Throws for one that isn't as packSet wrote it. */
export function unpackSet(plain) {
    let note;

    try {
        note = JSON.parse(plain.subarray(4, 4 + plain.readUInt32BE(0)).toString("utf8"));
    } catch {
        note = null;
    }

    if (!isObject(note) || note.format !== OFFSITE.format || !Array.isArray(note.parts)) {
        throw new Error("The set isn't in a form this server reads: a newer server may have made it.");
    }

    const parts = new Map();
    let at = 4 + plain.readUInt32BE(0);

    for (const part of note.parts) {
        if (!isObject(part) || typeof part.name !== "string" || !Number.isInteger(part.bytes) || part.bytes < 0 || at + part.bytes > plain.length) {
            throw new Error("The set's cut short.");
        }

        parts.set(part.name, plain.subarray(at, at + part.bytes));
        at += part.bytes;
    }

    return { made: note.made ?? null, by: note.by ?? null, parts };
}

// A world's older saves (state/auto-1 to auto-5): left out of a set, which the sets of the hours before stand in for
const olderSaves = new Set(Array.from({ length: AUTOSAVES }, (_, n) => autosaveName(n + 1)));
const leave = (file) => {
    const parts = file.split("/");

    return parts.length === 4 && parts[0] === WORLDS && parts[2] === STATE && olderSaves.has(parts[3]);
};

// The database at `file` copied whole in one read, gzipped: other connections go on writing to it meanwhile
async function databaseCopy(file) {
    const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-offsite-"));
    const copy = path.join(folder, DATABASE_FILE);

    try {
        databaseAt(file).db.exec(`VACUUM INTO '${copy.replaceAll("'", "''")}'`);

        return await gzipped(await readFile(copy));
    } finally {
        await rm(folder, { recursive: true, force: true });
    }
}

/**
 * The data folder at `root` as a set's parts: [{ name: "archive", bytes }, and { name:
 * "database", bytes (gzipped) } where `database` (its file) is given and there]. What's on the
 * disk: going worlds should be saved first (Offsite.run does).
 */
export async function setOf(root, { name = "Pellagos server", database = null, when = new Date() } = {}) {
    const archive = await archiveFolder(root, { name, when, leave });
    const parts = [{ name: "archive", bytes: archive.body }];

    if (database && (await exists(database))) {
        parts.push({ name: "database", bytes: await databaseCopy(database) });
    }

    return { parts, worlds: archive.worlds };
}

/** What a set made at `when` is called in the bucket: its hour's name, and its weekday's. */
export const setNames = (when) => ({ hourly: `hourly-${String(when.getUTCHours()).padStart(2, "0")}`, daily: `daily-${when.getUTCDay()}` });

/** The server's off-site set, kept up: made and sent every hour once a bucket's set. */
export class Offsite {
    /**
     * @param {object} options
     * @param {string} options.root - The server's data folder.
     * @param {object} options.tokens - The platform's token store ({ where, get, set, remove }).
     * @param {() => string} [options.name] - The server's name, for the archive's own.
     * @param {() => Promise} [options.save] - Every going world saved (throws if one can't be).
     * @param {() => string|null} [options.database] - The server's database's file, if it keeps one.
     * @param {(text: string) => Promise} [options.journal] - A line in the server's journal.
     * @param {Function} [options.fetch]
     * @param {() => Date} [options.clock]
     * @param {Function} [options.random] - Random bytes (node:crypto's), for a test's own.
     */
    constructor({ root, tokens, name = () => "Pellagos server", save = async () => {}, database = () => null, journal = async () => {}, fetch = globalThis.fetch, clock = () => new Date(), random = randomBytes }) {
        Object.assign(this, { root, tokens, name, save, database, journal, fetch, clock, random });
        this.file = path.join(root, OFFSITE.file);
        /** What's kept: { url, keyId, region, since (when the bucket was set), last ({ at, name, bytes, worlds, took, by }, the last sent), failed ({ at, why }, if the last try failed), daily (the UTC day the last daily was sent) }. */
        this.kept = null;
        /** The set being made and sent: { started, by }, or null. */
        this.going = null;
        this.done = Promise.resolve();
        this.timer = null;
    }

    async #read() {
        if (!this.kept) {
            let kept = null;

            try {
                kept = (await exists(this.file)) ? await readJSON(this.file) : null;
            } catch {
                // (Not as it was written: as if never set)
            }

            const bucket = isObject(kept) ? bucketOf(kept.url) : { ok: false };

            this.kept = bucket.ok && KEY_ID.test(kept.keyId ?? "")
                ? { url: bucket.url, keyId: kept.keyId, region: REGION.test(kept.region ?? "") ? kept.region : bucket.region, since: kept.since ?? null, last: isObject(kept.last) ? kept.last : null, failed: isObject(kept.failed) ? kept.failed : null, daily: typeof kept.daily === "string" ? kept.daily : null }
                : { url: null, keyId: null, region: null, since: null, last: null, failed: null, daily: null };
        }

        return this.kept;
    }

    async #write() {
        await writeJSON(this.file, this.kept);
    }

    /** What's kept read, and a look every OFFSITE.look whether a set's due. */
    async start() {
        await this.#read();
        this.timer = setInterval(() => this.due().catch(() => {}), OFFSITE.look);
        this.timer.unref?.();
        this.due().catch(() => {});
    }

    close() {
        clearInterval(this.timer);
    }

    /**
     * How it stands, for the page and the alert: { set (a bucket, its secret and a recovery key
     * all there), url, keyId, region, where (what keeps the secrets), secret, recovery (whether
     * each is kept: never what they are), since, last, failed, going, next (when a set's next
     * due, ISO; null while it's off) }.
     */
    async state() {
        const kept = await this.#read();
        const [secret, recovery] = kept.url ? await Promise.all([this.tokens.get(OFFSITE.tokens.secret), this.tokens.get(OFFSITE.tokens.recovery)]).catch(() => [null, null]) : [null, null];
        const set = Boolean(kept.url && secret && recovery);
        const from = Date.parse(kept.last?.at ?? "");

        return {
            set,
            url: kept.url,
            keyId: kept.keyId,
            region: kept.region,
            where: this.tokens.where ?? null,
            secret: Boolean(secret),
            recovery: Boolean(recovery),
            since: kept.since,
            last: kept.last,
            failed: kept.failed,
            going: this.going,
            next: set ? new Date(Number.isFinite(from) ? from + OFFSITE.every : this.clock().getTime()).toISOString() : null,
        };
    }

    /**
     * The bucket set, changed or taken away. `url` "" takes it away (its secret with it; the
     * recovery key stays, for the sets already there). Otherwise { url, keyId, secret (left out:
     * the one kept stays), region (left out: what the address says) }. `recovery: "new"` makes
     * a new recovery key (sets sealed with the old one need the old one still). Returns state(),
     * and with it `recoveryKey` the one time a key's made: the owner's to write down. Throws an
     * Error with why, for what can't be kept.
     */
    async use({ url, keyId, secret, region, recovery } = {}) {
        const kept = await this.#read();

        if (url !== undefined && String(url ?? "").trim() === "") {
            await this.tokens.remove(OFFSITE.tokens.secret);
            this.kept = { url: null, keyId: null, region: null, since: null, last: null, failed: null, daily: null };
            await this.#write();

            return this.state();
        }

        const bucket = bucketOf(url ?? kept.url);

        if (!bucket.ok) {
            throw new Error(bucket.reason);
        }

        const id = String(keyId ?? kept.keyId ?? "").trim();

        if (!KEY_ID.test(id)) {
            throw new Error("The key's id is the shorter of the two the bucket's service gave: letters and digits.");
        }

        const where = String(region ?? "").trim() || bucket.region;

        if (!REGION.test(where)) {
            throw new Error("A region is small letters, digits and hyphens, as the bucket's service names it (us-west-004, auto).");
        }

        if (secret !== undefined && secret !== null && String(secret).trim() !== "") {
            // (Throws its own why, for what isn't a key: storage/tokens.js)
            await this.tokens.set(OFFSITE.tokens.secret, String(secret).trim());
        } else if (!(await this.tokens.get(OFFSITE.tokens.secret))) {
            throw new Error("The bucket's secret key is needed with it: the longer of the two its service gave.");
        }

        let made = null;

        if (recovery === "new" || !(await this.tokens.get(OFFSITE.tokens.recovery))) {
            made = newRecoveryKey(this.random);
            await this.tokens.set(OFFSITE.tokens.recovery, made);
        }

        const moved = bucket.url !== kept.url;

        this.kept = { ...kept, url: bucket.url, keyId: id, region: where, since: moved || !kept.since ? this.clock().toISOString() : kept.since, ...(moved ? { last: null, failed: null, daily: null } : {}) };
        await this.#write();

        return { ...(await this.state()), ...(made ? { recoveryKey: made } : {}) };
    }

    /** A set made and sent if one's due: a bucket set, none going, and OFFSITE.every since the last sent. */
    async due() {
        const state = await this.state();

        if (state.set && !this.going && Date.parse(state.next) <= this.clock().getTime()) {
            await this.run();
            await this.done;
        }
    }

    /**
     * A set made and sent now (`by`: who asked; nobody, the hour's own): returns state() at once;
     * `done` (a promise) settles when it's sent, or has failed. Throws if no bucket's set, or
     * one's going already.
     */
    async run({ by = null } = {}) {
        const state = await this.state();

        if (!state.set) {
            throw new Error("No bucket's set for the off-site set yet.");
        }

        if (this.going) {
            throw new Error("A set's being made and sent already.");
        }

        this.going = { started: this.clock().toISOString(), by };
        this.done = this.#send(by).finally(() => {
            this.going = null;
        });

        return this.state();
    }

    async #send(by) {
        const began = this.clock();

        try {
            const [secret, recovery] = await Promise.all([this.tokens.get(OFFSITE.tokens.secret), this.tokens.get(OFFSITE.tokens.recovery)]);
            const bucket = new Bucket({ url: this.kept.url, keyId: this.kept.keyId, secret, region: this.kept.region, fetch: this.fetch, clock: this.clock });

            await this.save();

            const { parts, worlds } = await setOf(this.root, { name: this.name(), database: this.database(), when: began });
            const sealed = sealSet(packSet(parts, { made: began }), recovery, this.random);
            const names = setNames(began);
            const day = began.toISOString().slice(0, 10);

            await bucket.put(`${names.hourly}${OFFSITE.extension}`, sealed);

            if (this.kept.daily !== day) {
                await bucket.put(`${names.daily}${OFFSITE.extension}`, sealed);
            }

            // (Last, so it never names a set that isn't there whole)
            await bucket.put(OFFSITE.latest, Buffer.from(JSON.stringify({ format: OFFSITE.format, name: names.hourly, made: began.toISOString(), bytes: sealed.length, sha256: createHash("sha256").update(sealed).digest("hex"), by: SERVER_VERSION }), "utf8"));

            const first = !this.kept.last;

            this.kept = { ...this.kept, daily: day, failed: null, last: { at: began.toISOString(), name: names.hourly, bytes: sealed.length, worlds, database: parts.length > 1, took: this.clock().getTime() - began.getTime(), by } };
            await this.#write();

            // (The hour's own aren't each told of: the first is, and one asked for)
            if (first || by) {
                await this.journal(`The off-site set was sent${by ? `, as ${by} asked` : " for the first time"}: ${worlds} world${worlds === 1 ? "" : "s"}, ${Math.ceil(sealed.length / 1024)} KB, sealed.`).catch(() => {});
            }
        } catch (error) {
            const again = Boolean(this.kept.failed);

            this.kept = { ...this.kept, failed: { at: this.clock().toISOString(), why: String(error?.message ?? error).slice(0, 300) } };
            await this.#write().catch(() => {});

            if (!again) {
                await this.journal(`The off-site set couldn't be sent: ${this.kept.failed.why}`).catch(() => {});
            }
        }
    }
}

/**
 * A set fetched from a bucket and opened: { name, made, by, archive (storage/archive.js
 * readArchive's), database (its copy's bytes, unpacked; null if the set has none) }. `set` names
 * one (hourly-13, daily-2); left out, the newest (what latest.json says). Throws with why.
 */
export async function fetchSet({ url, keyId, secret, region = null, recovery, set = null, fetch = globalThis.fetch, clock = () => new Date() }) {
    // (Before anything's asked of the bucket: a key that isn't one)
    keyOf(recovery);

    if (set !== null && !SET_NAME.test(set)) {
        throw new Error("A set's named by its hour or its day: hourly-00 to hourly-23, daily-0 (Sunday) to daily-6.");
    }

    const bucket = new Bucket({ url, keyId, secret, region, fetch, clock });
    let name = set;

    if (!name) {
        const latest = await bucket.get(OFFSITE.latest);
        let said = null;

        try {
            said = latest ? JSON.parse(latest.toString("utf8")) : null;
        } catch {
            // (Not as it was written: as if there were none)
        }

        if (!isObject(said) || !SET_NAME.test(said.name ?? "")) {
            throw new Error("The bucket has no off-site set of this server's (no latest.json): is it the right bucket, and the folder in it?");
        }

        name = said.name;
    }

    const sealed = await bucket.get(`${name}${OFFSITE.extension}`);

    if (!sealed) {
        throw new Error(`The bucket has no set called ${name}.`);
    }

    const { made, by, parts } = unpackSet(openSet(sealed, recovery));

    if (!parts.has("archive")) {
        throw new Error("The set has no archive in it.");
    }

    return { name, made, by, archive: readArchive(parts.get("archive")), database: parts.has("database") ? await gunzipped(parts.get("database")) : null };
}

/**
 * A fetched set (fetchSet) staged in the data folder at `root`, to be put in place when the
 * server next starts (storage/archive.js stageRestore: what's there is kept in its backups).
 * The worlds come back from the set's files, as from any archive, and the server makes its
 * database anew from them; the set's own copy of the database is kept beside the backups
 * (backups/server/<when>-offsite/), not put in place. Returns that copy's path, or null.
 */
export async function stageSet(root, fetched, { by = "the command line", when = new Date() } = {}) {
    await stageRestore(root, fetched.archive, { by, when });

    if (!fetched.database) {
        return null;
    }

    const folder = path.join(root, BACKUPS, "server", `${stampOf(when)}-offsite`);

    await ensureFolder(folder);
    await writeFile(path.join(folder, DATABASE_FILE), fetched.database, { mode: FILE_MODE });

    return path.join(folder, DATABASE_FILE);
}
