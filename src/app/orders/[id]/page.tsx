import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderStatusPoller } from "@/components/orders/order-status-poller";
import { RetryOrderButton } from "@/components/orders/retry-order-button";
import { ProviderBadge, StatusBadge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardWell,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAuth } from "@/dal/auth.dal";
import { getOrderDetail } from "@/dal/order.dal";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

async function OrderDetailContent({ params }: OrderDetailPageProps) {
  const session = await requireAuth({ redirectTo: "/login" });
  const { id } = await params;

  let order;
  try {
    order = await getOrderDetail(id);
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    if (error instanceof ForbiddenError) {
      return (
        <Card className="mx-auto max-w-lg text-center">
          <CardHeader>
            <CardTitle>Access denied</CardTitle>
            <CardDescription>
              You do not have permission to view this order.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/orders"
              className={buttonClassName({ variant: "primary", pill: true })}
            >
              Return to your orders
            </Link>
          </CardContent>
        </Card>
      );
    }
    throw error;
  }

  const isAdmin = session.user.role === "admin";
  const backHref = isAdmin ? "/admin/orders" : "/orders";
  const activeCount = order.mailboxes.filter(
    (m) => m.status === "ACTIVE",
  ).length;
  const failedCount = order.mailboxes.filter(
    (m) => m.status === "FAILED",
  ).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-secondary transition-colors duration-150 ease-fluid hover:text-ink-primary"
        >
          Back to {isAdmin ? "all orders" : "orders"}
        </Link>
        <OrderStatusPoller status={order.status} />
      </div>

      {/* Top Bento Row: Order Metadata + Onyx Progress Highlight */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="truncate font-mono text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-ink-primary sm:text-[28px] sm:leading-[34px]">
                  {order.domain}
                </h1>
                <StatusBadge status={order.status} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <ProviderBadge provider={order.provider} />
                <span className="text-[12px] font-medium text-ink-secondary">
                  Ordered by {order.customer.email}
                </span>
              </div>
            </div>

            {isAdmin && order.status === "FAILED" && (
              <RetryOrderButton orderId={order.id} size="md" />
            )}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <CardWell className="p-3.5">
              <p className="text-[11px] font-semibold text-ink-secondary">
                Created
              </p>
              <p className="mt-1 text-[13px] font-semibold tabular-nums text-ink-primary">
                {formatDateTime(order.createdAt)}
              </p>
            </CardWell>
            <CardWell className="p-3.5">
              <p className="text-[11px] font-semibold text-ink-secondary">
                Last updated
              </p>
              <p className="mt-1 text-[13px] font-semibold tabular-nums text-ink-primary">
                {formatDateTime(order.updatedAt)}
              </p>
            </CardWell>
            <CardWell className="p-3.5">
              <p className="text-[11px] font-semibold text-ink-secondary">
                Order ID
              </p>
              <p
                title={order.id}
                className="mt-1 truncate font-mono text-[12px] font-medium text-ink-primary"
              >
                {order.id}
              </p>
            </CardWell>
          </div>

          {order.errorMessage && (
            <div
              role="alert"
              className="mt-4 rounded-[16px] border border-accent/20 bg-accent-soft px-4 py-3 text-[13px] font-medium text-accent-hover"
            >
              <p className="font-semibold">Provisioning error</p>
              <p className="mt-0.5 leading-[18px]">{order.errorMessage}</p>
            </div>
          )}
        </Card>

        <Card tone="dark" className="flex flex-col justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold tracking-[0.01em] text-ink-muted">
              Mailbox progress
            </span>
            <p className="mt-2 text-[28px] font-bold leading-[34px] tracking-[-0.03em] tabular-nums text-ink-inverted">
              {activeCount} / {order.mailboxCount}
            </p>
            <p className="mt-1 text-[13px] font-medium text-white/70">
              {activeCount === order.mailboxCount
                ? "All mailboxes active"
                : failedCount > 0
                  ? `${failedCount} mailbox${failedCount === 1 ? "" : "es"} failed`
                  : "Provisioning in queue"}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-status-success transition-all duration-300 ease-fluid"
                style={{
                  width: `${Math.min(100, Math.round((activeCount / Math.max(1, order.mailboxCount)) * 100))}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[12px] tabular-nums text-white/65">
              <span>{activeCount} active</span>
              <span>{failedCount} failed</span>
              <span>
                {Math.max(0, order.mailboxCount - activeCount - failedCount)}{" "}
                pending
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Per-Mailbox Status Table */}
      <Card>
        <CardHeader>
          <CardTitle>Mailboxes ({order.mailboxCount})</CardTitle>
          <CardDescription>
            Provisioning status and external provider identifiers for each
            mailbox in this order.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {order.mailboxes.length === 0 ? (
            <CardWell className="py-8 text-center text-[13px] font-medium text-ink-secondary">
              Waiting for the background worker to claim this order and
              initialize mailbox records.
            </CardWell>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Email address</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>External ID</TableHead>
                  <TableHead>Error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.mailboxes.map((mailbox) => (
                  <TableRow key={mailbox.id}>
                    <TableCell className="font-mono text-[13px] text-ink-primary">
                      {mailbox.emailAddress}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={mailbox.status} />
                    </TableCell>
                    <TableCell className="font-mono text-[12px] text-ink-secondary">
                      {mailbox.externalId ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-xs text-[12px] text-accent-hover">
                      {mailbox.errorMessage ?? (
                        <span className="text-ink-muted">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Audit Log Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Audit log</CardTitle>
          <CardDescription>
            Chronological history of status transitions for this order.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {order.auditLogs.length === 0 ? (
            <CardWell className="py-6 text-center text-[13px] font-medium text-ink-secondary">
              No audit log entries recorded yet.
            </CardWell>
          ) : (
            <ol className="relative flex flex-col gap-3 pl-5 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-divider">
              {order.auditLogs.map((entry) => (
                <li key={entry.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[18px] top-4 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ink-primary"
                  />
                  <CardWell className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.fromStatus ? (
                          <>
                            <StatusBadge status={entry.fromStatus} />
                            <span className="text-[12px] font-semibold text-ink-muted">
                              to
                            </span>
                            <StatusBadge status={entry.toStatus} />
                          </>
                        ) : (
                          <>
                            <span className="text-[12px] font-semibold text-ink-secondary">
                              Created as
                            </span>
                            <StatusBadge status={entry.toStatus} />
                          </>
                        )}
                      </div>
                      {entry.reason && (
                        <p className="text-[13px] font-medium text-ink-primary">
                          {entry.reason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-0.5 text-[12px] font-medium text-ink-secondary sm:text-right">
                      <span>
                        {entry.actorType === "worker"
                          ? "Background worker"
                          : entry.actorEmail || entry.actorName || "User"}
                      </span>
                      <span className="tabular-nums text-ink-muted">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                  </CardWell>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function OrderDetailPage(props: OrderDetailPageProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <div className="h-96 rounded-[24px] bg-surface p-6 shadow-elevation-1" />
        }
      >
        <OrderDetailContent {...props} />
      </Suspense>
    </div>
  );
}
