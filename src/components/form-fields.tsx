"use client";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Eye, EyeOff, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";

type InputFieldProps = ComponentProps<"input"> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
};
export function InputField({
  id,
  label,
  error,
  hint,
  type,
  ...props
}: InputFieldProps) {
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  return (
    <Field className="gap-2 min-w-0">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <Input
          id={id}
          name={id}
          aria-invalid={!!error}
          aria-describedby={error || hint ? id + "-message" : undefined}
          className={password ? "h-11 scroll-mt-24 pr-11" : "h-11 scroll-mt-24"}
          type={password && visible ? "text" : type}
          {...props}
        />
        {password && (
          <Button
            aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-1 right-1 text-muted-foreground"
            onClick={() => setVisible(!visible)}
            disabled={props.disabled}
          >
            {visible ? <EyeOff /> : <Eye />}
          </Button>
        )}
      </div>
      {error ? (
        <FieldError id={id + "-message"}>{error}</FieldError>
      ) : hint ? (
        <FieldDescription id={id + "-message"}>{hint}</FieldDescription>
      ) : null}
    </Field>
  );
}
export function FormError({ message }: { message: string | null }) {
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!message || !alert.current) return;
    const invalid = alert.current
      .closest("form")
      ?.querySelector<HTMLElement>('[aria-invalid="true"]:enabled');
    if (invalid) invalid.focus();
    else alert.current.focus();
  }, [message]);
  return message ? (
    <Alert
      ref={alert}
      tabIndex={-1}
      className="scroll-mt-24"
      variant="destructive"
    >
      <CircleAlert />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : null;
}
export function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button type="submit" size="lg" disabled={pending} aria-busy={pending}>
      {pending && <Spinner />}
      {children}
    </Button>
  );
}
