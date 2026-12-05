// The server's off-site set (generated/multiplayer_scaling_plan.md 6C-6): server/net/s3.js (a
// bucket's requests, signed), server/offsite.js (the set made, sealed, sent and brought back),
// and a server's wiring of it (world-server.js, api.js, alerts.js, serve.js --restore-from).
// Against a bucket of the test's own, on this computer: nothing leaves it.

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { ALERT_RULES, Alerts } from "../server/alerts.js";
import { Bucket, bucketOf, BucketError, pathOf, signed } from "../server/net/s3.js";
import { fetchSet, newRecoveryKey, OFFSITE, OFFSITE_ENV, Offsite, openSet, packSet, sealSet, setNames, setOf, stageSet, unpackSet } from "../server/offsite.js";
import { closeDatabases, DATABASE_FILE, databaseAt, sqliteAvailable } from "../server/storage/sqlite.js";
import { TokenFile } from "../server/storage/tokens.js";
import { WorldServer } from "../server/world-server.js";

const HOUR = 3600000;
const CHEAP = { N: 1024, r: 8, p: 1 };
const WORLD = path.join(path.dirname(fileURLToPath(import.meta.url)), "../server/world.js");
const KEY_ID = "TESTKEYID0001";
const SECRET = "testSecret/Key+0123456789abcdefghij";

// A bucket on this computer that speaks as much S3 as the server asks of one: an object put and
// one read, each refused (403) unless it's signed with the key above, as the request itself says
async function bucket({ name = "thornhold-sets" } = {}) {
    const objects = new Map();
    const asked = [];
    let down = false;
    const http = createServer((request, response) => {
        const chunks = [];

        request.on("data", (chunk) => chunks.push(chunk));
        request.on("end", () => {
            const body = Buffer.concat(chunks);
            const { authorization = "", host, ...headers } = request.headers;
            const names = /SignedHeaders=([^,]+)/.exec(authorization)?.[1]?.split(";") ?? [];
            const region = /Credential=[^/]+\/\d{8}\/([^/]+)\//.exec(authorization)?.[1];
            const stamp = String(headers["x-amz-date"] ?? "");
            const when = new Date(`${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 11)}:${stamp.slice(11, 13)}:${stamp.slice(13)}`);
            const want = Number.isNaN(when.getTime())
                ? null
                : signed({ method: request.method, host, path: request.url, body, headers: Object.fromEntries(names.filter((one) => !["host", "x-amz-date", "x-amz-content-sha256"].includes(one)).map((one) => [one, headers[one]])), region, keyId: KEY_ID, secret: SECRET, when }).authorization;

            asked.push({ method: request.method, url: request.url, bytes: body.length });

            if (down) {
                response.writeHead(503).end("<Error><Code>SlowDown</Code></Error>");
            } else if (authorization !== want || !request.url.startsWith(`/${name}/`)) {
                response.writeHead(403).end("<Error><Code>SignatureDoesNotMatch</Code></Error>");
            } else if (request.method === "PUT") {
                objects.set(request.url, body);
                response.writeHead(200).end();
            } else if (request.method === "GET" && objects.has(request.url)) {
                response.writeHead(200).end(objects.get(request.url));
            } else {
                response.writeHead(404).end("<Error><Code>NoSuchKey</Code></Error>");
            }
        });
    });

    await new Promise((resolve) => http.listen(0, "127.0.0.1", resolve));

    return {
        url: `http://127.0.0.1:${http.address().port}/${name}`,
        objects,
        asked,
        names: () => [...objects.keys()].map((key) => key.slice(name.length + 2)).sort(),
        down: (now = true) => {
            down = now;
        },
        close: () => new Promise((resolve) => http.close(resolve)),
    };
}

