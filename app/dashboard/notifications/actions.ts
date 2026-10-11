"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Owner-UPDATE RLS permits touching only our own row; this is the only
// write path for cf_last_seen_rating_at (badge read-state).
export async function markNotificationsRead(): Promise<void> {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
        .from("users")
        .update({ cf_last_seen_rating_at: new Date().toISOString() })
        .eq("id", user.id);
    if (error) {
        console.error("markNotificationsRead error:", error.message);
        return;
    }

    // Layout holds the badge; page holds the card — refresh both.
    revalidatePath("/dashboard", "layout");
}
