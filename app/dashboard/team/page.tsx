import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getUserInfo } from "@/lib/codeforces/client";
import styles from "../dashboard.module.css";
import TeamForms from "./TeamForms";
import TeamButtons from "./TeamButtons";

const LEADERBOARD_CAP = 20;
const STANDINGS_CAP = 25;

interface MemberRow {
    userId: string;
    role: string;
    name: string | null;
    cfHandle: string | null;
    cfVerified: boolean;
    rating: number | null;
    rank: string | null;
}

interface TeamStanding {
    teamId: string;
    name: string;
    avgRating: number | null;
    ratedCount: number;
    memberCount: number;
}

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
    let isOwner = false;
    let roster: MemberRow[] = [];
    let standings: TeamStanding[] = [];

    if (membership) {
        const { data: team } = await supabase
            .from("teams")
            .select("name, invite_code, owner_id")
            .eq("id", membership.team_id)
            .maybeSingle();
        teamName = team?.name ?? null;
        inviteCode = team?.invite_code ?? null;
        isOwner = team?.owner_id === user.id;

        const { data: members } = await supabase
            .from("team_members")
            .select("user_id, role")
            .eq("team_id", membership.team_id)
            .order("joined_at", { ascending: true });

        const ids = (members ?? []).map((m) => m.user_id);
        const { data: profiles } = ids.length
            ? await supabase
                  .from("team_profiles")
                  .select("id, discord_name, cf_handle, cf_verified")
                  .in("id", ids)
            : { data: null };

        // Leaderboard: fetch CF profile per unique handle (cached 1h
        // server-side in getUserInfo), sort rated members by rating.
        const uniqueHandles = [
            ...new Set(
                (profiles ?? [])
                    .map((p) => p.cf_handle)
                    .filter((h): h is string => typeof h === "string" && h.length > 0)
            ),
        ];
        const infos = await Promise.all(uniqueHandles.map((h) => getUserInfo(h)));
        const infoByHandle = new Map(
            uniqueHandles.map((h, i) => [h, infos[i]] as const)
        );

        roster = (members ?? []).map((m) => {
            const profile = profiles?.find((p) => p.id === m.user_id);
            const info = profile?.cf_handle
                ? infoByHandle.get(profile.cf_handle) ?? null
                : null;
            return {
                userId: m.user_id,
                role: m.role,
                name: profile?.discord_name ?? null,
                cfHandle: profile?.cf_handle ?? null,
                cfVerified: profile?.cf_verified === true,
                rating: info?.rating ?? null,
                rank: info?.rank ?? null,
            };
        });
        roster.sort((a, b) => {
            if (a.rating !== null && b.rating !== null) return b.rating - a.rating;
            if (a.rating !== null) return -1;
            if (b.rating !== null) return 1;
            return 0;
        });

        // Team-vs-team: all teams + all members' handles (the handles view
        // exposes no Discord identity). Aggregate avg of rated members.
        const [{ data: allTeams }, { data: allHandles }] = await Promise.all([
            supabase.from("teams").select("id, name"),
            supabase.from("team_member_handles").select("team_id, cf_handle"),
        ]);

        const ratedHandles = [
            ...new Set(
                (allHandles ?? [])
                    .map((h) => h.cf_handle)
                    .filter((h): h is string => typeof h === "string" && h.length > 0)
            ),
        ].slice(0, LEADERBOARD_CAP * 3);
        const teamInfos = await Promise.all(
            ratedHandles.map((h) => getUserInfo(h))
        );
        const ratingByHandle = new Map(
            ratedHandles.map((h, i) => [h, teamInfos[i]?.rating ?? null] as const)
        );

        const byTeam = new Map<
            string,
            { ratingSum: number; rated: number; members: number }
        >();
        for (const h of allHandles ?? []) {
            const agg = byTeam.get(h.team_id) ?? { ratingSum: 0, rated: 0, members: 0 };
            agg.members += 1;
            const rating = h.cf_handle ? ratingByHandle.get(h.cf_handle) : null;
            if (rating !== null && rating !== undefined) {
                agg.ratingSum += rating;
                agg.rated += 1;
            }
            byTeam.set(h.team_id, agg);
        }

        standings = (allTeams ?? [])
            .map((t) => {
                const agg = byTeam.get(t.id);
                return {
                    teamId: t.id,
                    name: t.name,
                    avgRating:
                        agg && agg.rated > 0
                            ? Math.round(agg.ratingSum / agg.rated)
                            : null,
                    ratedCount: agg?.rated ?? 0,
                    memberCount: agg?.members ?? 0,
                };
            })
            .sort((a, b) => {
                if (a.avgRating !== null && b.avgRating !== null)
                    return b.avgRating - a.avgRating;
                if (a.avgRating !== null) return -1;
                if (b.avgRating !== null) return 1;
                return 0;
            })
            .slice(0, STANDINGS_CAP);
    }

    return (
        <>
            <Link href="/dashboard" className={styles.backLink}>
                ← Dashboard
            </Link>
            {teamName ? (
                <>
                    <section className={styles.box}>
                        <TeamButtons teamName={teamName} isOwner={isOwner} />
                        {inviteCode ? (
                            <p>
                                Invite code:{" "}
                                <code className={styles.token}>
                                    {inviteCode}
                                </code>
                            </p>
                        ) : null}
                    </section>
                    <section className={styles.box}>
                        <h2>Members ({roster.length})</h2>
                        <div>
                            {roster.map((member, index) => (
                                <div
                                    key={member.userId}
                                    className={styles.rosterRow}
                                >
                                    <span className={styles.rosterWho}>
                                        <span className={styles.standingsRank}>
                                            {index + 1}.
                                        </span>
                                        <span className={styles.rosterName}>
                                            {member.name ?? "Unknown member"}
                                            {member.userId === user.id ? (
                                                <span
                                                    className={styles.rosterYou}
                                                >
                                                    you
                                                </span>
                                            ) : null}
                                        </span>
                                        {member.cfHandle ? (
                                            <code className={styles.token}>
                                                {member.cfHandle}
                                            </code>
                                        ) : null}
                                        {member.cfVerified ? (
                                            <span className={styles.pill}>
                                                Verified
                                            </span>
                                        ) : null}
                                        {member.rating !== null ? (
                                            <span
                                                className={styles.historyRating}
                                            >
                                                {member.rating}
                                                {member.rank
                                                    ? ` (${member.rank})`
                                                    : ""}
                                            </span>
                                        ) : (
                                            <span
                                                className={styles.standingsCount}
                                            >
                                                unrated
                                            </span>
                                        )}
                                    </span>
                                    <span
                                        className={`${styles.roleTag} ${
                                            member.role === "owner"
                                                ? styles.roleOwner
                                                : styles.roleMember
                                        }`}
                                    >
                                        {member.role}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                    <section className={styles.boxWide}>
                        <h2>Team Standings</h2>
                        {standings.length === 0 ? (
                            <p>No teams yet.</p>
                        ) : (
                            standings.map((standing, index) => (
                                <div
                                    key={standing.teamId}
                                    className={`${styles.standingsRow} ${
                                        standing.teamId === membership?.team_id
                                            ? styles.standingsRowSelf
                                            : ""
                                    }`}
                                >
                                    <span className={styles.standingsRank}>
                                        {index + 1}.
                                    </span>
                                    <span className={styles.standingsName}>
                                        {standing.name}
                                    </span>
                                    <span className={styles.standingsAvg}>
                                        {standing.avgRating !== null
                                            ? `avg ${standing.avgRating}`
                                            : "—"}
                                    </span>
                                    <span className={styles.standingsCount}>
                                        {standing.ratedCount}/
                                        {standing.memberCount} rated
                                    </span>
                                </div>
                            ))
                        )}
                    </section>
                </>
            ) : (
                <TeamForms />
            )}
        </>
    );
}
