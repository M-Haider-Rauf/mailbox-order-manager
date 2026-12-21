"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UserRole } from "@/domain/types";

interface NavItem {
  href: string;
  label: string;
  matchExact?: boolean;
}

function getNavItems(role: UserRole): NavItem[] {
  if (role === "admin") {
    return [
      { href: "/admin/orders", label: "All orders" },
      { href: "/admin/users", label: "Users" },
      { href: "/orders", label: "My orders", matchExact: true },
      { href: "/orders/new", label: "New order", matchExact: true },
      { href: "/account", label: "Account", matchExact: true },
    ];
  }

  return [
    { href: "/orders", label: "Orders", matchExact: true },
    { href: "/orders/new", label: "New order", matchExact: true },
    { href: "/account", label: "Account", matchExact: true },
  ];
}

export function NavLinks({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const items = getNavItems(role);

  return (
    <nav aria-label="Primary" className="flex flex-wrap items-center gap-1 sm:gap-1.5">
      {items.map((item) => {
        const isActive = item.matchExact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-all duration-150 ease-fluid ${
              isActive
                ? "bg-accent-soft text-accent"
                : "text-ink-secondary hover:bg-black/[0.03] hover:text-ink-primary"
            }`}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-accent"
              />
            )}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
