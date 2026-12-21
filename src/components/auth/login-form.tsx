"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { InputField, FormError, SubmitButton } from "@/components/form-fields";
import { loginSchema } from "@/domain/schemas";
import type { UserRole } from "@/domain/types";
import { authClient } from "@/lib/auth-client";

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
          result.error.message ||
            "Invalid email or password. Please try again.",
        );
        return;
      }

      const role = (result.data?.user as { role?: UserRole } | undefined)?.role;
      setPassword("");
      router.replace(role === "admin" ? "/admin/orders" : "/orders");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      <FormError message={isPending ? null : formError} />
      <InputField
        id="email"
        label="Email address"
        type="email"
        autoComplete="email"
        value={email}
        placeholder="you@example.com"
        onChange={(e) => setEmail(e.target.value)}
        error={fieldErrors.email}
        disabled={isPending}
      />
      <InputField
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        placeholder="Enter your password"
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
        disabled={isPending}
      />
      <SubmitButton pending={isPending}>
        {isPending ? "Signing in…" : "Sign in"}
      </SubmitButton>
    </form>
  );
}
