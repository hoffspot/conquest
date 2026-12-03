// The restore drill (generated/multiplayer_scaling_plan.md 6C-7): proof that a world server's
// backups restore. A backup that's never been restored is a hope, not a backup: this takes each
// world's newest backup from a server's data folder (never the world as it stands), restores it
// somewhere else (a scratch folder, deleted after), opens it as the server opens a world, reads
// every hero it keeps and brings each into the world as its player would, and steps the world
// 200 times with them in it. Nothing of the data folder is written: it's read, and copied from.
//
// Then the server's own records (its players, with their Nanny Mode and age-check fields, its
// reports and its audit log: the plan's 6D-5): the newest backup of them (storage/
// recordbackups.js, made daily; or one made before an update, which holds them too) copied to the
// scratch folder, each opened as the server opens it and every record read; and, where this
// Node has a database, each loaded into one made in the scratch folder and read back the same.
//
// It fails if a world's backup can't be opened (none of its saves reads, a newer server kept it),
// if a hero it keeps can't be read or isn't a character the world takes, if stepping the restored
// world throws, if the server's records can't be opened or don't come back from the database
// as they went in, or if the whole of it took longer than RESTORE_DRILL.most (ten minutes: the
// plan's bound on a full restore). A world that's never been backed up is said, and isn't a
// failure of the drill: the server's own alert says when a running world's backups have stopped.
//
//     npm run drill:restore -- --root ~/Library/Application\ Support/Pellagos\ Server
//     npm run drill:restore -- --root /var/lib/pellagos --json
//     npm run drill:restore -- --root ./data --out report.json
//
// The server runs it by itself, weekly (server/restoredrills.js), and its admin page's Server
// tests says when its backups were last proved.

import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { salvageKept } from "../client/js/app/character-file.js";
import { STEP_MS } from "../client/js/core/battle.js";
import { characterFrom } from "../client/js/core/netplay.js";
import { Reports, REPORTS_VERSION } from "../server/access/reports.js";
import { openWorld } from "../server/reopen.js";
import { AUDIT_VERSION, AuditLog } from "../server/storage/audit.js";
import { BACKUPS, exists } from "../server/storage/files.js";
import { HeroFiles, KeptHeroes } from "../server/storage/heroes.js";
import { PlayerStore, PLAYERS_VERSION } from "../server/storage/players.js";
import { newestRecords } from "../server/storage/recordbackups.js";
import { RecordMirror } from "../server/storage/records.js";
import { Database, DATABASE_FILE, sqliteAvailable } from "../server/storage/sqlite.js";
import { BACKUP_NAME, backupWhen, HEROES, StoredWorld, WORLD_FILE, WORLDS } from "../server/storage/worlds.js";

/**
 * The drill: how many steps each restored world is played (`steps`), how many heroes are in it
 * at once as it is (`party`: a world's own 8), and the longest the whole of it may take (`most`,
 * ms: the plan's ten minutes for a full restore).
 */
export const RESTORE_DRILL = Object.freeze({ steps: 200, party: 8, most: 600000 });

// A world's newest backup under `root`: { id (its folder's name), when, folder }, or null if it has none
async function newestBackup(root, id) {
    const folder = path.join(root, BACKUPS, id);

    if (!(await exists(folder))) {
        return null;
    }

    const [newest] = (await readdir(folder))
        .filter((name) => BACKUP_NAME.test(name))
        .map((name) => ({ id: name, when: backupWhen(name), folder: path.join(folder, name) }))
        .filter((backup) => backup.when)
        .sort((a, b) => b.when - a.when);

    return newest ?? null;
}

