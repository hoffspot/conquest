// The Linux installer (scripts/install-linux.sh; docs/SERVER.md, "On Linux"), run here with
// stand-ins for what only root on a computer with systemd has (uname, id, systemctl, useradd,
// userdel, chown, runuser), each noting how it was asked: the newest server release found in
// GitHub's answer as the updater finds it, its archive checked against GitHub's SHA-256 (and
// against the project's signature once there's a key), Node checked against the SHA-256 kept in
// the script, the server checked before it's put in place of the one there, a running one stopped
// first; its service's unit, shut in and given time to save; and taken away again, every world
// saved to an archive first if so asked (nothing taken away if the archive can't be made), or the
// server alone with --keep-data. On Linux with systemd, the Linux workflow runs it for real.
import { SERVER_TEST_SCRIPTS } from "../server/servertests.js";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { access, chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { NODE, packageJson, REPOSITORY } from "../scripts/build-mac-app.js";
import { releasesOf } from "../scripts/linux-releases.js";
import { archiveName, latestRelease, readReleaseKey, RELEASES, signatureName } from "../server/update/releases.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(root, "scripts/install-linux.sh");
const TEXT = readFileSync(SCRIPT, "utf8");
const made = [];

after(async () => {
    await Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true })));
});

const exists = (file) => access(file).then(() => true, () => false);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
// What the script keeps under a name: NAME="value"
const kept = (name, text = TEXT) => new RegExp(`^${name}="([^"]*)"$`, "m").exec(text)?.[1];

// What only root on a computer with systemd has, as far as the installer asks; each notes its
// arguments in calls.log
const TOOLS = {
    uname: `say(args[0] === "-m" ? (process.env.STUB_MACHINE ?? "x86_64") : (process.env.STUB_SYSTEM ?? "Linux"));`,
    // (Root, unless told otherwise; the user pellagos there once useradd has made it)
    id: `
        if (args[0] === "-u") { say(process.env.STUB_UID ?? "0"); process.exit(0); }
        process.exit(fs.existsSync(path.join(stub, "user")) ? 0 : 1);`,
    useradd: `fs.writeFileSync(path.join(stub, "user"), args.join(" "));`,
    userdel: `fs.rmSync(path.join(stub, "user"), { force: true });`,
    chown: ``,
    // (The service running while the file "active" is there: started by enable --now and start,
    // unless it won't; stopped by stop, unless it's stuck)
    systemctl: `
        const active = path.join(stub, "active");
        if (args[0] === "--version") { process.exit(process.env.STUB_NO_SYSTEMD ? 1 : 0); }
        if (args[0] === "is-active") { process.exit(fs.existsSync(active) ? 0 : 3); }
        if (args[0] === "stop") { if (process.env.STUB_STUCK) { process.exit(1); } fs.rmSync(active, { force: true }); }
        if ((args[0] === "enable" && args.includes("--now")) || args[0] === "start") { if (process.env.STUB_WONT_START) { process.exit(1); } fs.writeFileSync(active, ""); }`,
    // (As its user: what follows "--" run as it is)
    runuser: `process.exit(child.spawnSync(args[args.indexOf("--") + 1], args.slice(args.indexOf("--") + 2), { stdio: "inherit" }).status ?? 1);`,
    logname: `say("ada");`,
    hostname: `say("box.example.net");`,
    // (Waits noted, not waited)
    sleep: ``,
    // (A file's or the releases' answer by the real curl; the server's health answered while the service is "active", unless it's silent)
    curl: `
        const url = args.find((one) => /^(https?|file):\\/\\//.test(one));
        if (url.startsWith("http://127.0.0.1:")) { process.exit(fs.existsSync(path.join(stub, "active")) && !process.env.STUB_SILENT ? 0 : 7); }
        process.exit(child.spawnSync(process.env.REAL_CURL, args, { stdio: "inherit" }).status ?? 1);`,
};

const stubOf = (name, body) => `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path"), child = require("node:child_process");
const args = process.argv.slice(2), stub = process.env.STUB_DIR;
const say = (text) => process.stdout.write(text + "\\n");
fs.appendFileSync(path.join(stub, "calls.log"), JSON.stringify([${JSON.stringify(name)}, ...args]) + "\\n");
${body}
`;

