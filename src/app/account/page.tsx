import { Suspense } from "react";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { RoleBadge } from "@/components/ui/badge";
import { Card, CardWell } from "@/components/ui/card";
import { requireAuth } from "@/dal/auth.dal";
import { getCurrentAccount } from "@/dal/user.dal";
import { formatDateTime } from "@/lib/format";

async function AccountContent() {
  await requireAuth({ redirectTo: "/login" });
  const account = await getCurrentAccount();

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-semibold leading-[34px] tracking-[-0.02em] text-ink-primary">
          Account settings
        </h1>
        <p className="mt-1 text-[13px] font-medium text-ink-secondary">
          Review your profile details and update your password.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="h-fit">
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink-primary">
                  {account.name}
                </p>
                <p className="mt-0.5 truncate font-mono text-[12px] text-ink-secondary">
                  {account.email}
                </p>
              </div>
              <RoleBadge role={account.role} />
            </div>

            <CardWell className="flex flex-col gap-2 p-3.5 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="font-medium text-ink-secondary">Status</span>
                <span className="font-semibold text-[#047857]">Active</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-medium text-ink-secondary">Created</span>
                <span className="font-semibold tabular-nums text-ink-primary">
                  {formatDateTime(account.createdAt)}
                </span>
              </div>
            </CardWell>
          </div>
        </Card>

        <div className="lg:col-span-2">
          <ChangePasswordForm />
        </div>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <div className="h-80 rounded-[24px] bg-surface p-6 shadow-elevation-1" />
        }
      >
        <AccountContent />
      </Suspense>
    </div>
  );
}
