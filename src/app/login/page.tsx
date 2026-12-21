import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getSession } from "@/dal/auth.dal";
import { Brand } from "@/components/layout/brand";
import {
  Card,
  CardContent,
  CardHeader,
  CardDescription,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function LoginGate() {
  const session = await getSession();
  if (session)
    redirect(session.user.role === "admin" ? "/admin/orders" : "/orders");
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <div className="m-auto w-full max-w-[420px] space-y-6">
      <div className="flex justify-center">
        <Brand />
      </div>
      <Card className="sm:py-8 sm:px-2">
        <CardHeader>
          <h1>Sign in</h1>
          <CardDescription>
            Use your work account to manage mailbox orders.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-60" />}>
            <LoginGate />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
