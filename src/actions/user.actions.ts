"use server";

import { APIError } from "better-auth";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAdmin, requireAuth } from "@/dal/auth.dal";
import { changeOwnPasswordSchema } from "@/domain/schemas";
import { auth } from "@/lib/auth";
import {
  actionOk,
  handleActionError,
  NotFoundError,
  ValidationError,
  type ActionResult,
} from "@/lib/errors";
import { enforceRateLimit } from "@/lib/rate-limit";
import { RateLimitRepository } from "@/repositories/rate-limit.repository";
import { SecurityAuditRepository } from "@/repositories/security-audit.repository";
import type { UserRecord } from "@/repositories/user.repository";
import { UserService } from "@/services/user.service";

export async function createUserAction(
  input: unknown,
): Promise<ActionResult<UserRecord>> {
  try {
    const session = await requireAdmin();
    const created = await UserService.createUser(session.user, input);

    revalidatePath("/admin/users");
    return actionOk(created);
  } catch (error) {
    return handleActionError(error);
  }
}

export async function changeOwnPasswordAction(
  input: unknown,
): Promise<ActionResult<{ updated: true }>> {
  try {
    const session = await requireAuth();
    const rateLimitKey = `action:change-password:${session.user.id}`;
    await enforceRateLimit(
      rateLimitKey,
      { window: 900, max: 5 },
      "Too many password change attempts. Please wait 15 minutes and try again.",
    );

    const parsed = changeOwnPasswordSchema.parse(input);
    const requestHeaders = await headers();

    try {
      // Delegate to Better Auth's server-side API so all sessions are revoked
      // and a freshly rotated signed HttpOnly session cookie is issued via nextCookies().
      await auth.api.changePassword({
        body: {
          currentPassword: parsed.currentPassword,
          newPassword: parsed.newPassword,
          revokeOtherSessions: true,
        },
        headers: requestHeaders,
      });
    } catch (error) {
      if (error instanceof APIError) {
        const code =
          typeof error.body === "object" &&
          error.body !== null &&
          "code" in error.body
            ? String((error.body as { code?: unknown }).code)
            : "";

        if (code === "INVALID_PASSWORD") {
          throw new ValidationError("Current password is incorrect", {
            fieldErrors: {
              currentPassword: ["Current password is incorrect"],
            },
          });
        }
        if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
          throw new NotFoundError(
            "Password credentials not found for this account",
          );
        }
      }
      throw error;
    }

    await SecurityAuditRepository.record({
      action: "user.password_changed",
      actorId: session.user.id,
      targetUserId: session.user.id,
      metadata: { revokeSessions: true, sessionRotated: true },
    });
    await RateLimitRepository.reset(rateLimitKey).catch(() => {});

    return actionOk({ updated: true });
  } catch (error) {
    return handleActionError(error);
  }
}

export async function adminSetUserPasswordAction(
  input: unknown,
): Promise<ActionResult<{ userId: string; updated: true }>> {
  try {
    const session = await requireAdmin();
    const result = await UserService.adminSetUserPassword(session.user, input);

    revalidatePath("/admin/users");
    return actionOk(result);
  } catch (error) {
    return handleActionError(error);
  }
}

export async function setUserDisabledAction(
  input: unknown,
): Promise<ActionResult<UserRecord>> {
  try {
    const session = await requireAdmin();
    const updated = await UserService.setUserDisabled(session.user, input);

    revalidatePath("/admin/users");
    return actionOk(updated);
  } catch (error) {
    return handleActionError(error);
  }
}
