"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getUserInfo } from "@/lib/codeforces/client";

export interface ActionResult {
    ok: boolean;
    message: string;
}

const HANDLE_RE = /^[A-Za-z0-9_-]{1,30}$/;
const PATH = "/dashboard/verify";

function newToken(): string {
    const rand = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
    return `KERN-${rand}`;
}

export async function saveHandle(
    _prev: ActionResult,
    formData: FormData
): Promise<ActionResult> {
    const handle = String(formData.get("handle") ?? "").trim();
    if (!HANDLE_RE.test(handle)) {
        return {
            ok: false,
            message: "Handle must be 1–30 characters: letters, digits, _ or -.",
        };
    }

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, message: "You are signed out." };

    const { error } = await supabase.from("users").upsert(
        {
            id: user.id,
            discord_id:
                String(
                    (user.user_metadata as Record<string, unknown> | null)
                        ?.provider_id ?? ""
                ) || user.id,
            cf_handle: handle,
            cf_verified: false,
            cf_verify_token: newToken(),
            updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
    );
    if (error) {
        console.error("saveHandle error:", error.message);
        return { ok: false, message: "Could not save. Try again." };
    }

    revalidatePath(PATH);
    return { ok: true, message: "Token issued. Follow the steps below." };
}

export async function checkVerification(
    _prev: ActionResult
): Promise<ActionResult> {
    void _prev;
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, message: "You are signed out." };

    const { data: row } = await supabase
        .from("users")
        .select("cf_handle, cf_verify_token")
        .eq("id", user.id)
        .maybeSingle();

    if (!row?.cf_handle || !row.cf_verify_token) {
        return { ok: false, message: "Enter a handle first." };
    }

    const info = await getUserInfo(row.cf_handle);
    if (!info) {
        return {
            ok: false,
            message: "Codeforces is unreachable or the handle is wrong. Try again.",
        };
    }
    if (info.lastName !== row.cf_verify_token) {
        return {
            ok: false,
            message: "Token not found on your Codeforces profile yet.",
        };
    }

    const { error } = await supabase
        .from("users")
        .update({
            cf_verified: true,
            cf_verify_token: null,
            updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
    if (error) {
        console.error("checkVerification error:", error.message);
        return { ok: false, message: "Could not save. Try again." };
    }

    revalidatePath(PATH);
    return { ok: true, message: "Verified." };
}

export async function removeHandle(): Promise<void> {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
        .from("users")
        .update({
            cf_handle: null,
            cf_verified: false,
            cf_verify_token: null,
            updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
    if (error) {
        console.error("removeHandle error:", error.message);
    }

    revalidatePath(PATH);
}
