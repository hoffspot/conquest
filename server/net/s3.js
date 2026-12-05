// A bucket that speaks S3 (Cloudflare R2, Backblaze B2, Amazon's own, MinIO): an object put in
// it and one read from it, each request signed here with node:crypto (AWS Signature Version 4),
// for the server's off-site backups (offsite.js; generated/multiplayer_scaling_plan.md 6C-6).
// Nothing's installed for it, and nothing but PUT and GET is ever asked: the key the owner
// makes for it need allow no more, not listing and not deleting.
//
// The bucket's given as one address, the way every such service shows it "path-style": its
// endpoint and then the bucket's name, https://<endpoint>/<bucket>.
import { createHash, createHmac } from "node:crypto";

/**
 * How long a request may take (`timeout`, ms: a set of tens of megabytes on a home's line);
 * the most of an answer that's read (`most`, bytes: storage/archive.js ARCHIVE_LIMIT and a
 * database beside it); and the most of a refusal's own words kept (`said`, characters).
 */
export const S3 = Object.freeze({ timeout: 300000, most: 2 ** 30, said: 300 });

const SERVICE = "s3";
const hex = (bytes) => createHash("sha256").update(bytes).digest("hex");
const hmac = (key, text) => createHmac("sha256", key).update(text, "utf8").digest();
// A path's part as S3 has it signed: everything but the unreserved characters as %XX, in capitals
const escaped = (part) => encodeURIComponent(part).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/**
 * A bucket's address read: { ok, url (as it's kept: https, no query, no "/" at its end), host,
 * path, region (what its host says: "s3.<region>." or ".<region>.amazonaws.com"; "auto" where
 * it says none, which is R2's) }, or { ok: false, reason }. Plain http only for this computer
 * itself (a test's bucket, or MinIO beside the server).
 */
export function bucketOf(given) {
    let url;

    try {
        url = new URL(String(given ?? "").trim());
    } catch {
        return { ok: false, reason: "A bucket's address starts https:// and ends with the bucket's name: https://<endpoint>/<bucket>." };
    }

    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";

    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
        return { ok: false, reason: "A bucket's address starts https://." };
    }

    if (url.username || url.password || url.search || url.hash) {
        return { ok: false, reason: "A bucket's address has no key in it, and nothing after a ? or a #: its key is given apart." };
    }

    const path = url.pathname.replace(/\/+$/, "");

    if (!/^\/[A-Za-z0-9][A-Za-z0-9._-]{1,62}(?:\/[A-Za-z0-9][A-Za-z0-9._-]{0,62}){0,3}$/.test(path)) {
        return { ok: false, reason: "A bucket's address ends with the bucket's name (and a folder in it, if its backups are to go in one): https://<endpoint>/<bucket>." };
    }

    const region = /(?:^|\.)s3[.-]([a-z0-9-]+)\./.exec(url.hostname)?.[1] ?? /\.([a-z]{2}-[a-z]+-\d)\.amazonaws\.com$/.exec(url.hostname)?.[1] ?? "auto";

    return { ok: true, url: `${url.protocol}//${url.host}${path}`, host: url.host, path, region };
}

/**
 * A request's headers, signed (AWS Signature Version 4, its payload's hash signed too):
 * { host, "x-amz-date", "x-amz-content-sha256", authorization, ...headers }.
 *
 * @param {object} request
 * @param {string} request.method - "PUT" or "GET".
 * @param {string} request.host
 * @param {string} request.path - As it's asked for: each part escaped (pathOf).
 * @param {Buffer} [request.body]
 * @param {object} [request.headers] - Others to sign and send, by their names in small letters.
 * @param {string} request.region
 * @param {string} request.keyId
 * @param {string} request.secret
 * @param {Date} [request.when]
 */
