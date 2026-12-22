import { requireAdmin, requireAuth } from "@/dal/auth.dal";
import { listOrdersQuerySchema, orderIdSchema } from "@/domain/schemas";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import {
  OrderRepository,
  type OrderDetailRecord,
  type PaginatedOrdersResult,
} from "@/repositories/order.repository";

export async function getCustomerOrders(
  rawFilters?: Record<string, unknown>,
): Promise<PaginatedOrdersResult> {
  const session = await requireAuth();
  const filters = listOrdersQuerySchema.parse(rawFilters ?? {});

  const result = await OrderRepository.findPaginated({
    userId: session.user.id,
    q: filters.q,
    status: filters.status,
    provider: filters.provider,
    page: filters.page,
    limit: filters.limit,
  });
  if (session.user.role === "admin") return result;
  return {
    ...result,
    items: result.items.map((order) => ({ ...order, errorMessage: null })),
  };
}

export async function getAdminOrders(
  rawFilters?: Record<string, unknown>,
): Promise<PaginatedOrdersResult> {
  await requireAdmin();
  const filters = listOrdersQuerySchema.parse(rawFilters ?? {});

  return OrderRepository.findPaginated({
    q: filters.q,
    status: filters.status,
    provider: filters.provider,
    page: filters.page,
    limit: filters.limit,
  });
}

export async function getOrderDetail(
  orderId: string,
): Promise<OrderDetailRecord> {
  const session = await requireAuth();
  const parsedId = orderIdSchema.safeParse(orderId);
  if (!parsedId.success) {
    throw new NotFoundError("Order not found");
  }

  const order = await OrderRepository.findByIdWithDetails(parsedId.data);
  if (!order) {
    throw new NotFoundError("Order not found");
  }

  if (session.user.role === "admin") return order;
  if (order.userId !== session.user.id) {
    throw new ForbiddenError("You do not have access to this order");
  }

  // Both the detail page and the status API consume this record. Free-text
  // audit reasons can retain diagnostics even after an order is retried, and
  // admin actor identities must not be exposed to customers.
  return {
    ...order,
    errorMessage: null,
    mailboxes: order.mailboxes.map((mailbox) => ({
      ...mailbox,
      errorMessage: null,
    })),
    auditLogs: order.auditLogs.map((entry) => {
      const isOtherUser =
        entry.actorType === "user" && entry.actorId !== session.user.id;
      return {
        ...entry,
        reason: null,
        ...(isOtherUser
          ? { actorId: null, actorEmail: null, actorName: "Administrator" }
          : {}),
      };
    }),
  };
}
