import { hashPassword, verifyPassword } from "better-auth/crypto";
import {
  adminSetUserPasswordSchema,
  changeOwnPasswordSchema,
  createUserSchema,
  setUserDisabledSchema,
} from "@/domain/schemas";
import type { UserRole } from "@/domain/types";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import {
  UserRepository,
  type UserRecord,
} from "@/repositories/user.repository";

export interface UserServiceActor {
  id: string;
  role: UserRole;
}

function isPgUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const err = error as { code?: unknown; cause?: unknown };
  if (err.code === "23505") {
    return true;
  }
  if (typeof err.cause === "object" && err.cause !== null) {
    return (err.cause as { code?: unknown }).code === "23505";
  }
  return false;
}

export const UserService = {
  async createUser(
    adminActor: UserServiceActor,
    input: unknown,
  ): Promise<UserRecord> {
    if (adminActor.role !== "admin") {
      throw new ForbiddenError("Only admins can create user accounts");
    }

    const parsed = createUserSchema.parse(input);

    const existing = await UserRepository.findByEmail(parsed.email);
    if (existing) {
      throw new ConflictError("An account with this email already exists", {
        fieldErrors: {
          email: ["An account with this email already exists"],
        },
      });
    }

    const passwordHash = await hashPassword(parsed.password);

    try {
      return await UserRepository.createUserWithCredential({
        name: parsed.name,
        email: parsed.email,
        role: parsed.role,
        passwordHash,
        actorId: adminActor.id,
      });
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        throw new ConflictError("An account with this email already exists", {
          fieldErrors: {
            email: ["An account with this email already exists"],
          },
        });
      }
      throw error;
    }
  },

  async changeOwnPassword(
    actor: Pick<UserServiceActor, "id">,
    input: unknown,
    currentSessionToken?: string,
  ): Promise<{ updated: true; rotatedSessionToken?: string }> {
    const parsed = changeOwnPasswordSchema.parse(input);

    const currentHash = await UserRepository.findCredentialPasswordHash(
      actor.id,
    );
    if (!currentHash) {
      throw new NotFoundError("Password credentials not found for this account");
    }

    const matches = await verifyPassword({
      hash: currentHash,
      password: parsed.currentPassword,
    });

    if (!matches) {
      throw new ValidationError("Current password is incorrect", {
        fieldErrors: {
          currentPassword: ["Current password is incorrect"],
        },
      });
    }

    const newHash = await hashPassword(parsed.newPassword);
    const { rotatedSessionToken } = await UserRepository.updatePasswordHash(
      actor.id,
      newHash,
      {
        rotateSessionToken: true,
        currentSessionToken,
        actorId: actor.id,
        auditAction: "user.password_changed",
      },
    );

    return rotatedSessionToken
      ? { updated: true, rotatedSessionToken }
      : { updated: true };
  },

  async adminSetUserPassword(
    adminActor: UserServiceActor,
    input: unknown,
  ): Promise<{ userId: string; updated: true }> {
    if (adminActor.role !== "admin") {
      throw new ForbiddenError("Only admins can change another user's password");
    }

    const parsed = adminSetUserPasswordSchema.parse(input);

    if (parsed.userId === adminActor.id) {
      throw new ForbiddenError(
        "Use Account Settings to change your own password",
      );
    }

    const target = await UserRepository.findById(parsed.userId);
    if (!target) {
      throw new NotFoundError("User not found");
    }

    const newHash = await hashPassword(parsed.newPassword);
    await UserRepository.updatePasswordHash(target.id, newHash, {
      revokeSessions: parsed.revokeSessions,
      actorId: adminActor.id,
      auditAction: "user.password_reset_by_admin",
    });

    return { userId: target.id, updated: true };
  },

  async setUserDisabled(
    adminActor: UserServiceActor,
    input: unknown,
  ): Promise<UserRecord> {
    if (adminActor.role !== "admin") {
      throw new ForbiddenError("Only admins can disable or enable accounts");
    }

    const parsed = setUserDisabledSchema.parse(input);

    if (parsed.userId === adminActor.id && parsed.disabled) {
      throw new ForbiddenError("You cannot disable your own account");
    }

    const updated = await UserRepository.setUserDisabled(
      parsed.userId,
      parsed.disabled,
      adminActor.id,
    );
    if (!updated) {
      throw new NotFoundError("User not found");
    }

    return updated;
  },
};
