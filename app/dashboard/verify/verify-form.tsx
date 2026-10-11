"use client";

import { useState } from "react";

type CheckResult =
    | { verified: true; rating: number | null; rank: string | null }
    | { verified: false };

export default function VerifyForm({
    initialHandle,
    isVerified,
}: {
    initialHandle: string | null;
    isVerified: boolean;
}) {
    const [handle, setHandle] = useState(initialHandle ?? "");
    const [token, setToken] = useState<string | null>(null);
    const [result, setResult] = useState<CheckResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function start() {
        setBusy(true);
        setError(null);
        setResult(null);

        try {
            const res = await fetch("/api/cf/start", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ handle }),
            });
            const body = await res.json();

            if (!res.ok) {
                setError(body.error ?? "Could not start verification.");
                return;
            }

            setToken(body.token);
        } catch {
            setError("Network error. Try again.");
        } finally {
            setBusy(false);
        }
    }

    async function check() {
        setBusy(true);
        setError(null);

        try {
            const res = await fetch("/api/cf/check", { method: "POST" });
            const body = await res.json();

            if (!res.ok) {
                setError(body.error ?? "Could not check verification.");
                return;
            }

            setResult(body);
        } catch {
            setError("Network error. Try again.");
        } finally {
            setBusy(false);
        }
    }

    if (isVerified && !token) {
        return <p>Your Codeforces account is verified.</p>;
    }

    return (
        <>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    start();
                }}
            >
                <input
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    placeholder="Codeforces handle"
                    autoComplete="off"
                />
                <button type="submit" disabled={busy || handle.trim().length === 0}>
                    {busy ? "Working…" : "Get verification token"}
                </button>
            </form>

            {error && <p>{error}</p>}

            {token && (
                <>
                    <p>
                        Paste this token into your Codeforces organization
                        field, then press Check:
                    </p>
                    <p>
                        <strong>{token}</strong>
                    </p>
                    <button onClick={check} disabled={busy}>
                        {busy ? "Checking…" : "Check verification"}
                    </button>
                    <p>
                        Codeforces can take a few minutes to show profile
                        edits. If it fails, wait and press Check again.
                    </p>
                </>
            )}

            {result && result.verified && (
                <p>
                    Verified{result.rating != null && ` — rating ${result.rating}`}
                    {result.rank && ` (${result.rank})`}.
                </p>
            )}

            {result && !result.verified && (
                <p>Token not found on your Codeforces profile yet.</p>
            )}
        </>
    );
}
