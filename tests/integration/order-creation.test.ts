import { OrderRepository } from "@/repositories/order.repository";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { db, pool } from "@/db";
import { orderAuditLogs, orders, user } from "@/db/schema";
import { createOrderSchema } from "@/domain/schemas";
import { ConflictError } from "@/lib/errors";
import { OrderService } from "@/services/order.service";

describe("order creation integration", () => {
  const testUserId = `test-user-${randomUUID()}`;
  const otherUserId = `test-other-${randomUUID()}`;
  const createdOrderIds = new Set<string>();

  beforeAll(async () => {
    await db.insert(user).values([
      {
        id: testUserId,
        name: "Integration Test Customer",
        email: `${testUserId}@example.com`,
        emailVerified: true,
        role: "customer",
      },
      {
        id: otherUserId,
        name: "Other Integration Customer",
        email: `${otherUserId}@example.com`,
        emailVerified: true,
        role: "customer",
      },
    ]);
  });

  afterEach(async () => {
    const ids = [...createdOrderIds];
    createdOrderIds.clear();
    if (ids.length > 0) {
      await db.delete(orders).where(inArray(orders.id, ids));
    }
  });

  afterAll(async () => {
    await db.delete(user).where(inArray(user.id, [testUserId, otherUserId]));
    await pool.end();
  });

  it("searches literal domains within the customer, provider and status scope before pagination", async () => {
    const prefix = randomUUID();
    for (const [index, userId] of [
      testUserId,
      testUserId,
      testUserId,
      otherUserId,
    ].entries()) {
      const order = await OrderService.createOrder(
        { id: userId },
        {
          domain: prefix + index + ".example.org",
          provider: index === 2 ? "microsoft" : "google",
          mailboxCount: 1,
          idempotencyKey: randomUUID(),
        },
      );
      createdOrderIds.add(order.id);
    }

    const filters = {
      userId: testUserId,
      q: prefix.toUpperCase(),
      provider: "google",
      status: "PENDING",
      limit: 1,
      page: 1,
    } as const;
    const first = await OrderRepository.findPaginated(filters);
    const second = await OrderRepository.findPaginated({ ...filters, page: 2 });
    expect(first).toMatchObject({ total: 2, totalPages: 2 });
    expect(first.items[0]?.userId).toBe(testUserId);
    expect(second.items[0]?.userId).toBe(testUserId);
    expect(second.items[0]?.id).not.toBe(first.items[0]?.id);
    expect(
      (await OrderRepository.findPaginated({ ...filters, userId: undefined }))
        .total,
    ).toBe(3);
    expect(
      (await OrderRepository.findPaginated({ ...filters, status: "ACTIVE" }))
        .total,
    ).toBe(0);
    expect(
      (await OrderRepository.findPaginated({ ...filters, q: "%" })).total,
    ).toBe(0);
  });

  it("persists a new order in PENDING status with an initial audit log entry", async () => {
    const idempotencyKey = randomUUID();

    const created = await OrderService.createOrder(
      { id: testUserId },
      {
        domain: "  Acme-Warmup.IO ",
        provider: "google",
        mailboxCount: 5,
        idempotencyKey,
      },
    );
    createdOrderIds.add(created.id);

    expect(created.status).toBe("PENDING");
    expect(created.domain).toBe("acme-warmup.io");
    expect(created.provider).toBe("google");
    expect(created.mailboxCount).toBe(5);
    expect(created.userId).toBe(testUserId);
    expect(created.idempotencyKey).toBe(idempotencyKey);

    const [persistedOrder] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, created.id));
    expect(persistedOrder).toBeDefined();
    expect(persistedOrder?.status).toBe("PENDING");

    const auditRows = await db
      .select()
      .from(orderAuditLogs)
      .where(eq(orderAuditLogs.orderId, created.id));
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]?.fromStatus).toBeNull();
    expect(auditRows[0]?.toStatus).toBe("PENDING");
    expect(auditRows[0]?.actorId).toBe(testUserId);
    expect(auditRows[0]?.actorType).toBe("user");
  });

  it("replays the same order without creating duplicates on repeated idempotencyKey", async () => {
    const idempotencyKey = randomUUID();
    const payload = {
      domain: "idempotent.example.com",
      provider: "microsoft" as const,
      mailboxCount: 3,
      idempotencyKey,
    };

    const first = await OrderService.createOrder({ id: testUserId }, payload);
    createdOrderIds.add(first.id);

    const second = await OrderService.createOrder({ id: testUserId }, payload);

    expect(second.id).toBe(first.id);

    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.idempotencyKey, idempotencyKey));
    expect(rows).toHaveLength(1);

    const auditRows = await db
      .select()
      .from(orderAuditLogs)
      .where(eq(orderAuditLogs.orderId, first.id));
    expect(auditRows).toHaveLength(1);
  });

  it("handles concurrent requests with the same idempotencyKey safely", async () => {
    const idempotencyKey = randomUUID();
    const payload = {
      domain: "concurrent.example.com",
      provider: "google" as const,
      mailboxCount: 2,
      idempotencyKey,
    };

    const [a, b] = await Promise.all([
      OrderService.createOrder({ id: testUserId }, payload),
      OrderService.createOrder({ id: testUserId }, payload),
    ]);
    createdOrderIds.add(a.id);
    createdOrderIds.add(b.id);

    expect(a.id).toBe(b.id);

    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.idempotencyKey, idempotencyKey));
    expect(rows).toHaveLength(1);
  });

  it("throws ConflictError if a different user reuses an existing idempotencyKey", async () => {
    const idempotencyKey = randomUUID();

    const first = await OrderService.createOrder(
      { id: testUserId },
      {
        domain: "collision.example.com",
        provider: "google",
        mailboxCount: 1,
        idempotencyKey,
      },
    );
    createdOrderIds.add(first.id);

    await expect(
      OrderService.createOrder(
        { id: otherUserId },
        {
          domain: "other.example.com",
          provider: "google",
          mailboxCount: 1,
          idempotencyKey,
        },
      ),
    ).rejects.toThrow(ConflictError);
  });

  it("throws ConflictError if the same user reuses an idempotencyKey with different parameters", async () => {
    const idempotencyKey = randomUUID();

    const first = await OrderService.createOrder(
      { id: testUserId },
      {
        domain: "mismatch-first.example.com",
        provider: "google",
        mailboxCount: 2,
        idempotencyKey,
      },
    );
    createdOrderIds.add(first.id);

    await expect(
      OrderService.createOrder(
        { id: testUserId },
        {
          domain: "mismatch-second.example.com",
          provider: "google",
          mailboxCount: 2,
          idempotencyKey,
        },
      ),
    ).rejects.toThrow(ConflictError);

    await expect(
      OrderService.createOrder(
        { id: testUserId },
        {
          domain: "mismatch-first.example.com",
          provider: "microsoft",
          mailboxCount: 2,
          idempotencyKey,
        },
      ),
    ).rejects.toThrow(ConflictError);

    await expect(
      OrderService.createOrder(
        { id: testUserId },
        {
          domain: "mismatch-first.example.com",
          provider: "google",
          mailboxCount: 5,
          idempotencyKey,
        },
      ),
    ).rejects.toThrow(ConflictError);
  });

  it("rejects invalid payloads via createOrderSchema and OrderService", async () => {
    const validKey = randomUUID();

    expect(
      createOrderSchema.safeParse({
        domain: "acme.com",
        provider: "google",
        mailboxCount: 51,
        idempotencyKey: validKey,
      }).success,
    ).toBe(false);

    expect(
      createOrderSchema.safeParse({
        domain: "acme.com",
        provider: "google",
        mailboxCount: 0,
        idempotencyKey: validKey,
      }).success,
    ).toBe(false);

    expect(
      createOrderSchema.safeParse({
        domain: "not-a-valid-domain",
        provider: "google",
        mailboxCount: 5,
        idempotencyKey: validKey,
      }).success,
    ).toBe(false);

    expect(
      createOrderSchema.safeParse({
        domain: "https://acme.com",
        provider: "microsoft",
        mailboxCount: 5,
        idempotencyKey: validKey,
      }).success,
    ).toBe(false);

    await expect(
      OrderService.createOrder(
        { id: testUserId },
        {
          domain: "invalid-domain",
          provider: "google",
          mailboxCount: 51,
          idempotencyKey: validKey,
        },
      ),
    ).rejects.toThrow(ZodError);

    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.idempotencyKey, validKey));
    expect(rows).toHaveLength(0);
  });
});
