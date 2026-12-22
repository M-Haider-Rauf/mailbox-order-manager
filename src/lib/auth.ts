import { createHash } from "node:crypto";
import { APIError, betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";
import type { UserRole } from "@/domain/types";
import { RateLimitRepository } from "@/repositories/rate-limit.repository";
import { SecurityAuditRepository } from "@/repositories/security-audit.repository";
import { UserRepository } from "@/repositories/user.repository";

const isProduction = process.env.NODE_ENV === "production";

function resolveAuthSecret(): string | undefined {
  const secret = process.env.BETTER_AUTH_SECRET?.trim();
  if (isProduction) {
    if (
      !secret ||
      secret.length < 32 ||
      secret.toLowerCase().includes("replace-with")
    ) {
      throw new Error(
        "BETTER_AUTH_SECRET must be set to a random string of at least 32 characters in production.",
      );
    }
  }
  return secret || undefined;
}

function resolveBaseUrl(): string | undefined {
  const raw = process.env.BETTER_AUTH_URL?.trim();
  if (!raw) {
    if (isProduction) {
      throw new Error("BETTER_AUTH_URL environment variable is required in production.");
    }
    return undefined;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("BETTER_AUTH_URL must be a valid absolute URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("BETTER_AUTH_URL must use http:// or https://.");
  }

  const isLocalhost =
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname === "::1";

  if (isProduction && parsed.protocol !== "https:" && !isLocalhost) {
    throw new Error(
      "BETTER_AUTH_URL must use https:// for non-localhost production deployments.",
    );
  }

  return parsed.toString().replace(/\/$/, "");
}

function resolveTrustedOrigins(): string[] {
  const raw = process.env.BETTER_AUTH_TRUSTED_ORIGINS;
  if (!raw) {
    return [];
  }
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function signInEmailRateLimitKey(email: string): string {
  const normalized = email.trim().toLowerCase();
  const hash = createHash("sha256").update(normalized).digest("hex");
  return `auth:sign-in:email:${hash}`;
}

const authSecret = resolveAuthSecret();
const authBaseUrl = resolveBaseUrl();
const trustedOrigins = resolveTrustedOrigins();

const DISABLED_AUTH_PATHS = [
  "/sign-up/email",
  "/change-password",
  "/update-user",
  "/verify-password",
  "/delete-user",
  "/delete-user/callback",
  "/change-email",
  "/request-password-reset",
  "/reset-password",
  "/send-verification-email",
  "/verify-email",
  "/sign-in/social",
  "/link-social",
  "/unlink-account",
  "/list-accounts",
  "/get-access-token",
  "/refresh-token",
  "/account-info",
  "/list-sessions",
  "/revoke-session",
  "/revoke-sessions",
  "/revoke-other-sessions",
  "/update-session",
];

export const auth = betterAuth({
  appName: "Mailbox Order Manager",
  ...(authSecret ? { secret: authSecret } : {}),
  ...(authBaseUrl ? { baseURL: authBaseUrl } : {}),
  ...(trustedOrigins.length > 0 ? { trustedOrigins } : {}),
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user,
      session,
      account,
      verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
  disabledPaths: DISABLED_AUTH_PATHS,
  rateLimit: {
    enabled: true,
    window: 60,
    max: 120,
    customStorage: {
      consume: (key, rule) => RateLimitRepository.consume(`ba:${key}`, rule),
    },
    customRules: {
      // Coarse ceiling for no-reverse-proxy deployments; per-email throttling
      // (5 attempts / 60s) is enforced in hooks.before so one bad actor cannot
      // trigger a global lockout DoS against other users.
      "/sign-in/email": { window: 60, max: 100 },
    },
  },
  advanced: {
    trustedProxyHeaders: false,
    useSecureCookies: authBaseUrl?.startsWith("https://") ?? false,
    ipAddress: {
      // No reverse proxy: never trust client-supplied X-Forwarded-For headers.
      ipAddressHeaders: [],
    },
  },
  user: {
    additionalFields: {
      role: {
        type: ["customer", "admin"] as UserRole[],
        required: true,
        defaultValue: "customer",
        input: false,
      },
      disabled: {
        type: "boolean",
        required: true,
        defaultValue: false,
        input: false,
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-in/email") {
        const email =
          typeof ctx.body === "object" &&
          ctx.body !== null &&
          "email" in ctx.body &&
          typeof (ctx.body as { email?: unknown }).email === "string"
            ? (ctx.body as { email: string }).email
            : null;

        if (email && email.trim().length > 0) {
          const decision = await RateLimitRepository.consume(
            signInEmailRateLimitKey(email),
            { window: 60, max: 5 },
          );
          if (!decision.allowed) {
            throw new APIError("TOO_MANY_REQUESTS", {
              message:
                "Too many sign-in attempts. Please wait a minute and try again.",
            });
          }
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/get-session") {
        const returned = ctx.context.returned as
          | { user?: { disabled?: boolean } }
          | null
          | undefined;
        if (returned?.user?.disabled) {
          return ctx.json(null);
        }
      }
    }),
  },
  databaseHooks: {
    session: {
      create: {
        before: async (sessionData) => {
          const found = await UserRepository.findById(sessionData.userId);
          if (found?.disabled) {
            await SecurityAuditRepository.record({
              action: "auth.sign_in_blocked_disabled",
              actorId: found.id,
              targetUserId: found.id,
              ipAddress: sessionData.ipAddress ?? null,
              userAgent: sessionData.userAgent ?? null,
            });
            throw new APIError("FORBIDDEN", {
              message:
                "This account has been disabled. Contact an administrator.",
            });
          }
        },
        after: async (sessionData) => {
          await SecurityAuditRepository.record({
            action: "auth.sign_in",
            actorId: sessionData.userId,
            targetUserId: sessionData.userId,
            ipAddress: sessionData.ipAddress ?? null,
            userAgent: sessionData.userAgent ?? null,
          });
          const found = await UserRepository.findById(sessionData.userId);
          if (found) {
            await RateLimitRepository.reset(
              signInEmailRateLimitKey(found.email),
            ).catch(() => {});
          }
        },
      },
      delete: {
        before: async (sessionData) => {
          await SecurityAuditRepository.record({
            action: "auth.session_revoked",
            actorId: sessionData.userId,
            targetUserId: sessionData.userId,
            metadata: { sessionId: sessionData.id },
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type BetterAuthSession = typeof auth.$Infer.Session;
