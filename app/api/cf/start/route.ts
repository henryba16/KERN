import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { CfError, getCfUser } from "@/lib/codeforces/user-info";

export async function POST(request: Request) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }

    const { handle } = await request.json();
    const clean = String(handle ?? "").trim();

    if (clean.length === 0) {
        return NextResponse.json({ error: "Handle is required." }, { status: 400 });
    }

    // Validate against Codeforces before writing anything.
    try {
        await getCfUser(clean);
    } catch (err) {
        if (err instanceof CfError && err.code === "HANDLE_NOT_FOUND") {
            return NextResponse.json({ error: err.message }, { status: 404 });
        }

        return NextResponse.json(
            { error: "Codeforces is unreachable. Try again later." },
            { status: 502 }
        );
    }

    const token = `KERN-${randomBytes(3).toString("hex").toUpperCase()}`;
    const metadata = user.user_metadata ?? {};

    try {
        const admin = createServiceRoleClient();

        const { error } = await admin.from("users").upsert(
            {
                id: user.id,
                discord_id: metadata.provider_id ?? metadata.sub ?? user.id,
                discord_name:
                    metadata.full_name ?? metadata.user_name ?? metadata.name ?? null,
                avatar_url:
                    typeof metadata.avatar_url === "string" ? metadata.avatar_url : null,
                // New handle resets verification; re-verify via /api/cf/check.
                cf_handle: clean,
                cf_verify_token: token,
                cf_verified: false,
                updated_at: new Date().toISOString(),
            },
            { onConflict: "id" }
        );

        if (error) {
            console.error("CF start upsert error:", error.message);
            return NextResponse.json({ error: "Could not save handle." }, { status: 500 });
        }
    } catch (err) {
        console.error("CF start error:", err);
        return NextResponse.json(
            { error: "Verification service is not configured." },
            { status: 500 }
        );
    }

    return NextResponse.json({ token });
}
