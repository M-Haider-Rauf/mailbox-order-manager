"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createUserAction } from "@/actions/user.actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { UserRole } from "@/domain/types";

interface CreateUserFieldErrors {
  name?: string;
  email?: string;
  password?: string;
  role?: string;
}

function extractFieldErrors(details: unknown): CreateUserFieldErrors {
  if (
    typeof details !== "object" ||
    details === null ||
    !("fieldErrors" in details)
  ) {
    return {};
  }

  const raw = (details as { fieldErrors?: Record<string, string[] | undefined> })
    .fieldErrors;
  if (!raw) {
    return {};
  }

  return {
    name: raw.name?.[0],
    email: raw.email?.[0],
    password: raw.password?.[0],
    role: raw.role?.[0],
  };
}

export function CreateUserForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("customer");
  const [fieldErrors, setFieldErrors] = useState<CreateUserFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await createUserAction({
        name,
        email,
        password,
        role,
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

      setName("");
      setEmail("");
      setPassword("");
      setRole("customer");
      setSuccessMessage(`Created ${result.data.role} account for ${result.data.email}.`);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create user account</CardTitle>
        <CardDescription>
          Provision a new customer or admin account with email and password sign-in.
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

          {successMessage && (
            <div
              role="status"
              className="rounded-[12px] border border-status-success/25 bg-status-success-soft px-3.5 py-2.5 text-[13px] font-medium text-[#047857]"
            >
              {successMessage}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="new-user-name"
                className="text-[13px] font-semibold text-ink-primary"
              >
                Full name
              </label>
              <Input
                id="new-user-name"
                name="name"
                type="text"
                placeholder="Jane Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                invalid={Boolean(fieldErrors.name)}
                disabled={isPending}
              />
              {fieldErrors.name && (
                <p className="text-[12px] font-medium text-accent">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="new-user-email"
                className="text-[13px] font-semibold text-ink-primary"
              >
                Email address
              </label>
              <Input
                id="new-user-email"
                name="email"
                type="email"
                placeholder="jane@example.com"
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
                htmlFor="new-user-password"
                className="text-[13px] font-semibold text-ink-primary"
              >
                Temporary password
              </label>
              <Input
                id="new-user-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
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

            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-ink-primary">
                Role
              </span>
              <div
                role="radiogroup"
                aria-label="User role"
                className="grid h-[46px] grid-cols-2 gap-1 rounded-full bg-nav-idle p-1"
              >
                {(
                  [
                    { value: "customer", label: "Customer" },
                    { value: "admin", label: "Admin" },
                  ] as const
                ).map((option) => {
                  const selected = role === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isPending}
                      onClick={() => setRole(option.value)}
                      className={`cursor-pointer rounded-full px-3 text-[13px] font-semibold transition-all duration-150 ease-fluid ${
                        selected
                          ? "bg-surface-dark text-ink-inverted shadow-elevation-1"
                          : "text-ink-secondary hover:text-ink-primary"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.role && (
                <p className="text-[12px] font-medium text-accent">
                  {fieldErrors.role}
                </p>
              )}
            </div>
          </div>

          <div className="pt-1">
            <Button type="submit" variant="primary" pill disabled={isPending}>
              {isPending ? "Creating account..." : "Create account"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
