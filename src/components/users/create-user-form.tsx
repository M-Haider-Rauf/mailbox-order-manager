"use client";
import {
  Sheet,
  SheetTrigger,
  SheetHeader,
  SheetDescription,
  SheetTitle,
  SheetContent,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createUserAction } from "@/actions/user.actions";
import { InputField, FormError, SubmitButton } from "@/components/form-fields";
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

  const raw = (
    details as { fieldErrors?: Record<string, string[] | undefined> }
  ).fieldErrors;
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
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="lg">
          <UserPlus />
          Create user
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Create user</SheetTitle>
          <SheetDescription>
            Set a temporary password and choose what this person can access.
          </SheetDescription>
        </SheetHeader>
        <UserForm close={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
function UserForm({ close }: { close: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("customer");
  const [fieldErrors, setFieldErrors] = useState<CreateUserFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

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
      close();
      toast.success(
        `Created ${result.data.role} account for ${result.data.email}.`,
      );
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 px-4 pb-6">
      <FormError message={isPending ? null : formError} />
      <InputField
        id="new-user-name"
        label="Full name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={fieldErrors.name}
        disabled={isPending}
      />
      <InputField
        id="new-user-email"
        label="Email address"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={fieldErrors.email}
        disabled={isPending}
      />
      <InputField
        id="new-user-password"
        label="Temporary password"
        type="password"
        autoComplete="new-password"
        hint="Use 8 to 128 characters."
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
        disabled={isPending}
      />
      <Field>
        <span className="font-medium" id="role-label">
          Role
        </span>
        <RadioGroup
          aria-labelledby="role-label"
          value={role}
          disabled={isPending}
          onValueChange={(v) => setRole(v as UserRole)}
          className="grid-cols-2"
        >
          {(["customer", "admin"] as const).map((r) => (
            <FieldLabel
              key={r}
              className="capitalize p-3 w-full border rounded-md has-data-[state=checked]:bg-accent"
            >
              <RadioGroupItem value={r} />
              {r}
            </FieldLabel>
          ))}
        </RadioGroup>
        <FieldError>{fieldErrors.role}</FieldError>
      </Field>
      <SubmitButton pending={isPending}>
        {isPending ? "Creating…" : "Create account"}
      </SubmitButton>
    </form>
  );
}
