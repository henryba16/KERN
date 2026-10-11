import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);

    const code = searchParams.get("code");

    if (!code) {
        return NextResponse.redirect(`${origin}/`);
    }

    const supabase = await createClient();

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
        console.error("Auth callback error:", error.message);

        return NextResponse.redirect(`${origin}/`);
    }

    // Best-effort: persist Discord identity. Never break login on DB errors.
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (user) {
        const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
        const str = (v: unknown) =>
            typeof v === "string" && v.length > 0 ? v : undefined;

        const { error: upsertError } = await supabase.from("users").upsert(
            {
                id: user.id,
                discord_id:
                    str(meta.provider_id) ?? str(meta.sub) ?? user.id,
                discord_name:
                    str(meta.full_name) ??
                    str(meta.name) ??
                    str(meta.preferred_username) ??
                    user.email ??
                    "Unknown",
                avatar_url:
                    str(meta.avatar_url) ?? str(meta.picture) ?? null,
                updated_at: new Date().toISOString(),
            },
            { onConflict: "id" }
        );

        if (upsertError) {
            console.error("Profile upsert error:", upsertError.message);
        }
    }

    // Persist the KERN profile row (create-or-update). Never blocks login.
    try {
        const {
            data: { user: sessionUser },
        } = await supabase.auth.getUser();

        if (sessionUser) {
            const metadata = sessionUser.user_metadata ?? {};

            await supabase.from("users").upsert(
                {
                    id: sessionUser.id,
                    discord_id:
                        metadata.provider_id ?? metadata.sub ?? sessionUser.id,
                    discord_name:
                        metadata.full_name ??
                        metadata.user_name ??
                        metadata.name ??
                        null,
                    avatar_url:
                        typeof metadata.avatar_url === "string"
                            ? metadata.avatar_url
                            : null,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: "id" }
            );
        }
    } catch (upsertError) {
        console.error("Profile upsert error:", upsertError);
    }

    return NextResponse.redirect(`${origin}/dashboard`);
}