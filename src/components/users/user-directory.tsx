"use client";
import { useState } from "react";
import type { AdminUserListItem } from "@/repositories/user.repository";
import { SearchBox, FilterSelect } from "@/components/filters";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyTitle } from "@/components/ui/empty";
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

export function UserDirectory({ users }: { users: DirectoryUser[] }) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const filtered = users.filter(
    (user) =>
      (!role || role === user.role) &&
      (!status || status === (user.disabled ? "disabled" : "active")) &&
      (user.name + " " + user.email)
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  function clear() {
    setQ("");
    setRole("");
    setStatus("");
  }
  return (
    <Card className="gap-0 py-0 overflow-hidden">
      <div className="grid grid-cols-2 gap-2 p-4 border-b sm:flex sm:flex-wrap sm:items-center">
        <SearchBox label="Search by name or email" value={q} onChange={setQ} />
        <FilterSelect
          label="All roles"
          options={{ customer: "Customer", admin: "Admin" }}
          value={role}
          onChange={setRole}
        />
        <FilterSelect
          label="All statuses"
          options={{ active: "Active", disabled: "Disabled" }}
          value={status}
          onChange={setStatus}
        />
        {(q || role || status) && (
          <Button variant="ghost" onClick={clear}>
            Clear filters
          </Button>
        )}
      </div>
      {!filtered.length ? (
        <Empty>
          <EmptyTitle>No matching users</EmptyTitle>
          <Button variant="outline" onClick={clear}>
            Clear all filters
          </Button>
        </Empty>
      ) : (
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
            {filtered.map((user) => (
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
                  <StatusBadge status={user.disabled ? "DISABLED" : "ACTIVE"} />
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
      )}
    </Card>
  );
}