// One world's backup restored into `into`, opened, its heroes read and brought in, and stepped
async function drillWorld(backup, into, { steps, now }) {
    const failures = [];
    let name = null;
    let heroes = 0;
    let checked = 0;
    let stepped = 0;

    try {
        await cp(backup.folder, into, { recursive: true });

        const stored = await StoredWorld.open(into);

        name = stored.meta.name ?? null;

        const { host } = await openWorld(stored);
        const files = new HeroFiles(path.join(into, HEROES));
        const kept = new KeptHeroes(files);
        const found = [];

        // (Every hero it keeps: read, brought to this version of the game, and a character the world takes)
        for (const player of stored.meta.heroes === "kept" ? await files.players() : []) {
            for (const slot of await kept.slotsOf(player)) {
                heroes++;

                try {
                    const { character } = salvageKept(await kept.get(player, slot), { seed: stored.meta.seed });

                    if (!characterFrom(character)) {
                        throw new Error("it isn't a character the world takes");
                    }

                    found.push({ id: `${player}.${slot}`, character });
                } catch (error) {
                    failures.push(`${player}'s hero in slot ${slot} couldn't be read: ${error.message}`);
                }
            }
        }

        // (Stepped with them in it, a world's own number at a time: each comes in, the world goes
        // on, and each is still there to go out; and on by itself till it's had all its steps)
        const groups = [];

        for (let k = 0; k < found.length; k += RESTORE_DRILL.party) {
            groups.push(found.slice(k, k + RESTORE_DRILL.party));
        }

        const each = Math.max(1, Math.ceil(steps / Math.max(1, groups.length)));

        for (const group of groups) {
            for (const { id, character } of group) {
                host.join({ id, ...character });
            }

            for (let k = 0; k < each; k++) {
                host.advance(STEP_MS);
                stepped++;
            }

            for (const { id, character } of group) {
                if (host.players.has(id)) {
                    checked++;
                } else {
                    failures.push(`${character.hero.name} (${id}) wasn't in the world after its steps`);
                }

                host.leave(id);
            }
        }

        for (; stepped < steps; stepped++) {
            host.advance(STEP_MS);
        }
    } catch (error) {
        failures.push(`${name ?? "It"} couldn't be restored: ${error.message}`);
    }

    return { name, backup: backup.id, age: Math.max(0, Math.round((now - backup.when.getTime()) / 3600000)), heroes, checked, steps: stepped, failures };
}

// The server's own records, from their newest backup (`backup`: recordbackups.js newestRecords)
// restored into `into`: each opened as the server opens it, every record read; and each loaded
// into a database made there and read back the same, where there can be one
async function drillRecords(backup, into, { now }) {
    const failures = [];
    const counts = { players: 0, reports: 0, audit: 0 };
    let database = null;

    try {
        await mkdir(into, { recursive: true });

        for (const name of backup.files) {
            await cp(path.join(backup.folder, name), path.join(into, name));
        }

        const parts = [];

        for (const [part, version, open] of [["players", PLAYERS_VERSION, PlayerStore], ["reports", REPORTS_VERSION, Reports], ["audit", AUDIT_VERSION, AuditLog]]) {
            try {
                const kept = (await open.open(into)).records();

                // (What's of the part itself, "#next" and the like, isn't one of its records)
                counts[part] = [...kept.keys()].filter((id) => !id.startsWith("#")).length;
                parts.push([part, version, kept]);
            } catch (error) {
                failures.push(`Its ${part === "audit" ? "audit log" : part} couldn't be read: ${error.message}`);
            }
        }

        if (sqliteAvailable()) {
            database = new Database(path.join(into, DATABASE_FILE));

            for (const [part, version, kept] of parts) {
                // (Copied in, as a server set to keep both does as it starts; then read back as one set to use it would)
                new RecordMirror({ database, part, mode: "both", version }).open(kept);

                const back = new RecordMirror({ database, part, mode: "sqlite", version }).open(kept);

                if (!isDeepStrictEqual(Object.fromEntries(back), JSON.parse(JSON.stringify(Object.fromEntries(kept)))) || database.comparing().parts[part].mismatched) {
                    failures.push(`Its ${part === "audit" ? "audit log" : part} didn't come back from the database as they went in.`);
                }
            }
        }
    } catch (error) {
        failures.push(`They couldn't be restored: ${error.message}`);
    } finally {
        database?.close();
    }

    return { backup: backup.id, age: Math.max(0, Math.round((now - backup.when.getTime()) / 3600000)), ...counts, database: sqliteAvailable(), failures };
}

/**
 * The drill, on the data folder at `root`: every world's newest backup restored into `scratch`
 * (a folder of its own in the system's, unless given; deleted after), opened, its heroes checked
 * and the world stepped `steps` times. Resolves to the report: { at, root, took (ms), worlds:
 * [{ id, name, backup, age (hours), heroes, checked, steps, ms, failures }], unbacked (the ids
 * of worlds with no backup), heroes, checked, server (its own records, from their newest
 * backup: { backup, age (hours), players, reports, audit, database (whether they were loaded
 * into one too), failures }, or null with no backup of them), records (how many of them were
 * read), ok, failures }.
 */
