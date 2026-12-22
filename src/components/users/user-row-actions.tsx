"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Ellipsis,
  KeyRound,
  UserRound,
  UserRoundCheck,
  UserRoundX,
} from "lucide-react";
import {
  adminSetUserPasswordAction,
  setUserDisabledAction,
} from "@/actions/user.actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { InputField, FormError, SubmitButton } from "@/components/form-fields";

type Props = {
  userId: string;
  userEmail: string;
  disabled: boolean;
  isCurrentUser: boolean;
};
export function UserRowActions({
  userId,
  userEmail,
  disabled,
  isCurrentUser,
}: Props) {
  const router = useRouter();
  const trigger = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<"reset" | "toggle" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toggle = disabled ? "Enable account" : "Disable account";
  function close() {
    setDialog(null);
    setError(null);
  }
  function submit(password?: string) {
    start(async () => {
      const result =
        password !== undefined
          ? await adminSetUserPasswordAction({
              userId,
              newPassword: password,
              revokeSessions: true,
            })
          : await setUserDisabledAction({ userId, disabled: !disabled });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      close();
      toast.success(
        password !== undefined
          ? "Password updated"
          : disabled
            ? "Account enabled"
            : "Account disabled",
      );
      router.refresh();
    });
  }
  function restoreFocus(event: Event) {
    event.preventDefault();
    trigger.current?.focus();
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            variant="ghost"
            size="icon"
            aria-label={"Actions for " + userEmail}
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(e) => {
            if (dialog) e.preventDefault();
          }}
        >
          {isCurrentUser ? (
            <DropdownMenuItem asChild>
              <Link href="/account">
                <UserRound />
                Account settings
              </Link>
            </DropdownMenuItem>
          ) : (
            <>
              <DropdownMenuItem onSelect={() => setDialog("reset")}>
                <KeyRound />
                Reset password
              </DropdownMenuItem>
              <DropdownMenuItem
                variant={disabled ? "default" : "destructive"}
                onSelect={() => setDialog("toggle")}
              >
                {disabled ? <UserRoundCheck /> : <UserRoundX />}
                {toggle}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog
        open={dialog === "reset"}
        onOpenChange={(open) => {
          if (!open && !pending) close();
        }}
      >
        <DialogContent onCloseAutoFocus={restoreFocus}>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription className="wrap-anywhere">
              Set a new password for {userEmail}. This signs them out of active
              sessions.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              submit(String(new FormData(e.currentTarget).get("newPassword")));
            }}
          >
            <InputField
              label="New password"
              id="reset-password"
              name="newPassword"
              type="password"
              required
              minLength={8}
              maxLength={128}
              hint="Use 8 to 128 characters."
              autoComplete="new-password"
              disabled={pending}
            />
            <FormError message={error} />
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" type="button" disabled={pending}>
                  Cancel
                </Button>
              </DialogClose>
              <SubmitButton pending={pending}>Reset password</SubmitButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={dialog === "toggle"}
        onOpenChange={(open) => {
          if (!open && !pending) close();
        }}
      >
        <AlertDialogContent onCloseAutoFocus={restoreFocus}>
          <AlertDialogHeader>
            <AlertDialogTitle>{toggle}?</AlertDialogTitle>
            <AlertDialogDescription className="wrap-anywhere">
              {disabled
                ? userEmail + " will be able to sign in again."
                : "This signs " +
                  userEmail +
                  " out of all sessions and blocks future sign-ins."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FormError message={error} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                submit();
              }}
              variant={disabled ? "default" : "destructive"}
            >
              {pending ? "Saving…" : toggle}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
