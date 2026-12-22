import { assertValidTransition } from "@/domain/order-state-machine";
import type { MailboxProvider } from "@/providers/mailbox-provider.interface";
import { getMailboxProvider } from "@/providers/provider.factory";
import {
  OrderRepository,
  type MailboxRecord,
  type OrderRecord,
} from "@/repositories/order.repository";
import { WorkerRepository } from "@/repositories/worker.repository";

const PROVISIONING_BATCH_SIZE = 5;
const MAX_STORED_ERROR_LENGTH = 500;

function sanitizeStoredError(raw: string): string {
  const cleaned = raw.replace(/[\r\n\t]+/g, " ").trim();
  if (cleaned.length <= MAX_STORED_ERROR_LENGTH) {
    return cleaned;
  }
  return cleaned.slice(0, MAX_STORED_ERROR_LENGTH - 1) + "…";
}

function extractMailboxIndex(
  emailAddress: string,
  fallbackIndex: number,
): number {
  const match = /^mailbox-(\d+)@/i.exec(emailAddress);
  if (!match?.[1]) {
    return fallbackIndex;
  }
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackIndex;
}

export async function processOrder(
  order: OrderRecord,
  providerOverride?: MailboxProvider,
): Promise<OrderRecord | null> {
  const provider = providerOverride ?? getMailboxProvider(order.provider);

  try {
    const allMailboxes = await WorkerRepository.ensureOrderMailboxes(
      order.id,
      order.domain,
      order.mailboxCount,
    );

    const pendingItems: { mailbox: MailboxRecord; index: number }[] = [];
    allMailboxes.forEach((mailbox, idx) => {
      if (mailbox.status !== "ACTIVE") {
        pendingItems.push({
          mailbox,
          index: extractMailboxIndex(mailbox.emailAddress, idx + 1),
        });
      }
    });

    let failedCount = 0;
    const failureReasons: string[] = [];

    for (let i = 0; i < pendingItems.length; i += PROVISIONING_BATCH_SIZE) {
      const batch = pendingItems.slice(i, i + PROVISIONING_BATCH_SIZE);

      await Promise.all(
        batch.map(async ({ mailbox, index }) => {
          try {
            const result = await provider.provisionMailbox(order.domain, index);
            await WorkerRepository.markMailboxActive(
              mailbox.id,
              result.emailAddress,
              result.externalId,
            );
          } catch (error) {
            failedCount += 1;
            const message = sanitizeStoredError(
              error instanceof Error
                ? error.message
                : "Unknown provider provisioning error",
            );
            failureReasons.push(`${mailbox.emailAddress}: ${message}`);
            await WorkerRepository.markMailboxFailed(mailbox.id, message);
          }
        }),
      );
    }

    if (failedCount === 0) {
      assertValidTransition("PROVISIONING", "ACTIVE", "worker");
      return OrderRepository.transitionStatus(
        order.id,
        "PROVISIONING",
        "ACTIVE",
        { id: null, type: "worker" },
        {
          reason: `Provisioned all ${order.mailboxCount} mailbox(es) successfully`,
          errorMessage: null,
        },
      );
    }

    const summary = sanitizeStoredError(
      `${failedCount} of ${order.mailboxCount} mailbox(es) failed to provision. First error: ${failureReasons[0] ?? "Provider error"}`,
    );
    assertValidTransition("PROVISIONING", "FAILED", "worker");
    return OrderRepository.transitionStatus(
      order.id,
      "PROVISIONING",
      "FAILED",
      { id: null, type: "worker" },
      {
        reason: `${failedCount} of ${order.mailboxCount} mailbox(es) failed`,
        errorMessage: summary,
      },
    );
  } catch (error) {
    console.error(
      `[worker] Unexpected failure processing order ${order.id}:`,
      error,
    );
    assertValidTransition("PROVISIONING", "FAILED", "worker");
    return OrderRepository.transitionStatus(
      order.id,
      "PROVISIONING",
      "FAILED",
      { id: null, type: "worker" },
      {
        reason: "Unexpected worker exception",
        errorMessage: "Unexpected provisioning error; check worker logs",
      },
    );
  }
}
