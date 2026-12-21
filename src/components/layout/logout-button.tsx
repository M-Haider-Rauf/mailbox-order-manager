"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function LogoutButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleLogout() {
    startTransition(async () => {
      await authClient.signOut();
      router.push("/login");
      router.refresh();
    });
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      pill
      disabled={isPending}
      onClick={handleLogout}
    >
      {isPending ? "Signing out..." : "Sign out"}
    </Button>
  );
}
