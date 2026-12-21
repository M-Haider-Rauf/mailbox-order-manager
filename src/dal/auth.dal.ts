import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { UserRole } from "@/domain/types";
import { auth } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthSession {
  session: {
    id: string;
    token: string;
    expiresAt: Date;
  };
  user: AuthUser;
}

export const getSession = cache(async (): Promise<AuthSession | null> => {
  const requestHeaders = await headers();
  const result = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!result || result.user.disabled) {
    return null;
  }

  return {
    session: {
      id: result.session.id,
      token: result.session.token,
      expiresAt: result.session.expiresAt,
    },
    user: {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      role: result.user.role,
    },
  };
});

export interface RequireAuthOptions {
  redirectTo?: string;
}

export async function requireAuth(
  options?: RequireAuthOptions,
): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    if (options?.redirectTo) {
      redirect(options.redirectTo);
    }
    throw new UnauthorizedError();
  }
  return session;
}

export interface RequireAdminOptions {
  unauthenticatedRedirectTo?: string;
  forbiddenRedirectTo?: string;
}

export async function requireAdmin(
  options?: RequireAdminOptions,
): Promise<AuthSession> {
  const session = await requireAuth(
    options?.unauthenticatedRedirectTo
      ? { redirectTo: options.unauthenticatedRedirectTo }
      : undefined,
  );

  if (session.user.role !== "admin") {
    if (options?.forbiddenRedirectTo) {
      redirect(options.forbiddenRedirectTo);
    }
    throw new ForbiddenError("Admin access required");
  }

  return session;
}
