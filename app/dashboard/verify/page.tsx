import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getUserInfo } from "@/lib/codeforces/client";
import styles from "../dashboard.module.css";
import AvatarImage from "./AvatarImage";
import VerifyForm from "./VerifyForm";
import { removeHandle } from "./actions";

export default async function Verify() {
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
        .select("cf_handle, cf_verified, cf_verify_token, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

    if (row?.cf_verified && row.cf_handle) {
        const info = await getUserInfo(row.cf_handle);
        return (
            <>
                <Link href="/dashboard" className={styles.backLink}>
                    ← Dashboard
                </Link>
                <section className={styles.boxWide}>
                <div className={styles.cardHead}>
                    <h2>Codeforces</h2>
                    <form action={removeHandle}>
                        <button
                            type="submit"
                            className={styles.dangerGhost}
                            aria-label="Remove Codeforces"
                        >
                            Remove
                        </button>
                    </form>
                </div>
                <div className={styles.identityRow}>
                    <AvatarImage
                        src={row.avatar_url ?? info?.avatar ?? ""}
                        handle={row.cf_handle}
                    />
                    <div className={styles.identityText}>
                        <p className={styles.identityHandle}>{row.cf_handle}</p>
                        <span className={styles.pill}>Verified</span>
                    </div>
                </div>
                {info?.rating != null ? (
                    <p>
                        Rating: {info.rating}
                        {info.rank ? ` (${info.rank})` : ""}
                    </p>
                ) : (
                    <p>Stats unavailable — Codeforces is unreachable.</p>
                )}
                <p>
                    <a
                        href={`https://codeforces.com/profile/${row.cf_handle}`}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.historyName}
                    >
                        View on Codeforces →
                    </a>
                </p>
                <p>
                    <Link href="/dashboard/profile" className={styles.historyName}>
                        Full stats on your Profile →
                    </Link>
                </p>
            </section>
            </>
        );
    }

    return (
        <>
            <Link href="/dashboard" className={styles.backLink}>
                ← Dashboard
            </Link>
            <VerifyForm
                row={
                    row
                        ? {
                              cf_handle: row.cf_handle,
                              cf_verify_token: row.cf_verify_token,
                          }
                        : null
                }
            />
        </>
    );
}
