"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createOrderAction } from "@/actions/order.actions";
import { Button, buttonClassName } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardWell,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Provider } from "@/domain/types";

interface FieldErrors {
  domain?: string;
  provider?: string;
  mailboxCount?: string;
}

function extractFieldErrors(details: unknown): FieldErrors {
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
    domain: raw.domain?.[0],
    provider: raw.provider?.[0],
    mailboxCount: raw.mailboxCount?.[0],
  };
}

export function CreateOrderForm() {
  const router = useRouter();
  const idempotencyKeyRef = useRef<string | null>(null);
  const [domain, setDomain] = useState("");
  const [provider, setProvider] = useState<Provider>("google");
  const [mailboxCount, setMailboxCount] = useState("5");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const idempotencyKey = (idempotencyKeyRef.current ??= crypto.randomUUID());

    startTransition(async () => {
      const result = await createOrderAction({
        domain,
        provider,
        mailboxCount: Number(mailboxCount),
        idempotencyKey,
      });

      if (!result.ok) {
        const nextFieldErrors = extractFieldErrors(result.error.details);
        setFieldErrors(nextFieldErrors);
        if (Object.values(nextFieldErrors).every((v) => !v)) {
          setFormError(result.error.message);
        } else {
          setFormError("Please fix the highlighted fields and try again.");
        }
        return;
      }

      router.push(`/orders/${result.data.id}`);
      router.refresh();
    });
  }

  const parsedCount = Number.parseInt(mailboxCount, 10);
  const displayCount =
    Number.isFinite(parsedCount) && parsedCount > 0 ? parsedCount : 0;
  const previewDomain = domain.trim().toLowerCase() || "example.com";

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <h1 className="text-[28px] font-semibold leading-[34px] tracking-[-0.02em] text-ink-primary">
            Create mailbox order
          </h1>
          <CardDescription>
            Request a batch of pre-warmed mailboxes for your sending domain.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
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
                htmlFor="domain"
                className="text-[13px] font-semibold text-ink-primary"
              >
                Domain
              </label>
              <Input
                id="domain"
                name="domain"
                type="text"
                autoComplete="off"
                placeholder="acme.com"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                invalid={Boolean(fieldErrors.domain)}
                disabled={isPending}
                className="font-mono"
              />
              {fieldErrors.domain ? (
                <p className="text-[12px] font-medium text-accent">
                  {fieldErrors.domain}
                </p>
              ) : (
                <p className="text-[12px] font-medium text-ink-secondary">
                  Enter a valid domain without protocol or path (for example,
                  mail.acme.com).
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-ink-primary">
                Provider
              </span>
              <div
                role="radiogroup"
                aria-label="Provider"
                className="grid grid-cols-2 gap-1.5 rounded-full bg-nav-idle p-1"
              >
                {(
                  [
                    { value: "google", label: "Google Workspace" },
                    { value: "microsoft", label: "Microsoft 365" },
                  ] as const
                ).map((option) => {
                  const selected = provider === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isPending}
                      onClick={() => setProvider(option.value)}
                      className={`cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold transition-all duration-150 ease-fluid ${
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
              {fieldErrors.provider && (
                <p className="text-[12px] font-medium text-accent">
                  {fieldErrors.provider}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="mailboxCount"
                className="text-[13px] font-semibold text-ink-primary"
              >
                Mailbox count
              </label>
              <Input
                id="mailboxCount"
                name="mailboxCount"
                type="number"
                min={1}
                max={50}
                step={1}
                value={mailboxCount}
                onChange={(e) => setMailboxCount(e.target.value)}
                invalid={Boolean(fieldErrors.mailboxCount)}
                disabled={isPending}
                className="tabular-nums"
              />
              {fieldErrors.mailboxCount ? (
                <p className="text-[12px] font-medium text-accent">
                  {fieldErrors.mailboxCount}
                </p>
              ) : (
                <p className="text-[12px] font-medium text-ink-secondary">
                  Choose between 1 and 50 mailboxes per order.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" variant="primary" disabled={isPending}>
                {isPending ? "Creating order..." : "Create order"}
              </Button>
              <Link
                href="/orders"
                className={buttonClassName({ variant: "secondary" })}
              >
                Cancel
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-5">
        <Card tone="dark">
          <div className="flex flex-col gap-4">
            <span className="text-[11px] font-semibold tracking-[0.01em] text-ink-muted">
              Order summary
            </span>
            <div>
              <p className="text-[24px] font-bold leading-[30px] tracking-[-0.03em] tabular-nums text-ink-inverted">
                {displayCount} {displayCount === 1 ? "mailbox" : "mailboxes"}
              </p>
              <p className="mt-1 truncate font-mono text-[13px] text-white/75">
                {previewDomain}
              </p>
            </div>
            <div className="h-px bg-white/10" />
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-white/60">Provider</span>
              <span className="font-semibold text-ink-inverted">
                {provider === "google" ? "Google Workspace" : "Microsoft 365"}
              </span>
            </div>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-white/60">Initial status</span>
              <span className="font-semibold text-ink-inverted">Pending</span>
            </div>
          </div>
        </Card>

        <Card>
          <CardWell className="flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-ink-primary">
              What happens next
            </p>
            <p className="text-[13px] font-medium leading-[18px] text-ink-secondary">
              Your order enters the provisioning queue immediately. Each
              mailbox is provisioned in the background and tracked on the order
              detail page.
            </p>
          </CardWell>
        </Card>
      </div>
    </div>
  );
}
