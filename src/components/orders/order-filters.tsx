"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SearchBox, FilterSelect } from "@/components/filters";
import { providerNames, statusLabels } from "./labels";
import { orderListHref } from "@/lib/order-links";
import type { ListOrdersQuery } from "@/domain/schemas";
import { ORDER_STATUSES } from "@/domain/types";

export function OrderFilters({
  admin,
  filters,
}: {
  admin: boolean;
  filters: ListOrdersQuery;
}) {
  const router = useRouter();
  const [q, setQ] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [lastQuery, setLastQuery] = useState(filters.q);
  if (lastQuery !== filters.q) {
    setLastQuery(filters.q);
    if (q.trim() === (lastQuery ?? "")) setQ(filters.q ?? "");
  }
  function update(changes: Partial<ListOrdersQuery>) {
    clearTimeout(timer.current);
    timer.current = undefined;
    router.replace(
      orderListHref(admin, { ...filters, q: q.trim(), ...changes, page: 1 }),
      { scroll: false },
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2 p-4 border-b sm:flex sm:flex-wrap sm:items-center">
      <SearchBox
        label="Search by domain"
        value={q}
        onChange={(value) => {
          setQ(value);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => update({ q: value.trim() }), 300);
        }}
      />
      <FilterSelect
        label="All statuses"
        options={Object.fromEntries(
          ORDER_STATUSES.map((key) => [key, statusLabels[key]]),
        )}
        value={filters.status ?? ""}
        onChange={(status) =>
          update({ status: status as ListOrdersQuery["status"] })
        }
      />
      <FilterSelect
        label="All providers"
        options={providerNames}
        value={filters.provider ?? ""}
        onChange={(provider) =>
          update({ provider: provider as ListOrdersQuery["provider"] })
        }
      />
      {(q || filters.status || filters.provider) && (
        <Button
          variant="ghost"
          onClick={() => {
            setQ("");
            update({ q: "", status: undefined, provider: undefined });
          }}
        >
          Clear filters
        </Button>
      )}
    </div>
  );
}
