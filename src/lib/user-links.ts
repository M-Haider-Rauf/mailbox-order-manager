import { listUsersQuerySchema, type ListUsersQuery } from "@/domain/schemas";

export type UserSearchParams = Record<string, string | string[] | undefined>;

export function parseUserFilters(raw: UserSearchParams): ListUsersQuery {
  const clean = Object.fromEntries(
    Object.entries(raw).filter(([, v]) => typeof v === "string"),
  );
  const parsed = listUsersQuerySchema.safeParse(clean);
  return parsed.success ? parsed.data : listUsersQuerySchema.parse({});
}

export function userListHref(filters: Partial<ListUsersQuery> = {}): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.role) params.set("role", filters.role);
  if (filters.status) params.set("status", filters.status);
  if (filters.page && filters.page > 1)
    params.set("page", String(filters.page));
  if (filters.limit && filters.limit !== 20)
    params.set("limit", String(filters.limit));
  return "/admin/users" + (params.size ? "?" + params : "");
}
