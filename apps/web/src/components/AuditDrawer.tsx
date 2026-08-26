import { Overlay } from "./ui/Overlay";
import { Button } from "./ui/Button";
import { StatusBadge } from "./ui/Badge";
import { EmptyState, ErrorState } from "./ui/States";
import { AuditTimeline } from "./AuditTimeline";
import { useAuditHistory } from "@/hooks/useCleaningRecords";
import { formatDateTime } from "@/lib/format";
import type { CleaningRecord } from "@/types/api";

/**
 * The audit trail for one cleaning record, in a side panel.
 *
 * A drawer rather than a page so the record list stays visible behind it —
 * reviewing history is usually done while scanning a log, not as a destination
 * of its own.
 */

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] items-baseline gap-3 py-1.5 max-sm:grid-cols-1 max-sm:gap-0.5">
      <dt className="text-[11px] font-semibold tracking-wider text-ink-faint uppercase">{label}</dt>
      <dd className="text-[13px] text-ink">{children}</dd>
    </div>
  );
}

export function AuditDrawer({
  record,
  onClose,
  onEdit,
}: {
  /** Null closes the drawer. */
  record: CleaningRecord | null;
  onClose: () => void;
  onEdit: (record: CleaningRecord) => void;
}) {
  const query = useAuditHistory(record?.id ?? null);

  const entries = query.data?.data ?? [];

  return (
    <Overlay
      open={Boolean(record)}
      onClose={onClose}
      variant="drawer"
      title="Cleaning record"
      description="Full change history for this record."
      footer={
        record && (
          <>
            <Button onClick={onClose}>Close</Button>
            <Button variant="primary" onClick={() => onEdit(record)}>
              Edit record
            </Button>
          </>
        )
      }
    >
      {record && (
        <>
          <section aria-labelledby="record-summary-heading">
            <h3
              id="record-summary-heading"
              className="mb-1 text-[11px] font-semibold tracking-wider text-ink-faint uppercase"
            >
              Current values
            </h3>
            <dl className="divide-y divide-subtle rounded-md border border-subtle bg-surface-sunken/50 px-3 py-1">
              <SummaryRow label="Cleaned by">{record.cleanedBy}</SummaryRow>
              <SummaryRow label="Cleaned at">{formatDateTime(record.cleanedAt)}</SummaryRow>
              <SummaryRow label="Method">{record.method}</SummaryRow>
              <SummaryRow label="Status">
                <StatusBadge status={record.status} />
              </SummaryRow>
              <SummaryRow label="Notes">
                {record.notes ?? <span className="text-ink-faint italic">Empty</span>}
              </SummaryRow>
            </dl>
          </section>

          <section aria-labelledby="audit-heading" className="mt-6">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h3
                id="audit-heading"
                className="text-[11px] font-semibold tracking-wider text-ink-faint uppercase"
              >
                Audit trail
              </h3>
              {query.data && (
                <span className="text-xs text-ink-faint">
                  {query.data.pagination.total} entr
                  {query.data.pagination.total === 1 ? "y" : "ies"}
                </span>
              )}
            </div>

            {query.isPending && (
              <div className="flex flex-col gap-3" aria-live="polite" aria-busy="true">
                <span className="sr-only">Loading audit trail…</span>
                {[0, 1, 2].map((index) => (
                  <div key={index} className="flex gap-3.5">
                    <span className="mt-1 size-3.5 shrink-0 animate-pulse rounded-full bg-surface-sunken" />
                    <div className="flex-1">
                      <div className="h-3.5 w-40 animate-pulse rounded bg-surface-sunken" />
                      <div className="mt-2 h-14 animate-pulse rounded-md bg-surface-sunken" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {query.isError && (
              <ErrorState
                title="Unable to load the audit trail"
                description="The change history could not be loaded."
                onRetry={() => void query.refetch()}
              />
            )}

            {/* Not reachable in practice — creating a record always writes a
                CREATED entry — but an empty state beats a blank panel if it ever is. */}
            {query.isSuccess && entries.length === 0 && (
              <EmptyState title="No history recorded for this record." />
            )}

            {entries.length > 0 && <AuditTimeline entries={entries} />}

            {query.data && query.data.pagination.totalPages > 1 && (
              <p className="mt-4 text-xs text-ink-faint">
                Showing the {entries.length} most recent entries of{" "}
                {query.data.pagination.total}.
              </p>
            )}
          </section>
        </>
      )}
    </Overlay>
  );
}
