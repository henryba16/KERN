"use client";

import { useState } from "react";
import styles from "../dashboard.module.css";

// Codeforces avatar URLs occasionally 503 (stale/missing files on their
// CDN). Hide the broken image and fall back to the handle initial.
export default function AvatarImage({
    src,
    handle,
    large = false,
}: {
    src: string;
    handle: string;
    large?: boolean;
}) {
    const [failed, setFailed] = useState(false);

    if (!src || failed) {
        return (
            <span
                className={
                    large ? styles.identityInitialLarge : styles.identityInitial
                }
                aria-hidden="true"
            >
                {(handle.trim().charAt(0) || "?").toUpperCase()}
            </span>
        );
    }

    const size = large ? 72 : 48;

    return (
        // Plain img avoids Next.js remote-image config.
        <img
            src={src}
            alt=""
            width={size}
            height={size}
            className={large ? styles.profileAvatarLarge : styles.identityAvatar}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
        />
    );
}
