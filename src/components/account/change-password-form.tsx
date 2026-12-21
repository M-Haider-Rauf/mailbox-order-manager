"use client";

import { useState, useTransition, type FormEvent } from "react";
import { changeOwnPasswordAction } from "@/actions/user.actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface PasswordFieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

function extractFieldErrors(details: unknown): PasswordFieldErrors {
  if (
    typeof details !== "object" ||
    details === null ||
    !("fieldErrors" in details)
  ) {
    return {};
  }

  const raw = (details as { fieldErrors?: Record<string, string[] | undefined> })
    .fieldErrors;
  if (!raw) {
    return {};
  }

  return {
    currentPassword: raw.currentPassword?.[0],
    newPassword: raw.newPassword?.[0],
    confirmPassword: raw.confirmPassword?.[0],
  };
}

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<PasswordFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await changeOwnPasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });

      if (!result.ok) {
        const nextErrors = extractFieldErrors(result.error.details);
        setFieldErrors(nextErrors);
        if (Object.values(nextErrors).every((v) => !v)) {
          setFormError(result.error.message);
        } else {
          setFormError("Please fix the highlighted fields and try again.");
        }
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage(
        "Password updated. Other active sessions have been signed out.",
      );
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Change password</CardTitle>
        <CardDescription>
          Enter your current password to set a new password for your account.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {formError && (
            <div
              role="alert"
              className="rounded-[12px] border border-accent/20 bg-accent-soft px-3.5 py-2.5 text-[13px] font-medium text-accent-hover"
            >
              {formError}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-[12px] border border-status-success/25 bg-status-success-soft px-3.5 py-2.5 text-[13px] font-medium text-[#047857]"
            >
              {successMessage}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="currentPassword"
              className="text-[13px] font-semibold text-ink-primary"
            >
              Current password
            </label>
            <Input
              id="currentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              placeholder="Enter current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              invalid={Boolean(fieldErrors.currentPassword)}
              disabled={isPending}
            />
            {fieldErrors.currentPassword && (
              <p className="text-[12px] font-medium text-accent">
                {fieldErrors.currentPassword}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="newPassword"
              className="text-[13px] font-semibold text-ink-primary"
            >
              New password
            </label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              invalid={Boolean(fieldErrors.newPassword)}
              disabled={isPending}
            />
            {fieldErrors.newPassword && (
              <p className="text-[12px] font-medium text-accent">
                {fieldErrors.newPassword}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="confirmPassword"
              className="text-[13px] font-semibold text-ink-primary"
            >
              Confirm new password
            </label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              invalid={Boolean(fieldErrors.confirmPassword)}
              disabled={isPending}
            />
            {fieldErrors.confirmPassword && (
              <p className="text-[12px] font-medium text-accent">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <div className="pt-1">
            <Button type="submit" variant="primary" disabled={isPending}>
              {isPending ? "Updating password..." : "Update password"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
