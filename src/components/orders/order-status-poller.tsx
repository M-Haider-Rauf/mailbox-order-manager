"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@/domain/types";

interface OrderStatusPollerProps {
  status: OrderStatus;
  intervalMs?: number;
}

export function OrderStatusPoller({
  status,
  intervalMs = 3000,
}: OrderStatusPollerProps) {
  const router = useRouter();
  const shouldPoll = status === "PENDING" || status === "PROVISIONING";

  useEffect(() => {
    if (!shouldPoll) {
      return;
    }

    const id = setInterval(() => {
      router.refresh();
    }, intervalMs);

    return () => clearInterval(id);
  }, [shouldPoll, intervalMs, router]);

  if (!shouldPoll) {
    return null;
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-background border px-3 py-1 text-[11px] font-semibold text-muted-foreground">
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-pulse"
      />
      Refreshing status every {Math.round(intervalMs / 1000)}s
    </span>
  );
}