// A server's archive as scripts/build-mac-app.js sourceArchive makes it: a folder named for it,
// with server/, client/ and package.json. Its server/world.js makes the archive --archive asks
// for, of the worlds in its data folder (unless STUB_ARCHIVE_FAILS: a file left half made)
async function serverArchive(work, { version = "9.9.9", name = null, broken = false, file = archiveName(version) } = {}) {
    const staging = path.join(work, `staging-${file}`);
    const folder = path.join(staging, `pellagos-server-${version}`);

    await mkdir(path.join(folder, "server"), { recursive: true });
    await mkdir(path.join(folder, "client"), { recursive: true });
    // (Its package.json as a release's is: scripts/build-mac-app.js packageJson; or another's, if named)
    await writeFile(path.join(folder, "package.json"), name ? JSON.stringify({ ...JSON.parse(packageJson({ version })), name }) : packageJson({ version }));
    await writeFile(path.join(folder, "client/index.html"), "the game");
    await writeFile(path.join(folder, "server/serve.js"), "// the server\n");

    if (!broken) {
        await writeFile(
            path.join(folder, "server/world.js"),
            `import fs from "node:fs";
import path from "node:path";
const args = process.argv.slice(2);
const file = args[args.indexOf("--archive") + 1], data = args[args.indexOf("--data") + 1];
if (process.env.STUB_ARCHIVE_FAILS) { fs.writeFileSync(file, "half"); process.exit(1); }
fs.writeFileSync(file, "every world: " + fs.readdirSync(path.join(data, "worlds")).join(", "));
`,
        );
    }

    const out = path.join(work, file);

    execFileSync("tar", ["-czf", out, "-C", staging, `pellagos-server-${version}`]);

    return out;
}

// A computer to install on: its folders, the stand-ins on its PATH, a Node archive as nodejs.org
// has one (this Node, behind a script), and a copy of the installer that keeps that archive's
// SHA-256 (and `key`, the project's public key, if it's to have one)
async function computer({ key = null } = {}) {
    const work = await mkdtemp(path.join(os.tmpdir(), "pellagos-linux-"));
    const [stub, bin] = [path.join(work, "stub"), path.join(work, "bin")];
    const version = kept("NODE_VERSION");

    made.push(work);
    await mkdir(stub, { recursive: true });
    await mkdir(bin, { recursive: true });

    for (const [name, body] of Object.entries(TOOLS)) {
        await writeFile(path.join(bin, name), stubOf(name, body));
        await chmod(path.join(bin, name), 0o755);
    }

    const node = path.join(work, "node-made", "node");

    await mkdir(path.join(node, "bin"), { recursive: true });
    await writeFile(path.join(node, "bin/node"), `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} "$@"\n`);
    await chmod(path.join(node, "bin/node"), 0o755);

    const dist = path.join(work, "dist", `v${version}`);

    await mkdir(dist, { recursive: true });

    for (const arch of ["x64", "arm64"]) {
        execFileSync("tar", ["-czf", path.join(dist, `node-v${version}-linux-${arch}.tar.gz`), "-C", path.dirname(node), "node"]);
    }

    const sums = Object.fromEntries(await Promise.all(["x64", "arm64"].map(async (arch) => [arch, sha256(await readFile(path.join(dist, `node-v${version}-linux-${arch}.tar.gz`)))])));
    const script = path.join(work, "install-linux.sh");
    const text = TEXT.replace(/^NODE_SHA256_X64="[0-9a-f]{64}"$/m, `NODE_SHA256_X64="${sums.x64}"`).replace(/^NODE_SHA256_ARM64="[0-9a-f]{64}"$/m, `NODE_SHA256_ARM64="${sums.arm64}"`).replace(/^RELEASE_KEY=""$/m, `RELEASE_KEY="${(key ?? "").trim().replace(/\n/g, "\\n")}"`);

    assert.notEqual(text, TEXT, "(the copy keeps the stand-in Node's SHA-256)");
    await writeFile(script, text);
    await chmod(script, 0o755);

    const at = { work, stub, prefix: path.join(work, "opt/pellagos-server"), data: path.join(work, "var/lib/pellagos-server"), units: path.join(work, "etc/systemd/system"), home: path.join(work, "root") };
    const unit = path.join(at.units, "pellagos-server.service");

    await mkdir(at.home, { recursive: true });

    return {
        ...at,
        unit,
        // The installer run with `args` (and `env` over the stand-ins'): { status, out, err }
        run(args = [], { env = {}, releases = null, use = script } = {}) {
            const result = spawnSync("bash", [use, ...args], {
                encoding: "utf8",
                env: {
                    PATH: `${bin}:${process.env.PATH}`,
                    HOME: at.home,
                    TMPDIR: work,
                    STUB_DIR: stub,
                    REAL_CURL: execFileSync("bash", ["-c", "command -v curl"], { encoding: "utf8" }).trim(),
                    PELLAGOS_PREFIX: at.prefix,
                    PELLAGOS_DATA: at.data,
                    PELLAGOS_UNITS: at.units,
                    PELLAGOS_NODE_DIST: `file://${path.join(work, "dist")}`,
                    PELLAGOS_TTY: path.join(work, "no-terminal"),
                    PELLAGOS_PATIENCE: "2",
                    ...(releases ? { PELLAGOS_RELEASES: `file://${releases}` } : {}),
                    ...env,
                },
            });

            return { status: result.status, out: result.stdout, err: result.stderr };
        },
        async calls() {
            return (await readFile(path.join(stub, "calls.log"), "utf8").catch(() => "")).trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
        },
        // GitHub's answer about the releases: each { version, file, digest (false: none said; a string: that), signature, draft, prerelease }
        async releases(list) {
            const file = path.join(work, `releases-${list.length}-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
            const answer = await Promise.all(
                list.map(async ({ version, file: archive, digest = true, signature = null, draft = false, prerelease = false, tag = `server-v${version}` }) => ({
                    tag_name: tag,
                    draft,
                    prerelease,
                    assets: [
                        { name: archiveName(version), browser_download_url: `file://${archive}`, ...(digest === false ? {} : { digest: digest === true ? `sha256:${sha256(await readFile(archive))}` : digest }) },
                        ...(signature ? [{ name: signatureName(version), browser_download_url: `file://${signature}` }] : []),
                    ],
                })),
            );

            await writeFile(file, JSON.stringify(answer));

            return { file, answer };
        },
        versionThere: async () => JSON.parse(await readFile(path.join(at.prefix, "app/package.json"), "utf8")).version,
    };
}

