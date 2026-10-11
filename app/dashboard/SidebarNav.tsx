"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/dashboard/team", label: "Team" },
    { href: "/dashboard/verify", label: "Verify CF" },
];

export default function SidebarNav() {
    const pathname = usePathname();

    return (
        <nav>
            {LINKS.map((link) => (
                <Link
                    key={link.href}
                    href={link.href}
                    aria-current={
                        pathname === link.href ? "page" : undefined
                    }
                >
                    {link.label}
                </Link>
            ))}
        </nav>
    );
}
