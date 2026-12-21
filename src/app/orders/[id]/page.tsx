import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleAlert, History, Mail } from "lucide-react";
import { requireAuth } from "@/dal/auth.dal";
import { getOrderDetail } from "@/dal/order.dal";
import { NotFoundError, ForbiddenError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { orderReturnHref, type OrderSearchParams } from "@/lib/order-links";
import { WorkspaceSkeleton, Trail } from "@/components/layout/workspace";
import {
  ProviderLabel,
  StatusBadge,
  statusLabels,
} from "@/components/orders/labels";
import { RetryOrderButton } from "@/components/orders/retry-order-button";
import { OrderStatusPoller } from "@/components/orders/order-status-poller";
import { CopyButton } from "@/components/orders/copy-button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsContent, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableCell,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Empty, EmptyTitle, EmptyDescription } from "@/components/ui/empty";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<OrderSearchParams>;
};

async function OrderDetail({ params, searchParams }: Props) {
  const session = await requireAuth({ redirectTo: "/login" });
  const admin = session.user.role === "admin";
  const back = orderReturnHref(await searchParams, admin);
  const { id } = await params;
  let order;
  try {
    order = await getOrderDetail(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof ForbiddenError)
      return (
        <Alert>
          <CircleAlert />
          <AlertTitle>Access denied</AlertTitle>
          <AlertDescription>
            You do not have permission to view this order.
            <Link href={back.href} className="underline">
              Return to orders
            </Link>
          </AlertDescription>
        </Alert>
      );
    throw error;
  }
  const active = order.mailboxes.filter((m) => m.status === "ACTIVE").length;
  const failed = order.mailboxes.filter((m) => m.status === "FAILED").length;
  const count = order.mailboxCount;
  return (
    <div className="grid gap-6 min-w-0 grid-cols-1">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Trail {...back} current="Order details" />
        <OrderStatusPoller status={order.status} />
      </div>
      <div className="flex flex-wrap gap-3 items-center">
        <h1 className="wrap-anywhere">{order.domain}</h1>
        <StatusBadge status={order.status} />
        {admin && order.status === "FAILED" && (
          <div className="ml-auto">
            <RetryOrderButton orderId={order.id} size="default" />
          </div>
        )}
      </div>
      {admin && order.errorMessage && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>Provisioning error</AlertTitle>
          <AlertDescription className="wrap-anywhere">
            {order.errorMessage}
          </AlertDescription>
        </Alert>
      )}
      <Card>
        <CardContent className="grid gap-6 items-center md:grid-cols-[1.35fr_1fr]">
          <div className="grid gap-3">
            <div className="flex gap-x-5 gap-y-2 flex-wrap items-center">
              <ProviderLabel provider={order.provider} />
              <span className="text-muted-foreground wrap-anywhere">
                Ordered by {order.customer.email}
              </span>
            </div>
            <div className="flex gap-x-5 gap-y-2 flex-wrap text-xs text-muted-foreground">
              <span>Created {formatDateTime(order.createdAt)}</span>
              <span>Updated {formatDateTime(order.updatedAt)}</span>
            </div>
            <div className="flex gap-2 items-center text-xs text-muted-foreground">
              <span className="shrink-0">Order ID</span>
              <code className="wrap-anywhere">{id}</code>
              <CopyButton value={id} label="order ID" />
            </div>
          </div>
          <div className="space-y-3 max-md:border-t max-md:pt-5 md:border-l md:pl-6">
            <p className="font-semibold">
              {active} of {count} mailboxes active
            </p>
            <Progress
              aria-label="Active mailboxes"
              value={Math.min(100, Math.round((active / count) * 100))}
              className="bg-muted [&>[data-slot=progress-indicator]]:bg-emerald-600"
            />
            <div className="flex gap-3 text-xs font-medium flex-wrap">
              <span className="text-emerald-800">{active} active</span>
              <span>{Math.max(0, count - active - failed)} pending</span>
              <span
                className={
                  failed ? "text-destructive" : "text-muted-foreground"
                }
              >
                {failed} failed
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
      <Tabs defaultValue="mailboxes" className="gap-4 min-w-0">
        <TabsList variant="line">
          <TabsTrigger value="mailboxes">
            <Mail />
            Mailboxes ({count})
          </TabsTrigger>
          <TabsTrigger value="activity">
            <History />
            Activity
          </TabsTrigger>
        </TabsList>
        <TabsContent value="mailboxes">
          <Card className="py-0 overflow-hidden">
            {order.mailboxes.length === 0 ? (
              <Empty>
                <EmptyTitle>No mailboxes yet</EmptyTitle>
                <EmptyDescription>
                  {order.status === "FAILED"
                    ? "Provisioning failed before any mailboxes were created."
                    : "Mailbox addresses will appear here when provisioning starts."}
                </EmptyDescription>
              </Empty>
            ) : (
              <Table className="max-md:block">
                <TableHeader className="max-md:hidden">
                  <TableRow>
                    <TableHead className="md:min-w-56 lg:min-w-72">
                      Email address
                    </TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="md:min-w-48 lg:min-w-64">
                      External ID
                    </TableHead>
                    {admin && <TableHead>Error</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody className="max-md:block">
                  {order.mailboxes.map((m) => (
                    <TableRow
                      key={m.id}
                      className="max-md:grid max-md:p-4 max-md:gap-2 max-md:[&>td]:p-0"
                    >
                      <TableCell>
                        <div className="flex items-center gap-1 font-medium">
                          {m.emailAddress}
                          <CopyButton
                            value={m.emailAddress}
                            label="email address"
                          />
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={m.status} />
                      </TableCell>
                      <TableCell>
                        {m.externalId ? (
                          <div className="flex items-center gap-1 text-muted-foreground text-xs">
                            <span className="md:hidden">External ID</span>
                            <code className="wrap-anywhere">
                              {m.externalId}
                            </code>
                            <CopyButton
                              label="external ID"
                              value={m.externalId}
                            />
                          </div>
                        ) : (
                          <span className="max-md:hidden">—</span>
                        )}
                      </TableCell>
                      {admin && (
                        <TableCell className="text-destructive">
                          {m.errorMessage || (
                            <span className="max-md:hidden text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
        <TabsContent value="activity">
          <Card className="px-6">
            {order.auditLogs.length === 0 ? (
              <Empty>No activity yet.</Empty>
            ) : (
              <ol className="divide-y">
                {order.auditLogs.map((entry) => (
                  <li
                    key={entry.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="grid gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {entry.fromStatus
                          ? statusLabels[entry.fromStatus] + " to"
                          : "Created as"}{" "}
                        <StatusBadge status={entry.toStatus} />
                      </div>
                      {admin && entry.reason && (
                        <p className="wrap-anywhere">{entry.reason}</p>
                      )}
                    </div>
                    <div className="text-muted-foreground text-xs leading-5 sm:text-right wrap-anywhere">
                      {entry.actorType === "worker"
                        ? "Background worker"
                        : entry.actorEmail || entry.actorName || "User"}
                      <br />
                      {formatDateTime(entry.createdAt)}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function OrderPage(props: Props) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <OrderDetail {...props} />
    </Suspense>
  );
}