describe("a bucket's requests, signed (server/net/s3.js)", () => {
    // Amazon's own two worked examples (Signature Version 4, "Examples: signature calculations
    // in the Authorization header"): their key, their date, and the signatures they come to
    const theirs = { region: "us-east-1", keyId: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", when: new Date("2013-05-24T00:00:00Z"), host: "examplebucket.s3.amazonaws.com" };

    it("signs a GET and a PUT as Amazon's worked examples come out", () => {
        const got = signed({ ...theirs, method: "GET", path: "/test.txt", headers: { range: "bytes=0-9" } });

        assert.equal(got.authorization, "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request,SignedHeaders=host;range;x-amz-content-sha256;x-amz-date,Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41");
        assert.equal(got["x-amz-date"], "20130524T000000Z");
        assert.equal(got["x-amz-content-sha256"], "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");

        const put = signed({ ...theirs, method: "PUT", path: pathOf("", "test$file.text"), body: Buffer.from("Welcome to Amazon S3."), headers: { date: "Fri, 24 May 2013 00:00:00 GMT", "x-amz-storage-class": "REDUCED_REDUNDANCY" } });

        assert.match(put.authorization, /Signature=98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd$/);
    });

    it("reads a bucket's address: its endpoint and then its name, https, no key in it; its region from its host, or auto", () => {
        assert.deepEqual(bucketOf(" https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/thornhold/ "), { ok: true, url: "https://0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com/thornhold", host: "0123456789abcdef0123456789abcdef.r2.cloudflarestorage.com", path: "/thornhold", region: "auto" });
        assert.equal(bucketOf("https://s3.us-west-004.backblazeb2.com/thornhold/sets").region, "us-west-004");
        assert.equal(bucketOf("https://s3.eu-west-2.amazonaws.com/thornhold").region, "eu-west-2");
        assert.equal(bucketOf("http://127.0.0.1:9000/thornhold").ok, true);

        for (const bad of ["", "thornhold", "http://example.com/thornhold", "https://example.com", "https://example.com/", "https://key:secret@example.com/thornhold", "https://example.com/thornhold?x=1", "https://example.com/a/b/c/d/e", "ftp://example.com/thornhold"]) {
            assert.equal(bucketOf(bad).ok, false, bad);
        }

        assert.equal(pathOf("/thornhold/sets", "hourly-03.pgos"), "/thornhold/sets/hourly-03.pgos");
        assert.throws(() => new Bucket({ url: "nowhere", keyId: KEY_ID, secret: SECRET }), BucketError);
    });

    it("puts an object and reads it back; nothing by a name is null; a wrong key is refused, saying so and never the key", async () => {
        const far = await bucket();

        try {
            const ours = new Bucket({ url: far.url, keyId: KEY_ID, secret: SECRET });

            await ours.put("hourly-03.pgos", Buffer.from("sealed bytes"));
            assert.equal((await ours.get("hourly-03.pgos")).toString(), "sealed bytes");
            assert.equal(await ours.get("hourly-04.pgos"), null);

            const wrong = new Bucket({ url: far.url, keyId: KEY_ID, secret: "notTheSecret/AtAll+0123456789abcdef" });
            const refused = await wrong.put("hourly-05.pgos", Buffer.from("x")).catch((error) => error);

            assert.ok(refused instanceof BucketError);
            assert.equal(refused.status, 403);
            assert.match(refused.message, /^The bucket answered 403 \(SignatureDoesNotMatch\): its key isn't right/);
            assert.ok(!refused.message.includes("notTheSecret"));
            assert.deepEqual(far.names(), ["hourly-03.pgos"]);

            const gone = await new Bucket({ url: "http://127.0.0.1:1/thornhold", keyId: KEY_ID, secret: SECRET }).put("x", Buffer.from("x")).catch((error) => error);

            assert.match(gone.message, /^The bucket couldn't be reached/);
        } finally {
            await far.close();
        }
    });
});

describe("a set sealed and opened (server/offsite.js)", () => {
    it("seals with a recovery key and opens with it alone: another key, a changed set and what isn't a set are each refused, saying which", () => {
        const key = newRecoveryKey();
        const plain = packSet([{ name: "archive", bytes: Buffer.from("the archive's bytes") }, { name: "database", bytes: Buffer.from([0, 1, 2, 255]) }], { made: new Date("2026-12-05T03:00:00Z") });
        const sealed = sealSet(plain, key);

        assert.match(key, /^[A-Za-z0-9_-]{43}$/);
        assert.ok(!sealed.includes(Buffer.from("the archive's bytes")), "(nothing of it readable)");
        assert.notDeepEqual(sealSet(plain, key), sealed, "(a new nonce each time)");

        const { made, parts } = unpackSet(openSet(sealed, key));

        assert.equal(made, "2026-12-05T03:00:00.000Z");
        assert.deepEqual([...parts.keys()], ["archive", "database"]);
        assert.equal(parts.get("archive").toString(), "the archive's bytes");
        assert.deepEqual([...parts.get("database")], [0, 1, 2, 255]);

        assert.throws(() => openSet(sealed, newRecoveryKey()), /the recovery key isn't the one it was sealed with, or the set's been changed/);

        const changed = Buffer.from(sealed);

        changed[30] ^= 1;
        assert.throws(() => openSet(changed, key), /or the set's been changed since/);
        assert.throws(() => openSet(Buffer.from("not a set at all, whatever its length is"), key), /isn't one of this server's off-site sets/);
        assert.throws(() => openSet(sealed, "short"), /That isn't a recovery key/);
        assert.throws(() => unpackSet(Buffer.from("\0\0\0\u0002{}")), /isn't in a form this server reads/);
    });

    it("names a set by its hour and its weekday, by UTC", () => {
        assert.deepEqual(setNames(new Date("2026-12-05T03:20:00Z")), { hourly: "hourly-03", daily: "daily-6" });
        assert.deepEqual(setNames(new Date("2026-12-06T23:59:00Z")), { hourly: "hourly-23", daily: "daily-0" });
    });

    it("takes a whole copy of the database with the archive, where the server keeps one", { skip: !sqliteAvailable() }, async () => {
        const root = await mkdtemp(path.join(os.tmpdir(), "pellagos-offsite-db-"));

        try {
            const file = path.join(root, DATABASE_FILE);

            databaseAt(file).db.exec("CREATE TABLE IF NOT EXISTS offsite_test (said TEXT); INSERT INTO offsite_test VALUES ('kept')");
            await writeFile(path.join(root, "VERSION"), "1\n");

            const { parts } = await setOf(root, { database: file });
            const fetched = unpackSet(packSet(parts));

            assert.deepEqual([...fetched.parts.keys()], ["archive", "database"]);

            const { gunzipSync } = await import("node:zlib");
            const copy = path.join(root, "copy.db");

            await writeFile(copy, gunzipSync(fetched.parts.get("database")));
            assert.deepEqual(databaseAt(copy).db.prepare("SELECT said FROM offsite_test").all().map((row) => row.said), ["kept"]);
            assert.deepEqual((await setOf(root, { database: null })).parts.map((part) => part.name), ["archive"]);
        } finally {
            closeDatabases();
            await rm(root, { recursive: true, force: true });
        }
    });
});

describe("the off-site set, kept up (server/offsite.js Offsite)", () => {
    let root;
    let far;
    let tokens;
    const time = { now: Date.parse("2026-12-05T03:20:00Z") };
    const said = [];
    let saves = 0;
    const made = () =>
        new Offsite({
            root,
            tokens,
            clock: () => new Date(time.now),
            journal: async (text) => void said.push(text),
            save: async () => void saves++,
        });

    before(async () => {
        root = await mkdtemp(path.join(os.tmpdir(), "pellagos-offsite-"));
        far = await bucket();
        tokens = new TokenFile(path.join(root, "certificates", "tokens.json"));
        await writeFile(path.join(root, "VERSION"), "1\n");
        await writeFile(path.join(root, "server.json"), JSON.stringify({ configVersion: 1, name: "Thornhold" }));
    });

    after(async () => {
        await far.close();
        await rm(root, { recursive: true, force: true });
    });

    it("is off till a bucket's set: nothing's due, nothing's asked of anyone, and a set can't be sent", async () => {
        const offsite = made();

        assert.deepEqual(await offsite.state(), { set: false, url: null, keyId: null, region: null, where: tokens.where, secret: false, recovery: false, since: null, last: null, failed: null, going: null, next: null });
        await offsite.due();
        assert.deepEqual(far.asked, []);
        await assert.rejects(offsite.run(), /No bucket's set/);
    });

    it("refuses a bucket that can't be kept, saying why", async () => {
        const offsite = made();

        await assert.rejects(offsite.use({ url: "http://example.com/thornhold", keyId: KEY_ID, secret: SECRET }), /starts https/);
        await assert.rejects(offsite.use({ url: far.url, keyId: "no", secret: SECRET }), /The key's id/);
        await assert.rejects(offsite.use({ url: far.url, keyId: KEY_ID }), /secret key is needed/);
        await assert.rejects(offsite.use({ url: far.url, keyId: KEY_ID, secret: SECRET, region: "Not A Region" }), /A region is/);
        await assert.rejects(offsite.use({ url: far.url, keyId: KEY_ID, secret: "has spaces in" }), /doesn't look like a token/);
        assert.equal((await made().state()).set, false);
    });

    let recovery;

    it("keeps the bucket's secret and a recovery key in the token store alone, the recovery key told the once it's made", async () => {
        const offsite = made();
        const set = await offsite.use({ url: `${far.url}/`, keyId: KEY_ID, secret: SECRET });

        recovery = set.recoveryKey;
        assert.match(recovery, /^[A-Za-z0-9_-]{43}$/);
        assert.deepEqual([set.set, set.url, set.keyId, set.region, set.secret, set.recovery, set.since], [true, far.url, KEY_ID, "auto", true, true, "2026-12-05T03:20:00.000Z"]);
        assert.equal(await tokens.get(OFFSITE.tokens.secret), SECRET);
        assert.equal(await tokens.get(OFFSITE.tokens.recovery), recovery);

        const kept = await readFile(path.join(root, OFFSITE.file), "utf8");

        assert.ok(!kept.includes(SECRET) && !kept.includes(recovery), "(neither with its settings)");
        assert.ok(!JSON.stringify(await made().state()).includes(recovery));

        // (Set again, the secret left out: the one kept stays, and no new recovery key)
        const again = await made().use({ url: far.url, keyId: KEY_ID, region: "auto" });

        assert.equal(again.recoveryKey, undefined);
        assert.equal(again.set, true);
    });

    it("saves every going world, then puts the set under its hour, the day's first under its weekday too, and a note of the newest last", async () => {
        const offsite = made();

        await offsite.due();

        assert.equal(saves, 1);
        assert.deepEqual(far.asked.map((one) => `${one.method} ${one.url.split("/").at(-1)}`), ["PUT hourly-03.pgos", "PUT daily-6.pgos", "PUT latest.json"]);

        const sealed = far.objects.get("/thornhold-sets/hourly-03.pgos");
        const latest = JSON.parse(far.objects.get("/thornhold-sets/latest.json").toString());

        assert.deepEqual([latest.format, latest.name, latest.made, latest.bytes], [OFFSITE.format, "hourly-03", "2026-12-05T03:20:00.000Z", sealed.length]);
        assert.ok(!sealed.includes(Buffer.from("Thornhold")) && !sealed.includes(Buffer.from("server.json")), "(sealed: nothing of it readable)");
        assert.ok(far.objects.get("/thornhold-sets/daily-6.pgos").equals(sealed));

        const state = await offsite.state();

        assert.deepEqual([state.last.at, state.last.name, state.last.bytes, state.last.worlds, state.last.database, state.failed, state.next], ["2026-12-05T03:20:00.000Z", "hourly-03", sealed.length, 0, false, null, "2026-12-05T04:20:00.000Z"]);
        assert.deepEqual(said, ["The off-site set was sent for the first time: 0 worlds, 1 KB, sealed."]);

        // (What's in it: the server's files, and never the token store)
        const { parts } = unpackSet(openSet(sealed, recovery));
        const { readArchive } = await import("../server/storage/archive.js");
        const files = [...readArchive(parts.get("archive")).files.keys()].sort();

        assert.deepEqual(files, ["VERSION", "offsite.json", "server.json"]);
    });

    it("sends the next an hour on, and not before; the same day's has no second daily; one asked for is told of", async () => {
        const offsite = made();

        far.asked.length = 0;
        time.now += 59 * 60000;
        await offsite.due();
        assert.deepEqual(far.asked, []);

        time.now += 60000;
        await offsite.due();
        assert.deepEqual(far.asked.map((one) => `${one.method} ${one.url.split("/").at(-1)}`), ["PUT hourly-04.pgos", "PUT latest.json"]);

        said.length = 0;
        await offsite.run({ by: "the server's admin" });
        await assert.rejects(offsite.run(), /being made and sent already/);
        assert.equal((await offsite.state()).going.by, "the server's admin");
        await offsite.done;
        assert.deepEqual(said, ["The off-site set was sent, as the server's admin asked: 0 worlds, 1 KB, sealed."]);
        assert.deepEqual(far.names(), ["daily-6.pgos", "hourly-03.pgos", "hourly-04.pgos", "latest.json"]);
    });

    it("keeps why a set couldn't be sent, tells its journal the once, tries again at the next look, and an alert tells of six hours with none", async () => {
        const offsite = made();
        const alerts = new Alerts({ tokens: { get: async () => null }, read: async () => ({ worlds: [], disk: null, certificate: null, nanny: null, offsite: await offsite.state() }), clock: () => time.now });
        const stale = async () => [...alerts.conditions(await alerts.read(), time.now).values()].filter((one) => one.rule === "offsite-stale");

        said.length = 0;
        far.down();
        time.now += HOUR;
        await offsite.due();
        time.now += 10 * 60000;
        await offsite.due();

        const failed = (await offsite.state()).failed;

        assert.equal(failed.why, "The bucket answered 503 (SlowDown).");
        assert.deepEqual(said, ["The off-site set couldn't be sent: The bucket answered 503 (SlowDown)."]);
        assert.equal((await offsite.state()).last.name, "hourly-04", "(the last sent stays)");
        assert.deepEqual(await stale(), []);

        time.now += 5 * HOUR;
        await offsite.due();

        const [alert] = await stale();

        assert.equal(ALERT_RULES["offsite-stale"], "The off-site backups have stopped");
        assert.match(alert.text, /^No off-site set has been sent in more than 6 hours: The bucket answered 503 \(SlowDown\)\. If this computer were lost now/);

        far.down(false);
        await offsite.due();
        assert.equal((await offsite.state()).failed, null);
        assert.deepEqual(await stale(), []);
    });

    it("makes a new recovery key when asked, and lets the bucket go: its secret with it, nothing sent after", async () => {
        const offsite = made();
        const renewed = await offsite.use({ recovery: "new" });

        assert.match(renewed.recoveryKey, /^[A-Za-z0-9_-]{43}$/);
        assert.notEqual(renewed.recoveryKey, recovery);
        assert.equal(await tokens.get(OFFSITE.tokens.recovery), renewed.recoveryKey);

        const off = await offsite.use({ url: "" });

        assert.deepEqual([off.set, off.url, off.secret, off.next], [false, null, false, null]);
        assert.equal(await tokens.get(OFFSITE.tokens.secret), null);
        far.asked.length = 0;
        time.now += 2 * HOUR;
        await made().due();
        assert.deepEqual(far.asked, []);
    });
});

describe("a server's off-site set, sent and brought back (world-server.js, api.js, serve.js --restore-from)", () => {
    let root;
    let fresh;
    let far;
    let server;
    let recovery;
    const time = { now: Date.parse("2026-12-05T09:05:00Z") };
    const admin = async (method, route, body = null) => {
        const response = await fetch(`http://127.0.0.1:${server.port}/api/v1${route}`, { method, headers: { Authorization: `Key ${server.adminKey}`, "X-Pellagos": "manage", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });

        return { status: response.status, json: await response.json() };
    };
    // (Not spawnSync: the bucket it asks is in this process, which must go on answering)
    const restore = (args, env = {}) =>
        new Promise((resolve) => {
            execFile(process.execPath, [WORLD, "--data", fresh, ...args], { encoding: "utf8", env: { ...process.env, [OFFSITE_ENV.keyId]: "", [OFFSITE_ENV.secret]: "", [OFFSITE_ENV.recovery]: "", [OFFSITE_ENV.region]: "", ...env } }, (error, stdout, stderr) => resolve({ status: error ? (error.code ?? 1) : 0, stdout, stderr }));
        });

    before(async () => {
        root = await mkdtemp(path.join(os.tmpdir(), "pellagos-offsite-server-"));
        fresh = await mkdtemp(path.join(os.tmpdir(), "pellagos-offsite-fresh-"));
        far = await bucket();
        server = await WorldServer.open(root, { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false, offsite: { clock: () => new Date(time.now) } });
        await server.listen({ port: 0, host: "127.0.0.1" });
    });

    after(async () => {
        await server.close();
        await far.close();
        await rm(root, { recursive: true, force: true });
        await rm(fresh, { recursive: true, force: true });
    });

    it("is set by the admin alone, who's told the recovery key once; a set sent by hand holds the server's worlds, sealed", async () => {
        assert.ok((await fetch(`http://127.0.0.1:${server.port}/api/v1/server/offsite`)).status >= 400);
        assert.equal((await admin("GET", "/server/offsite")).json.set, false);
        assert.equal((await admin("POST", "/server/offsite/run", {})).status, 409);
        assert.equal((await admin("POST", "/server/offsite", { url: "https://example.com", keyId: KEY_ID, secret: SECRET })).status, 400);

        await server.settings.change({ name: "Thornhold" });

        // (A world going, never saved yet: the set saves it first)
        const world = await server.createWorld({ name: "Thornwick", seed: 21, race: "human" });

        await server.manage.start(world.world);

        const set = await admin("POST", "/server/offsite", { url: far.url, keyId: KEY_ID, secret: SECRET });

        recovery = set.json.recoveryKey;
        assert.deepEqual([set.status, set.json.set, set.json.url], [200, true, far.url]);
        assert.match(recovery, /^[A-Za-z0-9_-]{43}$/);
        assert.ok(!JSON.stringify((await admin("GET", "/server/offsite")).json).includes(recovery));
        assert.ok(!JSON.stringify(set.json).includes(SECRET));

        const journal = await readFile(path.join(root, "journal.log"), "utf8");

        assert.match(journal, /The off-site set was changed by .*: its bucket http:\/\/127\.0\.0\.1:\d+\/thornhold-sets, a new recovery key made\./);
        assert.ok(!journal.includes(recovery) && !journal.includes(SECRET), "(never in its journal)");

        assert.equal((await admin("POST", "/server/offsite/run", {})).status, 200);
        await server.offsite.done;

        const state = (await admin("GET", "/server/offsite")).json;

        assert.deepEqual([state.last.name, state.last.worlds, state.failed], ["hourly-09", 1, null]);
        assert.deepEqual(far.names(), ["daily-6.pgos", "hourly-09.pgos", "latest.json"]);
        assert.ok(!far.objects.get("/thornhold-sets/hourly-09.pgos").includes(Buffer.from("Thornwick")));
    });

    it("leaves a world's older saves out of a set, and the token store", async () => {
        const fetched = await fetchSet({ url: far.url, keyId: KEY_ID, secret: SECRET, recovery });
        const files = [...fetched.archive.files.keys()];

        assert.equal(fetched.name, "hourly-09");
        assert.ok(files.some((file) => /^worlds\/[^/]+\/state\/now\.json\.gz$/.test(file)));
        assert.ok(files.some((file) => /^worlds\/[^/]+\/world\.json$/.test(file)));
        assert.ok(files.includes("server.json") && files.includes("secrets.json"));
        assert.ok(!files.some((file) => /auto-\d\.json\.gz$/.test(file) || file.includes("tokens.json") || file.startsWith("backups/")));
    });

    it("isn't brought back without the keys, from the wrong bucket, or with another recovery key; each says why, and nothing's staged", async () => {
        const none = await restore(["--restore-from", far.url]);

        assert.equal(none.status, 1);
        assert.match(none.stderr, /reads the bucket's key and the recovery key from the environment, never the command line\. Set PELLAGOS_OFFSITE_KEY_ID, PELLAGOS_OFFSITE_SECRET, PELLAGOS_OFFSITE_RECOVERY/);

        const keys = { [OFFSITE_ENV.keyId]: KEY_ID, [OFFSITE_ENV.secret]: SECRET };
        const wrong = await restore(["--restore-from", far.url], { ...keys, [OFFSITE_ENV.recovery]: newRecoveryKey() });

        assert.equal(wrong.status, 1);
        assert.match(wrong.stderr, /^Error: The set couldn't be opened: the recovery key isn't the one it was sealed with/);

        const elsewhere = await restore(["--restore-from", `${far.url}/elsewhere`], { ...keys, [OFFSITE_ENV.recovery]: recovery });

        assert.match(elsewhere.stderr, /has no off-site set of this server's \(no latest\.json\)/);
        assert.match((await restore(["--restore-from", far.url, "--set", "hourly-10"], { ...keys, [OFFSITE_ENV.recovery]: recovery })).stderr, /has no set called hourly-10/);
        assert.match((await restore(["--restore-from", far.url, "--set", "yesterday"], { ...keys, [OFFSITE_ENV.recovery]: recovery })).stderr, /A set's named by its hour or its day/);
        assert.match((await restore(["--restore-from", far.url], { ...keys, [OFFSITE_ENV.secret]: "notTheSecret/AtAll+0123456789abcdef", [OFFSITE_ENV.recovery]: recovery })).stderr, /The bucket answered 403/);
        assert.deepEqual(await readdir(fresh), []);
    });

    it("is brought back on another computer by --restore-from: the newest set staged, and the server that next opens there has the world and the server's name", async () => {
        const done = await restore(["--restore-from", far.url], { [OFFSITE_ENV.keyId]: KEY_ID, [OFFSITE_ENV.secret]: SECRET, [OFFSITE_ENV.recovery]: recovery });

        assert.equal(done.status, 0, done.stderr);
        assert.match(done.stdout, /^The off-site set hourly-09 \(1 worlds, made 2026-12-05T09:05:00\.000Z by Pellagos server /);
        assert.ok(!done.stdout.includes(recovery) && !done.stdout.includes(SECRET));

        const back = await WorldServer.open(fresh, { cost: CHEAP, awake: () => ({ stop() {} }), router: false, funnel: false });

        try {
            assert.equal(back.settings.get("name"), "Thornhold");
            assert.deepEqual([...back.worlds.values()].map((world) => world.meta.name), ["Thornwick"]);
            assert.equal(back.identity.id, server.identity.id, "(the same server, to those who knew it)");

            // (Its bucket's address came with it; its keys didn't, so nothing's sent till they're set again)
            const state = await back.offsite.state();

            assert.deepEqual([state.url, state.set, state.secret], [far.url, false, false]);
        } finally {
            await back.close();
        }

        // (And where there are worlds already it's refused, but with --replace)
        const again = await restore(["--restore-from", far.url], { [OFFSITE_ENV.keyId]: KEY_ID, [OFFSITE_ENV.secret]: SECRET, [OFFSITE_ENV.recovery]: recovery });

        assert.equal(again.status, 1);
        assert.match(again.stderr, /has worlds of its own \(1\)/);
    });

    it("keeps a set's copy of the database beside the backups, not in place", async () => {
        const folder = await mkdtemp(path.join(os.tmpdir(), "pellagos-offsite-stage-"));

        try {
            const fetched = await fetchSet({ url: far.url, keyId: KEY_ID, secret: SECRET, recovery });
            const kept = await stageSet(folder, { ...fetched, database: Buffer.from("SQLite format 3\0") }, { when: new Date("2026-12-05T10:00:00Z") });

            assert.equal(kept, path.join(folder, "backups", "server", "2026-12-05T10-00-00Z-offsite", DATABASE_FILE));
            assert.equal((await readFile(kept)).toString(), "SQLite format 3\0");
            assert.equal(await stageSet(folder, fetched), null);
        } finally {
            await rm(folder, { recursive: true, force: true });
        }
    });
});
