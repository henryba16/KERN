"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import styles from "./dashboard.module.css";

function getDisplayName(user: User | null): string {
    if (!user) return "User";
    const meta = user.user_metadata ?? {};
    return (
        meta.full_name ??
        meta.name ??
        meta.user_name ??
        user.email ??
        "User"
    );
}

function getAvatarUrl(user: User | null): string | null {
    if (!user) return null;
    const meta = user.user_metadata ?? {};
    return meta.avatar_url ?? meta.picture ?? null;
}

export default function UserButton() {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const supabase = createClient();

        async function load() {
            const { data } = await supabase.auth.getUser();
            setUser(data.user);
            setLoading(false);
        }

        load();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null);
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    if (loading) {
        return <span className={styles.profileLoading} aria-hidden="true" />;
    }

    const name = getDisplayName(user);
    const avatarUrl = getAvatarUrl(user);
    const initial = (name.trim().charAt(0) || "?").toUpperCase();

    return (
        <Link
            href="/dashboard/profile"
            className={styles.profileLink}
            aria-label={`Go to profile of ${name}`}
            title={name}
        >
            {avatarUrl ? (
                // Plain img avoids Next.js remote-image config for Discord CDN URLs.
                <img
                    src={avatarUrl}
                    alt=""
                    width={36}
                    height={36}
                    className={styles.profileAvatar}
                    referrerPolicy="no-referrer"
                />
            ) : (
                <span className={styles.profileFallback} aria-hidden="true">
                    {initial}
                </span>
            )}
        </Link>
    );
}
