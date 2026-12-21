import { requireAdmin, requireAuth } from "@/dal/auth.dal";
import { NotFoundError } from "@/lib/errors";
import {
  UserRepository,
  type AdminUserListItem,
  type UserRecord,
} from "@/repositories/user.repository";

export async function getAdminUsers(): Promise<AdminUserListItem[]> {
  await requireAdmin();
  return UserRepository.findAllWithOrderCounts();
}

export async function getCurrentAccount(): Promise<UserRecord> {
  const session = await requireAuth();
  const record = await UserRepository.findById(session.user.id);
  if (!record) {
    throw new NotFoundError("Account not found");
  }
  return record;
}
