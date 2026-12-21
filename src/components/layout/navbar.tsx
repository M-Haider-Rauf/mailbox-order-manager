import { Suspense } from "react";
import Link from "next/link";
import { LogoutButton } from "@/components/layout/logout-button";
import { NavLinks } from "@/components/layout/nav-links";
import { RoleBadge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { getSession } from "@/dal/auth.dal";

async function NavbarSessionContent() {
  const session = await getSession();

  if (!session) {
    return (
      <div className="flex items-center gap-3">
        <Link
          href="/login"
          className={buttonClassName({ variant: "secondary", size: "sm", pill: true })}
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-wrap items-center justify-between gap-3 pl-2 sm:pl-6">
      <NavLinks role={session.user.role} />

      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="hidden items-center gap-2 rounded-full bg-surface-alt border border-border-hairline px-3 py-1 sm:flex">
          <span className="max-w-[200px] truncate text-[12px] font-medium text-ink-secondary">
            {session.user.email}
          </span>
          <RoleBadge role={session.user.role} />
        </div>
        <div className="flex sm:hidden">
          <RoleBadge role={session.user.role} />
        </div>
        <LogoutButton />
      </div>
    </div>
  );
}

function NavbarSessionSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <div className="h-7 w-24 rounded-full bg-surface-alt" />
    </div>
  );
}

export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#111315]/[0.05] bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-full pr-1 transition-opacity duration-150 ease-fluid hover:opacity-85"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-alt border border-border-hairline shadow-elevation-1">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-ink-primary"
              aria-hidden="true"
            >
              <rect width="20" height="16" x="2" y="4" rx="3" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink-primary">
            Mailbox Order Manager
          </span>
        </Link>

        <Suspense fallback={<NavbarSessionSkeleton />}>
          <NavbarSessionContent />
        </Suspense>
      </div>
    </header>
  );
}
