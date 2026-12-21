"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireAuth } from "@/dal/auth.dal";
import { actionOk, handleActionError, type ActionResult } from "@/lib/errors";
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
    const result = await UserService.changeOwnPassword(
      session.user,
      input,
      session.session.token,
    );

    return actionOk(result);
  } catch (error) {
    return handleActionError(error);
  }
}

export async function adminSetUserPasswordAction(
  input: unknown,
): Promise<ActionResult<{ userId: string; updated: true }>> {
  try {
    const session = await requireAdmin();
    const result = await UserService.adminSetUserPassword(
      session.user,
      input,
      session.session.token,
    );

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
