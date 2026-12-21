import { Suspense } from "react";
import { requireAuth } from "@/dal/auth.dal";
import { WorkspaceSkeleton, Trail } from "@/components/layout/workspace";
import { orderReturnHref, type OrderSearchParams } from "@/lib/order-links";
import { CreateOrderForm } from "@/components/orders/create-order-form";

async function NewOrder({
  searchParams,
}: {
  searchParams: Promise<OrderSearchParams>;
}) {
  const session = await requireAuth({ redirectTo: "/login" });
  const back = orderReturnHref(
    await searchParams,
    session.user.role === "admin",
  );
  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      <Trail {...back} current="New order" />
      <h1>New mailbox order</h1>
      <CreateOrderForm backHref={back.href} context={back.context} />
    </div>
  );
}
export default function NewOrderPage(props: {
  searchParams: Promise<OrderSearchParams>;
}) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <NewOrder {...props} />
    </Suspense>
  );
}
