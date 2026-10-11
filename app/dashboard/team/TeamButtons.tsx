"use client";

import { useActionState } from "react";
import { leaveTeam, regenerateCode, type ActionResult } from "./actions";
import styles from "../dashboard.module.css";

const EMPTY: ActionResult = { ok: true, message: "" };

export default function TeamButtons({
    teamName,
    isOwner,
}: {
    teamName: string;
    isOwner: boolean;
}) {
    const [leaveState, leaveAction, leavePending] = useActionState(
        leaveTeam,
        EMPTY
    );
    const [regenState, regenAction, regenPending] = useActionState(
        regenerateCode,
        EMPTY
    );

    const message =
        (!leaveState.ok && leaveState.message) ||
        (!regenState.ok && regenState.message) ||
        regenState.message ||
        "";

    return (
        <>
            <div className={styles.cardHead}>
                <h2 className={styles.teamTitle}>{teamName}</h2>
                <div>
                    {isOwner ? (
                        <form action={regenAction}>
                            <button
                                type="submit"
                                className={styles.dangerGhost}
                                disabled={regenPending}
                            >
                                {regenPending
                                    ? "Regenerating…"
                                    : "Regenerate code"}
                            </button>
                        </form>
                    ) : (
                        <form action={leaveAction}>
                            <button
                                type="submit"
                                className={styles.dangerGhost}
                                disabled={leavePending}
                            >
                                {leavePending ? "Leaving…" : "Leave team"}
                            </button>
                        </form>
                    )}
                </div>
            </div>
            {message ? <p>{message}</p> : null}
        </>
    );
}
