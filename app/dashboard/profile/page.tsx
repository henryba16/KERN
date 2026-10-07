import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import AvatarImage from "../verify/AvatarImage";
import CfShowcase from "../verify/CfShowcase";
import styles from "../dashboard.module.css";

const str = (v: unknown) =>
    typeof v === "string" && v.length > 0 ? v : undefined;

export default async function Profile() {
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    // Proxy guards /dashboard; redirect home if the session is gone.
    if (!user) {
        redirect("/");
    }

    const { data: row } = await supabase
        .from("users")
        .select(
            "discord_id, discord_name, avatar_url, created_at, cf_handle, cf_verified"
        )
        .eq("id", user.id)
        .maybeSingle();

    let profile = row;
    // Backfill for sessions created before the callback upsert shipped.
    if (!profile) {
        const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
        await supabase.from("users").upsert(
            {
                id: user.id,
                discord_id: str(meta.provider_id) ?? str(meta.sub) ?? user.id,
                discord_name:
                    str(meta.full_name) ??
                    str(meta.name) ??
                    str(meta.preferred_username) ??
                    user.email ??
                    "Unknown",
                avatar_url: str(meta.avatar_url) ?? str(meta.picture) ?? null,
                updated_at: new Date().toISOString(),
            },
            { onConflict: "id" }
        );
        const { data } = await supabase
            .from("users")
            .select(
                "discord_id, discord_name, avatar_url, created_at, cf_handle, cf_verified"
            )
            .eq("id", user.id)
            .maybeSingle();
        profile = data;
    }

    if (!profile) {
        return (
            <>
                <Link href="/dashboard" className={styles.backLink}>
                    ← Dashboard
                </Link>
                <section className={styles.box}>
                    <h2>Profile</h2>
                    <p>Profile unavailable. Try logging out and back in.</p>
                </section>
            </>
        );
    }

    return (
        <>
            <Link href="/dashboard" className={styles.backLink}>
                ← Dashboard
            </Link>
            <section className={styles.box}>
            {profile.avatar_url ? (
                <AvatarImage
                    src={profile.avatar_url}
                    handle={profile.discord_name ?? "?"}
                    large
                />
            ) : null}
            <h2>{profile.discord_name ?? "Unknown"}</h2>
            <p>Discord ID: {profile.discord_id}</p>
            <p>
                Member since:{" "}
                {new Date(profile.created_at).toLocaleDateString()}
            </p>
            </section>
            {profile.cf_verified && profile.cf_handle ? (
                <CfShowcase
                    handle={profile.cf_handle}
                    avatarUrl={profile.avatar_url}
                />
            ) : (
                <section className={styles.box}>
                    <h2>Codeforces</h2>
                    <p>
                        <Link
                            href="/dashboard/verify"
                            className={styles.historyName}
                        >
                            Verify your Codeforces account →
                        </Link>
                    </p>
                </section>
            )}
        </>
    );
}
