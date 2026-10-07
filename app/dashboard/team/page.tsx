import Link from "next/link";
import styles from "../dashboard.module.css";

export default function Team() {
    return (
        <>
            <Link href="/dashboard" className={styles.backLink}>
                ← Dashboard
            </Link>
            <section className={styles.box}>
                <h2>Team</h2>
                <p>No team members yet.</p>
            </section>
        </>
    );
}
