import { Suspense } from "react";
import Link from "next/link";
import { CreateOrderForm } from "@/components/orders/create-order-form";
import { requireAuth } from "@/dal/auth.dal";

async function NewOrderGate() {
  await requireAuth({ redirectTo: "/login" });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-secondary transition-colors duration-150 ease-fluid hover:text-ink-primary"
        >
          Back to orders
        </Link>
      </div>
      <CreateOrderForm />
    </div>
  );
}

export default function NewOrderPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <div className="h-96 rounded-[24px] bg-surface p-6 shadow-elevation-1" />
        }
      >
        <NewOrderGate />
      </Suspense>
    </div>
  );
}
