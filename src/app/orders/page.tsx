import { Suspense } from "react";
import { WorkspaceSkeleton } from "@/components/layout/workspace";
import { OrderList } from "@/components/orders/order-list";
import type { OrderSearchParams } from "@/lib/order-links";

export default function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<OrderSearchParams>;
}) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <OrderList admin={false} searchParams={searchParams} />
    </Suspense>
  );
}