describe("what goes with it: the workflow's releases and the image", () => {
    it("lists archives as GitHub lists a release's files, for the installer and the updater to check them against (scripts/linux-releases.js)", async () => {
        const work = await mkdtemp(path.join(os.tmpdir(), "pellagos-linux-"));

        made.push(work);

        const [first, second] = [await serverArchive(work, { version: "2.0.100" }), await serverArchive(work, { version: "2.0.101" })];
        const answer = await releasesOf(work, "http://127.0.0.1:8490", ["2.0.100", "2.0.101"]);
        const picked = latestRelease(answer);

        assert.deepEqual([picked.version, picked.archive, picked.sha256, picked.signature], ["2.0.101", "http://127.0.0.1:8490/pellagos-server-2.0.101.tar.gz", sha256(await readFile(second)), null]);
        assert.equal(answer[0].assets[0].digest, `sha256:${sha256(await readFile(first))}`);
    });

    it("builds an image of the server on the same Node, run as its own user, with what a release's archive holds and nothing from npm (Dockerfile)", () => {
        const image = readFileSync(path.join(root, "Dockerfile"), "utf8");
        const ignored = readFileSync(path.join(root, ".dockerignore"), "utf8").split("\n");

        assert.match(image, new RegExp(`^FROM node:${NODE.version.split(".")[0]}-`, "m"));
        assert.match(image, /^USER node$/m);
        assert.match(image, /^STOPSIGNAL SIGTERM$/m);
        assert.match(image, /^ENTRYPOINT \["node", "server\/world\.js", "--port", "8480", "--data", "\/data"\]$/m);
        assert.ok(!/npm (ci|install)/.test(image));

        // (What scripts/build-mac-app.js copyServer puts in a release's archive)
        for (const part of ["package.json", "LICENSE", "server", "client", ...SERVER_TEST_SCRIPTS.map((script) => `scripts/${script}`)]) {
            assert.ok(image.includes(part) && ignored.includes(`!${part}`), part);
        }

        assert.equal(ignored.find((line) => line && !line.startsWith("#")), "*", "(everything else left out of the image)");
    });
});

