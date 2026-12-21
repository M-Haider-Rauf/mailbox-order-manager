import { Suspense } from "react";
import { RoleBadge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreateUserForm } from "@/components/users/create-user-form";
import { UserRowActions } from "@/components/users/user-row-actions";
import { requireAdmin } from "@/dal/auth.dal";
import { getAdminUsers } from "@/dal/user.dal";
import { formatDateTime } from "@/lib/format";

function AccountStatusBadge({ disabled }: { disabled: boolean }) {
  if (disabled) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/20 bg-status-danger-soft px-2.5 py-1 text-[11px] font-semibold tracking-[0.01em] text-accent-hover">
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-status-danger"
        />
        Disabled
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-status-success/20 bg-status-success-soft px-2.5 py-1 text-[11px] font-semibold tracking-[0.01em] text-[#047857]">
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-status-success"
      />
      Active
    </span>
  );
}

async function AdminUsersContent() {
  const session = await requireAdmin({
    unauthenticatedRedirectTo: "/login",
    forbiddenRedirectTo: "/orders",
  });

  const users = await getAdminUsers();

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-semibold leading-[34px] tracking-[-0.02em] text-ink-primary">
          Users
        </h1>
        <p className="mt-1 text-[13px] font-medium text-ink-secondary">
          Create customer or admin accounts, reset passwords, and disable or
          re-enable access.
        </p>
      </div>

      <CreateUserForm />

      <Card>
        <CardHeader>
          <CardTitle>All accounts ({users.length})</CardTitle>
          <CardDescription>
            Disabling an account immediately revokes active sessions and blocks
            future sign-ins.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Orders</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-semibold text-ink-primary">
                        {entry.name}
                      </span>
                      <span className="font-mono text-[12px] text-ink-secondary">
                        {entry.email}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <RoleBadge role={entry.role} />
                  </TableCell>
                  <TableCell>
                    <AccountStatusBadge disabled={entry.disabled} />
                  </TableCell>
                  <TableCell className="tabular-nums text-ink-primary">
                    {entry.orderCount}
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums text-ink-secondary">
                    {formatDateTime(entry.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <UserRowActions
                      userId={entry.id}
                      userEmail={entry.email}
                      disabled={entry.disabled}
                      isCurrentUser={entry.id === session.user.id}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <div className="h-96 rounded-[24px] bg-surface p-6 shadow-elevation-1" />
        }
      >
        <AdminUsersContent />
      </Suspense>
    </div>
  );
}
