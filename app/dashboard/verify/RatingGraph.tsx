"use client";

// Banded Codeforces-style rating graph. Interactive layer is hover-only
// state, so the server render and the first client render are identical.
import { useRef, useState } from "react";
import styles from "../dashboard.module.css";

const W = 640;
const H = 240;
const PAD_L = 40;
const PAD_R = 12;
const PAD_T = 30;
const PAD_B = 26;

// [upper bound, band fill class] — fills live in the stylesheet so
// extensions rewriting inline colors can't break hydration.
const BANDS: [number, string][] = [
    [1200, "band0"],
    [1400, "band1"],
    [1600, "band2"],
    [1900, "band3"],
    [2100, "band4"],
    [2300, "band5"],
    [2400, "band6"],
    [2600, "band7"],
    [3000, "band8"],
    [3600, "band9"],
];

const MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const RANK_NAMES = [
    "newbie", "pupil", "specialist", "expert", "candidate master",
    "master", "international master", "grandmaster",
    "international grandmaster", "legendary grandmaster",
];

function rankNameForRating(rating: number): string {
    if (rating >= 3000) return RANK_NAMES[9];
    if (rating >= 2600) return RANK_NAMES[8];
    if (rating >= 2400) return RANK_NAMES[7];
    if (rating >= 2300) return RANK_NAMES[6];
    if (rating >= 2100) return RANK_NAMES[5];
    if (rating >= 1900) return RANK_NAMES[4];
    if (rating >= 1600) return RANK_NAMES[3];
    if (rating >= 1400) return RANK_NAMES[2];
    if (rating >= 1200) return RANK_NAMES[1];
    return RANK_NAMES[0];
}

function formatTime(t: number): string {
    const d = new Date(t * 1000);
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mm = String(d.getUTCMinutes()).padStart(2, "0");
    return `${MONTHS[d.getUTCMonth()]}/${d.getUTCDate()}/${d.getUTCFullYear()} ${hh}:${mm}`;
}

export interface RatingPoint {
    t: number;
    rating: number;
    contestName: string;
    rank: number;
    delta: number;
}

export default function RatingGraph({
    points,
}: {
    points: RatingPoint[];
}) {
    const [hovered, setHovered] = useState<number | null>(null);
    const [tip, setTip] = useState<{ x: number; y: number; side: string } | null>(
        null
    );
    const wrapRef = useRef<HTMLDivElement>(null);

    if (points.length < 2) return null;

    const maxR = Math.max(...points.map((p) => p.rating));
    const top = Math.max(1500, Math.ceil(maxR / 100) * 100 + 100);
    const t0 = points[0].t;
    const t1 = points[points.length - 1].t;
    const span = t1 - t0 || 1;

    const x = (t: number) =>
        PAD_L + ((t - t0) / span) * (W - PAD_L - PAD_R);
    const y = (v: number) =>
        PAD_T + (1 - v / top) * (H - PAD_T - PAD_B);

    const bounds = [0, ...BANDS.map(([upper]) => upper)];
    const bands = BANDS.map(([upper, fillClass], i) => {
        const from = Math.min(bounds[i], top);
        const to = Math.min(upper, top);
        return from < to ? { from, fillClass, upper } : null;
    }).filter(
        (b): b is { from: number; fillClass: string; upper: number } =>
            b !== null
    );

    const yTicks = [1200, 1400, 1600, 1900, 2100, 2300, 2400, 2600, 3000].filter(
        (v) => v <= top
    );
    const xTicks = Array.from({ length: 6 }, (_, i) => {
        const p = points[Math.round((i / 5) * (points.length - 1))];
        const d = new Date(p.t * 1000);
        return {
            x: x(p.t),
            label: `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
            anchor: (i === 0 ? "start" : i === 5 ? "end" : "middle") as
                | "start"
                | "middle"
                | "end",
        };
    });
    // Drop colliding labels (few contests → duplicate indices overlap).
    // The most recent tick always wins its slot.
    const keptTicks: typeof xTicks = [];
    for (const t of xTicks) {
        const last = keptTicks[keptTicks.length - 1];
        if (!last || t.x - last.x >= 70) {
            keptTicks.push(t);
        } else if (t === xTicks[xTicks.length - 1]) {
            keptTicks[keptTicks.length - 1] = t;
        }
    }

    const line = points
        .map((p) => `${x(p.t).toFixed(1)},${y(p.rating).toFixed(1)}`)
        .join(" ");

    const showTip = (
        e: React.MouseEvent<SVGCircleElement>,
        i: number
    ) => {
        const wrap = wrapRef.current?.getBoundingClientRect();
        const el = e.currentTarget.getBoundingClientRect();
        if (!wrap) return;
        const cx = el.left - wrap.left + el.width / 2;
        setHovered(i);
        setTip({
            x: cx,
            y: el.top - wrap.top,
            side:
                cx < 130 ? "left" : cx > wrap.width - 130 ? "right" : "center",
        });
    };
    const hideTip = () => {
        setHovered(null);
        setTip(null);
    };

    const hp = hovered != null ? points[hovered] : null;

    return (
        <div ref={wrapRef} className={styles.graphWrap}>
            <svg
                viewBox={`0 0 ${W} ${H}`}
                style={{ width: "100%", height: "auto", display: "block" }}
                aria-hidden="true"
            >
                {bands.map((b) => (
                    <rect
                        key={b.upper}
                        x={PAD_L}
                        y={y(b.upper)}
                        width={W - PAD_L - PAD_R}
                        height={Math.max(0, y(b.from) - y(b.upper))}
                        className={styles[b.fillClass]}
                        opacity={0.1}
                    />
                ))}
                {yTicks.map((v) => (
                    <text
                        key={v}
                        x={PAD_L - 6}
                        y={y(v) + 3.5}
                        textAnchor="end"
                        fontSize="10"
                        className={styles.graphTick}
                    >
                        {v}
                    </text>
                ))}
                {keptTicks.map((t, i) => (
                    <text
                        key={i}
                        x={t.x}
                        y={H - 8}
                        textAnchor={t.anchor}
                        fontSize="10"
                        className={styles.graphTick}
                    >
                        {t.label}
                    </text>
                ))}
                <polyline
                    points={line}
                    className={styles.graphLine}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                />
                {points.map((p, i) => (
                    <circle
                        key={i}
                        cx={x(p.t)}
                        cy={y(p.rating)}
                        r="3.5"
                        className={styles.graphDot}
                        strokeWidth="1.5"
                    />
                ))}
                {points.map((p, i) => (
                    <circle
                        key={`hit-${i}`}
                        cx={x(p.t)}
                        cy={y(p.rating)}
                        r="10"
                        className={styles.hitArea}
                        onMouseEnter={(e) => showTip(e, i)}
                        onMouseLeave={hideTip}
                    />
                ))}
            </svg>
            {hp && tip ? (
                <div
                    className={`${styles.graphTip} ${styles[`tip-${tip.side}`]}`}
                    style={{ left: tip.x, top: tip.y }}
                >
                    <p className={styles.graphTipHead}>
                        = {hp.rating} (
                        <span
                            className={
                                hp.delta >= 0 ? styles.deltaUp : styles.deltaDown
                            }
                        >
                            {hp.delta >= 0 ? `+${hp.delta}` : hp.delta}
                        </span>
                        ), {rankNameForRating(hp.rating)}
                    </p>
                    <p className={styles.graphTipRow}>Rank: {hp.rank}</p>
                    <p className={styles.graphTipRow}>{hp.contestName}</p>
                    <p className={styles.graphTipRow}>{formatTime(hp.t)}</p>
                </div>
            ) : null}
        </div>
    );
}
