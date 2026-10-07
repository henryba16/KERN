import {
    getUserInfo,
    getUserRating,
    getUserSubmissions,
} from "@/lib/codeforces/client";
import { buildHeatmap, summarizeActivity } from "@/lib/codeforces/stats";
import styles from "../dashboard.module.css";
import ActivityHeatmap from "./ActivityHeatmap";
import AvatarImage from "./AvatarImage";
import RatingGraph from "./RatingGraph";

const RANK_CLASSES: Record<string, string> = {
    newbie: "rank-newbie",
    pupil: "rank-pupil",
    specialist: "rank-specialist",
    expert: "rank-expert",
    "candidate master": "rank-candidate-master",
    master: "rank-master",
    "international master": "rank-international-master",
    grandmaster: "rank-grandmaster",
    "international grandmaster": "rank-international-grandmaster",
    "legendary grandmaster": "rank-legendary-grandmaster",
};

// Full Codeforces showcase: identity, rating, graph, activity.
// Shared by the profile tab (and later the team tab).
export default async function CfShowcase({
    handle,
    avatarUrl,
}: {
    handle: string;
    avatarUrl: string | null;
}) {
    const [info, history, submissions] = await Promise.all([
        getUserInfo(handle),
        getUserRating(handle),
        getUserSubmissions(handle),
    ]);
    const rankClass =
        (info?.rank ? RANK_CLASSES[info.rank] : undefined) ?? "rank-newbie";
    const recent = history ? history.slice(-8).reverse() : null;
    const graphPoints = (history ?? []).map((c) => ({
        t: c.ratingUpdateTimeSeconds,
        rating: c.newRating,
        contestName: c.contestName,
        rank: c.rank,
        delta: c.newRating - c.oldRating,
    }));
    // eslint-disable-next-line react-hooks/immutability -- Server Component: evaluated fresh per request, never re-rendered.
    const nowMs = Date.now();
    const summary = submissions ? summarizeActivity(submissions, nowMs) : null;
    const heatmap = summary ? buildHeatmap(summary.daily, nowMs) : null;

    return (
        <section className={styles.boxWide}>
            <div className={styles.identityRow}>
                <AvatarImage
                    src={avatarUrl ?? info?.avatar ?? ""}
                    handle={handle}
                />
                <div className={styles.identityText}>
                    <p className={styles.identityHandle}>{handle}</p>
                    <span className={styles.pill}>Verified</span>
                </div>
            </div>
            {info?.rating != null ? (
                <div className={styles.factList}>
                    <div className={styles.factRow}>
                        <span className={styles.factLabel}>Rating</span>
                        <span className={styles.factValue}>{info.rating}</span>
                    </div>
                    {info.rank ? (
                        <div className={styles.factRow}>
                            <span className={styles.factLabel}>Rank</span>
                            <span
                                className={`${styles.factValueRank} ${styles[rankClass]}`}
                            >
                                {info.rank}
                            </span>
                        </div>
                    ) : null}
                </div>
            ) : null}
            {info?.rating == null ? (
                <p>Stats unavailable — Codeforces is unreachable.</p>
            ) : null}
            <div className={styles.historySection}>
                <p className={styles.historyTitle}>Rating history</p>
                {recent == null ? (
                    <p>History unavailable — Codeforces is unreachable.</p>
                ) : recent.length === 0 ? (
                    <p>No rated contests yet.</p>
                ) : (
                    <RatingGraph points={graphPoints} />
                )}
            </div>
            <div className={styles.historySection}>
                <p className={styles.historyTitle}>Activity</p>
                {summary && heatmap ? (
                    <ActivityHeatmap summary={summary} heatmap={heatmap} />
                ) : (
                    <p>Activity unavailable — Codeforces is unreachable.</p>
                )}
            </div>
        </section>
    );
}
