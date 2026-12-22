import { randomUUID } from "node:crypto";
import { verifyPassword } from "better-auth/crypto";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db";
import { securityAuditLogs, session, user } from "@/db/schema";
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from "@/lib/errors";
import { UserRepository } from "@/repositories/user.repository";
import { UserService } from "@/services/user.service";

describe("user management integration", () => {
  const adminId = `test-admin-${randomUUID()}`;
  const customerId = `test-cust-${randomUUID()}`;
  const createdUserIds = new Set<string>();

  beforeAll(async () => {
    await db.insert(user).values([
      {
        id: adminId,
        name: "Test Admin",
        email: `${adminId}@example.com`,
        emailVerified: true,
        role: "admin",
        disabled: false,
      },
      {
        id: customerId,
        name: "Test Customer",
        email: `${customerId}@example.com`,
        emailVerified: true,
        role: "customer",
        disabled: false,
      },
    ]);
  });

  afterEach(async () => {
    const ids = [...createdUserIds];
    createdUserIds.clear();
    if (ids.length > 0) {
      await db.delete(user).where(inArray(user.id, ids));
    }
  });

  afterAll(async () => {
    await db
      .delete(securityAuditLogs)
      .where(inArray(securityAuditLogs.actorId, [adminId, customerId]));
    await db.delete(user).where(inArray(user.id, [adminId, customerId]));
    await pool.end();
  });

  it("allows admin to create user accounts and rejects duplicate emails or non-admin actors", async () => {
    const email = `created-${randomUUID()}@example.com`;

    const created = await UserService.createUser(
      { id: adminId, role: "admin" },
      {
        name: "New User",
        email: `  ${email.toUpperCase()} `,
        password: "InitialPassword123!",
        role: "customer",
      },
    );
    createdUserIds.add(created.id);

    expect(created.email).toBe(email);
    expect(created.role).toBe("customer");
    expect(created.disabled).toBe(false);

    const storedHash = await UserRepository.findCredentialPasswordHash(
      created.id,
    );
    expect(storedHash).toBeTruthy();
    expect(
      await verifyPassword({
        hash: storedHash!,
        password: "InitialPassword123!",
      }),
    ).toBe(true);

    await expect(
      UserService.createUser(
        { id: adminId, role: "admin" },
        {
          name: "Duplicate",
          email,
          password: "AnotherPassword123!",
          role: "customer",
        },
      ),
    ).rejects.toThrow(ConflictError);

    await expect(
      UserService.createUser(
        { id: customerId, role: "customer" },
        {
          name: "Unauthorized",
          email: `unauth-${randomUUID()}@example.com`,
          password: "AnotherPassword123!",
          role: "customer",
        },
      ),
    ).rejects.toThrow(ForbiddenError);
  });

  it("allows users to change their own password, rotates their current session, revokes others, and writes an audit log", async () => {
    const created = await UserService.createUser(
      { id: adminId, role: "admin" },
      {
        name: "Self Change User",
        email: `self-${randomUUID()}@example.com`,
        password: "OldPassword123!",
        role: "customer",
      },
    );
    createdUserIds.add(created.id);

    const currentToken = `tok-current-${randomUUID()}`;
    const otherToken = `tok-other-${randomUUID()}`;
    await db.insert(session).values([
      {
        id: randomUUID(),
        token: currentToken,
        userId: created.id,
        expiresAt: new Date(Date.now() + 60_000),
      },
      {
        id: randomUUID(),
        token: otherToken,
        userId: created.id,
        expiresAt: new Date(Date.now() + 60_000),
      },
    ]);

    // Wrong current password rejected
    await expect(
      UserService.changeOwnPassword(
        { id: created.id },
        {
          currentPassword: "WrongPassword123!",
          newPassword: "NewPassword456!",
          confirmPassword: "NewPassword456!",
        },
        currentToken,
      ),
    ).rejects.toThrow(ValidationError);

    // Valid change succeeds and rotates session token
    const result = await UserService.changeOwnPassword(
      { id: created.id },
      {
        currentPassword: "OldPassword123!",
        newPassword: "NewPassword456!",
        confirmPassword: "NewPassword456!",
      },
      currentToken,
    );

    expect(result.rotatedSessionToken).toBeTruthy();
    expect(result.rotatedSessionToken).not.toBe(currentToken);
    expect(result.rotatedSessionToken).not.toBe(otherToken);

    const hash = await UserRepository.findCredentialPasswordHash(created.id);
    expect(
      await verifyPassword({ hash: hash!, password: "NewPassword456!" }),
    ).toBe(true);
    expect(
      await verifyPassword({ hash: hash!, password: "OldPassword123!" }),
    ).toBe(false);

    const remainingSessions = await db
      .select()
      .from(session)
      .where(eq(session.userId, created.id));
    expect(remainingSessions).toHaveLength(1);
    expect(remainingSessions[0]?.token).toBe(result.rotatedSessionToken);

    const auditRows = await db
      .select()
      .from(securityAuditLogs)
      .where(
        and(
          eq(securityAuditLogs.targetUserId, created.id),
          eq(securityAuditLogs.action, "user.password_changed"),
        ),
      );
    expect(auditRows).toHaveLength(1);
  });

  it("allows admin to reset another user's password, blocks self-reset, revokes sessions, and writes an audit log", async () => {
    const created = await UserService.createUser(
      { id: adminId, role: "admin" },
      {
        name: "Reset Target",
        email: `reset-${randomUUID()}@example.com`,
        password: "OldPassword123!",
        role: "customer",
      },
    );
    createdUserIds.add(created.id);

    await db.insert(session).values({
      id: randomUUID(),
      token: `tok-${randomUUID()}`,
      userId: created.id,
      expiresAt: new Date(Date.now() + 60_000),
    });

    // Non-admin reset forbidden
    await expect(
      UserService.adminSetUserPassword(
        { id: customerId, role: "customer" },
        { userId: created.id, newPassword: "AdminSetPassword789!" },
      ),
    ).rejects.toThrow(ForbiddenError);

    // Admin self-reset forbidden (must use Account Settings with current password)
    await expect(
      UserService.adminSetUserPassword(
        { id: adminId, role: "admin" },
        { userId: adminId, newPassword: "AdminSelfReset789!" },
      ),
    ).rejects.toThrow(ForbiddenError);

    await UserService.adminSetUserPassword(
      { id: adminId, role: "admin" },
      { userId: created.id, newPassword: "AdminSetPassword789!" },
    );

    const hash = await UserRepository.findCredentialPasswordHash(created.id);
    expect(
      await verifyPassword({ hash: hash!, password: "AdminSetPassword789!" }),
    ).toBe(true);

    const sessions = await db
      .select()
      .from(session)
      .where(eq(session.userId, created.id));
    expect(sessions).toHaveLength(0);

    const auditRows = await db
      .select()
      .from(securityAuditLogs)
      .where(
        and(
          eq(securityAuditLogs.targetUserId, created.id),
          eq(securityAuditLogs.action, "user.password_reset_by_admin"),
        ),
      );
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]?.actorId).toBe(adminId);
  });

  it("allows admin to disable and re-enable accounts, revoking active sessions and blocking self-disable", async () => {
    const created = await UserService.createUser(
      { id: adminId, role: "admin" },
      {
        name: "Disable Target",
        email: `disable-${randomUUID()}@example.com`,
        password: "UserPassword123!",
        role: "customer",
      },
    );
    createdUserIds.add(created.id);

    await db.insert(session).values({
      id: randomUUID(),
      token: `tok-${randomUUID()}`,
      userId: created.id,
      expiresAt: new Date(Date.now() + 60_000),
    });

    // Self-disable forbidden
    await expect(
      UserService.setUserDisabled(
        { id: adminId, role: "admin" },
        { userId: adminId, disabled: true },
      ),
    ).rejects.toThrow(ForbiddenError);

    // Non-admin disable forbidden
    await expect(
      UserService.setUserDisabled(
        { id: customerId, role: "customer" },
        { userId: created.id, disabled: true },
      ),
    ).rejects.toThrow(ForbiddenError);

    // Disable revokes active sessions
    const disabledRecord = await UserService.setUserDisabled(
      { id: adminId, role: "admin" },
      { userId: created.id, disabled: true },
    );
    expect(disabledRecord.disabled).toBe(true);

    const sessions = await db
      .select()
      .from(session)
      .where(eq(session.userId, created.id));
    expect(sessions).toHaveLength(0);

    // Re-enable succeeds
    const enabledRecord = await UserService.setUserDisabled(
      { id: adminId, role: "admin" },
      { userId: created.id, disabled: false },
    );
    expect(enabledRecord.disabled).toBe(false);

    const auditRows = await db
      .select()
      .from(securityAuditLogs)
      .where(eq(securityAuditLogs.targetUserId, created.id));
    expect(auditRows.map((r) => r.action)).toEqual(
      expect.arrayContaining(["user.created", "user.disabled", "user.enabled"]),
    );
  });

  it("paginates and filters admin users accurately with literal search", async () => {
    const prefix = randomUUID();
    const u1 = await UserService.createUser(
      { id: adminId, role: "admin" },
      {
        name: `Alice ${prefix}`,
        email: `${prefix}-1@example.com`,
        password: "UserPassword123!",
        role: "customer",
      },
    );
    const u2 = await UserService.createUser(
      { id: adminId, role: "admin" },
      {
        name: `Bob ${prefix}`,
        email: `${prefix}-2@example.com`,
        password: "UserPassword123!",
        role: "admin",
      },
    );
    createdUserIds.add(u1.id);
    createdUserIds.add(u2.id);

    await UserService.setUserDisabled(
      { id: adminId, role: "admin" },
      { userId: u1.id, disabled: true },
    );

    const page1 = await UserRepository.findPaginatedWithOrderCounts({
      q: prefix.toUpperCase(),
      page: 1,
      limit: 1,
    });
    expect(page1).toMatchObject({ total: 2, totalPages: 2, page: 1, limit: 1 });
    expect(page1.items).toHaveLength(1);

    const disabledOnly = await UserRepository.findPaginatedWithOrderCounts({
      q: prefix,
      status: "disabled",
      page: 1,
      limit: 10,
    });
    expect(disabledOnly.total).toBe(1);
    expect(disabledOnly.items[0]?.id).toBe(u1.id);

    const adminsOnly = await UserRepository.findPaginatedWithOrderCounts({
      q: prefix,
      role: "admin",
      page: 1,
      limit: 10,
    });
    expect(adminsOnly.total).toBe(1);
    expect(adminsOnly.items[0]?.id).toBe(u2.id);

    const wildcard = await UserRepository.findPaginatedWithOrderCounts({
      q: "%",
      page: 1,
      limit: 10,
    });
    expect(wildcard.total).toBe(0);
  });
});
