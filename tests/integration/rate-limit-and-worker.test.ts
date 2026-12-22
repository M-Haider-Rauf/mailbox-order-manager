import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db";
import { orderAuditLogs, orders, rateLimit, user } from "@/db/schema";
import { RateLimitRepository } from "@/repositories/rate-limit.repository";
import { WorkerRepository } from "@/repositories/worker.repository";

describe("rate limit and worker lease recovery integration", () => {
  const testUserId = `test-rl-worker-${randomUUID()}`;
  const createdKeys = new Set<string>();
  const createdOrderIds = new Set<string>();

  beforeAll(async () => {
    await db.insert(user).values({
      id: testUserId,
      name: "RateLimit Worker Test User",
      email: `${testUserId}@example.com`,
      emailVerified: true,
      role: "customer",
    });
  });

  afterEach(async () => {
    const keys = [...createdKeys];
    createdKeys.clear();
    if (keys.length > 0) {
      await db.delete(rateLimit).where(inArray(rateLimit.key, keys));
    }

    const orderIds = [...createdOrderIds];
    createdOrderIds.clear();
    if (orderIds.length > 0) {
      await db.delete(orders).where(inArray(orders.id, orderIds));
    }
  });

  afterAll(async () => {
    await db.delete(user).where(eq(user.id, testUserId));
    await pool.end();
  });

  it("atomically enforces rate limits under concurrent requests and supports reset", async () => {
    const key = `test:concurrent:${randomUUID()}`;
    createdKeys.add(key);

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        RateLimitRepository.consume(key, { window: 60, max: 3 }),
      ),
    );

    const allowed = results.filter((r) => r.allowed);
    const blocked = results.filter((r) => !r.allowed);
    expect(allowed).toHaveLength(3);
    expect(blocked).toHaveLength(7);
    for (const item of blocked) {
      expect(item.retryAfter).toBeGreaterThanOrEqual(1);
    }

    await RateLimitRepository.reset(key);
    const afterReset = await RateLimitRepository.consume(key, {
      window: 60,
      max: 3,
    });
    expect(afterReset.allowed).toBe(true);
  });

  it("reclaims stale PROVISIONING orders past lease timeout without touching fresh ones", async () => {
    const staleDate = new Date(Date.now() - 10 * 60 * 1000);
    const freshDate = new Date();

    const [staleOrder, freshOrder] = await db
      .insert(orders)
      .values([
        {
          userId: testUserId,
          domain: `stale-${randomUUID().slice(0, 8)}.example.com`,
          provider: "google",
          mailboxCount: 2,
          status: "PROVISIONING",
          idempotencyKey: randomUUID(),
          createdAt: staleDate,
          updatedAt: staleDate,
        },
        {
          userId: testUserId,
          domain: `fresh-${randomUUID().slice(0, 8)}.example.com`,
          provider: "microsoft",
          mailboxCount: 2,
          status: "PROVISIONING",
          idempotencyKey: randomUUID(),
          createdAt: freshDate,
          updatedAt: freshDate,
        },
      ])
      .returning();

    createdOrderIds.add(staleOrder!.id);
    createdOrderIds.add(freshOrder!.id);

    const reclaimed = await WorkerRepository.reclaimStaleProvisioningOrders(
      5 * 60 * 1000,
    );
    expect(reclaimed).toBeGreaterThanOrEqual(1);

    const [reloadedStale] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, staleOrder!.id));
    const [reloadedFresh] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, freshOrder!.id));

    expect(reloadedStale?.status).toBe("FAILED");
    expect(reloadedStale?.errorMessage).toContain("timed out");
    expect(reloadedFresh?.status).toBe("PROVISIONING");

    const auditRows = await db
      .select()
      .from(orderAuditLogs)
      .where(eq(orderAuditLogs.orderId, staleOrder!.id));
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]).toMatchObject({
      fromStatus: "PROVISIONING",
      toStatus: "FAILED",
      actorType: "worker",
      reason: "Worker provisioning lease expired",
    });
  });
});
