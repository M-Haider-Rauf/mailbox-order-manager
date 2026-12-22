import { eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimit } from "@/db/schema";

export interface RateLimitRule {
  /** Window duration in seconds */
  window: number;
  /** Maximum allowed requests within the window */
  max: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfter: number | null;
}

export const RateLimitRepository = {
  /**
   * Atomically consumes one request against `key` using a fixed window in PostgreSQL.
   * Safe under concurrent requests because PostgreSQL serializes conflicting upserts.
   */
  async consume(key: string, rule: RateLimitRule): Promise<RateLimitDecision> {
    if (rule.max <= 0) {
      return { allowed: false, retryAfter: Math.max(1, rule.window) };
    }

    const now = Date.now();
    const windowMs = Math.max(1, rule.window) * 1000;
    const expiresAtMs = now + windowMs;

    const [row] = await db
      .insert(rateLimit)
      .values({
        key,
        count: 1,
        windowStartMs: now,
        expiresAtMs,
      })
      .onConflictDoUpdate({
        target: rateLimit.key,
        set: {
          count: sql`CASE
            WHEN ${rateLimit.expiresAtMs} <= ${now} THEN 1
            WHEN ${rateLimit.count} <= ${rule.max} THEN ${rateLimit.count} + 1
            ELSE ${rateLimit.count}
          END`,
          windowStartMs: sql`CASE
            WHEN ${rateLimit.expiresAtMs} <= ${now} THEN ${now}
            ELSE ${rateLimit.windowStartMs}
          END`,
          expiresAtMs: sql`CASE
            WHEN ${rateLimit.expiresAtMs} <= ${now} THEN ${expiresAtMs}
            ELSE ${rateLimit.expiresAtMs}
          END`,
        },
      })
      .returning({
        count: rateLimit.count,
        expiresAtMs: rateLimit.expiresAtMs,
      });

    // Probabilistic background cleanup of expired buckets (~1% of calls)
    if (Math.random() < 0.01) {
      void db
        .delete(rateLimit)
        .where(lt(rateLimit.expiresAtMs, now))
        .catch(() => {});
    }

    if (!row) {
      return { allowed: true, retryAfter: null };
    }

    if (row.count <= rule.max) {
      return { allowed: true, retryAfter: null };
    }

    const retryAfter = Math.max(1, Math.ceil((row.expiresAtMs - now) / 1000));
    return { allowed: false, retryAfter };
  },

  async reset(key: string): Promise<void> {
    await db.delete(rateLimit).where(eq(rateLimit.key, key));
  },

  async pruneExpired(now = Date.now()): Promise<void> {
    await db.delete(rateLimit).where(lt(rateLimit.expiresAtMs, now));
  },
};
