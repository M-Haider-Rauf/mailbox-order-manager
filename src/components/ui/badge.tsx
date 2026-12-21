import type {
  MailboxStatus,
  OrderStatus,
  Provider,
  UserRole,
} from "@/domain/types";

type CombinedStatus = OrderStatus | MailboxStatus;

const statusStyles: Record<
  CombinedStatus,
  { pill: string; dot: string; label: string; pulse?: boolean }
> = {
  PENDING: {
    pill: "bg-status-warning-soft text-[#B81D46] border border-accent/15",
    dot: "bg-status-warning",
    label: "Pending",
  },
  PROVISIONING: {
    pill: "bg-status-info-soft text-[#1D4ED8] border border-status-info/20",
    dot: "bg-status-info",
    label: "Provisioning",
    pulse: true,
  },
  ACTIVE: {
    pill: "bg-status-success-soft text-[#047857] border border-status-success/20",
    dot: "bg-status-success",
    label: "Active",
  },
  FAILED: {
    pill: "bg-status-danger-soft text-accent-hover border border-accent/20",
    dot: "bg-status-danger",
    label: "Failed",
  },
};

export function StatusBadge({ status }: { status: CombinedStatus }) {
  const style = statusStyles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-[0.01em] ${style.pill}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${style.dot} ${style.pulse ? "animate-pulse-subtle" : ""}`}
      />
      {style.label}
    </span>
  );
}

const providerConfig: Record<Provider, { label: string; dot: string }> = {
  google: {
    label: "Google Workspace",
    dot: "bg-[#4285F4]",
  },
  microsoft: {
    label: "Microsoft 365",
    dot: "bg-[#111315]",
  },
};

export function ProviderBadge({ provider }: { provider: Provider }) {
  const config = providerConfig[provider];

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-alt border border-border-hairline px-2.5 py-1 text-[11px] font-semibold tracking-[0.01em] text-ink-primary">
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${config.dot}`}
      />
      {config.label}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const isAdmin = role === "admin";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.01em] ${
        isAdmin
          ? "bg-accent-soft text-accent border border-accent/15"
          : "bg-nav-idle text-ink-secondary"
      }`}
    >
      {isAdmin ? "Admin" : "Customer"}
    </span>
  );
}
