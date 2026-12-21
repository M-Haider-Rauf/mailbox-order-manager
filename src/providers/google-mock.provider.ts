import { randomUUID } from "node:crypto";
import type {
  MailboxProvider,
  ProvisionMailboxResult,
} from "./mailbox-provider.interface";

export interface MockProviderOptions {
  minLatencyMs?: number;
  maxLatencyMs?: number;
  failureRate?: number;
}

const DEFAULT_MIN_LATENCY_MS = 2000;
const DEFAULT_MAX_LATENCY_MS = 4000;
const DEFAULT_FAILURE_RATE = 0.2;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GoogleMockProvider implements MailboxProvider {
  private readonly minLatencyMs: number;
  private readonly maxLatencyMs: number;
  private readonly failureRate: number;

  constructor(options?: MockProviderOptions) {
    this.minLatencyMs = options?.minLatencyMs ?? DEFAULT_MIN_LATENCY_MS;
    this.maxLatencyMs = options?.maxLatencyMs ?? DEFAULT_MAX_LATENCY_MS;
    this.failureRate = options?.failureRate ?? DEFAULT_FAILURE_RATE;
  }

  async provisionMailbox(
    domain: string,
    index: number,
  ): Promise<ProvisionMailboxResult> {
    const latency =
      this.minLatencyMs +
      Math.floor(Math.random() * (this.maxLatencyMs - this.minLatencyMs + 1));
    await delay(latency);

    const emailAddress = `mailbox-${index}@${domain}`;

    if (Math.random() < this.failureRate) {
      throw new Error(
        `Google Workspace API rejected provisioning for ${emailAddress} (simulated transient error)`,
      );
    }

    return {
      emailAddress,
      externalId: `gws_${randomUUID()}`,
    };
  }
}
