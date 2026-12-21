import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getSession } from "@/dal/auth.dal";

async function LoginGate() {
  const session = await getSession();

  if (session) {
    redirect(session.user.role === "admin" ? "/admin/orders" : "/orders");
  }

  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
      <Suspense
        fallback={
          <div className="h-96 w-full max-w-md rounded-[24px] bg-surface p-6 shadow-elevation-1" />
        }
      >
        <LoginGate />
      </Suspense>
    </div>
  );
}
