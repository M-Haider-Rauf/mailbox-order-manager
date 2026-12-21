import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Inbox, SearchX, ChevronRight, ChevronLeft } from "lucide-react";
import { requireAdmin, requireAuth } from "@/dal/auth.dal";
import { getAdminOrders, getCustomerOrders } from "@/dal/order.dal";
import {
  orderListHref,
  orderContext,
  parseFilters,
  type OrderSearchParams,
} from "@/lib/order-links";
import { formatDateTime } from "@/lib/format";
import { PageHeading } from "@/components/layout/workspace";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "@/components/ui/empty";
import { OrderFilters } from "./order-filters";
import { ProviderLabel, StatusBadge } from "./labels";
import { RetryOrderButton } from "./retry-order-button";

export async function OrderList({
  admin,
  searchParams,
}: {
  admin: boolean;
  searchParams: Promise<OrderSearchParams>;
}) {
  if (admin)
    await requireAdmin({
      unauthenticatedRedirectTo: "/login",
      forbiddenRedirectTo: "/orders",
    });
  else await requireAuth({ redirectTo: "/login" });
  const filters = parseFilters(await searchParams);
  const result = await (admin ? getAdminOrders : getCustomerOrders)(filters);
  const { page, totalPages, total, limit, items } = result;
  const pageLink = (page: number) => orderListHref(admin, { ...filters, page });
  if (page > totalPages) redirect(pageLink(totalPages));
  const context = orderContext(admin, filters);
  const filtered = Boolean(filters.q || filters.status || filters.provider);
  const title = admin ? "All orders" : "My orders";
  return (
    <div className="space-y-6">
      <PageHeading title={title} count={total}>
        <Button asChild size="lg">
          <Link href={"/orders/new?" + context}>
            <Plus />
            New order
          </Link>
        </Button>
      </PageHeading>
      <Card className="gap-0 py-0 overflow-hidden">
        <OrderFilters admin={admin} filters={filters} />
        {total === 0 ? (
          <Empty className="min-h-80">
            <EmptyHeader>
              <EmptyMedia
                variant="icon"
                className="bg-accent size-14 rounded-2xl"
              >
                {filtered ? <SearchX /> : <Inbox />}
              </EmptyMedia>
              <EmptyTitle>
                {filtered ? "No matching orders" : "No orders yet"}
              </EmptyTitle>
              <EmptyDescription>
                {filtered
                  ? "Try another domain or clear the filters."
                  : "Create a Google Workspace or Microsoft 365 order to track your mailboxes here."}
              </EmptyDescription>
            </EmptyHeader>
            <Button asChild variant="outline">
              <Link
                href={
                  filtered ? orderListHref(admin) : "/orders/new?" + context
                }
              >
                {filtered ? "Clear all filters" : "Create first order"}
              </Link>
            </Button>
          </Empty>
        ) : (
          <>
            <Table className="max-lg:block lg:max-xl:[&_td]:px-2 lg:max-xl:[&_th]:px-2">
              <TableHeader className="max-lg:hidden">
                <TableRow>
                  <TableHead>Domain</TableHead>
                  {admin && <TableHead>Customer</TableHead>}
                  <TableHead>Provider</TableHead>
                  <TableHead>Mailboxes</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="max-lg:block">
                {items.map((order) => {
                  const href = "/orders/" + order.id + "?" + context;
                  return (
                    <TableRow
                      key={order.id}
                      className="max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:p-4 max-lg:items-center max-lg:gap-2 max-lg:[&>td]:p-0"
                    >
                      <TableCell className="font-semibold lg:min-w-40 lg:max-w-52">
                        <Link
                          className="inline-flex items-center gap-1 max-lg:py-1 lg:max-xl:underline hover:underline underline-offset-4 decoration-primary decoration-2"
                          href={href}
                        >
                          {order.domain}
                          <ChevronRight
                            aria-hidden
                            className="size-4 text-muted-foreground shrink-0 lg:hidden"
                          />
                        </Link>
                      </TableCell>
                      {admin && (
                        <TableCell className="max-lg:col-span-full lg:min-w-44 lg:max-w-52">
                          <span className="font-medium">
                            {order.customerName}
                          </span>
                          <span className="block text-muted-foreground text-xs mt-0.5">
                            {order.customerEmail}
                          </span>
                        </TableCell>
                      )}
                      <TableCell>
                        <ProviderLabel provider={order.provider} />
                      </TableCell>
                      <TableCell className="tabular-nums max-lg:text-right max-lg:text-xs">
                        {order.mailboxCount}
                        <span className="lg:hidden">
                          {" "}
                          {order.mailboxCount === 1 ? "mailbox" : "mailboxes"}
                        </span>
                      </TableCell>
                      <TableCell className="max-lg:row-start-1 max-lg:col-start-2 max-lg:justify-self-end">
                        <StatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs tabular-nums text-balance">
                        {formatDateTime(order.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          {admin && order.status === "FAILED" && (
                            <RetryOrderButton orderId={order.id} />
                          )}
                          <Link
                            aria-label={"View " + order.domain}
                            className="hidden xl:flex size-8 items-center justify-center hover:bg-accent rounded-md"
                            href={href}
                          >
                            <ChevronRight className="size-4 text-muted-foreground" />
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <div className="flex flex-wrap gap-2 items-center justify-between border-t p-4 text-xs text-muted-foreground tabular-nums">
              <span aria-live="polite">
                Showing {(page - 1) * limit + 1}–{Math.min(total, page * limit)}{" "}
                of {total}
              </span>
              <Pagination className="w-auto mx-0">
                <PaginationContent>
                  <PaginationItem>
                    {page > 1 ? (
                      <Button variant="outline" size="icon-sm" asChild>
                        <Link
                          aria-label="Previous page"
                          href={pageLink(page - 1)}
                        >
                          <ChevronLeft />
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        aria-label="Previous page"
                        variant="outline"
                        size="icon-sm"
                        disabled
                      >
                        <ChevronLeft />
                      </Button>
                    )}
                  </PaginationItem>
                  <PaginationItem className="mx-2">
                    Page {page} of {totalPages}
                  </PaginationItem>
                  <PaginationItem>
                    {page < totalPages ? (
                      <Button variant="outline" size="icon-sm" asChild>
                        <Link aria-label="Next page" href={pageLink(page + 1)}>
                          <ChevronRight />
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        aria-label="Next page"
                        variant="outline"
                        size="icon-sm"
                        disabled
                      >
                        <ChevronRight />
                      </Button>
                    )}
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
