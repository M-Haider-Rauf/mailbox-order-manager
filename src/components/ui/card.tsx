import type { HTMLAttributes } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: "light" | "dark";
}

export function Card({
  tone = "light",
  className = "",
  ...props
}: CardProps) {
  const toneStyles =
    tone === "dark"
      ? "bg-surface-dark text-ink-inverted border border-white/10 shadow-elevation-2"
      : "bg-surface text-ink-primary border border-[#111315]/[0.04] shadow-elevation-1";

  return (
    <div
      className={`rounded-[24px] p-5 sm:p-6 ${toneStyles} ${className}`}
      {...props}
    />
  );
}

export function CardWell({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-[16px] bg-surface-alt border border-border-hairline/70 p-4 ${className}`}
      {...props}
    />
  );
}

export function CardHeader({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={`mb-4 flex flex-col gap-1 ${className}`} {...props} />;
}

export function CardTitle({
  className = "",
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={`text-[16px] font-semibold leading-[22px] tracking-[-0.01em] ${className}`}
      {...props}
    />
  );
}

export function CardDescription({
  className = "",
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={`text-[13px] font-medium leading-[18px] text-ink-secondary ${className}`}
      {...props}
    />
  );
}

export function CardContent({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={className} {...props} />;
}
