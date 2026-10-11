"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
    ok: boolean;
    message: string;
}

const PATH = "/dashboard/team";

function newInviteCode(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const rand = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(rand, (b) => chars[b % chars.length]).join("");
}

async function ownTeamId(
    supabase: Awaited<ReturnType<typeof createClient>>,
    userId: string
): Promise<string | null> {
    const { data } = await supabase
        .from("team_members")
        .select("team_id")
        .eq("user_id", userId)
        .limit(1)
        .maybeSingle();
    return data?.team_id ?? null;
}

export async function createTeam(
    _prev: ActionResult,
    formData: FormData
): Promise<ActionResult> {
    const name = String(formData.get("name") ?? "").trim();
    if (name.length < 1 || name.length > 40) {
        return {
            ok: false,
            message: "Team name must be 1–40 characters.",
        };
    }

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, message: "You are signed out." };

    const existing = await ownTeamId(supabase, user.id);
    if (existing) {
        return { ok: false, message: "You are already in a team." };
    }

    for (let attempt = 0; attempt < 5; attempt++) {
        const { data: team, error: teamError } = await supabase
            .from("teams")
            .insert({
                name,
                owner_id: user.id,
                invite_code: newInviteCode(),
            })
            .select("id")
            .single();
        if (teamError) {
            // Unique-violation on invite_code → retry with a fresh code.
            if (teamError.code === "23505" && attempt < 4) continue;
            console.error("createTeam error:", teamError.message);
            return { ok: false, message: "Could not save. Try again." };
        }

        const { error: memberError } = await supabase
            .from("team_members")
            .insert({ team_id: team.id, user_id: user.id, role: "owner" });
        if (memberError) {
            console.error("createTeam member error:", memberError.message);
            return { ok: false, message: "Could not save. Try again." };
        }

        revalidatePath(PATH);
        return { ok: true, message: `Team "${name}" created.` };
    }

    return { ok: false, message: "Could not save. Try again." };
}

export async function leaveTeam(): Promise<ActionResult> {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, message: "You are signed out." };

    const teamId = await ownTeamId(supabase, user.id);
    if (!teamId) {
        return { ok: false, message: "You are not in a team." };
    }

    // MVP: the owner cannot leave yet (no hand-off/disband). Blocking
    // avoids an ownerless team with no one able to manage the invite code.
    const { data: team } = await supabase
        .from("teams")
        .select("name, owner_id")
        .eq("id", teamId)
        .maybeSingle();
    if (team?.owner_id === user.id) {
        return {
            ok: false,
            message:
                "Owners cannot leave their team yet. Disband/hand-off arrives later.",
        };
    }

    const { error } = await supabase
        .from("team_members")
        .delete()
        .eq("team_id", teamId)
        .eq("user_id", user.id);
    if (error) {
        console.error("leaveTeam error:", error.message);
        return { ok: false, message: "Could not leave. Try again." };
    }

    revalidatePath(PATH);
    return { ok: true, message: `You left "${team?.name ?? "the team"}".` };
}

export async function regenerateCode(): Promise<ActionResult> {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, message: "You are signed out." };

    const teamId = await ownTeamId(supabase, user.id);
    if (!teamId) return { ok: false, message: "You are not in a team." };

    const { data: team } = await supabase
        .from("teams")
        .select("owner_id")
        .eq("id", teamId)
        .maybeSingle();
    if (team?.owner_id !== user.id) {
        return {
            ok: false,
            message: "Only the owner can regenerate the invite code.",
        };
    }

    for (let attempt = 0; attempt < 5; attempt++) {
        const { error } = await supabase
            .from("teams")
            .update({ invite_code: newInviteCode() })
            .eq("id", teamId);
        if (error) {
            // Unique-violation on invite_code → retry with a fresh code.
            if (error.code === "23505" && attempt < 4) continue;
            console.error("regenerateCode error:", error.message);
            return { ok: false, message: "Could not save. Try again." };
        }

        revalidatePath(PATH);
        return { ok: true, message: "New invite code generated." };
    }

    return { ok: false, message: "Could not save. Try again." };
}

export async function joinTeam(
    _prev: ActionResult,
    formData: FormData
): Promise<ActionResult> {
    const code = String(formData.get("code") ?? "")
        .trim()
        .toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(code)) {
        return {
            ok: false,
            message: "Invite code is 8 letters or digits.",
        };
    }

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, message: "You are signed out." };

    const existing = await ownTeamId(supabase, user.id);
    if (existing) {
        const { data: current } = await supabase
            .from("teams")
            .select("name")
            .eq("id", existing)
            .maybeSingle();
        return {
            ok: false,
            message: `You are already in "${current?.name ?? "a team"}". Leave it first.`,
        };
    }

    const { data: team } = await supabase
        .from("teams")
        .select("id, name")
        .eq("invite_code", code)
        .maybeSingle();
    if (!team) {
        return { ok: false, message: "No team uses that code." };
    }

    const { error } = await supabase
        .from("team_members")
        .insert({ team_id: team.id, user_id: user.id, role: "member" });
    if (error) {
        console.error("joinTeam error:", error.message);
        return { ok: false, message: "Could not save. Try again." };
    }

    revalidatePath(PATH);
    return { ok: true, message: `Joined "${team.name}".` };
}
