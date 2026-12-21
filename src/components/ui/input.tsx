import type { InputHTMLAttributes } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export function Input({ invalid = false, className = "", ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={[
        "w-full rounded-[10px] bg-surface-alt px-3.5 py-2.5 text-base font-medium text-ink-primary placeholder:text-ink-muted",
        "border transition-colors duration-150 ease-fluid",
        "focus:bg-surface focus:outline-none focus:border-[1.5px]",
        invalid
          ? "border-accent focus:border-accent"
          : "border-border-hairline focus:border-ink-primary",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className,
      ].join(" ")}
      {...props}
    />
  );
}
