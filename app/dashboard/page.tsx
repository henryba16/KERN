import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUpcomingContests } from "@/lib/codeforces/client";
import { getUnreadRatingChanges } from "@/lib/rating-notifications";
import { markNotificationsRead } from "./notifications/actions";
import styles from "./dashboard.module.css";

function formatStart(startSeconds: number): string {
    const start = new Date(startSeconds * 1000);
    const now = Date.now();
    const diffMs = start.getTime() - now;
    const days = Math.floor(diffMs / 86_400_000);
    const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
    const relative =
        diffMs < 0
            ? "live now"
            : days > 0
              ? `in ${days}d ${hours}h`
              : `in ${hours}h`;
    return `${start.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    })} (${relative})`;
}

function formatDuration(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default async function Dashboard() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    // Proxy guards /dashboard; redirect home if the session is gone.
    if (!user) {
        redirect("/");
    }

    const [contests, feed] = await Promise.all([
        getUpcomingContests(5),
        getUnreadRatingChanges(user.id),
    ]);

    return (
        <>
            <section className={styles.box}>
                <div className={styles.cardHead}>
                    <h2>What&apos;s new</h2>
                    {feed.unreadCount > 0 ? (
                        <form action={markNotificationsRead}>
                            <button type="submit" className={styles.dangerGhost}>
                                Mark all read
                            </button>
                        </form>
                    ) : null}
                </div>
                {!feed.handle ? (
                    <p>
                        <Link
                            href="/dashboard/verify"
                            className={styles.historyName}
                        >
                            Verify your Codeforces account →
                        </Link>{" "}
                        to see rating updates here.
                    </p>
                ) : feed.changes.length === 0 ? (
                    <p>No new rating changes yet.</p>
                ) : (
                    feed.changes.map((change) => {
                        const delta = change.newRating - change.oldRating;
                        return (
                            <p key={change.contestId} className={styles.historyRow}>
                                <span className={styles.historyName}>
                                    {change.contestName}
                                </span>
                                <span className={styles.historyRank}>
                                    rank {change.rank}
                                </span>
                                <span
                                    className={
                                        delta >= 0
                                            ? styles.deltaUp
                                            : styles.deltaDown
                                    }
                                >
                                    {delta >= 0 ? `+${delta}` : delta}
                                </span>
                                <span className={styles.historyRating}>
                                    → {change.newRating}
                                </span>
                            </p>
                        );
                    })
                )}
            </section>

            <section className={styles.box}>
                <h2>Upcoming Contests</h2>
                {contests === null ? (
                    <p>Codeforces is unreachable right now — try again later.</p>
                ) : contests.length === 0 ? (
                    <p>No upcoming contests scheduled.</p>
                ) : (
                    contests.map((contest) => (
                        <p key={contest.id} className={styles.historyRow}>
                            <span className={styles.historyName}>
                                <a
                                    href={`https://codeforces.com/contestRegistration/${contest.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    {contest.name} →
                                </a>
                            </span>
                            <span className={styles.historyRank}>
                                {formatStart(contest.startTimeSeconds)}
                            </span>
                            <span className={styles.historyRating}>
                                {formatDuration(contest.durationSeconds)}
                            </span>
                        </p>
                    ))
                )}
            </section>
        </>
    );
}
