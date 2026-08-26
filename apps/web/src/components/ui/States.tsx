import type { ReactNode } from "react";
import { Button } from "./Button";
import { cn } from "@/lib/cn";

/**
 * Loading, empty and error states.
 *
 * Skeleton rows rather than a spinner: the table's shape stays on screen while
 * data loads, so the layout does not jump when it arrives and the user can see
 * what is coming.
 */

export function SkeletonRows({ rows = 6, columns }: { rows?: number; columns: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr key={rowIndex} className="border-t border-subtle">
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <td key={columnIndex} className="px-4 py-3">
              <div
                className="h-3.5 animate-pulse rounded bg-surface-sunken"
                // Varying the widths reads as text rather than as a progress bar.
                style={{ width: `${[70, 45, 55, 40, 50, 30][columnIndex % 6]}%` }}
              />
            </td>
          ))}
        </tr>
      ))}
      <tr className="sr-only">
        <td colSpan={columns} aria-live="polite">
          Loading…
        </td>
      </tr>
    </>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-4 text-center">
      {icon && <div className="mb-1 text-ink-faint">{icon}</div>}
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && <p className="max-w-sm text-[13px] text-ink-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/**
 * Error state.
 *
 * Deliberately shows a fixed, human message rather than the server's — an
 * operator cannot act on "SequelizeDatabaseError", and a retry button is the
 * only useful action for the failures that reach here. The underlying detail
 * stays in the console for whoever is debugging.
 */
export function ErrorState({
  title = "Something went wrong",
  description,
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn("flex flex-col items-center gap-2 py-4 text-center", className)}
      role="alert"
    >
      <div className="mb-1 flex size-9 items-center justify-center rounded-full bg-danger-soft text-danger">
        <svg viewBox="0 0 20 20" className="size-4.5" fill="none" aria-hidden="true">
          <path
            d="M10 6.5v4M10 13.5h.01M10 2.5 2.5 16h15L10 2.5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && <p className="max-w-sm text-[13px] text-ink-muted">{description}</p>}
      {onRetry && (
        <Button size="sm" onClick={onRetry} className="mt-3">
          Try again
        </Button>
      )}
    </div>
  );
}
