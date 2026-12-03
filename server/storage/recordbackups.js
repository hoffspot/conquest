// Backups of the server's own records (generated/multiplayer_scaling_plan.md 6D-5): its players
// (players.json), its reports (reports.json) and its audit log (audit.jsonl), copied once a day
// into backups/server/<when>-records/ in the data folder, the newest seven kept. A world's
// backups hold the world (worlds.js LADDER); these hold what's the whole server's, which no
// world's backup has. The restore drill restores the newest and reads every record of it
// (scripts/restore-drill.js), so that it's known to restore before it's needed.
//
// They're the files, copied: with the server's `storage` set to keep its database beside them,
// the files are still written whole (records.js), so a backup of them is a backup of both.
// Made by the retention job as it runs (retention.js), which is every few hours: the first run
// of a day makes that day's.

import { cp, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { REPORTS_FILE } from "../access/reports.js";
import { AUDIT_FILE } from "./audit.js";
import { BACKUPS, ensureFolder, exists, stampOf } from "./files.js";
import { PLAYERS_FILE } from "./players.js";
import { BACKUP_NAME, backupWhen } from "./worlds.js";

/** The server's own backups' folder, in backups/: what no world is called. */
const SERVER = "server";

/** The files that are the server's own records: what a backup of them holds. */
export const RECORD_FILES = Object.freeze([PLAYERS_FILE, REPORTS_FILE, AUDIT_FILE]);

/** What such a backup's called (`why`, after its time), how often one's made (`every`, ms) and how many are kept. */
export const RECORD_BACKUPS = Object.freeze({ why: "records", every: 86400000, keep: 7 });

// The server's own backups, newest first: [{ id, when, why, folder }]
async function serverBackups(root) {
    const folder = path.join(root, BACKUPS, SERVER);
    const names = (await exists(folder)) ? await readdir(folder) : [];

    return names
        .map((name) => ({ id: name, when: backupWhen(name), why: BACKUP_NAME.exec(name)?.[2] ?? null, folder: path.join(folder, name) }))
        .filter((backup) => backup.when)
        .sort((a, b) => b.when - a.when);
}

/**
 * The server's own records backed up, if the newest backup of them is a day old or more (or
 * `force`): whichever of RECORD_FILES there are, copied; and the oldest let go of past
 * RECORD_BACKUPS.keep. Returns the backup's name, or null if none was due or there's nothing
 * to back up.
 */
export async function backUpRecords(root, { when = new Date(), force = false } = {}) {
    const made = (await serverBackups(root)).filter((backup) => backup.why === RECORD_BACKUPS.why);

    if (!force && made.length && when - made[0].when < RECORD_BACKUPS.every) {
        return null;
    }

    const files = [];

    for (const name of RECORD_FILES) {
        if (await exists(path.join(root, name))) {
            files.push(name);
        }
    }

    if (!files.length) {
        return null;
    }

    const id = `${stampOf(when)}-${RECORD_BACKUPS.why}`;
    const into = path.join(root, BACKUPS, SERVER, id);

    await ensureFolder(into);

    for (const name of files) {
        await cp(path.join(root, name), path.join(into, name));
    }

    for (const old of made.slice(RECORD_BACKUPS.keep - 1)) {
        await rm(old.folder, { recursive: true, force: true });
    }

    return id;
}

/**
 * The newest of the server's own backups that holds any of its records (one of these, or one
 * made before an update or a restore, which holds them too): { id, when, folder, files }, or null.
 */
export async function newestRecords(root) {
    for (const backup of await serverBackups(root)) {
        const files = [];

        for (const name of RECORD_FILES) {
            if (await exists(path.join(backup.folder, name))) {
                files.push(name);
            }
        }

        if (files.length) {
            return { id: backup.id, when: backup.when, folder: backup.folder, files };
        }
    }

    return null;
}
