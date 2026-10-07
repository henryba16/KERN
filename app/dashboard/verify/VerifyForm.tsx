"use client";

import { useActionState, useState } from "react";
import {
    checkVerification,
    removeHandle,
    saveHandle,
    type ActionResult,
} from "./actions";
import styles from "../dashboard.module.css";

const EMPTY: ActionResult = { ok: true, message: "" };

export interface VerifyRow {
    cf_handle: string | null;
    cf_verify_token: string | null;
}

export default function VerifyForm({ row }: { row: VerifyRow | null }) {
    const [saveState, saveAction, savePending] = useActionState(
        saveHandle,
        EMPTY
    );
    const [checkState, checkAction, checkPending] = useActionState(
        checkVerification,
        EMPTY
    );
    const [editing, setEditing] = useState(false);

    const showForm = editing || !row?.cf_verify_token;

    if (showForm) {
        return (
            <section className={styles.boxWide}>
                <h2>Codeforces</h2>
                <p>Enter your Codeforces handle to get a verification token.</p>
                <form
                    action={async (fd: FormData) => {
                        setEditing(false);
                        saveAction(fd);
                    }}
                >
                    <input
                        name="handle"
                        defaultValue={row?.cf_handle ?? ""}
                        placeholder="e.g. tourist"
                        maxLength={30}
                        autoComplete="off"
                    />
                    <button type="submit" disabled={savePending}>
                        {savePending ? "Saving…" : "Get token"}
                    </button>
                </form>
                {!saveState.ok && saveState.message ? (
                    <p>{saveState.message}</p>
                ) : null}
            </section>
        );
    }

    return (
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
            <p>
                Handle: <strong>{row?.cf_handle}</strong>
            </p>
            <p>
                Your token:{" "}
                <code className={styles.token}>{row?.cf_verify_token}</code>
            </p>
            <ol className={styles.steps}>
                <li>On Codeforces, click your profile → Settings</li>
                <li>Open the Social tab</li>
                <li>Paste the token into Last name → Save</li>
                <li>Come back here and press Check now</li>
            </ol>
            <form action={checkAction}>
                <button type="submit" disabled={checkPending}>
                    {checkPending ? "Checking…" : "I've set it — Check now"}
                </button>
            </form>
            {!checkState.ok && checkState.message ? (
                <p>{checkState.message}</p>
            ) : null}
            {checkState.ok && checkState.message ? (
                <p>{checkState.message}</p>
            ) : null}
            <p>
                <button type="button" onClick={() => setEditing(true)}>
                    Use a different handle
                </button>
            </p>
        </section>
    );
}
