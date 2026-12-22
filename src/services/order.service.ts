import { assertValidTransition } from "@/domain/order-state-machine";
import { createOrderSchema, orderIdSchema } from "@/domain/schemas";
import type { UserRole } from "@/domain/types";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/errors";
import {
  OrderRepository,
  type OrderRecord,
} from "@/repositories/order.repository";

export interface OrderServiceActor {
  id: string;
  role: UserRole;
}

function isPgUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const err = error as { code?: unknown; cause?: unknown };
  if (err.code === "23505") {
    return true;
  }
  if (typeof err.cause === "object" && err.cause !== null) {
    return (err.cause as { code?: unknown }).code === "23505";
  }
  return false;
}

function assertIdempotentPayloadMatches(
  existing: OrderRecord,
  parsed: { domain: string; provider: string; mailboxCount: number },
): void {
  if (
    existing.domain !== parsed.domain ||
    existing.provider !== parsed.provider ||
    existing.mailboxCount !== parsed.mailboxCount
  ) {
    throw new ConflictError(
      "Idempotency key was already used with different order parameters",
    );
  }
}

export const OrderService = {
  async createOrder(
    actor: Pick<OrderServiceActor, "id">,
    input: unknown,
  ): Promise<OrderRecord> {
    const parsed = createOrderSchema.parse(input);

    const existing = await OrderRepository.findByIdempotencyKey(
      parsed.idempotencyKey,
      actor.id,
    );
    if (existing) {
      assertIdempotentPayloadMatches(existing, parsed);
      return existing;
    }

    try {
      return await OrderRepository.createOrderWithAudit({
        userId: actor.id,
        domain: parsed.domain,
        provider: parsed.provider,
        mailboxCount: parsed.mailboxCount,
        idempotencyKey: parsed.idempotencyKey,
      });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        const raced = await OrderRepository.findByIdempotencyKey(
          parsed.idempotencyKey,
          actor.id,
        );
        if (raced) {
          assertIdempotentPayloadMatches(raced, parsed);
          return raced;
        }
        throw new ConflictError("Idempotency key is already in use");
      }
      throw error;
    }
  },

  async retryOrder(
    adminUser: OrderServiceActor,
    orderId: string,
  ): Promise<OrderRecord> {
    if (adminUser.role !== "admin") {
      throw new ForbiddenError("Only admins can retry failed orders");
    }

    const parsedOrderId = orderIdSchema.parse(orderId);
    const existing = await OrderRepository.findById(parsedOrderId);
    if (!existing) {
      throw new NotFoundError("Order not found");
    }

    assertValidTransition(existing.status, "PENDING", adminUser.role);

    const updated = await OrderRepository.transitionStatus(
      existing.id,
      existing.status,
      "PENDING",
      { id: adminUser.id, type: "user" },
      {
        reason: "Admin initiated retry",
        errorMessage: null,
        resetFailedMailboxes: true,
      },
    );

    if (!updated) {
      throw new ConflictError(
        "Order status changed concurrently; please refresh and try again",
      );
    }

    return updated;
  },
};
