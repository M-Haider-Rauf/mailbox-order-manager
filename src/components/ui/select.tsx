import type { SelectHTMLAttributes } from "react";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export function Select({
  invalid = false,
  className = "",
  ...props
}: SelectProps) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={[
        "w-full rounded-[10px] bg-surface-alt px-3.5 py-2.5 text-base font-medium text-ink-primary",
        "border transition-colors duration-150 ease-fluid cursor-pointer",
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