export function signed({ method, host, path, body = Buffer.alloc(0), headers = {}, region, keyId, secret, when = new Date() }) {
    const stamp = when.toISOString().replace(/[-:]|\.\d{3}/g, "");
    const day = stamp.slice(0, 8);
    const all = { ...headers, host, "x-amz-content-sha256": hex(body), "x-amz-date": stamp };
    const names = Object.keys(all).sort();
    const asked = [method, path, "", ...names.map((name) => `${name}:${String(all[name]).trim()}`), "", names.join(";"), all["x-amz-content-sha256"]].join("\n");
    const scope = `${day}/${region}/${SERVICE}/aws4_request`;
    const key = [day, region, SERVICE, "aws4_request"].reduce((kept, part) => hmac(kept, part), `AWS4${secret}`);
    const signature = hmac(key, ["AWS4-HMAC-SHA256", stamp, scope, hex(asked)].join("\n")).toString("hex");

    return { ...all, authorization: `AWS4-HMAC-SHA256 Credential=${keyId}/${scope},SignedHeaders=${names.join(";")},Signature=${signature}` };
}

/** A bucket's path and an object's name in it, as a request asks for it: each part escaped. */
export const pathOf = (bucketPath, name) => [...bucketPath.split("/"), ...String(name).split("/")].filter((part, at) => at === 0 || part !== "").map(escaped).join("/");

/** Refused, or not reached: `status` (the answer's; 0 if there was none) and why. */
export class BucketError extends Error {
    constructor(message, status = 0) {
        super(message);
        this.name = "BucketError";
        this.status = status;
    }
}

/** A bucket, by its address and its key: an object put (`put`) and one read (`get`). */
export class Bucket {
    /**
     * @param {object} options
     * @param {string} options.url - Its address (bucketOf).
     * @param {string} options.keyId
     * @param {string} options.secret
     * @param {string} [options.region] - If its address doesn't say.
     * @param {Function} [options.fetch]
     * @param {() => Date} [options.clock]
     */
    constructor({ url, keyId, secret, region = null, fetch = globalThis.fetch, clock = () => new Date() }) {
        const bucket = bucketOf(url);

        if (!bucket.ok) {
            throw new BucketError(bucket.reason);
        }

        Object.assign(this, { bucket, keyId, secret, region: region || bucket.region, fetch, clock });
    }

    async #ask(method, name, body) {
        const path = pathOf(this.bucket.path, name);
        const headers = signed({ method, host: this.bucket.host, path, body, region: this.region, keyId: this.keyId, secret: this.secret, when: this.clock() });
        let answer;

        // (`host` is the address's own: fetch sets it, and won't have it set)
        delete headers.host;

        try {
            answer = await this.fetch(`${this.bucket.url.slice(0, this.bucket.url.length - this.bucket.path.length)}${path}`, {
                method,
                headers: { ...headers, "user-agent": "pellagos-server" },
                ...(method === "PUT" ? { body } : {}),
                signal: AbortSignal.timeout(S3.timeout),
            });
        } catch (error) {
            throw new BucketError(`The bucket couldn't be reached (${error?.cause?.code ?? error?.name ?? "no answer"}).`);
        }

        if (!answer.ok) {
            // (What it said why, without its markup; never what was sent)
            const said = String(await answer.text().catch(() => ""));
            const why = /<Code>([^<]{1,80})<\/Code>/.exec(said)?.[1] ?? "";

            throw new BucketError(`The bucket answered ${answer.status}${why ? ` (${why})` : ""}${answer.status === 403 ? ": its key isn't right, or doesn't allow this" : answer.status === 404 ? ": nothing by that name, or no such bucket" : ""}.`.slice(0, S3.said), answer.status);
        }

        return answer;
    }

    /** An object put (`body`: bytes), in place of any by that name. */
    async put(name, body) {
        await this.#ask("PUT", name, body);
    }

    /** An object's bytes; null if there's none by that name. */
    async get(name) {
        let answer;

        try {
            answer = await this.#ask("GET", name);
        } catch (error) {
            if (error instanceof BucketError && error.status === 404) {
                return null;
            }

            throw error;
        }

        const bytes = Buffer.from(await answer.arrayBuffer());

        if (bytes.length > S3.most) {
            throw new BucketError("What the bucket sent is more than a server's set could be.");
        }

        return bytes;
    }
}
