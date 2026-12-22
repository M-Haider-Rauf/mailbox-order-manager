import { and, asc, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { mailboxes, orderAuditLogs, orders } from "@/db/schema";
import { assertValidTransition } from "@/domain/order-state-machine";
import type {
  MailboxRecord,
  OrderRecord,
} from "@/repositories/order.repository";

export const WorkerRepository = {
  /**
   * Atomically claims the oldest PENDING order using PostgreSQL FOR UPDATE SKIP LOCKED,
   * transitions it to PROVISIONING, and inserts an audit log entry.
   */
  async claimNextPendingOrder(): Promise<OrderRecord | null> {
    return db.transaction(async (tx) => {
      const [candidate] = await tx
        .select()
        .from(orders)
        .where(eq(orders.status, "PENDING"))
        .orderBy(asc(orders.createdAt))
        .limit(1)
        .for("update", { skipLocked: true });

      if (!candidate) {
        return null;
      }

      assertValidTransition(candidate.status, "PROVISIONING", "worker");

      const [claimed] = await tx
        .update(orders)
        .set({ status: "PROVISIONING" })
        .where(eq(orders.id, candidate.id))
        .returning();

      if (!claimed) {
        return null;
      }

      await tx.insert(orderAuditLogs).values({
        orderId: claimed.id,
        fromStatus: "PENDING",
        toStatus: "PROVISIONING",
        actorId: null,
        actorType: "worker",
        reason: "Worker claimed pending order",
      });

      return claimed;
    });
  },

  /**
   * Ensures all `mailboxCount` rows exist for the order.
   * On retries, preserves existing ACTIVE rows and returns all rows ordered deterministically.
   */
  async ensureOrderMailboxes(
    orderId: string,
    domain: string,
    mailboxCount: number,
  ): Promise<MailboxRecord[]> {
    const existing = await db
      .select()
      .from(mailboxes)
      .where(eq(mailboxes.orderId, orderId))
      .orderBy(asc(mailboxes.createdAt), asc(mailboxes.emailAddress));

    if (existing.length >= mailboxCount) {
      return existing;
    }

    const existingEmails = new Set(existing.map((m) => m.emailAddress));
    const missingRows: {
      orderId: string;
      emailAddress: string;
      status: "PENDING";
    }[] = [];

    for (let i = 1; i <= mailboxCount; i += 1) {
      const emailAddress = `mailbox-${i}@${domain}`;
      if (!existingEmails.has(emailAddress)) {
        missingRows.push({
          orderId,
          emailAddress,
          status: "PENDING",
        });
      }
    }

    if (missingRows.length > 0) {
      await db.insert(mailboxes).values(missingRows);
    }

    return db
      .select()
      .from(mailboxes)
      .where(eq(mailboxes.orderId, orderId))
      .orderBy(asc(mailboxes.createdAt), asc(mailboxes.emailAddress));
  },

  async markMailboxActive(
    mailboxId: string,
    emailAddress: string,
    externalId: string,
  ): Promise<void> {
    await db
      .update(mailboxes)
      .set({
        emailAddress,
        status: "ACTIVE",
        externalId,
        errorMessage: null,
      })
      .where(eq(mailboxes.id, mailboxId));
  },

  async markMailboxFailed(
    mailboxId: string,
    errorMessage: string,
  ): Promise<void> {
    await db
      .update(mailboxes)
      .set({
        status: "FAILED",
        errorMessage,
      })
      .where(eq(mailboxes.id, mailboxId));
  },

  /**
   * Transitions orders stuck in PROVISIONING past `leaseTimeoutMs` to FAILED
   * using FOR UPDATE SKIP LOCKED so crashed workers do not wedge orders forever.
   */
  async reclaimStaleProvisioningOrders(
    leaseTimeoutMs: number,
  ): Promise<number> {
    const cutoff = new Date(Date.now() - Math.max(1, leaseTimeoutMs));

    return db.transaction(async (tx) => {
      const staleOrders = await tx
        .select()
        .from(orders)
        .where(
          and(eq(orders.status, "PROVISIONING"), lt(orders.updatedAt, cutoff)),
        )
        .for("update", { skipLocked: true });

      for (const stale of staleOrders) {
        assertValidTransition(stale.status, "FAILED", "worker");

        await tx
          .update(orders)
          .set({
            status: "FAILED",
            errorMessage:
              "Provisioning timed out before completion; an administrator can retry this order.",
          })
          .where(eq(orders.id, stale.id));

        await tx.insert(orderAuditLogs).values({
          orderId: stale.id,
          fromStatus: "PROVISIONING",
          toStatus: "FAILED",
          actorId: null,
          actorType: "worker",
          reason: "Worker provisioning lease expired",
        });
      }

      return staleOrders.length;
    });
  },
};
