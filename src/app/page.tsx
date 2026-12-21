import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/dal/auth.dal";

async function HomeRedirect(): Promise<never> {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  if (session.user.role === "admin") {
    redirect("/admin/orders");
  }

  redirect("/orders");
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-24 text-[13px] font-medium text-muted-foreground">
          Loading workspace...
        </div>
      }
    >
      <HomeRedirect />
    </Suspense>
  );
}
