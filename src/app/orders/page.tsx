import { Suspense } from "react";
import Link from "next/link";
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
import { requireAuth } from "@/dal/auth.dal";
import { getCustomerOrders } from "@/dal/order.dal";
import { formatDateTime } from "@/lib/format";

interface OrdersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getSingleParam(
  value: string | string[] | undefined,
): string | undefined {
  return typeof value === "string" ? value : undefined;
}

async function CustomerOrdersContent({ searchParams }: OrdersPageProps) {
  await requireAuth({ redirectTo: "/login" });
  const params = await searchParams;
  const pageParam = getSingleParam(params.page);

  const result = await getCustomerOrders({ page: pageParam });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[34px] tracking-[-0.02em] text-ink-primary">
            Your orders
          </h1>
          <p className="mt-1 text-[13px] font-medium text-ink-secondary">
            Track provisioning progress and inspect individual mailboxes for
            your domains.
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
        {result.items.length === 0 ? (
          <CardWell className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <p className="text-[16px] font-semibold tracking-[-0.01em] text-ink-primary">
              No mailbox orders yet
            </p>
            <p className="max-w-sm text-[13px] font-medium text-ink-secondary">
              Create your first Google Workspace or Microsoft 365 mailbox batch
              to start provisioning.
            </p>
            <Link
              href="/orders/new"
              className={buttonClassName({
                variant: "primary",
                pill: true,
                className: "mt-1",
              })}
            >
              Create order
            </Link>
          </CardWell>
        ) : (
          <div className="flex flex-col gap-4">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Domain</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Mailboxes</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono text-[13px] font-medium text-ink-primary">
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
              {result.totalPages > 1 && (
                <div className="flex items-center gap-2">
                  {result.page > 1 ? (
                    <Link
                      href={`/orders?page=${result.page - 1}`}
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
                      href={`/orders?page=${result.page + 1}`}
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
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function OrdersPage(props: OrdersPageProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <div className="h-64 rounded-[24px] bg-surface p-6 shadow-elevation-1" />
        }
      >
        <CustomerOrdersContent {...props} />
      </Suspense>
    </div>
  );
}
