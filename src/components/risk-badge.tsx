import { AlertTriangle, ShieldCheck, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RiskLevel } from "@/lib/landslide-api";

const config: Record<RiskLevel, { label: string; icon: typeof AlertTriangle; bg: string; text: string; ring: string; dot: string }> = {
  safe: {
    label: "Safe",
    icon: ShieldCheck,
    bg: "bg-[color-mix(in_oklab,var(--risk-safe)_12%,transparent)]",
    text: "text-[color:var(--risk-safe)]",
    ring: "ring-[color-mix(in_oklab,var(--risk-safe)_40%,transparent)]",
    dot: "bg-[color:var(--risk-safe)]",
  },
  moderate: {
    label: "Moderate",
    icon: AlertCircle,
    bg: "bg-[color-mix(in_oklab,var(--risk-moderate)_15%,transparent)]",
    text: "text-[color:var(--risk-moderate)]",
    ring: "ring-[color-mix(in_oklab,var(--risk-moderate)_45%,transparent)]",
    dot: "bg-[color:var(--risk-moderate)]",
  },
  high: {
    label: "High Risk",
    icon: AlertTriangle,
    bg: "bg-[color-mix(in_oklab,var(--risk-high)_15%,transparent)]",
    text: "text-[color:var(--risk-high)]",
    ring: "ring-[color-mix(in_oklab,var(--risk-high)_45%,transparent)]",
    dot: "bg-[color:var(--risk-high)]",
  },
};

export function RiskBadge({ level, className, withIcon = true }: { level: RiskLevel; className?: string; withIcon?: boolean }) {
  const c = config[level];
  const Icon = c.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        c.bg, c.text, c.ring, className,
      )}
    >
      {withIcon ? <Icon className="h-3.5 w-3.5" /> : <span className={cn("h-2 w-2 rounded-full", c.dot)} />}
      {c.label}
    </span>
  );
}

export function RiskPulse({ level }: { level: RiskLevel }) {
  const c = config[level];
  return (
    <span className="relative inline-flex h-3 w-3">
      {level !== "safe" && (
        <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60", c.dot)} />
      )}
      <span className={cn("relative inline-flex h-3 w-3 rounded-full", c.dot)} />
    </span>
  );
}
