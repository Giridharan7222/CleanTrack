import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { statusLabel } from "@/lib/labels";
import type { CleaningStatus, EquipmentStatus } from "@/types/api";

type Tone = "verified" | "pending" | "retired" | "neutral" | "primary";

const TONES: Record<Tone, string> = {
  verified: "bg-verified-bg text-verified-fg border-verified-border",
  pending: "bg-pending-bg text-pending-fg border-pending-border",
  retired: "bg-retired-bg text-retired-fg border-retired-border",
  neutral: "bg-surface-sunken text-ink-muted border-subtle",
  primary: "bg-primary-soft text-primary border-subtle",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5",
        "text-[11px] font-medium tracking-wide uppercase whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  VERIFIED: "verified",
  PENDING: "pending",
  RETIRED: "retired",
  ACTIVE: "verified",
};

/**
 * A status chip with a small dot.
 *
 * The dot matters for accessibility as much as decoration: status is also
 * distinguished by the label text, so the colour is never the only signal — but
 * the dot gives a second, faster visual anchor when scanning a dense table.
 */
export function StatusBadge({
  status,
  className,
}: {
  status: CleaningStatus | EquipmentStatus;
  className?: string;
}) {
  const tone = STATUS_TONES[status] ?? "neutral";

  return (
    <Badge tone={tone} className={className}>
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
      {statusLabel(status)}
    </Badge>
  );
}
