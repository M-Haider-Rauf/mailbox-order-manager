"use client";
import { Card, CardContent, CardTitle, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ProviderLabel } from "./labels";
import { PROVIDERS } from "@/domain/types";
import { MailPlus } from "lucide-react";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createOrderAction } from "@/actions/order.actions";
import { InputField, FormError, SubmitButton } from "@/components/form-fields";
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

  const raw = (
    details as { fieldErrors?: Record<string, string[] | undefined> }
  ).fieldErrors;
  if (!raw) {
    return {};
  }

  return {
    domain: raw.domain?.[0],
    provider: raw.provider?.[0],
    mailboxCount: raw.mailboxCount?.[0],
  };
}

export function CreateOrderForm({
  backHref,
  context,
}: {
  backHref: string;
  context: string;
}) {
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

      // Next.js can preserve the form when navigating back to this route.
      idempotencyKeyRef.current = null;
      setDomain("");
      setMailboxCount("5");
      setProvider("google");
      router.replace(`/orders/${result.data.id}?${context}`);
      router.refresh();
    });
  }

  const count = Number(mailboxCount);
  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]"
    >
      <Card>
        <CardContent className="grid gap-6">
          <FormError message={isPending ? null : formError} />
          <InputField
            id="domain"
            label="Domain"
            placeholder="example.com"
            hint="Enter your domain without https:// or a path."
            autoComplete="off"
            autoCapitalize="none"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            error={fieldErrors.domain}
            disabled={isPending}
          />
          <Field>
            <span id="provider-label" className="font-medium">
              Mailbox provider
            </span>
            <RadioGroup
              aria-labelledby="provider-label"
              value={provider}
              disabled={isPending}
              onValueChange={(value) => setProvider(value as Provider)}
              className="sm:grid-cols-2"
            >
              {PROVIDERS.map((p) => (
                <FieldLabel
                  key={p}
                  className="p-4 w-full gap-3 border border-input rounded-lg has-data-[state=checked]:bg-accent has-data-[state=checked]:border-ring"
                >
                  <RadioGroupItem value={p} />
                  <ProviderLabel provider={p} />
                </FieldLabel>
              ))}
            </RadioGroup>
            <FieldError>{fieldErrors.provider}</FieldError>
          </Field>
          <InputField
            id="mailboxCount"
            label="Number of mailboxes"
            type="number"
            min={1}
            max={50}
            step={1}
            hint="Choose 1 to 50 mailboxes per order."
            value={mailboxCount}
            onChange={(e) => setMailboxCount(e.target.value)}
            error={fieldErrors.mailboxCount}
            disabled={isPending}
          />
        </CardContent>
      </Card>
      <Card className="gap-5">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <MailPlus className="size-5" />
            Order summary
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 text-muted-foreground items-center [&>dd]:justify-self-end [&>dd]:font-medium [&>dd]:text-foreground">
            <dt>Domain</dt>
            <dd className="wrap-anywhere text-right">
              {domain.trim().toLowerCase() || "—"}
            </dd>
            <dt>Provider</dt>
            <dd>
              <ProviderLabel provider={provider} />
            </dd>
            <dt>Mailboxes</dt>
            <dd>
              {Number.isInteger(count) && count > 0 && count <= 50
                ? count
                : "—"}
            </dd>
          </dl>
          <Separator />
          <p className="text-muted-foreground leading-relaxed">
            Provisioning starts automatically. You can track each mailbox on the
            order page.
          </p>
          <div className="grid gap-2">
            <SubmitButton pending={isPending}>
              {isPending ? "Creating order…" : "Create order"}
            </SubmitButton>
            <Button variant="ghost" asChild>
              <Link href={backHref}>Cancel</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
