import styles from "./dashboard.module.css";
import Link from "next/link";
import SidebarNav from "./SidebarNav";
import UserButton from "./UserButton";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className={styles.layout}>

            <header className={styles.header}>
                <Link href="/">
                    <span>KERN TERMINAL</span>
                </Link>

                <UserButton />
            </header>

            <div className={styles.body}>

                <aside className={styles.sidebar}>
                    <SidebarNav />
                </aside>

                <main className={styles.content}>
                    {children}
                </main>

            </div>

        </div>
    );
}