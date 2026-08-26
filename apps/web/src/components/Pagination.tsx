import { Button } from "./ui/Button";
import type { PaginationMeta } from "@/types/api";

/**
 * Pagination controls.
 *
 * Shows the row range rather than only page numbers ("21–40 of 47"), because in
 * an operational log the useful question is usually "how far through am I",
 * not "which page index is this".
 */
export function Pagination({
  pagination,
  onPageChange,
  label,
}: {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
  /** Plural noun for the row count, e.g. "records". */
  label: string;
}) {
  const { page, limit, total, totalPages } = pagination;

  // Nothing to page through — rendering a disabled control here would be noise.
  if (total === 0) return null;

  const firstRow = (page - 1) * limit + 1;
  const lastRow = Math.min(page * limit, total);

  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle px-4 py-2.5"
      aria-label={`${label} pagination`}
    >
      <p className="text-[13px] text-ink-muted">
        <span className="font-medium text-ink">
          {firstRow}–{lastRow}
        </span>{" "}
        of <span className="font-medium text-ink">{total}</span> {label}
      </p>

      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-ink-muted" aria-live="polite">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              Previous
            </Button>
            <Button
              size="sm"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              aria-label="Next page"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </nav>
  );
}
