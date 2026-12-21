import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "dark" | "danger" | "ghost";
export type ButtonSize = "sm" | "md";

interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
  className?: string;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-ink-inverted hover:bg-accent-hover hover:shadow-accent-glow hover:-translate-y-px active:translate-y-0",
  secondary:
    "bg-surface text-ink-primary border border-border-hairline shadow-elevation-1 hover:bg-surface-alt hover:-translate-y-px active:translate-y-0",
  dark: "bg-surface-dark text-ink-inverted hover:bg-surface-dark/90 hover:-translate-y-px active:translate-y-0",
  danger:
    "bg-accent-soft text-accent border border-accent/15 hover:bg-accent hover:text-ink-inverted hover:shadow-accent-glow hover:-translate-y-px active:translate-y-0",
  ghost:
    "bg-transparent text-ink-secondary hover:bg-black/[0.03] hover:text-ink-primary",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12px] font-semibold gap-1.5",
  md: "h-10 px-4 text-[13px] font-semibold gap-2",
};

export function buttonClassName({
  variant = "primary",
  size = "md",
  pill = false,
  className = "",
}: ButtonStyleOptions = {}): string {
  return [
    "inline-flex items-center justify-center whitespace-nowrap select-none cursor-pointer",
    "transition-all duration-150 ease-fluid",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-primary",
    "disabled:pointer-events-none disabled:opacity-50",
    pill ? "rounded-full" : "rounded-[10px]",
    variantClasses[variant],
    sizeClasses[size],
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  pill = false,
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, pill, className })}
      {...props}
    />
  );
}
