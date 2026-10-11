// Server-only: unread rating-change computation shared by the dashboard
// What's-new card and the header badge. Unread = rating changes strictly
// newer than users.cf_last_seen_rating_at; null timestamp (never opened)
// counts the most recent 5 as unread so first-time users see activity.
import { createClient } from "@/lib/supabase/server";
import { getUserRating } from "@/lib/codeforces/client";
import type { CFRatingChange } from "@/lib/codeforces/types";

export interface UnreadRatingChanges {
    handle: string | null;
    changes: CFRatingChange[]; // newest first, capped at 5
    unreadCount: number;
}

export const WHATS_NEW_LIMIT = 5;

export async function getUnreadRatingChanges(
    userId: string
): Promise<UnreadRatingChanges> {
    const supabase = await createClient();

    const { data: row } = await supabase
        .from("users")
        .select("cf_handle, cf_last_seen_rating_at")
        .eq("id", userId)
        .maybeSingle();

    const handle =
        typeof row?.cf_handle === "string" && row.cf_handle ? row.cf_handle : null;
    if (!handle) return { handle: null, changes: [], unreadCount: 0 };

    const history = await getUserRating(handle);
    if (!history || history.length === 0) {
        return { handle, changes: [], unreadCount: 0 };
    }

    const seenMs = row?.cf_last_seen_rating_at
        ? Date.parse(row.cf_last_seen_rating_at)
        : null;
    // CF timestamps are unix seconds.
    const unread =
        seenMs === null || Number.isNaN(seenMs)
            ? history.slice(-WHATS_NEW_LIMIT)
            : history.filter((c) => c.ratingUpdateTimeSeconds * 1000 > seenMs);

    const newestFirst = [...unread].reverse().slice(0, WHATS_NEW_LIMIT);
    return { handle, changes: newestFirst, unreadCount: unread.length };
}
