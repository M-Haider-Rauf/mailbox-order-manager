import {
  Clock3,
  CircleCheck,
  CircleAlert,
  Loader,
  CircleOff,
} from "lucide-react";
import type { OrderStatus, Provider } from "@/domain/types";
import { Badge } from "@/components/ui/badge";

export const statusLabels = {
  PENDING: "Pending",
  PROVISIONING: "Provisioning",
  ACTIVE: "Active",
  FAILED: "Failed",
  DISABLED: "Disabled",
};
const styles = {
  PENDING: [Clock3, "bg-amber-50 text-amber-900 border-amber-200"],
  PROVISIONING: [Loader, "bg-blue-50 text-blue-800 border-blue-100"],
  ACTIVE: [CircleCheck, "bg-emerald-50 text-emerald-800 border-emerald-100"],
  FAILED: [CircleAlert, "bg-red-50 text-red-800 border-red-100"],
  DISABLED: [CircleOff, "bg-muted text-muted-foreground border-border"],
} as const;

export function StatusBadge({ status }: { status: OrderStatus | "DISABLED" }) {
  const [Icon, style] = styles[status];
  return (
    <Badge className={style}>
      <Icon />
      {statusLabels[status]}
    </Badge>
  );
}

export const providerNames = {
  google: "Google Workspace",
  microsoft: "Microsoft 365",
};
export function ProviderLabel({ provider }: { provider: Provider }) {
  return (
    <span className="flex items-center gap-2 text-[13px] font-medium">
      {provider === "google" ? (
        <svg aria-hidden className="shrink-0 size-4" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.4a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.6-5.1 3.6-8.8"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 5.9-1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.1-4 1.1-3.1 0-5.8-2.1-6.8-5H1.1v3.2C3.1 21.3 7.2 24 12 24"
          />
          <path
            fill="#FBBC05"
            d="M5.2 14.2a7 7 0 0 1 0-4.4V6.6H1.1a12 12 0 0 0 0 10.8z"
          />
          <path
            fill="#EA4335"
            d="M12 4.8c1.8 0 3.4.6 4.7 1.9l3.5-3.5A12 12 0 0 0 1.1 6.6l4.1 3.2c1-2.9 3.7-5 6.8-5"
          />
        </svg>
      ) : (
        <svg aria-hidden className="shrink-0 size-4" viewBox="0 0 21 21">
          <path fill="#f25022" d="M0 0h10v10H0z" />
          <path fill="#7fba00" d="M11 0h10v10H11z" />
          <path fill="#00a4ef" d="M0 11h10v10H0z" />
          <path fill="#ffb900" d="M11 11h10v10H11z" />
        </svg>
      )}
      {providerNames[provider]}
    </span>
  );
}
