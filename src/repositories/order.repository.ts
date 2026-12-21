import { and, asc, count, desc, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { mailboxes, orderAuditLogs, orders, user } from "@/db/schema";
import type {
  ActorType,
  MailboxStatus,
  OrderStatus,
  Provider,
} from "@/domain/types";

export interface OrderRecord {
  id: string;
  userId: string;
  domain: string;
  provider: Provider;
  mailboxCount: number;
  status: OrderStatus;
  idempotencyKey: string;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderListItem extends OrderRecord {
  customerEmail: string;
  customerName: string;
}

export interface MailboxRecord {
  id: string;
  orderId: string;
  emailAddress: string;
  status: MailboxStatus;
  externalId: string | null;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderAuditLogRecord {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actorId: string | null;
  actorType: ActorType;
  actorEmail: string | null;
  actorName: string | null;
  reason: string | null;
  createdAt: Date;
}

export interface OrderDetailRecord extends OrderRecord {
  customer: {
    id: string;
    name: string;
    email: string;
  };
  mailboxes: MailboxRecord[];
  auditLogs: OrderAuditLogRecord[];
}

export interface PaginatedOrdersParams {
  q?: string;
  userId?: string;
  status?: OrderStatus;
  provider?: Provider;
  page: number;
  limit: number;
}

export interface PaginatedOrdersResult {
  items: OrderListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateOrderRepositoryInput {
  userId: string;
  domain: string;
  provider: Provider;
  mailboxCount: number;
  idempotencyKey: string;
}

export interface OrderTransitionActor {
  id: string | null;
  type: ActorType;
}

export interface TransitionStatusOptions {
  reason?: string;
  errorMessage?: string | null;
  resetFailedMailboxes?: boolean;
}

export const OrderRepository = {
  async findById(orderId: string): Promise<OrderRecord | null> {
    const [row] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    return row ?? null;
  },

  async findByIdempotencyKey(
    idempotencyKey: string,
    userId: string,
  ): Promise<OrderRecord | null> {
    const [row] = await db
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.idempotencyKey, idempotencyKey),
          eq(orders.userId, userId),
        ),
      )
      .limit(1);

    return row ?? null;
  },

  async createOrderWithAudit(
    data: CreateOrderRepositoryInput,
  ): Promise<OrderRecord> {
    return db.transaction(async (tx) => {
      const [created] = await tx
        .insert(orders)
        .values({
          userId: data.userId,
          domain: data.domain,
          provider: data.provider,
          mailboxCount: data.mailboxCount,
          status: "PENDING",
          idempotencyKey: data.idempotencyKey,
        })
        .returning();

      if (!created) {
        throw new Error("Failed to insert order");
      }

      await tx.insert(orderAuditLogs).values({
        orderId: created.id,
        fromStatus: null,
        toStatus: "PENDING",
        actorId: data.userId,
        actorType: "user",
        reason: "Order created",
      });

      return created;
    });
  },

  async findByIdWithDetails(
    orderId: string,
  ): Promise<OrderDetailRecord | null> {
    const [orderRow] = await db
      .select({
        id: orders.id,
        userId: orders.userId,
        domain: orders.domain,
        provider: orders.provider,
        mailboxCount: orders.mailboxCount,
        status: orders.status,
        idempotencyKey: orders.idempotencyKey,
        errorMessage: orders.errorMessage,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        customerName: user.name,
        customerEmail: user.email,
      })
      .from(orders)
      .innerJoin(user, eq(orders.userId, user.id))
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!orderRow) {
      return null;
    }

    const [orderMailboxes, auditRows] = await Promise.all([
      db
        .select()
        .from(mailboxes)
        .where(eq(mailboxes.orderId, orderId))
        .orderBy(asc(mailboxes.createdAt), asc(mailboxes.emailAddress)),
      db
        .select({
          id: orderAuditLogs.id,
          orderId: orderAuditLogs.orderId,
          fromStatus: orderAuditLogs.fromStatus,
          toStatus: orderAuditLogs.toStatus,
          actorId: orderAuditLogs.actorId,
          actorType: orderAuditLogs.actorType,
          actorEmail: user.email,
          actorName: user.name,
          reason: orderAuditLogs.reason,
          createdAt: orderAuditLogs.createdAt,
        })
        .from(orderAuditLogs)
        .leftJoin(user, eq(orderAuditLogs.actorId, user.id))
        .where(eq(orderAuditLogs.orderId, orderId))
        .orderBy(asc(orderAuditLogs.createdAt)),
    ]);

    return {
      id: orderRow.id,
      userId: orderRow.userId,
      domain: orderRow.domain,
      provider: orderRow.provider,
      mailboxCount: orderRow.mailboxCount,
      status: orderRow.status,
      idempotencyKey: orderRow.idempotencyKey,
      errorMessage: orderRow.errorMessage,
      createdAt: orderRow.createdAt,
      updatedAt: orderRow.updatedAt,
      customer: {
        id: orderRow.userId,
        name: orderRow.customerName,
        email: orderRow.customerEmail,
      },
      mailboxes: orderMailboxes,
      auditLogs: auditRows,
    };
  },

  async findPaginated(
    params: PaginatedOrdersParams,
  ): Promise<PaginatedOrdersResult> {
    const conditions: SQL[] = [];

    if (params.userId) {
      conditions.push(eq(orders.userId, params.userId));
    }
    if (params.q) {
      conditions.push(sql`strpos(lower(${orders.domain}), lower(${params.q})) > 0`);
    }
    if (params.status) {
      conditions.push(eq(orders.status, params.status));
    }
    if (params.provider) {
      conditions.push(eq(orders.provider, params.provider));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (params.page - 1) * params.limit;

    const [countRows, items] = await Promise.all([
      db.select({ total: count() }).from(orders).where(whereClause),
      db
        .select({
          id: orders.id,
          userId: orders.userId,
          domain: orders.domain,
          provider: orders.provider,
          mailboxCount: orders.mailboxCount,
          status: orders.status,
          idempotencyKey: orders.idempotencyKey,
          errorMessage: orders.errorMessage,
          createdAt: orders.createdAt,
          updatedAt: orders.updatedAt,
          customerEmail: user.email,
          customerName: user.name,
        })
        .from(orders)
        .innerJoin(user, eq(orders.userId, user.id))
        .where(whereClause)
        .orderBy(desc(orders.createdAt), desc(orders.id))
        .limit(params.limit)
        .offset(offset),
    ]);

    const total = countRows[0]?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / params.limit));

    return {
      items,
      total,
      page: params.page,
      limit: params.limit,
      totalPages,
    };
  },

  async transitionStatus(
    orderId: string,
    fromStatus: OrderStatus,
    toStatus: OrderStatus,
    actor: OrderTransitionActor,
    options?: TransitionStatusOptions,
  ): Promise<OrderRecord | null> {
    return db.transaction(async (tx) => {
      const updateValues: {
        status: OrderStatus;
        errorMessage?: string | null;
      } = { status: toStatus };

      if (options && "errorMessage" in options) {
        updateValues.errorMessage = options.errorMessage;
      }

      const [updated] = await tx
        .update(orders)
        .set(updateValues)
        .where(and(eq(orders.id, orderId), eq(orders.status, fromStatus)))
        .returning();

      if (!updated) {
        return null;
      }

      if (options?.resetFailedMailboxes) {
        await tx
          .update(mailboxes)
          .set({ status: "PENDING", errorMessage: null })
          .where(
            and(eq(mailboxes.orderId, orderId), eq(mailboxes.status, "FAILED")),
          );
      }

      await tx.insert(orderAuditLogs).values({
        orderId,
        fromStatus,
        toStatus,
        actorId: actor.id,
        actorType: actor.type,
        reason: options?.reason ?? null,
      });

      return updated;
    });
  },
};
