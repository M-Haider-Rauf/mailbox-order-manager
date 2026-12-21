"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { OrderStatus, Provider } from "@/domain/types";

interface AdminOrderFiltersProps {
  status?: OrderStatus;
  provider?: Provider;
}

export function AdminOrderFilters({
  status,
  provider,
}: AdminOrderFiltersProps) {
  const router = useRouter();
  const hasFilters = Boolean(status || provider);

  function updateFilters(next: { status?: string; provider?: string }) {
    const params = new URLSearchParams();
    const nextStatus = next.status !== undefined ? next.status : (status ?? "");
    const nextProvider =
      next.provider !== undefined ? next.provider : (provider ?? "");

    if (nextStatus) {
      params.set("status", nextStatus);
    }
    if (nextProvider) {
      params.set("provider", nextProvider);
    }

    const query = params.toString();
    router.push(query ? `/admin/orders?${query}` : "/admin/orders");
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-1.5 sm:max-w-[220px]">
        <label
          htmlFor="filter-status"
          className="text-[12px] font-semibold text-ink-secondary"
        >
          Status
        </label>
        <Select
          id="filter-status"
          value={status ?? ""}
          onChange={(e) => updateFilters({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="PROVISIONING">Provisioning</option>
          <option value="ACTIVE">Active</option>
          <option value="FAILED">Failed</option>
        </Select>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 sm:max-w-[220px]">
        <label
          htmlFor="filter-provider"
          className="text-[12px] font-semibold text-ink-secondary"
        >
          Provider
        </label>
        <Select
          id="filter-provider"
          value={provider ?? ""}
          onChange={(e) => updateFilters({ provider: e.target.value })}
        >
          <option value="">All providers</option>
          <option value="google">Google Workspace</option>
          <option value="microsoft">Microsoft 365</option>
        </Select>
      </div>

      {hasFilters && (
        <Button
          variant="ghost"
          size="md"
          pill
          onClick={() => router.push("/admin/orders")}
          className="self-start sm:self-end"
        >
          Reset filters
        </Button>
      )}
    </div>
  );
}
