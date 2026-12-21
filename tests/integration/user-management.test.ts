import { randomUUID } from "node:crypto";
import { verifyPassword } from "better-auth/crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db";
import { session, user } from "@/db/schema";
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

  it("allows users to change their own password and keeps their current session while revoking others", async () => {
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

    // Valid change succeeds
    await UserService.changeOwnPassword(
      { id: created.id },
      {
        currentPassword: "OldPassword123!",
        newPassword: "NewPassword456!",
        confirmPassword: "NewPassword456!",
      },
      currentToken,
    );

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
    expect(remainingSessions[0]?.token).toBe(currentToken);
  });

  it("allows admin to reset another user's password and revoke their sessions", async () => {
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

    await expect(
      UserService.adminSetUserPassword(
        { id: customerId, role: "customer" },
        { userId: created.id, newPassword: "AdminSetPassword789!" },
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
  });
});
