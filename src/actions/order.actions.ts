"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireAuth } from "@/dal/auth.dal";
import { createOrderSchema, orderIdSchema } from "@/domain/schemas";
import { actionOk, handleActionError, type ActionResult } from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { OrderRecord } from "@/repositories/order.repository";
import { OrderService } from "@/services/order.service";

export async function createOrderAction(
  input: unknown,
): Promise<ActionResult<OrderRecord>> {
  try {
    const session = await requireAuth();
    await enforceRateLimit(
      `action:create-order:${session.user.id}`,
      { window: 60, max: 10 },
      "Too many order requests. Please wait a minute before submitting again.",
    );
    const parsed = createOrderSchema.parse(input);
    const order = await OrderService.createOrder(session.user, parsed);

    revalidatePath("/orders");
    revalidatePath("/admin/orders");

    // An idempotent submission may return a previously failed order.
    return actionOk(
      session.user.role === "admin" ? order : { ...order, errorMessage: null },
    );
  } catch (error) {
    return handleActionError(error);
  }
}

export async function retryOrderAction(
  orderId: string,
): Promise<ActionResult<OrderRecord>> {
  try {
    const session = await requireAdmin();
    const parsedOrderId = orderIdSchema.parse(orderId);
    const order = await OrderService.retryOrder(session.user, parsedOrderId);

    revalidatePath("/admin/orders");
    revalidatePath(`/orders/${order.id}`);
    revalidatePath("/orders");

    return actionOk(order);
  } catch (error) {
    return handleActionError(error);
  }
}
