import { randomUUID } from "node:crypto";
import { and, count, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { account, orders, session, user } from "@/db/schema";
import type { UserRole } from "@/domain/types";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  disabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminUserListItem extends UserRecord {
  orderCount: number;
}

export interface CreateUserRepositoryInput {
  name: string;
  email: string;
  role: UserRole;
  passwordHash: string;
}

export interface UpdatePasswordOptions {
  revokeSessions?: boolean;
  keepSessionToken?: string;
}

export const UserRepository = {
  async findById(userId: string): Promise<UserRecord | null> {
    const [row] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        disabled: user.disabled,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    return row ?? null;
  },

  async findByEmail(email: string): Promise<UserRecord | null> {
    const [row] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        disabled: user.disabled,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    return row ?? null;
  },

  async findAllWithOrderCounts(): Promise<AdminUserListItem[]> {
    return db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        disabled: user.disabled,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        orderCount: count(orders.id),
      })
      .from(user)
      .leftJoin(orders, eq(orders.userId, user.id))
      .groupBy(user.id)
      .orderBy(desc(user.createdAt));
  },

  async createUserWithCredential(
    data: CreateUserRepositoryInput,
  ): Promise<UserRecord> {
    return db.transaction(async (tx) => {
      const userId = randomUUID();

      const [created] = await tx
        .insert(user)
        .values({
          id: userId,
          name: data.name,
          email: data.email,
          emailVerified: true,
          role: data.role,
          disabled: false,
        })
        .returning({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          disabled: user.disabled,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        });

      if (!created) {
        throw new Error("Failed to insert user");
      }

      await tx.insert(account).values({
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: data.passwordHash,
      });

      return created;
    });
  },

  async findCredentialPasswordHash(userId: string): Promise<string | null> {
    const [row] = await db
      .select({ password: account.password })
      .from(account)
      .where(
        and(eq(account.userId, userId), eq(account.providerId, "credential")),
      )
      .limit(1);

    return row?.password ?? null;
  },

  async updatePasswordHash(
    userId: string,
    passwordHash: string,
    options?: UpdatePasswordOptions,
  ): Promise<void> {
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(account)
        .set({ password: passwordHash })
        .where(
          and(eq(account.userId, userId), eq(account.providerId, "credential")),
        )
        .returning({ id: account.id });

      if (updated.length === 0) {
        await tx.insert(account).values({
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: passwordHash,
        });
      }

      if (options?.revokeSessions) {
        if (options.keepSessionToken) {
          await tx
            .delete(session)
            .where(
              and(
                eq(session.userId, userId),
                ne(session.token, options.keepSessionToken),
              ),
            );
        } else {
          await tx.delete(session).where(eq(session.userId, userId));
        }
      }
    });
  },

  async setUserDisabled(
    userId: string,
    disabled: boolean,
  ): Promise<UserRecord | null> {
    return db.transaction(async (tx) => {
      const [updated] = await tx
        .update(user)
        .set({ disabled })
        .where(eq(user.id, userId))
        .returning({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          disabled: user.disabled,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        });

      if (!updated) {
        return null;
      }

      if (disabled) {
        await tx.delete(session).where(eq(session.userId, userId));
      }

      return updated;
    });
  },
};
