import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/dal/auth.dal";
import { getAdminUsers } from "@/dal/user.dal";
import { formatDateTime } from "@/lib/format";
import {
  parseUserFilters,
  userListHref,
  type UserSearchParams,
} from "@/lib/user-links";
import { WorkspaceSkeleton, PageHeading } from "@/components/layout/workspace";
import { CreateUserForm } from "@/components/users/create-user-form";
import { UserDirectory } from "@/components/users/user-directory";

async function Users({
  searchParams,
}: {
  searchParams: Promise<UserSearchParams>;
}) {
  const session = await requireAdmin({
    unauthenticatedRedirectTo: "/login",
    forbiddenRedirectTo: "/orders",
  });
  const filters = parseUserFilters(await searchParams);
  const result = await getAdminUsers(filters);

  if (result.page > result.totalPages) {
    redirect(userListHref({ ...filters, page: result.totalPages }));
  }

  return (
    <div className="space-y-6">
      <PageHeading title="Users" count={result.total}>
        <CreateUserForm />
      </PageHeading>
      <UserDirectory
        filters={filters}
        total={result.total}
        page={result.page}
        limit={result.limit}
        totalPages={result.totalPages}
        users={result.items.map(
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

export default function UsersPage({
  searchParams,
}: {
  searchParams: Promise<UserSearchParams>;
}) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <Users searchParams={searchParams} />
    </Suspense>
  );
}