export async function restoreDrill({ root, scratch = null, steps = RESTORE_DRILL.steps, now = Date.now, log = () => {} } = {}) {
    const began = performance.now();
    const at = new Date(now()).toISOString();
    const into = scratch ?? (await mkdtemp(path.join(os.tmpdir(), "pellagos-restore-drill-")));
    const worlds = [];
    const unbacked = [];
    const failures = [];
    let server = null;

    try {
        // (Every world there is, and every world there was: one whose folder's gone is restored
        // from its backups all the same, which is what they're for)
        const here = (await exists(path.join(root, WORLDS))) ? await readdir(path.join(root, WORLDS)) : [];
        const backed = (await exists(path.join(root, BACKUPS))) ? (await readdir(path.join(root, BACKUPS))).filter((name) => name !== "server") : [];
        const ids = [...new Set([...here, ...backed])].filter((id) => /^[a-z0-9]{1,32}$/.test(id)).sort();

        for (const id of ids) {
            const backup = await newestBackup(root, id);

            if (!backup) {
                if (await exists(path.join(root, WORLDS, id, WORLD_FILE))) {
                    unbacked.push(id);
                    log(`${id}: never backed up`);
                }

                continue;
            }

            const started = performance.now();
            const drilled = await drillWorld(backup, path.join(into, id), { steps, now: now() });
            const world = { id, ...drilled, ms: Math.round(performance.now() - started) };

            worlds.push(world);
            failures.push(...world.failures.map((line) => `${world.name ?? id} (${id}): ${line}`));
            log(`${world.name ?? id} (${id}): its backup ${world.backup} restored, ${world.checked} of ${world.heroes} heroes in it, ${world.steps} steps, ${(world.ms / 1000).toFixed(1)} s${world.failures.length ? `; ${world.failures.length} wrong` : ""}`);
            await rm(path.join(into, id), { recursive: true, force: true });
        }

        // (And the server's own records, from their newest backup)
        const kept = await newestRecords(root);

        if (kept) {
            server = await drillRecords(kept, path.join(into, "server-records"), { now: now() });
            failures.push(...server.failures.map((line) => `The server's records (${server.backup}): ${line}`));
            log(`The server's records: its backup ${server.backup} restored, ${server.players} players, ${server.reports} reports and ${server.audit} lines of its audit log read${server.database ? ", and loaded into a database and read back" : ""}${server.failures.length ? `; ${server.failures.length} wrong` : ""}`);
            await rm(path.join(into, "server-records"), { recursive: true, force: true });
        }
    } finally {
        if (!scratch) {
            await rm(into, { recursive: true, force: true });
        }
    }

    const took = Math.round(performance.now() - began);

    if (took > RESTORE_DRILL.most) {
        failures.push(`The whole of it took ${Math.round(took / 60000)} minutes: over ${RESTORE_DRILL.most / 60000}.`);
    }

    const sum = (key) => worlds.reduce((all, world) => all + world[key], 0);

    return { at, root, took, worlds, unbacked, heroes: sum("heroes"), checked: sum("checked"), server, records: server ? server.players + server.reports + server.audit : 0, ok: failures.length === 0, failures };
}

/** A drill's report in a few lines, as it's said at the end. */
export function restoreWords(report) {
    const { worlds, unbacked, failures } = report;
    const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

    return [
        worlds.length ? `${count(worlds.length, "world")} restored from ${worlds.length === 1 ? "its" : "their"} newest backup into a scratch folder, opened, and stepped ${RESTORE_DRILL.steps} times: ${report.checked} of ${count(report.heroes, "kept hero", "kept heroes")} read and brought in. It took ${(report.took / 1000).toFixed(1)} s (it may take ${RESTORE_DRILL.most / 60000} minutes).` : "No world here has a backup to restore.",
        ...worlds.map((world) => `  ${world.name ?? world.id} (${world.id}): backup ${world.backup}, ${world.age} h old; ${world.checked} of ${world.heroes} heroes; ${(world.ms / 1000).toFixed(1)} s`),
        ...(report.server ? [`The server's own records restored from their backup ${report.server.backup}, ${report.server.age} h old: ${report.server.players} players, ${report.server.reports} reports and ${report.server.audit} lines of its audit log read${report.server.database ? ", loaded into a database and read back the same" : ""}.`] : []),
        ...(unbacked.length ? [`Never backed up (nothing to restore): ${unbacked.join(", ")}.`] : []),
        failures.length ? `FAILED:\n${failures.map((line) => `  ${line}`).join("\n")}` : worlds.length ? "Passed: every backup restores, opens and plays, with every hero in it." : "Nothing to prove yet.",
    ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { values } = parseArgs({ options: { root: { type: "string" }, json: { type: "boolean" }, out: { type: "string" } } });

    if (!values.root) {
        console.error("--root <the server's data folder> is needed");
        process.exit(2);
    }

    const report = await restoreDrill({ root: path.resolve(values.root), log: values.json ? () => {} : console.log });

    if (values.out) {
        await writeFile(values.out, JSON.stringify(report, null, 2));
    }

    console.log(values.json ? JSON.stringify(report, null, 2) : restoreWords(report));
    process.exit(report.ok ? 0 : 1);
}
