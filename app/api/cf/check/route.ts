import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { CfError, getCfUser } from "@/lib/codeforces/user-info";

export async function POST() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }

    let admin;
    try {
        admin = createServiceRoleClient();
    } catch (err) {
        console.error("CF check error:", err);
        return NextResponse.json(
            { error: "Verification service is not configured." },
            { status: 500 }
        );
    }

    const { data: row } = await admin
        .from("users")
        .select("cf_handle, cf_verify_token")
        .eq("id", user.id)
        .maybeSingle();

    if (!row?.cf_handle || !row?.cf_verify_token) {
        return NextResponse.json({ verified: false });
    }

    let cf;
    try {
        cf = await getCfUser(row.cf_handle);
    } catch (err) {
        if (err instanceof CfError) {
            console.error("CF check lookup error:", err.code, err.message);
        }
        return NextResponse.json({ verified: false });
    }

    if ((cf.organization ?? "").trim() !== row.cf_verify_token) {
        return NextResponse.json({ verified: false });
    }

    const { error } = await admin
        .from("users")
        .update({
            cf_verified: true,
            cf_verify_token: null,
            updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

    if (error) {
        console.error("CF check update error:", error.message);
        return NextResponse.json({ error: "Could not save verification." }, { status: 500 });
    }

    return NextResponse.json({ verified: true, rating: cf.rating, rank: cf.rank });
}
