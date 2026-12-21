import { Suspense } from "react";
import { requireAdmin } from "@/dal/auth.dal";
import { getAdminUsers } from "@/dal/user.dal";
import { formatDateTime } from "@/lib/format";
import { WorkspaceSkeleton, PageHeading } from "@/components/layout/workspace";
import { CreateUserForm } from "@/components/users/create-user-form";
import { UserDirectory } from "@/components/users/user-directory";

async function Users() {
  const session = await requireAdmin({
    unauthenticatedRedirectTo: "/login",
    forbiddenRedirectTo: "/orders",
  });
  const users = await getAdminUsers();
  return (
    <div className="space-y-6">
      <PageHeading title="Users" count={users.length}>
        <CreateUserForm />
      </PageHeading>
      <UserDirectory
        users={users.map(
          ({ id, name, email, disabled, role, createdAt, orderCount }) => ({
            id,
            name,
            email,
            disabled,
            role,
            orderCount,
            created: formatDateTime(createdAt),
            current: id === session.user.id,
          }),
        )}
      />
    </div>
  );
}
export default function UsersPage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <Users />
    </Suspense>
  );
}
