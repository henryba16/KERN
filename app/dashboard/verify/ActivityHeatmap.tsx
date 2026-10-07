"use client";

// Submission activity heatmap. Hover state only, so the server render
// and the first client render are identical.
import { useRef, useState } from "react";
import {
    formatDay,
    levelForCount,
    type ActivitySummary,
    type Heatmap,
} from "@/lib/codeforces/stats";
import styles from "../dashboard.module.css";

const LEVEL_CLASSES = ["heatL0", "heatL1", "heatL2", "heatL3", "heatL4"];
const DAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];
const WEEK_COUNT = 53;

export default function ActivityHeatmap({
    summary,
    heatmap,
}: {
    summary: ActivitySummary;
    heatmap: Heatmap;
}) {
    const [tip, setTip] = useState<{
        x: number;
        y: number;
        side: string;
        day: number;
        count: number;
    } | null>(null);
    const wrapRef = useRef<HTMLDivElement>(null);

    const stats: [string, string][] = [
        [String(summary.solvedAllTime), "Solved · all time"],
        [String(summary.solvedYear), "Solved · last year"],
        [String(summary.solvedMonth), "Solved · last 30 days"],
        [
            summary.bestStreak > 1
                ? `${summary.bestStreak} days`
                : `${summary.bestStreak} day`,
            "Best streak",
        ],
    ];

    const monthAt = (weekIndex: number): string | null => {
        const found = heatmap.monthLabels.find(
            (m) => m.weekIndex === weekIndex
        );
        return found ? found.label : null;
    };

    const showTip = (
        e: React.MouseEvent<HTMLSpanElement>,
        day: number,
        count: number
    ) => {
        const wrap = wrapRef.current?.getBoundingClientRect();
        const el = e.currentTarget.getBoundingClientRect();
        if (!wrap) return;
        const cx = el.left - wrap.left + el.width / 2;
        setTip({
            x: cx,
            y: el.top - wrap.top,
            side:
                cx < 90 ? "left" : cx > wrap.width - 90 ? "right" : "center",
            day,
            count,
        });
    };
    const hideTip = () => setTip(null);

    return (
        <>
            <div className={styles.statGrid}>
                {stats.map(([value, label]) => (
                    <div key={label}>
                        <p className={styles.statValue}>{value}</p>
                        <p className={styles.statLabel}>{label}</p>
                    </div>
                ))}
            </div>
            <div ref={wrapRef} className={styles.graphWrap}>
                <div className={styles.heatMonths} aria-hidden="true">
                    <span />
                    {Array.from({ length: WEEK_COUNT }, (_, w) => (
                        <span key={w} style={{ gridColumn: w + 2 }}>
                            {monthAt(w) ?? ""}
                        </span>
                    ))}
                </div>
                <div className={styles.heatGrid}>
                    {Array.from({ length: 7 }, (_, d) => (
                        <span key={`label-${d}`} className={styles.heatDayLabel}>
                            {DAY_LABELS[d]}
                        </span>
                    )).flatMap((label, d) => [
                        label,
                        ...heatmap.weeks.map((col, w) => {
                            const cell = col[d];
                            return (
                                <span
                                    key={`${w}-${d}`}
                                    className={`${styles.heatCell} ${styles[LEVEL_CLASSES[levelForCount(cell.count)]]}`}
                                    onMouseEnter={
                                        cell.future
                                            ? undefined
                                            : (e) =>
                                                  showTip(
                                                      e,
                                                      cell.day,
                                                      cell.count
                                                  )
                                    }
                                    onMouseLeave={
                                        cell.future ? undefined : hideTip
                                    }
                                />
                            );
                        }),
                    ])}
                </div>
                <div className={styles.heatLegend}>
                    <span>Less</span>
                    {LEVEL_CLASSES.map((c) => (
                        <span
                            key={c}
                            className={`${styles.heatCell} ${styles[c]}`}
                        />
                    ))}
                    <span>More</span>
                </div>
                {tip ? (
                    <div
                        className={`${styles.heatTip} ${styles[`tip-${tip.side}`]}`}
                        style={{ left: tip.x, top: tip.y }}
                    >
                        <p className={styles.heatTipDate}>
                            {formatDay(tip.day)}
                        </p>
                        <p className={styles.heatTipCount}>
                            {tip.count === 0
                                ? "No submissions"
                                : `${tip.count} submission${tip.count > 1 ? "s" : ""}`}
                        </p>
                    </div>
                ) : null}
            </div>
        </>
    );
}
