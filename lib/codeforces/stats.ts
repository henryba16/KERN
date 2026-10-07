// Pure activity math for the Codeforces heatmap. No I/O, no Date.now()
// inside render paths that hydrate — callers pass `nowMs` explicitly.
import type { CFSubmission } from "./types";

export const DAY_MS = 86_400_000;

export function dayStartMs(tsMs: number): number {
    const d = new Date(tsMs);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function problemKey(s: CFSubmission): string {
    return `${s.problem.contestId}-${s.problem.index}`;
}

export interface ActivitySummary {
    solvedAllTime: number;
    solvedYear: number;
    solvedMonth: number;
    bestStreak: number;
    currentStreak: number;
    activeDays: number;
    /** UTC-midnight → accepted-submission count */
    daily: Map<number, number>;
}

export function summarizeActivity(
    subs: CFSubmission[],
    nowMs: number
): ActivitySummary {
    const ok = subs.filter((s) => s.verdict === "OK");
    const today = dayStartMs(nowMs);
    const yearAgo = today - 364 * DAY_MS;
    const monthAgo = today - 29 * DAY_MS;

    const inWindow = (day: number, from: number) => day >= from && day <= today;

    const solvedAllTime = new Set<string>();
    const solvedYear = new Set<string>();
    const solvedMonth = new Set<string>();
    const daily = new Map<number, number>();
    const active = new Set<number>();

    for (const s of ok) {
        const day = dayStartMs(s.creationTimeSeconds * 1000);
        if (day > today) continue;
        const key = problemKey(s);
        solvedAllTime.add(key);
        if (inWindow(day, yearAgo)) solvedYear.add(key);
        if (inWindow(day, monthAgo)) solvedMonth.add(key);
        daily.set(day, (daily.get(day) ?? 0) + 1);
        active.add(day);
    }

    const days = [...active].sort((a, b) => a - b);
    let bestStreak = 0;
    let run = 0;
    let prev = -Infinity;
    for (const d of days) {
        run = d - prev === DAY_MS ? run + 1 : 1;
        bestStreak = Math.max(bestStreak, run);
        prev = d;
    }
    // Current streak counts back from today (yesterday allowed — today
    // may simply not be over yet).
    let currentStreak = 0;
    for (let d = today; active.has(d); d -= DAY_MS) currentStreak++;
    if (currentStreak === 0 && active.has(today - DAY_MS)) {
        for (let d = today - DAY_MS; active.has(d); d -= DAY_MS) {
            currentStreak++;
        }
    }

    return {
        solvedAllTime: solvedAllTime.size,
        solvedYear: solvedYear.size,
        solvedMonth: solvedMonth.size,
        bestStreak,
        currentStreak,
        activeDays: active.size,
        daily,
    };
}

export interface HeatCell {
    day: number;
    count: number;
    future: boolean;
}

export interface Heatmap {
    weeks: HeatCell[][];
    monthLabels: { weekIndex: number; label: string }[];
}

const MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function levelForCount(count: number): number {
    if (count <= 0) return 0;
    if (count === 1) return 1;
    if (count <= 3) return 2;
    if (count <= 6) return 3;
    return 4;
}

/** 53 Monday-start weeks ending with the week containing `nowMs`. */
export function buildHeatmap(
    daily: Map<number, number>,
    nowMs: number,
    totalWeeks = 53
): Heatmap {
    const today = dayStartMs(nowMs);
    const dow = (new Date(today).getUTCDay() + 6) % 7; // Mon=0
    const thisMonday = today - dow * DAY_MS;
    const startMonday = thisMonday - (totalWeeks - 1) * 7 * DAY_MS;

    const weeks: HeatCell[][] = [];
    const monthLabels: Heatmap["monthLabels"] = [];
    let prevMonth = -1;
    for (let w = 0; w < totalWeeks; w++) {
        const monday = startMonday + w * 7 * DAY_MS;
        const month = new Date(monday).getUTCMonth();
        if (w > 0 && month !== prevMonth) {
            monthLabels.push({ weekIndex: w, label: MONTHS[month] });
        }
        prevMonth = month;
        const col: HeatCell[] = [];
        for (let d = 0; d < 7; d++) {
            const day = monday + d * DAY_MS;
            col.push({
                day,
                count: daily.get(day) ?? 0,
                future: day > today,
            });
        }
        weeks.push(col);
    }
    return { weeks, monthLabels };
}

export function formatDay(day: number): string {
    return new Date(day).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
    });
}
