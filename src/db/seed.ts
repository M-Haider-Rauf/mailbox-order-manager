import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { account, user, type UserRole } from "./schema";

loadEnvConfig(process.cwd());

if (process.env.NODE_ENV === "production") {
  console.error(
    "[seed] Refusing to run development seed script with hardcoded credentials when NODE_ENV=production.",
  );
  process.exit(1);
}

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

const SEED_USERS: readonly SeedUser[] = [
  {
    name: "Admin User",
    email: "admin@example.com",
    password: "Admin123!",
    role: "admin",
  },
  {
    name: "Customer One",
    email: "customer1@example.com",
    password: "Customer123!",
    role: "customer",
  },
  {
    name: "Customer Two",
    email: "customer2@example.com",
    password: "Customer123!",
    role: "customer",
  },
];

async function seed() {
  const { db, pool } = await import("./index");

  try {
    for (const seedUser of SEED_USERS) {
      const normalizedEmail = seedUser.email.toLowerCase();

      await db.transaction(async (tx) => {
        const [existingUser] = await tx
          .select()
          .from(user)
          .where(eq(user.email, normalizedEmail))
          .limit(1);

        if (!existingUser) {
          const userId = randomUUID();
          const passwordHash = await hashPassword(seedUser.password);

          await tx.insert(user).values({
            id: userId,
            name: seedUser.name,
            email: normalizedEmail,
            emailVerified: true,
            role: seedUser.role,
          });

          await tx.insert(account).values({
            id: randomUUID(),
            accountId: userId,
            providerId: "credential",
            userId,
            password: passwordHash,
          });

          console.log(
            `[seed] Created ${seedUser.role} user: ${normalizedEmail}`,
          );
          return;
        }

        if (existingUser.role !== seedUser.role) {
          await tx
            .update(user)
            .set({ role: seedUser.role })
            .where(eq(user.id, existingUser.id));
        }

        const [existingCredential] = await tx
          .select({ id: account.id })
          .from(account)
          .where(
            and(
              eq(account.userId, existingUser.id),
              eq(account.providerId, "credential"),
            ),
          )
          .limit(1);

        if (!existingCredential) {
          const passwordHash = await hashPassword(seedUser.password);
          await tx.insert(account).values({
            id: randomUUID(),
            accountId: existingUser.id,
            providerId: "credential",
            userId: existingUser.id,
            password: passwordHash,
          });
          console.log(
            `[seed] Added missing credential account for: ${normalizedEmail}`,
          );
          return;
        }

        console.log(
          `[seed] Existing ${seedUser.role} user skipped: ${normalizedEmail}`,
        );
      });
    }
  } finally {
    await pool.end();
  }
}

seed().catch((error: unknown) => {
  console.error("[seed] Failed to seed database:", error);
  process.exit(1);
});
