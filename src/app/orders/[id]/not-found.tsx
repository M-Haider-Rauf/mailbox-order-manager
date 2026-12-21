import Link from "next/link";
import { Empty, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
export default function MissingOrder() {
  return (
    <Empty>
      <EmptyTitle>Order not found</EmptyTitle>
      <EmptyDescription>
        Check the order link or find it in your orders.
      </EmptyDescription>
      <Button asChild>
        <Link href="/">Return to orders</Link>
      </Button>
    </Empty>
  );
}
