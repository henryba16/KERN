import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);

    const code = searchParams.get("code");

    if (!code) {
        return NextResponse.redirect(`${origin}/auth`);
    }

    const supabase = await createClient();

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
        console.error("Auth callback error:", error.message);

        return NextResponse.redirect(`${origin}/auth`);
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