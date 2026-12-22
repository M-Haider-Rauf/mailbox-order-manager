import { requireAdmin, requireAuth } from "@/dal/auth.dal";
import { listUsersQuerySchema } from "@/domain/schemas";
import { NotFoundError } from "@/lib/errors";
import {
  UserRepository,
  type PaginatedUsersResult,
  type UserRecord,
} from "@/repositories/user.repository";

export async function getAdminUsers(
  rawFilters?: Record<string, unknown>,
): Promise<PaginatedUsersResult> {
  await requireAdmin();
  const filters = listUsersQuerySchema.parse(rawFilters ?? {});
  return UserRepository.findPaginatedWithOrderCounts({
    q: filters.q,
    role: filters.role,
    status: filters.status,
    page: filters.page,
    limit: filters.limit,
  });
}

export async function getCurrentAccount(): Promise<UserRecord> {
  const session = await requireAuth();
  const record = await UserRepository.findById(session.user.id);
  if (!record) {
    throw new NotFoundError("Account not found");
  }
  return record;
}
