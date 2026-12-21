"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { retryOrderAction } from "@/actions/order.actions";
import { Button } from "@/components/ui/button";

interface RetryOrderButtonProps {
  orderId: string;
  size?: "sm" | "md";
}

export function RetryOrderButton({
  orderId,
  size = "sm",
}: RetryOrderButtonProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRetry() {
    setError(null);
    startTransition(async () => {
      const result = await retryOrderAction(orderId);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <Button
        variant="danger"
        size={size}
        pill
        disabled={isPending}
        onClick={handleRetry}
      >
        {isPending ? "Retrying..." : "Retry order"}
      </Button>
      {error && (
        <span role="alert" className="text-[11px] font-medium text-accent">
          {error}
        </span>
      )}
    </div>
  );
}
