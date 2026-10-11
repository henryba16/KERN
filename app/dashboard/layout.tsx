import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import styles from "./dashboard.module.css";

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    // NOTE (Phase 2): prefer the KERN users row; fall back to auth metadata.
    const { data: profileRow } = user
        ? await supabase
              .from("users")
              .select("discord_name, avatar_url")
              .eq("id", user.id)
              .maybeSingle()
        : { data: null };

    const metadata = user?.user_metadata ?? {};
    const displayName =
        (typeof profileRow?.discord_name === "string" && profileRow.discord_name) ||
        metadata.full_name ||
        metadata.user_name ||
        user?.email ||
        "there";
    const initial = displayName.charAt(0).toUpperCase();
    const avatarUrl =
        (typeof profileRow?.avatar_url === "string" && profileRow.avatar_url) ||
        (typeof metadata.avatar_url === "string" ? metadata.avatar_url : null) ||
        null;

    return (
        <div className={styles.layout}>

            <header className={styles.header}>
                <Link href="/" className={styles.terminal}>
                    KERN TERMINAL
                </Link>

                <span className={styles.welcome}>Welcome back, {displayName}</span>

                <Link
                    href="/dashboard/profile"
                    className={styles.userButton}
                    aria-label="Profile"
                    title="Profile"
                >
                    {avatarUrl ? (
                        <Image
                            src={avatarUrl}
                            alt={`${displayName}'s Discord avatar`}
                            width={64}
                            height={64}
                            className={styles.userAvatar}
                        />
                    ) : (
                        initial
                    )}
                </Link>
            </header>

            <div className={styles.body}>

                <aside className={styles.sidebar}>
                    <nav>
                        <Link href="/dashboard">Dashboard</Link>
                        <Link href="/dashboard/team">Team</Link>
                        <Link href="/dashboard/verify">Verify CF</Link>
                    </nav>
                </aside>

                <main className={styles.content}>
                    {children}
                </main>

            </div>

        </div>
    );
}
