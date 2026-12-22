import { TooManyRequestsError } from "@/lib/errors";
import {
  RateLimitRepository,
  type RateLimitRule,
} from "@/repositories/rate-limit.repository";

export async function enforceRateLimit(
  key: string,
  rule: RateLimitRule,
  message = "Too many requests. Please try again later.",
): Promise<void> {
  const decision = await RateLimitRepository.consume(key, rule);
  if (!decision.allowed) {
    throw new TooManyRequestsError(message, {
      retryAfterSeconds: decision.retryAfter ?? rule.window,
    });
  }
}
