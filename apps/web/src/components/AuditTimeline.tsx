import { Badge } from "./ui/Badge";
import { formatDateTime } from "@/lib/format";
import {
  actionLabel,
  fieldLabel,
  isDateField,
  isEnumField,
  orderChangeEntries,
  statusLabel,
} from "@/lib/labels";
import type { AuditEntry, FieldChange } from "@/types/api";

/**
 * The audit trail, rendered as a timeline.
 *
 * The design goal is that WHO, WHEN and WHAT CHANGED are readable at a glance,
 * without the reader decoding anything. So: the stored JSONB never appears on
 * screen, field keys become sentence-case labels, enum values become words, and
 * timestamps are formatted unambiguously.
 *
 * Old and new values are distinguished by weight and colour rather than by
 * colour alone, and the arrow between them is real text for a screen reader
 * ("changed to"), so the transition survives being read aloud.
 */

/** Present a stored value the way a person should read it. */
function displayValue(field: string, value: string | null): string {
  if (value === null) return "—";
  if (isEnumField(field)) return statusLabel(value);
  if (isDateField(field)) return formatDateTime(value);
  return value;
}

function ChangeRow({ field, change }: { field: string; change: FieldChange }) {
  const oldValue = displayValue(field, change.old);
  const newValue = displayValue(field, change.new);

  return (
    <div className="grid grid-cols-[7.5rem_1fr] items-baseline gap-x-3 gap-y-1 py-1.5 max-sm:grid-cols-1">
      <dt className="text-[11px] font-semibold tracking-wider text-ink-faint uppercase">
        {fieldLabel(field)}
      </dt>

      <dd className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span
          className={
            change.old === null
              ? "text-[13px] text-ink-faint italic"
              : "rounded bg-audit-old-bg px-1.5 py-0.5 text-[13px] text-audit-old-fg line-through decoration-audit-old-fg/40"
          }
        >
          {change.old === null ? "Empty" : oldValue}
        </span>

        <span className="text-ink-faint" aria-hidden="true">
          →
        </span>
        <span className="sr-only">changed to</span>

        <span
          className={
            change.new === null
              ? "text-[13px] text-ink-faint italic"
              : "rounded bg-audit-new-bg px-1.5 py-0.5 text-[13px] font-medium text-audit-new-fg"
          }
        >
          {change.new === null ? "Empty" : newValue}
        </span>
      </dd>
    </div>
  );
}

function TimelineEntry({ entry, isLast }: { entry: AuditEntry; isLast: boolean }) {
  // Not Object.entries: JSONB returns keys in its own storage order, not the
  // order they were written in. See orderChangeEntries.
  const fields = orderChangeEntries(entry.changes);

  return (
    <li className="relative flex gap-3.5 pb-5 last:pb-0">
      {/* The connecting rail, stopping at the final entry. */}
      {!isLast && (
        <span
          className="absolute top-6 bottom-0 left-[7px] w-px bg-subtle"
          aria-hidden="true"
        />
      )}

      <span
        className={
          entry.action === "CREATED"
            ? "relative z-10 mt-1 size-3.5 shrink-0 rounded-full border-2 border-primary bg-surface"
            : "relative z-10 mt-1 size-3.5 shrink-0 rounded-full border-2 border-strong bg-surface"
        }
        aria-hidden="true"
      />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge tone={entry.action === "CREATED" ? "primary" : "neutral"}>
            {actionLabel(entry.action)}
          </Badge>
          <span className="text-[13px] font-medium text-ink">{entry.changedBy}</span>
          <time
            dateTime={entry.changedAt}
            className="text-xs text-ink-faint"
            title={new Date(entry.changedAt).toString()}
          >
            {formatDateTime(entry.changedAt)}
          </time>
        </div>

        <dl className="mt-2 divide-y divide-subtle/70 rounded-md border border-subtle bg-surface-sunken/50 px-3 py-1">
          {fields.map(([field, change]) => (
            <ChangeRow key={field} field={field} change={change} />
          ))}
        </dl>
      </div>
    </li>
  );
}

export function AuditTimeline({ entries }: { entries: AuditEntry[] }) {
  return (
    <ol className="list-none">
      {entries.map((entry, index) => (
        <TimelineEntry key={entry.id} entry={entry} isLast={index === entries.length - 1} />
      ))}
    </ol>
  );
}
