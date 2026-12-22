import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

const DEFAULT_POLL_INTERVAL_MS = 2000;
const DEFAULT_LEASE_TIMEOUT_MS = 5 * 60 * 1000;

function getPollIntervalMs(): number {
  const raw = process.env.WORKER_POLL_INTERVAL_MS;
  if (!raw) {
    return DEFAULT_POLL_INTERVAL_MS;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 100
    ? parsed
    : DEFAULT_POLL_INTERVAL_MS;
}

function getLeaseTimeoutMs(): number {
  const raw = process.env.WORKER_LEASE_TIMEOUT_MS;
  if (!raw) {
    return DEFAULT_LEASE_TIMEOUT_MS;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 10_000
    ? parsed
    : DEFAULT_LEASE_TIMEOUT_MS;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function runWorker(): Promise<void> {
  const { pool } = await import("@/db");
  const { WorkerRepository } = await import("@/repositories/worker.repository");
  const { processOrder } = await import("./processor");

  const pollIntervalMs = getPollIntervalMs();
  const leaseTimeoutMs = getLeaseTimeoutMs();
  const reclaimIntervalMs = Math.min(leaseTimeoutMs, 60_000);
  let lastReclaimAt = 0;
  const workerId = `worker-${process.pid}`;
  const controller = new AbortController();

  const requestShutdown = (signalName: string) => {
    if (controller.signal.aborted) {
      return;
    }
    console.log(
      `[${workerId}] Received ${signalName}, finishing in-flight work and shutting down...`,
    );
    controller.abort();
  };

  process.on("SIGINT", () => requestShutdown("SIGINT"));
  process.on("SIGTERM", () => requestShutdown("SIGTERM"));

  console.log(
    `[${workerId}] Started polling every ${pollIntervalMs}ms for PENDING orders`,
  );

  try {
    while (!controller.signal.aborted) {
      try {
        const now = Date.now();
        if (now - lastReclaimAt >= reclaimIntervalMs) {
          lastReclaimAt = now;
          const reclaimed =
            await WorkerRepository.reclaimStaleProvisioningOrders(
              leaseTimeoutMs,
            );
          if (reclaimed > 0) {
            console.warn(
              `[${workerId}] Reclaimed ${reclaimed} stale PROVISIONING order(s) past ${leaseTimeoutMs}ms lease`,
            );
          }
        }

        const order = await WorkerRepository.claimNextPendingOrder();

        if (!order) {
          await sleep(pollIntervalMs, controller.signal);
          continue;
        }

        console.log(
          `[${workerId}] Claimed order ${order.id} (${order.provider}, ${order.mailboxCount} mailboxes for ${order.domain})`,
        );

        const finished = await processOrder(order);
        console.log(
          `[${workerId}] Completed order ${order.id} -> ${finished?.status ?? "UNKNOWN"}`,
        );
      } catch (error) {
        console.error(`[${workerId}] Poll cycle error:`, error);
        await sleep(pollIntervalMs, controller.signal);
      }
    }
  } finally {
    await pool.end();
    console.log(`[${workerId}] Pool closed. Exiting cleanly.`);
  }
}

runWorker().catch((error: unknown) => {
  console.error("[worker] Fatal startup error:", error);
  process.exit(1);
});
