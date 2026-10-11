import type {
    CFContest,
    CFContestResponse,
    CFInfoResponse,
    CFRatingResponse,
    CFStatusResponse,
    CFSubmission,
    CFUser,
    CFRatingChange,
} from "./types";

const API_BASE = "https://codeforces.com/api";

// Fail-soft: returns user data, or null for bogus handles,
// timeouts, and outages. Never throws — callers render messages.
export async function getUserInfo(
    handle: string,
    timeoutMs = 10_000
): Promise<CFUser | null> {
    try {
        const res = await fetch(`${API_BASE}/user.info?handles=${encodeURIComponent(handle)}`, {
            signal: AbortSignal.timeout(timeoutMs),
            // Profile facts move rarely; server-side cache for the team
            // leaderboard fan-out (≤1 CF call per handle per hour).
            next: { revalidate: 3600 },
        });
        if (!res.ok) return null;
        const body = (await res.json()) as CFInfoResponse;
        // Note: CF returns HTTP 200 even on failure — branch on the body.
        if (body.status !== "OK" || body.result.length === 0) return null;
        return body.result[0];
    } catch {
        return null;
    }
}

// Rating history, newest last (API order). Same fail-soft contract.
export async function getUserRating(
    handle: string,
    timeoutMs = 10_000
): Promise<CFRatingChange[] | null> {
    try {
        const res = await fetch(
            `${API_BASE}/user.rating?handle=${encodeURIComponent(handle)}`,
            {
                signal: AbortSignal.timeout(timeoutMs),
                // Rating history only changes when a rated contest ends;
                // 5-minute server cache keeps the dashboard badge cheap.
                next: { revalidate: 300 },
            }
        );
        if (!res.ok) return null;
        const body = (await res.json()) as CFRatingResponse;
        if (body.status !== "OK") return null;
        return body.result;
    } catch {
        return null;
    }
}

// Submissions, newest first (API order). One page (count) is enough for
// team-scale histories; heatmap/stats derive from what we get.
export async function getUserSubmissions(
    handle: string,
    count = 5000,
    timeoutMs = 15_000
): Promise<CFSubmission[] | null> {
    try {
        const res = await fetch(
            `${API_BASE}/user.status?handle=${encodeURIComponent(handle)}&from=1&count=${count}`,
            { signal: AbortSignal.timeout(timeoutMs) }
        );
        if (!res.ok) return null;
        const body = (await res.json()) as CFStatusResponse;
        if (body.status !== "OK") return null;
        return body.result;
    } catch {
        return null;
    }
}

// Next future rated contests, soonest first. Fail-soft like the rest.
// The contest.list payload is large (~300 rows), so the Next fetch cache
// holds it server-side for an hour; callers only ever see `limit` rows.
export async function getUpcomingContests(
    limit = 5,
    timeoutMs = 15_000
): Promise<CFContest[] | null> {
    try {
        const res = await fetch(`${API_BASE}/contest.list?gym=false`, {
            signal: AbortSignal.timeout(timeoutMs),
            next: { revalidate: 3600 },
        });
        if (!res.ok) return null;
        const body = (await res.json()) as CFContestResponse;
        if (body.status !== "OK") return null;
        return body.result
            .filter((c) => c.phase === "BEFORE")
            .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds)
            .slice(0, limit);
    } catch {
        return null;
    }
}
