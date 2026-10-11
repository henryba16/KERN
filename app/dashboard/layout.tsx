import styles from "./dashboard.module.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import SidebarNav from "./SidebarNav";
import UserButton from "./UserButton";
import { createClient } from "@/lib/supabase/server";
import { getUnreadRatingChanges } from "@/lib/rating-notifications";

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    // Proxy guards /dashboard; redirect home if the session is gone.
    if (!user) {
        redirect("/");
    }

    const { unreadCount } = await getUnreadRatingChanges(user.id);

    return (
        <div className={styles.layout}>

            <header className={styles.header}>
                <Link href="/">
                    <span>KERN TERMINAL</span>
                </Link>

                <span className={styles.headerUser}>
                    {unreadCount > 0 ? (
                        <Link
                            href="/dashboard"
                            className={styles.notifDot}
                            aria-label={`${unreadCount} unread rating updates`}
                            title={`${unreadCount} unread rating updates`}
                        >
                            {unreadCount > 9 ? "9+" : unreadCount}
                        </Link>
                    ) : null}
                    <UserButton />
                </span>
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
