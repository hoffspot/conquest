// The nightly shadow soaks, counted (generated/multiplayer_scaling_plan.md, gate (a): "seven
// nights running, at least 100 bot-hours" of shadow with nothing differing). The Scale workflow
// (.github/workflows/scale.yml, its `shadow` job) plays `npm run soak:server -- --shadow` each
// night and keeps a ledger of the nights with its run: this adds tonight's to it and says how
// many nights running nothing has differed, and their bot-hours, in the run's summary.
//
//   node scripts/shadow-nights.js --ledger <file> [--report <the soak's report>] [--date YYYY-MM-DD]
//                                 [--run <id>] [--sha <commit>] [--summary <file>] [--read-only]
//
// With no report there (the soak couldn't be played), the night's kept as one that didn't pass.
// --read-only says what the ledger and tonight's come to and writes nothing (a pull request's).
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

/** Gate (a)'s ask of the nights (server/access/gate.js GATE_A says the same), and the most nights the ledger keeps. */
export const SHADOW_NIGHTS = Object.freeze({ nights: 7, botHours: 100, kept: 120 });

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const DAY = 86400000;

/**
 * A night's line for the ledger from the soak's report (scripts/server-soak.js: `shadows`,
 * `minutes`, `failures`), or from none: { date, run, sha, players, minutes, frames, compared,
 * differences, hours (bot-hours: each shadow's minutes), passed }. It passed if the soak did,
 * frames were held to copies, and none differed.
 */
export function nightOf(report, { date, run = null, sha = null } = {}) {
    const shadows = isObject(report?.shadows) ? report.shadows : null;
    const number = (value) => (Number.isFinite(value) ? value : 0);
    const [players, minutes] = [number(shadows?.players), number(report?.minutes)];
    const night = { date, run, sha, players, minutes, frames: number(shadows?.frames), compared: number(shadows?.compared), differences: shadows ? number(shadows.differences) : null, hours: Math.round(((players * minutes) / 60) * 100) / 100 };

    return { ...night, passed: Boolean(shadows) && Array.isArray(report.failures) && report.failures.length === 0 && night.differences === 0 && night.compared > 0 };
}

/**
 * What a ledger's nights come to: { running (how many days in a row, up to the latest, every
 * soak passed), hours (the bot-hours of those), since (the first of them), latest, met (both of
 * gate (a)'s numbers reached), days (how many days are kept) }. A day with a soak that didn't pass
 * ends the run, and so does a day with none.
 */
export function nightsOf(ledger) {
    const byDate = new Map();

    for (const night of Array.isArray(ledger) ? ledger.filter((one) => isObject(one) && /^\d{4}-\d\d-\d\d$/.test(one.date)) : []) {
        const day = byDate.get(night.date) ?? { date: night.date, passed: true, hours: 0 };

        day.passed &&= night.passed === true;
        day.hours += Number.isFinite(night.hours) ? night.hours : 0;
        byDate.set(night.date, day);
    }

    const days = [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
    let [running, hours, since] = [0, 0, null];

    for (const [k, day] of days.entries()) {
        if (!day.passed || (k > 0 && Date.parse(days[k - 1].date) - Date.parse(day.date) !== DAY)) {
            break;
        }

        running++;
        hours += day.hours;
        since = day.date;
    }

    hours = Math.round(hours * 100) / 100;

    return { running, hours, since, latest: days[0]?.date ?? null, met: running >= SHADOW_NIGHTS.nights && hours >= SHADOW_NIGHTS.botHours, days: days.length };
}

/** The run's summary, as Markdown: tonight's, and what the nights come to. */
export function summaryOf(night, counted) {
    const tonight = night.differences === null ? "the soak couldn't be played" : `${night.players} shadows for ${night.minutes} minutes (${night.hours} bot-hours): ${night.compared} frames held to their copies, ${night.differences} differences`;

    return [
        "### Shadow soak",
        "",
        `Tonight (${night.date}): ${tonight}. **${night.passed ? "Passed" : "Not passed"}.**`,
        "",
        `Nights running with nothing differing: **${counted.running}**${counted.since ? ` (since ${counted.since})` : ""}, **${counted.hours} bot-hours** in them.`,
        "",
        `Gate (a) asks for ${SHADOW_NIGHTS.nights} nights running and ${SHADOW_NIGHTS.botHours} bot-hours: ${counted.met ? "**met**. Say so on the server's admin page (Server tests, The first replicated world)." : "not yet."}`,
        "",
    ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { values } = parseArgs({ options: { ledger: { type: "string" }, report: { type: "string" }, date: { type: "string" }, run: { type: "string" }, sha: { type: "string" }, summary: { type: "string" }, "read-only": { type: "boolean" } } });

    if (!values.ledger) {
        console.error("--ledger <file>: where the nights are kept");
        process.exit(1);
    }

    const read = (file) => readFile(file, "utf8").then(JSON.parse, () => null);
    const kept = await read(values.ledger);
    const night = nightOf(values.report ? await read(values.report) : null, { date: values.date ?? new Date().toISOString().slice(0, 10), run: values.run ?? null, sha: values.sha ?? null });
    const nights = [...(Array.isArray(kept?.nights) ? kept.nights : []), night].slice(-SHADOW_NIGHTS.kept);
    const counted = nightsOf(nights);
    const words = summaryOf(night, counted);

    if (!values["read-only"]) {
        await mkdir(path.dirname(path.resolve(values.ledger)), { recursive: true });
        await writeFile(values.ledger, JSON.stringify({ nights, ...counted }, null, 2));
    }

    if (values.summary) {
        await appendFile(values.summary, `${words}\n`);
    }

    console.log(words);
}
