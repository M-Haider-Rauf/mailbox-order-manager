import { Suspense } from "react";
import Link from "next/link";
import { AdminOrderFilters } from "@/components/orders/admin-order-filters";
import { RetryOrderButton } from "@/components/orders/retry-order-button";
import { ProviderBadge, StatusBadge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { Card, CardWell } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdmin } from "@/dal/auth.dal";
import { getAdminOrders } from "@/dal/order.dal";
import { listOrdersQuerySchema } from "@/domain/schemas";
import type { OrderStatus, Provider } from "@/domain/types";
import { formatDateTime } from "@/lib/format";

interface AdminOrdersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getSingleParam(
  value: string | string[] | undefined,
): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function buildAdminOrdersHref(filters: {
  status?: OrderStatus;
  provider?: Provider;
  page: number;
}): string {
  const params = new URLSearchParams();
  if (filters.status) {
    params.set("status", filters.status);
  }
  if (filters.provider) {
    params.set("provider", filters.provider);
  }
  if (filters.page > 1) {
    params.set("page", String(filters.page));
  }
  const query = params.toString();
  return query ? `/admin/orders?${query}` : "/admin/orders";
}

async function AdminOrdersContent({ searchParams }: AdminOrdersPageProps) {
  await requireAdmin({
    unauthenticatedRedirectTo: "/login",
    forbiddenRedirectTo: "/orders",
  });

  const rawParams = await searchParams;
  const parsed = listOrdersQuerySchema.safeParse({
    status: getSingleParam(rawParams.status),
    provider: getSingleParam(rawParams.provider),
    page: getSingleParam(rawParams.page),
    limit: getSingleParam(rawParams.limit),
  });

  const filters = parsed.success
    ? parsed.data
    : { status: undefined, provider: undefined, page: 1, limit: 10 };

  const result = await getAdminOrders(filters);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] tracking-[-0.02em] text-ink-primary">
            All orders
          </h1>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">
            Monitor orders across all customers, inspect audit logs, and retry
            failed provisioning jobs.
          </p>
        </div>

        <Link
          href="/orders/new"
          className={buttonClassName({ variant: "primary", pill: true })}
        >
          New order
        </Link>
      </div>

      <Card>
        <div className="flex flex-col gap-5">
          <AdminOrderFilters
            status={filters.status}
            provider={filters.provider}
          />

          {result.items.length === 0 ? (
            <CardWell className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <p className="text-[16px] font-semibold tracking-[-0.01em] text-ink-primary">
                No matching orders
              </p>
              <p className="text-[13px] font-medium text-ink-secondary">
                {filters.status || filters.provider
                  ? "Adjust or reset your filters to view other orders."
                  : "No mailbox orders have been submitted yet."}
              </p>
            </CardWell>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Customer</TableHead>
                    <TableHead>Domain</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Mailboxes</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.items.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold text-ink-primary">
                            {order.customerName}
                          </span>
                          <span className="text-[12px] text-ink-secondary">
                            {order.customerEmail}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-[13px] text-ink-primary">
                        {order.domain}
                      </TableCell>
                      <TableCell>
                        <ProviderBadge provider={order.provider} />
                      </TableCell>
                      <TableCell className="tabular-nums text-ink-primary">
                        {order.mailboxCount}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums text-ink-secondary">
                        {formatDateTime(order.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {order.status === "FAILED" && (
                            <RetryOrderButton orderId={order.id} size="sm" />
                          )}
                          <Link
                            href={`/orders/${order.id}`}
                            className={buttonClassName({
                              variant: "secondary",
                              size: "sm",
                              pill: true,
                            })}
                          >
                            Inspect
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[12px] font-medium text-ink-secondary">
                <span className="tabular-nums">
                  Page {result.page} of {result.totalPages} ({result.total}{" "}
                  {result.total === 1 ? "order" : "orders"})
                </span>

                <div className="flex items-center gap-2">
                  {result.page > 1 ? (
                    <Link
                      href={buildAdminOrdersHref({
                        status: filters.status,
                        provider: filters.provider,
                        page: result.page - 1,
                      })}
                      className={buttonClassName({
                        variant: "secondary",
                        size: "sm",
                        pill: true,
                      })}
                    >
                      Previous
                    </Link>
                  ) : (
                    <span className="inline-flex h-8 items-center rounded-full border border-border-hairline px-3 text-[12px] font-semibold text-ink-muted">
                      Previous
                    </span>
                  )}

                  {result.page < result.totalPages ? (
                    <Link
                      href={buildAdminOrdersHref({
                        status: filters.status,
                        provider: filters.provider,
                        page: result.page + 1,
                      })}
                      className={buttonClassName({
                        variant: "secondary",
                        size: "sm",
                        pill: true,
                      })}
                    >
                      Next
                    </Link>
                  ) : (
                    <span className="inline-flex h-8 items-center rounded-full border border-border-hairline px-3 text-[12px] font-semibold text-ink-muted">
                      Next
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

export default function AdminOrdersPage(props: AdminOrdersPageProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <div className="h-96 rounded-[24px] bg-surface p-6 shadow-elevation-1" />
        }
      >
        <AdminOrdersContent {...props} />
      </Suspense>
    </div>
  );
}
