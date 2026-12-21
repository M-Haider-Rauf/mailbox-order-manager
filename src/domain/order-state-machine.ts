import { InvalidStateTransitionError } from "@/lib/errors";
import type { OrderStatus, UserRole } from "./types";

export type TransitionActorRole = UserRole | "worker";

interface TransitionRule {
  readonly to: OrderStatus;
  readonly requiredRole?: "admin";
}

export const ORDER_STATE_TRANSITIONS: Readonly<
  Record<OrderStatus, readonly TransitionRule[]>
> = {
  PENDING: [{ to: "PROVISIONING" }],
  PROVISIONING: [{ to: "ACTIVE" }, { to: "FAILED" }],
  ACTIVE: [],
  FAILED: [{ to: "PENDING", requiredRole: "admin" }],
};

export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  actorRole?: TransitionActorRole,
): boolean {
  const rule = ORDER_STATE_TRANSITIONS[from].find(
    (candidate) => candidate.to === to,
  );
  if (!rule) {
    return false;
  }
  if (rule.requiredRole && actorRole !== rule.requiredRole) {
    return false;
  }
  return true;
}

export function assertValidTransition(
  from: OrderStatus,
  to: OrderStatus,
  actorRole?: TransitionActorRole,
): void {
  const rule = ORDER_STATE_TRANSITIONS[from].find(
    (candidate) => candidate.to === to,
  );

  if (!rule) {
    throw new InvalidStateTransitionError(
      `Invalid order status transition from ${from} to ${to}`,
      {
        from,
        to,
        ...(actorRole !== undefined ? { actorRole } : {}),
      },
    );
  }

  if (rule.requiredRole && actorRole !== rule.requiredRole) {
    throw new InvalidStateTransitionError(
      `Transition from ${from} to ${to} requires ${rule.requiredRole} role`,
      {
        from,
        to,
        actorRole: actorRole ?? null,
        requiredRole: rule.requiredRole,
      },
    );
  }
}

export function getAllowedNextStatuses(
  from: OrderStatus,
  actorRole?: TransitionActorRole,
): OrderStatus[] {
  return ORDER_STATE_TRANSITIONS[from]
    .filter((rule) => !rule.requiredRole || actorRole === rule.requiredRole)
    .map((rule) => rule.to);
}
