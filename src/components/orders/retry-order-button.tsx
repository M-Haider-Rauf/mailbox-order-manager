"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { retryOrderAction } from "@/actions/order.actions";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";

interface RetryOrderButtonProps {
  orderId: string;
  size?: "sm" | "default";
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
      toast.success("Order queued for retry");
      router.refresh();
    });
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <Button
        variant="outline"
        size={size}
        disabled={isPending}
        onClick={handleRetry}
      >
        <RotateCcw />
        {isPending ? "Retrying…" : "Retry order"}
      </Button>
      {error && (
        <span role="alert" className="text-[11px] font-medium text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
