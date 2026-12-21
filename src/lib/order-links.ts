import { listOrdersQuerySchema, type ListOrdersQuery } from "@/domain/schemas";

export type OrderSearchParams = Record<string, string | string[] | undefined>;
export function parseFilters(raw: OrderSearchParams) {
  const clean = Object.fromEntries(
    Object.entries(raw).filter(([, v]) => typeof v === "string"),
  );
  const parsed = listOrdersQuerySchema.safeParse(clean);
  return parsed.success ? parsed.data : listOrdersQuerySchema.parse({});
}

function filterParams(filters: Partial<ListOrdersQuery>) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.provider) params.set("provider", filters.provider);
  if (filters.page && filters.page > 1)
    params.set("page", String(filters.page));
  if (filters.limit && filters.limit !== 10)
    params.set("limit", String(filters.limit));
  return params;
}

export function orderContext(admin: boolean, filters: ListOrdersQuery) {
  const params = filterParams(filters);
  params.set("from", admin ? "all" : "mine");
  return params.toString();
}

export function orderListHref(
  admin: boolean,
  filters: Partial<ListOrdersQuery> = {},
) {
  const params = filterParams(filters);
  return (
    (admin ? "/admin/orders" : "/orders") + (params.size ? "?" + params : "")
  );
}

export function orderReturnHref(raw: OrderSearchParams, isAdmin: boolean) {
  const all = isAdmin && raw.from !== "mine";
  const filters = parseFilters(raw);
  return {
    context: orderContext(all, filters),
    href: orderListHref(all, filters),
    label: all ? "All orders" : isAdmin ? "My orders" : "Orders",
  };
}
