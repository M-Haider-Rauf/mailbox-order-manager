"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export function LogoutButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <DropdownMenuItem
      disabled={pending}
      onSelect={(event) => {
        event.preventDefault();
        start(async () => {
          const { error } = await authClient.signOut();
          if (error) {
            toast.error("Could not sign out. Try again.");
            return;
          }
          router.replace("/login");
          router.refresh();
        });
      }}
    >
      <LogOut />
      {pending ? "Signing out…" : "Sign out"}
    </DropdownMenuItem>
  );
}
