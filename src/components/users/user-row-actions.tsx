"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  adminSetUserPasswordAction,
  setUserDisabledAction,
} from "@/actions/user.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface UserRowActionsProps {
  userId: string;
  userEmail: string;
  disabled: boolean;
  isCurrentUser: boolean;
}

export function UserRowActions({
  userId,
  userEmail,
  disabled,
  isCurrentUser,
}: UserRowActionsProps) {
  const router = useRouter();
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handlePasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const result = await adminSetUserPasswordAction({
        userId,
        newPassword,
        revokeSessions: true,
      });

      if (!result.ok) {
        setFeedback({ type: "error", message: result.error.message });
        return;
      }

      setNewPassword("");
      setShowPasswordForm(false);
      setFeedback({ type: "success", message: "Password updated" });
      router.refresh();
    });
  }

  function handleToggleDisabled() {
    setFeedback(null);

    startTransition(async () => {
      const result = await setUserDisabledAction({
        userId,
        disabled: !disabled,
      });

      if (!result.ok) {
        setFeedback({ type: "error", message: result.error.message });
        return;
      }

      setFeedback({
        type: "success",
        message: result.data.disabled ? "Account disabled" : "Account enabled",
      });
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="secondary"
          size="sm"
          pill
          disabled={isPending}
          onClick={() => {
            setShowPasswordForm((prev) => !prev);
            setFeedback(null);
          }}
        >
          {showPasswordForm ? "Cancel" : "Reset password"}
        </Button>

        {isCurrentUser ? (
          <span className="rounded-full bg-nav-idle px-2.5 py-1 text-[11px] font-semibold text-ink-secondary">
            Current user
          </span>
        ) : (
          <Button
            variant={disabled ? "dark" : "danger"}
            size="sm"
            pill
            disabled={isPending}
            onClick={handleToggleDisabled}
          >
            {isPending
              ? "Saving..."
              : disabled
                ? "Enable account"
                : "Disable account"}
          </Button>
        )}
      </div>

      {showPasswordForm && (
        <form
          onSubmit={handlePasswordReset}
          className="flex w-full max-w-xs items-center gap-2 rounded-[12px] bg-surface-alt border border-border-hairline p-2"
        >
          <Input
            type="password"
            aria-label={`New password for ${userEmail}`}
            placeholder="New password (8+ chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={isPending}
            className="h-9 py-1.5"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            pill
            disabled={isPending}
          >
            {isPending ? "Saving..." : "Save"}
          </Button>
        </form>
      )}

      {feedback && (
        <span
          role={feedback.type === "error" ? "alert" : "status"}
          className={`text-[11px] font-semibold ${
            feedback.type === "error" ? "text-accent" : "text-[#047857]"
          }`}
        >
          {feedback.message}
        </span>
      )}
    </div>
  );
}
