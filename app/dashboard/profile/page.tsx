import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import styles from "../dashboard.module.css";

export default async function Profile() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return (
            <section className={styles.box}>
                <h2>Profile</h2>
                <p>You are not signed in.</p>
            </section>
        );
    }

    // NOTE (Phase 2): prefer the KERN users row; fall back to auth metadata.
    const { data: profileRow } = await supabase
        .from("users")
        .select("discord_name, avatar_url, cf_handle, cf_verified")
        .eq("id", user.id)
        .maybeSingle();

    const metadata = user.user_metadata ?? {};
    const avatarUrl =
        (typeof profileRow?.avatar_url === "string" && profileRow.avatar_url) ||
        (typeof metadata.avatar_url === "string" ? metadata.avatar_url : null) ||
        null;
    const displayName =
        (typeof profileRow?.discord_name === "string" && profileRow.discord_name) ||
        metadata.full_name ||
        metadata.user_name ||
        user.email ||
        "there";
    const initial = displayName.charAt(0).toUpperCase();

    return (
        <section className={styles.box}>
            <span className={styles.avatar}>
                {avatarUrl ? (
                    <Image
                        src={avatarUrl}
                        alt={`${displayName}'s Discord avatar`}
                        width={88}
                        height={88}
                        className={styles.avatarImage}
                    />
                ) : (
                    initial
                )}
            </span>
            <h2>{displayName}</h2>
            <p>{user.email}</p>
            {profileRow?.cf_handle && (
                <p>
                    Codeforces: <strong>{profileRow.cf_handle}</strong>{" "}
                    {profileRow.cf_verified ? (
                        <span className={styles.verifiedBadge}>Verified</span>
                    ) : (
                        <span>Not verified</span>
                    )}
                </p>
            )}
        </section>
    );
}
