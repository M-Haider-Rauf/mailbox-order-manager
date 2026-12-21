import { APIError, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";
import type { UserRole } from "@/domain/types";
import { UserRepository } from "@/repositories/user.repository";

export const auth = betterAuth({
  appName: "Mailbox Order Manager",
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
  databaseHooks: {
    session: {
      create: {
        before: async (sessionData) => {
          const found = await UserRepository.findById(sessionData.userId);
          if (found?.disabled) {
            throw new APIError("FORBIDDEN", {
              message:
                "This account has been disabled. Contact an administrator.",
            });
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type BetterAuthSession = typeof auth.$Infer.Session;
