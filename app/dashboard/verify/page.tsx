import { createClient } from "@/lib/supabase/server";
import styles from "../dashboard.module.css";
import VerifyForm from "./verify-form";

export default async function Verify() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return (
            <section className={styles.box}>
                <h2>Verify Codeforces</h2>
                <p>You are not signed in.</p>
            </section>
        );
    }

    const { data: profileRow } = await supabase
        .from("users")
        .select("cf_handle, cf_verified")
        .eq("id", user.id)
        .maybeSingle();

    return (
        <>
            <section className={styles.box}>
                <h2>Verify Codeforces</h2>
                {profileRow?.cf_handle ? (
                    <p>
                        Handle: <strong>{profileRow.cf_handle}</strong>{" "}
                        {profileRow.cf_verified ? (
                            <span className={styles.verifiedBadge}>Verified</span>
                        ) : (
                            <span>Not verified yet</span>
                        )}
                    </p>
                ) : (
                    <p>No Codeforces handle linked yet.</p>
                )}
            </section>

            <section className={styles.box}>
                <h2>Link handle</h2>
                <VerifyForm
                    initialHandle={profileRow?.cf_handle ?? null}
                    isVerified={profileRow?.cf_verified === true}
                />
            </section>
        </>
    );
}
