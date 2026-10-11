"use client";

import { useActionState } from "react";
import { createTeam, joinTeam, type ActionResult } from "./actions";
import styles from "../dashboard.module.css";

const EMPTY: ActionResult = { ok: true, message: "" };

export default function TeamForms() {
    const [createState, createAction, createPending] = useActionState(
        createTeam,
        EMPTY
    );
    const [joinState, joinAction, joinPending] = useActionState(
        joinTeam,
        EMPTY
    );

    return (
        <>
            <section className={styles.box}>
                <h2>Create a team</h2>
                <form action={createAction}>
                    <input
                        name="name"
                        placeholder="e.g. CPP Fighters"
                        maxLength={40}
                        autoComplete="off"
                    />
                    <button type="submit" disabled={createPending}>
                        {createPending ? "Creating…" : "Create"}
                    </button>
                </form>
                {!createState.ok && createState.message ? (
                    <p>{createState.message}</p>
                ) : null}
            </section>
            <section className={styles.box}>
                <h2>Join with code</h2>
                <form action={joinAction}>
                    <input
                        name="code"
                        placeholder="e.g. XK7Q2M9P"
                        maxLength={8}
                        autoComplete="off"
                    />
                    <button type="submit" disabled={joinPending}>
                        {joinPending ? "Joining…" : "Join"}
                    </button>
                </form>
                {!joinState.ok && joinState.message ? (
                    <p>{joinState.message}</p>
                ) : null}
            </section>
        </>
    );
}
