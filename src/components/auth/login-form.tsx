"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RoleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardWell,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { loginSchema } from "@/domain/schemas";
import type { UserRole } from "@/domain/types";
import { authClient } from "@/lib/auth-client";

interface SeededHint {
  label: string;
  email: string;
  password: string;
  role: UserRole;
}

const SEEDED_ACCOUNTS: readonly SeededHint[] = [
  {
    label: "Admin",
    email: "admin@example.com",
    password: "Admin123!",
    role: "admin",
  },
  {
    label: "Customer 1",
    email: "customer1@example.com",
    password: "Customer123!",
    role: "customer",
  },
  {
    label: "Customer 2",
    email: "customer2@example.com",
    password: "Customer123!",
    role: "customer",
  },
];

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "email" && !nextErrors.email) {
          nextErrors.email = issue.message;
        }
        if (key === "password" && !nextErrors.password) {
          nextErrors.password = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    startTransition(async () => {
      const result = await authClient.signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result.error) {
        setFormError(
          result.error.message || "Invalid email or password. Please try again.",
        );
        return;
      }

      const role = (result.data?.user as { role?: UserRole } | undefined)?.role;
      router.push(role === "admin" ? "/admin/orders" : "/orders");
      router.refresh();
    });
  }

  function fillSeeded(account: SeededHint) {
    setEmail(account.email);
    setPassword(account.password);
    setFieldErrors({});
    setFormError(null);
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5">
      <Card>
        <CardHeader>
          <h1 className="text-[28px] font-semibold leading-[34px] tracking-[-0.02em] text-ink-primary">
            Sign in
          </h1>
          <CardDescription>
            Sign in with your account to place or manage pre-warmed mailbox
            orders.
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

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="email"
                className="text-[13px] font-semibold text-ink-primary"
              >
                Email address
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                invalid={Boolean(fieldErrors.email)}
                disabled={isPending}
              />
              {fieldErrors.email && (
                <p className="text-[12px] font-medium text-accent">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="password"
                className="text-[13px] font-semibold text-ink-primary"
              >
                Password
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                invalid={Boolean(fieldErrors.password)}
                disabled={isPending}
              />
              {fieldErrors.password && (
                <p className="text-[12px] font-medium text-accent">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={isPending}
              className="mt-1 w-full"
            >
              {isPending ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="mb-3">
          <CardTitle>Seeded accounts</CardTitle>
          <CardDescription>
            Select any seeded account below to populate the form for local
            testing.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {SEEDED_ACCOUNTS.map((account) => (
            <CardWell
              key={account.email}
              className="flex items-center justify-between gap-3 p-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-mono text-[12px] font-medium text-ink-primary">
                    {account.email}
                  </span>
                  <RoleBadge role={account.role} />
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-ink-secondary">
                  {account.password}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                pill
                disabled={isPending}
                onClick={() => fillSeeded(account)}
              >
                Use
              </Button>
            </CardWell>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
