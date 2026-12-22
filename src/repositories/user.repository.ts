import { randomBytes, randomUUID } from "node:crypto";
import { and, count, desc, eq, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { account, orders, session, user } from "@/db/schema";
import type { UserRole } from "@/domain/types";
import { ForbiddenError } from "@/lib/errors";
import { SecurityAuditRepository } from "@/repositories/security-audit.repository";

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

export interface PaginatedUsersParams {
  q?: string;
  role?: UserRole;
  status?: "active" | "disabled";
  page: number;
  limit: number;
}

export interface PaginatedUsersResult {
  items: AdminUserListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateUserRepositoryInput {
  name: string;
  email: string;
  role: UserRole;
  passwordHash: string;
  actorId?: string | null;
}

export interface UpdatePasswordOptions {
  revokeSessions?: boolean;
  keepSessionToken?: string;
  rotateSessionToken?: boolean;
  currentSessionToken?: string;
  actorId?: string | null;
  auditAction?: "user.password_changed" | "user.password_reset_by_admin";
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

  async findPaginatedWithOrderCounts(
    params: PaginatedUsersParams,
  ): Promise<PaginatedUsersResult> {
    const conditions: SQL[] = [];

    if (params.q) {
      conditions.push(
        sql`(strpos(lower(${user.name}), lower(${params.q})) > 0 OR strpos(lower(${user.email}), lower(${params.q})) > 0)`,
      );
    }
    if (params.role) {
      conditions.push(eq(user.role, params.role));
    }
    if (params.status) {
      conditions.push(eq(user.disabled, params.status === "disabled"));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (params.page - 1) * params.limit;

    const [countRows, items] = await Promise.all([
      db.select({ total: count() }).from(user).where(whereClause),
      db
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
        .where(whereClause)
        .groupBy(user.id)
        .orderBy(desc(user.createdAt), desc(user.id))
        .limit(params.limit)
        .offset(offset),
    ]);

    const total = countRows[0]?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / params.limit));

    return {
      items,
      total,
      page: params.page,
      limit: params.limit,
      totalPages,
    };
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

      await SecurityAuditRepository.record(
        {
          action: "user.created",
          actorId: data.actorId ?? null,
          targetUserId: created.id,
          metadata: { role: created.role },
        },
        tx,
      );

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
  ): Promise<{ rotatedSessionToken?: string }> {
    return db.transaction(async (tx) => {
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

      let rotatedSessionToken: string | undefined;

      if (options?.rotateSessionToken) {
        let existingCurrent:
          | {
              expiresAt: Date;
              ipAddress: string | null;
              userAgent: string | null;
            }
          | undefined;

        if (options.currentSessionToken) {
          const [found] = await tx
            .select({
              expiresAt: session.expiresAt,
              ipAddress: session.ipAddress,
              userAgent: session.userAgent,
            })
            .from(session)
            .where(
              and(
                eq(session.userId, userId),
                eq(session.token, options.currentSessionToken),
              ),
            )
            .limit(1);
          existingCurrent = found;
        }

        await tx.delete(session).where(eq(session.userId, userId));

        if (existingCurrent) {
          rotatedSessionToken = randomBytes(32).toString("base64url");
          await tx.insert(session).values({
            id: randomUUID(),
            token: rotatedSessionToken,
            userId,
            expiresAt: existingCurrent.expiresAt,
            ipAddress: existingCurrent.ipAddress,
            userAgent: existingCurrent.userAgent,
          });
        }
      } else if (options?.revokeSessions) {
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

      if (options?.auditAction) {
        await SecurityAuditRepository.record(
          {
            action: options.auditAction,
            actorId: options.actorId ?? userId,
            targetUserId: userId,
            metadata: {
              revokeSessions: Boolean(
                options.rotateSessionToken || options.revokeSessions,
              ),
              sessionRotated: Boolean(rotatedSessionToken),
            },
          },
          tx,
        );
      }

      return rotatedSessionToken ? { rotatedSessionToken } : {};
    });
  },

  async setUserDisabled(
    userId: string,
    disabled: boolean,
    actorId?: string | null,
  ): Promise<UserRecord | null> {
    return db.transaction(async (tx) => {
      const [target] = await tx
        .select({
          id: user.id,
          role: user.role,
          disabled: user.disabled,
        })
        .from(user)
        .where(eq(user.id, userId))
        .limit(1)
        .for("update");

      if (!target) {
        return null;
      }

      if (disabled && target.role === "admin" && !target.disabled) {
        const activeAdmins = await tx
          .select({ id: user.id })
          .from(user)
          .where(and(eq(user.role, "admin"), eq(user.disabled, false)))
          .for("update");

        if (activeAdmins.length <= 1) {
          throw new ForbiddenError(
            "Cannot disable the last active administrator",
          );
        }
      }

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

      await SecurityAuditRepository.record(
        {
          action: disabled ? "user.disabled" : "user.enabled",
          actorId: actorId ?? null,
          targetUserId: userId,
        },
        tx,
      );

      return updated;
    });
  },
};