describe("the Linux installer (scripts/install-linux.sh)", () => {
    it("keeps what the rest of the project keeps: the repository, the releases, the Node inside the Mac app, and no release key till there is one", () => {
        assert.equal(kept("REPOSITORY"), REPOSITORY);
        assert.ok(TEXT.includes('RELEASES="${PELLAGOS_RELEASES:-https://api.github.com/repos/$REPOSITORY/releases?per_page=30}"'));
        assert.equal(RELEASES, `https://api.github.com/repos/${REPOSITORY}/releases?per_page=30`);
        assert.equal(kept("NODE_VERSION"), NODE.version, "(the Node the Mac app holds)");
        assert.match(kept("NODE_SHA256_X64"), /^[0-9a-f]{64}$/);
        assert.match(kept("NODE_SHA256_ARM64"), /^[0-9a-f]{64}$/);
        assert.notEqual(kept("NODE_SHA256_X64"), kept("NODE_SHA256_ARM64"));
        assert.ok(TEXT.includes('"pellagos-server-" + tag[1] + ".tar.gz"') && archiveName("1.2.3") === "pellagos-server-1.2.3.tar.gz");
        assert.ok(TEXT.includes("/^server-v(\\d+\\.\\d+\\.\\d+)$/"));

        // (Once the project has a key, the installer keeps its public half, on one line)
        const key = readReleaseKey();

        assert.equal(kept("RELEASE_KEY"), key ? key.trim().replace(/\n/g, "\\n") : "");

        // (Piped from curl: nothing runs until the whole script's arrived)
        assert.match(TEXT.trimEnd(), /\nmain "\$@"$/);
        assert.equal(spawnSync("bash", ["-n", SCRIPT]).status, 0);
    });

    it("installs nothing on a computer it isn't for, nor on what it doesn't understand", async () => {
        const box = await computer();
        const file = await serverArchive(box.work);
        const { file: releases } = await box.releases([{ version: "9.9.9", file }]);
        const refused = (args, env) => box.run(args, { env, releases });

        assert.match(refused([], { STUB_SYSTEM: "Darwin" }).err, /this installs the server on Linux\. On a Mac: scripts\/install-mac\.sh/);
        assert.match(refused([], { STUB_NO_SYSTEMD: "1" }).err, /this computer has no systemd/);
        assert.match(refused([], { STUB_UID: "1000" }).err, /run it as root \(sudo\)/);
        assert.match(refused([], { STUB_MACHINE: "riscv64" }).err, /runs on x86-64 and arm64; this computer is riscv64/);
        assert.match(refused(["--frobnicate"]).err, /unknown option: --frobnicate/);
        assert.match(refused(["--version", "newest"]).err, /--version takes a version such as 2\.1\.0/);
        assert.match(refused(["--releases", "file:///etc/passwd"]).err, /--releases takes an http or https URL/);
        assert.match(refused(["--releases", "https://example.com/a b"]).err, /--releases takes a plain URL/);
        assert.match(refused(["--releases", "https://example.com/$(id)"]).err, /--releases takes a plain URL/);
        assert.match(refused(["--archive", path.join(box.work, "nothing.tar.gz")]).err, /there's no archive at/);

        for (const one of [refused([], { STUB_SYSTEM: "Darwin" }), refused(["--frobnicate"])]) {
            assert.equal(one.status, 1);
        }

        assert.equal(await exists(box.prefix), false);
        assert.equal(await exists(box.unit), false);
        assert.deepEqual((await box.calls()).filter(([tool]) => ["useradd", "chown"].includes(tool)), []);
        assert.equal(box.run(["--help"]).status, 0);
        assert.match(box.run(["--help"]).out, /--uninstall[^]*--keep-data[^]*sudo bash/);
    });

    it("installs the newest release: Node and the archive checked, a user and a shut-in service made, started, and the line to reach its page said", async () => {
        const box = await computer();
        const [older, newest, draft] = [await serverArchive(box.work, { version: "2.0.9" }), await serverArchive(box.work, { version: "2.0.10" }), await serverArchive(box.work, { version: "3.0.0" })];
        const { file: releases, answer } = await box.releases([
            { version: "2.0.9", file: older },
            { version: "2.0.10", file: newest },
            { version: "3.0.0", file: draft, draft: true },
            { version: "2.5.0", file: older, tag: "v2.5.0" },
        ]);
        const done = box.run([], { releases });

        assert.equal(done.status, 0, done.err);
        // (The one the server's own updater would pick from the same answer)
        assert.equal(latestRelease(answer).version, "2.0.10");
        assert.match(done.out, /Installed Pellagos Server 2\.0\.10 in /);
        assert.equal(await box.versionThere(), "2.0.10");
        assert.ok(await exists(path.join(box.prefix, "node/bin/node")));
        assert.ok(await exists(path.join(box.prefix, "app/client/index.html")));
        assert.ok(await exists(box.data));
        assert.equal(await exists(path.join(box.prefix, ".before")), false);

        // Its user: no login, no home but its data; its data its own
        const calls = await box.calls();
        const made = calls.filter(([tool]) => tool === "useradd");

        assert.deepEqual(made, [["useradd", "--system", "--user-group", "--home-dir", box.data, "--no-create-home", "--shell", "/usr/sbin/nologin", "pellagos"]]);
        assert.ok(calls.some((call) => call.join(" ") === `chown pellagos:pellagos ${box.data}`));
        assert.ok(calls.some((call) => call.join(" ") === `chown -R root:root ${box.prefix}`));

        // Its unit: run as that user from where it was put, shut in, given time to save every world
        const unit = await readFile(box.unit, "utf8");

        for (const line of [
            "User=pellagos",
            `ExecStart=${box.prefix}/node/bin/node ${box.prefix}/app/server/world.js --port 8480 --admin 8481 --data ${box.data}`,
            "KillSignal=SIGTERM",
            "TimeoutStopSec=180",
            "Restart=on-failure",
            "NoNewPrivileges=yes",
            "ProtectSystem=strict",
            `ReadWritePaths=${box.data}`,
            "ProtectHome=yes",
            "PrivateTmp=yes",
            "PrivateDevices=yes",
            "CapabilityBoundingSet=",
            "RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX AF_NETLINK",
            "SystemCallFilter=@system-service",
            "UMask=0077",
            "WantedBy=multi-user.target",
        ]) {
            assert.ok(unit.split("\n").includes(line), line);
        }

        // (Node's own compiler writes and then runs memory: a unit that forbids it stops Node starting)
        assert.ok(!/MemoryDenyWriteExecute/.test(unit));

        // Told to systemd, started now and with the computer; then asked whether it answers
        const systemd = calls.filter(([tool]) => tool === "systemctl").map((call) => call.slice(1).join(" "));

        assert.deepEqual(systemd.filter((one) => one !== "--version"), ["daemon-reload", "enable --now pellagos-server"]);
        assert.match(done.out, /ssh -L 8481:localhost:8481 ada@box\.example\.net/);
        assert.match(done.out, /Players reach it on port 8480/);
        assert.ok(!/admin key[^\n]*[0-9A-Z]{5}-/.test(done.out), "(no key said)");
    });

    it("runs again to update: the one running stopped first, its worlds and user as they were; --version takes a release by name, --no-start leaves it stopped", async () => {
        const box = await computer();
        const [first, second] = [await serverArchive(box.work, { version: "2.0.9" }), await serverArchive(box.work, { version: "2.0.10" })];
        const { file: releases } = await box.releases([{ version: "2.0.9", file: first }, { version: "2.0.10", file: second }]);

        assert.equal(box.run(["--version", "2.0.9"], { releases }).status, 0);
        assert.equal(await box.versionThere(), "2.0.9");
        await mkdir(path.join(box.data, "worlds/abcdefghij"), { recursive: true });
        await writeFile(path.join(box.data, "worlds/abcdefghij/world.json"), "a world");
        await writeFile(path.join(box.stub, "calls.log"), "");

        const again = box.run([], { releases });

        assert.equal(again.status, 0, again.err);
        assert.match(again.out, /Stopping Pellagos Server \(every world is saved first\)/);
        assert.equal(await box.versionThere(), "2.0.10");
        assert.equal(await readFile(path.join(box.data, "worlds/abcdefghij/world.json"), "utf8"), "a world");

        const calls = (await box.calls()).filter(([tool]) => ["systemctl", "useradd"].includes(tool)).map((call) => call.join(" ")).filter((one) => !one.endsWith("--version"));

        assert.deepEqual(calls, ["systemctl is-active --quiet pellagos-server", "systemctl stop pellagos-server", "systemctl daemon-reload", "systemctl enable --now pellagos-server"]);

        // (A release there isn't; one that won't stop: nothing changed)
        assert.match(box.run(["--version", "7.7.7"], { releases }).err, /there's no release of Pellagos Server 7\.7\.7/);
        assert.match(box.run(["--version", "2.0.9"], { releases, env: { STUB_STUCK: "1" } }).err, /couldn't stop the server that's running\. Nothing's been changed\./);
        assert.equal(await box.versionThere(), "2.0.10");

        // --no-start: put in place, and left for its owner to start
        await writeFile(path.join(box.stub, "calls.log"), "");

        const quiet = box.run(["--version", "2.0.9", "--no-start"], { releases });

        assert.equal(quiet.status, 0, quiet.err);
        assert.match(quiet.out, /Not started \(--no-start\)\. Start it, now and with the computer: systemctl enable --now pellagos-server/);
        assert.equal(await box.versionThere(), "2.0.9");
        assert.ok(!(await box.calls()).some((call) => call.join(" ").startsWith("systemctl enable")));

        // (Where the installed server asks for its updates, if elsewhere: in its unit)
        assert.equal(box.run(["--no-start", "--releases", "https://mirror.example.org/releases.json"], { releases }).status, 0);
        assert.match(await readFile(box.unit, "utf8"), new RegExp(`--data ${box.data.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} --releases https://mirror\\.example\\.org/releases\\.json\n`));
    });

    it("puts nothing in place that doesn't check: Node, the archive against GitHub's SHA-256, what's inside; and leaves the one there as it was", async () => {
        const box = await computer();
        const good = await serverArchive(box.work, { version: "2.0.9" });
        const { file: releases } = await box.releases([{ version: "2.0.9", file: good }]);

        assert.equal(box.run([], { releases }).status, 0);

        const next = await serverArchive(box.work, { version: "2.1.0" });
        const refused = async (list, pattern, options = {}) => {
            const answer = await box.releases(list);
            const done = box.run([], { releases: answer.file, ...options });

            assert.equal(done.status, 1, done.out);
            assert.match(done.err, pattern);
            assert.equal(await box.versionThere(), "2.0.9", "(the one there, as it was)");
            assert.ok(await exists(path.join(box.prefix, "node/bin/node")));
        };

        await refused([{ version: "2.1.0", file: next, digest: `sha256:${"0".repeat(64)}` }], /the download isn't the archive GitHub has \(its SHA-256 is [0-9a-f]{64}, not 0{64}\): not installed/);
        await refused([{ version: "2.1.0", file: next, digest: false }], /GitHub doesn't say what Pellagos Server 2\.1\.0's archive should be \(its SHA-256\), so it can't be checked/);
        await refused([{ version: "2.1.0", file: await serverArchive(box.work, { version: "2.1.0", name: "something-else", file: "other.tar.gz" }) }], /isn't Pellagos Server \(its package\.json says otherwise\)/);
        await refused([{ version: "2.1.0", file: await serverArchive(box.work, { version: "2.1.0", broken: true, file: "broken.tar.gz" }) }], /isn't Pellagos Server \(no server\/world\.js/);
        await refused([], /there's no release of Pellagos Server yet/);

        const text = path.join(box.work, "not-an-archive.tar.gz");

        await writeFile(text, "not gzip");
        await refused([{ version: "2.1.0", file: text }], /isn't an archive that unpacks/);

        // Node's download isn't the one the script keeps: nothing's asked of GitHub at all
        const stock = box.run([], { releases, use: SCRIPT });

        assert.equal(stock.status, 1);
        assert.match(stock.err, /Node's download isn't the one kept here \(its SHA-256 is [0-9a-f]{64}, not [0-9a-f]{64}\): not used/);
        assert.equal(await box.versionThere(), "2.0.9");

        // Installed, but it won't start, or starts and doesn't answer: said, with where to look
        const { file: newer } = await box.releases([{ version: "2.1.0", file: next }]);

        assert.match(box.run([], { releases: newer, env: { STUB_WONT_START: "1" } }).err, /it's installed, but systemd couldn't start it: journalctl -u pellagos-server says why/);
        assert.match(box.run([], { releases: newer, env: { STUB_SILENT: "1" } }).err, /doesn't answer on port 8480 yet: journalctl -u pellagos-server says why/);
    });

    it("takes an archive at hand; and, with the project's key kept in it, only a release signed with that key", async () => {
        const box = await computer();
        const file = await serverArchive(box.work, { version: "2.2.0" });
        const done = box.run(["--archive", file]);

        assert.equal(done.status, 0, done.err);
        assert.equal(await box.versionThere(), "2.2.0");

        // A key of the project's, its public half in the installer: unsigned, or signed by another, refused
        const { publicKey, privateKey } = generateKeyPairSync("ed25519");
        const keyed = await computer({ key: publicKey.export({ type: "spki", format: "pem" }) });
        const archive = await serverArchive(keyed.work, { version: "2.3.0" });
        const signed = async (key, name) => {
            const out = path.join(keyed.work, name);

            await writeFile(out, `${sign(null, await readFile(archive), key).toString("base64")}\n`);

            return out;
        };
        const tried = async (signature) => keyed.run([], { releases: (await keyed.releases([{ version: "2.3.0", file: archive, signature }])).file });

        assert.match((await tried(null)).err, /Pellagos Server 2\.3\.0 isn't signed with the project's key: not installed/);
        assert.match((await tried(await signed(generateKeyPairSync("ed25519").privateKey, "other.sig"))).err, /the archive's signature isn't the project's: not installed/);
        assert.equal(await exists(keyed.prefix), false);

        const good = await tried(await signed(privateKey, "good.sig"));

        assert.equal(good.status, 0, good.err);
        assert.equal(await keyed.versionThere(), "2.3.0");
    });

    it("uninstalls: the server alone with --keep-data; or all of it, every world saved to an archive first if so asked, and nothing taken away if that can't be made", async () => {
        const box = await computer();
        const file = await serverArchive(box.work, { version: "2.0.9" });
        const install = () => assert.equal(box.run(["--archive", file]).status, 0);
        const world = path.join(box.data, "worlds/abcdefghij");

        assert.match(box.run(["--uninstall"]).out, /Pellagos Server isn't installed here\./);
        install();
        await mkdir(world, { recursive: true });

        // The server alone: stopped first, its unit gone, its data and user kept
        const kept1 = box.run(["--uninstall", "--keep-data"]);

        assert.equal(kept1.status, 0, kept1.err);
        assert.match(kept1.out, /Its worlds and settings are kept, in /);
        assert.deepEqual([await exists(box.prefix), await exists(box.unit), await exists(world), await exists(path.join(box.stub, "user")), await exists(path.join(box.stub, "active"))], [false, false, true, true, false]);
        assert.ok((await box.calls()).some((call) => call.join(" ") === "systemctl disable pellagos-server"));

        // The archive can't be made: nothing taken away
        install();

        const failed = box.run(["--uninstall", "--save", "--save-to", path.join(box.work, "kept")], { env: { STUB_ARCHIVE_FAILS: "1" } });

        assert.equal(failed.status, 1);
        assert.match(failed.err, /the archive couldn't be made\. Nothing's been taken away\./);
        assert.deepEqual([await exists(box.prefix), await exists(box.unit), await exists(world)], [true, true, true]);
        assert.deepEqual(await readFile(path.join(box.work, "kept"), "utf8").catch((error) => error.code), "EISDIR");
        assert.equal(await exists(path.join(box.data, ".leaving.pellagos-archive")), false, "(nor half an archive left)");

        // With nobody to ask, an archive is made (as its user), then everything's taken away
        const gone = box.run(["--uninstall", "--save-to", path.join(box.work, "kept")]);

        assert.equal(gone.status, 0, gone.err);

        const archive = /Every world is in the archive (\S+\.pellagos-archive): restore it/.exec(gone.out)?.[1];

        assert.ok(archive?.startsWith(path.join(box.work, "kept")), gone.out);
        assert.equal(await readFile(archive, "utf8"), "every world: abcdefghij");
        assert.deepEqual([await exists(box.prefix), await exists(box.unit), await exists(box.data), await exists(path.join(box.stub, "user"))], [false, false, false, false]);

        const asUser = (await box.calls()).filter(([tool]) => tool === "runuser").at(-1);

        assert.deepEqual(asUser.slice(0, 4), ["runuser", "-u", "pellagos", "--"]);
        assert.ok(asUser.includes("--archive") && asUser.includes(box.data));

        // --no-save: no archive, and everything gone
        install();
        await mkdir(world, { recursive: true });

        const bare = box.run(["--uninstall", "--no-save"]);

        assert.equal(bare.status, 0, bare.err);
        assert.ok(!/Every world is in the archive/.test(bare.out));
        assert.deepEqual([await exists(box.prefix), await exists(box.data)], [false, false]);
    });
});
