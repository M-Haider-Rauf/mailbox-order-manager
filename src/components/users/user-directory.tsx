"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ListUsersQuery } from "@/domain/schemas";
import { userListHref } from "@/lib/user-links";
import type { AdminUserListItem } from "@/repositories/user.repository";
import { SearchBox, FilterSelect } from "@/components/filters";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/orders/labels";
import { UserRowActions } from "./user-row-actions";

type DirectoryUser = Omit<AdminUserListItem, "createdAt" | "updatedAt"> & {
  created: string;
  current: boolean;
};

interface UserDirectoryProps {
  users: DirectoryUser[];
  filters: ListUsersQuery;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function UserDirectory({
  users,
  filters,
  total,
  page,
  limit,
  totalPages,
}: UserDirectoryProps) {
  const router = useRouter();
  const [q, setQ] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const [lastQuery, setLastQuery] = useState(filters.q);
  if (lastQuery !== filters.q) {
    setLastQuery(filters.q);
    if (q.trim() === (lastQuery ?? "")) setQ(filters.q ?? "");
  }

  function update(changes: Partial<ListUsersQuery>) {
    clearTimeout(timer.current);
    timer.current = undefined;
    router.replace(
      userListHref({ ...filters, q: q.trim(), ...changes, page: 1 }),
      { scroll: false },
    );
  }

  function clear() {
    setQ("");
    update({ q: "", role: undefined, status: undefined });
  }

  const pageLink = (targetPage: number) =>
    userListHref({ ...filters, page: targetPage });
  const hasFilters = Boolean(q || filters.role || filters.status);

  return (
    <Card className="gap-0 py-0 overflow-hidden">
      <div className="grid grid-cols-2 gap-2 p-4 border-b sm:flex sm:flex-wrap sm:items-center">
        <SearchBox
          label="Search by name or email"
          value={q}
          onChange={(value) => {
            setQ(value);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => update({ q: value.trim() }), 300);
          }}
        />
        <FilterSelect
          label="All roles"
          options={{ customer: "Customer", admin: "Admin" }}
          value={filters.role ?? ""}
          onChange={(role) =>
            update({ role: (role || undefined) as ListUsersQuery["role"] })
          }
        />
        <FilterSelect
          label="All statuses"
          options={{ active: "Active", disabled: "Disabled" }}
          value={filters.status ?? ""}
          onChange={(status) =>
            update({
              status: (status || undefined) as ListUsersQuery["status"],
            })
          }
        />
        {hasFilters && (
          <Button variant="ghost" onClick={clear}>
            Clear filters
          </Button>
        )}
      </div>
      {users.length === 0 ? (
        <Empty>
          <EmptyTitle>No matching users</EmptyTitle>
          {hasFilters && (
            <Button variant="outline" onClick={clear}>
              Clear all filters
            </Button>
          )}
        </Empty>
      ) : (
        <>
          <Table className="max-md:block">
            <TableHeader className="max-md:hidden">
              <TableRow>
                {["User", "Role", "Status", "Orders", "Created", "Actions"].map(
                  (text) => (
                    <TableHead key={text} className="last:text-right">
                      {text}
                    </TableHead>
                  ),
                )}
              </TableRow>
            </TableHeader>
            <TableBody className="max-md:block">
              {users.map((user) => (
                <TableRow
                  key={user.id}
                  className="max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto_auto] max-md:gap-2 max-md:items-center max-md:p-4 max-md:[&>td]:p-0"
                >
                  <TableCell className="max-md:col-span-2 max-md:min-w-0 md:max-w-60">
                    <span className="font-semibold">{user.name}</span>
                    {user.current && " (you)"}
                    <span className="block mt-1 text-muted-foreground text-xs">
                      {user.email}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="capitalize">
                      {user.role}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={user.disabled ? "DISABLED" : "ACTIVE"}
                    />
                  </TableCell>
                  <TableCell className="tabular-nums max-md:text-xs">
                    {user.orderCount}
                    <span className="md:hidden"> orders</span>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-md:col-span-full">
                    {user.created}
                  </TableCell>
                  <TableCell className="text-right max-md:row-start-1 max-md:col-start-3">
                    <UserRowActions
                      userId={user.id}
                      userEmail={user.email}
                      isCurrentUser={user.current}
                      disabled={user.disabled}
                    />
                  </TableCell>
                </TableRow>
              ))}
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
  );
}
