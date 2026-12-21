import { Suspense } from "react";
import { requireAuth } from "@/dal/auth.dal";
import { getCurrentAccount } from "@/dal/user.dal";
import { formatDateTime } from "@/lib/format";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { WorkspaceSkeleton, PageHeading } from "@/components/layout/workspace";
import { Card, CardContent, CardTitle, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/orders/labels";
import { Badge } from "@/components/ui/badge";

async function Account() {
  await requireAuth({ redirectTo: "/login" });
  const account = await getCurrentAccount();
  return (
    <div className="mx-auto max-w-4xl w-full space-y-6">
      <PageHeading title="Account settings" />
      <div className="grid gap-6 items-start md:grid-cols-[2fr_3fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Profile</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="wrap-anywhere">
              <div className="font-semibold">{account.name}</div>
              <div className="mt-1 text-muted-foreground">{account.email}</div>
            </div>
            <div className="flex gap-2">
              <Badge className="capitalize" variant="secondary">
                {account.role}
              </Badge>
              <StatusBadge status={account.disabled ? "DISABLED" : "ACTIVE"} />
            </div>
            <p className="text-muted-foreground text-xs">
              Created {formatDateTime(account.createdAt)}
            </p>
          </CardContent>
        </Card>
        <ChangePasswordForm />
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <Account />
    </Suspense>
  );
}
