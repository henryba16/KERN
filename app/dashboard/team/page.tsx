import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import styles from "../dashboard.module.css";
import TeamForms from "./TeamForms";

export default async function Team() {
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    // Proxy guards /dashboard; redirect home if the session is gone.
    if (!user) {
        redirect("/");
    }

    const { data: membership } = await supabase
        .from("team_members")
        .select("team_id")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();

    let teamName: string | null = null;
    let inviteCode: string | null = null;
    if (membership) {
        const { data: team } = await supabase
            .from("teams")
            .select("name, invite_code")
            .eq("id", membership.team_id)
            .maybeSingle();
        teamName = team?.name ?? null;
        inviteCode = team?.invite_code ?? null;
    }

    return (
        <>
            <Link href="/dashboard" className={styles.backLink}>
                ← Dashboard
            </Link>
            {teamName ? (
                <section className={styles.box}>
                    <h2>{teamName}</h2>
                    {inviteCode ? (
                        <p>
                            Invite code:{" "}
                            <code className={styles.token}>
                                {inviteCode}
                            </code>
                        </p>
                    ) : null}
                    <p>
                        Roster and members arrive in the next pass — your
                        membership is saved.
                    </p>
                </section>
            ) : (
                <TeamForms />
            )}
        </>
    );
}
