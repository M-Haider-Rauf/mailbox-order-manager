"use client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

import { useState, useTransition, type FormEvent } from "react";
import { changeOwnPasswordAction } from "@/actions/user.actions";
import { InputField, FormError, SubmitButton } from "@/components/form-fields";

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

  const raw = (
    details as { fieldErrors?: Record<string, string[] | undefined> }
  ).fieldErrors;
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
        <CardTitle className="text-lg">Change password</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="grid gap-5">
          <FormError message={isPending ? null : formError} />
          {successMessage && (
            <p
              role="status"
              className="rounded-md bg-emerald-50 text-emerald-800 p-3"
            >
              {successMessage}
            </p>
          )}
          <InputField
            id="currentPassword"
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            error={fieldErrors.currentPassword}
            disabled={isPending}
          />
          <InputField
            id="newPassword"
            label="New password"
            type="password"
            autoComplete="new-password"
            hint="Use 8 to 128 characters."
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            error={fieldErrors.newPassword}
            disabled={isPending}
          />
          <InputField
            id="confirmPassword"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={fieldErrors.confirmPassword}
            disabled={isPending}
          />
          <div>
            <SubmitButton pending={isPending}>
              {isPending ? "Updating…" : "Update password"}
            </SubmitButton>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
